// app.js — PepePad.OS shell logic
// Plain JS, no build step. Config (Health Plans / Caller Types / Reasons / fields / actions)
// is now persisted in localStorage and edited through PepeBuilder — no more hardcoded demo data.

/* ---------------- CLOCK ---------------- */
function tickClock(){
  const el = document.getElementById('clock');
  const now = new Date();
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2,'0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12;
  el.textContent = `${h}:${m} ${ampm}`;
}
tickClock();
setInterval(tickClock, 1000 * 15);

/* ---------------- LIVE FEED TICKER ---------------- */
function initTicker(){
  const scroll = document.getElementById('tickerScroll');
  const lines = getTickerLines();
  const html = [...lines, ...lines].map(line => `<span>${line}</span>`).join('');
  scroll.innerHTML = html;
}
initTicker();

/* ==================================================================
   PEPEBUILDER CONFIG — persisted in localStorage.
   Shape:
   {
     healthPlans: ["Triple-S", ...],
     callerTypes: ["Member","3rd Party","Triple-S Rep", ...],
     reasons: { [planName]: { [reasonName]: { fields:[...], actions:[...] } } }
   }
   Caller-type block logic is keyword-based (not tied to exact strings),
   so admins can rename/add caller types without breaking Authorization/Validation:
     - contains "3rd party"  -> triggers Authorization block
     - contains "rep"        -> triggers Validation block, and unlocks "On Behalf Of"
   ================================================================== */
const CONFIG_KEY = 'pepepad_config_v1';

function seedConfig(){
  return {
    healthPlans: ["Triple-S", "Acme Health Plan", "MMM"],
    callerTypes: ["Member", "3rd Party", "Triple-S Rep"],
    reasons: {
      "Triple-S": {
        "Balance Inquiry": {
          fields: [
            { id: "memberName", label: "Member Name", type: "text" },
            { id: "otcBalance", label: "OTC Balance", type: "money" },
            { id: "utilityBalance", label: "Utility Balance", type: "money" },
          ],
          actions: ["APP GUIDANCE", "CC GUIDE/GOOGLE RESOURCE PROVIDED", "TICKET CREATED"],
        },
        "Order Placement": {
          fields: [
            { id: "memberName", label: "Member Name", type: "text" },
            { id: "orderNumber", label: "Order Number", type: "text" },
          ],
          actions: ["MCO REQUEST", "ORIENTATION", "TICKET CREATED", "CALLBACK OFFERED AND ACCEPTED"],
        },
        "Card Issue": {
          fields: [
            { id: "memberName", label: "Member Name", type: "text" },
            { id: "cardStatus", label: "Card Status", type: "text" },
          ],
          actions: ["REISSUED CC", "REPORTED CC LOST/STOLEN", "CARD ACTIVATION"],
        },
      },
      "Acme Health Plan": {},
      "MMM": {},
    },
  };
}

function loadConfig(){
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) return JSON.parse(raw);
  } catch(e){ /* fall through to seed */ }
  return seedConfig();
}
function saveConfig(){ localStorage.setItem(CONFIG_KEY, JSON.stringify(CONFIG)); }

let CONFIG = loadConfig();

function ensureNotesField(cfg){
  if (!cfg.fields.find(f => f.id === 'notes')){
    cfg.fields = [...cfg.fields, { id: "notes", label: "Notes", type: "textarea" }];
  }
  return cfg;
}

function getReasonCfg(plan, reason){
  const raw = CONFIG.reasons?.[plan]?.[reason];
  if (!raw) return null;
  return ensureNotesField({ ...raw, fields: [...raw.fields] });
}

// Caller-identity blocks — tied to Caller Type keyword, not to a specific Reason.
const AUTHORIZATION_BLOCK = {
  title: "Authorization",
  fields: [
    { id: "relationship", label: "Relationship", type: "text" },
    { id: "callerName", label: "Caller Name", type: "text" },
    { id: "callerPhone", label: "Caller Phone", type: "text" },
    { id: "memberVerbalConfirmation", label: "Member Verbal Confirmation", type: "checkbox" },
  ],
};
const VALIDATION_BLOCK = {
  title: "Validation",
  fields: [
    { id: "repName", label: "Rep Name", type: "text" },
    { id: "repId", label: "Rep ID", type: "text" },
    { id: "tsrVerified", label: "TSR Verified", type: "checkbox" },
  ],
};

