'use strict';
/* Action Recovery prototype: study configuration: conditions, rosters, tasks, survey */

/* ---------- Data ---------- */
const UNDO_MS = 8000;
const TERM = 'Fall 2026';
const CONDS = {
  immediate: { label: 'Immediate delete', glyph: 'Del', blurb: 'Clicking Delete removes the registration at once. There is no prompt and no undo. To fix a mistake you must re-enter the registration from the paper roster.' },
  confirm:   { label: 'Confirmation dialog', glyph: '?', blurb: 'Clicking Delete opens a dialog that names the student and asks you to confirm. Once you confirm, it cannot be undone.' },
  undo:      { label: 'Undo', glyph: '↶', blurb: 'Clicking Delete removes the registration and shows an Undo button for 8 seconds. Ctrl+Z (or ⌘Z) also works while it is showing.' },
  guard:     { label: 'Smart Guard', glyph: 'SG', blurb: 'Deletes go through at once with Undo, unless a delete looks risky: a look-alike name, a click right after the list moved, or a record you just restored. Then it pauses, says why, and offers the student you probably meant.' }
};
const COND_KEYS = ['immediate', 'confirm', 'undo', 'guard'];
const TAB_LABEL = { immediate: 'Immediate', confirm: 'Confirm', undo: 'Undo', guard: 'Guard' };
const S = (first, last, id, course) => ({ first, last, id, course, term: TERM });

// One roster per round position, so the participant never repeats the same names.
// Each roster has a near-identical "twin" (adjacent when sorted) to invite a realistic slip.
const SETS = [
  { name: 'Roster A', students: [
      S('Aisha','Rahman','112408315','CSE 316'), S('Daniel','Okafor','112377902','AMS 310'),
      S('Priya','Shah','112451067','CSE 310'),   S('Priya','Shaw','112451076','CSE 310'),
      S('Marco','Bellini','112290554','ISE 305'), S('Hannah','Kim','112503118','CSE 320'),
      S('Arjun','Mehta','112336741','CSE 214'),  S('Sofia','Alvarez','112419260','PHY 131'),
      S('Ethan','Brooks','112288593','CSE 316'), S('Mei','Lin','112472830','MAT 211'),
      S('Noah','Fischer','112361447','ECO 108'), S('Leila','Haddad','112395271','CSE 373') ],
    tasks: [ { type:'delete', target:'112288593' }, { type:'delete', target:'112451067', twin:'112451076' },
             { type:'delete', target:'112336741' }, { type:'restore', target:'112336741' },
             { type:'delete', target:'112472830' } ] },
  { name: 'Roster B', students: [
      S('Olivia','Grant','112584210','CSE 214'), S('Kevin','Zhou','112617345','CSE 305'),
      S('Kevin','Zhao','112617354','CSE 305'),   S('Fatima','Noor','112598723','BIO 202'),
      S('Lucas','Moreau','112530618','CSE 316'), S('Grace','Adeyemi','112566091','AMS 301'),
      S('Ryan','Patel','112612487','CSE 320'),   S('Elena','Petrova','112547302','MAT 310'),
      S('Tomás','Rivera','112589664','ISE 340'), S('Yuki','Tanaka','112604975','CSE 373'),
      S('Ben','Carter','112551830','PHY 132'),   S('Nadia','Hussain','112593146','CSE 310') ],
    tasks: [ { type:'delete', target:'112584210' }, { type:'delete', target:'112617345', twin:'112617354' },
             { type:'delete', target:'112598723' }, { type:'restore', target:'112598723' },
             { type:'delete', target:'112612487' } ] },
  { name: 'Roster C', students: [
      S('Sarah','Cohen','112702563','CSE 316'),  S('Sara','Cohen','112702536','CSE 316'),
      S('Michael','Osei','112688410','CSE 320'), S('Isabel','Duarte','112715284','AMS 310'),
      S('Wei','Zhang','112693857','CSE 214'),    S('Chloe','Martin','112721039','ISE 305'),
      S('Omar','Farouk','112706612','CSE 373'),  S('Ana','Lima','112684975','MAT 211'),
      S('Jacob','Stein','112698321','ECO 108'),  S('Riya','Nair','112710746','CSE 310'),
      S('Liam',"O'Connor",'112690158','PHY 131'), S('Zara','Ahmed','112717402','BIO 202') ],
    tasks: [ { type:'delete', target:'112688410' }, { type:'delete', target:'112702563', twin:'112702536' },
             { type:'delete', target:'112715284' }, { type:'restore', target:'112715284' },
             { type:'delete', target:'112693857' } ] },
  { name: 'Roster D', students: [
      S('Grace','Liu','112812950','CSE 214'),     S('Danielle','Park','112806417','CSE 316'),
      S('Daniel','Park','112806471','CSE 316'),   S('Hassan','Ali','112795368','AMS 310'),
      S('Emma','Novak','112821634','CSE 320'),    S('Victor','Huang','112798205','ISE 305'),
      S('Amara','Obi','112817749','MAT 211'),     S('Pedro','Santos','112803592','PHY 131'),
      S('Ines','Costa','112809183','CSE 373'),    S('Jake','Morris','112794826','ECO 108'),
      S('Sana','Iqbal','112815037','BIO 202'),    S('Felix','Wagner','112800664','CSE 310') ],
    tasks: [ { type:'delete', target:'112812950' }, { type:'delete', target:'112806417', twin:'112806471' },
             { type:'delete', target:'112795368' }, { type:'restore', target:'112795368' },
             { type:'delete', target:'112821634' } ] }
];

const SURVEY = [
  { key:'satisfaction', text:'Deleting registrations this way was satisfying to use.' },
  { key:'confidence',   text:'I felt confident I was deleting the right record.' },
  { key:'control',      text:'I felt in control and able to fix my mistakes.' },
  { key:'visibility',   text:'I could always tell what the system had just done.' }
];

