'use strict';
/* Action Recovery prototype: per-condition metrics and CSV/JSON export */

/* ---------- Metrics ---------- */
function summarize(session) {
  return COND_KEYS.map(cond => {
    const r = session.rounds.find(x => x.cond === cond);
    if (!r) return null;
    const ts = r.tasks;
    const restoreTask = ts.find(t => t.type === 'restore');
    const recov = ts.flatMap(t => t.recoveries);
    const rankPos = session.final ? session.final.rank.indexOf(cond) + 1 : null;
    return {
      cond, position: r.position, roster: r.roster,
      totalS: ts.reduce((a, t) => a + t.durationMs, 0) / 1000,
      meanDeleteS: mean(ts.filter(t => t.type === 'delete').map(t => t.durationMs / 1000)),
      wrong: ts.reduce((a, t) => a + t.wrong, 0),
      prevented: ts.reduce((a, t) => a + t.prevented, 0),
      guardShown: ts.reduce((a, t) => a + (t.guardShown || 0), 0),
      errRecoveryS: recov.length ? mean(recov) / 1000 : null,
      restoreS: restoreTask ? restoreTask.durationMs / 1000 : null,
      unrecovered: ts.reduce((a, t) => a + t.unrecovered, 0),
      skipped: ts.filter(t => t.skipped).length,
      survey: r.survey || {}, rank: rankPos
    };
  }).filter(Boolean);
}

function toCSV(session) {
  const head = ['participant','session','started','position','condition','roster','task','task_type','target_id','duration_s','wrong_deletions','twin_slip','prevented_slips','dialog_cancels','guard_shown','guard_switched','error_recovery_s','unrecovered_errors','undo_used','re_entered','roster_opened','skipped','satisfaction','confidence','control','visibility','preference_rank'];
  const lines = [head.join(',')];
  const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  for (const r of session.rounds) {
    const rank = session.final ? session.final.rank.indexOf(r.cond) + 1 : '';
    for (const t of r.tasks) {
      lines.push([session.pid, session.sessionId, session.startedAt, r.position, r.cond, r.roster, t.i + 1, t.type, t.target,
        fmt(t.durationMs / 1000, 2), t.wrong, t.twinSlip ? 1 : 0, t.prevented, t.cancels, t.guardShown || 0, t.guardSwitched || 0,
        t.recoveries.length ? fmt(mean(t.recoveries) / 1000, 2) : '', t.unrecovered, t.undoUsed, t.readded, t.rosterOpened, t.skipped ? 1 : 0,
        r.survey?.satisfaction ?? '', r.survey?.confidence ?? '', r.survey?.control ?? '', r.survey?.visibility ?? '', rank].map(q).join(','));
    }
  }
  return lines.join('\n');
}

let dlNs;
async function download(name, text, type) {
  const note = $('#copyNote');
  if (window.claude && window.claude.use) {
    if (dlNs === undefined) { try { dlNs = await window.claude.use('downloads'); } catch (e) { dlNs = null; } }
    if (dlNs) {
      try { await dlNs.save({ filename: name, data: text }); if (note) note.textContent = 'Saved ' + name + '.'; }
      catch (e) { if (note) note.textContent = e && e.code === 'declined' ? 'Download cancelled.' : 'Download unavailable here. Use Copy CSV instead.'; }
      return;
    }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  } catch (e) { /* blocked in some viewers; Copy is the fallback */ }
}

