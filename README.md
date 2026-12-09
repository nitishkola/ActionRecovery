# Action Recovery

**Usability evaluation of error prevention and recovery mechanisms, with Smart Guard: adaptive friction that pauses only risky actions.**

Nitish Kumar Kola · Department of Computer Science, Stony Brook University

![Smart Guard pausing a look-alike delete](docs/screenshots/guard.png)

Everyone has deleted the wrong thing at least once. Interfaces usually guard destructive actions in one of two ways: a confirmation dialog, which slows down every correct action and gets clicked through out of habit, or Undo, which only helps if you notice the mistake in time. This project asks: **can an interface stop slips without slowing down every correct action?**

*Registration Desk* is a student registration prototype, written from scratch, that compares four ways to delete a record:

| Method | What happens on Delete | How a mistake is fixed |
| --- | --- | --- |
| Immediate | The row is removed at once | Re-enter it from the paper roster |
| Confirmation dialog | A dialog names the student, ID and course; Cancel has focus | Cancel; once confirmed, re-enter it |
| Undo | The row is removed; a toast offers Undo for 8 s (also Ctrl+Z / ⌘Z) | Undo within 8 s; after that, re-enter it |
| **Smart Guard (new)** | Safe deletes behave like Undo; risky ones pause and explain why | Cancel, delete the look-alike instead, or Undo within 8 s |

## Deliverables