function isThirdPartyType(t){ return !!t && t.toLowerCase().includes('3rd party'); }
function isRepType(t){ return !!t && t.toLowerCase().includes('rep'); }

function getRequiredBlocks(callerType, onBehalfOf){
  const needsAuth = isThirdPartyType(callerType) || (isRepType(callerType) && isThirdPartyType(onBehalfOf));
  const needsValidation = isRepType(callerType);
  return { needsAuth, needsValidation };
}

/* ---------------- NAV / MODALS ---------------- */
const overlay = document.getElementById('modalOverlay');
const modalBox = document.getElementById('modalBox');
const modalContent = document.getElementById('modalContent');

const MODAL_VIEWS = {
  archives: () => `
    <div class="stage__eyebrow">ARCHIVES</div>
    <h2 class="stage__title" style="font-size:26px;">PepeArchives</h2>
    <p style="color:var(--ink-dim); font-size:13px; line-height:1.6;">
      Will hold the calendar / call-volume view, resources, and info docs,
      with add / edit / delete throughout. Placeholder for now.
    </p>
  `,
  later: () => `
    <div class="stage__eyebrow">CALLBACK VAULT</div>
    <h2 class="stage__title" style="font-size:26px;">The Later</h2>
    <p style="color:var(--ink-dim); font-size:13px; line-height:1.6;">
      Marked TBA per your notes — this is where callback contact cards
      (name, phone, member ID, notes) get loaded / completed / deleted.
    </p>
  `,
  arcadia: () => `
    <div class="stage__eyebrow">SUBSYSTEM</div>
    <h2 class="stage__title" style="font-size:26px;">PepeArcadia</h2>
    <p style="color:var(--ink-dim); font-size:13px; line-height:1.6;">
      Games TBA. Placeholder tile for now.
    </p>
  `
};

function openModal(view){
  modalBox.classList.remove('modal--wide');
  if (view === 'builder'){
    if (!BUILDER_STATE.activePlan && CONFIG.healthPlans.length) BUILDER_STATE.activePlan = CONFIG.healthPlans[0];
    modalBox.classList.add('modal--wide');
    renderBuilder();
    overlay.classList.add('is-open');
    return;
  }
  const build = MODAL_VIEWS[view];
  if (!build) return;
  modalContent.innerHTML = build();
  overlay.classList.add('is-open');
}
function closeModal(){
  overlay.classList.remove('is-open');
}
document.getElementById('modalClose').addEventListener('click', closeModal);
overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

document.querySelectorAll('[data-open]').forEach(btn => {
  btn.addEventListener('click', () => openModal(btn.dataset.open));
});

document.querySelectorAll('.rail__tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.rail__tab').forEach(t => t.classList.remove('is-active'));
    tab.classList.add('is-active');
    const view = tab.dataset.view;
    if (view === 'flow') return;
    if (view === 'notes'){
      document.getElementById('view-notes').scrollIntoView({behavior:'smooth', block:'center'});
      return;
    }
    openModal(view);
  });
});

document.getElementById('btnOpenBuilderFromFlow').addEventListener('click', () => openModal('builder'));

/* ==================================================================
   PEPEBUILDER — admin CRUD for Health Plans / Caller Types / Reasons
   ================================================================== */
const BUILDER_STATE = { activePlan: null, activeReason: null };

