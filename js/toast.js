'use strict';
/* Action Recovery prototype: Undo toast with countdown */

/* ---------- Toast ---------- */
function showToast() {
  const t = $('#toast');
  const r = rec(desk.pending.id);
  t.querySelector('.msg').textContent = `Deleted ${fullName(r)} · ${r.course}`;
  t.hidden = false;
  const bar = t.querySelector('.bar i');
  bar.style.transition = 'none';
  bar.style.transform = 'scaleX(1)';
  void bar.offsetWidth;
  bar.style.transition = `transform ${UNDO_MS}ms linear`;
  bar.style.transform = 'scaleX(0)';
  clearInterval(toastTimer);
  const tick = () => {
    if (!desk || !desk.pending) return clearInterval(toastTimer);
    const left = desk.pending.expires - performance.now();
    if (left <= 0) { clearInterval(toastTimer); commitPending(); renderTable(); return; }
    t.querySelector('.secs').textContent = Math.ceil(left / 1000) + 's';
  };
  tick();
  toastTimer = setInterval(tick, 200);
}
function hideToast() { clearInterval(toastTimer); $('#toast').hidden = true; }

