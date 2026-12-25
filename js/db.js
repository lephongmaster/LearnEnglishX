// Kho lớn trên máy (IndexedDB): tệp nghe nhìn, sách, bản thu, giọng đã đọc. Tiến độ nhỏ vẫn ở store.js.
const N = 'lex-kho', S = ['items', 'files', 'takes', 'tts', 'kv']; let P; const mem = {}; let bad = false;
const open = () => P ||= new Promise((a, b) => { const r = indexedDB.open(N, 1); r.onupgradeneeded = () => { for (const s of S) { const o = r.result.createObjectStore(s, { keyPath: 'id' }); if (s === 'takes') o.createIndex('item', 'item'); } }; r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); P = null; }; d.onclose = () => { P = null; }; a(d); }; r.onerror = () => b(r.error); r.onblocked = () => b(new Error('blocked')); }).catch(e => { P = null; bad = true; throw e; });
const tx = async (s, m, f) => { const d = await open(); return new Promise((a, b) => { const t = d.transaction(s, m); let r; try { r = f(t.objectStore(s)); } catch (e) { b(e); return; } t.oncomplete = () => a(r?.result); t.onerror = t.onabort = () => b(t.error || new Error('kho')); }); };
const M = s => mem[s] ||= new Map();
export const memOnly = () => bad;
export async function get(s, id) { try { return await tx(s, 'readonly', o => o.get(id)); } catch { return M(s).get(id); } }
export async function all(s) { try { return await tx(s, 'readonly', o => o.getAll()); } catch { return [...M(s).values()]; } }
export async function put(s, v) { try { await tx(s, 'readwrite', o => o.put(v)); return true; } catch (e) { if (e?.name === 'QuotaExceededError') throw e; M(s).set(v.id, v); return false; } }
export async function del(s, id) { M(s).delete(id); try { await tx(s, 'readwrite', o => o.delete(id)); } catch { } }
export async function takesOf(item) { try { return await tx('takes', 'readonly', o => o.index('item').getAll(item)); } catch { return [...M('takes').values()].filter(t => t.item === item); } }
export async function clearAll() { for (const s of S) { if (s === 'kv') continue; mem[s]?.clear(); try { await tx(s, 'readwrite', o => o.clear()); } catch { } } }
export const persist = () => { try { navigator.storage?.persist?.(); } catch { } };
export async function used() { try { const e = await navigator.storage.estimate(); return [e.usage || 0, e.quota || 0]; } catch { return null; } }