function chipHtml(label, isActive, kind){
  return `
    <span class="chip ${isActive ? 'is-active' : ''}" data-kind="${kind}" data-value="${escapeAttr(label)}">
      ${escapeHtml(label)}
      <button class="chip__x" data-del="${kind}" data-value="${escapeAttr(label)}" title="Remove">×</button>
    </span>`;
}
function escapeHtml(s){ return String(s).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
function escapeAttr(s){ return String(s).replace(/"/g, '&quot;'); }

function fieldRowHtml(f, i){
  return `
    <div class="builder-field-row">
      <span class="builder-field-row__label">${escapeHtml(f.label)}</span>
      <span class="builder-field-row__type">${f.type}</span>
      <button class="chip__x" data-del="field" data-index="${i}" title="Remove field">×</button>
    </div>`;
}

function renderReasonEditor(){
  const cfg = CONFIG.reasons[BUILDER_STATE.activePlan][BUILDER_STATE.activeReason];
  return `
    <div class="builder-section builder-section--editor">
      <div class="builder-section__head">Editing Reason: <span style="color:var(--pink);">${escapeHtml(BUILDER_STATE.activeReason)}</span></div>

      <div class="builder-subhead">Fields</div>
      <div id="bFieldRows">
        ${cfg.fields.length ? cfg.fields.map(fieldRowHtml).join('') : '<p class="builder-empty">No fields yet — every reason auto-gets a Notes field regardless.</p>'}
      </div>
      <div class="builder-add-row">
        <input type="text" id="bNewFieldLabel" placeholder="Field label (e.g. Order Number)">
        <select id="bNewFieldType">
          <option value="text">Text</option>
          <option value="textarea">Text Area</option>
          <option value="money">Money</option>
          <option value="checkbox">Checkbox</option>
        </select>
        <button class="btn btn--green" id="bAddField" style="flex:none;">+ Add Field</button>
      </div>

      <div class="builder-subhead">Actions</div>
      <div class="chip-list" id="bActionRows">
        ${cfg.actions.length ? cfg.actions.map((a,i) => `
          <span class="chip">${escapeHtml(a)}<button class="chip__x" data-del="action" data-index="${i}" title="Remove action">×</button></span>
        `).join('') : '<p class="builder-empty">No actions yet.</p>'}
      </div>
      <div class="builder-add-row">
        <input type="text" id="bNewAction" placeholder="New action label">
        <button class="btn btn--green" id="bAddAction" style="flex:none;">+ Add Action</button>
      </div>
    </div>`;
}

function builderHtml(){
  const plan = BUILDER_STATE.activePlan;
  const reasonsForPlan = plan ? Object.keys(CONFIG.reasons[plan] || {}) : [];

  return `
    <div class="stage__eyebrow">CONFIGURATION</div>
    <h2 class="stage__title" style="font-size:24px;">PepeBuilder</h2>
    <p style="color:var(--ink-dim); font-size:12px; margin-bottom:18px;">
      Everything here drives PepeFlow live — no page reload needed.
    </p>

    <div class="builder-section">
      <div class="builder-section__head">Health Plans</div>
      <div class="chip-list" id="bPlans">
        ${CONFIG.healthPlans.map(p => chipHtml(p, p === plan, 'plan')).join('')}
      </div>
      <div class="builder-add-row">
        <input type="text" id="bNewPlan" placeholder="New health plan name">
        <button class="btn btn--green" id="bAddPlan" style="flex:none;">+ Add Plan</button>
      </div>
    </div>

    <div class="builder-section">
      <div class="builder-section__head">Caller Types
        <span class="builder-section__hint">("3rd party" → Authorization block · "rep" → Validation block)</span>
      </div>
      <div class="chip-list" id="bCallerTypes">
        ${CONFIG.callerTypes.map(c => chipHtml(c, false, 'callerType')).join('')}
      </div>
      <div class="builder-add-row">
        <input type="text" id="bNewCallerType" placeholder="New caller type">
        <button class="btn btn--green" id="bAddCallerType" style="flex:none;">+ Add</button>
      </div>
    </div>

    <div class="builder-section">
      <div class="builder-section__head">Reasons — for <strong>${plan ? escapeHtml(plan) : '—'}</strong></div>
      ${!plan ? '<p class="builder-empty">Add or select a Health Plan first.</p>' : `
        <div class="chip-list" id="bReasons">
          ${reasonsForPlan.length ? reasonsForPlan.map(r => chipHtml(r, r === BUILDER_STATE.activeReason, 'reason')).join('') : '<p class="builder-empty">No reasons yet for this plan.</p>'}
        </div>
        <div class="builder-add-row">
          <input type="text" id="bNewReason" placeholder="New reason name">
          <button class="btn btn--green" id="bAddReason" style="flex:none;">+ Add Reason</button>
        </div>
      `}
    </div>

    ${plan && BUILDER_STATE.activeReason && CONFIG.reasons[plan]?.[BUILDER_STATE.activeReason] ? renderReasonEditor() : ''}
  `;
}

function renderBuilder(){
  modalContent.innerHTML = builderHtml();
  attachBuilderListeners();
}

function attachBuilderListeners(){
  modalContent.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
      if (e.target.closest('.chip__x')) return;
      const kind = chip.dataset.kind, value = chip.dataset.value;
      if (kind === 'plan'){ BUILDER_STATE.activePlan = value; BUILDER_STATE.activeReason = null; renderBuilder(); }
      if (kind === 'reason'){ BUILDER_STATE.activeReason = value; renderBuilder(); }
    });
  });

  modalContent.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const kind = btn.dataset.del;
      const plan = BUILDER_STATE.activePlan;

      if (kind === 'plan'){
        const val = btn.dataset.value;
        delete CONFIG.reasons[val];
        CONFIG.healthPlans = CONFIG.healthPlans.filter(p => p !== val);
        if (BUILDER_STATE.activePlan === val){
          BUILDER_STATE.activePlan = CONFIG.healthPlans[0] || null;
          BUILDER_STATE.activeReason = null;
        }
      } else if (kind === 'callerType'){
        CONFIG.callerTypes = CONFIG.callerTypes.filter(c => c !== btn.dataset.value);
      } else if (kind === 'reason'){
        const val = btn.dataset.value;
        delete CONFIG.reasons[plan][val];
        if (BUILDER_STATE.activeReason === val) BUILDER_STATE.activeReason = null;
      } else if (kind === 'field'){
        CONFIG.reasons[plan][BUILDER_STATE.activeReason].fields.splice(parseInt(btn.dataset.index, 10), 1);
      } else if (kind === 'action'){
        CONFIG.reasons[plan][BUILDER_STATE.activeReason].actions.splice(parseInt(btn.dataset.index, 10), 1);
      }
      saveConfig();
      syncFlowSelectsAfterBuilderChange();
      renderBuilder();
    });
  });

  bindClick('#bAddPlan', () => {
    const input = modalContent.querySelector('#bNewPlan');
    const val = input.value.trim();
    if (!val || CONFIG.healthPlans.includes(val)) return;
    CONFIG.healthPlans.push(val);
    CONFIG.reasons[val] = {};
    BUILDER_STATE.activePlan = val;
    BUILDER_STATE.activeReason = null;
    saveConfig(); syncFlowSelectsAfterBuilderChange(); renderBuilder();
  });

  bindClick('#bAddCallerType', () => {
    const input = modalContent.querySelector('#bNewCallerType');
    const val = input.value.trim();
    if (!val || CONFIG.callerTypes.includes(val)) return;
    CONFIG.callerTypes.push(val);
    saveConfig(); syncFlowSelectsAfterBuilderChange(); renderBuilder();
  });

  bindClick('#bAddReason', () => {
    const input = modalContent.querySelector('#bNewReason');
    const val = input.value.trim();
    if (!val || !BUILDER_STATE.activePlan) return;
    const plan = BUILDER_STATE.activePlan;
    if (!CONFIG.reasons[plan]) CONFIG.reasons[plan] = {};
    if (CONFIG.reasons[plan][val]) return;
    CONFIG.reasons[plan][val] = { fields: [], actions: [] };
    BUILDER_STATE.activeReason = val;
    saveConfig(); syncFlowSelectsAfterBuilderChange(); renderBuilder();
  });

  bindClick('#bAddField', () => {
    const labelInput = modalContent.querySelector('#bNewFieldLabel');
    const typeSelect = modalContent.querySelector('#bNewFieldType');
    const label = labelInput.value.trim();
    if (!label || !BUILDER_STATE.activePlan || !BUILDER_STATE.activeReason) return;
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `field_${Date.now()}`;
    CONFIG.reasons[BUILDER_STATE.activePlan][BUILDER_STATE.activeReason].fields.push({ id, label, type: typeSelect.value });
    saveConfig(); syncFlowSelectsAfterBuilderChange(); renderBuilder();
  });

  bindClick('#bAddAction', () => {
    const input = modalContent.querySelector('#bNewAction');
    const val = input.value.trim();
    if (!val || !BUILDER_STATE.activePlan || !BUILDER_STATE.activeReason) return;
    CONFIG.reasons[BUILDER_STATE.activePlan][BUILDER_STATE.activeReason].actions.push(val.toUpperCase());
    saveConfig(); syncFlowSelectsAfterBuilderChange(); renderBuilder();
  });
}

