'use strict';
/* Action Recovery prototype: small shared helpers and session storage */

/* ---------- Helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const fmtId = id => String(id).replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');
const fullName = r => r.first + ' ' + r.last;
const clock = d => new Date(d).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit' });
const secs = ms => ms == null ? null : Math.round(ms / 100) / 10;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const fmt = (v, d = 1) => v == null || Number.isNaN(v) ? '–' : Number(v).toFixed(d);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const perms = (a) => a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.filter((_, j) => j !== i)).map(p => [x, ...p]));
const store = {
  get() { try { return JSON.parse(localStorage.getItem('action-recovery-sessions') || '[]'); } catch (e) { return []; } },
  set(v) { try { localStorage.setItem('action-recovery-sessions', JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
};

