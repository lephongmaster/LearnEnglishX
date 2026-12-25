// Cầu nối với worker nhận giọng nói
let w, id = 0, state = 'off', err = ''; const wait = new Map(), subs = new Set();
const set = s => { state = s; subs.forEach(f => f(s)); };
export const speechState = () => state, speechErr = () => err, onSpeech = f => { subs.add(f); return () => subs.delete(f); };
function boot() { if (w) return; w = new Worker(new URL('./speech-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { const m = e.data; if (m.ev) return; const p = wait.get(m.id); if (!p) return; wait.delete(m.id); m.ok ? p[0](m.r) : p[1](new Error(m.e)); }; w.onerror = e => { err = e.message || 'worker'; const ps = [...wait.values()]; wait.clear(); w.terminate(); w = null; set('error'); ps.forEach(p => p[1](new Error(err))); }; }
export function call(fn, arg, transfer) { boot(); return new Promise((a, b) => { const i = ++id; wait.set(i, [a, b]); w.postMessage({ id: i, fn, arg }, transfer || []); }); }
let warmP; export function warm() { if (state === 'ready') return Promise.resolve(true); return warmP ||= (set('loading'), call('warm').then(() => { set('ready'); return true; }).catch(e => { err = e.message; set('error'); warmP = null; throw e; })); }
export async function scoreSpeech(pcm, text, focus) { await warm(); return call('score', { pcm, text, focus }); }
export async function transcribe(pcm, max) { await warm(); return call('asr', { pcm, max }); }
export async function callWarm(fn, arg) { await warm(); return call(fn, arg); }
export async function matchText(a, b) { await warm(); return call('match', { a, b }); }
