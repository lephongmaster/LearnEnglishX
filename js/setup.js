// Cài lên máy, nhắc học mỗi ngày, tự lên bản mới
import { h, icon, btn, ibtn, sheet, toast, sfx } from './ui.js';
import { APP, LOCK } from './config.js';
import { saveFile } from './file.js';
import { tr } from './i18n.js';
import { qrSvg, qrPoster } from './qr.js';
const UA = navigator.userAgent, hosted = 'claude' in self, ios = /iPhone|iPad/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), pad = ios && !/iPhone/.test(UA), mac = !ios && /Macintosh/.test(UA), android = /Android/.test(UA), iosAlt = ios && /FxiOS|CriOS|EdgiOS|OPiOS|OPT\/|Brave|DuckDuckGo/.test(UA); // iosAlt: Firefox, Chrome... trên iPhone, nút Chia sẻ nằm trong thanh địa chỉ
// đang mở bằng gì: mỗi trình duyệt có chỗ cài khác nhau; app khác mở trang bên trong thì không cài được
export const where = () => hosted ? 'claude' : /Electron\//.test(UA) || (/AppleWebKit/.test(UA) && !/Safari\//.test(UA)) || /FBAN|FBAV|Zalo|Line\//i.test(UA) ? 'inapp' : ios ? 'ios' : /Firefox\//.test(UA) ? 'firefox' : /Edg\//.test(UA) ? 'edge' : /Chrome\/|Chromium\//.test(UA) ? 'chrome' : /Safari\//.test(UA) && mac ? 'safari' : 'chrome';
let ev = null; 
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; }); addEventListener('appinstalled', () => { ev = null; toast('Đã cài. Mở LearnEnglishX bằng icon trên máy nhé.'); });
export const handheld = ios || android;
export const installed = () => matchMedia('(display-mode:standalone)').matches || !!navigator.standalone;