function bindClick(selector, handler){
  const el = modalContent.querySelector(selector);
  if (el) el.addEventListener('click', handler);
}

/* ==================================================================
   PEPEFLOW — reads live from CONFIG (via getReasonCfg), not hardcoded
   ================================================================== */
const selPlan = document.getElementById('selPlan');
const selCallerType = document.getElementById('selCallerType');
const selOnBehalf = document.getElementById('selOnBehalf');
const onBehalfWrap = document.getElementById('onBehalfWrap');
const selReason = document.getElementById('selReason');
const flowBody = document.getElementById('flowBody');
const flowMeta = document.getElementById('flowMeta');
const noteBody = document.getElementById('noteBody');
const noteMeta = document.getElementById('noteMeta');

let currentFieldValues = {};
let currentActionValues = {};

function populatePlanSelect(){
  const prev = selPlan.value;
  selPlan.innerHTML = '<option value="">Select…</option>' + CONFIG.healthPlans.map(p => `<option>${escapeHtml(p)}</option>`).join('');
  if (CONFIG.healthPlans.includes(prev)) selPlan.value = prev;
}
function populateCallerTypeSelect(){
  const prev = selCallerType.value;
  selCallerType.innerHTML = '<option value="">Select…</option>' + CONFIG.callerTypes.map(c => `<option>${escapeHtml(c)}</option>`).join('');
  if (CONFIG.callerTypes.includes(prev)) selCallerType.value = prev;
}
function populateReasonSelect(){
  const plan = selPlan.value;
  const reasons = plan ? Object.keys(CONFIG.reasons[plan] || {}) : [];
  if (!plan){
    selReason.innerHTML = '<option value="">Select a plan first…</option>';
  } else if (!reasons.length){
    selReason.innerHTML = '<option value="">No reasons configured yet</option>';
  } else {
    const prev = selReason.value;
    selReason.innerHTML = '<option value="">Select…</option>' + reasons.map(r => `<option>${escapeHtml(r)}</option>`).join('');
    if (reasons.includes(prev)) selReason.value = prev;
  }
}
function syncFlowSelectsAfterBuilderChange(){
  populatePlanSelect();
  populateCallerTypeSelect();
  populateReasonSelect();
  renderFlow();
}

