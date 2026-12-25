// Nhận giọng nói + chấm âm, chạy hoàn toàn trên máy.
import * as ort from '../vendor/ort.wasm.min.js';
import createSS from '../vendor/soundswallower.js';
import { Scorer, norm, matchWords } from './score.js';
import { loadDict, ipa1 } from './g2p.js';

const base = new URL('../', import.meta.url);
const RAW = new Set(['mdef', 'means', 'sendump', 'transition_matrices', 'variances']);
const _fetch = self.fetch.bind(self);
self.fetch = (u, o) => { // đổi tên tệp mô hình không đuôi thành .bin để máy chủ nào cũng phục vụ được
  const s = String(u?.url || u), n = s.split('/').pop();
  if (n === 'feature_transform') return Promise.resolve(new Response(null, { status: 404 })); // tệp tùy chọn, mô hình này không có
  return _fetch(RAW.has(n) ? s + '.bin' : u, o);
};
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = { mjs: new URL('vendor/ort-wasm-simd-threaded.js', base).href, wasm: new URL('vendor/ort-wasm-simd-threaded.wasm', base).href };
ort.env.logLevel = 'error';

let enc, dec, tok, scorer, asrP, scP;
const td = new TextDecoder();
const post = (m, t) => self.postMessage(m, t || []);
async function bytes(p) { const r = await _fetch(new URL(p, base)); if (!r.ok) throw new Error('Không tải được ' + p); return new Uint8Array(await r.arrayBuffer()); }

