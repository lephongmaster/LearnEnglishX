// Xử lý nguồn học tự đưa vào: tách câu, phụ đề, lời YouTube, sách EPUB, chép lời trên máy, điểm 4 mặt.
import { callWarm } from './speech.js';
import { norm } from './score.js';
import { pitch } from './audio.js';

const ABBR = /\b(mr|mrs|ms|dr|st|vs|etc|e\.g|i\.e|u\.s|a\.m|p\.m|no|jr|sr|prof)\.$/i;
export function sentences(t) { // tách đoạn chữ thành câu
  const out = []; let cur = ''; const W = t.replace(/\s+/g, ' ').trim().split(' '); W.forEach((w, i) => { cur += (cur ? ' ' : '') + w; const n = W[i + 1] || ''; if (/[.!?…]["'”’)\]]*$/.test(w) && !/^[a-z]/.test(n) && (!ABBR.test(w) || /\b[ap]\.m\.$/i.test(w) && /^[A-Z]/.test(n))) { out.push(cur); cur = ''; } }); if (cur) out.push(cur);
  return out.flatMap(s => long(s)).filter(s => /[a-z0-9]/i.test(s));
}
function long(s, max = 24) { // câu quá dài thì cắt ở dấu phẩy gần giữa nhất
  const w = s.split(' '); if (w.length <= max) return [s]; let b = -1, d = 1e9; w.forEach((x, i) => { if (i > 4 && i < w.length - 5 && /[,;:—]$/.test(x) && Math.abs(i - w.length / 2) < d) { d = Math.abs(i - w.length / 2); b = i; } }); if (b < 0) { w.forEach((x, i) => { if (i > 7 && i < w.length - 6 && /^(and|but|because|so|which|that|when|while|if|or)$/i.test(x) && Math.abs(i - w.length / 2) < d) { d = Math.abs(i - w.length / 2); b = i - 1; } }); } if (b < 0) return w.length > 40 ? [w.slice(0, w.length >> 1).join(' '), w.slice(w.length >> 1).join(' ')].flatMap(x => long(x)) : [s];
  return [w.slice(0, b + 1).join(' '), w.slice(b + 1).join(' ')].flatMap(x => long(x, max));
}
// gom từ có thời gian thành các dòng: hết câu thì xuống dòng, câu dài thì ngắt ở phẩy hoặc chỗ nghỉ
export function toLines(words) { // [{t,b,e}]
  const L = []; let cur = []; const flush = () => { if (cur.length) L.push(cur); cur = []; };
  words.forEach((w, i) => { cur.push(w); const n = words[i + 1], gap = n && w.e != null && n.b != null ? n.b - w.e : 0; if (/[.!?…]["'”’)\]]*$/.test(w.t) && !ABBR.test(w.t)) flush(); else if (cur.length >= 9 && (/[,;:—]$/.test(w.t) && cur.length >= 11 || gap > .45)) flush(); else if (cur.length >= 22) flush(); });
  flush(); const out = []; for (const l of L) { if (l.length === 1 && out.length && l[0].b - out.at(-1).e < .5 && out.at(-1).ws.length < 12) { const p = out.at(-1); p.ws.push(l[0]); p.e = l[0].e; continue; } out.push({ ws: l, b: l[0].b, e: l.at(-1).e }); }
  return out.map((l, i) => { const nb = out[i + 1]?.b ?? l.e + .6, pb = out[i - 1]?.e ?? 0; return { en: l.ws.map(w => w.t).join(' '), vi: '', b: r2(Math.max(0, pb, l.b - .12)), e: r2(Math.min(nb, l.e + .22)), w: l.ws.map(w => w.b == null ? null : [r2(w.b), r2(w.e)]) }; });
}
const r2 = v => Math.round(v * 100) / 100;
// Chép lời cả bản ghi, chạy trên máy. on({p, lines}) sau mỗi khúc; sig.stop để dừng
export async function transcribeAll(pcm, on, sig = {}) {
  const C = await callWarm('chunks', { pcm }); const W = []; for (let k = 0; k < C.length; k++) { if (sig.stop) break; const [a, b] = C[k], t0 = a / 16000; const r = await callWarm('hear', { pcm: pcm.slice(a, b) }); const toks = (r.text || '').split(/\s+/).filter(t => /[a-z0-9]/i.test(t)); if (toks.length) { const d = (b - a) / 16000; toks.forEach((t, i) => { const w = r.w?.[i]; W.push({ t, b: t0 + (w ? w[0] : i / toks.length * d), e: t0 + (w ? w[1] : (i + 1) / toks.length * d) }); }); const last = W.at(-1); if (!/[.!?…,]["'”’)]*$/.test(last.t) && C[k + 1] && C[k + 1][0] - b > 8000) last.t += '.'; } on?.({ p: (k + 1) / C.length, lines: toLines(W) }); }
  return toLines(W);
}
// căn lại thời điểm từng từ cho phụ đề có sẵn
export async function alignLines(pcm, lines, on, sig = {}) { for (let i = 0; i < lines.length; i++) { if (sig.stop) return; const l = lines[i], a = Math.max(0, l.b - .35), b = Math.min(pcm.length / 16000, l.e + .35); if (b - a < .3 || b - a > 25) continue; const r = await callWarm('align', { pcm: pcm.slice(a * 16000 | 0, b * 16000 | 0), text: l.en }).catch(() => null); if (r) { l.w = r.map(x => x ? [r2(a + x[0]), r2(a + x[1])] : null); const f = l.w.find(Boolean), z = l.w.filter(Boolean).at(-1); if (f && z) { l.b = r2(Math.max(lines[i - 1]?.e ?? 0, f[0] - .12)); l.e = r2(Math.min(b, z[1] + .22)); if (lines[i + 1] && lines[i + 1].b < l.e) lines[i + 1].b = l.e; } } on?.((i + 1) / lines.length); } }

// ---------- Phụ đề ----------
const tc = s => { const m = s.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + (m[4] ? +('0.' + m[4]) : 0) : null; };
const clean = s => { const d = document.createElement('textarea'); d.innerHTML = s.replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, ''); return d.value.replace(/^\s*[-–]\s*/, '').replace(/\s+/g, ' ').trim(); };
const VI = /[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/i; export const isVi = s => VI.test(s);
export function parseSubs(txt) { // srt, vtt, và lời chép từ YouTube
  txt = txt.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); const cues = [];
  if (/-->/.test(txt)) { for (const blk of txt.split(/\n\s*\n/)) { const L = blk.split('\n'), i = L.findIndex(l => l.includes('-->')); if (i < 0) continue; const [a, b] = L[i].split('-->'); const s = tc(a), e = tc(b); if (s == null || e == null) continue; const ls = L.slice(i + 1).map(clean).filter(Boolean); if (!ls.length) continue; const vi = ls.filter(isVi), en = ls.filter(l => !isVi(l)); cues.push({ b: s, e, en: en.join(' '), vi: vi.join(' ') }); } }
  else { const L = txt.split('\n').map(l => l.trim()).filter(Boolean); let cur = null; for (const l of L) { const m = l.match(/^((?:\d+:)?\d{1,2}:\d{2})(?:\s+(.*))?$/) || l.match(/^((?:\d+:)?\d{1,2}:\d{2})([^\d\s:].*)$/); if (m) { let rest = (m[2] || '').replace(/^\d+ (hours?|minutes?|seconds?|giờ|phút|giây)(,? ?(and )?\d+ (minutes?|seconds?|phút|giây))*\s*/i, ''); cur = { b: tc(m[1]), en: clean(rest), vi: '' }; cues.push(cur); } else if (cur && !/^\d+ (hours?|minutes?|seconds?|giờ|phút|giây)(,? ?\d+ (minutes?|seconds?|phút|giây))*$/i.test(l)) { const c = clean(l); if (isVi(c)) cur.vi += (cur.vi ? ' ' : '') + c; else cur.en += (cur.en ? ' ' : '') + c; } } cues.forEach((c, i) => { const m = Math.max(2, c.en.split(' ').length * .6 + 1); c.e = Math.min(cues[i + 1]?.b ?? c.b + m, c.b + Math.max(m, 6)); }); }
  return cues.filter(c => (c.en || c.vi) && c.e > c.b && !/^\[[^\]]*\]$|^♪+$/.test(c.en));
}
// phụ đề hay cắt vụn một câu ra nhiều dòng: ghép lại thành câu trọn
export function mergeCues(cs) {
  const L = []; let c = null; const words = s => s ? s.split(' ').length : 0; const punct = cs.filter(x => /[.!?]["'”’)]*$/.test(x.en)).length > cs.length * .12;
  for (const x of cs) { const en = x.en.replace(/\[[^\]]*\]/g, '').replace(/♪/g, '').trim(); if (!en) continue; if (c && x.b - c.e < 1.2 && words(c.en) + words(en) <= 22 && (punct ? !/[.!?…]["'”’)]*$/.test(c.en) : words(c.en) < 9)) { c.en += ' ' + en; c.vi = [c.vi, x.vi].filter(Boolean).join(' '); c.e = x.e; } else { c = { en, vi: x.vi || '', b: x.b, e: x.e }; L.push(c); } }
  return L.map(l => ({ ...l, b: r2(l.b), e: r2(l.e) }));
}
export function addSecond(lines, cues) { let n = 0; for (const l of lines) { const v = cues.filter(c => Math.min(c.e, l.e) - Math.max(c.b, l.b) > Math.min(.4, (c.e - c.b) * .5)).map(c => c.vi || c.en).join(' '); if (v) { l.vi = v; n++; } } return n; }
export function toSRT(lines, both) { const f = s => { const ms = Math.round(s * 1000), p = (v, n = 2) => String(v).padStart(n, '0'); return `${p(ms / 36e5 | 0)}:${p((ms / 6e4 | 0) % 60)}:${p((ms / 1e3 | 0) % 60)},${p(ms % 1000, 3)}`; }; return lines.map((l, i) => `${i + 1}\n${f(l.b)} --> ${f(l.e)}\n${l.en}${both && l.vi ? '\n' + l.vi : ''}\n`).join('\n'); }
export const ytId = u => { const m = u.trim().match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/); return m ? m[1] : /^[\w-]{11}$/.test(u.trim()) ? u.trim() : null; };

// ---------- Âm thanh của tệp ----------
export async function decode16k(blob) { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; const b = await blob.arrayBuffer(); const a = await new Promise((ok, no) => { const p = new C(1, 1, 16000).decodeAudioData(b, ok, no); p?.catch?.(no); }); const n = a.length, x = new Float32Array(n), k = a.numberOfChannels; for (let c = 0; c < k; c++) { const d = a.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / k; } if (a.sampleRate !== 16000) { const r = a.sampleRate / 16000, y = new Float32Array(Math.floor(n / r)); for (let i = 0; i < y.length; i++) y[i] = x[Math.floor(i * r)]; return y; } return x; }
export const i16 = x => { const d = new Int16Array(x.length); for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, x[i])) * 32767; return d; };
export const f32 = d => { const x = new Float32Array(d.length); for (let i = 0; i < x.length; i++) x[i] = d[i] / 32767; return x; };
export function to16(pcm, sr) { if (sr === 16000) return pcm; const r = sr / 16000, y = new Float32Array(Math.floor(pcm.length / r)); for (let i = 0; i < y.length; i++) { const p = i * r, a = Math.floor(p), f = p - a; y[i] = pcm[a] * (1 - f) + (pcm[a + 1] || 0) * f; } return y; }

// ---------- Sách ----------
const u16 = (d, o) => d.getUint16(o, true), u32 = (d, o) => d.getUint32(o, true);
export async function unzip(buf) { // đọc mục lục zip, giải nén từng tệp khi cần
  const d = new DataView(buf), n = d.byteLength; let p = n - 22; while (p >= 0 && u32(d, p) !== 0x06054b50) p--; if (p < 0) throw new Error('zip'); let o = u32(d, p + 16); const cnt = u16(d, p + 10), F = new Map(), td = new TextDecoder();
  for (let i = 0; i < cnt && u32(d, o) === 0x02014b50; i++) { const m = u16(d, o + 10), cs = u32(d, o + 20), nl = u16(d, o + 28), xl = u16(d, o + 30), cl = u16(d, o + 32), lo = u32(d, o + 42); F.set(td.decode(new Uint8Array(buf, o + 46, nl)), { m, cs, lo }); o += 46 + nl + xl + cl; }
  return { names: [...F.keys()], async bytes(name) { const f = F.get(name); if (!f) return null; const s = f.lo + 30 + u16(d, f.lo + 26) + u16(d, f.lo + 28), raw = new Uint8Array(buf, s, f.cs); if (f.m === 0) return raw; if (f.m !== 8) throw new Error('zip'); return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }, async text(name) { const b = await this.bytes(name); return b && new TextDecoder().decode(b); } };
}
const BLK = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,dt,dd';
export async function readEpub(buf) {
  const z = await unzip(buf), X = (s, t = 'application/xml') => new DOMParser().parseFromString(s, t); const c = X(await z.text('META-INF/container.xml')); const opf = c.getElementsByTagNameNS('*', 'rootfile')[0]?.getAttribute('full-path'); if (!opf) throw new Error('epub'); if (z.names.includes('META-INF/encryption.xml') && /EncryptedData[\s\S]*\.x?html/i.test(await z.text('META-INF/encryption.xml'))) throw new Error('drm');
  const o = X(await z.text(opf)), dir = opf.includes('/') ? opf.replace(/[^/]*$/, '') : '', path = (h, from = dir) => { const q = decodeURIComponent(h.split('#')[0]), s = (from + q).split('/'), r = []; for (const x of s) x === '..' ? r.pop() : x !== '.' && x && r.push(x); return r.join('/'); }; const M = {}; for (const i of o.getElementsByTagNameNS('*', 'item')) M[i.getAttribute('id')] = [path(i.getAttribute('href') || ''), i.getAttribute('media-type') || '', i.getAttribute('properties') || ''];
  const title = o.getElementsByTagNameNS('*', 'title')[0]?.textContent.trim() || '', author = o.getElementsByTagNameNS('*', 'creator')[0]?.textContent.trim() || ''; const toc = {}; const nav = Object.values(M).find(m => /\bnav\b/.test(m[2])) , ncx = Object.values(M).find(m => /ncx/.test(m[1]));
  try { if (nav) { const n = X(await z.text(nav[0]), 'text/html'), fd = nav[0].replace(/[^/]*$/, ''); n.querySelectorAll('nav a[href]').forEach(a => { const k = path(a.getAttribute('href'), fd); toc[k] ||= a.textContent.replace(/\s+/g, ' ').trim(); }); } else if (ncx) { const n = X(await z.text(ncx[0])), fd = ncx[0].replace(/[^/]*$/, ''); for (const q of n.getElementsByTagNameNS('*', 'navPoint')) { const k = path(q.getElementsByTagNameNS('*', 'content')[0]?.getAttribute('src') || '', fd); toc[k] ||= q.getElementsByTagNameNS('*', 'text')[0]?.textContent.trim(); } } } catch { }
  const ch = []; for (const r of o.getElementsByTagNameNS('*', 'itemref')) { const m = M[r.getAttribute('idref')]; if (!m || !/html/.test(m[1])) continue; const s = await z.text(m[0]); if (!s) continue; const D = X(s, 'text/html'); D.querySelectorAll('script,style,sup,nav').forEach(e => e.remove()); const ps = []; for (const e of D.body.querySelectorAll(BLK)) { if (e.querySelector(BLK)) continue; const t = e.textContent.replace(/\s+/g, ' ').trim(); if (t) ps.push(/^H\d/.test(e.tagName) ? '# ' + t : t); } if (!ps.length) { const t = D.body.textContent.replace(/\s+/g, ' ').trim(); if (t) ps.push(t); } if (!ps.length) continue; const nm = toc[m[0]] || ps.find(p => p.startsWith('# '))?.slice(2) || ''; if (!toc[m[0]] && ch.length && ps.join('').length < 200) { ch.at(-1).ps.push(...ps); continue; } ch.push({ t: nm.slice(0, 80) || `Phần ${ch.length + 1}`, ps }); }
  if (!ch.length) throw new Error('epub'); return { title, author, ch };
}
export function readTxt(buf) { const u = new Uint8Array(buf); let s; if (u[0] === 255 && u[1] === 254) s = new TextDecoder('utf-16le').decode(buf); else if (u[0] === 254 && u[1] === 255) s = new TextDecoder('utf-16be').decode(buf); else try { s = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { s = new TextDecoder('windows-1252').decode(buf); } return chaptersOf(s); }
export function chaptersOf(s) {
  s = s.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); const hard = s.split('\n').filter(l => l.length > 50 && l.length < 85).length > 20 && /\n\s*\n/.test(s); const ps = (hard ? s.split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ')) : s.split('\n')).map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean); const ch = []; let cur = null;
  for (const p of ps) { if (/^(chapter|part|book|prologue|epilogue)\b[\s\divxlc.:—-]*.{0,60}$/i.test(p) && p.length < 80) { cur = { t: p, ps: ['# ' + p] }; ch.push(cur); continue; } if (!cur) { cur = { t: '', ps: [] }; ch.push(cur); } cur.ps.push(p); if (ch.length && !/^chapter/i.test(cur.t) && cur.ps.join('').length > 14000) cur = null; }
  const L = ch.filter(c => c.ps.join('').length > 0); L.forEach((c, i) => { c.t ||= L.length > 1 ? `Phần ${i + 1}` : 'Toàn bài'; }); return { title: '', author: '', ch: L };
}

// ---------- Điểm 4 mặt ----------
// Đúng âm, Đủ từ, Trôi chảy, Ngữ điệu. ref: {pcm, w:[[b,e]…]} của câu mẫu, có thể thiếu.
const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
const semis = p => { const v = p.filter(Boolean).sort((a, b) => a - b), m = v[v.length >> 1]; return m ? p.map(x => x ? 12 * Math.log2(x / m) : null) : null; };
function curve(p, n = 48) { let a = 0, b = p.length - 1; while (a < b && p[a] == null) a++; while (b > a && p[b] == null) b--; if (b - a < 8) return null; const q = p.slice(a, b + 1); let last = q[0]; for (let i = 0; i < q.length; i++) q[i] == null ? q[i] = last : last = q[i]; const o = []; for (let i = 0; i < n; i++) { const x = i / (n - 1) * (q.length - 1), k = Math.floor(x); o.push(q[k] + ((q[k + 1] ?? q[k]) - q[k]) * (x - k)); } return o; }
export function dims(ws, ref, mine, acc) {
  const hit = ws.filter(w => w.hit > 0), comp = clamp(hit.length / ws.length * 100); const T = ws.filter(w => w.b != null && w.d), a = T[0]?.b ?? 0, b = T.length ? T.at(-1).b + T.at(-1).d : mine.length / 16000, span = Math.max(.3, b - a); let gaps = 0; for (let i = 1; i < T.length; i++) { const g = T[i].b - (T[i - 1].b + T[i - 1].d); if (g > .4) gaps += Math.min(1.5, g - .25); }
  let want = ws.length / 2.7; if (ref?.dur) want = ref.dur; const r = span / Math.max(.3, want); let flu = 100 - Math.max(0, r - 1.2) * 60 - Math.max(0, .72 - r) * 120 - gaps * 22; if (T.length < ws.length * .5) flu = Math.min(flu, comp); flu = clamp(Math.max(15, flu));
  let pro = null; try { if (ref?.pcm && ref.pcm.length < 16000 * 25) { const A = semis(pitch(ref.pcm)), B = semis(pitch(mine)), P = A && curve(A), Q = B && curve(B); if (P && Q) { let best = -1; for (let s = -5; s <= 5; s++) { let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, n = 0; for (let i = 0; i < P.length; i++) { const j = i + s; if (j < 0 || j >= Q.length) continue; const x = P[i], y = Q[j]; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; n++; } const c = (sxy - sx * sy / n) / Math.sqrt((sxx - sx * sx / n) * (syy - sy * sy / n) + 1e-9); best = Math.max(best, c); } const sd = v => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); }; const q = Math.min(1, sd(Q) / Math.max(.5, sd(P) * .75)); pro = clamp(38 + 44 * Math.max(0, best) + 18 * q); } } } catch { }
  if (pro != null && comp < 45) pro = Math.min(pro, comp); const total = clamp(pro == null ? acc * .72 + comp * .1 + flu * .18 : acc * .62 + comp * .1 + flu * .14 + pro * .14); return { acc, comp, flu, pro, total };
}
export { norm };
