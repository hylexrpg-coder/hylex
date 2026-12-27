import './world-geography-contract.js';
const worldGeoContract=globalThis.HylexWorldGeo;
const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app');
const state = { user: null, profile: null, preferences: {theme_key:'crimson',accent_color:'',ui_zoom:100}, page: 'dashboard', mode: localStorage.getItem('hylex.mode') === 'card' ? 'card' : 'scene', inventoryTargetCharacter: '', walletStatementUser: '', walletStatementPeriod: 'daily', walletStatementData: null, harexPayrollData: null, harexClosingData: null, academyUrl: '', bootstrapConfigured: false, mediaConfigured: false, schemaReady: null, missingTables: [], missingColumns: [], cardDetails: null, ruleFocus: null, ruleCategoryFocus: null, ruleEditId: null, ruleCategoryEditId: null, rulesCategories: [], canManageRules: false, players: [], characters: [], characterAbilities: [], inventoryItems: [], sceneList: [], rules: [], createdPlayerCredential: null, selectedPlayerId: '', playerDetailTab: 'profile', playerCardOwnershipId: '', playerDetail: null, raceSubraces: [], sceneProfileId: '', sceneProfileTab: 'profile', sceneItemDetailsId: '', inventoryItemDetailsId: '', showInventoryForm: false, showSceneCreateForm: false, showSubraceForm: false, showSecretForm: false, showCardCatalogForm: false, showCardOwnershipForm: false, showCardSkillSheetForm: false, showCardTreeForm:false, showCardTreeNodeForm:false, showCardTreeEdgeForm:false, selectedCardTreeId:'', petDetailsId: '', selectedWorldMapId:'', worldZoom:1, worldMarkerPicking:false, harexTargetPlayer:'', roleEditLockId:'', adminLocks:[] };
let worldExplorerController = null;
let worldPreparedGeneration = null;

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate = value => value ? new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z').toLocaleString('pt-BR', {dateStyle:'short',timeStyle:'short'}) : '—';
const fmtMoney = value => new Intl.NumberFormat('pt-BR').format(Number(value || 0));
const initials = value => String(value || 'H').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();

const API_GET_CACHE = new Map();
const API_GET_FLIGHTS = new Map();
const API_CACHE_TTL = 7000;
function invalidateApiCache() { API_GET_CACHE.clear(); API_GET_FLIGHTS.clear(); }
async function api(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const cacheable = method === 'GET' && !['/api/status','/api/me'].includes(path);
  const cached = cacheable ? API_GET_CACHE.get(path) : null;
  if (cached && Date.now() - cached.at < API_CACHE_TTL) return structuredClone(cached.data);
  if (cacheable && API_GET_FLIGHTS.has(path)) return structuredClone(await API_GET_FLIGHTS.get(path));
  const request = (async () => {
    const opts = { credentials: 'same-origin', ...options, headers: { ...(options.headers || {}) } };
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    if (options.body && typeof options.body !== 'string' && !isFormData) {
      opts.headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(options.body);
      const compressWorldRequest = ['/api/world/generator/preview', '/api/world/generator'].includes(path)
        && Boolean(options.body.precomputedGeneration);
      if (compressWorldRequest) {
        if (typeof CompressionStream !== 'function') throw new Error('Este navegador não oferece compressão GZIP.');
        const compressedStream = new Blob([opts.body]).stream().pipeThrough(new CompressionStream('gzip'));
        opts.body = await new Response(compressedStream).arrayBuffer();
        opts.headers['x-hylex-content-encoding'] = 'gzip';
      }
    }
    const response = await fetch(path, opts);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || `Erro ${response.status}`);
      error.status = response.status;
      error.diagnosticId = data.diagnosticId || '';
      error.code = data.code || '';
      throw error;
    }
    if (cacheable) API_GET_CACHE.set(path,{at:Date.now(),data:structuredClone(data)});
    else if (method !== 'GET') invalidateApiCache();
    return data;
  })();
  if (cacheable) API_GET_FLIGHTS.set(path,request);
  try { return await request; }
  finally { if (cacheable && API_GET_FLIGHTS.get(path) === request) API_GET_FLIGHTS.delete(path); }
}
function trackAdminLock(lock){
  if(!lock?.id||!lock.target_type||!lock.target_id)return;
  state.adminLocks=state.adminLocks.filter(item=>!(item.target_type===lock.target_type&&item.target_id===lock.target_id));
  state.adminLocks.push({id:lock.id,target_type:lock.target_type,target_id:lock.target_id});
}
function untrackAdminLock(lockId){state.adminLocks=state.adminLocks.filter(item=>item.id!==lockId);}
let adminLockRenewalBusy=false;
async function renewTrackedAdminLocks(){
  if(adminLockRenewalBusy||document.visibilityState==='hidden'||!state.user||state.user.role!=='master'||!state.adminLocks.length)return;
  adminLockRenewalBusy=true;
  try{
    for(const tracked of [...state.adminLocks]){
      try{
        const result=await api('/api/admin/edit-locks',{method:'POST',body:{target_type:tracked.target_type,target_id:tracked.target_id}});
        const renewed=result.lock;
        if(!renewed?.id)continue;
        const current=state.adminLocks.find(item=>item.target_type===tracked.target_type&&item.target_id===tracked.target_id);
        if(current){const previousId=current.id;current.id=renewed.id;if(state.roleEditLockId===previousId)state.roleEditLockId=renewed.id;}
      }catch(error){
        if(error.status===423||error.status===404){
          untrackAdminLock(tracked.id);
          if(state.roleEditLockId===tracked.id){state.roleEditLockId='';state.editRoleId='';toast('Sua reserva expirou ou foi perdida para outro Mestre. Reabra a edição antes de salvar.',true);}
        }
      }
    }
  }finally{adminLockRenewalBusy=false;}
}
setInterval(renewTrackedAdminLocks,4*60*1000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')renewTrackedAdminLocks();});
const THEME_ACCENTS = {crimson:'#ed355d',dark:'#aa8cff',violet:'#9569ed',blue:'#438ee8',cyan:'#22b8c8',red:'#de5864',gold:'#c6a15b',green:'#35a979'};
function hexRgb(hex) { const h=String(hex||'').replace('#',''); if(!/^[0-9a-f]{6}$/i.test(h)) return '149,105,237'; return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).join(','); }
function relativeLuminance(hex) {
  const h=String(hex||'').replace('#','');
  if(!/^[0-9a-f]{6}$/i.test(h)) return 0.08;
  const c=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*c[0]+.7152*c[1]+.0722*c[2];
}
function contrastRatio(a,b) { const values=[relativeLuminance(a),relativeLuminance(b)].sort((x,y)=>x-y); return (values[1]+.05)/(values[0]+.05); }
function mixHex(hex, target, amount) {
  const a=String(hex||'#ed355d').replace('#',''),b=String(target).replace('#','');
  const mixed=[0,2,4].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-amount)+parseInt(b.slice(i,i+2),16)*amount).toString(16).padStart(2,'0'));
  return '#'+mixed.join('');
}
function accentButtonColors(hex) {
  const dark='#140a10',light='#fff8fb';
  const darkRatio=contrastRatio(hex,dark),lightRatio=contrastRatio(hex,light);
  if(Math.max(darkRatio,lightRatio)>=4.5) return {background:hex,foreground:darkRatio>=lightRatio?dark:light};
  const candidates=[];
  for(let step=1;step<=40;step++){
    const amount=step/100;
    const darker=mixHex(hex,'#080609',amount);
    if(contrastRatio(darker,light)>=4.5){candidates.push({background:darker,foreground:light,amount});break;}
    const lighter=mixHex(hex,'#ffffff',amount);
    if(contrastRatio(lighter,dark)>=4.5){candidates.push({background:lighter,foreground:dark,amount});break;}
  }
  return candidates[0]||{background:mixHex(hex,'#080609',.4),foreground:light};
}
function applyPreferences(preferences=state.preferences) {
  const validThemes=['crimson','dark','violet','blue','cyan','red','gold','green'];
  const themeKey=validThemes.includes(preferences.theme_key)?preferences.theme_key:'crimson';
  state.preferences={theme_key:themeKey,accent_color:preferences.accent_color||'',ui_zoom:Math.min(180,Math.max(50,Number(preferences.ui_zoom)||100))};
  const root=document.documentElement; const accent=state.preferences.accent_color||THEME_ACCENTS[themeKey]||THEME_ACCENTS.crimson;
  const buttonColors=accentButtonColors(accent);
  root.dataset.theme=themeKey; root.style.setProperty('--hylex-accent',accent); root.style.setProperty('--hylex-accent-rgb',hexRgb(accent)); root.style.setProperty('--hylex-accent-button',buttonColors.background); root.style.setProperty('--hylex-accent-contrast',buttonColors.foreground); root.style.setProperty('--ui-zoom',String(state.preferences.ui_zoom/100));
}

function imageUploadField(label, name='image_file', kind='scene-profile', existing='', targetField='image_url') {
  return `<div class="field image-upload-field"><label for="${esc(name)}">${esc(label)}</label><input type="hidden" name="${esc(targetField)}" value="${esc(existing)}"><input id="${esc(name)}" name="${esc(name)}" type="file" accept="image/jpeg,image/png,image/webp,image/avif" data-upload-kind="${esc(kind)}" data-target-field="${esc(targetField)}"><small>JPG, PNG, WebP ou AVIF · até 5 MB${existing?' · Uma nova imagem substitui a atual.':''}</small>${existing?`<img class="upload-preview" src="${esc(existing)}" alt="Imagem atual" loading="lazy" onerror="this.remove()">`:''}</div>`;
}
async function uploadImagesFromForm(form, values, ownerId='') {
  const inputs=[...form.querySelectorAll('input[type="file"][data-upload-kind]')];
  for (const input of inputs) {
    const file=input.files?.[0];
    if (!file) { delete values[input.name]; continue; }
    const payload=new FormData(); payload.append('file',file); payload.append('kind',input.dataset.uploadKind||'scene-profile');
    const targetOwner=ownerId || values.user_id || values.owner_user_id || '';
    if (targetOwner) payload.append('owner_user_id',targetOwner);
    const uploaded=await api('/api/media',{method:'POST',body:payload});
    values[input.dataset.targetField||'image_url']=uploaded.url;
    delete values[input.name];
  }
  return values;
}
function toast(message, error = false) {
  const el = document.createElement('div'); el.className = `toast${error ? ' error' : ''}`; el.textContent = message;
  $('#toast-root').append(el); setTimeout(() => el.remove(), 4200);
}
function field(label, name, type = 'text', value = '', extra = '') {
  return `<div class="field"><label for="${esc(name)}">${esc(label)}</label><input id="${esc(name)}" name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${extra}></div>`;
}
function textarea(label, name, value = '', extra = '') {
  return `<div class="field"><label for="${esc(name)}">${esc(label)}</label><textarea id="${esc(name)}" name="${esc(name)}" ${extra}>${esc(value)}</textarea></div>`;
}
function selectField(label, name, options, selected = '') {
  return `<div class="field"><label>${esc(label)}</label><select name="${esc(name)}">${options.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(selected)?'selected':''}>${esc(o.label)}</option>`).join('')}</select></div>`;
}
function empty(message) { return `<div class="empty">${esc(message)}</div>`; }
function pageHeader(eyebrow, title, desc) { return `<div class="eyebrow">${esc(eyebrow)}</div><h1 class="page-title">${esc(title)}</h1><p class="page-desc">${esc(desc)}</p>`; }
function icon(name, size = 18) {
  const paths = {
    dashboard:'<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>',
    players:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    character:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18M16 14h.01"/><path d="M7 5V3h11v2"/>',
    inventory:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    crafting:'<path d="m14 7 3-3 3 3-3 3"/><path d="m13 8-9 9a2.12 2.12 0 0 0 3 3l9-9"/><path d="m7 7 3-3 4 4-3 3"/>',
    bosses:'<path d="M12 3 4 6v5c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3Z"/><path d="m8 10 2 2 4-4M8 16h8"/>',
    missions:'<path d="M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4"/><path d="M9 3h6v4H9zM7 12h10M7 16h7"/>',
    pets:'<path d="M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM16 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM4.5 15a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM19.5 15a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/><path d="M12 12c-3 0-6 4-5 7 .6 1.8 2.4 1.5 5 0 2.6 1.5 4.4 1.8 5 0 1-3-2-7-5-7Z"/>',
    scenes:'<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/><path d="M9 9h.01M15 9h.01"/>',
    cards:'<rect x="3" y="4" width="14" height="17" rx="2"/><path d="M7 2h12a2 2 0 0 1 2 2v13M7 8h6M7 12h6M7 16h4"/>',
    world:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18M5.6 6.5h12.8M5.6 17.5h12.8"',
    'scene-sheets':'<path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h8M8 16h8"',
    eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/>',
    globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18M5.6 6.5h12.8M5.6 17.5h12.8"/>',
    roles:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="M12 8v8M8 12h8"',
    arcade:'<path d="M6 8h12a4 4 0 0 1 3.8 5l-1 3.5a2 2 0 0 1-3.2 1l-2.4-2H8.8l-2.4 2a2 2 0 0 1-3.2-1L2.2 13A4 4 0 0 1 6 8Z"/><path d="M8 11v4M6 13h4M16 12h.01M18 14h.01"/>',
    arena:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/>',
    teams:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/>',
    events:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3M8 17h7"/>',
    rules:'<path d="M5 3h11l3 3v15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 3v4h4M8 11h8M8 15h8"/>',
    audit:'<path d="M3 3v5h5M3.5 8A9 9 0 1 1 3 14"/><path d="M12 7v5l3 2"/>',
    profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.8 3.12-.08-.02a1.7 1.7 0 0 0-1.8.3l-.06.05h-3.6l-.05-.07a1.7 1.7 0 0 0-1.8-.3l-.08.02-1.8-3.12.06-.06A1.7 1.7 0 0 0 9.1 15l-.08-.05v-3.6l.08-.05a1.7 1.7 0 0 0-.34-1.88L8.7 9.36l1.8-3.12.08.02a1.7 1.7 0 0 0 1.8-.3l.05-.05h3.6l.06.07a1.7 1.7 0 0 0 1.8.3l.08-.02 1.8 3.12-.06.06A1.7 1.7 0 0 0 19.4 11l.08.05v3.6z"/>', 
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
    zap:'<path d="M13 2 4 14h7l-1 8 10-13h-7l0-7Z"/>',
    collapse:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 8l-3 4 3 4"/>',
    logout:'<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
    copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    chevron:'<path d="m9 18 6-6-6-6"/>',
    shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    close:'<path d="M18 6 6 18M6 6l12 12"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16M12 8h5M12 12h5M12 16h3"/>',
    cardMode:'<rect x="4" y="3" width="13" height="18" rx="2"/><path d="M8 7h5M8 11h5M8 15h3M17 7h3v14h-3"/>',
    sceneMode:'<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/><path d="M9 10h.01M15 10h.01"/>',
    wand:'<path d="m15 4 5 5M4 20 18 6M6 18l-2-2M9 15l-2-2M12 12l-2-2M17 3l1-2M21 7l2-1M20 12l2 1"/>',
    clipboard:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M8 10h8M8 14h8M8 18h5"/>'
,
    chevronLeft:'<path d="m15 18-6-6 6-6"/>',
    raceElf:'<path d="M4 4 10 10 4 12 4 4ZM20 4 14 10 20 12 20 4Z"/><path d="M8 14c1-2 7-2 8 0M9 18c2 1 4 1 6 0M12 13v5"/>',
    raceDarkElf:'<path d="M3 3 10 10 4 13 3 3ZM21 3 14 10 20 13 21 3Z"/><path d="M7 15c2-3 8-3 10 0M9 19l3-2 3 2M12 13v4"/>',
    raceGiant:'<path d="M12 2 14 7 19 5 17 11 22 14 16 16 16 22 12 18 8 22 8 16 2 14 7 11 5 5 10 7 12 2Z"/><path d="M9 12h.01M15 12h.01M10 15h4"/>',
    raceBeast:'<path d="M4 5 9 9 12 7 15 9 20 5 19 14c-.5 4-3 7-7 7s-6.5-3-7-7L4 5Z"/><path d="M9 13h.01M15 13h.01M10 17c1.2 1 2.8 1 4 0"/>',
    raceInsect:'<path d="M12 8v12M8 10 4 7M16 10l4-3M8 15l-5 1M16 15l5 1M9 5l3-3 3 3M9 8c-2 2-2 5 0 7M15 8c2 2 2 5 0 7"/><circle cx="12" cy="7" r="3"/>',
    raceHuman:'<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0M9 13l3 3 3-3"/>',
    raceDwarf:'<path d="M5 8c0-4 3-6 7-6s7 2 7 6v4c0 2-1 3-2 4l-5 6-5-6c-1-1-2-2-2-4V8Z"/><path d="M8 10h.01M16 10h.01M8 14c1 2 7 2 8 0M9 17l3 2 3-2"/>',
    raceConstruct:'<rect x="5" y="5" width="14" height="15" rx="3"/><path d="M9 5V3h6v2M9 11h.01M15 11h.01M9 16h6M3 9h2M19 9h2M12 20v2"/>',
    raceSpirit:'<path d="M12 22c-4-3-7-6-7-11a7 7 0 0 1 14 0c0 5-3 8-7 11Z"/><path d="M9 11h.01M15 11h.01M10 15c1.2 1 2.8 1 4 0M12 3V1"/>',
    raceSupernatural:'<path d="M12 3 14 8l5-2-2 6 4 3-6 1-3 5-3-5-6-1 4-3-2-6 5 2 2-5Z"/><path d="M10 12h.01M14 12h.01M10 15c1.2 1 2.8 1 4 0"/>',
    raceMythic:'<path d="M12 2c4 3 7 6 7 11a7 7 0 0 1-14 0c0-5 3-8 7-11Z"/><path d="M12 5c-2 3-2 6 0 8 2-2 2-5 0-8ZM12 13l-4 6M12 13l4 6"/>'
  };
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || '<circle cx="12" cy="12" r="9"/>'}</svg>`;
}


const RACE_OPTIONS = [
  { value:'Elfo', title:'Elfos', icon:'raceElf', tone:'#78bde0', desc:'Linhagens antigas, de longa tradição e afinidade com conhecimento, percepção e artes mágicas.', predispositions:'Magia · Inteligência · Percepção', subrace:'Alto Elfo, Elfo da Floresta ou outra linhagem élfica' },
  { value:'Elfo Negro', title:'Elfos Negros', icon:'raceDarkElf', tone:'#a78ad8', desc:'Linhagens élficas de identidade própria, tradicionalmente associadas à discrição, percepção e técnicas especializadas.', predispositions:'Ataque · Magia · Percepção', subrace:'Drow ou outra linhagem de Elfo Negro' },
  { value:'Gigante', title:'Gigantes', icon:'raceGiant', tone:'#c99b6b', desc:'Seres humanoides de grande porte, com constituição corporal naturalmente imponente.', predispositions:'Corpo a Corpo · Ataque · Defesa', subrace:'Gigante da Pedra, do Gelo, do Fogo ou outra linhagem' },
  { value:'Fera', title:'Feras', icon:'raceBeast', tone:'#d39a72', desc:'Espécies com características físicas e biológicas de qualquer animal, incluindo mamíferos, aves e animais aquáticos.', predispositions:'Corpo a Corpo · Percepção · Adaptação', subrace:'Lupino, felino, aviário, raposa ou qualquer animal' },
  { value:'Inseto', title:'Insetos', icon:'raceInsect', tone:'#91c18b', desc:'Espécies com características de insetos e artrópodes, incluindo aracnídeos, besouros e outras formas.', predispositions:'Defesa · Ataque · Percepção', subrace:'Aracnídeo, besouro, formiga, louva-a-deus ou outro' },
  { value:'Humano', title:'Humanos', icon:'raceHuman', tone:'#d4b77c', desc:'Uma raça adaptável, capaz de desenvolver caminhos variados sem ficar presa a uma única especialização.', predispositions:'Equilibrado · Inteligência · Versatilidade', subrace:'Humano comum ou linhagem humana especial' },
  { value:'Anão', title:'Anões', icon:'raceDwarf', tone:'#c99e6a', desc:'Povo de estrutura corporal compacta, resistência e tradição em trabalhos técnicos, fabricação e engenharia.', predispositions:'Defesa · Corpo a Corpo · Inteligência', subrace:'Anão da Montanha, das Colinas ou outra linhagem' },
  { value:'Construto', title:'Construtos', icon:'raceConstruct', tone:'#82a7bd', desc:'Existências criadas por magia, tecnologia, alquimia ou engenharia, com constituição artificial.', predispositions:'Defesa · Corpo a Corpo · Inteligência', subrace:'Golem, autômato, android, homúnculo ou outro' },
  { value:'Espírito', title:'Espíritos', icon:'raceSpirit', tone:'#8ecfc9', desc:'Existências de natureza espiritual, energética ou imaterial, com manifestações e afinidades variadas.', predispositions:'Magia · Inteligência · Defesa', subrace:'Espírito elemental, natural, ancestral ou outro' },
  { value:'Sobrenatural', title:'Sobrenaturais', icon:'raceSupernatural', tone:'#c09be9', desc:'Seres de origem celestial ou demoníaca, ligados a planos e naturezas sobrenaturais.', predispositions:'Celestial: Magia e Defesa · Demoníaco: Ataque e Corpo a Corpo', subrace:'Celestial, demoníaco, anjo, demônio ou outra linhagem' },
  { value:'Mítico', title:'Míticos', icon:'raceMythic', tone:'#e4b86f', desc:'Criaturas lendárias de natureza extraordinária. Cada linhagem possui características próprias.', predispositions:'Variável conforme a linhagem escolhida', subrace:'Dragão, Fênix, Kitsune, Hidra ou outra criatura mítica' }
];
const RACE_TYPES = ['Puro','Híbrido','Artificial','Alterado'];
const POWER_CATEGORIES = ['F-','F','F+','E-','E','E+','D-','D','D+','C-','C','C+','B-','B','B+','A-','A','A+','S-','S','S+','SS-','SS','SS+','SSS-','SSS','SSS+','X','HX'];
function fallbackRaceImage(race) {
  return ({'Elfo':'/race-art/elf-high.webp','Elfo Negro':'/race-art/dark-elf.webp','Gigante':'/race-art/giant-stone.webp','Fera':'/race-art/beast-wolf.webp','Inseto':'/race-art/insect-arachnid.webp','Anão':'/race-art/dwarf.webp','Construto':'/race-art/construct-golem.webp','Espírito':'/race-art/spirit-elemental.webp','Sobrenatural':'/race-art/supernatural-celestial.webp','Mítico':'/race-art/mythic-dragon.webp'})[race] || '';
}
function subraceCardMarkup(subrace,index,selectedName) {
  const image=subrace.image_url || '';
  return `<button type="button" class="subrace-choice ${subrace.name===selectedName?'is-selected':''}" data-subrace-index="${index}" aria-pressed="${subrace.name===selectedName?'true':'false'}">
    <div class="subrace-choice-art">${image?`<img src="${esc(image)}" alt="${esc(subrace.name)}" loading="lazy" onerror="this.remove();this.parentElement.classList.add('no-image')">`:`<span class="subrace-fallback">${icon('character',34)}</span>`}<span class="subrace-art-glow"></span></div>
    <div class="subrace-choice-body"><strong>${esc(subrace.name)}</strong><p>${esc(subrace.description||'Linhagem cadastrada para esta raça.')}</p></div>
  </button>`;
}
function subracePickerMarkup(race,selectedName,subraces) {
  const list=subraces.filter(item=>item.race===race);
  const selected=list.find(item=>item.name===selectedName);
  const html=list.map((item,index)=>subraceCardMarkup(item,index,selectedName)).join('');
  return `<div class="subrace-picker full" data-subrace-picker data-race="${esc(race)}">
    <div class="subrace-picker-heading"><div><span class="eyebrow">LINHAGEM</span><h3>Escolha sua sub-raça</h3><p>As opções mudam conforme a raça selecionada.</p></div><span class="race-picker-counter" data-subrace-counter>${selected?list.findIndex(x=>x.name===selectedName)+1:0} / ${list.length}</span></div>
    <div class="subrace-stage" data-subrace-stage tabindex="0" role="group" aria-label="Seleção de sub-raça">
      <button class="race-arrow race-arrow-left" type="button" data-subrace-step="-1" aria-label="Sub-raça anterior">${icon('chevronLeft',18)}</button>
      <div class="subrace-card-track" data-subrace-track>${html || '<div class="subrace-empty">Nenhuma sub-raça cadastrada para esta raça. O Mestre pode adicionar opções no catálogo.</div>'}</div>
      <button class="race-arrow race-arrow-right" type="button" data-subrace-step="1" aria-label="Próxima sub-raça">${icon('chevron',18)}</button>
    </div>
    <div class="race-selection-bar subrace-selection-bar"><div><span>SUB-RAÇA SELECIONADA</span><strong data-subrace-selected-name>${esc(selected?.name||'Selecione uma opção')}</strong><small data-subrace-selected-detail>${esc(selected?.description||'A escolha é obrigatória para criar o personagem.')}</small></div><div class="race-selection-hint">A sub-raça identifica a linhagem inicial. Evoluções especiais serão registradas durante as cenas.</div></div>
    <input type="hidden" name="sub_race" value="${esc(selected?.name||'')}" data-subrace-value required>
    <div class="subrace-custom-hint">Se sua linhagem não aparecer, peça ao Mestre para cadastrá-la antes de continuar.</div>
  </div>`;
}
function racePickerMarkup(selected = 'Humano', metadata = {}, availableSubraces = state.raceSubraces || []) {
  const selectedRace = RACE_OPTIONS.some(r=>r.value===selected) ? selected : 'Humano';
  const selectedInfo = RACE_OPTIONS.find(r=>r.value===selectedRace);
  const initialCategory='F-';
  const jsonSubraces=esc(JSON.stringify(availableSubraces));
  return `<div class="race-picker full" data-race-picker data-selected-race="${esc(selectedRace)}" data-subraces="${jsonSubraces}">
    <div class="race-picker-heading"><div><span class="eyebrow">ORIGEM DO PERSONAGEM</span><h3>Escolha sua raça</h3><p>Arraste os cards, use as setas ou selecione um dos cards laterais.</p></div><span class="race-picker-counter" data-race-counter>1 / ${RACE_OPTIONS.length}</span></div>
    <div class="race-stage" data-race-stage tabindex="0" role="group" aria-label="Seletor de raças. Use as setas do teclado para navegar.">
      <button class="race-arrow race-arrow-left" type="button" data-race-step="-1" aria-label="Raça anterior">${icon('chevronLeft',20)}</button>
      <div class="race-card-track">${RACE_OPTIONS.map((race,index)=>`<button type="button" class="race-choice" data-race-index="${index}" aria-label="Selecionar raça ${esc(race.title)}" aria-pressed="${race.value===selectedRace?'true':'false'}" style="--race-accent:${race.tone}">
        <div class="race-choice-art">${fallbackRaceImage(race.value)?`<img class="race-choice-image" src="${fallbackRaceImage(race.value)}" alt="${esc(race.title)}" loading="lazy">`:''}<div class="race-orbit"></div><span class="race-choice-symbol">${icon(race.icon,46)}</span><span class="race-card-index">${String(index+1).padStart(2,'0')}</span><span class="race-card-class">RAÇA</span></div>
        <div class="race-choice-body"><span class="race-choice-kicker">HYLEX VERSE · ORIGEM</span><strong>${esc(race.title)}</strong><p>${esc(race.desc)}</p><span class="race-choice-predisposition">${esc(race.predispositions)}</span></div>
      </button>`).join('')}</div>
      <button class="race-arrow race-arrow-right" type="button" data-race-step="1" aria-label="Próxima raça">${icon('chevron',20)}</button>
    </div>
    <div class="race-selection-bar"><div><span>RAÇA SELECIONADA</span><strong data-race-selected-name>${esc(selectedInfo.title)}</strong><small data-race-selected-detail>${esc(selectedInfo.predispositions)}</small></div><div class="race-selection-hint">A raça orienta predisposições, mas não concede atributos, habilidades ou poderes gratuitamente.</div></div>
    <input type="hidden" name="race" value="${esc(selectedRace)}" data-race-value>
    ${subracePickerMarkup(selectedRace,metadata.sub_race||'',availableSubraces)}
    <div class="race-meta-grid">${selectField('Tipo de existência','race_type',RACE_TYPES.map(v=>({value:v,label:v})),metadata.race_type||'Puro')}</div>
    <input type="hidden" name="power_category" value="${initialCategory}">
    <p class="hint race-rules-note">Classificação inicial obrigatória: F-. A categoria só poderá evoluir durante o RPG, mediante decisão e progressão reconhecidas pelo Mestre.</p>
  </div>`;
}
function updateRacePicker(root, index) {
  if (!root) return;
  const total = RACE_OPTIONS.length;
  const active = ((index % total) + total) % total;
  root.dataset.selectedRace = RACE_OPTIONS[active].value;
  const hidden = root.querySelector('[data-race-value]'); if (hidden) hidden.value = RACE_OPTIONS[active].value;
  const activeInfo = RACE_OPTIONS[active];
  root.querySelectorAll('[data-race-index]').forEach(card => {
    const cardIndex = Number(card.dataset.raceIndex);
    let offset = (cardIndex - active + total) % total;
    if (offset > total / 2) offset -= total;
    const distance = Math.abs(offset);
    const spread = Math.min(270, Math.max(148, root.clientWidth * 0.255));
    card.style.setProperty('--race-x', `${offset * spread}px`);
    card.style.setProperty('--race-scale', distance === 0 ? '1' : '0.79');
    card.style.setProperty('--race-opacity', distance === 0 ? '1' : '0.43');
    card.style.setProperty('--race-blur', distance === 0 ? '0px' : '1.35px');
    card.style.setProperty('--race-rotate', `${offset * -7}deg`);
    card.style.zIndex = String(20 - distance);
    card.style.visibility = distance > 1 ? 'hidden' : 'visible';
    card.style.pointerEvents = distance > 1 ? 'none' : 'auto';
    card.classList.toggle('is-selected', distance === 0);
    card.setAttribute('aria-pressed', distance === 0 ? 'true' : 'false');
  });
  const name = root.querySelector('[data-race-selected-name]'); if (name) name.textContent = activeInfo.title;
  const detail = root.querySelector('[data-race-selected-detail]'); if (detail) detail.textContent = activeInfo.predispositions;
  const counter = root.querySelector('[data-race-counter]'); if (counter) counter.textContent = `${active + 1} / ${total}`;
  const currentSubrace=root.querySelector('[name="sub_race"]')?.value||'';
  renderSubracePicker(root,activeInfo.value,currentSubrace);
  root.dataset.activeIndex = String(active);
}
function renderSubracePicker(root,race,preferred='') {
  const holder=root.querySelector('[data-subrace-picker]'); if(!holder)return;
  let all=[]; try{all=JSON.parse(root.dataset.subraces||'[]')}catch{}
  const list=all.filter(item=>item.race===race);
  const selected=list.find(item=>item.name===preferred)?preferred:'';
  holder.dataset.race=race;
  const track=holder.querySelector('[data-subrace-track]');
  if(track) track.innerHTML=list.map((item,index)=>subraceCardMarkup(item,index,selected)).join('') || '<div class="subrace-empty">Nenhuma sub-raça cadastrada para esta raça. O Mestre pode adicionar opções no catálogo.</div>';
  const hidden=holder.querySelector('[data-subrace-value]'); if(hidden)hidden.value=selected;
  const name=holder.querySelector('[data-subrace-selected-name]');if(name)name.textContent=selected||'Selecione uma opção';
  const detail=holder.querySelector('[data-subrace-selected-detail]');if(detail)detail.textContent=list.find(x=>x.name===selected)?.description||'A escolha é obrigatória para criar o personagem.';
  const counter=holder.querySelector('[data-subrace-counter]');if(counter)counter.textContent=`${selected?list.findIndex(x=>x.name===selected)+1:0} / ${list.length}`;
  holder.dataset.activeIndex=String(Math.max(0,list.findIndex(x=>x.name===selected)));
  positionSubraceCards(holder,Number(holder.dataset.activeIndex));
}
function positionSubraceCards(holder,index) {
  const cards=[...holder.querySelectorAll('[data-subrace-index]')],total=cards.length;if(!total)return;
  const active=((index%total)+total)%total;
  cards.forEach(card=>{const i=Number(card.dataset.subraceIndex);let offset=(i-active+total)%total;if(offset>total/2)offset-=total;const d=Math.abs(offset);card.style.setProperty('--subrace-x',`${offset*Math.min(205,Math.max(120,holder.clientWidth*.22))}px`);card.style.setProperty('--subrace-scale',d===0?'1':'.82');card.style.setProperty('--subrace-opacity',d===0?'1':'.48');card.style.setProperty('--subrace-blur',d===0?'0px':'1.5px');card.style.setProperty('--subrace-rotate',`${offset*-5}deg`);card.style.zIndex=String(10-d);card.style.visibility=d>1?'hidden':'visible';card.style.pointerEvents=d>1?'none':'auto';card.classList.toggle('is-selected',d===0);card.setAttribute('aria-pressed',d===0?'true':'false');});
  const item=cards[active];const name=holder.querySelector('[data-subrace-selected-name]');if(name)name.textContent=item?.querySelector('strong')?.textContent||'Selecione uma opção';
  const desc=holder.querySelector('[data-subrace-selected-detail]');if(desc)desc.textContent=item?.querySelector('p')?.textContent||'A escolha é obrigatória para criar o personagem.';
  const val=holder.querySelector('[data-subrace-value]');if(val)val.value=item?.querySelector('strong')?.textContent||'';
  const counter=holder.querySelector('[data-subrace-counter]');if(counter)counter.textContent=`${active+1} / ${total}`;
  holder.dataset.activeIndex=String(active);
}
function updateSubracePicker(holder,index){positionSubraceCards(holder,index);}
function initRacePickers(scope = document) {
  scope.querySelectorAll('[data-race-picker]').forEach(root => {
    if (root.dataset.raceBound === 'true') return;
    root.dataset.raceBound = 'true';
    const stage = root.querySelector('[data-race-stage]');
    let startX = null;
    stage?.addEventListener('pointerdown', event => {
      if (event.target.closest('.race-arrow')) return;
      startX = event.clientX;
    });
    stage?.addEventListener('pointerup', event => {
      if (startX === null) return;
      const delta = event.clientX - startX; startX = null;
      if (Math.abs(delta) > 42) {
        event.preventDefault();
        const next = Number(root.dataset.activeIndex || 0) + (delta < 0 ? 1 : -1);
        updateRacePicker(root, next);
        stage.dataset.justDragged = 'true';
        setTimeout(() => { delete stage.dataset.justDragged; }, 220);
      }
    });
    stage?.addEventListener('pointercancel', () => { startX = null; });
    stage?.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        updateRacePicker(root, Number(root.dataset.activeIndex || 0) + (event.key === 'ArrowRight' ? 1 : -1));
      } else if (event.key === 'Home') { event.preventDefault(); updateRacePicker(root, 0); }
      else if (event.key === 'End') { event.preventDefault(); updateRacePicker(root, RACE_OPTIONS.length - 1); }
    });
    const initial = Math.max(0, RACE_OPTIONS.findIndex(r=>r.value===root.dataset.selectedRace));
    updateRacePicker(root, initial);
    const subStage=root.querySelector('[data-subrace-stage]');let subStartX=null;
    subStage?.addEventListener('pointerdown',event=>{if(event.target.closest('.race-arrow'))return;subStartX=event.clientX;});
    subStage?.addEventListener('pointerup',event=>{if(subStartX===null)return;const delta=event.clientX-subStartX;subStartX=null;if(Math.abs(delta)>35){event.preventDefault();updateSubracePicker(root.querySelector('[data-subrace-picker]'),Number(root.querySelector('[data-subrace-picker]')?.dataset.activeIndex||0)+(delta<0?1:-1));subStage.dataset.justDragged='true';setTimeout(()=>delete subStage.dataset.justDragged,220);}});
    subStage?.addEventListener('pointercancel',()=>{subStartX=null;});
    subStage?.addEventListener('keydown',event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();const holder=root.querySelector('[data-subrace-picker]');updateSubracePicker(holder,Number(holder?.dataset.activeIndex||0)+(event.key==='ArrowRight'?1:-1));}});
  });
}

async function boot() {
  try {
    const status = await api('/api/status');
    state.academyUrl = status.academyUrl || '';
    state.bootstrapConfigured = Boolean(status.bootstrapConfigured);
    state.mediaConfigured = Boolean(status.mediaConfigured);
    state.schemaReady = status.schemaReady !== false;
    state.missingTables = Array.isArray(status.missingTables) ? status.missingTables : [];
    state.missingColumns = Array.isArray(status.missingColumns) ? status.missingColumns : [];
    if (!status.initialized) return renderSetup();
    if (state.missingColumns.length || state.missingTables.length) return renderMigrationRequired();
    try {
      const me = await api('/api/me');
      state.user = me.user; state.profile = me; applyPreferences(me.preferences); if (me.mustChangePassword) return renderForcePasswordChange(); return renderShell();
    } catch { return renderLogin(); }
  } catch (error) {
    app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="brand">HYLEX VERSE</div><h1>Não foi possível conectar.</h1><p class="muted">${esc(error.message)}</p><p class="hint">Verifique se as migrations do D1 foram aplicadas e se o Worker está ativo.</p></div></div>`;
  }
}
function renderSetup() {
  const schemaNotice = state.schemaReady
    ? ''
    : `<div class="notice" role="alert">O banco D1 parece estar incompleto. Tabelas ausentes: <strong>${esc(state.missingTables.join(', ') || 'nenhuma')}</strong>. Colunas ausentes: <strong>${esc(state.missingColumns.join(', ') || 'nenhuma')}</strong>. Confira as migrations do D1 antes de continuar.</div>`;
  const readiness = state.bootstrapConfigured
    ? '<div class="notice blue" id="setup-readiness">Configuração detectada: o Worker recebeu BOOTSTRAP_SECRET. Digite abaixo exatamente o mesmo valor cadastrado na Cloudflare.</div>'
    : '<div class="notice" id="setup-readiness">Falta configurar BOOTSTRAP_SECRET no Worker. No painel Cloudflare, abra o Worker → Settings → Variables and Secrets → Add → Secret. O nome deve ser exatamente BOOTSTRAP_SECRET. Depois salve e faça um novo deploy.</div>';
  app.innerHTML = `<div class="auth-wrap"><form class="auth-card" id="setup-form"><div class="brand">HYLEX VERSE</div><div class="subbrand">CONFIGURAÇÃO INICIAL DO UNIVERSO</div><h1>Criar conta do Mestre</h1><p class="muted">Esta etapa só aparece enquanto o banco ainda não possui usuários.</p>${schemaNotice}${readiness}<div id="setup-error" role="alert" aria-live="polite"></div>
    ${field('Segredo inicial','secret','password','','required autocomplete="off"')}${field('Nome de usuário','username','text','','required minlength="3" maxlength="40" autocomplete="username" title="Use de 3 a 40 caracteres: letras sem acento, números, ponto, _ ou hífen."')}${field('Nome de exibição','display_name','text','','required maxlength="80"')}${field('Senha (mínimo 12 caracteres)','password','password','','required minlength="12" autocomplete="new-password"')}
    <button class="btn primary block" type="submit" ${state.schemaReady ? '' : 'disabled'}>Criar administrador</button><p class="hint">A conta criada terá acesso de Mestre. Não compartilhe essa senha.</p></form></div>`;
}
function renderMigrationRequired() {
  const statements = [];
  if (state.missingColumns.includes('users.avatar_url (migration 0010)')) statements.push("ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';");
  if (state.missingColumns.includes('users.cover_url (migration 0010)')) statements.push("ALTER TABLE users ADD COLUMN cover_url TEXT NOT NULL DEFAULT '';");
  if (state.missingColumns.includes('scene_characters.cover_image_url (migration 0010)')) statements.push("ALTER TABLE scene_characters ADD COLUMN cover_image_url TEXT NOT NULL DEFAULT '';");
  if (state.missingTables.includes('card_skill_sheets')) statements.push(`CREATE TABLE IF NOT EXISTS card_skill_sheets (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Habilidade',
  description TEXT NOT NULL DEFAULT '', effects_text TEXT NOT NULL DEFAULT '', restrictions_text TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)), created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_skill_sheets_active_name ON card_skill_sheets(is_active,name);`);
  if (state.missingTables.includes('card_catalog_skill_sheets')) statements.push(`CREATE TABLE IF NOT EXISTS card_catalog_skill_sheets (
  card_id TEXT NOT NULL REFERENCES card_catalog(id) ON DELETE CASCADE,
  skill_sheet_id TEXT NOT NULL REFERENCES card_skill_sheets(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(card_id,skill_sheet_id)
);
CREATE INDEX IF NOT EXISTS idx_card_catalog_skill_sheets_card ON card_catalog_skill_sheets(card_id,sort_order);
CREATE INDEX IF NOT EXISTS idx_card_catalog_skill_sheets_sheet ON card_catalog_skill_sheets(skill_sheet_id);`);
  if (state.missingTables.includes('user_preferences')) statements.push(`CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme_key TEXT NOT NULL DEFAULT 'crimson' CHECK (theme_key IN ('crimson','dark','violet','blue','cyan','red','gold','green')),
  accent_color TEXT NOT NULL DEFAULT '',
  ui_zoom INTEGER NOT NULL DEFAULT 100 CHECK (ui_zoom BETWEEN 50 AND 180),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
  if (state.missingTables.includes('recipes')) statements.push(`CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '',
  tool_required TEXT NOT NULL DEFAULT '', result_item_name TEXT NOT NULL,
  result_category TEXT NOT NULL DEFAULT 'Item', result_quantity INTEGER NOT NULL DEFAULT 1 CHECK (result_quantity > 0),
  result_description TEXT NOT NULL DEFAULT '', created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
  if (state.missingTables.includes('recipe_ingredients')) statements.push(`CREATE TABLE IF NOT EXISTS recipe_ingredients (
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE, item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0), PRIMARY KEY(recipe_id,item_name)
);`);
  if (state.missingTables.includes('unlocked_recipes')) statements.push(`CREATE TABLE IF NOT EXISTS unlocked_recipes (
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  unlocked_by TEXT REFERENCES users(id), unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
  note TEXT NOT NULL DEFAULT '', PRIMARY KEY(character_id,recipe_id)
);`);
  if (state.missingTables.includes('crafting_history')) statements.push(`CREATE TABLE IF NOT EXISTS crafting_history (
  id TEXT PRIMARY KEY, character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL REFERENCES recipes(id), result_item_name TEXT NOT NULL, result_quantity INTEGER NOT NULL,
  crafted_by TEXT REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
  if (state.missingTables.includes('creatures')) statements.push(`CREATE TABLE IF NOT EXISTS creatures (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, creature_type TEXT NOT NULL DEFAULT 'monster' CHECK (creature_type IN ('monster','boss')),
  description TEXT NOT NULL DEFAULT '', hp INTEGER, stats_json TEXT NOT NULL DEFAULT '{}', abilities_text TEXT NOT NULL DEFAULT '',
  resistances_text TEXT NOT NULL DEFAULT '', weaknesses_text TEXT NOT NULL DEFAULT '', drops_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'discovered' CHECK (status IN ('hidden','discovered','defeated')),
  created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_creatures_type ON creatures(creature_type,status);`);
  if (state.missingTables.includes('missions')) statements.push(`CREATE TABLE IF NOT EXISTS missions (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', mission_type TEXT NOT NULL DEFAULT 'secondary',
  difficulty TEXT NOT NULL DEFAULT '', objectives_json TEXT NOT NULL DEFAULT '[]', requirements TEXT NOT NULL DEFAULT '',
  rewards_text TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('hidden','available','active','completed','failed','cancelled')),
  created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
  if (state.missingTables.includes('mission_participants')) statements.push(`CREATE TABLE IF NOT EXISTS mission_participants (
  mission_id TEXT NOT NULL REFERENCES missions(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active', joined_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(mission_id,user_id)
);`);
  if (state.missingColumns.includes('users.must_change_password')) statements.push('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0,1));');
  if (state.missingColumns.includes('users.temporary_password_used')) statements.push('ALTER TABLE users ADD COLUMN temporary_password_used INTEGER NOT NULL DEFAULT 0 CHECK (temporary_password_used IN (0,1));');
  if (state.missingColumns.includes('card_ownership.custom_name')) statements.push("ALTER TABLE card_ownership ADD COLUMN custom_name TEXT NOT NULL DEFAULT '';");
  if (state.missingColumns.includes('scene_characters.sub_race')) statements.push("ALTER TABLE scene_characters ADD COLUMN sub_race TEXT NOT NULL DEFAULT '';");
  if (state.missingColumns.includes('scene_characters.race_type')) statements.push("ALTER TABLE scene_characters ADD COLUMN race_type TEXT NOT NULL DEFAULT 'Puro' CHECK (race_type IN ('Puro','Híbrido','Artificial','Alterado'));");
  if (state.missingColumns.includes('scene_characters.power_category')) statements.push("ALTER TABLE scene_characters ADD COLUMN power_category TEXT NOT NULL DEFAULT 'F-' CHECK (power_category IN ('F-','F','F+','E-','E','E+','D-','D','D+','C-','C','C+','B-','B','B+','A-','A','A+','S-','S','S+','SS-','SS','SS+','SSS-','SSS','SSS+','X','HX'));");
  if (state.missingTables.includes('scene_character_abilities')) statements.push(`CREATE TABLE IF NOT EXISTS scene_character_abilities (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES scene_characters(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Habilidade',
  description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scene_character_abilities_character
  ON scene_character_abilities(character_id, created_at DESC);`);
  if (state.missingTables.includes('auth_login_attempts')) statements.push(`CREATE TABLE IF NOT EXISTS auth_login_attempts (
  id TEXT PRIMARY KEY,
  username_key TEXT NOT NULL,
  ip_key TEXT NOT NULL,
  attempted_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_auth_login_attempts_username ON auth_login_attempts(username_key, attempted_at);
CREATE INDEX IF NOT EXISTS idx_auth_login_attempts_ip ON auth_login_attempts(ip_key, attempted_at);`);
  if (state.missingTables.includes('card_character_attributes')) statements.push(`CREATE TABLE IF NOT EXISTS card_character_attributes (
  id TEXT PRIMARY KEY, ownership_id TEXT NOT NULL REFERENCES card_ownership(id) ON DELETE CASCADE,
  name TEXT NOT NULL, value TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(ownership_id,name)
);
CREATE INDEX IF NOT EXISTS idx_card_character_attributes_owner ON card_character_attributes(ownership_id,sort_order,name);`);
  if (state.missingTables.includes('card_character_abilities')) statements.push(`CREATE TABLE IF NOT EXISTS card_character_abilities (
  id TEXT PRIMARY KEY, ownership_id TEXT NOT NULL REFERENCES card_ownership(id) ON DELETE CASCADE,
  name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Habilidade', description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_card_character_abilities_owner ON card_character_abilities(ownership_id,created_at DESC);`);
  if (state.missingTables.includes('card_character_items')) statements.push(`CREATE TABLE IF NOT EXISTS card_character_items (
  id TEXT PRIMARY KEY, ownership_id TEXT NOT NULL REFERENCES card_ownership(id) ON DELETE CASCADE,
  name TEXT NOT NULL, quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity>=1), description TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(ownership_id,name)
);
CREATE INDEX IF NOT EXISTS idx_card_character_items_owner ON card_character_items(ownership_id,name);`);
  const sql = statements.join('\n\n');
  app.innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="brand">HYLEX VERSE</div><div class="subbrand">ATUALIZAÇÃO DO BANCO</div><h1>Atualização do D1 necessária</h1><p class="muted">O Worker detectou uma atualização de banco pendente. Execute o SQL abaixo uma única vez no Console do D1 antes de continuar.</p><div class="notice">Tabelas pendentes: <strong>${esc(state.missingTables.join(', ') || 'nenhuma')}</strong><br>Colunas pendentes: <strong>${esc(state.missingColumns.join(', ') || 'nenhuma')}</strong></div><p class="hint">Cloudflare → D1 → seu banco → Console:</p><pre class="sql-migration" id="migration-sql">${esc(sql)}</pre><button class="btn secondary block" type="button" id="copy-migration">${icon('copy',16)} Copiar SQL</button><p class="hint">Depois atualize esta página. Não execute novamente quando a tabela e as colunas já existirem.</p></div></div>`;
}

function renderLogin() {
  app.innerHTML = `<div class="auth-wrap"><form class="auth-card" id="login-form"><div class="brand">HYLEX VERSE</div><div class="subbrand">CENA • CARD • COMUNIDADE</div><h1>Entrar no universo</h1><p class="muted">Acesse seu painel de jogador ou o painel do Mestre.</p>
    ${field('Usuário','username','text','','required autocomplete="username"')}${field('Senha','password','password','','required autocomplete="current-password"')}
    <button class="btn primary block" type="submit">Entrar</button>
    <div class="divider"></div><p class="hint">Ainda não possui Login de Jogador?</p><a class="btn secondary block" href="${esc(state.academyUrl || '#')}" ${state.academyUrl ? 'target="_blank" rel="noopener noreferrer"' : 'data-no-academy="1"'}>↗ Entrar na Academia</a>
  </form></div>`;
}

function renderForcePasswordChange() {
  app.innerHTML = `<div class="auth-wrap"><form class="auth-card" id="force-password-form"><div class="brand">HYLEX VERSE</div><div class="subbrand">PRIMEIRO ACESSO</div><div class="security-mark">${icon('shield',28)}</div><h1>Crie sua senha pessoal</h1><p class="muted">Você entrou com uma senha provisória de uso único. Antes de acessar o RPG, crie uma senha pessoal. A senha provisória já não poderá ser usada novamente.</p>
    ${field('Nova senha (mínimo 12 caracteres)','new_password','password','','required minlength="12" maxlength="128" autocomplete="new-password"')}${field('Confirme a nova senha','confirm_password','password','','required minlength="12" maxlength="128" autocomplete="new-password"')}
    <div class="notice blue">A senha provisória já foi consumida no primeiro login. Se você sair antes de salvar, peça ao Mestre para gerar outra.</div><button class="btn primary block" type="submit">Salvar minha senha e entrar</button><button class="btn ghost block" type="button" id="logout" style="margin-top:8px">Sair</button></form></div>`;
}

// Navegação organizada por finalidade. Os identificadores de rota/API permanecem os mesmos.
const commonNav = [
  {key:'home',section:'INÍCIO',items:[['dashboard','Visão geral']]},
  {key:'world',section:'MUNDO E MAPAS',items:[['world','Mundo e mapas']]},
  {key:'community',section:'COMUNIDADE',items:[['players','Encontrar jogadores'],['rules','Regras e instruções']]},
  {key:'preferences',section:'PREFERÊNCIAS',items:[['settings','Configurações']]},
  {key:'administration',section:'ADMINISTRAÇÃO',items:[['masters','Mestres e acesso'],['roles','Cargos e permissões'],['audit','Auditoria']]}
];
const modeNav = {
  scene:[
    {key:'scene-sheets',section:'PERSONAGENS E FICHAS',items:[['character','Personagens e fichas'],['scene-sheets','Biblioteca de fichas'],['inventory','Inventários']]},
    {key:'scene-campaign',section:'CAMPANHA',items:[['scenes','Cenas e rodadas'],['missions','Missões'],['crafting','Crafting e receitas'],['bosses','Bosses e criaturas'],['pets','Pets e companheiros']]},
    {key:'scene-management',section:'GESTÃO E ECONOMIA',items:[['organizations','Organizações e equipes'],['wallet-scene','HAREX BANK · Fichas']]}
  ],
  card:[
    {key:'card-collection',section:'CARDS E COLEÇÃO',items:[['cards','Cards e coleção']]},
    {key:'card-sheets',section:'FICHAS DE CARD',items:[['card-skills','Fichas de habilidades']]},
    {key:'card-activities',section:'ATIVIDADES E COMPETIÇÕES',items:[['teams','Times'],['arena','Arena semanal'],['arcade','Arcade'],['events','Eventos']]},
    {key:'card-economy',section:'ECONOMIA',items:[['wallet-card','HAREX BANK · Cards']]}
  ]
};
function navigationGroups(){
  const isMaster=state.user?.role==='master';
  const community={...commonNav[2],items:commonNav[2].items.filter(([key])=>!(isMaster&&key==='players'))};
  const administration={...commonNav[4],items:isMaster?[...commonNav[4].items,['players','Participantes e contas']]:[]};
  return [commonNav[0],...modeNav[state.mode],commonNav[1],community,commonNav[3],administration];
}
const pageModes = {'scene-public-profile':'scene',character:'scene','scene-sheets':'scene',organizations:'scene','wallet-scene':'scene',inventory:'scene',crafting:'scene',bosses:'scene',missions:'scene',pets:'scene',scenes:'scene',cards:'card','card-skills':'card','wallet-card':'card',arcade:'card',arena:'card',teams:'card',events:'card'};
const titles = {dashboard:'Visão geral',character:'Personagens e fichas','scene-sheets':'Biblioteca de fichas',organizations:'Organizações e equipes',crafting:'Crafting e receitas',bosses:'Bosses e criaturas',missions:'Missões',pets:'Pets','wallet-scene':'HAREX BANK · Fichas', 'wallet-card':'HAREX BANK · Cards',world:'Mundo e mapas',inventory:'Inventários',scenes:'Cenas e rodadas',cards:'Cards e coleção', 'card-skills':'Fichas de habilidades',arcade:'Arcade',arena:'Arena semanal',teams:'Times',events:'Eventos',players:'Encontrar jogadores',rules:'Regras e instruções',audit:'Auditoria',masters:'Mestres e acesso',profile:'Meu perfil','player-detail':'Editar participante','scene-public-profile':'Perfil do personagem',settings:'Configurações',roles:'Cargos e permissões'};
async function refreshCharacterDock() {
  const dock = $('#character-dock');
  if (!dock || !state.user) return;
  dock.hidden = !['character','inventory'].includes(state.page);
  $('#app-layout')?.classList.toggle('show-character-dock', ['character','inventory'].includes(state.page));
  const mode = state.mode;
  try {
    if (mode === 'card') {
      const profile = await api('/api/card-profile');
      if (mode !== state.mode || !$('#character-dock')) return;
      const cards = profile.ownedCards || [];
      dock.innerHTML = `<div class="character-dock-inner"><div class="character-dock-label"><span class="eyebrow">MODO CARD</span><strong>SEUS PERSONAGENS</strong></div><div class="character-dock-items">${cards.map(card => `<button class="dock-character ${card.active?'active':''}" type="button" data-dock-card="${esc(card.card_id)}" aria-pressed="${card.active?'true':'false'}" title="${esc(card.name)}">${card.image_url?`<img src="${esc(card.image_url)}" alt="">`:`<span class="dock-character-fallback">${icon('cardMode',20)}</span>`}<span class="dock-character-name">${esc(card.name)}</span>${card.active?'<i class="dock-active-dot"></i>':''}</button>`).join('')}${`<button class="dock-add-character" type="button" data-dock-add="cards" title="Explorar e adquirir cards"><span>＋</span><small>Adicionar Card</small></button>`}</div></div>`;
    } else {
      const result = await api('/api/characters');
      if (mode !== state.mode || !$('#character-dock')) return;
      const character = (result.characters || []).find(item => item.user_id === state.user.id);
      dock.innerHTML = `<div class="character-dock-inner"><div class="character-dock-label"><span class="eyebrow">MODO CENA</span><strong>SEU PERSONAGEM</strong></div><div class="character-dock-items">${character?`<button class="dock-character active scene-dock-character" type="button" data-dock-scene="${esc(character.id)}" title="Abrir perfil de ${esc(character.name)}">${character.image_url?`<img src="${esc(character.image_url)}" alt="">`:`<span class="dock-character-fallback">${icon('character',20)}</span>`}<span class="dock-character-name">${esc(character.name)}</span><i class="dock-active-dot"></i></button>`:`<button class="dock-add-character" type="button" data-dock-add="scene"><span>＋</span><small>Criar personagem</small></button>`}</div></div>`;
    }
  } catch {
    dock.innerHTML = '';
  }
}

function sidebarNavigationMarkup(){
  const isMaster=state.user?.role==='master';
  return navigationGroups().map(section=>{
    const items=section.items.filter(([key])=>isMaster||!['roles','audit'].includes(key));
    if(!items.length)return '';
    return `<div class="side-section" data-nav-section="${esc(section.key)}">${section.section}</div><nav class="nav" aria-label="${esc(section.section)}">${items.map(([key,label])=>{
      const iconName=key.startsWith('wallet')?'wallet':(key==='card-skills'?'zap':key);
      const active=state.page===key||(state.page==='player-detail'&&key==='players');
      return `<button type="button" data-nav="${key}" data-tooltip="${esc(label)}" class="${active?'active':''}" title="${esc(label)}" aria-label="${esc(label)}" ${active?'aria-current="page"':''}><span class="nav-icon">${icon(iconName,18)}</span><span class="nav-label">${label}</span></button>`;
    }).join('')}</nav>`;
  }).join('');
}
function updateShellNavigation() {
  const holder=$('.sidebar-navigation');
  if(holder) holder.innerHTML=sidebarNavigationMarkup();
  document.querySelectorAll('.sidebar-navigation [data-nav]').forEach(button=>button.classList.toggle('active',button.dataset.nav===state.page||(state.page==='player-detail'&&button.dataset.nav==='players')));
  const title=$('#current-page-title'); if(title) title.textContent=titles[state.page]||'Hylex Verse';
  document.querySelectorAll('[data-mode-switch]').forEach(button=>{
    const active=button.dataset.modeSwitch===state.mode;
    button.classList.toggle('active',active);
    button.classList.toggle('card-active',active&&state.mode==='card');
    button.classList.toggle('scene-active',active&&state.mode==='scene');
  });
  const modeLabel=$('#sidebar-mode-label'); if(modeLabel) modeLabel.textContent=state.mode==='scene'?'MODALIDADE ATIVA · FICHAS':'MODALIDADE ATIVA · CARDS';
  const search=$('#global-search'); if(search){search.value='';const results=$('#global-search-results');if(results){results.hidden=true;results.innerHTML='';}}
}
function navigateTo(page, options={}) {
  const previousMode=state.mode;
  state.page=page;
  state.cardDetails=null;
  if(options.mode && ['scene','card'].includes(options.mode)) state.mode=options.mode;
  else if(pageModes[page]) state.mode=pageModes[page];
  localStorage.setItem('hylex.mode',state.mode);
  $('#sidebar')?.classList.remove('open');
  updateShellNavigation();
  loadPage();
  if(previousMode!==state.mode) refreshCharacterDock();
}
function setMode(mode) {
  if (!['scene','card'].includes(mode)) return;
  state.mode=mode;
  state.page=mode==='scene'?'character':'cards';
  state.cardDetails=null;state.ruleFocus=null;state.inventoryTargetCharacter='';state.sceneProfileId='';state.showSceneCreateForm=false;state.showSubraceForm=false;state.showSecretForm=false;state.showCardCatalogForm=false;state.showCardOwnershipForm=false;state.showCardSkillSheetForm=false;
  localStorage.setItem('hylex.mode',mode);
  updateShellNavigation();
  loadPage();
  refreshCharacterDock();
}
function renderShell() {
  const isMaster = state.user.role === 'master';
  // v0.2.9: isolated sidebar preferences from older, conflicting layout versions.
  const hidden = window.innerWidth > 760 && localStorage.getItem('hylex.sidebarHidden.v029') === 'true';
  const collapsed = window.innerWidth > 760 && !hidden && localStorage.getItem('hylex.sidebarCollapsed.v029') === 'true';
  const sidebarToggleTitle = (collapsed || hidden) ? 'Expandir barra lateral' : 'Minimizar barra lateral';
  const sidebarToggleIcon = (collapsed || hidden) ? 'panel' : 'menu';
  const collapseButtonTitle = collapsed ? 'Expandir menu' : 'Minimizar menu';
  const collapseButtonIcon = collapsed ? 'panel' : 'collapse';
  const visibleSections = sidebarNavigationMarkup();
  const avatar=state.profile?.user?.avatar_url?`<img src="${esc(state.profile.user.avatar_url)}" alt="">`:esc(initials(state.user.display_name));
  app.innerHTML = `<div class="layout${collapsed?' sidebar-collapsed':''}${hidden?' sidebar-hidden':''}" id="app-layout">
    <aside class="sidebar" id="sidebar">
      <div class="side-brand-row"><div class="side-brand"><div class="brand-mark-mini" aria-hidden="true"><span>✦</span></div><div class="brand-copy"><div class="brand">HYLEX<br>VERSE</div><div class="subbrand">RPG UNIVERSE</div></div></div><div class="sidebar-head-actions"><button type="button" class="sidebar-control" id="sidebar-collapse" title="${collapseButtonTitle}" aria-label="${collapseButtonTitle}">${icon(collapseButtonIcon,17)}</button><button type="button" class="sidebar-control sidebar-exit-control" id="sidebar-hide" title="Fechar barra lateral" aria-label="Fechar barra lateral">${icon('close',17)}</button></div></div>
      <div class="sidebar-mode-label" id="sidebar-mode-label">${state.mode==='scene'?'MODALIDADE ATIVA · FICHAS':'MODALIDADE ATIVA · CARDS'}</div>
      <div class="sidebar-navigation">${visibleSections}</div>
      <div class="side-bottom">
        <div class="side-status"><strong>${isMaster?'MESTRE · JOGADOR':'MODO JOGADOR'}</strong><span>${esc(state.user.display_name)} · Conta protegida</span></div>
        <button class="btn ghost small block logout-button" id="logout" title="Sair">${icon('logout',16)}<span class="nav-label">Sair</span></button>
      </div>
    </aside>
    <main class="main">
      <header class="topbar">
        <div class="topbar-left">
          <button type="button" class="topbar-menu-button" id="menu-toggle" aria-label="${sidebarToggleTitle}" title="${sidebarToggleTitle}">${icon(sidebarToggleIcon,21)}</button>
          <div class="mode-switch" role="group" aria-label="Alternar modalidade"><button type="button" data-mode-switch="scene" title="RPG de Fichas — modo narrativo" aria-label="RPG de Fichas" class="${state.mode==='scene'?'active scene-active':''}">${icon('sceneMode',15)}<span>Fichas</span></button><button type="button" data-mode-switch="card" title="RPG de Cards — coleção e fichas de habilidades" aria-label="RPG de Cards" class="${state.mode==='card'?'active card-active':''}">${icon('cardMode',15)}<span>Cards</span></button></div>
        </div>
        <div class="global-search-wrap"><span class="global-search-icon">${icon('search',17)}</span><input id="global-search" type="search" placeholder="Buscar no Hylex Verse..." autocomplete="off" aria-label="Buscar páginas e módulos"><div class="global-search-results" id="global-search-results" hidden></div></div>
        <div class="top-meta"><button class="notification-button" id="notifications-toggle" aria-label="Notificações" title="Notificações">${icon('bell',19)}</button><button class="profile-avatar-button" data-nav="profile" title="Meu perfil" aria-label="Abrir meu perfil"><span class="avatar">${avatar}</span><span class="profile-online"></span><span class="profile-chevron">⌄</span></button></div>
      </header>
      <section class="content" id="page-content"><div class="empty">Carregando...</div></section>
    </main>
    <nav class="character-dock" id="character-dock" aria-label="Personagens disponíveis"></nav>
    <div class="notifications-popover" id="notifications-popover" hidden><div class="panel-head"><strong>Notificações</strong><button type="button" class="btn ghost small" id="notifications-close">${icon('close',14)}</button></div><div class="notification-empty">${icon('bell',25)}<strong>Você está em dia</strong><span>Novos avisos de missões, eventos e comunicados aparecerão aqui.</span></div></div>
  </div>`;
  updateShellNavigation();
  loadPage();
  refreshCharacterDock();
}

let pageLoadSequence=0;
async function loadPage() {
  const sequence=++pageLoadSequence;
  const pageAtStart=state.page;
  const modeAtStart=state.mode;
  const target = $('#page-content');
  if (!target) return;
  const showDock=['character','inventory'].includes(pageAtStart);
  $('#app-layout')?.classList.toggle('show-character-dock',showDock);
  const characterDock=$('#character-dock'); if(characterDock) characterDock.hidden=!showDock;
  target.innerHTML = `<div class="page-loading-state" role="status" aria-live="polite"><span class="page-loading-orbit"></span><div><strong>${esc(titles[pageAtStart]||'Hylex Verse')}</strong><small>Carregando conteúdo do modo ${modeAtStart==='scene'?'Cena':'Card'}...</small></div></div>`;
  try {
    let html = '';
    switch (pageAtStart) {
      case 'dashboard': html = await pageDashboard(); break;
      case 'character': html = await pageCharacter(); break;
      case 'scene-sheets': html = await pageSceneSheets(); break;
      case 'scene-public-profile': html = await pageScenePublicProfile(); break;
      case 'wallet-scene': html = await pageWallet('scene'); break;
      case 'wallet-card': html = await pageWallet('card'); break;
      case 'world': html = await pageWorld(); break;
      case 'inventory': html = await pageInventory(); break;
      case 'crafting': html = await pageCrafting(); break;
      case 'bosses': html = await pageBosses(); break;
      case 'missions': html = await pageMissions(); break;
      case 'pets': html = await pagePets(); break;
      case 'scenes': html = await pageScenes(); break;
      case 'cards': html = await pageCards(); break;
      case 'card-skills': html = await pageCardSkills(); break;
      case 'arcade': html = pageArcade(); break;
      case 'arena': html = await pageArena(); break;
      case 'teams': html = await pageTeams('card'); break;
      case 'organizations': html = await pageTeams('scene'); break;
      case 'events': html = await pageEvents(); break;
      case 'players': html = await pagePlayers(); break;
      case 'player-detail': html = await pagePlayerDetail(); break;
      case 'rules': html = await pageRules(); break;
      case 'audit': html = await pageAudit(); break;
      case 'masters': html = await pageMasters(); break;
      case 'roles': html = await pageRoles(); break;
      case 'profile': html = await pageProfile(); break;
      case 'settings': html = pageSettings(); break;
      default: html = pageDashboard();
    }
    if(sequence!==pageLoadSequence || pageAtStart!==state.page || modeAtStart!==state.mode || target!==$('#page-content')) return;
    target.innerHTML = html;
    target.classList.toggle('has-character-dock', ['character','inventory'].includes(pageAtStart));
    $('#app-layout')?.classList.toggle('show-character-dock', ['character','inventory'].includes(pageAtStart));
    target.classList.toggle('forms-as-actions', ['world','scene-sheets','organizations','wallet-scene','wallet-card','crafting','bosses','missions','pets','scenes','cards','card-skills','teams','events','players'].includes(pageAtStart));
    initPageFormDisclosures(target, pageAtStart);
    initRacePickers(target);
    if(pageAtStart==='world')initWorldMapExplorer(target);else worldExplorerController?.destroy?.();
    refreshCharacterDock();
  } catch (error) {
    let diagnostics='';
    if(state.user?.role==='master'){
      try { const diag=await api('/api/admin/module-diagnostics'); diagnostics=`<div class="module-diagnostic-grid">${diag.modules.map(m=>`<div class="module-diagnostic ${m.ok?'ok':'bad'}"><strong>${esc(m.module)}</strong><span>${m.ok?'OK':'Falha'}</span><small>${esc(m.message||'Consulta executada.')}</small></div>`).join('')}</div>`; } catch {}
    }
    if(sequence!==pageLoadSequence || pageAtStart!==state.page || modeAtStart!==state.mode || target!==$('#page-content')) return;
    target.innerHTML = `<div class="error-panel"><span class="eyebrow">FALHA AO CARREGAR MÓDULO</span><h2>${esc(titles[state.page]||state.page)}</h2><div class="notice">${esc(error.message)}${error.status?` (HTTP ${error.status})`:''}${error.diagnosticId?`<br><strong>Diagnóstico:</strong> ${esc(error.diagnosticId)}`:''}</div>${diagnostics}<div class="inline" style="margin-top:14px"><button class="btn primary" data-retry-page>Recarregar módulo</button><button class="btn ghost" data-nav="dashboard">Voltar ao início</button></div></div>`;
  }
  document.querySelectorAll('[data-nav]').forEach(button => button.classList.toggle('active', button.dataset.nav === state.page || (state.page === 'player-detail' && button.dataset.nav === 'players')));
}

function initPageFormDisclosures(root, page){
  const eligible = new Set(['world','scene-sheets','organizations','wallet-scene','wallet-card','crafting','bosses','missions','pets','scenes','cards','card-skills','teams','events','players']);
  if(!eligible.has(page)) return;
  const labels={
    'world-map-form':'Criar mapa ou submapa','recipe-form':'Cadastrar receita','recipe-unlock-form':'Desbloquear receita','craft-form':'Fabricar item',
    'creature-form':'Cadastrar criatura','mission-form':'Criar missão','pet-form':'Cadastrar pet','pet-ability-form':'Adicionar habilidade ao pet','scene-form':'Criar cena','round-form':'Registrar rodada','world-map-update-form':'Editar mapa','world-region-form':'Adicionar região','world-marker-form':'Adicionar ponto no mapa',
    'harex-bank-form':'Cadastrar banco','harex-credit-form':'Configurar crédito','harex-factor-form':'Ajustar critérios de crédito','harex-approval-form':'Analisar crédito','harex-loan-form':'Solicitar empréstimo','wallet-form':'Registrar movimentação','card-form':'Cadastrar Card','ownership-form':'Adicionar Card à coleção',
    'card-skill-sheet-form':'Cadastrar ficha de habilidade','team-form':'Criar time','event-form':'Criar evento','player-form':'Cadastrar jogador','player-card-add-form':'Adicionar Card ao jogador','player-scene-form':'Cadastrar personagem de Cena','player-card-ability-form':'Adicionar habilidade de Card','player-scene-ability-form':'Adicionar habilidade de Cena','player-card-attribute-form':'Editar atributos do Card','player-scene-attributes-form':'Editar atributos de Cena','player-card-item-form':'Adicionar item ao Card','player-scene-item-form':'Adicionar item de Cena'
  };
  root.querySelectorAll('form[id]').forEach(form=>{
    if(['world-map-form','world-generator-form','world-biome-form'].includes(form.getAttribute('id'))) return;
    if(form.dataset.disclosureReady==='true' || form.closest('.master-tools-content,.list-row,.compact-form')) return;
    const parent=form.parentElement;
    if(!parent) return;
    form.dataset.disclosureReady='true';
    form.hidden=true;
    const formId = form.getAttribute('id') || '';
    const label=labels[formId] || (formId.includes('credit')?'Configurar crédito':formId.includes('loan')?'Solicitar empréstimo':formId.includes('bank')?'Adicionar banco':'Abrir formulário');
    const button=document.createElement('button');
    button.type='button'; button.className='btn primary form-launch-button'; button.textContent=`＋ ${label}`;
    button.setAttribute('aria-expanded','false');
    button.addEventListener('click',()=>{
      const opening=form.hidden;
      form.hidden=!opening;
      button.setAttribute('aria-expanded',String(opening));
      button.textContent=opening?`Fechar formulário`:`＋ ${label}`;
      if(opening) form.scrollIntoView({behavior:'smooth',block:'nearest'});
    });
    parent.insertBefore(button,form);
  });
  root.querySelectorAll('details.world-editor[open]').forEach(el=>el.open=false);
}

async function pageDashboard() {
  const d = await api('/api/dashboard');
  const c = d.counts;
  const admin=state.user?.role==='master';
  return `${pageHeader('CENTRAL DO UNIVERSO','Bem-vindo ao Hylex Verse','Acesse cada área pela sua finalidade. Fichas, Cards, Mundo e Administração têm espaços próprios e continuam conectados quando necessário.')}
    <div class="grid stats">
      ${stat('Participantes ativos',c.players,'Comunidade')}${stat('Personagens de Cena',c.sceneCharacters,'RPG de Fichas')}${stat('Cenas em andamento',c.activeScenes,'Campanha')}${stat('Cards disponíveis',c.cards,'RPG de Cards')}
    </div>
    <div class="workspace-launcher-grid" aria-label="Áreas principais do Hylex Verse">
      <section class="workspace-launcher workspace-launcher-scene">
        <div class="workspace-launcher-heading"><span class="workspace-launcher-icon">${icon('sceneMode',23)}</span><span class="eyebrow">MODO NARRATIVO</span></div>
        <h2>RPG de Fichas</h2><p>Personagens, fichas, inventários e tudo que sustenta as cenas e a evolução narrativa.</p>
        <div class="workspace-launcher-actions"><button data-nav="character">${icon('character',16)} Personagens e fichas</button><button data-nav="scene-sheets">${icon('clipboard',16)} Biblioteca de fichas</button><button data-nav="inventory">${icon('inventory',16)} Inventários</button><button data-nav="scenes">${icon('scenes',16)} Cenas e rodadas</button></div>
      </section>
      <section class="workspace-launcher workspace-launcher-card">
        <div class="workspace-launcher-heading"><span class="workspace-launcher-icon">${icon('cardMode',23)}</span><span class="eyebrow">COLEÇÃO E PRODUÇÃO</span></div>
        <h2>RPG de Cards</h2><p>Catálogo, Cards dos jogadores, fichas de habilidades, árvores e atividades da modalidade.</p>
        <div class="workspace-launcher-actions"><button data-nav="cards">${icon('cards',16)} Cards e coleção</button><button data-nav="card-skills">${icon('zap',16)} Fichas de habilidades</button><button data-nav="teams">${icon('teams',16)} Times e equipes</button><button data-nav="arena">${icon('arena',16)} Arena semanal</button></div>
      </section>
      <section class="workspace-launcher workspace-launcher-world">
        <div class="workspace-launcher-heading"><span class="workspace-launcher-icon">${icon('world',23)}</span><span class="eyebrow">EXPLORAÇÃO E CARTOGRAFIA</span></div>
        <h2>Mundo e Mapas</h2><p>Abra o atlas, consulte os mapas existentes e acompanhe regiões e pontos de interesse.</p>
        <div class="workspace-launcher-actions"><button data-nav="world">${icon('world',16)} Abrir atlas e mapas</button></div>
      </section>
      ${admin?`<section class="workspace-launcher workspace-launcher-admin"><div class="workspace-launcher-heading"><span class="workspace-launcher-icon">${icon('shield',23)}</span><span class="eyebrow">ACESSO RESTRITO AO MESTRE</span></div><h2>Administração</h2><p>Gerencie cargos, permissões e acompanhe alterações administrativas feitas na plataforma.</p><div class="workspace-launcher-actions"><button data-nav="masters">${icon('shield',16)} Mestres e acesso</button><button data-nav="roles">${icon('roles',16)} Cargos e permissões</button><button data-nav="audit">${icon('audit',16)} Auditoria</button><button data-nav="players">${icon('players',16)} Participantes e contas</button></div></section>`:''}
    </div>
    <div class="workspace-utility-row">
      <section class="panel"><div class="panel-head"><h2>Comunidade e suporte</h2><span class="badge">${c.upcomingEvents} eventos</span></div><div class="workspace-utility-actions">${admin?'':`<button class="btn secondary" data-nav="players">${icon('players',15)} Encontrar jogadores</button>`}<button class="btn secondary" data-nav="rules">${icon('rules',15)} Regras e instruções</button><button class="btn ghost" data-nav="events">${icon('events',15)} Eventos</button></div></section>
      <section class="panel"><div class="panel-head"><h2>Preferências pessoais</h2></div><p class="muted">Ajuste o tema, as cores e a aparência da sua interface.</p><button class="btn secondary" data-nav="settings">${icon('settings',15)} Configurações</button></section>
    </div>
    <div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Atividade administrativa recente</h2><span class="badge">${d.recent.length} registros</span></div>${d.recent.length?`<div class="list">${d.recent.map(a=>`<div class="list-row"><span class="row-main"><strong>${esc(a.action.replaceAll('_',' '))}</strong><small>${esc(a.actor || 'Sistema')} • ${esc(a.target_type)} • ${fmtDate(a.created_at)}</small></span></div>`).join('')}</div>`:empty('Nenhuma atividade registrada ainda.')}</div>`;
}

function stat(label,value,foot){return `<div class="stat"><div class="stat-label">${esc(label)}</div><div class="stat-value">${fmtMoney(value)}</div><div class="stat-foot">${esc(foot)}</div></div>`;}

async function pageCharacter() {
  const [d, abilityData, inventoryData, subraceData, petsData] = await Promise.all([
    api('/api/characters'), api('/api/character-abilities'), api('/api/inventory'), api('/api/race-subraces'), api('/api/pets')
  ]);
  state.characters=d.characters||[];
  state.characterAbilities=abilityData.abilities||[];
  state.inventoryItems=inventoryData.items||[];
  state.raceSubraces=subraceData.subraces||[];
  const master=state.user.role==='master';
  const players=master?await api('/api/admin/players'):null;
  const availableOwners=master?players.players.filter(p=>!state.characters.some(c=>c.user_id===p.id)):[];
  const canCreate=master?availableOwners.length>0:!state.characters.some(c=>c.user_id===state.user.id);
  const attributeOptions=[{value:'hp',label:'HP atual'},{value:'hp_max',label:'HP máximo'},{value:'strength',label:'Força'},{value:'physical_resistance',label:'Resistência física'},{value:'vigor',label:'Vigor'},{value:'intelligence',label:'Inteligência'},{value:'perception',label:'Percepção'},{value:'hunger',label:'Fome'},{value:'thirst',label:'Sede'},{value:'sleep',label:'Sono'}];
  const cards=state.characters.map(ch=>{
    const abilities=state.characterAbilities.filter(a=>a.character_id===ch.id);
    const items=state.inventoryItems.filter(i=>i.character_id===ch.id);
    const pets=(petsData.pets||[]).filter(p=>p.character_id===ch.id||p.character_name===ch.name);
    const ownerProfile=`<details class="profile-settings-details"><summary>${icon('shield',15)} Configurar privacidade do perfil</summary>
      <form id="scene-profile-settings-form" class="form-grid compact-form" enctype="multipart/form-data"><input type="hidden" name="character_id" value="${esc(ch.id)}"><input type="hidden" name="owner_user_id" value="${esc(ch.user_id)}">
      ${imageUploadField('Foto principal','profile_image','scene-profile',ch.image_url||'')}
      ${imageUploadField('Capa do personagem','scene_cover_image','scene-cover',ch.cover_image_url||'','cover_image_url')}
      ${field('Idade aproximada','approximate_age','text',ch.approximate_age||'','maxlength="60" placeholder="Ex.: jovem adulto"')}
      ${field('Fama / reputação conhecida','fame','text',ch.fame||'','maxlength="500"')}
      ${field('Estilo de luta preferido','preferred_fighting_style','text',ch.preferred_fighting_style||'','maxlength="300"')}
      <div class="full">${textarea('Aparência','appearance',ch.appearance||'','maxlength="1200"')}${textarea('História / descrição','backstory',ch.backstory||'','maxlength="5000"')}</div>
      ${selectField('Visibilidade do perfil','profile_visibility',[{value:'private',label:'Reservado — o mundo descobre aos poucos'},{value:'public',label:'Público — mostrar as informações autorizadas'}],ch.profile_visibility||'private')}
      ${selectField('Visibilidade do inventário','inventory_visibility',[{value:'hidden',label:'Oculto'},{value:'selected',label:'Mostrar apenas itens escolhidos'},{value:'all',label:'Mostrar todos os itens'}],ch.inventory_visibility||'hidden')}
      <div class="full profile-privacy-checks"><label><input type="checkbox" name="show_attributes_public" ${ch.show_attributes_public?'checked':''}> Mostrar atributos quando o perfil for público</label><label><input type="checkbox" name="show_abilities_public" ${ch.show_abilities_public?'checked':''}> Mostrar habilidades públicas</label><label><input type="checkbox" name="show_pets_public" ${ch.show_pets_public?'checked':''}> Mostrar pets públicos</label></div>
      <div class="full"><button class="btn secondary">Salvar privacidade e informações</button></div></form>
      <p class="hint">Em um perfil reservado, o mundo descobre informações em etapas. O Mestre continua tendo acesso completo às informações.</p></details>`;
    return `<article class="scene-character-card">
      <button class="scene-character-visual" type="button" data-open-scene-profile="${esc(ch.id)}" aria-label="Abrir perfil de ${esc(ch.name)}" style="${ch.image_url?`background-image:url('${esc(ch.image_url)}')`:''}">
        <span class="scene-character-status ${String(ch.state||'Ativo').toLowerCase()==='ativo'?'is-active':''}">${esc(ch.state||'Ativo')}</span>
        <span class="scene-character-caption"><span class="eyebrow">${esc(ch.player_name||state.user.display_name)}</span><strong>${esc(ch.name)}</strong><span class="scene-character-meta">${esc(ch.race||'Raça não definida')} · ${esc(ch.sub_race||'Sub-raça não definida')} · ${esc(ch.race_type||'Puro')} · ${esc(ch.power_category||'F-')} · ${esc(ch.character_class||'Classe ainda não definida')}</span></span>
        ${!ch.image_url?`<span class="scene-character-no-image">${icon('character',48)}<small>Imagem não cadastrada</small></span>`:''}
      </button>
      <div class="scene-character-card-tools">
        <div class="character-summary-badges"><span>${icon('wand',13)} ${abilities.length}</span><span>${icon('paw',13)} ${pets.length}</span><span>${icon('inventory',13)} ${items.length}</span></div>
        <div class="scene-character-quick-actions"><button class="btn primary small" data-open-scene-profile="${esc(ch.id)}">${icon('profile',14)} Perfil</button><button class="btn ghost small" data-copy-character="${esc(ch.id)}" aria-label="Copiar ficha e inventário" title="Copiar FP + Inventário">${icon('clipboard',14)}</button><button class="btn ghost small" data-inventory-character="${esc(ch.id)}" aria-label="Ver inventário" title="Ver inventário">${icon('inventory',14)}</button></div>
      </div>
      <details class="scene-character-details"><summary>Ficha rápida e configurações</summary><div class="grid three character-stat-grid">${miniStat('HP',ch.hp)}${miniStat('FOR',ch.strength)}${miniStat('RES',ch.physical_resistance)}${miniStat('VIG',ch.vigor)}${miniStat('INT',ch.intelligence)}${miniStat('PER',ch.perception)}</div>${ownerProfile}${master?`<details class="master-character-tools"><summary>${icon('wand',15)} Ferramentas do Mestre</summary><div class="master-tools-content"><form class="quick-adjust-form form-grid" data-character-adjust="${esc(ch.id)}">${selectField('Atributo','field',attributeOptions)}${field('Pontos (+/-)','delta','number','1','step="1" required')}<div class="full"><button class="btn secondary small">Aplicar ajuste</button></div></form><div class="divider"></div><form class="ability-form form-grid" data-character-ability="${esc(ch.id)}"><input type="hidden" name="character_id" value="${esc(ch.id)}">${field('Nome da habilidade','name','text','','required')}${field('Categoria','category','text','Habilidade')}<div class="full">${textarea('Descrição / funcionamento','description')}</div><div class="full"><button class="btn primary small">Adicionar habilidade de Cena</button></div></form></div></details>`:''}</details>
    </article>`;
  }).join('');

  const createForm=state.showSceneCreateForm&&canCreate?`<section class="panel character-creation-panel scene-action-panel"><div class="panel-head"><div><span class="eyebrow">NOVO REGISTRO</span><h2>Cadastrar personagem de Cena</h2></div><button class="btn ghost small" type="button" data-toggle-scene-create>Fechar</button></div>
    <form id="scene-character-form" class="form-grid" enctype="multipart/form-data">${master?selectField('Conta do jogador','user_id',availableOwners.map(p=>({value:p.id,label:`${p.display_name} (@${p.username})${p.id===state.user.id?' · você':''}`})),availableOwners.some(p=>p.id===state.user.id)?state.user.id:(availableOwners[0]?.id||'')):''}${field('Nome do personagem','name','text','','required maxlength="100"')}${racePickerMarkup('Humano',{},state.raceSubraces)}${imageUploadField('Imagem principal do personagem','scene_profile_image','scene-profile')}<div class="full">${textarea('História / descrição inicial','backstory','','maxlength="5000" placeholder="Conte um pouco sobre a origem do personagem..."')}</div>${master?field('Classe inicial (definida pelo Mestre)','character_class','text','','maxlength="80"'):''}<div class="full"><div class="notice blue">A classificação começa sempre em F-. A classe será definida pelo Mestre durante a jornada. Atributos, habilidades e poderes não são concedidos automaticamente pela escolha da raça.</div></div><div class="full inline"><button class="btn primary" type="submit">Criar personagem</button><button class="btn ghost" type="button" data-toggle-scene-create>Cancelar</button></div></form>
    ${!state.mediaConfigured?'<p class="hint">O envio de fotos depende do binding R2 MEDIA. Você poderá concluir a ficha sem foto e adicioná-la depois.</p>':''}</section>`:'';

  const adminTools=master?`<section class="scene-admin-actions"><div class="scene-admin-action-bar"><div><span class="eyebrow">FERRAMENTAS ADMINISTRATIVAS</span><strong>Cadastros auxiliares de Cena</strong></div><div class="inline"><button class="btn secondary small" type="button" data-toggle-subrace-form>${icon('layers',14)} Nova sub-raça</button><button class="btn ghost small" type="button" data-toggle-secret-form>${icon('shield',14)} Observação especial</button></div></div>
    ${state.showSubraceForm?`<div class="panel scene-action-panel"><div class="panel-head"><h2>Adicionar sub-raça ao catálogo</h2><button class="btn ghost small" type="button" data-toggle-subrace-form>Fechar</button></div><form id="race-subrace-form" class="form-grid" enctype="multipart/form-data">${selectField('Raça principal','race',RACE_OPTIONS.map(r=>({value:r.value,label:r.title})))}${field('Nome da sub-raça','name','text','','required maxlength="100"')}${field('Ordem de exibição','sort_order','number','10','min="0"')}${imageUploadField('Imagem representativa','subrace_image','race-subrace')}<div class="full">${textarea('Descrição da linhagem','description','','maxlength="1500"')}</div><div class="full"><button class="btn secondary">Salvar sub-raça</button></div></form></div>`:''}
    ${state.showSecretForm?`<div class="panel scene-action-panel"><div class="panel-head"><h2>Registrar observação confidencial</h2><button class="btn ghost small" type="button" data-toggle-secret-form>Fechar</button></div><form id="secret-form" class="form-grid">${selectField('Personagem','character_id',state.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name}`})))}${selectField('Atributo observado','attribute_key',[{value:'vitalidade',label:'Vitalidade'},{value:'resistencia_a_dor',label:'Resistência à dor'},{value:'ossos_reforcados',label:'Ossos reforçados'},{value:'controle_de_si',label:'Controle de si'},{value:'instinto',label:'Instinto'},{value:'precisao',label:'Precisão'}])}<div class="full">${textarea('Observação confidencial','observation','','required')}</div><div class="full"><button class="btn secondary">Registrar observação</button></div></form></div>`:''}
  </section>`:'';

  return `${pageHeader('MODO CENA','Personagens e fichas de Cena','Consulte os personagens cadastrados. As fichas, habilidades, atributos e inventários deste modo são independentes dos dados do Modo Card.')}
    <section class="panel scene-character-directory-head"><div><span class="eyebrow">REGISTRO DO UNIVERSO</span><h2>Personagens cadastrados <span class="badge">${state.characters.length}</span></h2><p class="hint">Cada personagem possui sua própria ficha narrativa, atributos, habilidades de Cena e inventário.</p></div><div class="inline">${canCreate?`<button class="btn primary" type="button" data-toggle-scene-create>${icon('plus',15)} Cadastrar personagem</button>`:''}</div></section>
    ${createForm}
    <div class="scene-character-grid">${cards||`<div class="empty scene-character-empty"><div class="private-emblem">${icon('character',30)}</div><strong>Nenhum personagem de Cena cadastrado</strong><p>Os personagens aparecerão aqui depois do cadastro. O formulário fica recolhido até você solicitar.</p>${canCreate?'<button class="btn primary" type="button" data-toggle-scene-create>Cadastrar primeiro personagem</button>':''}</div>`}</div>
    ${master?adminTools:''}`;
}

async function pageScenePublicProfile(){
  if(!state.sceneProfileId)return empty('Selecione um personagem para visualizar o perfil.');
  const data=await api(`/api/scene-characters/profile?id=${encodeURIComponent(state.sceneProfileId)}`);
  const c=data.character;
  if(data.access==='hidden')return `${pageHeader('PERFIL DE PERSONAGEM','Identidade reservada','Nem todas as histórias se tornam conhecidas imediatamente.')}
    <div class="scene-private-card"><div class="private-emblem">${icon('shield',42)}</div><span class="eyebrow">INFORMAÇÕES NÃO REVELADAS</span><h2>Este personagem mantém sua identidade reservada.</h2><p>${esc(data.message||'O mundo ainda não conhece detalhes sobre esta existência.')}</p><blockquote>${esc(data.rumorText||'Tome cuidado com o inesperado.')}</blockquote><button class="btn ghost" data-nav="players">Voltar para jogadores</button></div>`;
  const rumor=data.access==='rumor';
  const image=c.image_url?`<img class="scene-profile-hero-image" src="${esc(c.image_url)}" alt="${esc(c.name||'Personagem')}" onerror="this.style.display='none'">`:`<div class="scene-profile-hero-image scene-art-placeholder">${icon('character',58)}</div>`;
  const sceneCover=!rumor&&c.cover_image_url?`<div class="scene-profile-cover" style="background-image:linear-gradient(90deg,rgba(7,10,18,.88),rgba(7,10,18,.25)),url('${esc(c.cover_image_url)}')"></div>`:'';
  const tabs=`<div class="scene-profile-tabs"><button class="${state.sceneProfileTab==='profile'?'active':''}" data-scene-profile-tab="profile">${icon('profile',15)} Perfil</button><button class="${state.sceneProfileTab==='inventory'?'active':''}" data-scene-profile-tab="inventory">${icon('inventory',15)} Inventário</button></div>`;
  const details=rumor?`<div class="scene-rumor-banner">${icon('eye',16)} ${esc(data.rumorText||'O mundo conhece alguns fragmentos desta história.')}</div><div class="scene-profile-facts">${[['Idade aproximada',c.approximate_age],['Aparência',c.appearance],['Raça',c.race],['Sub-raça',c.sub_race],['Fama',c.fame],['Estilo de luta',c.preferred_fighting_style]].filter(x=>x[1]).map(([k,v])=>`<div><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('')}</div>`:`<div class="scene-profile-facts">${[['Raça',c.race],['Sub-raça',c.sub_race],['Tipo',c.race_type],['Categoria',c.power_category],['Classe',c.character_class||'Ainda não definida'],['Idade aproximada',c.approximate_age||'Não informada'],['Fama',c.fame||'Desconhecida'],['Estilo de luta',c.preferred_fighting_style||'Não identificado']].map(([k,v])=>`<div><small>${esc(k)}</small><strong>${esc(v||'—')}</strong></div>`).join('')}</div>`;
  let body='';
  if(state.sceneProfileTab==='inventory'){
    if(data.inventoryHidden){body=`<div class="scene-private-card inventory-private"><div class="private-emblem">${icon('lock',36)}</div><h3>Inventário reservado</h3><p>O personagem não permite que seus pertences sejam vistos.</p><blockquote>${esc(data.inventoryMessage||'É bom ter cautela com o que ele esconde.')}</blockquote></div>`;}
    else {
      const items=data.inventory||[];
      const chosen=items.find(i=>i.id===state.sceneItemDetailsId);
      body=`<div class="scene-item-grid">${items.length?items.map(i=>`<article class="scene-public-item-wrap"><button class="scene-item-card" data-scene-item-details="${esc(i.id)}"><div class="scene-item-art">${i.image_url?`<img src="${esc(i.image_url)}" alt="${esc(i.item_name)}" loading="lazy">`:icon('inventory',26)}</div><strong>${esc(i.item_name)}</strong><span>${esc(i.category||'Item')} · ×${i.quantity}</span></button>${data.access==='full'&&c.inventory_visibility==='selected'?`<button class="btn ghost small item-visibility-control" data-item-visibility="${esc(i.id)}" data-public="${i.is_public?'true':'false'}">${i.is_public?'Visível no perfil':'Oculto no perfil'}</button>`:''}</article>`).join(''):empty('Nenhum item está visível neste perfil.')}</div>
      ${chosen?`<div class="panel item-detail-panel"><div class="panel-head"><h3>${esc(chosen.item_name)}</h3><button class="btn ghost small" data-close-scene-item>Fechar</button></div>${chosen.image_url?`<img class="item-detail-image" src="${esc(chosen.image_url)}" alt="${esc(chosen.item_name)}">`:''}<p>${esc(chosen.description||'Sem descrição.')}</p><div class="scene-profile-facts"><div><small>Quantidade</small><strong>${chosen.quantity}</strong></div><div><small>Categoria</small><strong>${esc(chosen.category)}</strong></div><div><small>Raridade</small><strong>${esc(chosen.rarity||'Não definida')}</strong></div></div><p><strong>Efeitos:</strong> ${esc(chosen.effects_text||'Não informado')}</p><p><strong>Restrições:</strong> ${esc(chosen.restrictions_text||'Não informado')}</p></div>`:''}`;
    }
  } else {
    body=`${details}${data.attributes?.length?`<div class="scene-profile-section"><div class="panel-head"><h3>${icon('dashboard',16)} Atributos</h3><span class="badge">${rumor?'Não revelados':'Ficha'}</span></div><div class="grid three">${data.attributes.map(a=>miniStat(({hp:'HP',hp_max:'HP Máximo',strength:'Força',physical_resistance:'Resistência',vigor:'Vigor',intelligence:'Inteligência',perception:'Percepção'})[a.name]||a.name,a.value)).join('')}</div></div>`:''}
    ${data.abilities?.length?`<div class="scene-profile-section"><div class="panel-head"><h3>${icon('wand',16)} Habilidades</h3><span class="badge">${data.abilities.length}</span></div><div class="profile-ability-grid">${data.abilities.map(a=>`<article class="profile-ability-card"><div class="inline" style="justify-content:space-between"><strong>${esc(a.name)}</strong>${data.access==='full'?`<button class="btn ghost small" data-ability-visibility="${esc(a.id)}" data-public="${a.is_public?'true':'false'}">${a.is_public?'Pública':'Oculta'}</button>`:''}</div><small>${esc(a.category||'Habilidade')}</small><p>${esc(a.description||'Sem descrição.')}</p></article>`).join('')}</div></div>`:''}
    ${data.pets?.length?`<div class="scene-profile-section"><div class="panel-head"><h3>${icon('pets',16)} Pets e companheiros</h3><span class="badge">${data.pets.length}</span></div><div class="profile-pet-grid">${data.pets.map(p=>`<article class="profile-pet-card">${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}">`:''}<div><div class="inline" style="justify-content:space-between"><strong>${esc(p.name)}</strong>${data.access==='full'?`<button class="btn ghost small" data-pet-visibility="${esc(p.id)}" data-character-id="${esc(c.id)}" data-public="${p.is_public?'true':'false'}">${p.is_public?'Público':'Oculto'}</button>`:''}</div><small>${esc(p.species||'Espécie não informada')}</small><p>${esc(p.description||'')}</p>${p.abilities?.length?`<details><summary>Habilidades (${p.abilities.length})</summary>${p.abilities.map(a=>`<p><b>${esc(a.name)}</b> — ${esc(a.description||'')}</p>`).join('')}</details>`:''}</div></article>`).join('')}</div></div>`:''}
    ${c.backstory?`<div class="scene-profile-section"><h3>História</h3><p class="profile-story">${esc(c.backstory)}</p></div>`:''}`;
  }
  const profileOwnerActions=data.access==='full'?`<div class="scene-profile-owner-note"><span>${icon('shield',15)} Você está vendo a ficha completa como proprietário ou Mestre.</span><button class="btn ghost small" data-nav="character">Editar ficha e privacidade</button></div>`:'';
  const visibleInventory=data.inventory||[];
  const inventoryRail=data.inventoryHidden
    ? `<div class="scene-inventory-locked">${icon('lock',25)}<strong>Inventário reservado</strong><span>O proprietário não liberou a visualização dos pertences.</span></div>`
    : visibleInventory.length
      ? `<div class="scene-inventory-grid">${visibleInventory.slice(0,12).map(item=>`<button type="button" class="scene-inventory-mini" data-scene-profile-tab="inventory" title="Ver ${esc(item.item_name)}"><span>${item.image_url?`<img src="${esc(item.image_url)}" alt="" loading="lazy">`:icon('inventory',22)}</span><strong>${esc(item.item_name)}</strong><small>× ${item.quantity}</small></button>`).join('')}</div><button class="scene-inventory-view-all" data-scene-profile-tab="inventory">Ver inventário completo <span>→</span></button>`
      : `<div class="scene-inventory-locked">${icon('inventory',24)}<strong>Nenhum item visível</strong><span>Não há itens liberados neste perfil.</span></div>`;
  const attrMap=Object.fromEntries((data.attributes||[]).map(a=>[a.name,Number(a.value)]));
  const hpBar=Number.isFinite(attrMap.hp)&&Number.isFinite(attrMap.hp_max)&&attrMap.hp_max>0?`<div class="scene-profile-vital"><span>${icon('heart',17)} HP</span><div><i style="width:${Math.max(0,Math.min(100,attrMap.hp/attrMap.hp_max*100))}%"></i></div><strong>${attrMap.hp} / ${attrMap.hp_max}</strong></div>`:'';
  const vigorBar=Number.isFinite(attrMap.vigor)?`<div class="scene-profile-vital vigor"><span>${icon('zap',17)} Vigor</span><strong>${attrMap.vigor}</strong></div>`:'';
  return `<div class="scene-profile-layout"><div class="scene-profile-shell"><div class="scene-profile-hero">${sceneCover}${image}<div class="scene-profile-hero-content"><span class="eyebrow">${rumor?'RUMORES E REGISTROS':'PERFIL DE PERSONAGEM'}</span><h2>${esc(c.name||'Identidade não confirmada')}</h2><p>${[c.race,c.sub_race,c.race_type,c.power_category].filter(Boolean).map(esc).join(' · ')}</p>${!rumor&&c.character_class?`<span class="badge gold">${esc(c.character_class)}</span>`:''}<div class="scene-profile-vitals">${hpBar}${vigorBar}</div></div></div>
    ${tabs}<div class="scene-profile-content">${profileOwnerActions}${body}</div></div><aside class="scene-profile-aside"><div class="scene-inventory-panel panel"><div class="panel-head"><div><span class="eyebrow">PERTENCES</span><h3>${icon('inventory',16)} Inventário</h3></div><span class="badge">${data.inventoryHidden?'Privado':visibleInventory.length+' visíveis'}</span></div>${inventoryRail}</div><div class="scene-aside-note panel"><span>${icon('eye',17)}</span><div><strong>Informações do perfil</strong><p>${data.access==='full'?'Você tem acesso completo a esta ficha.':'O conteúdo exibido respeita as permissões de visibilidade definidas pelo proprietário.'}</p></div></div></aside></div>`;
}

function miniStat(label,value){return `<div style="padding:9px;background:#0c1421;border-radius:10px"><div class="muted" style="font-size:9px">${label}</div><strong style="font:600 15px Orbitron">${value ?? '—'}</strong></div>`;}

const WORLD_BIOME_OPTIONS=[
  {value:'tropical-forest',label:'Floresta tropical'},{value:'temperate-forest',label:'Floresta temperada'},{value:'boreal-taiga',label:'Taiga boreal'},{value:'grassland',label:'Pradaria'},{value:'savanna',label:'Savana'},{value:'arid-desert',label:'Deserto árido'},{value:'wetlands',label:'Terras alagadas'},{value:'alpine-mountains',label:'Montanhas alpinas'},{value:'tundra',label:'Tundra'},{value:'coastal-biome',label:'Litoral biodiverso'},{value:'volcanic-caldera',label:'Caldeira vulcânica'},{value:'glacial-fields',label:'Campos glaciais'},{value:'colossal-grove',label:'Bosque colossal'},{value:'giant-homeland',label:'Terras dos Gigantes'},{value:'miniature-garden',label:'Jardim microscópico'},{value:'floating-isles',label:'Ilhas flutuantes'},{value:'crystal-fields',label:'Campos de cristal'},{value:'enchanted-forest',label:'Floresta encantada'},{value:'spirit-marsh',label:'Brejo espiritual'},{value:'arcane-wastes',label:'Ermos arcanos'},{value:'temporal-rift',label:'Fenda temporal'},{value:'gravity-anomaly',label:'Zona de gravidade anômala'},{value:'phoenix-sanctuary',label:'Santuário da Fênix'},{value:'colossal-fungal-forest',label:'Floresta fúngica colossal'},{value:'abyssal-chasm',label:'Fossa abissal'},{value:'subterranean-runic-domain',label:'Domínio rúnico subterrâneo (secreto)'}
];
const WORLD_BIOME_FAMILY_LABELS={natural:'Natural',extreme:'Extremo',fantastic:'Fantástico',mystical:'Místico',supernatural:'Sobrenatural',anomalous:'Anômalo',habitat:'Habitat especial',legendary:'Lendário',unknown:'Não identificado'};
function worldMapMeta(map){try{return JSON.parse(map?.region_data_json||'{}')||{};}catch{return {};}}
function fallbackWorldPolygon(index){
  const col=index%3,row=Math.floor(index/3),x=.08+col*.31,y=.1+row*.32;
  return [{x,y:y+.04},{x:x+.17,y:y},{x:x+.23,y:y+.12},{x:x+.16,y:y+.23},{x:x+.02,y:y+.19}];
}
function worldPolygonPoints(points){return Array.isArray(points)?points.filter(p=>Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))).map(p=>`${Number(p.x)*1000},${Number(p.y)*560}`).join(' '):'';}
function worldParsePolygon(value){try{const p=typeof value==='string'?JSON.parse(value||'[]'):value;return Array.isArray(p)?p:[];}catch{return [];}}
// Normalize Hylex point rings and GeoJSON polygon rings before they reach D3.
// This also safely rejects malformed/legacy values instead of throwing poly.map errors.
function worldMapNormalizePolygon(value){
  let input=value;
  if(typeof input==='string'){try{input=JSON.parse(input);}catch{return [];}}
  if(input?.type==='Feature')input=input.geometry;
  if(input?.type==='Polygon')input=input.coordinates?.[0];
  else if(input?.type==='MultiPolygon')input=input.coordinates?.[0]?.[0];
  else if(input&&!Array.isArray(input))input=input.polygon??input.points??input.coordinates??input.boundary??[];
  if(!Array.isArray(input))return [];
  if(input.length&&Array.isArray(input[0])){
    const first=input[0];
    if(first.length&& (Array.isArray(first[0]) || (first[0]&&typeof first[0]==='object')))input=first;
  }
  const points=[];
  for(const point of input){
    let x,y;
    if(Array.isArray(point)){x=Number(point[0]);y=Number(point[1]);}
    else if(point&&typeof point==='object'){x=Number(point.x??point.longitude??point.lng??point.lon);y=Number(point.y??point.latitude??point.lat);}
    if(!Number.isFinite(x)||!Number.isFinite(y))continue;
    if((x<0||x>1||y<0||y>1)&&x>=-180&&x<=180&&y>=-90&&y<=90){const n=worldGeoContract.geoToNormalized(x,y);x=n.x;y=n.y;}
    else { x=((x%1)+1)%1; }
    if(y<0||y>1)continue;
    points.push({x,y});
  }
  try{return worldGeoContract.normalizedRing(points);}catch{return [];}
}
function worldMapNormalizePolygonCollection(values){
  if(!Array.isArray(values)||!values.length)return [];
  const first=values[0];
  const isRingPoint=Array.isArray(first)?first.length>=2&&Number.isFinite(Number(first[0]))&&Number.isFinite(Number(first[1])):!!(first&&typeof first==='object'&&('x'in first||'longitude'in first||'lng'in first||'lon'in first));
  if(isRingPoint){const ring=worldMapNormalizePolygon(values);return ring.length?[ring]:[];}
  return values.map(worldMapNormalizePolygon).filter(poly=>poly.length>=3);
}
function worldBiomeSvgMarkup(biomes=[]){return (biomes||[]).map(b=>{const pts=worldParsePolygon(b.polygon_json);if(pts.length<3)return '';const secret=['hidden','secret'].includes(b.visibility);return `<g class="world-biome-shape ${secret?'is-secret':''}"><polygon points="${worldPolygonPoints(pts)}" fill="${esc(b.color||'#5b8065')}" fill-opacity="${secret?'.28':'.48'}" stroke="${secret?'#d6a0d7':'#e9f3dc'}" stroke-opacity=".9" stroke-width="2" stroke-dasharray="${secret?'7 5':'3 4'}" stroke-linejoin="round"><title>${esc(b.name||'Bioma')}</title></polygon></g>`;}).join('');}
function worldSeedNumber(value){let h=2166136261;for(const c of String(value||'hylex')){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function worldPointInside(point,poly){try{return worldGeoContract.pointInNormalizedRing(point,poly);}catch{return false;}}
function worldCartographyMarkup(boundaries,seed='hylex'){
  if(!Array.isArray(boundaries)||!boundaries.length)return '';
  boundaries=boundaries.filter(poly=>Array.isArray(poly)&&poly.length>=3);if(!boundaries.length)return '';
  let state=worldSeedNumber(seed);const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const id=`carto-${worldSeedNumber(seed).toString(36)}`;
  const inside=[];let tries=0;while(inside.length<76&&tries<1800){tries++;const pt={x:.04+rand()*.92,y:.04+rand()*.92};if(boundaries.some(poly=>worldPointInside(pt,poly)))inside.push(pt);}
  const mountains=inside.slice(0,30).map((p,i)=>{const x=p.x*1000,y=p.y*560,s=7+rand()*8;return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s/12).toFixed(2)})" opacity="${(.48+rand()*.28).toFixed(2)}"><path d="M-15 10L-3 -12L5 1L12 -8L22 10Z" fill="#8d8065" stroke="#655b49" stroke-width="1.5"/><path d="M-7 -5L-3 -12L1 -4L-2 -5L-4 -1Z M9 -3L12 -8L16 -2L12 -4Z" fill="#f3ead3" stroke="none"/><path d="M-18 12Q0 8 24 12" fill="none" stroke="#786c54" stroke-width="1"/></g>`;}).join('');
  const forests=inside.slice(30,64).map(p=>{const x=p.x*1000,y=p.y*560,s=4+rand()*3;return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" opacity=".68"><path d="M0 ${-s*2}L${-s} ${s*.2}H${-s*.35}L${-s*.8} ${s*1.4}H${s*.8}L${s*.35} ${s*.2}H${s}Z" fill="#58765a" stroke="#3d5d48" stroke-width="1"/><path d="M0 ${s*1.2}V${s*2}" stroke="#66553d" stroke-width="1.5"/></g>`;}).join('');
  const rivers=inside.slice(0,5).map((p,i)=>{const x=p.x*1000,y=p.y*560,dx=(rand()-.5)*100,dy=55+rand()*90;return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} C${(x+dx).toFixed(1)} ${(y+dy*.25).toFixed(1)} ${(x-dx*.6).toFixed(1)} ${(y+dy*.7).toFixed(1)} ${(x+dx*.25).toFixed(1)} ${(y+dy).toFixed(1)}" fill="none" stroke="#6f9b9b" stroke-opacity=".68" stroke-width="2.1" stroke-linecap="round"/><path d="M${x.toFixed(1)} ${y.toFixed(1)} C${(x+dx).toFixed(1)} ${(y+dy*.25).toFixed(1)} ${(x-dx*.6).toFixed(1)} ${(y+dy*.7).toFixed(1)} ${(x+dx*.25).toFixed(1)} ${(y+dy).toFixed(1)}" fill="none" stroke="#d5e2d0" stroke-opacity=".55" stroke-width=".7" stroke-linecap="round"/>`;}).join('');
  const contours=Array.from({length:12},(_,i)=>{const x=80+i*74,y=90+(i%3)*38,rx=90+(i%4)*18,ry=38+(i%5)*9;return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="#8d886e" stroke-opacity=".25" stroke-width="1.4" stroke-dasharray="2 5"/>`;}).join('');
  const boundaryPoints=boundaries.map(poly=>`<polygon points="${worldPolygonPoints(poly)}"/>`).join('');
  return `<defs><clipPath id="${id}-clip">${boundaryPoints}</clipPath><filter id="${id}-grain"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" seed="${worldSeedNumber(seed)%997}"/><feColorMatrix values=".35 0 0 0 .5 .35 0 0 0 .43 .3 0 0 0 .3 0 0 0 .12 0"/></filter><pattern id="${id}-paper" width="120" height="120" patternUnits="userSpaceOnUse"><rect width="120" height="120" fill="#d7c69e"/><path d="M0 18Q30 8 60 18T120 18M0 78Q30 68 60 78T120 78" fill="none" stroke="#9e8d69" stroke-opacity=".12" stroke-width="1"/><circle cx="20" cy="42" r="1" fill="#8d7957" opacity=".22"/><circle cx="91" cy="98" r="1.2" fill="#8d7957" opacity=".2"/></pattern></defs><rect width="1000" height="560" fill="#263f4b"/><rect width="1000" height="560" fill="#142a36" opacity=".72"/><g clip-path="url(#${id}-clip)"><rect width="1000" height="560" fill="url(#${id}-paper)"/><rect width="1000" height="560" filter="url(#${id}-grain)" opacity=".24"/>${contours}${rivers}${mountains}${forests}</g>${boundaries.map(poly=>`<polygon points="${worldPolygonPoints(poly)}" fill="none" stroke="#f0dfb7" stroke-width="7" stroke-linejoin="round"/><polygon points="${worldPolygonPoints(poly)}" fill="none" stroke="#655a46" stroke-opacity=".7" stroke-width="2" stroke-linejoin="round"/>`).join('')}`;
}
function worldMapSvg(map,regions=[],markers=[],options={}){
  const meta=worldMapMeta(map),boundary=meta.generator?.boundary||null;
  const zoom=options.preview?1:Math.max(1,Number(state.worldZoom||1));
  const w=1000/zoom,h=560/zoom,x=(1000-w)/2,y=(560-h)/2;
  const boundaryMarkup=Array.isArray(boundary)&&boundary.length>=3?`<polygon points="${worldPolygonPoints(boundary)}" fill="transparent" stroke="#f0dfb7" stroke-width="5" stroke-linejoin="round"/>`:'';
  const regionShapes=regions.map((r,i)=>{let pts=worldParsePolygon(r.polygon_json);if(pts.length<3)pts=fallbackWorldPolygon(i);return `<g class="world-region-shape"><polygon points="${worldPolygonPoints(pts)}" fill="${esc(r.color||'#718b69')}" fill-opacity=".24" stroke="#74694f" stroke-opacity=".9" stroke-width="2.2" stroke-linejoin="round"/><polygon points="${worldPolygonPoints(pts)}" fill="none" stroke="#f5e8c9" stroke-opacity=".78" stroke-width="1" stroke-dasharray="3 5"/></g>`;}).join('');
  const landShapes=boundary?[boundary]:regions.map(r=>worldParsePolygon(r.polygon_json)).filter(poly=>poly.length>=3);
  const cartography=worldCartographyMarkup(landShapes,meta.generator?.seed||map?.name||'hylex');
  const biomeMarkup=worldBiomeSvgMarkup(options.biomes||[]);
  const specialPalette={cursed:'#8f4b9e',divine:'#e8c86c',demonic:'#c34e54',spatial_distortion:'#55b7c8',dimensional_overlap:'#8a78d6',forbidden:'#d77d42',temporal:'#7b9dd1',sacred:'#e6d7a2',corrupted:'#7f9b4f',physical_law:'#d2a15f',anomaly:'#b56ac2',other:'#a58bba'};
  const specialMarkup=(options.specialRegions||[]).map(r=>{const pts=worldParsePolygon(r.polygon_json);if(pts.length<3)return '';const color=specialPalette[r.special_type]||specialPalette.other;return `<polygon points="${worldPolygonPoints(pts)}" fill="${color}" fill-opacity=".2" stroke="${color}" stroke-width="2.5" stroke-dasharray="8 5"><title>${esc(r.name||'Região especial')}</title></polygon>`;}).join('');
  const regionLabels=regions.map((r,i)=>{let pts=worldParsePolygon(r.polygon_json);if(pts.length<3)pts=fallbackWorldPolygon(i);const cx=pts.reduce((a,p)=>a+p.x*1000,0)/pts.length,cy=pts.reduce((a,p)=>a+p.y*560,0)/pts.length;return `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle">${esc(r.name||'Território')}</text>`;}).join('');
  const markerMarkup=markers.map(m=>{const color=m.kind==='war'?'#ff4545':m.kind==='entity'?'#ef7676':m.kind==='discovery'?'#b99aff':m.kind==='rune'?'#7de0d2':'#f6c96d';return `<g transform="translate(${Number(m.x)*1000} ${Number(m.y)*560})"><circle r="10" fill="${color}" stroke="#182333" stroke-width="4"/><circle r="3" fill="#182333"/><title>${esc(m.name)}</title></g>`;}).join('');
  const cartographyFallback=cartography||`<rect width="1000" height="560" fill="#18313d"/>`;
  return `<div class="world-vector-canvas ${options.preview?'is-preview':''}"><svg class="world-map-svg" ${options.preview?'':'id="world-map-svg"'} viewBox="${x} ${y} ${w} ${h}" role="img" aria-label="Mapa cartográfico de ${esc(map?.name||'prévia do mundo')}"><defs><radialGradient id="world-ocean-glow"><stop offset="0" stop-color="#365966"/><stop offset="1" stop-color="#142a36"/></radialGradient></defs><rect width="1000" height="560" fill="url(#world-ocean-glow)"/>${cartographyFallback}${boundaryMarkup}${regionShapes}${biomeMarkup}${specialMarkup}${regionLabels}${markerMarkup}<g transform="translate(930 64)" opacity=".72"><circle r="27" fill="none" stroke="#ead9b5" stroke-width="1.4"/><path d="M0 -22L5 0L0 22L-5 0Z M-22 0L0 -5L22 0L0 5Z" fill="#ead9b5"/><text x="0" y="-34" text-anchor="middle" font-size="12">N</text></g><text x="24" y="535" font-size="10" opacity=".7">HYLEX ATLAS · CARTOGRAFIA PROCEDURAL</text></svg></div>`;
}

// Hylex Maps — renderização cartográfica multiescala + globo ortográfico D3.
function worldMapExplorerMarkup(map,landRegions=[],overlayRegions=[],markers=[],biomes=[],populationRegions=[],canSeeHidden=false,culturalRegions=[],specialRegions=[],childMaps=[]){
  const meta=worldMapMeta(map),gen=meta.generator||{},physical=meta.physical||null;
  const normalizedBoundary=worldMapNormalizePolygon(gen.boundary);
  const boundary=normalizedBoundary.length>=3?normalizedBoundary:null;
  const major=(landRegions||[]).map((r,i)=>({id:r.id||`land-${i}`,name:r.name||'Região',color:r.color||'#718b69',polygon:worldMapNormalizePolygon(r.polygon_json),kind:r.notes?.includes('Ilha')?'island':'land'})).filter(r=>r.polygon.length>=3);
  const parentIds=new Set((landRegions||[]).map(r=>r.id).filter(Boolean));
  const childRegions=(overlayRegions||[]).filter(r=>!r.id||!parentIds.has(r.id)).map((r,i)=>({id:r.id||`child-${i}`,name:r.name||'Região',color:r.color||'#718b69',polygon:worldMapNormalizePolygon(r.polygon_json),kind:'country'})).filter(r=>r.polygon.length>=3);
  const source=map?.level==='world'&&major.length?major.map(r=>r.polygon):boundary?[boundary]:major.map(r=>r.polygon);
  const config={
    name:map?.name||'Mundo',level:map?.level||'world',seed:gen.seed||map?.name||'HYLEX',isPreview:!!map?.isPreview,continentBoundary:boundary||[],childContinents:(childMaps||[]).filter(m=>m.level==='continent').map(m=>({...m,polygon:worldMapNormalizePolygon(worldMapMeta(m).generator?.boundary)})).filter(m=>m.polygon.length>=3),
    scale:gen.scale||'planet',density:gen.density||'standard',geography:gen.geography||'balanced',physical,climateModel:physical?.climateModel||'',
    landPolygons:source,majorRegions:major,regions:childRegions,
    biomes:(biomes||[]).map(b=>({name:b.name||'Bioma',family:b.family||'natural',color:b.color||'#628c69',visibility:b.visibility||'public',polygon:worldMapNormalizePolygon(b.polygon_json)})).filter(b=>b.polygon.length>=3),
    biomeClasses:(physical?.biomeStats?.distribution||[]).filter(item=>Number(item.code)>0&&Number(item.cells)>0).map(item=>{const patch=(physical?.biomePatches||[]).find(value=>Number(value.code)===Number(item.code));return{code:Number(item.code),name:patch?.name||worldMapBiomeLabel(item.code),color:patch?.color||worldMapBiomeHex(item.code),point:patch?.center||null,cells:Number(item.cells)};}),
    culturalRegions:(culturalRegions||[]).map(c=>({name:c.name||'Área cultural',culture_name:c.culture_name||'',visibility:c.visibility||'public',polygon:worldMapNormalizePolygon(c.polygon_json)})).filter(c=>c.polygon.length>=3),
    specialRegions:(specialRegions||[]).map(r=>({name:r.name||'Região especial',type:r.special_type||'anomaly',scope:r.effect_scope||'regional',intensity:Number(r.intensity)||0,danger:Number(r.danger_level)||0,visibility:r.visibility||'public',polygon:worldMapNormalizePolygon(r.polygon_json)})).filter(r=>r.polygon.length>=3),
    markers:(markers||[]).filter(m=>Number.isFinite(Number(m.x))&&Number.isFinite(Number(m.y))).map(m=>({name:m.name||m.title||'Localidade',kind:m.kind||m.category||'poi',region_id:m.region_id||null,x:Number(m.x),y:Number(m.y),description:m.description||m.player_description||''})),
    canSeeHidden:!!canSeeHidden,readOnly:!!map?.readOnly,
    populationRegions:(populationRegions||[]).filter(p=>Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))).map(p=>({name:p.name||'',race:p.race||'Povo não identificado',subrace:p.subrace||'',type:p.distribution_type||'minority',share:Number(p.share_percent)||0,population:Number(p.population_estimate)||0,adaptation:p.adaptation||'',x:Number(p.x),y:Number(p.y),radius:Number(p.influence_radius)||.08,visibility:p.visibility||'public'}))
  };
  const legendItems=[
    major.length?'<span class="world-legend-item"><i class="world-legend-land"></i> Continentes e ilhas</span>':'',
    childRegions.length?'<span class="world-legend-item"><i class="world-legend-territory"></i> Territórios</span>':'',
    config.biomes.length?'<span class="world-legend-item"><i class="world-legend-biome"></i> Biomas</span>':'',
    config.markers.some(m=>m.kind==='settlement')?'<span class="world-legend-item"><i class="world-legend-settlement"></i> Povoados</span>':'',
    config.populationRegions.length?'<span class="world-legend-item"><i class="world-legend-population"></i> Distribuição de povos</span>':'',
    config.culturalRegions.length?'<span class="world-legend-item"><i class="world-legend-culture"></i> Culturas</span>':'',
    config.specialRegions.length?'<span class="world-legend-item"><i class="world-legend-special"></i> Regiões especiais</span>':''
  ].filter(Boolean).join('')||'<span class="world-legend-empty">Nenhuma camada cartográfica disponível.</span>';
  const geometryTargetOptions=config.canSeeHidden&&!config.readOnly?'<option value="new-region">Novo território</option>'+(config.level==='world'?'<option value="new-continent">Novo continente</option>':'')+(config.level==='continent'?'<option value="edit-continent">Editar contorno deste continente</option>':'')+(config.childContinents||[]).map(m=>'<option value="continent:'+esc(m.id)+'">Continente: '+esc(m.name)+'</option>').join('')+(config.majorRegions||[]).filter(r=>r.id&&r.polygon?.length>=3).map(r=>'<option value="region:'+esc(r.id)+'">Território: '+esc(r.name)+'</option>').join(''):'';
  return `<div class="world-map-explorer" id="world-map-explorer" data-world-explorer="${esc(JSON.stringify(config))}" aria-label="Hylex Maps — ${esc(config.name)}">
    <div class="world-explorer-controls">
      <div class="world-explorer-brand"><span class="world-explorer-brand-mark">H</span><span><strong>HYLEX MAPS</strong><small>Cartografia procedural em camadas</small></span></div>
      <div class="world-explorer-control-group" role="toolbar" aria-label="Controles do mapa">
        <label class="world-map-layer-picker"><span>Camada cartográfica</span><select class="world-control-btn world-control-select" data-world-map-layer aria-label="Selecionar camada cartográfica"><option value="none">Mapa base</option><option value="territories">Territórios</option><option value="peoples">Povos</option><option value="cultures">Culturas</option><option value="biomes">Biomas</option><option value="oceans">Mares e oceanos</option><option value="special">Regiões especiais</option></select></label>
        <label class="world-climate-control"><span>Clima</span><select class="world-control-btn world-control-select" data-world-climate-layer aria-label="Camada climática" ${physical?.climateModel==='planetary-climate-v2'?'':'disabled'}><option value="off">Desativado</option><option value="temperature">Temperatura anual</option><option value="spring">Primavera</option><option value="summer">Verão</option><option value="autumn">Outono</option><option value="winter">Inverno</option><option value="precipitation">Precipitação</option><option value="moisture">Umidade</option><option value="wind">Ventos</option><option value="currents">Correntes oceânicas</option></select></label>
        <span class="world-control-separator"></span>
        <button type="button" class="world-control-btn square" data-world-zoom="out" aria-label="Diminuir zoom">−</button>
        <span class="world-zoom-value" id="world-zoom-label">100%</span>
        <button type="button" class="world-control-btn square" data-world-zoom="in" aria-label="Aumentar zoom">＋</button>
        <button type="button" class="world-control-btn" data-world-zoom="reset" title="Enquadrar mapa">${icon('scan',15)}</button>
        <button type="button" class="world-control-btn fullscreen" data-world-fullscreen title="Tela cheia">${icon('maximize',15)} <span>Tela cheia</span></button>
      ${config.canSeeHidden&&!config.readOnly?'<button type="button" class="world-control-btn" data-world-geometry-toggle title="Desenhar ou editar contornos no mapa">✎ <span>Editar contornos</span></button>':''}</div>
    </div>
    <div class="world-map-stage"><canvas id="world-map-canvas" tabindex="0" role="img" aria-label="Mapa navegável de ${esc(config.name)}"></canvas>
      <aside class="world-map-index" aria-label="Legenda da camada selecionada" hidden><div class="world-map-index-head"><strong id="world-map-index-title">Territórios</strong><small id="world-map-index-count"></small></div><div class="world-map-index-list" id="world-map-index-list"></div></aside>
      ${config.canSeeHidden&&!config.readOnly?'<div class="world-geometry-editor" id="world-geometry-editor" hidden><div class="world-geometry-editor-head"><strong>Editor de contornos</strong><button type="button" class="world-geometry-close" data-world-geometry-cancel aria-label="Fechar editor">×</button></div><label>O que deseja desenhar?<select data-world-geometry-target>${geometryTargetOptions}</select></label><p data-world-geometry-help>Clique no mapa para adicionar vértices. Arraste um ponto existente para ajustar o contorno.</p><div class="world-geometry-editor-actions"><button type="button" class="btn secondary small" data-world-geometry-start>Começar desenho</button><button type="button" class="btn ghost small" data-world-geometry-undo>Desfazer ponto</button><button type="button" class="btn ghost small" data-world-geometry-clear>Limpar</button><button type="button" class="btn ghost small" data-world-geometry-remove-vertex>Remover vértice</button><button type="button" class="btn primary small" data-world-geometry-apply>Aplicar ao formulário</button></div><small data-world-geometry-count>0 vértices</small></div>':''}
      <div class="world-map-stage-top"><span class="world-layer-pill"><i></i> <span id="world-detail-state">Cartografia planetária</span></span><span class="world-scale-pill">${esc(config.name)}</span></div>
      <div class="world-map-compass"><span>N</span><b>✦</b></div>
      <div class="world-map-attribution">HYLEX MAPS · SEMENTE ${esc(String(config.seed).slice(0,18))}</div>
      <div class="world-map-hint" id="world-map-hint">Arraste para mover · roda ou pinça para aproximar · até 16.000%</div>\n      <div class="world-climate-legend" id="world-climate-legend" hidden><strong id="world-climate-legend-title"></strong><span id="world-climate-legend-note"></span><i id="world-climate-legend-scale"></i></div>
    </div>
    <div class="world-explorer-footer"><span id="world-map-detail-progress">${config.isPreview?'Prévia cartográfica: selecione uma camada e confira todas as áreas demarcadas.':'Cartografia: selecione uma camada para consultar as áreas demarcadas.'}</span></div>
  </div>`;
}

function worldMapHash(x,y,seed){let n=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(seed|0,1442695041))|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function worldMapNoise(x,y,seed){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);const a=worldMapHash(ix,iy,seed),b=worldMapHash(ix+1,iy,seed),c=worldMapHash(ix,iy+1,seed),d=worldMapHash(ix+1,iy+1,seed);return (a+(b-a)*sx)+((c+(d-c)*sx)-(a+(b-a)*sx))*sy;}
function worldMapFbm(x,y,seed,stage=0){return worldMapNoise(x*3.1,y*3.1,seed)*.46+worldMapNoise(x*8.7,y*8.7,seed+17)*.25+worldMapNoise(x*23,y*23,seed+41)*.15+worldMapNoise(x*(59+stage*32),y*(59+stage*32),seed+73)*.09+worldMapNoise(x*(110+stage*82),y*(110+stage*82),seed+109)*.05;}
function worldMapCoast(poly,seed){
  const out=[];const amplitude=.0028;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    let dx=b.x-a.x;
    // As bordas x=0 e x=1 são vizinhas no globo. Interpolar o delta
    // bruto espalha a costa pelo mapa inteiro e cria linhas horizontais
    // atravessando oceanos quando um continente cruza a emenda.
    if(dx>.5)dx-=1;else if(dx<-.5)dx+=1;
    const dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
    for(let k=0;k<7;k++){
      const t=k/7,baseX=a.x+dx*t,baseY=a.y+dy*t;
      const wave=(worldMapHash(i*17+k,seed%997,seed)-.5)*amplitude*2;
      out.push({x:baseX+(-dy/len)*wave,y:baseY+(dx/len)*wave});
    }
  }
  return out;
}
function worldMapTracePolygon(ctx,poly,close=true,width=1000,height=560){if(!poly?.length)return;let pieces;try{pieces=worldGeoContract.splitNormalizedRing(poly);}catch{return;}for(const ring of pieces){ctx.moveTo(ring[0].x*width,ring[0].y*height);for(let i=1;i<ring.length;i++)ctx.lineTo(ring[i].x*width,ring[i].y*height);if(close)ctx.closePath();}}
function worldMapTraceLine(ctx,points,width=1000,height=560){let pieces;try{pieces=worldGeoContract.splitNormalizedLine(points);}catch{return;}for(const line of pieces){ctx.moveTo(line[0].x*width,line[0].y*height);for(let i=1;i<line.length;i++)ctx.lineTo(line[i].x*width,line[i].y*height);}}
function worldMapRandomPoint(poly,rng){for(let i=0;i<180;i++){const p={x:.015+rng()*.97,y:.02+rng()*.96};if(worldPointInside(p,poly))return p;}return poly.reduce((a,p)=>({x:a.x+p.x/poly.length,y:a.y+p.y/poly.length}),{x:0,y:0});}
function worldMapPolygonArea(poly){try{return worldGeoContract.normalizedRingArea(poly);}catch{return 0;}}
function worldMapSeededRandom(seedText){let seed=worldSeedNumber(seedText);return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function worldMapClipHalfPlane(poly,nx,ny,c){if(!poly.length)return[];const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=nx*a.x+ny*a.y-c,db=nx*b.x+ny*b.y-c,ina=da<=1e-9,inb=db<=1e-9;if(ina)out.push(a);if(ina!==inb){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}}return out;}
function worldMapRandomPointIn(poly,rng,landPolygons=[]){if(!Array.isArray(poly)||poly.length<3)return{x:.5,y:.5};const xs=poly.map(p=>p.x),ys=poly.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);const onLand=p=>!landPolygons.length||landPolygons.some(land=>worldPointInside(p,land));for(let i=0;i<260;i++){const p={x:minX+rng()*(maxX-minX),y:minY+rng()*(maxY-minY)};if(worldPointInside(p,poly)&&onLand(p))return p;}const center=poly.reduce((sum,p)=>({x:sum.x+p.x/poly.length,y:sum.y+p.y/poly.length}),{x:0,y:0});if(worldPointInside(center,poly)&&onLand(center))return center;for(const p of poly){if(onLand(p))return{x:p.x,y:p.y};}return center;}
function worldMapVoronoiCells(boundary,count,seedText,landPolygons=[]){
  if(!Array.isArray(boundary)||boundary.length<3)return[];
  const xs=boundary.map(p=>p.x),ys=boundary.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),area=worldMapPolygonArea(boundary);
  const effective=Math.max(1,Math.min(count,Math.floor(area/.00034)+1));if(effective===1)return[boundary.map(p=>({x:p.x,y:p.y}))];
  const rng=worldMapSeededRandom(seedText),points=[];let attempts=0,minDistance=Math.max(.0025,Math.min(.035,Math.sqrt(area/effective)*.22));
  while(points.length<effective&&attempts<1400){attempts++;const point={x:minX+.012*(maxX-minX)+rng()*.976*(maxX-minX),y:minY+.012*(maxY-minY)+rng()*.976*(maxY-minY)};if(worldPointInside(point,boundary)&&(!landPolygons.length||landPolygons.some(poly=>worldPointInside(point,poly)))&&points.every(p=>Math.hypot(p.x-point.x,p.y-point.y)>minDistance))points.push(point);}
  if(points.length<effective){for(let row=0;row<42&&points.length<effective;row++)for(let col=0;col<42&&points.length<effective;col++){const point={x:minX+(col+.5)/42*(maxX-minX),y:minY+(row+.5)/42*(maxY-minY)};if(worldPointInside(point,boundary)&&(!landPolygons.length||landPolygons.some(poly=>worldPointInside(point,poly)))&&points.every(p=>Math.hypot(p.x-point.x,p.y-point.y)>minDistance*.45))points.push(point);}}
  if(points.length<2)return[boundary.map(p=>({x:p.x,y:p.y}))];
  const cells=[];for(let i=0;i<points.length;i++){let cell=boundary.map(p=>({x:p.x,y:p.y}));for(let j=0;j<points.length&&cell.length;j++){if(i===j)continue;const a=points[i],b=points[j],nx=b.x-a.x,ny=b.y-a.y,c=(b.x*b.x+b.y*b.y-a.x*a.x-a.y*a.y)/2;cell=worldMapClipHalfPlane(cell,nx,ny,c);}if(cell.length>=3&&worldMapPolygonArea(cell)>1e-7)cells.push(cell);}
  return cells.length?cells:[boundary.map(p=>({x:p.x,y:p.y}))];
}
function worldMapBuildPopulationCells(landPolygons,populations,seed){
  const result=[],width=128,height=72;
  (landPolygons||[]).forEach((boundary,landIndex)=>{
    if(!Array.isArray(boundary)||boundary.length<3)return;
    const sites=(populations||[]).filter(pop=>worldPointInside({x:pop.x,y:pop.y},boundary));
    if(!sites.length){result.push({id:'no-people-'+landIndex,name:'Sem povo definido',race:'',color:'#92999d',polygon:boundary,empty:true,landIndex});return;}
    const xs=boundary.map(p=>p.x),ys=boundary.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),owner=new Int16Array(width*height);owner.fill(-1);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const point={x:minX+(x+.5)/width*(maxX-minX),y:minY+(y+.5)/height*(maxY-minY)};
      if(!worldPointInside(point,boundary))continue;
      let nearest=-1,distance=Infinity;
      for(let i=0;i<sites.length;i++){const dx=(point.x-sites[i].x)*1000,dy=(point.y-sites[i].y)*560,d=dx*dx+dy*dy;if(d<distance){distance=d;nearest=i;}}
      owner[y*width+x]=nearest;
    }
    for(let siteIndex=0;siteIndex<sites.length;siteIndex++){
      const edges=[],key=(x,y)=>x+','+y;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        if(owner[y*width+x]!==siteIndex)continue;
        if(y===0||owner[(y-1)*width+x]!==siteIndex)edges.push({a:[x,y],b:[x+1,y]});
        if(x===width-1||owner[y*width+x+1]!==siteIndex)edges.push({a:[x+1,y],b:[x+1,y+1]});
        if(y===height-1||owner[(y+1)*width+x]!==siteIndex)edges.push({a:[x+1,y+1],b:[x,y+1]});
        if(x===0||owner[y*width+x-1]!==siteIndex)edges.push({a:[x,y+1],b:[x,y]});
      }
      const outgoing=new Map();edges.forEach((edge,index)=>{const k=key(...edge.a);if(!outgoing.has(k))outgoing.set(k,[]);outgoing.get(k).push(index);});
      const used=new Uint8Array(edges.length),loops=[];
      for(let first=0;first<edges.length;first++){
        if(used[first])continue;
        const loop=[];let edge=first,guard=0,start=key(...edges[first].a);
        while(edge>=0&&!used[edge]&&guard++<edges.length+5){
          used[edge]=1;const current=edges[edge];loop.push({x:minX+(current.a[0]/width)*(maxX-minX),y:minY+(current.a[1]/height)*(maxY-minY)});
          const end=key(...current.b);if(end===start)break;
          const options=(outgoing.get(end)||[]).filter(index=>!used[index]);if(!options.length){edge=-1;break;}edge=options[0];
        }
        if(loop.length>=3){const signedArea=loop.reduce((sum,p,index)=>{const next=loop[(index+1)%loop.length];return sum+p.x*next.y-next.x*p.y;},0)/2;if(signedArea>1e-7)loops.push({polygon:loop,area:signedArea});}
      }
      loops.sort((a,b)=>b.area-a.area);
      const pop=sites[siteIndex],hue=worldSeedNumber(pop.race||pop.name||String(siteIndex))%360;
      loops.forEach((loop,fragment)=>{
        const polygon=loop.polygon;if(polygon.length<3)return;
        const baseName=pop.name||pop.subrace||pop.race||'Povo não identificado';
        result.push({id:(pop.id||'population-'+landIndex+'-'+siteIndex)+'-'+fragment,name:loops.length>1?baseName+' · Área '+(fragment+1):baseName,race:pop.race||'',color:pop.color||`hsl(${hue},48%,48%)`,polygon,point:{x:pop.x,y:pop.y},empty:false,landIndex,source:pop});
      });
    }
  });
  return result;
}
function worldMapBuildUnassignedCultureAreas(landPolygons,cultures){
  const result=[],width=160,height=90,polygons=(cultures||[]).map(item=>item.polygon).filter(poly=>Array.isArray(poly)&&poly.length>=3);
  (landPolygons||[]).forEach((boundary,landIndex)=>{
    if(!Array.isArray(boundary)||boundary.length<3)return;
    if(!polygons.length){result.push({id:'uncultured-'+landIndex,name:'Sem cultura definida · Continente '+(landIndex+1),color:'#92999d',polygon:boundary,polygons:[boundary],empty:true,landIndex,fragmentCount:1});return;}
    const xs=boundary.map(p=>p.x),ys=boundary.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),mask=new Uint8Array(width*height);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const point={x:minX+(x+.5)/width*(maxX-minX),y:minY+(y+.5)/height*(maxY-minY)};
      if(worldPointInside(point,boundary)&&!polygons.some(poly=>worldPointInside(point,poly)))mask[y*width+x]=1;
    }
    const edges=[],key=(x,y)=>y*width+x;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const index=y*width+x;if(!mask[index])continue;
      if(y===0||!mask[index-width])edges.push({a:[x,y],b:[x+1,y]});
      if(x===width-1||!mask[index+1])edges.push({a:[x+1,y],b:[x+1,y+1]});
      if(y===height-1||!mask[index+width])edges.push({a:[x+1,y+1],b:[x,y+1]});
      if(x===0||!mask[index-1])edges.push({a:[x,y+1],b:[x,y]});
    }
    const outgoing=new Map();
    edges.forEach((edge,index)=>{const vertex=key(...edge.a);if(!outgoing.has(vertex))outgoing.set(vertex,[]);outgoing.get(vertex).push(index);});
    const direction=edge=>edge.b[0]>edge.a[0]?0:edge.b[1]>edge.a[1]?1:edge.b[0]<edge.a[0]?2:3;
    const turnRank=turn=>turn===1?0:turn===0?1:turn===3?2:3;
    const used=new Uint8Array(edges.length),fragments=[];
    for(let first=0;first<edges.length;first++){
      if(used[first])continue;
      const loop=[],start=key(...edges[first].a);
      let edgeIndex=first,closed=false,guard=0;
      while(edgeIndex>=0&&!used[edgeIndex]&&guard++<=edges.length){
        const edge=edges[edgeIndex];used[edgeIndex]=1;
        loop.push({x:minX+(edge.a[0]/width)*(maxX-minX),y:minY+(edge.a[1]/height)*(maxY-minY)});
        const end=key(...edge.b);if(end===start){closed=true;break;}
        const incoming=direction(edge),options=(outgoing.get(end)||[]).filter(index=>!used[index]);
        if(!options.length)break;
        options.sort((a,b)=>turnRank((direction(edges[a])-incoming+4)%4)-turnRank((direction(edges[b])-incoming+4)%4));
        edgeIndex=options[0];
      }
      if(!closed||loop.length<3)continue;
      const signedArea=loop.reduce((sum,p,index)=>{const next=loop[(index+1)%loop.length];return sum+p.x*next.y-next.x*p.y;},0)/2;
      if(signedArea>.000025)fragments.push({polygon:loop,area:signedArea});
    }
    if(!fragments.length)return;
    fragments.sort((a,b)=>b.area-a.area);
    const polygonsForLand=fragments.map(fragment=>fragment.polygon),largest=fragments[0].polygon;
    result.push({id:'uncultured-'+landIndex,name:'Sem cultura definida · Continente '+(landIndex+1),color:'#92999d',polygon:largest,polygons:polygonsForLand,empty:true,landIndex,fragmentCount:fragments.length});
  });
  return result;
}
function worldMapGeneratedName(seedText,prefix=''){const rng=worldMapSeededRandom(seedText),a=['Ael','Vor','Kha','Ery','Thal','Nym','Or','Zha','Vel','Ar','Dra','Ith','Mor','Syl','Kael','Ul','Vael','Rha','Tor','Sha','Eld','Xan','My','Oth'],b=['oria','andor','yss','heim','ara','eth','uun','gard','elis','hane','dria','oth','mere','anth','ael','yra','esh','amir','ath','yion','os'];return`${prefix}${a[Math.floor(rng()*a.length)]}${b[Math.floor(rng()*b.length)]}`;}
function worldMapDetailParents(countryRegions=[],majorRegions=[]){const countries=(countryRegions||[]).filter(r=>r?.polygon?.length>=3),major=(majorRegions||[]).filter(r=>r?.polygon?.length>=3);if(!countries.length)return major;const islands=major.filter(r=>r.kind==='island'&&!countries.some(child=>{const center=child.polygon.reduce((p,v)=>({x:p.x+v.x/child.polygon.length,y:p.y+v.y/child.polygon.length}),{x:0,y:0});return worldPointInside(center,r.polygon);}));return[...countries,...islands];}
function worldMapDecodeByteGrid(value){try{if(!value)return null;const binary=atob(value),out=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);return out;}catch{return null;}}
function worldMapDecodePhysical(physical){
  if(!physical||![7,8].includes(Number(physical.version)))return null;
  const width=Number(physical.width),height=Number(physical.height),size=width*height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||size>65536)return null;
  const decode=field=>worldMapDecodeByteGrid(physical[field]),elevation=decode('elevation'),landMask=decode('landMask'),moisture=decode('moisture'),temperature=decode('temperature'),biome=decode('biomeRaster'),hydrology=decode('hydrologyRaster');
  const hasClimate=elevation?.length===size&&moisture?.length===size&&temperature?.length===size;
  if(!hasClimate&&biome?.length!==size&&hydrology?.length!==size)return null;
  const grid={width,height,biome,hydrology,landMask,landform:decode('landform'),erosion:decode('erosion'),seaLevel:Number.isFinite(Number(physical.seaLevel))?Math.max(0,Math.min(1,Number(physical.seaLevel))):.44,elevation,slope:decode('slope'),moisture,temperature,precipitation:decode('precipitation'),windClimate:decode('windClimate'),oceanCurrentDirection:decode('oceanCurrentDirection'),oceanCurrentStrength:decode('oceanCurrentStrength'),seasonalTemperature:decode('seasonalTemperature')};
  for(const field of ['biome','hydrology','landMask','landform','erosion','slope','precipitation','windClimate','oceanCurrentDirection','oceanCurrentStrength'])if(grid[field]?.length!==size)grid[field]=null;
  if(grid.seasonalTemperature?.length!==size*4)grid.seasonalTemperature=null;
  for(const field of ['elevation','moisture','temperature'])if(grid[field]?.length!==size)grid[field]=null;
  return grid;
}
function worldMapClimateValue(grid,layer,index){if(!grid)return null;if(['spring','summer','autumn','winter'].includes(layer)){if(!grid.seasonalTemperature)return null;const offset={spring:0,summer:1,autumn:2,winter:3}[layer]*grid.width*grid.height;return grid.seasonalTemperature[offset+index]/255;}const field={temperature:'temperature',precipitation:'precipitation',moisture:'moisture'}[layer];if(field)return grid[field]?.[index]===undefined?null:grid[field][index]/255;if(layer==='wind'){const packed=grid.windClimate?.[index];return packed===undefined?null:packed;}if(layer==='currents'){const strength=grid.oceanCurrentStrength?.[index];return strength===undefined||strength===0?null:{direction:grid.oceanCurrentDirection?.[index]||0,strength};}return null;}
function worldMapClimateRgb(value,layer){const stops=layer==='precipitation'?[[0,[170,133,91]],[.2,[194,177,113]],[.42,[125,164,102]],[.68,[69,145,132]],[1,[72,155,204]]]:layer==='moisture'?[[0,[173,143,105]],[.3,[188,183,126]],[.58,[99,157,111]],[1,[48,132,157]]]:[[0,[49,91,151]],[.22,[76,164,194]],[.43,[100,177,137]],[.64,[218,194,111]],[.82,[220,126,75]],[1,[183,56,64]]];let a=stops[0],b=stops[stops.length-1];for(let i=1;i<stops.length;i++)if(value<=stops[i][0]){a=stops[i-1];b=stops[i];break;}const t=Math.max(0,Math.min(1,(value-a[0])/Math.max(.0001,b[0]-a[0])));return a[1].map((v,i)=>Math.round(v+(b[1][i]-v)*t));}
function worldMapClimateHsl(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return[Math.round(255*f(0)),Math.round(255*f(8)),Math.round(255*f(4))];}
function worldMapClimateColor(value,layer){if(value===null||value===undefined)return null;if(layer==='wind'){const sector=(value>>6)&3,strength=(value>>3)&7;return{rgb:worldMapClimateHsl(sector*90,72,61),alpha:Math.round(38+strength*17)};}if(layer==='currents')return{rgb:worldMapClimateHsl(value.direction/255*360,78,58),alpha:Math.round(35+value.strength*.62)};return{rgb:worldMapClimateRgb(value,layer),alpha:['temperature','spring','summer','autumn','winter'].includes(layer)?145:132};}
function worldMapBuildClimateRaster(grid,layer){if(!grid||!layer||layer==='off')return null;const fields={temperature:grid.temperature,precipitation:grid.precipitation,moisture:grid.moisture,wind:grid.windClimate,currents:grid.oceanCurrentStrength};if(['spring','summer','autumn','winter'].includes(layer)){if(!grid.seasonalTemperature)return null;}else if(!fields[layer])return null;const canvas=document.createElement('canvas');canvas.width=grid.width;canvas.height=grid.height;const context=canvas.getContext('2d'),image=context.createImageData(grid.width,grid.height),size=grid.width*grid.height;for(let i=0;i<size;i++){const color=worldMapClimateColor(worldMapClimateValue(grid,layer,i),layer);if(!color)continue;const p=i*4;image.data[p]=color.rgb[0];image.data[p+1]=color.rgb[1];image.data[p+2]=color.rgb[2];image.data[p+3]=color.alpha;}context.putImageData(image,0,0);return canvas;}
function worldMapSamplePhysical(grid,field,x,y){if(!grid?.[field])return null;const w=grid.width,h=grid.height,fx=((x%1)+1)%1*w-.5,fy=Math.max(0,Math.min(h-1,y*h-.5)),x0=Math.floor(fx),y0=Math.floor(fy);let tx=fx-x0,ty=fy-y0;tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty);const wrap=n=>(n%w+w)%w,at=(ix,iy)=>grid[field][Math.max(0,Math.min(h-1,iy))*w+wrap(ix)]/255,a=at(x0,y0),b=at(x0+1,y0),c=at(x0,y0+1),d=at(x0+1,y0+1);return((a+(b-a)*tx)*(1-ty)+(c+(d-c)*tx)*ty);}
function worldMapSamplePhysicalNearest(grid,field,x,y){if(!grid?.[field])return null;const w=grid.width,h=grid.height,ix=Math.floor((((x%1)+1)%1)*w),iy=Math.max(0,Math.min(h-1,Math.floor(y*h)));return grid[field][iy*w+ix];}
function worldMapPeriodicNoise(nx,ny,seed,frequency=32){
  const period=Math.max(1,Math.round(frequency)),x=((nx%1)+1)%1*period,y=ny*period;
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
  const a=worldMapHash(((ix%period)+period)%period,iy,seed),b=worldMapHash((((ix+1)%period)+period)%period,iy,seed),c=worldMapHash(((ix%period)+period)%period,iy+1,seed),d=worldMapHash((((ix+1)%period)+period)%period,iy+1,seed);
  const top=a+(b-a)*sx,bottom=c+(d-c)*sx;return top+(bottom-top)*sy;
}
function worldMapPeriodicFbm(nx,ny,seed,stage=0,scale=1){
  return worldMapPeriodicNoise(nx,ny,seed,Math.max(3,Math.round(3.1*scale)))*.46+
    worldMapPeriodicNoise(nx,ny,seed+17,Math.max(5,Math.round(8.7*scale)))*.25+
    worldMapPeriodicNoise(nx,ny,seed+41,Math.max(7,Math.round(23*scale)))*.15+
    worldMapPeriodicNoise(nx,ny,seed+73,Math.max(9,Math.round((59+stage*32)*scale)))*.09+
    worldMapPeriodicNoise(nx,ny,seed+109,Math.max(11,Math.round((110+stage*82)*scale)))*.05;
}
function worldMapVegetationTexture(biome,nx,ny,seed,stage=0,frequency=44){
  const code=Number(biome)||0;
  if(code<1||code>18)return[1,1,1];
  const broad=worldMapPeriodicFbm(nx,ny,seed+7001+code*31,stage,1.35);
  const patch=worldMapPeriodicNoise(nx,ny,seed+7013+code*37,Math.max(7,Math.round(frequency*.42)));
  const detail=worldMapPeriodicNoise(nx,ny,seed+7027+code*41,Math.max(13,Math.round(frequency*1.18)));
  const fine=worldMapPeriodicNoise(nx,ny,seed+7043+code*43,Math.max(23,Math.round(frequency*2.65)));
  const wave=worldMapPeriodicNoise(nx,ny,seed+7057+code*47,Math.max(11,Math.round(frequency*.72)));
  let shade=1,green=1,blue=1;
  if(code>=1&&code<=6){
    const density=code===1||code===2?.72:code===5||code===6?.64:.58;
    const canopy=Math.max(0,Math.min(1,(broad-.38)*1.5+(patch-.5)*.62));
    const crowns=detail>.47+density*.06;
    shade=1-canopy*.19-(crowns?.055:0)+(fine-.5)*.09;
    green=1+canopy*.075+(fine-.5)*.12;
    blue=1-canopy*.035;
  }else if(code===11||code===15){
    const shrubs=patch>.57&&broad>.39;
    shade=1-(shrubs?.13:0)+(detail-.5)*.09;
    green=1+(shrubs?.11:0)+(fine-.5)*.1;
  }else if(code===12||code===13||code===14||code===18){
    const grass=wave>.38;
    shade=1+(detail-.5)*.13-(grass?.035:0);
    green=1+(grass?.09:0)+(fine-.5)*.12;
    blue=1-(grass?.025:0);
  }else if(code===16||code===17){
    const wetPatch=patch>.48;
    shade=1-(wetPatch?.11:0)+(detail-.5)*.08;
    green=1+(wetPatch?.08:0)+(fine-.5)*.08;
    blue=1+(wetPatch?.045:0);
  }
  return[shade,green,blue];
}
function worldMapGeologyTexture(landform,elevation,slope,erosion,temperature,nx,ny,seed,stage=0,frequency=44){
  const form=Number(landform)||0;
  const terrainExposure=Math.max(0,Math.min(1,(elevation-.48)*2.1+(slope-.12)*.5));
  if(form<2&&terrainExposure<.08)return[1,1,1];
  const broad=worldMapPeriodicFbm(nx,ny,seed+8101,stage,1.7);
  const strata=worldMapPeriodicNoise(nx,ny,seed+8117,Math.max(5,Math.round(frequency*.31)));
  const fracture=worldMapPeriodicNoise(nx,ny,seed+8123,Math.max(17,Math.round(frequency*1.42)));
  const grain=worldMapPeriodicNoise(nx,ny,seed+8147,Math.max(29,Math.round(frequency*3.1)));
  const fine=worldMapPeriodicNoise(nx,ny,seed+8161,Math.max(47,Math.round(frequency*5.4)));
  const ridges=1-Math.abs(strata*2-1),fractures=fracture>.73&&slope>.2;
  let shade=1,red=1,green=1,blue=1;
  if(form===2){shade=1-ridges*.09-(fractures?.07:0)+(grain-.5)*.09;red=1.025;green=1.005;blue=.97;}
  else if(form===3){shade=1-ridges*.13+(broad-.5)*.1+(grain-.5)*.08;red=1.035;green=1.015;blue=.975;}
  else if(form===4){shade=1-ridges*.2-(fractures?.12:0)+(fine-.5)*.08;red=.99;green=.99;blue=1.015;}
  else if(form===5){shade=1-ridges*.16+(fine-.5)*.1;red=1.055;green=1.055;blue=1.045;}
  else if(form===6){shade=1+(broad-.5)*.07+(grain-.5)*.06;green=1.025;blue=1.025;}
  else{shade=1-ridges*.08+(grain-.5)*.08;}
  const exposed=Math.max(0,Math.min(1,(elevation-.58)*2.2+(slope-.24)*.42));
  const erosionLines=Math.max(0,Math.min(1,(erosion-.35)*1.7))*Math.max(0,Math.min(1,slope*1.35));
  shade*=1-exposed*.12-(fractures?.055:0)-erosionLines*.10;
  shade*=1+terrainExposure*.12;
  const cold=temperature!==null&&temperature!==undefined&&temperature<.29;
  const snow=cold?Math.max(0,Math.min(1,(elevation-.62)*3.2+(form===5?.24:0))):0;
  const mineral=1+(ridges-.5)*.035+(fine-.5)*.045;
  return[shade*red*mineral*(1+snow*.055),shade*green*mineral*(1+snow*.075),shade*blue*mineral*(1+snow*.11)];
}
function worldMapHydrologyTexture(grid,elevation,moisture,temperature,nx,ny,seed,stage=0,frequency=44){
  const sea=Number.isFinite(grid?.seaLevel)?grid.seaLevel:.44,water=elevation<=sea,depth=Math.max(0,Math.min(1,(sea-elevation)*3.4));
  const broad=worldMapPeriodicFbm(nx,ny,seed+9101,stage,1.25),swell=worldMapPeriodicNoise(nx,ny,seed+9113,Math.max(5,Math.round(frequency*.19))),ripple=worldMapPeriodicNoise(nx,ny,seed+9127,Math.max(13,Math.round(frequency*.78))),grain=worldMapPeriodicNoise(nx,ny,seed+9137,Math.max(27,Math.round(frequency*2.2)));
  const hydrology=worldMapSamplePhysicalNearest(grid,'hydrology',nx,ny)||0;
  const slope=worldMapSamplePhysical(grid,'slope',nx,ny)??0;
  const clamp01=value=>Math.max(0,Math.min(1,value));
  const stepX=1/Math.max(1,grid?.width||192),stepY=1/Math.max(1,grid?.height||96);
  // Distância costeira em células físicas: a costa ganha uma faixa gradual
  // em vez de um único pixel binário entre terra e oceano.
  let coastDistance=4;
  for(let radius=1;radius<=3;radius++){
    let found=false;
    for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dy))!==radius)continue;
      const sample=worldMapSamplePhysical(grid,'elevation',nx+dx*stepX,ny+dy*stepY);
      if(sample!==null&&sample<=sea){found=true;break;}
    }
    if(found){coastDistance=radius;break;}
  }
  if(water){
    const shelf=Math.max(0,Math.min(1,(sea-elevation)*8)),nearShore=clamp01((3.5-coastDistance)/3.5);
    const deep=depth*.22+shelf*.12,light=1+(broad-.5)*.12+(swell-.5)*.075+(ripple-.5)*.045+(grain-.5)*.025;
    const deepColor=[17+15*(1-depth),75+70*(1-depth),112+77*(1-depth)];
    const shallowColor=[37,133,151],shoreMix=nearShore*(1-shelf*.55)*.72;
    return{water:true,beach:false,rgb:deepColor.map((value,index)=>Math.round((value*(1-shoreMix)+shallowColor[index]*shoreMix)*light)),alpha:1,detail:1-deep*.12};
  }
  const coastBlend=clamp01((3.5-coastDistance)/3.5)*clamp01((sea+.105-elevation)/.105)*clamp01(1-slope*.72);
  const beach=coastBlend>.08&&elevation<=sea+.105&&slope<.36;
  if(beach){
    const wetness=moisture??.5,grainTone=(grain-.5)*.1+(swell-.5)*.045;
    return{water:false,beach:true,coastBlend,rgb:[1.08+grainTone,1.025+grainTone,.91+grainTone],alpha:1,detail:1,wetness};
  }
  if(hydrology===1)return{water:false,river:true,beach:false,rgb:[1,1,1],alpha:1,detail:1};
  if(hydrology===2)return{water:false,lake:true,beach:false,rgb:[1,1,1],alpha:1,detail:1};
  return{water:false,beach:false,coastBlend:0,rgb:[1,1,1],alpha:1,detail:1};
}
function worldMapBuildTerrainDetail(grid,bounds,seed,zoom){
  if(!grid?.elevation||!bounds||zoom<2.35)return{stage:0,contours:[]};
  const stage=zoom<4?1:zoom<8?2:zoom<16?3:zoom<32?4:zoom<64?5:6;
  const factor=[1,1.5,2,3,4.5,6,8][stage],targetColumns=Math.min(176,Math.max(72,Math.round(82+stage*15)));
  const baseStepX=1/(grid.width*factor),baseStepY=1/(grid.height*factor);
  const stepX=Math.max(baseStepX,bounds.w/targetColumns),stepY=Math.max(baseStepY,bounds.h/Math.max(48,Math.round(targetColumns*.56)));
  const x0=Math.floor(bounds.x/stepX)*stepX,y0=Math.floor(bounds.y/stepY)*stepY;
  const columns=Math.min(180,Math.max(2,Math.ceil((bounds.x+bounds.w-x0)/stepX)+1)),rows=Math.min(112,Math.max(2,Math.ceil((bounds.y+bounds.h-y0)/stepY)+1));
  const values=new Float32Array(columns*rows),land=new Uint8Array(columns*rows);
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
    const nx=x0+x*stepX,ny=y0+y*stepY,i=y*columns+x,elevation=worldMapSamplePhysical(grid,'elevation',nx,ny);
    if(elevation===null||elevation<=grid.seaLevel){values[i]=0;continue;}
    const slope=worldMapSamplePhysical(grid,'slope',nx,ny)??0,form=worldMapSamplePhysicalNearest(grid,'landform',nx,ny)||0;
    const mountain=form>=4?1:form===3?.55:0,amplitude=.012+slope*.027+mountain*.018;
    const broad=worldMapPeriodicFbm(nx,ny,seed+18031,stage,1.35+stage*.24);
    const ridge=worldMapPeriodicFbm(nx,ny,seed+18047,stage,3.2+stage*.62);
    const detail=(broad-.5)*amplitude+(ridge-.5)*amplitude*.42;
    values[i]=Math.max(0,Math.min(1,elevation+detail));land[i]=1;
  }
  const contours=[],levels=[];
  for(let level=.49;level<=.91;level+=stage>=4?.026:.034)levels.push(level);
  for(let li=0;li<levels.length;li++){
    const level=levels[li],major=li%4===0;
    for(let y=0;y<rows-1;y++)for(let x=0;x<columns-1;x++){
      const i=y*columns+x,ids=[i,i+1,i+columns+1,i+columns],v=ids.map(id=>values[id]);
      if(ids.some(id=>!land[id]))continue;
      const edges=[];
      for(let edge=0;edge<4;edge++){
        const next=(edge+1)%4,a=v[edge],b=v[next];
        if((a<level)!==(b<level)){
          const t=(level-a)/(b-a),ax=x+(edge===1||edge===2?1:0),ay=y+(edge>=2?1:0),bx=x+(next===1||next===2?1:0),by=y+(next>=2?1:0);
          edges.push({x:(x0+(ax+(bx-ax)*t)*stepX),y:(y0+(ay+(by-ay)*t)*stepY)});
        }
      }
      if(edges.length===2)contours.push({a:edges[0],b:edges[1],major});
      else if(edges.length===4){const flip=((x+y+li)&1)===0;contours.push({a:edges[0],b:edges[flip?1:3],major},{a:edges[2],b:edges[flip?3:1],major});}
    }
  }
  return{stage,contours};
}
function worldMapTerrainTextureColor(grid,nx,ny,seed,stage=0,frequency=44){
  const sampledElevation=worldMapSamplePhysical(grid,'elevation',nx,ny),sampledMoisture=worldMapSamplePhysical(grid,'moisture',nx,ny);
  const elevation=sampledElevation===null?Math.max(0,Math.min(1,.06+worldMapPeriodicFbm(nx,ny,seed,stage)*.72+worldMapPeriodicNoise(nx,ny,seed+311,frequency)*.22)):Math.max(0,Math.min(1,sampledElevation));
  const moisture=sampledMoisture===null?worldMapPeriodicNoise(nx+3/27,ny-2/27,seed+881,27):sampledMoisture;
  const biome=worldMapSamplePhysicalNearest(grid,'biome',nx,ny),landform=worldMapSamplePhysicalNearest(grid,'landform',nx,ny);
  const temperatureValue=worldMapSamplePhysical(grid,'temperature',nx,ny);
  const slope=worldMapSamplePhysical(grid,'slope',nx,ny)??0,erosion=worldMapSamplePhysical(grid,'erosion',nx,ny)??0;
  const stepX=1/Math.max(1,grid?.width||192),stepY=1/Math.max(1,grid?.height||96);
  const west=worldMapSamplePhysical(grid,'elevation',nx-stepX,ny)??elevation,east=worldMapSamplePhysical(grid,'elevation',nx+stepX,ny)??elevation;
  const north=worldMapSamplePhysical(grid,'elevation',nx,ny-stepY)??elevation,south=worldMapSamplePhysical(grid,'elevation',nx,ny+stepY)??elevation;
  const broad=worldMapPeriodicFbm(nx,ny,seed+29,stage,1.8);
  const medium=worldMapPeriodicFbm(nx,ny,seed+193,stage,3.1);
  const patch=worldMapPeriodicFbm(nx,ny,seed+5209,stage,1.15);
  const grain=worldMapPeriodicNoise(nx,ny,seed+1901,Math.max(9,Math.round(frequency*.72)));
  const pixel=worldMapPeriodicNoise(nx,ny,seed+3117,Math.max(17,Math.round(frequency*1.8)));
  const micro=worldMapPeriodicNoise(nx,ny,seed+4919,Math.max(29,Math.round(frequency*3.6)));
  const strata=worldMapPeriodicNoise(nx,ny,seed+5101,Math.max(7,Math.round(frequency*.52)));
  const ridgeNoise=worldMapPeriodicFbm(nx,ny,seed+6101,stage,Math.max(2.2,(18+stage*4)/4));
  const ridge=1-Math.abs(ridgeNoise*2-1);
  const clamp01=value=>Math.max(0,Math.min(1,value));
  const blend=(target,amount)=>{const a=clamp01(amount);color=color.map((value,index)=>Math.round(value*(1-a)+target[index]*a));};
  // Materiais-base independentes: o bioma define a família, mas não pode
  // apagar a identidade geomorfológica do terreno.
  let color;
  if(biome>=1&&biome<=6)color=biome<=2?[48,91,57]:biome<=4?[67,105,65]:[91,112,70];
  else if(biome===7||biome===8||biome===19)color=[151,157,151];
  else if(biome===9||biome===10)color=[190,158,101];
  else if(biome===11||biome===15)color=[155,145,91];
  else if(biome===12||biome===13||biome===14||biome===18)color=[133,145,83];
  else if(biome===16||biome===17)color=[70,112,86];
  else if(biome===20)color=[105,83,75];
  else if(elevation>.82)color=[170,166,151];
  else if(elevation>.68)color=[130,126,104];
  else if(moisture>.68)color=[48,103,69];
  else if(moisture<.25)color=[169,145,96];
  else color=[116,137,83];
  const volcanic=biome===20;
  const forest=biome>=1&&biome<=6,desert=biome===9||biome===10||biome===11||biome===15;
  const grassland=biome===12||biome===13||biome===14||biome===18;
  const wetland=biome===16||biome===17;
  // Cobertura vegetal em manchas, não apenas um multiplicador verde.
  if(forest){
    const canopy=clamp01((patch-.37)*2.45+(grain-.5)*.72);
    const clearing=clamp01((.47-patch)*1.85);
    const crown=worldMapPeriodicNoise(nx,ny,seed+6203,Math.max(19,Math.round(frequency*1.12)));
    blend([25,61,39],canopy*.62);
    blend([142,151,91],clearing*.31);
    if(crown>.63)blend([17,45,31],.24);
    if(micro>.73)blend([91,124,67],.12);
  }else if(desert){
    const dune=clamp01((patch-.38)*2.0+(strata-.5)*.65);
    const duneShadow=clamp01((.48-patch)*1.7);
    blend([211,181,119],.38+dune*.28);
    blend([119,96,65],duneShadow*.22);
    if(grain>.72)blend([231,204,145],.13);
  }else if(grassland){
    const grass=clamp01((patch-.34)*2.0);
    blend([157,157,91],.26+grass*.24);
    blend([76,101,57],clamp01((strata-.72)*1.5)*.24);
    if(micro>.76)blend([184,171,107],.12);
  }else if(wetland){
    const wetPatch=clamp01((patch-.39)*2.0);
    blend([39,91,75],.36+wetPatch*.2);
    blend([160,151,91],clamp01((strata-.7)*1.8)*.22);
  }else if(biome===7||biome===8){
    const frost=clamp01((.42-patch)*1.7);
    blend([190,199,196],.24+frost*.25);
  }
  // Máscara geológica usa classes físicas do Worker: 2 colinas, 3 planaltos,
  // 4 montanhas e 5 picos. A elevação/slope complementam classes ausentes.
  const mountainMask=volcanic?Math.max(.42,landform===5?1:0,landform===4?.88:0,clamp01((elevation-.70)*3.0),clamp01((slope-.34)*1.15)*.58):Math.max(landform===5?1:0,landform===4?.88:0,clamp01((elevation-.70)*3.0),clamp01((slope-.34)*1.15)*.58);
  const plateauMask=landform===3?.82:0,hillMask=landform===2?.72:0;
  if(plateauMask>0){blend([145,126,91],plateauMask*.46);blend([190,169,119],clamp01((ridge-.58)*1.7)*plateauMask*.32);}
  if(hillMask>0){blend([125,119,82],hillMask*.28);blend([174,157,105],clamp01((ridge-.55)*1.8)*hillMask*.26);}
  if(mountainMask>.08){
    const rock=[128+(broad-.5)*52,119+(grain-.5)*45,103+(micro-.5)*42];
    blend(rock,clamp01(.48+mountainMask*.48));
    const crest=clamp01((ridge-.48)*2.0)*mountainMask;
    const ravine=clamp01((.32-ridge)*2.7)*mountainMask;
    blend([207,199,177],crest*.68);
    blend([48,51,49],ravine*.62);
    const fracture=worldMapPeriodicNoise(nx,ny,seed+8123,Math.max(17,Math.round(frequency*1.42)));
    if(fracture>.68&&slope>.18)blend([61,61,57],mountainMask*.24);
    const cold=temperatureValue!==null&&temperatureValue<.34;
    const snow=cold?clamp01((elevation-.69)*3.6+(landform===5?.28:0)):0;
    if(snow>0)blend([231,235,230],snow*.82);
  }
  // Hillshade direcional: usa o heightfield real e também a inclinação
  // quantizada para manter leitura mesmo em células com gradiente discreto.
  const light=(west-east)*8.5+(north-south)*7.0;
  const aspectShade=clamp01(.5+light*.9)-.5;
  const slopeRelief=(slope-.12)*.34;
  const erosionDetail=clamp01((erosion-.28)*1.65)*clamp01(slope*1.45);
  const materialVariation=(broad-.5)*.11+(medium-.5)*.10+(grain-.5)*.18+(pixel-.5)*.17+(micro-.5)*.16;
  const shade=Math.max(.48,Math.min(1.58,1+aspectShade*.72+slopeRelief+materialVariation-erosionDetail*.16));
  color=color.map(value=>Math.max(0,Math.min(255,Math.round(value*shade))));
  const vegetation=worldMapVegetationTexture(biome,nx,ny,seed,stage,frequency);
  const geology=worldMapGeologyTexture(landform,elevation,slope,erosion,temperatureValue,nx,ny,seed,stage,frequency);
  const hydrology=worldMapHydrologyTexture(grid,elevation,moisture,temperatureValue,nx,ny,seed,stage,frequency);
  if(hydrology.beach){blend([224+(grain-.5)*28,202+(strata-.5)*24,151+(micro-.5)*20],hydrology.coastBlend*.72);blend([177,157,111],hydrology.coastBlend*clamp01((.5-patch)*1.4)*.22);}
  if(hydrology.lake)blend([42,116,157],.78);
  if(hydrology.river)blend([48,126,169],.72);
  if(hydrology.water)return hydrology.rgb.map(value=>Math.max(0,Math.min(255,Math.round(value*(.96+(grain-.5)*.12)*hydrology.detail))));
  const finalColor=color.map((value,index)=>Math.max(0,Math.min(255,Math.round(value*vegetation[index]*geology[index]*hydrology.rgb[index]))));
  if(volcanic){
    const lavaField=worldMapPeriodicFbm(nx,ny,seed+30201,stage,4.6);
    const lavaChannels=worldMapPeriodicFbm(nx,ny,seed+30217,stage,11.5);
    const calderaField=worldMapPeriodicFbm(nx,ny,seed+30223,stage,7.8);
    const ashNoise=worldMapPeriodicNoise(nx,ny,seed+30229,Math.max(18,Math.round(frequency*.82)));
    const fissure=clamp01((.39-Math.abs(lavaChannels-.5))*8.5)*clamp01((.72-lavaField)*3.2);
    const branch=clamp01((.31-Math.abs(worldMapPeriodicFbm(nx,ny,seed+30237,stage,18.2)-.5))*8)*fissure;
    const calderaRim=clamp01((.035-Math.abs(calderaField-.62))*28)*clamp01((.76-lavaField)*2.4);
    const ember=clamp01((worldMapPeriodicNoise(nx,ny,seed+30231,Math.max(24,Math.round(frequency*1.3)))-.64)*3.2);
    const basalt=[Math.round(27+ashNoise*24),Math.round(25+ashNoise*22),Math.round(26+ashNoise*20)];
    const lava=[232,57,25],hot=[255,153,55],rim=[112,47,34];
    return finalColor.map((value,index)=>{
      const base=value*.22+basalt[index]*.78;
      const rimmed=base*(1-calderaRim*.38)+rim[index]*calderaRim*.38;
      const glowing=rimmed*(1-fissure*.76)+lava[index]*fissure*.76;
      return Math.max(0,Math.min(255,Math.round(glowing*(1-ember*.32)+hot[index]*Math.max(ember*.32,branch*.42))));
    });
  }
  return finalColor;
}
function worldMapBiomeColor(code){const colors=['#356b91','#176b3a','#43813b','#34745a','#668b48','#356b55','#54765b','#9ba98b','#c4d0d2','#d7b36c','#b9a98d','#b5a34e','#9caa4e','#8e9b5d','#b6a56c','#8d8954','#477f78','#397d69','#91a77d','#858b91','#665b58'];const value=Number(code);if(!Number.isInteger(value)||value<0||value>=colors.length)return null;const hex=colors[value];return[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];}
function worldMapBiomeHex(code){const rgb=worldMapBiomeColor(code);return rgb?'#'+rgb.map(value=>value.toString(16).padStart(2,'0')).join(''):'#668b48';}
function worldMapBiomeLabel(code){return(['Oceano','Floresta tropical úmida','Floresta tropical sazonal','Floresta temperada úmida','Floresta temperada caducifólia','Floresta de coníferas','Floresta boreal','Tundra','Deserto polar','Deserto quente','Deserto frio','Savana','Campos tropicais','Pradaria temperada','Estepe','Vegetação arbustiva','Áreas úmidas','Manguezal','Pradaria alpina','Rocha alpina','Terreno vulcânico estéril'])[Number(code)]||'Bioma sem classificação';}
function worldMapBuildBiomeRaster(grid){if(!grid?.biome)return null;const canvas=document.createElement('canvas');canvas.width=grid.width;canvas.height=grid.height;const context=canvas.getContext('2d'),image=context.createImageData(grid.width,grid.height),w=grid.width,h=grid.height;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,code=grid.biome[i];if(!code)continue;const p=i*4;let rgb=worldMapBiomeColor(code)||[102,139,72],edge=false;for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){const nx=x+dx,ny=y+dy,neighbor=nx<0||nx>=w||ny<0||ny>=h?0:grid.biome[ny*w+nx];if(neighbor!==code){edge=true;break;}}if(edge)rgb=[Math.round(rgb[0]*.62+210*.38),Math.round(rgb[1]*.62+218*.38),Math.round(rgb[2]*.62+207*.38)];image.data[p]=rgb[0];image.data[p+1]=rgb[1];image.data[p+2]=rgb[2];image.data[p+3]=edge?225:150;}context.putImageData(image,0,0);return canvas;}
function worldMapBuildHydrologyRaster(grid){if(!grid?.hydrology)return null;const canvas=document.createElement('canvas');canvas.width=grid.width;canvas.height=grid.height;const context=canvas.getContext('2d'),image=context.createImageData(grid.width,grid.height),w=grid.width,h=grid.height;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,code=grid.hydrology[i];if(!code)continue;const p=i*4;let edge=false;for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){const nx=x+dx,ny=y+dy,neighbor=nx<0||nx>=w||ny<0||ny>=h?0:grid.hydrology[ny*w+nx];if(neighbor!==code){edge=true;break;}}const t=y/Math.max(1,h-1),base=[Math.round(6+7*t),Math.round(25+17*t),Math.round(43+15*t)],rgb=edge?[Math.round(base[0]*.5+105*.5),Math.round(base[1]*.5+155*.5),Math.round(base[2]*.5+160*.5)]:base;image.data[p]=rgb[0];image.data[p+1]=rgb[1];image.data[p+2]=rgb[2];image.data[p+3]=edge?230:255;}context.putImageData(image,0,0);return canvas;}
function worldMapGenerateFeatures(config){
  if([7,8].includes(Number(config.physical?.version))&&Array.isArray(config.physical?.mountains)&&Array.isArray(config.physical?.forests)){const p=config.physical,features={rivers:Array.isArray(p.rivers)?p.rivers:[],lakes:Array.isArray(p.lakes)?p.lakes:[],mountains:Array.isArray(p.mountains)?p.mountains:[],forests:Array.isArray(p.forests)?p.forests:[],roads:[]};const nodes=(config.markers||[]).filter(m=>['city','settlement','village','town','capital'].includes(String(m.kind).toLowerCase()));const pairs=new Set();for(let i=0;i<nodes.length;i++){let nearest=-1,distance=.22;for(let j=0;j<nodes.length;j++){if(i===j)continue;const dx=nodes[i].x-nodes[j].x,dy=nodes[i].y-nodes[j].y,d=Math.hypot(dx,dy);if(d<distance){distance=d;nearest=j;}}if(nearest>=0){const key=[Math.min(i,nearest),Math.max(i,nearest)].join(':');if(!pairs.has(key)){pairs.add(key);features.roads.push({a:nodes[i],b:nodes[nearest]});}}}return features;}
  let seed=worldSeedNumber(config.seed||config.name);const terrainSeed=seed;
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const features={rivers:[],lakes:[],mountains:[],forests:[],roads:[]};
  (config.landPolygons||[]).forEach((poly,index)=>{
    if(poly.length<3)return;
    const bounds=poly.reduce((a,p)=>({minX:Math.min(a.minX,p.x),maxX:Math.max(a.maxX,p.x),minY:Math.min(a.minY,p.y),maxY:Math.max(a.maxY,p.y)}),{minX:1,maxX:0,minY:1,maxY:0});
    const area=Math.max(.02,(bounds.maxX-bounds.minX)*(bounds.maxY-bounds.minY));
    const localSeed=terrainSeed+index*7919;
    const elevation=p=>worldMapFbm(p.x,p.y,localSeed,0);
    const moisture=p=>worldMapNoise(p.x*13+3,p.y*13-2,localSeed+881);
    // Cadeias de montanhas preferem cotas elevadas, em vez de aparecerem uniformemente espalhadas.
    const mountainCount=Math.max(18,Math.round(area*520));
    for(let i=0;i<mountainCount;i++){
      let best=null,bestHeight=-1;
      for(let sample=0;sample<3;sample++){const p=worldMapRandomPoint(poly,rng),height=elevation(p);if(height>bestHeight){best=p;bestHeight=height;}}
      if(best)features.mountains.push({...best,size:1.2+rng()*2.7,high:bestHeight>.66});
    }
    // Bosques se concentram em áreas de maior umidade calculada pela semente.
    const forestCount=Math.max(14,Math.round(area*310));
    for(let i=0;i<forestCount;i++){
      let best=null,bestMoisture=-1;
      for(let sample=0;sample<3;sample++){const p=worldMapRandomPoint(poly,rng),wet=moisture(p);if(wet>bestMoisture){best=p;bestMoisture=wet;}}
      if(best&&bestMoisture>.43)features.forests.push({...best,size:1.3+rng()*2.2});
    }
    // Rios partem de pontos altos e seguem até uma margem costeira do mesmo continente.
    const riverCount=Math.max(1,Math.min(5,Math.round(area*9)));
    for(let i=0;i<riverCount;i++){
      let source=null,sourceHeight=-1;
      for(let sample=0;sample<36;sample++){const p=worldMapRandomPoint(poly,rng),height=elevation(p);if(height>sourceHeight){source=p;sourceHeight=height;}}
      if(!source)continue;
      const edgeIndex=Math.floor(rng()*poly.length),a=poly[edgeIndex],b=poly[(edgeIndex+1)%poly.length],edgeT=.18+rng()*.64;
      const target={x:a.x+(b.x-a.x)*edgeT,y:a.y+(b.y-a.y)*edgeT};
      const dx=target.x-source.x,dy=target.y-source.y,len=Math.hypot(dx,dy);
      if(len<.035)continue;
      const bend=(rng()-.5)*.035,phase=rng()*Math.PI*2,pts=[];
      const steps=Math.max(22,Math.min(64,Math.round(len*150)));
      for(let j=0;j<=steps;j++){
        const t=j/steps,meander=Math.sin(t*Math.PI)*bend+Math.sin(t*5*Math.PI+phase)*.0035*Math.sin(t*Math.PI);
        const p={x:source.x+dx*t-dy*meander,y:source.y+dy*t+dx*meander};
        if(worldPointInside(p,poly)||j===steps)pts.push(p);
      }
      if(pts.length>8)features.rivers.push({points:pts,width:.65+rng()*.9,major:i===0});
    }
    // Lagos surgem preferencialmente em depressões relativas do relevo.
    const lakeCount=Math.max(3,Math.round(area*22));
    for(let i=0;i<lakeCount;i++){
      let best=null,bestHeight=2;
      for(let sample=0;sample<6;sample++){const p=worldMapRandomPoint(poly,rng),height=elevation(p);if(height<bestHeight){best=p;bestHeight=height;}}
      if(best)features.lakes.push({...best,rx:.0018+rng()*.0048,ry:.0013+rng()*.0028});
    }
  });
  // Rede rodoviária leve: liga cada assentamento ao vizinho mais próximo, sem criar uma malha caótica.
  const roadNodes=(config.markers||[]).filter(m=>['city','settlement','village','town','capital'].includes(String(m.kind).toLowerCase()));
  const roadPairs=new Set();
  for(let i=0;i<roadNodes.length;i++){
    let nearest=-1,distance=.22;
    for(let j=0;j<roadNodes.length;j++){if(i===j)continue;const d=Math.hypot(roadNodes[i].x-roadNodes[j].x,roadNodes[i].y-roadNodes[j].y);if(d<distance){distance=d;nearest=j;}}
    if(nearest>=0){const key=[Math.min(i,nearest),Math.max(i,nearest)].join(':');if(!roadPairs.has(key)){roadPairs.add(key);features.roads.push({a:roadNodes[i],b:roadNodes[nearest]});}}
  }
  return features;
}
function initWorldMapExplorer(root=document){
  const explorer=root.querySelector('#world-map-explorer');if(!explorer)return;
  worldExplorerController?.destroy?.();
  let config;try{config=JSON.parse(explorer.dataset.worldExplorer||'{}');}catch{return;}
  config=config&&typeof config==='object'?config:{};
  const physicalTerrain=worldMapDecodePhysical(config.physical),biomeRasterCanvas=worldMapBuildBiomeRaster(physicalTerrain),hydrologyRasterCanvas=worldMapBuildHydrologyRaster(physicalTerrain);
  config.landPolygons=worldMapNormalizePolygonCollection(config.landPolygons);
  config.regions=(Array.isArray(config.regions)?config.regions:[]).map(r=>({...r,polygon:worldMapNormalizePolygon(r?.polygon)})).filter(r=>r.polygon.length>=3);
  config.biomes=(Array.isArray(config.biomes)?config.biomes:[]).map(b=>({...b,polygon:worldMapNormalizePolygon(b?.polygon)})).filter(b=>b.polygon.length>=3);
  config.culturalRegions=(Array.isArray(config.culturalRegions)?config.culturalRegions:[]).map(c=>({...c,polygon:worldMapNormalizePolygon(c?.polygon)})).filter(c=>c.polygon.length>=3);
  config.unculturedCells=worldMapBuildUnassignedCultureAreas(config.landPolygons,config.culturalRegions);
  config.specialRegions=(Array.isArray(config.specialRegions)?config.specialRegions:[]).map(r=>({...r,polygon:worldMapNormalizePolygon(r?.polygon)})).filter(r=>r.polygon.length>=3);
  config.markers=(Array.isArray(config.markers)?config.markers:[]).filter(m=>m&&Number.isFinite(Number(m.x))&&Number.isFinite(Number(m.y))).map(m=>({...m,x:Number(m.x),y:Number(m.y)}));
  config.populationRegions=(Array.isArray(config.populationRegions)?config.populationRegions:[]).filter(p=>p&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))).map(p=>({...p,x:Number(p.x),y:Number(p.y),type:p.distribution_type||p.type||'minority',radius:Math.max(0,Math.min(1,Number(p.influence_radius??p.radius)||.08))}));
  config.populationCells=worldMapBuildPopulationCells(config.landPolygons,config.populationRegions,config.seed);
  const canvas=explorer.querySelector('#world-map-canvas'),ctx=canvas?.getContext('2d');if(!canvas||!ctx)return;
  const detailLabel=explorer.querySelector('#world-detail-state'),progressLabel=explorer.querySelector('#world-map-detail-progress'),zoomLabel=explorer.querySelector('#world-zoom-label');
  const features=worldMapGenerateFeatures(config),coasts=(config.landPolygons||[]).map((p,i)=>worldMapCoast(p,worldSeedNumber(config.seed)+i*91));
  const baseRegions=worldMapDetailParents(config.regions||[],config.majorRegions||[]);
  const view={zoom:1,panX:0,panY:0,showPopulations:false,showBiomes:false,showCultures:false,showRegions:false,showSpecialRegions:false,activeLayer:'none',selectedLayerItem:'',selectedPopulationId:'',climateLayer:'off',pointers:new Map(),drag:null,pinch:null,ignoreClick:false,dpr:1,width:0,height:0,fit:1,texture:null,textureBounds:null,textureStage:-1,buildingStage:-1,textureJob:0,textureTimer:0,lastRender:0,detail:{stage:1,target:1,busy:false,states:[],districts:[],localities:[],streets:[],buildings:[],urbanKey:'',terrainKey:'',terrainStage:0,terrainContours:[]}};
  let destroyed=false,resizeObserver=null;
  const geometryEditor={active:false,pointerId:null,dragVertexIndex:null,selectedVertexIndex:null,points:[],target:'new-region'};
  const climateRasterCache=new Map();
  function climateRaster(layer=view.climateLayer){if(!physicalTerrain||layer==='off')return null;if(!climateRasterCache.has(layer))climateRasterCache.set(layer,worldMapBuildClimateRaster(physicalTerrain,layer));return climateRasterCache.get(layer)||null;}
  function currentMapLevel(){const z=view.zoom;if(z>=68)return 'Construções e detalhes urbanos';if(z>=40)return 'Detalhe urbano';if(z>=22)return 'Ruas e estradas';if(z>=13)return 'Cidades e vilas';if(z>=7.2)return 'Distritos';if(z>=3.1)return 'Estados e províncias';if(z>=1.55)return 'Países e regiões';return 'Cartografia planetária';}
  function climateLayerLabel(layer=view.climateLayer){return({off:'Cartografia planetária',temperature:'Temperatura média anual',spring:'Temperatura · Primavera',summer:'Temperatura · Verão',autumn:'Temperatura · Outono',winter:'Temperatura · Inverno',precipitation:'Precipitação',moisture:'Umidade',wind:'Circulação dos ventos',currents:'Correntes oceânicas'})[layer]||'Cartografia planetária';}
  function updateClimateLegend(){const legend=explorer.querySelector('#world-climate-legend'),title=explorer.querySelector('#world-climate-legend-title'),note=explorer.querySelector('#world-climate-legend-note'),scale=explorer.querySelector('#world-climate-legend-scale');if(!legend)return;const layer=view.climateLayer;legend.hidden=layer==='off';if(layer==='off')return;if(title)title.textContent=climateLayerLabel(layer);if(note)note.textContent=layer==='wind'||layer==='currents'?'Matiz indica direção · opacidade indica intensidade':layer==='precipitation'?'Baixa → alta precipitação':layer==='moisture'?'Seco → úmido':'Frio → quente';if(scale)scale.style.background=layer==='precipitation'?'linear-gradient(90deg,#aa855b,#c2b171,#7da466,#459184,#489bcc)':layer==='moisture'?'linear-gradient(90deg,#ad8f69,#bcb77e,#639d6f,#30849d)':layer==='wind'||layer==='currents'?'linear-gradient(90deg,#e45b5b,#d6c45b,#5ecb82,#58aee2,#a46de0,#e45b5b)':'linear-gradient(90deg,#315b97,#4ca4c2,#64b189,#dac26f,#dc7e4b,#b73840)';}
  function resize(){if(destroyed)return;const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;view.width=rect.width;view.height=rect.height;view.dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(rect.width*view.dpr);canvas.height=Math.round(rect.height*view.dpr);view.fit=Math.min(rect.width/1000,rect.height/560);render();requestDetailGeneration();refreshUrbanDetail();scheduleTexture();}
  function obliqueProjection(zoom=view.zoom){
    const amount=Math.max(0,Math.min(1,(Math.log(Math.max(1,zoom))-Math.log(2.2))/(Math.log(42)-Math.log(2.2))));
    const angle=(amount*amount*(3-2*amount))*Math.PI*.34;
    const cosine=Math.cos(angle);
    return{angle,cosine,offset:280*(1-cosine),strength:amount};
  }
  function mapTransform(){const scale=view.fit*view.zoom,left=(view.width-1000*view.fit)/2+view.panX,top=(view.height-560*view.fit)/2+view.panY;return {scale,left,top};}
  function screenToMap(clientX,clientY){const rect=canvas.getBoundingClientRect(),t=mapTransform(),p=obliqueProjection();return {x:(clientX-rect.left-t.left)/t.scale/1000,y:((clientY-rect.top-t.top)/t.scale-p.offset)/(p.cosine*560)};}
  function zoomAt(next,x,y){const min=.8,max=160;next=Math.max(min,Math.min(max,next));const t=mapTransform(),rect=canvas.getBoundingClientRect(),sx=x??rect.left+rect.width/2,sy=y??rect.top+rect.height/2,oldProjection=obliqueProjection(),wx=(sx-rect.left-t.left)/t.scale,wy=((sy-rect.top-t.top)/t.scale-oldProjection.offset)/oldProjection.cosine;view.zoom=next;const newScale=view.fit*view.zoom,newProjection=obliqueProjection(),baseLeft=(view.width-1000*view.fit)/2,baseTop=(view.height-560*view.fit)/2;view.panX=sx-rect.left-wx*newScale-baseLeft;view.panY=sy-rect.top-(newProjection.cosine*wy+newProjection.offset)*newScale-baseTop;render();requestDetailGeneration();refreshUrbanDetail();scheduleTexture();}
  function drawCoastPath(target,polys){target.beginPath();for(const p of polys)worldMapTracePolygon(target,p,true);}
  function drawOcean(target){const g=target.createLinearGradient(0,0,1000,560);g.addColorStop(0,'#06192b');g.addColorStop(.52,'#0d2a3a');g.addColorStop(1,'#061424');target.fillStyle=g;target.fillRect(0,0,1000,560);}
  function drawOceanDivisions(target,screenScale,active=false){const physical=config.physical||{},borders=physical.oceanBorders||[];if(!borders.length)return;const scale=Math.max(.1,screenScale);target.save();target.beginPath();for(const edge of borders){if(!edge?.a||!edge?.b)continue;target.moveTo(edge.a.x*1000,edge.a.y*560);target.lineTo(edge.b.x*1000,edge.b.y*560);}target.lineWidth=(active?1.15:.52)/scale;target.strokeStyle=active?'rgba(170,210,218,.74)':'rgba(137,184,197,.25)';target.setLineDash(active?[6/scale,4/scale]:[3/scale,5/scale]);target.stroke();target.setLineDash([]);if(active&&view.zoom>=.95){for(const region of physical.oceanRegions||[]){if(!region.center)continue;const x=region.center.x*1000,y=region.center.y*560;target.font='bold '+(12/scale)+'px system-ui';target.textAlign='center';target.lineWidth=3/scale;target.strokeStyle='rgba(3,16,27,.92)';target.fillStyle=region.type==='ocean'?'rgba(184,218,224,.94)':'rgba(205,196,225,.92)';target.strokeText(region.name,x,y);target.fillText(region.name,x,y);}}target.restore();}
  function drawFallbackLand(target,screenScale=1){drawCoastPath(target,coasts);target.fillStyle='#718b65';target.fill();target.strokeStyle='#d7d7b7';target.lineWidth=1.35/Math.max(.1,screenScale);target.stroke();}
  function drawObliqueSurface(texture,bounds,screenScale=1){
    if(!texture||!physicalTerrain?.elevation||!bounds)return false;
    const grid=physicalTerrain,w=grid.width,h=grid.height,sea=grid.seaLevel||.44,projection=obliqueProjection(),strength=projection.strength;
    if(strength<.035)return false;
    const spanX=Math.max(.0001,bounds.w),spanY=Math.max(.0001,bounds.h);
    const columns=Math.max(24,Math.min(160,Math.ceil(spanX*1000*screenScale/9)));
    const rows=Math.max(16,Math.min(96,Math.ceil(spanY*560*screenScale/9)));
    const heightScale=72+strength*118,seed=worldSeedNumber(config.seed);
    const vertices=new Array((columns+1)*(rows+1));
    const at=(x,y)=>vertices[y*(columns+1)+x];
    for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++){
      const nx=bounds.x+spanX*x/columns,ny=bounds.y+spanY*y/rows;
      const elevation=worldMapSamplePhysical(grid,'elevation',nx,ny)??sea;
      const slope=worldMapSamplePhysical(grid,'slope',nx,ny)??0;
      const form=worldMapSamplePhysicalNearest(grid,'landform',nx,ny)||0;
      const mountain=form>=4?1:form===3?.45:0;
      const broad=worldMapPeriodicFbm(nx,ny,seed+27181,4,2.8);
      const ridge=worldMapPeriodicFbm(nx,ny,seed+27199,5,7.2);
      const screenReliefFrequency=Math.max(48,Math.round(88/Math.max(spanX,.001)));
      const fineRelief=worldMapPeriodicNoise(nx,ny,seed+27211,screenReliefFrequency);
      const fractureRelief=worldMapPeriodicNoise(nx,ny,seed+27227,Math.max(96,Math.round(screenReliefFrequency*2.1)));
      const micro=(broad-.5)*(.0025+slope*.006+mountain*.009)+(ridge-.5)*(.0015+slope*.004)+(fineRelief-.5)*(.0012+slope*.0035+mountain*.004)+(fractureRelief-.5)*(.00045+slope*.0012);
      const raised=Math.max(0,elevation-sea+micro)*heightScale;
      const land=grid.landMask?.length===w*h?worldMapSamplePhysicalNearest(grid,'landMask',nx,ny)>0:elevation>sea;vertices[y*(columns+1)+x]={x:nx*1000,y:ny*560-(land?raised:0),elevation,slope,form,nx,ny,land};
    }
    const drawTriangle=(a,b,c,sa,sb,sc,shade)=>{
      const det=sa.x*(sb.y-sc.y)+sb.x*(sc.y-sa.y)+sc.x*(sa.y-sb.y);
      if(Math.abs(det)<1e-8)return;
      const affine=(v1,v2,v3)=>[
        (v1*(sb.y-sc.y)+v2*(sc.y-sa.y)+v3*(sa.y-sb.y))/det,
        (v1*(sc.x-sb.x)+v2*(sa.x-sc.x)+v3*(sb.x-sa.x))/det,
        (v1*(sb.y-sc.y)+v2*(sc.y-sa.y)+v3*(sa.y-sb.y))/det,
        (v1*(sc.x-sb.x)+v2*(sa.x-sc.x)+v3*(sb.x-sa.x))/det,
        (v1*(sb.x*sc.y-sc.x*sb.y)+v2*(sc.x*sa.y-sa.x*sc.y)+v3*(sa.x*sb.y-sb.x*sa.y))/det,
        (v1*(sb.y*sc.x-sc.y*sb.x)+v2*(sc.y*sa.x-sa.y*sc.x)+v3*(sa.y*sb.x-sb.y*sa.x))/det
      ];
      const [mA,mB,mC,mD,mE,mF]=[
        affine(a.x,b.x,c.x)[0],affine(a.y,b.y,c.y)[0],
        affine(a.x,b.x,c.x)[1],affine(a.y,b.y,c.y)[1],
        affine(a.x,b.x,c.x)[4],affine(a.y,b.y,c.y)[4]
      ];
      ctx.save();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();ctx.clip();
      const baseTransform=ctx.getTransform();ctx.transform(mA,mB,mC,mD,mE,mF);ctx.imageSmoothingEnabled=true;ctx.drawImage(texture,0,0);
      if(shade!==0){ctx.setTransform(baseTransform);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();ctx.fillStyle=shade>0?'rgba(255,239,195,'+Math.min(.25,shade)+')':'rgba(13,22,29,'+Math.min(.34,-shade)+')';ctx.fill();}
      ctx.restore();
    };
    const source=(v)=>({x:(v.nx-bounds.x)/spanX*texture.width,y:(v.ny-bounds.y)/spanY*texture.height});
    const drawLandTriangle=(a,b,c,shade)=>{
      const input=[a,b,c],polygon=[];
      for(let i=0;i<input.length;i++){
        const current=input[i],previous=input[(i+input.length-1)%input.length],inside=current.land===true,previousInside=previous.land===true;
        if(inside!==previousInside){
          const t=.5;
          const point={nx:previous.nx+(current.nx-previous.nx)*t,ny:previous.ny+(current.ny-previous.ny)*t,elevation:sea,land:true};
          point.x=point.nx*1000;point.y=point.ny*560;
          polygon.push(point);
        }
        if(inside)polygon.push(current);
      }
      if(polygon.length<3)return;
      const first=polygon[0],firstSource=source(first);
      for(let i=1;i<polygon.length-1;i++)drawTriangle(first,polygon[i],polygon[i+1],firstSource,source(polygon[i]),source(polygon[i+1]),shade);
    };
    ctx.save();
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
      const nw=at(x,y),ne=at(x+1,y),sw=at(x,y+1),se=at(x+1,y+1);
      if(!nw.land&&!ne.land&&!sw.land&&!se.land)continue;
      const gradX=((ne.elevation+se.elevation)-(nw.elevation+sw.elevation))*.5,gradY=((sw.elevation+se.elevation)-(nw.elevation+ne.elevation))*.5;
      const shade=Math.max(-.3,Math.min(.24,(gradX*1.15-gradY*1.35)*.58));
      drawLandTriangle(nw,ne,se,shade);
      drawLandTriangle(nw,se,sw,shade*.92);
    }
    ctx.restore();
    return true;
  }
  function drawObliqueRelief(screenScale=1){
    if(!physicalTerrain?.elevation||view.zoom<2.35)return;
    const projection=obliqueProjection(),strength=projection.strength;
    if(strength<.015)return;
    const grid=physicalTerrain,w=grid.width,h=grid.height,sea=grid.seaLevel||.44;
    const cellW=1000/w,cellH=560/h,bounds=visibleWorldBounds()||{x:0,y:0,w:1,h:1};
    // Amostragem subcelular: mantém as faces em tamanho de tela estável
    // e interpola o raster físico em vez de ampliar blocos inteiros.
    const stepX=Math.max(.12,Math.min(3,9/Math.max(.1,screenScale*cellW)));
    const stepY=Math.max(.12,Math.min(3,9/Math.max(.1,screenScale*cellH)));
    const xStart=Math.max(0,Math.floor(bounds.x*w/stepX)*stepX-stepX);
    const xEnd=Math.min(w,Math.ceil((bounds.x+bounds.w)*w/stepX)*stepX+stepX);
    const yStart=Math.max(0,Math.floor(Math.max(0,bounds.y-.12)*h/stepY)*stepY);
    const yEnd=Math.min(h,Math.ceil((bounds.y+bounds.h)*h/stepY)*stepY+stepY);
    const heightScale=72+strength*118;
    const elev=(x,y)=>worldMapSamplePhysical(grid,'elevation',x/w,y/h)??sea;
    const land=(x,y)=>grid.landMask?.length===w*h?worldMapSamplePhysicalNearest(grid,'landMask',x/w,y/h)>0:elev(x,y)>sea;
    const height=value=>Math.max(0,value-sea)*heightScale;
    ctx.save();ctx.lineJoin='round';
    for(let y=yStart;y<yEnd;y+=stepY)for(let x=xStart;x<xEnd;x+=stepX){
      const x1=Math.min(w,x+stepX),y1=Math.min(h,y+stepY);
      const nw=elev(x,y),ne=elev(x1,y),sw=elev(x,y1),seValue=elev(x1,y1),southNW=elev(x,y1+stepY),southNE=elev(x1,y1+stepY),eastNE=elev(x1+stepX,y),eastSE=elev(x1+stepX,y1);
      const landNW=land(x,y),landNE=land(x1,y),landSW=land(x,y1),landSE=land(x1,y1);
      if(!landNW&&!landNE&&!landSW&&!landSE)continue;
      const hNW=height(nw),hNE=height(ne),hSW=height(sw),hSE=height(seValue);
      const slope=worldMapSamplePhysical(grid,'slope',(x+x1)*.5/w,(y+y1)*.5/h)??0;
      const form=worldMapSamplePhysicalNearest(grid,'landform',(x+x1)*.5/w,(y+y1)*.5/h)||0;
      const mountain=form>=4,alpha=Math.min(.58,.10+strength*.17+slope*.18+(mountain?.12:0));
      // Faces sul e leste são desenhadas como superfícies contínuas,
      // sem pintar quadrados opacos sobre a textura do topo.
      const southDrop=Math.max(0,((sw+seValue)-(southNW+southNE))*.5);
      const coastSouth=land(x,y1)&&!land(x,y1+stepY);
      if(coastSouth){
        const edgeA=height(sw),edgeB=height(seValue);
        if(Math.max(edgeA,edgeB)>.002){
          ctx.beginPath();ctx.moveTo(x*cellW,y1*cellH-edgeA);ctx.lineTo(x1*cellW,y1*cellH-edgeB);ctx.lineTo(x1*cellW,y1*cellH);ctx.lineTo(x*cellW,y1*cellH);ctx.closePath();
          ctx.fillStyle='rgba(19,31,34,'+Math.min(.68,.34+strength*.22+Math.max(slope,0)*.12)+')';ctx.fill();
          ctx.strokeStyle='rgba(8,20,26,.48)';ctx.lineWidth=.42/Math.max(.1,screenScale);ctx.stroke();
        }
      }
      const coastEast=land(x1,y)&&!land(x1+stepX,y);
      if(coastEast){
        const edgeA=height(ne),edgeB=height(seValue);
        if(Math.max(edgeA,edgeB)>.002){
          ctx.beginPath();ctx.moveTo(x1*cellW,y*cellH-edgeA);ctx.lineTo(x1*cellW,y1*cellH-edgeB);ctx.lineTo(x1*cellW,y1*cellH);ctx.lineTo(x1*cellW,y*cellH);ctx.closePath();
          ctx.fillStyle='rgba(14,26,31,'+Math.min(.64,.30+strength*.2+Math.max(slope,0)*.1)+')';ctx.fill();
          ctx.strokeStyle='rgba(8,20,26,.42)';ctx.lineWidth=.38/Math.max(.1,screenScale);ctx.stroke();
        }
      }
      if(southDrop>.009&&land(x,y1+stepY)&&land(x1,y1+stepY)){
        ctx.beginPath();
        ctx.moveTo(x*cellW,y1*cellH-hSW);ctx.lineTo(x1*cellW,y1*cellH-hSE);
        ctx.lineTo(x1*cellW,y1*cellH-height(southNE));
        ctx.lineTo(x*cellW,y1*cellH-height(southNW));ctx.closePath();
        ctx.fillStyle='rgba(22,31,29,'+(alpha*Math.min(1,southDrop*9))+')';ctx.fill();
        ctx.strokeStyle='rgba(18,27,27,'+(alpha*.38)+')';ctx.lineWidth=.35/Math.max(.1,screenScale);ctx.stroke();
      }
      const eastDrop=Math.max(0,((ne+seValue)-(eastNE+eastSE))*.5);
      if(eastDrop>.009&&land(x1+stepX,y)&&land(x1+stepX,y1)){
        ctx.beginPath();
        ctx.moveTo(x1*cellW,y*cellH-hNE);ctx.lineTo(x1*cellW,y1*cellH-hSE);
        ctx.lineTo(x1*cellW,y1*cellH-height(eastSE));
        ctx.lineTo(x1*cellW,y*cellH-height(eastNE));ctx.closePath();
        ctx.fillStyle='rgba(14,26,31,'+(alpha*.82*Math.min(1,eastDrop*9))+')';ctx.fill();
      }
    }
    ctx.restore();
  }
  const layerNames={none:'Mapa base',territories:'Territórios',peoples:'Povos',cultures:'Culturas',biomes:'Biomas',oceans:'Mares e oceanos',special:'Regiões especiais'};
  function layerItems(){
    if(view.activeLayer==='territories')return(config.regions||[]).map((item,index)=>({id:String(item.id||'territory-'+index),name:item.name||'Território sem nome',color:item.color||'#d5b36e',polygon:item.polygon,kind:'territory'}));
    if(view.activeLayer==='peoples')return(config.populationCells||[]).map(item=>({id:String(item.id),name:item.name,color:item.color,polygon:item.polygon,kind:'people',empty:item.empty,point:item.point}));
    if(view.activeLayer==='biomes')return(config.biomeClasses?.length?config.biomeClasses.map(item=>({id:'biome-code-'+item.code,name:item.name,color:item.color,point:item.point,polygon:[],kind:'biome'})):(config.biomes||[]).map((item,index)=>({id:'biome-'+index,name:item.name,color:item.color||'#629b72',polygon:item.polygon,kind:'biome'})));
    if(view.activeLayer==='oceans')return(config.physical?.oceanRegions||[]).map(item=>({id:'ocean-'+item.id,name:item.name,color:item.type==='ocean'?'#80b8c8':'#b4a7d4',point:item.center,polygon:[],kind:'ocean'}));
    if(view.activeLayer==='special')return(config.specialRegions||[]).map((item,index)=>({id:'special-'+index,name:item.name,color:({cursed:'#8f4b9e',divine:'#e8c86c',demonic:'#c34e54',spatial_distortion:'#55b7c8',dimensional_overlap:'#8a78d6',forbidden:'#d77d42',temporal:'#7b9dd1',sacred:'#e6d7a2',corrupted:'#7f9b4f',physical_law:'#d2a15f',anomaly:'#b56ac2',other:'#a58bba'})[item.type]||'#a58bba',polygon:item.polygon,kind:'special'}));
    if(view.activeLayer==='cultures'){
      const cultures=(config.culturalRegions||[]).map((item,index)=>({id:'culture-'+index,name:item.culture_name||item.name||'Cultura sem nome',color:['#a879c8','#579bb1','#c28c55','#779c68','#b86f7d','#7d83c1'][index%6],polygon:item.polygon,kind:'culture'}));
      const unassigned=(config.unculturedCells||[]).map(item=>({...item,kind:'uncultured',polygons:item.polygons||[item.polygon]}));
      return [...cultures,...unassigned];
    }
    return[];
  }
  function updateLayerIndex(){
    const panel=explorer.querySelector('.world-map-index'),title=explorer.querySelector('#world-map-index-title'),count=explorer.querySelector('#world-map-index-count'),list=explorer.querySelector('#world-map-index-list');
    if(!panel||!title||!count||!list)return;
    if(view.activeLayer==='none'){panel.hidden=true;list.innerHTML='';return;}
    panel.hidden=false;
    const items=layerItems();
    title.textContent=layerNames[view.activeLayer]||'Legenda do mapa';
    count.textContent=items.length+' áreas';
    if(!items.length){list.innerHTML='<p class="world-map-index-empty">Nenhuma área desta camada foi gerada nesta prévia.</p>';return;}
    list.innerHTML=items.map((item,index)=>'<button type="button" title="'+esc(item.name)+'" class="world-map-index-item'+(view.selectedLayerItem===item.id?' active':'')+'" data-world-index-item="'+index+'"><i style="--index-color:'+esc(item.color)+'"></i><span>'+esc(item.name)+'</span></button>').join('');
  }
  function focusLayerItem(item){
    if(!item)return;view.selectedLayerItem=item.id;
    const points=item.polygons?.flat?.()||item.polygon||[],xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    let cx=item.point?.x??.5,cy=item.point?.y??.5;
    if(xs.length){cx=(Math.min(...xs)+Math.max(...xs))/2;cy=(Math.min(...ys)+Math.max(...ys))/2;}
    const next=Math.max(2.2,Math.min(7,view.zoom<2.2?3.2:view.zoom));
    view.zoom=next;const scale=view.fit*view.zoom;
    view.panX=view.width/2-(view.width-1000*view.fit)/2-cx*1000*scale;
    view.panY=view.height/2-(view.height-560*view.fit)/2-cy*560*scale;
    updateLayerIndex();render();requestDetailGeneration();refreshUrbanDetail();scheduleTexture();
  }
function drawPersistentTerritoryBoundaries(target,regions,screenScale,selectedId=null){
    const items=(regions||[]).filter(region=>region.polygon?.length>=3);
    if(!items.length)return;
    target.save();drawCoastPath(target,coasts);target.clip('nonzero');
    target.beginPath();for(const region of items)worldMapTracePolygon(target,region.polygon);
    target.lineCap='round';target.lineJoin='round';target.setLineDash([]);
    target.strokeStyle='rgba(10,25,31,.74)';target.lineWidth=2.1/Math.max(.1,screenScale);target.stroke();
    target.strokeStyle='rgba(224,218,190,.84)';target.lineWidth=.78/Math.max(.1,screenScale);target.stroke();
    const selected=items.find(region=>String(region.id)===String(selectedId));
    if(selected){target.beginPath();worldMapTracePolygon(target,selected.polygon);target.strokeStyle='rgba(255,218,133,.98)';target.lineWidth=2.7/Math.max(.1,screenScale);target.setLineDash([5/Math.max(.1,screenScale),3/Math.max(.1,screenScale)]);target.stroke();}
    target.restore();
  }
  function draw2D(){
    const d=view.dpr;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,view.width,view.height);const t=mapTransform(),screenScale=Math.max(.1,t.scale);ctx.setTransform(d*t.scale,0,0,d*t.scale,d*t.left,d*t.top);const projection=obliqueProjection();ctx.transform(1,0,0,projection.cosine,0,projection.offset);drawOcean(ctx);const climate=climateRaster();if(climate){ctx.save();ctx.globalAlpha=.76;ctx.drawImage(climate,0,0,1000,560);ctx.restore();}drawOceanDivisions(ctx,screenScale,view.activeLayer==='oceans');
    drawFallbackLand(ctx,screenScale);
    const obliqueSurface=view.texture&&view.textureBounds?drawObliqueSurface(view.texture,view.textureBounds,screenScale):false;
    if(view.texture&&view.textureBounds&&!obliqueSurface){const b=view.textureBounds;ctx.save();drawCoastPath(ctx,coasts);ctx.clip('nonzero');ctx.imageSmoothingEnabled=false;ctx.drawImage(view.texture,b.x*1000,b.y*560,b.w*1000,b.h*560);ctx.restore();}
    drawObliqueRelief(screenScale);
    ctx.save();drawCoastPath(ctx,coasts);ctx.clip('nonzero');
    if(view.zoom>=2.35&&view.detail.terrainContours?.length){ctx.save();ctx.lineCap='round';ctx.beginPath();for(const line of view.detail.terrainContours){if(line.major)continue;ctx.moveTo(line.a.x*1000,line.a.y*560);ctx.lineTo(line.b.x*1000,line.b.y*560);}ctx.strokeStyle='rgba(42,57,43,.34)';ctx.lineWidth=.58/screenScale;ctx.stroke();ctx.beginPath();for(const line of view.detail.terrainContours){if(!line.major)continue;ctx.moveTo(line.a.x*1000,line.a.y*560);ctx.lineTo(line.b.x*1000,line.b.y*560);}ctx.strokeStyle='rgba(238,222,177,.48)';ctx.lineWidth=.92/screenScale;ctx.stroke();ctx.restore();}
    const landClimate=climateRaster();if(landClimate){ctx.save();ctx.globalAlpha=projection.strength>.12?.12:.76;ctx.drawImage(landClimate,0,0,1000,560);ctx.restore();}
    if(view.activeLayer==='biomes'&&biomeRasterCanvas){ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha=.76;ctx.drawImage(biomeRasterCanvas,0,0,1000,560);ctx.restore();}else if(view.activeLayer==='biomes'){for(const biome of config.biomes||[]){if(!config.canSeeHidden&&['hidden','secret'].includes(biome.visibility))continue;ctx.beginPath();worldMapTracePolygon(ctx,biome.polygon);ctx.fillStyle=biome.color||'#6f8b6c';ctx.globalAlpha=.38;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle='rgba(245,245,230,.74)';ctx.lineWidth=(view.selectedLayerItem===String(biome.id||'biome-'+config.biomes.indexOf(biome))?2.6:.8)/screenScale;ctx.stroke();}}
    if(view.activeLayer==='special'){for(const special of config.specialRegions||[]){if(!config.canSeeHidden&&['hidden','secret'].includes(special.visibility))continue;const palette={cursed:'#8f4b9e',divine:'#e8c86c',demonic:'#c34e54',spatial_distortion:'#55b7c8',dimensional_overlap:'#8a78d6',forbidden:'#d77d42',temporal:'#7b9dd1',sacred:'#e6d7a2',corrupted:'#7f9b4f',physical_law:'#d2a15f',anomaly:'#b56ac2',other:'#a58bba'};ctx.beginPath();worldMapTracePolygon(ctx,special.polygon);ctx.fillStyle=palette[special.type]||palette.other;ctx.globalAlpha=special.visibility==='hinted'?.07:.16+Math.min(.12,special.intensity/500);ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=palette[special.type]||palette.other;ctx.lineWidth=(1.5+special.intensity/50)/screenScale;ctx.setLineDash([8/screenScale,4/screenScale]);ctx.stroke();ctx.setLineDash([]);if(view.zoom>=2.4){const c=special.polygon.reduce((v,p)=>({x:v.x+p.x/special.polygon.length,y:v.y+p.y/special.polygon.length}),{x:0,y:0});ctx.font=`${10/screenScale}px system-ui`;ctx.textAlign='center';ctx.lineWidth=2.8/screenScale;ctx.strokeStyle='rgba(5,13,20,.9)';ctx.fillStyle='#fff0d5';ctx.strokeText(special.name,c.x*1000,c.y*560);ctx.fillText(special.name,c.x*1000,c.y*560);}}}
    if(view.activeLayer==='cultures'){(config.culturalRegions||[]).forEach((culture,index)=>{if(!config.canSeeHidden&&['hidden','secret'].includes(culture.visibility))return;const color=['#a879c8','#579bb1','#c28c55','#779c68','#b86f7d','#7d83c1'][index%6];ctx.beginPath();worldMapTracePolygon(ctx,culture.polygon);ctx.fillStyle=color;ctx.globalAlpha=.36;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle='rgba(245,245,245,.72)';ctx.lineWidth=(view.selectedLayerItem==='culture-'+index?2.7:.8)/screenScale;ctx.stroke();});for(const area of config.unculturedCells||[]){for(const polygon of area.polygons||[area.polygon]){ctx.beginPath();worldMapTracePolygon(ctx,polygon);ctx.fillStyle='#92999d';ctx.globalAlpha=.32;ctx.fill();ctx.globalAlpha=1;if(view.selectedLayerItem===area.id){ctx.strokeStyle='#fff';ctx.lineWidth=3/screenScale;ctx.setLineDash([6/screenScale,3/screenScale]);ctx.stroke();ctx.setLineDash([]);}}}}
    const z=view.zoom;
    if(hydrologyRasterCanvas){/* Rios e lagos do raster já são compostos como materiais na textura física; não sobrepor células opacas em escala planetária. */}else{if(z>=1.08){for(const lake of features.lakes){ctx.beginPath();ctx.ellipse(lake.x*1000,lake.y*560,lake.rx*1000,lake.ry*560,-.2,0,Math.PI*2);ctx.fillStyle='#3a8290';ctx.fill();ctx.strokeStyle='#9fc8c3';ctx.lineWidth=.65/screenScale;ctx.stroke();}}
    if(z>=1.02){for(const river of features.rivers){ctx.beginPath();worldMapTraceLine(ctx,river.points);ctx.strokeStyle='#2f7489';ctx.lineWidth=(river.width+1.3)/screenScale;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();ctx.strokeStyle='#8ac6ca';ctx.lineWidth=(river.width*.72)/screenScale;ctx.stroke();}}}
    {const mountainLimit=z>=13&&obliqueProjection().strength<.25?Math.max(1,Math.floor(features.mountains.length*Math.min(.18,.035+(z-13)/180))):0;for(const peak of features.mountains.slice(0,mountainLimit)){const x=peak.x*1000,y=peak.y*560,s=peak.size/screenScale;ctx.beginPath();ctx.moveTo(x-s*1.5,y+s);ctx.lineTo(x,y-s*1.8);ctx.lineTo(x+s*1.5,y+s);ctx.closePath();ctx.fillStyle=peak.high?'#d4d5c3':'#9c9c83';ctx.fill();ctx.strokeStyle='#5d675c';ctx.lineWidth=.55;ctx.stroke();ctx.beginPath();ctx.moveTo(x-s*.35,y-s*.65);ctx.lineTo(x,y-s*1.8);ctx.lineTo(x+s*.42,y-s*.57);ctx.fillStyle='#f2eedb';ctx.fill();}}
    if(z>=1.72){const forestLimit=Math.max(1,Math.floor(features.forests.length*Math.min(1,.08+(z-1.72)/6)));for(const tree of features.forests.slice(0,forestLimit)){const x=tree.x*1000,y=tree.y*560,s=tree.size/screenScale;ctx.beginPath();ctx.moveTo(x,y-s*2);ctx.lineTo(x-s,y+s);ctx.lineTo(x+s,y+s);ctx.closePath();ctx.fillStyle='#285b48';ctx.fill();ctx.beginPath();ctx.moveTo(x,y-s*1.2);ctx.lineTo(x-s*.8,y+s*.5);ctx.lineTo(x+s*.8,y+s*.5);ctx.closePath();ctx.fillStyle='#47795a';ctx.fill();}}
    ctx.restore();
    // A divisão administrativa é progressiva: países, estados, distritos e assentamentos.
    const drawRegionSet=(items,stroke,fill,lineWidth,dash,labelAt,labelColor='#f5edcf')=>{ctx.save();drawCoastPath(ctx,coasts);ctx.clip('nonzero');for(const r of items||[]){if(!r.polygon?.length)continue;ctx.beginPath();worldMapTracePolygon(ctx,r.polygon);ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth/screenScale;ctx.setLineDash(dash.map(v=>v/screenScale));ctx.stroke();ctx.setLineDash([]);if(z>=labelAt){const c=r.labelPoint||r.polygon.reduce((a,v)=>({x:a.x+v.x/r.polygon.length,y:a.y+v.y/r.polygon.length}),{x:0,y:0});if(pointOnLand(c)){ctx.font=`${11/screenScale}px system-ui`;ctx.textAlign='center';ctx.lineWidth=2.8/screenScale;ctx.strokeStyle='rgba(5,13,20,.88)';ctx.fillStyle=labelColor;ctx.strokeText(r.name,c.x*1000,c.y*560);ctx.fillText(r.name,c.x*1000,c.y*560);}}}ctx.restore();};
    if(view.activeLayer==='territories'){ctx.save();drawCoastPath(ctx,coasts);ctx.clip('nonzero');for(let i=0;i<(config.regions||[]).length;i++){const region=config.regions[i];if(!region.polygon?.length)continue;ctx.beginPath();worldMapTracePolygon(ctx,region.polygon);ctx.fillStyle=region.color||['#c49b64','#6d98b5','#8d79a9','#719b78','#b66f73','#a6a15f'][i%6];ctx.globalAlpha=.27;ctx.fill();ctx.globalAlpha=1;if(z>=1.08){const c=region.labelPoint||region.polygon.reduce((a,v)=>({x:a.x+v.x/region.polygon.length,y:a.y+v.y/region.polygon.length}),{x:0,y:0});ctx.font=`${11/screenScale}px system-ui`;ctx.textAlign='center';ctx.lineWidth=2.8/screenScale;ctx.strokeStyle='rgba(5,13,20,.9)';ctx.fillStyle='#fff3d5';ctx.strokeText(region.name,c.x*1000,c.y*560);ctx.fillText(region.name,c.x*1000,c.y*560);}}ctx.restore();}
    if(view.detail.stage>=2&&z>=3.1)drawRegionSet(view.detail.states,'rgba(246,216,153,.82)','rgba(234,196,121,.035)',.9,[4,3],5.0,'#fff0c8');
    if(view.detail.stage>=3&&z>=7.2)drawRegionSet(view.detail.districts,'rgba(194,225,211,.76)','rgba(144,195,177,.035)',.7,[2,3],10.5,'#d9f2e7');
    drawPersistentTerritoryBoundaries(ctx,config.regions,screenScale,view.activeLayer==='territories'?view.selectedLayerItem:null);
    if(z>=3.2){ctx.save();ctx.strokeStyle='rgba(218,190,132,.8)';ctx.lineWidth=.9/screenScale;ctx.setLineDash([3/screenScale,2/screenScale]);for(const road of features.roads){ctx.beginPath();ctx.moveTo(road.a.x*1000,road.a.y*560);ctx.quadraticCurveTo((road.a.x+road.b.x)*500+18/screenScale,(road.a.y+road.b.y)*280-10/screenScale,road.b.x*1000,road.b.y*560);ctx.stroke();}ctx.restore();}
    if(view.detail.stage>=5&&z>=22){ctx.save();ctx.strokeStyle='rgba(238,207,149,.88)';ctx.lineWidth=(z>=40?1.15:.85)/screenScale;ctx.lineCap='round';for(const road of view.detail.streets){ctx.beginPath();ctx.moveTo(road.a.x*1000,road.a.y*560);ctx.lineTo(road.b.x*1000,road.b.y*560);ctx.strokeStyle=road.kind==='highway'?'rgba(223,181,111,.95)':'rgba(233,216,179,.76)';ctx.lineWidth=(road.kind==='highway'?1.8:.6)/screenScale;ctx.stroke();}ctx.restore();}
    if(view.detail.stage>=6&&z>=40){for(const building of view.detail.buildings){const x=building.x*1000,y=building.y*560,w=building.w*1000,h=building.h*560;ctx.save();ctx.translate(x,y);ctx.rotate(building.angle);ctx.fillStyle=z>=68?building.roof:'rgba(116,95,73,.78)';ctx.strokeStyle='rgba(35,37,31,.82)';ctx.lineWidth=.42/screenScale;ctx.fillRect(-w/2,-h/2,w,h);ctx.strokeRect(-w/2,-h/2,w,h);if(z>=68){ctx.fillStyle='rgba(238,223,189,.35)';ctx.fillRect(-w*.28,-h*.28,w*.24,h*.24);}ctx.restore();}}
    // Localidades procedurais são cartografia; pontos cadastrados no Hylex continuam destacados.
    if(view.detail.stage>=4&&z>=13){for(const m of view.detail.localities){const x=m.x*1000,y=m.y*560,r=(m.kind==='city'||m.kind==='kingdom'?4.0:m.kind==='town'?3.1:2.3)/screenScale;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=m.kind==='kingdom'?'#dfb65d':m.kind==='city'?'#f4d28b':'#e9ddbd';ctx.fill();ctx.lineWidth=1.1;ctx.strokeStyle='#182b34';ctx.stroke();if(z>=17){ctx.font=`${10.5/screenScale}px system-ui`;ctx.textAlign='left';ctx.lineWidth=2.6/screenScale;ctx.strokeStyle='rgba(5,13,20,.9)';ctx.fillStyle='#f8f0d8';ctx.strokeText(m.name,x+r+3/screenScale,y-3/screenScale);ctx.fillText(m.name,x+r+3/screenScale,y-3/screenScale);}}}
    if(view.activeLayer==='peoples'){for(const area of config.populationCells||[]){ctx.beginPath();worldMapTracePolygon(ctx,area.polygon);ctx.fillStyle=area.color||'#92999d';ctx.globalAlpha=area.empty?.72:.62;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle='rgba(245,245,235,.9)';ctx.lineWidth=(view.selectedLayerItem===String(area.id)?3:1.2)/screenScale;ctx.stroke();}for(const pop of config.populationRegions||[]){if(!config.canSeeHidden&&(pop.visibility==='hidden'||pop.visibility==='secret'))continue;const x=pop.x*1000,y=pop.y*560,r=pop.id===view.selectedPopulationId?Math.max(7,Math.min(100,pop.radius*1000)):0,hue=worldSeedNumber(pop.race)%360;ctx.save();if(r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=`hsla(${hue},58%,62%,.08)`;ctx.fill();ctx.setLineDash([4/screenScale,3/screenScale]);ctx.lineWidth=1.25/screenScale;ctx.strokeStyle=`hsla(${hue},72%,78%,.78)`;ctx.stroke();ctx.setLineDash([]);}ctx.beginPath();ctx.arc(x,y,Math.max(3,4/screenScale),0,Math.PI*2);ctx.fillStyle=`hsl(${hue},68%,70%)`;ctx.fill();ctx.lineWidth=1.2/screenScale;ctx.strokeStyle='#102431';ctx.stroke();if(z>=1){ctx.font=`${10/screenScale}px system-ui`;ctx.textAlign='left';ctx.lineWidth=2.8/screenScale;ctx.strokeStyle='rgba(5,13,20,.88)';ctx.fillStyle='#f7f0dc';const label=pop.name||pop.subrace||pop.race;ctx.strokeText(label,x+7/screenScale,y-4/screenScale);ctx.fillText(label,x+7/screenScale,y-4/screenScale);}ctx.restore();}}
    for(const m of config.markers||[]){const x=m.x*1000,y=m.y*560,isTown=['city','settlement','village','town','capital'].includes(String(m.kind).toLowerCase());if(z<(isTown?2.0:2.8)||!pointOnLand({x:m.x,y:m.y}))continue;const radius=(isTown?(m.kind==='city'||m.kind==='capital'?4.5:3):2.8)/screenScale;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle=isTown?'#f4d28b':m.kind==='entity'?'#e88888':m.kind==='rune'?'#8adbd2':m.kind==='discovery'?'#c4a0ff':'#f0c36d';ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle='#102431';ctx.stroke();if(z>=3.2){ctx.font=`${11/screenScale}px system-ui`;ctx.textAlign='left';ctx.lineWidth=3/screenScale;ctx.strokeStyle='rgba(5,13,20,.88)';ctx.fillStyle='#f4f0df';ctx.strokeText(m.name,x+radius+3/screenScale,y-2/screenScale);ctx.fillText(m.name,x+radius+3/screenScale,y-2/screenScale);}}
    if(geometryEditor.points.length){ctx.save();ctx.beginPath();geometryEditor.points.forEach((p,i)=>i?ctx.lineTo(p.x*1000,p.y*560):ctx.moveTo(p.x*1000,p.y*560));if(geometryEditor.points.length>=3&&!geometryEditor.active)ctx.closePath();ctx.strokeStyle='#f3c86b';ctx.fillStyle='rgba(243,200,107,.20)';ctx.lineWidth=2.4/screenScale;ctx.setLineDash([7/screenScale,4/screenScale]);ctx.stroke();if(geometryEditor.points.length>=3){ctx.fill();}ctx.setLineDash([]);for(const p of geometryEditor.points){ctx.beginPath();ctx.arc(p.x*1000,p.y*560,4.5/screenScale,0,Math.PI*2);ctx.fillStyle=geometryEditor.selectedVertexIndex===geometryEditor.points.indexOf(p)?'#ff8b62':'#fff1c5';ctx.fill();ctx.strokeStyle='#4a3420';ctx.lineWidth=1.4/screenScale;ctx.stroke();}ctx.restore();}for(const continent of config.childContinents||[]){ctx.save();ctx.beginPath();worldMapTracePolygon(ctx,continent.polygon);ctx.strokeStyle='rgba(246,220,163,.94)';ctx.fillStyle='rgba(223,185,113,.045)';ctx.lineWidth=2.2/screenScale;ctx.setLineDash([9/screenScale,5/screenScale]);ctx.fill();ctx.stroke();ctx.setLineDash([]);const center=continent.polygon.reduce((a,p)=>({x:a.x+p.x/continent.polygon.length,y:a.y+p.y/continent.polygon.length}),{x:0,y:0});ctx.font=`${11/screenScale}px system-ui`;ctx.textAlign='center';ctx.lineWidth=3/screenScale;ctx.strokeStyle='rgba(5,13,20,.9)';ctx.fillStyle='#fff0d1';ctx.strokeText(continent.name,center.x*1000,center.y*560);ctx.fillText(continent.name,center.x*1000,center.y*560);ctx.restore();}if(state.worldMarkerPicking){ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='rgba(116,216,224,.08)';ctx.fillRect(0,0,view.width,view.height);}
  }
  function render(){if(destroyed)return;draw2D();if(zoomLabel)zoomLabel.textContent=`${Math.round(view.zoom*100).toLocaleString('pt-BR')}%`;const geometryPanel=explorer.querySelector('#world-geometry-editor'),geometrySelect=geometryPanel?.querySelector('[data-world-geometry-target]'),geometryCount=geometryPanel?.querySelector('[data-world-geometry-count]'),geometryHelp=geometryPanel?.querySelector('[data-world-geometry-help]');
  function updateGeometryEditorCount(){if(geometryCount)geometryCount.textContent=geometryEditor.points.length+' vértices'+(geometryEditor.active?' · clique no mapa para continuar':'');}
  function geometryTargetPoints(target){if(target.startsWith('region:')){const id=target.slice(7),region=(config.majorRegions||[]).find(r=>String(r.id)===id);return region?.polygon?.map(p=>({x:p.x,y:p.y}))||[];}if(target.startsWith('continent:')){const id=target.slice(10),continent=(config.childContinents||[]).find(m=>String(m.id)===id);return continent?.polygon?.map(p=>({x:p.x,y:p.y}))||[];}if(target==='edit-continent')return worldMapNormalizePolygon(config.continentBoundary||[]);return [];}
  function geometryTargetForm(target){if(target==='new-region')return document.querySelector('#world-region-form');if(target==='new-continent')return document.querySelector('#world-map-form');if(target==='edit-continent')return document.querySelector('#world-map-update-form');if(target.startsWith('region:'))return document.querySelector('.world-region-update-form[data-region-id="'+CSS.escape(target.slice(7))+'"]');return null;}
  function stopGeometryDrawing(){geometryEditor.active=false;geometryEditor.pointerId=null;canvas.classList.remove('is-geometry-drawing');updateGeometryEditorCount();render();}
  function loadGeometryTarget(){geometryEditor.target=geometrySelect?.value||'new-region';geometryEditor.points=geometryTargetPoints(geometryEditor.target);stopGeometryDrawing();if(geometryHelp)geometryHelp.textContent='Clique no mapa para adicionar vértices. Ao aplicar, os pontos serão enviados ao formulário correspondente.';updateGeometryEditorCount();}
  if(geometryPanel&&geometrySelect){geometrySelect.addEventListener('change',loadGeometryTarget);geometryPanel.querySelector('[data-world-geometry-start]')?.addEventListener('click',()=>{if(!geometryTargetForm(geometryEditor.target)&&!geometryEditor.target.startsWith('continent:')){toast('O formulário de destino não está disponível nesta tela.',true);return;}geometryEditor.active=true;canvas.classList.add('is-geometry-drawing');updateGeometryEditorCount();status('Desenho de contorno ativo','Clique no mapa para adicionar cada vértice. Use Desfazer ponto para corrigir.');render();});geometryPanel.querySelector('[data-world-geometry-undo]')?.addEventListener('click',()=>{geometryEditor.points.pop();geometryEditor.selectedVertexIndex=null;render();updateGeometryEditorCount();});geometryPanel.querySelector('[data-world-geometry-remove-vertex]')?.addEventListener('click',()=>{if(geometryEditor.selectedVertexIndex===null){toast('Selecione um vértice arrastando ou clicando sobre ele.',true);return;}geometryEditor.points.splice(geometryEditor.selectedVertexIndex,1);geometryEditor.selectedVertexIndex=null;render();updateGeometryEditorCount();});geometryPanel.querySelector('[data-world-geometry-clear]')?.addEventListener('click',()=>{geometryEditor.points=[];geometryEditor.selectedVertexIndex=null;render();updateGeometryEditorCount();});geometryPanel.querySelector('[data-world-geometry-apply]')?.addEventListener('click',async()=>{stopGeometryDrawing();if(geometryEditor.points.length<3){toast('Um contorno precisa de pelo menos 3 vértices.',true);return;}const polygonText=geometryEditor.points.map(p=>p.x.toFixed(5)+','+p.y.toFixed(5)).join(' ');if(geometryEditor.target.startsWith('continent:')){const id=geometryEditor.target.slice(10),continent=(config.childContinents||[]).find(m=>String(m.id)===id);if(!continent){toast('Continente não encontrado no atlas.',true);return;}try{await api('/api/world/maps/'+encodeURIComponent(id),{method:'PATCH',body:{name:continent.name,description:continent.description||'',style:continent.style||'vector',image_url:continent.image_url||'',polygon_text:polygonText}});toast('Contorno do continente atualizado.');loadPage();}catch(e){toast(e.message,true);}return;}const form=geometryTargetForm(geometryEditor.target),field=form?.elements?.polygon_text;if(!form||!field){toast('O formulário de destino não está disponível.',true);return;}field.value=polygonText;const details=form.closest('details');if(details)details.open=true;form.scrollIntoView({behavior:'smooth',block:'center'});field.dispatchEvent(new Event('input',{bubbles:true}));toast('Contorno aplicado ao formulário. Revise e salve para persistir.');});geometryPanel.querySelector('[data-world-geometry-cancel]')?.addEventListener('click',()=>{stopGeometryDrawing();geometryPanel.hidden=true;explorer.querySelector('[data-world-geometry-toggle]')?.classList.remove('active');});explorer.querySelector('[data-world-geometry-toggle]')?.addEventListener('click',event=>{geometryPanel.hidden=!geometryPanel.hidden;event.currentTarget.classList.toggle('active',!geometryPanel.hidden);if(!geometryPanel.hidden)loadGeometryTarget();else stopGeometryDrawing();});loadGeometryTarget();}
  if(detailLabel&&view.climateLayer!=='off'){detailLabel.textContent=climateLayerLabel();}else if(detailLabel&&!view.detail.busy)detailLabel.textContent=currentMapLevel();}
  function desiredDetailStage(){const z=view.zoom;return z>=68?7:z>=40?6:z>=22?5:z>=13?4:z>=7.2?3:z>=3.1?2:1;}
  function pointOnLand(point){return !(config.landPolygons||[]).length||(config.landPolygons||[]).some(poly=>worldPointInside(point,poly));}
  function makeSubregions(parent,count,level){const seed=`${config.seed}:${parent.id||parent.name}:${level}`,cells=worldMapVoronoiCells(parent.polygon,count,seed,config.landPolygons),prefix=level==='state'?'Estado':level==='district'?'Distrito':'Região';return cells.map((polygon,index)=>{const rng=worldMapSeededRandom(`${seed}:${index}`),label=worldMapGeneratedName(`${seed}:${index}`);const point=worldMapRandomPointIn(polygon,rng,config.landPolygons);return{id:`${parent.id||parent.name}:${level}:${index}`,name:`${prefix} de ${label}`,parentId:parent.id||parent.name,parentName:parent.name,level,polygon,labelPoint:point,color:['#bfa174','#91ad9a','#a9a0bd','#c69d87','#8caaba'][index%5]};});}
  function generateLayerFor(parent,index,stage){if(stage===2){const area=worldMapPolygonArea(parent.polygon),densityBase=config.density==='vast'?4:config.density==='compact'?2:3;const count=Math.min(5,densityBase+(area>.009?1:0));view.detail.states.push(...makeSubregions(parent,count,'state'));return;}if(stage===3){const area=worldMapPolygonArea(parent.polygon),densityBase=config.density==='vast'?4:config.density==='compact'?2:3;const count=Math.min(5,densityBase+(area>.0024?1:0));view.detail.districts.push(...makeSubregions(parent,count,'district'));return;}if(stage===4){const rng=worldMapSeededRandom(`${config.seed}:${parent.id}:localities`),first=worldMapRandomPointIn(parent.polygon,rng,config.landPolygons),placeRoll=rng(),kind=placeRoll>.89?'kingdom':placeRoll>.57?'city':placeRoll>.28?'town':'village',label=worldMapGeneratedName(`${config.seed}:${parent.id}:locality`),prefix=kind==='kingdom'?'Reino':kind==='city'?'Cidade':kind==='town'?'Povoado':'Vila';view.detail.localities.push({id:`${parent.id}:locality`,name:`${prefix} de ${label}`,kind,x:first.x,y:first.y,parentId:parent.id,stateId:parent.parentId,polygon:parent.polygon});if(worldMapPolygonArea(parent.polygon)>.0016&&rng()>.48){const second=worldMapRandomPointIn(parent.polygon,rng,config.landPolygons);if(Math.hypot(second.x-first.x,second.y-first.y)>.002) view.detail.localities.push({id:`${parent.id}:outpost`,name:`Aldeia de ${worldMapGeneratedName(`${config.seed}:${parent.id}:outpost`)}`,kind:'village',x:second.x,y:second.y,parentId:parent.id,stateId:parent.parentId,polygon:parent.polygon});}return;}if(stage===5){const rng=worldMapSeededRandom(`${config.seed}:${parent.id}:streets`),radius=parent.kind==='village'?.00125:parent.kind==='town'?.0020:.0032,angle=rng()*Math.PI,cos=Math.cos(angle),sin=Math.sin(angle),count=parent.kind==='village'?5:parent.kind==='town'?8:12;for(let i=0;i<count;i++){const offset=(i-(count-1)/2)*radius*.25,half=radius*(.72+rng()*.32),a={x:parent.x+cos*offset-sin*half,y:parent.y+sin*offset+cos*half},b={x:parent.x+cos*offset+sin*half,y:parent.y+sin*offset-cos*half},mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};if(pointOnLand(mid))view.detail.streets.push({a,b,kind:i===0&&parent.kind!=='village'?'highway':'street'});}for(let i=0;i<Math.max(2,Math.floor(count/3));i++){const offset=(rng()-.5)*radius*1.1,a={x:parent.x+cos*offset-sin*radius*.85,y:parent.y+sin*offset+cos*radius*.85},b={x:parent.x+cos*offset+sin*radius*.85,y:parent.y+sin*offset-cos*radius*.85};if(pointOnLand({x:(a.x+b.x)/2,y:(a.y+b.y)/2}))view.detail.streets.push({a,b,kind:'street'});}return;}}
  function requestDetailGeneration(){view.detail.target=Math.max(view.detail.target,desiredDetailStage());if(view.detail.busy||view.detail.stage>=view.detail.target)return;const stage=view.detail.stage+1,parents=stage===2?baseRegions:stage===3?view.detail.states:stage===4?view.detail.districts:stage===5?view.detail.localities:[];if(stage>=6){view.detail.stage=stage;view.detail.target=Math.max(view.detail.target,stage);refreshUrbanDetail();status(currentMapLevel(),`Camadas cartográficas até nível ${stage}/7 prontas. Construções são detalhadas apenas na área visível.`);render();if(view.detail.target>stage)requestDetailGeneration();return;}if(!parents.length){view.detail.stage=stage;requestAnimationFrame(requestDetailGeneration);return;}view.detail.busy=true;let index=0;const batch=()=>{if(destroyed){view.detail.busy=false;return;}const stop=Math.min(parents.length,index+(stage>=5?12:3));for(;index<stop;index++)generateLayerFor(parents[index],index,stage);const label=stage===2?'estados/províncias':stage===3?'distritos':stage===4?'cidades, vilas e reinos':'ruas e estradas';status(`Gerando ${label}…`,`${index}/${parents.length} áreas processadas · semente ${config.seed}. O mapa continua navegável.`);if(index<parents.length){requestAnimationFrame(batch);return;}view.detail.stage=stage;view.detail.busy=false;render();if(view.detail.target>stage)requestAnimationFrame(requestDetailGeneration);else{status(currentMapLevel(),`Camada ${stage}/7 concluída · ${view.detail.states.length} estados, ${view.detail.districts.length} distritos, ${view.detail.localities.length} localidades cartográficas.`);refreshUrbanDetail();}};requestAnimationFrame(batch);}
  function visibleWorldBounds(){const t=mapTransform(),p=obliqueProjection(),x0=Math.max(0,(-t.left)/(t.scale*1000)),y0=Math.max(0,((-t.top)/t.scale-p.offset)/(p.cosine*560)),x1=Math.min(1,(view.width-t.left)/(t.scale*1000)),y1=Math.min(1,(((view.height-t.top)/t.scale)-p.offset)/(p.cosine*560));return x1>x0&&y1>y0?{x:x0,y:y0,w:x1-x0,h:y1-y0}:null;}
  function refreshUrbanDetail(){if(view.detail.stage<6||view.zoom<40)return;const bounds=visibleWorldBounds();if(!bounds)return;const margin=.006,key=[view.detail.stage,Math.floor(bounds.x*1000),Math.floor(bounds.y*1000),bounds.w.toFixed(3),bounds.h.toFixed(3),Math.round(view.zoom/8)].join(':');if(view.detail.urbanKey===key)return;view.detail.urbanKey=key;const places=[...view.detail.localities,...(config.markers||[]).filter(m=>['city','capital','settlement','town','village'].includes(String(m.kind).toLowerCase()))],visible=places.filter(m=>m.x>=bounds.x-margin&&m.x<=bounds.x+bounds.w+margin&&m.y>=bounds.y-margin&&m.y<=bounds.y+bounds.h+margin&&pointOnLand({x:m.x,y:m.y}));const buildings=[];for(const town of visible){const rng=worldMapSeededRandom(`${config.seed}:${town.id||town.name}:buildings`),radius=town.kind==='village'?.0010:town.kind==='town'?.00165:.00235,count=view.detail.stage>=7?(town.kind==='village'?36:town.kind==='town'?64:104):(town.kind==='village'?18:town.kind==='town'?32:56);for(let i=0;i<count;i++){const angle=rng()*Math.PI*2,dist=Math.sqrt(rng())*radius,x=town.x+Math.cos(angle)*dist,y=town.y+Math.sin(angle)*dist*.72;if(!pointOnLand({x,y})||(town.polygon&&!worldPointInside({x,y},town.polygon)))continue;buildings.push({x,y,w:.00009+rng()*.00012,h:.00011+rng()*.00014,angle:(rng()-.5)*.28,roof:['#907c66','#a58d70','#756f65','#b49b76'][Math.floor(rng()*4)]});}}view.detail.buildings=buildings;status(currentMapLevel(),`${visible.length} núcleos urbanos visíveis · ${buildings.length} construções detalhadas nesta área.`);render();}
  function refreshTerrainDetail(bounds){
    const zoomStage=view.zoom<2.35?0:view.zoom<4?1:view.zoom<8?2:view.zoom<16?3:view.zoom<32?4:view.zoom<64?5:6;
    const key=zoomStage+':'+bounds.x.toFixed(4)+':'+bounds.y.toFixed(4)+':'+bounds.w.toFixed(4)+':'+bounds.h.toFixed(4);
    if(view.detail.terrainKey===key)return false;
    view.detail.terrainKey=key;
    const detail=worldMapBuildTerrainDetail(physicalTerrain,bounds,worldSeedNumber(config.seed),view.zoom);
    view.detail.terrainStage=detail.stage;view.detail.terrainContours=detail.contours;
    return true;
  }
  function textureStage(){return view.zoom<1.5?0:view.zoom<2.8?1:view.zoom<5.5?2:view.zoom<10?3:view.zoom<18?4:view.zoom<30?5:view.zoom<55?6:7;}
  function scheduleTexture(){clearTimeout(view.textureTimer);view.textureTimer=setTimeout(()=>ensureTexture(),190);}
  function ensureTexture(){
    const stage=textureStage(),bounds=visibleWorldBounds();if(!bounds)return;
    const terrainChanged=refreshTerrainDetail(bounds);if(terrainChanged)render();
    const dpr=Math.max(1,Math.min(2.5,Number(view.dpr)||1));
    const key=[stage,bounds.x.toFixed(4),bounds.y.toFixed(4),bounds.w.toFixed(4),bounds.h.toFixed(4),Math.round(view.width),Math.round(view.height),dpr.toFixed(2)].join(':');
    if(view.textureKey===key)return;
    const job=++view.textureJob;view.textureKey=key;view.textureStage=stage;view.buildingStage=stage;
    const pixelScale=[1.02,.98,.94,.90,.86,.82,.78,.74][stage];
    const desiredWidth=Math.max(180,Math.round(view.width*dpr*1.08/pixelScale)),desiredHeight=Math.max(100,Math.round(view.height*dpr*1.08/pixelScale));
    const resolutionScale=Math.min(1,1800/desiredWidth,1200/desiredHeight,Math.sqrt(1800000/(desiredWidth*desiredHeight)));
    const tex=document.createElement('canvas');
    tex.width=Math.max(180,Math.floor(desiredWidth*resolutionScale));
    tex.height=Math.max(100,Math.floor(desiredHeight*resolutionScale));
    const mask=document.createElement('canvas');mask.width=tex.width;mask.height=tex.height;
    const mctx=mask.getContext('2d',{willReadFrequently:true});
    mctx.save();
    mctx.setTransform(tex.width/(1000*bounds.w),0,0,tex.height/(560*bounds.h),-bounds.x*tex.width/bounds.w,-bounds.y*tex.height/bounds.h);
    drawCoastPath(mctx,coasts);mctx.fillStyle='#fff';mctx.fill('nonzero');mctx.restore();
    const maskData=mctx.getImageData(0,0,mask.width,mask.height).data,tctx=tex.getContext('2d'),image=tctx.createImageData(tex.width,tex.height),seed=worldSeedNumber(config.seed);
    let row=0,lastProgress=0;const frequency=Math.max([64,110,180,280,420,600,820,1100][stage],Math.round(220/Math.max(bounds.w,.001)),Math.round(124/Math.max(bounds.h,.001))),frameBudgetMs=7;
    const preview=document.createElement('canvas');preview.width=Math.min(240,tex.width);preview.height=Math.min(135,tex.height);
    const previewContext=preview.getContext('2d'),previewImage=previewContext.createImageData(preview.width,preview.height);
    for(let y=0;y<preview.height;y++)for(let x=0;x<preview.width;x++){
      const sx=Math.min(mask.width-1,Math.floor((x+.5)/preview.width*mask.width)),sy=Math.min(mask.height-1,Math.floor((y+.5)/preview.height*mask.height)),source=(sy*mask.width+sx)*4;
      if(!maskData[source+3])continue;
      const nx=bounds.x+(x+.5)/preview.width*bounds.w,ny=bounds.y+(y+.5)/preview.height*bounds.h,color=worldMapTerrainTextureColor(physicalTerrain,nx,ny,seed,stage,frequency),index=(y*preview.width+x)*4;
      previewImage.data[index]=color[0];previewImage.data[index+1]=color[1];previewImage.data[index+2]=color[2];previewImage.data[index+3]=248;
    }
    previewContext.putImageData(previewImage,0,0);view.texture=preview;view.textureBounds={...bounds};render();
    status('Textura cartográfica ativa',`Prévia pixelada aplicada; refinando o relevo no nível ${stage+1}/8.`);
    const tick=()=>{
      if(destroyed||job!==view.textureJob)return;
      const frameStart=performance.now();
      while(row<tex.height&&(row===0||performance.now()-frameStart<frameBudgetMs)){
        const y=row++,ny=bounds.y+(y/tex.height)*bounds.h;
        for(let x=0;x<tex.width;x++){
          const idx=(y*tex.width+x)*4;if(!maskData[idx+3])continue;
          const nx=bounds.x+(x/tex.width)*bounds.w,color=worldMapTerrainTextureColor(physicalTerrain,nx,ny,seed,stage,frequency);
          image.data[idx]=color[0];image.data[idx+1]=color[1];image.data[idx+2]=color[2];image.data[idx+3]=248;
        }
      }
      if(row<tex.height){
        const progress=Math.floor(row/tex.height*100);
        if(progress>=lastProgress+15){lastProgress=progress;status('Refinando textura do terreno…',`Nível ${stage+1}/8 · ${progress}% da área visível processada.`);}
        requestAnimationFrame(tick);
      }else{
        tctx.putImageData(image,0,0);if(job!==view.textureJob)return;
        view.texture=tex;view.textureBounds={...bounds};view.buildingStage=-1;render();
      }
    };
    requestAnimationFrame(tick);
  }
  function fit(){view.zoom=1;view.panX=0;view.panY=0;render();requestDetailGeneration();scheduleTexture();}
  function zoomBy(action){if(action==='reset'){fit();return;}zoomAt(view.zoom*(action==='in'?1.55:1/1.55));}
  function toggleFullscreen(){
    if(document.fullscreenElement===explorer){document.exitFullscreen?.();return;}
    if(explorer.classList.contains('is-fullscreen')&&!document.fullscreenElement){explorer.classList.remove('is-fullscreen');requestAnimationFrame(resize);return;}
    if(explorer.requestFullscreen){
      try{const request=explorer.requestFullscreen();if(request&&typeof request.catch==='function')request.catch(()=>{explorer.classList.add('is-fullscreen');requestAnimationFrame(resize);});}
      catch{explorer.classList.add('is-fullscreen');requestAnimationFrame(resize);}
    }else{explorer.classList.add('is-fullscreen');requestAnimationFrame(resize);}
  }
  function mapClick(ev){if(!state.worldMarkerPicking)return;const point=screenToMap(ev.clientX,ev.clientY);if(point.x<0||point.x>1||point.y<0||point.y>1)return;const form=document.querySelector('#world-marker-form');if(form){form.elements.x.value=point.x.toFixed(4);form.elements.y.value=point.y.toFixed(4);form.elements.position_set.value='1';const label=document.querySelector('#world-marker-position-label');if(label)label.textContent=`Posição selecionada: ${Math.round(point.x*100)}%, ${Math.round(point.y*100)}%.`;state.worldMarkerPicking=false;canvas.classList.remove('is-picking');toast('Posição do marcador selecionada.');form.scrollIntoView({behavior:'smooth',block:'center'});}}
  canvas.addEventListener('click',ev=>{if(!view.showPopulations||state.worldMarkerPicking||geometryEditor.active)return;const p=screenToMap(ev.clientX,ev.clientY),t=mapTransform();let best=null,distance=12/Math.max(.1,t.scale);for(const pop of config.populationRegions||[]){if(!config.canSeeHidden&&['hidden','secret'].includes(pop.visibility))continue;const d=Math.hypot((pop.x-p.x)*1000,(pop.y-p.y)*560);if(d<distance){distance=d;best=pop;}}view.selectedPopulationId=best?.id||'';render();if(best)status(best.name||best.race,'Área de influência selecionada; clique fora para limpar.');});
  canvas.addEventListener('pointerdown',ev=>{if(geometryEditor.active){if(ev.button!==0&&ev.pointerType==='mouse')return;ev.preventDefault();const rect=canvas.getBoundingClientRect(),t=mapTransform();let nearest=-1,nearestDistance=15;for(let i=0;i<geometryEditor.points.length;i++){const p=geometryEditor.points[i],sx=rect.left+t.left+p.x*1000*t.scale,sy=rect.top+t.top+p.y*560*t.scale,distance=Math.hypot(sx-ev.clientX,sy-ev.clientY);if(distance<nearestDistance){nearest=i;nearestDistance=distance;}}geometryEditor.selectedVertexIndex=nearest>=0?nearest:null;geometryEditor.dragVertexIndex=nearest>=0?nearest:null;geometryEditor.pointerId=ev.pointerId;canvas.setPointerCapture?.(ev.pointerId);render();return;}if(ev.button!==0&&ev.pointerType==='mouse')return;canvas.setPointerCapture?.(ev.pointerId);view.pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});if(view.pointers.size===1)view.drag={x:ev.clientX,y:ev.clientY,panX:view.panX,panY:view.panY,moved:false};if(view.pointers.size===2){view.ignoreClick=true;if(view.drag)view.drag.moved=true;const a=[...view.pointers.values()];view.pinch={distance:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),zoom:view.zoom};view.drag=null;}canvas.classList.add('is-dragging');});
  canvas.addEventListener('pointermove',ev=>{if(geometryEditor.pointerId===ev.pointerId&&geometryEditor.dragVertexIndex!==null){const point=screenToMap(ev.clientX,ev.clientY);geometryEditor.points[geometryEditor.dragVertexIndex]={x:Math.max(0,Math.min(1,point.x)),y:Math.max(0,Math.min(1,point.y))};render();return;}if(!view.pointers.has(ev.pointerId))return;view.pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});if(view.pointers.size>=2&&view.pinch){const pts=[...view.pointers.values()],dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),ratio=dist/(view.pinch.distance||1);zoomAt(view.pinch.zoom*ratio,(pts[0].x+pts[1].x)/2,(pts[0].y+pts[1].y)/2);return;}if(!view.drag)return;const dx=ev.clientX-view.drag.x,dy=ev.clientY-view.drag.y;if(Math.abs(dx)+Math.abs(dy)>3)view.drag.moved=true;view.panX=view.drag.panX+dx;view.panY=view.drag.panY+dy;render();});
  const endPointer=ev=>{if(geometryEditor.pointerId===ev.pointerId){geometryEditor.pointerId=null;if(geometryEditor.dragVertexIndex!==null){geometryEditor.dragVertexIndex=null;updateGeometryEditorCount();render();return;}if(ev.type==='pointerup'){const point=screenToMap(ev.clientX,ev.clientY);if(point.x>=0&&point.x<=1&&point.y>=0&&point.y<=1){geometryEditor.points.push({x:point.x,y:point.y});geometryEditor.selectedVertexIndex=geometryEditor.points.length-1;render();updateGeometryEditorCount();}}return;}const wasDrag=view.drag?.moved;view.pointers.delete(ev.pointerId);if(view.pointers.size<2)view.pinch=null;if(!view.pointers.size){if(ev.type==='pointerup'&&!wasDrag&&!view.ignoreClick)mapClick(ev);view.drag=null;view.ignoreClick=false;canvas.classList.remove('is-dragging');requestDetailGeneration();refreshUrbanDetail();scheduleTexture();}};canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);
  canvas.addEventListener('wheel',ev=>{ev.preventDefault();zoomAt(view.zoom*(ev.deltaY<0?1.18:1/1.18),ev.clientX,ev.clientY);},{passive:false});
  canvas.addEventListener('dblclick',ev=>{if(geometryEditor.active){ev.preventDefault();return;}zoomAt(view.zoom*1.8,ev.clientX,ev.clientY);});
  
  
  explorer.querySelector('[data-world-map-layer]')?.addEventListener('change',event=>{view.activeLayer=event.currentTarget.value;view.selectedLayerItem='';updateLayerIndex();render();});
  explorer.querySelector('#world-map-index-list')?.addEventListener('click',event=>{const button=event.target.closest('[data-world-index-item]');if(!button)return;const item=layerItems()[Number(button.dataset.worldIndexItem)];focusLayerItem(item);});
  explorer.querySelector('[data-world-climate-layer]')?.addEventListener('change',event=>{view.climateLayer=event.currentTarget.value;updateClimateLegend();const label=climateLayerLabel();status(label,view.climateLayer==='off'?'Camadas climáticas desativadas.':'Camada climática ativa: '+label.toLowerCase()+'.');render();});
  explorer.querySelector('[data-world-fullscreen]')?.addEventListener('click',toggleFullscreen);
  const onFullscreenChange=()=>{if(!destroyed){explorer.classList.toggle('is-fullscreen',document.fullscreenElement===explorer);requestAnimationFrame(resize);}};
  const onFullscreenKey=ev=>{if(ev.key==='Escape'&&explorer.classList.contains('is-fullscreen')&&!document.fullscreenElement){explorer.classList.remove('is-fullscreen');requestAnimationFrame(resize);}};
  document.addEventListener('fullscreenchange',onFullscreenChange);document.addEventListener('keydown',onFullscreenKey);
  updateLayerIndex();if(window.ResizeObserver){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(explorer.querySelector('.world-map-stage'));}else window.addEventListener('resize',resize);resize();requestDetailGeneration();scheduleTexture();
  worldExplorerController={zoomBy,fit,toggleFullscreen,screenToMap,destroy(){destroyed=true;stopGeometryDrawing();clearTimeout(view.textureTimer);view.textureJob++;resizeObserver?.disconnect();document.removeEventListener('fullscreenchange',onFullscreenChange);document.removeEventListener('keydown',onFullscreenKey);window.removeEventListener('resize',resize);}};
}

function worldMapOverlaySvg(map,regions=[],markers=[],biomes=[],specialRegions=[]){
  const zoom=Math.max(1,Number(state.worldZoom||1)),w=1000/zoom,h=560/zoom,x=(1000-w)/2,y=(560-h)/2;
  const regionShapes=regions.map((r,i)=>{let pts=worldParsePolygon(r.polygon_json);if(pts.length<3)pts=fallbackWorldPolygon(i);return `<polygon points="${worldPolygonPoints(pts)}" fill="${esc(r.color||'#718b69')}" fill-opacity=".35" stroke="#f5dfb9" stroke-width="3"/>`;}).join('');
  const biomeMarkup=worldBiomeSvgMarkup(biomes);
  const specialPalette={cursed:'#8f4b9e',divine:'#e8c86c',demonic:'#c34e54',spatial_distortion:'#55b7c8',dimensional_overlap:'#8a78d6',forbidden:'#d77d42',temporal:'#7b9dd1',sacred:'#e6d7a2',corrupted:'#7f9b4f',physical_law:'#d2a15f',anomaly:'#b56ac2',other:'#a58bba'};
  const specialMarkup=(specialRegions||[]).map(r=>{const pts=worldParsePolygon(r.polygon_json);if(pts.length<3)return '';const color=specialPalette[r.special_type]||specialPalette.other;return `<polygon points="${worldPolygonPoints(pts)}" fill="${color}" fill-opacity=".2" stroke="${color}" stroke-width="3" stroke-dasharray="9 5"><title>${esc(r.name||'Região especial')}</title></polygon>`;}).join('');
  const regionLabels=regions.map((r,i)=>{let pts=worldParsePolygon(r.polygon_json);if(pts.length<3)pts=fallbackWorldPolygon(i);const cx=pts.reduce((a,p)=>a+p.x*1000,0)/pts.length,cy=pts.reduce((a,p)=>a+p.y*560,0)/pts.length;return `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size="18" font-weight="800" paint-order="stroke" stroke="#111" stroke-width="4">${esc(r.name)}</text>`;}).join('');
  const markerMarkup=markers.map(m=>`<circle cx="${Number(m.x)*1000}" cy="${Number(m.y)*560}" r="9" fill="${m.kind==='war'?'#ff4545':m.kind==='entity'?'#ef7676':m.kind==='discovery'?'#b99aff':m.kind==='rune'?'#7de0d2':'#f6c96d'}" stroke="#182333" stroke-width="4"/>`).join('');
  return `<svg id="world-map-svg" class="world-map-overlay" viewBox="${x} ${y} ${w} ${h}" aria-label="Regiões, biomas e pontos de ${esc(map?.name||'mapa')}"><rect width="1000" height="560" fill="transparent" pointer-events="all"/>${regionShapes}${biomeMarkup}${specialMarkup}${regionLabels}${markerMarkup}</svg>`;
}
function worldGeneratorPreparedKey(payload){return ['seed','name','scale','density','geography','biome_mix','extent_value','extent_unit'].map(key=>String(payload[key]??'')).join('|')+'|modules:'+JSON.stringify(Object.fromEntries(Object.entries(payload.module_seed_revisions||{}).sort(([a],[b])=>a.localeCompare(b))));}
function worldGeneratorProgressMarkup(progress={}){
  const percent=Math.max(0,Math.min(100,Number(progress.percent)||0));
  const phase=progress.phase||'local';
  const eyebrow=phase==='server'?'HYLEX WORLD ENGINE · VALIDAÇÃO E SALVAMENTO':`HYLEX WORLD ENGINE · ETAPA ${Math.max(1,Number(progress.stage)||1)}/8`;
  const detail=progress.detail||(phase==='server'?'A geração no navegador terminou. O servidor ainda está validando os dados e gravando o mundo; a conclusão só será informada após a confirmação do salvamento.':'O cálculo geográfico está sendo executado em uma thread separada. A preparação local não significa que o mundo já foi salvo.');
  return `<div class="world-engine-progress"><div class="world-engine-progress-head"><div><span class="eyebrow">${eyebrow}</span><strong>${esc(progress.label||'Preparando geração planetária')}</strong></div><b>${percent}%</b></div><div class="world-engine-progress-track"><span style="width:${percent}%"></span></div><small>${esc(detail)}</small></div>`;
}
function worldGeneratorEnsurePrepared(payload,target){
  const key=worldGeneratorPreparedKey(payload);
  if(worldPreparedGeneration?.key===key)return Promise.resolve(worldPreparedGeneration.result);
  if(!payload.seed){payload.seed=`HV-${crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase()}`;const seedInput=$('#world-generator-form')?.elements.seed;if(seedInput)seedInput.value=payload.seed;}
  return new Promise((resolve,reject)=>{
    if(typeof Worker==='undefined'){reject(new Error('Este navegador não oferece Web Workers. Atualize o navegador para gerar o planeta sem bloquear a interface.'));return;}
    const worker=new Worker('/world-generator.worker.js?v=0.25.31');let finished=false;
    const finish=(fn,value)=>{if(finished)return;finished=true;worker.terminate();fn(value);};
    if(target)target.innerHTML=worldGeneratorProgressMarkup({stage:1,percent:2,label:'Iniciando geração planetária'});
    worker.onmessage=event=>{const message=event.data||{};
      if(message.type==='progress'){if(target)target.innerHTML=worldGeneratorProgressMarkup(message);return;}
      if(message.type==='done'){const result=message.result;worldPreparedGeneration={key:worldGeneratorPreparedKey(payload),result};if(target)target.innerHTML=worldGeneratorProgressMarkup({stage:8,percent:96,label:'Preparação local concluída · aguardando validação',detail:'A geometria foi preparada no navegador. O servidor ainda precisa validar a prévia ou salvar o mundo.'});finish(resolve,result);return;}
      if(message.type==='error')finish(reject,new Error(message.error||'Falha na geração geográfica.'));
    };
    worker.onerror=event=>finish(reject,new Error(event.message||'O gerador geográfico foi interrompido.'));
    worker.postMessage(payload);
  });
}

function worldGeneratorPreviewMarkup(data,previewId='',revisions={}){
  const lore=data.lorePreview||{};
  const previewMarkers=[...(lore.settlements||[]).map(x=>({...x,kind:'settlement'})),...(lore.entities||[]).map(x=>({...x,kind:'entity'})),...(lore.discoveries||[]).map(x=>({name:x.title,x:x.point?.x,y:x.point?.y,kind:'discovery'}))];
  const civilizationNames=(lore.civilizations||[]).slice(0,6).map(x=>esc(x.name)).join(' · ');
  const specialNames=(lore.specialRegions||[]).slice(0,6).map(x=>esc(x.name)+' ('+esc(x.special_type)+')').join(' · ');
  const cultureNames=(lore.culturalRegions||[]).slice(0,6).map(x=>esc(x.culture_name||x.name)).join(' · ');
  const previewTerritoryCount=(data.landmasses||[]).reduce((total,land)=>total+(land.territories||[]).length,0);
  const previewSettlementCount=(lore.settlements||[]).length;
  const previewCultureCount=(lore.culturalRegions||[]).length;
  const layerStatus=(label,count,unit,emptyText)=>`<div class="world-preview-layer-status"><strong>${label}</strong><span class="${count?'is-present':'is-missing'}">${count?`${count} ${unit} na prévia.`:emptyText}</span></div>`;
  const loreSummary=`<section class="world-generation-lore-review"><div class="panel-head"><div><span class="eyebrow">DADOS REAIS DA PRÉVIA</span><h3>Povos, civilizações e regiões</h3></div></div><div class="world-generation-lore-stats"><span><b>${(lore.populations||[]).length}</b><small>grupos populacionais</small></span><span><b>${(lore.civilizations||[]).length}</b><small>civilizações</small></span><span><b>${(lore.culturalRegions||[]).length}</b><small>regiões culturais</small></span><span><b>${(lore.specialRegions||[]).length}</b><small>regiões especiais</small></span><span><b>${(lore.settlements||[]).length}</b><small>povoados / assentamentos</small></span><span><b>${(lore.entities||[]).length}</b><small>entidades</small></span></div><div class="world-preview-layer-status-list">${layerStatus('Territórios',previewTerritoryCount,'território(s)','Nenhum território foi gerado nesta prévia. Aprove e crie o mundo para gerar esta camada.')}${layerStatus('Povoados',previewSettlementCount,'povoado(s)','Nenhum povoado foi gerado nesta prévia. Aprove e crie o mundo para gerar esta camada.')}${layerStatus('Culturas',previewCultureCount,'região(ões) cultural(is)','Nenhuma região cultural foi gerada nesta prévia. Aprove e crie o mundo para gerar esta camada.')}</div><div class="world-generation-lore-examples">${civilizationNames?`<p><strong>Civilizações:</strong> ${civilizationNames}</p>`:''}${cultureNames?`<p><strong>Culturas:</strong> ${cultureNames}</p>`:''}${specialNames?`<p><strong>Regiões especiais:</strong> ${specialNames}</p>`:'<p><strong>Regiões especiais:</strong> Nenhuma gerada nesta prévia.</p>'}</div></section>`;
  const landRegions=(data.landmasses||[]).map((l,i)=>({id:`continent-${i}`,name:l.name,color:l.color,notes:'Continente',polygon_json:JSON.stringify(l.polygon)}));
  const islandRegions=(data.islands||[]).map((l,i)=>({id:`island-${i}`,name:l.name,color:l.color,notes:'Ilha',polygon_json:JSON.stringify(l.polygon)}));
  const topRegions=[...landRegions,...islandRegions];
  const allRegions=(data.landmasses||[]).flatMap((l,li)=>(l.territories||[]).map((t,ti)=>({id:`country-${li}-${ti}`,name:t.name,color:t.color,polygon_json:JSON.stringify(t.polygon)})));
  const allBiomes=(data.landmasses||[]).flatMap(l=>(l.biomes||[]).map(b=>({...b,polygon_json:JSON.stringify(b.polygon)})));const biomeClassCount=(data.physical?.biomeStats?.distribution||[]).filter(item=>Number(item.code)>0&&Number(item.cells)>0).length||allBiomes.length;
  const extentValue=Number(data.extent?.value||0).toLocaleString('pt-BR');
  const extentUnit=({'km':'km','million-km':'milhões de km','au':'UA','light-year':'anos-luz'})[data.extent?.unit]||'km';
  const previewMap={name:data.name,level:'world',readOnly:true,isPreview:true,region_data_json:JSON.stringify({generator:{version:12,algorithm:'HYLEX-WORLD-ENGINE-12-MODULE-SEEDS',seed:data.seed,module_seeds:data.moduleSeeds?.modules||{},scale:data.scale,density:data.density,geography:data.geography},physical:data.physical})};
  const moduleOptions=[['geology','Geologia'],['hydrology','Hidrologia'],['climate','Clima'],['continents','Continentes'],['territories','Territórios'],['geographic_regions','Regiões geográficas'],['biomes','Biomas'],['settlements','Assentamentos'],['peoples','Povos e raças'],['civilizations','Civilizações'],['ecology','Ecologia'],['cultures','Culturas'],['discoveries','Descobertas'],['special_regions','Regiões especiais']];
  return `<div class="world-preview-summary"><div><span class="eyebrow">PRÉVIA PROCEDURAL · HYLEX MAPS</span><strong>${esc(data.name)}</strong><small>${esc(data.scaleLabel)} · ${data.summary.continents||data.summary.landmasses} continentes · ${data.summary.islands||0} ilhas · ${previewTerritoryCount} territórios · ${data.summary.geographicRegions||0} regiões geográficas · ${data.summary.localAreas||0} áreas locais · ${biomeClassCount} classes de bioma · ${(lore.populations||[]).length} grupos de povos · ${(lore.civilizations||[]).length} civilizações · ${(lore.specialRegions||[]).length} regiões especiais · ${data.summary.plates||0} placas tectônicas · ${data.summary.riverSegments||0} redes fluviais · malha ${esc(data.summary.grid||'')} · extensão ${extentValue} ${extentUnit}</small></div><span class="badge gold">Seed ${esc(data.seed)}</span></div>${worldMapExplorerMarkup(previewMap,topRegions,allRegions,previewMarkers,allBiomes,lore.populations||[],true,lore.culturalRegions||[],lore.specialRegions||[])}${loreSummary}<section class="world-generation-review"><div><strong>Revisar módulos antes de aprovar</strong><small>Regenerar um módulo também atualiza automaticamente os módulos que dependem dele. A seed principal permanece igual.</small></div><div class="world-generation-module-actions"><select data-world-module-select aria-label="Módulo para regenerar">${moduleOptions.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select><button type="button" class="btn secondary" data-world-module-regenerate>↻ Regenerar módulo</button><button type="button" class="btn danger" data-world-preview-discard>Descartar prévia</button></div><small class="hint">Prévia pendente · ${Object.entries(revisions||{}).filter(([,v])=>Number(v)>0).length} módulo(s) com revisão alterada.</small></section><p class="hint">A prévia ainda não cria o mundo. Após revisar o mapa e os módulos, use “Aprovar e criar mundoâ€ no formulário.</p>`;
}

function worldBiomePanelMarkup(mapId,regions,biomes,admin){
  const regionNames=new Map((regions||[]).map(r=>[r.id,r.name]));
  const options=(regions||[]).map(r=>({value:r.id,label:r.name}));
  const cards=(biomes||[]).map(b=>{
    const hidden=['hidden','secret'].includes(b.visibility),hinted=b.visibility==='hinted';
    const family=WORLD_BIOME_FAMILY_LABELS[b.family]||'Bioma';
    let parseList=value=>{try{const v=JSON.parse(value||'[]');return Array.isArray(v)?v:[];}catch{return [];}};
    const flora=parseList(b.flora_json),fauna=parseList(b.fauna_json),resources=parseList(b.resources_json),traits=parseList(b.traits_json);
    const visibilityLabel=({public:'Público',hinted:'Sinais visíveis',hidden:'Oculto',secret:'Secreto'})[b.visibility]||'Público';
    const displayName=hinted&&!admin?'Sinais de ecossistema incomum':b.name;
    return `<article class="world-biome-card ${hidden?'is-secret':''}"><div class="world-biome-card-head"><span class="world-biome-swatch" style="background:${esc(b.color||'#5b8065')}"></span><div class="world-biome-card-title"><strong>${esc(displayName)}</strong><small>${esc(regionNames.get(b.region_id)||'Território não identificado')} · ${esc(family)}</small></div><span class="badge ${hidden?'muted':hinted?'gold':'success'}">${esc(visibilityLabel)}</span></div><div class="world-biome-stats"><span><small>Escala ecológica</small><strong>${esc(b.ecology_scale||'normal')}</strong></span><span><small>Perigo</small><strong>${b.danger_level==null?'Desconhecido':`${b.danger_level}/5`}</strong></span><span><small>Magia</small><strong>${b.magic_intensity==null?'—':`${b.magic_intensity}/100`}</strong></span><span><small>Fertilidade</small><strong>${b.fertility==null?'—':`${b.fertility}/100`}</strong></span></div><p>${esc(hinted&&!admin?b.player_description||'Há sinais de algo incomum.':b.player_description||'Bioma registrado no atlas.')}</p>${admin?`<div class="world-biome-master-data"><small><b>Clima:</b> ${esc(b.climate||'—')} · <b>Flora:</b> ${esc(flora.join(', ')||'—')}</small><small><b>Temperatura (índice):</b> ${b.mean_temperature==null?'—':`${Number(b.mean_temperature).toFixed(1)}/100`} · <b>Precipitação (índice):</b> ${b.annual_precipitation==null?'—':`${Number(b.annual_precipitation).toFixed(1)}/100`} · <b>Umidade:</b> ${b.moisture_index==null?'—':`${Number(b.moisture_index).toFixed(1)}/100`}</small><small><b>Altitude:</b> ${b.altitude_index==null?'—':`${Number(b.altitude_index).toFixed(1)}/100`} · <b>Declive:</b> ${b.slope_index==null?'—':`${Number(b.slope_index).toFixed(1)}/100`} · <b>Sazonalidade:</b> ${b.seasonal_variability==null?'—':`${Number(b.seasonal_variability).toFixed(1)}/100`} · <b>Heterogeneidade ambiental:</b> ${Number(b.transition_index||0)}/100</small><small><b>Fauna:</b> ${esc(fauna.join(', ')||'—')} · <b>Recursos:</b> ${esc(resources.join(', ')||'—')}</small><small><b>Características:</b> ${esc(traits.join(', ')||'—')}</small><small><b>Notas do Mestre:</b> ${esc(b.master_notes||'—')}</small></div><details class="world-biome-edit"><summary>Editar bioma</summary><form class="world-biome-update-form compact-form" data-biome-id="${esc(b.id)}">${field('Nome','name','text',b.name,'required')}${selectField('Tipo','subtype',WORLD_BIOME_OPTIONS,b.subtype)}${selectField('Visibilidade','visibility',[{value:'public',label:'Público'},{value:'hinted',label:'Sinais visíveis, natureza não revelada'},{value:'hidden',label:'Oculto'},{value:'secret',label:'Secreto — apenas Mestres'}],b.visibility)}${selectField('Escala ecológica','ecology_scale',[{value:'microscópica',label:'Microscópica'},{value:'minúscula',label:'Minúscula'},{value:'normal',label:'Normal'},{value:'grande',label:'Grande'},{value:'gigantesca',label:'Gigantesca'},{value:'colossal',label:'Colossal'},{value:'titânica',label:'Titânica'},{value:'variável',label:'Variável'}],b.ecology_scale||'normal')}${field('Perigo (1–5)','danger_level','number',b.danger_level,'min="1" max="5"')}${field('Intensidade mágica (0–100)','magic_intensity','number',b.magic_intensity,'min="0" max="100"')}${field('Fertilidade (0–100)','fertility','number',b.fertility,'min="0" max="100"')}${textarea('Descrição para jogadores','player_description',b.player_description||'')}${textarea('Notas exclusivas do Mestre','master_notes',b.master_notes||'')}<button class="btn secondary small">Salvar bioma</button></form></details><button type="button" class="btn danger small" data-world-biome-delete="${esc(b.id)}">Remover bioma</button>`:''}</article>`;
  }).join('');
  const covered=new Set((biomes||[]).map(b=>b.region_id));
  const missing=(regions||[]).filter(r=>!covered.has(r.id)).length;
  const generateControl=admin&&missing?`<div class="world-biome-generate-row"><div><strong>${missing} território(s) sem biomas</strong><small>Gera zonas ecológicas automaticamente apenas onde ainda não existem biomas.</small></div><select id="world-biome-mix" aria-label="Diversidade dos biomas"><option value="natural">Natural</option><option value="varied" selected>Variada</option><option value="fantastic">Fantástica</option></select><button type="button" class="btn primary" data-world-biome-generate="${esc(mapId)}">${icon('wand',15)} Gerar biomas</button></div>`:admin?`<div class="notice blue">Todos os territórios deste nível já possuem biomas. Você ainda pode adicionar zonas extras manualmente.</div>`:'';
  const form=admin?`<details class="panel world-editor world-biome-create"><summary>＋ Adicionar bioma a um território</summary>${options.length?`<form id="world-biome-form" class="form-grid"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',options,options[0].value)}${field('Nome personalizado (opcional)','name','text','','maxlength="120"')}${selectField('Tipo de bioma','subtype',WORLD_BIOME_OPTIONS,'temperate-forest')}${selectField('Visibilidade','visibility',[{value:'public',label:'Público'},{value:'hinted',label:'Sinais visíveis, natureza não revelada'},{value:'hidden',label:'Oculto'},{value:'secret',label:'Secreto — apenas Mestres'}],'public')}${selectField('Escala ecológica','ecology_scale',[{value:'microscópica',label:'Microscópica'},{value:'minúscula',label:'Minúscula'},{value:'normal',label:'Normal'},{value:'grande',label:'Grande'},{value:'gigantesca',label:'Gigantesca'},{value:'colossal',label:'Colossal'},{value:'titânica',label:'Titânica'},{value:'variável',label:'Variável'}],'normal')}${field('Perigo (1–5)','danger_level','number','2','min="1" max="5"')}${field('Intensidade mágica (0–100)','magic_intensity','number','10','min="0" max="100"')}${field('Fertilidade (0–100)','fertility','number','60','min="0" max="100"')}${textarea('Descrição pública','player_description','')}${textarea('Notas exclusivas do Mestre','master_notes','')}<div class="full"><button class="btn primary">Adicionar bioma</button><small class="hint">A forma e a posição da nova zona são calculadas automaticamente dentro do território escolhido.</small></div></form>`:empty('Cadastre primeiro uma região territorial para associar um bioma.')}</details>`:'';
  return `<section class="panel world-biomes-panel"><div class="panel-head"><div><span class="eyebrow">ECOLOGIA DO MUNDO</span><h2>Biomas</h2></div><span class="badge">${(biomes||[]).length}</span></div><p class="hint">As cores mostram as zonas ecológicas sobre as divisões territoriais. Biomas secretos ficam visíveis somente aos Mestres.</p>${generateControl}${cards?`<div class="world-biome-grid">${cards}</div>`:empty('Nenhum bioma visível neste nível do atlas.')}${form}</section>`;
}
function worldSpecialRegionsPanelMarkup(mapId,regions,specialRegions,admin){
  const types=[{value:'anomaly',label:'Anomalia mágica'},{value:'cursed',label:'Amaldiçoada'},{value:'divine',label:'Território divino'},{value:'demonic',label:'Território demoníaco'},{value:'spatial_distortion',label:'Distorção espacial'},{value:'dimensional_overlap',label:'Dimensão sobreposta'},{value:'forbidden',label:'Terra proibida'},{value:'temporal',label:'Anomalia temporal'},{value:'sacred',label:'Sagrada'},{value:'corrupted',label:'Corrompida'},{value:'physical_law',label:'Leis físicas alteradas'},{value:'other',label:'Outra'}];
  const scopes=[{value:'local',label:'Local'},{value:'regional',label:'Regional'},{value:'continental',label:'Continental'},{value:'global',label:'Global'}],vis=[{value:'public',label:'Pública'},{value:'hinted',label:'Pistas sem revelar a natureza'},{value:'hidden',label:'Oculta'},{value:'secret',label:'Secreta — apenas Mestres'}];
  const labels=Object.fromEntries(types.map(t=>[t.value,t.label]));
  const cards=(specialRegions||[]).map(r=>`<article class="world-lore-card ${['hidden','secret'].includes(r.visibility)?'is-secret':''}"><div class="world-lore-card-head"><div><strong>${esc(r.name)}</strong><small>${esc(labels[r.special_type]||'Região especial')} · ${esc(r.effect_scope||'regional')}</small></div><span class="badge ${r.visibility==='hinted'?'gold':r.visibility==='secret'||r.visibility==='hidden'?'muted':'success'}">${esc(({public:'Pública',hinted:'Pistas',hidden:'Oculta',secret:'Secreta'})[r.visibility]||'Pública')}</span></div><div class="world-lore-facts"><span><small>Intensidade</small><b>${r.intensity==null?'Desconhecida':`${r.intensity}/100`}</b></span><span><small>Perigo</small><b>${r.danger_level==null?'Desconhecido':`${r.danger_level}/10`}</b></span></div><p>${esc(r.player_description||'Uma região com propriedades incomuns.')}</p>${admin?`<small class="muted">Entrada: ${esc(r.entry_conditions||'Sem condição definida')}</small><details><summary>Editar região especial</summary><form class="world-special-region-update-form form-grid compact-form" data-special-region-id="${esc(r.id)}">${field('Nome','name','text',r.name,'required')}${selectField('Natureza','special_type',types,r.special_type)}${selectField('Escala de efeito','effect_scope',scopes,r.effect_scope)}${field('Intensidade (0–100)','intensity','number',r.intensity,'min="0" max="100"')}${field('Perigo (0–10)','danger_level','number',r.danger_level,'min="0" max="10"')}${selectField('Visibilidade','visibility',vis,r.visibility)}${textarea('Polígono (JSON x/y entre 0 e 1)','polygon_json',worldLorePretty(r.polygon_json))}${textarea('Regras locais (JSON)','rules_json',worldLorePretty(r.rules_json))}${textarea('Efeitos (JSON)','effects_json',worldLorePretty(r.effects_json))}${textarea('Condições de entrada','entry_conditions',r.entry_conditions||'')}${textarea('Descrição para jogadores','player_description',r.player_description||'')}${textarea('Notas do Mestre','master_notes',r.master_notes||'')}<button class="btn secondary small">Salvar região especial</button></form></details><button class="btn danger small" data-world-special-delete="${esc(r.id)}">Excluir região</button>`:''}</article>`).join('');
  const form=admin?`<details class="world-editor"><summary>＋ Criar região especial</summary><form id="world-special-region-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território de referência (opcional)','region_id',[{value:'',label:'Sem vínculo territorial'}].concat((regions||[]).map(r=>({value:r.id,label:r.name}))), '')}${field('Nome','name','text','','required')}${selectField('Natureza','special_type',types,'anomaly')}${selectField('Escala de efeito','effect_scope',scopes,'regional')}${field('Intensidade (0–100)','intensity','number','50','min="0" max="100"')}${field('Perigo (0–10)','danger_level','number','1','min="0" max="10"')}${selectField('Visibilidade','visibility',vis,'public')}${textarea('Polígono (JSON x/y entre 0 e 1)','polygon_json','[{"x":0.35,"y":0.35},{"x":0.55,"y":0.35},{"x":0.52,"y":0.55},{"x":0.36,"y":0.52}]')}${textarea('Regras locais (JSON)','rules_json','{}')}${textarea('Efeitos (JSON)','effects_json','{}')}${textarea('Condições de entrada','entry_conditions','')}${textarea('Descrição para jogadores','player_description','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary small">Criar região especial</button><small class="hint">O polígono é independente das fronteiras políticas e pode se sobrepor a biomas, culturas e outras regiões especiais.</small></form></details>`:'';
  return `<section class="panel world-lore-panel"><div class="panel-head"><div><span class="eyebrow">ANOMALIAS E TERRITÓRIOS ÚNICOS</span><h2>Regiões especiais</h2><p class="hint">Áreas com regras, efeitos ou propriedades próprias. A camada pode ser desligada no Hylex Maps.</p></div><span class="badge">${(specialRegions||[]).length}</span></div>${cards?`<div class="world-lore-grid">${cards}</div>`:'<p class="hint">Nenhuma região especial cadastrada neste mapa.</p>'}${form}</section>`;
}
function worldLorePretty(value){try{return JSON.stringify(typeof value==='string'?JSON.parse(value):value||{},null,2);}catch{return String(value||'{}');}}
function worldLorePanelMarkup(mapId,regions,data,admin){
  const regionOptions=(regions||[]).map(r=>({value:r.id,label:r.name}));
  const parse=v=>{try{const x=typeof v==='string'?JSON.parse(v):v;return x&&typeof x==='object'?x:{};}catch{return {};}};
  const visibilityOptions=[{value:'public',label:'Público'},{value:'hinted',label:'Sinais visíveis, identidade oculta'},{value:'hidden',label:'Oculto'},{value:'secret',label:'Secreto — apenas Mestres'}];
  const visibilityLabel=v=>({public:'Público',hinted:'Pistas',hidden:'Oculto',secret:'Secreto'})[v]||'Público';
  const regionName=id=>regionOptions.find(r=>r.value===id)?.label||'Território não identificado';
  const civilizations=(data.civilizations||[]).map(c=>`<article class="world-lore-card ${['hidden','secret'].includes(c.visibility)?'is-secret':''}"><div class="world-lore-card-head"><div><strong>${esc(c.name)}</strong><small>${esc(c.species||'Povo desconhecido')} · ${esc(regionName(c.region_id))}</small></div><span class="badge ${c.visibility==='secret'||c.visibility==='hidden'?'muted':c.visibility==='hinted'?'gold':'success'}">${visibilityLabel(c.visibility)}</span></div><div class="world-lore-facts"><span><small>População</small><b>${c.population_estimate==null?'Não conhecida':Number(c.population_estimate).toLocaleString('pt-BR')}</b></span><span><small>Tipo</small><b>${esc(c.civilization_type||'—')}</b></span><span><small>Governo</small><b>${esc(c.government||'Não identificado')}</b></span><span><small>Relação</small><b>${esc(c.disposition||'—')}</b></span></div><p>${esc(c.player_description||'')}</p>${(data.populationRegions||[]).filter(p=>p.civilization_id===c.id).length?`<div class="world-civilization-peoples"><small><b>Povos vinculados:</b> ${(data.populationRegions||[]).filter(p=>p.civilization_id===c.id).map(p=>esc(p.subrace||p.race)+' · '+esc(({indigenous:'originário',majority:'maioria',minority:'minoria',diaspora:'diáspora',nomadic:'nômade',seasonal:'sazonal',isolated:'isolado'})[p.distribution_type]||p.distribution_type)).join(' · ')}</small></div>`:''}${admin?`<details><summary>Dados completos / Editar</summary><div class="world-lore-master-data"><small><b>Cultura:</b> ${esc(c.culture||'—')}</small><small><b>Estrutura social:</b> ${esc(c.social_structure||'—')}</small><small><b>Tecnologia:</b> ${esc(c.technology_level||'—')}</small><small><b>Condições de revelação:</b><pre>${esc(worldLorePretty(c.reveal_conditions_json))}</pre></small><small><b>Notas do Mestre:</b> ${esc(c.master_notes||'—')}</small></div><form class="world-civilization-update-form form-grid compact-form" data-civilization-id="${esc(c.id)}">${field('Nome','name','text',c.name,'required')}${field('Espécie','species','text',c.species)}${selectField('Tipo','civilization_type',[{value:'surface',label:'Superfície'},{value:'underground',label:'Subterrânea'},{value:'nomadic',label:'Nômade'},{value:'hidden',label:'Oculta'},{value:'isolated',label:'Isolada'},{value:'submerged',label:'Submersa'},{value:'aerial',label:'Aérea'}],c.civilization_type)}${field('População estimada','population_estimate','number',c.population_estimate)}${field('Governo','government','text',c.government)}${field('Estrutura social','social_structure','text',c.social_structure)}${field('Cultura','culture','text',c.culture)}${selectField('Disposição','disposition',[{value:'friendly',label:'Amigável'},{value:'neutral',label:'Neutra'},{value:'wary',label:'Desconfiada'},{value:'hostile',label:'Hostil'},{value:'unknown',label:'Desconhecida'}],c.disposition)}${field('Tecnologia','technology_level','text',c.technology_level)}${selectField('Visibilidade','visibility',visibilityOptions,c.visibility)}${field('Nome público','player_name','text',c.player_name)}<div class="full">${textarea('Descrição dos jogadores','player_description',c.player_description||'')}${textarea('Condições de revelação (JSON)','reveal_conditions_json',worldLorePretty(c.reveal_conditions_json))}${textarea('Notas exclusivas do Mestre','master_notes',c.master_notes||'')}</div><button class="btn secondary small">Salvar civilização</button></form><button class="btn danger small" data-world-civilization-delete="${esc(c.id)}">Excluir civilização</button></details>`:''}</article>`).join('');
  const culturalRegions=(data.culturalRegions||[]).map(c=>{let traditions=[];try{traditions=typeof c.traditions_json==='string'?JSON.parse(c.traditions_json):c.traditions_json||[];}catch{}return `<article class="world-lore-card"><div class="world-lore-card-head"><div><strong>${esc(c.name||'Área cultural')}</strong><small>${esc(c.culture_name||'Cultura não identificada')} · ${esc(c.cultural_scope||'regional')}</small></div><span class="badge ${c.visibility==='hinted'?'gold':c.visibility==='secret'?'muted':'success'}">${visibilityLabel(c.visibility)}</span></div><div class="world-lore-facts"><span><small>Idioma</small><b>${esc(c.language||'—')}</b></span><span><small>Religião</small><b>${esc(c.religion||'—')}</b></span></div><p>${esc(c.player_description||'')}</p>${admin?`<div class="world-lore-master-data"><small><b>Tradições:</b> ${esc((Array.isArray(traditions)?traditions:[]).join(', ')||'—')}</small><small><b>Área:</b> polígono próprio, independente de soberania.</small><small><b>Notas:</b> ${esc(c.master_notes||'—')}</small></div><details><summary>Editar área cultural</summary><form class="world-cultural-region-update-form form-grid compact-form" data-culture-id="${esc(c.id)}">${field('Nome','name','text',c.name,'required')}${field('Identidade cultural','culture_name','text',c.culture_name)}${field('Idioma','language','text',c.language)}${field('Religião','religion','text',c.religion)}${selectField('Alcance','cultural_scope',[{value:'local',label:'Local'},{value:'regional',label:'Regional'},{value:'transregional',label:'Transregional'},{value:'diaspora',label:'Diáspora'}],c.cultural_scope)}${selectField('Visibilidade','visibility',visibilityOptions,c.visibility)}${textarea('Tradições (JSON array)','traditions_json',JSON.stringify(traditions||[],null,2))}${textarea('Descrição pública','player_description',c.player_description||'')}${textarea('Notas do Mestre','master_notes',c.master_notes||'')}<button class="btn secondary small">Salvar área cultural</button></form></details><button class="btn danger small" data-world-culture-delete="${esc(c.id)}">Excluir área cultural</button>`:''}</article>`;}).join('');
  const populations=(data.populationRegions||[]).map(p=>`<article class="world-lore-card"><div class="world-lore-card-head"><div><strong>${esc(p.name||p.race||'Povo não identificado')}</strong><small>${esc(regionName(p.region_id))}${(data.civilizations||[]).some(c=>c.id===p.civilization_id)?' · '+esc((data.civilizations||[]).find(c=>c.id===p.civilization_id)?.name):''} · ${esc(({indigenous:'Povo originário',majority:'Maioria',minority:'Minoria',diaspora:'Diáspora',nomadic:'Nômade',seasonal:'Sazonal',isolated:'Isolado',unknown:'Presença não identificada'})[p.distribution_type]||p.distribution_type||'População')}</small></div><span class="badge ${p.visibility==='hinted'?'gold':'success'}">${visibilityLabel(p.visibility)}</span></div><div class="world-lore-facts"><span><small>População estimada</small><b>${p.population_estimate==null?'Não conhecida':Number(p.population_estimate).toLocaleString('pt-BR')}</b></span><span><small>Participação regional</small><b>${p.share_percent==null?'—':`${Number(p.share_percent).toFixed(1)}%`}</b></span><span><small>Área de influência</small><b>${Number(p.influence_radius||0).toFixed(3)}</b></span><span><small>Posição relativa</small><b>${Number(p.x||0).toFixed(2)}, ${Number(p.y||0).toFixed(2)}</b></span></div>${p.adaptation?`<p>${esc(p.adaptation)}</p>`:''}${admin?`<details><summary>Editar distribuição</summary><form class="world-population-update-form form-grid compact-form" data-population-id="${esc(p.id)}">${field('Nome da região de povo','name','text',p.name||'')}${selectField('Civilização associada (opcional)','civilization_id',[{value:'',label:'Sem vínculo'}].concat((data.civilizations||[]).map(c=>({value:c.id,label:c.name}))),p.civilization_id||'')}${field('Raça / povo','race','text',p.race,'required')}${field('Sub-raça','subrace','text',p.subrace||'')}${selectField('Tipo de distribuição','distribution_type',[{value:'indigenous',label:'Originária'},{value:'majority',label:'Maioria'},{value:'minority',label:'Minoria'},{value:'diaspora',label:'Diáspora'},{value:'nomadic',label:'Nômade'},{value:'seasonal',label:'Sazonal'},{value:'isolated',label:'Isolada'}],p.distribution_type)}${field('População estimada','population_estimate','number',p.population_estimate)}${field('Participação (%)','share_percent','number',p.share_percent,'min="0" max="100" step="0.1"')}${field('Centro X','x','number',p.x,'min="0" max="1" step="0.001"')}${field('Centro Y','y','number',p.y,'min="0" max="1" step="0.001"')}${field('Raio de influência','influence_radius','number',p.influence_radius,'min="0" max="1" step="0.001"')}${selectField('Visibilidade','visibility',visibilityOptions,p.visibility)}<div class="full">${textarea('Adaptação regional','adaptation',p.adaptation||'')}${textarea('Observações culturais','culture_note',p.culture_note||'')}</div><button class="btn secondary small">Salvar distribuição</button></form><button class="btn danger small" data-world-population-delete="${esc(p.id)}">Excluir distribuição</button></details>`:''}</article>`).join('');
  const settlements=(data.settlements||[]).map(s=>`<article class="world-lore-card"><div class="world-lore-card-head"><div><strong>${esc(s.name)}</strong><small>${esc(s.settlement_type||'Assentamento')} · ${esc(regionName(s.region_id))}</small></div><span class="badge ${s.visibility==='hinted'?'gold':'success'}">${visibilityLabel(s.visibility)}</span></div><div class="world-lore-facts"><span><small>Estado superficial</small><b>${esc(s.surface_status||'—')}</b></span><span><small>População</small><b>${s.population_estimate==null?'Desconhecida':Number(s.population_estimate).toLocaleString('pt-BR')}</b></span><span><small>Infraestrutura</small><b>${s.infrastructure==null?'—':`${s.infrastructure}/100`}</b></span><span><small>Prosperidade</small><b>${s.prosperity==null?'—':`${s.prosperity}/100`}</b></span></div><p>${esc(s.player_description||'')}</p>${admin?`<details><summary>Dados do Mestre / Editar</summary><div class="world-lore-master-data"><small><b>Disfarce:</b> ${esc(s.concealment||'—')} · <b>Acesso:</b> ${esc(s.access_conditions||'—')}</small><small><b>Notas:</b> ${esc(s.master_notes||'—')}</small><small><b>Coordenadas:</b> ${Number(s.x||0).toFixed(3)}, ${Number(s.y||0).toFixed(3)}</small></div><form class="world-settlement-update-form form-grid compact-form" data-settlement-id="${esc(s.id)}">${field('Nome','name','text',s.name,'required')}${selectField('Território','region_id',regionOptions,s.region_id)}${selectField('Civilização','civilization_id',[{value:'',label:'Sem vínculo'}].concat((data.civilizations||[]).map(c=>({value:c.id,label:c.name}))),s.civilization_id||'')}${field('Coordenada X','x','number',s.x,'min="0" max="1" step="0.001"')}${field('Coordenada Y','y','number',s.y,'min="0" max="1" step="0.001"')}${selectField('Tipo','settlement_type',[{value:'metropolis',label:'Metrópole'},{value:'city',label:'Cidade'},{value:'town',label:'Povoado grande'},{value:'village',label:'Vila'},{value:'outpost',label:'Posto avançado'},{value:'ruins',label:'Ruínas'},{value:'underground-city',label:'Cidade subterrânea'},{value:'camp',label:'Acampamento'},{value:'sanctuary',label:'Santuário'},{value:'hidden-site',label:'Local oculto'}],s.settlement_type)}${selectField('Estado','surface_status',[{value:'inhabited',label:'Habitado'},{value:'abandoned',label:'Abandonado'},{value:'ruins',label:'Ruínas'},{value:'hidden',label:'Escondido'},{value:'underground',label:'Subterrâneo'},{value:'nomadic',label:'Nômade'},{value:'sealed',label:'Selado'}],s.surface_status)}${selectField('Disfarce','concealment',[{value:'none',label:'Nenhum'},{value:'disguised',label:'Disfarçado'},{value:'underground',label:'Subterrâneo'},{value:'magical',label:'Mágico'},{value:'illusory',label:'Ilusório'},{value:'remote',label:'Remoto'},{value:'sealed',label:'Selado'}],s.concealment)}${field('População','population_estimate','number',s.population_estimate)}${field('Infraestrutura (0–100)','infrastructure','number',s.infrastructure)}${field('Prosperidade (0–100)','prosperity','number',s.prosperity)}${selectField('Visibilidade','visibility',visibilityOptions,s.visibility)}${field('Nome público','player_name','text',s.player_name)}<div class="full">${textarea('Descrição dos jogadores','player_description',s.player_description||'')}${textarea('Condições de acesso','access_conditions',s.access_conditions||'')}${textarea('Notas do Mestre','master_notes',s.master_notes||'')}</div><button class="btn secondary small">Salvar assentamento</button></form><button class="btn danger small" data-world-settlement-delete="${esc(s.id)}">Excluir assentamento</button></details>`:''}</article>`).join('');
  const networks=(data.runeNetworks||[]).map(n=>{const nodes=(data.runeNodes||[]).filter(x=>x.network_id===n.id);return `<article class="world-lore-card is-secret"><div class="world-lore-card-head"><div><strong>${esc(n.name)}</strong><small>${esc(n.network_type||'Rede')} · ${nodes.length} ponto(s) rúnico(s)</small></div><span class="badge muted">${visibilityLabel(n.visibility)}</span></div>${admin?`<p><b>Ativação:</b> ${esc(n.activation_requirement||'—')}</p><p><b>Regra de acesso:</b> ${esc(n.access_rule||'—')}</p><div class="world-rune-node-list">${nodes.map(x=>`<div><strong>${esc(x.name)}</strong><small>${esc(x.status)} · ${Number(x.x).toFixed(3)}, ${Number(x.y).toFixed(3)}</small><p>${esc(x.activation_hint||'')}</p></div>`).join('')}</div><p>${esc(n.master_notes||'')}</p><button class="btn danger small" data-world-rune-network-delete="${esc(n.id)}">Excluir rede e runas</button>`:''}</article>`;}).join('');
  const entities=(data.entities||[]).map(e=>{const personality=parse(e.personality_json),behavior=parse(e.behavior_json),lifecycle=parse(e.lifecycle_json),reward=parse(e.reward_json);return `<article class="world-lore-card ${e.entity_kind==='boss'?'is-boss':''}"><div class="world-lore-card-head"><div><strong>${esc(e.name)}</strong><small>${esc(e.species||'Entidade')} · ${esc(e.classification||e.entity_kind||'')}</small></div><span class="badge ${Number(e.threat_level)>=8?'danger':Number(e.threat_level)>=5?'gold':'success'}">Ameaça ${e.threat_level}/10</span></div><p>${esc(e.player_description||'')}</p>${admin?`<div class="world-lore-facts"><span><small>Temperamento</small><b>${esc(e.temperament||'—')}</b></span><span><small>Ciclo atual</small><b>${esc(e.cycle_state||'—')}</b></span><span><small>Retorno / próximo ciclo</small><b>${esc(e.next_cycle_at||'Não definido')}</b></span><span><small>Ovo disponível</small><b>${esc(e.egg_available_at||'Não aplicável')}</b></span></div><div class="world-lore-master-data"><small><b>Personalidade:</b><pre>${esc(worldLorePretty(personality))}</pre></small><small><b>Comportamento:</b><pre>${esc(worldLorePretty(behavior))}</pre></small><small><b>Ciclo de vida:</b><pre>${esc(worldLorePretty(lifecycle))}</pre></small><small><b>Recompensa:</b><pre>${esc(worldLorePretty(reward))}</pre></small><small><b>Notas:</b> ${esc(e.master_notes||'—')}</small></div><details><summary>Editar entidade</summary><form class="world-entity-update-form form-grid compact-form" data-entity-id="${esc(e.id)}">${field('Nome','name','text',e.name,'required')}${field('Espécie','species','text',e.species)}${selectField('Tipo','entity_kind',[{value:'creature',label:'Criatura'},{value:'boss',label:'Chefe'},{value:'guardian',label:'Guardião'},{value:'phenomenon',label:'Fenômeno'}],e.entity_kind)}${field('Classificação','classification','text',e.classification)}${field('Ameaça (1–10)','threat_level','number',e.threat_level,'min="1" max="10"')}${field('Temperamento','temperament','text',e.temperament)}${field('Estado do ciclo','cycle_state','text',e.cycle_state)}${field('Próximo ciclo (ISO/data)','next_cycle_at','text',e.next_cycle_at||'')}${field('Disponibilidade do ovo (ISO/data)','egg_available_at','text',e.egg_available_at||'')}${selectField('Visibilidade','visibility',visibilityOptions,e.visibility)}<div class="full">${textarea('Personalidade (JSON)','personality_json',worldLorePretty(personality))}${textarea('Comportamento (JSON)','behavior_json',worldLorePretty(behavior))}${textarea('Ciclo de vida (JSON)','lifecycle_json',worldLorePretty(lifecycle))}${textarea('Recompensas (JSON)','reward_json',worldLorePretty(reward))}${textarea('Descrição pública','player_description',e.player_description||'')}${textarea('Notas do Mestre','master_notes',e.master_notes||'')}</div><button class="btn secondary small">Salvar entidade</button></form></details><div class="world-entity-actions"><button class="btn secondary small" type="button" data-world-entity-advance="${esc(e.id)}">Avançar etapa do ciclo</button><button class="btn danger small" data-world-entity-delete="${esc(e.id)}">Excluir entidade</button></div>`:''}</article>`;}).join('');
  const discoveries=(data.discoveries||[]).map(d=>{const records=(data.discoveryRecords||[]).filter(r=>r.discovery_id===d.id);return `<article class="world-lore-card ${['hidden','secret'].includes(d.visibility)?'is-secret':''}"><div class="world-lore-card-head"><div><strong>${esc(admin?d.title:(d.status==='discovered'?d.title:'Descoberta possível'))}</strong><small>${esc(d.discovery_type||'Descoberta')} · ${esc(regionName(d.region_id))}</small></div><span class="badge ${d.status==='discovered'?'success':d.visibility==='hinted'?'gold':'muted'}">${esc(d.status==='discovered'?'Descoberta':visibilityLabel(d.visibility))}</span></div><p>${esc(d.player_hint||'')}</p>${admin?`<div class="world-lore-facts"><span><small>Observação</small><b>CD ${d.observation_dc}</b></span><span><small>Investigação</small><b>CD ${d.investigation_dc}</b></span><span><small>Magia</small><b>CD ${d.magic_dc}</b></span><span><small>Estado</small><b>${esc(d.status)}</b></span></div><div class="world-lore-master-data"><small><b>Condições:</b><pre>${esc(worldLorePretty(d.conditions_json))}</pre></small><small><b>Recompensa:</b><pre>${esc(worldLorePretty(d.reward_json))}</pre></small><small><b>Notas:</b> ${esc(d.master_notes||'—')}</small>${records.length?`<small><b>Histórico de descobertas:</b>${records.map(r=>`<br>• ${esc(r.character_name||'Personagem não informado')} — ${esc(r.outcome)} (${esc(r.method||'método não informado')})`).join('')}</small>`:''}</div><form class="world-discovery-record-form compact-form" data-discovery-id="${esc(d.id)}">${field('Personagem','character_name','text','','maxlength="140"')}${field('Método/teste','method','text','Observação / Investigação')}${selectField('Resultado','outcome',[{value:'success',label:'Sucesso'},{value:'partial',label:'Sucesso parcial'},{value:'failed',label:'Falha'},{value:'master-granted',label:'Revelação pelo Mestre'}],'success')}${field('Observações','notes','text','') }<button class="btn secondary small">Registrar resultado</button></form><details><summary>Editar descoberta</summary><form class="world-discovery-update-form form-grid compact-form" data-discovery-id="${esc(d.id)}">${field('Título','title','text',d.title,'required')}${field('Tipo','discovery_type','text',d.discovery_type)}${selectField('Status','status',[{value:'undiscovered',label:'Não descoberta'},{value:'discovered',label:'Descoberta'},{value:'sealed',label:'Selada'},{value:'expired',label:'Expirada'}],d.status)}${selectField('Visibilidade','visibility',visibilityOptions,d.visibility)}${field('CD observação','observation_dc','number',d.observation_dc)}${field('CD investigação','investigation_dc','number',d.investigation_dc)}${field('CD magia','magic_dc','number',d.magic_dc)}<div class="full">${textarea('Condições (JSON)','conditions_json',worldLorePretty(d.conditions_json))}${textarea('Recompensa (JSON)','reward_json',worldLorePretty(d.reward_json))}${textarea('Referências que serão reveladas (JSON)','reveals_json',worldLorePretty(d.reveals_json))}${textarea('Pista pública','player_hint',d.player_hint||'')}${textarea('Notas do Mestre','master_notes',d.master_notes||'')}</div><button class="btn secondary small">Salvar descoberta</button></form></details><button class="btn danger small" data-world-discovery-delete="${esc(d.id)}">Excluir descoberta</button>`:''}</article>`;}).join('');
  const missing=(regions||[]).filter(r=>!['civilizations','populationRegions','settlements','runeNetworks','entities','discoveries'].some(k=>(data[k]||[]).some(x=>x.region_id===r.id))).length;
  const generate=admin&&missing?`<div class="world-lore-generate"><div><strong>${missing} território(s) aguardando distribuição populacional e conteúdo</strong><small>Preenche apenas territórios sem conteúdo procedural. Dados existentes são preservados.</small></div><button type="button" class="btn primary" data-world-lore-generate="${esc(mapId)}">${icon('wand',15)} Gerar conteúdo deste mapa</button></div>`:'';
  const forms=admin&&regionOptions.length?`<div class="world-lore-create-grid">
    <details class="world-editor"><summary>＋ Distribuição de povo / minoria</summary><form id="world-population-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0].value)}${field('Nome da região de povo','name','text','')}${selectField('Civilização associada (opcional)','civilization_id',[{value:'',label:'Sem vínculo'}].concat((data.civilizations||[]).map(c=>({value:c.id,label:c.name}))), '')}${field('Raça / povo','race','text','','required')}${field('Sub-raça','subrace')}${selectField('Tipo de distribuição','distribution_type',[{value:'indigenous',label:'Originária'},{value:'majority',label:'Maioria'},{value:'minority',label:'Minoria'},{value:'diaspora',label:'Diáspora'},{value:'nomadic',label:'Nômade'},{value:'seasonal',label:'Sazonal'},{value:'isolated',label:'Isolada'}],'minority')}${field('População estimada','population_estimate','number','0')}${field('Participação (%)','share_percent','number','0','min="0" max="100" step="0.1"')}${field('Centro X','x','number','0.5','min="0" max="1" step="0.001"')}${field('Centro Y','y','number','0.5','min="0" max="1" step="0.001"')}${field('Raio de influência','influence_radius','number','0.08','min="0" max="1" step="0.001"')}${selectField('Visibilidade','visibility',visibilityOptions,'public')}${textarea('Adaptação regional','adaptation','')}${textarea('Observações culturais','culture_note','')}<button class="btn primary">Cadastrar distribuição</button></form></details>
    <details class="world-editor"><summary>＋ Civilização</summary><form id="world-civilization-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0].value)}${field('Nome','name','text','','required')}${field('Espécie / povo','species')}${selectField('Tipo','civilization_type',[{value:'surface',label:'Superfície'},{value:'underground',label:'Subterrânea'},{value:'nomadic',label:'Nômade'},{value:'hidden',label:'Oculta'},{value:'isolated',label:'Isolada'},{value:'submerged',label:'Submersa'},{value:'aerial',label:'Aérea'}],'surface')}${field('População','population_estimate','number','0')}${field('Governo','government')}${field('Disposição','disposition','text','neutral')}${selectField('Visibilidade','visibility',visibilityOptions,'public')}${field('Nome público','player_name')}${textarea('Descrição pública','player_description','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary">Criar civilização</button></form></details>
    <details class="world-editor"><summary>＋ Área cultural / influência</summary><form id="world-cultural-region-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território de referência (opcional)','region_id',[{value:'',label:'Sem vínculo territorial'}].concat(regionOptions),'')}${selectField('Civilização associada (opcional)','civilization_id',[{value:'',label:'Sem civilização vinculada'}].concat((data.civilizations||[]).map(c=>({value:c.id,label:c.name}))), '')}${field('Nome da área','name','text','','required')}${field('Identidade cultural','culture_name')}${field('Idioma predominante','language')}${field('Religião / crença','religion')}${selectField('Alcance cultural','cultural_scope',[{value:'local',label:'Local'},{value:'regional',label:'Regional'},{value:'transregional',label:'Transregional'},{value:'diaspora',label:'Diáspora'}],'regional')}${selectField('Visibilidade','visibility',visibilityOptions,'public')}${textarea('Tradições (JSON array)','traditions_json','[\"festivais sazonais\",\"tradição oral\"]')}${textarea('Polígono (JSON com pontos x/y entre 0 e 1)','polygon_json','[{\"x\":0.35,\"y\":0.35},{\"x\":0.55,\"y\":0.35},{\"x\":0.52,\"y\":0.55},{\"x\":0.36,\"y\":0.52}]')}${textarea('Descrição pública','player_description','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary">Criar área cultural</button><small class="hint">O polígono pode atravessar fronteiras e se sobrepor a outras áreas culturais.</small></form></details>
    <details class="world-editor"><summary>＋ Assentamento</summary><form id="world-settlement-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0].value)}${selectField('Civilização (opcional)','civilization_id',[{value:'',label:'Sem vínculo'}].concat((data.civilizations||[]).map(c=>({value:c.id,label:c.name}))), '')}${field('Nome','name','text','','required')}${field('Coordenada X (opcional)','x','number','','min="0" max="1" step="0.001"')}${field('Coordenada Y (opcional)','y','number','','min="0" max="1" step="0.001"')}<small class="hint full">Sem coordenadas, o ponto é escolhido dentro do território. Se informar X/Y, ambos devem estar dentro do polígono.</small>${selectField('Tipo','settlement_type',[{value:'metropolis',label:'Metrópole'},{value:'city',label:'Cidade'},{value:'town',label:'Povoado grande'},{value:'village',label:'Vila'},{value:'outpost',label:'Posto avançado'},{value:'ruins',label:'Ruínas'},{value:'underground-city',label:'Cidade subterrânea'},{value:'camp',label:'Acampamento'},{value:'sanctuary',label:'Santuário'},{value:'hidden-site',label:'Local oculto'}],'village')}${selectField('Estado','surface_status',[{value:'inhabited',label:'Habitado'},{value:'abandoned',label:'Abandonado'},{value:'ruins',label:'Ruínas'},{value:'hidden',label:'Escondido'},{value:'underground',label:'Subterrâneo'},{value:'nomadic',label:'Nômade'},{value:'sealed',label:'Selado'}],'inhabited')}${selectField('Visibilidade','visibility',visibilityOptions,'public')}${field('População','population_estimate','number','0')}${field('Infraestrutura (0–100)','infrastructure','number','50')}${field('Prosperidade (0–100)','prosperity','number','50')}${field('Nome público','player_name')}${textarea('Descrição pública','player_description','')}${textarea('Condições de acesso','access_conditions','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary">Criar assentamento</button></form></details>
    <details class="world-editor"><summary>＋ Rede de runas</summary><form id="world-rune-network-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0].value)}${selectField('Civilização (opcional)','civilization_id',[{value:'',label:'Sem vínculo'}].concat((data.civilizations||[]).map(c=>({value:c.id,label:c.name}))), '')}${field('Nome da rede','name','text','','required')}${field('Nome da runa de origem','origin_name','text','Runa de superfície')}${field('Nome da runa de destino','destination_name','text','Runa de destino')}${field('Requisito de ativação','activation_requirement','text','Pedra rúnica compatível')}${selectField('Visibilidade','visibility',visibilityOptions,'secret')}${textarea('Regra de acesso','access_rule','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary">Criar rede com dois pontos</button></form></details>
    <details class="world-editor"><summary>＋ Criatura ou chefe</summary><form id="world-entity-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0].value)}${field('Nome','name','text','','required')}${field('Espécie','species')}${selectField('Tipo','entity_kind',[{value:'creature',label:'Criatura'},{value:'boss',label:'Chefe'},{value:'guardian',label:'Guardião'},{value:'phenomenon',label:'Fenômeno'}],'creature')}${field('Classificação','classification')}${field('Ameaça (1–10)','threat_level','number','1','min="1" max="10"')}${field('Temperamento','temperament')}${selectField('Visibilidade','visibility',visibilityOptions,'hinted')}${textarea('Personalidade (JSON)','personality_json','{}')}${textarea('Comportamento (JSON)','behavior_json','{}')}${textarea('Ciclo de vida (JSON)','lifecycle_json','{}')}${field('Estado do ciclo','cycle_state','text','stable')}${field('Próximo ciclo (ISO/data)','next_cycle_at')}${field('Disponibilidade do ovo (ISO/data)','egg_available_at')}${textarea('Recompensas (JSON)','reward_json','{}')}${textarea('Descrição pública','player_description','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary">Criar entidade</button></form></details>
    <details class="world-editor"><summary>＋ Segredo / descoberta</summary><form id="world-discovery-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0].value)}${field('Título','title','text','','required')}${field('Tipo','discovery_type','text','secret-place')}${selectField('Visibilidade','visibility',visibilityOptions,'hidden')}${field('CD observação','observation_dc','number','15')}${field('CD investigação','investigation_dc','number','15')}${field('CD magia','magic_dc','number','0')}${textarea('Condições (JSON)','conditions_json','{}')}${textarea('Recompensa (JSON)','reward_json','{}')}${textarea('Referências que serão reveladas (JSON)','reveals_json','{}')}${textarea('Pista pública','player_hint','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary">Criar descoberta</button></form></details>
  </div>`:'';
  const section=(title,items,emptyText)=>`<div class="world-lore-section"><div class="world-lore-section-head"><h3>${title}</h3><span class="badge">${items.length}</span></div>${items.length?`<div class="world-lore-grid">${items}</div>`:`<p class="hint">${emptyText}</p>`}</div>`;
  return `<section class="panel world-lore-panel"><div class="panel-head"><div><span class="eyebrow">CIVILIZAÇÕES E SEGREDOS</span><h2>Vida e conhecimento do mundo</h2><p class="hint">As fichas completas ficam com os Mestres. Jogadores recebem apenas o que é público ou já foi descoberto.</p></div><span class="badge">${(data.populationRegions||[]).length+(data.culturalRegions||[]).length+(data.civilizations||[]).length+(data.settlements||[]).length+(data.entities||[]).length+(data.discoveries||[]).length}</span></div>${generate}${section('Povos e distribuição populacional',populations,'Nenhuma distribuição populacional visível neste nível.')} ${section('Áreas culturais, idiomas e tradições',culturalRegions,'Nenhuma área cultural registrada.')} ${section('Civilizações',civilizations,'Nenhuma civilização visível neste nível.')} ${section('Cidades, vilas e assentamentos',settlements,'Nenhum assentamento visível neste nível.')} ${section('Criaturas e entidades notáveis',entities,'Nenhuma presença notável registrada.')} ${section('Segredos e descobertas',discoveries,'Nenhuma descoberta disponível.')} ${admin?section('Redes rúnicas e passagens',networks,'Nenhuma rede rúnica registrada.'):''}${forms}</section>`;
}


function worldBioMendPanelMarkup(mapId,data,admin){
  if(!admin)return '';
  const jobs=data.biomendJobs||[],job=jobs[0]||null,findings=data.biomendFindings||[];
  const active=job&&['queued','processing'].includes(job.status),completed=job?.status==='completed';
  const percent=job?.total?Math.min(100,Math.round(Number(job.processed||0)/Number(job.total)*100)):completed?100:0;
  const statusLabel=({queued:'Na fila',processing:'Processando',completed:'Concluído',failed:'Falhou',cancelled:'Cancelado'})[job?.status]||'Ainda não executado';
  const severityLabel={stable:'Estável',watch:'Monitorar',stressed:'Estressado',critical:'Crítico'};
  const cards=findings.map(f=>{
    let recommendations=[];try{recommendations=JSON.parse(f.recommendations_json||'[]')}catch{}
    const recommendationList=recommendations.map(x=>'<li>'+esc(x)+'</li>').join('');
    const actions=f.status==='pending'?'<button class="btn primary small" data-world-biomend-action="apply" data-finding-id="'+esc(f.id)+'">Aprovar recuperação</button><button class="btn ghost small" data-world-biomend-action="dismiss" data-finding-id="'+esc(f.id)+'">Dispensar</button>':'';
    const stateLabel=f.status==='applied'?'Recuperação aprovada':f.status==='dismissed'?'Recomendação dispensada':'Aguardando decisão do Mestre';
    const badgeClass=f.severity==='critical'?'danger':f.severity==='stressed'?'gold':'success';
    return '<article class="world-system-card world-biomend-card"><div class="world-system-card-head"><div><strong>'+esc(f.biome_name)+'</strong><small>'+esc(f.climate_class||'Clima não classificado')+' · '+esc(severityLabel[f.severity]||f.severity)+'</small></div><span class="badge '+badgeClass+'">'+f.health_score+'/100</span></div><div class="world-system-metrics"><span><small>Ajuste climático</small><b>'+f.climate_fit+'/100</b></span><span><small>Recursos</small><b>'+f.resource_score+'/100</b></span><span><small>Biodiversidade</small><b>'+f.biodiversity_score+'/100</b></span><span><small>Fertilidade proposta</small><b>'+f.proposed_fertility+'/100</b></span></div><ul class="world-biomend-recommendations">'+recommendationList+'</ul><div class="world-biomend-actions"><span class="hint">'+stateLabel+'</span>'+actions+'</div></article>';
  }).join('');
  let summary={};try{summary=JSON.parse(job?.summary_json||'{}')}catch{}
  const progress=job?'<div class="world-biomend-progress"><div><strong>'+statusLabel+'</strong><span>'+Number(job.processed||0)+' / '+Number(job.total||0)+' biomas · '+percent+'%</span></div><div class="world-biomend-track"><i style="width:'+percent+'%"></i></div><small>'+(summary.critical||0)+' críticos · '+(summary.stressed||0)+' estressados · '+(summary.watch||0)+' em monitoramento · '+(summary.stable||0)+' estáveis</small></div>':'<p class="hint">O BioMend ainda não executou um diagnóstico neste mapa.</p>';
  const action=active?'<button type="button" class="btn primary" data-world-biomend-step="'+esc(job.id)+'">Processar próximo lote</button>':'<button type="button" class="btn primary" data-world-biomend-start="'+esc(mapId)+'">'+(completed?'Executar novo diagnóstico':'Iniciar diagnóstico BioMend')+'</button>';
  return '<section class="panel world-biomend-panel"><div class="panel-head"><div><span class="eyebrow">BIOMEND · RESTAURAÇÃO ECOLÓGICA</span><h2>Diagnóstico e recuperação ambiental</h2><p class="hint">Analisa clima, fertilidade, recursos e populações ecológicas. As intervenções ficam como propostas até aprovação do Mestre.</p></div><span class="badge">'+findings.length+' análise(s)</span></div>'+progress+'<div class="world-system-actions">'+action+'</div>'+(cards?'<div class="world-system-grid">'+cards+'</div>':'<p class="hint">As recomendações aparecerão conforme os lotes forem processados.</p>')+'</section>';
}

function worldSystemsPanelMarkup(mapId,regions,data,admin,characters=[]){
  const regionOptions=(regions||[]).map(r=>({value:r.id,label:r.name}));
  const entityOptions=(data.entities||[]).map(e=>({value:e.id,label:`${e.name} · ${e.entity_kind||'criatura'}`}));
  const discoveryOptions=(data.discoveries||[]).map(d=>({value:d.id,label:admin?d.title:(d.status==='discovered'?d.title:'Descoberta possível')}));
  const characterOptions=(characters||[]).map(c=>({value:c.id,label:`${c.name}${c.player_name?` — ${c.player_name}`:''}`}));
  const regionName=id=>regionOptions.find(r=>r.value===id)?.label||'Território';
  const economyCards=(data.worldEconomy||[]).map(e=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(regionName(e.region_id))}</strong><span class="badge">Economia</span></div><div class="world-system-metrics"><span><small>Prosperidade</small><b>${e.prosperity_index}/100</b></span><span><small>Alimentos</small><b>${e.food_security}/100</b></span><span><small>Recursos</small><b>${e.resource_availability}/100</b></span><span><small>Estabilidade</small><b>${e.stability_index}/100</b></span><span><small>Crime</small><b>${e.crime_index}/100</b></span><span><small>Preço regional</small><b>${e.price_modifier}%</b></span></div><p>${esc(e.public_summary||'Indicadores econômicos do território.')}</p>${admin?`<small class="muted">Infraestrutura ${e.infrastructure_index}/100 · Comércio ${e.trade_access}/100 · Pressão populacional ${e.population_pressure}/100</small>`:''}</article>`).join('');
  const resourceCards=(data.worldResources||[]).map(r=>`<article class="world-system-card"><div class="world-system-card-head"><div><strong>${esc(r.name)}</strong><small>${esc(regionName(r.region_id))} · ${esc(r.category)}</small></div><span class="badge ${r.stock<=0?'muted':r.visibility==='hinted'?'gold':'success'}">${r.stock<=0?'Esgotado':r.visibility==='hinted'?'Pista':'Disponível'}</span></div><div class="world-system-metrics"><span><small>Estoque</small><b>${Number(r.stock).toLocaleString('pt-BR')} / ${Number(r.max_stock).toLocaleString('pt-BR')}</b></span><span><small>Abundância</small><b>${r.abundance}/100</b></span><span><small>Regeneração</small><b>${r.regeneration_per_day}/dia</b></span><span><small>Dificuldade</small><b>${r.extraction_difficulty}/100</b></span></div><p>${esc(r.public_description||'Recurso natural desta região.')}</p>${!admin&&characterOptions.length&&r.stock>0?`<form class="world-resource-harvest-form form-grid compact-form" data-resource-id="${esc(r.id)}">${selectField('Personagem','character_id',characterOptions,characterOptions[0].value)}${field('Resultado do d100','raw_roll','number','','min="1" max="100" required')}${field('Quantidade desejada','quantity','number','1','min="1" max="10"')}${field('Método','method','text','Coleta') }<button class="btn primary small">Tentar coletar</button></form>`:''}${admin?`<small class="muted">Valor unitário: ${r.unit_value} · Visibilidade: ${esc(r.visibility)}</small><details><summary>Editar recurso</summary><form class="world-resource-update-form form-grid compact-form" data-resource-id="${esc(r.id)}">${field('Estoque atual','stock','number',r.stock,'min="0"')}${field('Estoque máximo','max_stock','number',r.max_stock,'min="0"')}${field('Regeneração por dia','regeneration_per_day','number',r.regeneration_per_day,'min="0"')}${field('Dificuldade','extraction_difficulty','number',r.extraction_difficulty,'min="0" max="100"')}${field('Valor unitário','unit_value','number',r.unit_value,'min="0"')}${selectField('Visibilidade','visibility',[{value:'public',label:'Público'},{value:'hinted',label:'Pistas'},{value:'hidden',label:'Oculto'},{value:'secret',label:'Secreto'}],r.visibility)}<button class="btn secondary small">Salvar recurso</button></form></details><button type="button" class="btn danger small" data-world-resource-delete="${esc(r.id)}">Arquivar recurso</button>`:''}</article>`).join('');
  const ecologyCards=(data.ecologyProfiles||[]).map(e=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(e.entity_name||e.species||'Espécie')}</strong><span class="badge">${esc(e.activity_state)}</span></div><div class="world-system-metrics"><span><small>População estimada</small><b>${Number(e.population_estimate).toLocaleString('pt-BR')}</b></span><span><small>Comportamento</small><b>${esc(e.behavior)}</b></span><span><small>Tendência</small><b>${esc(e.population_trend)}</b></span><span><small>Domesticação</small><b>${e.tameness}/100</b></span></div><p>${esc(e.public_summary||'Espécie integrada ao ecossistema regional.')}</p>${e.last_simulated_at?`<small class=\"muted\">Último ciclo: ${esc(fmtDate(e.last_simulated_at))}</small>`:''}</article>`).join('');
  const ecologyHistoryCards=(data.ecologyHistory||[]).map(h=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(h.entity_name||'Espécie')}</strong><span class="badge">${esc(h.trend_after)}</span></div><div class="world-system-metrics"><span><small>População antes</small><b>${Number(h.population_before).toLocaleString('pt-BR')}</b></span><span><small>População depois</small><b>${Number(h.population_after).toLocaleString('pt-BR')}</b></span><span><small>Variação</small><b>${h.population_delta>0?'+':''}${Number(h.population_delta).toLocaleString('pt-BR')}</b></span><span><small>Habitat</small><b>${h.habitat_score}/100</b></span></div><small class="muted">Avanço de ${h.days_advanced} dia(s) · ${esc(fmtDate(h.created_at))}</small><p>${esc(h.simulation_note||'Ciclo ecológico registrado.')}</p></article>`).join('');
  const activityCards=[...(data.resourceHarvests||[]).map(h=>({kind:'harvest',date:h.created_at,character:h.character_name,player:h.player_name,title:h.resource_name,quantity:h.quantity,outcome:h.outcome,detail:`d100 ${h.raw_roll} · ${h.attribute_key} ${h.attribute_value}`})),...(data.rewardClaims||[]).map(c=>({kind:'reward',date:c.created_at,character:c.character_name,player:c.player_name,title:c.reward_name,quantity:c.quantity,outcome:c.delivery_status,detail:c.delivery_note})),...(data.explorationAttempts||[]).map(a=>({kind:'exploration',date:a.created_at,character:a.character_name,title:'Tentativa de descoberta',quantity:0,outcome:a.outcome,detail:a.player_result||`${a.method} · d100 ${a.raw_roll}`}))].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,30).map(item=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(item.title||'Atividade do mundo')}</strong><span class="badge ${item.outcome==='success'||item.outcome==='issued'?'success':item.outcome==='failed'||item.outcome==='revoked'?'danger':'muted'}">${esc(item.outcome||item.kind)}</span></div><p>${item.kind==='harvest'?`${esc(item.character||'Personagem')} coletou ${Number(item.quantity||0)} unidade(s).`:item.kind==='exploration'?`${esc(item.character||'Personagem')} realizou uma tentativa de descoberta.`:`${esc(item.character||'Personagem')} · ${Number(item.quantity||0)} unidade(s) registrada(s).`}</p><small class="muted">${admin&&item.player?`${esc(item.player)} · `:''}${esc(item.detail||'')}${item.date?` · ${esc(fmtDate(item.date))}`:''}</small></article>`).join('');
  const explorationProgressCards=(data.explorationProgress||[]).map(p=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(p.discovery_title||'Descoberta possível')}</strong><span class="badge ${p.status==='discovered'?'success':'gold'}">${p.status==='discovered'?'Descoberta':'Em investigação'}</span></div><p>${esc(p.character_name||'Personagem')}${admin&&p.player_name?` · ${esc(p.player_name)}`:''} · ${esc(regionName(p.region_id))}</p><div class="world-system-metrics"><span><small>Tentativas</small><b>${Number(p.attempts_count||0)}</b></span><span><small>Sucessos</small><b>${Number(p.successes_count||0)}</b></span><span><small>Parciais</small><b>${Number(p.partials_count||0)}</b></span><span><small>Falhas</small><b>${Number(p.failures_count||0)}</b></span></div><small class="muted">Última abordagem: ${esc(p.last_method||'—')} · Resultado: ${esc(p.last_outcome||'—')} · ${esc(fmtDate(p.last_attempt_at))}${p.discovered_at?` · Descoberta em ${esc(fmtDate(p.discovered_at))}`:''}</small></article>`).join('');
  const encounterCards=(data.worldEncounters||[]).map(e=>{const linkedRewards=(data.worldRewards||[]).filter(r=>r.entity_id&&r.entity_id===e.entity_id||r.region_id===e.region_id);return `<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(e.encounter_type==='boss'?'Encontro de chefe':e.encounter_type==='social'?'Encontro social':e.encounter_type==='environmental'?'Evento ambiental':'Encontro regional')}</strong><span class="badge ${e.status==='resolved'?'success':e.status==='active'?'gold':'muted'}">${esc(e.status)}</span></div><p>${esc(e.player_summary||'Encontro registrado no território.')}</p><small class="muted">Dificuldade ${e.difficulty}/10 ${e.outcome?`· Resultado: ${esc(e.outcome)}`:''}</small>${admin&&e.status!=='resolved'&&characterOptions.length?`<form class="world-encounter-resolve-form form-grid compact-form" data-encounter-id="${esc(e.id)}">${selectField('Resultado','outcome',[{value:'victory',label:'Vitória'},{value:'retreat',label:'Retirada'},{value:'negotiated',label:'Acordo / resolução pacífica'},{value:'failed',label:'Não concluído'}],'victory')}${selectField('Personagem','character_id',[{value:'',label:'Sem personagem'}].concat(characterOptions),'')}${selectField('Recompensa','reward_id',[{value:'',label:'Nenhuma'}].concat(linkedRewards.map(r=>({value:r.id,label:r.name}))), '')}${textarea('Registro do Mestre','master_notes','')}<button class="btn secondary small">Encerrar encontro</button></form>`:''}</article>`;}).join('');
  const rewardCards=admin?(data.worldRewards||[]).map(r=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(r.name)}</strong><span class="badge">${esc(r.reward_type)}</span></div><p>${esc(r.description||'Recompensa configurada.')}</p><small class="muted">${r.entity_id?'Vinculada a entidade':r.discovery_id?'Vinculada a descoberta':'Recompensa territorial'} · ${esc(r.visibility)}</small><button type="button" class="btn danger small" data-world-reward-delete="${esc(r.id)}">Arquivar recompensa</button></article>`).join(''):'';
  const exploration=(data.discoveries||[]).filter(d=>d.status!=='discovered'&&['public','hinted'].includes(d.visibility));
  const explorationCards=!characterOptions.length?'<p class="hint">Cadastre uma ficha de Cena para participar da exploração com atributos reais.</p>':exploration.map(d=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(d.title||'Descoberta possível')}</strong><span class="badge gold">Pista</span></div><p>${esc(d.player_hint||'Há algo que merece ser investigado nesta região.')}</p><form class="world-exploration-attempt-form form-grid compact-form" data-discovery-id="${esc(d.id)}">${selectField('Personagem','character_id',characterOptions,characterOptions[0].value)}${selectField('Abordagem','method',[{value:'observation',label:'Observação — Percepção'},{value:'investigation',label:'Investigação — Inteligência'},{value:'arcana',label:'Conhecimento arcano — Inteligência'},{value:'survival',label:'Sobrevivência — Vigor'}],'observation')}${field('Resultado do d100','raw_roll','number','','min="1" max="100" required')}${buttonHtml('Tentar descobrir','btn primary small')}<small class="hint">O servidor calcula a chance usando o atributo real da ficha.</small></form></article>`).join('')||'<p class="hint">Nenhuma pista pública ou disponível para exploração neste nível.</p>';
  const masterTools=admin?`<div class="world-system-admin-tools">
    <div class="world-system-actions"><button type="button" class="btn primary" data-world-economy-generate="${esc(mapId)}">${icon('coins',15)} Gerar economia e recursos</button><button type="button" class="btn secondary" data-world-ecology-generate="${esc(mapId)}">${icon('leaf',15)} Gerar ecossistema e fauna</button></div>
    <form id="world-economy-cycle-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${field('Dias de regeneração','days','number','1','min="1" max="365"')}<button class="btn secondary small">Avançar ciclo econômico</button></form>
    <form id="world-ecology-cycle-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${field('Dias de simulação ecológica','days','number','1','min="1" max="365"')}<button class="btn secondary small">Simular população e habitat</button><small class="hint">O cálculo considera fertilidade do bioma, alimento regional e taxa reprodutiva. Cada avanço fica no histórico.</small></form>
    <details class="world-editor"><summary>＋ Cadastrar recurso regional</summary><form id="world-resource-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0]?.value)}${field('Nome do recurso','name','text','','required')}${selectField('Categoria','category',[{value:'food',label:'Alimento'},{value:'herb',label:'Erva / planta'},{value:'mineral',label:'Minério'},{value:'wood',label:'Madeira'},{value:'crystal',label:'Cristal'},{value:'arcane',label:'Arcano'},{value:'water',label:'Água'},{value:'creature',label:'Criatura / material biológico'},{value:'material',label:'Material'},{value:'misc',label:'Outro'}],'misc')}${field('Estoque inicial','stock','number','100','min="0"')}${field('Estoque máximo','max_stock','number','100','min="0"')}${field('Regeneração por dia','regeneration_per_day','number','0','min="0"')}${field('Dificuldade de coleta','extraction_difficulty','number','20','min="0" max="100"')}${field('Valor unitário','unit_value','number','1','min="0"')}${field('Abundância','abundance','number','50','min="0" max="100"')}${selectField('Visibilidade','visibility',[{value:'public',label:'Público'},{value:'hinted',label:'Pistas'},{value:'hidden',label:'Oculto'},{value:'secret',label:'Secreto'}],'public')}${textarea('Descrição pública','public_description','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary small">Salvar recurso</button></form></details>
    <details class="world-editor"><summary>＋ Cadastrar recompensa condicional</summary><form id="world-reward-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${field('Nome da recompensa','name','text','','required')}${selectField('Vínculo com entidade','entity_id',[{value:'',label:'Nenhum'}].concat(entityOptions),'')}${selectField('Vínculo com descoberta','discovery_id',[{value:'',label:'Nenhum'}].concat(discoveryOptions),'')}${selectField('Território (opcional)','region_id',[{value:'',label:'Nenhum'}].concat(regionOptions),'')}${selectField('Tipo','reward_type',[{value:'item',label:'Item'},{value:'resource',label:'Recurso'},{value:'currency',label:'Moeda'},{value:'unlock',label:'Desbloqueio'},{value:'custom',label:'Personalizada'}],'item')}${field('Nome do item','item_name')}${field('Quantidade','quantity','number','1','min="0"')}${field('Moedas','currency_amount','number','0','min="0"')}${selectField('Visibilidade','visibility',[{value:'public',label:'Pública'},{value:'hinted',label:'Pista'},{value:'hidden',label:'Oculta'},{value:'secret',label:'Secreta'}],'hinted')}${textarea('Descrição','description','')}${textarea('Condições (JSON)','conditions_json','{}')}<small class="hint">Condições aceitas: min_attributes (strength, vigor, perception, intelligence), required_discovery_ids, required_items [{"name":"Chave Rúnica","quantity":1}] e min_encounter_difficulty.</small>${textarea('Notas do Mestre','master_notes','')}<label class="check-row"><input type="checkbox" name="repeatable"> Recompensa repetível</label><button class="btn primary small">Salvar recompensa</button></form></details>
    <details class="world-editor"><summary>＋ Registrar encontro</summary><form id="world-encounter-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0]?.value)}${selectField('Criatura / chefe','entity_id',[{value:'',label:'Encontro sem entidade vinculada'}].concat(entityOptions),'')}${selectField('Tipo','encounter_type',[{value:'creature',label:'Criatura'},{value:'boss',label:'Chefe'},{value:'social',label:'Social'},{value:'environmental',label:'Ambiental'},{value:'discovery',label:'Descoberta'}],'creature')}${field('Dificuldade (1–10)','difficulty','number','1','min="1" max="10"')}${textarea('Resumo visível aos jogadores','player_summary','')}${textarea('Notas exclusivas do Mestre','master_notes','')}<label class="check-row"><input type="checkbox" name="is_public"> Exibir aos jogadores</label><button class="btn primary small">Registrar encontro</button></form></details>
    ${encounterCards?`<div class="world-system-section"><h4>Encontros públicos recentes</h4><div class="world-system-grid">${encounterCards}</div></div>`:''}
  </div>`:'';
  const section=(title,items,empty)=>`<div class="world-system-section"><div class="world-system-section-head"><h3>${title}</h3><span class="badge">${items.length}</span></div>${items.length?`<div class="world-system-grid">${items}</div>`:`<p class="hint">${empty}</p>`}</div>`;
  return `<section class="panel world-systems-panel"><div class="panel-head"><div><span class="eyebrow">ECONOMIA, ECOLOGIA E EXPLORAÇÃO</span><h2>Sistemas vivos do mundo</h2><p class="hint">Recursos têm estoque e regeneração; criaturas possuem perfis ecológicos; descobertas usam os atributos reais dos personagens.</p></div><span class="badge">Parte 4</span></div>
    ${section('Economia regional',economyCards,'A economia ainda não foi preparada. Mestres podem gerar os indicadores e recursos iniciais.')}
    ${section('Recursos e coleta',resourceCards,'Nenhum recurso público foi disponibilizado neste território.')}
    ${section('Ecossistema e populações',ecologyCards,'Os perfis ecológicos ainda não foram gerados.')}
    ${admin?section('Histórico ecológico',ecologyHistoryCards,'Nenhum ciclo ecológico foi avançado ainda.'):''}
    ${!admin?`<div class="world-system-section"><div class="world-system-section-head"><h3>Exploração e descobertas</h3><span class="badge">${exploration.length}</span></div><div class="world-system-grid">${explorationCards}</div></div>${section('Encontros conhecidos',encounterCards,'Nenhum encontro público registrado neste território.')}`:''}
    ${admin?section('Recompensas cadastradas',rewardCards,'Nenhuma recompensa condicional cadastrada.'):''}
    ${section('Diário de exploração por personagem',explorationProgressCards,'Nenhuma tentativa de exploração registrada neste mapa.')}
    ${section('Histórico de coletas, exploração e recompensas',activityCards,'Nenhuma atividade registrada neste mapa.')}
    ${masterTools}
  </section>`;
}
function worldWarSimulationPanelMarkup(mapId,regions,data,admin){
  const regionOptions=(regions||[]).map(r=>({value:r.id,label:r.name}));
  const civOptions=(data.civilizations||[]).map(c=>({value:c.id,label:`${c.name}${c.species?` · ${c.species}`:''}`}));
  const warOptions=(data.worldWars||[]).filter(w=>w.status==='active').map(w=>({value:w.id,label:w.name}));
  const civName=id=>civOptions.find(c=>c.value===id)?.label||'Civilização';
  const state=data.worldSimulationState||{world_day:1,current_cycle:0,mode:'paused',days_per_tick:1,interval_minutes:60};
  const fronts=(data.worldWarFronts||[]).filter(f=>f.status!=='withdrawn');
  const frontCards=fronts.map(f=>{
    const score=clamp(Number(f.frontline_score||0),-100,100),color=score>=22?'#d65b54':score<=-22?'#5e91d0':'#b5a16c';
    const active=['active','attacker_advance','defender_advance'].includes(f.status),frozen=active&&f.war_status==='ceasefire',ended=active&&f.war_status==='ended';
    const statusLabel=frozen?'Suspensa por cessar-fogo':ended?'Guerra encerrada':({active:'Disputada',attacker_advance:'Avanço do agressor',defender_advance:'Avanço do defensor',resolved:'Resolvida',withdrawn:'Removida'}[f.status]||f.status);
    const canManage=admin&&active&&f.war_status==='active';
    const barLeft=score>=0?50:50-Math.abs(score)/2,barWidth=Math.abs(score)/2;
    return `<article class="world-system-card"><div class="world-system-card-head"><div><strong>${esc(f.name)}</strong><small>${esc(f.war_name||'Guerra')} · ${esc(f.region_name||'Território')}</small></div><span class="badge ${frozen?'gold':ended||f.status==='withdrawn'?'muted':f.status==='resolved'?'success':'danger'}">${esc(statusLabel)}</span></div><div class="world-war-progress"><div class="world-war-progress-label"><small>Pressão da frente</small><b>${score>0?'+':''}${score} / 100</b></div><div class="world-war-progress-track"><span class="world-war-progress-center"></span><span class="world-war-progress-value" style="left:${barLeft}%;width:${barWidth}%;background:${color}"></span></div><div class="world-war-progress-legend"><small>Defensor</small><small>Agressor</small></div></div><div class="world-system-metrics"><span><small>Intensidade</small><b>${f.intensity}/5</b></span><span><small>Perigo</small><b>${f.danger_level}/5</b></span><span><small>Controle atual</small><b>${esc(f.control_side==='attacker'?'Agressor':f.control_side==='defender'?'Defensor':'Neutro')}</b></span></div><p>${esc(f.public_summary||'Ponto de conflito ativo no território.')}</p>${canManage?`<form class="world-front-resolve-form form-grid compact-form" data-front-id="${esc(f.id)}">${selectField('Resultado do ponto','outcome',[{value:'attacker_won',label:'Agressor conquistou'},{value:'defender_won',label:'Defensor manteve / conquistou'},{value:'withdrawn',label:'Retirada — remover ponto'}],'withdrawn')}${textarea('Registro do Mestre','master_notes','')}<button class="btn secondary small">Confirmar resultado</button></form><button type="button" class="btn danger small" data-world-front-remove="${esc(f.id)}">Remover ponto de conflito</button>`:''}</article>`;
  }).join('');
  const warCards=(data.worldWars||[]).map(w=>{
    const localFronts=fronts.filter(f=>f.war_id===w.id);
    return `<article class="world-system-card"><div class="world-system-card-head"><div><strong>${esc(w.name)}</strong><small>${esc(w.aggressor_name||'Agressor')} × ${esc(w.defender_name||'Defensor')}</small></div><span class="badge ${w.status==='active'?'danger':w.status==='ceasefire'?'gold':'muted'}">${w.status==='active'?'Em andamento':w.status==='ceasefire'?'Cessar-fogo':'Encerrada'}</span></div><p>${esc(w.public_summary||w.cause||'Conflito político registrado neste mundo.')}</p><div class="world-system-metrics"><span><small>Início</small><b>Dia ${w.started_world_day}</b></span><span><small>Escalada</small><b>${w.escalation_level}/100</b></span><span><small>Pontos ativos</small><b>${localFronts.filter(f=>['active','attacker_advance','defender_advance'].includes(f.status)).length}</b></span></div>${admin&&w.status!=='ended'?`<div class="world-system-actions"><button type="button" class="btn secondary small" data-world-war-status="${esc(w.id)}" data-status="${w.status==='active'?'ceasefire':'active'}">${w.status==='active'?'Declarar cessar-fogo':'Retomar guerra'}</button><button type="button" class="btn danger small" data-world-war-status="${esc(w.id)}" data-status="ended">Encerrar guerra</button></div>`:''}</article>`;
  }).join('');
  const relationLabels={alliance:'Aliança',trade:'Comércio',neutral:'Neutra',rivalry:'Rivalidade',hostile:'Hostilidade',vassal:'Vassalagem',war:'Guerra'};
  const relationCards=(data.worldPoliticalRelations||[]).map(r=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(r.civilization_a_name)} × ${esc(r.civilization_b_name)}</strong><span class="badge">${esc(relationLabels[r.relation_type]||r.relation_type)}</span></div><div class="world-system-metrics"><span><small>Tensão</small><b>${r.tension}/100</b></span><span><small>Tratado</small><b>${esc(r.treaty_name||'Nenhum')}</b></span></div><p>${esc(r.public_summary||'Relação política registrada.')}</p><button class="btn danger small" type="button" data-world-relation-remove="${esc(r.id)}">Remover relação</button></article>`).join('');
  const controlLabels={controlled:'Controlado',occupied:'Ocupado',disputed:'Disputado',uncontrolled:'Sem controle'};
  const controlCards=(data.worldTerritoryControl||[]).map(t=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(t.region_name)}</strong><span class="badge">${esc(controlLabels[t.control_status]||t.control_status)}</span></div><p>Controlador: <strong>${esc(t.controller_name||'Sem controlador definido')}</strong></p><small class="muted">Desde o dia ${t.changed_world_day}</small></article>`).join('');
  const eventCards=(data.worldWorldEvents||[]).slice(0,20).map(e=>`<article class="world-system-card"><div class="world-system-card-head"><strong>${esc(e.public_summary||e.event_type)}</strong><span class="badge">Dia ${e.world_day}</span></div><small class="muted">${esc(e.region_name||'Evento do mundo')} · ${esc(fmtDate(e.created_at))}</small></article>`).join('');
  const historyCards=(data.worldTerritoryHistory||[]).slice(0,30).map(h=>`<article class="world-system-card"><strong>${esc(h.region_name)}</strong><p>${esc(h.previous_controller_name||'Sem controlador')} → ${esc(h.new_controller_name||'Sem controlador')}</p><small class="muted">Dia ${h.world_day} · ${esc(h.reason)}</small></article>`).join('');
  const cycleCards=(data.worldSimulationCycles||[]).slice(0,20).map(c=>{let summary={};try{summary=JSON.parse(c.summary_json||'{}')}catch{}const stateLabel=c.status==='completed'?'Concluído':c.status==='failed'?'Falhou':'Processando';return `<article class="world-system-card"><div class="world-system-card-head"><strong>Ciclo ${c.cycle_number}</strong><span class="badge ${c.status==='completed'?'success':c.status==='failed'?'danger':'gold'}">${stateLabel}</span></div><p>Dia ${c.day_start} → ${c.day_end} · ${c.days_advanced} dia(s) avançado(s) · ${c.source==='automatic'?'Automático':'Manual'}</p><small class="muted">${Number(summary.warsUpdated||0)} guerra(s) · ${Number(summary.frontsUpdated||0)} frente(s) · ${Number(summary.territoriesCaptured||0)} território(s) conquistado(s) · ${Number(summary.regionsAffected||0)} região(ões) afetada(s) · ${Number(summary.diplomaticRelationsUpdated||0)} relação(ões) recalculada(s) · ${esc(fmtDate(c.completed_at||c.created_at))}</small>${c.status==='failed'?`<small class="hint">Falha: ${esc(summary.error||'consulte os registros do Worker')}</small>`:''}</article>`;}).join('');
  const statCards=admin?(data.civilizations||[]).map(c=>{const st=(data.worldCivilizationStats||[]).find(x=>x.civilization_id===c.id)||{};const pop=Number(st.population??c.population_estimate??0),mil=Number(st.military_power??Math.max(100,Math.round(pop*.025))),treasury=Number(st.treasury??Math.max(1000,Math.round(pop*.5)));return `<details class="world-system-card"><summary><strong>${esc(c.name)}</strong><small>Força militar ${mil.toLocaleString('pt-BR')} · Moral ${st.morale??55}/100</small></summary><form class="world-civ-stats-form form-grid compact-form" data-civ-id="${esc(c.id)}">${field('População','population','number',pop,'min="0"')}${field('Poder militar','military_power','number',mil,'min="0"')}${field('Tesouro','treasury','number',treasury,'min="0"')}${field('Moral','morale','number',st.morale??55,'min="0" max="100"')}${field('Abastecimento','supplies','number',st.supplies??60,'min="0" max="100"')}${field('Estabilidade','stability','number',st.stability??55,'min="0" max="100"')}<button class="btn secondary small">Salvar capacidade</button></form></details>`;}).join(''):'';
  const masterTools=admin?`<div class="world-system-admin-tools">
    <div class="world-simulation-status"><div><span class="eyebrow">RELÓGIO DO MUNDO</span><h3>Dia ${Number(state.world_day||1).toLocaleString('pt-BR')}</h3><p class="muted">Ciclo ${Number(state.current_cycle||0)} · ${state.mode==='automatic'?'Avanço automático ativo':state.mode==='manual'?'Avanço manual':'Simulação pausada'}${state.mode==='automatic'&&state.next_tick_at?` · Próximo ciclo: ${esc(fmtDate(state.next_tick_at))}`:''}</p></div><span class="badge ${state.mode==='automatic'?'success':state.mode==='paused'?'muted':'gold'}">${state.mode==='automatic'?'Automático':state.mode==='manual'?'Manual':'Pausado'}</span></div>
    <form id="world-simulation-settings-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Modo de simulação','mode',[{value:'paused',label:'Pausado'},{value:'manual',label:'Somente avanço manual'},{value:'automatic',label:'Automático por calendário'}],state.mode||'paused')}${field('Dias por ciclo','days_per_tick','number',state.days_per_tick||1,'min="1" max="365"')}${selectField('Intervalo real entre ciclos','interval_minutes',[{value:'15',label:'15 minutos'},{value:'30',label:'30 minutos'},{value:'60',label:'1 hora'},{value:'120',label:'2 horas'},{value:'360',label:'6 horas'},{value:'720',label:'12 horas'},{value:'1440',label:'1 dia'},{value:'10080',label:'1 semana'}],String(state.interval_minutes||60))}<button class="btn secondary small">Salvar configuração do relógio</button><small class="hint">O modo automático exige o Cron de 15 minutos no Cloudflare. O tempo avança em ciclos e cada alteração fica no histórico.</small></form>
    <form id="world-simulation-advance-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${field('Avançar quantos dias?','days','number','1','min="1" max="365"')}<button class="btn primary small">Avançar o mundo agora</button><small class="hint">Avança recursos, populações, desgaste econômico e frentes de guerra, sem exigir que a simulação automática esteja ligada.</small></form>
    <details class="world-editor"><summary>＋ Declarar guerra</summary><form id="world-war-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${field('Nome da guerra','name','text','','required')}${selectField('Agressor','aggressor_civilization_id',civOptions,civOptions[0]?.value)}${selectField('Defensor','defender_civilization_id',civOptions,civOptions[1]?.value||civOptions[0]?.value)}${field('Causa do conflito','cause','text','','')}${field('Poder militar inicial do agressor (opcional)','aggressor_military_power','number','','min="0"')}${field('Poder militar inicial do defensor (opcional)','defender_military_power','number','','min="0"')}${field('Moral do agressor','aggressor_morale','number','55','min="0" max="100"')}${field('Moral do defensor','defender_morale','number','55','min="0" max="100"')}${field('Abastecimento do agressor','aggressor_supplies','number','60','min="0" max="100"')}${field('Abastecimento do defensor','defender_supplies','number','60','min="0" max="100"')}${selectField('Visibilidade','visibility',[{value:'public',label:'Pública'},{value:'hinted',label:'Pistas'},{value:'hidden',label:'Oculta'},{value:'secret',label:'Secreta'}],'public')}${textarea('Resumo público','public_summary','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary small" ${civOptions.length<2?'disabled':''}>Declarar guerra</button>${civOptions.length<2?'<small class="hint">Este mapa precisa ter pelo menos duas civilizações cadastradas.</small>':''}</form></details>
    <details class="world-editor"><summary>＋ Adicionar ponto de conflito</summary><form id="world-war-front-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Guerra ativa','war_id',warOptions,warOptions[0]?.value)}${selectField('Território','region_id',regionOptions,regionOptions[0]?.value)}${field('Nome do ponto de conflito','name','text','','required')}${field('Intensidade','intensity','number','3','min="1" max="5"')}${field('Perigo regional','danger_level','number','3','min="1" max="5"')}${selectField('Controle inicial','control_side',[{value:'attacker',label:'Agressor'},{value:'defender',label:'Defensor'},{value:'neutral',label:'Neutro'}],'defender')}<label class="check-row"><input type="checkbox" name="is_public" checked> Mostrar o ponto no mapa dos jogadores</label>${textarea('Resumo público','public_summary','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn primary small" ${warOptions.length?'':'disabled'}>Adicionar ponto</button></form></details>
    <details class="world-editor"><summary>＋ Registrar relação política</summary><form id="world-political-relation-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Civilização A','civilization_a_id',civOptions,civOptions[0]?.value)}${selectField('Civilização B','civilization_b_id',civOptions,civOptions[1]?.value||civOptions[0]?.value)}${selectField('Relação','relation_type',[{value:'alliance',label:'Aliança'},{value:'trade',label:'Comércio'},{value:'neutral',label:'Neutra'},{value:'rivalry',label:'Rivalidade'},{value:'hostile',label:'Hostilidade'},{value:'vassal',label:'Vassalagem'}],'neutral')}${field('Tensão política (0–100)','tension','number','25','min="0" max="100"')}${field('Tratado ou acordo','treaty_name','text','','')}${textarea('Resumo público','public_summary','')}${textarea('Notas do Mestre','master_notes','')}<button class="btn secondary small" ${civOptions.length<2?'disabled':''}>Salvar relação</button></form></details>
    <details class="world-editor"><summary>＋ Definir controle territorial</summary><form id="world-territory-control-form" class="form-grid compact-form"><input type="hidden" name="map_id" value="${esc(mapId)}">${selectField('Território','region_id',regionOptions,regionOptions[0]?.value)}${selectField('Civilização controladora','controller_civilization_id',[{value:'',label:'Sem controlador'}].concat(civOptions),'')}${selectField('Situação','control_status',[{value:'controlled',label:'Controle normal'},{value:'occupied',label:'Ocupado'},{value:'disputed',label:'Disputado'},{value:'uncontrolled',label:'Sem controle'}],'controlled')}${selectField('Visibilidade','visibility',[{value:'public',label:'Pública'},{value:'hidden',label:'Oculta'},{value:'secret',label:'Secreta'}],'public')}${textarea('Motivo / observações','notes','')}<button class="btn secondary small">Salvar controle territorial</button></form></details>
    ${statCards?`<div class="world-system-section"><h3>Capacidade das civilizações</h3><div class="world-system-grid">${statCards}</div></div>`:''}
  </div>`:'';
  const section=(title,items,empty)=>`<div class="world-system-section"><div class="world-system-section-head"><h3>${title}</h3><span class="badge">${items.length}</span></div>${items.length?`<div class="world-system-grid">${items}</div>`:`<p class="hint">${empty}</p>`}</div>`;
  return `<section class="panel world-systems-panel world-politics-panel"><div class="panel-head"><div><span class="eyebrow">POLÍTICA, GUERRAS E PASSAGEM DO TEMPO</span><h2>Simulação do mundo</h2><p class="hint">Reinos mantêm relações, disputam territórios em múltiplas frentes e sofrem consequências conforme o calendário avança.</p></div><span class="badge">Parte 5</span></div>${admin?`<div class="world-simulation-player-day"><strong>Dia ${Number(state.world_day||1).toLocaleString('pt-BR')}</strong><span>do calendário deste mundo</span></div>`:`<div class="notice blue">Calendário do mundo: dia ${Number(state.world_day||1).toLocaleString('pt-BR')}.</div>`}${section('Guerras conhecidas',warCards,'Nenhuma guerra pública ou registrada neste nível.')}${section('Pontos de conflito',frontCards,'Nenhum ponto de conflito ativo neste mapa.')}${admin?section('Relações políticas',relationCards,'Nenhuma relação política cadastrada.'):''}${section('Controle territorial',controlCards,'Nenhum controle territorial foi formalizado.')}${admin?section('Histórico de mudanças territoriais',historyCards,'Nenhuma alteração territorial registrada.'):''}${admin?section('Histórico de ciclos',cycleCards,'Nenhum ciclo de simulação foi executado.'):''}${section('Acontecimentos do mundo',eventCards,'Nenhum acontecimento político ou militar registrado.')}${masterTools}</section>`;
}

function buttonHtml(label,className){return `<button type="submit" class="${className}">${esc(label)}</button>`;}

async function pageWorld(){
  const selected=state.selectedWorldMapId||'';
  const [root,selectedData,children,characterData]=await Promise.all([api('/api/world/maps'),selected?api(`/api/world/maps?id=${encodeURIComponent(selected)}`):Promise.resolve({maps:[],regions:[],markers:[]}),selected?api(`/api/world/maps?parent_id=${encodeURIComponent(selected)}`):Promise.resolve({maps:[]}),selected?api('/api/characters'):Promise.resolve({characters:[]})]);
  const current=selectedData.selectedMap||null,admin=state.user.role==='master',worldCharacters=characterData.characters||[];
  const mapMarkerSet=(data)=>[...(data.markers||[]),...(data.settlements||[]).map(x=>({name:x.name,x:x.x,y:x.y,kind:'settlement',region_id:x.region_id,description:x.player_description||''})),...(data.runeNodes||[]).map(x=>({name:x.name,x:x.x,y:x.y,kind:'rune',region_id:x.region_id})),...(data.entities||[]).map(x=>({name:x.name,x:x.x,y:x.y,kind:'entity',region_id:x.region_id})),...(data.discoveries||[]).filter(x=>x.status==='discovered'||x.visibility==='public'||x.visibility==='hinted').map(x=>({name:x.title,x:x.x,y:x.y,kind:'discovery',region_id:x.region_id})),...(data.worldWarFronts||[]).filter(x=>['active','attacker_advance','defender_advance'].includes(x.status)).map(x=>({name:`Conflito: ${x.name}`,x:x.x,y:x.y,kind:'war',region_id:x.region_id}))];
  const loreMapMarkers=mapMarkerSet(selectedData);
  let mapRegions=[...(selectedData.regions||[])],mapBiomes=[...(selectedData.biomes||[])],mapMarkers=[...loreMapMarkers],mapPopulations=[...(selectedData.populationRegions||[])],mapCultures=[...(selectedData.culturalRegions||[])],mapSpecialRegions=[...(selectedData.specialRegions||[])];
  // No nível do mundo, agrega as divisões já salvas nos continentes para que o zoom revele seus territórios e assentamentos.
  if(current?.level==='world'&&children.maps?.length){
    const descendants=await Promise.all(children.maps.map(m=>api(`/api/world/maps?id=${encodeURIComponent(m.id)}`)));
    for(const d of descendants){mapRegions.push(...(d.regions||[]));mapBiomes.push(...(d.biomes||[]));mapMarkers.push(...mapMarkerSet(d));mapPopulations.push(...(d.populationRegions||[]));mapCultures.push(...(d.culturalRegions||[]));mapSpecialRegions.push(...(d.specialRegions||[]));}
  }
  const baseLevels=[['world','Mundo'],['continent','Continente / Sistema'],['kingdom','País / Reino'],['region','Região / Província'],['city','Cidade'],['district','Distrito / Localidade'],['establishment','Estabelecimento / POI']];
  const currentIndex=baseLevels.findIndex(x=>x[0]===current?.level),nextLevelOption=baseLevels[currentIndex+1]||null,nextLevel=nextLevelOption?.[0]||'';
  const meta=worldMapMeta(current),scale=meta.generator?.scale;
  const rootLabel=scale==='solar-system'?'Regiões do sistema':'Continentes e grandes regiões';
  const extent=meta.generator?.extent;
  const extentLabel=extent?`${Number(extent.value||0).toLocaleString('pt-BR')} ${{'km':'km','million-km':'milhões de km','au':'UA','light-year':'anos-luz'}[extent.unit]||'km'}`:'';
  const zoom=Number(state.worldZoom||1);
  return `${pageHeader('EXPLORAÇÃO E CARTOGRAFIA','Hylex World','Crie um mundo automaticamente, visualize a geografia e depois explore suas divisões vetoriais.')}<div class="world-toolbar"><div><span class="eyebrow">ATLAS</span><strong>${current?esc(current.name):'Seus mundos'}</strong><small>${current?baseLevels.find(x=>x[0]===current.level)?.[1]||current.level:'Escolha um mundo ou gere um novo.'}</small></div>${admin?'<span class="badge gold">Ferramentas dos Mestres</span>':''}</div>
  <div class="world-map-layout"><aside class="panel world-tree"><div class="panel-head"><h2>Atlas de mundos</h2><span class="badge">${root.maps.length}</span></div><button class="world-tree-item ${!selected?'active':''}" data-world-select="">ðŸŒ Todos os mundos</button>${root.maps.map(m=>`<button class="world-tree-item ${selected===m.id?'active':''}" data-world-select="${esc(m.id)}">ðŸŒ ${esc(m.name)}<small>${baseLevels.find(x=>x[0]===m.level)?.[1]||m.level}</small></button>`).join('')}</aside><div class="world-main">
  ${!current?`${admin?`<section class="panel world-generator-panel"><div class="world-generator-heading"><div><span class="eyebrow">CRIAÇÃO AUTOMÁTICA</span><h2>Gerar um mundo</h2><p>Você define a escala e o estilo geográfico. O Hylex cria o mapa vetorial, nomeia as grandes regiões e monta as primeiras divisões sem exigir coordenadas.</p></div><div class="world-generator-emblem">${icon('globe',34)}</div></div><form id="world-generator-form" class="world-generator-form"><div class="world-generator-fields">${field('Nome do mundo','name','text','','maxlength="100" placeholder="Ex.: Asterion"')}${selectField('Escala do mundo','scale',[{value:'small-planet',label:'Planeta Pequeno'},{value:'planet',label:'Planeta'},{value:'large-planet',label:'Planeta Grande'},{value:'small-star',label:'Estrela Pequena'},{value:'star',label:'Estrela'},{value:'giant-star',label:'Estrela Gigante'},{value:'solar-system',label:'Sistema Solar'}],'planet')}${selectField('Distribuição geográfica','geography',[{value:'islands',label:'Predominância de ilhas'},{value:'balanced',label:'Continentes separados'},{value:'supercontinent',label:'Supercontinente / Pangeia'},{value:'random',label:'Aleatória'}],'balanced')}${selectField('Densidade inicial','density',[{value:'compact',label:'Enxuta — poucas divisões'},{value:'standard',label:'Padrão — equilíbrio'},{value:'vast',label:'Vasta — mais divisões'}],'standard')}${selectField('Diversidade dos biomas','biome_mix',[{value:'natural',label:'Predominantemente natural'},{value:'varied',label:'Variada — natural e fantástica'},{value:'fantastic',label:'Fantástica — muitas anomalias'}],'varied')}${field('Extensão total representada','extent_value','number','12742','min="0.000001" max="1000000000000000" step="any" required')}${selectField('Unidade de extensão','extent_unit',[{value:'km',label:'Quilômetros (km)'},{value:'million-km',label:'Milhões de quilômetros'},{value:'au',label:'Unidades astronômicas (UA)'},{value:'light-year',label:'Anos-luz'}],'km')}<div class="world-seed-control"><label for="world-generator-seed">Semente de geração</label><div class="world-seed-input-row"><input id="world-generator-seed" name="seed" type="text" maxlength="80" value="HV-${Math.random().toString(36).slice(2,10).toUpperCase()}" placeholder="Gerada automaticamente" required><button type="button" class="btn secondary small" data-world-seed-randomize title="Gerar outra semente">${icon('refresh-cw',15)} Aleatorizar</button></div></div></div><div class="world-generator-actions"><button type="button" class="btn secondary" data-world-generator-preview>${icon('eye',16)} Gerar prévia</button><button type="submit" class="btn primary">${icon('check-circle',16)} Aprovar e criar mundo</button></div></form><div id="world-generator-preview" class="world-generator-preview" aria-live="polite"><div class="world-preview-empty"><span>${icon('map',28)}</span><strong>Sua prévia aparecerá aqui</strong><small>Escolha as opções e gere uma prévia antes de salvar o mundo.</small></div></div></section>`:''}<div class="panel world-welcome"><div class="world-vector-orb">${icon('globe',48)}</div><h2>${root.maps.length?'Selecione um mundo no atlas.':'Seu atlas ainda está vazio.'}</h2><p>${root.maps.length?'Abra um mundo para navegar por suas grandes regiões e divisões territoriais.':'O gerador automático cria o mapa e as primeiras divisões por você. Nenhuma coordenada manual é necessária.'}</p>${!admin?'<span class="hint">A criação de mundos é uma ferramenta exclusiva dos Mestres.</span>':''}</div>`:`<section class="panel world-canvas-panel"><div class="panel-head"><div><span class="eyebrow">${esc(current.style==='vector'?'MAPA VETORIAL':'MAPA ILUSTRADO')}</span><h2>${esc(current.name)}</h2>${meta.generator?`<small class="muted">Semente ${esc(meta.generator.seed||'—')} · ${esc(meta.generator.scale_label||meta.generator.scale||'Mundo')}${extentLabel?` · Extensão ${esc(extentLabel)}`:''} · geração automática</small>`:''}</div><div class="world-map-toolbar"><button class="btn ghost small" data-world-select="">â† Atlas</button>${admin?`<button type="button" class="btn danger small" data-world-map-delete="${esc(current.id)}" data-world-map-delete-name="${esc(current.name)}" title="Excluir este mapa e todas as subdivisões abaixo dele">Excluir mapa</button>`:''}</div></div>${meta.generator?worldMapExplorerMarkup(current,selectedData.regions,mapRegions,mapMarkers,mapBiomes,mapPopulations,admin,mapCultures,mapSpecialRegions,children.maps||[]):current.image_url?`<div class="world-image-frame"><img src="${esc(current.image_url)}" alt="Mapa de ${esc(current.name)}">${worldMapOverlaySvg(current,selectedData.regions,loreMapMarkers,selectedData.biomes||[],selectedData.specialRegions||[])}</div>`:worldMapSvg(current,selectedData.regions,loreMapMarkers,{biomes:selectedData.biomes||[],specialRegions:selectedData.specialRegions||[]})}${current.description?`<p class="muted">${esc(current.description)}</p>`:''}${admin?`<details class="world-editor"><summary>✎ Editar identificação do mapa</summary><form id="world-map-update-form" class="form-grid" enctype="multipart/form-data"><input type="hidden" name="id" value="${esc(current.id)}">${field('Nome','name','text',current.name,'required')}${selectField('Estilo visual','style',[{value:'illustrated',label:'Mapa ilustrado'},{value:'vector',label:'Mapa vetorial SVG'}],current.style||'vector')}${imageUploadField('Imagem de fundo (opcional)','world_map_image','world-map',current.image_url||'','image_url')}<div class="full">${current.level==='continent'?`<div class="full world-geometry-help"><strong>Contorno do continente</strong><small>O desenho pode ser feito diretamente no mapa usando o botão Editar contornos.</small></div>${textarea('Vértices do contorno','polygon_text',worldMapNormalizePolygon(worldMapMeta(current).generator?.boundary).map(p=>p.x.toFixed(5)+','+p.y.toFixed(5)).join(' '),'rows="3"')}`:''}${textarea('Descrição','description',current.description||'')}<button class="btn primary">Salvar alterações</button></div></form></details>`:''}</section>
  <section class="panel world-submaps"><div class="panel-head"><div><span class="eyebrow">NAVEGAÇÃO HIERÁRQUICA</span><h2>${current.level==='world'?rootLabel:'Divisões deste nível'}</h2></div><span class="badge">${children.maps.length}</span></div>${children.maps.length?`<div class="world-child-grid">${children.maps.map(m=>`<button class="world-child-card" data-world-select="${esc(m.id)}"><span>🗺️</span><strong>${esc(m.name)}</strong><small>${baseLevels.find(x=>x[0]===m.level)?.[1]||m.level}</small></button>`).join('')}</div>`:empty(current.level==='world'?'Este mundo não possui submapas adicionais.':'Nenhuma subdivisão inferior cadastrada.')}</section>
  <section class="panel world-regions"><div class="panel-head"><div><span class="eyebrow">TERRITÓRIOS</span><h2>Regiões neste mapa</h2></div><span class="badge">${selectedData.regions.length}</span></div>${selectedData.regions.length?`<div class="world-region-grid">${selectedData.regions.map(r=>`<article class="world-region-card"><span class="world-region-swatch" style="background:${esc(r.color)}"></span><strong>${esc(r.name)}</strong>${r.wealth||r.security!==50||r.development?`<small>Riqueza ${r.wealth} · Segurança ${r.security} · Desenvolvimento ${r.development}</small>`:''}<p>${esc(r.notes||r.resources_text||'Território registrado no atlas.')}</p>${admin?`<details><summary>Editar região</summary><form class="world-region-update-form compact-form" data-region-id="${esc(r.id)}">${field('Nome','name','text',r.name,'required')}${field('Cor','color','color',r.color)}<div class="full world-geometry-help"><strong>Editar contorno geográfico</strong><small>Use 3 a 200 pares x,y normalizados entre 0 e 1. O ID do território será preservado para manter os vínculos com as demais camadas.</small></div>${textarea('Vértices do contorno','polygon_text',worldParsePolygon(r.polygon_json).map(p=>p.x.toFixed(5)+','+p.y.toFixed(5)).join(' '),'rows="3"')}${field('Riqueza','wealth','number',r.wealth)}${field('Segurança','security','number',r.security)}${field('Desenvolvimento','development','number',r.development)}${field('Comércio','commerce','number',r.commerce)}${field('Custo de vida','cost_of_living','number',r.cost_of_living)}${field('Crime','crime','number',r.crime)}${field('Governo','government','text',r.government||'')}${field('Moeda','currency','text',r.currency||'')}${field('Recursos','resources_text','text',r.resources_text||'')}<button class="btn secondary small">Salvar</button></form></details><button class="btn danger small" data-world-region-delete="${esc(r.id)}">Remover</button>`:''}</article>`).join('')}</div>`:empty('Nenhuma divisão territorial cadastrada neste mapa.')}</section>
  ${worldBiomePanelMarkup(current.id,selectedData.regions,selectedData.biomes||[],admin)}
  ${worldBioMendPanelMarkup(current.id,selectedData,admin)}
  ${worldSpecialRegionsPanelMarkup(current.id,selectedData.regions,selectedData.specialRegions||[],admin)}
  ${worldLorePanelMarkup(current.id,selectedData.regions,selectedData,admin)}
  ${worldSystemsPanelMarkup(current.id,selectedData.regions,selectedData,admin,worldCharacters)}
  ${worldWarSimulationPanelMarkup(current.id,selectedData.regions,selectedData,admin)}
  ${admin&&nextLevelOption?`<details class="panel world-editor"><summary>＋ Adicionar submapa manualmente</summary><form id="world-map-form" class="form-grid"><input type="hidden" name="parent_id" value="${esc(current.id)}"><input type="hidden" name="style" value="vector">${field('Nome','name','text','','required maxlength="100"')}${selectField('Nível','level',[{value:nextLevelOption[0],label:nextLevelOption[1]}],nextLevel)}${textarea('Descrição','description')}<div class="full world-geometry-help"><strong>Contorno do continente (opcional)</strong><small>Para continentes, informe 3 a 200 vértices x,y entre 0 e 1, separados por espaço. Ex.: 0.12,0.2 0.3,0.18 0.34,0.5 0.2,0.7. Para outros níveis, deixe vazio.</small></div>${textarea('Vértices do contorno','polygon_text','','rows="3" placeholder="0.12,0.2 0.3,0.18 0.34,0.5 0.2,0.7"')}<div class="full"><button class="btn primary">Adicionar submapa</button></div></form></details>`:''}${admin?`<details class="panel world-editor"><summary>＋ Adicionar região territorial</summary><form id="world-region-form" class="form-grid"><input type="hidden" name="map_id" value="${esc(current.id)}">${field('Nome da região','name','text','','required')}${field('Cor no mapa','color','color','#6d3b68')}<div class="full world-geometry-help"><strong>Desenho do território</strong><small>Informe 3 a 200 vértices no formato x,y (0 a 1), separados por espaço. Sem coordenadas, o sistema cria uma forma inicial automaticamente.</small></div>${textarea('Vértices do território','polygon_text','','rows="3" placeholder="0.12,0.2 0.3,0.18 0.34,0.5 0.2,0.7"')}${field('Riqueza (0–100)','wealth','number','0','min="0" max="100"')}${field('Segurança (0–100)','security','number','50','min="0" max="100"')}${field('Desenvolvimento (0–100)','development','number','0','min="0" max="100"')}${field('Comércio (0–100)','commerce','number','0','min="0" max="100"')}${field('Custo de vida (0–100)','cost_of_living','number','0','min="0" max="100"')}${field('Crime (0–100)','crime','number','0','min="0" max="100"')}${field('Governo','government')}${field('Moeda','currency')}${field('Recursos','resources_text')}<div class="full"><button class="btn primary">Salvar região</button></div></form></details><details class="panel world-editor"><summary>＋ Adicionar ponto de interesse</summary><form id="world-marker-form" class="form-grid"><input type="hidden" name="map_id" value="${esc(current.id)}">${field('Nome do local','name','text','','required')}${selectField('Categoria','category',[{value:'city',label:'Cidade'},{value:'settlement',label:'Povoado'},{value:'dungeon',label:'Masmorra'},{value:'landmark',label:'Marco'},{value:'poi',label:'Outro ponto de interesse'}])}<input type="hidden" name="x" value="0.5"><input type="hidden" name="y" value="0.5"><input type="hidden" name="position_set" value="0"><div class="full world-marker-pick-row"><button type="button" class="btn secondary" data-world-marker-pick>⌖ Escolher posição no mapa</button><span id="world-marker-position-label" class="hint">A posição será definida ao clicar no mapa.</span></div>${field('Descrição','description')}<div class="full"><button class="btn primary">Adicionar ponto</button></div></form></details>`:''}
  <section class="panel world-markers"><div class="panel-head"><h2>Pontos de interesse</h2><span class="badge">${selectedData.markers.length}</span></div>${selectedData.markers.length?`<div class="list">${selectedData.markers.map(m=>`<div class="list-row"><span class="row-main"><strong>${esc(m.name)}</strong><small>${esc(m.category)} · ${Math.round(m.x*100)}%, ${Math.round(m.y*100)}%</small></span>${admin?`<button class="btn danger small" data-world-marker-delete="${esc(m.id)}">Remover</button>`:''}</div>`).join('')}</div>`:empty('Nenhum ponto de interesse cadastrado.')}</section>`}</div></div>`;
}

async function pageWallet(mode){
  const harexBase=await api(`/api/harex?mode=${mode}`);
  if(state.user.role==='master'&&!state.harexTargetPlayer)state.harexTargetPlayer=harexBase.players?.[0]?.id||state.user.id;
  const harex=state.user.role==='master'?await api(`/api/harex?mode=${mode}&user_id=${encodeURIComponent(state.harexTargetPlayer||state.user.id)}`):harexBase;
  const d=await api('/api/wallets');const isScene=mode==='scene';const balance=isScene?d.scene:d.card;const other=isScene?d.card:d.scene;const admin=state.user.role==='master';
  const [players,allWallets]=admin?await Promise.all([api('/api/admin/players'),api(`/api/admin/wallets?mode=${mode}`)]):[null,null];
  let statementTarget=state.user.id;
  if(admin&&players.players.length){if(!players.players.some(p=>p.id===state.walletStatementUser))state.walletStatementUser=players.players[0].id;statementTarget=state.walletStatementUser||state.user.id;}
  const period=state.walletStatementPeriod||'daily';
  const statement=await api(`/api/harex/statement?mode=${mode}&period=${period}&user_id=${encodeURIComponent(statementTarget)}`);
  state.walletStatementData=statement;
  const rows=statement.transactions||[];const accountId=statement.user?.id||state.user.id;
  const payroll=admin&&mode==='card'?await api('/api/harex/payroll'):null;
  const closingList=admin&&mode==='card'?await api('/api/harex/whatsapp-list'):null;
  state.harexPayrollData=payroll;state.harexClosingData=closingList;
  return `${pageHeader(isScene?'INSTITUIÇÃO FINANCEIRA · CENA':'INSTITUIÇÃO FINANCEIRA · CARD',isScene?'HAREX BANK · Cena':'HAREX BANK · Card','Controle financeiro do personagem e movimentações registradas. Os saldos de Cena e Card não se misturam.')}
    <div class="bank-dashboard"><div class="bank-account-card ${isScene?'scene-bank':'card-bank'}"><div class="bank-account-top"><div><span class="bank-bankmark">${icon('wallet',22)} HAREX BANK</span><small>CONTA ${isScene?'CENA':'CARD'} · ${esc(state.user.username.toUpperCase())}</small></div><span class="bank-chip"></span></div><div class="bank-account-label">SALDO DISPONÍVEL</div><div class="bank-balance">${fmtMoney(balance)} <small>CR</small></div><div class="bank-account-bottom"><span>Modalidade ${isScene?'Cena':'Card'}</span><span>Conta •••• ${esc(String(accountId||'').slice(-4)||'0000')}</span></div></div>
      <div class="bank-side-summary"><div class="bank-summary-card"><span>${icon('trending-up',17)} SALDO DISPONÍVEL</span><strong>${fmtMoney(balance)} CR</strong><small>Saldo atual nesta modalidade</small></div><div class="bank-summary-card"><span>${icon('wallet',17)} OUTRA MODALIDADE</span><strong>${fmtMoney(other)} CR</strong><small>${isScene?'Saldo no Banco de Card':'Saldo no Banco de Cena'} · separado</small></div><div class="bank-summary-card"><span>${icon('receipt',17)} MOVIMENTAÇÕES</span><strong>${rows.length}</strong><small>Registros no extrato atual</small></div></div></div>
    ${admin?`<div class="panel bank-admin-panel"><div class="panel-head"><div><span class="eyebrow">OPERAÇÕES ADMINISTRATIVAS</span><h2>Registrar movimentação</h2></div><span class="badge gold">Acesso Mestre</span></div><form id="wallet-form" class="form-grid">${selectField('Conta do jogador','user_id',players.players.map(p=>({value:p.id,label:`${p.display_name} (@${p.username})`})))}${field('Valor da movimentação','delta','number','0','required step="1"')}${field('Descrição / motivo','reason','text','','required maxlength="300"')}<div class="full"><input type="hidden" name="mode" value="${mode}"><button class="btn primary">Confirmar crédito ou débito</button><p class="hint">Valores positivos creditam; valores negativos debitam. O saldo nunca pode ficar negativo.</p></div></form></div>`:''}
    ${admin?`<div class="panel bank-accounts-panel" style="margin-top:15px"><div class="panel-head"><div><span class="eyebrow">VISÃO GERAL</span><h2>Contas dos jogadores</h2></div><span class="badge">${allWallets.wallets.length} contas</span></div><div class="bank-account-list">${allWallets.wallets.map(w=>`<div class="bank-account-row"><span class="bank-mini-chip">${icon('wallet',16)}</span><div class="row-main"><strong>${esc(w.display_name)}</strong><small>@${esc(w.username)}</small></div><strong class="bank-row-balance">${fmtMoney(w.balance)} CR</strong></div>`).join('')}</div></div>`:''}
    ${admin&&mode==='card'?`<div class="panel bank-payroll-panel" style="margin-top:15px"><div class="panel-head"><div><span class="eyebrow">FOLHA DE PAGAMENTO · CARD</span><h2>Salários diários e hierarquia</h2></div><span class="badge">Fechamento 20:00</span></div><p class="hint">O sistema paga automaticamente às 20h (horário de Brasília). O salário-base é o maior salário entre os cargos; cargos marcados como acumuláveis podem acrescentar remuneração.</p><form id="harex-pay-role-form" class="form-grid">${selectField('Editar cargo existente (opcional)','id',[{value:'',label:'Criar novo cargo'},...payroll.roles.map(r=>({value:r.id,label:`${r.name} · ${r.section_name}`}))],'')}${field('Nome do cargo','name','text','','required maxlength="80"')}${field('Seção da lista','section_name','text','Membros','required')}${field('Ordem hierárquica (menor = acima)','hierarchy_order','number','10','min="0"')}${field('Salário diário (CR)','daily_salary','number','0','min="0"') }<label><input type="checkbox" name="stack_salary"> Somar como remuneração adicional</label><div class="full"><button class="btn primary">Salvar cargo remunerado</button></div></form><form id="harex-pay-assignment-form" class="form-grid" style="margin-top:12px">${selectField('Pessoa','user_id',payroll.players.map(p=>({value:p.id,label:`${p.display_name} (@${p.username})`})))}${selectField('Cargo','role_id',payroll.roles.filter(r=>r.active).map(r=>({value:r.id,label:`${r.name} · ${r.section_name}`})))}<div class="full"><button class="btn secondary">Vincular cargo à pessoa</button></div></form>${payroll.roles.length?`<h3>Cargos remunerados</h3><div class="list">${payroll.roles.map(r=>`<div class="list-row"><span class="row-main"><strong>${esc(r.name)} · ${esc(r.section_name)}</strong><small>Ordem ${r.hierarchy_order} · ${r.stack_salary?'Remuneração adicional':'Salário principal'}</small></span><strong>${fmtMoney(r.daily_salary)} CR/dia</strong></div>`).join('')}</div>`:empty('Cadastre os cargos e salários para iniciar a folha.')}${payroll.assignments.length?`<h3>Vínculos de cargos</h3><div class="list">${payroll.assignments.map(r=>`<div class="list-row"><span class="row-main"><strong>${esc(r.display_name)}</strong><small>${esc(r.role_name)} · ${esc(r.section_name)} · ${fmtMoney(r.daily_salary)} CR/dia</small></span><button class="btn danger small" data-pay-role-remove="${esc(r.id)}">Remover</button></div>`).join('')}</div>`:''}<div class="panel bank-closing-tools" style="margin-top:12px"><div class="panel-head"><div><span class="eyebrow">LISTA OFICIAL</span><h3>Portadores do Pataco</h3></div><button class="btn secondary small" data-copy-bank-list ${closingList.closing?'':'disabled'}>${icon('clipboard',14)} Copiar lista</button></div>${closingList.closing?`<p class="hint">Último fechamento: ${fmtDate(closingList.closing.closed_at)} · Período ${esc(closingList.closing.period_key)} · ${closingList.rows.length} pessoas.</p>`:empty('A lista será criada após o primeiro fechamento automático das 20h.')}</div></div>`:''}
    <div class="panel harex-credit-panel" style="margin-top:15px">${admin?`<div class="statement-filter">${selectField('Analisar jogador','harex_target_user',harex.players.map(p=>({value:p.id,label:`${p.display_name} (@${p.username})`})),harex.targetId)}</div>`:''}<div class="panel-head"><div><span class="eyebrow">HAREX BANK · CRÉDITO</span><h2>Perfil de crédito</h2></div><span class="badge ${harex.profile?.approved?'green':'gold'}">${harex.profile?.approved?'Aprovado pelo Mestre':'Em análise'}</span></div><div class="grid three"><div class="bank-summary-card"><span>PONTUAÇÃO</span><strong>${harex.score}</strong><small>Pontos configurados pelo Mestre</small></div><div class="bank-summary-card"><span>PATRIMÔNIO LÍQUIDO DISPONÍVEL</span><strong>${fmtMoney(harex.balance)} CR</strong><small>Dívida ativa: ${fmtMoney(harex.debt)} CR · Patrimônio líquido: ${fmtMoney(Math.max(0,harex.balance-harex.debt))} CR</small></div><div class="bank-summary-card"><span>LIMITE DE CRÉDITO</span><strong>${harex.profile?.manual_limit==null?fmtMoney(Math.max(0,harex.score*100000)):fmtMoney(harex.profile.manual_limit)} CR</strong><small>${harex.profile?.manual_limit==null?'Cálculo por pontos (100.000 CR/ponto)':'Limite manual do Mestre'}</small></div></div>${harex.factors.length?`<div class="list" style="margin-top:12px">${harex.factors.map(f=>`<div class="list-row"><span class="row-main"><strong>${esc(f.criterion_name)}</strong><small>${esc(f.reason||f.criterion_description||'Sem justificativa registrada.')}</small></span><strong class="${f.points<0?'money-negative':'money-positive'}">${f.points>0?'+':''}${f.points} pts</strong></div>`).join('')}</div>`:empty('O Mestre ainda não registrou critérios de pontuação para esta conta.')}
      <h3 style="margin-top:18px">Bancos regionais</h3>${harex.banks.length?`<div class="world-child-grid">${harex.banks.map(b=>`<article class="world-child-card"><strong>${esc(b.name)}</strong><small>${esc(b.region)}</small><p>${esc(b.description||'Instituição financeira regional.')}</p><small>Juros anuais: ${b.annual_interest}% · Manutenção: ${fmtMoney(b.monthly_fee)} CR · Reputação: ${b.reputation}/100</small>${b.selected?'<span class="badge green">Banco selecionado</span>':(!admin?`<button class="btn secondary small" data-harex-bank-select="${esc(b.id)}" data-mode="${mode}">Escolher banco</button>`:'')}${admin?`<details><summary>Editar condições</summary><form class="harex-bank-edit-form compact-form" data-bank-id="${esc(b.id)}">${field('Nome','name','text',b.name,'required')}${field('Região','region','text',b.region,'required')}${field('Juros anuais (%)','annual_interest','number',b.annual_interest)}${field('Manutenção mensal','monthly_fee','number',b.monthly_fee)}${field('Tarifa de serviço','service_fee','number',b.service_fee)}${field('Reputação','reputation','number',b.reputation)}${textarea('Descrição','description',b.description||'')}<button class="btn secondary small">Salvar condições</button></form></details>`:''}</article>`).join('')}</div>`:empty('O Mestre ainda não cadastrou bancos regionais.')}
      ${admin?`<details class="world-editor"><summary>＋ Cadastrar banco regional</summary><form id="harex-bank-form" class="form-grid">${field('Nome do banco','name','text','','required')}${field('Região de atendimento','region','text','','required')}${field('Juros anuais (%)','annual_interest','number','12','min="0" step="0.1"')}${field('Manutenção mensal (CR)','monthly_fee','number','0','min="0"')}${field('Tarifa de serviço (CR)','service_fee','number','0','min="0"')}${field('Reputação (0–100)','reputation','number','50','min="0" max="100"')}<div class="full">${textarea('Descrição','description')}<button class="btn primary">Cadastrar banco</button></div></form></details>
      <details class="world-editor"><summary>⚙ Configurar critérios de pontuação</summary>${harex.criteria.map(c=>`<form class="harex-criteria-form compact-form" data-criterion="${esc(c.id)}"><strong>${esc(c.name)}</strong><input name="name" value="${esc(c.name)}" required><input name="weight" type="number" value="${c.weight}" aria-label="Peso"><input name="description" value="${esc(c.description)}" aria-label="Descrição"><button class="btn secondary small">Salvar</button></form>`).join('')}</details>
      <details class="world-editor"><summary>＋ Ajustar pontuação de jogador</summary><form id="harex-factor-form" class="form-grid"><input type="hidden" name="mode" value="${mode}">${selectField('Jogador','user_id',harex.players.map(p=>({value:p.id,label:`${p.display_name} (@${p.username})`})),harex.targetId)}${selectField('Critério','criterion_id',harex.criteria.filter(c=>c.id!=='wealth').map(c=>({value:c.id,label:c.name})))}${field('Pontos (positivo ou negativo)','points','number','0','required step="1"')}${field('Justificativa','reason','text','','required maxlength="500"')}<div class="full"><button class="btn primary">Registrar ajuste</button></div></form></details>
      <details class="world-editor"><summary>✓ Aprovar e definir limite de crédito</summary><form id="harex-approval-form" class="form-grid"><input type="hidden" name="mode" value="${mode}">${selectField('Jogador','user_id',harex.players.map(p=>({value:p.id,label:`${p.display_name} (@${p.username})`})),harex.targetId)}${field('Ajuste manual de pontos','manual_adjustment','number','0','step="1"')}${field('Limite manual (vazio = cálculo automático)','manual_limit','number','','min="0"')}<label class="full"><input type="checkbox" name="approved"> Aprovar concessão de crédito</label><div class="full"><button class="btn primary">Salvar perfil de crédito</button></div></form></details>`:''}
      ${!admin?`<details class="world-editor"><summary>Solicitar empréstimo</summary><form id="harex-loan-form" class="form-grid">${selectField('Banco','bank_id',harex.banks.map(b=>({value:b.id,label:`${b.name} — ${b.region}`})))}${field('Valor solicitado (CR)','principal','number','1000','min="1" required')}${field('Parcelas','installments','number','1','min="1" max="120" required')}<input type="hidden" name="mode" value="${mode}"><div class="full"><button class="btn primary" ${!harex.profile?.approved?'disabled':''}>Solicitar empréstimo</button><p class="hint">A solicitação só é liberada após aprovação do Mestre. A dívida fica separada do saldo e do patrimônio próprio.</p></div></form></details>`:''}
      <h3 style="margin-top:18px">Empréstimos e dívidas</h3>${harex.loans.length?`<div class="list">${harex.loans.map(l=>`<div class="list-row"><span class="row-main"><strong>${esc(l.bank_name)} · ${fmtMoney(l.principal)} CR</strong><small>Saldo devedor ${fmtMoney(l.outstanding)} CR · ${l.installments} parcela(s) · ${l.annual_interest}% a.a.</small>${l.schedule?.length?`<details><summary>Ver cronograma (${l.schedule.filter(x=>x.status==='paid').length}/${l.schedule.length} pagas)</summary>${l.schedule.map(i=>`<p class="hint">Parcela ${i.installment_number} · ${fmtDate(i.due_date+'T00:00:00')} · ${fmtMoney(i.amount)} CR · ${i.status==='paid'?'Paga':'Pendente'}</p>`).join('')}</details>`:''}</span><span class="badge ${l.status==='paid'?'green':''}">${esc(l.status)}</span>${l.status==='active'&&!admin?`<button class="btn secondary small" data-harex-pay="${esc(l.id)}" data-amount="${l.installment_amount}">Pagar ${fmtMoney(Math.min(l.installment_amount,l.outstanding))} CR</button>`:''}</div>`).join('')}</div>`:empty('Nenhum empréstimo registrado.')}<h3 style="margin-top:18px">Livro-razão de crédito</h3>${harex.ledger.length?`<div class="bank-transaction-list">${harex.ledger.map(t=>`<div class="bank-transaction-row"><span class="bank-transaction-icon ${t.amount>=0?'credit':'debit'}">${icon(t.amount>=0?'trending-up':'trending-down',17)}</span><div class="row-main"><strong>${esc(t.description)}</strong><small>${esc(t.entry_type)} · ${fmtDate(t.created_at)}</small></div><div class="bank-transaction-values"><strong class="${t.amount>=0?'money-positive':'money-negative'}">${t.amount>0?'+':''}${fmtMoney(t.amount)} CR</strong><small>Saldo após: ${fmtMoney(t.balance_after)} CR</small></div></div>`).join('')}</div>`:empty('Nenhuma movimentação de crédito registrada.')}</div>
    <div class="panel bank-statement" style="margin-top:15px"><div class="panel-head"><div><span class="eyebrow">HISTÓRICO DA CONTA</span><h2>Extrato bancário</h2><small class="hint">Última atualização bancária: ${statement.lastBankUpdate?fmtDate(statement.lastBankUpdate):'ainda não registrada'}</small></div><span class="badge">${rows.length} lançamentos</span></div>${admin?`<div class="statement-filter">${selectField('Consultar conta','wallet_extract_user',players.players.map(p=>({value:p.id,label:`${p.display_name} (@${p.username})`})),state.walletStatementUser)}</div>`:''}<div class="statement-filter"><label>Período</label><div class="inline"><button class="btn ${period==='daily'?'primary':'secondary'} small" data-statement-period="daily">Diário</button><button class="btn ${period==='weekly'?'primary':'secondary'} small" data-statement-period="weekly">Última semana</button><button class="btn ${period==='monthly'?'primary':'secondary'} small" data-statement-period="monthly">Últimos 30 dias</button><button class="btn ghost small" data-copy-statement>${icon('clipboard',14)} Copiar extrato</button></div></div><div class="grid three"><div class="bank-summary-card"><span>SALDO INICIAL</span><strong>${fmtMoney(statement.openingBalance)} CR</strong></div><div class="bank-summary-card"><span>SALDO FINAL DO PERÍODO</span><strong>${fmtMoney(statement.closingBalance)} CR</strong></div><div class="bank-summary-card"><span>SALDO ATUAL</span><strong>${fmtMoney(statement.balance)} CR</strong></div></div>${rows.length?`<div class="bank-transaction-list">${rows.map(t=>`<div class="bank-transaction-row"><span class="bank-transaction-icon ${t.delta>=0?'credit':'debit'}">${icon(t.delta>=0?'trending-up':'trending-down',17)}</span><div class="row-main"><strong>${esc(t.reason)}</strong><small>${fmtDate(t.created_at)} · ${esc(t.created_by_name||'Sistema')}</small></div><div class="bank-transaction-values"><strong class="${t.delta>=0?'money-positive':'money-negative'}">${t.delta>0?'+':''}${fmtMoney(t.delta)} CR</strong><small>Saldo: ${fmtMoney(t.balance_after)} CR</small></div></div>`).join('')}</div>`:empty('Nenhuma movimentação neste período.')}</div>`;
}

async function pageInventory(){
  const charData=await api('/api/characters');const chars=charData.characters||[];state.characters=chars;
  if(!state.inventoryTargetCharacter){
    return `${pageHeader('MODO CENA','Inventários','Escolha um personagem para abrir sua mochila. O Mestre pode consultar todos os inventários, inclusive os ocultos nos perfis públicos.')}
      <div class="inventory-character-grid">${chars.length?chars.map(ch=>`<button class="inventory-character-tile" data-open-inventory-character="${esc(ch.id)}"><div class="inventory-character-art">${ch.image_url?`<img src="${esc(ch.image_url)}" alt="${esc(ch.name)}">`:icon('character',42)}</div><div><span class="eyebrow">${esc(ch.player_name||state.user.display_name)}</span><strong>${esc(ch.name)}</strong><small>${esc(ch.race||'Raça não definida')} · ${esc(ch.sub_race||'')}</small></div><span class="inventory-open-arrow">${icon('chevron',18)}</span></button>`).join(''):empty('Ainda não existem personagens de Cena cadastrados.')}</div>`;
  }
  const selected=chars.find(c=>c.id===state.inventoryTargetCharacter);
  if(!selected){state.inventoryTargetCharacter='';return empty('Personagem não encontrado.');}
  const d=await api(`/api/inventory?character_id=${encodeURIComponent(selected.id)}`);const items=d.items||[];const focused=items.find(i=>i.id===state.inventoryItemDetailsId);
  return `${pageHeader('MODO CENA · INVENTÁRIO',selected.name,`Inventário individual de ${selected.player_name||'personagem'}. O Mestre sempre possui acesso administrativo completo.`)}
    <div class="inventory-character-banner"><button class="btn ghost small" data-inventory-back>${icon('chevronLeft',15)} Todos os personagens</button><div class="inventory-character-banner-main">${selected.image_url?`<img src="${esc(selected.image_url)}" alt="${esc(selected.name)}">`:`<span>${icon('character',32)}</span>`}<div><strong>${esc(selected.name)}</strong><small>${esc(selected.race||'Raça')} · ${esc(selected.sub_race||'')} · ${esc(selected.player_name||state.user.display_name)}</small></div></div><div class="inventory-count"><strong>${items.length}</strong><small>itens registrados</small></div></div>
    ${state.user.role==='master'?`<div class="inventory-add-toolbar"><div><span class="eyebrow">CONTROLE DO MESTRE</span><h2>Gerenciar mochila</h2><p class="hint">Primeiro selecione o personagem; depois adicione itens diretamente ao inventário dele.</p></div><button class="btn primary" data-toggle-add-item>${icon('plus',16)} ${state.showInventoryForm?'Fechar formulário':'Adicionar Item'}</button></div>`:''}
    ${state.showInventoryForm&&state.user.role==='master'?`<div class="panel inventory-add-panel"><div class="panel-head"><h2>Novo item para ${esc(selected.name)}</h2><span class="badge gold">Mestre</span></div><form id="inventory-form" class="form-grid" enctype="multipart/form-data"><input type="hidden" name="character_id" value="${esc(selected.id)}">${field('Nome do item','item_name','text','','required')}${field('Categoria','category','text','Item')}${field('Quantidade','quantity','number','1','min="1" required')}${field('Raridade','rarity','text','Comum')}${imageUploadField('Imagem do item','item_image','item')}<div class="full">${textarea('Descrição','description')}${textarea('Efeitos e capacidades','effects_text')}${textarea('Restrições / condições','restrictions_text')}</div><div class="full"><button class="btn primary">Adicionar ao inventário</button></div></form></div>`:''}
    <div class="inventory-item-grid">${items.length?items.map(i=>`<article class="inventory-item-tile"><button type="button" class="inventory-item-main" data-inventory-item-details="${esc(i.id)}"><div class="inventory-item-art">${i.image_url?`<img src="${esc(i.image_url)}" alt="${esc(i.item_name)}" loading="lazy">`:icon('inventory',28)}</div><strong>${esc(i.item_name)}</strong><span>${esc(i.category||'Item')}</span><b>× ${i.quantity}</b></button><div class="inventory-item-actions"><button class="btn ghost small" data-inventory-item-details="${esc(i.id)}">Ver detalhes</button>${state.user.role==='master'||selected.user_id===state.user.id?`<button class="btn ghost small" data-item-visibility="${esc(i.id)}" data-public="${i.is_public?'true':'false'}">${i.is_public?'Visível':'Oculto'}</button>`:''}</div></article>`).join(''):empty('Este inventário ainda está vazio.')}</div>
    ${focused?`<div class="panel item-detail-panel" id="inventory-item-detail"><div class="panel-head"><div><span class="eyebrow">PERFIL DO ITEM</span><h2>${esc(focused.item_name)}</h2></div><button class="btn ghost small" data-close-inventory-item>Fechar</button></div>${focused.image_url?`<img class="item-detail-image" src="${esc(focused.image_url)}" alt="${esc(focused.item_name)}">`:''}<div class="scene-profile-facts"><div><small>Quantidade</small><strong>${focused.quantity}</strong></div><div><small>Categoria</small><strong>${esc(focused.category)}</strong></div><div><small>Raridade</small><strong>${esc(focused.rarity||'Não definida')}</strong></div></div><p>${esc(focused.description||'Sem descrição.')}</p><p><strong>Efeitos:</strong> ${esc(focused.effects_text||'Não informado')}</p><p><strong>Restrições:</strong> ${esc(focused.restrictions_text||'Não informado')}</p></div>`:''}`;
}

async function pageCrafting() {
  const [data, chars] = await Promise.all([api('/api/recipes'), api('/api/characters')]);
  state.characters = chars.characters;
  const master = state.user.role === 'master';
  const diagnostics=master?await api('/api/admin/module-diagnostics'):null;
  return `${pageHeader('MODO CENA','Crafting e receitas','Receitas precisam ser desbloqueadas pelo Mestre. O sistema verifica ingredientes e ferramentas antes de fabricar.')}
    ${diagnostics?`<div class="module-diagnostic-strip">${diagnostics.modules.filter(x=>['Receitas','Ingredientes das receitas','Desbloqueios de receitas'].includes(x.module)).map(x=>`<span class="${x.ok?'ok':'bad'}">${esc(x.module)}: ${x.ok?'OK':'verificar D1'}</span>`).join('')}</div>`:''}
    ${master?`<div class="grid two"><div class="panel"><h2>Cadastrar receita</h2><form id="recipe-form" class="form-grid">${field('Nome da receita','name','text','','required')}${field('Ferramenta necessária (opcional)','tool_required')}${field('Item produzido','result_item_name','text','','required')}${field('Categoria do resultado','result_category','text','Item')}${field('Quantidade produzida','result_quantity','number','1','min="1"')}${textarea('Ingredientes (um por linha: nome | quantidade)','ingredients_text','','required')}<div class="full">${textarea('Descrição','description')}${textarea('Descrição do resultado','result_description')}</div><div class="full"><button class="btn primary">Cadastrar receita</button></div></form></div><div class="panel"><h2>Desbloquear receita</h2><form id="recipe-unlock-form" class="form-grid">${selectField('Personagem','character_id',chars.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`})))}${selectField('Receita','recipe_id',data.recipes.map(r=>({value:r.id,label:r.name})))}<div class="full">${textarea('Observação','note')}</div><div class="full"><button class="btn secondary">Liberar para personagem</button></div></form></div></div>`:''}
    ${data.recipes.length?`<div class="grid two" style="margin-top:15px">${data.recipes.map(r=>`<div class="panel"><div class="panel-head"><h2>${esc(r.name)}</h2><span class="badge ${r.unlocked?'green':'gold'}">${master?'Catálogo':r.unlocked?'Desbloqueada':'Bloqueada'}</span></div><p class="muted">${esc(r.description||'Sem descrição.')}</p><p class="hint"><strong>Ingredientes:</strong> ${r.ingredients.map(i=>`${esc(i.item_name)} × ${i.quantity}`).join(', ')}</p><p class="hint"><strong>Ferramenta:</strong> ${esc(r.tool_required||'Nenhuma')}</p><p class="hint"><strong>Resultado:</strong> ${esc(r.result_item_name)} × ${r.result_quantity}</p></div>`).join('')}</div>`:empty('Nenhuma receita disponível ou desbloqueada.')}
    <div class="panel" style="margin-top:15px"><h2>${master?'Executar crafting em nome de um personagem':'Fabricar item'}</h2><form id="craft-form" class="form-grid">${master?selectField('Personagem','character_id',chars.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`}))):''}${selectField('Receita','recipe_id',data.recipes.map(r=>({value:r.id,label:r.name})))}<div class="full"><button class="btn primary">Fabricar</button></div></form><p class="hint">O servidor verifica desbloqueio, ingredientes e ferramenta. Se faltar qualquer recurso, a operação é recusada sem consumir itens.</p></div>`;
}

async function pageBosses() {
  const d=await api('/api/creatures'); const master=state.user.role==='master';
  const diagnostics=master?await api('/api/admin/module-diagnostics'):null;
  return `${pageHeader('MODO CENA','Bosses e monstros','Banco de criaturas do universo. Fichas, capacidades, resistências, fraquezas e drops são cadastrados pelo Mestre.')}
    ${diagnostics?`<div class="module-diagnostic-strip">${diagnostics.modules.filter(x=>x.module==='Criaturas e bosses').map(x=>`<span class="${x.ok?'ok':'bad'}">${esc(x.module)}: ${x.ok?'OK':'verificar D1'}</span>`).join('')}</div>`:''}
    ${master?`<div class="panel"><h2>Cadastrar criatura</h2><form id="creature-form" class="form-grid">${field('Nome','name','text','','required')}${selectField('Tipo','creature_type',[{value:'monster',label:'Monstro'},{value:'boss',label:'Boss'}])}${field('HP (opcional)','hp','number')}${selectField('Visibilidade','status',[{value:'hidden',label:'Oculto'},{value:'discovered',label:'Descoberto'},{value:'defeated',label:'Derrotado'}])}<div class="full">${textarea('Descrição','description')}${textarea('Atributos / estatísticas (JSON)','stats_json','{}')}${textarea('Habilidades','abilities_text')}${textarea('Resistências','resistances_text')}${textarea('Fraquezas','weaknesses_text')}${textarea('Drops possíveis','drops_text')}</div><div class="full"><button class="btn primary">Cadastrar criatura</button></div></form></div>`:''}
    <div class="grid two" style="margin-top:15px">${d.creatures.length?d.creatures.map(c=>`<div class="panel"><div class="panel-head"><div><span class="eyebrow">${c.creature_type==='boss'?'BOSS':'MONSTRO'}</span><h2 style="margin-top:4px">${esc(c.name)}</h2></div><span class="badge ${c.status==='defeated'?'green':c.status==='hidden'?'red':'gold'}">${esc(c.status)}</span></div><p class="muted">${esc(c.description)}</p><p class="hint">HP: ${c.hp??'Não informado'}</p><div class="divider"></div><p class="hint"><strong>Habilidades:</strong><br>${esc(c.abilities_text||'—')}</p><p class="hint"><strong>Resistências:</strong> ${esc(c.resistances_text||'—')}</p><p class="hint"><strong>Fraquezas:</strong> ${esc(c.weaknesses_text||'—')}</p><p class="hint"><strong>Drops:</strong> ${esc(c.drops_text||'—')}</p>${master?`<div class="inline"><button class="btn small secondary" data-creature-status="${c.id}" data-next-status="discovered">Marcar descoberto</button><button class="btn small primary" data-creature-status="${c.id}" data-next-status="defeated">Marcar derrotado</button></div>`:''}</div>`).join(''):empty('Nenhuma criatura cadastrada ou descoberta.')}</div>`;
}

async function pageSceneSheets(){
  const [d,chars]=await Promise.all([api('/api/scene-skill-sheets'),api('/api/scene-skill-sheet-characters').catch(()=>({characters:[]}))]);const sheets=d.sheets||[],canManage=!!d.canManage,characters=chars.characters||[];
  const editing=sheets.find(x=>x.id===state.sceneSheetEditId)||null;
  const existingAttrs=editing?.attributes_json?JSON.parse(editing.attributes_json):[];
  const existingObs=editing?.observations_json?JSON.parse(editing.observations_json):[];
  const tagText=(editing?.tags_json?JSON.parse(editing.tags_json):[]).join(', ');
  const form=canManage&&state.showSceneSheetForm?`<section class="panel"><div class="panel-head"><div><span class="eyebrow">FICHEIRO · MODO CENA</span><h2>${editing?'Editar ficha':'Produzir nova ficha'}</h2></div><button type="button" class="btn ghost small" data-close-scene-sheet>Fechar</button></div><form id="scene-skill-sheet-form" class="form-grid">${editing?`<input type="hidden" name="id" value="${esc(editing.id)}">`:''}${field('Nome da habilidade / ficha','name','text',editing?.name||'','required maxlength="120"')}${field('Rank','rank','text',editing?.rank||'','maxlength="40"')}${field('Preço em CR','price','number',String(editing?.price||0),'min="0"')}${field('Imagem (URL opcional)','image_url','url',editing?.image_url||'')}<div class="full">${textarea('Descrição','description',editing?.description||'','maxlength="5000"')}<div class="full"><div class="panel-head"><h3>Atributos e efeitos</h3><button type="button" class="btn secondary small" data-add-scene-attribute>Adicionar atributo</button></div><div id="scene-attributes-list">${(existingAttrs.length?existingAttrs:[{}]).map(a=>`<div class="scene-attribute-row form-grid"><label>Atributo<select name="attribute"><option value="ATK" ${a.attribute==='ATK'?'selected':''}>ATK</option><option value="DEF" ${a.attribute==='DEF'?'selected':''}>DEF</option><option value="HP" ${a.attribute==='HP'?'selected':''}>HP</option><option value="VG" ${a.attribute==='VG'?'selected':''}>VG</option><option value="EN" ${a.attribute==='EN'?'selected':''}>EN</option></select></label>${field('Valor / efeito','value','text',a.value||'')}${field('Condição','condition','text',a.condition||'')}${field('Custo','cost','text',a.cost||'')}<button type="button" class="btn ghost small" data-remove-scene-attribute>Remover</button></div>`).join('')}</div><div class="panel-head" style="margin-top:14px"><h3>Observações</h3><button type="button" class="btn secondary small" data-add-scene-observation>Adicionar observação</button></div><div id="scene-observations-list">${(existingObs.length?existingObs:['']).map(o=>`<div class="scene-observation-row inline"><textarea name="observation" rows="2" placeholder="Escreva a observação">${esc(o)}</textarea><button type="button" class="btn ghost small" data-remove-scene-observation>Remover</button></div>`).join('')}</div></div>${field('Tags separadas por vírgula','tags_text','text',tagText)}<label>Personagens vinculados<select name="character_ids" multiple size="5">${characters.map(c=>`<option value="${esc(c.id)}" ${(editing?.character_names||'').includes(c.name)?'selected':''}>${esc(c.name)} · ${esc(c.player_name||'')}</option>`).join('')}</select></label></div><label class="inline"><input type="checkbox" name="is_published" ${editing?.is_published===0?'':'checked'}> Publicar ficha</label><div class="full"><button class="btn primary">${editing?'Salvar alterações':'Publicar ficha'}</button></div></form></section>`:'';
  return `${pageHeader('MODO CENA','Biblioteca de fichas','Fichas produzidas pelo Ficheiro para personagens de Cena. Este acervo é independente das fichas do Modo Card.')}
    ${canManage?`<div class="panel"><div class="panel-head"><div><span class="eyebrow">FERRAMENTAS DO FICHEIRO</span><h2>Administração da biblioteca</h2></div><span class="badge">${sheets.length} fichas</span></div><button type="button" class="btn primary" data-new-scene-sheet>${icon('plus',15)} Produzir ficha</button></div>${form}`:''}
    <div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Fichas publicadas</h2><span class="badge">${sheets.filter(x=>x.is_published).length}</span></div><div class="field"><label for="scene-sheet-search">Pesquisar ficha ou personagem</label><input id="scene-sheet-search" placeholder="Nome da ficha ou personagem"></div><div class="grid two" id="scene-sheet-list">${sheets.length?sheets.map(x=>{let attrs=[],obs=[],tags=[];try{attrs=JSON.parse(x.attributes_json||'[]');obs=JSON.parse(x.observations_json||'[]');tags=JSON.parse(x.tags_json||'[]')}catch{}return `<article class="panel"><div class="panel-head"><h3>${esc(x.name)}</h3><span class="badge purple">${esc(x.rank||'Sem rank')}</span></div>${x.image_url?`<img class="scene-sheet-image" src="${esc(x.image_url)}" alt="${esc(x.name)}">`:''}<p>${esc(x.description||'Sem descrição.')}</p><div class="hint"><strong>Atributos</strong>${attrs.map(a=>`<p>${esc(a.attribute)}: ${esc(a.value)}${a.condition?` · ${esc(a.condition)}`:''}${a.cost?` · Custo: ${esc(a.cost)}`:''}</p>`).join('')||'<p>Sem atributos registrados.</p>'}</div>${obs.map((o,i)=>`<p class="hint"><strong>OBS. <sup>${i+1}</sup></strong> ${esc(o)}</p>`).join('')}<p class="hint">Personagens: ${esc(x.character_names||'Nenhum vínculo')}</p><div class="inline">${tags.map(t=>`<span class="badge">#${esc(t)}</span>`).join('')}<span class="badge gold">${fmtMoney(x.price||0)} CR</span></div>${canManage?`<div class="inline" style="margin-top:10px"><button class="btn secondary small" data-edit-scene-sheet="${esc(x.id)}">Editar</button><button class="btn ghost small" data-archive-scene-sheet="${esc(x.id)}">Despublicar</button></div>`:''}</article>`}).join(''):empty('Nenhuma ficha de Cena publicada.')}</div></div>`;
}

async function pageMissions() {
  const d=await api('/api/missions'); const master=state.user.role==='master';
  const diagnostics=master?await api('/api/admin/module-diagnostics'):null;
  return `${pageHeader('MODO CENA','Missões','Gerencie objetivos, requisitos, dificuldade e recompensas. A conclusão narrativa continua sob controle do Mestre.')}
    ${diagnostics?`<div class="module-diagnostic-strip">${diagnostics.modules.filter(x=>['Missões','Participantes de missões'].includes(x.module)).map(x=>`<span class="${x.ok?'ok':'bad'}">${esc(x.module)}: ${x.ok?'OK':'verificar D1'}</span>`).join('')}</div>`:''}
    ${master?`<div class="panel"><h2>Criar missão</h2><form id="mission-form" class="form-grid">${field('Título','title','text','','required')}${field('Dificuldade','difficulty')}${selectField('Tipo','mission_type',[{value:'main',label:'Principal'},{value:'secondary',label:'Secundária'},{value:'secret',label:'Secreta'},{value:'group',label:'Coletiva'}])}${selectField('Visibilidade / estado','status',[{value:'available',label:'Disponível'},{value:'hidden',label:'Oculta'},{value:'active',label:'Em andamento'}])}<div class="full">${textarea('Descrição','description')}${textarea('Objetivos (um por linha)','objectives_text')}${textarea('Requisitos','requirements')}${textarea('Recompensas','rewards_text')}</div><div class="full"><button class="btn primary">Criar missão</button></div></form></div>`:''}
    <div class="grid two" style="margin-top:15px">${d.missions.length?d.missions.map(m=>{let objectives=[];try{objectives=JSON.parse(m.objectives_json||'[]')}catch{}return `<div class="panel"><div class="panel-head"><span class="badge gold">${esc(m.mission_type)}</span><span class="badge ${m.status==='completed'?'green':''}">${esc(m.status)}</span></div><h2>${esc(m.title)}</h2><p class="muted">${esc(m.description)}</p><p class="hint">Dificuldade: ${esc(m.difficulty||'Não definida')}</p>${objectives.length?`<ul class="hint">${objectives.map(o=>`<li>${esc(o)}</li>`).join('')}</ul>`:''}<p class="hint"><strong>Requisitos:</strong> ${esc(m.requirements||'—')}</p><p class="hint"><strong>Recompensas:</strong> ${esc(m.rewards_text||'—')}</p>${!master&&!m.joined&&['available','active'].includes(m.status)?`<button class="btn secondary small" data-mission-join="${m.id}">Participar</button>`:m.joined?'<span class="badge green">Você participa</span>':''}${master?`<div class="inline"><button class="btn small secondary" data-mission-status="${m.id}" data-next-status="completed">Concluir</button><button class="btn small ghost" data-mission-status="${m.id}" data-next-status="failed">Marcar falha</button></div>`:''}</div>`}).join(''):empty('Nenhuma missão publicada.')}</div>`;
}

async function pagePets(){
  const [d,chars]=await Promise.all([api('/api/pets'),api('/api/characters')]);state.characters=chars.characters;const master=state.user.role==='master';
  const selected=(d.pets||[]).find(p=>p.id===state.petDetailsId);
  return `${pageHeader('MODO CENA','Pets e companheiros','Cada pet possui perfil próprio, descrição e habilidades cadastradas manualmente pelo Mestre.')}
    ${master?`<div class="panel"><div class="panel-head"><h2>Cadastrar e vincular pet</h2><span class="badge gold">Mestre</span></div><form id="pet-form" class="form-grid" enctype="multipart/form-data">${field('Nome','name','text','','required')}${field('Espécie','species')}${selectField('Personagem proprietário','character_id',chars.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`})))}${field('Tipo de vínculo','relationship','text','pet')}${imageUploadField('Imagem do pet','pet_image','pet')}<div class="full">${textarea('Descrição','description')}${textarea('Capacidades naturais','capabilities_text')}${textarea('Restrições','restrictions_text')}</div><div class="full"><button class="btn primary">Cadastrar e vincular pet</button></div></form></div>`:''}
    <div class="pet-profile-grid">${d.pets.length?d.pets.map(p=>`<article class="pet-profile-card">${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}">`:`<div class="pet-profile-placeholder">${icon('pets',34)}</div>`}<div class="pet-profile-body"><div class="pet-profile-title"><div><span class="eyebrow">${esc(p.relationship||'PET')}</span><h2>${esc(p.name)}</h2></div><span class="badge">${esc(p.species||'Espécie não informada')}</span></div><p>${esc(p.description||'Sem descrição cadastrada.')}</p><div class="pet-capabilities"><strong>Capacidades</strong><p>${esc(p.capabilities_text||'Não informadas.')}</p><strong>Restrições</strong><p>${esc(p.restrictions_text||'Não informadas.')}</p></div><div class="pet-ability-list"><div class="panel-head"><h3>Habilidades</h3><span class="badge">${p.abilities?.length||0}</span></div>${p.abilities?.length?p.abilities.map(a=>`<div class="pet-ability-row"><strong>${esc(a.name)}</strong><small>${esc(a.category||'Habilidade')}</small><p>${esc(a.description||'')}</p>${master?`<button class="btn danger small" data-delete-pet-ability="${esc(a.id)}">Remover</button>`:''}</div>`).join(''):'<p class="hint">Nenhuma habilidade cadastrada.</p>'}</div>
      ${master||p.character_id?`<div class="inline"><button class="btn ghost small" data-pet-visibility="${esc(p.id)}" data-character-id="${esc(p.character_id||'')}" data-public="${p.is_public?'true':'false'}">${p.is_public?'Visível no perfil':'Ocultar do perfil'}</button></div>`:''}
      ${master?`<form id="pet-ability-form" class="form-grid compact-form"><input type="hidden" name="pet_id" value="${esc(p.id)}">${field('Nova habilidade','name','text','','required')}${field('Categoria','category','text','Habilidade')}<div class="full">${textarea('Descrição','description')}</div><div class="full"><button class="btn secondary">Adicionar habilidade ao pet</button></div></form>`:''}
      <button class="btn ghost small" data-pet-details="${esc(p.id)}">${selected?.id===p.id?'Perfil aberto':'Abrir perfil completo'}</button>${selected?.id===p.id?`<div class="notice blue">Perfil completo de ${esc(p.name)} aberto. ${p.abilities?.length||0} habilidades registradas.</div>`:''}</div></article>`).join(''):empty('Nenhum pet cadastrado.')}</div>`;
}


async function pageScenes() {
  const [d,chars,roundData]=await Promise.all([api('/api/scenes'),api('/api/characters'),api('/api/rounds')]); state.characters=chars.characters; state.sceneList=d.scenes;
  const master=state.user.role==='master';
  return `${pageHeader('MODO CENA','Cenas e rodadas','Crie cenas, associe personagens e registre ações com resultados de d100 inseridos manualmente.')}
    ${master?`<div class="grid two"><div class="panel"><h2>Nova cena</h2><form id="scene-form">${field('Título','title','text','','required')}${field('Localização','location')}${textarea('Descrição','description')}<div class="field"><label>Participantes</label><div class="list">${chars.characters.map(c=>`<label class="list-row" style="justify-content:flex-start"><input type="checkbox" name="character_ids" value="${c.id}"><span>${esc(c.name)} <small class="muted">— ${esc(c.player_name||'')}</small></span></label>`).join('')}</div></div><button class="btn primary">Criar cena</button></form></div><div class="panel"><h2>Registrar rodada</h2><form id="round-form">${selectField('Cena','scene_id',d.scenes.filter(s=>s.status==='active').map(s=>({value:s.id,label:s.title})))}${selectField('Personagem','character_id',chars.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`})))}${textarea('Ação do jogador','action','',{required:'required'})}<div class="form-grid">${field('Resultado d100','raw_roll','number','','min="1" max="100" required')}${field('Modificador','modifier','number','0')}</div>${textarea('Narração / consequência','narration')}<button class="btn primary">Registrar rodada</button><p class="hint">A classificação será calculada com as faixas configuradas. O resultado não altera a ficha até confirmação.</p></form></div></div>`:''}
    <div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Cenas registradas</h2><span class="badge">${d.scenes.length}</span></div>${d.scenes.length?`<div class="list">${d.scenes.map(s=>`<div class="list-row"><div class="row-main"><strong>${esc(s.title)}</strong><small>${esc(s.location||'Local não definido')} • ${s.participants} participante(s) • ${fmtDate(s.created_at)}</small></div><span class="badge ${s.status==='active'?'green':''}">${esc(s.status)}</span></div>`).join('')}</div>`:empty('Nenhuma cena criada.')}</div>
    <div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Histórico de rodadas</h2><span class="badge">${roundData.rounds.length}</span></div>${roundData.rounds.length?`<div class="list">${roundData.rounds.map(r=>`<div class="list-row"><div class="row-main"><strong>${esc(r.character_name)} — ${esc(r.outcome)}</strong><small>${esc(r.scene_title)} • ${master?esc(r.player_name)+' • ':''}D100 ${r.raw_roll} ${r.modifier>=0?'+':''}${r.modifier} = ${r.final_roll} • ${fmtDate(r.created_at)}</small><small>${esc(r.action_text)}</small></div>${r.confirmed?'<span class="badge green">Confirmada</span>':master?`<button class="btn primary small" data-round-confirm="${r.id}">Confirmar</button>`:'<span class="badge gold">Em revisão</span>'}</div>`).join('')}</div>`:empty('Nenhuma rodada registrada.')}</div>
    ${master?`<div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Prévia do motor de regras</h2><span class="badge gold">Sem alterar a ficha</span></div><form id="engine-preview-form" class="form-grid">${selectField('Personagem','character_id',chars.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`})))}${selectField('Tipo de ação','action_type',[{value:'none',label:'Sem custo de vigor informado'},{value:'strong',label:'Ação forte (10 vigor)'},{value:'common',label:'Ação comum (3 vigor)'},{value:'dodge',label:'Esquiva (5 vigor)'}])}${field('Resultado d100','raw_roll','number','','min="1" max="100" required')}${field('Modificador total','modifier','number','0')}${field('Horas transcorridas','hours','number','0.5','min="0" max="48" step="0.5"')}<label class="inline" style="font-size:12px"><input type="checkbox" name="heavy_action"> Ação pesada (fome e sede)</label><label class="inline" style="font-size:12px"><input type="checkbox" name="complex_action"> Ação complexa</label><label class="inline" style="font-size:12px"><input type="checkbox" name="ambush"> Situação de emboscada</label><div class="full"><button class="btn secondary">Calcular prévia</button></div></form><div id="engine-preview-result"></div><p class="hint">A prévia mostra riscos e valores matemáticos conhecidos. Ela não escolhe a consequência narrativa, não sorteia fraturas e não grava nenhuma alteração.</p></div>`:''}`;
}

async function pageCards(){
  const [d,profile,skillData]=await Promise.all([api('/api/cards'),api('/api/card-profile'),api('/api/card-skill-sheets')]);
  const master=state.user.role==='master';
  const skillSheets=skillData.sheets||[];
  const dateLabel=value=>value?new Date(value.includes('T')?value:value.replace(' ','T')+'Z').toLocaleDateString('pt-BR'):'Ainda não houve troca';
  const catalogForm=master&&state.showCardCatalogForm?`<div class="panel card-admin-form"><div class="panel-head"><div><span class="eyebrow">CATÁLOGO CARD</span><h2>Cadastrar ficha que dará origem ao Card</h2></div><button type="button" class="btn ghost small" data-toggle-card-catalog>Fechar</button></div><form id="card-form" class="form-grid" enctype="multipart/form-data">${field('Nome do personagem','name','text','','required')}${field('Universo / franquia','franchise')}${imageUploadField('Imagem do card','card_image','card')}${field('Raridade','rarity')}<div class="full">${textarea('Descrição','description')}${textarea('Resumo geral / particularidades do Card','ficha','','placeholder="Contexto geral, forma de uso ou observações adicionais. As habilidades são selecionadas nas fichas abaixo."')}<div class="full card-skill-picker"><label>Fichas de habilidades que dão origem a este Card</label>${skillSheets.length?`<div class="card-skill-picker-list">${skillSheets.map(sheet=>`<label class="card-skill-check"><input type="checkbox" name="skill_sheet_ids" value="${esc(sheet.id)}"><span><strong>${esc(sheet.name)}</strong><small>${esc(sheet.category)} · ${esc(sheet.description||'Sem resumo')}</small></span></label>`).join('')}</div>`:empty('Nenhuma ficha-base cadastrada. Crie as fichas no módulo “Fichas de habilidadesâ€ e depois volte para montar o Card.')}<button type="button" class="btn secondary small" data-nav="card-skills">Abrir fichas de habilidades</button></div>${textarea('Requisitos (um por linha: título | descrição | categoria | ID da regra opcional)','requirements_text')}</div><div class="full">${skillSheets.length?'':`<div class="notice">Cadastre pelo menos uma ficha-base de habilidade antes de criar Cards.</div>`}<button class="btn primary" ${skillSheets.length?'':'disabled'}>Salvar ficha e cadastrar Card</button></div></form></div>`:'';
  const ownershipPlayers=master&&state.showCardOwnershipForm?(await api('/api/admin/players')).players:[];
  const ownershipForm=master&&state.showCardOwnershipForm?`<div class="panel card-admin-form"><div class="panel-head"><div><span class="eyebrow">DISTRIBUIÇÃO DE CARDS</span><h2>Registrar Card na coleção de um jogador</h2></div><button type="button" class="btn ghost small" data-toggle-card-ownership>Fechar</button></div><form id="ownership-form" class="form-grid">${selectField('Jogador','user_id',ownershipPlayers.map(p=>({value:p.id,label:p.display_name})))}${selectField('Card','card_id',d.cards.map(c=>({value:c.id,label:c.name})))}${field('Valor pago (créditos)','purchase_price','number','0','min="0" step="1"')}${field('Observação','note')} ${selectField('Definir como ativo?','make_active',[{value:'false',label:'Não'},{value:'true',label:'Sim'}])}<div class="full"><button class="btn primary">Registrar propriedade</button></div></form></div>`:'';
  return `${pageHeader('MODO CARD','Catálogo e fichas de Card','O Modo Card possui catálogo, fichas de habilidades/capacidades, coleção, saldo e histórico próprios. Não utiliza a ficha narrativa nem o banco do Modo Cena.')}
    <div class="card-player-profile"><div class="card-player-hero">${profile.active?.image_url?`<img src="${esc(profile.active.image_url)}" alt="${esc(profile.active.name)}">`:icon('cardMode',42)}<div><span class="eyebrow">PERSONAGEM CARD ATIVO</span><h2>${esc(profile.active?.name||'Nenhum personagem selecionado')}</h2><p>${esc(profile.active?.franchise||'Escolha um personagem no catálogo')}</p></div><span class="badge gold">${profile.active?'ATIVO':'SEM CARD'}</span></div>
      <div class="card-player-stats"><div><small>Saldo da conta</small><strong>${fmtMoney(profile.balance)} CR</strong></div><div><small>Cards na coleção</small><strong>${profile.ownedCount}</strong></div><div><small>Valor total gasto</small><strong>${fmtMoney(profile.totalSpent)} CR</strong></div><div><small>Reembolsos recebidos</small><strong>${fmtMoney(profile.totalRefunded)} CR</strong></div><div><small>Última troca</small><strong>${dateLabel(profile.lastSwitchAt)}</strong></div><div><small>Próxima troca sem penalidade</small><strong>${dateLabel(profile.nextFreeSwitchAt)}</strong></div></div>
      <p class="hint">A regra de troca considera 30 dias desde a última mudança. Após 30 dias, a troca sem penalidade pode gerar reembolso de 50% do valor de compra do card anterior. Antes desse prazo, a troca é antecipada e não gera esse reembolso.</p></div>
    ${profile.ownedCards?.length?`<div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Cards comprados</h2><span class="badge">${profile.ownedCards.length} registros</span></div><div class="owned-card-grid">${profile.ownedCards.map(c=>`<article class="owned-card-summary">${c.image_url?`<img src="${esc(c.image_url)}" alt="${esc(c.name)}">`:''}<div><strong>${esc(c.name)}</strong><small>${esc(c.franchise||'')}</small><span>Compra: ${fmtMoney(c.purchase_price||0)} CR</span>${c.refunded_at?`<span>Reembolso: ${fmtMoney(c.refund_amount)} CR</span>`:''}${c.active?'<span class="badge gold">ATIVO</span>':''}</div></article>`).join('')}</div></div>`:''}
    ${master?`<div class="panel card-admin-actions" style="margin-top:15px"><div class="panel-head"><div><span class="eyebrow">FERRAMENTAS DO MESTRE</span><h2>Administrar catálogo e coleções</h2></div><span class="badge gold">Mestre</span></div><div class="inline"><button class="btn primary" type="button" data-toggle-card-catalog>${icon('plus',14)} Criar ficha e novo Card</button><button class="btn secondary" type="button" data-toggle-card-ownership>${icon('wallet',14)} Registrar Card na coleção</button></div></div>${catalogForm}${ownershipForm}`:''}
    <div class="card-grid">${d.cards.length?d.cards.map(c=>`<article class="character-card"><div class="card-art">${c.image_url?`<img src="${esc(c.image_url)}" alt="${esc(c.name)}" onerror="this.remove();this.parentElement.textContent='${esc(initials(c.name))}'">`:esc(initials(c.name))}</div><div class="card-body"><div class="inline" style="justify-content:space-between"><h3>${esc(c.display_name||c.name)}</h3>${c.owned?'<span class="badge green">Possui</span>':'<span class="badge">Catálogo</span>'}</div><p>${esc(c.franchise||'Universo não informado')} • ${esc(c.rarity||'Sem raridade')}</p><div class="card-actions"><button class="btn secondary small" data-card-details="${esc(c.id)}">Ver ficha e requisitos</button>${c.owned?(c.active?'<span class="badge gold">Ativo</span>':`<button class="btn primary small" data-card-activate="${esc(c.id)}">Ativar</button>`):''}</div></div></article>`).join(''):empty('Nenhum personagem foi cadastrado no catálogo.')}</div>
    ${state.cardDetails?`<div class="panel" style="margin-top:18px" id="card-detail"><div class="panel-head"><h2>${esc(state.cardDetails.ownership?.custom_name||state.cardDetails.card.name)}</h2><button class="btn ghost small" data-close-card>Fechar</button></div><p class="muted">${esc(state.cardDetails.card.franchise)}</p><p>${esc(state.cardDetails.card.description)}</p><div class="divider"></div><h3>Fichas-base de habilidades</h3>${state.cardDetails.skillSheets?.length?`<div class="card-skill-detail-list">${state.cardDetails.skillSheets.map(sheet=>`<article class="card-skill-detail"><div class="inline"><strong>${esc(sheet.name)}</strong><span class="badge purple">${esc(sheet.category)}</span></div><p>${esc(sheet.description)}</p>${sheet.effects_text?`<small><b>Efeitos:</b> ${esc(sheet.effects_text)}</small>`:''}${sheet.restrictions_text?`<small><b>Restrições:</b> ${esc(sheet.restrictions_text)}</small>`:''}</article>`).join('')}</div>`:empty('Este Card ainda não possui fichas de habilidade vinculadas.')}<div class="divider"></div><h3>Resumo e particularidades</h3><p class="hint" style="white-space:pre-wrap">${esc(state.cardDetails.card.ficha||'Sem resumo adicional.')}</p><div class="divider"></div><h3>Requisitos</h3>${state.cardDetails.requirements.length?state.cardDetails.requirements.map(r=>`<div><button class="req-link" data-requirement-rule="${esc(r.rule_page_id||'')}" data-requirement-url="${esc(r.external_url||'')}"><strong>${esc(r.title)}</strong><br><small>${esc(r.requirement_type)} • ${esc(r.description)}</small></button></div>`).join(''):empty('Nenhum requisito cadastrado.')}</div>`:''}`;
}

async function pageCardSkills(){
  const [d,td,wb]=await Promise.all([api('/api/card-skill-sheets'),api('/api/card-skill-trees'),api('/api/card-workbench')]);
  const sheets=d.sheets||[], trees=td.trees||[], nodes=td.nodes||[], edges=td.edges||[];
  const master=!!d.canManage, canFicheiro=!!wb.canFicheiro, canGedo=!!wb.canGedo;
  if(!state.selectedCardTreeId||!trees.some(t=>t.id===state.selectedCardTreeId))state.selectedCardTreeId=trees[0]?.id||'';
  const selectedTree=trees.find(t=>t.id===state.selectedCardTreeId)||null;
  const treeNodes=selectedTree?nodes.filter(n=>n.tree_id===selectedTree.id):[];
  const treeEdges=selectedTree?edges.filter(e=>e.tree_id===selectedTree.id):[];
  const editingSheet=sheets.find(x=>x.id===state.cardSkillSheetEditId)||null;
  const form=master&&state.showCardSkillSheetForm?`<section class="panel card-skill-editor"><div class="panel-head"><div><span class="eyebrow">BIBLIOTECA DO MODO CARD</span><h2>${editingSheet?'Editar ficha de habilidade':'Nova ficha de habilidade'}</h2></div><button type="button" class="btn ghost small" data-toggle-card-skill-sheet>Fechar</button></div><form id="card-skill-sheet-form" class="form-grid">${editingSheet?`<input type="hidden" name="id" value="${esc(editingSheet.id)}">`:''}${field('Nome da habilidade','name','text',editingSheet?.name||'','required maxlength="120"')}${field('Preço da ficha (CR)','price','number',String(editingSheet?.price||0),'min="0"')}${selectField('Categoria','category',[{value:'Habilidade',label:'Habilidade'},{value:'Física',label:'Física'},{value:'Energética',label:'Energética'},{value:'Mágica',label:'Mágica'},{value:'Manipulação',label:'Manipulação'},{value:'Técnica',label:'Técnica'},{value:'Passiva',label:'Passiva'},{value:'Ativa',label:'Ativa'},{value:'Autoridade',label:'Autoridade'},{value:'Transformação',label:'Transformação'},{value:'Suporte',label:'Suporte'}],editingSheet?.category||'Habilidade')}<div class="full">${textarea('Resumo / descrição','description',editingSheet?.description||'','maxlength="2000"')}${textarea('Efeitos e capacidades','effects_text',editingSheet?.effects_text||'','maxlength="4000"')}${textarea('Restrições, custos e condições','restrictions_text',editingSheet?.restrictions_text||'','maxlength="4000"')}</div><div class="full"><button class="btn primary">${editingSheet?'Salvar alterações':'Salvar ficha de habilidade'}</button></div></form></section>`:'';
  const treeForm=master&&state.showCardTreeForm?`<section class="panel card-skill-editor"><div class="panel-head"><h2>Criar categoria de árvore</h2><button type="button" class="btn ghost small" data-toggle-card-tree-form>Fechar</button></div><form id="card-skill-tree-form" class="form-grid">${field('Nome da árvore','name','text','','required maxlength="100"')}${selectField('Direção inicial','direction',[{value:'down',label:'De cima para baixo'},{value:'up',label:'De baixo para cima'},{value:'right',label:'Da esquerda para a direita'},{value:'left',label:'Da direita para a esquerda'}],'down')}${textarea('Descrição','description','','maxlength="1000"')}<div class="full"><button class="btn primary">Criar árvore</button></div></form></section>`:'';
  const nodeForm=master&&state.showCardTreeNodeForm?`<section class="panel card-skill-editor"><div class="panel-head"><h2>Adicionar habilidade à árvore</h2><button type="button" class="btn ghost small" data-toggle-card-tree-node>Fechar</button></div><form id="card-skill-tree-node-form" class="form-grid">${selectField('Árvore','tree_id',trees.map(t=>({value:t.id,label:t.name})),selectedTree?.id||'')}${selectField('Habilidade','skill_sheet_id',sheets.map(x=>({value:x.id,label:`${x.name} · ${x.category}`})))}${field('Ordem','sort_order','number','0')}<div class="full"><button class="btn primary" ${trees.length&&sheets.length?'':'disabled'}>Adicionar à árvore</button></div></form></section>`:'';
  const edgeForm=master&&state.showCardTreeEdgeForm?`<section class="panel card-skill-editor"><div class="panel-head"><h2>Conectar habilidades</h2><button type="button" class="btn ghost small" data-toggle-card-tree-edge>Fechar</button></div><form id="card-skill-tree-edge-form" class="form-grid"><input type="hidden" name="tree_id" value="${esc(selectedTree?.id||'')}">${selectField('Habilidade pré-requisito','parent_skill_id',treeNodes.map(x=>({value:x.skill_sheet_id,label:x.name})))}${selectField('Habilidade desbloqueada','child_skill_id',treeNodes.map(x=>({value:x.skill_sheet_id,label:x.name})))}<div class="full"><button class="btn primary" ${treeNodes.length>1?'':'disabled'}>Criar conexão</button><p class="hint">A conexão significa que a habilidade de origem é requisito da habilidade de destino. Ciclos são bloqueados.</p></div></form></section>`:'';
  const levelMap=new Map(), byId=new Map(treeNodes.map(n=>[n.skill_sheet_id,n]));
  const incoming=new Map(treeNodes.map(n=>[n.skill_sheet_id,0]));
  treeEdges.forEach(e=>incoming.set(e.child_skill_id,(incoming.get(e.child_skill_id)||0)+1));
  const queue=treeNodes.filter(n=>(incoming.get(n.skill_sheet_id)||0)===0).map(n=>n.skill_sheet_id);
  queue.forEach(id=>levelMap.set(id,0));
  for(let i=0;i<queue.length;i++){const id=queue[i];treeEdges.filter(e=>e.parent_skill_id===id).forEach(e=>{const next=(levelMap.get(id)||0)+1;if(next>(levelMap.get(e.child_skill_id)??-1)){levelMap.set(e.child_skill_id,next);queue.push(e.child_skill_id);}});}
  treeNodes.forEach(n=>{if(!levelMap.has(n.skill_sheet_id))levelMap.set(n.skill_sheet_id,0);});
  const maxLevel=Math.max(0,...Array.from(levelMap.values()));
  const levels=Array.from({length:maxLevel+1},(_,i)=>treeNodes.filter(n=>levelMap.get(n.skill_sheet_id)===i));
  const vertical=['down','up'].includes(selectedTree?.direction);
  const orderedLevels=selectedTree?.direction==='up'?[...levels].reverse():selectedTree?.direction==='left'?[...levels].reverse():levels;
  const graph=selectedTree?`<div class="skill-tree-canvas ${vertical?'vertical':'horizontal'} dir-${selectedTree.direction}">${orderedLevels.map((level,idx)=>`<div class="skill-tree-level">${level.map(n=>`<article class="skill-tree-node"><strong>${esc(n.name)}</strong><span>${esc(n.category)}</span>${n.description?`<small>${esc(n.description)}</small>`:''}${treeEdges.some(e=>e.child_skill_id===n.skill_sheet_id)?'<em>Requer habilidade anterior</em>':''}</article>`).join('')||'<span class="muted">—</span>'}</div>${idx<orderedLevels.length-1?`<div class="skill-tree-connector" aria-hidden="true">${vertical?'↓':'→'}</div>`:''}`).join('')}</div>`:empty('Crie uma árvore para organizar as habilidades por categoria.');
  return `${pageHeader('MODO CARD','Árvore de habilidades','Organize habilidades físicas, energéticas, mágicas, manipulações e outras categorias em árvores independentes, com pré-requisitos conectados.')} 
    ${canFicheiro?`<section class="panel card-skill-actions"><div class="panel-head"><div><span class="eyebrow">FERRAMENTAS DE ADMINISTRAÇÃO</span><h2>Biblioteca e organização</h2></div><span class="badge gold">${sheets.length} habilidades · ${trees.length} árvores</span></div><div class="inline"><button type="button" class="btn primary" data-toggle-card-skill-sheet>${icon('plus',15)} Cadastrar habilidade</button><button type="button" class="btn secondary" data-toggle-card-tree-form>Nova árvore</button><button type="button" class="btn secondary" data-toggle-card-tree-node>Adicionar habilidade</button><button type="button" class="btn secondary" data-toggle-card-tree-edge>Conectar requisitos</button></div></section>${form}${treeForm}${nodeForm}${edgeForm}`:''}
    <section class="panel" style="margin-top:15px"><div class="panel-head"><div><span class="eyebrow">CENTRAL DE PEDIDOS</span><h2>Solicitar ficha ao Ficheiro</h2></div><span class="badge">Até 3 por dia</span></div><form id="card-sheet-request-form" class="form-grid">${field('Personagem','character_name','text','','required maxlength="120"')}${field('Nome da ficha / habilidade','skill_name','text','','required maxlength="120"')}${field('Link de referência confiável','reference_url','url','','required')}${textarea('Observações','notes','','maxlength="1000"')}<div class="full"><button class="btn primary">Enviar pedido</button></div></form>${wb.requests?.length?`<div class="list">${wb.requests.map(r=>`<div class="list-row"><div class="row-main"><strong>${esc(r.skill_name)}</strong><small>${esc(r.character_name)} · ${fmtDate(r.created_at)} · ${esc(r.status)}</small>${r.sheet_name?`<small>Ficha pronta: ${esc(r.sheet_name)}</small>`:''}</div>${r.status==='ready'&&r.access_status!=='pending'&&!(wb.access||[]).some(a=>a.request_id===r.id)?`<button class="btn secondary small" data-request-access="${esc(r.id)}">Solicitar acesso diário</button>`:r.access_status==='pending'?'<span class="badge">Acesso solicitado</span>':(wb.access||[]).some(a=>a.request_id===r.id)?'<span class="badge green">Acesso liberado</span>':''}</div>`).join('')}</div>`:''}${wb.access?.length?`<div class="divider"></div><h3>Acessos liberados · Solicitar Card ao Gedo</h3>${wb.access.map(a=>{const req=(wb.requests||[]).find(r=>r.id===a.request_id);const sh=sheets.find(x=>x.id===a.skill_sheet_id);return `<form class="gedo-order-request-form form-grid"><input type="hidden" name="request_id" value="${esc(a.request_id)}"><input type="hidden" name="skill_sheet_id" value="${esc(a.skill_sheet_id)}">${field('Personagem','character_name','text',req?.character_name||'','required')}${field('Nome do Card (opcional)','custom_card_name','text',sh?.name||'') }<div class="full"><span class="badge gold">Preço: ${fmtMoney(sh?.price||0)} CR</span><button class="btn primary">Solicitar entrega ao Gedo</button></div></form>`}).join('')}`:''}</section>
    ${canFicheiro?`<section class="panel" style="margin-top:15px"><div class="panel-head"><h2>Fila do Ficheiro · Card</h2><span class="badge">${wb.pendingRequests?.length||0} pedidos</span></div>${wb.pendingRequests?.length?wb.pendingRequests.map(r=>`<div class="list-row"><div class="row-main"><strong>${esc(r.skill_name)} · ${esc(r.character_name)}</strong><small>Solicitante: ${esc(r.requester)} · <a href="${esc(r.reference_url)}" target="_blank" rel="noopener">Referência</a></small></div><form class="sheet-request-handle inline" data-sheet-request="${esc(r.id)}"><select name="skill_sheet_id" required>${sheets.map(sh=>`<option value="${esc(sh.id)}">${esc(sh.name)}</option>`).join('')}</select><button class="btn primary small" ${sheets.length?'':'disabled'}>Marcar ficha pronta</button><button class="btn ghost small" type="button" data-reject-sheet-request="${esc(r.id)}">Recusar</button></form></div>`).join(''):empty('Nenhum pedido aguardando produção.')}<div class="panel-head" style="margin-top:18px"><h3>Solicitações de acesso</h3><span class="badge">${wb.pendingAccess?.length||0}</span></div>${wb.pendingAccess?.length?wb.pendingAccess.map(a=>`<div class="list-row"><div class="row-main"><strong>${esc(a.requester)} · ${esc(a.sheet_name)}</strong><small>${esc(a.character_name)} · solicitado em ${fmtDate(a.created_at)}</small></div><div class="inline"><button class="btn primary small" data-grant-sheet-access="${esc(a.id)}">Liberar até o fim do dia</button><button class="btn ghost small" data-deny-sheet-access="${esc(a.id)}">Negar</button></div></div>`).join(''):empty('Nenhuma solicitação de acesso pendente.')}</section>`:''}
    ${canGedo?`<section class="panel" style="margin-top:15px"><div class="panel-head"><h2>Fila de entrega · Gedo</h2><span class="badge">${wb.pendingOrders?.length||0} pedidos</span></div>${wb.pendingOrders?.length?wb.pendingOrders.map(o=>`<div class="list-row"><div class="row-main"><strong>${esc(o.custom_card_name||o.sheet_name)}</strong><small>Comprador: ${esc(o.buyer_name)} · Personagem: ${esc(o.character_name)} · Preço: ${fmtMoney(o.price)} CR · Sua recompensa: ${fmtMoney(o.gedo_reward)} CR</small><small>Estado: ${esc(o.status)}</small></div>${o.status==='pending'?`<button class="btn secondary small" data-gedo-accept="${esc(o.id)}">Assumir pedido</button>`:`<form class="gedo-deliver-form inline" data-gedo-deliver="${esc(o.id)}"><input name="card_name" placeholder="Nome do Card" value="${esc(o.custom_card_name||o.sheet_name)}"><button class="btn primary small">Entregar e cobrar</button></form>`}</div>`).join(''):empty('Nenhum pedido na fila do Gedo.')}</section>`:''}
    ${wb.orders?.length?`<section class="panel" style="margin-top:15px"><h2>Seus pedidos e entregas</h2><div class="list">${wb.orders.map(o=>`<div class="list-row"><div class="row-main"><strong>${esc(o.custom_card_name||o.sheet_name)}</strong><small>${esc(o.status)} · ${fmtMoney(o.price)} CR · ${o.gedo_name?`Gedo: ${esc(o.gedo_name)}`:'Aguardando Gedo'}</small></div></div>`).join('')}</div></section>`:''}
    <section class="panel skill-tree-panel"><div class="panel-head"><div><span class="eyebrow">VISUALIZAÇÃO DE PROGRESSÃO</span><h2>Árvores de habilidades</h2></div><span class="badge purple">${trees.length} categorias</span></div>${trees.length?`<div class="skill-tree-tabs">${trees.map(t=>`<button type="button" class="btn ${selectedTree?.id===t.id?'primary':'secondary'} small" data-select-card-tree="${esc(t.id)}">${esc(t.name)}</button>`).join('')}</div><div class="skill-tree-toolbar"><strong>${esc(selectedTree?.name||'')}</strong><span class="muted">${esc(selectedTree?.description||'')}</span>${master&&selectedTree?`<form id="card-tree-direction-form" class="inline"><input type="hidden" name="tree_id" value="${esc(selectedTree.id)}">${selectField('Direção','direction',[{value:'down',label:'De cima para baixo'},{value:'up',label:'De baixo para cima'},{value:'left',label:'Da direita para a esquerda'},{value:'right',label:'Da esquerda para a direita'}],selectedTree.direction)}<button class="btn secondary small">Aplicar direção</button></form>`:''}</div>${graph}${treeEdges.length?`<div class="skill-tree-edge-list"><strong>Conexões e pré-requisitos</strong>${treeEdges.map(e=>`<div><span>${esc(byId.get(e.parent_skill_id)?.name||'Habilidade')}</span><b>→</b><span>${esc(byId.get(e.child_skill_id)?.name||'Habilidade')}</span></div>`).join('')}</div>`:''}<p class="hint">Cada conexão representa um pré-requisito. Uma habilidade pode depender de várias outras; a árvore mantém cada habilidade uma única vez.</p>`:empty('Nenhuma árvore criada ainda.')}</section>
    <section class="panel" style="margin-top:15px"><div class="panel-head"><h2>Biblioteca de habilidades</h2><span class="badge">${sheets.length}</span></div><div class="card-skill-library">${sheets.length?sheets.map(sheet=>`<article class="panel card-skill-library-item"><div class="panel-head"><h3>${esc(sheet.name)}</h3><span class="badge purple">${esc(sheet.category)}</span></div>${sheet.description?`<p>${esc(sheet.description)}</p>`:''}${sheet.effects_text?`<div class="card-skill-field"><strong>Efeitos e capacidades</strong><p>${esc(sheet.effects_text)}</p></div>`:''}${sheet.restrictions_text?`<div class="card-skill-field"><strong>Restrições, custos e condições</strong><p>${esc(sheet.restrictions_text)}</p></div>`:''}<small class="muted">Ficha-base do Modo Card · ${fmtMoney(sheet.price||0)} CR</small>${canFicheiro?`<div class="inline"><button type="button" class="btn secondary small" data-edit-card-sheet="${esc(sheet.id)}">Editar</button><button type="button" class="btn ghost small" data-archive-card-sheet="${esc(sheet.id)}">Arquivar</button></div>`:''}</article>`).join(''):empty('Nenhuma ficha de habilidade foi cadastrada no Modo Card.')}</div></section>`;
}

function pageArcade() {
  return `${pageHeader('MODO CARD','Arcade da comunidade','Atividades recreativas que não colocam em risco o saldo dos jogadores.')}
    <div class="panel"><div class="eyebrow">DIVERSÃO SEM APOSTAS</div><h2 style="margin:8px 0">Desafios de habilidade e placares</h2><p class="muted">Este espaço foi planejado para minijogos de habilidade, desafios semanais e conquistas cosméticas. Não utiliza apostas, créditos comprados, saques ou perda do saldo principal.</p><div class="notice blue">A primeira versão deixa o Arcade como módulo reservado. Desafios e recompensas cosméticas poderão ser adicionados pelo Mestre em uma atualização futura.</div></div>`;
}

async function pageArena() {
  const [d,history]=await Promise.all([api('/api/arena'),api('/api/arena/seasons')]);
  return `${pageHeader('MODO CARD','Arena semanal','A ordem é embaralhada pelo servidor no início de cada semana. Temporadas anteriores permanecem arquivadas.')}
    <div class="grid two"><div class="stat"><div class="stat-label">SEMANA INICIADA EM</div><div class="stat-value" style="font-size:22px">${new Date(d.season.week_start+'T00:00:00Z').toLocaleDateString('pt-BR')}</div><div class="stat-foot">Encerramento: ${new Date(d.season.week_end+'T00:00:00Z').toLocaleDateString('pt-BR')}</div></div><div class="panel"><h2>Sua posição atual</h2><div class="stat-value">${d.myEntry?`#${d.myEntry.position}`:'—'}</div><p class="hint">A posição exibida corresponde ao sorteio semanal, não a uma avaliação de força.</p></div></div>
    <div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Ordem sorteada</h2><span class="badge purple">${d.entries.length} participantes</span></div>${d.entries.length?`<div class="list">${d.entries.map(e=>`<div class="list-row"><div class="inline"><span class="badge gold" style="min-width:42px;justify-content:center">#${e.position}</span><div class="row-main"><strong>${esc(e.display_name)}</strong><small>${esc(e.card_name||'Sem card ativo')} • ${esc(e.scene_name||'Sem personagem de Cena')}</small></div></div>${e.id===state.user.id?'<span class="badge green">Você</span>':''}</div>`).join('')}</div>`:empty('Ainda não há participantes elegíveis.')}</div>
    <div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Temporadas anteriores</h2><span class="badge">${history.seasons.length}</span></div>${history.seasons.length?`<div class="list">${history.seasons.map(s=>`<div class="list-row"><div class="row-main"><strong>Semana de ${new Date(s.week_start+'T00:00:00Z').toLocaleDateString('pt-BR')}</strong><small>Até ${new Date(s.week_end+'T00:00:00Z').toLocaleDateString('pt-BR')} • ${s.participants} participantes</small></div></div>`).join('')}</div>`:empty('Nenhuma temporada anterior.')}</div>`;
}

async function pageTeams(modeOverride) {
  const mode=modeOverride||state.mode;const d=await api(`/api/teams?mode=${mode}`); const canManage=!!d.canManage||(d.teams||[]).some(t=>t.can_manage);const players=canManage?await api('/api/players'):null;
  return `${pageHeader(mode==='scene'?'MODO CENA · ORGANIZAÇÃO':'MODO CARD · ORGANIZAÇÃO','Times e equipes','Líderes e Vice-líderes administram as equipes de sua organização e modalidade. As equipes de Cena e Card permanecem separadas.')}
    ${canManage?`<div class="panel"><h2>Criar equipe</h2><form id="team-form" class="form-grid">${field('Nome da equipe','name','text','','required')}<input type="hidden" name="mode" value="${mode}">${field('Organização','organization_key','text',mode==='scene'?'scene':'card')}${selectField('Líder','leader_user_id',[{value:'',label:'Usar sua conta'},...players.players.map(p=>({value:p.id,label:p.display_name}))])}${selectField('Vice-líder','vice_leader_user_id',[{value:'',label:'Sem vice-líder'},...players.players.map(p=>({value:p.id,label:p.display_name}))])}<div class="full">${textarea('Descrição','description')}</div><div class="full"><button class="btn primary">Criar equipe</button></div></form></div>`:''}
    <div class="grid two" style="margin-top:15px">${d.teams.length?d.teams.map(t=>`<div class="panel"><div class="panel-head"><h2>${esc(t.name)}</h2><span class="badge">${t.member_count} membros</span></div><p class="muted">${esc(t.description||'Sem descrição.')}</p><p class="hint">Líder: ${esc(t.leader||'Não definido')} · Vice-líder: ${esc(t.vice_leader||'Não definido')}</p><p class="hint">Organização: ${esc(t.organization_key)} · ${t.mode==='scene'?'Cena':'Card'}</p><p class="hint">Membros: ${esc(t.member_names||'Ainda não há membros')}</p>${t.is_member?'<span class="badge green">Você participa</span>':`<button class="btn secondary small" data-team-join="${t.id}">Entrar no time</button>`}${t.can_manage?`<details class="team-management"><summary>Administrar equipe</summary><form class="team-edit-form form-grid" data-team-edit="${esc(t.id)}">${field('Nome','name','text',t.name,'required')}${field('Organização','organization_key','text',t.organization_key)}${selectField('Líder','leader_user_id',players.players.map(p=>({value:p.id,label:p.display_name})),t.leader_user_id||'')}${selectField('Vice-líder','vice_leader_user_id',[{value:'',label:'Sem vice-líder'},...players.players.map(p=>({value:p.id,label:p.display_name}))],t.vice_leader_user_id||'')}${textarea('Descrição','description',t.description||'')}<button class="btn secondary small">Salvar equipe</button></form><form class="team-add-member inline" data-team-add-member="${esc(t.id)}"><select name="user_id">${players.players.map(p=>`<option value="${esc(p.id)}">${esc(p.display_name)}</option>`).join('')}</select><button class="btn secondary small">Adicionar membro</button></form>${t.members.map(m=>`<div class="role-assignment-row"><span>${esc(m.display_name)} <small>@${esc(m.username)}</small></span>${m.user_id!==t.leader_user_id&&m.user_id!==t.vice_leader_user_id?`<button type="button" class="btn ghost small" data-team-remove-member="${esc(t.id)}|${esc(m.user_id)}">Remover</button>`:''}</div>`).join('')}</details>`:''}</div>`).join(''):empty(`Nenhuma equipe cadastrada no modo ${mode==='scene'?'Cena':'Card'}.`)}</div>`;
}

async function pageEvents() {
  const d=await api('/api/events'); const teams=d.canManage?await api('/api/teams'):null;
  return `${pageHeader('MODO CARD','Calendário de eventos','Organize datas, horários, requisitos, equipes e participação dos jogadores.')}
    ${d.canManage?`<div class="panel"><h2>Criar evento</h2><form id="event-form" class="form-grid">${field('Nome do evento','title','text','','required')}${field('Início','starts_at','datetime-local','','required')}${field('Término','ends_at','datetime-local')}${field('Local / modalidade','location')}${selectField('Equipe (opcional)','team_id',[{value:'',label:'Aberto a todos'},...teams.teams.map(t=>({value:t.id,label:t.name}))])}<div class="full">${textarea('Descrição','description')}${textarea('Requisitos','requirements')}</div><div class="full"><button class="btn primary">Criar evento</button></div></form></div>`:''}
    <div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Agenda</h2><span class="badge">${d.events.length} eventos</span></div>${d.events.length?`<div class="list">${d.events.map(e=>`<div class="list-row"><div class="row-main"><strong>${esc(e.title)}</strong><small>${fmtDate(e.starts_at)} • ${esc(e.location||e.team_name||'Local a definir')} • ${e.participant_count} participante(s)</small>${e.description?`<small>${esc(e.description)}</small>`:''}</div><div class="inline"><span class="badge ${e.status==='scheduled'?'green':''}">${esc(e.status)}</span>${e.joined?'<span class="badge">Inscrito</span>':`<button class="btn secondary small" data-event-join="${e.id}">Participar</button>`}</div></div>`).join('')}</div>`:empty('Nenhum evento cadastrado.')}</div>`;
}

async function pagePlayers() {
  const d=await api('/api/players'); const players=d.players;
  const mine=players.find(p=>p.id===state.user.id);
  const activeCount=players.filter(p=>p.status==='active').length;
  const withScene=players.filter(p=>p.scene_name).length;
  const withCard=players.filter(p=>p.card_name).length;
  return `${pageHeader('COMUNIDADE','Encontrar jogadores','Localize participantes, veja os dois personagens de cada conta e abra o perfil para administrar fichas e opções.')} 
    ${state.user.role==='master'?`<div class="master-player-home panel"><div class="master-player-home-head"><div><span class="eyebrow">SEU ESPAÇO DE JOGADOR</span><h2>${icon('shield',18)} Você também participa do Hylex Verse</h2><p class="muted">A conta Mestre possui seus próprios personagens de Cena e Card, além das permissões administrativas.</p></div><span class="badge gold">MESTRE + JOGADOR</span></div><div class="master-player-slots"><div><span>${icon('sceneMode',17)} PERSONAGEM DE CENA</span><strong>${esc(mine?.scene_name||'Ainda não criado')}</strong></div><div><span>${icon('cardMode',17)} PERSONAGEM DE CARD</span><strong>${esc(mine?.card_name||'Ainda não escolhido')}</strong></div></div><div class="inline"><button class="btn primary" type="button" data-edit-player="${esc(state.user.id)}">${icon('profile',15)} Gerenciar meu perfil e personagens</button><button class="btn secondary" type="button" data-nav="character">${icon('sceneMode',15)} Abrir minha ficha de Cena</button><button class="btn secondary" type="button" data-nav="cards">${icon('cardMode',15)} Abrir meus Cards</button></div></div>`:''}
    ${state.user.role==='master'?`<div class="panel player-create-panel" style="margin-bottom:15px"><div class="panel-head"><div><span class="eyebrow">NOVO PARTICIPANTE</span><h2>Cadastrar jogador</h2></div><span class="badge gold">Acesso inicial</span></div><form id="player-form" class="form-grid">${field('Nome de usuário','username','text','','required minlength="3" maxlength="40" autocomplete="off"')}${field('Nome de exibição','display_name','text','','required maxlength="80"')}${field('Nome do personagem (base da senha)','temporary_name','text','','placeholder="Ex.: Gojo"')}<div class="full"><button class="btn primary">Criar conta e gerar senha provisória</button></div></form><p class="hint">A senha inicial será simples, formada pelo nome do personagem + três números (ex.: Gojo123). Ela só funciona no primeiro acesso; depois o jogador cria sua senha pessoal.</p>${state.createdPlayerCredential?`<div class="credential-box"><div><span class="badge green">Conta criada</span><h3>${esc(state.createdPlayerCredential.displayName)}</h3><p class="hint">Usuário: <strong>${esc(state.createdPlayerCredential.username)}</strong></p></div><label class="credential-label">Senha provisória — copie e entregue em particular</label><div class="credential-row"><code id="temp-password-value">${esc(state.createdPlayerCredential.password)}</code><button type="button" class="btn secondary small" data-copy-temp>${icon('copy',15)} Copiar</button></div><button type="button" class="btn ghost small" data-dismiss-temp>Fechar esta senha</button></div>`:''}</div>`:''}
    <div class="player-directory-stats"><div><strong>${activeCount}</strong><span>Contas ativas</span></div><div><strong>${withScene}</strong><span>Personagens de Cena</span></div><div><strong>${withCard}</strong><span>Cards ativos</span></div></div>
    <div class="panel player-directory"><div class="player-directory-heading"><div><span class="eyebrow">DIRETÓRIO</span><h2>Participantes do Hylex Verse</h2><p class="hint">${state.user.role==='master'?'Selecione “Editar Perfilâ€ para administrar os dados e os dois personagens de qualquer conta, inclusive a sua.':'Consulte os perfis públicos dos participantes.'}</p></div><span class="badge">${players.length} contas</span></div><div class="field"><label for="player-search">Pesquisar por jogador ou personagem</label><input id="player-search" placeholder="Nome, usuário, personagem de Cena, Card ou time..."></div><div class="list" id="players-list">${players.length?players.map(p=>playerRow(p)).join(''):empty('Nenhum participante cadastrado.')}</div></div>`;
}
function playerRow(p){
  const phone=p.whatsapp?String(p.whatsapp).replace(/[^0-9]/g,''):'';
  const roleLabel=p.role==='master'?'MESTRE · JOGADOR':'JOGADOR';
  const isMe=p.id===state.user.id;
  return `<article class="list-row player-row" data-search="${esc([p.display_name,p.username,p.scene_name,p.card_name,p.team_name,p.role].join(' ').toLowerCase())}">
    <div class="player-row-main"><div class="player-row-avatar">${p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="" loading="lazy">`:esc(initials(p.display_name))}</div><div class="row-main"><div class="player-name-line"><strong>${esc(p.display_name)}</strong><span class="badge ${p.role==='master'?'gold':'green'}">${roleLabel}</span>${isMe?'<span class="badge purple">VOCÊ</span>':''}${p.status!=='active'?`<span class="badge">${esc(p.status)}</span>`:''}</div>
      <small>@${esc(p.username)}${isMe?' • Sua conta':''}</small><div class="player-character-chips"><span>${icon('sceneMode',12)} Cena: <b>${esc(p.scene_name||'Não criado')}</b></span><span>${icon('cardMode',12)} Card: <b>${esc(p.card_name||'Não escolhido')}</b></span>${p.team_name?`<span>${icon('teams',12)} ${esc(p.team_name)}</span>`:''}</div></div></div>
    <div class="inline player-row-actions">${p.whatsapp&&phone?`<a class="btn secondary small" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>`:'<span class="badge">Contato privado</span>'}
      ${p.scene_character_id?`<button class="btn ghost small" data-open-scene-profile="${esc(p.scene_character_id)}">${icon('sceneMode',14)} Ver Perfil de Cena</button>`:''}${state.user.role==='master'?`<button class="btn primary small" data-edit-player="${esc(p.id)}">${icon('profile',14)} Editar Perfil</button>${p.role==='player'?`<button class="btn ghost small" data-reset-temp="${esc(p.id)}" title="Gerar nova senha provisória">Nova senha</button>`:''}`:''}</div>
  </article>`;
}
async function pagePlayerDetail(){
  if(state.user.role!=='master') return empty('Acesso exclusivo do Mestre.');
  if(!state.selectedPlayerId) return empty('Selecione um jogador no diretório.');
  const [d,subData]=await Promise.all([api(`/api/admin/players/${encodeURIComponent(state.selectedPlayerId)}`),api('/api/race-subraces')]);
  state.raceSubraces=subData.subraces||[];
  state.playerDetail=d;
  if(!d.ownedCards.some(c=>c.ownership_id===state.playerCardOwnershipId)) state.playerCardOwnershipId=d.ownedCards[0]?.ownership_id||'';
  const p=d.player, scene=d.sceneCharacter, tab=state.playerDetailTab||'profile';
  const activeCard=d.ownedCards.find(c=>c.active)||null;
  const tabs=`<div class="player-editor-tabs"><button type="button" data-player-tab="profile" class="${tab==='profile'?'active':''}">${icon('profile',16)} <span>Conta</span><small>Dados e acesso</small></button><button type="button" data-player-tab="scene" class="${tab==='scene'?'active':''}">${icon('sceneMode',16)} <span>Personagem de Cena</span><small>Ficha, pontos e inventário</small></button><button type="button" data-player-tab="card" class="${tab==='card'?'active':''}">${icon('cardMode',16)} <span>Personagem de Card</span><small>Coleção e ficha personalizada</small></button></div>`;
  let body='';
  if(tab==='profile'){
    body=`<div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">CONTA DO JOGADOR</span><h2>Dados do perfil</h2></div><span class="badge ${p.role==='master'?'gold':'green'}">${p.role==='master'?'MESTRE · JOGADOR':'JOGADOR'}</span></div>
      <form id="player-admin-profile-form" class="form-grid" enctype="multipart/form-data"><input type="hidden" name="owner_user_id" value="${esc(p.id)}">${imageUploadField('Foto de perfil da conta','player_avatar','account-avatar',p.avatar_url||'','avatar_url')}${imageUploadField('Capa do perfil da conta','player_cover','account-cover',p.cover_url||'','cover_url')}${field('Nome de exibição','display_name','text',p.display_name,'required maxlength="80"')}${field('Nome de usuário','username','text',p.username,'required minlength="3" maxlength="40"')}${selectField('Situação da conta','status',[{value:'active',label:'Ativa'},{value:'suspended',label:'Suspensa'},{value:'archived',label:'Arquivada'}],p.status)}${field('WhatsApp com DDI','whatsapp','tel',p.whatsapp||'','placeholder="Ex.: +55 11 99999-9999"')}
      <div class="field check-field"><label><input type="checkbox" name="whatsapp_visible" ${p.whatsapp_visible?'checked':''}> Permitir que jogadores vejam o WhatsApp</label></div><div class="full"><button class="btn primary" type="submit">Salvar dados do perfil</button></div></form>
      <p class="hint">A função da conta (${p.role==='master'?'Mestre':'Jogador'}) não é alterada por esta tela. A conta do Mestre também possui seus próprios personagens nos dois modos.</p>
      <div class="profile-summary-grid"><div><small>Nome de usuário</small><strong>@${esc(p.username)}</strong></div><div><small>Criada em</small><strong>${fmtDate(p.created_at)}</strong></div><div><small>Senha provisória</small><strong>${p.must_change_password?'Troca pendente':'Não'}</strong></div></div></div>`;
  } else if(tab==='scene'){
    body=`<div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">MODO CENA</span><h2>${scene?'Editar ficha de Cena':'Criar personagem de Cena'}</h2></div><span class="badge">${scene?'Ficha existente':'Ainda não criado'}</span></div>
      <form id="player-scene-form" class="form-grid" enctype="multipart/form-data">${field('Nome do personagem','name','text',scene?.name||'','required maxlength="100"')}${racePickerMarkup(scene?.race||'Humano',scene||{},state.raceSubraces)}${field('Classe (definida pelo Mestre)','character_class','text',scene?.character_class||'')}${selectField('Categoria atual','power_category',POWER_CATEGORIES.map(v=>({value:v,label:v})),scene?.power_category||'F-')}${field('Estado do personagem','state','text',scene?.state||'active','maxlength="40"')}${imageUploadField('Foto principal do personagem','scene_photo','scene-profile',scene?.image_url||'')}${imageUploadField('Capa do personagem','scene_cover','scene-cover',scene?.cover_image_url||'','cover_image_url')}${field('Idade aproximada','approximate_age','text',scene?.approximate_age||'','maxlength="60"')}${field('Fama / reputação','fame','text',scene?.fame||'','maxlength="500"')}${field('Estilo de luta preferido','preferred_fighting_style','text',scene?.preferred_fighting_style||'','maxlength="300"')}${selectField('Visibilidade do perfil','profile_visibility',[{value:'private',label:'Reservado — o mundo descobre aos poucos'},{value:'public',label:'Público'}],scene?.profile_visibility||'private')}${selectField('Visibilidade do inventário','inventory_visibility',[{value:'hidden',label:'Oculto'},{value:'selected',label:'Somente itens selecionados'},{value:'all',label:'Todos os itens'}],scene?.inventory_visibility||'hidden')}<div class="full">${textarea('Aparência','appearance',scene?.appearance||'')}${textarea('História / descrição','backstory',scene?.backstory||'')}</div><div class="full profile-privacy-checks"><label><input type="checkbox" name="show_attributes_public" ${scene?.show_attributes_public?'checked':''}> Mostrar atributos no perfil público</label><label><input type="checkbox" name="show_abilities_public" ${scene?.show_abilities_public?'checked':''}> Mostrar habilidades públicas</label><label><input type="checkbox" name="show_pets_public" ${scene?.show_pets_public?'checked':''}> Mostrar pets públicos</label></div><div class="full"><button class="btn primary">${scene?'Salvar ficha do personagem':'Criar personagem de Cena'}</button></div></form></div>
      ${scene?`<div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">ATRIBUTOS E BARRAS</span><h2>Editar valores da ficha</h2></div><span class="badge">${esc(scene.name)}</span></div>
        <form id="player-scene-attributes-form" class="form-grid"><input type="hidden" name="character_id" value="${esc(scene.id)}">${field('HP atual','hp','number',scene.hp,'min="0"')}${field('HP máximo','hp_max','number',scene.hp_max,'min="1"')}${field('Força','strength','number',scene.strength,'min="0"')}${field('Resistência física','physical_resistance','number',scene.physical_resistance,'min="0"')}${field('Vigor','vigor','number',scene.vigor,'min="0" max="100"')}${field('Inteligência','intelligence','number',scene.intelligence,'min="0"')}${field('Percepção','perception','number',scene.perception,'min="0"')}${field('Fome','hunger','number',scene.hunger,'min="0" max="100"')}${field('Sede','thirst','number',scene.thirst,'min="0" max="100"')}${field('Sono','sleep','number',scene.sleep,'min="0" max="100"')}<div class="full"><button class="btn primary">Salvar atributos e barras</button></div></form>
        <p class="hint">Use o formulário acima para definir valores exatos. Para somar ou diminuir pontos sem substituir o total, use o ajuste rápido abaixo. Todas as mudanças ficam na auditoria.</p></div>
        <div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">AJUSTE RÁPIDO</span><h2>Adicionar ou diminuir pontos</h2></div>${icon('wand',20)}</div><form class="quick-adjust-form form-grid" data-character-adjust="${esc(scene.id)}">${selectField('Atributo ou barra','field',[{value:'hp',label:'HP atual'},{value:'hp_max',label:'HP máximo'},{value:'strength',label:'Força'},{value:'physical_resistance',label:'Resistência física'},{value:'vigor',label:'Vigor'},{value:'intelligence',label:'Inteligência'},{value:'perception',label:'Percepção'},{value:'hunger',label:'Fome'},{value:'thirst',label:'Sede'},{value:'sleep',label:'Sono'}])}${field('Pontos (+ para adicionar / - para retirar)','delta','number','1','step="1" required')}<div class="full"><button class="btn secondary">Aplicar ajuste e registrar</button></div></form></div>
        <div class="grid two player-editor-subgrid"><div class="panel player-editor-panel"><div class="panel-head"><h2>Habilidades de Cena</h2><span class="badge">${d.sceneAbilities.length}</span></div>${d.sceneAbilities.length?`<div class="list">${d.sceneAbilities.map(a=>`<div class="list-row"><div class="row-main"><strong>${esc(a.name)}</strong><small>${esc(a.category)}${a.description?` • ${esc(a.description)}`:''}</small></div><button class="btn danger small" data-delete-scene-ability="${esc(a.id)}">Remover</button></div>`).join('')}</div>`:empty('Nenhuma habilidade cadastrada.')}
          <form class="form-grid compact-form" id="player-scene-ability-form"><input type="hidden" name="character_id" value="${esc(scene.id)}">${field('Nova habilidade','name','text','','required')}${field('Categoria','category','text','Habilidade')}<div class="full">${textarea('Descrição','description')}</div><div class="full"><button class="btn secondary">Adicionar habilidade</button></div></form></div>
        <div class="panel player-editor-panel"><div class="panel-head"><h2>Inventário de Cena</h2><span class="badge">${d.sceneItems.length} itens</span></div>${d.sceneItems.length?`<div class="list">${d.sceneItems.map(i=>`<div class="list-row"><div class="row-main"><strong>${esc(i.item_name)} × ${i.quantity}</strong><small>${esc(i.category)}${i.description?` • ${esc(i.description)}`:''}</small></div><button class="btn danger small" data-delete-scene-item="${esc(i.id)}">Remover</button></div>`).join('')}</div>`:empty('Inventário vazio.')}
          <form class="form-grid compact-form" id="player-scene-item-form" enctype="multipart/form-data"><input type="hidden" name="character_id" value="${esc(scene.id)}">${field('Nome do item','item_name','text','','required')}${field('Quantidade','quantity','number','1','required min="1"')}${field('Categoria','category','text','Item')}${field('Raridade','rarity','text','Comum')}${imageUploadField('Imagem do item','scene_item_image','item')}<div class="full">${textarea('Descrição','description')}${textarea('Efeitos e capacidades','effects_text')}${textarea('Restrições','restrictions_text')}</div><div class="full"><button class="btn secondary">Adicionar item ao inventário</button></div></form></div></div>`:`<div class="notice blue">Crie primeiro o personagem de Cena. Depois você poderá editar atributos, habilidades e inventário.</div>`}`;
  } else {
    const selected=d.ownedCards.find(c=>c.ownership_id===state.playerCardOwnershipId)||null;
    const cardCatalogOptions=d.cardCatalog.map(c=>({value:c.id,label:`${c.name}${c.franchise?' — '+c.franchise:''}`}));
    const switchDate=value=>value?new Date(value.includes('T')?value:value.replace(' ','T')+'Z').toLocaleDateString('pt-BR'):'Sem troca registrada';
    body=`<div class="card-owner-economy"><div class="card-owner-economy-head"><div><span class="eyebrow">CONTA CARD · VISÃO DO MESTRE</span><h2>${esc(p.display_name)}</h2><p>${esc(activeCard?.display_name||'Nenhum personagem Card ativo')}</p></div><span class="badge gold">CARD</span></div><div class="card-player-stats"><div><small>Saldo da conta</small><strong>${fmtMoney(d.cardWallet||0)} CR</strong></div><div><small>Cards na coleção</small><strong>${d.cardTotals?.ownedCount||d.ownedCards.length}</strong></div><div><small>Valor gasto</small><strong>${fmtMoney(d.cardTotals?.totalSpent||0)} CR</strong></div><div><small>Reembolso acumulado</small><strong>${fmtMoney(d.cardTotals?.totalRefunded||0)} CR</strong></div><div><small>Última troca</small><strong>${switchDate(d.cardLastSwitchAt)}</strong></div><div><small>Próxima troca sem penalidade</small><strong>${switchDate(d.cardNextFreeSwitchAt)}</strong></div></div><p class="hint">Após 30 dias da troca, a próxima mudança fica sem penalidade e pode gerar 50% de reembolso sobre o preço pago pelo card anterior. Antes disso, a troca é antecipada e não gera esse reembolso.</p></div>
      <div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">MODO CARD</span><h2>Cards pertencentes a ${esc(p.display_name)}</h2></div><span class="badge">${d.ownedCards.length} cards</span></div>
      <form id="player-card-add-form" class="form-grid">${selectField('Adicionar card do catálogo','card_id',cardCatalogOptions)}${selectField('Ativar este card?','make_active',[{value:'false',label:'Não, apenas adicionar'},{value:'true',label:'Sim, definir como ativo'}])}<div class="full"><button class="btn primary" ${cardCatalogOptions.length?'':'disabled'}>Adicionar card à coleção</button></div></form>
      ${d.ownedCards.length?`<div class="owned-card-picker">${d.ownedCards.map(c=>`<button type="button" class="owned-card-choice ${selected?.ownership_id===c.ownership_id?'active':''}" data-player-card-select="${esc(c.ownership_id)}"><span><strong>${esc(c.display_name||c.name)}</strong><small>${esc(c.franchise||c.rarity||'Card da coleção')} · Compra ${fmtMoney(c.purchase_price||0)} CR${c.refunded_at?` · Reembolso ${fmtMoney(c.refund_amount||0)} CR`:''}</small></span>${c.active?'<span class="badge gold">ATIVO</span>':'<span class="badge">Na coleção</span>'}</button>`).join('')}</div>`:empty('Esta conta ainda não possui cards.')}</div>
      ${d.cardSwitchHistory?.length?`<div class="panel player-editor-panel"><div class="panel-head"><h3>Histórico de trocas</h3><span class="badge">${d.cardSwitchHistory.length}</span></div><div class="list">${d.cardSwitchHistory.map(h=>`<div class="list-row"><div class="row-main"><strong>${esc(h.from_name||'Primeiro card')} → ${esc(h.to_name)}</strong><small>${fmtDate(h.created_at)} · Próxima troca livre: ${fmtDate(h.next_free_switch_at)}</small></div><div class="bank-transaction-values"><strong>${fmtMoney(h.refund_amount)} CR</strong><small>${h.penalty_applied?'Penalidade aplicada':'Sem penalidade'}</small></div></div>`).join('')}</div></div>`:''}
      ${selected?`<div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">FICHA PERSONALIZADA DE CARD</span><h2>${esc(selected.display_name||selected.name)}</h2><p class="hint">Original: ${esc(selected.name)} • ${esc(selected.franchise||'')} ${selected.rarity?'• '+esc(selected.rarity):''}</p></div><div class="inline">${selected.active?'<span class="badge gold">CARD ATIVO</span>':`<button class="btn secondary small" data-player-card-active="${esc(selected.card_id)}">Definir como ativo</button>`}<button class="btn danger small" data-remove-player-card="${esc(selected.ownership_id)}">Remover card</button></div></div>
        <form id="player-card-name-form" class="form-grid compact-form"><input type="hidden" name="ownership_id" value="${esc(selected.ownership_id)}">${field('Nome deste personagem para o jogador','custom_name','text',selected.custom_name||'','maxlength="120" placeholder="Vazio = usar nome original do card"')}<div class="full"><button class="btn secondary">Salvar nome do personagem</button></div></form>
        ${selected.ficha?`<details class="base-card-sheet"><summary>Ver ficha original do catálogo</summary><div>${esc(selected.ficha)}</div></details>`:''}
        <div class="grid three player-editor-subgrid"><div class="panel inset-panel"><h3>Atributos personalizados</h3>${selected.attributes.length?`<div class="list">${selected.attributes.map(a=>`<div class="list-row"><div class="row-main"><strong>${esc(a.name)}</strong><small>${esc(a.value)}</small></div><button class="btn danger small" data-delete-card-attribute="${esc(a.id)}">Remover</button></div>`).join('')}</div>`:empty('Nenhum atributo personalizado.')}
          <form id="player-card-attribute-form" class="compact-form"><input type="hidden" name="ownership_id" value="${esc(selected.ownership_id)}">${field('Atributo','name','text','','required')}${field('Valor','value','text','','required')}<button class="btn secondary block">Adicionar / atualizar atributo</button></form>
          ${selected.attributes.some(x=>/^-?\d+$/.test(String(x.value)))?`<form id="player-card-attribute-adjust-form" class="compact-form"><input type="hidden" name="ownership_id" value="${esc(selected.ownership_id)}">${selectField('Atributo numérico','name',selected.attributes.filter(x=>/^-?\d+$/.test(String(x.value))).map(x=>({value:x.name,label:`${x.name} (${x.value})`})))}${field('Adicionar / diminuir pontos','delta','number','1','step="1" required')}<button class="btn secondary block">Aplicar ajuste de pontos</button></form>`:''}</div>
        <div class="panel inset-panel"><h3>Habilidades do Card</h3>${selected.abilities.length?`<div class="list">${selected.abilities.map(a=>`<div class="list-row"><div class="row-main"><strong>${esc(a.name)}</strong><small>${esc(a.category)}${a.description?' • '+esc(a.description):''}</small></div><button class="btn danger small" data-delete-card-ability="${esc(a.id)}">Remover</button></div>`).join('')}</div>`:empty('Nenhuma habilidade personalizada.')}
          <form id="player-card-ability-form" class="compact-form"><input type="hidden" name="ownership_id" value="${esc(selected.ownership_id)}">${field('Habilidade','name','text','','required')}${field('Categoria','category','text','Habilidade')}${textarea('Descrição','description')}<button class="btn secondary block">Adicionar habilidade</button></form></div>
        <div class="panel inset-panel"><h3>Itens do Card</h3>${selected.items.length?`<div class="list">${selected.items.map(i=>`<div class="list-row"><div class="row-main"><strong>${esc(i.name)} × ${i.quantity}</strong><small>${esc(i.description||'')}</small></div><button class="btn danger small" data-delete-card-item="${esc(i.id)}">Remover</button></div>`).join('')}</div>`:empty('Nenhum item personalizado.')}
          <form id="player-card-item-form" class="compact-form"><input type="hidden" name="ownership_id" value="${esc(selected.ownership_id)}">${field('Item','name','text','','required')}${field('Quantidade','quantity','number','1','required min="1"')}${textarea('Descrição','description')}<button class="btn secondary block">Adicionar item</button></form></div></div>
      </div>`:''}`;
  }
  return `${pageHeader('PAINEL DO MESTRE · COMUNIDADE','Gerenciar perfil e personagens','Escolha uma aba para editar a conta, a ficha de Cena ou o personagem de Card. As alterações são registradas na auditoria.')}
    <div class="player-editor-toolbar"><button type="button" class="btn ghost" data-player-back>${icon('chevron',15)} Voltar para Encontrar Jogadores</button><div class="player-editor-identity"><span class="avatar">${p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="">`:esc(initials(p.display_name))}</span><div><strong>${esc(p.display_name)} ${p.id===state.user.id?'<span class="badge purple">VOCÊ</span>':''}</strong><small>@${esc(p.username)} • ${p.role==='master'?'Conta Mestre com personagens próprios':'Conta de jogador'}</small></div></div></div>
    <div class="player-editor-summary"><div><span>${icon('sceneMode',15)} PERSONAGEM DE CENA</span><strong>${esc(scene?.name||'Ainda não criado')}</strong><small>${scene?`${esc(scene.race||'Raça não definida')} • ${esc(scene.character_class||'Classe não definida')}`:'Pode ser criado na aba Cena.'}</small></div><div><span>${icon('cardMode',15)} CARD ATIVO</span><strong>${esc(activeCard?.display_name||'Nenhum card ativo')}</strong><small>${activeCard?`${esc(activeCard.franchise||activeCard.rarity||'Card da coleção')} • ${d.ownedCards.length} na coleção`:`${d.ownedCards.length} cards na coleção; configure na aba Card.`}</small></div></div>
    ${tabs}${body}`;
}

async function pageRules() {
  const d=await api('/api/rules'); state.rules=d.rules||[]; state.rulesCategories=d.categories||[]; state.canManageRules=!!d.canManage;
  const focusedRule=state.ruleFocus?state.rules.find(r=>r.id===state.ruleFocus):null;
  const focusedCategory=state.ruleCategoryFocus?state.rulesCategories.find(c=>c.id===state.ruleCategoryFocus):null;
  const editing=state.ruleEditId?state.rules.find(r=>r.id===state.ruleEditId):null;
  const editingCategory=state.ruleCategoryEditId?state.rulesCategories.find(c=>c.id===state.ruleCategoryEditId):null;
  const categoryCards=state.rulesCategories.map(c=>{const count=state.rules.filter(r=>r.category_id===c.id||r.category===c.name).length;return `<article class="rules-category-card"><button type="button" class="rules-category-open" data-rule-category="${esc(c.id)}"><span class="rules-category-icon">${icon('book-open',22)}</span><strong>${esc(c.name)}</strong><small>${esc(c.description||'Consultar explicações e funcionamento.')}</small><span class="rules-category-count">${count} ${count===1?'página':'páginas'} <b>→</b></span></button>${state.canManageRules?`<div class="rules-category-actions"><button class="btn ghost small" type="button" data-rule-category-edit="${esc(c.id)}">Editar categoria</button><button class="btn danger small" type="button" data-rule-category-delete="${esc(c.id)}">Excluir</button></div>`:''}</article>`;}).join('');
  const docs=state.rules.filter(r=>focusedRule?r.id===focusedRule.id:(focusedCategory?(r.category_id===focusedCategory.id||r.category===focusedCategory.name):false));
  const ruleEditor=(r=null)=>`<form id="rule-form" class="form-grid"><input type="hidden" name="id" value="${esc(r?.id||'')}">${field('Título da explicação','title','text',r?.title||'','required maxlength="150"')}<label>Categoria<select name="category_id" required>${state.rulesCategories.map(c=>`<option value="${esc(c.id)}" ${(r?.category_id===c.id||r?.category===c.name||(!r&&state.ruleCategoryFocus===c.id))?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>${field('Versão','version','text',r?.version||'1.0')}<div class="full">${textarea('Explicação completa','content',r?.content||'','required')}</div><label class="full rules-publish-toggle"><input type="checkbox" name="is_published" ${r?.is_published===0?'':'checked'}> Publicar para os jogadores</label><div class="full inline"><button class="btn primary">${r?'Salvar alterações':'Publicar explicação'}</button><button class="btn ghost" type="button" data-rule-editor-cancel>Cancelar</button></div></form>`;
  const categoryEditor=(c=null)=>`<form id="rule-category-form" class="form-grid"><input type="hidden" name="id" value="${esc(c?.id||'')}">${field('Nome da categoria','name','text',c?.name||'','required maxlength="80"') }<div class="full">${textarea('Descrição curta','description',c?.description||'','maxlength="300"')}</div>${field('Ordem de exibição','sort_order','number',String(c?.sort_order??(state.rulesCategories.length+1)),'min="0"')}<div class="full inline"><button class="btn primary">${c?'Salvar categoria':'Criar categoria'}</button><button class="btn ghost" type="button" data-rule-editor-cancel>Cancelar</button></div></form>`;
  return `${pageHeader('BIBLIOTECA DO RPG','Regras e instruções','Um manual organizado do Hylex Verse: cada categoria reúne páginas que explicam as regras, mecânicas e o funcionamento do RPG.')}
    ${state.canManageRules?`<div class="panel rules-management-panel"><div class="panel-head"><div><span class="eyebrow">GESTÃO DA BIBLIOTECA</span><h2>Administrar conteúdo</h2></div><span class="badge green">Conselho / Mestre</span></div><p class="hint">Crie categorias como Atributos e Cards, depois adicione quantas páginas explicativas forem necessárias dentro de cada uma.</p><div class="inline"><button type="button" class="btn primary" data-rule-new-category>＋ Nova categoria</button><button type="button" class="btn secondary" data-rule-new-page ${state.rulesCategories.length?'':'disabled'}>＋ Nova explicação</button></div>${state.ruleCategoryEditId!==null?categoryEditor(editingCategory):''}${state.ruleEditId!==null?ruleEditor(editing):''}</div>`:''}
    ${focusedRule?`<div class="inline rules-breadcrumb"><button class="btn ghost small" data-rule-back-category="${esc(state.rulesCategories.find(c=>c.name===focusedRule.category)?.id||'')}">â† ${esc(focusedRule.category)}</button><span class="muted">/ ${esc(focusedRule.title)}</span></div><article class="panel rules-article"><div class="panel-head"><span class="badge gold">${esc(focusedRule.category)}</span><small class="muted">v${esc(focusedRule.version)}</small></div><h2>${esc(focusedRule.title)}</h2><div class="rules-article-content">${esc(focusedRule.content).replace(/\n/g,'<br>')}</div><small class="muted">Atualizado: ${fmtDate(focusedRule.updated_at)}</small>${state.canManageRules?`<div class="inline" style="margin-top:14px"><button class="btn secondary small" data-rule-edit="${esc(focusedRule.id)}">Editar explicação</button><button class="btn danger small" data-rule-delete="${esc(focusedRule.id)}">Excluir</button></div>`:''}</article>`:focusedCategory?`<div class="inline rules-breadcrumb"><button class="btn ghost small" data-rule-back>â† Todas as categorias</button><span class="muted">/ ${esc(focusedCategory.name)}</span></div><div class="panel rules-category-heading"><span class="eyebrow">CATEGORIA</span><h2>${esc(focusedCategory.name)}</h2><p class="hint">${esc(focusedCategory.description||'Consulte as páginas desta categoria.')}</p></div><div class="rules-page-list">${docs.length?docs.map(r=>`<article class="rules-page-card"><button type="button" data-rule-open="${esc(r.id)}"><span><strong>${esc(r.title)}</strong><small>${esc(r.content.slice(0,180))}${r.content.length>180?'…':''}</small></span><b>→</b></button></article>`).join(''):empty('Ainda não há explicações nesta categoria.')}</div>`:`<div class="rules-library-grid">${categoryCards||empty('Nenhuma categoria cadastrada ainda.')}</div>`}`;
}

function pageSettings() {
  const pref=state.preferences||{theme_key:'crimson',accent_color:'',ui_zoom:100};
  const choices=[['crimson','Carmesim Abissal'],['dark','Dark · Grafite'],['violet','Violeta'],['blue','Azul'],['cyan','Ciano'],['red','Vermelho'],['gold','Dourado'],['green','Verde']];
  const accent=pref.accent_color||THEME_ACCENTS[pref.theme_key]||THEME_ACCENTS.crimson;
  return `${pageHeader('PREFERÊNCIAS','Configurações de aparência','Use o tema Carmesim Abissal inspirado no seu personagem ou o Dark grafite. Os dois usam fundos escuros e textos claros com contraste definido.')}
    <div class="settings-layout"><section class="panel settings-panel"><div class="panel-head"><div><span class="eyebrow">IDENTIDADE VISUAL</span><h2>Tema e cores</h2></div><span class="badge">Pessoal</span></div>
      <div class="settings-field"><label for="preference-theme">Tema principal</label><select id="preference-theme" name="theme_key">${choices.map(([v,l])=>`<option value="${v}" ${pref.theme_key===v?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="settings-field"><label for="preference-accent">Cor de destaque personalizada</label><div class="settings-color-row"><input type="color" id="preference-accent" value="${esc(accent)}"><span>Substitui a cor de destaque do tema sem alterar os fundos e contrastes do sistema.</span></div></div>
      <div class="divider"></div><div class="panel-head"><div><span class="eyebrow">ESCALA DA INTERFACE</span><h2>Zoom</h2></div><strong class="settings-zoom-value" id="settings-zoom-value">${pref.ui_zoom}%</strong></div>
      <input class="settings-zoom-range" type="range" id="preference-zoom" min="50" max="180" step="5" value="${pref.ui_zoom}"><div class="settings-range-labels"><span>50% · Compacto</span><span>100% · Padrão</span><span>180% · Ampliado</span></div>
      <div class="inline settings-actions"><button class="btn primary" type="button" id="save-appearance">Salvar preferências</button><button class="btn ghost" type="button" id="reset-appearance">Restaurar padrão</button></div>
      <p class="hint">O zoom altera a escala da interface sem modificar o zoom do navegador. Recomendamos 100% como padrão.</p>
    </section><aside class="panel settings-preview"><span class="eyebrow">PRÉVIA</span><h3>Seu Hylex Verse</h3><div class="settings-preview-card"><div class="settings-preview-top"><span class="settings-preview-mark">H</span><span>HYLEX VERSE</span><i></i></div><div class="settings-preview-content"><div class="settings-preview-pill">MODO CENA</div><strong>Exploração do mundo</strong><p>Uma interface com sua identidade visual.</p><button type="button" class="btn primary small" tabindex="-1">Ação principal</button></div></div><p class="hint">Carmesim Abissal combina preto, carmesim e violeta. Dark usa grafite neutro. Os dois mantêm contraste alto em textos, campos e painéis.</p></aside></div>`;
}

async function pageMasters(){
  if(state.user?.role!=='master')return empty('Acesso exclusivo do Mestre.');
  const [d,locksData]=await Promise.all([api('/api/admin/platform-admins'),api('/api/admin/edit-locks')]);
  const admins=d.admins||[],candidates=d.candidates||[],locks=locksData.locks||[];
  const rows=admins.map(m=>`<div class="role-assignment-row"><span><strong>${esc(m.display_name)}</strong><small>@${esc(m.username)} · ${m.access_level==='owner'?'Responsável principal':'Mestre'} · ${m.status==='active'?'Admin ativo':'Admin suspenso'} · Conta ${m.account_status==='active'?'ativa':'suspensa'}</small><small>Adicionado em ${fmtDate(m.created_at)}${m.granted_by_name?` · por ${esc(m.granted_by_name)}`:''}</small></span><span class="inline">${m.status==='active'?'<span class="badge green">Acesso ativo</span>':'<span class="badge">Suspenso</span>'}${d.isOwner&&m.access_level==='master'?`<button class="btn secondary small" type="button" data-platform-admin-toggle="${esc(m.id)}" data-next-status="${m.status==='active'?'suspended':'active'}">${m.status==='active'?'Suspender':'Reativar'}</button><button class="btn danger small" type="button" data-platform-admin-remove="${esc(m.id)}">Remover</button>`:''}</span></div>`).join('');
  const lockRows=locks.map(l=>`<div class="role-assignment-row"><span><strong>${esc(l.target_type)} / ${esc(l.target_id)}</strong><small>Reservado por ${esc(l.holder_name)} (@${esc(l.holder_username)})</small><small>Expira em ${fmtDate(l.expires_at)}</small></span>${(l.holder_user_id===state.user.id||d.isOwner)?`<button class="btn ghost small" type="button" data-admin-lock-release="${esc(l.id)}">Liberar</button>`:'<span class="badge">Reservado</span>'}</div>`).join('');
  return `${pageHeader('ADMINISTRAÇÃO','Mestres e acesso','Administração compartilhada para até três Mestres, com reservas de edição para evitar alterações simultâneas.')}
    <div class="grid stats"><div class="stat"><div class="stat-label">Mestres ativos</div><div class="stat-value">${d.activeCount}/3</div><div class="stat-foot">Limite de administradores</div></div><div class="stat"><div class="stat-label">Reservas ativas</div><div class="stat-value">${locks.length}</div><div class="stat-foot">Edições em andamento</div></div></div>
    <section class="panel"><div class="panel-head"><div><span class="eyebrow">ADMINISTRAÇÃO DA PLATAFORMA</span><h2>Equipe de Mestres</h2></div><span class="badge">${admins.length} registro(s)</span></div><div class="list">${rows||empty('Nenhum Mestre cadastrado.')}</div>${d.isOwner?`<div class="divider"></div><h3>Adicionar Mestre</h3><p class="hint">Somente o responsável principal pode conceder ou remover acesso administrativo. O limite é de três Mestres ativos, contando o responsável principal.</p><form id="platform-admin-add-form" class="form-grid"><label>Conta existente<select name="user_id" required>${candidates.map(u=>`<option value="${esc(u.id)}">${esc(u.display_name)} (@${esc(u.username)})</option>`).join('')}</select></label><div class="full"><button class="btn primary" type="submit" ${d.activeCount>=3||!candidates.length?'disabled':''}>Conceder acesso de Mestre</button></div></form>`:'<p class="hint">Você possui acesso administrativo compartilhado. A inclusão e remoção de Mestres é reservada ao responsável principal.</p>'}</section>
    <section class="panel"><div class="panel-head"><div><span class="eyebrow">EDIÇÃO COLABORATIVA</span><h2>Reservas de edição</h2></div><span class="badge">Lease de 12 min · renovação automática</span></div><p class="hint">Antes de alterar um cargo, mapa ou conta, reserve o registro. Enquanto a reserva estiver ativa, outros Mestres não poderão salvar alterações no mesmo registro. As operações administrativas protegidas adquirem ou renovam a reserva automaticamente ao salvar. Para bloquear um registro durante uma edição longa, reserve-o manualmente: enquanto a aba estiver ativa, a reserva é renovada a cada quatro minutos. Ao fechar a aba ou perder a sessão, ela expira em até 12 minutos.</p><div class="list">${lockRows||empty('Nenhuma edição reservada no momento.')}</div><div class="divider"></div><h3>Reservar um registro</h3><form id="admin-lock-form" class="form-grid"><label>Tipo de registro<select name="target_type"><option value="role">Cargo</option><option value="world_map">Mapa</option><option value="user">Conta</option></select></label><label>Identificador do registro<input name="target_id" required maxlength="120" placeholder="ID do cargo, mapa ou conta"></label><div class="full"><button class="btn secondary" type="submit">Reservar para edição</button></div></form></section>
    <div class="notice blue">Mestre é uma função administrativa da plataforma, separada de Líder, Vice-líder, Conselheiro, Ficheiro e Gedo. Esses cargos do RPG não concedem acesso administrativo.</div>`;
}

async function pageRoles(){
  if(state.user?.role!=='master')return empty('Acesso exclusivo do Mestre.');
  const [d,rewardData]=await Promise.all([api('/api/admin/roles'),api('/api/admin/task-rewards')]);const roles=d.roles||[],assignments=d.assignments||[],players=d.players||[],permissions=d.permissions||[],taskRewards=rewardData.rewards||[];
  const permLabels=[['rules','manage','Gerenciar biblioteca de regras','both'],['card_skills','manage','Gerenciar fichas e árvores (Card)','card'],['scene_sheets','manage','Gerenciar fichas (Cena)','scene'],['card_ficheiro','manage','Gerenciar pedidos e acessos (Ficheiro/Card)','card'],['gedo_orders','deliver','Assumir e entregar Cards (Gedo)','card'],['teams','manage','Gerenciar equipes da organização','both'],['events','manage','Gerenciar eventos e agenda','both']];
  const roleCards=roles.map(r=>{const rp=permissions.filter(p=>p.role_id===r.id);const assigned=assignments.filter(a=>a.role_id===r.id);return `<article class="panel role-admin-card"><div class="panel-head"><div><span class="eyebrow">${esc(r.category==='hierarchical'?'HIERÁRQUICO':r.category==='functional'?'FUNCIONAL':'ADMINISTRATIVO')}</span><h3>${esc(r.name)}</h3></div><span class="badge">${esc(r.mode_scope==='both'?'Cena + Card':r.mode_scope==='scene'?'Cena':'Card')}</span></div><p class="hint">${esc(r.description||'Sem descrição.')}</p><div class="role-admin-meta"><span>Ordem: ${r.hierarchy_order}</span><span>Seção: ${esc(r.display_section)}</span><span>${assigned.length} vínculo(s)</span>${r.daily_salary?`<span>CR ${Number(r.daily_salary).toLocaleString('pt-BR')}/dia</span>`:''}</div><div class="role-admin-permissions"><strong>Permissões</strong><p>${rp.length?rp.map(p=>`${esc(p.module)} · ${esc(p.action)} (${esc(p.mode_scope)})`).join(' • '):'Nenhuma permissão especial.'}</p><form class="role-permissions-form" data-role-permissions="${esc(r.id)}">${permLabels.map(([m,a,label,scope])=>`<label class="inline"><input type="checkbox" name="permission" value="${m}|${a}|${scope}" ${rp.some(p=>p.module===m&&p.action===a&&p.mode_scope===scope)?'checked':''}> ${label}</label>`).join('')}${rp.filter(p=>!permLabels.some(([m,a,,scope])=>p.module===m&&p.action===a&&p.mode_scope===scope)).map(p=>`<input type="hidden" name="permission" value="${esc(p.module)}|${esc(p.action)}|${esc(p.mode_scope)}">`).join('')}<button class="btn secondary small" type="submit">Salvar permissões</button></form></div><div class="role-admin-assignments">${assigned.length?assigned.map(a=>`<div class="role-assignment-row"><span><strong>${esc(a.display_name)}</strong><small>@${esc(a.username)} · ${esc(a.mode)} · ${esc(a.organization_key)}</small></span><button class="btn danger small" type="button" data-role-unassign="${esc(a.id)}">Remover</button></div>`).join(''):'<p class="muted">Nenhuma conta vinculada.</p>'}</div><div class="inline"><button class="btn secondary small" type="button" data-role-edit="${esc(r.id)}">Editar cargo</button><button class="btn ghost small" type="button" data-role-history="${esc(r.id)}">Histórico</button>${!r.id.startsWith('role-')?`<button class="btn ghost small" type="button" data-role-delete="${esc(r.id)}">Excluir cargo</button>`:''}</div>${state.roleHistoryRoleId===r.id?`<div class="role-history-list"><strong>Histórico do cargo</strong>${(state.roleHistory||[]).length?(state.roleHistory||[]).map(h=>`<div class="role-assignment-row"><span><strong>${esc(h.action)}</strong><small>${fmtDate(h.created_at)} · ${esc(h.actor||'Sistema')} · ${esc(h.target_type)}</small><small>${esc(h.details_json||'{}')}</small></span></div>`).join(''):'<p class="muted">Nenhuma alteração registrada.</p>'}</div>`:''}</article>`;}).join('');
  const editing=roles.find(r=>r.id===state.editRoleId)||null;
  const editForm=editing?`<div class="panel"><div class="panel-head"><h2>Editar cargo: ${esc(editing.name)}</h2><button class="btn ghost small" type="button" data-role-edit-cancel>Fechar</button></div><form id="central-role-edit-form" class="form-grid"><input type="hidden" name="id" value="${esc(editing.id)}">${field('Nome','name','text',editing.name,'required maxlength="80"')}${selectField('Categoria','category',[{value:'hierarchical',label:'Hierárquico'},{value:'functional',label:'Funcional'}],editing.category)}${selectField('Modalidade','mode_scope',[{value:'both',label:'Cena e Card'},{value:'scene',label:'Somente Cena'},{value:'card',label:'Somente Card'}],editing.mode_scope)}${field('Organização padrão','organization_key','text',editing.organization_key)}${field('Ordem hierárquica','hierarchy_order','number',String(editing.hierarchy_order))}${field('Seção financeira','display_section','text',editing.display_section)}${field('Salário diário (CR)','daily_salary','number',String(editing.daily_salary||0))}<label class="inline"><input type="checkbox" name="stack_salary" ${editing.stack_salary?'checked':''}> Remuneração adicional acumulável</label>${textarea('Descrição','description',editing.description)}<label class="inline"><input type="checkbox" name="active" ${editing.active?'checked':''}> Cargo ativo</label><div class="full"><button class="btn primary">Salvar alterações</button></div></form></div>`:'';
  return `${pageHeader('ADMINISTRAÇÃO','Cargos e permissões','Os cargos pertencem às contas de usuário. O HAREX BANK apenas consulta os vínculos para remuneração; ele não é o cadastro de cargos.')}
    ${editForm?`<div class="notice blue">Este cargo foi reservado para sua edição. A reserva é renovada automaticamente enquanto esta aba estiver ativa.</div>`:''}${editForm}
    <div class="panel"><div class="panel-head"><div><span class="eyebrow">NOVO CARGO</span><h2>Cadastro central</h2></div></div><form id="central-role-form" class="form-grid"><label>Nome<input name="name" required maxlength="80"></label><label>Categoria<select name="category"><option value="hierarchical">Hierárquico</option><option value="functional">Funcional</option></select></label><label>Modalidade<select name="mode_scope"><option value="both">Cena e Card</option><option value="scene">Somente Cena</option><option value="card">Somente Card</option></select></label><label>Organização<input name="organization_key" value="shared" maxlength="80"></label><label>Ordem hierárquica<input name="hierarchy_order" type="number" min="0" value="999"></label><label>Seção de apresentação<input name="display_section" value="Membros" maxlength="80"></label><label>Salário diário em CR (somente hierárquicos)<input name="daily_salary" type="number" min="0" value="0"></label><label class="inline"><input type="checkbox" name="stack_salary"> Remuneração adicional acumulável</label><div class="full">${textarea('Descrição','description','','maxlength="1000"')}</div><div class="full"><button class="btn primary" type="submit">Criar cargo</button></div></form></div>
    <div class="panel"><div class="panel-head"><div><span class="eyebrow">VÍNCULOS</span><h2>Atribuir cargo a uma conta</h2></div></div><form id="central-role-assignment-form" class="form-grid"><label>Conta<select name="user_id" required>${players.map(p=>`<option value="${esc(p.id)}">${esc(p.display_name)} (@${esc(p.username)})</option>`).join('')}</select></label><label>Cargo<select name="role_id" required>${roles.filter(r=>r.active).map(r=>`<option value="${esc(r.id)}">${esc(r.name)} · ${esc(r.mode_scope)}</option>`).join('')}</select></label><label>Vínculo da modalidade<select name="mode"><option value="shared">Compartilhado</option><option value="scene">Cena</option><option value="card">Card</option></select></label><label>Organização<input name="organization_key" value="shared" maxlength="80"></label><div class="full"><button class="btn primary" type="submit">Vincular à conta</button></div></form></div>
    <div class="panel" style="margin-top:15px"><div class="panel-head"><div><span class="eyebrow">REMUNERAÇÃO POR TAREFA</span><h2>Recompensas de produção</h2></div></div><div class="grid two">${taskRewards.map(r=>`<form class="task-reward-form panel" data-task-reward="${esc(r.task_key)}"><strong>${esc(r.label)}</strong>${field('Pagamento em CR','amount','number',String(r.amount||0),'min="0"')}<label class="inline"><input type="checkbox" name="active" ${r.active?'checked':''}> Ativo</label><button class="btn secondary small">Salvar recompensa</button></form>`).join('')}</div><p class="hint">Valores começam em zero para não inventar remuneração. O Mestre define os pagamentos antes de liberar entregas remuneradas.</p></div>
    <div class="role-admin-grid">${roleCards||empty('Nenhum cargo cadastrado.')}</div>
    <div class="notice blue">O acesso administrativo pode pertencer a até três Mestres ativos. Cargos hierárquicos e funcionais não concedem acesso administrativo automaticamente. Permissões ainda não implementadas nos módulos não são ativadas apenas por aparecerem nesta lista.</div>`;
}

async function pageAudit() {
  if(state.user.role!=='master') return empty('Acesso exclusivo do Mestre.');
  const [d,changesData]=await Promise.all([api('/api/admin/audit'),api('/api/admin/change-sets')]);
  const changes=changesData.changes||[];
  return `${pageHeader('ADMINISTRAÇÃO','Auditoria','Histórico compartilhado das ações dos Mestres, com reversão protegida para alterações compatíveis.')}
    <section class="panel"><div class="panel-head"><div><span class="eyebrow">REVERSÃO SEGURA</span><h2>Alterações reversíveis</h2></div><span class="badge">${changes.filter(c=>c.reversible&&c.status==='applied').length} disponíveis</span></div><p class="hint">A reversão compara o estado atual com o snapshot original. Se outro Mestre já tiver alterado o mesmo registro, a operação é bloqueada para não apagar trabalho mais recente. Nesta versão, a reversão automática cobre edição de cargos, permissões e metadados/geometria dos mapas; outras camadas e dados de mundo não são revertidos genericamente.</p><div class="list">${changes.length?changes.map(c=>`<div class="role-assignment-row"><span><strong>${esc(c.action.replaceAll('_',' '))} · ${esc(c.target_type)} / ${esc(c.target_id.slice(0,16))}</strong><small>${fmtDate(c.created_at)} · ${esc(c.actor||'Sistema')} · ${c.status==='reverted'?'Revertida':c.status==='conflict'?'Conflito':'Aplicada'}</small></span>${c.reversible&&c.status==='applied'?`<button class="btn secondary small" type="button" data-admin-revert="${esc(c.id)}" data-target-type="${esc(c.target_type)}" data-target-id="${esc(c.target_id)}">Reverter</button>`:'<span class="badge">'+(c.status==='reverted'?'Revertida':'Não reversível')+'</span>'}</div>`).join(''):'<p class="muted">Nenhuma alteração reversível registrada.</p>'}</div></section>
    <section class="panel"><div class="panel-head"><h2>Histórico completo</h2><span class="badge">${d.logs.length} registros recentes</span></div><div class="table-wrap"><table class="table"><thead><tr><th>Data</th><th>Responsável</th><th>Ação</th><th>Alvo</th><th>Detalhes</th></tr></thead><tbody>${d.logs.map(l=>`<tr><td>${fmtDate(l.created_at)}</td><td>${esc(l.actor||'Sistema')}</td><td>${esc(l.action)}</td><td>${esc(l.target_type)} / ${esc(l.target_id.slice(0,12))}</td><td><code>${esc(l.details_json)}</code></td></tr>`).join('')}</tbody></table></div></section>`;
}

async function pageProfile() {
  const p=state.profile?.user||{};
  const accountRolesResult=await api(`/api/my-roles?mode=${state.mode}`);
  const accountRoles=accountRolesResult.roles||[];
  const scene=state.profile?.sceneCharacter;
  const card=state.profile?.activeCard;
  const cover=p.cover_url?`<img src="${esc(p.cover_url)}" alt="Capa do perfil" loading="lazy">`:'';
  const avatar=p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="Foto de perfil" loading="lazy">`:esc(initials(p.display_name||p.username));
  return `${pageHeader('CONTA','Meu perfil','Gerencie sua identidade visual, seus dados pessoais e as informações de contato.')}
    <div class="account-profile-banner">${cover}<div class="account-profile-banner-shade"></div><div class="account-profile-identity"><div class="account-avatar-large">${avatar}</div><div><span class="badge ${p.role==='master'?'gold':'green'}">${p.role==='master'?'MESTRE · JOGADOR':'JOGADOR'}</span><h2>${esc(p.display_name||'Jogador')}</h2><p>@${esc(p.username||'')} · Membro desde ${fmtDate(p.created_at)}</p></div></div></div>
    <div class="grid two profile-characters"><div class="panel"><span class="eyebrow">MODO CENA</span><h3>${esc(scene?.name||'Personagem não criado')}</h3><p class="hint">${scene?`${esc(scene.race||'Raça não definida')} • ${esc(scene.character_class||'Classe não definida')}`:'Seu personagem criado por você aparecerá aqui.'}</p></div><div class="panel"><span class="eyebrow">MODO CARD</span><h3>${esc(card?.player_card_name||card?.name||'Nenhum card ativo')}</h3><p class="hint">${card?esc(card.franchise||'Personagem da ficção'):'Seu card ativo aparecerá aqui.'}</p></div></div>
    <section class="panel" style="margin-top:15px"><div class="panel-head"><div><span class="eyebrow">VÍNCULOS DA CONTA</span><h2>Seus cargos · ${mode==='scene'?'Cena':'Card'}</h2></div><span class="badge">${accountRoles.length} cargo(s)</span></div>${accountRoles.length?`<div class="role-admin-meta">${accountRoles.map(r=>`<span><strong>${esc(r.name)}</strong> · ${esc(r.category==='functional'?'Funcional':'Hierárquico')} · ${esc(r.mode==='shared'?'Compartilhado':r.mode==='scene'?'Cena':'Card')}${r.organization_key&&r.organization_key!=='shared'?` · ${esc(r.organization_key)}`:''}</span>`).join('')}</div>`:'<p class="hint">Nenhum cargo vinculado a esta conta nesta modalidade.</p>'}<p class="hint">Os cargos ficam vinculados à sua conta de usuário, independentemente do HAREX BANK.</p></section>
    <div class="panel"><div class="panel-head"><h2>Dados da conta e contato</h2><span class="badge">Conta pessoal</span></div><form id="profile-form" class="form-grid" enctype="multipart/form-data">${imageUploadField('Foto de perfil','account_avatar','account-avatar',p.avatar_url||'','avatar_url')}${imageUploadField('Foto de capa','account_cover','account-cover',p.cover_url||'','cover_url')}${field('Nome de usuário (pode alterar)','username','text',p.username||'','required minlength="3" maxlength="40" autocomplete="username"')}${field('Nome de exibição','display_name','text',p.display_name||'')}${field('WhatsApp com DDI','whatsapp','tel',p.whatsapp||'','placeholder="Ex.: +55 11 99999-9999"')}<label class="inline" style="font-size:12px;color:#c1cadd;margin:10px 0"><input type="checkbox" name="whatsapp_visible" ${p.whatsapp_visible?'checked':''}> Permitir que outros jogadores vejam meu WhatsApp</label><p class="hint full">O nome de usuário deve ser único. O número é armazenado criptografado e só será compartilhado no diretório quando você autorizar.</p><div class="full"><button class="btn primary">Salvar perfil</button></div></form></div>`;
}

function syncSidebarToggleState(){
  const layout=$('#app-layout');
  if(!layout) return;
  const collapsed=layout.classList.contains('sidebar-collapsed');
  const hidden=layout.classList.contains('sidebar-hidden');
  const title=(collapsed||hidden)?'Expandir barra lateral':'Minimizar barra lateral';
  const headerButton=$('#menu-toggle');
  if(headerButton){
    headerButton.title=title;
    headerButton.setAttribute('aria-label',title);
    headerButton.innerHTML=icon((collapsed||hidden)?'panel':'menu',21);
  }
  const railButton=$('#sidebar-collapse');
  if(railButton){
    const railTitle=collapsed?'Expandir menu':'Minimizar menu';
    railButton.title=railTitle;
    railButton.setAttribute('aria-label',railTitle);
    railButton.innerHTML=icon(collapsed?'panel':'collapse',17);
  }
}

// Delegated interaction handlers keep the app lightweight and avoid inline script injection.

document.addEventListener('click', async event => {
  const editCardSheet=event.target.closest('[data-edit-card-sheet]');if(editCardSheet){state.cardSkillSheetEditId=editCardSheet.dataset.editCardSheet;state.showCardSkillSheetForm=true;loadPage();return;}
  const archiveCardSheet=event.target.closest('[data-archive-card-sheet]');if(archiveCardSheet){if(confirm('Arquivar esta ficha? Ela deixará de aparecer para novos pedidos, mas os vínculos existentes serão preservados.')){try{await api(`/api/admin/card-skill-sheets/${encodeURIComponent(archiveCardSheet.dataset.archiveCardSheet)}`,{method:'DELETE'});toast('Ficha arquivada.');loadPage();}catch(e){toast(e.message,true);}}return;}
  if(event.target.closest('[data-add-scene-attribute]')){const list=$('#scene-attributes-list');if(list){const row=document.createElement('div');row.className='scene-attribute-row form-grid';row.innerHTML=`<label>Atributo<select name="attribute"><option>ATK</option><option>DEF</option><option>HP</option><option>VG</option><option>EN</option></select></label><label>Valor / efeito<input name="value"></label><label>Condição<input name="condition"></label><label>Custo<input name="cost"></label><button type="button" class="btn ghost small" data-remove-scene-attribute>Remover</button>`;list.append(row);}return;}
  if(event.target.closest('[data-remove-scene-attribute]')){const list=$('#scene-attributes-list');event.target.closest('.scene-attribute-row')?.remove();if(list&&!list.children.length)event.target.closest('form')?.querySelector('[data-add-scene-attribute]')?.click();return;}
  if(event.target.closest('[data-add-scene-observation]')){const list=$('#scene-observations-list');if(list){const row=document.createElement('div');row.className='scene-observation-row inline';row.innerHTML=`<textarea name="observation" rows="2" placeholder="Escreva a observação"></textarea><button type="button" class="btn ghost small" data-remove-scene-observation>Remover</button>`;list.append(row);}return;}
  if(event.target.closest('[data-remove-scene-observation]')){const row=event.target.closest('.scene-observation-row');const list=$('#scene-observations-list');row?.remove();if(list&&!list.children.length)event.target.closest('form')?.querySelector('[data-add-scene-observation]')?.click();return;}
  const newSceneSheet=event.target.closest('[data-new-scene-sheet]');if(newSceneSheet){state.sceneSheetEditId='';state.showSceneSheetForm=true;loadPage();return;}
  const closeSceneSheet=event.target.closest('[data-close-scene-sheet]');if(closeSceneSheet){state.showSceneSheetForm=false;state.sceneSheetEditId='';loadPage();return;}
  const editSceneSheet=event.target.closest('[data-edit-scene-sheet]');if(editSceneSheet){state.sceneSheetEditId=editSceneSheet.dataset.editSceneSheet;state.showSceneSheetForm=true;loadPage();return;}
  const archiveSceneSheet=event.target.closest('[data-archive-scene-sheet]');if(archiveSceneSheet){if(confirm('Despublicar esta ficha?')){try{await api(`/api/admin/scene-skill-sheets/${encodeURIComponent(archiveSceneSheet.dataset.archiveSceneSheet)}`,{method:'DELETE'});toast('Ficha despublicada; o histórico foi preservado.');loadPage();}catch(e){toast(e.message,true);}}return;}
  const requestAccess=event.target.closest('[data-request-access]');if(requestAccess){try{await api(`/api/card-skill-sheet-requests/${encodeURIComponent(requestAccess.dataset.requestAccess)}/access`,{method:'POST',body:{}});toast('Solicitação de acesso enviada ao Ficheiro.');loadPage();}catch(e){toast(e.message,true);}return;}
  const grantAccess=event.target.closest('[data-grant-sheet-access]');if(grantAccess){try{await api(`/api/admin/card-skill-sheet-access/${encodeURIComponent(grantAccess.dataset.grantSheetAccess)}/grant`,{method:'POST',body:{}});toast('Acesso liberado até o fim do dia.');loadPage();}catch(e){toast(e.message,true);}return;}
  const denyAccess=event.target.closest('[data-deny-sheet-access]');if(denyAccess){try{await api(`/api/admin/card-skill-sheet-access/${encodeURIComponent(denyAccess.dataset.denySheetAccess)}/deny`,{method:'POST',body:{}});toast('Solicitação negada.');loadPage();}catch(e){toast(e.message,true);}return;}
  const rejectSheet=event.target.closest('[data-reject-sheet-request]');if(rejectSheet){try{await api(`/api/admin/card-skill-sheet-requests/${encodeURIComponent(rejectSheet.dataset.rejectSheetRequest)}`,{method:'PATCH',body:{status:'rejected'}});toast('Pedido recusado.');loadPage();}catch(e){toast(e.message,true);}return;}
  const gedoAccept=event.target.closest('[data-gedo-accept]');if(gedoAccept){try{await api(`/api/admin/card-gedo-orders/${encodeURIComponent(gedoAccept.dataset.gedoAccept)}/accept`,{method:'POST',body:{}});toast('Pedido assumido por você.');loadPage();}catch(e){toast(e.message,true);}return;}
  const roleHistory=event.target.closest('[data-role-history]');if(roleHistory){try{const data=await api(`/api/admin/roles/${encodeURIComponent(roleHistory.dataset.roleHistory)}/history`);state.roleHistory=data.history||[];state.roleHistoryRoleId=roleHistory.dataset.roleHistory;loadPage();}catch(e){toast(e.message,true);}return;}
  const roleEdit=event.target.closest('[data-role-edit]');if(roleEdit){try{const result=await api('/api/admin/edit-locks',{method:'POST',body:{target_type:'role',target_id:roleEdit.dataset.roleEdit}});state.roleEditLockId=result.lock?.id||'';trackAdminLock(result.lock);state.editRoleId=roleEdit.dataset.roleEdit;loadPage();}catch(e){toast(e.message,true);}return;}
  if(event.target.closest('[data-role-edit-cancel]')){try{if(state.roleEditLockId){await api(`/api/admin/edit-locks/${encodeURIComponent(state.roleEditLockId)}`,{method:'DELETE'});untrackAdminLock(state.roleEditLockId);}}catch{}state.roleEditLockId='';state.editRoleId='';loadPage();return;}
  const platformAdminRemove=event.target.closest('[data-platform-admin-remove]');if(platformAdminRemove){if(!confirm('Remover o acesso administrativo desta conta? A conta continuará existindo como jogador.'))return;try{await api(`/api/admin/platform-admins/${encodeURIComponent(platformAdminRemove.dataset.platformAdminRemove)}`,{method:'DELETE'});toast('Acesso de Mestre removido.');loadPage();}catch(e){toast(e.message,true);}return;}
  const platformAdminToggle=event.target.closest('[data-platform-admin-toggle]');if(platformAdminToggle){const next=platformAdminToggle.dataset.nextStatus;try{await api(`/api/admin/platform-admins/${encodeURIComponent(platformAdminToggle.dataset.platformAdminToggle)}`,{method:'PATCH',body:{status:next}});toast(next==='active'?'Acesso de Mestre reativado.':'Acesso de Mestre suspenso.');loadPage();}catch(e){toast(e.message,true);}return;}
  const adminLockRelease=event.target.closest('[data-admin-lock-release]');if(adminLockRelease){try{await api(`/api/admin/edit-locks/${encodeURIComponent(adminLockRelease.dataset.adminLockRelease)}`,{method:'DELETE'});untrackAdminLock(adminLockRelease.dataset.adminLockRelease);toast('Reserva de edição liberada.');loadPage();}catch(e){toast(e.message,true);}return;}
  const adminRevert=event.target.closest('[data-admin-revert]');if(adminRevert){if(!confirm('Reverter esta alteração? A operação só será concluída se o registro ainda estiver exatamente no estado salvo pelo snapshot.'))return;let lockId='';try{const lock=await api('/api/admin/edit-locks',{method:'POST',body:{target_type:adminRevert.dataset.targetType,target_id:adminRevert.dataset.targetId}});lockId=lock.lock?.id||'';trackAdminLock(lock.lock);await api(`/api/admin/change-sets/${encodeURIComponent(adminRevert.dataset.adminRevert)}/revert`,{method:'POST',body:{}});toast('Alteração revertida e registrada na auditoria.');loadPage();}catch(e){toast(e.message,true);}finally{if(lockId){try{await api(`/api/admin/edit-locks/${encodeURIComponent(lockId)}`,{method:'DELETE'});}catch{}untrackAdminLock(lockId);}}return;}
  const teamRemove=event.target.closest('[data-team-remove-member]');if(teamRemove){const [teamId,userId]=teamRemove.dataset.teamRemoveMember.split('|');try{await api(`/api/admin/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(userId)}`,{method:'DELETE'});toast('Membro removido da equipe.');loadPage();}catch(e){toast(e.message,true);}return;}
  const unassign=event.target.closest('[data-role-unassign]');if(unassign){try{await api(`/api/admin/role-assignments/${encodeURIComponent(unassign.dataset.roleUnassign)}`,{method:'DELETE'});toast('Vínculo removido da conta.');loadPage();}catch(e){toast(e.message,true);}return;}
  const roleDelete=event.target.closest('[data-role-delete]');if(roleDelete){if(!confirm('Excluir este cargo?'))return;try{await api(`/api/admin/roles/${encodeURIComponent(roleDelete.dataset.roleDelete)}`,{method:'DELETE'});toast('Cargo excluído.');loadPage();}catch(e){toast(e.message,true);}return;}

  const ruleCategory=event.target.closest('[data-rule-category]');if(ruleCategory){state.ruleCategoryFocus=ruleCategory.dataset.ruleCategory;state.ruleFocus=null;state.ruleEditId=null;state.ruleCategoryEditId=null;loadPage();return;}
  const ruleOpen=event.target.closest('[data-rule-open]');if(ruleOpen){state.ruleFocus=ruleOpen.dataset.ruleOpen;state.ruleEditId=null;loadPage();return;}
  const ruleBack=event.target.closest('[data-rule-back]');if(ruleBack){state.ruleCategoryFocus=null;state.ruleFocus=null;state.ruleEditId=null;loadPage();return;}
  const ruleBackCategory=event.target.closest('[data-rule-back-category]');if(ruleBackCategory){state.ruleCategoryFocus=ruleBackCategory.dataset.ruleBackCategory||null;state.ruleFocus=null;state.ruleEditId=null;loadPage();return;}
  if(event.target.closest('[data-rule-new-category]')){state.ruleCategoryEditId='new';state.ruleEditId=null;loadPage();return;}
  if(event.target.closest('[data-rule-new-page]')){state.ruleEditId='new';state.ruleCategoryEditId=null;loadPage();return;}
  const ruleEdit=event.target.closest('[data-rule-edit]');if(ruleEdit){state.ruleEditId=ruleEdit.dataset.ruleEdit;state.ruleCategoryEditId=null;loadPage();return;}
  const ruleCategoryEdit=event.target.closest('[data-rule-category-edit]');if(ruleCategoryEdit){state.ruleCategoryEditId=ruleCategoryEdit.dataset.ruleCategoryEdit;state.ruleEditId=null;loadPage();return;}
  if(event.target.closest('[data-rule-editor-cancel]')){state.ruleEditId=null;state.ruleCategoryEditId=null;loadPage();return;}
  const ruleDelete=event.target.closest('[data-rule-delete]');if(ruleDelete){if(!confirm('Excluir esta explicação permanentemente?'))return;try{await api(`/api/admin/rules/${encodeURIComponent(ruleDelete.dataset.ruleDelete)}`,{method:'DELETE'});state.ruleFocus=null;toast('Explicação excluída.');loadPage();}catch(e){toast(e.message,true);}return;}
  const ruleCategoryDelete=event.target.closest('[data-rule-category-delete]');if(ruleCategoryDelete){if(!confirm('Excluir esta categoria? Ela precisa estar vazia.'))return;try{await api(`/api/admin/rules/categories/${encodeURIComponent(ruleCategoryDelete.dataset.ruleCategoryDelete)}`,{method:'DELETE'});toast('Categoria excluída.');loadPage();}catch(e){toast(e.message,true);}return;}
  const markerPickButton=event.target.closest('[data-world-marker-pick]');
  if(markerPickButton){
    const svg=$('#world-map-svg'),canvas=$('#world-map-canvas');
    if(!svg&&!canvas){toast('O mapa ainda não está disponível para selecionar a posição.',true);return;}
    state.worldMarkerPicking=true;(svg||canvas).classList.add('is-picking');
    toast('Clique no ponto desejado dentro do mapa para posicionar o marcador.');(canvas||svg).scrollIntoView({behavior:'smooth',block:'center'});return;
  }
  const mapPickSvg=event.target.closest('#world-map-svg');
  if(state.worldMarkerPicking&&mapPickSvg){
    try{
      const point=mapPickSvg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;
      const local=point.matrixTransform(mapPickSvg.getScreenCTM().inverse());
      const x=Math.max(0,Math.min(1,local.x/1000)),y=Math.max(0,Math.min(1,local.y/560));
      const form=$('#world-marker-form');
      if(form){form.elements.x.value=x.toFixed(4);form.elements.y.value=y.toFixed(4);form.elements.position_set.value='1';}
      const label=$('#world-marker-position-label');if(label)label.textContent=`Posição selecionada: ${Math.round(x*100)}%, ${Math.round(y*100)}%.`;
      state.worldMarkerPicking=false;mapPickSvg.classList.remove('is-picking');
      toast('Posição do marcador selecionada.');form?.scrollIntoView({behavior:'smooth',block:'center'});
    }catch(e){state.worldMarkerPicking=false;mapPickSvg.classList.remove('is-picking');toast('Não foi possível ler essa posição no mapa.',true);}
    return;
  }
  const randomizeWorldSeed=event.target.closest('[data-world-seed-randomize]');
  if(randomizeWorldSeed){
    const input=randomizeWorldSeed.closest('form')?.elements.seed;
    if(input){worldPreparedGeneration=null;input.value=`HV-${crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase()}`;input.dispatchEvent(new Event('input',{bubbles:true}));}
    const preview=$('#world-generator-preview');if(preview)preview.innerHTML='<div class="world-preview-empty"><span>✦</span><strong>Nova semente definida</strong><small>Gere uma prévia para visualizar este novo mundo.</small></div>';
    return;
  }
  const worldPreviewButton=event.target.closest('[data-world-generator-preview]');
  if(worldPreviewButton){
    const form=worldPreviewButton.closest('section')?.querySelector('#world-generator-form');
    const target=$('#world-generator-preview');
    if(!form||!target)return;
    const payload=Object.fromEntries(new FormData(form).entries());
    worldPreviewButton.disabled=true;worldPreviewButton.textContent='Gerando prévia...';
    try{
      payload.module_seed_revisions=JSON.parse(target.dataset.moduleSeedRevisions||'{}');
      const preparedGeneration=await worldGeneratorEnsurePrepared(payload,target);
      if(target)target.innerHTML=worldGeneratorProgressMarkup({stage:8,percent:97,phase:'server',label:'Validando e registrando a prévia no servidor'});
      const result=await api('/api/world/generator/preview',{method:'POST',body:{...payload,preview_id:target.dataset.previewId||'',precomputedGeneration:preparedGeneration}});
      const preview=result.preview;
      if(form.elements.seed)form.elements.seed.value=preview.seed;
      target.dataset.previewId=result.preview_id;
      target.dataset.moduleSeedRevisions=JSON.stringify(result.module_seed_revisions||payload.module_seed_revisions||{});
      target.dataset.previewKey=worldGeneratorPreparedKey(payload);
      worldExplorerController?.destroy?.();worldExplorerController=null;
      target.innerHTML=worldGeneratorPreviewMarkup(preview,result.preview_id,result.module_seed_revisions);
      initWorldMapExplorer(target);
    }catch(e){target.dataset.previewId='';target.dataset.previewKey='';toast(e.message,true);target.innerHTML=`<div class="notice">${esc(e.message)} Gere uma nova prévia para continuar.</div>`;}
    finally{worldPreviewButton.disabled=false;worldPreviewButton.innerHTML=`${icon('eye',16)} Gerar prévia`;}
    return;
  }
  const regenerateWorldModule=event.target.closest('[data-world-module-regenerate]');
  if(regenerateWorldModule){
    const target=$('#world-generator-preview'),form=$('#world-generator-form'),select=target?.querySelector('[data-world-module-select]');
    if(!target?.dataset.previewId||!form||!select)return;
    const selected=select.value,revisions=JSON.parse(target.dataset.moduleSeedRevisions||'{}');
    const dependencies={geology:[],hydrology:['geology','climate'],climate:['geology'],continents:['geology'],territories:['continents'],geographic_regions:['territories'],biomes:['climate','geology'],settlements:['territories','climate','biomes'],peoples:['territories','biomes'],civilizations:['territories'],ecology:['biomes','climate'],cultures:['civilizations','peoples'],discoveries:['civilizations','ecology'],special_regions:['continents','biomes','climate','peoples','cultures']};
    const affected=new Set([selected]);let changed=true;
    while(changed){changed=false;for(const [module,requires] of Object.entries(dependencies)){if(!affected.has(module)&&requires.some(dep=>affected.has(dep))){affected.add(module);changed=true;}}}
    for(const module of affected)revisions[module]=Math.min(9999,Number(revisions[module]||0)+1);
    const payload=Object.fromEntries(new FormData(form).entries());payload.module_seed_revisions=revisions;
    regenerateWorldModule.disabled=true;regenerateWorldModule.textContent='Regenerando dependências...';
    try{
      worldPreparedGeneration=null;
      const preparedGeneration=await worldGeneratorEnsurePrepared(payload,target);
      target.innerHTML=worldGeneratorProgressMarkup({stage:8,percent:97,phase:'server',label:'Validando nova versão dos módulos'});
      const result=await api('/api/world/generator/preview',{method:'POST',body:{...payload,preview_id:target.dataset.previewId,precomputedGeneration:preparedGeneration}});
      target.dataset.previewId=result.preview_id;target.dataset.moduleSeedRevisions=JSON.stringify(result.module_seed_revisions||revisions);target.dataset.previewKey=worldGeneratorPreparedKey(payload);
      worldExplorerController?.destroy?.();worldExplorerController=null;
      target.innerHTML=worldGeneratorPreviewMarkup(result.preview,result.preview_id,result.module_seed_revisions);
      initWorldMapExplorer(target);
      toast('Módulo e dependências regenerados. A seed principal foi preservada.');
    }catch(error){target.dataset.previewId='';target.dataset.previewKey='';toast(error.message,true);target.innerHTML=`<div class="notice">${esc(error.message)} Gere uma nova prévia para continuar.</div>`;}
    finally{regenerateWorldModule.disabled=false;regenerateWorldModule.textContent='↻ Regenerar módulo';}
    return;
  }
  const discardWorldPreview=event.target.closest('[data-world-preview-discard]');
  if(discardWorldPreview){
    const target=$('#world-generator-preview'),previewId=target?.dataset.previewId;
    if(!previewId)return;
    discardWorldPreview.disabled=true;
    try{
      await api('/api/world/generator/preview/'+encodeURIComponent(previewId),{method:'DELETE'});
      target.dataset.previewId='';target.dataset.previewKey='';target.dataset.moduleSeedRevisions='{}';worldPreparedGeneration=null;
      worldExplorerController?.destroy?.();worldExplorerController=null;
      target.innerHTML='<div class="world-preview-empty"><span>✦</span><strong>Prévia descartada</strong><small>Gere uma nova prévia quando quiser continuar.</small></div>';
      toast('Prévia descartada. Nenhum mundo foi criado.');
    }catch(error){toast(error.message,true);discardWorldPreview.disabled=false;}
    return;
  }
  const zoomButton=event.target.closest('[data-world-zoom]');
  if(zoomButton){
    const action=zoomButton.dataset.worldZoom;
    if(worldExplorerController){worldExplorerController.zoomBy(action);return;}
    state.worldZoom=action==='reset'?1:Math.max(1,Math.min(12,(Number(state.worldZoom)||1)*(action==='in'?1.5:1/1.5)));
    const svg=$('#world-map-svg');if(svg){const z=state.worldZoom,w=1000/z,h=560/z;svg.setAttribute('viewBox',`${(1000-w)/2} ${(560-h)/2} ${w} ${h}`);}
    const label=$('#world-zoom-label');if(label)label.textContent=`${Math.round(state.worldZoom*100)}%`;return;
  }
  const worldMapDelete=event.target.closest('[data-world-map-delete]');
  if(worldMapDelete){
    const mapId=worldMapDelete.dataset.worldMapDelete,mapName=worldMapDelete.dataset.worldMapDeleteName||'este mapa';
    const confirmation=prompt(`A exclusão é permanente e inclui todas as subdivisões e dados vinculados. O histórico administrativo será preservado.\n\nPara confirmar, digite: EXCLUIR ${mapName}`);
    if(confirmation!==`EXCLUIR ${mapName}`)return;
    worldMapDelete.disabled=true;
    try{
      const result=await api(`/api/world/maps/${encodeURIComponent(mapId)}`,{method:'DELETE'});
      worldExplorerController?.destroy?.();worldExplorerController=null;
      state.selectedWorldMapId='';state.worldZoom=1;state.worldMarkerPicking=false;
      toast(`${result.deletedCount||1} mapa(s) e suas subdivisões foram excluídos. O registro de auditoria foi preservado.`);
      loadPage();
    }catch(e){worldMapDelete.disabled=false;toast(e.message,true);}
    return;
  }
  const worldSelect=event.target.closest('[data-world-select]');if(worldSelect){worldExplorerController?.destroy?.();worldExplorerController=null;state.selectedWorldMapId=worldSelect.dataset.worldSelect;state.worldZoom=1;state.worldMarkerPicking=false;loadPage();return;}
  const biomeGenerate=event.target.closest('[data-world-biome-generate]');if(biomeGenerate){const mapId=biomeGenerate.dataset.worldBiomeGenerate;const mix=$('#world-biome-mix')?.value||'varied';if(!confirm('Gerar biomas automaticamente para os territórios que ainda não possuem biomas? Os biomas já cadastrados serão preservados.'))return;biomeGenerate.disabled=true;try{const result=await api('/api/world/biomes/generate',{method:'POST',body:{map_id:mapId,biome_mix:mix}});toast(`${result.created} biomas gerados. ${result.skipped} território(s) preservado(s) ou ignorado(s).`);loadPage();}catch(e){biomeGenerate.disabled=false;toast(e.message,true);}return;}
  const biomeDelete=event.target.closest('[data-world-biome-delete]');if(biomeDelete){if(!confirm('Remover este bioma? A região territorial continuará existindo.'))return;try{await api(`/api/world/biomes/${encodeURIComponent(biomeDelete.dataset.worldBiomeDelete)}`,{method:'DELETE'});toast('Bioma removido.');loadPage();}catch(e){toast(e.message,true);}return;}
  const loreGenerate=event.target.closest('[data-world-lore-generate]');if(loreGenerate){const mapId=loreGenerate.dataset.worldLoreGenerate;if(!confirm('Gerar distribuição de povos, civilizações, assentamentos, criaturas e descobertas para os territórios ainda vazios? O conteúdo já existente será preservado.'))return;loreGenerate.disabled=true;try{const r=await api('/api/world/lore/generate',{method:'POST',body:{map_id:mapId}});toast(`Conteúdo criado em ${r.generated} território(s): ${r.summary.populationGroups||0} grupos populacionais, ${r.summary.civilizations} civilizações, ${r.summary.settlements} assentamentos, ${r.summary.entities} entidades e ${r.summary.discoveries} descobertas.`);loadPage();}catch(e){loreGenerate.disabled=false;toast(e.message,true);}return;}
  const entityAdvance=event.target.closest('[data-world-entity-advance]');if(entityAdvance){const id=entityAdvance.dataset.worldEntityAdvance;if(!confirm('Avançar a entidade para a próxima etapa do ciclo de vida? Esta alteração será registrada no histórico.'))return;entityAdvance.disabled=true;try{const result=await api(`/api/world/entities/${encodeURIComponent(id)}/advance-cycle`,{method:'POST',body:{}});toast(`Ciclo atualizado: ${result.cycle_state}${result.egg_available?' · ovo em fase de postura/proteção':''}.`);loadPage();}catch(e){entityAdvance.disabled=false;toast(e.message,true);}return;}
  const economyGenerate=event.target.closest('[data-world-economy-generate]');if(economyGenerate){if(!confirm('Gerar indicadores econômicos e estoques iniciais a partir dos territórios e biomas? Dados e estoques já existentes serão preservados.'))return;economyGenerate.disabled=true;try{const r=await api('/api/world/economy/generate',{method:'POST',body:{map_id:economyGenerate.dataset.worldEconomyGenerate}});toast(`Economia preparada: ${r.createdEconomies} perfil(is) e ${r.createdResources} recurso(s) novo(s).`);loadPage();}catch(e){economyGenerate.disabled=false;toast(e.message,true);}return;}
  const biomendStart=event.target.closest('[data-world-biomend-start]');if(biomendStart){biomendStart.disabled=true;try{const r=await api('/api/world/biomend/start',{method:'POST',body:{map_id:biomendStart.dataset.worldBiomendStart}});if(r.job?.status!=='completed'){const step=await api('/api/world/biomend/'+encodeURIComponent(r.job.id)+'/step',{method:'POST',body:{}});toast(step.completed?'BioMend concluiu o diagnóstico.':'BioMend analisou '+(step.processed||0)+' de '+(step.total||r.job.total)+' biomas. Você pode retomar o próximo lote.');}else toast('Não há biomas cadastrados para analisar.');loadPage();}catch(e){biomendStart.disabled=false;toast(e.message,true);}return;}
  const biomendStep=event.target.closest('[data-world-biomend-step]');if(biomendStep){biomendStep.disabled=true;try{const step=await api('/api/world/biomend/'+encodeURIComponent(biomendStep.dataset.worldBiomendStep)+'/step',{method:'POST',body:{}});toast(step.completed?'BioMend concluiu o diagnóstico.':'Lote BioMend concluído: '+step.processed+' de '+step.total+' biomas.');loadPage();}catch(e){biomendStep.disabled=false;toast(e.message,true);}return;}
  const biomendAction=event.target.closest('[data-world-biomend-action]');if(biomendAction){const action=biomendAction.dataset.worldBiomendAction;if(action==='apply'&&!confirm('Aprovar esta recuperação? O BioMend ajustará a fertilidade do bioma conforme a proposta e registrará a alteração nas notas do Mestre.'))return;biomendAction.disabled=true;try{await api('/api/world/biomend/findings/'+encodeURIComponent(biomendAction.dataset.findingId)+'/'+action,{method:'POST',body:{}});toast(action==='apply'?'Recuperação BioMend aprovada e aplicada.':'Recomendação BioMend dispensada.');loadPage();}catch(e){biomendAction.disabled=false;toast(e.message,true);}return;}
  const ecologyGenerate=event.target.closest('[data-world-ecology-generate]');if(ecologyGenerate){if(!confirm('Gerar perfis ecológicos e espécies da fauna a partir dos biomas? Conteúdo já existente será preservado.'))return;ecologyGenerate.disabled=true;try{const r=await api('/api/world/ecology/generate',{method:'POST',body:{map_id:ecologyGenerate.dataset.worldEcologyGenerate}});toast(`Ecossistema atualizado: ${r.createdEntities} espécie(s) e ${r.createdProfiles} perfil(is) criado(s).`);loadPage();}catch(e){ecologyGenerate.disabled=false;toast(e.message,true);}return;}
  const resourceDelete=event.target.closest('[data-world-resource-delete]');if(resourceDelete){if(!confirm('Arquivar este recurso regional? Ele deixará de aparecer aos jogadores, mas o histórico de coletas será preservado.'))return;try{await api(`/api/world/resources/${encodeURIComponent(resourceDelete.dataset.worldResourceDelete)}`,{method:'DELETE'});toast('Recurso arquivado; histórico preservado.');loadPage();}catch(e){toast(e.message,true);}return;}
  const rewardDelete=event.target.closest('[data-world-reward-delete]');if(rewardDelete){if(!confirm('Arquivar esta recompensa? Ela deixará de ser oferecida, mas o histórico de recebimentos será preservado.'))return;try{await api(`/api/world/rewards/${encodeURIComponent(rewardDelete.dataset.worldRewardDelete)}`,{method:'DELETE'});toast('Recompensa arquivada; histórico preservado.');loadPage();}catch(e){toast(e.message,true);}return;}
  const frontRemove=event.target.closest('[data-world-front-remove]');if(frontRemove){if(!confirm('Remover este ponto de conflito? O histórico será preservado. Se for o último ponto ativo desta região, a segurança regional começará a se recuperar; se for o último ponto da guerra, ela entrará em cessar-fogo.'))return;try{await api(`/api/world/war-fronts/${encodeURIComponent(frontRemove.dataset.worldFrontRemove)}`,{method:'DELETE'});toast('Ponto de conflito removido; histórico preservado.');loadPage();}catch(e){toast(e.message,true);}return;}
  const relationRemove=event.target.closest('[data-world-relation-remove]');if(relationRemove){if(!confirm('Remover esta relação política? O histórico de guerras e acontecimentos será preservado.'))return;try{await api(`/api/world/political-relations/${encodeURIComponent(relationRemove.dataset.worldRelationRemove)}`,{method:'DELETE'});toast('Relação política removida.');loadPage();}catch(e){toast(e.message,true);}return;}
  const warStatusButton=event.target.closest('[data-world-war-status]');if(warStatusButton){const status=warStatusButton.dataset.status,question=status==='ended'?'Encerrar definitivamente esta guerra? Os pontos ainda abertos serão arquivados como retirados. O controle territorial já registrado será preservado.':status==='active'?'Retomar esta guerra? As frentes preservadas voltarão a avançar no próximo ciclo.':'Declarar cessar-fogo? As frentes serão preservadas, mas deixarão de avançar automaticamente.';if(!confirm(question))return;try{await api(`/api/world/wars/${encodeURIComponent(warStatusButton.dataset.worldWarStatus)}/status`,{method:'PATCH',body:{status}});toast(status==='ended'?'Guerra encerrada.':status==='active'?'Guerra retomada.':'Cessar-fogo registrado.');loadPage();}catch(e){toast(e.message,true);}return;}
  const specialDelete=event.target.closest('[data-world-special-delete]');if(specialDelete){if(!confirm('Excluir esta região especial?'))return;try{await api(`/api/world/special-regions/${encodeURIComponent(specialDelete.dataset.worldSpecialDelete)}`,{method:'DELETE'});toast('Região especial excluída.');loadPage();}catch(e){toast(e.message,true);}return;}
  const cultureDelete=event.target.closest('[data-world-culture-delete]');if(cultureDelete){if(!confirm('Excluir esta área cultural?'))return;try{await api(`/api/world/cultural-regions/${encodeURIComponent(cultureDelete.dataset.worldCultureDelete)}`,{method:'DELETE'});toast('Área cultural excluída.');loadPage();}catch(e){toast(e.message,true);}return;}
  const loreDeleteActions=[['data-world-population-delete','/api/world/populations/','Excluir esta distribuição populacional?','Distribuição populacional excluída.'],['data-world-civilization-delete','/api/world/civilizations/','Excluir esta civilização?','Civilização excluída.'],['data-world-settlement-delete','/api/world/settlements/','Excluir este assentamento?','Assentamento excluído.'],['data-world-rune-network-delete','/api/world/rune-networks/','Excluir esta rede e todos os pontos rúnicos conectados?','Rede rúnica excluída.'],['data-world-entity-delete','/api/world/entities/','Excluir esta entidade?','Entidade excluída.'],['data-world-discovery-delete','/api/world/discoveries/','Excluir esta descoberta e seu histórico?','Descoberta excluída.']];
  for(const [attr,endpoint,question,message] of loreDeleteActions){const button=event.target.closest(`[${attr}]`);if(button){if(!confirm(question))return;try{await api(`${endpoint}${encodeURIComponent(button.getAttribute(attr))}`,{method:'DELETE'});toast(message);loadPage();}catch(e){toast(e.message,true);}return;}}
  const markerDelete=event.target.closest('[data-world-marker-delete]');if(markerDelete){if(!confirm('Remover este ponto de interesse?'))return;try{await api(`/api/world/markers/${encodeURIComponent(markerDelete.dataset.worldMarkerDelete)}`,{method:'DELETE'});toast('Ponto removido.');loadPage();}catch(e){toast(e.message,true);}return;}
  const regionDelete=event.target.closest('[data-world-region-delete]');if(regionDelete){if(!confirm('Remover esta região?'))return;try{await api(`/api/world/regions/${encodeURIComponent(regionDelete.dataset.worldRegionDelete)}`,{method:'DELETE'});toast('Região removida.');loadPage();}catch(e){toast(e.message,true);}return;}
  const bankSelect=event.target.closest('[data-harex-bank-select]');if(bankSelect){try{await api('/api/harex/membership',{method:'POST',body:{bank_id:bankSelect.dataset.harexBankSelect,mode:bankSelect.dataset.mode}});toast('Banco selecionado para esta modalidade.');loadPage();}catch(e){toast(e.message,true);}return;}
  const harexPay=event.target.closest('[data-harex-pay]');if(harexPay){try{await api(`/api/harex/loans/${encodeURIComponent(harexPay.dataset.harexPay)}/payment`,{method:'POST',body:{amount:Number(harexPay.dataset.amount)}});toast('Parcela paga e registrada.');loadPage();}catch(e){toast(e.message,true);}return;}
  const statementPeriod=event.target.closest('[data-statement-period]');if(statementPeriod){state.walletStatementPeriod=statementPeriod.dataset.statementPeriod;loadPage();return;}
  if(event.target.closest('[data-copy-statement]')){const d=state.walletStatementData;if(!d)return;const lines=[`HAREX BANK · EXTRATO ${String(d.mode).toUpperCase()}`,`Titular: ${d.user?.display_name||''} (@${d.user?.username||''})`,`Período: ${fmtDate(d.from)} até ${fmtDate(d.to)}`,`Saldo inicial: ${fmtMoney(d.openingBalance)} CR`,'',...(d.transactions||[]).map(t=>`${t.created_at} | ${t.delta>=0?'+':''}${fmtMoney(t.delta)} CR | ${t.reason} | saldo ${fmtMoney(t.balance_after)} CR`),'',`Saldo final do período: ${fmtMoney(d.closingBalance)} CR`,`Saldo atual: ${fmtMoney(d.balance)} CR`];try{await navigator.clipboard.writeText(lines.join('\n'));toast('Extrato copiado.');}catch{toast('Não foi possível copiar automaticamente.',true);}return;}
  if(event.target.closest('[data-copy-bank-list]')){const d=state.harexClosingData;if(!d?.closing)return;const groups=new Map();for(const r of d.rows||[]){const key=r.section_name||'Membros';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}const lines=['╔â•â•â•â•â•â• 👑 â•â•â•â•â•â•╗','       PORTADORES DO PATACO','╚â•â•â•â•â•â• 👑 â•â•â•â•â•â•â•',''];for(const [section,rows] of groups){lines.push(`       ✨ ${section.toUpperCase()} ✨`,'');for(const r of rows){lines.push(`👑 ${r.display_name}`,`       ${String(r.display_role||'MEMBRO').toUpperCase()}`,`💰 ${fmtMoney(r.balance)} CR 💰`,'');}}try{await navigator.clipboard.writeText(lines.join('\n'));toast('Lista financeira copiada para o WhatsApp.');}catch{toast('Não foi possível copiar automaticamente.',true);}return;}
  const payRoleRemove=event.target.closest('[data-pay-role-remove]');if(payRoleRemove){try{await api(`/api/harex/payroll/assignments/${encodeURIComponent(payRoleRemove.dataset.payRoleRemove)}`,{method:'DELETE'});toast('Vínculo removido.');loadPage();}catch(e){toast(e.message,true);}return;}
  const dockCard = event.target.closest('[data-dock-card]');
  if (dockCard) {
    try {
      const result = await api('/api/cards/activate',{method:'POST',body:{card_id:dockCard.dataset.dockCard}});
      toast(result.refundAmount>0?`Card ativado. Reembolso recebido: ${fmtMoney(result.refundAmount)} CR.`:(result.penaltyApplied?'Card ativado. A troca ocorreu antes da janela de 30 dias, sem reembolso.':'Card ativado.'));
      navigateTo('cards');
    } catch(error) { toast(error.message,true); }
    return;
  }
  const dockScene = event.target.closest('[data-dock-scene]');
  if (dockScene) {
    state.sceneProfileId=dockScene.dataset.dockScene;state.sceneProfileTab='profile';state.sceneItemDetailsId='';navigateTo('scene-public-profile',{mode:'scene'});return;
  }
  const dockAdd = event.target.closest('[data-dock-add]');
  if (dockAdd) {
    navigateTo(dockAdd.dataset.dockAdd==='scene'?'character':'cards');return;
  }
  const raceStep = event.target.closest('[data-race-step]');
  if (raceStep) { const picker=raceStep.closest('[data-race-picker]'); updateRacePicker(picker, Number(picker?.dataset.activeIndex||0) + Number(raceStep.dataset.raceStep)); return; }
  const raceChoice = event.target.closest('[data-race-index]');
  if (raceChoice) { const stage=raceChoice.closest('[data-race-stage]'); if(stage?.dataset.justDragged==='true') return; updateRacePicker(raceChoice.closest('[data-race-picker]'), Number(raceChoice.dataset.raceIndex)); return; }
  const subStep=event.target.closest('[data-subrace-step]');
  if(subStep){const holder=subStep.closest('[data-subrace-picker]');updateSubracePicker(holder,Number(holder?.dataset.activeIndex||0)+Number(subStep.dataset.subraceStep));return;}
  const subChoice=event.target.closest('[data-subrace-index]');
  if(subChoice){const holder=subChoice.closest('[data-subrace-picker]');if(holder?.querySelector('[data-subrace-stage]')?.dataset.justDragged==='true')return;updateSubracePicker(holder,Number(subChoice.dataset.subraceIndex));return;}
  const openSceneProfile=event.target.closest('[data-open-scene-profile]');
  if(openSceneProfile){state.sceneProfileId=openSceneProfile.dataset.openSceneProfile;state.sceneProfileTab='profile';state.sceneItemDetailsId='';navigateTo('scene-public-profile',{mode:'scene'});return;}
  const sceneProfileTab=event.target.closest('[data-scene-profile-tab]');
  if(sceneProfileTab){state.sceneProfileTab=sceneProfileTab.dataset.sceneProfileTab;state.sceneItemDetailsId='';loadPage();return;}
  const sceneItemDetails=event.target.closest('[data-scene-item-details]');
  if(sceneItemDetails){state.sceneItemDetailsId=sceneItemDetails.dataset.sceneItemDetails;loadPage();return;}
  if(event.target.closest('[data-close-scene-item]')){state.sceneItemDetailsId='';loadPage();return;}
  const itemVisibility=event.target.closest('[data-item-visibility]');
  if(itemVisibility){try{const next=itemVisibility.dataset.public!=='true';await api(`/api/scene-inventory/${encodeURIComponent(itemVisibility.dataset.itemVisibility)}/visibility`,{method:'PATCH',body:{is_public:next}});toast(next?'Item visível no perfil público.':'Item ocultado no perfil público.');loadPage();}catch(e){toast(e.message,true);}return;}
  const abilityVisibility=event.target.closest('[data-ability-visibility]');
  if(abilityVisibility){try{const next=abilityVisibility.dataset.public!=='true';await api(`/api/scene-abilities/${encodeURIComponent(abilityVisibility.dataset.abilityVisibility)}/visibility`,{method:'PATCH',body:{is_public:next}});toast(next?'Habilidade visível.':'Habilidade ocultada.');loadPage();}catch(e){toast(e.message,true);}return;}
  const petVisibility=event.target.closest('[data-pet-visibility]');
  if(petVisibility){try{const next=petVisibility.dataset.public!=='true';await api(`/api/scene-pets/${encodeURIComponent(petVisibility.dataset.petVisibility)}/visibility`,{method:'PATCH',body:{is_public:next,character_id:petVisibility.dataset.characterId}});toast(next?'Pet visível no perfil.':'Pet ocultado no perfil.');loadPage();}catch(e){toast(e.message,true);}return;}
  if(event.target.closest('[data-toggle-scene-create]')){state.showSceneCreateForm=!state.showSceneCreateForm;state.showSubraceForm=false;state.showSecretForm=false;loadPage();return;}
  if(event.target.closest('[data-toggle-subrace-form]')){state.showSubraceForm=!state.showSubraceForm;state.showSceneCreateForm=false;state.showSecretForm=false;loadPage();return;}
  if(event.target.closest('[data-toggle-secret-form]')){state.showSecretForm=!state.showSecretForm;state.showSceneCreateForm=false;state.showSubraceForm=false;loadPage();return;}
  if(event.target.closest('[data-toggle-card-catalog]')){state.showCardCatalogForm=!state.showCardCatalogForm;state.showCardOwnershipForm=false;state.showCardSkillSheetForm=false;loadPage();return;}
  if(event.target.closest('[data-toggle-card-skill-sheet]')){state.showCardSkillSheetForm=!state.showCardSkillSheetForm;if(!state.showCardSkillSheetForm)state.cardSkillSheetEditId='';loadPage();return;}
  if(event.target.closest('[data-toggle-card-tree-form]')){state.showCardTreeForm=!state.showCardTreeForm;loadPage();return;}
  if(event.target.closest('[data-toggle-card-tree-node]')){state.showCardTreeNodeForm=!state.showCardTreeNodeForm;loadPage();return;}
  if(event.target.closest('[data-toggle-card-tree-edge]')){state.showCardTreeEdgeForm=!state.showCardTreeEdgeForm;loadPage();return;}
  const treeTab=event.target.closest('[data-select-card-tree]');if(treeTab){state.selectedCardTreeId=treeTab.dataset.selectCardTree;loadPage();return;}
  if(event.target.closest('[data-toggle-card-ownership]')){state.showCardOwnershipForm=!state.showCardOwnershipForm;state.showCardCatalogForm=false;state.showCardSkillSheetForm=false;loadPage();return;}
  if(event.target.closest('[data-retry-page]')){loadPage();return;}
  if(event.target.closest('#reset-appearance')) { const defaults={theme_key:'crimson',accent_color:'',ui_zoom:100}; applyPreferences(defaults); if($('#preference-theme'))$('#preference-theme').value='crimson'; if($('#preference-accent'))$('#preference-accent').value=THEME_ACCENTS.crimson; if($('#preference-zoom'))$('#preference-zoom').value='100'; if($('#settings-zoom-value'))$('#settings-zoom-value').textContent='100%'; state.pendingPreferences=defaults; toast('Padrão restaurado na prévia. Clique em Salvar preferências para confirmar.'); return; }
  if(event.target.closest('#save-appearance')) { const theme_key=$('#preference-theme')?.value||'crimson'; const accent_color=$('#preference-accent')?.value||''; const ui_zoom=Number($('#preference-zoom')?.value||100); try { const saved=await api('/api/preferences',{method:'PATCH',body:{theme_key,accent_color,ui_zoom}}); state.preferences=saved.preferences||{theme_key,accent_color,ui_zoom}; applyPreferences(state.preferences); toast('Preferências salvas na sua conta.'); } catch(error) { toast(error.message,true); } return; }
  const modeButton = event.target.closest('[data-mode-switch]');
  if (modeButton) { setMode(modeButton.dataset.modeSwitch); return; }
  const globalRoute = event.target.closest('[data-global-route]');
  if(globalRoute){navigateTo(globalRoute.dataset.globalRoute);$('#global-search')?.blur();return;}
  const nav = event.target.closest('[data-nav]');
  if (nav) { navigateTo(nav.dataset.nav); return; }
  const editPlayer=event.target.closest('[data-edit-player]');
  if(editPlayer){state.selectedPlayerId=editPlayer.dataset.editPlayer;state.playerDetailTab='profile';state.playerCardOwnershipId='';navigateTo('player-detail');return;}
  if(event.target.closest('[data-player-back]')){state.playerDetail=null;navigateTo('players');return;}
  const playerTab=event.target.closest('[data-player-tab]');
  if(playerTab){state.playerDetailTab=playerTab.dataset.playerTab;loadPage();return;}
  const playerCardSelect=event.target.closest('[data-player-card-select]');
  if(playerCardSelect){state.playerCardOwnershipId=playerCardSelect.dataset.playerCardSelect;loadPage();return;}
  const deleteSceneAbility=event.target.closest('[data-delete-scene-ability]');
  if(deleteSceneAbility){if(!confirm('Remover esta habilidade da ficha?'))return;try{await api(`/api/admin/character-abilities/${encodeURIComponent(deleteSceneAbility.dataset.deleteSceneAbility)}`,{method:'DELETE'});toast('Habilidade removida.');loadPage();}catch(e){toast(e.message,true);}return;}
  const deleteSceneItem=event.target.closest('[data-delete-scene-item]');
  if(deleteSceneItem){if(!confirm('Remover este item do inventário?'))return;try{await api(`/api/admin/inventory/${encodeURIComponent(deleteSceneItem.dataset.deleteSceneItem)}`,{method:'DELETE'});toast('Item removido do inventário.');loadPage();}catch(e){toast(e.message,true);}return;}
  const removePlayerCard=event.target.closest('[data-remove-player-card]');
  if(removePlayerCard){if(!confirm('Remover este card da coleção do jogador? Os atributos, habilidades e itens personalizados desse card também serão removidos.'))return;try{await api(`/api/admin/card-ownership/${encodeURIComponent(removePlayerCard.dataset.removePlayerCard)}`,{method:'DELETE'});state.playerCardOwnershipId='';toast('Card removido da coleção.');loadPage();}catch(e){toast(e.message,true);}return;}
  const playerCardActive=event.target.closest('[data-player-card-active]');
  if(playerCardActive){try{await api('/api/admin/card-activate',{method:'POST',body:{user_id:state.selectedPlayerId,card_id:playerCardActive.dataset.playerCardActive}});toast('Card ativo atualizado.');loadPage();}catch(e){toast(e.message,true);}return;}
  const deleteCardAttribute=event.target.closest('[data-delete-card-attribute]');
  if(deleteCardAttribute){if(!confirm('Remover este atributo personalizado?'))return;try{await api(`/api/admin/card-character/attributes/${encodeURIComponent(deleteCardAttribute.dataset.deleteCardAttribute)}`,{method:'DELETE'});toast('Atributo removido.');loadPage();}catch(e){toast(e.message,true);}return;}
  const deleteCardAbility=event.target.closest('[data-delete-card-ability]');
  if(deleteCardAbility){if(!confirm('Remover esta habilidade do Card?'))return;try{await api(`/api/admin/card-character/abilities/${encodeURIComponent(deleteCardAbility.dataset.deleteCardAbility)}`,{method:'DELETE'});toast('Habilidade removida.');loadPage();}catch(e){toast(e.message,true);}return;}
  const deleteCardItem=event.target.closest('[data-delete-card-item]');
  if(deleteCardItem){if(!confirm('Remover este item do Card?'))return;try{await api(`/api/admin/card-character/items/${encodeURIComponent(deleteCardItem.dataset.deleteCardItem)}`,{method:'DELETE'});toast('Item removido.');loadPage();}catch(e){toast(e.message,true);}return;}
  const petDetail=event.target.closest('[data-pet-details]');
  if(petDetail){state.petDetailsId=petDetail.dataset.petDetails;loadPage();return;}
  if(event.target.closest('[data-close-pet-details]')){state.petDetailsId='';loadPage();return;}
  const deletePetAbility=event.target.closest('[data-delete-pet-ability]');
  if(deletePetAbility){if(!confirm('Remover esta habilidade do pet?'))return;try{await api(`/api/admin/pet-abilities/${encodeURIComponent(deletePetAbility.dataset.deletePetAbility)}`,{method:'DELETE'});toast('Habilidade removida do pet.');loadPage();}catch(e){toast(e.message,true);}return;}
  if (event.target.closest('#menu-toggle')) {
    const layout=$('#app-layout');
    if(window.innerWidth<=760){$('#sidebar')?.classList.toggle('open');}
    else if(layout?.classList.contains('sidebar-hidden')){localStorage.setItem('hylex.sidebarHidden.v029','false');localStorage.setItem('hylex.sidebarCollapsed.v029','false');layout.classList.remove('sidebar-hidden','sidebar-collapsed');}
    else {const next=!layout?.classList.contains('sidebar-collapsed');localStorage.setItem('hylex.sidebarCollapsed.v029',next?'true':'false');localStorage.setItem('hylex.sidebarHidden.v029','false');layout?.classList.remove('sidebar-hidden');layout?.classList.toggle('sidebar-collapsed',next);}
    syncSidebarToggleState();
    return;
  }
  if (event.target.closest('#sidebar-open')) { localStorage.setItem('hylex.sidebarHidden.v029','false'); localStorage.setItem('hylex.sidebarCollapsed.v029','false'); $('#app-layout')?.classList.remove('sidebar-hidden','sidebar-collapsed'); syncSidebarToggleState(); return; }
  if (event.target.closest('#sidebar-hide')) { if(window.innerWidth<=760){ $('#sidebar')?.classList.remove('open'); return; } localStorage.setItem('hylex.sidebarHidden.v029','true'); localStorage.setItem('hylex.sidebarCollapsed.v029','false'); $('#app-layout')?.classList.add('sidebar-hidden'); $('#app-layout')?.classList.remove('sidebar-collapsed'); $('#sidebar')?.classList.remove('open'); syncSidebarToggleState(); return; }
  if(event.target.closest('#notifications-toggle')){$('#notifications-popover')?.toggleAttribute('hidden');return;}
  if(event.target.closest('#notifications-close')){$('#notifications-popover')?.setAttribute('hidden','');return;}
  if (event.target.closest('#copy-migration')) { const sql=$('#migration-sql')?.textContent||''; try { await navigator.clipboard.writeText(sql); toast('SQL da migration copiado.'); } catch { toast('Selecione e copie o SQL exibido.',true); } return; }
  if (event.target.closest('#sidebar-collapse')) { const layout=$('#app-layout'); const willCollapse=!layout?.classList.contains('sidebar-collapsed'); localStorage.setItem('hylex.sidebarHidden.v029','false'); localStorage.setItem('hylex.sidebarCollapsed.v029',willCollapse?'true':'false'); layout?.classList.remove('sidebar-hidden'); layout?.classList.toggle('sidebar-collapsed',willCollapse); syncSidebarToggleState(); return; }
  const copyCharacter = event.target.closest('[data-copy-character]');
  if (copyCharacter) {
    const id=copyCharacter.dataset.copyCharacter; const ch=state.characters.find(c=>c.id===id);
    if(!ch){toast('Ficha não encontrada.',true);return;}
    const abilities=state.characterAbilities.filter(a=>a.character_id===id);
    const items=state.inventoryItems.filter(i=>i.character_id===id);
    const textOut=[`FICHA DE PERSONAGEM — ${ch.name}`,`Jogador: ${ch.player_name||state.user.display_name}`,`Estado: ${ch.state||'—'}`,`Raça: ${ch.race||'—'}`,`Sub-raça: ${ch.sub_race||'—'}`,`Tipo: ${ch.race_type||'Puro'}`,`Categoria: ${ch.power_category||'F-'}`,`Classe: ${ch.character_class||'—'}`,`HP: ${ch.hp??'—'} / ${ch.hp_max??'—'}`,`Força: ${ch.strength??'—'}`,`Resistência física: ${ch.physical_resistance??'—'}`,`Vigor: ${ch.vigor??'—'}`,`Inteligência: ${ch.intelligence??'—'}`,`Percepção: ${ch.perception??'—'}`,`Fome: ${ch.hunger??'—'} | Sede: ${ch.thirst??'—'} | Sono: ${ch.sleep??'—'}`,`História: ${ch.backstory||'—'}`,'','HABILIDADES',...(abilities.length?abilities.map(a=>`- ${a.name} (${a.category||'Habilidade'}): ${a.description||'Sem descrição'}`):['- Nenhuma habilidade adicional cadastrada']),'','INVENTÁRIO',...(items.length?items.map(i=>`- ${i.item_name} x${i.quantity} [${i.category||'Item'}]${i.description?` — ${i.description}`:''}`):['- Vazio'])].join('\n');
    try { await navigator.clipboard.writeText(textOut); toast('Ficha e inventário copiados!'); } catch { const box=document.createElement('textarea'); box.value=textOut; document.body.append(box); box.select(); const ok=document.execCommand('copy'); box.remove(); toast(ok?'Ficha e inventário copiados!':'Não foi possível copiar automaticamente.',!ok); }
    return;
  }
  const inventoryCharacter = event.target.closest('[data-inventory-character],[data-open-inventory-character]');
  if(inventoryCharacter){state.inventoryTargetCharacter=inventoryCharacter.dataset.inventoryCharacter||inventoryCharacter.dataset.openInventoryCharacter;state.showInventoryForm=false;state.inventoryItemDetailsId='';navigateTo('inventory',{mode:'scene'});return;}
  if(event.target.closest('[data-inventory-back]')){state.inventoryTargetCharacter='';state.showInventoryForm=false;state.inventoryItemDetailsId='';loadPage();return;}
  if(event.target.closest('[data-toggle-add-item]')){state.showInventoryForm=!state.showInventoryForm;loadPage();return;}
  const invItemDetail=event.target.closest('[data-inventory-item-details]');
  if(invItemDetail){state.inventoryItemDetailsId=invItemDetail.dataset.inventoryItemDetails;loadPage();return;}
  if(event.target.closest('[data-close-inventory-item]')){state.inventoryItemDetailsId='';loadPage();return;}
  const resetTemp=event.target.closest('[data-reset-temp]');
  if(resetTemp){try{const result=await api(`/api/admin/players/${encodeURIComponent(resetTemp.dataset.resetTemp)}/temporary-password`,{method:'POST',body:{}});state.createdPlayerCredential={username:result.username,displayName:result.displayName,password:result.temporaryPassword};toast('Nova senha provisória criada. A senha anterior foi invalidada.');loadPage();}catch(e){toast(e.message,true);}return;}
  if (event.target.closest('[data-dismiss-temp]')) { state.createdPlayerCredential=null; loadPage(); return; }
  if (event.target.closest('[data-copy-temp]')) { const value=$('#temp-password-value')?.textContent||''; try { await navigator.clipboard.writeText(value); toast('Senha provisória copiada.'); } catch { toast('Não foi possível copiar automaticamente. Selecione a senha e copie manualmente.',true); } return; }
  if (event.target.closest('#logout')) { try { await api('/api/auth/logout',{method:'POST'}); } catch {} state.user=null; renderLogin(); return; }
  const details=event.target.closest('[data-card-details]');
  if(details){ try{state.cardDetails=await api(`/api/cards/${details.dataset.cardDetails}`); await loadPage(); $('#card-detail')?.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){toast(e.message,true);} return; }
  if(event.target.closest('[data-close-card]')){state.cardDetails=null;loadPage();return;}
  if(event.target.closest('[data-clear-rule]')){state.ruleFocus=null;loadPage();return;}
  const activate=event.target.closest('[data-card-activate]');
  if(activate){try{await api('/api/cards/activate',{method:'POST',body:{card_id:activate.dataset.cardActivate}});toast('Card ativo atualizado.');await loadPage();}catch(e){toast(e.message,true);}return;}
  const req=event.target.closest('[data-requirement-rule]');
  if(req){if(req.dataset.requirementRule){state.ruleFocus=req.dataset.requirementRule;state.cardDetails=null;navigateTo('rules');}else if(req.dataset.requirementUrl){window.open(req.dataset.requirementUrl,'_blank','noopener,noreferrer');}else toast('Este requisito ainda não possui uma página vinculada.');return;}
  const joinTeam=event.target.closest('[data-team-join]');
  if(joinTeam){try{await api(`/api/teams/${joinTeam.dataset.teamJoin}/join`,{method:'POST',body:{}});toast('Você entrou no time.');loadPage();}catch(e){toast(e.message,true);}return;}
  const joinEvent=event.target.closest('[data-event-join]');
  if(joinEvent){try{await api(`/api/events/${joinEvent.dataset.eventJoin}/join`,{method:'POST',body:{}});toast('Inscrição registrada.');loadPage();}catch(e){toast(e.message,true);}return;}
  const confirmRound=event.target.closest('[data-round-confirm]');
  if(confirmRound){try{await api(`/api/admin/rounds/${confirmRound.dataset.roundConfirm}/confirm`,{method:'POST',body:{}});toast('Rodada confirmada. Nenhum atributo foi alterado sem valores explícitos.');loadPage();}catch(e){toast(e.message,true);}return;}
  const missionJoin=event.target.closest('[data-mission-join]');
  if(missionJoin){try{await api(`/api/missions/${missionJoin.dataset.missionJoin}/join`,{method:'POST',body:{}});toast('Participação na missão registrada.');loadPage();}catch(e){toast(e.message,true);}return;}
  const creatureStatus=event.target.closest('[data-creature-status]');
  if(creatureStatus){try{await api(`/api/admin/creatures/${creatureStatus.dataset.creatureStatus}/status`,{method:'PATCH',body:{status:creatureStatus.dataset.nextStatus}});toast('Estado da criatura atualizado.');loadPage();}catch(e){toast(e.message,true);}return;}
  const missionStatus=event.target.closest('[data-mission-status]');
  if(missionStatus){try{await api(`/api/admin/missions/${missionStatus.dataset.missionStatus}/status`,{method:'PATCH',body:{status:missionStatus.dataset.nextStatus}});toast('Estado da missão atualizado.');loadPage();}catch(e){toast(e.message,true);}return;}
});

document.addEventListener('input', event => {
  if(event.target?.id==='scene-sheet-search'){const q=event.target.value.toLocaleLowerCase('pt-BR');document.querySelectorAll('#scene-sheet-list article').forEach(card=>card.hidden=!card.textContent.toLocaleLowerCase('pt-BR').includes(q));return;}
  if(event.target?.id!=='global-search') return;
  const box=$('#global-search-results'); if(!box) return;
  const q=event.target.value.trim().toLocaleLowerCase('pt-BR');
  if(!q){box.hidden=true;box.innerHTML='';return;}
  const groups=navigationGroups();
  const matches=groups.flatMap(group=>group.items).filter(([key,label])=>(state.user?.role==='master'||!['roles','audit'].includes(key))&&(label.toLocaleLowerCase('pt-BR').includes(q)||key.toLocaleLowerCase('pt-BR').includes(q))).slice(0,7);
  box.innerHTML=matches.length?matches.map(([key,label])=>`<button type="button" data-global-route="${key}"><span>${icon(key.startsWith('wallet')?'wallet':key,15)}</span>${esc(label)}<small>Ir para página</small></button>`).join(''):`<div class="global-search-empty">Nenhuma página encontrada.</div>`;
  box.hidden=false;
});
document.addEventListener('keydown', event => {
  if(event.key==='Escape'){$('#global-search-results')?.setAttribute('hidden','');$('#notifications-popover')?.setAttribute('hidden','');$('#global-search')?.blur();}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();$('#global-search')?.focus();}
});

document.addEventListener('submit', async event => {
  const form=event.target; if(!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form).entries());
  const submit= form.querySelector('button[type="submit"],button:not([type])');
  if(submit){submit.disabled=true;submit.textContent='Salvando...';}
  try {
    if(form.querySelector('input[type="file"][data-upload-kind]')) { const uploadOwner=['player-scene-form','player-admin-profile-form'].includes(form.getAttribute('id'))?state.selectedPlayerId:(values.owner_user_id||values.user_id||''); await uploadImagesFromForm(form,values,uploadOwner); }
    if(form.getAttribute('id')==='platform-admin-add-form'){
      await api('/api/admin/platform-admins',{method:'POST',body:values});toast('Mestre adicionado à administração compartilhada.');loadPage();return;
    }
    if(form.getAttribute('id')==='admin-lock-form'){
      const result=await api('/api/admin/edit-locks',{method:'POST',body:values});trackAdminLock(result.lock);toast(`Registro reservado até ${fmtDate(result.lock?.expires_at)}. A reserva será renovada enquanto esta aba estiver ativa.`);loadPage();return;
    }
    if(form.getAttribute('id')==='central-role-form'){
      values.daily_salary=Number(values.daily_salary||0);values.hierarchy_order=Number(values.hierarchy_order||999);values.stack_salary=form.elements.stack_salary.checked;
      await api('/api/admin/roles',{method:'POST',body:values});toast('Cargo criado no cadastro central.');loadPage();return;
    }
    if(form.getAttribute('id')==='central-role-assignment-form'){
      await api('/api/admin/role-assignments',{method:'POST',body:values});toast('Cargo vinculado à conta do usuário.');loadPage();return;
    }
    if(form.matches('.role-permissions-form')){
      const roleId=form.dataset.rolePermissions;
      const permissions=[...form.querySelectorAll('input[name="permission"]')].filter(input=>input.type==='hidden'||input.checked).map(input=>{const [module,action,mode_scope]=input.value.split('|');return {module,action,mode_scope};});
      let lockId=state.editRoleId===roleId?state.roleEditLockId:'';
      let releaseAfter=false;
      if(!lockId){const lock=await api('/api/admin/edit-locks',{method:'POST',body:{target_type:'role',target_id:roleId}});lockId=lock.lock?.id||'';releaseAfter=true;}
      try{await api(`/api/admin/roles/${encodeURIComponent(roleId)}/permissions`,{method:'PUT',body:{permissions}});toast('Permissões atualizadas.');}
      finally{if(releaseAfter&&lockId){try{await api(`/api/admin/edit-locks/${encodeURIComponent(lockId)}`,{method:'DELETE'});}catch{}}}
      loadPage();return;
    }
    if(form.getAttribute('id')==='scene-skill-sheet-form'){
      const attrs=[...form.querySelectorAll('.scene-attribute-row')].map(row=>({attribute:row.querySelector('[name="attribute"]')?.value||'',value:row.querySelector('[name="value"]')?.value||'',condition:row.querySelector('[name="condition"]')?.value||'',cost:row.querySelector('[name="cost"]')?.value||''})).filter(a=>a.value.trim());
      const payload={...values,attributes:attrs,observations:[...form.querySelectorAll('[name="observation"]')].map(x=>x.value.trim()).filter(Boolean),tags:(values.tags_text||'').split(',').map(x=>x.trim()).filter(Boolean),character_ids:new FormData(form).getAll('character_ids'),is_published:form.elements.is_published.checked};delete payload.observation;delete payload.attribute;delete payload.value;delete payload.condition;delete payload.cost;delete payload.tags_text;const id=payload.id;delete payload.id;
      if(id)await api(`/api/admin/scene-skill-sheets/${encodeURIComponent(id)}`,{method:'PATCH',body:payload});else await api('/api/admin/scene-skill-sheets',{method:'POST',body:payload});state.showSceneSheetForm=false;state.sceneSheetEditId='';toast(id?'Ficha atualizada.':'Ficha publicada.');loadPage();return;
    }
    if(form.matches('.gedo-order-request-form')){
      await api('/api/card-gedo-orders',{method:'POST',body:values});toast('Pedido enviado à fila do Gedo. A cobrança ocorre somente na entrega.');loadPage();return;
    }
    if(form.matches('.task-reward-form')){
      await api('/api/admin/task-rewards',{method:'PUT',body:{task_key:form.dataset.taskReward,amount:Number(values.amount||0),active:form.elements.active.checked}});toast('Recompensa por tarefa atualizada.');loadPage();return;
    }
    if(form.getAttribute('id')==='card-sheet-request-form'){
      await api('/api/card-skill-sheet-requests',{method:'POST',body:values});toast('Pedido enviado ao Ficheiro.');loadPage();return;
    }
    if(form.matches('.sheet-request-handle')){
      await api(`/api/admin/card-skill-sheet-requests/${encodeURIComponent(form.dataset.sheetRequest)}`,{method:'PATCH',body:{status:'ready',skill_sheet_id:values.skill_sheet_id}});toast('Pedido marcado como pronto.');loadPage();return;
    }
    if(form.matches('.gedo-deliver-form')){
      await api(`/api/admin/card-gedo-orders/${encodeURIComponent(form.dataset.gedoDeliver)}/deliver`,{method:'POST',body:values});toast('Card entregue; cobrança e pagamento por tarefa processados.');loadPage();return;
    }
    if(form.matches('.team-edit-form')){
      await api(`/api/admin/teams/${encodeURIComponent(form.dataset.teamEdit)}`,{method:'PATCH',body:values});toast('Equipe e lideranças atualizadas.');loadPage();return;
    }
    if(form.matches('.team-add-member')){
      await api(`/api/admin/teams/${encodeURIComponent(form.dataset.teamAddMember)}/members`,{method:'POST',body:values});toast('Membro adicionado à equipe.');loadPage();return;
    }
    if(form.getAttribute('id')==='central-role-edit-form'){
      const id=values.id;delete values.id;values.stack_salary=form.elements.stack_salary.checked;values.active=form.elements.active.checked;values.hierarchy_order=Number(values.hierarchy_order||999);values.daily_salary=Number(values.daily_salary||0);
      await api(`/api/admin/roles/${encodeURIComponent(id)}`,{method:'PATCH',body:values});try{if(state.roleEditLockId){await api(`/api/admin/edit-locks/${encodeURIComponent(state.roleEditLockId)}`,{method:'DELETE'});untrackAdminLock(state.roleEditLockId);}}catch{}state.roleEditLockId='';state.editRoleId='';toast('Cargo atualizado; alteração registrada na auditoria.');loadPage();return;
    }
    if(form.getAttribute('id')==='setup-form'){
      await api('/api/setup',{method:'POST',body:values});toast('Conta de Mestre criada. Faça login.');renderLogin();return;
    }
    if(form.getAttribute('id')==='login-form'){
      const result=await api('/api/auth/login',{method:'POST',body:values});state.user=result.user;const me=await api('/api/me');state.profile=me;applyPreferences(me.preferences);if(me.mustChangePassword||result.mustChangePassword){renderForcePasswordChange();return;}state.page='dashboard';renderShell();return;
    }
    if(form.getAttribute('id')==='force-password-form'){
      if(values.new_password!==values.confirm_password) throw new Error('A confirmação da nova senha não corresponde.');
      await api('/api/auth/change-password',{method:'POST',body:values});const me=await api('/api/me');state.user=me.user;state.profile=me;applyPreferences(me.preferences);state.page='dashboard';toast('Senha atualizada. Bem-vindo ao Hylex Verse!');renderShell();return;
    }
    if(form.getAttribute('id')==='scene-character-form'){
      if(!values.sub_race)throw new Error('Escolha uma sub-raça para continuar.');
      values.power_category='F-';
      await api('/api/characters/scene',{method:'PUT',body:values});state.showSceneCreateForm=false;toast('Personagem criado/atualizado.');loadPage();refreshCharacterDock();return;
    }
    if(form.getAttribute('id')==='scene-profile-settings-form'){
      const id=values.character_id;delete values.character_id;
      values.show_attributes_public=form.elements.show_attributes_public.checked;values.show_abilities_public=form.elements.show_abilities_public.checked;values.show_pets_public=form.elements.show_pets_public.checked;
      await api(`/api/scene-characters/${encodeURIComponent(id)}/profile`,{method:'PATCH',body:values});toast('Privacidade e informações do perfil atualizadas.');loadPage();return;
    }
    if(form.getAttribute('id')==='race-subrace-form'){
      await api('/api/admin/race-subraces',{method:'POST',body:values});state.showSubraceForm=false;toast('Sub-raça cadastrada no catálogo.');state.raceSubraces=(await api('/api/race-subraces')).subraces||[];loadPage();return;
    }
    if(form.getAttribute('id')==='player-form'){
      const created=await api('/api/admin/players',{method:'POST',body:values});state.createdPlayerCredential={username:created.username,displayName:values.display_name,password:created.temporaryPassword};toast('Jogador criado. Copie a senha provisória e entregue em particular.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-admin-profile-form'){
      values.whatsapp_visible=form.elements.whatsapp_visible.checked;
      await api(`/api/admin/players/${encodeURIComponent(state.selectedPlayerId)}/profile`,{method:'PATCH',body:values});
      if(state.selectedPlayerId===state.user.id){const me=await api('/api/me');state.profile=me;state.user=me.user;applyPreferences(me.preferences);renderShell();}
      else loadPage();
      toast('Perfil da conta atualizado.');return;
    }
    if(form.getAttribute('id')==='player-scene-form'){
      values.show_attributes_public=form.elements.show_attributes_public.checked;values.show_abilities_public=form.elements.show_abilities_public.checked;values.show_pets_public=form.elements.show_pets_public.checked;
      await api(`/api/admin/players/${encodeURIComponent(state.selectedPlayerId)}/scene`,{method:'PATCH',body:values});
      toast('Ficha do personagem de Cena salva.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-scene-attributes-form'){
      const characterId=values.character_id;delete values.character_id;
      const numeric=Object.fromEntries(Object.entries(values).filter(([,v])=>v!=='').map(([k,v])=>[k,Number(v)]));
      await api(`/api/admin/characters/${encodeURIComponent(characterId)}/attributes`,{method:'PATCH',body:numeric});
      toast('Atributos e barras atualizados.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-scene-ability-form'){
      await api('/api/admin/character-abilities',{method:'POST',body:values});toast('Habilidade adicionada à ficha de Cena.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-scene-item-form'){
      values.quantity=Number(values.quantity);await api('/api/admin/inventory',{method:'POST',body:values});toast('Item adicionado ao inventário de Cena.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-card-add-form'){
      values.user_id=state.selectedPlayerId;values.make_active=values.make_active==='true';
      await api('/api/admin/card-ownership',{method:'POST',body:values});state.playerCardOwnershipId='';toast('Card adicionado à coleção.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-card-attribute-form'){
      await api('/api/admin/card-character/attributes',{method:'POST',body:values});toast('Atributo do Card salvo.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-card-name-form'){
      await api(`/api/admin/card-ownership/${encodeURIComponent(values.ownership_id)}`,{method:'PATCH',body:{custom_name:values.custom_name}});toast('Nome do personagem de Card atualizado.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-card-attribute-adjust-form'){
      values.delta=Number(values.delta);await api('/api/admin/card-character/attributes/adjust',{method:'POST',body:values});toast('Pontos do atributo de Card ajustados.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-card-ability-form'){
      await api('/api/admin/card-character/abilities',{method:'POST',body:values});toast('Habilidade do Card adicionada.');loadPage();return;
    }
    if(form.getAttribute('id')==='player-card-item-form'){
      values.quantity=Number(values.quantity);await api('/api/admin/card-character/items',{method:'POST',body:values});toast('Item do Card adicionado.');loadPage();return;
    }
    if(form.getAttribute('id')==='secret-form'){
      await api('/api/admin/secrets/observations',{method:'POST',body:values});state.showSecretForm=false;toast('Observação secreta registrada.');loadPage();return;
    }
    if(form.getAttribute('id')==='secret-unlock-form'){
      await api('/api/admin/secrets/unlock',{method:'POST',body:values});toast('Atributo especial desbloqueado.');loadPage();return;
    }
    if(form.getAttribute('id')==='engine-preview-form'){
      values.raw_roll=Number(values.raw_roll);values.modifier=Number(values.modifier);values.hours=Number(values.hours);values.heavy_action=form.elements.heavy_action.checked;values.complex_action=form.elements.complex_action.checked;values.ambush=form.elements.ambush.checked;
      const result=await api('/api/engine/preview',{method:'POST',body:values});
      const a=result.attributes, s=result.survival, r=result.roll;
      $('#engine-preview-result').innerHTML=`<div class="divider"></div><div class="notice blue"><strong>${esc(r.outcome)}</strong> — ${r.raw} ${r.modifier>=0?'+':''}${r.modifier} = ${r.final}<br>Desequilíbrio: ${a.imbalance} • Custo de vigor: ${a.vigorCost} • Vigor após a ação (prévia): ${a.vigorAfter}<br>Redução de dano por resistência: ${a.resistanceReductionPercent}% • Custo potencial de HP em ataque forte: ${a.hpCostPercent}% do HP máximo<br>Chance calculada de fratura em falha: ${a.fractureChancePercent}% • Ferimento grave: ${a.severeInjury?'sim':'não'}<br>Debuffs atuais — vigor: ${a.vigorPenalty}%, fome: ${a.hungerPenalty}%, sede: ${a.thirstPenalty}%, sono: ${a.sleepPenalty}%<br>Sobrevivência (${s.hours}h) — fome ${s.hungerBefore} → ${s.hungerAfterPreview}; sede ${s.thirstBefore} → ${s.thirstAfterPreview}; sono ${s.sleepBefore} → ${s.sleepAfterPreview}.<br>${esc(result.warning)}</div>`;
      if(submit){submit.disabled=false;submit.textContent='Calcular prévia';}return;
    }
    if(form.matches('[data-character-adjust]')){
      const characterId=form.dataset.characterAdjust;
      await api(`/api/admin/characters/${encodeURIComponent(characterId)}/adjust`,{method:'POST',body:{field:values.field,delta:Number(values.delta)}});
      toast('Atributo ajustado e registrado no histórico.');loadPage();return;
    }
    if(form.matches('[data-character-ability]')){
      await api('/api/admin/character-abilities',{method:'POST',body:values});toast('Habilidade adicionada à ficha.');loadPage();return;
    }
    if(form.getAttribute('id')==='attribute-form'){
      const {character_id,...raw}=values;const data=Object.fromEntries(Object.entries(raw).filter(([,v])=>v!=='' ).map(([k,v])=>[k,Number(v)]));
      await api(`/api/admin/characters/${character_id}/attributes`,{method:'PATCH',body:data});toast('Ficha atualizada.');loadPage();return;
    }
    if(form.getAttribute('id')==='world-biome-form'){
      for(const key of ['danger_level','magic_intensity','fertility'])values[key]=Number(values[key]||0);
      await api('/api/world/biomes',{method:'POST',body:values});toast('Bioma adicionado ao território.');loadPage();return;
    }
    if(form.matches('.world-biome-update-form')){
      for(const key of ['danger_level','magic_intensity','fertility'])values[key]=Number(values[key]||0);
      await api(`/api/world/biomes/${encodeURIComponent(form.dataset.biomeId)}`,{method:'PATCH',body:values});toast('Bioma atualizado.');loadPage();return;
    }
    if(form.getAttribute('id')==='world-simulation-settings-form'){
      values.days_per_tick=Number(values.days_per_tick||1);values.interval_minutes=Number(values.interval_minutes||60);
      await api('/api/world/simulation/settings',{method:'POST',body:values});toast(values.mode==='automatic'?'Simulação automática configurada. Confira o Cron do Cloudflare.':values.mode==='manual'?'Simulação configurada para avanço manual.':'Simulação pausada.');loadPage();return;
    }
    if(form.getAttribute('id')==='world-simulation-advance-form'){
      values.days=Number(values.days||1);const result=await api('/api/world/simulation/advance',{method:'POST',body:values});const x=result.summary||{};toast(`Mundo avançou para o dia ${result.day_end}: ${x.warsUpdated||0} guerra(s), ${x.frontsUpdated||0} frente(s), ${x.territoriesCaptured||0} conquista(s), ${x.regionsAffected||0} região(ões) impactada(s), ${x.diplomaticRelationsUpdated||0} relação(ões) recalculada(s), ${x.populationsIncreased||0} população(ões) cresceram e ${x.populationsDecreased||0} diminuíram.`);loadPage();return;
    }
    if(form.getAttribute('id')==='world-war-form'){
      for(const k of ['aggressor_military_power','defender_military_power','aggressor_morale','defender_morale','aggressor_supplies','defender_supplies']){if(values[k]==='')delete values[k];else values[k]=Number(values[k]);}
      const result=await api('/api/world/wars',{method:'POST',body:values});toast('Guerra declarada. Agora adicione os pontos de conflito nas regiões envolvidas.');loadPage();return;
    }
    if(form.getAttribute('id')==='world-war-front-form'){
      for(const k of ['intensity','danger_level','frontline_score'])if(values[k]!==undefined)values[k]=Number(values[k]);values.is_public=form.elements.is_public.checked;
      const warId=values.war_id;delete values.war_id;const result=await api(`/api/world/wars/${encodeURIComponent(warId)}/fronts`,{method:'POST',body:values});toast('Ponto de conflito adicionado ao mapa.');loadPage();return;
    }
    if(form.matches('.world-front-resolve-form')){
      const result=await api(`/api/world/war-fronts/${encodeURIComponent(form.dataset.frontId)}/resolve`,{method:'POST',body:values});toast(result.territory_control_changed?'Conquista registrada e controle territorial atualizado.':'Ponto de conflito encerrado; território preservado.');loadPage();return;
    }
    if(form.getAttribute('id')==='world-political-relation-form'){
      values.tension=Number(values.tension||0);await api('/api/world/political-relations',{method:'POST',body:values});toast('Relação política registrada.');loadPage();return;
    }
    if(form.getAttribute('id')==='world-territory-control-form'){
      await api('/api/world/territory-control',{method:'POST',body:values});toast('Controle territorial atualizado e registrado no histórico.');loadPage();return;
    }
    if(form.matches('.world-civ-stats-form')){
      for(const k of ['population','military_power','treasury','morale','supplies','stability'])values[k]=Number(values[k]||0);await api(`/api/world/civilization-stats/${encodeURIComponent(form.dataset.civId)}`,{method:'PATCH',body:values});toast('Capacidade da civilização atualizada.');loadPage();return;
    }
    if(form.getAttribute('id')==='world-economy-cycle-form'){values.days=Number(values.days||1);await api('/api/world/economy/advance-cycle',{method:'POST',body:values});toast(`Recursos regenerados com ${values.days} dia(s) de avanço.`);loadPage();return;}
    if(form.getAttribute('id')==='world-ecology-cycle-form'){values.days=Number(values.days||1);const result=await api('/api/world/ecology/advance-cycle',{method:'POST',body:values});toast(`Simulação ecológica: ${result.increased} população(ões) cresceram, ${result.decreased} diminuíram e ${result.extinct} chegaram à extinção.`);loadPage();return;}
    if(form.getAttribute('id')==='world-resource-form'){for(const k of ['stock','max_stock','regeneration_per_day','extraction_difficulty','unit_value','abundance'])values[k]=Number(values[k]||0);await api('/api/world/resources',{method:'POST',body:values});toast('Recurso regional cadastrado.');loadPage();return;}
    if(form.matches('.world-resource-update-form')){for(const k of ['stock','max_stock','regeneration_per_day','extraction_difficulty','unit_value'])values[k]=Number(values[k]||0);await api(`/api/world/resources/${encodeURIComponent(form.dataset.resourceId)}`,{method:'PATCH',body:values});toast('Recurso regional atualizado.');loadPage();return;}
    if(form.getAttribute('id')==='world-reward-form'){for(const k of ['quantity','currency_amount'])values[k]=Number(values[k]||0);try{values.conditions_json=JSON.parse(values.conditions_json||'{}');}catch{throw new Error('As condições da recompensa precisam estar em JSON válido.');}values.repeatable=form.elements.repeatable.checked;await api('/api/world/rewards',{method:'POST',body:values});toast('Recompensa condicional cadastrada.');loadPage();return;}
    if(form.getAttribute('id')==='world-encounter-form'){values.difficulty=Number(values.difficulty||1);values.is_public=form.elements.is_public.checked;await api('/api/world/encounters',{method:'POST',body:values});toast('Encontro registrado.');loadPage();return;}
    if(form.matches('.world-encounter-resolve-form')){const result=await api(`/api/world/encounters/${encodeURIComponent(form.dataset.encounterId)}/resolve`,{method:'POST',body:values});toast(result.reward?.message||'Encontro encerrado.');loadPage();return;}
    if(form.matches('.world-resource-harvest-form')){values.raw_roll=Number(values.raw_roll);values.quantity=Number(values.quantity||1);const result=await api(`/api/world/resources/${encodeURIComponent(form.dataset.resourceId)}/harvest`,{method:'POST',body:values});toast(result.message||'Tentativa de coleta registrada.',result.outcome!=='success');loadPage();return;}
    if(form.matches('.world-exploration-attempt-form')){values.raw_roll=Number(values.raw_roll);const result=await api('/api/world/exploration/attempt',{method:'POST',body:{...values,discovery_id:form.dataset.discoveryId}});const rewardNotes=(result.rewards||[]).map(r=>r.message).filter(Boolean);toast([result.message,...rewardNotes].join(' '),result.outcome==='failed');loadPage();return;}
    const worldJsonField=(key)=>{if(!values[key])return '{}';try{JSON.parse(values[key]);return values[key];}catch{throw new Error(`O campo ${key} precisa conter um JSON válido.`);}};
    if(form.getAttribute('id')==='world-population-form'){for(const k of ['population_estimate','share_percent','x','y','influence_radius'])values[k]=Number(values[k]||0);await api('/api/world/populations',{method:'POST',body:values});toast('Distribuição populacional cadastrada.');loadPage();return;}
    if(form.matches('.world-population-update-form')){for(const k of ['population_estimate','share_percent','x','y','influence_radius'])values[k]=Number(values[k]||0);await api(`/api/world/populations/${encodeURIComponent(form.dataset.populationId)}`,{method:'PATCH',body:values});toast('Distribuição populacional atualizada.');loadPage();return;}
    if(form.matches('.world-cultural-region-update-form')){try{values.traditions_json=JSON.parse(values.traditions_json||'[]');}catch{throw new Error('Tradições precisa conter um JSON válido.');}await api(`/api/world/cultural-regions/${encodeURIComponent(form.dataset.cultureId)}`,{method:'PATCH',body:values});toast('Área cultural atualizada.');loadPage();return;}
    if(form.getAttribute('id')==='world-cultural-region-form'){for(const k of ['traditions_json','polygon_json']){try{values[k]=JSON.parse(values[k]|| (k==='traditions_json'?'[]':'[]'));}catch{throw new Error(`O campo ${k} precisa conter JSON válido.`);}}await api('/api/world/cultural-regions',{method:'POST',body:values});toast('Área cultural cadastrada.');loadPage();return;}
    if(form.getAttribute('id')==='world-special-region-form'||form.matches('.world-special-region-update-form')){for(const k of ['polygon_json','rules_json','effects_json']){try{values[k]=JSON.parse(values[k]|| (k==='polygon_json'?'[]':'{}'));}catch{throw new Error(`O campo ${k} precisa conter JSON válido.`);}}values.polygon=values.polygon_json;delete values.polygon_json;values.intensity=Number(values.intensity||0);values.danger_level=Number(values.danger_level||0);if(form.id==='world-special-region-form'){await api('/api/world/special-regions',{method:'POST',body:values});toast('Região especial criada.');}else{await api(`/api/world/special-regions/${encodeURIComponent(form.dataset.specialRegionId)}`,{method:'PATCH',body:values});toast('Região especial atualizada.');}loadPage();return;}
    if(form.getAttribute('id')==='world-civilization-form'){values.population_estimate=Number(values.population_estimate||0);await api('/api/world/civilizations',{method:'POST',body:values});toast('Civilização cadastrada.');loadPage();return;}
    if(form.matches('.world-civilization-update-form')){values.population_estimate=Number(values.population_estimate||0);worldJsonField('reveal_conditions_json');await api(`/api/world/civilizations/${encodeURIComponent(form.dataset.civilizationId)}`,{method:'PATCH',body:values});toast('Civilização atualizada.');loadPage();return;}
    if(form.getAttribute('id')==='world-settlement-form'){for(const k of ['population_estimate','infrastructure','prosperity'])values[k]=Number(values[k]||0);for(const k of ['x','y'])if(values[k]==='')delete values[k];else values[k]=Number(values[k]);await api('/api/world/settlements',{method:'POST',body:values});toast('Assentamento criado e posicionado no território.');loadPage();return;}
    if(form.matches('.world-settlement-update-form')){for(const k of ['population_estimate','infrastructure','prosperity'])values[k]=Number(values[k]||0);for(const k of ['x','y'])values[k]=Number(values[k]);await api(`/api/world/settlements/${encodeURIComponent(form.dataset.settlementId)}`,{method:'PATCH',body:values});toast('Assentamento e localização atualizados.');loadPage();return;}
    if(form.getAttribute('id')==='world-rune-network-form'){await api('/api/world/rune-networks',{method:'POST',body:values});toast('Rede rúnica criada com dois pontos pareados.');loadPage();return;}
    if(form.getAttribute('id')==='world-entity-form'){for(const k of ['personality_json','behavior_json','lifecycle_json','reward_json'])worldJsonField(k);values.threat_level=Number(values.threat_level||1);await api('/api/world/entities',{method:'POST',body:values});toast('Criatura/entidade cadastrada.');loadPage();return;}
    if(form.matches('.world-entity-update-form')){for(const k of ['personality_json','behavior_json','lifecycle_json','reward_json'])worldJsonField(k);values.threat_level=Number(values.threat_level||1);await api(`/api/world/entities/${encodeURIComponent(form.dataset.entityId)}`,{method:'PATCH',body:values});toast('Entidade atualizada.');loadPage();return;}
    if(form.getAttribute('id')==='world-discovery-form'){for(const k of ['conditions_json','reward_json','reveals_json'])worldJsonField(k);for(const k of ['observation_dc','investigation_dc','magic_dc'])values[k]=Number(values[k]||0);await api('/api/world/discoveries',{method:'POST',body:values});toast('Descoberta cadastrada.');loadPage();return;}
    if(form.matches('.world-discovery-update-form')){for(const k of ['conditions_json','reward_json','reveals_json'])worldJsonField(k);for(const k of ['observation_dc','investigation_dc','magic_dc'])values[k]=Number(values[k]||0);await api(`/api/world/discoveries/${encodeURIComponent(form.dataset.discoveryId)}`,{method:'PATCH',body:values});toast('Descoberta atualizada.');loadPage();return;}
    if(form.matches('.world-discovery-record-form')){await api(`/api/world/discoveries/${encodeURIComponent(form.dataset.discoveryId)}/record`,{method:'POST',body:values});toast('Resultado da descoberta registrado no histórico.');loadPage();return;}
    if(form.getAttribute('id')==='world-map-update-form'){const id=values.id;delete values.id;await api(`/api/world/maps/${encodeURIComponent(id)}`,{method:'PATCH',body:values});toast('Mapa atualizado.');loadPage();return;}
    if(form.matches('.world-region-update-form')){for(const k of ['wealth','security','development','commerce','cost_of_living','crime'])values[k]=Number(values[k]||0);await api(`/api/world/regions/${encodeURIComponent(form.dataset.regionId)}`,{method:'PATCH',body:values});toast('Região atualizada.');loadPage();return;}
    if(form.matches('.harex-bank-edit-form')){for(const k of ['annual_interest','monthly_fee','service_fee','reputation'])values[k]=Number(values[k]||0);await api(`/api/harex/banks/${encodeURIComponent(form.dataset.bankId)}`,{method:'PATCH',body:values});toast('Condições do banco atualizadas.');loadPage();return;}
    if(form.getAttribute('id')==='world-generator-form'){const payload={...values};const target=$('#world-generator-preview');if(!target?.dataset.previewId||target.dataset.previewKey!==worldGeneratorPreparedKey({...payload,module_seed_revisions:JSON.parse(target.dataset.moduleSeedRevisions||'{}')}))throw new Error('Revise os dados e gere uma nova prévia antes de aprovar o mundo.');payload.module_seed_revisions=JSON.parse(target.dataset.moduleSeedRevisions||'{}');const preparedGeneration=worldPreparedGeneration?.key===worldGeneratorPreparedKey(payload)?worldPreparedGeneration.result:null;if(!preparedGeneration)throw new Error('A prévia preparada não está mais disponível. Gere a prévia novamente.');if(target)target.innerHTML=worldGeneratorProgressMarkup({stage:8,percent:97,phase:'server',label:'Aprovando a prévia e salvando o mundo no Hylex World'});const result=await api('/api/world/generator',{method:'POST',body:{...payload,preview_id:target.dataset.previewId,precomputedGeneration:preparedGeneration}});worldPreparedGeneration=null;state.selectedWorldMapId=result.id;state.worldZoom=1;toast(`Mundo gerado: ${result.summary.continents||result.summary.landmasses} continentes, ${result.summary.islands||0} ilhas, ${result.summary.territories} países/reinos, ${result.summary.geographicRegions||0} regiões geográficas, ${result.summary.localAreas||0} áreas locais, ${result.summary.biomes||0} biomas, ${result.lore?.populationGroups||0} grupos populacionais, ${result.lore?.civilizations||0} civilizações e ${result.lore?.culturalRegions||0} áreas culturais, ${result.lore?.settlements||0} assentamentos, ${result.lore?.runeNetworks||0} redes rúnicas, ${result.lore?.entities||0} entidades e ${result.lore?.discoveries||0} descobertas. Seed ${result.seed}.`);loadPage();return;}
    if(form.getAttribute('id')==='world-map-form'){await api('/api/world/maps',{method:'POST',body:values});state.selectedWorldMapId='';toast('Mapa adicionado ao Hylex World.');loadPage();return;}
    if(form.getAttribute('id')==='world-marker-form'){if(values.position_set!=='1')throw new Error('Escolha a posição do ponto clicando diretamente no mapa.');delete values.position_set;values.x=Number(values.x);values.y=Number(values.y);await api('/api/world/markers',{method:'POST',body:values});state.worldMarkerPicking=false;toast('Ponto de interesse adicionado.');loadPage();return;}
    if(form.getAttribute('id')==='world-region-form'){ for(const k of ['wealth','security','development','commerce','cost_of_living','crime'])values[k]=Number(values[k]||0);await api('/api/world/regions',{method:'POST',body:values});toast('Região cadastrada.');loadPage();return;}
    if(form.getAttribute('id')==='harex-pay-role-form'){values.hierarchy_order=Number(values.hierarchy_order||999);values.daily_salary=Number(values.daily_salary||0);values.stack_salary=form.elements.stack_salary.checked;await api('/api/harex/payroll/roles',{method:'POST',body:values});toast('Cargo remunerado salvo.');loadPage();return;}
    if(form.getAttribute('id')==='harex-pay-assignment-form'){await api('/api/harex/payroll/assignments',{method:'POST',body:values});toast('Cargo vinculado à pessoa.');loadPage();return;}
    if(form.getAttribute('id')==='harex-bank-form'){for(const k of ['annual_interest','monthly_fee','service_fee','reputation'])values[k]=Number(values[k]||0);await api('/api/harex/banks',{method:'POST',body:values});toast('Banco regional cadastrado.');loadPage();return;}
    if(form.getAttribute('id')==='harex-factor-form'){values.points=Number(values.points);await api('/api/harex/factors',{method:'POST',body:values});toast('Pontuação registrada com justificativa.');loadPage();return;}
    if(form.getAttribute('id')==='harex-approval-form'){values.approved=form.elements.approved.checked;values.manual_adjustment=Number(values.manual_adjustment||0);await api('/api/harex/approval',{method:'POST',body:values});toast('Perfil de crédito atualizado.');loadPage();return;}
    if(form.getAttribute('id')==='harex-loan-form'){values.principal=Number(values.principal);values.installments=Number(values.installments);await api('/api/harex/loans',{method:'POST',body:values});toast('Empréstimo liberado e registrado no livro-razão.');loadPage();return;}
    if(form.matches('.harex-criteria-form')){await api('/api/harex/criteria',{method:'PATCH',body:{id:form.dataset.criterion,...values,weight:Number(values.weight)}});toast('Critério atualizado.');loadPage();return;}
    if(form.getAttribute('id')==='wallet-form'){
      await api('/api/admin/wallet-transactions',{method:'POST',body:{...values,delta:Number(values.delta)}});toast('Movimentação registrada.');loadPage();return;
    }
    if(form.getAttribute('id')==='inventory-form'){
      await api('/api/admin/inventory',{method:'POST',body:{...values,quantity:Number(values.quantity)}});state.showInventoryForm=false;state.inventoryItemDetailsId='';toast('Item adicionado ao inventário.');loadPage();return;
    }
    if(form.getAttribute('id')==='recipe-form'){
      values.ingredients=(values.ingredients_text||'').split('\n').map(x=>x.trim()).filter(Boolean).map(line=>{const [item_name,quantity]=line.split('|').map(v=>v.trim());return {item_name,quantity:Number(quantity)}});delete values.ingredients_text;
      values.result_quantity=Number(values.result_quantity);await api('/api/admin/recipes',{method:'POST',body:values});toast('Receita cadastrada.');loadPage();return;
    }
    if(form.getAttribute('id')==='recipe-unlock-form'){
      await api('/api/admin/recipes/unlock',{method:'POST',body:values});toast('Receita desbloqueada para o personagem.');loadPage();return;
    }
    if(form.getAttribute('id')==='craft-form'){
      await api('/api/crafting',{method:'POST',body:values});toast('Crafting concluído.');loadPage();return;
    }
    if(form.getAttribute('id')==='creature-form'){
      values.hp=values.hp===''?null:Number(values.hp);try{values.stats=JSON.parse(values.stats_json||'{}')}catch{throw new Error('O campo de estatísticas precisa conter JSON válido.')}delete values.stats_json;
      await api('/api/admin/creatures',{method:'POST',body:values});toast('Criatura cadastrada.');loadPage();return;
    }
    if(form.getAttribute('id')==='mission-form'){
      values.objectives=(values.objectives_text||'').split('\n').map(x=>x.trim()).filter(Boolean);delete values.objectives_text;
      await api('/api/admin/missions',{method:'POST',body:values});toast('Missão cadastrada.');loadPage();return;
    }
    if(form.getAttribute('id')==='pet-form'){
      await api('/api/admin/pets',{method:'POST',body:values});toast('Pet cadastrado e vinculado.');loadPage();return;
    }
    if(form.getAttribute('id')==='pet-ability-form'){
      await api('/api/admin/pet-abilities',{method:'POST',body:values});toast('Habilidade adicionada ao pet.');loadPage();return;
    }
    if(form.getAttribute('id')==='scene-form'){
      values.character_ids=new FormData(form).getAll('character_ids');await api('/api/scenes',{method:'POST',body:values});toast('Cena criada.');loadPage();return;
    }
    if(form.getAttribute('id')==='round-form'){
      await api(`/api/scenes/${values.scene_id}/rounds`,{method:'POST',body:{...values,raw_roll:Number(values.raw_roll),modifier:Number(values.modifier)}});toast('Rodada registrada para revisão do Mestre.');loadPage();return;
    }
    if(form.getAttribute('id')==='card-skill-sheet-form'){
      const id=values.id;delete values.id;if(id)await api(`/api/admin/card-skill-sheets/${encodeURIComponent(id)}`,{method:'PATCH',body:values});else await api('/api/admin/card-skill-sheets',{method:'POST',body:values});state.showCardSkillSheetForm=false;state.cardSkillSheetEditId='';toast(id?'Ficha de habilidade atualizada.':'Ficha de habilidade cadastrada.');loadPage();return;
    }
    if(form.getAttribute('id')==='card-tree-direction-form'){
      await api(`/api/admin/card-skill-trees/${encodeURIComponent(values.tree_id)}`,{method:'PATCH',body:{direction:values.direction}});toast('Direção da árvore atualizada.');loadPage();return;
    }
    if(form.getAttribute('id')==='card-skill-tree-form'){
      await api('/api/admin/card-skill-trees',{method:'POST',body:values});state.showCardTreeForm=false;toast('Árvore criada.');loadPage();return;
    }
    if(form.getAttribute('id')==='card-skill-tree-node-form'){
      await api('/api/admin/card-skill-tree-nodes',{method:'POST',body:values});state.showCardTreeNodeForm=false;state.selectedCardTreeId=values.tree_id;toast('Habilidade adicionada à árvore.');loadPage();return;
    }
    if(form.getAttribute('id')==='card-skill-tree-edge-form'){
      await api('/api/admin/card-skill-tree-edges',{method:'POST',body:values});state.showCardTreeEdgeForm=false;state.selectedCardTreeId=values.tree_id;toast('Conexão criada.');loadPage();return;
    }
    if(form.getAttribute('id')==='card-form'){
      const requirements=(values.requirements_text||'').split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{const [title,description='',requirement_type='Geral',rule_page_id='']=line.split('|').map(x=>x.trim());return {title,description,requirement_type,rule_page_id};});
      const payload={...values,skill_sheet_ids:new FormData(form).getAll('skill_sheet_ids'),requirements};delete payload.requirements_text;
      await api('/api/admin/cards',{method:'POST',body:payload});state.showCardCatalogForm=false;toast('Ficha e Card cadastrados.');state.cardDetails=null;loadPage();return;
    }
    if(form.getAttribute('id')==='ownership-form'){
      await api('/api/admin/card-ownership',{method:'POST',body:{...values,make_active:values.make_active==='true'}});state.showCardOwnershipForm=false;toast('Card registrado na coleção.');loadPage();return;
    }
    if(form.getAttribute('id')==='rule-form'){
      values.is_published=form.elements.is_published.checked;
      const id=values.id;delete values.id;
      if(id) await api(`/api/admin/rules/${encodeURIComponent(id)}`,{method:'PATCH',body:values});
      else await api('/api/admin/rules',{method:'POST',body:values});
      state.ruleEditId=null;toast(id?'Explicação atualizada.':'Explicação publicada.');loadPage();return;
    }
    if(form.getAttribute('id')==='rule-category-form'){
      const id=values.id;delete values.id;values.sort_order=Number(values.sort_order||0);
      if(id) await api(`/api/admin/rules/categories/${encodeURIComponent(id)}`,{method:'PATCH',body:values});
      else await api('/api/admin/rules/categories',{method:'POST',body:values});
      state.ruleCategoryEditId=null;toast(id?'Categoria atualizada.':'Categoria criada.');loadPage();return;
    }
    if(form.getAttribute('id')==='team-form'){
      await api('/api/admin/teams',{method:'POST',body:values});toast('Time criado.');loadPage();return;
    }
    if(form.getAttribute('id')==='event-form'){
      const payload={...values,starts_at:new Date(values.starts_at).toISOString(),ends_at:values.ends_at?new Date(values.ends_at).toISOString():''};
      await api('/api/admin/events',{method:'POST',body:payload});toast('Evento criado.');loadPage();return;
    }
    if(form.getAttribute('id')==='profile-form'){
      values.whatsapp_visible=form.elements.whatsapp_visible.checked;
      await api('/api/profile',{method:'PATCH',body:values});state.profile=await api('/api/me');state.user=state.profile.user;applyPreferences(state.profile.preferences);toast('Perfil atualizado.');renderShell();return;
    }
  } catch(error){
    if(form.getAttribute('id')==='setup-form'){const box=$('#setup-error');if(box)box.innerHTML=`<div class="notice" role="alert"><strong>Não foi possível criar a conta.</strong><br>${esc(error.message)}<br><small>Confira também o estado de BOOTSTRAP_SECRET mostrado acima.</small></div>`;}
    else toast(error.message,true);
  } finally {if(submit){submit.disabled=false;submit.textContent=form.getAttribute('id')==='setup-form'?'Criar administrador':(form.getAttribute('id')==='login-form'?'Entrar':(form.getAttribute('id')==='world-generator-form'?'✓ Aprovar e criar mundo':'Salvar'));}}
});

document.addEventListener('change', event => {
  if(event.target.name==='scale'&&event.target.closest('#world-generator-form')){
    const defaults={'small-planet':[6000,'km'],'planet':[12742,'km'],'large-planet':[25000,'km'],'small-star':[500000,'km'],'star':[1392700,'km'],'giant-star':[100000000,'km'],'solar-system':[50000,'million-km']};
    const [value,unit]=defaults[event.target.value]||defaults.planet;
    const form=event.target.form;
    if(form?.elements.extent_value)form.elements.extent_value.value=value;
    if(form?.elements.extent_unit)form.elements.extent_unit.value=unit;
  }
  if(event.target.name==='subtype'&&event.target.closest('#world-biome-form,.world-biome-update-form')){
    const visibility=event.target.closest('form')?.querySelector('[name="visibility"]');
    if(visibility){visibility.value=event.target.value==='subterranean-runic-domain'?'secret':event.target.value==='phoenix-sanctuary'?'hinted':'public';}
  }
  if(event.target.id==='preference-theme'){const key=event.target.value;const accent=THEME_ACCENTS[key]||THEME_ACCENTS.crimson;if($('#preference-accent'))$('#preference-accent').value=accent;applyPreferences({...state.preferences,theme_key:key,accent_color:accent});}
  if(event.target.id==='preference-accent'){applyPreferences({...state.preferences,theme_key:$('#preference-theme')?.value||'crimson',accent_color:event.target.value});}
  if(event.target.name==='wallet_extract_user') { state.walletStatementUser=event.target.value; loadPage(); }
  if(event.target.name==='harex_target_user') { state.harexTargetPlayer=event.target.value; loadPage(); }
});

document.addEventListener('input', event => {
  if(event.target.id==='preference-zoom'){const value=Number(event.target.value);applyPreferences({...state.preferences,ui_zoom:value});if($('#settings-zoom-value'))$('#settings-zoom-value').textContent=`${value}%`; }
  if(event.target.id==='preference-accent'){applyPreferences({...state.preferences,theme_key:$('#preference-theme')?.value||'crimson',accent_color:event.target.value});}
  if(event.target.id==='player-search'){
    const term=event.target.value.trim().toLowerCase();
    document.querySelectorAll('.player-row').forEach(row=>row.style.display=row.dataset.search.includes(term)?'flex':'none');
  }
});

window.addEventListener('resize', () => document.querySelectorAll('[data-race-picker]').forEach(root => updateRacePicker(root, Number(root.dataset.activeIndex || 0))));

boot();
