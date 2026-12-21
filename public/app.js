const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app');
const state = { user: null, profile: null, page: 'dashboard', mode: localStorage.getItem('hylex.mode') === 'card' ? 'card' : 'scene', inventoryTargetCharacter: '', walletStatementUser: '', academyUrl: '', bootstrapConfigured: false, schemaReady: null, missingTables: [], missingColumns: [], cardDetails: null, ruleFocus: null, players: [], characters: [], characterAbilities: [], inventoryItems: [], sceneList: [], rules: [], createdPlayerCredential: null, selectedPlayerId: '', playerDetailTab: 'profile', playerCardOwnershipId: '', playerDetail: null };

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate = value => value ? new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z').toLocaleString('pt-BR', {dateStyle:'short',timeStyle:'short'}) : '—';
const fmtMoney = value => new Intl.NumberFormat('pt-BR').format(Number(value || 0));
const initials = value => String(value || 'H').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();

async function api(path, options = {}) {
  const opts = { credentials: 'same-origin', ...options, headers: { ...(options.headers || {}) } };
  if (options.body && typeof options.body !== 'string') {
    opts.headers['content-type'] = 'application/json';
    opts.body = JSON.stringify(options.body);
  }
  const response = await fetch(path, opts);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Erro ${response.status}`);
  return data;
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
    arcade:'<path d="M6 8h12a4 4 0 0 1 3.8 5l-1 3.5a2 2 0 0 1-3.2 1l-2.4-2H8.8l-2.4 2a2 2 0 0 1-3.2-1L2.2 13A4 4 0 0 1 6 8Z"/><path d="M8 11v4M6 13h4M16 12h.01M18 14h.01"/>',
    arena:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/>',
    teams:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/>',
    events:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3M8 17h7"/>',
    rules:'<path d="M5 3h11l3 3v15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 3v4h4M8 11h8M8 15h8"/>',
    audit:'<path d="M3 3v5h5M3.5 8A9 9 0 1 1 3 14"/><path d="M12 7v5l3 2"/>',
    profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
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
function racePickerMarkup(selected = 'Humano', metadata = {}) {
  const selectedRace = RACE_OPTIONS.some(r=>r.value===selected) ? selected : 'Humano';
  const selectedInfo = RACE_OPTIONS.find(r=>r.value===selectedRace);
  return `<div class="race-picker full" data-race-picker data-selected-race="${esc(selectedRace)}">
    <div class="race-picker-heading"><div><span class="eyebrow">ORIGEM DO PERSONAGEM</span><h3>Escolha sua raça</h3><p>Arraste os cards, use as setas ou selecione um dos cards laterais.</p></div><span class="race-picker-counter" data-race-counter>1 / ${RACE_OPTIONS.length}</span></div>
    <div class="race-stage" data-race-stage tabindex="0" role="group" aria-label="Seletor de raças. Use as setas do teclado para navegar.">
      <button class="race-arrow race-arrow-left" type="button" data-race-step="-1" aria-label="Raça anterior">${icon('chevronLeft',20)}</button>
      <div class="race-card-track">${RACE_OPTIONS.map((race,index)=>`<button type="button" class="race-choice" data-race-index="${index}" aria-label="Selecionar raça ${esc(race.title)}" aria-pressed="${race.value===selectedRace?'true':'false'}" style="--race-accent:${race.tone}">
        <div class="race-choice-art"><div class="race-orbit"></div><span class="race-choice-symbol">${icon(race.icon,46)}</span><span class="race-card-index">${String(index+1).padStart(2,'0')}</span><span class="race-card-class">RAÇA</span></div>
        <div class="race-choice-body"><span class="race-choice-kicker">HYLEX VERSE · ORIGEM</span><strong>${esc(race.title)}</strong><p>${esc(race.desc)}</p><span class="race-choice-predisposition">${esc(race.predispositions)}</span></div>
      </button>`).join('')}</div>
      <button class="race-arrow race-arrow-right" type="button" data-race-step="1" aria-label="Próxima raça">${icon('chevron',20)}</button>
    </div>
    <div class="race-selection-bar"><div><span>RAÇA SELECIONADA</span><strong data-race-selected-name>${esc(selectedInfo.title)}</strong><small data-race-selected-detail>${esc(selectedInfo.predispositions)}</small></div><div class="race-selection-hint">A raça orienta predisposições, mas não concede atributos, habilidades ou poderes gratuitamente.</div></div>
    <input type="hidden" name="race" value="${esc(selectedRace)}" data-race-value>
    <div class="race-meta-grid">
      ${field('Sub-raça / linhagem','sub_race','text',metadata.sub_race||'','maxlength="100" placeholder="'+esc(selectedInfo.subrace)+'"')}
      ${selectField('Tipo de existência','race_type',RACE_TYPES.map(v=>({value:v,label:v})),metadata.race_type||'Puro')}
      ${selectField('Categoria inicial','power_category',POWER_CATEGORIES.map(v=>({value:v,label:v})),metadata.power_category||'F-')}
    </div>
    <p class="hint race-rules-note">A categoria representa o poder atual. Evoluções como Dragão do Vazio são registradas durante o RPG e não alteram automaticamente a raça.</p>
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
  const subrace = root.querySelector('[name="sub_race"]'); if (subrace && !subrace.value) subrace.placeholder = activeInfo.subrace;
  root.dataset.activeIndex = String(active);
}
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
  });
}

