// Khóa bài học: bản công khai mã hóa nội dung và giọng đọc, chỉ tài khoản đã được duyệt mới nhận được chìa khóa.
import * as db from './db.js';
import { CHECK } from './config.js';
let K = null; const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const bytes = s => { const t = s.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); let v = 0n; for (const c of t) { const i = A.indexOf(c); if (i < 0) return null; v = v * 32n + BigInt(i); } if (t.length !== 26 || v >> 128n) return null; const b = new Uint8Array(16); for (let i = 15; i >= 0; i--) { b[i] = Number(v & 255n); v >>= 8n; } return b; };
export const codeOf = b => { let v = 0n; for (const x of b) v = v * 256n + BigInt(x); let s = ''; for (let i = 0; i < 26; i++) { s = A[Number(v % 32n)] + s; v /= 32n; } return s.replace(/(.{4})(?=.)/g, '$1-'); };
export const has = () => !!K; export async function restore() { const r = await db.get('kv', 'k'); K = r?.key || null; return !!K; }
export const setCode = code => { const b = bytes(code); return b ? setRaw(b) : Promise.resolve(false); };
export async function setRaw(b) { if (CHECK) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b)); if ([...h.slice(0, 6)].map(x => x.toString(16).padStart(2, '0')).join('') !== CHECK) return false; } K = await crypto.subtle.importKey('raw', b, 'AES-GCM', false, ['decrypt']); await db.put('kv', { id: 'k', key: K }); return true; }
export async function wipe() { K = null; await db.del('kv', 'k'); }
export async function open(buf) { const u = new Uint8Array(buf, 0, Math.min(4, buf.byteLength)); if (!(u[0] === 76 && u[1] === 69 && u[2] === 88 && u[3] === 49)) return buf; if (!K) throw new Error('khoa'); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(buf, 4, 12) }, K, new Uint8Array(buf, 16)); }
