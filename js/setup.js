// Cài lên máy, nhắc học mỗi ngày, tự lên bản mới
import { h, icon, btn, ibtn, sheet, toast, sfx } from './ui.js';
import { APP, LOCK } from './config.js';
import { saveFile } from './file.js';
import { tr } from './i18n.js';
import { qrSvg } from './qr.js';
const UA = navigator.userAgent, hosted = 'claude' in self, ios = /iPhone|iPad/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), pad = ios && !/iPhone/.test(UA), mac = !ios && /Macintosh/.test(UA);
// đang mở bằng gì: mỗi trình duyệt có chỗ cài khác nhau; app khác mở trang bên trong thì không cài được
export const where = () => hosted ? 'claude' : /Electron\//.test(UA) || (/AppleWebKit/.test(UA) && !/Safari\//.test(UA)) || /FBAN|FBAV|Zalo|Line\//i.test(UA) ? 'inapp' : ios ? 'ios' : /Firefox\//.test(UA) ? 'firefox' : /Edg\//.test(UA) ? 'edge' : /Chrome\/|Chromium\//.test(UA) ? 'chrome' : /Safari\//.test(UA) && mac ? 'safari' : 'chrome';
let ev = null; 
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; }); addEventListener('appinstalled', () => { ev = null; toast('Đã cài. Mở LearnEnglishX bằng icon trên máy nhé.'); });
export const handheld = ios || /Android/.test(UA);
export const installed = () => matchMedia('(display-mode:standalone)').matches || !!navigator.standalone;