async function boot() {
  try {
    const status = await api('/api/status');
    state.academyUrl = status.academyUrl || '';
    state.bootstrapConfigured = Boolean(status.bootstrapConfigured);
    state.schemaReady = status.schemaReady !== false;
    state.missingTables = Array.isArray(status.missingTables) ? status.missingTables : [];
    state.missingColumns = Array.isArray(status.missingColumns) ? status.missingColumns : [];
    if (!status.initialized) return renderSetup();
    if (state.missingColumns.length || state.missingTables.length) return renderMigrationRequired();
    try {
      const me = await api('/api/me');
      state.user = me.user; state.profile = me; if (me.mustChangePassword) return renderForcePasswordChange(); return renderShell();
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

const commonNav = [
  {section:'INÍCIO',items:[['dashboard','Visão geral']]},
  {section:'COMUNIDADE',items:[['players','Encontrar jogadores'],['rules','Regras e instruções']]},
  {section:'ADMINISTRAÇÃO',items:[['audit','Auditoria']]}
];
const modeNav = {
  scene:[{section:'CENA · NARRATIVA',items:[['character','Personagem e ficha'],['wallet-scene','Banco e extrato'],['inventory','Inventário'],['crafting','Crafting e receitas'],['bosses','Bosses e monstros'],['missions','Missões'],['pets','Pets e companheiros'],['scenes','Cenas e rodadas']]}],
  card:[{section:'CARD · COLEÇÃO',items:[['cards','Coleção e fichas'],['wallet-card','Banco e extrato'],['arcade','Arcade'],['arena','Arena semanal'],['teams','Times'],['events','Eventos']]}]
};
const pageModes = {character:'scene','wallet-scene':'scene',inventory:'scene',crafting:'scene',bosses:'scene',missions:'scene',pets:'scene',scenes:'scene',cards:'card','wallet-card':'card',arcade:'card',arena:'card',teams:'card',events:'card'};
const titles = {dashboard:'Visão geral',character:'Personagem de Cena',crafting:'Crafting e receitas',bosses:'Bosses e monstros',missions:'Missões',pets:'Pets','wallet-scene':'Banco de Cena', 'wallet-card':'Banco de Card',inventory:'Inventário',scenes:'Cenas',cards:'Coleção e fichas',arcade:'Arcade',arena:'Arena semanal',teams:'Times',events:'Eventos',players:'Encontrar jogadores',rules:'Regras e instruções',audit:'Auditoria',profile:'Meu perfil','player-detail':'Editar participante'};
function setMode(mode) {
  if (!['scene','card'].includes(mode)) return;
  state.mode = mode;
  localStorage.setItem('hylex.mode', mode);
  if (pageModes[state.page] && pageModes[state.page] !== mode) state.page = mode === 'scene' ? 'character' : 'cards';
  renderShell();
}
function renderShell() {
  const isMaster = state.user.role === 'master';
  const hidden = window.innerWidth > 760 && localStorage.getItem('hylex.sidebarHidden') === 'true';
  const collapsed = window.innerWidth > 760 && !hidden && localStorage.getItem('hylex.sidebarCollapsed') === 'true';
  const groups = [...commonNav.slice(0,1), ...modeNav[state.mode], ...commonNav.slice(1)];
  const visibleSections = groups.map(section=>`<div class="side-section">${section.section}</div><nav class="nav">${section.items.filter(([key])=>key!=='audit'||isMaster).map(([key,label])=>{
    const iconName = key.startsWith('wallet') ? 'wallet' : key;
    return `<button data-nav="${key}" data-tooltip="${esc(label)}" class="${state.page===key || (state.page==='player-detail' && key==='players')?'active':''}" title="${esc(label)}" aria-label="${esc(label)}"><span class="nav-icon">${icon(iconName,18)}</span><span class="nav-label">${label}</span></button>`;
  }).join('')}</nav>`).join('');
  app.innerHTML = `<div class="layout${collapsed?' sidebar-collapsed':''}${hidden?' sidebar-hidden':''}" id="app-layout"><aside class="sidebar" id="sidebar"><div class="side-brand-row"><div class="side-brand"><div class="brand-mark-mini">H</div><div class="brand-copy"><div class="brand">HYLEX VERSE</div><div class="subbrand">RPG MANAGEMENT SYSTEM</div></div></div><div class="sidebar-controls"><button class="sidebar-control" id="sidebar-collapse" title="Minimizar / expandir barra lateral" aria-label="Minimizar / expandir barra lateral">${icon('collapse',17)}</button><button class="sidebar-control close" id="sidebar-hide" title="Fechar barra lateral" aria-label="Fechar barra lateral">${icon('close',17)}</button></div></div>
    <div class="sidebar-mode-label">${state.mode==='scene'?'MODO CENA':'MODO CARD'}</div>${visibleSections}
    <div class="side-bottom"><div class="side-status"><strong>${isMaster?'MESTRE · JOGADOR':'MODO JOGADOR'}</strong><span>${esc(state.user.display_name)} • Conta protegida</span></div><button class="btn ghost small block logout-button" id="logout" title="Sair">${icon('logout',16)}<span class="nav-label">Sair</span></button></div>
    </aside><main class="main"><header class="topbar"><div class="topbar-left"><button class="btn ghost small mobile-menu" id="menu-toggle" aria-label="Abrir menu">${icon('menu',18)}</button><button class="btn ghost small sidebar-open" id="sidebar-open" aria-label="Expandir barra lateral" title="Expandir barra lateral">${icon('panel',18)}</button><div class="topbar-heading"><span class="topbar-kicker">HYLEX VERSE</span><h1>${esc(titles[state.page] || 'Hylex Verse')}</h1></div></div><div class="top-meta"><div class="mode-switch" role="group" aria-label="Alternar modalidade"><button type="button" data-mode-switch="card" class="${state.mode==='card'?'active card-active':''}">${icon('cardMode',15)}<span>Card</span></button><button type="button" data-mode-switch="scene" class="${state.mode==='scene'?'active scene-active':''}">${icon('sceneMode',15)}<span>Cena</span></button></div><button class="profile-avatar-button" data-nav="profile" title="Meu perfil" aria-label="Abrir meu perfil"><span class="avatar">${esc(initials(state.user.display_name))}</span><span class="profile-online"></span></button></div></header><section class="content" id="page-content"><div class="empty">Carregando...</div></section></main></div>`;
  loadPage();
}

async function loadPage() {
  const target = $('#page-content');
  target.innerHTML = `<div class="empty">Carregando informações...</div>`;
  try {
    let html = '';
    switch (state.page) {
      case 'dashboard': html = await pageDashboard(); break;
      case 'character': html = await pageCharacter(); break;
      case 'wallet-scene': html = await pageWallet('scene'); break;
      case 'wallet-card': html = await pageWallet('card'); break;
      case 'inventory': html = await pageInventory(); break;
      case 'crafting': html = await pageCrafting(); break;
      case 'bosses': html = await pageBosses(); break;
      case 'missions': html = await pageMissions(); break;
      case 'pets': html = await pagePets(); break;
      case 'scenes': html = await pageScenes(); break;
      case 'cards': html = await pageCards(); break;
      case 'arcade': html = pageArcade(); break;
      case 'arena': html = await pageArena(); break;
      case 'teams': html = await pageTeams(); break;
      case 'events': html = await pageEvents(); break;
      case 'players': html = await pagePlayers(); break;
      case 'player-detail': html = await pagePlayerDetail(); break;
      case 'rules': html = await pageRules(); break;
      case 'audit': html = await pageAudit(); break;
      case 'profile': html = pageProfile(); break;
      default: html = pageDashboard();
    }
    target.innerHTML = html;
    initRacePickers(target);
  } catch (error) { target.innerHTML = `<div class="notice">${esc(error.message)}</div>`; }
  document.querySelectorAll('[data-nav]').forEach(button => button.classList.toggle('active', button.dataset.nav === state.page || (state.page === 'player-detail' && button.dataset.nav === 'players')));
}

async function pageDashboard() {
  const d = await api('/api/dashboard');
  const c = d.counts;
  return `${pageHeader('CENTRAL DO UNIVERSO','Bem-vindo ao Hylex Verse', 'Acompanhe as duas modalidades do RPG em um único painel. Cena e Card mantêm fichas, bancos e progressões independentes.')}
    <div class="grid stats">
      ${stat('Participantes ativos',c.players,'Mestre também participa')}${stat('Personagens de Cena',c.sceneCharacters,'Fichas criadas')}${stat('Cenas em andamento',c.activeScenes,'Modo Cena')}${stat('Cards disponíveis',c.cards,'Modo Card')}
    </div>
    <div class="grid two" style="margin-top:16px"><div class="panel"><div class="panel-head"><h2>Entrar em uma modalidade</h2><span class="badge gold">Escolha seu modo</span></div><div class="grid two"><button class="mode-tile" data-nav="character"><span>⚔</span><strong>CENA</strong><small>Sobrevivência, exploração, crafting e evolução.</small></button><button class="mode-tile card-mode" data-nav="cards"><span>▧</span><strong>CARD</strong><small>Personagens da ficção, coleção, times e Arena.</small></button></div></div>
    <div class="panel"><div class="panel-head"><h2>Atalhos</h2><span class="badge">${c.upcomingEvents} eventos</span></div><div class="list"><button class="list-row" data-nav="players"><span class="row-main"><strong>Encontrar jogadores</strong><small>Localize pessoas e equipes</small></span><b>→</b></button><button class="list-row" data-nav="rules"><span class="row-main"><strong>Regras e instruções</strong><small>Consulte o guia do RPG</small></span><b>→</b></button><button class="list-row" data-nav="arena"><span class="row-main"><strong>Arena semanal</strong><small>Veja a ordem desta temporada</small></span><b>→</b></button></div></div></div>
    <div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Atividade administrativa recente</h2><span class="badge">${d.recent.length} registros</span></div>${d.recent.length?`<div class="list">${d.recent.map(a=>`<div class="list-row"><span class="row-main"><strong>${esc(a.action.replaceAll('_',' '))}</strong><small>${esc(a.actor || 'Sistema')} • ${esc(a.target_type)} • ${fmtDate(a.created_at)}</small></span></div>`).join('')}</div>`:empty('Nenhuma atividade registrada ainda.')}</div>`;
}
function stat(label,value,foot){return `<div class="stat"><div class="stat-label">${esc(label)}</div><div class="stat-value">${fmtMoney(value)}</div><div class="stat-foot">${esc(foot)}</div></div>`;}

async function pageCharacter() {
  const [d, abilityData, inventoryData] = await Promise.all([api('/api/characters'), api('/api/character-abilities'), api('/api/inventory')]);
  state.characters = d.characters; state.characterAbilities = abilityData.abilities || []; state.inventoryItems = inventoryData.items || [];
  const players = state.user.role==='master' ? await api('/api/admin/players') : null;
  const master = state.user.role === 'master';
  if (!d.characters.length) {
    const playerOptions = players ? players.players.map(p=>({value:p.id,label:p.display_name})) : [];
    return `${pageHeader('MODO CENA','Seu personagem','O personagem de Cena é criado pelo próprio jogador e possui evolução, atributos e inventário independentes.')}
      <div class="panel"><div class="panel-head"><h2>Criar personagem de Cena</h2></div><form id="scene-character-form" class="form-grid">${players?selectField('Vincular ao jogador','user_id',playerOptions):''}${field('Nome do personagem','name','text','','required')}${racePickerMarkup()}${field('Classe / caminho','character_class')}${field('Imagem (URL opcional)','image_url','url')}<div class="full">${textarea('História / descrição','backstory')}</div><div class="full"><button class="btn primary" type="submit">Criar ficha</button></div></form><p class="hint">A ficha inicia com HP 100, atributos principais em 10 e Vigor em 100.</p></div>`;
  }
  const attributeOptions = [{value:'hp',label:'HP atual'},{value:'hp_max',label:'HP máximo'},{value:'strength',label:'Força'},{value:'physical_resistance',label:'Resistência física'},{value:'vigor',label:'Vigor'},{value:'intelligence',label:'Inteligência'},{value:'perception',label:'Percepção'},{value:'hunger',label:'Fome'},{value:'thirst',label:'Sede'},{value:'sleep',label:'Sono'}];
  const cards = d.characters.map(ch=>{
    const abilities = state.characterAbilities.filter(a=>a.character_id===ch.id);
    const items = state.inventoryItems.filter(i=>i.character_id===ch.id);
    const abilityList = abilities.length ? `<div class="ability-list">${abilities.map(a=>`<div class="ability-row"><strong>${esc(a.name)}</strong><span class="badge">${esc(a.category||'Habilidade')}</span>${a.description?`<p class="hint">${esc(a.description)}</p>`:''}</div>`).join('')}</div>` : '<p class="hint">Nenhuma habilidade adicional cadastrada.</p>';
    return `<article class="panel scene-character-panel"><div class="character-card-head"><div><span class="eyebrow">${esc(ch.player_name || state.user.display_name)}</span><h2>${esc(ch.name)}</h2><p class="muted">${esc(ch.race || 'Raça não definida')}${ch.sub_race?' · '+esc(ch.sub_race):''} · ${esc(ch.race_type||'Puro')} · ${esc(ch.power_category||'F-')} · ${esc(ch.character_class || 'Classe não definida')}</p></div><span class="badge green">${esc(ch.state)}</span></div>${ch.image_url?`<img src="${esc(ch.image_url)}" alt="Personagem" class="scene-character-art" onerror="this.style.display='none'">`:''}<div class="stat-section-label">ATRIBUTOS</div><div class="grid three character-stat-grid">${miniStat('HP',ch.hp)}${miniStat('FOR',ch.strength)}${miniStat('RES',ch.physical_resistance)}${miniStat('VIG',ch.vigor)}${miniStat('INT',ch.intelligence)}${miniStat('PER',ch.perception)}</div><div class="stat-section-label">SOBREVIVÊNCIA</div><div class="grid three character-stat-grid">${miniStat('Fome',ch.hunger)}${miniStat('Sede',ch.thirst)}${miniStat('Sono',ch.sleep)}</div>${ch.backstory?`<p class="hint character-backstory">${esc(ch.backstory)}</p>`:''}<div class="character-subsection"><div class="panel-head"><h3>Habilidades</h3><span class="badge">${abilities.length}</span></div>${abilityList}</div><div class="character-subsection"><div class="panel-head"><h3>Inventário</h3><span class="badge">${items.length} tipos de item</span></div>${items.length?`<div class="mini-inventory">${items.map(i=>`<div><span>${esc(i.item_name)}</span><strong>× ${i.quantity}</strong></div>`).join('')}</div>`:'<p class="hint">Nenhum item registrado.</p>'}</div><div class="character-actions"><button class="btn secondary small" data-copy-character="${ch.id}">${icon('clipboard',15)} Copiar FP + Inventário</button>${master?`<button class="btn ghost small" data-inventory-character="${ch.id}">${icon('inventory',15)} Adicionar item</button>`:''}</div>${master?`<details class="master-character-tools"><summary>${icon('wand',15)} Ferramentas do Mestre</summary><div class="master-tools-content"><form class="quick-adjust-form form-grid" data-character-adjust="${ch.id}">${selectField('Atributo','field',attributeOptions)}${field('Pontos (+/-)','delta','number','1','step="1" required')}<div class="full"><button class="btn secondary small">Aplicar ajuste</button></div></form><div class="divider"></div><form class="ability-form form-grid" data-character-ability="${ch.id}"><input type="hidden" name="character_id" value="${ch.id}">${field('Nome da habilidade','name','text','','required')}${field('Categoria','category','text','Habilidade')}<div class="full">${textarea('Descrição / funcionamento','description')}</div><div class="full"><button class="btn primary small">Adicionar habilidade</button></div></form></div></details>`:''}</article>`;
  }).join('');
  return `${pageHeader('MODO CENA','Personagens e fichas','Consulte, copie e administre fichas completas. O Mestre pode ajustar atributos, adicionar habilidades e encaminhar itens ao inventário.')}
    <div class="character-grid">${cards}</div>
    ${master?`<div class="panel" style="margin-top:16px"><h2>Cadastrar personagem para outro jogador</h2><form id="scene-character-form" class="form-grid">${selectField('Jogador','user_id',players.players.filter(p=>!d.characters.some(c=>c.user_id===p.id)).map(p=>({value:p.id,label:p.display_name})))}${field('Nome do personagem','name','text','','required')}${racePickerMarkup()}${field('Classe / caminho','character_class')}${field('Imagem (URL)','image_url','url')}<div class="full">${textarea('História / descrição','backstory')}</div><div class="full"><button class="btn primary">Criar ficha</button></div></form></div>
    <div class="panel" style="margin-top:16px"><h2>Registrar padrão de atributo secreto</h2><p class="hint">Somente o Mestre pode consultar e registrar estas observações. Não são exibidas aos jogadores.</p><form id="secret-form" class="form-grid">${selectField('Personagem','character_id',d.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name}`})))}${selectField('Atributo observado','attribute_key',[{value:'vitalidade',label:'Vitalidade'},{value:'resistencia_a_dor',label:'Resistência à dor'},{value:'ossos_reforcados',label:'Ossos reforçados'},{value:'controle_de_si',label:'Controle de si'},{value:'instinto',label:'Instinto'},{value:'precisao',label:'Precisão'}])}<div class="full">${textarea('Observação confidencial','observation','','required')}</div><div class="full"><button class="btn secondary">Registrar observação secreta</button></div></form><div class="divider"></div><h3>Desbloqueio aprovado pelo Mestre</h3><form id="secret-unlock-form" class="form-grid">${selectField('Personagem','character_id',d.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name}`})))}${selectField('Atributo','attribute_key',[{value:'vitalidade',label:'Vitalidade'},{value:'resistencia_a_dor',label:'Resistência à dor'},{value:'ossos_reforcados',label:'Ossos reforçados'},{value:'controle_de_si',label:'Controle de si'},{value:'instinto',label:'Instinto'},{value:'precisao',label:'Precisão'}])}<div class="full">${textarea('Justificativa / observação do Mestre','notes')}</div><div class="full"><button class="btn primary">Confirmar desbloqueio</button></div></form></div>`:''}`;
}
function miniStat(label,value){return `<div style="padding:9px;background:#0c1421;border-radius:10px"><div class="muted" style="font-size:9px">${label}</div><strong style="font:600 15px Orbitron">${value ?? '—'}</strong></div>`;}

