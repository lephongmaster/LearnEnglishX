// Thẻ "Học không cần mạng": tải sẵn bài đọc và bộ nghe về máy
import { h, icon, btn, ibtn, bar, setT, sfx } from './ui.js';
import { offlineInfo, saveOffline } from './app.js';
import { installed } from './setup.js';
let job = null, last = null; const subs = new Set();
const run = () => job ||= saveOffline((a, b) => { last = [a, b]; subs.forEach(f => f(a, b)); }).finally(() => { job = null; });
export function offlineCard() {
  const el = h('section.icard.off', { hidden: true, 'aria-label': 'Học không cần mạng' }); let no = false; const wait = !installed(); try { no = !!localStorage.getItem('moloi.off0'); } catch { } if ((no || wait) && !job) return null; // chưa cài thì để thẻ Cài lên máy đứng một mình
  const t = h('small', {}), p = bar(0), b = btn('Tải về máy', go1, { icon: 'download', cls: 'prim' }), x = ibtn('x', 'Đóng', () => { try { localStorage.setItem('moloi.off0', '1'); } catch { } el.remove(); }, 'ix'); p.hidden = true;
  el.append(h('span.tile.big', { 'data-c': 'blue' }, icon('wifi')), h('div', {}, h('b', {}, 'Học không cần mạng'), t, p), b, x);
  const f = (a, n) => { if (!el.isConnected) { subs.delete(f); return; } p.hidden = false; p.firstChild.style.width = a / n * 100 + '%'; setT(t, `Đang tải ${a} / ${n} tệp…`); };
  async function go1() { b.disabled = true; subs.add(f); if (last) f(...last); try { await run(); setT(t, 'Đã tải đủ. App chạy được khi không có mạng.'); p.hidden = true; b.hidden = true; sfx('done'); setTimeout(() => el.remove(), 6000); } catch { setT(t, 'Tải chưa xong. Kiểm tra mạng rồi bấm lại, app sẽ tải tiếp phần còn thiếu.'); b.disabled = false; } }
  offlineInfo().then(r => { if (!r || r[0] >= r[1]) return; el.hidden = false; setT(t, `Tải một lần khoảng ${r[2]} MB, sau đó mất mạng vẫn học được.`); if (job || (installed() && matchMedia('(pointer:fine)').matches && !navigator.connection?.saveData)) go1(); }).catch(() => { }); return el;
}
