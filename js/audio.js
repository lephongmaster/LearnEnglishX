import { actx } from './ui.js';
import { st } from './store.js';
import { open } from './vault.js';
export let CLIPS = {}; export const setClips = c => { CLIPS = c; };
const packs = new Map();
// Tệp có thể mang thẻ ID3 ghi nguồn gốc (âm thanh do AI tạo). Giữ nguyên thẻ, chỉ đọc phần tiếng phía sau.
const skipTag = b => { const h = new Uint8Array(b, 0, 10); return h[0] === 73 && h[1] === 68 && h[2] === 51 ? b.slice(10 + (h[6] << 21 | h[7] << 14 | h[8] << 7 | h[9])) : b; };
async function pack(p) {
  if (!packs.has(p)) { packs.set(p, fetch(new URL(`../audio/${p}.bin`, import.meta.url)).then(r => { if (!r.ok) throw new Error('no audio'); return r.arrayBuffer(); }).then(open).then(skipTag).catch(e => { packs.delete(p); throw e; })); if (packs.size > 8) packs.delete(packs.keys().next().value); }
  return packs.get(p);
}
export const preload = keys => [...new Set(keys.map(k => CLIPS[k]?.[0]).filter(Boolean))].slice(0, 3).forEach(p => pack(p).catch(() => { }));
const el = new Audio(); el.preload = 'auto'; let url, endCur, unlocked = false;
const SIL = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
export function unlock() { if (unlocked) return; unlocked = true; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } actx(); el.src = SIL; el.play().catch(() => { unlocked = false; }); }
export function stopAll() { endCur?.(false); try { speechSynthesis?.cancel(); } catch { } }
async function playURL(u, rate, onTime) {
  endCur?.(false);
  return new Promise(res => {
    let raf, done = false; const fin = ok => { if (done) return; done = true; cancelAnimationFrame(raf); clearTimeout(guard); el.onended = el.onerror = null; if (endCur === fin) { endCur = null; el.pause(); } onTime?.(-1); res(ok); };
    endCur = fin; el.src = u; el.preservesPitch = true; el.webkitPreservesPitch = true; el.defaultPlaybackRate = rate; el.playbackRate = rate; el.onended = () => fin(true); el.onerror = () => fin(false);
    let guard = setTimeout(() => fin(false), 60000);
    const tick = () => { onTime(el.currentTime); if (!done) raf = requestAnimationFrame(tick); };
    el.play().then(() => { el.playbackRate = rate; if (onTime) tick(); }).catch(() => fin(false));
  });
}
// Phát một câu mẫu. Trả về true nếu phát hết, false nếu bị ngắt hoặc lỗi.
export async function play(key, { rate = st.set.rate, onTime } = {}) {
  const c = CLIPS[key]; if (!c) return false; stopAll(); const my = token = {};
  let b; try { b = await pack(c[0]); } catch { return null; } if (token !== my) return false;
  if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([new Uint8Array(b, c[1], c[2])], { type: 'audio/mpeg' }));
  return playURL(url, rate, onTime);
}
let token;
export const playBlob = (b, rate = 1, onTime) => { stopAll(); token = {}; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); return playURL(url, rate, onTime); };
// Giọng có sẵn của máy, chỉ dùng cho câu bạn tự thêm và AI trả lời
export function sysVoices() { try { return speechSynthesis.getVoices().filter(v => /^en[-_]US/i.test(v.lang)); } catch { return []; } }
export function bestVoice() { const v = sysVoices(), n = st.set.sysvoice; return v.find(x => x.voiceURI === n) || v.find(x => /premium/i.test(x.name + x.voiceURI)) || v.find(x => /enhanced|siri/i.test(x.name + x.voiceURI)) || v.find(x => /ava|zoe|allison|samantha|google us/i.test(x.name)) || v[0]; }
export function say(text, rate = st.set.rate) {
  stopAll(); if (!('speechSynthesis' in window)) return Promise.resolve(null);
  return new Promise(res => { const u = new SpeechSynthesisUtterance(text); const v = bestVoice(); if (v) u.voice = v; u.lang = 'en-US'; u.rate = rate; let d = false; const f = ok => { if (!d) { d = true; if (endCur === f) endCur = null; res(ok); } }; endCur = f; u.onend = () => f(true); u.onerror = e => f(/interrupt|cancel/.test(e.error || '') ? false : null); setTimeout(() => { if (!speechSynthesis.speaking && !speechSynthesis.pending) f(null); }, 2500); speechSynthesis.speak(u); });
}
// ---------- Thu âm ----------
const WK = `class R extends AudioWorkletProcessor{process(i){const c=i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('rec',R)`;
let wkURL, wkFor;
function resample(chunks, n, from) {
  const x = new Float32Array(n); let o = 0; for (const c of chunks) { x.set(c, o); o += c.length; }
  if (from === 16000) return x; const r = from / 16000, m = Math.floor(n / r), y = new Float32Array(m), K = Math.ceil(8 * r), fc = Math.min(1, 1 / r) * .94;
  for (let i = 0; i < m; i++) { const p = i * r, a = Math.floor(p); let s = 0, w = 0; for (let j = a - K + 1; j <= a + K; j++) { const t = p - j, z = t * fc, c = (z === 0 ? 1 : Math.sin(Math.PI * z) / (Math.PI * z)) * (.5 + .5 * Math.cos(Math.PI * t / K)); w += c; if (j >= 0 && j < n) s += x[j] * c; } y[i] = s / w; }
  return y;
}
export function wav(pcm, sr = 16000) { const b = new DataView(new ArrayBuffer(44 + pcm.length * 2)); const s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); s(0, 'RIFF'); b.setUint32(4, 36 + pcm.length * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, sr, true); b.setUint32(28, sr * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, pcm.length * 2, true); let pk = .01; for (const v of pcm) pk = Math.max(pk, Math.abs(v)); const g = Math.min(8, .85 / pk); for (let i = 0; i < pcm.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i] * g)) * 32767, true); return new Blob([b], { type: 'audio/wav' }); }
let cur = null; export const recording = () => !!cur;
export const cancelRec = () => cur?.stop('cancel');
export const micError = e => ({ NotAllowedError: 'claude' in self ? 'Micro chưa dùng được. Nếu đang mở trong app Claude, hãy mở trang này bằng Safari hoặc Chrome rồi bấm cho phép micro.' : 'Micro đang bị chặn. Mở phần cài đặt trang web hoặc Cài đặt của máy, cho phép micro rồi thử lại.', NotFoundError: 'Không tìm thấy micro nào trên máy này.', NotReadableError: 'Micro đang bị ứng dụng khác dùng. Đóng ứng dụng đó rồi thử lại.', InsecureError: 'Trang này không chạy qua https nên trình duyệt không cho dùng micro.' }[e?.name] || 'Chưa mở được micro. Bạn thử lại nhé.');
// auto: tự dừng khi bạn ngưng nói. Trả về {pcm, sec, why}
export async function record({ max = 15, auto = true, silence = 1.3, onLevel, onStart } = {}) {
  if (cur) { cur.stop('replaced'); } stopAll();
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'InsecureError' });
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { }
  const c = actx(); let stream;
  const restore = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } };
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { restore(); throw e; }
  if (c.state !== 'running') await c.resume().catch(() => { });
  const src = c.createMediaStreamSource(stream), chunks = []; let n = 0, node, resolve; const p = new Promise(r => { resolve = r; });
  const sr = c.sampleRate; let noise = .004, spoke = 0, quiet = 0, t0 = performance.now(), ended = false, warm = 0;
  const feed = f => { if (ended) return; chunks.push(f); n += f.length; let e = 0; for (let i = 0; i < f.length; i++) e += f[i] * f[i]; e = Math.sqrt(e / f.length); const dt = f.length / sr; warm += dt; if (warm < .25) { noise = Math.max(.002, Math.min(.02, noise * .8 + e * .2)); } const th = Math.max(.007, noise * 2.6); if (e > th) { spoke += dt; quiet = 0; } else { quiet += dt; noise = noise * .995 + Math.min(e, .02) * .005; } onLevel?.(Math.min(1, e * 9), n / sr); if (auto && spoke > .22 && quiet > silence) stop('auto'); else if (auto && spoke < .1 && n / sr > 7) stop('silent'); else if (n / sr > max) stop('max'); };
  const stop = why => { if (ended) return; ended = true; cur = null; try { src.disconnect(); node?.disconnect(); if (node?.port) node.port.onmessage = null; } catch { } stream.getTracks().forEach(t => t.stop()); restore(); resolve(why === 'cancel' || why === 'replaced' ? null : { pcm: resample(chunks, n, sr), sec: n / sr, why, spoke }); };
  cur = { stop };
  try { if (!c.audioWorklet) throw 0; if (wkFor !== c) { wkURL ||= URL.createObjectURL(new Blob([WK], { type: 'text/javascript' })); await c.audioWorklet.addModule(wkURL); wkFor = c; } node = new AudioWorkletNode(c, 'rec', { numberOfInputs: 1, numberOfOutputs: 1 }); node.port.onmessage = e => feed(e.data); }
  catch { node = c.createScriptProcessor(2048, 1, 1); node.onaudioprocess = e => feed(e.inputBuffer.getChannelData(0).slice(0)); }
  if (ended) return p; const mute = c.createGain(); mute.gain.value = 0; src.connect(node); node.connect(mute).connect(c.destination);
  stream.getAudioTracks()[0].onended = () => stop('ended'); onStart?.(); t0 = 0; return p;
}
export const stopRec = () => cur?.stop('user');
// Đường cao độ (Hz theo khung 10 ms) bằng tự tương quan, dùng cho biểu đồ ngữ điệu
export function pitch(x, sr = 16000) {
  const H = sr / 50, W = 640, out = []; let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
  for (let s = 0; s + W * 2 < x.length; s += H) { let e = 0; for (let i = 0; i < W; i++) e += x[s + i] ** 2; if (Math.sqrt(e / W) < pk * .04) { out.push(0); continue; } let best = 0, bl = 0, prev = 0; for (let l = sr / 400 | 0; l < sr / 70; l++) { let a = 0, b = 0; for (let i = 0; i < W; i += 2) { a += x[s + i] * x[s + i + l]; b += x[s + i + l] ** 2; } const r = a / Math.sqrt(e / 2 * b + 1e-9); if (r > best + .02) { best = r; bl = l; } prev = r; } out.push(best > .55 && bl ? sr / bl : 0); }
  for (let i = 1; i < out.length - 1; i++) if (out[i] && out[i - 1] && Math.abs(Math.log2(out[i] / out[i - 1])) > .6) out[i] = out[i + 1] && Math.abs(Math.log2(out[i + 1] / out[i - 1])) < .4 ? out[i - 1] : 0;
  return out;
}
export async function clipPCM(key) { const c = CLIPS[key]; const b = await pack(c[0]); const a = await actx().decodeAudioData(b.slice(c[1], c[1] + c[2])); return resample([a.getChannelData(0)], a.length, a.sampleRate); }