| Item | Where |
| --- | --- |
| Demo video (3 min) | _https://drive.google.com/file/d/1ENYwiejbhlNnIquVCNFN3UUDxagY2XEb/view?usp=sharing_ |
| Source code | this repository (see [Code structure](#code-structure)) |
| Revised presentation slides | [`docs/slides/Action-Recovery-Slides-Revised.pptx`](docs/slides/Action-Recovery-Slides-Revised.pptx) |
| Research report | [`docs/report/Action-Recovery-Report.pdf`](docs/report/Action-Recovery-Report.pdf) (editable [`.docx`](docs/report/Action-Recovery-Report.docx)) |
| Study data | [`data/`](data/) |

## Run it

No install, server or build step is needed.

1. Download or clone this repository.
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox or Safari).

From the start screen you can:

- **Try a method**: practice mode. Pick any method, delete students, try Undo, the paper roster and re-entry. Nothing is timed or saved. Tip: in Smart Guard, delete *Priya Shah*, who has a look-alike (*Priya Shaw*) in the next row.
- **Run the study**: enter a participant ID, pick a method order (or random), and complete four rounds of five tasks. Rate each method after its round and rank all four at the end. The results screen shows per-method charts and lets you download the CSV and the full JSON event log.

Sessions are stored in the browser's `localStorage`, so they survive a reload. `standalone/action-recovery.html` is the same app in one self-contained file, handy for emailing or opening offline.

Fonts load from Google Fonts when online; offline, the app falls back to system fonts and works the same.

## How Smart Guard works

Every delete is checked against three slip signals (`js/smart-guard.js`, `riskOf`). A delete is risky when any of these is true:

1. **Look-alike record.** Another active student has a full name within Levenshtein distance 2, the same last name, or an ID that differs in 2 digits or fewer.
2. **Hasty click.** The list changed less than 0.9 s before the click, so rows may have moved under the cursor.
3. **Just restored.** The record was restored less than 60 s ago, so deleting it again probably reverses the user's own fix.

No signal: the delete goes through at once with the 8-second Undo toast. Any signal: a pause lists the reasons, shows both look-alikes side by side with the differing letters and digits highlighted (`markDiff`), and offers **Cancel**, **Delete the look-alike instead**, or **Delete** as clicked. Whatever is deleted can still be undone for 8 s.

```
click Delete
   └─ requestDelete(id)                       js/deletion.js
        ├─ immediate → removed()
        ├─ confirm   → openConfirm()          js/modals.js
        ├─ undo      → undoableDelete() → showToast()
        └─ guard     → riskOf(record)         js/smart-guard.js
                         ├─ no reasons → undoableDelete()
                         └─ reasons    → openGuard() → cancel | switch to look-alike | delete
```

## Code structure

```
action-recovery/
├── index.html                  Page shell: app root, Undo toast, modal root; loads the CSS and scripts
├── css/
│   └── styles.css              All styling. Light and dark themes via CSS custom properties
├── js/                         Plain browser scripts sharing one global scope, loaded in this order
│   ├── data.js                 Study configuration: the four methods, rosters A–D, tasks, survey items
│   ├── helpers.js              Small utilities ($, esc, fmtId, mean, shuffle…) and localStorage access
│   ├── state.js                App state (mode, run, desk, cur), makeDesk() and logEvent()
│   ├── deletion.js             The four delete behaviours, Undo window, restore and re-entry bookkeeping
│   ├── smart-guard.js          Risk rules (lev, looksAlike, riskOf), diff highlighting and the pause dialog
│   ├── toast.js                Undo toast with live countdown bar
│   ├── modals.js               Modal framework, confirmation dialog, paper roster, Add registration form
│   ├── study.js                Study flow: start, rounds, tasks, completion check, surveys, final ranking
│   ├── metrics.js              Per-method summaries, CSV export, file download
│   ├── render.js               All screens (home, intro, desk, survey, ranking, results) and the roster table
│   └── main.js                 Click, submit and keyboard handlers (incl. Ctrl+Z); first render. Loads last
├── standalone/
│   └── action-recovery.html    The same app as a single self-contained HTML file
├── data/
│   ├── session-P01-4way.csv    Final study session: all four methods (reported in the paper)
│   └── session-P01-pilot-3way.csv  Earlier pilot with the three baseline methods only
└── docs/
    ├── report/                 Research report (PDF and DOCX)
    ├── slides/                 Revised slides, plus the version presented in class
    └── screenshots/            Images used in this README
```

### How the pieces fit

- **State.** `state.js` holds a few module-level variables. `desk` is the roster being worked on: its method (`cond`), the records with a `state` of `active`, `pending` (deleted but undoable) or `deleted`, the pending Undo, and open errors. `run` is the study session in progress, and `cur` the measurement for the current task.
- **Rendering.** The UI is plain template strings. `render()` in `render.js` picks a view from `mode` (`home`, `intro`, `task`, `survey`, `final`, `results`, `sandbox`) and rewrites `#app`; `renderTable()` redraws only the roster and status line after each change.
- **Events.** `main.js` uses one delegated click listener: every button carries a `data-act` name, looked up in the `actions` table. Forms are handled the same way through `submit`.
- **Measurement.** Every user action goes through `logEvent()`, which timestamps it and, during the study, adds it to `run.events`. `deletion.js` and `smart-guard.js` update counters on `cur` (wrong deletions, slips prevented, Undo used, re-entries, recovery times). `study.js` ends a task automatically once the roster is correct (`checkDone`). `metrics.js` turns a finished session into summaries, CSV and JSON.
- **Configuration.** To change the Undo window, edit `UNDO_MS` in `data.js`; to change risk thresholds, edit `looksAlike` and `riskOf` in `smart-guard.js`; to change rosters or tasks, edit `SETS` in `data.js` (each roster has one look-alike `twin` for task 2).

## Study design

- **Within-subject**: one participant uses all four methods, one per round, on a different 12-student roster each round, so names cannot be memorised.
- **Five tasks per round**: (1) delete a student; (2) delete a student whose look-alike is in the next row (Shah/Shaw, Zhou/Zhao, Sarah/Sara Cohen, Danielle/Daniel Park); (3) delete a student; (4) **reverse a drop**, i.e. put the task 3 student back, which measures recovery in every condition; (5) delete a student.
- **Measures**: task time, wrong deletions, slips prevented, unrecovered errors, recovery time, 1–7 ratings of satisfaction, confidence, control and visibility, and a final ranking.

### Data format

Each CSV row is one task. Main columns:

| Column | Meaning |
| --- | --- |
| `position`, `condition`, `roster` | Round number, method (`immediate`, `confirm`, `undo`, `guard`) and roster used |
| `task`, `task_type`, `target_id` | Task number, `delete` or `restore`, and the target student's ID |
| `duration_s` | Seconds from task start until the roster was correct (or the task was skipped) |
| `wrong_deletions`, `twin_slip` | Deletions of a non-target student, and whether it was the look-alike |
| `prevented_slips`, `dialog_cancels` | Wrong deletes stopped by Smart Guard or the dialog; dialog cancels |
| `guard_shown`, `guard_switched` | Smart Guard pauses, and times the user chose "delete the look-alike instead" |
| `error_recovery_s`, `unrecovered_errors` | Time to fix a wrong deletion; wrong deletions left unfixed |
| `undo_used`, `re_entered`, `roster_opened`, `skipped` | How the user recovered, and whether the task was skipped |
| `satisfaction` … `visibility`, `preference_rank` | Ratings for that method (1–7) and its final rank (1 = best) |

## Results (P01, one session)

| Measure | Smart Guard (1st) | Confirm (2nd) | Undo (3rd) | Immediate (4th) |
| --- | --- | --- | --- | --- |
| Total time, 5 tasks (s) | 89.0 | 67.3 | 82.7 | 40.8 |
| Reverse-a-drop (s) | 3.1 (Undo) | 37.0 (re-typed) | 41.6 (re-typed) | 21.6 (re-typed) |
| Errors / unrecovered | 0 / 0 | 0 / 0 | 1 / 1 | 0 / 0 |
| Satisfaction · Confidence · Control · Visibility | 7 · 7 · 7 · 7 | 5 · 6 · 3 · 7 | 5 · 5 · 5 · 5 | 5 · 4 · 4 · 5 |
| Preference rank | **1** | 2 | 3 | 4 |

The only slip happened in the Undo round: *Sara Cohen* was deleted instead of *Sarah Cohen*, and the 8-second window closed before it was noticed. Smart Guard paused once (Priya Shah next to Priya Shaw), let no slip through and was ranked first, though it was the slowest round, partly because it ran first. With a single participant, who is also the designer, these are observations, not statistical evidence. See the [report](docs/report/Action-Recovery-Report.pdf) for the full analysis and limitations.

## Screenshots

| Confirmation dialog | Undo toast |
| --- | --- |
| ![Confirmation dialog](docs/screenshots/confirm.png) | ![Undo toast](docs/screenshots/undo.png) |

![Start screen](docs/screenshots/home.png)

## HCI principles applied

| Nielsen heuristic | In the prototype |
| --- | --- |
| Error prevention | Confirmation dialog; Smart Guard's risk check |
| User control and freedom | Undo for 8 s, also by keyboard |
| Visibility of system status | Status line after every change, Undo countdown, Smart Guard explains its pause |
| Help users recognize, diagnose and recover from errors | Differences between look-alikes highlighted; recovery by Undo or re-entry |

## Tech notes

- HTML, CSS and vanilla JavaScript only. No dependencies, framework or build step.
- Scripts are classic `<script>` files (not ES modules) so the app also runs from `file://`. They share one global scope, so `main.js` must stay last in `index.html`.
- Tested in current Chrome. Supports dark mode (`prefers-color-scheme`) and reduced motion.
