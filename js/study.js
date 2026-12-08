'use strict';
/* Action Recovery prototype: study flow: rounds, tasks, surveys, ranking */

/* ---------- Study flow ---------- */
function startStudy(pid, orderChoice) {
  const order = orderChoice === 'random' ? shuffle(COND_KEYS) : orderChoice.split(',');
  run = { pid, sessionId: 'S' + Date.now().toString(36).toUpperCase(), startedAt: new Date().toISOString(),
          order, orderChoice, pos: 0, rounds: [], events: [], final: null };
  mode = 'intro';
  render();
}

function startRound() {
  const cond = run.order[run.pos];
  desk = makeDesk(cond, SETS[run.pos], true);
  run.rounds.push({ cond, roster: SETS[run.pos].name, position: run.pos + 1, tasks: [], survey: null });
  lastStatus = null;
  startTask(0);
}

function startTask(i) {
  const t = desk.set.tasks[i];
  cur = { i, type: t.type, target: t.target, twin: t.twin || null, start: performance.now(), startedAt: new Date().toISOString(),
          wrong: 0, prevented: 0, cancels: 0, recoveries: [], undoUsed: 0, readded: 0, rosterOpened: 0,
          extraAdded: 0, deleteClicks: 0, twinSlip: false, guardShown: 0, guardSwitched: 0 };
  busy = false;
  mode = 'task';
  render();
  if (desk.study) logEvent('task-start', t.target, t.type);
}

function checkDone() {
  if (!desk || !desk.study || !cur || busy) return;
  const t = rec(cur.target);
  const errorsOpen = Object.keys(desk.openErrors).length > 0;
  const goal = cur.type === 'delete' ? t.state !== 'active' : t.state === 'active';
  if (goal && !errorsOpen) finishTask(false);
}

function finishTask(skipped) {
  cur.durationMs = performance.now() - cur.start;
  cur.skipped = skipped;
  cur.unrecovered = Object.keys(desk.openErrors).length;
  desk.openErrors = {};
  run.rounds[run.pos].tasks.push(cur);
  logEvent(skipped ? 'task-skipped' : 'task-complete', cur.target, (secs(cur.durationMs)) + 's');
  busy = true;
  const flash = document.createElement('div');
  flash.className = 'flash';
  flash.innerHTML = `<div>${skipped ? 'Task skipped' : 'Task complete'}</div>`;
  $('.desk')?.appendChild(flash);
  setTimeout(() => {
    const next = cur.i + 1;
    if (next < desk.set.tasks.length) startTask(next);
    else endRound();
  }, 900);
}

function endRound() {
  commitPending();
  cur = null;
  busy = false;
  mode = 'survey';
  render();
}

function submitSurvey(form) {
  const answers = {};
  for (const q of SURVEY) {
    const v = form.querySelector(`input[name=${q.key}]:checked`);
    if (!v) { $('#sErr').hidden = false; $('#sErr').textContent = 'Answer all four statements to continue.'; return; }
    answers[q.key] = Number(v.value);
  }
  answers.comment = $('#sComment').value.trim();
  run.rounds[run.pos].survey = answers;
  run.pos++;
  mode = run.pos < run.order.length ? 'intro' : 'final';
  render();
}

function submitFinal() {
  const rank = COND_KEYS.map((_, i) => $('#r' + (i + 1)).value);
  if (rank.some(v => !v) || new Set(rank).size !== COND_KEYS.length) { $('#fnErr').hidden = false; $('#fnErr').textContent = 'Rank each method once, from first to last.'; return; }
  run.final = { rank, why: $('#fnWhy').value.trim() };
  run.finishedAt = new Date().toISOString();
  delete run.pos;
  const all = store.get(); all.unshift(run); store.set(all);
  shownRun = run; run = null; desk = null;
  mode = 'results';
  render();
}

