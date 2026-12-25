// Bảng điểm chi tiết: 4 mặt, từng từ, từng âm, đường ngữ điệu
import { h, icon, btn, ring, toast } from './ui.js';
import { IPA } from './score.js';
import { TIP } from './data.js';
import { playBlob, wav, pitch } from './audio.js';
import { chart, tokens, wordScore } from './speak.js';
import { wordSheet, strip } from './v-word.js';
import { norm } from './score.js';
import { go } from './app.js';
export const tone = v => v >= 85 ? 'g' : v >= 60 ? 'y' : 'r'; const COL = { g: 'var(--green)', y: 'var(--orange)', r: 'var(--red)' };
const NM = [['acc', 'Đúng âm'], ['flu', 'Trôi chảy'], ['comp', 'Đủ từ'], ['pro', 'Ngữ điệu']];
export const dimBars = d => h('div.dims', {}, NM.map(([k, t]) => h('div.dim', {}, h('span', {}, t), h('div.pbar', {}, h('i', { style: `width:${d[k] ?? 0}%;background:${COL[tone(d[k] ?? 0)]}` })), h('b', {}, d[k] ?? '–'))));
// gộp kết quả theo từ hiển thị
export function byShown(text, ws) { const T = tokens(text).filter(t => t.w).map(t => t.t); let k = 0; return T.map(t => { const n = Math.max(1, norm(t).length), p = ws.slice(k, k + n); k += n; return { t, p }; }); }
export const shownScore = p => p.length ? Math.round(p.reduce((a, w) => a + wordScore(w), 0) / p.length * 100) : 0;
const slice = (pcm, p) => { const a = p[0].b, z = p.at(-1); return a == null || z.b == null ? null : pcm.slice(Math.max(0, (a - .06) * 16000 | 0), Math.ceil((z.b + z.d + .1) * 16000)); };
// phần thêm trong bảng tra khi từ đó đã được chấm
export function soundBox(x, mine, refPlay) {
  const w = x.p.find(q => q.ok === false) || x.p.find(q => q.hit < .5) || x.p[0]; if (!w) return null; const s = shownScore(x.p), bad = w.err, miss = w.hit < .5; const set = new Set(bad ? bad.want.split(' ').map((_, i) => bad.i + i) : []);
  const ph = (w.ph || []).map((p, i) => h('span.ph.' + (miss ? 'n' : set.has(i) ? 'r' : 'g'), {}, IPA[p] || p)); const tip = bad && TIP[bad.want.split(' ')[0]]; const mp = mine && slice(mine, x.p);
  return h('div.snd1', {}, h('div.sndh', {}, h('small', {}, 'Bạn vừa nói'), h('b.' + tone(s), {}, s)), ph.length > 0 && h('div.phs', {}, ph), h('p', {}, miss ? 'Máy chưa nghe ra từ này. Đọc chậm và rõ hơn.' : bad ? [bad.drop ? `Thiếu âm cuối /${bad.want.split(' ').map(q => IPA[q] || q).join('')}/. ` : `Nghe giống /${IPA[bad.got]}/ hơn /${IPA[bad.want] || bad.want}/. `, tip?.[1]] : 'Các âm trong từ này đều ổn.'),
    h('div.rowb', {}, mp && btn('Giọng bạn', () => playBlob(wav(mp)), { icon: 'ear', cls: 'mini' }), refPlay && btn('Bản gốc', refPlay, { icon: 'volume', cls: 'mini' }), tip && btn('Luyện âm này', () => go('sound', tip[0]), { icon: 'lips', cls: 'mini' })));
}
// Bảng điểm đầy đủ của một lần nhại. a: {text, ws, d, mine, ref, refWord(i), ctx, prev}
export function assessBox(a) {
  const S = byShown(a.text, a.ws); const up = a.prev == null ? null : a.d.total - a.prev; const g = a.d.total >= 90 ? 'Rất tự nhiên!' : a.d.total >= 75 ? 'Tốt lắm!' : a.d.total >= 55 ? 'Khá ổn' : 'Nghe lại rồi thử tiếp';
  const pc = a.ref && chart(pitch(a.ref), pitch(a.mine));
  return h('div.assess', {}, h('div.ash', {}, ring(a.d.total / 100, String(a.d.total), 92, COL[tone(a.d.total)]), h('div.asd', {}, h('div.asg', {}, h('b.gr', {}, g), up != null && up !== 0 && h('span.pill.' + (up > 0 ? 'g' : 'r'), {}, `${up > 0 ? '+' : ''}${up} so với lần trước`)), dimBars(a.d))),
    h('small.hintw', {}, 'Chạm vào từ để xem từng âm'), h('div.wchips', { lang: 'en' }, S.map((x, i) => h('button.wchip.' + tone(shownScore(x.p)), { type: 'button', onclick: () => wordSheet(strip(x.t), a.ctx, { extra: soundBox(x, a.mine, a.refWord?.(i)) }) }, x.t))), pc);
}