async function pageWallet(mode) {
  const d = await api('/api/wallets'); const isScene=mode==='scene'; const balance=isScene?d.scene:d.card;
  const admin = state.user.role==='master';
  const players=admin?await api('/api/admin/players'):null; const allWallets=admin?await api(`/api/admin/wallets?mode=${mode}`):null;
  let statement = {transactions:d.transactions.filter(x=>x.mode===mode), user:null};
  if (admin && players.players.length) {
    if (!players.players.some(p=>p.id===state.walletStatementUser)) state.walletStatementUser=players.players[0].id;
    if (state.walletStatementUser) statement=await api(`/api/admin/wallet-transactions?mode=${mode}&user_id=${encodeURIComponent(state.walletStatementUser)}&limit=250`);
  }
  const statementRows = statement.transactions || [];
  return `${pageHeader(isScene?'MODO CENA':'MODO CARD',isScene?'Banco de Cena':'Banco de Card',`Consulte saldo e extrato detalhado. A economia de ${isScene?'Cena':'Card'} é independente da outra modalidade.`)}
    <div class="grid two"><div class="stat"><div class="stat-label">SALDO DISPONÍVEL</div><div class="stat-value">${fmtMoney(balance)}</div><div class="stat-foot">Créditos internos · ${isScene?'Cena':'Card'}</div></div><div class="panel bank-separation"><span class="eyebrow">ECONOMIAS INDEPENDENTES</span><h2>${isScene?'Banco de Card':'Banco de Cena'}</h2><p class="hint">${isScene?`Seu saldo na modalidade Card é ${fmtMoney(d.card)} créditos. Ele não é compartilhado com Cena.`:`Seu saldo na modalidade Cena é ${fmtMoney(d.scene)} créditos. Ele não é compartilhado com Card.`}</p></div></div>
    ${admin?`<div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Registrar movimentação</h2><span class="badge gold">Somente Mestre</span></div><form id="wallet-form" class="form-grid">${selectField('Jogador','user_id',players.players.map(p=>({value:p.id,label:p.display_name})))}${field('Valor (+ crédito / - débito)','delta','number','0','required step="1"')}${field('Motivo','reason','text','','required')}<div class="full"><input type="hidden" name="mode" value="${mode}"><button class="btn primary">Confirmar movimentação</button></div></form></div>`:''}
    ${admin?`<div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Saldo das contas</h2><span class="badge">${allWallets.wallets.length} jogadores</span></div>${allWallets.wallets.length?`<div class="table-wrap"><table class="table"><thead><tr><th>Jogador</th><th>Usuário</th><th>Saldo ${isScene?'Cena':'Card'}</th></tr></thead><tbody>${allWallets.wallets.map(w=>`<tr><td>${esc(w.display_name)}</td><td>@${esc(w.username)}</td><td>${fmtMoney(w.balance)}</td></tr>`).join('')}</tbody></table></div>`:empty('Nenhuma carteira cadastrada.')}</div>`:''}
    <div class="panel bank-statement" style="margin-top:15px"><div class="panel-head"><div><span class="eyebrow">MOVIMENTAÇÕES</span><h2>Extrato da conta</h2></div><span class="badge">${statementRows.length} registros</span></div>${admin?`<div class="statement-filter">${selectField('Conta do jogador','wallet_extract_user',players.players.map(p=>({value:p.id,label:`${p.display_name} (@${p.username})`})),state.walletStatementUser)}</div><p class="hint">Selecione uma conta para consultar créditos, débitos, motivos e saldo após cada movimentação.</p>`:`<p class="hint">Este extrato mostra as movimentações da sua própria conta.</p>`}${statementRows.length?`<div class="table-wrap"><table class="table"><thead><tr><th>Data</th><th>Descrição / motivo</th><th>Movimentação</th><th>Saldo após</th><th>Registrado por</th></tr></thead><tbody>${statementRows.map(t=>`<tr><td>${fmtDate(t.created_at)}</td><td>${esc(t.reason)}</td><td class="${t.delta>=0?'money-positive':'money-negative'}">${t.delta>0?'+':''}${fmtMoney(t.delta)}</td><td>${fmtMoney(t.balance_after)}</td><td>${esc(t.created_by_name||'Sistema')}</td></tr>`).join('')}</tbody></table></div>`:empty('Ainda não há movimentações nesta conta.')}</div>`;
}

