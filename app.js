// app.js — PepePad.OS shell logic
// Plain JS, no build step. Everything below is demo/scaffold-level —
// swap DEMO_REASONS and the note template for your real PepeBuilder config later.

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
  // duplicate the set once so the marquee loop is seamless at -50% translate
  const html = [...lines, ...lines]
    .map(line => `<span>${line}</span>`)
    .join('');
  scroll.innerHTML = html;
}
initTicker();

/* ---------------- NAV / MODALS ---------------- */
const overlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');

const MODAL_VIEWS = {
  builder: () => `
    <div class="stage__eyebrow">CONFIGURATION</div>
    <h2 class="stage__title" style="font-size:26px;">PepeBuilder</h2>
    <p style="color:var(--ink-dim); font-size:13px; line-height:1.6;">
      Admin config lives here — Health Plans, Caller Types, Reasons, and per-Reason
      fields / actions / note templates. This is a placeholder view; the real
      Builder CRUD is the next build phase.
    </p>
  `,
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
    if (view === 'flow') return; // flow is the permanent center stage
    if (view === 'notes'){
      document.getElementById('view-notes').scrollIntoView({behavior:'smooth', block:'center'});
      return;
    }
    openModal(view);
  });
});

/* ---------------- PEPEFLOW DEMO CONFIG ---------------- */
// This is a placeholder config shape. Real config will come from PepeBuilder.
// Every reason automatically gets a trailing "Notes" field — see ensureNotesField().
const DEMO_REASONS = {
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
};

function ensureNotesField(cfg){
  if (!cfg.fields.find(f => f.id === 'notes')){
    cfg.fields = [...cfg.fields, { id: "notes", label: "Notes", type: "textarea" }];
  }
  return cfg;
}

// Caller-identity blocks: not tied to a Reason, tied to Caller Type / On Behalf Of.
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

function getRequiredBlocks(callerType, onBehalfOf){
  const needsAuth = callerType === "3rd Party" || (callerType === "Triple-S Rep" && onBehalfOf === "3rd Party");
  const needsValidation = callerType === "Triple-S Rep";
  return { needsAuth, needsValidation };
}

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

selCallerType.addEventListener('change', () => {
  const isRep = selCallerType.value === "Triple-S Rep";
  onBehalfWrap.style.display = isRep ? 'flex' : 'none';
  if (!isRep) selOnBehalf.value = '';
  renderFlow();
});
selOnBehalf.addEventListener('change', renderFlow);

function renderField(f){
  if (f.type === 'checkbox'){
    return `
      <label class="action-chip" style="grid-column: span 1;">
        <input type="checkbox" data-field="${f.id}" data-type="checkbox">
        ${f.label}
      </label>`;
  }
  if (f.type === 'money'){
    return `
      <div class="field">
        <label>${f.label}</label>
        <div class="money-input">
          <input type="text" inputmode="decimal" data-field="${f.id}" data-type="money" placeholder="0.00">
        </div>
      </div>`;
  }
  if (f.type === 'textarea'){
    return `
      <div class="field" style="grid-column: 1 / -1;">
        <label>${f.label}</label>
        <textarea data-field="${f.id}" data-type="textarea"></textarea>
      </div>`;
  }
  return `
    <div class="field">
      <label>${f.label}</label>
      <input type="text" data-field="${f.id}" data-type="text">
    </div>`;
}

function renderFlow(){
  const plan = selPlan.value, callerType = selCallerType.value, reason = selReason.value;
  const onBehalfOf = selOnBehalf.value;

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
  const cfg = ensureNotesField(DEMO_REASONS[reason] ? {...DEMO_REASONS[reason], fields:[...DEMO_REASONS[reason].fields]} : null);
  currentFieldValues = {};
  currentActionValues = {};

  if (!cfg){
    flowBody.innerHTML = `<div class="flow__empty"><p>No configuration published yet for "${reason}".</p></div>`;
    updateNote();
    return;
  }

  const { needsAuth, needsValidation } = getRequiredBlocks(callerType, onBehalfOf);

  let blocksHtml = '';
  if (needsValidation){
    blocksHtml += `
      <div class="block-required">
        <div class="block-required__title">Validation Required — Triple-S Rep</div>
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

  const actionsHtml = cfg.actions.map(a => `
    <label class="action-chip">
      <input type="checkbox" data-action="${a}">
      ${a}
    </label>`).join('');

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

function findFieldMeta(id, reason){
  const cfg = DEMO_REASONS[reason];
  const pool = [
    ...(cfg ? cfg.fields : []),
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
        const meta = findFieldMeta(id, reason);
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

[selPlan, selReason].forEach(sel => sel.addEventListener('change', renderFlow));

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
  void mist.offsetWidth; // restart animation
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