function parseTok(b) {
  const r = []; let i = 0;
  while (i < b.length) { let n = b[i++]; if (n === 0) { r.push(null); continue; } if (n >= 128) n = b[i++] * 128 + n - 128; r.push(b.subarray(i, i + n)); i += n; }
  return r;
}
function loadASR() {
  return asrP ||= (async () => {
    const [e, d, t] = await Promise.all([bytes('models/moonshine/encoder.onnx'), bytes('models/moonshine/decoder.onnx'), bytes('models/moonshine/tokenizer.bin')]);
    const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    enc = await ort.InferenceSession.create(e, o); dec = await ort.InferenceSession.create(d, o); tok = parseTok(t);
  })().catch(e => { asrP = null; throw e; });
}
function loadScorer() {
  return scP ||= (async () => {
    const m = await createSS({ modelBase: new URL('models/', base).href, locateFile: f => new URL('vendor/' + f, base).href, print() {}, printErr() {} });
    const d = new m.Decoder({ samprate: 16000, loglevel: 'FATAL', beam: 1e-80, wbeam: 1e-60, pbeam: 1e-80 });
    await d.initialize();
    const lex = await (await _fetch(new URL('data/lex.json', base))).json();
    scorer = new Scorer(m, d, lex); scorer.g2p = w => arpa(ipa1(w));
  })().catch(e => { scP = null; throw e; });
}
// Từ lạ không có trong từ điển phát âm: đoán âm bằng quy tắc, nhờ vậy chấm được mọi câu bạn tự đưa vào
const MA = { A: 'EY', I: 'AY', O: 'OW', W: 'AW', Y: 'OY', i: 'IY', u: 'UW', 'æ': 'AE', 'ɑ': 'AA', 'ɔ': 'AO', 'ə': 'AH', 'ɐ': 'AH', 'ᵊ': 'AH', 'ʌ': 'AH', 'ɛ': 'EH', 'ɪ': 'IH', 'ᵻ': 'IH', 'ʊ': 'UH', b: 'B', d: 'D', f: 'F', h: 'HH', j: 'Y', k: 'K', l: 'L', m: 'M', n: 'N', p: 'P', s: 'S', t: 'T', v: 'V', w: 'W', z: 'Z', 'ð': 'DH', 'ŋ': 'NG', 'ɡ': 'G', 'ɹ': 'R', 'ɾ': 'T', 'ʃ': 'SH', 'ʒ': 'ZH', 'ʤ': 'JH', 'ʧ': 'CH', 'θ': 'TH' };
const arpa = s => [...(s || '').replace(/[ˈˌʔ]/g, '').replace(/[ɜəᵊ]ɹ/g, 'R1')].join('').replace(/R1/g, '§').split('').map(c => c === '§' ? 'ER' : MA[c]).filter(Boolean).join(' ') || null;
const needDict = async words => { if (words.some(w => !scorer.known.has(w) && !scorer.pron0(w))) await loadDict(new URL('data/dict.bin', base)).catch(() => { }); };
// cắt bản ghi dài ở chỗ ngừng nói, mỗi khúc tối đa chừng 12 giây
function chunks(pcm) {
  const H = 320, n = Math.floor(pcm.length / H), e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = i * H; k < (i + 1) * H; k += 2) s += pcm[k] * pcm[k]; e[i] = Math.sqrt(s / (H / 2)); }
  const so = Float32Array.from(e).sort(), pk = so[Math.floor(n * .97)] || .01, nz = so[Math.floor(n * .08)] || 0, th = Math.max(pk * .07, Math.min(nz * 1.8, pk * .3), .0015); const out = []; let i = 0;
  while (i < n) { while (i < n && e[i] <= th) i++; if (i >= n) break; const a = Math.max(0, i - 8), lim = Math.min(n, i + 600); let best = -1, bl = 0, j = i, run = 0, end = lim;
    for (; j < lim; j++) { if (e[j] <= th) { run++; const at = j - i; if (run >= 45 && at > 25) { best = j - run + 1; end = -1; break; } if (run >= 9 && at > 130 && run * (at < 420 ? 1 : 1.6) >= bl) { bl = run * (at < 420 ? 1 : 1.6); best = j - (run >> 1); } } else run = 0; }
    let b = j >= n ? n : best > 0 ? best : lim; if (best < 0 && j < n) { let m = 9; for (let k = i + 350; k < lim - 5; k++) { const v = e[k] + e[k + 1] + e[k + 2] + e[k + 3]; if (v < m) { m = v; b = k + 2; } } } const ee = Math.min(n, b + (end < 0 ? 8 : 0)); out.push([a * H, ee * H]); i = b + 1; }
  return out.filter(([a, b]) => b - a > 4800);
}
// Mô hình hay trượt cả câu khi hai đầu có khoảng lặng dài: cắt sát tiếng nói trước, chưa ra thì đổi khoảng đệm rồi nghe lại
function voice(pcm) { // [đầu, cuối, số giây có tiếng]
  const H = 160, n = Math.floor(pcm.length / H); if (n < 10) return [0, pcm.length, pcm.length / 16000]; const e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = i * H; k < (i + 1) * H; k++) s += pcm[k] * pcm[k]; e[i] = Math.sqrt(s / H); }
  const so = Float32Array.from(e).sort(), pk = so[Math.floor(n * .97)], nz = so[Math.floor(n * .1)], th = Math.max(.0012, Math.min(nz * 3, pk * .2), pk * .06); let a = 0, b = n - 1, v = 0; const on = i => e[i] > th && e[Math.min(n - 1, i + 1)] > th && e[Math.min(n - 1, i + 2)] > th; while (a < n && !on(a)) a++; while (b > a && !(e[b] > th && e[Math.max(0, b - 1)] > th)) b--; if (a >= b) return [0, pcm.length, 0]; for (let i = a; i <= b; i++) if (e[i] > th) v++; return [a * H, (b + 1) * H, v / 100];
}
const cutTo = (pcm, a, b, l, r) => { const s = pcm.subarray(Math.max(0, a - l), Math.min(pcm.length, b + r)), x = new Float32Array(Math.max(0, l - a) + s.length + Math.max(0, b + r - pcm.length)); x.set(s, Math.max(0, l - a)); return x; };
const nw = x => (x.match(/[a-z']+|\d+/gi) || []).length;
async function asr(pcm, maxSec = 28, good) { // good(text) -> 0..1: mức khớp với câu đích, nếu có
  await loadASR();
  const text = [];
  for (const seg of split(pcm, maxSec)) {
    const [a, b, v] = voice(seg), poor = t => good ? good(t) < .6 : nw(t) < Math.max(1, Math.min(v * .9, 40)); let best = '', bv = -1; const take = t => { const q = good ? good(t) + Math.min(.01, nw(t) / 1e4) : nw(t); if (q > bv) { bv = q; best = t; } return !poor(t); };
    if (v < .06) { text.push(''); continue; }
    if (take(await asr1(cutTo(seg, a, b, 1200, 2400)))) { text.push(best); continue; }
    if (b - a > 128000) { const L = []; for (const [p, q] of chunks(seg)) L.push(await asr1(seg.subarray(p, q))); if (take(L.join(' '))) { text.push(best); continue; } }
    for (const [l, r] of [[4000, 1600], [2400, 6400], [0, 0], [5600, 5600]]) { if (b - a > 320000) break; if (take(await asr1(cutTo(seg, a, b, l, r)))) break; }
    text.push(best);
  }
  return text.join(' ').trim();
}
// cắt đoạn dài ở chỗ lặng nhất
function split(pcm, maxSec) {
  const max = maxSec * 16000; if (pcm.length <= max) return [pcm];
  const out = []; let a = 0;
  while (pcm.length - a > max) {
    let best = a + max, be = Infinity;
    for (let p = a + max * .5 | 0; p < a + max - 3200; p += 1600) { let e = 0; for (let k = 0; k < 3200; k += 4) e += pcm[p + k] ** 2; if (e < be) { be = e; best = p + 1600; } }
    out.push(pcm.subarray(a, best)); a = best;
  }
  if (pcm.length - a > 4000) out.push(pcm.subarray(a)); return out;
}
async function asr1(pcm) {
  let peak = 0; for (const v of pcm) { const q = Math.abs(v); if (q > peak) peak = q; }
  if (peak < 0.004 || pcm.length < 3000) return '';
  const x = new Float32Array(pcm.length); const g = Math.min(20, .7 / peak); for (let i = 0; i < x.length; i++) x[i] = pcm[i] * g;
  const h = (await enc.run({ input_values: new ort.Tensor('float32', x, [1, x.length]) })).last_hidden_state;
  const past = {}; for (const n of dec.inputNames) if (n.startsWith('past')) past[n] = new ort.Tensor('float32', new Float32Array(0), [0, 8, 1, 36]);
  let cur = 1, first = true; const ids = [], lim = Math.min(190, Math.ceil(pcm.length / 16000 * 6.5) + 5);
  for (let s = 0; s < lim; s++) {
    const r = await dec.run({ input_ids: new ort.Tensor('int64', BigInt64Array.of(BigInt(cur)), [1, 1]), encoder_hidden_states: h, use_cache_branch: new ort.Tensor('bool', [!first], [1]), ...past });
    const L = r.logits.data; let b = 0, bv = -Infinity; for (let i = 0; i < 32768; i++) if (L[i] > bv) { bv = L[i]; b = i; }
    if (b === 2) break; cur = b; ids.push(b);
    if (ids.length > 12) { const t = ids.slice(-4).join(), u = ids.slice(-8, -4).join(), w = ids.slice(-12, -8).join(); if (t === u && u === w) break; }
    for (const n of dec.outputNames) { if (n === 'logits') continue; const p = n.replace('present', 'past_key_values'); if (first || !n.includes('encoder')) past[p] = r[n]; }
    first = false;
  }
  const parts = ids.map(i => tok[i]).filter(Boolean), len = parts.reduce((a, p) => a + p.length, 0), buf = new Uint8Array(len); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return td.decode(buf).replace(/\u2581/g, ' ').replace(/<[^>]*>/g, '').replace(/^["'\s]+|["'\s]+$/g, '').trim();
}

const Q = { warm: async () => { await loadASR(); post({ ev: 'part', p: 'asr' }); await loadScorer(); return true; },
  asr: ({ pcm, max }) => asr(pcm, max),
  score: async ({ pcm, text, focus }) => {
    await loadScorer(); const words = norm(text); await needDict(words);
    const mt = t => matchWords(words, norm(t), (a, b) => scorer.same(a, b)), heard = await asr(pcm, 28, t => t ? mt(t).reduce((a, b) => a + b, 0) / (words.length || 1) : 0), m = mt(heard);
    let r = null; const cover = m.reduce((a, b) => a + b, 0) / (m.length || 1);
    if (cover >= .3 || words.length <= 2) { try { r = scorer.run(words, pcm, focus); } catch (e) { r = null; } }
    return { heard, words: words.map((w, i) => ({ w, hit: m[i], ...(r ? r[i] : { unk: true }) })), cover, aligned: !!r };
  },
  chunks: ({ pcm }) => chunks(pcm),
  // nghe một khúc: trả về chữ và thời điểm từng từ hiển thị
  hear: async ({ pcm }) => { await loadScorer(); const text = await asr(pcm, 28); return { text, w: text ? await times(pcm, text) : null }; },
  align: async ({ pcm, text }) => { await loadScorer(); return times(pcm, text); },
  segs: async ({ pcm, text }) => { await loadScorer(); const words = norm(text); await needDict(words); try { return scorer.run(words, pcm); } catch { return null; } },
  match: async ({ a, b }) => { await loadScorer(); return matchWords(norm(a), norm(b), (x, y) => scorer.same(x, y)); }
};
async function times(pcm, text) {
  const shown = text.split(/\s+/).filter(t => /[a-z0-9]/i.test(t)), need = shown.map(t => norm(t).length), words = shown.flatMap(t => norm(t)); if (!words.length) return null; await needDict(words); let r; try { r = scorer.align(words, pcm); } catch { r = null; } if (!r) return null;
  let k = 0; return shown.map((t, i) => { const p = r.slice(k, k + need[i]).filter(Boolean); k += need[i]; return p.length ? [p[0].b, p.at(-1).b + p.at(-1).d] : null; });
}
let chain = Promise.resolve();
self.onmessage = e => { const { id, fn, arg } = e.data; chain = chain.then(async () => { try { post({ id, ok: true, r: await Q[fn](arg || {}) }); } catch (x) { post({ id, ok: false, e: String(x?.message || x) }); } }); };
post({ ev: 'ready' });
