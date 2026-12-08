'use strict';
/* Action Recovery prototype: screens and the roster table */

/* ---------- Rendering ---------- */
const byName = (a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first);

function header() {
  let steps = '';
  if (run && ['intro','task','survey','final'].includes(mode)) {
    steps = run.order.map((c, i) => {
      const cls = i < run.pos ? 'done' : (i === run.pos && mode !== 'final' ? 'now' : '');
      return `<span class="step ${cls}">${i + 1}. ${esc(CONDS[c].label)}</span>`;
    }).join('') + `<span class="step ${mode === 'final' ? 'now' : ''}">Preference</span>`;
  }
  const right = mode === 'home' ? '' : (run
    ? `<button class="btn ghost small" type="button" data-act="quit">${quitArmed ? 'Click again to quit' : 'Quit study'}</button>`
    : `<button class="btn ghost small" type="button" data-act="home">Back to start</button>`);
  return `<header class="top"><div class="top-in">
    <div class="brand"><b>Registration Desk</b><span>Action Recovery study prototype</span></div>
    <div class="steps">${steps}</div>${right}</div></header>`;
}

function render() {
  quitArmed = false;
  const app = $('#app');
  let body = '';
  if (mode === 'home') body = viewHome();
  else if (mode === 'intro') body = viewIntro();
  else if (mode === 'task' || mode === 'sandbox') body = viewDesk();
  else if (mode === 'survey') body = viewSurvey();
  else if (mode === 'final') body = viewFinal();
  else if (mode === 'results') body = viewResults(shownRun);
  app.innerHTML = header() + `<main>${body}</main>`;
  if (mode === 'task' || mode === 'sandbox') renderTable();
  window.scrollTo(0, 0);
}

function viewHome() {
  const sessions = store.get();
  const orderOpts = perms(COND_KEYS).map(p => `<option value="${p.join(',')}">${p.map(c => CONDS[c].label).join(' → ')}</option>`).join('');
  return `
  <section class="hero">
    <p class="eyebrow">HCI project · Error prevention and recovery</p>
    <h1>Action Recovery</h1>
    <p class="lede">A student registration desk with four ways to delete a record. Three are the usual ones: immediate delete, a confirmation dialog, and Undo. The fourth, Smart Guard, is new: it lets safe deletes through with Undo and only stops the ones that look like slips. Run the study to time each method, count slips, and measure how long recovery takes.</p>
  </section>
  <div class="cols">
    <form class="panel stack" id="startForm">
      <h2>Run the study</h2>
      <p class="muted">Four rounds, one per deletion method, each with five tasks on a fresh roster of 12 students. After each round you rate the method; at the end you rank all four. About 12 minutes.</p>
      <label class="f">Participant ID <input type="text" id="pid" value="P01" autocomplete="off"></label>
      <label class="f">Order of methods
        <select id="order"><option value="random">Random order</option>${orderOpts}</select></label>
      <div class="row"><button class="btn primary" type="submit">Start study</button></div>
    </form>
    <div class="panel stack">
      <h2>Try a method</h2>
      <p class="muted">Practice mode. Nothing is timed or saved.</p>
      <div class="conds">${COND_KEYS.map(c => `
        <button class="cond" type="button" data-act="sandbox" data-cond="${c}"><span class="glyph">${CONDS[c].glyph}</span><b>${CONDS[c].label}</b><span>${CONDS[c].blurb}</span></button>`).join('')}
      </div>
    </div>
  </div>
  <section class="panel stack">
    <h2>Principles in the prototype</h2>
    <div class="principles">
      <div><b>Error prevention</b><p>The confirmation dialog names the student and focuses Cancel by default, so a slip is caught before it happens.</p></div>
      <div><b>User control and freedom</b><p>Undo gives an emergency exit for 8 seconds without asking for permission up front.</p></div>
      <div><b>Visibility of system status</b><p>A status line reports every change, and the Undo toast shows a countdown of the time left to reverse it.</p></div>
      <div><b>Error recovery</b><p>Mistakes are recovered by Undo, or, where no undo exists, by re-entering the record from the paper roster.</p></div>
      <div><b>Adaptive friction (new)</b><p>Smart Guard spends the user's attention only on risky deletes, explains why it paused, and offers the student you probably meant.</p></div>
    </div>
  </section>
  <section class="panel stack">
    <div class="row" style="justify-content:space-between"><h2>Saved sessions</h2>${sessions.length ? `<button class="btn ghost small" type="button" data-act="clear">Delete all sessions</button>` : ''}</div>
    ${sessions.length ? `<div class="sessions">${sessions.map((s, i) => `
      <div class="sess"><span><b>${esc(s.pid)}</b> <span class="mono muted">${esc(s.sessionId)}</span> · ${new Date(s.startedAt).toLocaleString()}</span>
      <button class="btn small" type="button" data-act="view" data-i="${i}">View results</button></div>`).join('')}</div>`
      : `<p class="muted">No sessions yet. Finished sessions are saved in this browser and appear here.</p>`}
  </section>`;
}

