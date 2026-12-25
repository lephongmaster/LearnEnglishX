// Đọc câu bất kỳ: ưu tiên giọng tự nhiên trên máy (nếu đã tải), không thì dùng giọng có sẵn của máy.
import { st, save } from './store.js';
import { play, playBlob, say, stopAll, wav, bestVoice, CLIPS } from './audio.js';
import * as db from './db.js';
let w, n = 0, ready = false, idle; const wait = new Map(); export const MB = 95;
function boot() { if (w) return; w = new Worker(new URL('./tts-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { const m = e.data, p = wait.get(m.id); if (!p) return; if (m.prog) { p.prog?.(m.prog); return; } wait.delete(m.id); m.ok ? p.a(m.r) : p.b(new Error(m.e)); }; w.onerror = e => { const L = [...wait.values()]; wait.clear(); kill(); L.forEach(p => p.b(new Error(e.message || 'tts'))); }; }
function kill() { w?.terminate(); w = null; ready = false; }
const call = (fn, arg, prog) => { boot(); clearTimeout(idle); return new Promise((a, b) => { const id = ++n; wait.set(id, { a, b, prog }); w.postMessage({ id, fn, arg }); }).finally(() => { if (!wait.size) idle = setTimeout(() => { if (!wait.size) kill(); }, 120000); }); }; // rảnh 2 phút thì trả lại bộ nhớ
export const neural = () => !!st.set.neural;
export async function install(prog) { await call('init', null, prog); ready = true; st.set.neural = true; save(); return true; }
export const uninstall = () => { st.set.neural = false; save(); kill(); };
const going = new Map(); const K = (t, v) => v + '|' + t.trim().replace(/\s+/g, ' ');
// trả về {pcm, sr} hoặc null nếu chưa có giọng tự nhiên
export async function synth(text, voice = st.set.voice) {
  if (!neural()) return null; const id = K(text, voice); const h = await db.get('tts', id); if (h) return { pcm: Float32Array.from(h.d, v => v / 32767), sr: 24000 };
  if (going.has(id)) return going.get(id); const p = (async () => { const x = await call('say', { text, voice }); if (!x) return null; const d = new Int16Array(x.length); for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, x[i])) * 32767; db.put('tts', { id, d, t: Date.now() }).catch(() => { }); return { pcm: x, sr: 24000 }; })().finally(() => going.delete(id)); going.set(id, p); return p;
}
export const prefetch = (t, v) => { if (neural() && t) synth(t, v).catch(() => { }); };
let tok; export const cancel = () => { tok = {}; stopAll(); };
// Đọc và trả về true nếu đọc hết
export async function read(text, { rate = st.set.rate, voice = st.set.voice, onTime, onWait } = {}) {
  const me = tok = {}; if (neural()) { try { const slow = setTimeout(() => onWait?.(true), 250); const r = await synth(text, voice).finally(() => { clearTimeout(slow); onWait?.(false); }); if (me !== tok) return false; if (r) return playBlob(wav(r.pcm, r.sr), rate, onTime); } catch { } if (me !== tok) return false; }
  return say(text, rate);
}
