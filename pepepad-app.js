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
  return ensureNotesField({
    ...raw,
    fields: [...raw.fields],
    path: raw.path || [...DEFAULT_PATH],
    template: raw.template || DEFAULT_TEMPLATE,
  });
}

// Ensures a stored reason object has path/template before we edit them in Builder.
function normalizeReason(plan, reason){
  const r = CONFIG.reasons[plan][reason];
  if (!r.path) r.path = [...DEFAULT_PATH];
  if (!r.template) r.template = DEFAULT_TEMPLATE;
  return r;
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

// Path = the order blocks render in. Admin-editable per reason.
const BLOCK_LABELS = {
  validation: "Validation Block",
  authorization: "Authorization Block",
  info: "Required Information",
  actions: "Actions Taken",
};
const DEFAULT_PATH = ["validation", "authorization", "info", "actions"];

const DEFAULT_TEMPLATE = `Inbound Call From: {callerType}
Health Plan: {plan}

Reason for Call: {reason}

{fields}

Actions Taken:
{actions}`;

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
  modalBox.classList.remove('modal--full');
  if (view === 'builder'){
    if (!BUILDER_STATE.activePlan && CONFIG.healthPlans.length) BUILDER_STATE.activePlan = CONFIG.healthPlans[0];
    modalBox.classList.add('modal--full');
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

/* ==================================================================
   PEPEBUILDER — admin CRUD for Health Plans / Caller Types / Reasons
   ================================================================== */
const BUILDER_STATE = { activePlan: null, activeReason: null };

function escapeHtml(s){ return String(s).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
function escapeAttr(s){ return String(s).replace(/"/g, '&quot;'); }

function listItemHtml(label, isActive, kind, meta){
  return `
    <div class="blist__item ${isActive ? 'is-active' : ''}" data-kind="${kind}" data-value="${escapeAttr(label)}">
      <span class="blist__label">${escapeHtml(label)}</span>
      ${meta ? `<span class="blist__meta">${escapeHtml(meta)}</span>` : ''}
      <button class="blist__x" data-del="${kind}" data-value="${escapeAttr(label)}" title="Remove">×</button>
    </div>`;
}

function fieldRowHtml(f, i, total){
  const isMoney = f.type === 'money';
  return `
    <div class="bfield">
      <div class="bfield__main">
        <span class="bfield__label">${escapeHtml(f.label)}</span>
        <span class="bfield__type">${f.type}</span>
      </div>
      ${isMoney ? `
        <div class="bfield__expiry">
          <label>Default expiry date</label>
          <input type="text" data-expiry-index="${i}" value="${escapeAttr(f.expiryDefault || '')}" placeholder="MM/DD/YYYY">
        </div>` : ''}
      <div class="bfield__ctrl">
        <button class="bmini" data-move-field="up" data-index="${i}" ${i===0?'disabled':''}>↑</button>
        <button class="bmini" data-move-field="down" data-index="${i}" ${i===total-1?'disabled':''}>↓</button>
        <button class="blist__x" data-del="field" data-index="${i}" title="Remove field">×</button>
      </div>
    </div>`;
}

function pathRowHtml(key, i, total){
  return `
    <div class="bpath__row">
      <span class="bpath__num">${i+1}</span>
      <span class="bpath__label">${BLOCK_LABELS[key] || key}</span>
      <div class="bfield__ctrl">
        <button class="bmini" data-move-path="up" data-index="${i}" ${i===0?'disabled':''}>↑</button>
        <button class="bmini" data-move-path="down" data-index="${i}" ${i===total-1?'disabled':''}>↓</button>
      </div>
    </div>`;
}

function builderEditorHtml(){
  const plan = BUILDER_STATE.activePlan, reason = BUILDER_STATE.activeReason;
  if (!plan) return `<div class="bempty-stage"><p>Select a Health Plan to begin.</p></div>`;
  if (!reason) return `<div class="bempty-stage"><p>Select a Reason from the middle column to edit its blocks, fields, actions, path, and note template.</p></div>`;

  const cfg = normalizeReason(plan, reason);

  return `
    <div class="beditor__head">
      <div class="stage__eyebrow">EDITING</div>
      <h3 class="beditor__title">${escapeHtml(reason)}</h3>
      <div class="beditor__sub">${escapeHtml(plan)}</div>
    </div>

    <div class="bpanel">
      <div class="bpanel__head">Path — order blocks appear in PepeFlow</div>
      <div class="bpath">
        ${cfg.path.map((k,i) => pathRowHtml(k, i, cfg.path.length)).join('')}
      </div>
      <p class="bhint">Validation and Authorization only appear when the Caller Type calls for them — but when they do, this is the order they render in.</p>
    </div>

    <div class="bpanel">
      <div class="bpanel__head">Fields</div>
      <div class="bfields">
        ${cfg.fields.filter(f => f.id !== 'notes').length
          ? cfg.fields.filter(f => f.id !== 'notes').map((f,i,arr) => fieldRowHtml(f, i, arr.length)).join('')
          : '<p class="bhint">No fields yet.</p>'}
      </div>
      <p class="bhint">A Notes field is added automatically to every reason.</p>
      <div class="badd">
        <input type="text" id="bNewFieldLabel" placeholder="Field label (e.g. OTC Balance)">
        <select id="bNewFieldType">
          <option value="text">Text</option>
          <option value="textarea">Text Area</option>
          <option value="money">Money (+ expiry)</option>
          <option value="checkbox">Checkbox</option>
        </select>
        <button class="btn btn--green" id="bAddField">+ Add Field</button>
      </div>
    </div>

    <div class="bpanel">
      <div class="bpanel__head">Actions</div>
      <div class="chip-list">
        ${cfg.actions.length ? cfg.actions.map((a,i) => `
          <span class="chip">${escapeHtml(a)}<button class="blist__x" data-del="action" data-index="${i}">×</button></span>
        `).join('') : '<p class="bhint">No actions yet.</p>'}
      </div>
      <div class="badd">
        <input type="text" id="bNewAction" placeholder="New action label">
        <button class="btn btn--green" id="bAddAction">+ Add Action</button>
      </div>
    </div>

    <div class="bpanel">
      <div class="bpanel__head">PepeNote Output Template</div>
      <textarea class="btemplate" id="bTemplate" spellcheck="false">${escapeHtml(cfg.template)}</textarea>
      <div class="btokens">
        <span class="btoken">{plan}</span>
        <span class="btoken">{callerType}</span>
        <span class="btoken">{onBehalfOf}</span>
        <span class="btoken">{reason}</span>
        <span class="btoken">{fields}</span>
        <span class="btoken">{actions}</span>
      </div>
      <div class="badd">
        <button class="btn btn--green" id="bSaveTemplate">Save Template</button>
        <button class="btn btn--ghost" id="bResetTemplate">Reset to Default</button>
      </div>
      <p class="bhint">This controls exactly what Copy Note produces — no more editing the note by hand each call.</p>
    </div>
  `;
}

function builderHtml(){
  const plan = BUILDER_STATE.activePlan;
  const reasonsForPlan = plan ? Object.keys(CONFIG.reasons[plan] || {}) : [];

  return `
    <div class="builder">
      <div class="builder__bar">
        <div>
          <div class="stage__eyebrow">CONFIGURATION</div>
          <h2 class="builder__title">PepeBuilder</h2>
        </div>
        <p class="builder__note">Changes save instantly and drive PepeFlow live.</p>
      </div>

      <div class="builder__grid">

        <div class="bcol">
          <div class="bcol__head">Health Plans</div>
          <div class="blist">
            ${CONFIG.healthPlans.length
              ? CONFIG.healthPlans.map(p => listItemHtml(p, p === plan, 'plan', `${Object.keys(CONFIG.reasons[p]||{}).length} reasons`)).join('')
              : '<p class="bhint">None yet.</p>'}
          </div>
          <div class="badd badd--stack">
            <input type="text" id="bNewPlan" placeholder="New health plan">
            <button class="btn btn--green" id="bAddPlan">+ Add Plan</button>
          </div>

          <div class="bcol__head" style="margin-top:24px;">Caller Types</div>
          <div class="blist">
            ${CONFIG.callerTypes.map(c => {
              let tag = '';
              if (isThirdPartyType(c)) tag = 'auth block';
              else if (isRepType(c)) tag = 'validation block';
              return listItemHtml(c, false, 'callerType', tag);
            }).join('')}
          </div>
          <div class="badd badd--stack">
            <input type="text" id="bNewCallerType" placeholder="New caller type">
            <button class="btn btn--green" id="bAddCallerType">+ Add</button>
          </div>
          <p class="bhint">Naming rule: a type containing "3rd party" triggers the Authorization block; one containing "rep" triggers Validation.</p>
        </div>

        <div class="bcol">
          <div class="bcol__head">Reasons ${plan ? `— ${escapeHtml(plan)}` : ''}</div>
          ${!plan ? '<p class="bhint">Select a Health Plan first.</p>' : `
            <div class="blist">
              ${reasonsForPlan.length
                ? reasonsForPlan.map(r => {
                    const rc = CONFIG.reasons[plan][r];
                    return listItemHtml(r, r === BUILDER_STATE.activeReason, 'reason', `${rc.fields.length} fields · ${rc.actions.length} actions`);
                  }).join('')
                : '<p class="bhint">No reasons yet for this plan.</p>'}
            </div>
            <div class="badd badd--stack">
              <input type="text" id="bNewReason" placeholder="New reason name">
              <button class="btn btn--green" id="bAddReason">+ Add Reason</button>
            </div>
            <p class="bhint">Click a reason to edit it in the panel on the right.</p>
          `}
        </div>

        <div class="bcol bcol--editor">
          ${builderEditorHtml()}
        </div>

      </div>
    </div>
  `;
}

function renderBuilder(){
  modalContent.innerHTML = builderHtml();
  attachBuilderListeners();
}

function attachBuilderListeners(){
  const plan = BUILDER_STATE.activePlan;

  modalContent.querySelectorAll('.blist__item').forEach(item => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('.blist__x')) return;
      const kind = item.dataset.kind, value = item.dataset.value;
      if (kind === 'plan'){ BUILDER_STATE.activePlan = value; BUILDER_STATE.activeReason = null; renderBuilder(); }
      if (kind === 'reason'){ BUILDER_STATE.activeReason = value; renderBuilder(); }
    });
  });

  modalContent.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const kind = btn.dataset.del;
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
        const cfg = normalizeReason(plan, BUILDER_STATE.activeReason);
        const visible = cfg.fields.filter(f => f.id !== 'notes');
        const target = visible[parseInt(btn.dataset.index, 10)];
        cfg.fields = cfg.fields.filter(f => f !== target);
      } else if (kind === 'action'){
        normalizeReason(plan, BUILDER_STATE.activeReason).actions.splice(parseInt(btn.dataset.index, 10), 1);
      }
      commitBuilderChange();
    });
  });

  modalContent.querySelectorAll('[data-move-field]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cfg = normalizeReason(plan, BUILDER_STATE.activeReason);
      const visible = cfg.fields.filter(f => f.id !== 'notes');
      const i = parseInt(btn.dataset.index, 10);
      const j = btn.dataset.moveField === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= visible.length) return;
      const notes = cfg.fields.filter(f => f.id === 'notes');
      [visible[i], visible[j]] = [visible[j], visible[i]];
      cfg.fields = [...visible, ...notes];
      commitBuilderChange();
    });
  });

  modalContent.querySelectorAll('[data-move-path]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cfg = normalizeReason(plan, BUILDER_STATE.activeReason);
      const i = parseInt(btn.dataset.index, 10);
      const j = btn.dataset.movePath === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= cfg.path.length) return;
      [cfg.path[i], cfg.path[j]] = [cfg.path[j], cfg.path[i]];
      commitBuilderChange();
    });
  });

  modalContent.querySelectorAll('[data-expiry-index]').forEach(input => {
    input.addEventListener('change', () => {
      const cfg = normalizeReason(plan, BUILDER_STATE.activeReason);
      const visible = cfg.fields.filter(f => f.id !== 'notes');
      const target = visible[parseInt(input.dataset.expiryIndex, 10)];
      if (target) target.expiryDefault = input.value.trim();
      saveConfig();
      syncFlowSelectsAfterBuilderChange();
    });
  });

  bindClick('#bAddPlan', () => {
    const val = modalContent.querySelector('#bNewPlan').value.trim();
    if (!val || CONFIG.healthPlans.includes(val)) return;
    CONFIG.healthPlans.push(val);
    CONFIG.reasons[val] = {};
    BUILDER_STATE.activePlan = val;
    BUILDER_STATE.activeReason = null;
    commitBuilderChange();
  });

  bindClick('#bAddCallerType', () => {
    const val = modalContent.querySelector('#bNewCallerType').value.trim();
    if (!val || CONFIG.callerTypes.includes(val)) return;
    CONFIG.callerTypes.push(val);
    commitBuilderChange();
  });

  bindClick('#bAddReason', () => {
    const val = modalContent.querySelector('#bNewReason').value.trim();
    if (!val || !plan) return;
    if (!CONFIG.reasons[plan]) CONFIG.reasons[plan] = {};
    if (CONFIG.reasons[plan][val]) return;
    CONFIG.reasons[plan][val] = { fields: [], actions: [], path: [...DEFAULT_PATH], template: DEFAULT_TEMPLATE };
    BUILDER_STATE.activeReason = val;
    commitBuilderChange();
  });

  bindClick('#bAddField', () => {
    const label = modalContent.querySelector('#bNewFieldLabel').value.trim();
    const type = modalContent.querySelector('#bNewFieldType').value;
    if (!label || !plan || !BUILDER_STATE.activeReason) return;
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `field_${Date.now()}`;
    const cfg = normalizeReason(plan, BUILDER_STATE.activeReason);
    const notes = cfg.fields.filter(f => f.id === 'notes');
    const visible = cfg.fields.filter(f => f.id !== 'notes');
    const newField = { id, label, type };
    if (type === 'money') newField.expiryDefault = '';
    cfg.fields = [...visible, newField, ...notes];
    commitBuilderChange();
  });

  bindClick('#bAddAction', () => {
    const val = modalContent.querySelector('#bNewAction').value.trim();
    if (!val || !plan || !BUILDER_STATE.activeReason) return;
    normalizeReason(plan, BUILDER_STATE.activeReason).actions.push(val.toUpperCase());
    commitBuilderChange();
  });

  bindClick('#bSaveTemplate', () => {
    const val = modalContent.querySelector('#bTemplate').value;
    normalizeReason(plan, BUILDER_STATE.activeReason).template = val;
    saveConfig();
    syncFlowSelectsAfterBuilderChange();
    flashSaved('#bSaveTemplate', 'Saved ✓');
  });

  bindClick('#bResetTemplate', () => {
    normalizeReason(plan, BUILDER_STATE.activeReason).template = DEFAULT_TEMPLATE;
    commitBuilderChange();
  });
}

