'use strict';
/* Action Recovery prototype: event wiring and start-up */

/* ---------- Events ---------- */
const actions = {
  home() { commitPending(); desk = null; cur = null; mode = 'home'; render(); },
  quit(b) {
    if (!quitArmed) { quitArmed = true; b.textContent = 'Click again to quit'; return; }
    commitPending(); run = null; desk = null; cur = null; busy = false; mode = 'home'; render();
  },
  sandbox(b) { desk = makeDesk(b.dataset.cond, SETS[0], false); cur = null; lastStatus = null; mode = 'sandbox'; render(); },
  tab(b) { commitPending(); desk.cond = b.dataset.cond; lastStatus = null; render(); },
  reset() { const c = desk.cond; commitPending(); desk = makeDesk(c, SETS[0], false); lastStatus = null; render(); },
  'start-round'() { startRound(); },
  del(b) { requestDelete(b.dataset.id); },
  undo() { undo('button'); },
  roster() { openRoster(); },
  add() { openAdd(); },
  skip() { if (!busy) { commitPending(); finishTask(true); } },
  'confirm-ok'(b) { const r = rec(b.dataset.id); closeModal(false); r.state = 'deleted'; removed(r); },
  'confirm-cancel'() { closeModal(true); },
  'guard-cancel'() { closeModal(true); },
  'guard-ok'(b) { const r = rec(b.dataset.id); closeModal(false); logEvent('guard-confirmed', r.id, fullName(r)); undoableDelete(r); },
  'guard-alt'(b) { const r = rec(b.dataset.id), alt = rec(b.dataset.alt); closeModal(false); guardStopped(r, 'guard-switched'); if (cur) cur.deleteClicks++; undoableDelete(alt); },
  'modal-close'() { closeModal(true); },
  view(b) { shownRun = store.get()[Number(b.dataset.i)]; mode = 'results'; render(); },
  clear(b) {
    if (b.dataset.armed) { store.set([]); render(); return; }
    b.dataset.armed = '1'; b.textContent = 'Click again to delete all';
  },
  csv() { download(`action-recovery-${shownRun.pid}-${shownRun.sessionId}.csv`, toCSV(shownRun), 'text/csv'); },
  json() { download(`action-recovery-${shownRun.pid}-${shownRun.sessionId}.json`, JSON.stringify(shownRun, null, 2), 'application/json'); },
  copy() {
    const ta = $('#csvOut'), note = $('#copyNote');
    const done = () => { note.textContent = 'Copied.'; };
    const fallback = () => { ta.focus(); ta.select(); note.textContent = 'Selected. Press Ctrl+C (⌘C) to copy.'; };
    try { navigator.clipboard.writeText(ta.value).then(done, fallback); } catch (e) { fallback(); }
  }
};

document.addEventListener('click', e => {
  if (e.target.matches('[data-scrim]')) { closeModal(true); return; }
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const fn = actions[b.dataset.act];
  if (fn) fn(b, e);
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const id = e.target.id;
  if (id === 'startForm') startStudy(($('#pid').value.trim() || 'P01'), $('#order').value);
  else if (id === 'addForm') submitAdd();
  else if (id === 'surveyForm') submitSurvey(e.target);
  else if (id === 'finalForm') submitFinal();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#modalRoot').innerHTML) { e.preventDefault(); closeModal(true); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && desk && (mode === 'task' || mode === 'sandbox')) {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    if (desk.pending) undo('keys');
    else { logEvent('undo-unavailable'); renderTable(); }
  }
});

render();
