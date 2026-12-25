// AI thật để trò chuyện, chọn cái có sẵn và miễn phí với người dùng: Claude (khi mở trong claude.ai), hoặc AI nằm sẵn trong Chrome trên máy tính. Không có thì trả về null, app dùng Alex soạn sẵn.
import { lmReady } from './ai.js';
import { read, prefetch, cancel, neural } from './tts.js';
const wait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
const hosted = 'claude' in self; let eng, voice, off = false;
const use = n => hosted && self.claude?.use ? wait(self.claude.use(n), 15000) : Promise.resolve(null);
export function engine() { if (off) return Promise.resolve(null); return eng ||= (async () => { const s = await use('sample'); if (s) return { kind: 'claude', s }; if (await lmReady()) return { kind: 'chrome' }; return null; })(); }
export const drop = () => { off = true; }; // người dùng không cho phép: thôi hẳn trong lần mở này
export const why = e => ({ not_granted: 'no', sampling_disabled: 'no', not_declared: 'no', capability_disabled: 'no', capability_removed: 'no', rate_limited: 'limit', session_expired: 'login', cancelled: 'stop' }[e?.code] || 'net');
// turns: [{role, content}], câu dặn nằm ở lượt đầu
export async function think(rules, turns, { onText, signal } = {}) {
  const e = await engine(); if (!e) throw { code: 'not_granted' };
  if (e.kind === 'claude') { const r = await e.s([{ role: 'user', content: rules }, ...turns], { cache: false, signal, onText: ({ text }) => onText?.(text) }); return r.text; }
  const L = [{ role: 'system', content: rules }, ...turns.slice(0, -1)]; const m = await LanguageModel.create({ expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }], signal, initialPrompts: L });
  try { let all = ''; const st = m.promptStreaming(turns.at(-1).content, { signal }), rd = st.getReader(); for (; ;) { const { value, done } = await rd.read(); if (done) break; all += value; onText?.(all); } return all; } finally { m.destroy?.(); }
}
// Loa: đọc từng câu ngay khi AI viết xong câu đó, để không phải chờ cả đoạn. Dùng giọng Claude nếu trang có, không thì giọng trên máy.
export async function mouth() {
  voice ??= await use('tts') || false; const t = voice; let q = [], run = null, dead = false;
  const loop = async () => { while (q.length && !dead) { const x = q.shift(); if (q[0]) prefetch(q[0]); await read(x); } run = null; };
  return { claude: !!t, add(x) { if (dead || !x) return; if (t) { run = (run || Promise.resolve()).then(() => dead ? 0 : t.add(x, { language: 'en', voice: 'rounded' }).catch(async e => { if (!dead && ['unavailable', 'upstream_error', 'rate_limited', 'no_gesture'].includes(e?.code)) await read(x); })); } else { q.push(x); if (neural()) prefetch(x); run ||= loop(); } }, async done() { while (run && !dead) { const r = run; await r; if (r === run) break; } }, stop() { dead = true; q = []; if (t) t.stop().catch(() => { }); cancel(); } };
}
// Cắt phần đã đủ câu trong đoạn đang viết dở
export function cut(text, from) { const s = text.slice(from), out = []; let i = 0; const re = /[.!?]["')]?(?=\s)/g; let m; while ((m = re.exec(s))) { const x = s.slice(i, m.index + m[0].length).trim(); if (/\b(Mr|Mrs|Ms|Dr|St)\.$/.test(x)) continue; if (x) out.push(x); i = m.index + m[0].length; } return [out, from + i]; }
