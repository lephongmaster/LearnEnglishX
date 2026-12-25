// Đăng ký và duyệt không cần máy chủ: người học gửi đơn bằng tin nhắn, chủ app duyệt rồi gửi lại một tin.
// Chìa khóa bài học được khóa bằng khóa riêng của đúng máy đã đăng ký (ECDH P-256 và AES-GCM), nên tin duyệt không dùng được ở máy khác.
import * as db from './db.js';
import * as V from './vault.js';
import { st, save } from './store.js';
import { APP, OWN, LOCK } from './config.js';
const S = crypto.subtle, C = { name: 'ECDH', namedCurve: 'P-256' }, enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const base = () => LOCK ? location.origin + location.pathname : APP;
export const parse = t => { const m = String(t || '').match(/#\/(duyet|vao|chu)\/([\w-]+)(?:\/([\w-]+))?/); return m ? { k: m[1], d: m[2], x: m[3] } : null; };
const fpOf = async pub => [...new Uint8Array(await S.digest('SHA-256', pub)).slice(0, 4)].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
const aes = async (priv, pubRaw, a, b) => { const pk = await S.importKey('raw', pubRaw, C, false, []), z = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: pk }, priv, 256)), m = new Uint8Array(z.length + 130); m.set(z); m.set(a, z.length); m.set(b, z.length + 65); return S.importKey('raw', await S.digest('SHA-256', m), 'AES-GCM', false, ['encrypt', 'decrypt']); };
// ---------- người học ----------
export const mine = () => db.get('kv', 'dk');
export async function prep() { const old = await mine(); if (old?.priv) return old; const k = await S.generateKey(C, false, ['deriveBits']).then(async p => ({ id: 'dk', priv: p.privateKey, pub: new Uint8Array(await S.exportKey('raw', p.publicKey)) })); return { ...k, fp: await fpOf(k.pub) }; }
// không chờ ghi xong mới trả về: Safari chỉ cho chép hoặc chia sẻ ngay trong cú bấm
export function apply(k, name, note) { const r = { ...k, name, note, t: Date.now() }; return [r, db.put('kv', r)]; }
export const askText = r => { const n = enc.encode(r.name + '\n' + r.note), u = new Uint8Array(65 + n.length); u.set(r.pub); u.set(n, 65); return `Mình là ${r.name}, xin đăng ký học LearnEnglishX. Bạn duyệt giúp mình nhé: ${base()}#/duyet/${b64(u)}`; };
export async function accept(d) { // tin duyệt: mở khóa nếu đúng máy này
  const me = await mine(); if (!me?.priv) return 'none'; let u; try { u = un(d); } catch { return 'bad'; } if (u.length !== 113 && u.length !== 114) return 'bad'; const e = u.slice(0, 65); let p; try { p = new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: u.slice(65, 77) }, await aes(me.priv, e, e, me.pub), u.slice(77))); } catch { return 'other'; }
  const exp = new DataView(p.buffer).getUint32(16) * 864e5; if (exp && exp < Date.now()) return 'old'; if (p[20] === 1) return await beOwner(V.codeOf(p.slice(0, 16))) ? 'own' : 'bad'; if (!await V.setRaw(p.slice(0, 16))) return 'bad'; await db.put('kv', { id: 'pass', exp, fp: me.fp, at: Date.now() }); return 'ok';
}
export const ticket = () => db.get('kv', 'pass');
// danh sách khóa do chủ app nhờ đưa lên; mất mạng thì bỏ qua
export async function blocked() { const t = await ticket(); if (!t) return false; try { const r = await fetch('khoa.json', { cache: 'no-store' }); if (!r.ok) return false; return (await r.json()).includes(t.fp); } catch { return false; } }
export async function out() { await V.wipe(); await db.del('kv', 'pass'); }
// ---------- chủ app ----------
let own = OWN; export const isOwner = () => !!own; export const ownCode = () => own;
export async function restoreOwner() { if (!own) own = (await db.get('kv', 'own'))?.code || ''; return !!own; }
export async function beOwner(code) { const p = parse(code); const c = (p?.k === 'chu' ? p.d : code).trim().toUpperCase(); if (!await V.setCode(c)) return false; own = c; await db.put('kv', { id: 'own', code: c }); return true; }
// liên kết chủ app mang theo tên, mức học, mục tiêu và ngôn ngữ, để máy mới vào thẳng trang Hôm nay (nằm sau dấu #, không gửi tới máy chủ)
export const ownerLink = () => `${base()}#/chu/${own}${st.onb ? '/' + b64(enc.encode(JSON.stringify([st.set.name, st.set.level, st.set.goal, st.set.lang]))) : ''}`;
export function bossSetup(x) { if (st.onb || !x) return; try { const [n, l, g, la] = JSON.parse(dec.decode(un(x))); if (typeof n === 'string' && n.trim()) st.set.name = n.trim().slice(0, 20); if ([0, 1, 2, 3].includes(l)) st.set.level = l; if ([10, 15, 30, 45].includes(g)) st.set.goal = g; if (la === 'en' || la === 'vi') st.set.lang = la; st.onb = true; save(); } catch { } }
export async function readAsk(d) { try { const u = un(d); if (u.length < 67 || u[0] !== 4) return null; const pub = u.slice(0, 65); await S.importKey('raw', pub, C, false, []); const [name, ...n] = dec.decode(u.slice(65)).split('\n'); return { pub, name: name.slice(0, 40) || '?', note: n.join(' ').slice(0, 200), fp: await fpOf(pub) }; } catch { return null; } }
export const students = async () => (await db.get('kv', 'hv'))?.l || [], keep = l => db.put('kv', { id: 'hv', l });
// boss: cho máy này quyền chủ app (chỉ con dùng khi chính chủ app gửi đơn)
export async function approve(a, days, boss) { const eph = await S.generateKey(C, true, ['deriveBits']), e = new Uint8Array(await S.exportKey('raw', eph.publicKey)), iv = crypto.getRandomValues(new Uint8Array(12)), p = new Uint8Array(boss ? 21 : 20); p.set(V.bytes(own)); if (boss) p[20] = 1; const end = days ? Math.ceil(Date.now() / 864e5) + days : 0; new DataView(p.buffer).setUint32(16, end); const x = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await aes(eph.privateKey, a.pub, e, a.pub), p)), u = new Uint8Array(77 + x.length); u.set(e); u.set(iv, 65); u.set(x, 77);
  const msg = `${a.name} đã được duyệt học LearnEnglishX. Chép cả tin này, mở app rồi bấm Dán tin duyệt: ${base()}#/vao/${b64(u)}`; const l = (await students()).filter(s => s.fp !== a.fp); l.unshift({ fp: a.fp, name: a.name, note: a.note, pub: a.pub, t: Date.now(), exp: end * 864e5, msg }); await keep(l); return msg; }
export const forget = async fp => keep((await students()).filter(s => s.fp !== fp));