populatePlanSelect();
populateCallerTypeSelect();
populateReasonSelect();

selPlan.addEventListener('change', () => { populateReasonSelect(); renderFlow(); });
selReason.addEventListener('change', renderFlow);
selCallerType.addEventListener('change', () => {
  const isRep = isRepType(selCallerType.value);
  onBehalfWrap.style.display = isRep ? 'flex' : 'none';
  if (!isRep) selOnBehalf.value = '';
  renderFlow();
});
selOnBehalf.addEventListener('change', renderFlow);

function renderField(f){
  if (f.type === 'checkbox'){
    return `
      <label class="action-chip">
        <input type="checkbox" data-field="${f.id}" data-type="checkbox">
        ${escapeHtml(f.label)}
      </label>`;
  }
  if (f.type === 'money'){
    return `
      <div class="field">
        <label>${escapeHtml(f.label)}</label>
        <div class="money-input">
          <input type="text" inputmode="decimal" data-field="${f.id}" data-type="money" placeholder="0.00">
        </div>
      </div>`;
  }
  if (f.type === 'textarea'){
    return `
      <div class="field" style="grid-column: 1 / -1;">
        <label>${escapeHtml(f.label)}</label>
        <textarea data-field="${f.id}" data-type="textarea"></textarea>
      </div>`;
  }
  return `
    <div class="field">
      <label>${escapeHtml(f.label)}</label>
      <input type="text" data-field="${f.id}" data-type="text">
    </div>`;
}