function viewIntro() {
  const c = run.order[run.pos];
  return `<section class="panel stack" style="max-width:640px">
    <p class="eyebrow">Round ${run.pos + 1} of ${run.order.length} · ${esc(SETS[run.pos].name)}</p>
    <h2 style="font-size:30px">${esc(CONDS[c].label)}</h2>
    <p>${esc(CONDS[c].blurb)}</p>
    <p class="muted">You'll get five tasks, one at a time, on a roster of 12 students. Work as you would at a real registrar's desk: quickly, but carefully. Each task ends on its own when the roster is correct. If you delete the wrong student, put them back before you continue.</p>
    <div class="row"><button class="btn primary" type="button" data-act="start-round">Start round ${run.pos + 1}</button></div>
  </section>`;
}

function viewDesk() {
  let side;
  if (mode === 'task') {
    const t = cur;
    const r = desk.set.students.find(s => s.id === t.target);
    const who = `<strong>${esc(fullName(r))}</strong> <span class="mono">(ID ${fmtId(r.id)})</span> from ${esc(r.course)}`;
    const body = t.type === 'delete'
      ? `Delete the registration for ${who}.`
      : `The advisor's office says dropping ${who} was a mistake. Put this registration back.`;
    side = `<aside class="panel taskcard">
      <p class="eyebrow">Task ${t.i + 1} of ${desk.set.tasks.length} · ${esc(CONDS[desk.cond].label)}</p>
      <h2>${t.type === 'delete' ? 'Drop a registration' : 'Reverse a drop'}</h2>
      <p class="body">${body}</p>
      <ul class="tasklist">${desk.set.tasks.map((x, i) => `<li class="${i < t.i ? 'done' : i === t.i ? 'now' : ''}"><i></i>${x.type === 'delete' ? 'Drop' : 'Reverse drop'}: ${esc(fullName(desk.set.students.find(s => s.id === x.target)))}</li>`).join('')}</ul>
      <div class="row"><button class="btn ghost small" type="button" data-act="skip">Skip this task</button></div>
    </aside>`;
  } else {
    side = `<aside class="panel taskcard">
      <p class="eyebrow">Practice mode</p>
      <div class="tabs" role="group" aria-label="Deletion method">${COND_KEYS.map(c => `<button type="button" data-act="tab" data-cond="${c}" aria-pressed="${desk.cond === c}">${TAB_LABEL[c]}</button>`).join('')}</div>
      <p class="muted" style="font-size:14px">${esc(CONDS[desk.cond].blurb)}</p>
      <div class="row"><button class="btn small" type="button" data-act="reset">Reset roster</button></div>
      <div class="stack" style="gap:6px"><p class="eyebrow">Activity</p><ul class="log" id="log"></ul></div>
    </aside>`;
  }
  return `<div class="desk">${side}
    <section class="panel roster">
      <div class="roster-head"><h2>${TERM} registrations</h2><span class="count" id="count"></span>
        <button class="btn small" type="button" data-act="roster">Paper roster</button>
        <button class="btn small" type="button" data-act="add">Add registration</button></div>
      <div class="tablewrap"><table>
        <thead><tr><th>Student</th><th>ID</th><th>Course</th><th>Term</th><th>Status</th><th><span class="muted" style="text-transform:none;letter-spacing:0">Action</span></th></tr></thead>
        <tbody id="tbody"></tbody></table></div>
      <div class="statusline" id="status" aria-live="polite"></div>
    </section></div>`;
}

function setStatus(kind, text) { lastStatus = { kind, text }; }

