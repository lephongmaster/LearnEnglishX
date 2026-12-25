// Chia sẻ bài tự soạn và sổ từ bằng một tin nhắn, không cần máy chủ. Người nhận dán tin vào app là có bài.
import { h, sheet, toast, sfx } from './ui.js';
import { st, save } from './store.js';
import { sendText } from './v-hv.js';
import { go } from './app.js';
const b64 = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, ub = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
export async function encode(o) { const u = new TextEncoder().encode(JSON.stringify(o)); return 'LEX1.' + b64(await pipe(u, new CompressionStream('deflate-raw'))) + '.'; }
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, n) : '';
export async function decode(t) { // chỉ nhận đúng các trường đã biết, cắt độ dài
  const m = (t || '').replace(/\s+/g, '').match(/LEX1\.([\w-]{8,60000})/); if (!m) return null; let j; try { const u = ub(m[1]); const r = await pipe(u, new DecompressionStream('deflate-raw')); if (r.length > 4e5) return null; j = JSON.parse(new TextDecoder().decode(r)); } catch { return null; }
  if (j?.k === 't' && Array.isArray(j.L)) { const L = j.L.slice(0, 60).map(x => ({ n: str(x?.[0], 24), en: str(x?.[1], 400), vi: str(x?.[2], 400) })).filter(x => x.n && x.en); return new Set(L.map(x => x.n)).size === 2 ? { k: 't', t: str(j.t, 60) || L[0].en.slice(0, 40), L } : null; }
  if (j?.k === 'w' && Array.isArray(j.w)) { const w = j.w.slice(0, 500).map(x => ({ w: str(x?.[0], 60).toLowerCase(), ipa: str(x?.[1], 80), vi: str(x?.[2], 200), ctx: str(x?.[3], 400) ? [{ en: str(x[3], 400), vi: str(x?.[4], 400) }] : [] })).filter(x => /^[a-z]/.test(x.w)); return w.length ? { k: 'w', w } : null; }
  return null;
}
export async function shareTalk(x) { const c = await encode({ k: 't', t: x.t, L: x.L.map(l => [l.n, l.en, l.vi || '']) }); sendText(`Bài hội thoại "${x.t}" cho app LearnEnglishX. Chép cả tin này, mở app, vào Hội thoại của tôi, bấm Nhận bài:\n${c}`, 'Đã chép. Dán vào Zalo hay tin nhắn để gửi.'); }
export async function shareWords(L) { if (!L.length) return toast('Sổ từ đang trống.'); const c = await encode({ k: 'w', w: L.slice(0, 300).map(w => [w.w, w.ipa, w.vi, w.ctx?.[0]?.en || '', w.ctx?.[0]?.vi || '']) }); sendText(`${Math.min(300, L.length)} từ vựng cho app LearnEnglishX. Chép cả tin này, mở app, vào Từ vựng, bấm Nhận bài:\n${c}`, 'Đã chép. Dán vào Zalo hay tin nhắn để gửi.'); }
export async function receive() {
  let t = ''; try { t = await navigator.clipboard.readText(); } catch { } const a = h('textarea', { rows: 6, value: /LEX1\./.test(t) ? t : '', placeholder: 'Dán cả tin nhắn vào đây', 'aria-label': 'Tin chia sẻ' });
  const s = sheet('Nhận bài', h('div.form', {}, h('p', {}, 'Chép cả tin nhắn bạn được gửi rồi dán vào đây.'), a), [{ t: 'Hủy' }, { t: 'Nhận', cls: 'prim', fn: () => { decode(a.value).then(o => { if (!o) { sfx('miss'); toast('Tin này không phải bài của LearnEnglishX, hoặc bị thiếu. Chép lại cả tin nhé.'); return; }
    if (o.k === 't') { const had = (st.talks || []).find(y => y.t === o.t && JSON.stringify(y.L.map(l => l.en)) === JSON.stringify(o.L.map(l => l.en))); if (had) { s.close(); toast('Bài này bạn đã có rồi.'); go('mytalk', had.id); return; } const id = Date.now().toString(36); (st.talks ||= []).unshift({ id, at: Date.now(), t: o.t, L: o.L, me: [...new Set(o.L.map(l => l.n))][1] }); if (st.talks.length > 40) st.talks.pop(); save(); s.close(); sfx('done'); go('mytalk', id); } else { let n = 0; for (const w of o.w) if (!st.words.some(x => x.w === w.w)) { st.words.push({ ...w, note: '', t: Date.now() }); st.srs['w:' + w.w] ||= { due: Date.now(), iv: 0, ef: 2.3, n: 0, l: 0 }; n++; } save(); s.close(); sfx('done'); toast(`Đã thêm ${n} từ mới.`); go('vocab'); } }); return false; } }]);
}