function renderFlow(){
  const plan = selPlan.value, callerType = selCallerType.value, reason = selReason.value;
  const onBehalfOf = selOnBehalf.value;
  currentFieldValues = {};
  currentActionValues = {};

  if (!plan || !callerType || !reason){
    flowMeta.textContent = "No call context set";
    flowBody.innerHTML = `
      <div class="flow__empty">
        <div class="flow__pulse"></div>
        <p>Select a Health Plan, Caller Type, and Reason to load the workflow.</p>
      </div>`;
    updateNote();
    return;
  }

  flowMeta.textContent = `${plan} · ${callerType}${onBehalfOf ? ' on behalf of ' + onBehalfOf : ''} · ${reason}`;
  const cfg = getReasonCfg(plan, reason);

  if (!cfg){
    flowBody.innerHTML = `<div class="flow__empty"><p>No configuration published yet for "${reason}". Open PepeBuilder to add fields/actions.</p></div>`;
    updateNote();
    return;
  }

  const { needsAuth, needsValidation } = getRequiredBlocks(callerType, onBehalfOf);
  let blocksHtml = '';
  if (needsValidation){
    blocksHtml += `
      <div class="block-required">
        <div class="block-required__title">Validation Required — ${escapeHtml(callerType)}</div>
        <div class="field-grid">${VALIDATION_BLOCK.fields.map(renderField).join('')}</div>
      </div>`;
  }
  if (needsAuth){
    blocksHtml += `
      <div class="block-required">
        <div class="block-required__title">Authorization Required — 3rd Party</div>
        <div class="field-grid">${AUTHORIZATION_BLOCK.fields.map(renderField).join('')}</div>
      </div>`;
  }

  const fieldsHtml = cfg.fields.map(renderField).join('');
  const actionsHtml = cfg.actions.length
    ? cfg.actions.map(a => `<label class="action-chip"><input type="checkbox" data-action="${escapeAttr(a)}">${escapeHtml(a)}</label>`).join('')
    : '<p class="builder-empty">No actions configured for this reason yet.</p>';

  flowBody.innerHTML = `
    <div style="width:100%;">
      ${blocksHtml}
      <div class="section-label">Required Information</div>
      <div class="field-grid">${fieldsHtml}</div>
      <div class="section-label">Actions Taken</div>
      <div class="action-grid">${actionsHtml}</div>
    </div>
  `;

  flowBody.querySelectorAll('[data-field]').forEach(el => {
    const type = el.dataset.type;
    const evt = type === 'checkbox' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      currentFieldValues[el.dataset.field] = type === 'checkbox' ? el.checked : el.value;
      updateNote();
    });
    if (type === 'money'){
      el.addEventListener('blur', () => {
        const num = parseFloat(el.value.replace(/[^0-9.]/g, ''));
        el.value = isNaN(num) ? '' : num.toFixed(2);
        currentFieldValues[el.dataset.field] = el.value;
        updateNote();
      });
    }
  });
  flowBody.querySelectorAll('[data-action]').forEach(el => {
    el.addEventListener('change', () => {
      currentActionValues[el.dataset.action] = el.checked;
      updateNote();
    });
  });

  updateNote();
}

function findFieldMeta(id, plan, reason){
  const raw = CONFIG.reasons?.[plan]?.[reason];
  const pool = [
    ...(raw ? raw.fields : []),
    ...AUTHORIZATION_BLOCK.fields,
    ...VALIDATION_BLOCK.fields,
    { id: 'notes', label: 'Notes', type: 'textarea' },
  ];
  return pool.find(f => f.id === id);
}
function formatFieldValue(meta, val){
  if (meta?.type === 'checkbox') return val ? 'Yes' : 'No';
  if (meta?.type === 'money') return `$${val}`;
  return val;
}

