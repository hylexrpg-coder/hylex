const COOKIE_NAME = 'hv_session';
const SESSION_DAYS = 14;
// Cloudflare Workers production runtime rejects PBKDF2 iteration counts above 100,000.
const PASSWORD_ITERATIONS = 100_000;

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
});
const fail = (message, status = 400) => json({ error: message }, status);
const uid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();
const safeText = (value, max = 5000) => String(value ?? '').trim().slice(0, max);
const safeHttpUrl = value => { try { const u = new URL(String(value || '')); return ['https:','http:'].includes(u.protocol) ? u.toString() : ''; } catch { return ''; } };
const safeImageUrl = value => { const text = safeText(value, 500); return ((text.startsWith('/api/media/') || text.startsWith('/race-art/')) && !text.includes('..') && !text.includes('\\')) ? text : safeHttpUrl(text); };
const asInt = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function bytesToBase64(bytes) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}
function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToBase64(new Uint8Array(digest));
}
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = PASSWORD_ITERATIONS;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return `pbkdf2$${iterations}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}
async function verifyPassword(password, stored) {
  try {
    const [kind, iterationsRaw, saltRaw, expectedRaw] = stored.split('$');
    if (kind !== 'pbkdf2') return false;
    const iterations = Number(iterationsRaw);
    // Reject malformed or excessive stored parameters instead of triggering a runtime error.
    if (!Number.isInteger(iterations) || iterations < 1 || iterations > PASSWORD_ITERATIONS) return false;
    const salt = base64ToBytes(saltRaw);
    const expected = base64ToBytes(expectedRaw);
    if (salt.length !== 16 || expected.length !== 32) return false;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
    if (bits.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i];
    return diff === 0;
  } catch { return false; }
}
function cookieValue(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return null;
}
function cookieHeader(value, maxAge) {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
async function bodyJson(request) {
  try { return await request.json(); } catch { return null; }
}
async function getAuth(request, env) {
  const token = cookieValue(request, COOKIE_NAME);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(`SELECT u.id, u.username, u.display_name, u.role, u.status, u.must_change_password, u.temporary_password_used
    FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at > datetime('now') AND u.status='active'`).bind(tokenHash).first();
  return row || null;
}
function requireRole(user, role = 'player') {
  if (!user) return fail('Autenticação necessária.', 401);
  if (role === 'master' && user.role !== 'master') return fail('Acesso exclusivo do Mestre.', 403);
  return null;
}
async function hasPermission(env, user, module, action, mode = 'both') {
  if (!user) return false;
  if (user.role === 'master') return true;
  const row = await env.DB.prepare(`SELECT 1 AS allowed
    FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id
    JOIN hv_role_permissions p ON p.role_id=r.id
    WHERE ur.user_id=? AND r.active=1 AND p.module=? AND p.action=?
      AND (p.mode_scope='both' OR p.mode_scope=?)
      AND (ur.mode='shared' OR ur.mode=? OR ?='both')
      AND (r.mode_scope='both' OR r.mode_scope=? OR ?='both')
    LIMIT 1`).bind(user.id,module,action,mode,mode,mode,mode,mode).first();
  return !!row;
}
async function hasOrganizationPermission(env,user,module,action,mode,organizationKey='shared') {
  if(!user)return false;if(user.role==='master')return true;
  const row=await env.DB.prepare(`SELECT 1 AS allowed FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id JOIN hv_role_permissions p ON p.role_id=r.id
    WHERE ur.user_id=? AND r.active=1 AND p.module=? AND p.action=? AND (p.mode_scope='both' OR p.mode_scope=?)
    AND (ur.mode='shared' OR ur.mode=?) AND (r.mode_scope='both' OR r.mode_scope=?)
    AND (ur.organization_key='shared' OR ur.organization_key=?) LIMIT 1`).bind(user.id,module,action,mode,mode,mode,organizationKey).first();return !!row;
}
async function canManageRules(env, user) {
  return hasPermission(env,user,'rules','manage','both');
}
async function getAccountRoles(env,userId,mode='both') {
  const result=await env.DB.prepare(`SELECT ur.id AS assignment_id,ur.mode,ur.organization_key,
    r.id,r.name,r.description,r.category,r.mode_scope,r.hierarchy_order,r.display_section,r.is_functional,
    r.daily_salary,r.stack_salary
    FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id
    WHERE ur.user_id=? AND r.active=1 AND (ur.mode='shared' OR ur.mode=? OR ?='both')
      AND (r.mode_scope='both' OR r.mode_scope=? OR ?='both')
    ORDER BY r.hierarchy_order,r.name`).bind(userId,mode,mode,mode,mode).all();
  return result.results||[];
}
async function audit(env, actor, targetType, targetId, action, details = {}) {
  await env.DB.prepare(`INSERT INTO audit_logs (id, actor_user_id, target_type, target_id, action, details_json)
    VALUES (?, ?, ?, ?, ?, ?)`).bind(uid(), actor?.id || null, targetType, targetId, action, JSON.stringify(details)).run();
}
async function getOrCreateWallets(env, userId) {
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO scene_wallets (user_id,balance) VALUES (?,0)').bind(userId),
    env.DB.prepare('INSERT OR IGNORE INTO card_wallets (user_id,balance) VALUES (?,0)').bind(userId)
  ]);
}

function addDaysIso(value, days) {
  const raw = String(value || '').replace(' ', 'T') + (String(value || '').includes('Z') ? '' : 'Z');
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) return new Date(Date.now() + days * 86400000).toISOString();
  return new Date(date.getTime() + days * 86400000).toISOString();
}
async function activateCardForUser(env, userId, cardId, actorId) {
  const owned = await env.DB.prepare('SELECT id,purchase_price,refunded_at FROM card_ownership WHERE user_id=? AND card_id=?').bind(userId, cardId).first();
  if (!owned) throw new Error('O jogador não possui esse card.');
  const previous = await env.DB.prepare(`SELECT a.card_id,a.updated_at,c.name AS card_name,o.id AS ownership_id,o.purchase_price,o.refunded_at
    FROM active_cards a JOIN card_catalog c ON c.id=a.card_id
    LEFT JOIN card_ownership o ON o.user_id=a.user_id AND o.card_id=a.card_id WHERE a.user_id=?`).bind(userId).first();
  if (previous?.card_id === cardId) return { changed:false, refundAmount:0, penaltyApplied:false, nextFreeSwitchAt:addDaysIso(previous.updated_at,30) };
  if (!previous) {
    await env.DB.prepare('INSERT INTO active_cards (user_id,card_id) VALUES (?,?)').bind(userId,cardId).run();
    await audit(env, { id:actorId }, 'active_card', userId, 'active_card_first_set', { cardId });
    return { changed:true, firstActivation:true, refundAmount:0, penaltyApplied:false, nextFreeSwitchAt:addDaysIso(new Date().toISOString(),30) };
  }
  const nextFree = addDaysIso(previous.updated_at,30);
  const eligible = Date.now() >= new Date(nextFree).getTime();
  let refundAmount = 0;
  if (previous.ownership_id && !previous.refunded_at && eligible) refundAmount = Math.floor(Math.max(0,Number(previous.purchase_price||0))*0.5);
  const penaltyApplied = !eligible;
  const switchId = uid();
  const statements = [
    env.DB.prepare('UPDATE active_cards SET card_id=?,updated_at=datetime(\'now\') WHERE user_id=?').bind(cardId,userId),
    env.DB.prepare(`INSERT INTO card_switch_history (id,user_id,from_card_id,to_card_id,last_switch_at,next_free_switch_at,refund_amount,penalty_applied) VALUES (?,?,?,?,?,?,?,?)`)
      .bind(switchId,userId,previous.card_id,cardId,previous.updated_at,nextFree,refundAmount,penaltyApplied?1:0)
  ];
  if (previous.ownership_id && !previous.refunded_at) {
    statements.push(env.DB.prepare('UPDATE card_ownership SET refunded_at=datetime(\'now\'),refund_amount=? WHERE id=?').bind(refundAmount,previous.ownership_id));
  }
  if (refundAmount > 0) {
    statements.push(env.DB.prepare('INSERT OR IGNORE INTO card_wallets (user_id,balance) VALUES (?,0)').bind(userId));
    statements.push(env.DB.prepare("UPDATE card_wallets SET balance=balance+?,updated_at=datetime('now') WHERE user_id=?").bind(refundAmount,userId));
    statements.push(env.DB.prepare(`INSERT INTO wallet_transactions (id,user_id,mode,delta,balance_after,reason,created_by)
      VALUES (?,?, 'card', ?, (SELECT balance FROM card_wallets WHERE user_id=?), ?, ?)`)
      .bind(uid(),userId,refundAmount,userId,`Reembolso de 50% pela troca do card ${previous.card_name}`,actorId));
  }
  await env.DB.batch(statements);
  await audit(env, { id:actorId }, 'active_card', userId, 'active_card_changed', { fromCardId:previous.card_id,toCardId:cardId,refundAmount,penaltyApplied,nextFreeSwitchAt:nextFree });
  return { changed:true, refundAmount, penaltyApplied, nextFreeSwitchAt:addDaysIso(new Date().toISOString(),30) };
}
function validImageBytes(bytes) {
  if (bytes.length >= 3 && bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff) return { ext:'jpg', mime:'image/jpeg' };
  if (bytes.length >= 8 && bytes[0]===0x89 && bytes[1]===0x50 && bytes[2]===0x4e && bytes[3]===0x47) return { ext:'png', mime:'image/png' };
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP') return { ext:'webp', mime:'image/webp' };
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(4,8))==='ftyp' && /avif|avis/.test(String.fromCharCode(...bytes.slice(8,16)))) return { ext:'avif', mime:'image/avif' };
  return null;
}
function currentWeek() {
  const date = new Date();
  const day = (date.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - day));
  const next = new Date(monday); next.setUTCDate(next.getUTCDate() + 7);
  const end = new Date(next.getTime() - 1);
  return { start: monday.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}
function randomBelow(maxExclusive) {
  const range = 0x100000000;
  const limit = range - (range % maxExclusive);
  const value = new Uint32Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= limit);
  return value[0] % maxExclusive;
}
function secureShuffle(array) {
  const out = [...array];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function generateTemporaryPassword(characterName = 'Hylex') {
  // Senha provisória intencionalmente simples: nome do personagem + três dígitos.
  // Ela é de uso único e o primeiro login exige a definição de uma senha pessoal forte.
  const base = safeText(characterName, 40).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || 'Hylex';
  return `${base}${String(100 + randomBelow(900))}`;
}
async function ensureArenaSeason(env) {
  const week = currentWeek();
  let season = await env.DB.prepare('SELECT * FROM arena_seasons WHERE week_start=?').bind(week.start).first();
  if (season) {
    // If the weekly order was created before the Master account was included,
    // add any newly eligible active accounts without disturbing existing positions.
    const [activeRows, existingRows, maxRow] = await Promise.all([
      env.DB.prepare("SELECT id FROM users WHERE status='active' ORDER BY id").all(),
      env.DB.prepare('SELECT user_id FROM arena_entries WHERE season_id=?').bind(season.id).all(),
      env.DB.prepare('SELECT COALESCE(MAX(position),0) AS max_position FROM arena_entries WHERE season_id=?').bind(season.id).first()
    ]);
    const existing = new Set((existingRows.results || []).map(row => row.user_id));
    const missing = secureShuffle((activeRows.results || []).filter(row => !existing.has(row.id)));
    if (missing.length) {
      const startAt = Number(maxRow?.max_position || 0);
      await env.DB.batch(missing.map((row, index) => env.DB.prepare('INSERT OR IGNORE INTO arena_entries (season_id,user_id,position) VALUES (?,?,?)').bind(season.id,row.id,startAt+index+1)));
    }
    return season;
  }
  const players = await env.DB.prepare(`SELECT id FROM users WHERE status='active' ORDER BY id`).all();
  const shuffled = secureShuffle(players.results || []);
  const id = uid();
  try {
    const statements = [env.DB.prepare('INSERT INTO arena_seasons (id,week_start,week_end) VALUES (?,?,?)').bind(id, week.start, week.end),
      ...shuffled.map((p, index) => env.DB.prepare('INSERT INTO arena_entries (season_id,user_id,position) VALUES (?,?,?)').bind(id, p.id, index + 1))];
    await env.DB.batch(statements);
  } catch (error) {
    // A simultaneous first request may have created the same weekly season.
    season = await env.DB.prepare('SELECT * FROM arena_seasons WHERE week_start=?').bind(week.start).first();
    if (season) return season;
    throw error;
  }
  return env.DB.prepare('SELECT * FROM arena_seasons WHERE id=?').bind(id).first();
}
async function encryptContact(value, env) {
  if (!value) return null;
  if (!env.CONTACT_ENCRYPTION_KEY) throw new Error('Configure CONTACT_ENCRYPTION_KEY antes de salvar WhatsApp.');
  const rawKey = base64ToBytes(env.CONTACT_ENCRYPTION_KEY);
  if (rawKey.length !== 32) throw new Error('CONTACT_ENCRYPTION_KEY precisa ser uma chave Base64 de 32 bytes.');
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(value));
  return `${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(ciphertext))}`;
}
async function decryptContact(value, env) {
  if (!value || !env.CONTACT_ENCRYPTION_KEY) return '';
  try {
    const [ivRaw, dataRaw] = value.split('.');
    const key = await crypto.subtle.importKey('raw', base64ToBytes(env.CONTACT_ENCRYPTION_KEY), 'AES-GCM', false, ['decrypt']);
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: base64ToBytes(ivRaw) }, key, base64ToBytes(dataRaw));
    return new TextDecoder().decode(clear);
  } catch { return ''; }
}

function saoPauloDateKey(date = new Date()) {
  const local = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return local.toISOString().slice(0, 10);
}
function saoPauloBoundaryUtc(dayOffset, hour = 20, now = new Date()) {
  const local = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const d = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dayOffset, hour, 0, 0));
  return new Date(d.getTime() + 3 * 60 * 60 * 1000);
}
function sqlUtc(date) { return date.toISOString().replace('T', ' ').slice(0, 19); }
async function getPayRolesForUser(env, userId) {
  const r = await env.DB.prepare(`SELECT r.id,r.name,r.display_section AS section_name,r.hierarchy_order,r.daily_salary,r.stack_salary
    FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id
    WHERE ur.user_id=? AND r.active=1 AND r.category='hierarchical'
      AND (ur.mode IN ('card','shared')) AND (r.mode_scope IN ('card','both'))
    ORDER BY r.hierarchy_order ASC,r.daily_salary DESC,r.name`).bind(userId).all();
  return r.results || [];
}
async function processDailyCardPayroll(env, at = new Date()) {
  const periodKey = saoPauloDateKey(at);
  const users = await env.DB.prepare("SELECT id FROM users WHERE status='active' ORDER BY id").all();
  let paidUsers = 0;
  for (const u of users.results || []) {
    const roles = await getPayRolesForUser(env, u.id);
    if (!roles.length) continue;
    const highest = [...roles].sort((a,b) => Number(b.daily_salary)-Number(a.daily_salary) || Number(a.hierarchy_order)-Number(b.hierarchy_order))[0];
    const amount = Math.max(0, Number(highest.daily_salary || 0) + roles.filter(r => r.id !== highest.id && Number(r.stack_salary) === 1).reduce((n,r) => n + Number(r.daily_salary || 0), 0));
    if (!amount) continue;
    const paymentId = `salary-${periodKey}-${u.id}`;
    const details = JSON.stringify(roles.map(r => ({id:r.id,name:r.name,section:r.section_name,salary:Number(r.daily_salary||0),stack:Number(r.stack_salary||0)})));
    await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO harex_salary_payments(id,user_id,period_key,amount,roles_json) VALUES(?,?,?,?,?)`).bind(paymentId,u.id,periodKey,amount,details),
      env.DB.prepare(`INSERT OR IGNORE INTO card_wallets(user_id,balance) VALUES(?,0)`).bind(u.id),
      env.DB.prepare(`UPDATE card_wallets SET balance=balance+(SELECT amount FROM harex_salary_payments WHERE id=? AND applied=0),updated_at=datetime('now') WHERE user_id=? AND EXISTS(SELECT 1 FROM harex_salary_payments WHERE id=? AND applied=0)`).bind(paymentId,u.id,paymentId),
      env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key)
        SELECT ?,p.user_id,'card',p.amount,w.balance,'Salário diário · '||p.period_key,NULL,'salary:'||p.id
        FROM harex_salary_payments p JOIN card_wallets w ON w.user_id=p.user_id WHERE p.id=? AND p.applied=0`).bind(uid(),paymentId),
      env.DB.prepare(`UPDATE harex_salary_payments SET applied=1 WHERE id=? AND applied=0`).bind(paymentId)
    ]);
    const paid = await env.DB.prepare('SELECT applied FROM harex_salary_payments WHERE id=?').bind(paymentId).first();
    if (paid?.applied) paidUsers++;
  }
  return {periodKey, paidUsers};
}
async function createDailyCardClosing(env, at = new Date()) {
  const periodKey = saoPauloDateKey(at);
  const start = saoPauloBoundaryUtc(-1,20,at), end = saoPauloBoundaryUtc(0,20,at);
  const closingId = `card-close-${periodKey}`;
  await env.DB.prepare(`INSERT OR IGNORE INTO harex_bank_closings(id,mode,period_key,period_start,period_end) VALUES(?,'card',?,?,?)`)
    .bind(closingId,periodKey,sqlUtc(start),sqlUtc(end)).run();
  const users = await env.DB.prepare("SELECT id,username,display_name FROM users WHERE status='active' ORDER BY display_name").all();
  for (const u of users.results || []) {
    const roles = await getPayRolesForUser(env,u.id);
    const primary = roles[0] || {name:'Membro',section_name:'Membros',hierarchy_order:999};
    const wallet = await env.DB.prepare('SELECT balance FROM card_wallets WHERE user_id=?').bind(u.id).first();
    await env.DB.prepare(`INSERT OR IGNORE INTO harex_bank_closing_rows(id,closing_id,user_id,display_name,username,section_name,display_role,hierarchy_order,balance,roles_json)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).bind(uid(),closingId,u.id,u.display_name,u.username,primary.section_name||'Membros',primary.name||'Membro',Number(primary.hierarchy_order||999),Number(wallet?.balance||0),JSON.stringify(roles)).run();
  }
  return {closingId,periodKey,periodStart:sqlUtc(start),periodEnd:sqlUtc(end)};
}