async function pageInventory() {
  const [d,charData]=await Promise.all([api('/api/inventory'),api('/api/characters')]); const chars=charData.characters; state.characters=chars;
  return `${pageHeader('MODO CENA','Inventário','Itens e recursos pertencem aos personagens de Cena. O Mestre registra concessões e perdas.')}
    ${state.user.role==='master'?`<div class="panel"><div class="panel-head"><h2>Adicionar item</h2><span class="badge gold">Mestre</span></div><form id="inventory-form" class="form-grid">${selectField('Personagem','character_id',chars.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`})),state.inventoryTargetCharacter)}${field('Nome do item','item_name','text','','required')}${field('Categoria','category','text','Recurso')}${field('Quantidade','quantity','number','1','min="1" required')}<div class="full">${textarea('Descrição','description')}</div><div class="full"><button class="btn primary">Adicionar ao inventário</button></div></form></div>`:''}
    <div class="panel" style="margin-top:15px"><div class="panel-head"><h2>Itens registrados</h2><span class="badge">${d.items.length}</span></div>${d.items.length?`<div class="table-wrap"><table class="table"><thead><tr><th>Personagem</th>${state.user.role==='master'?'<th>Jogador</th>':''}<th>Item</th><th>Categoria</th><th>Quantidade</th><th>Descrição</th></tr></thead><tbody>${d.items.map(i=>`<tr><td>${esc(i.character_name)}</td>${state.user.role==='master'?`<td>${esc(i.player_name)}</td>`:''}<td>${esc(i.item_name)}</td><td>${esc(i.category)}</td><td>${i.quantity}</td><td>${esc(i.description)}</td></tr>`).join('')}</tbody></table></div>`:empty('Nenhum item cadastrado ainda.')}</div>`;
}

async function pageCrafting() {
  const [data, chars] = await Promise.all([api('/api/recipes'), api('/api/characters')]);
  state.characters = chars.characters;
  const master = state.user.role === 'master';
  return `${pageHeader('MODO CENA','Crafting e receitas','Receitas precisam ser desbloqueadas pelo Mestre. O sistema verifica ingredientes e ferramentas antes de fabricar.')}
    ${master?`<div class="grid two"><div class="panel"><h2>Cadastrar receita</h2><form id="recipe-form" class="form-grid">${field('Nome da receita','name','text','','required')}${field('Ferramenta necessária (opcional)','tool_required')}${field('Item produzido','result_item_name','text','','required')}${field('Categoria do resultado','result_category','text','Item')}${field('Quantidade produzida','result_quantity','number','1','min="1"')}${textarea('Ingredientes (um por linha: nome | quantidade)','ingredients_text','','required')}<div class="full">${textarea('Descrição','description')}${textarea('Descrição do resultado','result_description')}</div><div class="full"><button class="btn primary">Cadastrar receita</button></div></form></div><div class="panel"><h2>Desbloquear receita</h2><form id="recipe-unlock-form" class="form-grid">${selectField('Personagem','character_id',chars.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`})))}${selectField('Receita','recipe_id',data.recipes.map(r=>({value:r.id,label:r.name})))}<div class="full">${textarea('Observação','note')}</div><div class="full"><button class="btn secondary">Liberar para personagem</button></div></form></div></div>`:''}
    ${data.recipes.length?`<div class="grid two" style="margin-top:15px">${data.recipes.map(r=>`<div class="panel"><div class="panel-head"><h2>${esc(r.name)}</h2><span class="badge ${r.unlocked?'green':'gold'}">${master?'Catálogo':r.unlocked?'Desbloqueada':'Bloqueada'}</span></div><p class="muted">${esc(r.description||'Sem descrição.')}</p><p class="hint"><strong>Ingredientes:</strong> ${r.ingredients.map(i=>`${esc(i.item_name)} × ${i.quantity}`).join(', ')}</p><p class="hint"><strong>Ferramenta:</strong> ${esc(r.tool_required||'Nenhuma')}</p><p class="hint"><strong>Resultado:</strong> ${esc(r.result_item_name)} × ${r.result_quantity}</p></div>`).join('')}</div>`:empty('Nenhuma receita disponível ou desbloqueada.')}
    <div class="panel" style="margin-top:15px"><h2>${master?'Executar crafting em nome de um personagem':'Fabricar item'}</h2><form id="craft-form" class="form-grid">${master?selectField('Personagem','character_id',chars.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`}))):''}${selectField('Receita','recipe_id',data.recipes.map(r=>({value:r.id,label:r.name})))}<div class="full"><button class="btn primary">Fabricar</button></div></form><p class="hint">O servidor verifica desbloqueio, ingredientes e ferramenta. Se faltar qualquer recurso, a operação é recusada sem consumir itens.</p></div>`;
}

async function pageBosses() {
  const d=await api('/api/creatures'); const master=state.user.role==='master';
  return `${pageHeader('MODO CENA','Bosses e monstros','Banco de criaturas do universo. Fichas, capacidades, resistências, fraquezas e drops são cadastrados pelo Mestre.')}
    ${master?`<div class="panel"><h2>Cadastrar criatura</h2><form id="creature-form" class="form-grid">${field('Nome','name','text','','required')}${selectField('Tipo','creature_type',[{value:'monster',label:'Monstro'},{value:'boss',label:'Boss'}])}${field('HP (opcional)','hp','number')}${selectField('Visibilidade','status',[{value:'hidden',label:'Oculto'},{value:'discovered',label:'Descoberto'},{value:'defeated',label:'Derrotado'}])}<div class="full">${textarea('Descrição','description')}${textarea('Atributos / estatísticas (JSON)','stats_json','{}')}${textarea('Habilidades','abilities_text')}${textarea('Resistências','resistances_text')}${textarea('Fraquezas','weaknesses_text')}${textarea('Drops possíveis','drops_text')}</div><div class="full"><button class="btn primary">Cadastrar criatura</button></div></form></div>`:''}
    <div class="grid two" style="margin-top:15px">${d.creatures.length?d.creatures.map(c=>`<div class="panel"><div class="panel-head"><div><span class="eyebrow">${c.creature_type==='boss'?'BOSS':'MONSTRO'}</span><h2 style="margin-top:4px">${esc(c.name)}</h2></div><span class="badge ${c.status==='defeated'?'green':c.status==='hidden'?'red':'gold'}">${esc(c.status)}</span></div><p class="muted">${esc(c.description)}</p><p class="hint">HP: ${c.hp??'Não informado'}</p><div class="divider"></div><p class="hint"><strong>Habilidades:</strong><br>${esc(c.abilities_text||'—')}</p><p class="hint"><strong>Resistências:</strong> ${esc(c.resistances_text||'—')}</p><p class="hint"><strong>Fraquezas:</strong> ${esc(c.weaknesses_text||'—')}</p><p class="hint"><strong>Drops:</strong> ${esc(c.drops_text||'—')}</p>${master?`<div class="inline"><button class="btn small secondary" data-creature-status="${c.id}" data-next-status="discovered">Marcar descoberto</button><button class="btn small primary" data-creature-status="${c.id}" data-next-status="defeated">Marcar derrotado</button></div>`:''}</div>`).join(''):empty('Nenhuma criatura cadastrada ou descoberta.')}</div>`;
}

async function pageMissions() {
  const d=await api('/api/missions'); const master=state.user.role==='master';
  return `${pageHeader('MODO CENA','Missões','Gerencie objetivos, requisitos, dificuldade e recompensas. A conclusão narrativa continua sob controle do Mestre.')}
    ${master?`<div class="panel"><h2>Criar missão</h2><form id="mission-form" class="form-grid">${field('Título','title','text','','required')}${field('Dificuldade','difficulty')}${selectField('Tipo','mission_type',[{value:'main',label:'Principal'},{value:'secondary',label:'Secundária'},{value:'secret',label:'Secreta'},{value:'group',label:'Coletiva'}])}${selectField('Visibilidade / estado','status',[{value:'available',label:'Disponível'},{value:'hidden',label:'Oculta'},{value:'active',label:'Em andamento'}])}<div class="full">${textarea('Descrição','description')}${textarea('Objetivos (um por linha)','objectives_text')}${textarea('Requisitos','requirements')}${textarea('Recompensas','rewards_text')}</div><div class="full"><button class="btn primary">Criar missão</button></div></form></div>`:''}
    <div class="grid two" style="margin-top:15px">${d.missions.length?d.missions.map(m=>{let objectives=[];try{objectives=JSON.parse(m.objectives_json||'[]')}catch{}return `<div class="panel"><div class="panel-head"><span class="badge gold">${esc(m.mission_type)}</span><span class="badge ${m.status==='completed'?'green':''}">${esc(m.status)}</span></div><h2>${esc(m.title)}</h2><p class="muted">${esc(m.description)}</p><p class="hint">Dificuldade: ${esc(m.difficulty||'Não definida')}</p>${objectives.length?`<ul class="hint">${objectives.map(o=>`<li>${esc(o)}</li>`).join('')}</ul>`:''}<p class="hint"><strong>Requisitos:</strong> ${esc(m.requirements||'—')}</p><p class="hint"><strong>Recompensas:</strong> ${esc(m.rewards_text||'—')}</p>${!master&&!m.joined&&['available','active'].includes(m.status)?`<button class="btn secondary small" data-mission-join="${m.id}">Participar</button>`:m.joined?'<span class="badge green">Você participa</span>':''}${master?`<div class="inline"><button class="btn small secondary" data-mission-status="${m.id}" data-next-status="completed">Concluir</button><button class="btn small ghost" data-mission-status="${m.id}" data-next-status="failed">Marcar falha</button></div>`:''}</div>`}).join(''):empty('Nenhuma missão publicada.')}</div>`;
}

async function pagePets() {
  const [d,chars]=await Promise.all([api('/api/pets'),api('/api/characters')]); state.characters=chars.characters; const master=state.user.role==='master';
  return `${pageHeader('MODO CENA','Pets e companheiros','Cada pet possui vínculo explícito com um personagem. A classificação de pet é separada de outros vínculos narrativos.')}
    ${master?`<div class="panel"><h2>Cadastrar e vincular pet</h2><form id="pet-form" class="form-grid">${field('Nome','name','text','','required')}${field('Espécie','species')}${selectField('Personagem proprietário','character_id',chars.characters.map(c=>({value:c.id,label:`${c.name} — ${c.player_name||''}`})))}${field('Tipo de vínculo','relationship','text','pet')}<div class="full">${textarea('Descrição','description')}${textarea('Capacidades','capabilities_text')}${textarea('Restrições','restrictions_text')}</div><div class="full"><button class="btn primary">Cadastrar e vincular</button></div></form></div>`:''}
    <div class="grid two" style="margin-top:15px">${d.pets.length?d.pets.map(p=>`<div class="panel"><div class="panel-head"><h2>${esc(p.name)}</h2><span class="badge">${esc(p.relationship||'pet')}</span></div><p class="muted">${esc(p.species||'Espécie não informada')} • ${esc(p.character_name||'Personagem não vinculado')}</p>${master?`<p class="hint">Jogador: ${esc(p.player_name||'—')}</p>`:''}<p class="hint">${esc(p.description)}</p><p class="hint"><strong>Capacidades:</strong> ${esc(p.capabilities_text||'—')}</p><p class="hint"><strong>Restrições:</strong> ${esc(p.restrictions_text||'—')}</p></div>`).join(''):empty('Nenhum pet cadastrado.')}</div>`;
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

async function pageCards() {
  const d=await api('/api/cards');
  const master=state.user.role==='master';
  return `${pageHeader('MODO CARD','Coleção e fichas','Consulte personagens da ficção, requisitos clicáveis e cards que pertencem à sua coleção.')}
    ${master?`<div class="panel" style="margin-bottom:15px"><div class="panel-head"><h2>Cadastrar card no catálogo</h2><span class="badge gold">Mestre</span></div><form id="card-form" class="form-grid">${field('Nome do personagem','name','text','','required')}${field('Universo / franquia','franchise')}${field('Imagem (URL)','image_url','url')}${field('Raridade','rarity') }<div class="full">${textarea('Descrição','description')}</div><div class="full">${textarea('Ficha / habilidades / capacidades','ficha')}</div><div class="full">${textarea('Requisitos (um por linha: título | descrição | categoria | ID da regra opcional)','requirements_text')}</div><div class="full"><button class="btn primary">Cadastrar personagem</button></div></form></div>`:''}
    <div class="card-grid">${d.cards.length?d.cards.map(c=>`<article class="character-card"><div class="card-art">${c.image_url?`<img src="${esc(c.image_url)}" alt="${esc(c.name)}" onerror="this.remove();this.parentElement.textContent='${esc(initials(c.name))}'">`:esc(initials(c.name))}</div><div class="card-body"><div class="inline" style="justify-content:space-between"><h3>${esc(c.display_name||c.name)}</h3>${c.owned?'<span class="badge green">Possui</span>':'<span class="badge">Catálogo</span>'}</div><p>${esc(c.franchise||'Universo não informado')} • ${esc(c.rarity||'Sem raridade')}</p><div class="card-actions"><button class="btn secondary small" data-card-details="${c.id}">Ver ficha e requisitos</button>${c.owned?(c.active?'<span class="badge gold">Ativo</span>':`<button class="btn primary small" data-card-activate="${c.id}">Ativar</button>`):''}</div></div></article>`).join(''):empty('Nenhum personagem foi cadastrado no catálogo.')}</div>
    ${state.cardDetails?`<div class="panel" style="margin-top:18px" id="card-detail"><div class="panel-head"><h2>${esc(state.cardDetails.ownership?.custom_name||state.cardDetails.card.name)}</h2><button class="btn ghost small" data-close-card>Fechar</button></div><p class="muted">${esc(state.cardDetails.card.franchise)}</p><p>${esc(state.cardDetails.card.description)}</p><div class="divider"></div><h3>Ficha e capacidades</h3><p class="hint" style="white-space:pre-wrap">${esc(state.cardDetails.card.ficha||'Ficha ainda não cadastrada.')}</p>${state.cardDetails.owned?`<div class="divider"></div><h3>Personalizações registradas pelo Mestre</h3><div class="grid three">${state.cardDetails.custom?.attributes?.length?`<div><strong>Atributos</strong><div class="list">${state.cardDetails.custom.attributes.map(x=>`<div class="list-row"><strong>${esc(x.name)}</strong><span>${esc(x.value)}</span></div>`).join('')}</div></div>`:''}${state.cardDetails.custom?.abilities?.length?`<div><strong>Habilidades</strong><div class="list">${state.cardDetails.custom.abilities.map(x=>`<div class="list-row"><div class="row-main"><strong>${esc(x.name)}</strong><small>${esc(x.category)} • ${esc(x.description||'')}</small></div></div>`).join('')}</div></div>`:''}${state.cardDetails.custom?.items?.length?`<div><strong>Itens</strong><div class="list">${state.cardDetails.custom.items.map(x=>`<div class="list-row"><div class="row-main"><strong>${esc(x.name)} × ${x.quantity}</strong><small>${esc(x.description||'')}</small></div></div>`).join('')}</div></div>`:''}</div>`:''}<div class="divider"></div><h3>Requisitos</h3>${state.cardDetails.requirements.length?state.cardDetails.requirements.map(r=>`<div><button class="req-link" data-requirement-rule="${esc(r.rule_page_id||'')}" data-requirement-url="${esc(r.external_url||'')}"><strong>${esc(r.title)}</strong><br><small>${esc(r.requirement_type)} • ${esc(r.description)}</small><br><small style="color:var(--blue)">${r.rule_title?'Abrir regra: '+esc(r.rule_title):r.external_url?'Abrir referência externa':'Requisito cadastrado'}</small></button></div>`).join(''):empty('Nenhum requisito cadastrado.')}</div>`:''}
    ${master?`<div class="panel" style="margin-top:18px"><h2>Registrar card comprado / adquirido</h2><form id="ownership-form" class="form-grid">${selectField('Jogador','user_id',(await api('/api/admin/players')).players.map(p=>({value:p.id,label:p.display_name})))}${selectField('Card','card_id',d.cards.map(c=>({value:c.id,label:c.name})))}${field('Observação','note')}${selectField('Definir como ativo?','make_active',[{value:'false',label:'Não'},{value:'true',label:'Sim'}])}<div class="full"><button class="btn primary">Registrar propriedade</button></div></form></div>`:''}`;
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

async function pageTeams() {
  const d=await api('/api/teams'); const players=state.user.role==='master'?await api('/api/admin/players'):null;
  return `${pageHeader('MODO CARD','Times','Organize os jogadores em equipes, defina lideranças e acompanhe a composição.')}
    ${state.user.role==='master'?`<div class="panel"><h2>Criar time</h2><form id="team-form" class="form-grid">${field('Nome do time','name','text','','required')}${selectField('Líder','leader_user_id',[{value:'',label:'Sem líder definido'},...players.players.map(p=>({value:p.id,label:p.display_name}))])}<div class="full">${textarea('Descrição','description')}</div><div class="full"><button class="btn primary">Criar time</button></div></form></div>`:''}
    <div class="grid two" style="margin-top:15px">${d.teams.length?d.teams.map(t=>`<div class="panel"><div class="panel-head"><h2>${esc(t.name)}</h2><span class="badge">${t.member_count} membros</span></div><p class="muted">${esc(t.description||'Sem descrição.')}</p><p class="hint">Líder: ${esc(t.leader||'Não definido')}</p><p class="hint">Membros: ${esc(t.member_names||'Ainda não há membros')}</p>${t.is_member?'<span class="badge green">Você participa</span>':`<button class="btn secondary small" data-team-join="${t.id}">Entrar no time</button>`}</div>`).join(''):empty('Nenhum time cadastrado.')}</div>`;
}

async function pageEvents() {
  const d=await api('/api/events'); const teams=state.user.role==='master'?await api('/api/teams'):null;
  return `${pageHeader('MODO CARD','Calendário de eventos','Organize datas, horários, requisitos, equipes e participação dos jogadores.')}
    ${state.user.role==='master'?`<div class="panel"><h2>Criar evento</h2><form id="event-form" class="form-grid">${field('Nome do evento','title','text','','required')}${field('Início','starts_at','datetime-local','','required')}${field('Término','ends_at','datetime-local')}${field('Local / modalidade','location')}${selectField('Equipe (opcional)','team_id',[{value:'',label:'Aberto a todos'},...teams.teams.map(t=>({value:t.id,label:t.name}))])}<div class="full">${textarea('Descrição','description')}${textarea('Requisitos','requirements')}</div><div class="full"><button class="btn primary">Criar evento</button></div></form></div>`:''}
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
    <div class="panel player-directory"><div class="player-directory-heading"><div><span class="eyebrow">DIRETÓRIO</span><h2>Participantes do Hylex Verse</h2><p class="hint">${state.user.role==='master'?'Selecione “Editar Perfil” para administrar os dados e os dois personagens de qualquer conta, inclusive a sua.':'Consulte os perfis públicos dos participantes.'}</p></div><span class="badge">${players.length} contas</span></div><div class="field"><label for="player-search">Pesquisar por jogador ou personagem</label><input id="player-search" placeholder="Nome, usuário, personagem de Cena, Card ou time..."></div><div class="list" id="players-list">${players.length?players.map(p=>playerRow(p)).join(''):empty('Nenhum participante cadastrado.')}</div></div>`;
}
function playerRow(p){
  const phone=p.whatsapp?String(p.whatsapp).replace(/[^0-9]/g,''):'';
  const roleLabel=p.role==='master'?'MESTRE · JOGADOR':'JOGADOR';
  const isMe=p.id===state.user.id;
  return `<article class="list-row player-row" data-search="${esc([p.display_name,p.username,p.scene_name,p.card_name,p.team_name,p.role].join(' ').toLowerCase())}">
    <div class="player-row-main"><div class="player-row-avatar">${esc(initials(p.display_name))}</div><div class="row-main"><div class="player-name-line"><strong>${esc(p.display_name)}</strong><span class="badge ${p.role==='master'?'gold':'green'}">${roleLabel}</span>${isMe?'<span class="badge purple">VOCÊ</span>':''}${p.status!=='active'?`<span class="badge">${esc(p.status)}</span>`:''}</div>
      <small>@${esc(p.username)}${isMe?' • Sua conta':''}</small><div class="player-character-chips"><span>${icon('sceneMode',12)} Cena: <b>${esc(p.scene_name||'Não criado')}</b></span><span>${icon('cardMode',12)} Card: <b>${esc(p.card_name||'Não escolhido')}</b></span>${p.team_name?`<span>${icon('teams',12)} ${esc(p.team_name)}</span>`:''}</div></div></div>
    <div class="inline player-row-actions">${p.whatsapp&&phone?`<a class="btn secondary small" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>`:'<span class="badge">Contato privado</span>'}
      ${state.user.role==='master'?`<button class="btn primary small" data-edit-player="${esc(p.id)}">${icon('profile',14)} Editar Perfil</button>${p.role==='player'?`<button class="btn ghost small" data-reset-temp="${esc(p.id)}" title="Gerar nova senha provisória">Nova senha</button>`:''}`:''}</div>
  </article>`;
}
async function pagePlayerDetail(){
  if(state.user.role!=='master') return empty('Acesso exclusivo do Mestre.');
  if(!state.selectedPlayerId) return empty('Selecione um jogador no diretório.');
  const d=await api(`/api/admin/players/${encodeURIComponent(state.selectedPlayerId)}`);
  state.playerDetail=d;
  if(!d.ownedCards.some(c=>c.ownership_id===state.playerCardOwnershipId)) state.playerCardOwnershipId=d.ownedCards[0]?.ownership_id||'';
  const p=d.player, scene=d.sceneCharacter, tab=state.playerDetailTab||'profile';
  const activeCard=d.ownedCards.find(c=>c.active)||null;
  const tabs=`<div class="player-editor-tabs"><button type="button" data-player-tab="profile" class="${tab==='profile'?'active':''}">${icon('profile',16)} <span>Conta</span><small>Dados e acesso</small></button><button type="button" data-player-tab="scene" class="${tab==='scene'?'active':''}">${icon('sceneMode',16)} <span>Personagem de Cena</span><small>Ficha, pontos e inventário</small></button><button type="button" data-player-tab="card" class="${tab==='card'?'active':''}">${icon('cardMode',16)} <span>Personagem de Card</span><small>Coleção e ficha personalizada</small></button></div>`;
  let body='';
  if(tab==='profile'){
    body=`<div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">CONTA DO JOGADOR</span><h2>Dados do perfil</h2></div><span class="badge ${p.role==='master'?'gold':'green'}">${p.role==='master'?'MESTRE · JOGADOR':'JOGADOR'}</span></div>
      <form id="player-admin-profile-form" class="form-grid">${field('Nome de exibição','display_name','text',p.display_name,'required maxlength="80"')}${field('Nome de usuário','username','text',p.username,'required minlength="3" maxlength="40"')}${selectField('Situação da conta','status',[{value:'active',label:'Ativa'},{value:'suspended',label:'Suspensa'},{value:'archived',label:'Arquivada'}],p.status)}${field('WhatsApp com DDI','whatsapp','tel',p.whatsapp||'','placeholder="Ex.: +55 11 99999-9999"')}
      <div class="field check-field"><label><input type="checkbox" name="whatsapp_visible" ${p.whatsapp_visible?'checked':''}> Permitir que jogadores vejam o WhatsApp</label></div><div class="full"><button class="btn primary" type="submit">Salvar dados do perfil</button></div></form>
      <p class="hint">A função da conta (${p.role==='master'?'Mestre':'Jogador'}) não é alterada por esta tela. A conta do Mestre também possui seus próprios personagens nos dois modos.</p>
      <div class="profile-summary-grid"><div><small>Nome de usuário</small><strong>@${esc(p.username)}</strong></div><div><small>Criada em</small><strong>${fmtDate(p.created_at)}</strong></div><div><small>Senha provisória</small><strong>${p.must_change_password?'Troca pendente':'Não'}</strong></div></div></div>`;
  } else if(tab==='scene'){
    body=`<div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">MODO CENA</span><h2>${scene?'Editar ficha de Cena':'Criar personagem de Cena'}</h2></div><span class="badge">${scene?'Ficha existente':'Ainda não criado'}</span></div>
      <form id="player-scene-form" class="form-grid">${field('Nome do personagem','name','text',scene?.name||'','required maxlength="100"')}${racePickerMarkup(scene?.race||'Humano',scene||{})}${field('Classe / caminho','character_class','text',scene?.character_class||'')}${field('Imagem (URL)','image_url','url',scene?.image_url||'')}${field('Estado do personagem','state','text',scene?.state||'active','maxlength="40"')}${textarea('História / descrição','backstory',scene?.backstory||'')}<div class="full"><button class="btn primary">${scene?'Salvar ficha do personagem':'Criar personagem de Cena'}</button></div></form></div>
      ${scene?`<div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">ATRIBUTOS E BARRAS</span><h2>Editar valores da ficha</h2></div><span class="badge">${esc(scene.name)}</span></div>
        <form id="player-scene-attributes-form" class="form-grid"><input type="hidden" name="character_id" value="${esc(scene.id)}">${field('HP atual','hp','number',scene.hp,'min="0"')}${field('HP máximo','hp_max','number',scene.hp_max,'min="1"')}${field('Força','strength','number',scene.strength,'min="0"')}${field('Resistência física','physical_resistance','number',scene.physical_resistance,'min="0"')}${field('Vigor','vigor','number',scene.vigor,'min="0" max="100"')}${field('Inteligência','intelligence','number',scene.intelligence,'min="0"')}${field('Percepção','perception','number',scene.perception,'min="0"')}${field('Fome','hunger','number',scene.hunger,'min="0" max="100"')}${field('Sede','thirst','number',scene.thirst,'min="0" max="100"')}${field('Sono','sleep','number',scene.sleep,'min="0" max="100"')}<div class="full"><button class="btn primary">Salvar atributos e barras</button></div></form>
        <p class="hint">Use o formulário acima para definir valores exatos. Para somar ou diminuir pontos sem substituir o total, use o ajuste rápido abaixo. Todas as mudanças ficam na auditoria.</p></div>
        <div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">AJUSTE RÁPIDO</span><h2>Adicionar ou diminuir pontos</h2></div>${icon('wand',20)}</div><form class="quick-adjust-form form-grid" data-character-adjust="${esc(scene.id)}">${selectField('Atributo ou barra','field',[{value:'hp',label:'HP atual'},{value:'hp_max',label:'HP máximo'},{value:'strength',label:'Força'},{value:'physical_resistance',label:'Resistência física'},{value:'vigor',label:'Vigor'},{value:'intelligence',label:'Inteligência'},{value:'perception',label:'Percepção'},{value:'hunger',label:'Fome'},{value:'thirst',label:'Sede'},{value:'sleep',label:'Sono'}])}${field('Pontos (+ para adicionar / - para retirar)','delta','number','1','step="1" required')}<div class="full"><button class="btn secondary">Aplicar ajuste e registrar</button></div></form></div>
        <div class="grid two player-editor-subgrid"><div class="panel player-editor-panel"><div class="panel-head"><h2>Habilidades de Cena</h2><span class="badge">${d.sceneAbilities.length}</span></div>${d.sceneAbilities.length?`<div class="list">${d.sceneAbilities.map(a=>`<div class="list-row"><div class="row-main"><strong>${esc(a.name)}</strong><small>${esc(a.category)}${a.description?` • ${esc(a.description)}`:''}</small></div><button class="btn danger small" data-delete-scene-ability="${esc(a.id)}">Remover</button></div>`).join('')}</div>`:empty('Nenhuma habilidade cadastrada.')}
          <form class="form-grid compact-form" id="player-scene-ability-form"><input type="hidden" name="character_id" value="${esc(scene.id)}">${field('Nova habilidade','name','text','','required')}${field('Categoria','category','text','Habilidade')}<div class="full">${textarea('Descrição','description')}</div><div class="full"><button class="btn secondary">Adicionar habilidade</button></div></form></div>
        <div class="panel player-editor-panel"><div class="panel-head"><h2>Inventário de Cena</h2><span class="badge">${d.sceneItems.length} itens</span></div>${d.sceneItems.length?`<div class="list">${d.sceneItems.map(i=>`<div class="list-row"><div class="row-main"><strong>${esc(i.item_name)} × ${i.quantity}</strong><small>${esc(i.category)}${i.description?` • ${esc(i.description)}`:''}</small></div><button class="btn danger small" data-delete-scene-item="${esc(i.id)}">Remover</button></div>`).join('')}</div>`:empty('Inventário vazio.')}
          <form class="form-grid compact-form" id="player-scene-item-form"><input type="hidden" name="character_id" value="${esc(scene.id)}">${field('Nome do item','item_name','text','','required')}${field('Quantidade','quantity','number','1','required min="1"')}${field('Categoria','category','text','Item')}<div class="full">${textarea('Descrição','description')}</div><div class="full"><button class="btn secondary">Adicionar item ao inventário</button></div></form></div></div>`:`<div class="notice blue">Crie primeiro o personagem de Cena. Depois você poderá editar atributos, habilidades e inventário.</div>`}`;
  } else {
    const selected=d.ownedCards.find(c=>c.ownership_id===state.playerCardOwnershipId)||null;
    const cardCatalogOptions=d.cardCatalog.map(c=>({value:c.id,label:`${c.name}${c.franchise?' — '+c.franchise:''}`}));
    body=`<div class="panel player-editor-panel"><div class="panel-head"><div><span class="eyebrow">MODO CARD</span><h2>Cards pertencentes a ${esc(p.display_name)}</h2></div><span class="badge">${d.ownedCards.length} cards</span></div>
      <form id="player-card-add-form" class="form-grid">${selectField('Adicionar card do catálogo','card_id',cardCatalogOptions)}${selectField('Ativar este card?','make_active',[{value:'false',label:'Não, apenas adicionar'},{value:'true',label:'Sim, definir como ativo'}])}<div class="full"><button class="btn primary" ${cardCatalogOptions.length?'':'disabled'}>Adicionar card à coleção</button></div></form>
      ${d.ownedCards.length?`<div class="owned-card-picker">${d.ownedCards.map(c=>`<button type="button" class="owned-card-choice ${selected?.ownership_id===c.ownership_id?'active':''}" data-player-card-select="${esc(c.ownership_id)}"><span><strong>${esc(c.display_name||c.name)}</strong><small>${esc(c.franchise||c.rarity||'Card da coleção')}</small></span>${c.active?'<span class="badge gold">ATIVO</span>':'<span class="badge">Na coleção</span>'}</button>`).join('')}</div>`:empty('Esta conta ainda não possui cards.')}</div>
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
    <div class="player-editor-toolbar"><button type="button" class="btn ghost" data-player-back>${icon('chevron',15)} Voltar para Encontrar Jogadores</button><div class="player-editor-identity"><span class="avatar">${esc(initials(p.display_name))}</span><div><strong>${esc(p.display_name)} ${p.id===state.user.id?'<span class="badge purple">VOCÊ</span>':''}</strong><small>@${esc(p.username)} • ${p.role==='master'?'Conta Mestre com personagens próprios':'Conta de jogador'}</small></div></div></div>
    <div class="player-editor-summary"><div><span>${icon('sceneMode',15)} PERSONAGEM DE CENA</span><strong>${esc(scene?.name||'Ainda não criado')}</strong><small>${scene?`${esc(scene.race||'Raça não definida')} • ${esc(scene.character_class||'Classe não definida')}`:'Pode ser criado na aba Cena.'}</small></div><div><span>${icon('cardMode',15)} CARD ATIVO</span><strong>${esc(activeCard?.display_name||'Nenhum card ativo')}</strong><small>${activeCard?`${esc(activeCard.franchise||activeCard.rarity||'Card da coleção')} • ${d.ownedCards.length} na coleção`:`${d.ownedCards.length} cards na coleção; configure na aba Card.`}</small></div></div>
    ${tabs}${body}`;
}

async function pageRules() {
  const d=await api('/api/rules'); state.rules=d.rules;
  const visibleRules=state.ruleFocus?d.rules.filter(r=>r.id===state.ruleFocus):d.rules;
  return `${pageHeader('BIBLIOTECA','Regras e instruções','Central de documentação do Hylex Verse. Requisitos de cards podem apontar diretamente para estas páginas.')}
    ${state.user.role==='master'?`<div class="panel"><h2>Publicar regra / instrução</h2><form id="rule-form" class="form-grid">${field('Título','title','text','','required')}${field('Categoria','category','text','Geral')}${field('Versão','version','text','1.0')}<div class="full">${textarea('Conteúdo','content','','required')}</div><div class="full"><button class="btn primary">Salvar página</button></div></form></div>`:''}
    ${state.ruleFocus?'<button class="btn ghost small" data-clear-rule>← Ver todas as regras</button>':''}<div class="grid two" style="margin-top:15px">${visibleRules.length?visibleRules.map(r=>`<article class="panel"><div class="panel-head"><span class="badge gold">${esc(r.category)}</span><small class="muted">v${esc(r.version)}</small></div><h2>${esc(r.title)}</h2><p class="hint" style="white-space:pre-wrap">${esc(r.content)}</p><small class="muted">Atualizado: ${fmtDate(r.updated_at)}</small></article>`).join(''):empty(state.ruleFocus?'Regra não encontrada ou sem permissão.':'Nenhuma regra publicada.')}</div>`;
}

async function pageAudit() {
  if(state.user.role!=='master') return empty('Acesso exclusivo do Mestre.');
  const d=await api('/api/admin/audit');
  return `${pageHeader('ADMINISTRAÇÃO','Auditoria','Registro cronológico de alterações administrativas e ações importantes.')}
    <div class="panel"><div class="table-wrap"><table class="table"><thead><tr><th>Data</th><th>Responsável</th><th>Ação</th><th>Alvo</th><th>Detalhes</th></tr></thead><tbody>${d.logs.map(l=>`<tr><td>${fmtDate(l.created_at)}</td><td>${esc(l.actor||'Sistema')}</td><td>${esc(l.action)}</td><td>${esc(l.target_type)} / ${esc(l.target_id.slice(0,12))}</td><td><code>${esc(l.details_json)}</code></td></tr>`).join('')}</tbody></table></div></div>`;
}

function pageProfile() {
  const p=state.profile?.user||{};
  const scene=state.profile?.sceneCharacter;
  const card=state.profile?.activeCard;
  return `${pageHeader('CONTA','Meu perfil','Gerencie seu nome de usuário, identificação e informações de contato.')}
    <div class="profile-overview panel"><div class="profile-avatar-large">${esc(initials(p.display_name||p.username))}</div><div class="profile-overview-main"><span class="badge ${p.role==='master'?'gold':'green'}">${p.role==='master'?'MESTRE · JOGADOR':'JOGADOR'}</span><h2>${esc(p.display_name||'Jogador')}</h2><p class="muted">@${esc(p.username||'')}</p><small class="muted">Membro desde ${fmtDate(p.created_at)}</small></div></div>
    <div class="grid two profile-characters"><div class="panel"><span class="eyebrow">MODO CENA</span><h3>${esc(scene?.name||'Personagem não criado')}</h3><p class="hint">${scene?`${esc(scene.race||'Raça não definida')} • ${esc(scene.character_class||'Classe não definida')}`:'Seu personagem criado por você aparecerá aqui.'}</p></div><div class="panel"><span class="eyebrow">MODO CARD</span><h3>${esc(card?.player_card_name||card?.name||'Nenhum card ativo')}</h3><p class="hint">${card?esc(card.franchise||'Personagem da ficção'):'Seu card ativo aparecerá aqui.'}</p></div></div>
    <div class="panel"><div class="panel-head"><h2>Dados da conta e contato</h2><span class="badge">Conta pessoal</span></div><form id="profile-form">${field('Nome de usuário (pode alterar)','username','text',p.username||'','required minlength="3" maxlength="40" autocomplete="username"')}${field('Nome de exibição','display_name','text',p.display_name||'')}${field('WhatsApp com DDI','whatsapp','tel',p.whatsapp||'','placeholder="Ex.: +55 11 99999-9999"')}<label class="inline" style="font-size:12px;color:#c1cadd;margin:10px 0"><input type="checkbox" name="whatsapp_visible" ${p.whatsapp_visible?'checked':''}> Permitir que outros jogadores vejam meu WhatsApp</label><p class="hint">O nome de usuário deve ser único. O número é armazenado criptografado e só será compartilhado no diretório quando você autorizar.</p><button class="btn primary">Salvar perfil</button></form></div>`;
}

// Delegated interaction handlers keep the app lightweight and avoid inline script injection.
document.addEventListener('click', async event => {
  const raceStep = event.target.closest('[data-race-step]');
  if (raceStep) { const picker=raceStep.closest('[data-race-picker]'); updateRacePicker(picker, Number(picker?.dataset.activeIndex||0) + Number(raceStep.dataset.raceStep)); return; }
  const raceChoice = event.target.closest('[data-race-index]');
  if (raceChoice) { const stage=raceChoice.closest('[data-race-stage]'); if(stage?.dataset.justDragged==='true') return; updateRacePicker(raceChoice.closest('[data-race-picker]'), Number(raceChoice.dataset.raceIndex)); return; }
  const modeButton = event.target.closest('[data-mode-switch]');
  if (modeButton) { setMode(modeButton.dataset.modeSwitch); return; }
  const nav = event.target.closest('[data-nav]');
  if (nav) { state.page=nav.dataset.nav; state.cardDetails=null; $('#sidebar')?.classList.remove('open'); if(pageModes[state.page]) { state.mode=pageModes[state.page]; localStorage.setItem('hylex.mode',state.mode); } renderShell(); return; }
  const editPlayer=event.target.closest('[data-edit-player]');
  if(editPlayer){state.selectedPlayerId=editPlayer.dataset.editPlayer;state.playerDetailTab='profile';state.playerCardOwnershipId='';state.page='player-detail';renderShell();return;}
  if(event.target.closest('[data-player-back]')){state.page='players';state.playerDetail=null;renderShell();return;}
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
  if (event.target.closest('#menu-toggle')) { $('#sidebar')?.classList.toggle('open'); return; }
  if (event.target.closest('#sidebar-open')) { localStorage.setItem('hylex.sidebarHidden','false'); localStorage.setItem('hylex.sidebarCollapsed','false'); $('#app-layout')?.classList.remove('sidebar-hidden','sidebar-collapsed'); return; }
  if (event.target.closest('#sidebar-hide')) { if(window.innerWidth<=760){ $('#sidebar')?.classList.remove('open'); return; } localStorage.setItem('hylex.sidebarHidden','true'); localStorage.setItem('hylex.sidebarCollapsed','false'); $('#app-layout')?.classList.add('sidebar-hidden'); $('#app-layout')?.classList.remove('sidebar-collapsed'); $('#sidebar')?.classList.remove('open'); return; }
  if (event.target.closest('#copy-migration')) { const sql=$('#migration-sql')?.textContent||''; try { await navigator.clipboard.writeText(sql); toast('SQL da migration copiado.'); } catch { toast('Selecione e copie o SQL exibido.',true); } return; }
  if (event.target.closest('#sidebar-collapse')) { const layout=$('#app-layout'); const willCollapse=!layout?.classList.contains('sidebar-collapsed'); localStorage.setItem('hylex.sidebarHidden','false'); localStorage.setItem('hylex.sidebarCollapsed',willCollapse?'true':'false'); layout?.classList.remove('sidebar-hidden'); layout?.classList.toggle('sidebar-collapsed',willCollapse); return; }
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
  const inventoryCharacter = event.target.closest('[data-inventory-character]');
  if(inventoryCharacter){state.inventoryTargetCharacter=inventoryCharacter.dataset.inventoryCharacter;state.page='inventory';setMode('scene');return;}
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
  if(req){if(req.dataset.requirementRule){state.ruleFocus=req.dataset.requirementRule;state.page='rules';state.cardDetails=null;renderShell();}else if(req.dataset.requirementUrl){window.open(req.dataset.requirementUrl,'_blank','noopener,noreferrer');}else toast('Este requisito ainda não possui uma página vinculada.');return;}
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

document.addEventListener('submit', async event => {
  const form=event.target; if(!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form).entries());
  const submit= form.querySelector('button[type="submit"],button:not([type])');
  if(submit){submit.disabled=true;submit.textContent='Salvando...';}
  try {
    if(form.id==='setup-form'){
      await api('/api/setup',{method:'POST',body:values});toast('Conta de Mestre criada. Faça login.');renderLogin();return;
    }
    if(form.id==='login-form'){
      const result=await api('/api/auth/login',{method:'POST',body:values});state.user=result.user;const me=await api('/api/me');state.profile=me;if(me.mustChangePassword||result.mustChangePassword){renderForcePasswordChange();return;}state.page='dashboard';renderShell();return;
    }
    if(form.id==='force-password-form'){
      if(values.new_password!==values.confirm_password) throw new Error('A confirmação da nova senha não corresponde.');
      await api('/api/auth/change-password',{method:'POST',body:values});const me=await api('/api/me');state.user=me.user;state.profile=me;state.page='dashboard';toast('Senha atualizada. Bem-vindo ao Hylex Verse!');renderShell();return;
    }
    if(form.id==='scene-character-form'){
      await api('/api/characters/scene',{method:'PUT',body:values});toast('Personagem criado/atualizado.');loadPage();return;
    }
    if(form.id==='player-form'){
      const created=await api('/api/admin/players',{method:'POST',body:values});state.createdPlayerCredential={username:created.username,displayName:values.display_name,password:created.temporaryPassword};toast('Jogador criado. Copie a senha provisória e entregue em particular.');loadPage();return;
    }
    if(form.id==='player-admin-profile-form'){
      values.whatsapp_visible=form.elements.whatsapp_visible.checked;
      await api(`/api/admin/players/${encodeURIComponent(state.selectedPlayerId)}/profile`,{method:'PATCH',body:values});
      if(state.selectedPlayerId===state.user.id){const me=await api('/api/me');state.profile=me;state.user=me.user;renderShell();}
      else loadPage();
      toast('Perfil da conta atualizado.');return;
    }
    if(form.id==='player-scene-form'){
      await api(`/api/admin/players/${encodeURIComponent(state.selectedPlayerId)}/scene`,{method:'PATCH',body:values});
      toast('Ficha do personagem de Cena salva.');loadPage();return;
    }
    if(form.id==='player-scene-attributes-form'){
      const characterId=values.character_id;delete values.character_id;
      const numeric=Object.fromEntries(Object.entries(values).filter(([,v])=>v!=='').map(([k,v])=>[k,Number(v)]));
      await api(`/api/admin/characters/${encodeURIComponent(characterId)}/attributes`,{method:'PATCH',body:numeric});
      toast('Atributos e barras atualizados.');loadPage();return;
    }
    if(form.id==='player-scene-ability-form'){
      await api('/api/admin/character-abilities',{method:'POST',body:values});toast('Habilidade adicionada à ficha de Cena.');loadPage();return;
    }
    if(form.id==='player-scene-item-form'){
      values.quantity=Number(values.quantity);await api('/api/admin/inventory',{method:'POST',body:values});toast('Item adicionado ao inventário de Cena.');loadPage();return;
    }
    if(form.id==='player-card-add-form'){
      values.user_id=state.selectedPlayerId;values.make_active=values.make_active==='true';
      await api('/api/admin/card-ownership',{method:'POST',body:values});state.playerCardOwnershipId='';toast('Card adicionado à coleção.');loadPage();return;
    }
    if(form.id==='player-card-attribute-form'){
      await api('/api/admin/card-character/attributes',{method:'POST',body:values});toast('Atributo do Card salvo.');loadPage();return;
    }
    if(form.id==='player-card-name-form'){
      await api(`/api/admin/card-ownership/${encodeURIComponent(values.ownership_id)}`,{method:'PATCH',body:{custom_name:values.custom_name}});toast('Nome do personagem de Card atualizado.');loadPage();return;
    }
    if(form.id==='player-card-attribute-adjust-form'){
      values.delta=Number(values.delta);await api('/api/admin/card-character/attributes/adjust',{method:'POST',body:values});toast('Pontos do atributo de Card ajustados.');loadPage();return;
    }
    if(form.id==='player-card-ability-form'){
      await api('/api/admin/card-character/abilities',{method:'POST',body:values});toast('Habilidade do Card adicionada.');loadPage();return;
    }
    if(form.id==='player-card-item-form'){
      values.quantity=Number(values.quantity);await api('/api/admin/card-character/items',{method:'POST',body:values});toast('Item do Card adicionado.');loadPage();return;
    }
    if(form.id==='secret-form'){
      await api('/api/admin/secrets/observations',{method:'POST',body:values});toast('Observação secreta registrada.');loadPage();return;
    }
    if(form.id==='secret-unlock-form'){
      await api('/api/admin/secrets/unlock',{method:'POST',body:values});toast('Atributo especial desbloqueado.');loadPage();return;
    }
    if(form.id==='engine-preview-form'){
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
    if(form.id==='attribute-form'){
      const {character_id,...raw}=values;const data=Object.fromEntries(Object.entries(raw).filter(([,v])=>v!=='' ).map(([k,v])=>[k,Number(v)]));
      await api(`/api/admin/characters/${character_id}/attributes`,{method:'PATCH',body:data});toast('Ficha atualizada.');loadPage();return;
    }
    if(form.id==='wallet-form'){
      await api('/api/admin/wallet-transactions',{method:'POST',body:{...values,delta:Number(values.delta)}});toast('Movimentação registrada.');loadPage();return;
    }
    if(form.id==='inventory-form'){
      await api('/api/admin/inventory',{method:'POST',body:{...values,quantity:Number(values.quantity)}});state.inventoryTargetCharacter='';toast('Item adicionado.');loadPage();return;
    }
    if(form.id==='recipe-form'){
      values.ingredients=(values.ingredients_text||'').split('\n').map(x=>x.trim()).filter(Boolean).map(line=>{const [item_name,quantity]=line.split('|').map(v=>v.trim());return {item_name,quantity:Number(quantity)}});delete values.ingredients_text;
      values.result_quantity=Number(values.result_quantity);await api('/api/admin/recipes',{method:'POST',body:values});toast('Receita cadastrada.');loadPage();return;
    }
    if(form.id==='recipe-unlock-form'){
      await api('/api/admin/recipes/unlock',{method:'POST',body:values});toast('Receita desbloqueada para o personagem.');loadPage();return;
    }
    if(form.id==='craft-form'){
      await api('/api/crafting',{method:'POST',body:values});toast('Crafting concluído.');loadPage();return;
    }
    if(form.id==='creature-form'){
      values.hp=values.hp===''?null:Number(values.hp);try{values.stats=JSON.parse(values.stats_json||'{}')}catch{throw new Error('O campo de estatísticas precisa conter JSON válido.')}delete values.stats_json;
      await api('/api/admin/creatures',{method:'POST',body:values});toast('Criatura cadastrada.');loadPage();return;
    }
    if(form.id==='mission-form'){
      values.objectives=(values.objectives_text||'').split('\n').map(x=>x.trim()).filter(Boolean);delete values.objectives_text;
      await api('/api/admin/missions',{method:'POST',body:values});toast('Missão cadastrada.');loadPage();return;
    }
    if(form.id==='pet-form'){
      await api('/api/admin/pets',{method:'POST',body:values});toast('Pet cadastrado e vinculado.');loadPage();return;
    }
    if(form.id==='scene-form'){
      values.character_ids=new FormData(form).getAll('character_ids');await api('/api/scenes',{method:'POST',body:values});toast('Cena criada.');loadPage();return;
    }
    if(form.id==='round-form'){
      await api(`/api/scenes/${values.scene_id}/rounds`,{method:'POST',body:{...values,raw_roll:Number(values.raw_roll),modifier:Number(values.modifier)}});toast('Rodada registrada para revisão do Mestre.');loadPage();return;
    }
    if(form.id==='card-form'){
      const requirements=(values.requirements_text||'').split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{const [title,description='',requirement_type='Geral',rule_page_id='']=line.split('|').map(x=>x.trim());return {title,description,requirement_type,rule_page_id};});
      const payload={...values,requirements};delete payload.requirements_text;
      await api('/api/admin/cards',{method:'POST',body:payload});toast('Card cadastrado.');state.cardDetails=null;loadPage();return;
    }
    if(form.id==='ownership-form'){
      await api('/api/admin/card-ownership',{method:'POST',body:{...values,make_active:values.make_active==='true'}});toast('Propriedade do card registrada.');loadPage();return;
    }
    if(form.id==='rule-form'){
      await api('/api/admin/rules',{method:'POST',body:values});toast('Regra publicada.');loadPage();return;
    }
    if(form.id==='team-form'){
      await api('/api/admin/teams',{method:'POST',body:values});toast('Time criado.');loadPage();return;
    }
    if(form.id==='event-form'){
      const payload={...values,starts_at:new Date(values.starts_at).toISOString(),ends_at:values.ends_at?new Date(values.ends_at).toISOString():''};
      await api('/api/admin/events',{method:'POST',body:payload});toast('Evento criado.');loadPage();return;
    }
    if(form.id==='profile-form'){
      values.whatsapp_visible=form.elements.whatsapp_visible.checked;
      await api('/api/profile',{method:'PATCH',body:values});state.profile=await api('/api/me');state.user=state.profile.user;toast('Perfil atualizado.');renderShell();return;
    }
  } catch(error){
    if(form.id==='setup-form'){const box=$('#setup-error');if(box)box.innerHTML=`<div class="notice" role="alert"><strong>Não foi possível criar a conta.</strong><br>${esc(error.message)}<br><small>Confira também o estado de BOOTSTRAP_SECRET mostrado acima.</small></div>`;}
    else toast(error.message,true);
  } finally {if(submit){submit.disabled=false;submit.textContent=form.id==='setup-form'?'Criar administrador':(form.id==='login-form'?'Entrar':'Salvar');}}
});

document.addEventListener('change', event => {
  if(event.target.name==='wallet_extract_user') { state.walletStatementUser=event.target.value; loadPage(); }
});

document.addEventListener('input', event => {
  if(event.target.id==='player-search'){
    const term=event.target.value.trim().toLowerCase();
    document.querySelectorAll('.player-row').forEach(row=>row.style.display=row.dataset.search.includes(term)?'flex':'none');
  }
});

window.addEventListener('resize', () => document.querySelectorAll('[data-race-picker]').forEach(root => updateRacePicker(root, Number(root.dataset.activeIndex || 0))));

boot();
