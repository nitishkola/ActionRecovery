'use strict';
/* Action Recovery prototype: modal dialogs: confirm, paper roster, add registration */

/* ---------- Modals ---------- */
let modalReturn = null;
let modalCancel = null;
function openModal(html, { wide = false, focus, onCancel } = {}) {
  modalReturn = document.activeElement;
  modalCancel = onCancel || null;
  $('#modalRoot').innerHTML = `<div class="scrim" data-scrim><div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
  const f = focus ? $(focus, $('#modalRoot')) : $('#modalRoot button');
  if (f) f.focus();
}
function closeModal(cancelled) {
  const cb = modalCancel;
  $('#modalRoot').innerHTML = '';
  modalCancel = null;
  if (modalReturn && document.contains(modalReturn)) modalReturn.focus();
  if (cancelled && cb) cb();
}

function openConfirm(r) {
  const shownAt = performance.now();
  openModal(`
    <h3>Delete this registration?</h3>
    <div class="reccard"><b>${esc(fullName(r))}</b><span class="mono">ID ${fmtId(r.id)}</span><span>${esc(r.course)} · ${esc(r.term)}</span></div>
    <p class="muted">This removes the student from ${esc(r.course)}. You can't undo this.</p>
    <div class="actions">
      <button class="btn" type="button" data-act="confirm-cancel">Cancel</button>
      <button class="btn danger" type="button" data-act="confirm-ok" data-id="${r.id}">Delete registration</button>
    </div>`, { focus: '[data-act=confirm-cancel]', onCancel: () => cancelConfirm(r, shownAt) });
}
function cancelConfirm(r, shownAt) {
  logEvent('confirm-cancelled', r.id, fullName(r));
  setStatus('', `Cancelled deleting ${fullName(r)}. Nothing was changed.`);
  if (desk.study && cur) {
    cur.cancels++;
    const wasWrong = !(cur.type === 'delete' && r.id === cur.target);
    if (wasWrong) { cur.prevented++; logEvent('slip-prevented', r.id, fullName(r)); }
  }
  renderTable();
}

function openRoster() {
  if (cur) cur.rosterOpened++;
  logEvent('roster-opened');
  const rows = desk.set.students.slice().sort(byName).map(s =>
    `<tr><td>${esc(fullName(s))}</td><td class="mono">${fmtId(s.id)}</td><td>${esc(s.course)}</td><td>${esc(s.term)}</td></tr>`).join('');
  openModal(`
    <div class="stack" style="gap:4px"><p class="eyebrow">Paper copy · printed Aug 28</p><h3>${esc(desk.set.name)}: original roster</h3></div>
    <p class="muted">The registrar's printed list from before any changes. Use it to re-enter a registration by hand.</p>
    <div class="tablewrap"><table><thead><tr><th>Student</th><th>ID</th><th>Course</th><th>Term</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="actions"><button class="btn" type="button" data-act="modal-close">Close</button></div>`, { wide: true });
}

function openAdd() {
  if (busy) return;
  logEvent('add-form-opened');
  const courses = [...new Set(desk.set.students.map(s => s.course))].sort();
  openModal(`
    <h3>Add a registration</h3>
    <form id="addForm" class="formgrid" novalidate>
      <label class="f full">Student ID <input type="text" id="fId" inputmode="numeric" autocomplete="off" placeholder="9 digits, e.g. 112 345 678"></label>
      <label class="f">First name <input type="text" id="fFirst" autocomplete="off"></label>
      <label class="f">Last name <input type="text" id="fLast" autocomplete="off"></label>
      <label class="f">Course <select id="fCourse"><option value="">Choose a course</option>${courses.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
      <label class="f">Term <select id="fTerm"><option>${TERM}</option></select></label>
      <p class="err full" id="fErr" hidden></p>
      <div class="actions full">
        <button class="btn" type="button" data-act="modal-close">Cancel</button>
        <button class="btn primary" type="submit">Add registration</button>
      </div>
    </form>`, { focus: '#fId' });
}
function submitAdd() {
  const id = $('#fId').value.replace(/\D/g, '');
  const first = $('#fFirst').value.trim(), last = $('#fLast').value.trim(), course = $('#fCourse').value;
  const err = $('#fErr');
  const fail = m => { err.textContent = m; err.hidden = false; };
  if (id.length !== 9) return fail('Enter the 9-digit student ID.');
  if (!first || !last) return fail('Enter the student\'s first and last name.');
  if (!course) return fail('Choose the course.');
  const r = rec(id);
  if (r && r.state === 'active') return fail(`${fullName(r)} (${fmtId(id)}) is already registered.`);
  closeModal(false);
  if (r) {
    if (r.state === 'pending') { desk.pending = null; hideToast(); }
    const typed = `${first} ${last} / ${course}`;
    if (typed.toLowerCase() !== `${fullName(r)} / ${r.course}`.toLowerCase()) logEvent('readd-mismatch', id, typed);
    restore(id, 're-entry');
  } else {
    desk.records.push({ id, first, last, course, term: TERM, state: 'active', extra: true, fresh: true });
    if (cur) cur.extraAdded++;
    logEvent('added-new', id, `${first} ${last}`);
    setStatus('res', `Added ${first} ${last} (${course}) at ${clock(Date.now())}`);
    renderTable();
  }
}