function commitBuilderChange(){
  saveConfig();
  syncFlowSelectsAfterBuilderChange();
  renderBuilder();
}

function flashSaved(selector, text){
  const btn = modalContent.querySelector(selector);
  if (!btn) return;
  const orig = btn.textContent;
  btn.textContent = text;
  setTimeout(() => { btn.textContent = orig; }, 1200);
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
      <div class="field field--money-pair">
        <div class="field">
          <label>${escapeHtml(f.label)}</label>
          <div class="money-input">
            <input type="text" inputmode="decimal" data-field="${f.id}" data-type="money" placeholder="0.00">
          </div>
        </div>
        <div class="field field--expiry">
          <label>Exp. Date</label>
          <input type="text" data-field="${f.id}__exp" data-type="text" value="${escapeAttr(f.expiryDefault || '')}" placeholder="MM/DD/YYYY">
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

  // Blocks render in the order defined by this reason's configured path.
  const sections = {
    validation: needsValidation ? `
      <div class="block-required">
        <div class="block-required__title">Validation Required — ${escapeHtml(callerType)}</div>
        <div class="field-grid">${VALIDATION_BLOCK.fields.map(renderField).join('')}</div>
      </div>` : '',
    authorization: needsAuth ? `
      <div class="block-required">
        <div class="block-required__title">Authorization Required — 3rd Party</div>
        <div class="field-grid">${AUTHORIZATION_BLOCK.fields.map(renderField).join('')}</div>
      </div>` : '',
    info: `
      <div class="section-label">Required Information</div>
      <div class="field-grid">${cfg.fields.map(renderField).join('')}</div>`,
    actions: `
      <div class="section-label">Actions Taken</div>
      <div class="action-grid">${cfg.actions.length
        ? cfg.actions.map(a => `<label class="action-chip"><input type="checkbox" data-action="${escapeAttr(a)}">${escapeHtml(a)}</label>`).join('')
        : '<p class="bhint">No actions configured for this reason yet.</p>'}</div>`,
  };

  flowBody.innerHTML = `<div style="width:100%;">${cfg.path.map(k => sections[k] || '').join('')}</div>`;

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

function buildFieldsText(plan, reason){
  const lines = [];
  const seen = new Set();
  Object.entries(currentFieldValues).forEach(([id, val]) => {
    if (val === '' || val === false || val === undefined) return;
    if (id.endsWith('__exp')) return; // handled alongside its money field
    const meta = findFieldMeta(id, plan, reason);
    const label = meta ? meta.label : id;
    let line = `${label}: ${formatFieldValue(meta, val)}`;
    if (meta?.type === 'money'){
      const exp = currentFieldValues[`${id}__exp`];
      if (exp) line += ` | Exp: ${exp}`;
    }
    lines.push(line);
    seen.add(id);
  });
  return lines.join('\n');
}

function buildActionsText(){
  return Object.entries(currentActionValues)
    .filter(([,v]) => v)
    .map(([k]) => `• ${k}`)
    .join('\n');
}

function updateNote(){
  const plan = selPlan.value, callerType = selCallerType.value, reason = selReason.value;
  const onBehalfOf = selOnBehalf.value;

  if (!plan && !callerType && !reason){
    noteBody.value = '';
    noteMeta.textContent = "0 chars · empty";
    return;
  }

  const cfg = getReasonCfg(plan, reason);
  const template = cfg?.template || DEFAULT_TEMPLATE;

  const fieldsText = buildFieldsText(plan, reason);
  const actionsText = buildActionsText();

  let text = template
    .replace(/\{plan\}/g, plan || '—')
    .replace(/\{callerType\}/g, callerType || '—')
    .replace(/\{onBehalfOf\}/g, onBehalfOf || '')
    .replace(/\{reason\}/g, reason || '—')
    .replace(/\{fields\}/g, fieldsText)
    .replace(/\{actions\}/g, actionsText);

  // tidy: collapse 3+ blank lines left behind by empty tokens
  text = text.replace(/\n{3,}/g, '\n\n').trim();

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
  modalBox.classList.remove('modal--full');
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
