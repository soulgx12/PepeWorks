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
const DEMO_REASONS = {
  "Balance Inquiry": {
    fields: [
      { id: "memberName", label: "Member Name", type: "text" },
      { id: "otcBalance", label: "OTC Balance", type: "text" },
      { id: "utilityBalance", label: "Utility Balance", type: "text" },
    ],
    actions: ["APP GUIDANCE", "CC GUIDE/GOOGLE RESOURCE PROVIDED", "TICKET CREATED"],
  },
  "Order Placement": {
    fields: [
      { id: "memberName", label: "Member Name", type: "text" },
      { id: "orderNumber", label: "Order Number", type: "text" },
      { id: "orderNotes", label: "Order Notes", type: "textarea" },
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

const selPlan = document.getElementById('selPlan');
const selCallerType = document.getElementById('selCallerType');
const selReason = document.getElementById('selReason');
const flowBody = document.getElementById('flowBody');
const flowMeta = document.getElementById('flowMeta');
const noteBody = document.getElementById('noteBody');
const noteMeta = document.getElementById('noteMeta');

let currentFieldValues = {};
let currentActionValues = {};

function renderFlow(){
  const plan = selPlan.value, callerType = selCallerType.value, reason = selReason.value;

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

  flowMeta.textContent = `${plan} · ${callerType} · ${reason}`;
  const cfg = DEMO_REASONS[reason];
  currentFieldValues = {};
  currentActionValues = {};

  if (!cfg){
    flowBody.innerHTML = `<div class="flow__empty"><p>No configuration published yet for "${reason}".</p></div>`;
    updateNote();
    return;
  }

  const fieldsHtml = cfg.fields.map(f => {
    const tag = f.type === 'textarea' ? 'textarea' : 'input';
    return `
      <div class="field">
        <label>${f.label}</label>
        <${tag} data-field="${f.id}" ${tag==='input' ? 'type="text"' : ''}></${tag}>
      </div>`;
  }).join('');

  const actionsHtml = cfg.actions.map((a, i) => `
    <label class="action-chip">
      <input type="checkbox" data-action="${a}">
      ${a}
    </label>`).join('');

  flowBody.innerHTML = `
    <div style="width:100%;">
      <div class="section-label">Required Information</div>
      <div class="field-grid">${fieldsHtml}</div>
      <div class="section-label">Actions Taken</div>
      <div class="action-grid">${actionsHtml}</div>
    </div>
  `;

  flowBody.querySelectorAll('[data-field]').forEach(el => {
    el.addEventListener('input', () => {
      currentFieldValues[el.dataset.field] = el.value;
      updateNote();
    });
  });
  flowBody.querySelectorAll('[data-action]').forEach(el => {
    el.addEventListener('change', () => {
      currentActionValues[el.dataset.action] = el.checked;
      updateNote();
    });
  });

  updateNote();
}

function updateNote(){
  const plan = selPlan.value, callerType = selCallerType.value, reason = selReason.value;
  let lines = [];

  if (plan || callerType || reason){
    lines.push(`Inbound Call From: ${callerType || '—'}`);
    lines.push(`Health Plan: ${plan || '—'}`);
    lines.push('');
    if (reason){
      lines.push(`Reason for Call: ${reason}`);
      lines.push('');
    }
    const filledFields = Object.entries(currentFieldValues).filter(([,v]) => v);
    if (filledFields.length){
      const cfg = DEMO_REASONS[reason];
      lines.push('Details:');
      filledFields.forEach(([id, val]) => {
        const f = cfg?.fields.find(fld => fld.id === id);
        lines.push(`${f ? f.label : id}: ${val}`);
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

[selPlan, selCallerType, selReason].forEach(sel => sel.addEventListener('change', renderFlow));

document.getElementById('btnCopyNote').addEventListener('click', () => {
  if (!noteBody.value) return;
  navigator.clipboard?.writeText(noteBody.value);
});
document.getElementById('btnClearNote').addEventListener('click', () => {
  currentFieldValues = {};
  currentActionValues = {};
  flowBody.querySelectorAll('[data-field]').forEach(el => el.value = '');
  flowBody.querySelectorAll('[data-action]').forEach(el => el.checked = false);
  updateNote();
});