function updateNote(){
  const plan = selPlan.value, callerType = selCallerType.value, reason = selReason.value;
  const onBehalfOf = selOnBehalf.value;
  let lines = [];

  if (plan || callerType || reason){
    lines.push(`Inbound Call From: ${callerType || '—'}${onBehalfOf ? ' (on behalf of ' + onBehalfOf + ')' : ''}`);
    lines.push(`Health Plan: ${plan || '—'}`);
    lines.push('');
    if (reason){
      lines.push(`Reason for Call: ${reason}`);
      lines.push('');
    }
    const filledFields = Object.entries(currentFieldValues).filter(([,v]) => v !== '' && v !== false);
    if (filledFields.length){
      lines.push('Details:');
      filledFields.forEach(([id, val]) => {
        const meta = findFieldMeta(id, plan, reason);
        lines.push(`${meta ? meta.label : id}: ${formatFieldValue(meta, val)}`);
      });
      lines.push('');
    }
    const checkedActions = Object.entries(currentActionValues).filter(([,v]) => v).map(([k]) => k);
    if (checkedActions.length){
      lines.push('Actions Taken:');
      checkedActions.forEach(a => lines.push(`• ${a}`));
    }
  }

  const text = lines.join('\n').trim();
  noteBody.value = text;
  noteMeta.textContent = text ? `${text.length} chars · assembled` : "0 chars · empty";
}

document.getElementById('btnClearNote').addEventListener('click', () => {
  currentFieldValues = {};
  currentActionValues = {};
  flowBody.querySelectorAll('[data-field]').forEach(el => el.type === 'checkbox' ? (el.checked = false) : (el.value = ''));
  flowBody.querySelectorAll('[data-action]').forEach(el => el.checked = false);
  updateNote();
});

/* ---------------- COPY NOTE -> PEPE APPROVED / PEPE PANIC ---------------- */
document.getElementById('btnCopyNote').addEventListener('click', () => {
  if (!noteBody.value) return;
  openConfirm();
});

function openConfirm(){
  modalBox.classList.remove('modal--wide');
  modalContent.innerHTML = `
    <div class="confirm">
      <div class="stage__eyebrow">SIGN-OFF REQUIRED</div>
      <h2 class="stage__title" style="font-size:24px;">Copy this note?</h2>
      <p style="color:var(--ink-dim); font-size:13px; line-height:1.6;">
        Pepe reviews before anything leaves the workstation.
      </p>
      <div class="confirm__actions">
        <button class="btn btn--green" id="btnPepeApprove">Pepe Approved</button>
        <button class="btn btn--red" id="btnPepePanic">Pepe Panic</button>
      </div>
    </div>`;
  overlay.classList.add('is-open');
  document.getElementById('btnPepeApprove').addEventListener('click', approveCopy);
  document.getElementById('btnPepePanic').addEventListener('click', closeModal);
}

function approveCopy(){
  navigator.clipboard?.writeText(noteBody.value);
  closeModal();
  triggerMistClear();
}

function triggerMistClear(){
  const mist = document.getElementById('mistOverlay');
  mist.classList.remove('is-active');
  void mist.offsetWidth;
  mist.classList.add('is-active');

  setTimeout(() => {
    currentFieldValues = {};
    currentActionValues = {};
    flowBody.querySelectorAll('[data-field]').forEach(el => el.type === 'checkbox' ? (el.checked = false) : (el.value = ''));
    flowBody.querySelectorAll('[data-action]').forEach(el => el.checked = false);
    updateNote();
    incrementCallCounter();
    mist.classList.remove('is-active');
  }, 3000);
}

/* ---------------- CALL COUNTER ---------------- */
const CALL_COUNT_KEY = 'pepepad_call_count_v1';
const CALL_COUNT_DATE_KEY = 'pepepad_call_count_date_v1';

function todayStr(){
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
function getCallCount(){
  const storedDate = localStorage.getItem(CALL_COUNT_DATE_KEY);
  if (storedDate !== todayStr()){
    localStorage.setItem(CALL_COUNT_DATE_KEY, todayStr());
    localStorage.setItem(CALL_COUNT_KEY, '0');
    return 0;
  }
  return parseInt(localStorage.getItem(CALL_COUNT_KEY) || '0', 10);
}
function renderCallCounter(){
  document.getElementById('callCounter').textContent = `CALLS TODAY: ${getCallCount()}`;
}
function incrementCallCounter(){
  const next = getCallCount() + 1;
  localStorage.setItem(CALL_COUNT_KEY, String(next));
  renderCallCounter();
}
renderCallCounter();
