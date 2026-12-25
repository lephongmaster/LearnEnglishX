// Thẻ mời tải giọng đọc như người thật, hiện ở những chỗ app phải đọc câu bất kỳ
import { h, tr, btn, ibtn, bar, icon, setT, sfx } from './ui.js';
import { neural, install, read, MB } from './tts.js';
let job = null;
export function neuralAsk(txt = 'Tải giọng đọc như người thật, dùng cho câu bất kỳ và khi AI trả lời.', x) { // x: có nút đóng, đóng một lần là thôi hẳn
  if (neural()) return null; if (x && !job) try { if (localStorage.getItem('moloi.nv0')) return null; } catch { } const t = h('small', {}, tr(`${txt} Khoảng ${MB} MB, tải một lần, dùng được cả khi không có mạng.`)), p = bar(0), b = btn(job ? 'Đang tải' : 'Tải giọng', go, { icon: 'download', cls: 'mini', disabled: !!job }), el = h('div.vcard' + (x ? '.x.card' : ''), {}, icon('volume'), h('div', {}, h('b', {}, 'Giọng tự nhiên'), t, p), b, x && ibtn('x', 'Đóng', () => { try { localStorage.setItem('moloi.nv0', '1'); } catch { } el.remove(); }, 'ix')); p.hidden = !job;
  async function go() {
    b.disabled = true; p.hidden = false; setT(b.lastChild, 'Đang tải'); try { job ||= install(v => subs.forEach(f => f(v))); await job; setT(t, 'Đã có trên máy. Nghe thử nhé.'); p.hidden = true; b.disabled = false; setT(b.lastChild, 'Nghe thử'); b.replaceWith(btn('Nghe thử', () => read("Hey, it's Alex. I can talk about anything you want."), { icon: 'play', cls: 'mini' })); sfx('done'); } catch { setT(t, 'Tải chưa xong. Kiểm tra mạng rồi bấm lại.'); b.disabled = false; setT(b.lastChild, 'Tải giọng'); p.hidden = true; } finally { job = null; }
  }
  const f = v => { p.firstChild.style.width = v * 100 + '%'; setT(t, v < 1 ? `Đang tải ${Math.round(v * 100)}%` : 'Đang mở giọng đọc…'); }; subs.add(f); if (job) go(); return el;
}
const subs = new Set();