async function api(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '') || '/';
  const method = request.method.toUpperCase();

  if (path === '/api/status' && method === 'GET') {
    // Report only the presence of required tables; never expose credentials or secret values.
    const requiredTables = ['users','sessions','scene_characters','scene_attributes','survival_bars','scene_inventory','scene_items','scene_wallets','card_wallets','wallet_transactions','card_catalog','card_ownership','active_cards','card_switch_history','audit_logs','scene_character_abilities','auth_login_attempts','card_character_attributes','card_character_abilities','card_character_items','arena_seasons','arena_entries','recipes','recipe_ingredients','unlocked_recipes','crafting_history','creatures','missions','mission_participants','pets','character_pets','pet_abilities','race_subraces','scenes','scene_participants','scene_rounds','rules_pages','rules_categories','card_requirements','card_skill_sheets','card_catalog_skill_sheets','card_skill_trees','card_skill_tree_nodes','card_skill_tree_edges','teams','team_members','events','event_participants','notifications','secret_attributes','secret_observations','user_preferences','world_maps','world_map_regions','world_map_markers','harex_banks','harex_bank_memberships','harex_credit_criteria','harex_credit_profiles','harex_credit_factors','harex_loans','harex_loan_installments','harex_ledger','harex_pay_roles','harex_user_pay_roles','harex_salary_payments','harex_bank_closings','harex_bank_closing_rows','hv_roles','hv_user_roles','hv_role_permissions','scene_skill_sheets','scene_skill_sheet_characters','scene_skill_sheet_history','card_skill_sheet_requests','card_skill_sheet_access_requests','card_skill_sheet_access','card_gedo_orders','hv_task_rewards'];
    const tableRows = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const presentTables = new Set((tableRows.results || []).map(row => row.name));
    const missingTables = requiredTables.filter(name => !presentTables.has(name));
    let missingColumns = [];
    if (presentTables.has('users')) {
      try { await env.DB.prepare('SELECT must_change_password, temporary_password_used FROM users LIMIT 0').all(); }
      catch { missingColumns.push('users.must_change_password', 'users.temporary_password_used'); }
      for (const column of ['avatar_url','cover_url']) {
        try { await env.DB.prepare(`SELECT ${column} FROM users LIMIT 0`).all(); }
        catch { missingColumns.push(`users.${column} (migration 0010)`); }
      }
    }
    if (presentTables.has('card_ownership')) {
      try { await env.DB.prepare('SELECT custom_name FROM card_ownership LIMIT 0').all(); }
      catch { missingColumns.push('card_ownership.custom_name'); }
    }
    if (presentTables.has('scene_characters')) {
      try { await env.DB.prepare('SELECT profile_visibility,world_known_json,world_known_stage,world_known_next_at,inventory_visibility,approximate_age,appearance,fame,preferred_fighting_style FROM scene_characters LIMIT 0').all(); }
      catch { missingColumns.push('scene_characters.profile_visibility / progressive world knowledge / profile fields (migration 0009)'); }
      try { await env.DB.prepare('SELECT cover_image_url FROM scene_characters LIMIT 0').all(); }
      catch { missingColumns.push('scene_characters.cover_image_url (migration 0010)'); }
    }
    if (presentTables.has('card_ownership')) {
      try { await env.DB.prepare('SELECT purchase_price,refunded_at,refund_amount FROM card_ownership LIMIT 0').all(); }
      catch { missingColumns.push('card_ownership.purchase_price / refund fields'); }
    }
    if (presentTables.has('wallet_transactions')) {
      try { await env.DB.prepare('SELECT source_key FROM wallet_transactions LIMIT 0').all(); }
      catch { missingColumns.push('wallet_transactions.source_key (migration 0015)'); }
    }
    if (presentTables.has('card_skill_sheets')) { try { await env.DB.prepare('SELECT price FROM card_skill_sheets LIMIT 0').all(); } catch { missingColumns.push('card_skill_sheets.price (migration 0018)'); } }
    if (presentTables.has('teams')) { try { await env.DB.prepare('SELECT mode,organization_key,vice_leader_user_id FROM teams LIMIT 0').all(); } catch { missingColumns.push('teams.mode / organization_key / vice_leader_user_id (migration 0018)'); } }
    if (presentTables.has('scene_inventory')) {
      try { await env.DB.prepare('SELECT is_public FROM scene_inventory LIMIT 0').all(); }
      catch { missingColumns.push('scene_inventory.is_public'); }
    }
    if (presentTables.has('scene_character_abilities')) {
      try { await env.DB.prepare('SELECT is_public FROM scene_character_abilities LIMIT 0').all(); }
      catch { missingColumns.push('scene_character_abilities.is_public'); }
    }
    if (presentTables.has('character_pets')) {
      try { await env.DB.prepare('SELECT is_public FROM character_pets LIMIT 0').all(); }
      catch { missingColumns.push('character_pets.is_public'); }
    }
    if (presentTables.has('scene_items')) {
      try { await env.DB.prepare('SELECT image_url,rarity,effects_text,restrictions_text FROM scene_items LIMIT 0').all(); }
      catch { missingColumns.push('scene_items image/detail fields'); }
    }
    if (presentTables.has('pets')) {
      try { await env.DB.prepare('SELECT image_url FROM pets LIMIT 0').all(); }
      catch { missingColumns.push('pets.image_url'); }
    }
    if (presentTables.has('race_subraces')) {
      try { await env.DB.prepare('SELECT image_url,description,is_active,sort_order FROM race_subraces LIMIT 0').all(); }
      catch { missingColumns.push('race_subraces image/catalog fields'); }
    }
    if (presentTables.has('pets')) {
      try { await env.DB.prepare('SELECT image_url,capabilities_text,restrictions_text FROM pets LIMIT 0').all(); }
      catch { missingColumns.push('pets profile fields'); }
    }
    if (presentTables.has('character_pets')) {
      try { await env.DB.prepare('SELECT is_public,relationship FROM character_pets LIMIT 0').all(); }
      catch { missingColumns.push('character_pets visibility/relationship fields'); }
    }
    let initialized = false;
    if (!missingTables.includes('users')) {
      const row = await env.DB.prepare('SELECT COUNT(*) AS count FROM users').first();
      initialized = Number(row?.count || 0) > 0;
    }
    return json({
      initialized,
      schemaReady: missingTables.length === 0 && missingColumns.length === 0,
      missingTables,
      missingColumns,
      academyUrl: env.ACADEMY_URL || '',
      bootstrapConfigured: Boolean(env.BOOTSTRAP_SECRET),
      mediaConfigured: Boolean(env.MEDIA)
    });
  }

  if (path === '/api/setup' && method === 'POST') {
    const diagnosticId = uid();
    const logSetup = (event, details = {}) => console.log(JSON.stringify({
      component: 'hylex-initial-setup', event, diagnosticId, ...details, at: nowIso()
    }));
    logSetup('attempt_started');
    try {
      const requiredTables = ['users','sessions','scene_characters','scene_attributes','survival_bars','scene_inventory','scene_items','scene_wallets','card_wallets','wallet_transactions','card_catalog','card_ownership','active_cards','card_switch_history','audit_logs','scene_character_abilities','auth_login_attempts','card_character_attributes','card_character_abilities','card_character_items','arena_seasons','arena_entries','recipes','recipe_ingredients','unlocked_recipes','crafting_history','creatures','missions','mission_participants','pets','character_pets','pet_abilities','race_subraces','scenes','scene_participants','scene_rounds','rules_pages','rules_categories','card_requirements','card_skill_sheets','card_catalog_skill_sheets','card_skill_trees','card_skill_tree_nodes','card_skill_tree_edges','teams','team_members','events','event_participants','notifications','secret_attributes','secret_observations','user_preferences','world_maps','world_map_regions','world_map_markers','harex_banks','harex_bank_memberships','harex_credit_criteria','harex_credit_profiles','harex_credit_factors','harex_loans','harex_loan_installments','harex_ledger','harex_pay_roles','harex_user_pay_roles','harex_salary_payments','harex_bank_closings','harex_bank_closing_rows','hv_roles','hv_user_roles','hv_role_permissions','scene_skill_sheets','scene_skill_sheet_characters','scene_skill_sheet_history','card_skill_sheet_requests','card_skill_sheet_access_requests','card_skill_sheet_access','card_gedo_orders','hv_task_rewards'];
      const tableRows = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
      const presentTables = new Set((tableRows.results || []).map(row => row.name));
      const missingTables = requiredTables.filter(name => !presentTables.has(name));
      let missingColumns = [];
      if (presentTables.has('users')) {
        try { await env.DB.prepare('SELECT must_change_password, temporary_password_used FROM users LIMIT 0').all(); }
        catch { missingColumns.push('users.must_change_password', 'users.temporary_password_used'); }
      }
      if (presentTables.has('card_ownership')) {
        try { await env.DB.prepare('SELECT custom_name FROM card_ownership LIMIT 0').all(); }
        catch { missingColumns.push('card_ownership.custom_name'); }
      }
      if (presentTables.has('scene_characters')) {
        try { await env.DB.prepare('SELECT profile_visibility,world_known_json,inventory_visibility FROM scene_characters LIMIT 0').all(); }
        catch { missingColumns.push('scene_characters profile/privacy columns'); }
      }
      if (presentTables.has('card_ownership')) {
        try { await env.DB.prepare('SELECT purchase_price,refunded_at,refund_amount FROM card_ownership LIMIT 0').all(); }
        catch { missingColumns.push('card_ownership purchase/refund columns'); }
      }
      if (missingTables.length || missingColumns.length) {
        logSetup('failed_schema_incomplete', { missingTables, missingColumns });
        return json({
          error: `O banco D1 está incompleto. Tabelas ausentes: ${missingTables.join(', ') || 'nenhuma'}. Colunas ausentes: ${missingColumns.join(', ') || 'nenhuma'}.`,
          code: 'SETUP_SCHEMA_INCOMPLETE', diagnosticId, missingTables, missingColumns
        }, 503);
      }

      const count = await env.DB.prepare('SELECT COUNT(*) AS count FROM users').first();
      if (Number(count?.count || 0) > 0) {
        logSetup('rejected_already_initialized');
        return json({ error: 'A configuração inicial já foi concluída.', code: 'SETUP_ALREADY_INITIALIZED', diagnosticId }, 409);
      }
      if (!env.BOOTSTRAP_SECRET) {
        logSetup('rejected_secret_not_configured');
        return json({ error: 'O segredo inicial BOOTSTRAP_SECRET não foi configurado nos Secrets do Worker.', code: 'SETUP_SECRET_MISSING', diagnosticId }, 503);
      }
      const data = await bodyJson(request);
      if (!data || data.secret !== env.BOOTSTRAP_SECRET) {
        logSetup('rejected_invalid_secret');
        return json({ error: 'Chave de configuração inválida. Confira se o valor digitado é exatamente igual ao Secret BOOTSTRAP_SECRET da Cloudflare.', code: 'SETUP_SECRET_INVALID', diagnosticId }, 403);
      }
      const username = safeText(data.username, 40);
      const displayName = safeText(data.display_name, 80);
      const password = String(data.password || '');
      if (!/^[-A-Za-z0-9_.]{3,40}$/.test(username)) {
        logSetup('rejected_invalid_username');
        return json({ error: 'Usuário deve ter de 3 a 40 caracteres: letras sem acento, números, ponto, _ ou -.', code: 'SETUP_USERNAME_INVALID', diagnosticId }, 400);
      }
      if (password.length < 12) {
        logSetup('rejected_short_password');
        return json({ error: 'A senha do Mestre precisa ter pelo menos 12 caracteres.', code: 'SETUP_PASSWORD_TOO_SHORT', diagnosticId }, 400);
      }
      const existingUser = await env.DB.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE').bind(username).first();
      if (existingUser) {
        logSetup('rejected_username_exists');
        return json({ error: 'Este nome de usuário já está cadastrado. Escolha outro.', code: 'SETUP_USERNAME_EXISTS', diagnosticId }, 409);
      }

      const id = uid();
      logSetup('password_hash_started');
      const passwordHash = await hashPassword(password);
      logSetup('database_write_started');
      // Create the master, both wallets and the audit entry atomically.
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO users (id,username,display_name,password_hash,role)
          VALUES (?,?,?,?, 'master')`).bind(id, username, displayName || username, passwordHash),
        env.DB.prepare('INSERT INTO scene_wallets (user_id,balance) VALUES (?,0)').bind(id),
        env.DB.prepare('INSERT INTO card_wallets (user_id,balance) VALUES (?,0)').bind(id),
        env.DB.prepare(`INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,details_json)
          VALUES (?,?,'user',?,'initial_master_created','{}')`).bind(uid(), id, id)
      ]);
      logSetup('created_successfully', { username });
      return json({ ok: true, message: 'Conta de Mestre criada. Agora entre pela tela de login.', diagnosticId }, 201);
    } catch (error) {
      // Log the actual exception on the Worker, but never log passwords or bootstrap secrets.
      console.error(JSON.stringify({
        component: 'hylex-initial-setup', event: 'failed_unexpectedly', diagnosticId,
        errorName: error?.name || 'Error', errorMessage: String(error?.message || error).slice(0, 500),
        at: nowIso()
      }));
      return json({
        error: 'O Worker encontrou um erro interno durante a criação do administrador. Confira o diagnóstico no painel e informe este código ao suporte.',
        code: 'SETUP_INTERNAL_ERROR', diagnosticId
      }, 500);
    }
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const data = await bodyJson(request);
    const username = safeText(data?.username, 80);
    const password = String(data?.password || '');
    const usernameKey = await sha256(username.toLowerCase());
    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    const ipKey = await sha256(clientIp);
    await env.DB.prepare(`DELETE FROM auth_login_attempts WHERE attempted_at < datetime('now','-1 day')`).run();
    const attempts = await env.DB.prepare(`SELECT
      (SELECT COUNT(*) FROM auth_login_attempts WHERE username_key=? AND attempted_at > datetime('now','-15 minutes')) AS username_attempts,
      (SELECT COUNT(*) FROM auth_login_attempts WHERE ip_key=? AND attempted_at > datetime('now','-15 minutes')) AS ip_attempts`).bind(usernameKey, ipKey).first();
    if (Number(attempts?.username_attempts || 0) >= 8 || Number(attempts?.ip_attempts || 0) >= 30) {
      return fail('Muitas tentativas de acesso. Aguarde 15 minutos antes de tentar novamente.', 429);
    }
    const user = await env.DB.prepare(`SELECT id,username,display_name,password_hash,role,status,must_change_password,temporary_password_used FROM users WHERE username=? COLLATE NOCASE`).bind(username).first();
    if (!user || user.status !== 'active' || !(await verifyPassword(password, user.password_hash))) {
      await env.DB.prepare('INSERT INTO auth_login_attempts (id,username_key,ip_key) VALUES (?,?,?)').bind(uid(), usernameKey, ipKey).run();
      return fail('Usuário ou senha inválidos.', 401);
    }
    if (user.must_change_password && user.temporary_password_used) return fail('Esta senha provisória já foi utilizada. Solicite ao Mestre uma nova senha provisória.', 409);
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = bytesToBase64(tokenBytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
    const tokenHash = await sha256(token);
    const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
    if (user.must_change_password) {
      const consumed = await env.DB.prepare('UPDATE users SET temporary_password_used=1 WHERE id=? AND must_change_password=1 AND temporary_password_used=0').bind(user.id).run();
      if (Number(consumed?.meta?.changes || 0) !== 1) return fail('Esta senha provisória já foi utilizada. Solicite ao Mestre uma nova senha provisória.', 409);
    }
    try {
      await env.DB.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').bind(tokenHash, user.id, expires).run();
    } catch (error) {
      if (user.must_change_password) await env.DB.prepare('UPDATE users SET temporary_password_used=0 WHERE id=? AND must_change_password=1').bind(user.id).run();
      throw error;
    }
    await getOrCreateWallets(env, user.id);
    await env.DB.prepare('DELETE FROM auth_login_attempts WHERE username_key=?').bind(usernameKey).run();
    const { password_hash, ...safeUser } = user;
    return json({ ok: true, user: safeUser, mustChangePassword: Boolean(user.must_change_password) }, 200, { 'set-cookie': cookieHeader(token, SESSION_DAYS * 86400) });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    const token = cookieValue(request, COOKIE_NAME);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
  }

  const user = await getAuth(request, env);
  if (path === '/api/admin/module-diagnostics' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const checks = [
      ['Receitas','SELECT COUNT(*) AS total FROM recipes'],
      ['Ingredientes das receitas','SELECT COUNT(*) AS total FROM recipe_ingredients'],
      ['Desbloqueios de receitas','SELECT COUNT(*) AS total FROM unlocked_recipes'],
      ['Criaturas e bosses','SELECT COUNT(*) AS total FROM creatures'],
      ['Missões','SELECT COUNT(*) AS total FROM missions'],
      ['Participantes de missões','SELECT COUNT(*) AS total FROM mission_participants'],
      ['Pets','SELECT COUNT(*) AS total FROM pets'],
      ['Habilidades de pets','SELECT COUNT(*) AS total FROM pet_abilities'],
      ['Inventários','SELECT COUNT(*) AS total FROM scene_inventory'],
      ['Itens do catálogo','SELECT COUNT(*) AS total FROM scene_items'],
      ['Personagens de Cena','SELECT COUNT(*) AS total FROM scene_characters'],
      ['Sub-raças','SELECT COUNT(*) AS total FROM race_subraces']
    ];
    const modules=[];
    for (const [module,sql] of checks) {
      try { const row=await env.DB.prepare(sql).first(); modules.push({module,ok:true,total:Number(row?.total||0),message:`${Number(row?.total||0)} registro(s)`}); }
      catch (error) { modules.push({module,ok:false,total:null,message:'Tabela ou estrutura indisponível. Confira a migration correspondente.'}); console.error(JSON.stringify({component:'hylex-module-diagnostic',module,errorName:error?.name||'Error',errorMessage:String(error?.message||'').slice(0,180)})); }
    }
    return json({modules,mediaConfigured:Boolean(env.MEDIA)});
  }
  if (user?.must_change_password && !['/api/me', '/api/auth/change-password'].includes(path)) {
    return fail('Antes de continuar, você precisa trocar sua senha provisória.', 428);
  }

  if (path === '/api/media' && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    if (!env.MEDIA) return fail('O armazenamento de imagens R2 ainda não está vinculado ao Worker (binding MEDIA).',503);
    const form = await request.formData();
    const file = form.get('file');
    const kind = safeText(form.get('kind'),40) || 'scene-profile';
    const accountImageKinds = new Set(['account-avatar','account-cover']);
    const characterImageKinds = new Set(['scene-profile','scene-cover']);
    const catalogKinds = new Set(['item','pet','race-subrace','card','world-map']);
    if (!accountImageKinds.has(kind) && !characterImageKinds.has(kind) && !catalogKinds.has(kind)) return fail('Categoria de imagem inválida.');
    if (!file || typeof file.arrayBuffer !== 'function') return fail('Selecione uma imagem.');
    if (Number(file.size || 0) < 1 || Number(file.size || 0) > 5 * 1024 * 1024) return fail('A imagem deve ter até 5 MB.');
    if (catalogKinds.has(kind) && user.role !== 'master') return fail('Somente o Mestre pode enviar imagens de catálogo.',403);
    const isOwnedProfileImage = accountImageKinds.has(kind) || characterImageKinds.has(kind);
    const ownerId = isOwnedProfileImage && user.role === 'master' && form.get('owner_user_id') ? safeText(form.get('owner_user_id'),80) : user.id;
    if (isOwnedProfileImage && ownerId !== user.id) {
      if (user.role !== 'master') return fail('Você só pode enviar imagens para seus próprios perfis.',403);
      const owner = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(ownerId).first();
      if (!owner) return fail('Conta de destino não encontrada.',404);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = validImageBytes(bytes);
    if (!detected) return fail('Formato não reconhecido. Envie JPEG, PNG, WebP ou AVIF.');
    const prefix = kind === 'scene-profile' ? `scene-profile/${ownerId}`
      : kind === 'scene-cover' ? `scene-profile/${ownerId}/cover`
      : kind === 'account-avatar' ? `account-profile/${ownerId}/avatar`
      : kind === 'account-cover' ? `account-profile/${ownerId}/cover`
      : `catalog/${kind}/${user.id}`;
    const key = `${prefix}/${uid()}.${detected.ext}`;
    await env.MEDIA.put(key, bytes, { httpMetadata:{ contentType:detected.mime, cacheControl:'private, max-age=3600' }, customMetadata:{ ownerId, kind } });
    await audit(env,user,'media',key,'image_uploaded',{kind,ownerId,size:bytes.length,mime:detected.mime});
    return json({ok:true,key,url:`/api/media/${key.split('/').map(encodeURIComponent).join('/')}`,mime:detected.mime,size:bytes.length},201);
  }
  if (path.startsWith('/api/media/') && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    if (!env.MEDIA) return fail('O armazenamento de imagens R2 não está configurado.',503);
    let key = '';
    try { key = path.slice('/api/media/'.length).split('/').map(decodeURIComponent).join('/'); } catch { return fail('Caminho de imagem inválido.',400); }
    if (!key || key.includes('..') || key.startsWith('/') || key.includes('\\')) return fail('Caminho de imagem inválido.',400);
    if (key.startsWith('scene-profile/')) {
      const imagePath = `/api/media/${key.split('/').map(encodeURIComponent).join('/')}`;
      const owner = key.split('/')[1];
      const character = await env.DB.prepare('SELECT user_id,profile_visibility,world_known_json,image_url,cover_image_url FROM scene_characters WHERE user_id=? AND (image_url=? OR cover_image_url=?)').bind(owner,imagePath,imagePath).first();
      if (!character) return fail('Imagem não encontrada.',404);
      let knownImage = '';
      try { knownImage = JSON.parse(character.world_known_json || '{}').image_url || ''; } catch {}
      if (user.role !== 'master' && character.user_id !== user.id && character.profile_visibility !== 'public' && knownImage !== imagePath) return fail('Imagem privada.',403);
    }
    if (key.startsWith('account-profile/')) {
      const imagePath = `/api/media/${key.split('/').map(encodeURIComponent).join('/')}`;
      const owner = key.split('/')[1];
      const profile = await env.DB.prepare('SELECT id FROM users WHERE id=? AND (avatar_url=? OR cover_url=?)').bind(owner,imagePath,imagePath).first();
      if (!profile) return fail('Imagem não encontrada.',404);
    }
    const object = await env.MEDIA.get(key);
    if (!object) return fail('Imagem não encontrada.',404);
    const headers = new Headers();
    if (object.writeHttpMetadata) object.writeHttpMetadata(headers);
    headers.set('etag',object.httpEtag);
    headers.set('cache-control','private, max-age=3600');
    headers.set('x-content-type-options','nosniff');
    return new Response(object.body,{status:200,headers});
  }

  if (path === '/api/auth/change-password' && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    if (!user.must_change_password || !user.temporary_password_used) return fail('Esta sessão não está autorizada a concluir a troca da senha provisória.', 409);
    const data = await bodyJson(request);
    const newPassword = String(data?.new_password || '');
    const confirmation = String(data?.confirm_password || '');
    if (newPassword.length < 12) return fail('A nova senha precisa ter pelo menos 12 caracteres.');
    if (newPassword.length > 128) return fail('A nova senha ultrapassa o limite de 128 caracteres.');
    if (newPassword !== confirmation) return fail('A confirmação da nova senha não corresponde.');
    const newHash = await hashPassword(newPassword);
    const token = cookieValue(request, COOKIE_NAME);
    const tokenHash = token ? await sha256(token) : '';
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash=?, must_change_password=0, temporary_password_used=0 WHERE id=? AND must_change_password=1').bind(newHash, user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').bind(user.id, tokenHash)
    ]);
    await audit(env, user, 'user', user.id, 'temporary_password_changed', {});
    return json({ ok: true, message: 'Senha atualizada. Sua conta está liberada.' });
  }

  if (path === '/api/me' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const profile = await env.DB.prepare('SELECT id,username,display_name,role,status,whatsapp,whatsapp_visible,avatar_url,cover_url,created_at FROM users WHERE id=?').bind(user.id).first();
    if (profile.whatsapp) profile.whatsapp = await decryptContact(profile.whatsapp, env);
    const scene = await env.DB.prepare('SELECT * FROM scene_characters WHERE user_id=?').bind(user.id).first();
    const card = await env.DB.prepare(`SELECT c.*,COALESCE(NULLIF(o.custom_name,''),c.name) AS player_card_name FROM active_cards a JOIN card_catalog c ON c.id=a.card_id LEFT JOIN card_ownership o ON o.user_id=a.user_id AND o.card_id=a.card_id WHERE a.user_id=?`).bind(user.id).first();
    await env.DB.prepare("INSERT OR IGNORE INTO user_preferences (user_id) VALUES (?)").bind(user.id).run();
    const preferences = await env.DB.prepare('SELECT theme_key,accent_color,ui_zoom FROM user_preferences WHERE user_id=?').bind(user.id).first();
    return json({ user: profile, sceneCharacter: scene, activeCard: card, preferences: preferences || {theme_key:'crimson',accent_color:'',ui_zoom:100}, mustChangePassword: Boolean(user.must_change_password) });
  }

  if (path === '/api/profile' && method === 'PATCH') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request);
    const username = safeText(data?.username, 40);
    const displayName = safeText(data?.display_name, 80);
    const phone = safeText(data?.whatsapp, 30).replace(/[^+0-9]/g, '');
    const visible = data?.whatsapp_visible === true ? 1 : 0;
    const avatarUrl = Object.prototype.hasOwnProperty.call(data || {}, 'avatar_url') ? safeImageUrl(data.avatar_url) : null;
    const coverUrl = Object.prototype.hasOwnProperty.call(data || {}, 'cover_url') ? safeImageUrl(data.cover_url) : null;
    if (avatarUrl?.startsWith('/api/media/account-profile/') && !avatarUrl.startsWith(`/api/media/account-profile/${user.id}/avatar/`)) return fail('A foto de perfil não pertence a esta conta.',403);
    if (coverUrl?.startsWith('/api/media/account-profile/') && !coverUrl.startsWith(`/api/media/account-profile/${user.id}/cover/`)) return fail('A capa do perfil não pertence a esta conta.',403);
    if (username && !/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) return fail('Nome de usuário inválido. Use de 3 a 40 caracteres: letras sem acento, números, ponto, _ ou hífen.');
    if (username) {
      const duplicate = await env.DB.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE AND id<>?').bind(username, user.id).first();
      if (duplicate) return fail('Este nome de usuário já está em uso. Escolha outro.', 409);
    }
    let encrypted = null;
    if (phone) {
      try { encrypted = await encryptContact(phone, env); } catch (e) { return fail(e.message, 503); }
    }
    try {
      await env.DB.prepare(`UPDATE users SET username=?, display_name=?, whatsapp=?, whatsapp_visible=?,avatar_url=COALESCE(?,avatar_url),cover_url=COALESCE(?,cover_url) WHERE id=?`)
        .bind(username || user.username, displayName || user.display_name, encrypted, visible, avatarUrl, coverUrl, user.id).run();
    } catch (e) {
      if (/UNIQUE|constraint/i.test(String(e?.message || ''))) return fail('Este nome de usuário já está em uso. Escolha outro.', 409);
      throw e;
    }
    await audit(env, user, 'user', user.id, 'profile_updated', { username: username || user.username, display_name: displayName, whatsapp_visible: !!visible });
    return json({ ok: true });
  }

  if (path === '/api/preferences' && method === 'PATCH') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request) || {};
    const themes = new Set(['crimson','dark','violet','blue','cyan','red','gold','green']);
    const theme = themes.has(String(data.theme_key || '')) ? String(data.theme_key) : 'crimson';
    const accent = safeText(data.accent_color,7);
    if (accent && !/^#[0-9a-fA-F]{6}$/.test(accent)) return fail('A cor personalizada precisa estar no formato hexadecimal #RRGGBB.');
    const zoom = asInt(data.ui_zoom,100);
    if (zoom < 50 || zoom > 180 || zoom % 5 !== 0) return fail('O zoom deve ficar entre 50% e 180%, em intervalos de 5%.');
    await env.DB.prepare(`INSERT INTO user_preferences (user_id,theme_key,accent_color,ui_zoom,updated_at) VALUES (?,?,?,?,datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET theme_key=excluded.theme_key,accent_color=excluded.accent_color,ui_zoom=excluded.ui_zoom,updated_at=datetime('now')`)
      .bind(user.id,theme,accent,zoom).run();
    await audit(env,user,'user',user.id,'appearance_preferences_updated',{theme_key:theme,ui_zoom:zoom,custom_accent:Boolean(accent)});
    return json({ok:true,preferences:{theme_key:theme,accent_color:accent,ui_zoom:zoom}});
  }

  if (path === '/api/dashboard' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const isMaster = user.role === 'master';
    const [players, chars, scenes, cards, events, rules] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE status='active'").first(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM scene_characters').first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM scenes WHERE status='active'").first(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM card_catalog WHERE available=1').first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE status IN ('scheduled','ongoing')").first(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM rules_pages WHERE is_published=1').first()
    ]);
    const recent = await env.DB.prepare(`SELECT a.id,a.target_type,a.target_id,a.action,a.details_json,a.created_at,u.display_name AS actor
      FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC LIMIT 8`).all();
    return json({ counts: { players: players.n, sceneCharacters: chars.n, activeScenes: scenes.n, cards: cards.n, upcomingEvents: events.n, rules }, recent: recent.results || [], role: user.role, master: isMaster });
  }

  if (path === '/api/players' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,u.role,u.status,u.whatsapp,u.whatsapp_visible,u.avatar_url,u.cover_url,
      sc.id AS scene_character_id,sc.name AS scene_name,sc.race AS scene_race,sc.sub_race AS scene_sub_race,sc.profile_visibility AS scene_profile_visibility, COALESCE(NULLIF(co.custom_name,''),cc.name) AS card_name, t.name AS team_name
      FROM users u LEFT JOIN scene_characters sc ON sc.user_id=u.id
      LEFT JOIN active_cards ac ON ac.user_id=u.id LEFT JOIN card_catalog cc ON cc.id=ac.card_id LEFT JOIN card_ownership co ON co.user_id=u.id AND co.card_id=ac.card_id
      LEFT JOIN team_members tm ON tm.user_id=u.id LEFT JOIN teams t ON t.id=tm.team_id
      WHERE (u.status='active' OR ?='master') ORDER BY u.display_name`).bind(user.role).all();
    const result = [];
    for (const r of (rows.results || [])) {
      const item = { ...r };
      if (user.role !== 'master' && r.id !== user.id && !r.whatsapp_visible) item.whatsapp = null;
      else if (r.whatsapp) item.whatsapp = await decryptContact(r.whatsapp, env);
      delete item.whatsapp_visible;
      result.push(item);
    }
    return json({ players: result });
  }

  if (path === '/api/admin/players' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT id,username,display_name,role,status,created_at,must_change_password FROM users ORDER BY CASE WHEN role='master' THEN 0 ELSE 1 END,created_at DESC`).all();
    return json({ players: rows.results || [] });
  }

  const adminPlayerMatch = path.match(/^\/api\/admin\/players\/([^/]+)$/);
  if (adminPlayerMatch && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const playerId = decodeURIComponent(adminPlayerMatch[1]);
    const target = await env.DB.prepare(`SELECT id,username,display_name,role,status,whatsapp,whatsapp_visible,avatar_url,cover_url,created_at,must_change_password FROM users WHERE id=?`).bind(playerId).first();
    if (!target) return fail('Conta não encontrada.', 404);
    if (target.whatsapp) target.whatsapp = await decryptContact(target.whatsapp, env);
    const scene = await env.DB.prepare(`SELECT sc.*,sa.hp,sa.hp_max,sa.strength,sa.physical_resistance,sa.vigor,sa.intelligence,sa.perception,sb.hunger,sb.thirst,sb.sleep
      FROM scene_characters sc LEFT JOIN scene_attributes sa ON sa.character_id=sc.id
      LEFT JOIN survival_bars sb ON sb.character_id=sc.id WHERE sc.user_id=?`).bind(playerId).first();
    const sceneAbilities = scene ? await env.DB.prepare('SELECT * FROM scene_character_abilities WHERE character_id=? ORDER BY created_at DESC').bind(scene.id).all() : { results: [] };
    const sceneItems = scene ? await env.DB.prepare('SELECT i.*,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? ORDER BY i.item_name').bind(scene.id).all() : { results: [] };
    const ownedRows = await env.DB.prepare(`SELECT o.id AS ownership_id,o.acquired_at,o.acquisition_note,o.custom_name,o.purchase_price,o.refunded_at,o.refund_amount,COALESCE(NULLIF(o.custom_name,''),c.name) AS display_name,c.id AS card_id,c.name,c.franchise,c.description,c.image_url,c.ficha,c.rarity,
      CASE WHEN a.card_id IS NULL THEN 0 ELSE 1 END AS active
      FROM card_ownership o JOIN card_catalog c ON c.id=o.card_id LEFT JOIN active_cards a ON a.user_id=o.user_id AND a.card_id=o.card_id
      WHERE o.user_id=? ORDER BY c.name`).bind(playerId).all();
    const ownedCards = [];
    for (const card of (ownedRows.results || [])) {
      const [attributes, abilities, items] = await Promise.all([
        env.DB.prepare('SELECT * FROM card_character_attributes WHERE ownership_id=? ORDER BY sort_order,name').bind(card.ownership_id).all(),
        env.DB.prepare('SELECT * FROM card_character_abilities WHERE ownership_id=? ORDER BY created_at DESC').bind(card.ownership_id).all(),
        env.DB.prepare('SELECT * FROM card_character_items WHERE ownership_id=? ORDER BY name').bind(card.ownership_id).all()
      ]);
      ownedCards.push({ ...card, attributes: attributes.results || [], abilities: abilities.results || [], items: items.results || [] });
    }
    const [catalog,cardWallet,cardTotals,lastSwitch,activeCardRow] = await Promise.all([
      env.DB.prepare('SELECT id,name,franchise,rarity FROM card_catalog WHERE available=1 ORDER BY name').all(),
      env.DB.prepare('SELECT balance FROM card_wallets WHERE user_id=?').bind(playerId).first(),
      env.DB.prepare('SELECT COUNT(*) AS owned_count,COALESCE(SUM(purchase_price),0) AS total_spent,COALESCE(SUM(refund_amount),0) AS total_refunded FROM card_ownership WHERE user_id=?').bind(playerId).first(),
      env.DB.prepare('SELECT * FROM card_switch_history WHERE user_id=? ORDER BY created_at DESC LIMIT 1').bind(playerId).first(),
      env.DB.prepare('SELECT a.card_id,a.updated_at,c.name,c.franchise FROM active_cards a JOIN card_catalog c ON c.id=a.card_id WHERE a.user_id=?').bind(playerId).first()
    ]);
    return json({ player: target, sceneCharacter: scene || null, sceneAbilities: sceneAbilities.results || [], sceneItems: sceneItems.results || [], ownedCards, cardCatalog: catalog.results || [], cardWallet:Number(cardWallet?.balance||0), cardTotals:{ownedCount:Number(cardTotals?.owned_count||0),totalSpent:Number(cardTotals?.total_spent||0),totalRefunded:Number(cardTotals?.total_refunded||0),netSpent:Math.max(0,Number(cardTotals?.total_spent||0)-Number(cardTotals?.total_refunded||0))}, cardLastSwitchAt:lastSwitch?.created_at||activeCardRow?.updated_at||null, cardNextFreeSwitchAt:activeCardRow?.updated_at?addDaysIso(activeCardRow.updated_at,30):null, cardSwitchHistory:lastSwitch?await env.DB.prepare(`SELECT h.*,a.name AS from_name,b.name AS to_name FROM card_switch_history h LEFT JOIN card_catalog a ON a.id=h.from_card_id LEFT JOIN card_catalog b ON b.id=h.to_card_id WHERE h.user_id=? ORDER BY h.created_at DESC LIMIT 20`).bind(playerId).all().then(x=>x.results||[]):[] });
  }

  const adminPlayerProfileMatch = path.match(/^\/api\/admin\/players\/([^/]+)\/profile$/);
  if (adminPlayerProfileMatch && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const playerId = decodeURIComponent(adminPlayerProfileMatch[1]);
    const target = await env.DB.prepare('SELECT id,username,display_name,status FROM users WHERE id=?').bind(playerId).first();
    if (!target) return fail('Conta não encontrada.', 404);
    const data = await bodyJson(request) || {};
    const username = safeText(data.username, 40);
    const displayName = safeText(data.display_name, 80);
    const status = safeText(data.status, 20) || target.status;
    const avatarUrl = Object.prototype.hasOwnProperty.call(data, 'avatar_url') ? safeImageUrl(data.avatar_url) : null;
    const coverUrl = Object.prototype.hasOwnProperty.call(data, 'cover_url') ? safeImageUrl(data.cover_url) : null;
    if (avatarUrl?.startsWith('/api/media/account-profile/') && !avatarUrl.startsWith(`/api/media/account-profile/${playerId}/avatar/`)) return fail('A foto de perfil não pertence a esta conta.',403);
    if (coverUrl?.startsWith('/api/media/account-profile/') && !coverUrl.startsWith(`/api/media/account-profile/${playerId}/cover/`)) return fail('A capa do perfil não pertence a esta conta.',403);
    if (username && !/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) return fail('Nome de usuário inválido. Use de 3 a 40 caracteres: letras sem acento, números, ponto, _ ou hífen.');
    if (displayName.length < 2) return fail('O nome de exibição precisa ter pelo menos 2 caracteres.');
    if (!['active','suspended','archived'].includes(status)) return fail('Estado da conta inválido.');
    if (playerId === user.id && status !== 'active') return fail('Você não pode suspender ou arquivar sua própria conta de Mestre.');
    if (username) {
      const duplicate = await env.DB.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE AND id<>?').bind(username, playerId).first();
      if (duplicate) return fail('Este nome de usuário já está em uso.', 409);
    }
    const updates = ['username=?','display_name=?','status=?'];
    const values = [username || target.username, displayName, status];
    if (Object.prototype.hasOwnProperty.call(data, 'whatsapp')) {
      const phone = safeText(data.whatsapp, 30).replace(/[^+0-9]/g, '');
      let encrypted = null;
      if (phone) { try { encrypted = await encryptContact(phone, env); } catch (e) { return fail(e.message, 503); } }
      updates.push('whatsapp=?'); values.push(encrypted);
    }
    if (Object.prototype.hasOwnProperty.call(data, 'whatsapp_visible')) {
      updates.push('whatsapp_visible=?'); values.push(data.whatsapp_visible === true ? 1 : 0);
    }
    if (avatarUrl !== null) { updates.push('avatar_url=?'); values.push(avatarUrl); }
    if (coverUrl !== null) { updates.push('cover_url=?'); values.push(coverUrl); }
    values.push(playerId);
    try {
      await env.DB.prepare(`UPDATE users SET ${updates.join(',')} WHERE id=?`).bind(...values).run();
    } catch (e) {
      if (/UNIQUE|constraint/i.test(String(e?.message || ''))) return fail('Este nome de usuário já está em uso.', 409);
      throw e;
    }
    await audit(env, user, 'user', playerId, 'admin_profile_updated', { username: username || target.username, display_name: displayName, status });
    return json({ ok: true });
  }

  const adminPlayerSceneMatch = path.match(/^\/api\/admin\/players\/([^/]+)\/scene$/);
  if (adminPlayerSceneMatch && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const playerId = decodeURIComponent(adminPlayerSceneMatch[1]);
    const target = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(playerId).first();
    if (!target) return fail('Conta não encontrada.', 404);
    const data = await bodyJson(request) || {};
    const name = safeText(data.name, 100);
    if (!name) return fail('Informe o nome do personagem de Cena.');
    const existing = await env.DB.prepare('SELECT id,state,character_class,power_category FROM scene_characters WHERE user_id=?').bind(playerId).first();
    const race=safeText(data.race,80), subRace=safeText(data.sub_race,100);
    const raceType=['Puro','Híbrido','Artificial','Alterado'].includes(data.race_type)?data.race_type:'Puro';
    const powerCategories=['F-','F','F+','E-','E','E+','D-','D','D+','C-','C','C+','B-','B','B+','A-','A','A+','S-','S','S+','SS-','SS','SS+','SSS-','SSS','SSS+','X','HX'];
    const currentCategory=existing?.power_category||'F-';
    const category=powerCategories.includes(String(data.power_category))?String(data.power_category):currentCategory;
    if (!race || !subRace) return fail('Informe a raça e a sub-raça do personagem.');
    const validSubrace=await env.DB.prepare('SELECT id FROM race_subraces WHERE race=? AND name=? AND is_active=1').bind(race,subRace).first();
    if(!validSubrace) return fail('A sub-raça selecionada não pertence à raça escolhida.');
    if (existing) {
      const visibility=data.profile_visibility==='public'?'public':'private';
      const inventoryVisibility=['hidden','all','selected'].includes(data.inventory_visibility)?data.inventory_visibility:'hidden';
      const coverImageUrl = Object.prototype.hasOwnProperty.call(data,'cover_image_url') ? safeImageUrl(data.cover_image_url) : null;
      if (coverImageUrl?.startsWith('/api/media/scene-profile/') && !coverImageUrl.startsWith(`/api/media/scene-profile/${playerId}/cover/`)) return fail('A capa do personagem não pertence a esta conta.',403);
      await env.DB.prepare(`UPDATE scene_characters SET name=?,race=?,sub_race=?,race_type=?,power_category=?,character_class=?,backstory=?,image_url=?,cover_image_url=COALESCE(?,cover_image_url),state=?,approximate_age=?,appearance=?,fame=?,preferred_fighting_style=?,profile_visibility=?,show_attributes_public=?,show_abilities_public=?,show_pets_public=?,inventory_visibility=?,world_known_next_at=CASE WHEN ?='public' THEN NULL ELSE datetime('now','+30 days') END,updated_at=datetime('now') WHERE id=?`)
        .bind(name, race, subRace, raceType, category, safeText(data.character_class,80), safeText(data.backstory,5000), safeImageUrl(data.image_url), coverImageUrl, safeText(data.state,40) || existing.state || 'active', safeText(data.approximate_age,60), safeText(data.appearance,1200), safeText(data.fame,500), safeText(data.preferred_fighting_style,300), visibility, data.show_attributes_public===true?1:0, data.show_abilities_public===true?1:0, data.show_pets_public===true?1:0, inventoryVisibility, visibility, existing.id).run();
      await audit(env, user, 'scene_character', existing.id, 'admin_scene_profile_updated', { playerId, name, race, subRace, raceType, category, visibility, inventoryVisibility });
      return json({ ok:true, id:existing.id, created:false });
    }
    if (!race || !subRace) return fail('Informe a raça e a sub-raça do personagem.');
    const characterId = uid();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO scene_characters (id,user_id,name,race,sub_race,race_type,power_category,character_class,backstory,image_url,cover_image_url,state,world_known_next_at) VALUES (?,?,?,?,?,?, 'F-',?,?,?,?,?,datetime('now','+30 days'))`)
        .bind(characterId, playerId, name, race, subRace, raceType, safeText(data.character_class,80), safeText(data.backstory,5000), safeImageUrl(data.image_url), safeImageUrl(data.cover_image_url), safeText(data.state,40) || 'active'),
      env.DB.prepare('INSERT INTO scene_attributes (character_id) VALUES (?)').bind(characterId),
      env.DB.prepare('INSERT INTO survival_bars (character_id) VALUES (?)').bind(characterId)
    ]);
    await audit(env, user, 'scene_character', characterId, 'admin_scene_profile_created', { playerId, name });
    return json({ ok:true, id:characterId, created:true }, 201);
  }
  if (path === '/api/admin/players' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const username = safeText(data?.username, 40);
    const displayName = safeText(data?.display_name, 80);
    if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) return fail('Nome de usuário inválido.');
    if (!displayName) return fail('Informe o nome de exibição.');
    // Generate a one-time credential on the server; it is returned only in this response.
    const temporaryPassword = generateTemporaryPassword(data?.temporary_name || displayName);
    const id = uid();
    try {
      const passwordHash = await hashPassword(temporaryPassword);
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO users (id,username,display_name,password_hash,role,must_change_password) VALUES (?,?,?,?, 'player',1)`)
          .bind(id, username, displayName, passwordHash),
        env.DB.prepare('INSERT INTO scene_wallets (user_id,balance) VALUES (?,0)').bind(id),
        env.DB.prepare('INSERT INTO card_wallets (user_id,balance) VALUES (?,0)').bind(id),
        env.DB.prepare(`INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,details_json) VALUES (?,?,'user',?,'player_created_with_temporary_password',?)`)
          .bind(uid(), user.id, id, JSON.stringify({ username, mustChangePassword: true }))
      ]);
      return json({ ok: true, id, username, temporaryPassword, requiresPasswordChange: true }, 201);
    } catch (e) {
      const message = String(e?.message || '');
      if (/UNIQUE|constraint/i.test(message)) return fail('Este nome de usuário já está cadastrado. Escolha outro.', 409);
      console.error(JSON.stringify({ component:'player-provisioning', event:'create_failed', errorName:e?.name||'Error', errorMessage:message.slice(0,300) }));
      return fail('Não foi possível criar a conta. Confira os logs do Worker.', 500);
    }
  }


  const temporaryResetMatch = path.match(/^\/api\/admin\/players\/([^/]+)\/temporary-password$/);
  if (temporaryResetMatch && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const playerId = decodeURIComponent(temporaryResetMatch[1]);
    const target = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,
      COALESCE(NULLIF(sc.name,''),NULLIF(cc.name,''),u.display_name) AS temporary_name
      FROM users u LEFT JOIN scene_characters sc ON sc.user_id=u.id
      LEFT JOIN active_cards ac ON ac.user_id=u.id LEFT JOIN card_catalog cc ON cc.id=ac.card_id
      WHERE u.id=? AND u.role='player'`).bind(playerId).first();
    if (!target) return fail('Jogador não encontrado.', 404);
    const temporaryPassword = generateTemporaryPassword(target.temporary_name);
    const passwordHash = await hashPassword(temporaryPassword);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET password_hash=?,must_change_password=1,temporary_password_used=0 WHERE id=? AND role='player'").bind(passwordHash, playerId),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(playerId),
      env.DB.prepare(`INSERT INTO audit_logs (id,actor_user_id,target_type,target_id,action,details_json) VALUES (?,?,'user',?,'temporary_password_reissued',?)`)
        .bind(uid(), user.id, playerId, JSON.stringify({ username: target.username }))
    ]);
    return json({ ok:true, id:playerId, username:target.username, displayName:target.display_name, temporaryPassword, requiresPasswordChange:true });
  }

  if (path === '/api/scene-characters/profile' && method === 'GET') {
    const authError=requireRole(user); if(authError) return authError;
    const id=safeText(url.searchParams.get('id'),80);
    if(!id) return fail('Informe o personagem.',400);
    const scene=await env.DB.prepare(`SELECT sc.*,u.display_name AS player_name FROM scene_characters sc JOIN users u ON u.id=sc.user_id WHERE sc.id=?`).bind(id).first();
    if(!scene) return fail('Personagem não encontrado.',404);
    const ownerOrMaster=user.role==='master'||scene.user_id===user.id;
    let access=ownerOrMaster?'full':scene.profile_visibility==='public'?'public':'hidden';
    let rumor={};
    if(!ownerOrMaster && access==='hidden'){
      try{rumor=JSON.parse(scene.world_known_json||'{}')||{};}catch{rumor={};}
      const due=scene.world_known_next_at && Date.parse(String(scene.world_known_next_at).replace(' ','T')+'Z')<=Date.now();
      if(due){
        const currentStage=Math.max(0,Math.min(3,Number(scene.world_known_stage||0)));
        const nextStage=currentStage>=3?3:currentStage+1;
        const publicFacts={
          name:scene.name,
          race:scene.race,
          sub_race:scene.sub_race,
          approximate_age:scene.approximate_age,
          appearance:scene.appearance,
          fame:scene.fame,
          preferred_fighting_style:scene.preferred_fighting_style,
          image_url:scene.image_url
        };
        const stageFields=nextStage===1
          ? ['name','race']
          : nextStage===2
            ? ['name','race','sub_race','approximate_age','appearance']
            : Object.keys(publicFacts);
        for(const fieldName of stageFields) rumor[fieldName]=publicFacts[fieldName]||'';
        const nextAt=nextStage<3?`datetime('now','+30 days')`:'NULL';
        await env.DB.prepare(`UPDATE scene_characters SET world_known_json=?,world_known_stage=?,world_known_updated_at=datetime('now'),world_known_next_at=${nextAt} WHERE id=?`)
          .bind(JSON.stringify(rumor),nextStage,id).run();
      }
      if(Object.values(rumor).some(value=>String(value||'').trim())) access='rumor';
    }
    const phrases=['Tome cuidado com o inesperado.','É bom ter cautela com o que este personagem prefere esconder.','Há mais sobre ele do que se comenta em público.','Algumas histórias sobre este personagem ainda não foram confirmadas.'];
    if(access==='hidden') return json({access,character:null,attributes:[],abilities:[],pets:[],inventory:[],rumorText:phrases[(Date.now()>>>4)%phrases.length],message:'Este personagem mantém sua identidade reservada. Ainda não existem informações suficientes conhecidas pelo mundo.'});
    let character;
    if(access==='rumor') character={name:rumor.name,approximate_age:rumor.approximate_age,appearance:rumor.appearance,race:rumor.race,sub_race:rumor.sub_race,fame:rumor.fame,preferred_fighting_style:rumor.preferred_fighting_style,image_url:rumor.image_url||''};
    else character={id:scene.id,name:scene.name,race:scene.race,sub_race:scene.sub_race,race_type:scene.race_type,power_category:scene.power_category,character_class:scene.character_class,approximate_age:scene.approximate_age,appearance:scene.appearance,fame:scene.fame,preferred_fighting_style:scene.preferred_fighting_style,backstory:scene.backstory,image_url:scene.image_url,cover_image_url:scene.cover_image_url,profile_visibility:scene.profile_visibility,inventory_visibility:scene.inventory_visibility,show_attributes_public:!!scene.show_attributes_public,show_abilities_public:!!scene.show_abilities_public,show_pets_public:!!scene.show_pets_public};
    let attributes=[],abilities=[],pets=[],inventory=[];
    if(ownerOrMaster || (access==='public'&&scene.show_attributes_public)){
      const row=await env.DB.prepare('SELECT hp,hp_max,strength,physical_resistance,vigor,intelligence,perception FROM scene_attributes WHERE character_id=?').bind(id).first();
      if(row) attributes=Object.entries(row).map(([name,value])=>({name,value}));
    }
    if(ownerOrMaster || (access==='public'&&scene.show_abilities_public)){
      const rows=ownerOrMaster
        ? await env.DB.prepare('SELECT id,name,category,description,is_public FROM scene_character_abilities WHERE character_id=? ORDER BY created_at DESC').bind(id).all()
        : await env.DB.prepare('SELECT id,name,category,description,is_public FROM scene_character_abilities WHERE character_id=? AND is_public=1 ORDER BY created_at DESC').bind(id).all();
      abilities=rows.results||[];
    }
    if(ownerOrMaster || (access==='public'&&scene.show_pets_public)){
      const rows=ownerOrMaster
        ? await env.DB.prepare(`SELECT p.id,p.name,p.species,p.description,p.image_url,p.capabilities_text,p.restrictions_text,cp.relationship,cp.is_public FROM character_pets cp JOIN pets p ON p.id=cp.pet_id WHERE cp.character_id=? ORDER BY p.name`).bind(id).all()
        : await env.DB.prepare(`SELECT p.id,p.name,p.species,p.description,p.image_url,p.capabilities_text,p.restrictions_text,cp.relationship,cp.is_public FROM character_pets cp JOIN pets p ON p.id=cp.pet_id WHERE cp.character_id=? AND cp.is_public=1 ORDER BY p.name`).bind(id).all();
      pets=rows.results||[];
      for(const pet of pets){const pa=await env.DB.prepare('SELECT name,category,description FROM pet_abilities WHERE pet_id=? ORDER BY created_at DESC').bind(pet.id).all();pet.abilities=pa.results||[];}
    }
    if(ownerOrMaster){
      const rows=await env.DB.prepare(`SELECT i.*,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? ORDER BY i.item_name`).bind(id).all();inventory=rows.results||[];
    } else if(access==='public' && scene.inventory_visibility!=='hidden'){
      const sql=scene.inventory_visibility==='all'
        ? `SELECT i.id,i.item_name,i.category,i.quantity,i.description,i.is_public,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? ORDER BY i.item_name`
        : `SELECT i.id,i.item_name,i.category,i.quantity,i.description,i.is_public,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? AND i.is_public=1 ORDER BY i.item_name`;
      inventory=(await env.DB.prepare(sql).bind(id).all()).results||[];
    }
    return json({access,character,attributes,abilities,pets,inventory,rumorText:access==='rumor'?'O mundo conhece fragmentos desta história, mas nem todos os detalhes foram confirmados.':'',inventoryHidden:!ownerOrMaster&&(access!=='public'||scene.inventory_visibility==='hidden'),inventoryMessage:phrases[(Date.now()>>>5)%phrases.length]});
  }

  const sceneProfileMatch=path.match(/^\/api\/scene-characters\/([^/]+)\/profile$/);
  if(sceneProfileMatch && method==='PATCH'){
    const authError=requireRole(user);if(authError)return authError;
    const id=decodeURIComponent(sceneProfileMatch[1]);
    const scene=await env.DB.prepare('SELECT id,user_id,world_known_json FROM scene_characters WHERE id=?').bind(id).first();
    if(!scene)return fail('Personagem não encontrado.',404);
    if(user.role!=='master'&&scene.user_id!==user.id)return fail('Sem permissão para editar este perfil.',403);
    const data=await bodyJson(request)||{};
    const visibility=data.profile_visibility==='public'?'public':'private';
    const inventoryVisibility=['hidden','all','selected'].includes(data.inventory_visibility)?data.inventory_visibility:'hidden';
    const imageUrl=safeImageUrl(data.image_url);
    const coverImageUrl=Object.prototype.hasOwnProperty.call(data,'cover_image_url')?safeImageUrl(data.cover_image_url):null;
    if(imageUrl.startsWith('/api/media/scene-profile/')&&!imageUrl.startsWith(`/api/media/scene-profile/${scene.user_id}/`))return fail('A imagem enviada não pertence a esta conta.',403);
    if(coverImageUrl?.startsWith('/api/media/scene-profile/')&&!coverImageUrl.startsWith(`/api/media/scene-profile/${scene.user_id}/cover/`))return fail('A capa do personagem não pertence a esta conta.',403);
    const fields={approximate_age:safeText(data.approximate_age,60),appearance:safeText(data.appearance,1200),fame:safeText(data.fame,500),preferred_fighting_style:safeText(data.preferred_fighting_style,300),backstory:safeText(data.backstory,5000)};
    await env.DB.prepare(`UPDATE scene_characters SET approximate_age=?,appearance=?,fame=?,preferred_fighting_style=?,backstory=?,image_url=?,cover_image_url=COALESCE(?,cover_image_url),profile_visibility=?,show_attributes_public=?,show_abilities_public=?,show_pets_public=?,inventory_visibility=?,world_known_next_at=CASE WHEN ?='public' THEN NULL ELSE datetime('now','+30 days') END,updated_at=datetime('now') WHERE id=?`)
      .bind(fields.approximate_age,fields.appearance,fields.fame,fields.preferred_fighting_style,fields.backstory,imageUrl,coverImageUrl,visibility,data.show_attributes_public===true?1:0,data.show_abilities_public===true?1:0,data.show_pets_public===true?1:0,inventoryVisibility,visibility,id).run();
    await audit(env,user,'scene_character',id,'scene_public_profile_updated',{visibility,inventoryVisibility});
    return json({ok:true});
  }

  if (path === '/api/characters' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT sc.*,u.display_name AS player_name,sa.hp,sa.hp_max,sa.strength,sa.physical_resistance,sa.vigor,sa.intelligence,sa.perception,sb.hunger,sb.thirst,sb.sleep
        FROM scene_characters sc JOIN users u ON u.id=sc.user_id LEFT JOIN scene_attributes sa ON sa.character_id=sc.id
        LEFT JOIN survival_bars sb ON sb.character_id=sc.id ORDER BY sc.name`).all()
      : await env.DB.prepare(`SELECT sc.*,u.display_name AS player_name,sa.hp,sa.hp_max,sa.strength,sa.physical_resistance,sa.vigor,sa.intelligence,sa.perception,sb.hunger,sb.thirst,sb.sleep
        FROM scene_characters sc JOIN users u ON u.id=sc.user_id LEFT JOIN scene_attributes sa ON sa.character_id=sc.id
        LEFT JOIN survival_bars sb ON sb.character_id=sc.id WHERE sc.user_id=?`).bind(user.id).all();
    return json({ characters: rows.results || [] });
  }

  if (path === '/api/characters/scene' && method === 'PUT') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request);
    const ownerId = user.role === 'master' && data?.user_id ? safeText(data.user_id, 80) : user.id;
    if (user.role === 'master' && data?.user_id) {
      const exists = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(ownerId).first();
      if (!exists) return fail('Jogador não encontrado.', 404);
    }
    const name = safeText(data?.name, 100);
    if (!name) return fail('Informe o nome do personagem.');
    const race=safeText(data.race,80); const subRace=safeText(data.sub_race,100); const raceType=['Puro','Híbrido','Artificial','Alterado'].includes(data.race_type)?data.race_type:'Puro';
    if (!race || !subRace) return fail('Escolha uma raça e uma sub-raça antes de criar a ficha.');
    const validSubrace=await env.DB.prepare('SELECT id FROM race_subraces WHERE race=? AND name=? AND is_active=1').bind(race,subRace).first();
    if(!validSubrace) return fail('A sub-raça selecionada não pertence à raça escolhida. Atualize o catálogo e tente novamente.');
    const existing = await env.DB.prepare('SELECT id,character_class FROM scene_characters WHERE user_id=?').bind(ownerId).first();
    if (existing) {
      if (user.role !== 'master' && ownerId !== user.id) return fail('Sem permissão.', 403);
      const classValue = user.role==='master' ? safeText(data.character_class,80) : existing.character_class;
      await env.DB.prepare(`UPDATE scene_characters SET name=?,race=?,sub_race=?,race_type=?,character_class=?,backstory=?,image_url=?,updated_at=datetime('now') WHERE id=?`)
        .bind(name,race,subRace,raceType,classValue,safeText(data.backstory,5000),safeImageUrl(data.image_url),existing.id).run();
      await audit(env,user,'scene_character',existing.id,'character_profile_updated',{name,race,subRace,raceType});
      return json({ok:true,id:existing.id,updated:true});
    }
    const id = uid();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO scene_characters (id,user_id,name,race,sub_race,race_type,power_category,character_class,backstory,image_url,world_known_next_at) VALUES (?,?,?,?,?,?,'F-',?,?,?,datetime('now','+30 days'))`)
        .bind(id,ownerId,name,race,subRace,raceType,user.role==='master'?safeText(data.character_class,80):'',safeText(data.backstory,5000),safeImageUrl(data.image_url)),
      env.DB.prepare('INSERT INTO scene_attributes (character_id) VALUES (?)').bind(id),
      env.DB.prepare('INSERT INTO survival_bars (character_id) VALUES (?)').bind(id)
    ]);
    await audit(env, user, 'scene_character', id, 'scene_character_created', { ownerId, name });
    return json({ ok: true, id, created: true }, 201);
  }

  if (path.startsWith('/api/admin/characters/') && path.endsWith('/attributes') && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = path.split('/')[4];
    const data = await bodyJson(request);
    const fields = ['hp','hp_max','strength','physical_resistance','vigor','intelligence','perception'];
    const bars = ['hunger','thirst','sleep'];
    const sets = []; const values = [];
    for (const f of fields) if (data && data[f] !== undefined) { const v = asInt(data[f], -1); if (v < 0 || (f === 'vigor' && v > 100) || (f === 'hp' && data.hp_max !== undefined && v > asInt(data.hp_max, 0))) return fail(`Valor inválido para ${f}.`); sets.push(`${f}=?`); values.push(v); }
    const barSets = []; const barValues = [];
    for (const f of bars) if (data && data[f] !== undefined) { const v = asInt(data[f], -1); if (v < 0 || v > 100) return fail(`Valor inválido para ${f}.`); barSets.push(`${f}=?`); barValues.push(v); }
    if (!sets.length && !barSets.length) return fail('Nenhuma alteração informada.');
    const exists = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(id).first();
    if (!exists) return fail('Personagem não encontrado.', 404);
    const statements = [];
    if (sets.length) statements.push(env.DB.prepare(`UPDATE scene_attributes SET ${sets.join(',')},updated_at=datetime('now') WHERE character_id=?`).bind(...values, id));
    if (barSets.length) statements.push(env.DB.prepare(`UPDATE survival_bars SET ${barSets.join(',')},updated_at=datetime('now') WHERE character_id=?`).bind(...barValues, id));
    await env.DB.batch(statements);
    await audit(env, user, 'scene_character', id, 'attributes_updated', data);
    return json({ ok: true });
  }

  const adjustCharacterMatch = path.match(/^\/api\/admin\/characters\/([^/]+)\/adjust$/);
  if (adjustCharacterMatch && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const characterId = decodeURIComponent(adjustCharacterMatch[1]);
    const data = await bodyJson(request);
    const field = safeText(data?.field, 40);
    const delta = asInt(data?.delta, NaN);
    const attributeFields = new Set(['hp','hp_max','strength','physical_resistance','vigor','intelligence','perception']);
    const survivalFields = new Set(['hunger','thirst','sleep']);
    const table = attributeFields.has(field) ? 'scene_attributes' : survivalFields.has(field) ? 'survival_bars' : '';
    if (!table || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100000) return fail('Atributo ou quantidade inválida.');
    const exists = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!exists) return fail('Personagem não encontrado.', 404);
    const currentRow = await env.DB.prepare(`SELECT ${field} AS current_value${field === 'hp' ? ',hp_max' : ''} FROM ${table} WHERE character_id=?`).bind(characterId).first();
    if (!currentRow) return fail('Ficha do personagem não encontrada.', 404);
    let next = Number(currentRow.current_value) + delta;
    if (field === 'vigor' || survivalFields.has(field)) next = clamp(next, 0, 100);
    else if (field === 'hp_max') next = Math.max(1, next);
    else if (field === 'hp') next = clamp(next, 0, Number(currentRow.hp_max || 100));
    else next = Math.max(0, next);
    if (field === 'hp_max') {
      await env.DB.prepare(`UPDATE scene_attributes SET hp_max=?, hp=MIN(hp,?), updated_at=datetime('now') WHERE character_id=?`).bind(next, next, characterId).run();
    } else {
      await env.DB.prepare(`UPDATE ${table} SET ${field}=?, updated_at=datetime('now') WHERE character_id=?`).bind(next, characterId).run();
    }
    await audit(env, user, 'scene_character', characterId, 'character_value_adjusted', { field, previous: Number(currentRow.current_value), next, delta });
    return json({ ok: true, field, previous: Number(currentRow.current_value), value: next, delta });
  }

  if (path === '/api/character-abilities' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT a.*,sc.name AS character_name,u.display_name AS player_name FROM scene_character_abilities a JOIN scene_characters sc ON sc.id=a.character_id JOIN users u ON u.id=sc.user_id ORDER BY sc.name,a.created_at DESC`).all()
      : await env.DB.prepare(`SELECT a.*,sc.name AS character_name FROM scene_character_abilities a JOIN scene_characters sc ON sc.id=a.character_id WHERE sc.user_id=? ORDER BY a.created_at DESC`).bind(user.id).all();
    return json({ abilities: rows.results || [] });
  }

  if (path === '/api/admin/character-abilities' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80);
    const name = safeText(data?.name, 120);
    if (!characterId || !name) return fail('Personagem e nome da habilidade são obrigatórios.');
    const character = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!character) return fail('Personagem não encontrado.', 404);
    const id = uid();
    await env.DB.prepare(`INSERT INTO scene_character_abilities (id,character_id,name,category,description,created_by) VALUES (?,?,?,?,?,?)`)
      .bind(id, characterId, name, safeText(data?.category, 60) || 'Habilidade', safeText(data?.description, 2000), user.id).run();
    await audit(env, user, 'scene_character_ability', id, 'character_ability_added', { characterId, name });
    return json({ ok: true, id }, 201);
  }

  const sceneAbilityDeleteMatch = path.match(/^\/api\/admin\/character-abilities\/([^/]+)$/);
  if (sceneAbilityDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = decodeURIComponent(sceneAbilityDeleteMatch[1]);
    const ability = await env.DB.prepare('SELECT id,character_id,name FROM scene_character_abilities WHERE id=?').bind(id).first();
    if (!ability) return fail('Habilidade não encontrada.', 404);
    await env.DB.prepare('DELETE FROM scene_character_abilities WHERE id=?').bind(id).run();
    await audit(env, user, 'scene_character_ability', id, 'character_ability_removed', { characterId:ability.character_id, name:ability.name });
    return json({ ok:true });
  }

  // Hylex World — all map editing is restricted to the Master.
  if (path === '/api/world/maps' && method === 'GET') {
    const authError=requireRole(user); if(authError)return authError;
    const parentId=safeText(url.searchParams.get('parent_id'),80);
    const maps=await env.DB.prepare(`SELECT m.*,p.name AS parent_name FROM world_maps m LEFT JOIN world_maps p ON p.id=m.parent_id ${parentId?'WHERE m.parent_id=?':'WHERE m.parent_id IS NULL'} ORDER BY m.sort_order,m.name`).bind(...(parentId?[parentId]:[])).all();
    const selected=safeText(url.searchParams.get('id'),80);
    let selectedMap=null,regions=[],markers=[];
    if(selected){selectedMap=await env.DB.prepare('SELECT * FROM world_maps WHERE id=?').bind(selected).first();regions=await env.DB.prepare('SELECT * FROM world_map_regions WHERE map_id=? ORDER BY name').bind(selected).all();markers=await env.DB.prepare('SELECT * FROM world_map_markers WHERE map_id=? ORDER BY name').bind(selected).all();}
    return json({maps:maps.results||[],selectedMap,regions:regions.results||[],markers:markers.results||[]});
  }
  if (path === '/api/world/maps' && method === 'POST') {
    const authError=requireRole(user,'master');if(authError)return authError;
    const d=await bodyJson(request)||{};const name=safeText(d.name,100);const level=['world','continent','kingdom','region','city','district','establishment'].includes(d.level)?d.level:'world';
    const parentId=safeText(d.parent_id,80)||null;const style=d.style==='vector'?'vector':'illustrated';const imageUrl=safeImageUrl(d.image_url||'');
    if(!name)return fail('Informe o nome do mapa.');if(!parentId&&level!=='world')return fail('O primeiro nível do atlas deve ser um mapa do mundo.');
    if(parentId){const parent=await env.DB.prepare('SELECT id,level FROM world_maps WHERE id=?').bind(parentId).first();if(!parent)return fail('Mapa superior não encontrado.',404);const order=['world','continent','kingdom','region','city','district','establishment'];if(order.indexOf(level)!==order.indexOf(parent.level)+1)return fail('O nível do submapa deve ser exatamente o próximo nível hierárquico do mapa superior.');}
    const id=uid();await env.DB.prepare('INSERT INTO world_maps(id,parent_id,name,level,style,description,image_url,created_by) VALUES(?,?,?,?,?,?,?,?)').bind(id,parentId,name,level,style,safeText(d.description,3000),imageUrl,user.id).run();
    await audit(env,user,'world_map',id,'world_map_created',{name,level,style});return json({ok:true,id},201);
  }
  const worldMapUpdateMatch=path.match(/^\/api\/world\/maps\/([^/]+)$/);
  if(worldMapUpdateMatch&&method==='PATCH'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldMapUpdateMatch[1]);const d=await bodyJson(request)||{};const existing=await env.DB.prepare('SELECT id FROM world_maps WHERE id=?').bind(id).first();if(!existing)return fail('Mapa não encontrado.',404);const name=safeText(d.name,100);if(!name)return fail('Informe o nome do mapa.');await env.DB.prepare(`UPDATE world_maps SET name=?,description=?,style=?,image_url=?,updated_at=datetime('now') WHERE id=?`).bind(name,safeText(d.description,3000),d.style==='vector'?'vector':'illustrated',safeImageUrl(d.image_url||''),id).run();await audit(env,user,'world_map',id,'world_map_updated',{name});return json({ok:true});}
  const worldMapMatch=path.match(/^\/api\/world\/maps\/([^/]+)$/);
  if(worldMapMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldMapMatch[1]);
    await env.DB.prepare('DELETE FROM world_maps WHERE id=?').bind(id).run();await audit(env,user,'world_map',id,'world_map_deleted',{});return json({ok:true});
  }
  if(path==='/api/world/regions'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const mapId=safeText(d.map_id,80),name=safeText(d.name,100);if(!mapId||!name)return fail('Selecione o mapa e informe o nome da região.');
    let polygon=[];try{if(Array.isArray(d.polygon))polygon=d.polygon.slice(0,200).map(p=>({x:clamp(Number(p.x)||0,0,1),y:clamp(Number(p.y)||0,0,1)}));else if(d.polygon_text)polygon=String(d.polygon_text).trim().split(/\s+/).slice(0,200).map(pair=>{const [x,y]=pair.split(',').map(Number);return{x:clamp(x||0,0,1),y:clamp(y||0,0,1)}}).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));}catch{}
    const id=uid();await env.DB.prepare(`INSERT INTO world_map_regions(id,map_id,name,polygon_json,color,wealth,security,development,commerce,cost_of_living,crime,resources_text,government,currency,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,mapId,name,JSON.stringify(polygon),/^#[0-9a-f]{6}$/i.test(d.color||'')?d.color:'#6d3b68',clamp(asInt(d.wealth),0,100),clamp(asInt(d.security,50),0,100),clamp(asInt(d.development),0,100),clamp(asInt(d.commerce),0,100),clamp(asInt(d.cost_of_living),0,100),clamp(asInt(d.crime),0,100),safeText(d.resources_text,1000),safeText(d.government,150),safeText(d.currency,80),safeText(d.notes,2000)).run();
    await audit(env,user,'world_region',id,'world_region_created',{mapId,name});return json({ok:true,id},201);
  }
  const worldRegionUpdateMatch=path.match(/^\/api\/world\/regions\/([^/]+)$/);
  if(worldRegionUpdateMatch&&method==='PATCH'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(worldRegionUpdateMatch[1]);const d=await bodyJson(request)||{};const name=safeText(d.name,100);if(!name)return fail('Informe o nome da região.');await env.DB.prepare(`UPDATE world_map_regions SET name=?,color=?,wealth=?,security=?,development=?,commerce=?,cost_of_living=?,crime=?,resources_text=?,government=?,currency=?,notes=? WHERE id=?`).bind(name,/^#[0-9a-f]{6}$/i.test(d.color||'')?d.color:'#6d3b68',clamp(asInt(d.wealth),0,100),clamp(asInt(d.security,50),0,100),clamp(asInt(d.development),0,100),clamp(asInt(d.commerce),0,100),clamp(asInt(d.cost_of_living),0,100),clamp(asInt(d.crime),0,100),safeText(d.resources_text,1000),safeText(d.government,150),safeText(d.currency,80),safeText(d.notes,2000),id).run();return json({ok:true});}
  const worldRegionMatch=path.match(/^\/api\/world\/regions\/([^/]+)$/);
  if(worldRegionMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;await env.DB.prepare('DELETE FROM world_map_regions WHERE id=?').bind(decodeURIComponent(worldRegionMatch[1])).run();return json({ok:true});}
  const worldMarkerMatch=path.match(/^\/api\/world\/markers\/([^/]+)$/);if(worldMarkerMatch&&method==='DELETE'){const authError=requireRole(user,'master');if(authError)return authError;await env.DB.prepare('DELETE FROM world_map_markers WHERE id=?').bind(decodeURIComponent(worldMarkerMatch[1])).run();return json({ok:true});}
  if(path==='/api/world/markers'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const mapId=safeText(d.map_id,80),name=safeText(d.name,100);if(!mapId||!name)return fail('Selecione o mapa e informe o ponto.');const id=uid();
    await env.DB.prepare('INSERT INTO world_map_markers(id,map_id,name,category,x,y,description) VALUES(?,?,?,?,?,?,?)').bind(id,mapId,name,safeText(d.category,40)||'poi',clamp(Number(d.x)||0.5,0,1),clamp(Number(d.y)||0.5,0,1),safeText(d.description,1500)).run();return json({ok:true,id},201);
  }

  // CARGOS — cadastro central e vínculos pertencentes à conta do usuário.
  if(path==='/api/my-roles'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;
    const mode=url.searchParams.get('mode')==='scene'?'scene':'card';
    return json({roles:await getAccountRoles(env,user.id,mode)});
  }
  if(path==='/api/admin/roles'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const [roles,assignments,players,permissions]=await Promise.all([
      env.DB.prepare('SELECT * FROM hv_roles ORDER BY category,hierarchy_order,name').all(),
      env.DB.prepare(`SELECT ur.*,u.display_name,u.username,r.name AS role_name,r.category,r.mode_scope AS role_mode_scope
        FROM hv_user_roles ur JOIN users u ON u.id=ur.user_id JOIN hv_roles r ON r.id=ur.role_id
        ORDER BY r.hierarchy_order,u.display_name`).all(),
      env.DB.prepare("SELECT id,username,display_name FROM users WHERE status='active' ORDER BY display_name").all(),
      env.DB.prepare('SELECT * FROM hv_role_permissions ORDER BY module,action').all()
    ]);
    return json({roles:roles.results||[],assignments:assignments.results||[],players:players.results||[],permissions:permissions.results||[]});
  }
  if(path==='/api/admin/roles'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const id=safeText(d.id,80)||uid(),name=safeText(d.name,80),category=['administrative','hierarchical','functional'].includes(d.category)?d.category:'functional';
    const modeScope=['scene','card','both'].includes(d.mode_scope)?d.mode_scope:'both';
    if(!name)return fail('Informe o nome do cargo.');
    if(category==='administrative')return fail('Cargos administrativos da plataforma não podem ser criados aqui. O Mestre é definido pela conta.');
    const duplicateName=await env.DB.prepare('SELECT id FROM hv_roles WHERE name=? COLLATE NOCASE AND id<>? LIMIT 1').bind(name,id).first();if(duplicateName)return fail('Já existe um cargo com esse nome. Edite ou reutilize o cargo existente.');
    await env.DB.prepare(`INSERT INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional,daily_salary,stack_salary,active)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,category=excluded.category,mode_scope=excluded.mode_scope,organization_key=excluded.organization_key,hierarchy_order=excluded.hierarchy_order,display_section=excluded.display_section,is_functional=excluded.is_functional,daily_salary=excluded.daily_salary,stack_salary=excluded.stack_salary,active=1,updated_at=datetime('now')`)
      .bind(id,name,safeText(d.description,1000),category,modeScope,safeText(d.organization_key,80)||'shared',clamp(asInt(d.hierarchy_order,999),0,9999),safeText(d.display_section,80)||'Membros',category==='functional'?1:0,category==='hierarchical'?clamp(asInt(d.daily_salary),0,2147483647):0,category==='hierarchical'&&d.stack_salary?1:0).run();
    await audit(env,user,'role',id,'role_saved',{name,category,modeScope});return json({ok:true,id});
  }
  const roleHistoryMatch=path.match(/^\/api\/admin\/roles\/([^/]+)\/history$/);
  if(roleHistoryMatch&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(roleHistoryMatch[1]);
    const rows=await env.DB.prepare(`SELECT a.id,a.target_type,a.target_id,a.action,a.details_json,a.created_at,u.display_name AS actor
      FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id
      WHERE (a.target_type='role' AND a.target_id=?) OR (a.target_type='user_role' AND json_extract(a.details_json,'$.roleId')=?)
      ORDER BY a.created_at DESC LIMIT 100`).bind(id,id).all();return json({history:rows.results||[]});
  }
  const roleEditMatch=path.match(/^\/api\/admin\/roles\/([^/]+)$/);
  if(roleEditMatch&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const id=decodeURIComponent(roleEditMatch[1]),d=await bodyJson(request)||{};
    const old=await env.DB.prepare('SELECT * FROM hv_roles WHERE id=?').bind(id).first();if(!old)return fail('Cargo não encontrado.',404);
    const name=safeText(d.name,80)||old.name,category=['hierarchical','functional'].includes(d.category)?d.category:old.category;
    const modeScope=['scene','card','both'].includes(d.mode_scope)?d.mode_scope:old.mode_scope;
    const duplicate=await env.DB.prepare('SELECT id FROM hv_roles WHERE name=? COLLATE NOCASE AND id<>?').bind(name,id).first();if(duplicate)return fail('Já existe outro cargo com esse nome.');
    await env.DB.prepare(`UPDATE hv_roles SET name=?,description=?,category=?,mode_scope=?,organization_key=?,hierarchy_order=?,display_section=?,is_functional=?,daily_salary=?,stack_salary=?,active=?,updated_at=datetime('now') WHERE id=?`)
      .bind(name,safeText(d.description,1000),category,modeScope,safeText(d.organization_key,80)||'shared',clamp(asInt(d.hierarchy_order,old.hierarchy_order),0,9999),safeText(d.display_section,80)||'Membros',category==='functional'?1:0,category==='hierarchical'?clamp(asInt(d.daily_salary),0,2147483647):0,category==='hierarchical'&&d.stack_salary?1:0,d.active===false?0:1,id).run();
    await audit(env,user,'role',id,'role_updated',{before:old,after:{name,category,modeScope,organization_key:d.organization_key,hierarchy_order:d.hierarchy_order,display_section:d.display_section,daily_salary:d.daily_salary,stack_salary:!!d.stack_salary,active:d.active!==false}});
    return json({ok:true});
  }

  const rolePermissionMatch=path.match(/^\/api\/admin\/roles\/([^/]+)\/permissions$/);
  if(rolePermissionMatch&&method==='PUT'){
    const authError=requireRole(user,'master');if(authError)return authError;const roleId=decodeURIComponent(rolePermissionMatch[1]),d=await bodyJson(request)||{};
    const role=await env.DB.prepare('SELECT id FROM hv_roles WHERE id=?').bind(roleId).first();if(!role)return fail('Cargo não encontrado.',404);
    const permissions=Array.isArray(d.permissions)?d.permissions:[];
    const statements=[env.DB.prepare('DELETE FROM hv_role_permissions WHERE role_id=?').bind(roleId)];
    for(const item of permissions){const module=safeText(item.module,60),action=safeText(item.action,60),scope=['scene','card','both'].includes(item.mode_scope)?item.mode_scope:'both';if(!module||!action)continue;statements.push(env.DB.prepare('INSERT OR IGNORE INTO hv_role_permissions(id,role_id,module,action,mode_scope) VALUES(?,?,?,?,?)').bind(uid(),roleId,module,action,scope));}
    await env.DB.batch(statements);await audit(env,user,'role',roleId,'role_permissions_updated',{count:permissions.length});return json({ok:true});
  }
  const roleDeleteMatch=path.match(/^\/api\/admin\/roles\/([^/]+)$/);
  if(roleDeleteMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(roleDeleteMatch[1]);
    const row=await env.DB.prepare('SELECT id,name FROM hv_roles WHERE id=?').bind(id).first();if(!row)return fail('Cargo não encontrado.',404);
    const assigned=await env.DB.prepare('SELECT COUNT(*) AS n FROM hv_user_roles WHERE role_id=?').bind(id).first();if(Number(assigned?.n||0)>0)return fail('Esse cargo ainda está vinculado a contas. Remova os vínculos antes de excluir.',409);
    await env.DB.prepare('DELETE FROM hv_roles WHERE id=?').bind(id).run();await audit(env,user,'role',id,'role_deleted',{name:row.name});return json({ok:true});
  }
  if(path==='/api/admin/role-assignments'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const userId=safeText(d.user_id,80),roleId=safeText(d.role_id,80);
    const mode=['scene','card','shared'].includes(d.mode)?d.mode:'shared',org=safeText(d.organization_key,80)||'shared';
    const [target,role]=await Promise.all([env.DB.prepare("SELECT id FROM users WHERE id=? AND status='active'").bind(userId).first(),env.DB.prepare('SELECT * FROM hv_roles WHERE id=? AND active=1').bind(roleId).first()]);
    if(!target||!role)return fail('Conta ou cargo não encontrado.',404);
    if(role.mode_scope!=='both'&&(mode==='shared'||role.mode_scope!==mode))return fail('Esse cargo não está disponível nessa modalidade.');
    const id=uid();await env.DB.prepare('INSERT OR IGNORE INTO hv_user_roles(id,user_id,role_id,mode,organization_key,granted_by) VALUES(?,?,?,?,?,?)').bind(id,userId,roleId,mode,org,user.id).run();
    // Mantém a tabela antiga apenas como compatibilidade durante a transição; ela não é a fonte de permissões nem de remuneração.
    if(role.daily_salary>0&&role.mode_scope!=='scene')await env.DB.prepare('INSERT OR IGNORE INTO harex_user_pay_roles(id,user_id,role_id,granted_by) VALUES(?,?,?,?)').bind(id,userId,roleId,user.id).run();
    await audit(env,user,'user_role',id,'role_assigned',{userId,roleId,mode,organization:org});return json({ok:true});
  }
  const accountRoleDelete=path.match(/^\/api\/admin\/role-assignments\/([^/]+)$/);
  if(accountRoleDelete&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(accountRoleDelete[1]);
    const row=await env.DB.prepare('SELECT user_id,role_id FROM hv_user_roles WHERE id=?').bind(id).first();if(!row)return fail('Vínculo não encontrado.',404);
    await env.DB.batch([env.DB.prepare('DELETE FROM hv_user_roles WHERE id=?').bind(id),env.DB.prepare('DELETE FROM harex_user_pay_roles WHERE user_id=? AND role_id=?').bind(row.user_id,row.role_id)]);
    await audit(env,user,'user_role',id,'role_unassigned',{userId:row.user_id,roleId:row.role_id});return json({ok:true});
  }

  // HAREX BANK — daily Card payroll, immutable closing list and personal statements.
  if(path==='/api/harex/payroll'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const roles=await env.DB.prepare("SELECT id,name,display_section AS section_name,hierarchy_order,daily_salary,stack_salary,active FROM hv_roles WHERE active=1 AND category='hierarchical' AND mode_scope IN ('card','both') ORDER BY hierarchy_order,name").all();
    const assignments=await env.DB.prepare(`SELECT ur.id,ur.user_id,ur.role_id,u.display_name,u.username,r.name AS role_name,r.display_section AS section_name,r.daily_salary,r.stack_salary,r.hierarchy_order
      FROM hv_user_roles ur JOIN users u ON u.id=ur.user_id JOIN hv_roles r ON r.id=ur.role_id
      WHERE ur.mode IN ('card','shared') AND r.category='hierarchical' AND r.mode_scope IN ('card','both') ORDER BY r.hierarchy_order,u.display_name`).all();
    const players=await env.DB.prepare("SELECT id,username,display_name FROM users WHERE status='active' ORDER BY display_name").all();
    const closing=await env.DB.prepare("SELECT * FROM harex_bank_closings WHERE mode='card' ORDER BY closed_at DESC LIMIT 1").first();
    return json({roles:roles.results||[],assignments:assignments.results||[],players:players.results||[],closing:closing||null});
  }
  if(path==='/api/harex/payroll/roles'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const requestedId=safeText(d.id,80)||uid(),name=safeText(d.name,80),section=safeText(d.section_name,80)||'Membros';
    if(!name)return fail('Informe o nome do cargo.');
    const existingRole=await env.DB.prepare('SELECT id,category FROM hv_roles WHERE id=? OR name=? COLLATE NOCASE ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END LIMIT 1').bind(requestedId,name,requestedId).first();
    if(existingRole?.category==='functional')return fail('Cargos funcionais não devem ser cadastrados pela folha salarial. Use Cargos e permissões.');
    const id=existingRole?.id||requestedId;
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO hv_roles(id,name,description,category,mode_scope,organization_key,hierarchy_order,display_section,is_functional,daily_salary,stack_salary,active) VALUES(?,?,'Cargo remunerado do HAREX BANK.','hierarchical','card','card',?,?,0,?,?,1)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name,hierarchy_order=excluded.hierarchy_order,display_section=excluded.display_section,daily_salary=excluded.daily_salary,stack_salary=excluded.stack_salary,active=1,updated_at=datetime('now')`)
        .bind(id,name,clamp(asInt(d.hierarchy_order,999),0,9999),section,clamp(asInt(d.daily_salary),0,2147483647),d.stack_salary?1:0),
      env.DB.prepare(`INSERT INTO harex_pay_roles(id,name,section_name,hierarchy_order,daily_salary,stack_salary,active) VALUES(?,?,?,?,?,?,1)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name,section_name=excluded.section_name,hierarchy_order=excluded.hierarchy_order,daily_salary=excluded.daily_salary,stack_salary=excluded.stack_salary,active=1,updated_at=datetime('now')`)
        .bind(id,name,section,clamp(asInt(d.hierarchy_order,999),0,9999),clamp(asInt(d.daily_salary),0,2147483647),d.stack_salary?1:0)
    ]);
    await audit(env,user,'harex_pay_role',id,'pay_role_saved',{name,section,dailySalary:asInt(d.daily_salary)});return json({ok:true,id});
  }
  if(path==='/api/harex/payroll/assignments'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const userId=safeText(d.user_id,80),roleId=safeText(d.role_id,80);
    const [target,role]=await Promise.all([env.DB.prepare("SELECT id FROM users WHERE id=? AND status='active'").bind(userId).first(),env.DB.prepare('SELECT * FROM hv_roles WHERE id=? AND active=1').bind(roleId).first()]);
    if(!target||!role)return fail('Conta ou cargo não encontrado.',404);if(role.category!=='hierarchical')return fail('A folha salarial aceita somente cargos hierárquicos. Atribua cargos funcionais em Cargos e permissões.');if(!['card','both'].includes(role.mode_scope))return fail('Esse cargo não pode ser vinculado ao HAREX BANK Card.',400);
    const id=uid();await env.DB.prepare("INSERT OR IGNORE INTO hv_user_roles(id,user_id,role_id,mode,organization_key,granted_by) VALUES(?,?,?,'card','card',?)").bind(id,userId,roleId,user.id).run();
    await env.DB.prepare('INSERT OR IGNORE INTO harex_user_pay_roles(id,user_id,role_id,granted_by) VALUES(?,?,?,?)').bind(id,userId,roleId,user.id).run();return json({ok:true});
  }
  const payRoleDelete=path.match(/^\/api\/harex\/payroll\/assignments\/([^/]+)$/);
  if(payRoleDelete&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(payRoleDelete[1]);const row=await env.DB.prepare('SELECT user_id,role_id FROM hv_user_roles WHERE id=?').bind(id).first();if(row)await env.DB.batch([env.DB.prepare('DELETE FROM hv_user_roles WHERE id=?').bind(id),env.DB.prepare('DELETE FROM harex_user_pay_roles WHERE user_id=? AND role_id=?').bind(row.user_id,row.role_id)]);else await env.DB.prepare('DELETE FROM harex_user_pay_roles WHERE id=?').bind(id).run();return json({ok:true});
  }
  if(path==='/api/harex/whatsapp-list'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const closing=await env.DB.prepare("SELECT * FROM harex_bank_closings WHERE mode='card' ORDER BY closed_at DESC LIMIT 1").first();
    if(!closing)return json({closing:null,rows:[]});
    const rows=await env.DB.prepare('SELECT * FROM harex_bank_closing_rows WHERE closing_id=? ORDER BY hierarchy_order,display_name').bind(closing.id).all();
    return json({closing,rows:rows.results||[]});
  }
  if(path==='/api/harex/statement'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;const mode=url.searchParams.get('mode')==='scene'?'scene':'card';
    const targetId=user.role==='master'&&url.searchParams.get('user_id')?safeText(url.searchParams.get('user_id'),80):user.id;
    if(targetId!==user.id&&user.role!=='master')return fail('Sem permissão.',403);
    const period=['daily','weekly','monthly'].includes(url.searchParams.get('period'))?url.searchParams.get('period'):'daily';
    const now=new Date();let start,end;
    if(period==='daily'){
      const local=new Date(now.getTime()-3*3600000);const before20=local.getUTCHours()<20;
      start=saoPauloBoundaryUtc(before20?-1:0,20,now);end=saoPauloBoundaryUtc(before20?0:1,20,now);
    }else{end=now;start=new Date(now.getTime()-(period==='weekly'?7:30)*86400000);}
    const from=sqlUtc(start),to=sqlUtc(end);
    const target=await env.DB.prepare('SELECT id,username,display_name FROM users WHERE id=?').bind(targetId).first();if(!target)return fail('Jogador não encontrado.',404);
    const walletTable=mode==='scene'?'scene_wallets':'card_wallets';
    const wallet=await env.DB.prepare(`SELECT balance,updated_at FROM ${walletTable} WHERE user_id=?`).bind(targetId).first();
    const tx=await env.DB.prepare(`SELECT * FROM (
      SELECT wt.delta,wt.balance_after,wt.reason,wt.created_at,actor.display_name AS created_by_name,'wallet' AS source
      FROM wallet_transactions wt LEFT JOIN users actor ON actor.id=wt.created_by WHERE wt.user_id=? AND wt.mode=?
      UNION ALL
      SELECT hl.amount AS delta,hl.balance_after,hl.description AS reason,hl.created_at,actor.display_name AS created_by_name,'credit' AS source
      FROM harex_ledger hl LEFT JOIN users actor ON actor.id=hl.created_by WHERE hl.user_id=? AND hl.mode=?
    ) ORDER BY created_at DESC LIMIT 2000`).bind(targetId,mode,targetId,mode).all();
    const all=tx.results||[];const transactions=all.filter(t=>t.created_at>=from&&t.created_at<to);
    const prior=all.find(t=>t.created_at<from);const sumAfter=all.filter(t=>t.created_at>=from).reduce((n,t)=>n+Number(t.delta||0),0);
    const currentBalance=Number(wallet?.balance||0);const openingBalance=prior?Number(prior.balance_after):currentBalance-sumAfter;
    const closingBalance=openingBalance+transactions.reduce((n,t)=>n+Number(t.delta||0),0);
    const latest=await env.DB.prepare('SELECT closed_at FROM harex_bank_closings WHERE mode=? ORDER BY closed_at DESC LIMIT 1').bind(mode).first();
    return json({mode,period,from,to,user:target,balance:currentBalance,openingBalance,closingBalance,transactions,lastBankUpdate:latest?.closed_at||wallet?.updated_at||null});
  }

  // HAREX BANK — independent Cena/Card accounts and Master-controlled credit policy.
  if(path==='/api/harex'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;const mode=url.searchParams.get('mode')==='card'?'card':'scene';const admin=user.role==='master';const requestedTarget=safeText(url.searchParams.get('user_id'),80);const targetId=admin&&requestedTarget?requestedTarget:user.id;if(targetId!==user.id&&!admin)return fail('Sem permissão.',403);
    const banks=await env.DB.prepare(`SELECT b.*,m.joined_at,CASE WHEN m.user_id IS NULL THEN 0 ELSE 1 END AS selected FROM harex_banks b LEFT JOIN harex_bank_memberships m ON m.bank_id=b.id AND m.user_id=? AND m.mode=? WHERE b.active=1 ORDER BY b.region,b.name`).bind(targetId,mode).all();
    const criteria=await env.DB.prepare('SELECT * FROM harex_credit_criteria ORDER BY name').all();
    const profile=await env.DB.prepare('SELECT * FROM harex_credit_profiles WHERE user_id=? AND mode=?').bind(targetId,mode).first();
    const factors=await env.DB.prepare('SELECT f.*,c.name AS criterion_name,c.description AS criterion_description FROM harex_credit_factors f JOIN harex_credit_criteria c ON c.id=f.criterion_id WHERE f.user_id=? AND f.mode=? ORDER BY c.name').bind(targetId,mode).all();
    const loans=await env.DB.prepare('SELECT l.*,b.name AS bank_name FROM harex_loans l JOIN harex_banks b ON b.id=l.bank_id WHERE l.user_id=? AND l.mode=? ORDER BY l.created_at DESC').bind(targetId,mode).all();const schedules=await env.DB.prepare('SELECT i.* FROM harex_loan_installments i JOIN harex_loans l ON l.id=i.loan_id WHERE l.user_id=? AND l.mode=? ORDER BY i.loan_id,i.installment_number').bind(targetId,mode).all();const ledger=await env.DB.prepare('SELECT * FROM harex_ledger WHERE user_id=? AND mode=? ORDER BY created_at DESC LIMIT 100').bind(targetId,mode).all();const loanRows=(loans.results||[]).map(l=>({...l,schedule:(schedules.results||[]).filter(i=>i.loan_id===l.id)}));
    const walletTable=mode==='scene'?'scene_wallets':'card_wallets';const wallet=await env.DB.prepare(`SELECT balance FROM ${walletTable} WHERE user_id=?`).bind(targetId).first();const debtRow=await env.DB.prepare(`SELECT COALESCE(SUM(outstanding),0) AS debt FROM harex_loans WHERE user_id=? AND mode=? AND status IN ('active','defaulted')`).bind(targetId,mode).first();const netWealth=Math.max(0,Number(wallet?.balance||0)-Number(debtRow?.debt||0));const wealthPoints=Math.floor(netWealth/100000);const wealthWeight=Number((criteria.results||[]).find(c=>c.id==='wealth')?.weight||1);const score=(factors.results||[]).filter(x=>x.criterion_id!=='wealth').reduce((n,x)=>n+Number(x.points||0)*Number((criteria.results||[]).find(c=>c.id===x.criterion_id)?.weight||1),0)+wealthPoints*wealthWeight+Number(profile?.manual_adjustment||0);const visibleFactors=[...(factors.results||[]).filter(x=>x.criterion_id!=='wealth'),{criterion_id:'wealth',criterion_name:'Patrimônio líquido',points:wealthPoints,reason:`${Number(wallet?.balance||0)} CR em saldo − ${Number(debtRow?.debt||0)} CR em dívidas = ${netWealth} CR; 100.000 CR por ponto.`}];
    let allPlayers=[];if(admin){const r=await env.DB.prepare('SELECT id,username,display_name FROM users WHERE status=\'active\' ORDER BY display_name').all();allPlayers=r.results||[];}
    return json({mode,targetId,banks:banks.results||[],criteria:criteria.results||[],profile:profile||{},factors:visibleFactors,loans:loanRows,ledger:ledger.results||[],score,balance:Number(wallet?.balance||0),debt:Number(debtRow?.debt||0),wealthPoints,players:allPlayers,admin});
  }
  if(path==='/api/harex/banks'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const name=safeText(d.name,100),region=safeText(d.region,120);if(!name||!region)return fail('Informe nome e região do banco.');const id=uid();
    await env.DB.prepare('INSERT INTO harex_banks(id,name,region,description,annual_interest,monthly_fee,service_fee,reputation,created_by) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,name,region,safeText(d.description,1500),clamp(Number(d.annual_interest)||0,0,500),clamp(asInt(d.monthly_fee),0,100000000),clamp(asInt(d.service_fee),0,100000000),clamp(asInt(d.reputation,50),0,100),user.id).run();await audit(env,user,'harex_bank',id,'harex_bank_created',{name,region});return json({ok:true,id},201);
  }
  const harexBankMatch=path.match(/^\/api\/harex\/banks\/([^/]+)$/);if(harexBankMatch&&method==='PATCH'){const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(harexBankMatch[1]);const d=await bodyJson(request)||{};const name=safeText(d.name,100),region=safeText(d.region,120);if(!name||!region)return fail('Informe nome e região.');await env.DB.prepare('UPDATE harex_banks SET name=?,region=?,description=?,annual_interest=?,monthly_fee=?,service_fee=?,reputation=?,active=? WHERE id=?').bind(name,region,safeText(d.description,1500),clamp(Number(d.annual_interest)||0,0,500),clamp(asInt(d.monthly_fee),0,100000000),clamp(asInt(d.service_fee),0,100000000),clamp(asInt(d.reputation,50),0,100),d.active===false?0:1,id).run();await audit(env,user,'harex_bank',id,'harex_bank_updated',{name,region});return json({ok:true});}
  if(path==='/api/harex/membership'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{};const mode=d.mode==='card'?'card':'scene',bankId=safeText(d.bank_id,80);if(!await env.DB.prepare('SELECT id FROM harex_banks WHERE id=? AND active=1').bind(bankId).first())return fail('Banco indisponível.',404);
    await env.DB.prepare('INSERT INTO harex_bank_memberships(user_id,mode,bank_id) VALUES(?,?,?) ON CONFLICT(user_id,mode) DO UPDATE SET bank_id=excluded.bank_id,joined_at=datetime(\'now\')').bind(user.id,mode,bankId).run();return json({ok:true});
  }
  if(path==='/api/harex/criteria'&&method==='PATCH'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const id=safeText(d.id,80),name=safeText(d.name,100);if(!id||!name)return fail('Critério inválido.');await env.DB.prepare('UPDATE harex_credit_criteria SET name=?,description=?,weight=?,enabled=? WHERE id=?').bind(name,safeText(d.description,500),clamp(asInt(d.weight,1),-1000,1000),d.enabled===false?0:1,id).run();return json({ok:true});
  }
  if(path==='/api/harex/factors'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const userId=safeText(d.user_id,80),mode=d.mode==='card'?'card':'scene',criterionId=safeText(d.criterion_id,80);if(!await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first()||!await env.DB.prepare('SELECT id FROM harex_credit_criteria WHERE id=?').bind(criterionId).first())return fail('Jogador ou critério não encontrado.',404);const id=uid();
    await env.DB.prepare(`INSERT INTO harex_credit_factors(id,user_id,mode,criterion_id,points,reason) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,mode,criterion_id) DO UPDATE SET points=excluded.points,reason=excluded.reason,updated_at=datetime('now')`).bind(id,userId,mode,criterionId,clamp(asInt(d.points),-100000,100000),safeText(d.reason,500)).run();await audit(env,user,'harex_credit',userId,'credit_factor_adjusted',{mode,criterionId,points:asInt(d.points),reason:safeText(d.reason,500)});return json({ok:true});
  }
  if(path==='/api/harex/approval'&&method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};const userId=safeText(d.user_id,80),mode=d.mode==='card'?'card':'scene';const manualLimit=d.manual_limit===''||d.manual_limit==null?null:clamp(asInt(d.manual_limit),0,2147483647);await env.DB.prepare(`INSERT INTO harex_credit_profiles(user_id,mode,manual_adjustment,manual_limit,approved) VALUES(?,?,?,?,?) ON CONFLICT(user_id,mode) DO UPDATE SET manual_adjustment=excluded.manual_adjustment,manual_limit=excluded.manual_limit,approved=excluded.approved,updated_at=datetime('now')`).bind(userId,mode,clamp(asInt(d.manual_adjustment),-100000,100000),manualLimit,d.approved?1:0).run();await audit(env,user,'harex_credit',userId,'credit_profile_updated',{mode,manualAdjustment:asInt(d.manual_adjustment),manualLimit,approved:!!d.approved});return json({ok:true});
  }
  if(path==='/api/harex/loans'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{};const mode=d.mode==='card'?'card':'scene',bankId=safeText(d.bank_id,80),principal=clamp(asInt(d.principal),1,2147483647),installments=clamp(asInt(d.installments,1),1,120);const profile=await env.DB.prepare('SELECT * FROM harex_credit_profiles WHERE user_id=? AND mode=?').bind(user.id,mode).first();const factors=await env.DB.prepare('SELECT COALESCE(SUM(points),0) AS points FROM harex_credit_factors WHERE user_id=? AND mode=?').bind(user.id,mode).first();const factorRows=await env.DB.prepare("SELECT f.points,c.weight FROM harex_credit_factors f JOIN harex_credit_criteria c ON c.id=f.criterion_id WHERE f.user_id=? AND f.mode=? AND f.criterion_id<>'wealth'").bind(user.id,mode).all();await getOrCreateWallets(env,user.id);const walletTable=mode==='scene'?'scene_wallets':'card_wallets';const walletRow=await env.DB.prepare(`SELECT balance FROM ${walletTable} WHERE user_id=?`).bind(user.id).first();const debtRow=await env.DB.prepare(`SELECT COALESCE(SUM(outstanding),0) AS debt FROM harex_loans WHERE user_id=? AND mode=? AND status IN ('active','defaulted')`).bind(user.id,mode).first();const wealthPoints=Math.floor(Math.max(0,Number(walletRow?.balance||0)-Number(debtRow?.debt||0))/100000);const wealthWeight=Number((await env.DB.prepare('SELECT weight FROM harex_credit_criteria WHERE id=\'wealth\'').first())?.weight||1);const score=(factorRows.results||[]).reduce((n,x)=>n+Number(x.points||0)*Number(x.weight||1),0)+wealthPoints*wealthWeight+Number(profile?.manual_adjustment||0);const bank=await env.DB.prepare('SELECT * FROM harex_banks WHERE id=? AND active=1').bind(bankId).first();if(!bank)return fail('Banco indisponível.',404);const membership=await env.DB.prepare('SELECT bank_id FROM harex_bank_memberships WHERE user_id=? AND mode=? AND bank_id=?').bind(user.id,mode,bankId).first();if(!membership)return fail('Escolha primeiro este banco como sua instituição nesta modalidade.',409);const max=profile?.manual_limit==null?Math.max(0,score*100000):Number(profile.manual_limit);if(!profile?.approved||principal>max)return fail('Crédito não aprovado pelo Mestre ou valor acima do limite disponível.',403);
    const loanId=uid();const total=Math.ceil(principal*(1+Number(bank.annual_interest||0)/100*installments/12));const installmentAmount=Math.floor(total/installments);const schedule=[];let allocated=0;for(let i=1;i<=installments;i++){const amount=i===installments?total-allocated:installmentAmount;allocated+=amount;const due=new Date(Date.now()+i*30*86400000).toISOString().slice(0,10);schedule.push(env.DB.prepare('INSERT INTO harex_loan_installments(id,loan_id,installment_number,due_date,amount) VALUES(?,?,?,?,?)').bind(uid(),loanId,i,due,amount));}
    const loanStatements=[env.DB.prepare(`INSERT INTO harex_loans(id,user_id,mode,bank_id,principal,outstanding,annual_interest,installments,installment_amount,status,due_date) VALUES(?,?,?,?,?,?,?,?,?,'active',date('now','+30 days'))`).bind(loanId,user.id,mode,bankId,principal,total,bank.annual_interest,installments,installmentAmount),env.DB.prepare(`UPDATE ${walletTable} SET balance=balance+?,updated_at=datetime('now') WHERE user_id=?`).bind(principal,user.id),env.DB.prepare('INSERT INTO harex_ledger(id,user_id,mode,loan_id,entry_type,amount,balance_after,description,created_by) SELECT ?,?,?,?,\'loan_disbursement\',?,balance,?,? FROM '+walletTable+' WHERE user_id=?').bind(uid(),user.id,mode,loanId,principal,`Empréstimo ${bank.name}`,user.id,user.id),...schedule];await env.DB.batch(loanStatements);
    await audit(env,user,'harex_loan',loanId,'loan_created',{principal,mode,bankId,installments,total});return json({ok:true,id:loanId,total,installment_amount:installmentAmount},201);
  }
  const loanPayMatch=path.match(/^\/api\/harex\/loans\/([^/]+)\/payment$/);
  if(loanPayMatch&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const loanId=decodeURIComponent(loanPayMatch[1]);const loan=await env.DB.prepare('SELECT * FROM harex_loans WHERE id=? AND user_id=? AND status=\'active\'').bind(loanId,user.id).first();if(!loan)return fail('Empréstimo ativo não encontrado.',404);const nextInstallment=await env.DB.prepare('SELECT * FROM harex_loan_installments WHERE loan_id=? AND status=\'pending\' ORDER BY installment_number LIMIT 1').bind(loanId).first();const payment=Math.min(loan.outstanding,Number(nextInstallment?.amount||loan.installment_amount));const table=loan.mode==='scene'?'scene_wallets':'card_wallets';const wallet=await env.DB.prepare(`SELECT balance FROM ${table} WHERE user_id=?`).bind(user.id).first();if(Number(wallet?.balance||0)<payment)return fail('Saldo insuficiente para o pagamento.',409);const remaining=loan.outstanding-payment;await env.DB.batch([env.DB.prepare(`UPDATE ${table} SET balance=balance-?,updated_at=datetime('now') WHERE user_id=? AND balance>=?`).bind(payment,user.id,payment),env.DB.prepare('UPDATE harex_loans SET outstanding=?,status=?,updated_at=datetime(\'now\') WHERE id=?').bind(remaining,remaining===0?'paid':'active',loanId),...(nextInstallment?[env.DB.prepare('UPDATE harex_loan_installments SET paid_amount=?,status=\'paid\',paid_at=datetime(\'now\') WHERE id=?').bind(payment,nextInstallment.id)]:[]),env.DB.prepare('INSERT INTO harex_ledger(id,user_id,mode,loan_id,entry_type,amount,balance_after,description,created_by) SELECT ?,?,?,?,?,?,balance,?,? FROM '+table+' WHERE user_id=?').bind(uid(),user.id,loan.mode,loanId,'loan_payment',-payment,'Pagamento de empréstimo',user.id,user.id)]);await audit(env,user,'harex_loan',loanId,'loan_payment',{payment,remaining});return json({ok:true,remaining});
  }

  if (path === '/api/wallets' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    await getOrCreateWallets(env, user.id);
    const scene = await env.DB.prepare('SELECT balance FROM scene_wallets WHERE user_id=?').bind(user.id).first();
    const card = await env.DB.prepare('SELECT balance FROM card_wallets WHERE user_id=?').bind(user.id).first();
    const transactions = await env.DB.prepare('SELECT wt.mode,wt.delta,wt.balance_after,wt.reason,wt.created_at,actor.display_name AS created_by_name FROM wallet_transactions wt LEFT JOIN users actor ON actor.id=wt.created_by WHERE wt.user_id=? ORDER BY wt.created_at DESC LIMIT 20').bind(user.id).all();
    return json({ scene: scene?.balance || 0, card: card?.balance || 0, transactions: transactions.results || [] });
  }
  if (path === '/api/admin/wallets' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const mode = url.searchParams.get('mode') === 'scene' ? 'scene' : 'card';
    const table = mode === 'scene' ? 'scene_wallets' : 'card_wallets';
    const rows = await env.DB.prepare(`SELECT u.id,u.username,u.display_name,COALESCE(w.balance,0) AS balance
      FROM users u LEFT JOIN ${table} w ON w.user_id=u.id ORDER BY CASE WHEN u.role='master' THEN 0 ELSE 1 END,u.display_name`).all();
    return json({ mode, wallets: rows.results || [] });
  }

  if (path === '/api/admin/wallet-transactions' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const mode = url.searchParams.get('mode') === 'scene' ? 'scene' : url.searchParams.get('mode') === 'card' ? 'card' : '';
    const userId = safeText(url.searchParams.get('user_id'), 80);
    const limit = clamp(asInt(url.searchParams.get('limit'), 100), 1, 250);
    if (!mode || !userId) return fail('Informe modalidade e jogador para consultar o extrato.');
    const target = await env.DB.prepare('SELECT id,username,display_name FROM users WHERE id=?').bind(userId).first();
    if (!target) return fail('Jogador não encontrado.', 404);
    const rows = await env.DB.prepare(`SELECT wt.mode,wt.delta,wt.balance_after,wt.reason,wt.created_at,actor.display_name AS created_by_name FROM wallet_transactions wt LEFT JOIN users actor ON actor.id=wt.created_by WHERE wt.user_id=? AND wt.mode=? ORDER BY wt.created_at DESC LIMIT ?`).bind(userId, mode, limit).all();
    return json({ mode, user: target, transactions: rows.results || [] });
  }

  if (path === '/api/admin/wallet-transactions' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const userId = safeText(data?.user_id, 80);
    const mode = data?.mode === 'scene' ? 'scene' : data?.mode === 'card' ? 'card' : '';
    const delta = asInt(data?.delta, 0);
    const reason = safeText(data?.reason, 300);
    if (!userId || !mode || delta === 0 || !reason) return fail('Informe jogador, modalidade, valor diferente de zero e motivo.');
    const target = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first();
    if (!target) return fail('Jogador não encontrado.', 404);
    await getOrCreateWallets(env, userId);
    const table = mode === 'scene' ? 'scene_wallets' : 'card_wallets';
    const update = await env.DB.prepare(`UPDATE ${table} SET balance=balance+?,updated_at=datetime('now') WHERE user_id=? AND balance+?>=0`)
      .bind(delta, userId, delta).run();
    if (!update.meta?.changes) return fail('Saldo insuficiente ou carteira não encontrada.', 409);
    const wallet = await env.DB.prepare(`SELECT balance FROM ${table} WHERE user_id=?`).bind(userId).first();
    await env.DB.prepare(`INSERT INTO wallet_transactions (id,user_id,mode,delta,balance_after,reason,created_by) VALUES (?,?,?,?,?,?,?)`)
      .bind(uid(), userId, mode, delta, wallet.balance, reason, user.id).run();
    await audit(env, user, 'wallet', userId, 'wallet_transaction', { mode, delta, balance_after: wallet.balance, reason });
    return json({ ok: true, balance: wallet.balance });
  }

  const itemVisibilityMatch=path.match(/^\/api\/scene-inventory\/([^/]+)\/visibility$/);
  if(itemVisibilityMatch && method==='PATCH'){
    const authError=requireRole(user);if(authError)return authError;
    const itemId=decodeURIComponent(itemVisibilityMatch[1]);
    const row=await env.DB.prepare('SELECT i.id,sc.user_id,i.item_name FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id WHERE i.id=?').bind(itemId).first();
    if(!row)return fail('Item não encontrado.',404);
    if(user.role!=='master'&&row.user_id!==user.id)return fail('Sem permissão.',403);
    const data=await bodyJson(request)||{};const isPublic=data.is_public===true?1:0;
    await env.DB.prepare('UPDATE scene_inventory SET is_public=? WHERE id=?').bind(isPublic,itemId).run();
    await audit(env,user,'inventory_item',itemId,'inventory_visibility_changed',{isPublic:!!isPublic,itemName:row.item_name});
    return json({ok:true,is_public:!!isPublic});
  }
  const abilityVisibilityMatch=path.match(/^\/api\/scene-abilities\/([^/]+)\/visibility$/);
  if(abilityVisibilityMatch && method==='PATCH'){
    const authError=requireRole(user);if(authError)return authError;
    const abilityId=decodeURIComponent(abilityVisibilityMatch[1]);
    const row=await env.DB.prepare('SELECT a.id,a.name,sc.user_id FROM scene_character_abilities a JOIN scene_characters sc ON sc.id=a.character_id WHERE a.id=?').bind(abilityId).first();
    if(!row)return fail('Habilidade não encontrada.',404);
    if(user.role!=='master'&&row.user_id!==user.id)return fail('Sem permissão.',403);
    const data=await bodyJson(request)||{};const isPublic=data.is_public===true?1:0;
    await env.DB.prepare('UPDATE scene_character_abilities SET is_public=? WHERE id=?').bind(isPublic,abilityId).run();
    await audit(env,user,'scene_ability',abilityId,'ability_visibility_changed',{isPublic:!!isPublic,name:row.name});
    return json({ok:true,is_public:!!isPublic});
  }
  const petVisibilityMatch=path.match(/^\/api\/scene-pets\/([^/]+)\/visibility$/);
  if(petVisibilityMatch && method==='PATCH'){
    const authError=requireRole(user);if(authError)return authError;
    const petId=decodeURIComponent(petVisibilityMatch[1]);const data=await bodyJson(request)||{};const characterId=safeText(data.character_id,80);
    const row=await env.DB.prepare('SELECT cp.pet_id,cp.character_id,sc.user_id,p.name FROM character_pets cp JOIN scene_characters sc ON sc.id=cp.character_id JOIN pets p ON p.id=cp.pet_id WHERE cp.pet_id=? AND cp.character_id=?').bind(petId,characterId).first();
    if(!row)return fail('Vínculo do pet não encontrado.',404);
    if(user.role!=='master'&&row.user_id!==user.id)return fail('Sem permissão.',403);
    const isPublic=data.is_public===true?1:0;
    await env.DB.prepare('UPDATE character_pets SET is_public=? WHERE pet_id=? AND character_id=?').bind(isPublic,petId,characterId).run();
    await audit(env,user,'pet',petId,'pet_visibility_changed',{characterId,isPublic:!!isPublic,name:row.name});
    return json({ok:true,is_public:!!isPublic});
  }

  if (path === '/api/inventory' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const characterId = safeText(url.searchParams.get('character_id'),80);
    let rows;
    if (user.role === 'master') {
      rows = characterId
        ? await env.DB.prepare(`SELECT i.*,sc.name AS character_name,u.display_name AS player_name,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id JOIN users u ON u.id=sc.user_id LEFT JOIN scene_items si ON si.id=i.item_id WHERE i.character_id=? ORDER BY i.item_name`).bind(characterId).all()
        : await env.DB.prepare(`SELECT i.*,sc.name AS character_name,u.display_name AS player_name,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id JOIN users u ON u.id=sc.user_id LEFT JOIN scene_items si ON si.id=i.item_id ORDER BY sc.name,i.item_name`).all();
    } else {
      rows = await env.DB.prepare(`SELECT i.*,sc.name AS character_name,si.image_url,si.rarity,si.effects_text,si.restrictions_text FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id LEFT JOIN scene_items si ON si.id=i.item_id WHERE sc.user_id=? AND (?='' OR sc.id=?) ORDER BY i.item_name`).bind(user.id,characterId,characterId).all();
    }
    return json({ items: rows.results || [] });
  }
  if (path === '/api/admin/inventory' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80);
    const itemName = safeText(data?.item_name, 100);
    const quantity = asInt(data?.quantity, 0);
    if (!characterId || !itemName || quantity < 1) return fail('Personagem, item e quantidade positiva são obrigatórios.');
    const character = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!character) return fail('Personagem não encontrado.', 404);
    const itemId=uid();
    const category=safeText(data.category,60)||'Recurso';
    const description=safeText(data.description,1500);
    const imageUrl=safeImageUrl(data.image_url);
    const rarity=safeText(data.rarity,40);
    const effects=safeText(data.effects_text,1500);
    const restrictions=safeText(data.restrictions_text,1500);
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO scene_items (id,name,category,description,stackable,image_url,rarity,effects_text,restrictions_text) VALUES (?,?,?,?,1,?,?,?,?)
        ON CONFLICT(name) DO UPDATE SET category=excluded.category,description=excluded.description,image_url=CASE WHEN excluded.image_url<>'' THEN excluded.image_url ELSE scene_items.image_url END,rarity=excluded.rarity,effects_text=excluded.effects_text,restrictions_text=excluded.restrictions_text`)
        .bind(itemId,itemName,category,description,imageUrl,rarity,effects,restrictions),
      env.DB.prepare(`INSERT INTO scene_inventory (id,character_id,item_id,item_name,category,quantity,description) VALUES (?,?,(SELECT id FROM scene_items WHERE name=?),?,?,?,?)
        ON CONFLICT(character_id,item_name) DO UPDATE SET item_id=(SELECT id FROM scene_items WHERE name=excluded.item_name),quantity=scene_inventory.quantity+excluded.quantity,category=excluded.category,description=excluded.description,updated_at=datetime('now')`)
        .bind(uid(),characterId,itemName,itemName,category,quantity,description)
    ]);
    await audit(env, user, 'inventory_item', `${characterId}:${itemName}`, 'item_granted', { characterId, itemName, quantity, rarity });
    return json({ ok: true, item_name:itemName }, 201);
  }

  const inventoryDeleteMatch = path.match(/^\/api\/admin\/inventory\/([^/]+)$/);
  if (inventoryDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = decodeURIComponent(inventoryDeleteMatch[1]);
    const item = await env.DB.prepare('SELECT id,character_id,item_name,quantity FROM scene_inventory WHERE id=?').bind(id).first();
    if (!item) return fail('Item não encontrado no inventário.', 404);
    await env.DB.prepare('DELETE FROM scene_inventory WHERE id=?').bind(id).run();
    await audit(env, user, 'inventory_item', id, 'inventory_item_removed', { characterId:item.character_id, itemName:item.item_name, quantity:item.quantity });
    return json({ ok:true });
  }
  const inventoryVisibilityMatch = path.match(/^\/api\/scene-inventory\/([^/]+)\/visibility$/);
  if (inventoryVisibilityMatch && method === 'PATCH') {
    const authError=requireRole(user); if(authError) return authError;
    const id=decodeURIComponent(inventoryVisibilityMatch[1]); const data=await bodyJson(request)||{};
    const item=await env.DB.prepare(`SELECT i.id,i.character_id,sc.user_id,i.item_name FROM scene_inventory i JOIN scene_characters sc ON sc.id=i.character_id WHERE i.id=?`).bind(id).first();
    if(!item) return fail('Item não encontrado.',404);
    if(user.role!=='master' && item.user_id!==user.id) return fail('Sem permissão para alterar este item.',403);
    const isPublic=data.is_public===true?1:0;
    await env.DB.prepare('UPDATE scene_inventory SET is_public=? WHERE id=?').bind(isPublic,id).run();
    await audit(env,user,'inventory_item',id,'inventory_item_visibility_changed',{isPublic:!!isPublic,itemName:item.item_name});
    return json({ok:true,is_public:!!isPublic});
  }

  if (path === '/api/scenes' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT s.*,u.display_name AS creator,
      (SELECT COUNT(*) FROM scene_participants sp WHERE sp.scene_id=s.id) AS participants
      FROM scenes s LEFT JOIN users u ON u.id=s.created_by ORDER BY s.created_at DESC LIMIT 100`).all();
    return json({ scenes: rows.results || [] });
  }
  if (path === '/api/scenes' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const title = safeText(data?.title, 120);
    if (!title) return fail('Informe o título da cena.');
    const id = uid();
    await env.DB.prepare('INSERT INTO scenes (id,title,location,description,created_by) VALUES (?,?,?,?,?)')
      .bind(id, title, safeText(data.location, 120), safeText(data.description, 5000), user.id).run();
    const participants = Array.isArray(data.character_ids) ? [...new Set(data.character_ids.map(x => safeText(x, 80)).filter(Boolean))] : [];
    if (participants.length) await env.DB.batch(participants.map(cid => env.DB.prepare('INSERT OR IGNORE INTO scene_participants (scene_id,character_id) VALUES (?,?)').bind(id, cid)));
    await audit(env, user, 'scene', id, 'scene_created', { title, participants: participants.length });
    return json({ ok: true, id }, 201);
  }
  if (path.startsWith('/api/scenes/') && path.endsWith('/rounds') && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const sceneId = path.split('/')[3];
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80);
    const action = safeText(data?.action, 3000);
    const raw = asInt(data?.raw_roll, 0); const modifier = asInt(data?.modifier, 0);
    if (!characterId || !action || raw < 1 || raw > 100) return fail('Informe personagem, ação e rolagem entre 1 e 100.');
    const scene = await env.DB.prepare('SELECT id FROM scenes WHERE id=?').bind(sceneId).first();
    const character = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!scene || !character) return fail('Cena ou personagem não encontrado.', 404);
    const final = raw + modifier;
    const outcome = final <= 5 ? 'Falha crítica' : final <= 35 ? 'Falha' : final <= 60 ? 'Sucesso com custo' : final <= 95 ? 'Sucesso' : 'Sucesso crítico';
    const id = uid();
    await env.DB.prepare(`INSERT INTO scene_rounds (id,scene_id,character_id,action_text,raw_roll,modifier,final_roll,outcome,narration,updates_json,submitted_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(id, sceneId, characterId, action, raw, modifier, final, outcome,
        safeText(data.narration, 5000), JSON.stringify(data.updates || {}), user.id).run();
    await audit(env, user, 'scene_round', id, 'round_recorded', { sceneId, characterId, raw, modifier, final, outcome });
    return json({ ok: true, id, final_roll: final, outcome, confirmed: false }, 201);
  }
  if (path.startsWith('/api/admin/rounds/') && path.endsWith('/confirm') && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const roundId = path.split('/')[4];
    const data = await bodyJson(request);
    const round = await env.DB.prepare('SELECT * FROM scene_rounds WHERE id=?').bind(roundId).first();
    if (!round) return fail('Rodada não encontrada.', 404);
    if (round.confirmed) return fail('Esta rodada já foi confirmada.', 409);
    const updates = data?.updates && typeof data.updates === 'object' ? data.updates : {};
    const fields = ['hp','hp_max','strength','physical_resistance','vigor','intelligence','perception'];
    const bars = ['hunger','thirst','sleep'];
    const sets = []; const vals = [];
    for (const f of fields) if (updates[f] !== undefined) { const n = asInt(updates[f], -1); if (n < 0 || (f === 'vigor' && n > 100)) return fail(`Valor inválido: ${f}`); sets.push(`${f}=?`); vals.push(n); }
    const bsets = []; const bvals = [];
    for (const f of bars) if (updates[f] !== undefined) { const n = asInt(updates[f], -1); if (n < 0 || n > 100) return fail(`Valor inválido: ${f}`); bsets.push(`${f}=?`); bvals.push(n); }
    const statements = [];
    if (sets.length) statements.push(env.DB.prepare(`UPDATE scene_attributes SET ${sets.join(',')},updated_at=datetime('now') WHERE character_id=?`).bind(...vals, round.character_id));
    if (bsets.length) statements.push(env.DB.prepare(`UPDATE survival_bars SET ${bsets.join(',')},updated_at=datetime('now') WHERE character_id=?`).bind(...bvals, round.character_id));
    statements.push(env.DB.prepare(`UPDATE scene_rounds SET confirmed=1,narration=?,updates_json=? WHERE id=?`)
      .bind(safeText(data.narration ?? round.narration, 5000), JSON.stringify(updates), roundId));
    await env.DB.batch(statements);
    await audit(env, user, 'scene_round', roundId, 'round_confirmed', { updates });
    return json({ ok: true });
  }

  if (path === '/api/card-profile' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    await getOrCreateWallets(env,user.id);
    const [active,balance,totals,history,owned] = await Promise.all([
      env.DB.prepare(`SELECT a.card_id,a.updated_at,c.name,c.franchise,c.image_url,o.id AS ownership_id,o.purchase_price,o.refunded_at,o.refund_amount
        FROM active_cards a JOIN card_catalog c ON c.id=a.card_id LEFT JOIN card_ownership o ON o.user_id=a.user_id AND o.card_id=a.card_id WHERE a.user_id=?`).bind(user.id).first(),
      env.DB.prepare('SELECT balance FROM card_wallets WHERE user_id=?').bind(user.id).first(),
      env.DB.prepare('SELECT COUNT(*) AS owned_count,COALESCE(SUM(purchase_price),0) AS total_spent,COALESCE(SUM(refund_amount),0) AS total_refunded FROM card_ownership WHERE user_id=?').bind(user.id).first(),
      env.DB.prepare(`SELECT h.*,a.name AS from_name,b.name AS to_name FROM card_switch_history h LEFT JOIN card_catalog a ON a.id=h.from_card_id LEFT JOIN card_catalog b ON b.id=h.to_card_id WHERE h.user_id=? ORDER BY h.created_at DESC LIMIT 20`).bind(user.id).all(),
      env.DB.prepare(`SELECT o.id AS ownership_id,o.purchase_price,o.acquired_at,o.refund_amount,o.refunded_at,c.id AS card_id,c.name,c.franchise,c.image_url,c.rarity,CASE WHEN a.card_id IS NULL THEN 0 ELSE 1 END AS active FROM card_ownership o JOIN card_catalog c ON c.id=o.card_id LEFT JOIN active_cards a ON a.user_id=o.user_id AND a.card_id=o.card_id WHERE o.user_id=? ORDER BY active DESC,o.acquired_at DESC`).bind(user.id).all()
    ]);
    const nextFree = active ? addDaysIso(active.updated_at,30) : null;
    const totalSpent = Number(totals?.total_spent||0);
    const totalRefunded = Number(totals?.total_refunded||0);
    return json({active:active||null,balance:Number(balance?.balance||0),ownedCount:Number(totals?.owned_count||0),totalSpent,totalRefunded,netSpent:Math.max(0,totalSpent-totalRefunded),lastSwitchAt:active?.updated_at||null,nextFreeSwitchAt:nextFree,ownedCards:owned.results||[],history:history.results||[]});
  }

  if (path === '/api/race-subraces' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare('SELECT id,race,name,description,image_url,sort_order FROM race_subraces WHERE is_active=1 ORDER BY race,sort_order,name').all();
    return json({subraces:rows.results||[]});
  }
  if (path === '/api/admin/race-subraces' && method === 'POST') {
    const authError = requireRole(user,'master'); if (authError) return authError;
    const data = await bodyJson(request)||{}; const race=safeText(data.race,50); const name=safeText(data.name,100);
    if (!race || !name) return fail('Raça e sub-raça são obrigatórias.');
    const id=uid();
    await env.DB.prepare(`INSERT INTO race_subraces (id,race,name,description,image_url,sort_order,is_active) VALUES (?,?,?,?,?,?,1)
      ON CONFLICT(race,name) DO UPDATE SET description=excluded.description,image_url=excluded.image_url,sort_order=excluded.sort_order,is_active=1,updated_at=datetime('now')`)
      .bind(id,race,name,safeText(data.description,1500),safeImageUrl(data.image_url),asInt(data.sort_order,0)).run();
    await audit(env,user,'race_subrace',`${race}:${name}`,'race_subrace_saved',{race,name});
    return json({ok:true});
  }

  // Remuneração por tarefa: configurada pelo Mestre e paga somente na conclusão validada.
  if(path==='/api/admin/task-rewards'&&method==='GET'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const rows=await env.DB.prepare('SELECT * FROM hv_task_rewards ORDER BY mode,task_key').all();return json({rewards:rows.results||[]});
  }
  if(path==='/api/admin/task-rewards'&&method==='PUT'){
    const authError=requireRole(user,'master');if(authError)return authError;const d=await bodyJson(request)||{};
    const key=safeText(d.task_key,80),amount=clamp(asInt(d.amount),0,2147483647);if(!key)return fail('Tarefa inválida.');
    const row=await env.DB.prepare('SELECT task_key FROM hv_task_rewards WHERE task_key=?').bind(key).first();if(!row)return fail('Tarefa não encontrada.',404);
    await env.DB.prepare("UPDATE hv_task_rewards SET amount=?,active=?,updated_by=?,updated_at=datetime('now') WHERE task_key=?").bind(amount,d.active===false?0:1,user.id,key).run();
    await audit(env,user,'task_reward',key,'task_reward_updated',{amount,active:d.active!==false});return json({ok:true});
  }

  // Fichas produzidas pelo Ficheiro no Modo Cena: banco próprio, sem misturar fichas Card.
  if(path==='/api/scene-skill-sheet-characters'&&method==='GET'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária: Ficheiro de Cena ou Mestre.',403);
    const rows=await env.DB.prepare(`SELECT sc.id,sc.name,sc.user_id,u.display_name AS player_name FROM scene_characters sc JOIN users u ON u.id=sc.user_id WHERE sc.state<>'archived' ORDER BY sc.name`).all();return json({characters:rows.results||[]});
  }
  if(path==='/api/scene-skill-sheets'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;
    const q=safeText(url.searchParams.get('q'),100),canManage=await hasPermission(env,user,'scene_sheets','manage','scene');const rows=await env.DB.prepare(`SELECT s.*,GROUP_CONCAT(c.name,' · ') AS character_names
      FROM scene_skill_sheets s LEFT JOIN scene_skill_sheet_characters sc ON sc.sheet_id=s.id LEFT JOIN scene_characters c ON c.id=sc.character_id
      WHERE (?=1 OR s.is_published=1) AND (?='' OR s.name LIKE '%'||?||'%' OR c.name LIKE '%'||?||'%') GROUP BY s.id ORDER BY s.name`).bind(canManage?1:0,q,q,q).all();
    return json({sheets:rows.results||[],canManage});
  }
  if(path==='/api/admin/scene-skill-sheets'&&method==='POST'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária: Ficheiro de Cena ou Mestre.',403);
    const d=await bodyJson(request)||{},name=safeText(d.name,120);if(!name)return fail('Informe o nome da ficha.');
    let attributes=Array.isArray(d.attributes)?d.attributes:[],observations=Array.isArray(d.observations)?d.observations:[],tags=Array.isArray(d.tags)?d.tags:[],characterIds=Array.isArray(d.character_ids)?d.character_ids:[];
    attributes=attributes.slice(0,1000).map(a=>({attribute:safeText(a.attribute,20).toUpperCase(),value:safeText(a.value,120),condition:safeText(a.condition,300),cost:safeText(a.cost,300)})).filter(a=>['ATK','DEF','HP','VG','EN'].includes(a.attribute)&&a.value);
    observations=observations.slice(0,1000).map(x=>safeText(x,1000)).filter(Boolean);tags=tags.slice(0,50).map(x=>safeText(x,40)).filter(Boolean);
    const id=uid(),price=clamp(asInt(d.price),0,2147483647),image=safeImageUrl(d.image_url);
    const snap={name,rank:safeText(d.rank,40),description:safeText(d.description,5000),attributes,observations,tags,price,image_url:image,character_ids:characterIds};
    await env.DB.prepare(`INSERT INTO scene_skill_sheets(id,name,rank,description,attributes_json,observations_json,tags_json,price,image_url,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(id,snap.name,snap.rank,snap.description,JSON.stringify(attributes),JSON.stringify(observations),JSON.stringify(tags),price,image,user.id,user.id).run();
    for(const characterId of characterIds){const exists=await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(safeText(characterId,80)).first();if(exists)await env.DB.prepare('INSERT OR IGNORE INTO scene_skill_sheet_characters(sheet_id,character_id) VALUES(?,?)').bind(id,characterId).run();}
    await env.DB.prepare('INSERT INTO scene_skill_sheet_history(id,sheet_id,actor_user_id,action,snapshot_json) VALUES(?,?,?,?,?)').bind(uid(),id,user.id,'created',JSON.stringify(snap)).run();
    const reward=await env.DB.prepare("SELECT amount,active FROM hv_task_rewards WHERE task_key='ficheiro_scene_sheet'").first();
    if(d.is_published!==false&&reward?.active&&Number(reward.amount)>0){await getOrCreateWallets(env,user.id);const key=`task:ficheiro-scene:${id}`;await env.DB.batch([
      env.DB.prepare('UPDATE scene_wallets SET balance=balance+?,updated_at=datetime(\'now\') WHERE user_id=?').bind(Number(reward.amount),user.id),
      env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'scene',?,balance,'Produção de ficha de Cena',?,? FROM scene_wallets WHERE user_id=?`).bind(uid(),user.id,Number(reward.amount),user.id,key,user.id)
    ]);}
    await audit(env,user,'scene_skill_sheet',id,'scene_skill_sheet_created',{name});return json({ok:true,id},201);
  }
  const sceneSheetMatch=path.match(/^\/api\/admin\/scene-skill-sheets\/([^/]+)$/);
  if(sceneSheetMatch&&method==='PATCH'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária: Ficheiro de Cena ou Mestre.',403);
    const id=decodeURIComponent(sceneSheetMatch[1]),old=await env.DB.prepare('SELECT * FROM scene_skill_sheets WHERE id=?').bind(id).first();if(!old)return fail('Ficha não encontrada.',404);
    const d=await bodyJson(request)||{},name=safeText(d.name,120);if(!name)return fail('Informe o nome da ficha.');
    const attrs=(Array.isArray(d.attributes)?d.attributes:JSON.parse(old.attributes_json||'[]')).slice(0,1000).map(a=>({attribute:safeText(a.attribute,20).toUpperCase(),value:safeText(a.value,120),condition:safeText(a.condition,300),cost:safeText(a.cost,300)})).filter(a=>['ATK','DEF','HP','VG','EN'].includes(a.attribute)&&a.value),obs=(Array.isArray(d.observations)?d.observations:JSON.parse(old.observations_json||'[]')).slice(0,1000).map(x=>safeText(x,1000)).filter(Boolean),tags=(Array.isArray(d.tags)?d.tags:JSON.parse(old.tags_json||'[]')).slice(0,50).map(x=>safeText(x,40)).filter(Boolean);
    const ids=Array.isArray(d.character_ids)?d.character_ids:[];const price=clamp(asInt(d.price,old.price),0,2147483647),image=d.image_url!==undefined?safeImageUrl(d.image_url):old.image_url;
    const snap={name,rank:safeText(d.rank,40),description:safeText(d.description,5000),attributes:attrs,observations:obs,tags,price,image_url:image,character_ids:ids};
    await env.DB.prepare(`UPDATE scene_skill_sheets SET name=?,rank=?,description=?,attributes_json=?,observations_json=?,tags_json=?,price=?,image_url=?,is_published=?,updated_by=?,updated_at=datetime('now') WHERE id=?`).bind(name,snap.rank,snap.description,JSON.stringify(attrs),JSON.stringify(obs),JSON.stringify(tags),price,image,d.is_published===false?0:1,user.id,id).run();
    if(Array.isArray(d.character_ids)){await env.DB.prepare('DELETE FROM scene_skill_sheet_characters WHERE sheet_id=?').bind(id).run();for(const cid of ids){const c=await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(safeText(cid,80)).first();if(c)await env.DB.prepare('INSERT OR IGNORE INTO scene_skill_sheet_characters(sheet_id,character_id) VALUES(?,?)').bind(id,cid).run();}}
    await env.DB.prepare('INSERT INTO scene_skill_sheet_history(id,sheet_id,actor_user_id,action,snapshot_json) VALUES(?,?,?,?,?)').bind(uid(),id,user.id,'updated',JSON.stringify(snap)).run();
    if(Number(old.is_published||0)===0&&d.is_published!==false){const reward=await env.DB.prepare("SELECT amount,active FROM hv_task_rewards WHERE task_key='ficheiro_scene_sheet'").first();if(reward?.active&&Number(reward.amount)>0){await getOrCreateWallets(env,user.id);const rewardKey=`task:ficheiro-scene:${id}`;await env.DB.batch([
      env.DB.prepare("UPDATE scene_wallets SET balance=balance+?,updated_at=datetime('now') WHERE user_id=? AND NOT EXISTS(SELECT 1 FROM wallet_transactions WHERE source_key=?)").bind(Number(reward.amount),user.id,rewardKey),
      env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'scene',?,balance,'Publicação de ficha de Cena pelo Ficheiro',?,? FROM scene_wallets WHERE user_id=? AND NOT EXISTS(SELECT 1 FROM wallet_transactions WHERE source_key=?)`).bind(uid(),user.id,Number(reward.amount),user.id,rewardKey,user.id,rewardKey)
    ]);}}
    await audit(env,user,'scene_skill_sheet',id,'scene_skill_sheet_updated',{name});return json({ok:true});
  }
  if(sceneSheetMatch&&method==='DELETE'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária: Ficheiro de Cena ou Mestre.',403);
    const id=decodeURIComponent(sceneSheetMatch[1]);const old=await env.DB.prepare('SELECT * FROM scene_skill_sheets WHERE id=?').bind(id).first();if(!old)return fail('Ficha não encontrada.',404);
    await env.DB.prepare('UPDATE scene_skill_sheets SET is_published=0,updated_by=?,updated_at=datetime(\'now\') WHERE id=?').bind(user.id,id).run();await env.DB.prepare('INSERT INTO scene_skill_sheet_history(id,sheet_id,actor_user_id,action,snapshot_json) VALUES(?,?,?,?,?)').bind(uid(),id,user.id,'unpublished',JSON.stringify(old)).run();await audit(env,user,'scene_skill_sheet',id,'scene_skill_sheet_unpublished',{name:old.name});return json({ok:true});
  }
  if(path.startsWith('/api/admin/scene-skill-sheets/')&&path.endsWith('/history')&&method==='GET'){
    if(!await hasPermission(env,user,'scene_sheets','manage','scene'))return fail('Permissão necessária.',403);const id=path.split('/')[4];const rows=await env.DB.prepare(`SELECT h.*,u.display_name AS actor FROM scene_skill_sheet_history h LEFT JOIN users u ON u.id=h.actor_user_id WHERE h.sheet_id=? ORDER BY h.created_at DESC`).bind(id).all();return json({history:rows.results||[]});
  }

  // Pedidos de ficha Card (máximo de três por dia por conta) e fluxo de acesso do Ficheiro.
  if(path==='/api/card-workbench'&&method==='GET'){
    const authError=requireRole(user);if(authError)return authError;
    const [mine,orders,sheets,pendingRequests,pendingAccess,pendingOrders,rewards]=await Promise.all([
      env.DB.prepare(`SELECT r.*,s.name AS sheet_name,(SELECT status FROM card_skill_sheet_access_requests ar WHERE ar.request_id=r.id AND ar.user_id=r.user_id ORDER BY ar.created_at DESC LIMIT 1) AS access_status FROM card_skill_sheet_requests r LEFT JOIN card_skill_sheets s ON s.id=r.skill_sheet_id WHERE r.user_id=? ORDER BY r.created_at DESC LIMIT 30`).bind(user.id).all(),
      env.DB.prepare(`SELECT o.*,s.name AS sheet_name,b.display_name AS buyer_name,g.display_name AS gedo_name FROM card_gedo_orders o JOIN card_skill_sheets s ON s.id=o.skill_sheet_id JOIN users b ON b.id=o.buyer_user_id LEFT JOIN users g ON g.id=o.gedo_user_id WHERE o.buyer_user_id=? OR o.gedo_user_id=? ORDER BY o.created_at DESC LIMIT 50`).bind(user.id,user.id).all(),
      env.DB.prepare(`SELECT s.id,s.name,s.category,s.description,s.effects_text,s.restrictions_text,s.price FROM card_skill_sheets s WHERE s.is_active=1 AND (?=1 OR EXISTS(SELECT 1 FROM card_skill_sheet_access a WHERE a.skill_sheet_id=s.id AND a.user_id=? AND a.expires_at>datetime('now'))) ORDER BY s.category,s.name`).bind(await hasPermission(env,user,'card_ficheiro','manage','card')?1:0,user.id).all(),
      hasPermission(env,user,'card_ficheiro','manage','card')?env.DB.prepare(`SELECT r.*,u.display_name AS requester FROM card_skill_sheet_requests r JOIN users u ON u.id=r.user_id WHERE r.status='pending' ORDER BY r.created_at`).all():Promise.resolve({results:[]}),
      hasPermission(env,user,'card_ficheiro','manage','card')?env.DB.prepare(`SELECT a.*,r.character_name,r.skill_name,u.display_name AS requester,s.name AS sheet_name FROM card_skill_sheet_access_requests a JOIN card_skill_sheet_requests r ON r.id=a.request_id JOIN users u ON u.id=a.user_id JOIN card_skill_sheets s ON s.id=a.skill_sheet_id WHERE a.status='pending' ORDER BY a.created_at`).all():Promise.resolve({results:[]}),
      hasPermission(env,user,'gedo_orders','deliver','card')?env.DB.prepare(`SELECT o.*,s.name AS sheet_name,u.display_name AS buyer_name FROM card_gedo_orders o JOIN card_skill_sheets s ON s.id=o.skill_sheet_id JOIN users u ON u.id=o.buyer_user_id WHERE o.status='pending' OR (o.status='accepted' AND o.gedo_user_id=?) ORDER BY o.created_at`).bind(user.id).all():Promise.resolve({results:[]}),
      env.DB.prepare('SELECT task_key,amount,active FROM hv_task_rewards WHERE task_key IN (\'gedo_card_delivery\',\'ficheiro_card_sheet\')').all()
    ]);
    const access=await env.DB.prepare(`SELECT a.*,s.name AS sheet_name FROM card_skill_sheet_access a JOIN card_skill_sheets s ON s.id=a.skill_sheet_id WHERE a.user_id=? AND a.expires_at>datetime('now')`).bind(user.id).all();
    return json({requests:mine.results||[],orders:orders.results||[],sheets:sheets.results||[],pendingRequests:pendingRequests.results||[],pendingAccess:pendingAccess.results||[],pendingOrders:pendingOrders.results||[],access:access.results||[],canFicheiro:await hasPermission(env,user,'card_ficheiro','manage','card'),canGedo:await hasPermission(env,user,'gedo_orders','deliver','card'),rewards:rewards.results||[]});
  }
  if(path==='/api/card-skill-sheet-requests'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{},character=safeText(d.character_name,120),skill=safeText(d.skill_name,120),ref=safeHttpUrl(d.reference_url);if(!character||!skill||!ref)return fail('Informe personagem, ficha/habilidade e um link de referência HTTP(S).');
    const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM card_skill_sheet_requests WHERE user_id=? AND date(datetime(created_at,'-3 hours'))=date(datetime('now','-3 hours'))").bind(user.id).first();if(Number(count?.n||0)>=3)return fail('Limite diário atingido: até três pedidos de ficha por dia.');
    const id=uid();await env.DB.prepare('INSERT INTO card_skill_sheet_requests(id,user_id,character_name,skill_name,reference_url,notes) VALUES(?,?,?,?,?,?)').bind(id,user.id,character,skill,ref,safeText(d.notes,1000)).run();await audit(env,user,'card_skill_sheet_request',id,'card_sheet_requested',{character,skill});return json({ok:true,id},201);
  }
  const cardSheetRequestMatch=path.match(/^\/api\/admin\/card-skill-sheet-requests\/([^/]+)$/);
  if(cardSheetRequestMatch&&method==='PATCH'){
    if(!await hasPermission(env,user,'card_ficheiro','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const id=decodeURIComponent(cardSheetRequestMatch[1]),d=await bodyJson(request)||{},status=['ready','rejected'].includes(d.status)?d.status:'';if(!status)return fail('Estado inválido.');
    const requestRow=await env.DB.prepare('SELECT * FROM card_skill_sheet_requests WHERE id=?').bind(id).first();if(!requestRow)return fail('Pedido não encontrado.',404);if(requestRow.status!=='pending')return fail('Este pedido já foi processado.',409);
    const sheetId=safeText(d.skill_sheet_id,80);if(status==='ready'&&!sheetId)return fail('Vincule a ficha produzida antes de concluir o pedido.');if(sheetId&&!await env.DB.prepare('SELECT id FROM card_skill_sheets WHERE id=? AND is_active=1').bind(sheetId).first())return fail('Ficha não encontrada.');
    await env.DB.prepare(`UPDATE card_skill_sheet_requests SET status=?,skill_sheet_id=?,handled_by=?,handled_at=datetime('now') WHERE id=?`).bind(status,sheetId||null,user.id,id).run();await audit(env,user,'card_skill_sheet_request',id,'card_sheet_request_handled',{status,sheetId});return json({ok:true});
  }
  const accessRequestMatch=path.match(/^\/api\/card-skill-sheet-requests\/([^/]+)\/access$/);
  if(accessRequestMatch&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const id=decodeURIComponent(accessRequestMatch[1]);const r=await env.DB.prepare("SELECT id,user_id,skill_sheet_id,status FROM card_skill_sheet_requests WHERE id=? AND user_id=?").bind(id,user.id).first();if(!r||r.status!=='ready'||!r.skill_sheet_id)return fail('A ficha ainda não está pronta para solicitar acesso.');
    const [activeAccess,pendingAccess]=await Promise.all([env.DB.prepare("SELECT id FROM card_skill_sheet_access WHERE request_id=? AND user_id=? AND expires_at>datetime('now') LIMIT 1").bind(id,user.id).first(),env.DB.prepare("SELECT id FROM card_skill_sheet_access_requests WHERE request_id=? AND user_id=? AND status='pending' LIMIT 1").bind(id,user.id).first()]);
    if(activeAccess)return fail('Você já possui acesso válido a esta ficha.');if(pendingAccess)return fail('Já existe uma solicitação de acesso aguardando análise.');
    await env.DB.prepare("INSERT INTO card_skill_sheet_access_requests(id,request_id,user_id,skill_sheet_id) VALUES(?,?,?,?)").bind(uid(),id,user.id,r.skill_sheet_id).run();return json({ok:true});
  }
  const accessGrantMatch=path.match(/^\/api\/admin\/card-skill-sheet-access\/([^/]+)\/(grant|deny)$/);
  if(accessGrantMatch&&method==='POST'){
    if(!await hasPermission(env,user,'card_ficheiro','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const id=decodeURIComponent(accessGrantMatch[1]),action=accessGrantMatch[2],a=await env.DB.prepare('SELECT * FROM card_skill_sheet_access_requests WHERE id=?').bind(id).first();if(!a||a.status!=='pending')return fail('Solicitação não encontrada ou já processada.',404);
    if(action==='deny')await env.DB.prepare("UPDATE card_skill_sheet_access_requests SET status='denied',handled_by=? WHERE id=?").bind(user.id,id).run();
    else {const expiry=sqlUtc(saoPauloBoundaryUtc(1,0));await env.DB.batch([
      env.DB.prepare("UPDATE card_skill_sheet_access_requests SET status='granted',handled_by=? WHERE id=? AND status='pending'").bind(user.id,id),
      env.DB.prepare('INSERT OR IGNORE INTO card_skill_sheet_access(id,request_id,user_id,skill_sheet_id,granted_by,expires_at) VALUES(?,?,?,?,?,?)').bind(uid(),a.request_id,a.user_id,a.skill_sheet_id,user.id,expiry)
    ]);}
    await audit(env,user,'card_skill_sheet_access_request',id,action==='grant'?'card_sheet_access_granted':'card_sheet_access_denied',{userId:a.user_id,sheetId:a.skill_sheet_id});return json({ok:true});
  }
  if(path==='/api/card-gedo-orders'&&method==='POST'){
    const authError=requireRole(user);if(authError)return authError;const d=await bodyJson(request)||{},requestId=safeText(d.request_id,80),sheetId=safeText(d.skill_sheet_id,80),character=safeText(d.character_name,120),name=safeText(d.custom_card_name,120);
    if(!requestId||!sheetId||!character)return fail('Informe pedido de origem, ficha e personagem.');
    const access=await env.DB.prepare(`SELECT 1 AS ok FROM card_skill_sheet_access a JOIN card_skill_sheet_requests r ON r.id=a.request_id WHERE a.request_id=? AND a.user_id=? AND a.skill_sheet_id=? AND a.expires_at>datetime('now') AND r.status='ready'`).bind(requestId,user.id,sheetId).first();if(!access)return fail('Você precisa de acesso temporário válido à ficha para solicitar o Card.',403);
    const sheet=await env.DB.prepare('SELECT id,name,price FROM card_skill_sheets WHERE id=? AND is_active=1').bind(sheetId).first();if(!sheet)return fail('Ficha não encontrada.');
    const existingOrder=await env.DB.prepare('SELECT id,status FROM card_gedo_orders WHERE request_id=?').bind(requestId).first();if(existingOrder)return fail('Este pedido de ficha já foi enviado ao Gedo.',409);
    const price=clamp(asInt(sheet.price),0,2147483647),reward=0;const id=uid();await env.DB.prepare('INSERT INTO card_gedo_orders(id,buyer_user_id,skill_sheet_id,request_id,character_name,custom_card_name,price,gedo_reward) VALUES(?,?,?,?,?,?,?,?)').bind(id,user.id,sheetId,requestId,character,name||sheet.name,price,reward).run();await audit(env,user,'gedo_order',id,'gedo_order_created',{sheetId,price});return json({ok:true,id},201);
  }
  const gedoAcceptMatch=path.match(/^\/api\/admin\/card-gedo-orders\/([^/]+)\/accept$/);
  if(gedoAcceptMatch&&method==='POST'){
    if(!await hasPermission(env,user,'gedo_orders','deliver','card'))return fail('Permissão necessária: Gedo ou Mestre.',403);const id=decodeURIComponent(gedoAcceptMatch[1]);const reward=await env.DB.prepare("SELECT amount,active FROM hv_task_rewards WHERE task_key='gedo_card_delivery'").first();
    const result=await env.DB.prepare("UPDATE card_gedo_orders SET status='accepted',gedo_user_id=?,gedo_reward=? ,accepted_at=datetime('now') WHERE id=? AND status='pending'").bind(user.id,reward?.active?Number(reward.amount||0):0,id).run();if(!result.meta?.changes)return fail('Pedido indisponível ou já assumido por outro Gedo.',409);await audit(env,user,'gedo_order',id,'gedo_order_accepted',{reward:Number(reward?.amount||0)});return json({ok:true});
  }
  const gedoDeliverMatch=path.match(/^\/api\/admin\/card-gedo-orders\/([^/]+)\/deliver$/);
  if(gedoDeliverMatch&&method==='POST'){
    if(!await hasPermission(env,user,'gedo_orders','deliver','card'))return fail('Permissão necessária: Gedo ou Mestre.',403);const id=decodeURIComponent(gedoDeliverMatch[1]),d=await bodyJson(request)||{};
    const order=await env.DB.prepare("SELECT * FROM card_gedo_orders WHERE id=? AND status='accepted' AND gedo_user_id=?").bind(id,user.id).first();if(!order)return fail('Pedido não está atribuído a você ou já foi entregue.',409);if(order.buyer_user_id===user.id)return fail('O Gedo não pode entregar um pedido para a própria conta.');
    await getOrCreateWallets(env,order.buyer_user_id);await getOrCreateWallets(env,user.id);
    const cardId=uid(),ownershipId=uid(),price=Number(order.price||0),reward=Number(order.gedo_reward||0),cardName=safeText(d.card_name,120)||order.custom_card_name||'Card';
    const sheet=await env.DB.prepare('SELECT name,category,description,effects_text,restrictions_text FROM card_skill_sheets WHERE id=?').bind(order.skill_sheet_id).first();if(!sheet)return fail('Ficha vinculada não encontrada.');
    const ficha=JSON.stringify({skill_sheet_id:order.skill_sheet_id,skill_name:sheet.name,category:sheet.category,description:sheet.description,effects:sheet.effects_text,restrictions:sheet.restrictions_text});
    try{
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO card_catalog(id,name,franchise,description,image_url,ficha,rarity,available)
          SELECT ?,?,?,?, ?,?,'Comum',0 WHERE EXISTS(SELECT 1 FROM card_gedo_orders o JOIN card_wallets w ON w.user_id=o.buyer_user_id
            WHERE o.id=? AND o.status='accepted' AND o.gedo_user_id=? AND w.balance>=?)`).bind(cardId,cardName,'Hylex Verse',`Card produzido por ${user.display_name}.`,safeImageUrl(d.image_url),ficha,id,user.id,price),
        env.DB.prepare("UPDATE card_gedo_orders SET status='delivered',card_id=?,delivered_at=datetime('now') WHERE id=? AND status='accepted' AND gedo_user_id=? AND EXISTS(SELECT 1 FROM card_catalog WHERE id=?)").bind(cardId,id,user.id,cardId),
        env.DB.prepare('INSERT OR IGNORE INTO card_catalog_skill_sheets(card_id,skill_sheet_id,sort_order) SELECT ?,?,0 WHERE EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status=\'delivered\' AND card_id=?)').bind(cardId,order.skill_sheet_id,id,cardId),
        env.DB.prepare('UPDATE card_wallets SET balance=balance-?,updated_at=datetime(\'now\') WHERE user_id=? AND EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status=\'delivered\' AND card_id=?)').bind(price,order.buyer_user_id,id,cardId),
        env.DB.prepare('INSERT OR IGNORE INTO card_ownership(id,user_id,card_id,acquisition_note,purchase_price) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status=\'delivered\' AND card_id=?)').bind(ownershipId,order.buyer_user_id,cardId,`Entrega Gedo · ${id}`,price,id,cardId),
        env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'card',?,balance,'Compra de Card entregue pelo Gedo',?,? FROM card_wallets WHERE user_id=? AND EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status='delivered' AND card_id=?)`).bind(uid(),order.buyer_user_id,-price,user.id,`gedo:buyer:${id}`,order.buyer_user_id,id,cardId),
        env.DB.prepare('UPDATE card_wallets SET balance=balance+?,updated_at=datetime(\'now\') WHERE user_id=? AND EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status=\'delivered\' AND card_id=?)').bind(reward,user.id,id,cardId),
        env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'card',?,balance,'Pagamento por entrega de Card (Gedo)',?,? FROM card_wallets WHERE user_id=? AND EXISTS(SELECT 1 FROM card_gedo_orders WHERE id=? AND status='delivered' AND card_id=?)`).bind(uid(),user.id,reward,user.id,`gedo:reward:${id}`,user.id,id,cardId)
      ]);
      const done=await env.DB.prepare("SELECT status,card_id FROM card_gedo_orders WHERE id=?").bind(id).first();if(done?.status!=='delivered'||done.card_id!==cardId)return fail('Saldo insuficiente ou pedido já processado. Nenhuma cobrança foi realizada.',409);
    }catch(e){return fail('Não foi possível concluir a entrega: '+safeText(e.message,180),409);}
    await audit(env,user,'gedo_order',id,'gedo_order_delivered',{buyer:order.buyer_user_id,cardId,price,reward});return json({ok:true,card_id:cardId,price,reward});
  }

  if (path === '/api/card-skill-sheets' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const canManage=await hasPermission(env,user,'card_skills','manage','card');
    const rows = await env.DB.prepare(`SELECT s.id,s.name,s.category,s.description,s.effects_text,s.restrictions_text,s.price,s.created_at
      FROM card_skill_sheets s WHERE s.is_active=1 AND (?=1 OR EXISTS(SELECT 1 FROM card_skill_sheet_access a WHERE a.skill_sheet_id=s.id AND a.user_id=? AND a.expires_at>datetime('now')))
      ORDER BY s.category,s.name`).bind(canManage?1:0,user.id).all();
    return json({ sheets: rows.results || [], canManage });
  }
  if (path === '/api/admin/card-skill-sheets' && method === 'POST') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const data = await bodyJson(request) || {};
    const name = safeText(data.name, 120);
    if (!name) return fail('Informe o nome da ficha de habilidade.');
    const id = uid();
    await env.DB.prepare(`INSERT INTO card_skill_sheets (id,name,category,description,effects_text,restrictions_text,price,created_by)
      VALUES (?,?,?,?,?,?,?,?)`).bind(id,name,safeText(data.category,50)||'Habilidade',safeText(data.description,2000),safeText(data.effects_text,4000),safeText(data.restrictions_text,4000),clamp(asInt(data.price),0,2147483647),user.id).run();
    const sheetReward=await env.DB.prepare("SELECT amount,active FROM hv_task_rewards WHERE task_key='ficheiro_card_sheet'").first();
    if(sheetReward?.active&&Number(sheetReward.amount)>0){await getOrCreateWallets(env,user.id);const rewardKey=`task:ficheiro-card:${id}`;await env.DB.batch([
      env.DB.prepare("UPDATE card_wallets SET balance=balance+?,updated_at=datetime('now') WHERE user_id=?").bind(Number(sheetReward.amount),user.id),
      env.DB.prepare(`INSERT OR IGNORE INTO wallet_transactions(id,user_id,mode,delta,balance_after,reason,created_by,source_key) SELECT ?,?,'card',?,balance,'Produção de ficha Card pelo Ficheiro',?,? FROM card_wallets WHERE user_id=?`).bind(uid(),user.id,Number(sheetReward.amount),user.id,rewardKey,user.id)
    ]);}
    await audit(env,user,'card_skill_sheet',id,'card_skill_sheet_created',{name,category:safeText(data.category,50)||'Habilidade',price:clamp(asInt(data.price),0,2147483647)});
    return json({ok:true,id},201);
  }

  const cardSheetEditMatch=path.match(/^\/api\/admin\/card-skill-sheets\/([^/]+)$/);
  if(cardSheetEditMatch&&method==='PATCH'){
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);const id=decodeURIComponent(cardSheetEditMatch[1]),d=await bodyJson(request)||{},name=safeText(d.name,120);if(!name)return fail('Informe o nome da ficha.');
    const old=await env.DB.prepare('SELECT id FROM card_skill_sheets WHERE id=?').bind(id).first();if(!old)return fail('Ficha não encontrada.',404);
    await env.DB.prepare(`UPDATE card_skill_sheets SET name=?,category=?,description=?,effects_text=?,restrictions_text=?,price=?,is_active=?,updated_at=datetime('now') WHERE id=?`).bind(name,safeText(d.category,50)||'Habilidade',safeText(d.description,2000),safeText(d.effects_text,4000),safeText(d.restrictions_text,4000),clamp(asInt(d.price),0,2147483647),d.is_active===false?0:1,id).run();await audit(env,user,'card_skill_sheet',id,'card_skill_sheet_updated',{name});return json({ok:true});
  }
  if(cardSheetEditMatch&&method==='DELETE'){
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);const id=decodeURIComponent(cardSheetEditMatch[1]);await env.DB.prepare("UPDATE card_skill_sheets SET is_active=0,updated_at=datetime('now') WHERE id=?").bind(id).run();await audit(env,user,'card_skill_sheet',id,'card_skill_sheet_archived',{});return json({ok:true});
  }

  if (path === '/api/card-skill-trees' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const canManage=await hasPermission(env,user,'card_skills','manage','card');
    const [trees,nodes,edges] = await Promise.all([
      env.DB.prepare('SELECT id,name,description,direction,sort_order FROM card_skill_trees WHERE is_active=1 ORDER BY sort_order,name').all(),
      env.DB.prepare(`SELECT n.tree_id,n.skill_sheet_id,n.sort_order,n.position_x,n.position_y,s.name,s.category,s.description,s.effects_text,s.restrictions_text
        FROM card_skill_tree_nodes n JOIN card_skill_sheets s ON s.id=n.skill_sheet_id WHERE s.is_active=1 AND (?=1 OR EXISTS(SELECT 1 FROM card_skill_sheet_access a WHERE a.skill_sheet_id=s.id AND a.user_id=? AND a.expires_at>datetime('now'))) ORDER BY n.tree_id,n.sort_order,s.name`).bind(canManage?1:0,user.id).all(),
      env.DB.prepare(`SELECT e.id,e.tree_id,e.parent_skill_id,e.child_skill_id FROM card_skill_tree_edges e
        WHERE ?=1 OR (EXISTS(SELECT 1 FROM card_skill_sheet_access a WHERE a.skill_sheet_id=e.parent_skill_id AND a.user_id=? AND a.expires_at>datetime('now'))
        AND EXISTS(SELECT 1 FROM card_skill_sheet_access b WHERE b.skill_sheet_id=e.child_skill_id AND b.user_id=? AND b.expires_at>datetime('now'))) ORDER BY e.created_at,e.id`).bind(canManage?1:0,user.id,user.id).all()
    ]);
    return json({trees:trees.results||[],nodes:nodes.results||[],edges:edges.results||[],canManage});
  }
  if (path === '/api/admin/card-skill-trees' && method === 'POST') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const data = await bodyJson(request)||{}; const name=safeText(data.name,100);
    const direction=['down','up','left','right'].includes(data.direction)?data.direction:'down';
    if(!name) return fail('Informe o nome da árvore.');
    const id=uid();
    await env.DB.prepare(`INSERT INTO card_skill_trees (id,name,description,direction,sort_order,created_by) VALUES (?,?,?,?,?,?)`)
      .bind(id,name,safeText(data.description,1000),direction,asInt(data.sort_order,0),user.id).run();
    await audit(env,user,'card_skill_tree',id,'card_skill_tree_created',{name,direction});
    return json({ok:true,id},201);
  }
  if (path.startsWith('/api/admin/card-skill-trees/') && method === 'PATCH') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const treeId=path.split('/').pop(); const data=await bodyJson(request)||{};
    const direction=['down','up','left','right'].includes(data.direction)?data.direction:'';
    if(!direction) return fail('Direção inválida.');
    const result=await env.DB.prepare("UPDATE card_skill_trees SET direction=?,updated_at=datetime('now') WHERE id=? AND is_active=1").bind(direction,treeId).run();
    if(!result.meta?.changes) return fail('Árvore não encontrada.',404);
    return json({ok:true});
  }
  if (path === '/api/admin/card-skill-tree-nodes' && method === 'POST') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const data=await bodyJson(request)||{}; const treeId=safeText(data.tree_id,80); const skillId=safeText(data.skill_sheet_id,80);
    if(!treeId||!skillId) return fail('Selecione a árvore e a habilidade.');
    const [tree,skill]=await Promise.all([env.DB.prepare('SELECT id FROM card_skill_trees WHERE id=? AND is_active=1').bind(treeId).first(),env.DB.prepare('SELECT id FROM card_skill_sheets WHERE id=? AND is_active=1').bind(skillId).first()]);
    if(!tree||!skill) return fail('Árvore ou habilidade não encontrada.');
    await env.DB.prepare('INSERT OR IGNORE INTO card_skill_tree_nodes (tree_id,skill_sheet_id,sort_order) VALUES (?,?,?)').bind(treeId,skillId,asInt(data.sort_order,0)).run();
    return json({ok:true});
  }
  if (path === '/api/admin/card-skill-tree-edges' && method === 'POST') {
    if(!await hasPermission(env,user,'card_skills','manage','card'))return fail('Permissão necessária: Ficheiro ou Mestre.',403);
    const data=await bodyJson(request)||{}; const treeId=safeText(data.tree_id,80); const parent=safeText(data.parent_skill_id,80); const child=safeText(data.child_skill_id,80);
    if(!treeId||!parent||!child||parent===child) return fail('Selecione duas habilidades diferentes.');
    const nodes=await env.DB.prepare('SELECT skill_sheet_id FROM card_skill_tree_nodes WHERE tree_id=? AND skill_sheet_id IN (?,?)').bind(treeId,parent,child).all();
    if((nodes.results||[]).length!==2) return fail('As duas habilidades precisam pertencer à mesma árvore.');
    const existing=await env.DB.prepare('SELECT parent_skill_id,child_skill_id FROM card_skill_tree_edges WHERE tree_id=?').bind(treeId).all();
    const graph=new Map(); for(const e of (existing.results||[])){const a=graph.get(e.parent_skill_id)||[];a.push(e.child_skill_id);graph.set(e.parent_skill_id,a);}
    const stack=[child],seen=new Set(); let cycle=false; while(stack.length){const current=stack.pop();if(current===parent){cycle=true;break;}if(seen.has(current))continue;seen.add(current);stack.push(...(graph.get(current)||[]));}
    if(cycle) return fail('Essa conexão criaria um ciclo na árvore.');
    const id=uid(); await env.DB.prepare('INSERT OR IGNORE INTO card_skill_tree_edges (id,tree_id,parent_skill_id,child_skill_id) VALUES (?,?,?,?)').bind(id,treeId,parent,child).run();
    await audit(env,user,'card_skill_tree_edge',id,'card_skill_tree_edge_created',{treeId,parent,child});
    return json({ok:true},201);
  }

  if (path === '/api/cards' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT c.*,o.custom_name,o.purchase_price,o.refunded_at,o.refund_amount,COALESCE(NULLIF(o.custom_name,''),c.name) AS display_name, CASE WHEN o.id IS NULL THEN 0 ELSE 1 END AS owned,
      CASE WHEN a.card_id IS NULL THEN 0 ELSE 1 END AS active
      FROM card_catalog c LEFT JOIN card_ownership o ON o.card_id=c.id AND o.user_id=?
      LEFT JOIN active_cards a ON a.card_id=c.id AND a.user_id=? WHERE c.available=1 OR o.id IS NOT NULL ORDER BY c.name`).bind(user.id, user.id).all();
    return json({ cards: rows.results || [] });
  }
  if (path.startsWith('/api/cards/') && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const cardId = path.split('/')[3];
    const card = await env.DB.prepare('SELECT * FROM card_catalog WHERE id=?').bind(cardId).first();
    if (!card) return fail('Card não encontrado.', 404);
    const [reqs, skillSheets] = await Promise.all([
      env.DB.prepare(`SELECT cr.*,rp.title AS rule_title FROM card_requirements cr LEFT JOIN rules_pages rp ON rp.id=cr.rule_page_id WHERE cr.card_id=? ORDER BY cr.sort_order,cr.title`).bind(cardId).all(),
      env.DB.prepare(`SELECT s.id,s.name,s.category,s.description,s.effects_text,s.restrictions_text,link.sort_order FROM card_catalog_skill_sheets link JOIN card_skill_sheets s ON s.id=link.skill_sheet_id WHERE link.card_id=? AND s.is_active=1 ORDER BY link.sort_order,s.name`).bind(cardId).all()
    ]);
    const ownership = await env.DB.prepare('SELECT id,acquired_at,acquisition_note,custom_name,purchase_price,refunded_at,refund_amount FROM card_ownership WHERE card_id=? AND user_id=?').bind(cardId, user.id).first();
    let custom = { attributes: [], abilities: [], items: [] };
    if (ownership) {
      const [attributes, abilities, items] = await Promise.all([
        env.DB.prepare('SELECT name,value FROM card_character_attributes WHERE ownership_id=? ORDER BY sort_order,name').bind(ownership.id).all(),
        env.DB.prepare('SELECT name,category,description FROM card_character_abilities WHERE ownership_id=? ORDER BY created_at DESC').bind(ownership.id).all(),
        env.DB.prepare('SELECT name,quantity,description FROM card_character_items WHERE ownership_id=? ORDER BY name').bind(ownership.id).all()
      ]);
      custom = { attributes:attributes.results || [], abilities:abilities.results || [], items:items.results || [] };
    }
    return json({ card, requirements: reqs.results || [], skillSheets: skillSheets.results || [], owned: !!ownership, ownership, custom });
  }
  if (path === '/api/admin/card-catalog' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const rows = await env.DB.prepare('SELECT id,name,franchise,rarity,available FROM card_catalog ORDER BY name').all();
    return json({ cards: rows.results || [] });
  }

  if (path === '/api/admin/cards' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const name = safeText(data?.name, 120);
    if (!name) return fail('Informe o nome do card.');
    const id = uid();
    const skillSheetIds = [...new Set((Array.isArray(data.skill_sheet_ids) ? data.skill_sheet_ids : []).map(value => safeText(value,80)).filter(Boolean))].slice(0,40);
    if (!skillSheetIds.length) return fail('Selecione ao menos uma ficha-base de habilidade para criar este Card.', 400);
    if (skillSheetIds.length) {
      const placeholders = skillSheetIds.map(() => '?').join(',');
      const validSheets = await env.DB.prepare(`SELECT id FROM card_skill_sheets WHERE is_active=1 AND id IN (${placeholders})`).bind(...skillSheetIds).all();
      if ((validSheets.results || []).length !== skillSheetIds.length) return fail('Uma ou mais fichas de habilidade selecionadas não existem ou estão indisponíveis.', 400);
    }
    const statements = [env.DB.prepare('INSERT INTO card_catalog (id,name,franchise,description,image_url,ficha,rarity) VALUES (?,?,?,?,?,?,?)')
      .bind(id, name, safeText(data.franchise, 100), safeText(data.description, 3000), safeImageUrl(data.image_url), safeText(data.ficha, 10000), safeText(data.rarity, 40))];
    skillSheetIds.forEach((sheetId,index)=>statements.push(env.DB.prepare('INSERT INTO card_catalog_skill_sheets (card_id,skill_sheet_id,sort_order) VALUES (?,?,?)').bind(id,sheetId,index)));
    if (Array.isArray(data.requirements) && data.requirements.length) {
      statements.push(...data.requirements.slice(0, 40).map((r, i) => env.DB.prepare(`INSERT INTO card_requirements (id,card_id,title,description,requirement_type,rule_page_id,external_url,sort_order)
        VALUES (?,?,?,?,?,?,?,?)`).bind(uid(), id, safeText(r.title, 120), safeText(r.description, 1000), safeText(r.requirement_type, 60), safeText(r.rule_page_id, 80) || null, safeHttpUrl(r.external_url), i)));
    }
    await env.DB.batch(statements);
    await audit(env, user, 'card', id, 'card_created', { name, skillSheetIds });
    return json({ ok: true, id }, 201);
  }
  if (path === '/api/admin/card-ownership' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const userId = safeText(data?.user_id, 80); const cardId = safeText(data?.card_id, 80);
    if (!userId || !cardId) return fail('Jogador e card são obrigatórios.');
    const owner = await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first();
    const card = await env.DB.prepare('SELECT id FROM card_catalog WHERE id=?').bind(cardId).first();
    if (!owner || !card) return fail('Jogador ou card não encontrado.', 404);
    const price=Math.max(0,asInt(data.purchase_price,0));
    await env.DB.prepare('INSERT OR IGNORE INTO card_ownership (id,user_id,card_id,acquisition_note,purchase_price) VALUES (?,?,?,?,?)')
      .bind(uid(),userId,cardId,safeText(data.note,300),price).run();
    await env.DB.prepare('UPDATE card_ownership SET acquisition_note=?,purchase_price=? WHERE user_id=? AND card_id=? AND refunded_at IS NULL').bind(safeText(data.note,300),price,userId,cardId).run();
    let switchResult=null;
    if(data.make_active===true) switchResult=await activateCardForUser(env,userId,cardId,user.id);
    await audit(env,user,'card_ownership',`${userId}:${cardId}`,'card_assigned',{userId,cardId,active:data.make_active===true,purchasePrice:price});
    return json({ok:true,switchResult});
  }

  const cardOwnershipUpdateMatch = path.match(/^\/api\/admin\/card-ownership\/([^/]+)$/);
  if (cardOwnershipUpdateMatch && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const ownershipId=decodeURIComponent(cardOwnershipUpdateMatch[1]);
    const data=await bodyJson(request)||{}; const customName=safeText(data.custom_name,120);
    const ownership=await env.DB.prepare('SELECT id,user_id,card_id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if(!ownership) return fail('Card não encontrado na coleção.',404);
    await env.DB.prepare('UPDATE card_ownership SET custom_name=? WHERE id=?').bind(customName,ownershipId).run();
    await audit(env,user,'card_ownership',ownershipId,'player_card_renamed',{userId:ownership.user_id,cardId:ownership.card_id,customName});
    return json({ok:true});
  }

  const cardOwnershipDeleteMatch = path.match(/^\/api\/admin\/card-ownership\/([^/]+)$/);
  if (cardOwnershipDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const ownershipId = decodeURIComponent(cardOwnershipDeleteMatch[1]);
    const ownership = await env.DB.prepare('SELECT id,user_id,card_id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if (!ownership) return fail('Card não encontrado na coleção deste jogador.', 404);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM active_cards WHERE user_id=? AND card_id=?').bind(ownership.user_id, ownership.card_id),
      env.DB.prepare('DELETE FROM card_ownership WHERE id=?').bind(ownershipId)
    ]);
    await audit(env, user, 'card_ownership', ownershipId, 'card_removed_from_player', { userId:ownership.user_id, cardId:ownership.card_id });
    return json({ ok:true });
  }

  if (path === '/api/admin/card-activate' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request) || {};
    const userId = safeText(data.user_id,80); const cardId = safeText(data.card_id,80);
    const owned = await env.DB.prepare('SELECT id FROM card_ownership WHERE user_id=? AND card_id=?').bind(userId,cardId).first();
    if (!owned) return fail('Esse jogador não possui o card selecionado.',404);
    const switchResult=await activateCardForUser(env,userId,cardId,user.id);
    await audit(env,user,'active_card',userId,'admin_active_card_changed',{cardId,...switchResult});
    return json({ok:true,...switchResult});
  }

  if (path === '/api/admin/card-character/attributes' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request) || {};
    const ownershipId = safeText(data.ownership_id,80); const name = safeText(data.name,100); const value = safeText(data.value,300);
    if (!ownershipId || !name || !value) return fail('Card, nome do atributo e valor são obrigatórios.');
    const ownership = await env.DB.prepare('SELECT id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if (!ownership) return fail('Propriedade do card não encontrada.',404);
    const id = uid();
    await env.DB.prepare(`INSERT INTO card_character_attributes (id,ownership_id,name,value) VALUES (?,?,?,?)
      ON CONFLICT(ownership_id,name) DO UPDATE SET value=excluded.value`).bind(id,ownershipId,name,value).run();
    await audit(env,user,'card_character_attribute',`${ownershipId}:${name}`,'card_attribute_saved',{name,value});
    return json({ok:true});
  }
  if (path === '/api/admin/card-character/attributes/adjust' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data=await bodyJson(request)||{}; const ownershipId=safeText(data.ownership_id,80); const name=safeText(data.name,100); const delta=Number(data.delta);
    if(!ownershipId||!name||!Number.isInteger(delta)||delta===0||Math.abs(delta)>1000000) return fail('Informe o atributo e uma variação inteira diferente de zero.');
    const current=await env.DB.prepare('SELECT id,value FROM card_character_attributes WHERE ownership_id=? AND name=?').bind(ownershipId,name).first();
    if(!current) return fail('Atributo não encontrado neste card.',404);
    if(!/^-?\d+$/.test(String(current.value))) return fail('Este atributo não possui valor numérico e não pode receber ajuste por pontos.');
    const next=String(Number(current.value)+delta);
    await env.DB.prepare('UPDATE card_character_attributes SET value=? WHERE id=?').bind(next,current.id).run();
    await audit(env,user,'card_character_attribute',current.id,'card_attribute_adjusted',{ownershipId,name,previous:current.value,next,delta});
    return json({ok:true,previous:current.value,value:next,delta});
  }

  const cardAttributeDeleteMatch = path.match(/^\/api\/admin\/card-character\/attributes\/([^/]+)$/);
  if (cardAttributeDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = decodeURIComponent(cardAttributeDeleteMatch[1]);
    const row = await env.DB.prepare('SELECT id,ownership_id,name FROM card_character_attributes WHERE id=?').bind(id).first();
    if (!row) return fail('Atributo de Card não encontrado.',404);
    await env.DB.prepare('DELETE FROM card_character_attributes WHERE id=?').bind(id).run();
    await audit(env,user,'card_character_attribute',id,'card_attribute_removed',{ownershipId:row.ownership_id,name:row.name});
    return json({ok:true});
  }

  if (path === '/api/admin/card-character/abilities' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request) || {};
    const ownershipId = safeText(data.ownership_id,80); const name = safeText(data.name,120);
    if (!ownershipId || !name) return fail('Card e nome da habilidade são obrigatórios.');
    const ownership = await env.DB.prepare('SELECT id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if (!ownership) return fail('Propriedade do card não encontrada.',404);
    const id=uid();
    await env.DB.prepare('INSERT INTO card_character_abilities (id,ownership_id,name,category,description,created_by) VALUES (?,?,?,?,?,?)').bind(id,ownershipId,name,safeText(data.category,60)||'Habilidade',safeText(data.description,2000),user.id).run();
    await audit(env,user,'card_character_ability',id,'card_ability_added',{ownershipId,name});
    return json({ok:true,id},201);
  }
  const cardAbilityDeleteMatch = path.match(/^\/api\/admin\/card-character\/abilities\/([^/]+)$/);
  if (cardAbilityDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id=decodeURIComponent(cardAbilityDeleteMatch[1]);
    const row=await env.DB.prepare('SELECT id,ownership_id,name FROM card_character_abilities WHERE id=?').bind(id).first();
    if(!row) return fail('Habilidade de Card não encontrada.',404);
    await env.DB.prepare('DELETE FROM card_character_abilities WHERE id=?').bind(id).run();
    await audit(env,user,'card_character_ability',id,'card_ability_removed',{ownershipId:row.ownership_id,name:row.name});
    return json({ok:true});
  }

  if (path === '/api/admin/card-character/items' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data=await bodyJson(request)||{}; const ownershipId=safeText(data.ownership_id,80); const name=safeText(data.name,120); const quantity=asInt(data.quantity,1);
    if(!ownershipId||!name||quantity<1||quantity>100000) return fail('Card, item e quantidade válida são obrigatórios.');
    const ownership=await env.DB.prepare('SELECT id FROM card_ownership WHERE id=?').bind(ownershipId).first();
    if(!ownership) return fail('Propriedade do card não encontrada.',404);
    const id=uid();
    await env.DB.prepare(`INSERT INTO card_character_items (id,ownership_id,name,quantity,description) VALUES (?,?,?,?,?)
      ON CONFLICT(ownership_id,name) DO UPDATE SET quantity=card_character_items.quantity+excluded.quantity,description=excluded.description,updated_at=datetime('now')`).bind(id,ownershipId,name,quantity,safeText(data.description,1000)).run();
    await audit(env,user,'card_character_item',`${ownershipId}:${name}`,'card_item_added',{ownershipId,name,quantity});
    return json({ok:true},201);
  }
  const cardItemDeleteMatch = path.match(/^\/api\/admin\/card-character\/items\/([^/]+)$/);
  if (cardItemDeleteMatch && method === 'DELETE') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id=decodeURIComponent(cardItemDeleteMatch[1]);
    const row=await env.DB.prepare('SELECT id,ownership_id,name,quantity FROM card_character_items WHERE id=?').bind(id).first();
    if(!row) return fail('Item de Card não encontrado.',404);
    await env.DB.prepare('DELETE FROM card_character_items WHERE id=?').bind(id).run();
    await audit(env,user,'card_character_item',id,'card_item_removed',{ownershipId:row.ownership_id,name:row.name,quantity:row.quantity});
    return json({ok:true});
  }
  if (path === '/api/cards/activate' && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request); const cardId = safeText(data?.card_id, 80);
    const owned = await env.DB.prepare('SELECT id FROM card_ownership WHERE user_id=? AND card_id=?').bind(user.id, cardId).first();
    if (!owned) return fail('Você não possui esse card.', 403);
    const switchResult=await activateCardForUser(env,user.id,cardId,user.id);
    await audit(env,user,'active_card',user.id,'active_card_changed',{cardId,...switchResult});
    return json({ok:true,...switchResult});
  }

  if (path === '/api/rules' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const canManage = await canManageRules(env,user);
    const [categories,rows] = await Promise.all([
      env.DB.prepare('SELECT * FROM rules_categories ORDER BY sort_order,name').all(),
      canManage
        ? env.DB.prepare(`SELECT rp.*,rc.name AS category_name FROM rules_pages rp LEFT JOIN rules_categories rc ON rc.id=rp.category_id ORDER BY COALESCE(rc.sort_order,999),rp.title`).all()
        : env.DB.prepare(`SELECT rp.id,rp.title,rp.category,rp.category_id,rp.content,rp.version,rp.updated_at,rp.is_published,rc.name AS category_name FROM rules_pages rp LEFT JOIN rules_categories rc ON rc.id=rp.category_id WHERE rp.is_published=1 ORDER BY COALESCE(rc.sort_order,999),rp.title`).all()
    ]);
    return json({ categories: categories.results || [], rules: rows.results || [], canManage });
  }
  if (path === '/api/admin/rules/categories' && method === 'POST') {
    if (!await canManageRules(env,user)) return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const d=await bodyJson(request)||{};const name=safeText(d.name,80);if(!name)return fail('Informe o nome da categoria.');
    const id=uid();try{await env.DB.prepare('INSERT INTO rules_categories(id,name,description,sort_order,created_by) VALUES(?,?,?,?,?)').bind(id,name,safeText(d.description,300),clamp(asInt(d.sort_order,0),0,9999),user.id).run();}
    catch(e){return fail('Já existe uma categoria com esse nome.');}
    await audit(env,user,'rules_category',id,'rules_category_created',{name});return json({ok:true,id},201);
  }
  const rulesCategoryMatch=path.match(/^\/api\/admin\/rules\/categories\/([^/]+)$/);
  if(rulesCategoryMatch&&method==='PATCH'){
    if(!await canManageRules(env,user))return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const id=decodeURIComponent(rulesCategoryMatch[1]),d=await bodyJson(request)||{},name=safeText(d.name,80);if(!name)return fail('Informe o nome da categoria.');
    try{await env.DB.prepare("UPDATE rules_categories SET name=?,description=?,sort_order=?,updated_at=datetime('now') WHERE id=?").bind(name,safeText(d.description,300),clamp(asInt(d.sort_order,0),0,9999),id).run();}
    catch(e){return fail('Já existe uma categoria com esse nome.');}
    await env.DB.prepare('UPDATE rules_pages SET category=? WHERE category_id=?').bind(name,id).run();await audit(env,user,'rules_category',id,'rules_category_updated',{name});return json({ok:true});
  }
  if(rulesCategoryMatch&&method==='DELETE'){
    if(!await canManageRules(env,user))return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const id=decodeURIComponent(rulesCategoryMatch[1]);const count=await env.DB.prepare('SELECT COUNT(*) AS n FROM rules_pages WHERE category_id=?').bind(id).first();if(Number(count?.n||0)>0)return fail('Mova ou exclua as explicações desta categoria antes de removê-la.');
    await env.DB.prepare('DELETE FROM rules_categories WHERE id=?').bind(id).run();await audit(env,user,'rules_category',id,'rules_category_deleted',{});return json({ok:true});
  }
  if (path === '/api/admin/rules' && method === 'POST') {
    if (!await canManageRules(env,user)) return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const data = await bodyJson(request); const title = safeText(data?.title, 150); const content = safeText(data?.content, 20000);
    if (!title || !content) return fail('Título e conteúdo são obrigatórios.');
    let categoryId=safeText(data.category_id,80);let category=await env.DB.prepare('SELECT id,name FROM rules_categories WHERE id=?').bind(categoryId).first();
    if(!category){const legacy=safeText(data.category,80)||'Geral';category=await env.DB.prepare('SELECT id,name FROM rules_categories WHERE name=? COLLATE NOCASE').bind(legacy).first();if(!category){const id=uid();await env.DB.prepare('INSERT INTO rules_categories(id,name,description,sort_order,created_by) VALUES(?,?,?,?,?)').bind(id,legacy,'',999,user.id).run();category={id,name:legacy};}}
    const id = uid();
    await env.DB.prepare('INSERT INTO rules_pages (id,title,category,category_id,content,version,is_published,created_by) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, title, category.name, category.id, content, safeText(data.version, 20) || '1.0', data.is_published === false ? 0 : 1, user.id).run();
    await audit(env, user, 'rule', id, 'rule_created', { title,category:category.name });
    return json({ ok: true, id }, 201);
  }
  const rulePageMatch=path.match(/^\/api\/admin\/rules\/([^/]+)$/);
  if(rulePageMatch&&method==='PATCH'){
    if(!await canManageRules(env,user))return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const id=decodeURIComponent(rulePageMatch[1]),d=await bodyJson(request)||{},title=safeText(d.title,150),content=safeText(d.content,20000);if(!title||!content)return fail('Título e conteúdo são obrigatórios.');
    const category=await env.DB.prepare('SELECT id,name FROM rules_categories WHERE id=?').bind(safeText(d.category_id,80)).first();if(!category)return fail('Selecione uma categoria válida.');
    await env.DB.prepare("UPDATE rules_pages SET title=?,category=?,category_id=?,content=?,version=?,is_published=?,updated_at=datetime('now') WHERE id=?").bind(title,category.name,category.id,content,safeText(d.version,20)||'1.0',d.is_published===false?0:1,id).run();
    await audit(env,user,'rule',id,'rule_updated',{title,category:category.name});return json({ok:true});
  }
  if(rulePageMatch&&method==='DELETE'){
    if(!await canManageRules(env,user))return fail('Apenas o Mestre ou um Conselheiro autorizado pode administrar a biblioteca.',403);
    const id=decodeURIComponent(rulePageMatch[1]);await env.DB.prepare('DELETE FROM rules_pages WHERE id=?').bind(id).run();await audit(env,user,'rule',id,'rule_deleted',{});return json({ok:true});
  }

  if (path === '/api/teams' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;const mode=url.searchParams.get('mode')==='scene'?'scene':'card';
    const rows = await env.DB.prepare(`SELECT t.*,u.display_name AS leader,v.display_name AS vice_leader,
      (SELECT COUNT(*) FROM team_members tm WHERE tm.team_id=t.id) AS member_count,
      (SELECT GROUP_CONCAT(um.display_name, ', ') FROM team_members tm2 JOIN users um ON um.id=tm2.user_id WHERE tm2.team_id=t.id) AS member_names,
      EXISTS(SELECT 1 FROM team_members tm WHERE tm.team_id=t.id AND tm.user_id=?) AS is_member,
      (t.leader_user_id=? OR t.vice_leader_user_id=?) AS is_lead,
      CASE WHEN ?='master' OR t.leader_user_id=? OR t.vice_leader_user_id=? OR EXISTS(
        SELECT 1 FROM hv_user_roles ur JOIN hv_roles r ON r.id=ur.role_id JOIN hv_role_permissions p ON p.role_id=r.id
        WHERE ur.user_id=? AND r.active=1 AND p.module='teams' AND p.action='manage'
          AND (p.mode_scope='both' OR p.mode_scope=t.mode) AND (ur.mode='shared' OR ur.mode=t.mode)
          AND (r.mode_scope='both' OR r.mode_scope=t.mode) AND (ur.organization_key='shared' OR ur.organization_key=t.organization_key)
      ) THEN 1 ELSE 0 END AS can_manage
      FROM teams t LEFT JOIN users u ON u.id=t.leader_user_id LEFT JOIN users v ON v.id=t.vice_leader_user_id
      WHERE t.mode=? ORDER BY t.name`).bind(user.id,user.id,user.id,user.role,user.id,user.id,user.id,mode).all();
    const memberRows=await env.DB.prepare(`SELECT tm.team_id,tm.user_id,u.display_name,u.username FROM team_members tm JOIN users u ON u.id=tm.user_id JOIN teams t ON t.id=tm.team_id WHERE t.mode=? ORDER BY u.display_name`).bind(mode).all();
    const membersByTeam=new Map();for(const m of memberRows.results||[]){if(!membersByTeam.has(m.team_id))membersByTeam.set(m.team_id,[]);membersByTeam.get(m.team_id).push(m);}
    return json({ teams:(rows.results||[]).map(t=>({...t,members:membersByTeam.get(t.id)||[]})), mode, canManage: user.role==='master'||await hasPermission(env,user,'teams','manage',mode) });
  }
  if (path === '/api/admin/teams' && method === 'POST') {
    const d=await bodyJson(request)||{},mode=d.mode==='scene'?'scene':'card';const org=safeText(d.organization_key,80)||(mode==='scene'?'scene':'card');if(user.role!=='master'&&!await hasOrganizationPermission(env,user,'teams','manage',mode,org))return fail('Permissão necessária: Líder ou Vice-líder da organização selecionada.',403);
    const name=safeText(d.name,100);if(!name)return fail('Informe o nome do time.');const id=uid(),leader=safeText(d.leader_user_id,80)||user.id,vice=safeText(d.vice_leader_user_id,80)||null;
    await env.DB.prepare('INSERT INTO teams(id,name,description,leader_user_id,created_by,mode,organization_key,vice_leader_user_id) VALUES(?,?,?,?,?,?,?,?)').bind(id,name,safeText(d.description,1000),leader,user.id,mode,org,vice).run();
    await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,leader),...(vice?[env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,vice)]:[])]);
    await audit(env,user,'team',id,'team_created',{name,mode,leader,vice});return json({ok:true,id},201);
  }
  const teamEditMatch=path.match(/^\/api\/admin\/teams\/([^/]+)$/);
  if(teamEditMatch&&method==='PATCH'){
    const id=decodeURIComponent(teamEditMatch[1]),old=await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(id).first();if(!old)return fail('Time não encontrado.',404);
    if(user.role!=='master'&&user.id!==old.leader_user_id&&user.id!==old.vice_leader_user_id&&!await hasOrganizationPermission(env,user,'teams','manage',old.mode,old.organization_key))return fail('Permissão necessária: Líder ou Vice-líder desta organização.',403);
    const d=await bodyJson(request)||{},name=safeText(d.name,100)||old.name,leader=safeText(d.leader_user_id,80)||old.leader_user_id,vice=safeText(d.vice_leader_user_id,80)||null,newOrg=safeText(d.organization_key,80)||old.organization_key;
    if(user.role!=='master'&&newOrg!==old.organization_key&&!await hasOrganizationPermission(env,user,'teams','manage',old.mode,newOrg))return fail('Você não pode transferir a equipe para outra organização.',403);
    await env.DB.prepare('UPDATE teams SET name=?,description=?,leader_user_id=?,vice_leader_user_id=?,organization_key=? WHERE id=?').bind(name,safeText(d.description,1000),leader,vice,newOrg,id).run();
    await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,leader),...(vice?[env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,vice)]:[])]);await audit(env,user,'team',id,'team_updated',{before:old,after:{name,leader,vice}});return json({ok:true});
  }
  if(path.match(/^\/api\/admin\/teams\/[^/]+\/members$/)&&method==='POST'){
    const id=path.split('/')[4],team=await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(id).first();if(!team)return fail('Time não encontrado.',404);if(user.role!=='master'&&user.id!==team.leader_user_id&&user.id!==team.vice_leader_user_id&&!await hasOrganizationPermission(env,user,'teams','manage',team.mode,team.organization_key))return fail('Permissão necessária: Líder ou Vice-líder desta organização.',403);
    const d=await bodyJson(request)||{},member=safeText(d.user_id,80);if(!member)return fail('Selecione a conta.');await env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(id,member).run();await audit(env,user,'team',id,'team_member_added',{userId:member});return json({ok:true});
  }
  const teamMemberDelete=path.match(/^\/api\/admin\/teams\/([^/]+)\/members\/([^/]+)$/);
  if(teamMemberDelete&&method==='DELETE'){
    const id=decodeURIComponent(teamMemberDelete[1]),member=decodeURIComponent(teamMemberDelete[2]),team=await env.DB.prepare('SELECT * FROM teams WHERE id=?').bind(id).first();if(!team)return fail('Time não encontrado.',404);if(user.role!=='master'&&user.id!==team.leader_user_id&&user.id!==team.vice_leader_user_id&&!await hasOrganizationPermission(env,user,'teams','manage',team.mode,team.organization_key))return fail('Permissão necessária: Líder ou Vice-líder desta organização.',403);
    if(member===team.leader_user_id||member===team.vice_leader_user_id)return fail('Defina outra liderança antes de remover o líder ou vice-líder.');await env.DB.prepare('DELETE FROM team_members WHERE team_id=? AND user_id=?').bind(id,member).run();await audit(env,user,'team',id,'team_member_removed',{userId:member});return json({ok:true});
  }
  if (path.startsWith('/api/teams/') && path.endsWith('/join') && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;const teamId=path.split('/')[3],exists=await env.DB.prepare('SELECT id FROM teams WHERE id=?').bind(teamId).first();if(!exists)return fail('Time não encontrado.',404);await env.DB.prepare('INSERT OR IGNORE INTO team_members(team_id,user_id) VALUES(?,?)').bind(teamId,user.id).run();await audit(env,user,'team',teamId,'member_joined',{userId:user.id});return json({ok:true});
  }

  if (path === '/api/events' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT e.*,t.name AS team_name,
      (SELECT COUNT(*) FROM event_participants ep WHERE ep.event_id=e.id) AS participant_count,
      EXISTS(SELECT 1 FROM event_participants ep WHERE ep.event_id=e.id AND ep.user_id=?) AS joined
      FROM events e LEFT JOIN teams t ON t.id=e.team_id ORDER BY e.starts_at`).bind(user.id).all();
    return json({ events: rows.results || [], canManage: await hasPermission(env,user,'events','manage','card') });
  }
  if (path === '/api/admin/events' && method === 'POST') {
    if(!await hasPermission(env,user,'events','manage','card'))return fail('Permissão necessária: Organizador de Eventos ou Mestre.',403);
    const data = await bodyJson(request); const title = safeText(data?.title, 150); const startsAt = safeText(data?.starts_at, 40);
    if (!title || !startsAt || Number.isNaN(Date.parse(startsAt))) return fail('Informe título e data válida para o evento.');
    const id = uid();
    await env.DB.prepare(`INSERT INTO events (id,title,description,starts_at,ends_at,location,requirements,team_id,created_by)
      VALUES (?,?,?,?,?,?,?,?,?)`).bind(id, title, safeText(data.description, 3000), startsAt, safeText(data.ends_at, 40) || null,
      safeText(data.location, 150), safeText(data.requirements, 1000), safeText(data.team_id, 80) || null, user.id).run();
    await audit(env, user, 'event', id, 'event_created', { title, startsAt });
    return json({ ok: true, id }, 201);
  }
  if (path.startsWith('/api/events/') && path.endsWith('/join') && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    const eventId = path.split('/')[3];
    const exists = await env.DB.prepare("SELECT id FROM events WHERE id=? AND status IN ('scheduled','ongoing')").bind(eventId).first();
    if (!exists) return fail('Evento não disponível.', 404);
    await env.DB.prepare('INSERT OR IGNORE INTO event_participants (event_id,user_id) VALUES (?,?)').bind(eventId, user.id).run();
    await audit(env, user, 'event', eventId, 'player_joined', { userId: user.id });
    return json({ ok: true });
  }

  if (path === '/api/arena/seasons' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT s.id,s.week_start,s.week_end,s.created_at,
      (SELECT COUNT(*) FROM arena_entries e WHERE e.season_id=s.id) AS participants
      FROM arena_seasons s ORDER BY s.week_start DESC LIMIT 24`).all();
    return json({ seasons: rows.results || [] });
  }

  if (path === '/api/arena' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const season = await ensureArenaSeason(env);
    const rows = await env.DB.prepare(`SELECT ae.position,u.id,u.display_name,
      sc.name AS scene_name,COALESCE(NULLIF(co.custom_name,''),cc.name) AS card_name
      FROM arena_entries ae JOIN users u ON u.id=ae.user_id
      LEFT JOIN scene_characters sc ON sc.user_id=u.id
      LEFT JOIN active_cards ac ON ac.user_id=u.id LEFT JOIN card_catalog cc ON cc.id=ac.card_id
      LEFT JOIN card_ownership co ON co.user_id=u.id AND co.card_id=ac.card_id
      WHERE ae.season_id=? ORDER BY ae.position`).bind(season.id).all();
    const myEntry = (rows.results || []).find(x => x.id === user.id) || null;
    return json({ season, entries: rows.results || [], myEntry });
  }

  if (path === '/api/rounds' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT r.*,s.title AS scene_title,sc.name AS character_name,u.display_name AS player_name
        FROM scene_rounds r JOIN scenes s ON s.id=r.scene_id JOIN scene_characters sc ON sc.id=r.character_id
        JOIN users u ON u.id=sc.user_id ORDER BY r.created_at DESC LIMIT 100`).all()
      : await env.DB.prepare(`SELECT r.*,s.title AS scene_title,sc.name AS character_name
        FROM scene_rounds r JOIN scenes s ON s.id=r.scene_id JOIN scene_characters sc ON sc.id=r.character_id
        WHERE sc.user_id=? ORDER BY r.created_at DESC LIMIT 100`).bind(user.id).all();
    return json({ rounds: rows.results || [] });
  }

  if (path === '/api/engine/preview' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80);
    const character = await env.DB.prepare(`SELECT sc.id,sc.name,sa.hp,sa.hp_max,sa.strength,sa.physical_resistance,sa.vigor,sa.intelligence,sa.perception,
      sb.hunger,sb.thirst,sb.sleep FROM scene_characters sc JOIN scene_attributes sa ON sa.character_id=sc.id
      JOIN survival_bars sb ON sb.character_id=sc.id WHERE sc.id=?`).bind(characterId).first();
    if (!character) return fail('Personagem não encontrado.', 404);
    const raw = asInt(data.raw_roll, 0);
    if (raw < 1 || raw > 100) return fail('A rolagem precisa estar entre 1 e 100.');
    const modifier = asInt(data.modifier, 0);
    const finalRoll = raw + modifier;
    const outcome = finalRoll <= 5 ? 'Falha crítica' : finalRoll <= 35 ? 'Falha' : finalRoll <= 60 ? 'Sucesso com custo' : finalRoll <= 95 ? 'Sucesso' : 'Sucesso crítico';
    const actionType = ['strong','common','dodge','none'].includes(data.action_type) ? data.action_type : 'none';
    const vigorCost = actionType === 'strong' ? 10 : actionType === 'common' ? 3 : actionType === 'dodge' ? 5 : 0;
    const vigorAfter = clamp(character.vigor - vigorCost, 0, 100);
    const vigorPenalty = Math.max(0, 50 - character.vigor);
    const hungerPenalty = Math.max(0, 50 - character.hunger);
    const thirstPenalty = Math.max(0, 50 - character.thirst);
    const sleepPenalty = Math.max(0, 50 - character.sleep);
    const imbalance = character.strength - character.physical_resistance;
    const hpCostPercent = actionType === 'strong' && imbalance > 3 ? imbalance - 3 : 0;
    const fractureChance = outcome === 'Falha' || outcome === 'Falha crítica' ? Math.min(50, Math.max(0, imbalance - 3) * 5) : 0;
    const severeInjury = imbalance >= 15 && outcome === 'Falha crítica';
    const resistanceReduction = Math.min(60, Math.max(0, character.physical_resistance * 2));
    const hours = Math.max(0, Math.min(48, Number(data.hours ?? 0.5)));
    if (!Number.isFinite(hours)) return fail('Duração inválida.');
    const vigorDecayReduction = Math.min(40, Math.max(0, character.vigor - 10) * 2);
    const heavyMultiplier = data.heavy_action === true ? 1.5 : 1;
    const survivalFactor = (1 - vigorDecayReduction / 100) * heavyMultiplier;
    const hungerLoss = 4 * hours * survivalFactor;
    const thirstLoss = 6 * hours * survivalFactor;
    const sleepLoss = 3 * hours;
    const nextHunger = Math.max(0, character.hunger - hungerLoss);
    const nextThirst = Math.max(0, character.thirst - thirstLoss);
    const nextSleep = Math.max(0, character.sleep - sleepLoss);
    return json({
      character: character.name,
      roll: { raw, modifier, final: finalRoll, outcome },
      attributes: { imbalance, vigorCost, vigorAfter, vigorPenalty, hungerPenalty, thirstPenalty, sleepPenalty,
        resistanceReductionPercent: resistanceReduction, hpCostPercent, fractureChancePercent: fractureChance, severeInjury,
        lowIntelligenceComplexAction: character.intelligence < 10 && data.complex_action === true,
        lowPerceptionAmbushRisk: character.perception < 10 && data.ambush === true,
        perceptionWithoutReaction: character.perception >= 10 && character.vigor < 5 },
      survival: { hours, heavyAction: data.heavy_action === true, vigorDecayReductionPercent: vigorDecayReduction,
        hungerBefore: character.hunger, hungerAfterPreview: Number(nextHunger.toFixed(2)),
        thirstBefore: character.thirst, thirstAfterPreview: Number(nextThirst.toFixed(2)),
        sleepBefore: character.sleep, sleepAfterPreview: Number(nextSleep.toFixed(2)),
        hungerHpDrainPerHourAfterZeroPercent: nextHunger === 0 ? 2 : 0,
        thirstHpDrainPerHourAfterZeroPercent: nextThirst === 0 ? 5 : 0,
        sleepCollapse: nextSleep === 0 },
      warning: 'Prévia matemática. Nenhuma ficha foi alterada. O Mestre decide custos, ferimentos, consequências narrativas e confirma os valores.'
    });
  }

  if (path === '/api/admin/secrets' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const characterId = safeText(url.searchParams.get('character_id'), 80);
    if (!characterId) return fail('Informe character_id.');
    const [unlocked, observations] = await Promise.all([
      env.DB.prepare('SELECT * FROM secret_attributes WHERE character_id=? ORDER BY attribute_key').bind(characterId).all(),
      env.DB.prepare('SELECT * FROM secret_observations WHERE character_id=? ORDER BY created_at DESC').bind(characterId).all()
    ]);
    return json({ attributes: unlocked.results || [], observations: observations.results || [] });
  }
  if (path === '/api/admin/secrets/observations' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const validKeys = ['vitalidade','resistencia_a_dor','ossos_reforcados','controle_de_si','instinto','precisao'];
    const characterId = safeText(data?.character_id, 80); const key = safeText(data?.attribute_key, 60);
    const observation = safeText(data?.observation, 2000);
    if (!validKeys.includes(key) || !characterId || !observation) return fail('Personagem, atributo secreto válido e observação são obrigatórios.');
    const exists = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if (!exists) return fail('Personagem não encontrado.', 404);
    const id = uid();
    await env.DB.prepare('INSERT INTO secret_observations (id,character_id,attribute_key,observation,scene_id,created_by) VALUES (?,?,?,?,?,?)')
      .bind(id, characterId, key, observation, safeText(data.scene_id, 80) || null, user.id).run();
    await audit(env, user, 'secret_observation', id, 'secret_pattern_observed', { characterId, key });
    return json({ ok: true, id }, 201);
  }
  if (path === '/api/admin/secrets/unlock' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const validKeys = ['vitalidade','resistencia_a_dor','ossos_reforcados','controle_de_si','instinto','precisao'];
    const characterId = safeText(data?.character_id, 80); const key = safeText(data?.attribute_key, 60);
    if (!validKeys.includes(key) || !characterId) return fail('Personagem e atributo secreto válido são obrigatórios.');
    await env.DB.prepare(`INSERT INTO secret_attributes (id,character_id,attribute_key,unlocked,unlocked_at,master_notes)
      VALUES (?,?,?,1,datetime('now'),?) ON CONFLICT(character_id,attribute_key) DO UPDATE SET unlocked=1,unlocked_at=datetime('now'),master_notes=excluded.master_notes`)
      .bind(uid(), characterId, key, safeText(data.notes, 2000)).run();
    await audit(env, user, 'secret_attribute', `${characterId}:${key}`, 'secret_attribute_unlocked', { characterId, key });
    return json({ ok: true });
  }

  if (path === '/api/recipes' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    let rows;
    if (user.role === 'master') {
      rows = await env.DB.prepare(`SELECT r.*,0 AS unlocked FROM recipes r ORDER BY r.name`).all();
    } else {
      rows = await env.DB.prepare(`SELECT r.*,1 AS unlocked FROM recipes r
        JOIN unlocked_recipes ur ON ur.recipe_id=r.id
        JOIN scene_characters sc ON sc.id=ur.character_id
        WHERE sc.user_id=? ORDER BY r.name`).bind(user.id).all();
    }
    const recipes = [];
    for (const recipe of rows.results || []) {
      const ingredients = await env.DB.prepare('SELECT item_name,quantity FROM recipe_ingredients WHERE recipe_id=? ORDER BY item_name').bind(recipe.id).all();
      recipes.push({ ...recipe, ingredients: ingredients.results || [] });
    }
    return json({ recipes });
  }
  if (path === '/api/admin/recipes' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const name = safeText(data?.name, 120);
    const resultName = safeText(data?.result_item_name, 120);
    const ingredients = Array.isArray(data?.ingredients) ? data.ingredients.slice(0, 30) : [];
    if (!name || !resultName || !ingredients.length) return fail('Nome, resultado e ao menos um ingrediente são obrigatórios.');
    const normalized = ingredients.map(x => ({ name: safeText(x.item_name, 120), quantity: asInt(x.quantity, 0) })).filter(x => x.name && x.quantity > 0);
    if (!normalized.length) return fail('Informe ingredientes com quantidades positivas.');
    const id = uid();
    const statements = [env.DB.prepare(`INSERT INTO recipes (id,name,description,tool_required,result_item_name,result_category,result_quantity,result_description,created_by)
      VALUES (?,?,?,?,?,?,?,?,?)`).bind(id, name, safeText(data.description, 2000), safeText(data.tool_required, 120), resultName,
      safeText(data.result_category, 60) || 'Item', Math.max(1, asInt(data.result_quantity, 1)), safeText(data.result_description, 1000), user.id),
      ...normalized.map(x => env.DB.prepare('INSERT INTO recipe_ingredients (recipe_id,item_name,quantity) VALUES (?,?,?)').bind(id, x.name, x.quantity))];
    try { await env.DB.batch(statements); } catch { return fail('Não foi possível cadastrar a receita. Verifique duplicidade ou ingredientes.', 409); }
    await audit(env, user, 'recipe', id, 'recipe_created', { name, ingredients: normalized });
    return json({ ok: true, id }, 201);
  }
  if (path === '/api/admin/recipes/unlock' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request);
    const characterId = safeText(data?.character_id, 80); const recipeId = safeText(data?.recipe_id, 80);
    const char = await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    const recipe = await env.DB.prepare('SELECT id FROM recipes WHERE id=?').bind(recipeId).first();
    if (!char || !recipe) return fail('Personagem ou receita não encontrados.', 404);
    await env.DB.prepare('INSERT OR IGNORE INTO unlocked_recipes (character_id,recipe_id,unlocked_by,note) VALUES (?,?,?,?)')
      .bind(characterId, recipeId, user.id, safeText(data.note, 500)).run();
    await audit(env, user, 'recipe_unlock', `${characterId}:${recipeId}`, 'recipe_unlocked', { characterId, recipeId });
    return json({ ok: true });
  }
  if (path === '/api/crafting' && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    const data = await bodyJson(request);
    const recipeId = safeText(data?.recipe_id, 80);
    const characterId = user.role === 'master' ? safeText(data?.character_id, 80) : safeText((await env.DB.prepare('SELECT id FROM scene_characters WHERE user_id=?').bind(user.id).first())?.id, 80);
    if (!characterId || !recipeId) return fail('Personagem e receita são obrigatórios.');
    const character = user.role === 'master'
      ? await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first()
      : await env.DB.prepare('SELECT id FROM scene_characters WHERE id=? AND user_id=?').bind(characterId, user.id).first();
    if (!character) return fail('Personagem não encontrado ou sem permissão.', 404);
    const recipe = await env.DB.prepare('SELECT * FROM recipes WHERE id=?').bind(recipeId).first();
    if (!recipe) return fail('Receita não encontrada.', 404);
    const unlocked = await env.DB.prepare('SELECT 1 AS ok FROM unlocked_recipes WHERE character_id=? AND recipe_id=?').bind(characterId, recipeId).first();
    if (!unlocked && user.role !== 'master') return fail('Esta receita ainda não foi desbloqueada para o personagem.', 403);
    const ingredients = await env.DB.prepare('SELECT item_name,quantity FROM recipe_ingredients WHERE recipe_id=?').bind(recipeId).all();
    for (const ingredient of (ingredients.results || [])) {
      const item = await env.DB.prepare('SELECT quantity FROM scene_inventory WHERE character_id=? AND item_name=?').bind(characterId, ingredient.item_name).first();
      if (!item || item.quantity < ingredient.quantity) return fail(`Recursos insuficientes: ${ingredient.item_name}.`, 409);
    }
    if (recipe.tool_required) {
      const tool = await env.DB.prepare('SELECT quantity FROM scene_inventory WHERE character_id=? AND item_name=?').bind(characterId, recipe.tool_required).first();
      if (!tool || tool.quantity < 1) return fail(`Ferramenta necessária não encontrada: ${recipe.tool_required}.`, 409);
    }
    const statements = (ingredients.results || []).map(ingredient => env.DB.prepare(
      'UPDATE scene_inventory SET quantity=quantity-?,updated_at=datetime(\'now\') WHERE character_id=? AND item_name=?'
    ).bind(ingredient.quantity, characterId, ingredient.item_name));
    statements.push(env.DB.prepare(`INSERT INTO scene_inventory (id,character_id,item_name,category,quantity,description)
      VALUES (?,?,?,?,?,?) ON CONFLICT(character_id,item_name) DO UPDATE SET quantity=scene_inventory.quantity+excluded.quantity,category=excluded.category,description=excluded.description,updated_at=datetime('now')`)
      .bind(uid(), characterId, recipe.result_item_name, recipe.result_category, recipe.result_quantity, recipe.result_description));
    const historyId = uid();
    statements.push(env.DB.prepare('INSERT INTO crafting_history (id,character_id,recipe_id,result_item_name,result_quantity,crafted_by) VALUES (?,?,?,?,?,?)')
      .bind(historyId, characterId, recipeId, recipe.result_item_name, recipe.result_quantity, user.id));
    try { await env.DB.batch(statements); } catch { return fail('Crafting interrompido: o inventário mudou ou algum ingrediente ficou insuficiente. Nenhum recurso foi consumido.', 409); }
    await audit(env, user, 'crafting', historyId, 'recipe_crafted', { characterId, recipeId, result: recipe.result_item_name, quantity: recipe.result_quantity });
    return json({ ok: true, result_item: recipe.result_item_name, quantity: recipe.result_quantity });
  }

  if (path === '/api/creatures' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare('SELECT * FROM creatures ORDER BY creature_type,name').all()
      : await env.DB.prepare("SELECT * FROM creatures WHERE status!='hidden' ORDER BY creature_type,name").all();
    return json({ creatures: rows.results || [] });
  }
  if (path === '/api/admin/creatures' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request); const name = safeText(data?.name, 120);
    if (!name) return fail('Informe o nome da criatura.');
    const type = data.creature_type === 'boss' ? 'boss' : 'monster';
    const status = ['hidden','discovered','defeated'].includes(data.status) ? data.status : 'discovered';
    const id = uid();
    await env.DB.prepare(`INSERT INTO creatures (id,name,creature_type,description,hp,stats_json,abilities_text,resistances_text,weaknesses_text,drops_text,status,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,name,type,safeText(data.description,3000),data.hp===undefined||data.hp===''?null:Math.max(0,asInt(data.hp,0)),
      JSON.stringify(data.stats||{}),safeText(data.abilities_text,3000),safeText(data.resistances_text,2000),safeText(data.weaknesses_text,2000),safeText(data.drops_text,3000),status,user.id).run();
    await audit(env, user, 'creature', id, 'creature_created', { name, type });
    return json({ ok: true, id }, 201);
  }
  if (path.startsWith('/api/admin/creatures/') && path.endsWith('/status') && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id = path.split('/')[4]; const data = await bodyJson(request);
    if (!['hidden','discovered','defeated'].includes(data?.status)) return fail('Estado inválido.');
    const result = await env.DB.prepare('UPDATE creatures SET status=? WHERE id=?').bind(data.status,id).run();
    if (!result.meta?.changes) return fail('Criatura não encontrada.',404);
    await audit(env,user,'creature',id,'creature_status_changed',{status:data.status});
    return json({ok:true});
  }

  if (path === '/api/missions' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT m.*,EXISTS(SELECT 1 FROM mission_participants mp WHERE mp.mission_id=m.id AND mp.user_id=?) AS joined FROM missions m ORDER BY m.created_at DESC`).bind(user.id).all()
      : await env.DB.prepare(`SELECT m.*,EXISTS(SELECT 1 FROM mission_participants mp WHERE mp.mission_id=m.id AND mp.user_id=?) AS joined FROM missions m WHERE m.status!='hidden' ORDER BY m.created_at DESC`).bind(user.id).all();
    return json({ missions: rows.results || [] });
  }
  if (path === '/api/admin/missions' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request); const title = safeText(data?.title,150);
    if (!title) return fail('Informe o nome da missão.');
    const objectives = Array.isArray(data.objectives) ? data.objectives.slice(0,50).map(x=>safeText(x,300)).filter(Boolean) : [];
    const status = ['hidden','available','active'].includes(data.status) ? data.status : 'available';
    const id = uid();
    await env.DB.prepare(`INSERT INTO missions (id,title,description,mission_type,difficulty,objectives_json,requirements,rewards_text,status,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(id,title,safeText(data.description,5000),safeText(data.mission_type,60)||'secondary',safeText(data.difficulty,60),JSON.stringify(objectives),safeText(data.requirements,2000),safeText(data.rewards_text,2000),status,user.id).run();
    await audit(env,user,'mission',id,'mission_created',{title});
    return json({ok:true,id},201);
  }
  if (path.startsWith('/api/missions/') && path.endsWith('/join') && method === 'POST') {
    const authError = requireRole(user); if (authError) return authError;
    const id=path.split('/')[3];
    const mission=await env.DB.prepare("SELECT id FROM missions WHERE id=? AND status IN ('available','active')").bind(id).first();
    if(!mission) return fail('Missão não disponível.',404);
    await env.DB.prepare('INSERT OR IGNORE INTO mission_participants (mission_id,user_id) VALUES (?,?)').bind(id,user.id).run();
    await audit(env,user,'mission',id,'mission_joined',{userId:user.id});
    return json({ok:true});
  }
  if (path.startsWith('/api/admin/missions/') && path.endsWith('/status') && method === 'PATCH') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const id=path.split('/')[4]; const data=await bodyJson(request);
    if(!['hidden','available','active','completed','failed','cancelled'].includes(data?.status)) return fail('Estado inválido.');
    const result=await env.DB.prepare("UPDATE missions SET status=?,updated_at=datetime('now') WHERE id=?").bind(data.status,id).run();
    if(!result.meta?.changes) return fail('Missão não encontrada.',404);
    await audit(env,user,'mission',id,'mission_status_changed',{status:data.status});
    return json({ok:true});
  }

  if (path === '/api/pets' && method === 'GET') {
    const authError = requireRole(user); if (authError) return authError;
    const rows = user.role === 'master'
      ? await env.DB.prepare(`SELECT p.*,cp.character_id,cp.is_public,sc.name AS character_name,u.display_name AS player_name,cp.relationship FROM pets p LEFT JOIN character_pets cp ON cp.pet_id=p.id LEFT JOIN scene_characters sc ON sc.id=cp.character_id LEFT JOIN users u ON u.id=sc.user_id ORDER BY p.name`).all()
      : await env.DB.prepare(`SELECT p.*,cp.character_id,cp.is_public,sc.name AS character_name,cp.relationship FROM pets p JOIN character_pets cp ON cp.pet_id=p.id JOIN scene_characters sc ON sc.id=cp.character_id WHERE sc.user_id=? ORDER BY p.name`).bind(user.id).all();
    const pets=[];
    for(const pet of (rows.results||[])){const abilities=await env.DB.prepare('SELECT id,name,category,description FROM pet_abilities WHERE pet_id=? ORDER BY created_at DESC').bind(pet.id).all();pets.push({...pet,abilities:abilities.results||[]});}
    return json({ pets });
  }
  if (path === '/api/admin/pets' && method === 'POST') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const data = await bodyJson(request); const name = safeText(data?.name,120); const characterId = safeText(data?.character_id,80);
    if(!name || !characterId) return fail('Nome do pet e personagem são obrigatórios.');
    const char=await env.DB.prepare('SELECT id FROM scene_characters WHERE id=?').bind(characterId).first();
    if(!char) return fail('Personagem não encontrado.',404);
    const id=uid();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO pets (id,name,species,description,capabilities_text,restrictions_text,image_url,created_by) VALUES (?,?,?,?,?,?,?,?)').bind(id,name,safeText(data.species,100),safeText(data.description,2000),safeText(data.capabilities_text,2000),safeText(data.restrictions_text,2000),safeImageUrl(data.image_url),user.id),
      env.DB.prepare('INSERT INTO character_pets (character_id,pet_id,relationship) VALUES (?,?,?)').bind(characterId,id,safeText(data.relationship,80)||'pet')
    ]);
    await audit(env,user,'pet',id,'pet_linked',{characterId,name});
    return json({ok:true,id},201);
  }

  if(path==='/api/admin/pet-abilities' && method==='POST'){
    const authError=requireRole(user,'master');if(authError)return authError;
    const data=await bodyJson(request)||{};const petId=safeText(data.pet_id,80);const name=safeText(data.name,120);
    if(!petId||!name)return fail('Pet e nome da habilidade são obrigatórios.');
    const pet=await env.DB.prepare('SELECT id,name FROM pets WHERE id=?').bind(petId).first();if(!pet)return fail('Pet não encontrado.',404);
    const id=uid();await env.DB.prepare('INSERT INTO pet_abilities (id,pet_id,name,category,description,created_by) VALUES (?,?,?,?,?,?)').bind(id,petId,name,safeText(data.category,60)||'Habilidade',safeText(data.description,2000),user.id).run();
    await audit(env,user,'pet_ability',id,'pet_ability_added',{petId,name});return json({ok:true,id},201);
  }
  const petAbilityDeleteMatch=path.match(/^\/api\/admin\/pet-abilities\/([^/]+)$/);
  if(petAbilityDeleteMatch&&method==='DELETE'){
    const authError=requireRole(user,'master');if(authError)return authError;const id=decodeURIComponent(petAbilityDeleteMatch[1]);
    const row=await env.DB.prepare('SELECT id,pet_id,name FROM pet_abilities WHERE id=?').bind(id).first();if(!row)return fail('Habilidade do pet não encontrada.',404);
    await env.DB.prepare('DELETE FROM pet_abilities WHERE id=?').bind(id).run();await audit(env,user,'pet_ability',id,'pet_ability_removed',{petId:row.pet_id,name:row.name});return json({ok:true});
  }

  if (path === '/api/admin/audit' && method === 'GET') {
    const authError = requireRole(user, 'master'); if (authError) return authError;
    const rows = await env.DB.prepare(`SELECT a.*,u.display_name AS actor FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC LIMIT 200`).all();
    return json({ logs: rows.results || [] });
  }

  return fail('Rota da API não encontrada.', 404);
}

export default {
  async scheduled(event, env, ctx) {
    const at = new Date(event.scheduledTime || Date.now());
    ctx.waitUntil((async()=>{
      const payroll = await processDailyCardPayroll(env, at);
      const closing = await createDailyCardClosing(env, at);
      console.log(JSON.stringify({component:'harex-daily-close',periodKey:payroll.periodKey,paidUsers:payroll.paidUsers,closingId:closing.closingId}));
    })());
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        const response = await api(request, env);
        const headers = new Headers(response.headers);
        headers.set('x-content-type-options', 'nosniff');
        headers.set('referrer-policy', 'strict-origin-when-cross-origin');
        headers.set('x-frame-options', 'DENY');
        headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
        return new Response(response.body, { status: response.status, headers });
      }
      if (!env.ASSETS) return new Response('Frontend assets binding is missing.', { status: 500 });
      return env.ASSETS.fetch(request);
    } catch (error) {
      const diagnosticId=crypto.randomUUID();
      console.error(JSON.stringify({component:'hylex-api',diagnosticId,path:url.pathname,method:request.method,errorName:error?.name||'Error',errorMessage:String(error?.message||error).slice(0,500),stack:String(error?.stack||'').slice(0,1800)}));
      return json({error:'Erro interno. Consulte os logs do Worker.',diagnosticId},500);
    }
  }
};