const steps = L => h('ol.stepsl.big', {}, L.map(x => h('li', {}, x)));
const em = (...c) => h('b.hot', { translate: 'no' }, c);
// hình nhỏ chỉ chỗ bấm
const PIC = {
  safari: () => h('div.pic', { 'aria-hidden': 'true' }, h('div.pbarx', {}, h('b', {}, 'Safari'), em('File'), h('span', {}, 'Edit'), h('span', {}, 'View')), h('div.pdrop', {}, h('span', {}, 'New Window'), h('span', {}, 'Share…'), em(icon('dock'), 'Add to Dock…'))),
  chrome: () => h('div.pic', { 'aria-hidden': 'true' }, h('div.pbarx', {}, h('span.purl', {}, h('span', {}, location.host), em(icon('mondown'))), h('span', {}, icon('dots3')))),
  ios: () => h('div.pic', { 'aria-hidden': 'true' }, h('div.pbarx.mid', {}, h('span', {}, icon('left')), em(icon('shareios')), h('span', {}, icon('book'))), h('div.pdrop.w', {}, h('span', {}, 'Copy'), em(icon('plusbox'), 'Add to Home Screen')))
};
const copyRow = (url, t = 'Chép liên kết', cls) => btn(t, async () => { const { copyText } = await import('./v-hv.js'); toast(await copyText(url) ? 'Đã chép. Mở Safari hoặc Chrome, dán vào thanh địa chỉ.' : 'Chưa chép được. Bạn chép tay nhé.'); }, { icon: 'copy', cls });
const show = (t, ...c) => sheet(t, h('div.instg', {}, c), [{ t: 'Đóng' }]);
// Chủ app cài bằng Safari: trong lúc bảng hướng dẫn mở, địa chỉ trang là liên kết chủ app, nên icon vừa cài mở ra là vào học luôn.
// Có manifest thì Safari bỏ qua địa chỉ này, nên phải gỡ manifest ngay lúc trang đang mở (bareNow), trước khi Safari kịp đọc.
const bareNow = LOCK && /#\/chu\//.test(location.hash) && ['ios', 'safari'].includes(where()); if (bareNow) document.querySelector('link[rel=manifest]')?.remove();
function bossShow(url, ...c) { if (LOCK && !bareNow) { location.replace(url); location.reload(); return; } const was = location.href; try { history.replaceState(null, '', url); } catch { } const { el } = show(...c), ob = new MutationObserver(() => { if (el.isConnected) return; ob.disconnect(); if (location.href === url) try { history.replaceState(null, '', was); } catch { } }); ob.observe(document.body, { childList: true }); }
// chủ app vừa mở liên kết bằng Safari mà chưa cài: mở luôn bảng chỉ chỗ bấm
export const bossArrive = url => { if (!installed() && ['ios', 'safari'].includes(where())) setTimeout(() => { if (!document.querySelector('.instg')) installApp(url); }, 600); };
const BOSSKEEP = 'Để bảng này mở trong lúc cài. Cài xong, bấm icon là vào học luôn, không cần mã.', BOSSMINE = 'Liên kết này mở app với quyền chủ app. Đừng gửi cho ai.';
// máy tính hiện mã QR, iPhone soi vào là Safari mở đúng trang
export function phoneSheet(boss) { const url = boss || APP || location.href.split('#')[0]; return show('Cài lên iPhone, iPad', qrSvg(url), steps(['Mở app Camera trên iPhone, soi vào hình vuông này.', 'Bấm dòng màu vàng hiện ra. Safari mở LearnEnglishX và chỉ chỗ bấm để cài.', boss ? 'Cài xong, bấm icon là vào học luôn.' : 'Cài xong, mở icon rồi gửi đăng ký.']), boss && h('p.hint', {}, 'Hình này mở app với quyền chủ app. Đừng chụp gửi cho ai.')); }
const OWNSTORE = 'App vừa cài là một chỗ riêng với Safari. Mở app đó rồi mới gửi đăng ký hoặc dán tin duyệt.';
export async function installApp(ownerUrl) {
  sfx('tap'); if (ev) { const e = ev; e.prompt(); try { const r = await e.userChoice; if (r.outcome === 'accepted') ev = null; } catch { } return; } const w = where();
  if (w === 'claude' && ios) return show(pad ? 'Cài lên iPad' : 'Cài lên iPhone', h('p', {}, 'Máy chỉ cho cài app từ Safari. Bấm nút này trước:'), h('div.rowb.mid', {}, copyRow(ownerUrl || APP, 'Chép liên kết', 'prim')), steps(['Mở Safari, chạm giữ thanh địa chỉ, chọn Paste and Go (Dán và đi).', 'Bấm nút Chia sẻ, kéo xuống, chọn Add to Home Screen (Thêm vào Màn hình chính).', ownerUrl ? 'Bấm Add (Thêm). Bấm icon vừa hiện là vào học luôn.' : 'Bấm Add (Thêm). Icon LearnEnglishX hiện ngoài màn hình chính.']), PIC.ios(), ownerUrl && h('p.hint', {}, 'Máy đã có icon LearnEnglishX mà còn hỏi mã? Chép liên kết, mở icon đó, bấm Tôi là chủ app rồi dán vào ô Mã mở khóa.'), ownerUrl && h('p.hint', {}, BOSSMINE));
  if (w === 'claude') return show('Cài LearnEnglishX', h('h3.insh', {}, 'Lên iPhone, iPad'), qrSvg(ownerUrl || APP), steps(['Mở app Camera trên iPhone, soi vào hình vuông này.', 'Bấm dòng màu vàng hiện ra. Safari mở LearnEnglishX và chỉ chỗ bấm để cài.', ownerUrl ? 'Cài xong, bấm icon là vào học luôn.' : 'Cài xong, mở icon rồi gửi đăng ký.']), h('h3.insh', {}, 'Lên máy tính này'), h('div.rowb.mid', {}, h('a.btn.prim', { href: ownerUrl || APP, target: '_blank', rel: 'noopener' }, icon('ext'), h('span', {}, 'Mở app chính')), copyRow(ownerUrl || APP)), h('p.hint', {}, 'Bấm Mở app chính mà không thấy gì thì bấm Chép liên kết, mở Safari hoặc Chrome rồi dán vào thanh địa chỉ.'), ownerUrl && h('p.hint', {}, 'Hình và liên kết này mở app với quyền chủ app. Đừng gửi cho ai.'));
  if (w === 'inapp') return show('Mở bằng Safari hoặc Chrome', h('p', {}, 'Trang này đang mở bên trong một app khác, chỗ này không cài được. Chép liên kết rồi dán vào Safari hoặc Chrome.'), h('div.rowb.mid', {}, copyRow(APP || location.href.split('#')[0])));
  if (w === 'firefox') return show('Mở bằng Safari hoặc Chrome', h('p', {}, 'Firefox chưa cài được app này. Chép liên kết rồi dán vào Safari hoặc Chrome.'), h('div.rowb.mid', {}, copyRow(APP || location.href.split('#')[0])));
  if (w === 'ios') return (ownerUrl ? bossShow.bind(null, ownerUrl) : show)(pad ? 'Cài lên iPad' : 'Cài lên iPhone', PIC.ios(), steps(['Bấm nút Chia sẻ của Safari. Không thấy thì bấm dấu ba chấm trước.', 'Kéo xuống, chọn Add to Home Screen (Thêm vào Màn hình chính).', 'Bấm Add (Thêm). Icon LearnEnglishX hiện ngoài màn hình chính.']), h('p.hint', {}, ownerUrl ? BOSSKEEP : OWNSTORE));
  if (w === 'safari') return (ownerUrl ? bossShow.bind(null, ownerUrl) : show)('Cài lên Mac', PIC.safari(), steps(['Nhìn lên thanh menu trên cùng màn hình, bấm File (Tệp).', 'Chọn Add to Dock (Thêm vào Dock).', 'Bấm Add (Thêm). Icon LearnEnglishX hiện ở Dock.']), h('p.hint', {}, ownerUrl ? BOSSKEEP : OWNSTORE), h('p.hint', {}, 'Không thấy Add to Dock? Máy cần macOS 14 trở lên, hoặc bạn mở trang này bằng Chrome.'));
  if (w === 'edge') return show('Cài lên máy', steps(['Bấm dấu ba chấm ở góc phải trên cùng.', 'Chọn Apps (Ứng dụng), rồi Install this site as an app.', 'Bấm Install (Cài đặt).']));
  show(mac ? 'Cài lên Mac' : 'Cài lên máy', PIC.chrome(), steps(['Bấm biểu tượng màn hình có mũi tên ở cuối thanh địa chỉ.', 'Bấm Install (Cài đặt).', 'Icon LearnEnglishX nằm trong Applications. Kéo nó xuống Dock cho tiện.'].slice(0, mac ? 3 : 2)), h('p.hint', {}, 'Không thấy biểu tượng? Bấm dấu ba chấm ở góc phải, chọn Cast, save, and share, rồi Install page as app.'), h('p.hint', {}, 'Vẫn không có? Có thể máy đã cài rồi. Tìm LearnEnglishX bằng Spotlight.'));
}
// Khung mời cài, to và dễ thấy. o.url: liên kết chủ app; o.x: có nút đóng; o.gate: ở màn trước khi vào học
export function installCard(o = {}) {
  if (installed()) return null; if (o.x) try { if (localStorage.getItem('moloi.inst2')) return null; } catch { } const w = where(), sep = w === 'safari' || w === 'ios';
  const c = h('section.icard' + (o.gate ? '.g' : ''), { 'aria-label': 'Cài lên máy' }, h('img', { src: 'icons/icon-192.png', alt: '', width: 60, height: 60 }), h('div', {}, h('b', {}, pad ? 'Cài LearnEnglishX lên iPad' : w === 'ios' ? 'Cài LearnEnglishX lên iPhone' : hosted && !ios ? 'Cài LearnEnglishX lên iPhone và máy tính' : mac ? 'Cài LearnEnglishX lên MacBook' : 'Cài LearnEnglishX lên máy'), h('small', {}, o.gate && sep ? 'Nên cài trước, rồi đăng ký trong app vừa cài.' : 'Có icon riêng, bấm là vào học.')), h('button.btn.prim', { type: 'button', onclick: () => installApp(o.url) }, icon('download'), h('span', {}, 'Cài lên máy')), o.x && ibtn('x', 'Đóng', () => { try { localStorage.setItem('moloi.inst2', '1'); } catch { } c.remove(); }, 'ix'));
  addEventListener('appinstalled', () => c.remove()); return c;
}
// Lịch nhắc: tệp .ics lặp mỗi ngày, mở bằng app Lịch trên iPhone và Mac
export function ics(time, now = new Date()) {
  const [H, M] = time.split(':').map(Number), z = n => String(n).padStart(2, '0'), d = new Date(now); d.setHours(H, M, 0, 0); if (d <= now) d.setDate(d.getDate() + 1); const D = `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}T${z(H)}${z(M)}00`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LearnEnglishX//VI', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:nhac-hoc@learnenglishx', `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${D}`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY', `SUMMARY:${tr('Học nói tiếng Anh với LearnEnglishX')}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${tr('Học nói tiếng Anh với LearnEnglishX')}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
export const saveReminder = t => saveFile('LearnEnglishX.ics', ics(t), 'text/calendar', 'Đã lưu tệp lịch. Mở tệp đó để thêm vào app Lịch.');
// Bản mới: tải ngầm, tự mở lại khi bạn không ở giữa bài
export async function autoUpdate(idle) {
  if (hosted || !('serviceWorker' in navigator) || !(location.protocol === 'https:' || /^(localhost|127\.)/.test(location.hostname))) return;
  const had = !!navigator.serviceWorker.controller; let done = false; const swap = () => { if (done) return; if (idle()) { done = true; location.reload(); } else setTimeout(swap, 4000); }; if (had) navigator.serviceWorker.addEventListener('controllerchange', swap);
  try { const r = await navigator.serviceWorker.register('sw.js'), push = w => { if (w && navigator.serviceWorker.controller) w.postMessage('go'); }; push(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') push(w); }); }); let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); r.update().catch(() => { }); } }); } catch { }
}