const steps = L => h('ol.stepsl.big', {}, L.map(x => h('li', {}, x)));
const em = (...c) => h('b.hot', { translate: 'no' }, c);
// hình nhỏ chỉ chỗ bấm
const PIC = {
  safari: () => h('div.pic', { 'aria-hidden': 'true' }, h('div.pbarx', {}, h('b', {}, 'Safari'), em('File'), h('span', {}, 'Edit'), h('span', {}, 'View')), h('div.pdrop', {}, h('span', {}, 'New Window'), h('span', {}, 'Share…'), em(icon('dock'), 'Add to Dock…'))),
  chrome: () => h('div.pic', { 'aria-hidden': 'true' }, h('div.pbarx', {}, h('span.purl', {}, h('span', {}, location.host), em(icon('mondown'))), h('span', {}, icon('dots3')))),
  ios: () => h('div.pic', { 'aria-hidden': 'true' }, h('div.pbarx.mid', {}, h('span', {}, icon('left')), em(icon('shareios')), h('span', {}, icon('book'))), h('div.pdrop.w', {}, h('span', {}, 'Copy'), em(icon('plusbox'), 'Add to Home Screen'))),
  alt: () => h('div.pic', { 'aria-hidden': 'true' }, h('div.pbarx', {}, h('span.purl', {}, h('span', {}, location.host), em(icon('shareios')))), h('div.pdrop.w', {}, h('span', {}, 'Copy'), em(icon('plusbox'), 'Add to Home Screen')))
};
const copyRow = (url, t = 'Chép liên kết', cls) => btn(t, async () => { const { copyText } = await import('./v-hv.js'); toast(await copyText(url) ? 'Đã chép. Mở Safari hoặc Chrome, dán vào thanh địa chỉ.' : 'Chưa chép được. Bạn chép tay nhé.'); }, { icon: 'copy', cls });
const show = (t, ...c) => sheet(t, h('div.instg', {}, c), [{ t: 'Đóng' }]);
// Chủ app cài bằng Safari: trong lúc bảng hướng dẫn mở, địa chỉ trang là liên kết chủ app, nên icon vừa cài mở ra là vào học luôn.
// Có manifest thì Safari bỏ qua địa chỉ này, nên phải gỡ manifest ngay lúc trang đang mở (bareNow), trước khi Safari kịp đọc.
const bareNow = LOCK && /#\/chu\//.test(location.hash) && ['ios', 'safari'].includes(where()); if (bareNow) document.querySelector('link[rel=manifest]')?.remove();
function bossShow(url, ...c) { if (LOCK && !bareNow) { try { sessionStorage.setItem('moloi.cai', '1'); } catch { } location.replace(url); location.reload(); return; } const was = location.href; try { history.replaceState(null, '', url); } catch { } const { el } = show(...c), ob = new MutationObserver(() => { if (el.isConnected) return; ob.disconnect(); if (location.href === url) try { history.replaceState(null, '', was); } catch { } }); ob.observe(document.body, { childList: true }); }
// chủ app vừa soi hình: vào học luôn. Bảng cài chỉ hiện khi bạn vừa bấm Cài (trang phải tải lại một lần để gỡ manifest)
export const bossArrive = (url, fresh) => { let want = false; try { want = sessionStorage.getItem('moloi.cai') === '1'; sessionStorage.removeItem('moloi.cai'); } catch { } if (want && !installed()) setTimeout(() => installApp(url), 700); else if (fresh) toast('Đã đăng nhập. Chào bạn!'); };
const BOSSKEEP = 'Để bảng này mở trong lúc cài. Cài xong, bấm icon là vào học luôn, không cần mã.', BOSSMINE = 'Liên kết này mở app với quyền chủ app. Đừng gửi cho ai.';
// Mã QR chung cho mọi người: chỉ chứa địa chỉ công khai của app, không có khóa hay quyền gì
export const pubUrl = () => APP || location.origin + location.pathname;
export function qrSheet(extra) {
  const save = async () => { const L = ['LearnEnglishX', 'Quét để vào app học tiếng Anh', 'Đã đăng nhập: vào học luôn', 'Người mới: đăng ký rồi chờ duyệt'].map(t => tr(t)); await saveFile('LearnEnglishX-ma-QR.png', await qrPoster(pubUrl(), L), 'image/png', 'Đã lưu hình mã QR.', true); };
  return show('Mã QR vào app', qrSvg(pubUrl()), steps(['Mở app Camera trên điện thoại, soi vào mã rồi bấm dòng hiện ra.', 'Ai đã đăng nhập trên máy đó thì vào học luôn.', 'Người mới điền tên, gửi đơn đăng ký, được duyệt rồi mới vào học.']), h('div.rowb.mid', {}, btn('Tải hình để gửi', save, { icon: 'download', cls: 'prim' }), copyRow(pubUrl()), extra), h('p.hint', {}, 'Mã này gửi cho ai cũng được.'));
}
// Mã riêng của chủ app: soi là vào với quyền chủ app
export const bossSheet = url => show('Mã riêng của chủ app', h('p.warn', {}, 'Ai soi mã này cũng thành chủ app. Chỉ dùng cho máy của bạn, đừng gửi hay chụp cho ai.'), qrSvg(url), steps(['Mở app Camera trên iPhone của bạn, soi vào mã rồi bấm dòng hiện ra.', 'App mở ra, đã đăng nhập sẵn. Muốn có icon thì bấm Cài lên máy trong app.']), h('p.hint', {}, 'iPhone mở bằng Safari hay Firefox đều được.'));
const OWNSTORE = 'App vừa cài là một chỗ riêng với trình duyệt. Mở app đó rồi mới gửi đăng ký hoặc dán tin duyệt.';
export async function installApp(ownerUrl) {
  sfx('tap'); if (ev) { const e = ev; e.prompt(); try { const r = await e.userChoice; if (r.outcome === 'accepted') ev = null; } catch { } return; } const w = where();
  if (w === 'claude' && ios) return show(pad ? 'Cài lên iPad' : 'Cài lên iPhone', h('p', {}, 'Trang này mở bên trong app Claude nên chưa cài được. Bấm nút này trước:'), h('div.rowb.mid', {}, copyRow(ownerUrl || APP, 'Chép liên kết', 'prim')), steps(['Mở Safari hoặc Firefox, chạm giữ thanh địa chỉ, chọn Paste and Go (Dán và đi).', 'Bấm nút Chia sẻ, kéo xuống, chọn Add to Home Screen (Thêm vào Màn hình chính).', ownerUrl ? 'Bấm Add (Thêm). Bấm icon vừa hiện là vào học luôn.' : 'Bấm Add (Thêm). Icon LearnEnglishX hiện ngoài màn hình chính.']), PIC.ios(), ownerUrl && h('p.hint', {}, 'Máy đã có icon LearnEnglishX mà còn hỏi mã? Chép liên kết, mở icon đó, bấm Tôi là chủ app rồi dán vào ô Mã mở khóa.'), ownerUrl && h('p.hint', {}, BOSSMINE));
  if (w === 'claude') return show('Cài lên máy tính này', h('p', {}, 'Trang này chạy bên trong Claude nên chưa cài được từ đây. Mở app chính rồi cài từ đó.'), h('div.rowb.mid', {}, h('a.btn.prim', { href: ownerUrl || APP, target: '_blank', rel: 'noopener' }, icon('ext'), h('span', {}, 'Mở app chính')), copyRow(ownerUrl || APP, ownerUrl ? 'Chép liên kết chủ app' : 'Chép liên kết')), h('p.hint', {}, 'Bấm Mở app chính mà không thấy gì thì chép liên kết, mở Safari hoặc Chrome rồi dán vào thanh địa chỉ.'), ownerUrl && h('p.hint', {}, BOSSMINE));
  if (w === 'inapp') return show('Mở bằng Safari hoặc Chrome', h('p', {}, 'Trang này đang mở bên trong một app khác, chỗ này không cài được. Chép liên kết rồi dán vào Safari hoặc Chrome.'), h('div.rowb.mid', {}, copyRow(APP || location.href.split('#')[0])));
  if (android) return show('Cài lên máy', steps(['Bấm dấu ba chấm của trình duyệt, ở góc trên hoặc góc dưới.', 'Chọn Add to Home screen (Thêm vào màn hình chính) hoặc Install app (Cài đặt ứng dụng).', 'Bấm Install (Cài đặt) hoặc Add (Thêm).']));
  if (w === 'firefox') return show('Mở bằng Safari hoặc Chrome', h('p', {}, 'Firefox chưa cài được app này. Chép liên kết rồi dán vào Safari hoặc Chrome.'), h('div.rowb.mid', {}, copyRow(APP || location.href.split('#')[0])));
  if (iosAlt) { const u = ownerUrl || location.href.split('#')[0]; return (ownerUrl ? bossShow.bind(null, ownerUrl) : show)(pad ? 'Cài lên iPad' : 'Cài lên iPhone', PIC.alt(), steps(['Bấm nút Chia sẻ trong thanh địa chỉ: ô vuông có mũi tên chỉ lên.', 'Kéo xuống, chọn Add to Home Screen (Thêm vào Màn hình chính).', 'Bấm Add (Thêm). Icon LearnEnglishX hiện ngoài màn hình chính.']), h('p.hint', {}, ownerUrl ? BOSSKEEP : OWNSTORE), h('p.hint', {}, 'Không thấy dòng Add to Home Screen? Mở trang này bằng Safari rồi bấm Cài lên máy.'), h('div.rowb.mid', {}, h('a.btn', { href: 'x-safari-' + u, rel: 'noopener' }, icon('ext'), h('span', {}, 'Mở bằng Safari')), copyRow(u))); }
  if (w === 'ios') return (ownerUrl ? bossShow.bind(null, ownerUrl) : show)(pad ? 'Cài lên iPad' : 'Cài lên iPhone', PIC.ios(), steps(['Bấm nút Chia sẻ của Safari. Không thấy thì bấm dấu ba chấm trước.', 'Kéo xuống, chọn Add to Home Screen (Thêm vào Màn hình chính).', 'Bấm Add (Thêm). Icon LearnEnglishX hiện ngoài màn hình chính.']), h('p.hint', {}, ownerUrl ? BOSSKEEP : OWNSTORE));
  if (w === 'safari') return (ownerUrl ? bossShow.bind(null, ownerUrl) : show)('Cài lên Mac', PIC.safari(), steps(['Nhìn lên thanh menu trên cùng màn hình, bấm File (Tệp).', 'Chọn Add to Dock (Thêm vào Dock).', 'Bấm Add (Thêm). Icon LearnEnglishX hiện ở Dock.']), h('p.hint', {}, ownerUrl ? BOSSKEEP : OWNSTORE), h('p.hint', {}, 'Không thấy Add to Dock? Máy cần macOS 14 trở lên, hoặc bạn mở trang này bằng Chrome.'));
  if (w === 'edge') return show('Cài lên máy', steps(['Bấm dấu ba chấm ở góc phải trên cùng.', 'Chọn Apps (Ứng dụng), rồi Install this site as an app.', 'Bấm Install (Cài đặt).']));
  show(mac ? 'Cài lên Mac' : 'Cài lên máy', PIC.chrome(), steps(['Bấm biểu tượng màn hình có mũi tên ở cuối thanh địa chỉ.', 'Bấm Install (Cài đặt).', 'Icon LearnEnglishX nằm trong Applications. Kéo nó xuống Dock cho tiện.'].slice(0, mac ? 3 : 2)), h('p.hint', {}, 'Không thấy biểu tượng? Bấm dấu ba chấm ở góc phải, chọn Cast, save, and share, rồi Install page as app.'), h('p.hint', {}, 'Vẫn không có? Có thể máy đã cài rồi. Tìm LearnEnglishX bằng Spotlight.'));
}
// Khung mời cài, to và dễ thấy. o.url: liên kết chủ app; o.x: có nút đóng; o.gate: ở màn trước khi vào học
export function installCard(o = {}) {
  if (installed()) return null; if (o.x) try { if (localStorage.getItem('moloi.inst2')) return null; } catch { } const w = where(), sep = w === 'safari' || w === 'ios';
  const c = h('section.icard' + (o.gate ? '.g' : ''), { 'aria-label': 'Cài lên máy' }, h('img', { src: 'icons/icon-192.png', alt: '', width: 60, height: 60 }), h('div', {}, h('b', {}, pad ? 'Cài LearnEnglishX lên iPad' : w === 'ios' ? 'Cài LearnEnglishX lên iPhone' : hosted && !ios ? 'Mã QR vào app học' : mac ? 'Cài LearnEnglishX lên MacBook' : 'Cài LearnEnglishX lên máy'), h('small', {}, o.gate && sep ? 'Nên cài trước, rồi đăng ký trong app vừa cài.' : hosted && !ios ? 'Quét là vào học. Người mới đăng ký rồi chờ bạn duyệt.' : 'Có icon riêng, bấm là vào học.')), h('button.btn.prim', { type: 'button', onclick: () => hosted && !ios ? qrSheet(btn('Cài lên máy tính này', () => { document.querySelector('.sheetw .close')?.click(); setTimeout(() => installApp(o.url), 300); }, { icon: 'dock' })) : installApp(o.url) }, icon(hosted && !ios ? 'phone' : 'download'), h('span', {}, hosted && !ios ? 'Hiện mã QR' : 'Cài lên máy')), o.x && ibtn('x', 'Đóng', () => { try { localStorage.setItem('moloi.inst2', '1'); } catch { } c.remove(); }, 'ix'));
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
