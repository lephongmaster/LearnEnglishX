// Đổi cả giao diện sang tiếng Anh. Chữ gốc trong mã là tiếng Việt; bảng EN và mẫu PAT ở i18n-en.js.
import { EN, PAT } from './i18n-en.js';
let L = 'vi'; export const lang = () => L; export const miss = new Set();
export const setLang = l => { L = l === 'en' ? 'en' : 'vi'; document.documentElement.lang = L; };
const VI = /[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/i;
const R = PAT.map(([k, to]) => [new RegExp('^' + k.split('{}').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]*?)') + '$'), to]);
// {0} thay chữ, {0|day} thành "1 day", "2 days", {0|person|people} khi số nhiều đặc biệt
const fill = (to, a) => to.replace(/\{(\d)(?:\|(\w+))?(?:\|(\w+))?\}/g, (_, i, one, many) => { const v = a[i]; return one ? `${v} ${String(v) === '1' ? one : many || one + 's'}` : v; });
// câu tiếng Việt trong bài học là nghĩa để học, không đổi theo mẫu của giao diện
const KEEP = new Set(); export const guard = o => { if (Array.isArray(o)) o.forEach(guard); else if (o && typeof o === 'object') for (const k in o) { if (/^(vi|exvi)$/.test(k) && typeof o[k] === 'string') KEEP.add(o[k].trim()); else guard(o[k]); } };
export function tr(s) {
  if (L === 'vi' || typeof s !== 'string' || !s) return s; const t = s.trim(); if (!t) return s; let r = Object.hasOwn(EN, t) ? EN[t] : null;
  if (r == null && !KEEP.has(t) && (VI.test(t) || t.startsWith('Thay cho'))) { for (const [re, to] of R) { const m = t.match(re); if (m) { r = fill(to, m.slice(1).map(x => tr(x))); break; } } if (r == null) miss.add(t); }
  return r == null ? s : s.replace(t, () => r);
}
export const extend = o => { for (const k in o) EN[k] ??= o[k]; };
// tên bài có cả hai thứ tiếng: tiếng Anh đứng trước khi giao diện là tiếng Anh
export const two = x => L === 'en' ? { a: x.en, la: 'en', b: x.vi, lb: 'vi' } : { a: x.vi, la: 'vi', b: x.en, lb: 'en' };
