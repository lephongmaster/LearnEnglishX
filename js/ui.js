import { ICONS } from './icons.js';
import { tr, two } from './i18n.js';
export { tr };
export const $ = (s, r = document) => r.querySelector(s);
// Tạo phần tử an toàn: chữ luôn là text, không bao giờ là HTML
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'); const el = document.createElement(t || 'div'); if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style') typeof v === 'string' ? el.style.cssText = v : Object.entries(v).forEach(([a, b]) => el.style.setProperty(a, b));
    else if (k === 'value') el.value = v;
    else if (k in el && !['list', 'type', 'role', 'width', 'height'].includes(k) && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : TA.has(k) ? tr(v) : v);
  }
  add(el, kids); return el;
}
const TA = new Set(['aria-label', 'title', 'placeholder', 'alt']);
// phần nội dung bài học (tiếng Anh, nghĩa tiếng Việt) giữ nguyên, chỉ chữ giao diện mới đổi thứ tiếng
const keep = el => el.lang === 'en' || el.lang === 'vi' || /(^| )b?vi( |$)/.test(el.className);
export function add(el, kids) { const k0 = keep(el); for (const k of [kids].flat(9)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k0 ? k : tr(String(k)))); return el; }
export function icon(n, size) { const s = document.createElement('span'); s.className = 'ic'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`; if (size) s.style.fontSize = size + 'px'; return s; }
export const btn = (label, fn, o = {}) => h('button.btn' + (o.cls ? '.' + o.cls : ''), { type: 'button', onclick: fn, disabled: o.disabled, id: o.id, 'aria-label': o.aria }, o.icon && icon(o.icon), label && h('span', {}, label));
export const ibtn = (ic, aria, fn, cls = '') => h('button.ibtn', { type: 'button', class: cls, 'aria-label': aria, title: aria, onclick: fn }, icon(ic));
export const tile = (ic, color, big) => h('span.tile' + (big ? '.big' : ''), { 'data-c': color }, icon(ic));
export function seg(items, val, fn) {
  const el = h('div.seg', { role: 'tablist' });
  items.forEach(([v, t]) => el.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(v === val), onclick: e => { if (e.currentTarget.getAttribute('aria-selected') === 'true') return; [...el.children].forEach(c => c.setAttribute('aria-selected', 'false')); e.currentTarget.setAttribute('aria-selected', 'true'); sfx('tap'); fn(v); } }, t)));
  return el;
}
export function toggle(val, fn, aria) { const i = h('input', { type: 'checkbox', role: 'switch', checked: !!val, 'aria-label': aria, onchange: e => { sfx('tap'); fn(e.target.checked); } }); return h('label.switch', {}, i, h('i')); }
export function ring(p, txt, size = 64, color = '#ff5420') {
  const r = 26, c = 2 * Math.PI * r, w = h('div.ring', { style: { '--s': size + 'px' }, role: 'img', 'aria-label': txt || Math.round(p * 100) + '%' });
  w.innerHTML = `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" class="bg"/><circle cx="32" cy="32" r="${r}" class="fg" style="stroke:${color};stroke-dasharray:${c};stroke-dashoffset:${c * (1 - Math.min(1, Math.max(0, p)))}"/></svg>`;
  w.append(h('b', {}, txt ?? Math.round(p * 100))); return w;
}
export const bar = (p, color) => h('div.pbar', { role: 'progressbar', 'aria-valuenow': Math.round(p * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `width:${Math.min(100, p * 100)}%;${color ? 'background:' + color : ''}` }));
export const row = (o) => h(o.fn ? 'button.row' : 'div.row', { type: o.fn ? 'button' : null, onclick: o.fn, id: o.id }, o.lead, h('div.rt', {}, h('b', {}, o.t), o.s && h('small', {}, o.s)), o.end, o.fn && !o.nochev && icon('right'));
// Thẻ lớn đầu trang, dùng chung cho Hôm nay, Hội thoại, Phát âm
export const heroCard = o => h('div.hero', {}, h('div.ht', {}, h('div', {}, h('small.k', {}, o.k), h('h2', {}, o.t), o.s !== tr(o.t) && h('p', { lang: o.en ? 'en' : null }, o.s)), ring(o.p, o.v, 104)), h('div.hf', {}, btn(o.btn, o.fn, { icon: 'play', cls: 'prim' }), h('span', {}, o.note)));
export const group = (title, ...rows) => h('section.group', {}, title && h('h3', {}, title), h('div.glist', {}, rows));

