// Lưu một tệp ra máy, dùng chung cho sao lưu, phụ đề, thẻ Anki
import { toast } from './ui.js';
export async function saveFile(name, text, type = 'text/plain', done = 'Đã lưu tệp.', any = false) {
  const f = new File([text], name, { type }); if ('claude' in self) { try { const d = await self.claude.use('downloads'); if (!d) throw 0; await d.save({ filename: name, data: f }); toast(done); } catch { toast('Ở đây chưa lưu được tệp.'); } return; }
  if (navigator.canShare?.({ files: [f] }) && (any || matchMedia('(pointer:coarse)').matches)) { try { await navigator.share({ files: [f], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9e3); toast(done);
}
export const pick = (accept, multiple) => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = !!multiple; i.hidden = true; document.body.append(i); const end = v => { i.remove(); ok(v); }; i.onchange = () => end([...i.files]); i.oncancel = () => end([]); i.click(); });
