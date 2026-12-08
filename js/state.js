'use strict';
/* Action Recovery prototype: app state and the event log */

/* ---------- State ---------- */
let mode = 'home';     // home | intro | task | survey | final | results | sandbox
let run = null;        // the study session in progress
let desk = null;       // the roster being worked on (study round or sandbox)
let cur = null;        // current task measurement
let busy = false;      // true during the "task complete" pause
let shownRun = null;   // session shown on the results screen
let lastStatus = null;
let toastTimer = null;
let quitArmed = false;

function makeDesk(cond, set, study) {
  return {
    cond, set, study,
    records: set.students.map(s => ({ ...s, state: 'active' })),
    pending: null,          // { id, at, expires } for the Undo condition
    openErrors: {},         // id -> time a non-target record was removed
    log: []
  };
}
const rec = id => desk.records.find(r => r.id === id);

function logEvent(type, id, detail = '') {
  const e = { t: Date.now(), type, id: id || '', detail };
  desk.log.unshift(e);
  if (run && desk.study) run.events.push({ ...e, cond: desk.cond, position: run.pos + 1, task: cur ? cur.i + 1 : '' });
}

