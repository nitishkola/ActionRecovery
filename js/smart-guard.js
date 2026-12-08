'use strict';
/* Action Recovery prototype: Smart Guard risk rules and pause dialog */

/* ---------- Smart Guard: risk check ---------- */
function lev(a, b) {
  a = a.toLowerCase(); b = b.toLowerCase();
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const idDiff = (a, b) => [...a].filter((c, i) => c !== b[i]).length;
const looksAlike = (a, b) => lev(fullName(a), fullName(b)) <= 2 || a.last.toLowerCase() === b.last.toLowerCase() || idDiff(a.id, b.id) <= 2;

function riskOf(r) {
  const t = performance.now(), out = [];
  const twin = desk.records.find(o => o !== r && o.state === 'active' && looksAlike(o, r));
  if (twin) out.push({ kind: 'lookalike', twin, text: `${fullName(r)} looks like ${fullName(twin)}${twin.course === r.course ? ', who is in the same course' : ''}. Check the name and ID.` });
  if (desk.lastShift && t - desk.lastShift < 900) out.push({ kind: 'hasty', text: `The list changed ${((t - desk.lastShift) / 1000).toFixed(1)} s ago, so rows may have moved under your cursor.` });
  if (r.restoredAt && t - r.restoredAt < 60000) out.push({ kind: 'restored', text: `You restored ${fullName(r)} ${Math.max(1, Math.round((t - r.restoredAt) / 1000))} s ago.` });
  return out;
}

// Highlights the part of `text` that differs from `other` (common prefix and suffix left plain).
function markDiff(text, other) {
  let p = 0, q = 0;
  while (p < text.length && p < other.length && text[p] === other[p]) p++;
  while (q < text.length - p && q < other.length - p && text[text.length - 1 - q] === other[other.length - 1 - q]) q++;
  const mid = text.slice(p, text.length - q);
  return esc(text.slice(0, p)) + (mid ? `<mark>${esc(mid)}</mark>` : '') + esc(text.slice(text.length - q));
}

function openGuard(r, reasons) {
  const twin = (reasons.find(x => x.kind === 'lookalike') || {}).twin;
  if (cur) cur.guardShown++;
  logEvent('guard-shown', r.id, reasons.map(x => x.kind).join('+'));
  const card = (x, other, cls) => `<div class="gcard ${cls}"><span class="eyebrow">${cls === 'pick' ? 'You clicked' : 'Look-alike'}</span>
    <b>${other ? markDiff(fullName(x), fullName(other)) : esc(fullName(x))}</b>
    <span class="mono">ID ${other ? markDiff(fmtId(x.id), fmtId(other.id)) : fmtId(x.id)}</span><span>${esc(x.course)}</span></div>`;
  openModal(`
    <div class="stack" style="gap:4px"><p class="eyebrow guard-eyebrow">Smart Guard paused this delete</p><h3>Is this the right student?</h3></div>
    <ul class="reasons">${reasons.map(x => `<li>${esc(x.text)}</li>`).join('')}</ul>
    ${twin ? `<div class="pair">${card(r, twin, 'pick')}${card(twin, r, 'alt')}</div>` : ''}
    <p class="muted" style="font-size:13px">${twin ? 'Whichever you delete' : 'If you delete it'}, you can undo it for 8 seconds.</p>
    <div class="actions">
      <button class="btn" type="button" data-act="guard-cancel">Cancel</button>
      ${twin ? `<button class="btn" type="button" data-act="guard-alt" data-id="${r.id}" data-alt="${twin.id}">Delete ${esc(fullName(twin))} instead</button>` : ''}
      <button class="btn danger" type="button" data-act="guard-ok" data-id="${r.id}">Delete ${esc(fullName(r))}</button>
    </div>`, { wide: !!twin, focus: '[data-act=guard-cancel]', onCancel: () => guardStopped(r, 'guard-cancelled') });
}

function guardStopped(r, type) {
  logEvent(type, r.id, fullName(r));
  if (type === 'guard-cancelled') setStatus('', `Cancelled deleting ${fullName(r)}. Nothing was changed.`);
  if (desk.study && cur) {
    if (type === 'guard-switched') cur.guardSwitched++;
    const wasWrong = !(cur.type === 'delete' && r.id === cur.target);
    if (wasWrong) { cur.prevented++; logEvent('slip-prevented', r.id, fullName(r)); }
  }
  renderTable();
}

