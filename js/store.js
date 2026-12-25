// Tiến độ lưu ngay trên máy (localStorage). Có xuất/nhập tệp để chuyển giữa Mac và iPhone.
import { LOCK } from './config.js';
const KEY = 'moloi.v1';
const DEF = () => ({ v: 1, set: { theme: 'auto', glass: 55, sfx: true, voice: 'f', rate: 1, slow: .7, goal: 15, ipa: false, vi: true, hint: 'full', auto: true, level: 0, name: LOCK ? 'bạn' : 'Phong', sysvoice: '', lang: '', neural: false, rd: { th: 'g', fs: 19 } }, days: {}, srs: {}, snd: {}, done: {}, free: [], saved: [], custom: [], words: [], talks: [], spk: [], alex: '', job: null, badges: {}, plan: null, first: Date.now(), onb: false });
let S, mem = false; const subs = new Set();
function merge(d) { const b = DEF(); if (!d || typeof d !== 'object') return b; const o = { ...b, ...d, set: { ...b.set, ...(d.set || {}) } }; for (const k of ['days', 'srs', 'snd', 'done', 'badges']) if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {}; for (const k of ['free', 'saved', 'custom', 'words', 'talks', 'spk']) if (!Array.isArray(o[k])) o[k] = []; return o; }
try { S = merge(JSON.parse(localStorage.getItem(KEY))); } catch { try { const bad = localStorage.getItem(KEY); if (bad) localStorage.setItem(KEY + '.bad', bad); } catch { } S = merge(null); }
export const st = S;
let t; export function save() { clearTimeout(t); t = setTimeout(flush, 120); subs.forEach(f => f()); }
export function flush() { clearTimeout(t); try { localStorage.setItem(KEY, JSON.stringify(S)); mem = false; } catch { mem = true; } }
export const notSaved = () => mem;
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
export const onSave = f => { subs.add(f); return () => subs.delete(f); };
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => S.days[day()] ||= { sec: 0, n: 0, sum: 0, w: 0 };
export function logTime(sec) { if (sec > 0 && sec < 600) { today().sec += sec; save(); } }
export function logSpeak(score, words) { const d = today(); d.n++; d.sum += score; d.w += words; save(); }
export function logSound(ph, ok) { const x = S.snd[ph] ||= [0, 0]; x[ok ? 0 : 1]++; if (x[0] + x[1] > 60) { x[0] *= .8; x[1] *= .8; } }
export function streak() { let n = 0; const d = new Date(); if (!(S.days[day(d)]?.sec >= 60)) d.setDate(d.getDate() - 1); while (S.days[day(d)]?.sec >= 60) { n++; d.setDate(d.getDate() - 1); } return n; }
export function finish(id, score) { const p = S.done[id]; S.done[id] = { t: Date.now(), s: Math.round(score), best: Math.max(p?.best || 0, Math.round(score)), n: (p?.n || 0) + 1 }; save(); }
// Ôn ngắt quãng: giãn dần theo mức nhớ, câu trả lời kém thì quay lại sớm
const DAY = 864e5;
export const srsAdd = id => { if (!S.srs[id]) { S.srs[id] = { due: Date.now(), iv: 0, ef: 2.3, n: 0, l: 0 }; save(); } };
export function srsRate(id, q) { const c = S.srs[id] ||= { due: 0, iv: 0, ef: 2.3, n: 0, l: 0 }; if (q === 0) { c.l++; c.n = 0; c.iv = 0; c.ef = Math.max(1.4, c.ef - .2); c.due = Date.now() + 6e5; } else { c.iv = c.n === 0 ? (q === 2 ? 3 : 1) : c.n === 1 ? (q === 2 ? 7 : 3) : Math.round(c.iv * (q === 2 ? c.ef + .3 : c.ef)); c.n++; c.ef = Math.min(2.8, c.ef + (q === 2 ? .08 : 0)); const m = new Date(); m.setHours(4, 0, 0, 0); c.due = +m + c.iv * DAY; } save(); return c; }
const dueAll = () => Object.entries(S.srs).filter(([, c]) => c.due <= Date.now()).sort((a, b) => a[1].due - b[1].due); export const due = () => dueAll().map(x => x[0]).filter(i => !i.startsWith('w:')), dueWords = () => dueAll().map(x => x[0]).filter(i => i.startsWith('w:') && S.words.some(w => 'w:' + w.w === i));
export function exportData() { flush(); return JSON.stringify({ app: 'mo-loi', at: new Date().toISOString(), data: S }); }
// Nhập: gộp, không xóa thứ đang có trên máy này
export function importData(txt) {
  const j = JSON.parse(txt); if (!['learneng', 'mo-loi'].includes(j.app) || !j.data) throw new Error('Tệp này không phải bản sao lưu của LearnEnglishX.');
  const d = merge(j.data);
  for (const [k, v] of Object.entries(d.days)) { const c = S.days[k]; if (!c || v.sec > c.sec) S.days[k] = v; }
  for (const [k, v] of Object.entries(d.srs)) { const c = S.srs[k]; if (!c || v.n > c.n) S.srs[k] = v; }
  for (const [k, v] of Object.entries(d.snd)) { const c = S.snd[k]; if (!c || v[0] + v[1] > c[0] + c[1]) S.snd[k] = v; }
  for (const [k, v] of Object.entries(d.done)) { const c = S.done[k]; if (!c || v.best > c.best) S.done[k] = v; }
  Object.assign(S.badges, d.badges); S.saved = [...new Set([...S.saved, ...d.saved])];
  const cs = new Set(S.custom.map(c => c.id)); S.custom.push(...d.custom.filter(c => !cs.has(c.id)));
  for (const w of d.words) { const c = S.words.find(x => x.w === w.w); if (!c) S.words.push(w); else { for (const q of w.ctx || []) if (!c.ctx.some(z => z.en === q.en)) c.ctx.push(q); c.note ||= w.note; } }
  const ts = new Set(S.talks.map(x => x.id)); S.talks.push(...(d.talks || []).filter(x => !ts.has(x.id)));
  const fs = new Set(S.free.map(c => c.t)); S.free = [...S.free, ...d.free.filter(c => !fs.has(c.t))].sort((a, b) => a.t - b.t).slice(-60);
  const ss = new Set(S.spk.map(c => c.t)); S.spk = [...S.spk, ...d.spk.filter(c => !ss.has(c.t))].sort((a, b) => a.t - b.t).slice(-60); S.alex ||= typeof d.alex === 'string' ? d.alex : ''; S.job ||= d.job;
  S.set.level = Math.max(S.set.level, d.set.level); S.onb = S.onb || d.onb; S.first = Math.min(S.first, d.first); save(); flush();
}
export function reset() { const s = S.set; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, DEF()); S.set = { ...S.set, theme: s.theme, glass: s.glass, voice: s.voice }; S.onb = true; flush(); subs.forEach(f => f()); }
