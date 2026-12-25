// Giọng tự nhiên Kokoro chạy ngay trên máy, dùng cho câu, sách và bài bạn tự đưa vào.
import * as ort from '../vendor/ort.wasm.min.js';
import { loadDict, phonemes } from './g2p.js';
const base = new URL('../', import.meta.url); ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.logLevel = 'error';
ort.env.wasm.wasmPaths = { mjs: new URL('vendor/ort-wasm-simd-threaded.js', base).href, wasm: new URL('vendor/ort-wasm-simd-threaded.wasm', base).href };
export const PARTS = 5; const V = {}; let S;
const VOC = { ';': 1, ':': 2, ',': 3, '.': 4, '!': 5, '?': 6, '—': 9, '…': 10, '"': 11, '(': 12, ')': 13, ' ': 16, A: 24, I: 25, O: 31, W: 39, Y: 41, 'ᵊ': 42, a: 43, b: 44, d: 46, e: 47, f: 48, h: 50, i: 51, j: 52, k: 53, l: 54, m: 55, n: 56, o: 57, p: 58, r: 60, s: 61, t: 62, u: 63, v: 64, w: 65, z: 68, 'ɑ': 69, 'ɐ': 70, 'æ': 72, 'ɔ': 76, 'ð': 81, 'ʤ': 82, 'ə': 83, 'ɛ': 86, 'ɜ': 87, 'ɡ': 92, 'ɪ': 102, 'ŋ': 112, 'θ': 119, 'ɹ': 123, 'ɾ': 125, 'ʃ': 131, 'ʧ': 133, 'ʊ': 135, 'ʌ': 138, 'ʒ': 147, 'ʔ': 148, 'ˈ': 156, 'ˌ': 157, 'ᵻ': 177 };
const get = async p => { const r = await fetch(new URL(p, base)); if (!r.ok) throw new Error(p); return r.arrayBuffer(); };
async function init(id) {
  if (S) return; const L = []; for (let i = 0; i < PARTS; i++) { L.push(new Uint8Array(await get(`models/kokoro/m${i}.bin`))); postMessage({ id, prog: (i + 1) / PARTS }); }
  const n = L.reduce((a, b) => a + b.length, 0), b = new Uint8Array(n); let o = 0; for (let i = 0; i < L.length; i++) { b.set(L[i], o); o += L[i].length; L[i] = null; }
  await loadDict(new URL('data/dict.bin', base)); S = await ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: false });
}
function trim(w) { const N = 240, n = w.length; let a = 0, b = n; const loud = i => { let e = 0; for (let k = i; k < i + N && k < n; k++) e += w[k] * w[k]; return e / N > 4e-5; }; while (a < n - N && !loud(a)) a += N; while (b > a + N && !loud(b - N)) b -= N; a = Math.max(0, a - 1200); b = Math.min(n, b + 2400); const o = w.slice(a, b); for (let i = 0; i < 240 && i < o.length; i++) { o[i] *= i / 240; o[o.length - 1 - i] *= i / 240; } return o; }
async function say({ text, voice }) {
  const v = V[voice] ||= new Float32Array(await get(`models/kokoro/${voice}.bin`)); const ids = [...phonemes(text)].map(c => VOC[c]).filter(Boolean).slice(0, 500); if (!ids.length) return null;
  const r = await S.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from([0, ...ids, 0], BigInt), [1, ids.length + 2]), style: new ort.Tensor('float32', v.slice(ids.length * 256, ids.length * 256 + 256), [1, 256]), speed: new ort.Tensor('float32', [1], [1]) }); const w = Object.values(r)[0].data; return trim(w);
}
let q = Promise.resolve(); self.onmessage = e => { const { id, fn, arg } = e.data; q = q.then(async () => { try { await init(id); const r = fn === 'init' ? true : await say(arg); postMessage({ id, ok: true, r }, r?.buffer ? [r.buffer] : []); } catch (x) { postMessage({ id, ok: false, e: String(x?.message || x) }); } }); };