function renderTable() {
  const tb = $('#tbody');
  if (!tb) return;
  const rows = desk.records.filter(r => r.state === 'active').sort(byName);
  tb.innerHTML = rows.length ? rows.map(r => `
    <tr class="${r.fresh ? 'fresh' : ''}"><td><b>${esc(fullName(r))}</b></td><td class="mono">${fmtId(r.id)}</td><td>${esc(r.course)}</td><td>${esc(r.term)}</td>
    <td><span class="chip ${r.extra ? 'new' : ''}">${r.extra ? 'New' : 'Registered'}</span></td>
    <td><button class="del" type="button" data-act="del" data-id="${r.id}" aria-label="Delete ${esc(fullName(r))}">Delete</button></td></tr>`).join('')
    : `<tr><td colspan="6" class="empty">No registrations left. Use Add registration to enter one.</td></tr>`;
  desk.records.forEach(r => { r.fresh = false; });
  $('#count').textContent = `${rows.length} student${rows.length === 1 ? '' : 's'}`;
  const st = $('#status');
  st.className = 'statusline' + (lastStatus ? (lastStatus.kind === 'del' ? ' st-del' : lastStatus.kind === 'res' ? ' st-res' : '') : '');
  st.innerHTML = `<span class="dot"></span><span>${esc(lastStatus ? lastStatus.text : `${rows.length} registrations loaded. No changes yet.`)}</span>`;
  const log = $('#log');
  if (log) {
    const labels = { 'deleted':'Deleted', 'restored':'Restored', 'confirm-cancelled':'Cancelled delete', 'undo-expired':'Undo expired', 'added-new':'Added', 'roster-opened':'Opened paper roster', 'add-form-opened':'Opened add form', 'undo-shortcut':'Used Ctrl+Z', 'undo-unavailable':'Tried Ctrl+Z (no undo here)' };
    const items = desk.log.filter(e => labels[e.type]).slice(0, 8);
    log.innerHTML = items.length ? items.map(e => `<li><time>${clock(e.t)}</time><span>${labels[e.type]}${e.detail ? ': ' + esc(e.detail) : ''}</span></li>`).join('') : '<li class="muted">Delete a student to see what happens.</li>';
  }
}

function viewSurvey() {
  const c = run.order[run.pos];
  return `<form class="panel stack" id="surveyForm" style="max-width:720px">
    <p class="eyebrow">Round ${run.pos + 1} of ${run.order.length} done</p>
    <h2>How was ${esc(CONDS[c].label.toLowerCase())}?</h2>
    <p class="muted">Rate each statement from 1 (strongly disagree) to 7 (strongly agree).</p>
    <div class="likert">${SURVEY.map(q => `
      <fieldset class="q" style="border:0;padding:0;margin:0"><legend style="padding:0"><p>${esc(q.text)}</p></legend>
        <div class="scale">${[1,2,3,4,5,6,7].map(v => `<label><input type="radio" name="${q.key}" value="${v}" id="${q.key}${v}">${v}</label>`).join('')}</div>
        <div class="anchors"><span>Strongly disagree</span><span>Strongly agree</span></div>
      </fieldset>`).join('')}</div>
    <label class="f">Anything you noticed? (optional) <textarea id="sComment"></textarea></label>
    <p class="err" id="sErr" hidden></p>
    <div class="row"><button class="btn primary" type="submit">${run.pos + 1 < run.order.length ? 'Continue to round ' + (run.pos + 2) : 'Continue to preference'}</button></div>
  </form>`;
}

function viewFinal() {
  const opts = `<option value="">Choose a method</option>` + COND_KEYS.map(c => `<option value="${c}">${CONDS[c].label}</option>`).join('');
  return `<form class="panel stack" id="finalForm" style="max-width:640px">
    <p class="eyebrow">Last step</p>
    <h2>Which method would you want in a real registration system?</h2>
    <div class="formgrid">
      ${['First','Second','Third','Fourth'].map((n, i) => `<label class="f">${n} choice <select id="r${i + 1}">${opts}</select></label>`).join('')}
    </div>
    <label class="f">Why? (optional) <textarea id="fnWhy"></textarea></label>
    <p class="err" id="fnErr" hidden></p>
    <div class="row"><button class="btn primary" type="submit">Finish and see results</button></div>
  </form>`;
}