let toastT;
export function toast(msg) { let t = $('#toast'); t.textContent = tr(msg); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
export function sheet(title, body, actions = [], o = {}) { // o.cls: kiểu bảng
  const prev = document.activeElement; const close = () => { if (!w.isConnected) return; w.classList.remove('on'); removeEventListener('keydown', esc); setTimeout(() => w.remove(), 260); o.onclose?.(); prev?.focus?.({ preventScroll: true }); };
  const esc = e => { if (e.key === 'Escape') close(); };
  const w = h('div.sheetw' + (o.cls ? '.' + o.cls : ''), { onclick: e => { if (e.target === w) close(); } }, h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', {}, h('h2', {}, title), ibtn('x', 'Đóng', close, 'close')), h('div.sbody', {}, body), actions.length > 0 && h('footer', {}, actions.map(a => btn(a.t, () => { if (a.fn?.() !== false) close(); }, { cls: a.cls || '' })))));
  document.body.append(w); addEventListener('keydown', esc); requestAnimationFrame(() => w.classList.add('on')); setTimeout(() => $('.sheet button', w)?.focus({ preventScroll: true }), 50); return { close, el: w };
}
export const setT = (el, s) => { el.textContent = tr(s); };
export const ask = (title, msg, yes, danger) => new Promise(r => { let v = false; sheet(title, h('p', {}, msg), [{ t: 'Hủy' }, { t: yes, cls: danger ? 'danger' : 'prim', fn: () => { v = true; } }], { onclose: () => r(v) }); });

// ---------- Âm thanh giao diện: tự tổng hợp, không dùng tệp của hãng nào ----------
let ac, sfxOn = true; export const setSfx = v => { sfxOn = v; };
export function actx() { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume?.().catch(() => { }); return ac; }
const NOTE = (f, t, d, g = .08, type = 'sine') => { const c = ac, o = c.createOscillator(), a = c.createGain(), T = c.currentTime + t; o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, T); a.gain.linearRampToValueAtTime(g, T + .008); a.gain.exponentialRampToValueAtTime(.0001, T + d); o.connect(a).connect(c.destination); o.start(T); o.stop(T + d + .02); };
const S = {
  tap: () => { NOTE(1760, 0, .05, .025); NOTE(880, 0, .04, .02); }, nav: () => { NOTE(660, 0, .09, .03); NOTE(990, .03, .1, .022); },
  rec: () => { NOTE(523, 0, .12, .06); NOTE(784, .07, .16, .06); }, stop: () => { NOTE(784, 0, .1, .05); NOTE(523, .06, .16, .05); },
  good: () => { [659, 831, 988].forEach((f, i) => { NOTE(f, i * .07, .5, .06); NOTE(f * 2, i * .07, .3, .014); }); }, ok: () => { NOTE(587, 0, .22, .05); NOTE(740, .08, .3, .05); },
  miss: () => { NOTE(311, 0, .22, .06, 'triangle'); NOTE(277, .09, .28, .05, 'triangle'); }, done: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => { NOTE(f, i * .09, .9, .055); NOTE(f * 1.5, i * .09 + .02, .5, .012); }); }
};
export function sfx(n) { if (!sfxOn) return; try { actx(); if (ac.state === 'running') S[n]?.(); else ac.resume?.().then(() => S[n]?.()).catch(() => { }); } catch { } }
export const fmtDur = s => s < 60 ? `${Math.round(s)} giây` : `${Math.round(s / 60)} phút`;
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

export { two }; export const dot = () => tr('Nghe') === 'Nghe' ? ',' : '.';
export const duo = x => { const t = two(x); return [h('b', { lang: t.la }, t.a), h('small', { lang: t.lb }, t.b)]; };
