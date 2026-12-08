'use strict';
/* Action Recovery prototype: the four delete behaviours, Undo and restore */

/* ---------- Deletion and recovery ---------- */
function requestDelete(id) {
  if (busy) return;
  const r = rec(id);
  if (!r || r.state !== 'active') return;
  if (cur) cur.deleteClicks++;
  if (desk.cond === 'confirm') return openConfirm(r);
  if (desk.cond === 'guard') {
    const reasons = riskOf(r);
    if (reasons.length) return openGuard(r, reasons);
    logEvent('guard-passed', r.id, fullName(r));
    return undoableDelete(r);
  }
  if (desk.cond === 'undo') return undoableDelete(r);
  r.state = 'deleted';
  removed(r);
}

function undoableDelete(r) {
  commitPending();
  r.state = 'pending';
  desk.pending = { id: r.id, at: performance.now(), expires: performance.now() + UNDO_MS };
  removed(r);
  showToast();
}


/* ---------- Removal, commit and restore ---------- */
function removed(r) {
  logEvent('deleted', r.id, fullName(r));
  setStatus('del', `Deleted ${fullName(r)} (${r.course}) at ${clock(Date.now())}`);
  desk.lastShift = performance.now();
  if (desk.study && cur) {
    const isTarget = cur.type === 'delete' && r.id === cur.target;
    if (!isTarget) {
      cur.wrong++;
      if (r.id === cur.twin) cur.twinSlip = true;
      desk.openErrors[r.id] = performance.now();
      logEvent('wrong-deletion', r.id, fullName(r));
    }
  }
  renderTable();
  checkDone();
}

function commitPending() {
  if (!desk || !desk.pending) return;
  const r = rec(desk.pending.id);
  if (r && r.state === 'pending') { r.state = 'deleted'; logEvent('undo-expired', r.id, fullName(r)); }
  desk.pending = null;
  hideToast();
}

function restore(id, how) {
  const r = rec(id);
  if (!r || r.state === 'active') return;
  r.state = 'active';
  r.fresh = true;
  r.restoredAt = performance.now();
  desk.lastShift = performance.now();
  logEvent('restored', id, `${fullName(r)} via ${how}`);
  setStatus('res', `Restored ${fullName(r)} (${r.course}) at ${clock(Date.now())}`);
  if (desk.study && cur) {
    if (how === 'undo') cur.undoUsed++; else cur.readded++;
    if (desk.openErrors[id] != null) {
      cur.recoveries.push(performance.now() - desk.openErrors[id]);
      delete desk.openErrors[id];
    }
  }
  renderTable();
  checkDone();
}

function undo(method) {
  if (!desk || !desk.pending || busy) return;
  const id = desk.pending.id;
  desk.pending = null;
  hideToast();
  restore(id, 'undo');
  if (method === 'keys') logEvent('undo-shortcut', id);
}