function barChart(title, unit, rows, key) {
  const W = 420, rowH = 34, padL = 140, padR = 56, H = rows.length * rowH + 8;
  const max = Math.max(1, ...rows.map(r => r[key] ?? 0));
  const bars = rows.map((r, i) => {
    const v = r[key];
    const w = v == null ? 0 : Math.max(2, (v / max) * (W - padL - padR));
    const y = 4 + i * rowH;
    return `<text x="0" y="${y + 20}" font-size="13" fill="var(--ink)">${esc(CONDS[r.cond].label)}</text>
      <rect x="${padL}" y="${y + 6}" width="${W - padL - padR}" height="20" rx="4" fill="var(--sunken)"></rect>
      <rect x="${padL}" y="${y + 6}" width="${w}" height="20" rx="4" fill="var(--accent)"></rect>
      <text x="${padL + w + 6}" y="${y + 20}" font-size="12" fill="var(--muted)" font-family="var(--f-mono)">${v == null ? 'n/a' : fmt(v) + unit}</text>`;
  }).join('');
  return `<div class="chart"><h3>${esc(title)}</h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${bars}</svg></div>`;
}

function viewResults(s) {
  if (!s) return '';
  const sum = summarize(s);
  const row = (label, f) => `<tr><td>${label}</td>${sum.map(r => `<td>${f(r)}</td>`).join('')}</tr>`;
  const csv = toCSV(s);
  return `
  <section class="hero" style="max-width:none">
    <p class="eyebrow">Results · ${esc(s.pid)} · <span class="mono">${esc(s.sessionId)}</span> · ${new Date(s.startedAt).toLocaleString()}</p>
    <h1 style="font-size:36px">Session results</h1>
    <p class="muted">Order: ${s.order.map(c => CONDS[c].label).join(' → ')}${s.orderChoice === 'random' ? ' (random)' : ''}</p>
  </section>
  <section class="panel stack">
    <div class="charts">
      ${barChart('Total time for five tasks', ' s', sum, 'totalS')}
      ${barChart('Time to reverse the mistaken drop (task 4)', ' s', sum, 'restoreS')}
    </div>
  </section>
  <section class="panel stack">
    <h2>By method</h2>
    <div class="metrics"><table>
      <thead><tr><th>Measure</th>${sum.map(r => `<th>${esc(CONDS[r.cond].label)}</th>`).join('')}</tr></thead>
      <tbody>
        ${row('Round position', r => r.position)}
        ${row('Total task time (s)', r => fmt(r.totalS))}
        ${row('Mean time per drop (s)', r => fmt(r.meanDeleteS))}
        ${row('Wrong deletions', r => r.wrong)}
        ${row('Slips stopped', r => r.cond === 'confirm' || r.cond === 'guard' ? r.prevented : '–')}
        ${row('Times Smart Guard paused', r => r.cond === 'guard' ? r.guardShown : '–')}
        ${row('Mean error recovery (s)', r => fmt(r.errRecoveryS))}
        ${row('Reverse-a-drop task (s)', r => fmt(r.restoreS))}
        ${row('Unrecovered errors', r => r.unrecovered)}
        ${row('Skipped tasks', r => r.skipped)}
        ${SURVEY.map(q => row(q.key[0].toUpperCase() + q.key.slice(1) + ' (1–7)', r => r.survey[q.key] ?? '–')).join('')}
        ${row('Preference rank', r => r.rank ? `<span class="pill">#${r.rank}</span>` : '–')}
      </tbody></table></div>
    ${s.final?.why ? `<p><b>Why:</b> ${esc(s.final.why)}</p>` : ''}
    ${s.rounds.filter(r => r.survey?.comment).map(r => `<p><b>${esc(CONDS[r.cond].label)}:</b> ${esc(r.survey.comment)}</p>`).join('')}
  </section>
  <section class="panel stack">
    <h2>Export</h2>
    <p class="note">One row per task, with the round's ratings and the preference rank repeated on each row. The JSON file also holds the full event log.</p>
    <div class="row">
      <button class="btn primary" type="button" data-act="csv">Download CSV</button>
      <button class="btn" type="button" data-act="copy">Copy CSV</button>
      <button class="btn" type="button" data-act="json">Download JSON</button>
      <span class="note" id="copyNote"></span>
    </div>
    <textarea class="out" id="csvOut" readonly aria-label="CSV data">${esc(csv)}</textarea>
    <p class="note">If a download doesn't start in your viewer, use Copy CSV and paste into a spreadsheet.</p>
  </section>`;
}

