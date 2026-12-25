// Luyện thi nói kiểu TOEIC và Phỏng vấn xin việc
import { h, icon, btn, ibtn, tile, ring, bar, row, group, toast, sfx, setT, dot } from './ui.js';
import { st, save, finish, logSpeak } from './store.js';
import { play, stopAll, cancelRec, playBlob, wav, record, stopRec, micError } from './audio.js';
import { DB } from './data.js';
import { transcribe, matchText, warm } from './speech.js';
import { norm } from './score.js';
import { analyze, paceNote } from './analyze.js';
import { speechBanner } from './speak.js';
import { lang } from './i18n.js';
import { go, page, onLeave } from './app.js';
import { scene } from './pics.js';
import { mark } from './v-learn.js';

// Khung đề theo bài thi TOEIC Speaking: 11 câu, thời gian chuẩn bị và trả lời như đề thật
export const PARTS = { read: ['Đọc to đoạn văn', 45, 45], pic: ['Tả tranh', 45, 30], ask: ['Trả lời câu hỏi', 3, 15], info: ['Trả lời theo bảng thông tin', 3, 15], op: ['Nêu ý kiến', 45, 60], iv: ['Phỏng vấn', 0, 90] };
const HELP = { read: 'Đọc rõ, ngừng ở dấu phẩy, xuống giọng ở cuối câu.', pic: 'Nói nơi chốn trước, rồi người, việc họ làm, sau cùng là cảm nhận.', ask: 'Trả lời thẳng câu hỏi, rồi thêm một chi tiết.', info: 'Tìm đúng dòng trong bảng, nói đủ giờ, nơi và người.', op: 'Nêu ý kiến, hai lý do, mỗi lý do một ví dụ, rồi nhắc lại ý kiến.' };
const items = x => [...x.read.map(r => ({ k: 'read', ...r, sec: 45, m: r.en, mvi: r.vi, ma: r.a })), ...x.pics.map(p => ({ k: 'pic', ...p, sec: 30, ma: p.a, a: null })), ...x.ask.map((q, i) => ({ k: 'ask', ...q, ctx: i ? null : x.ctx })), ...x.info.map((q, i) => ({ k: 'info', ...q, tb: x.table, prep: i ? 3 : 45 })), { k: 'op', ...x.op }];
export const F = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;
const table = t => h('div.card.itab', { lang: 'en' }, h('b', {}, t.t), h('table', {}, t.rows.map(r => h('tr', {}, r.filter(Boolean).map((c, i, a) => h('td', { colspan: i === a.length - 1 ? 4 - a.length : 1 }, c))))));
const STOP = new Set('the a an and or but of to in on at for with is are was were be been am do does did have has had i you he she it we they my your his her our their this that these those there here so as if not no yes about from by up out what when where who why how which can could would will should me him them us than then too also very really just more most'.split(' '));
// Điểm luyện tập: đo những gì máy đo được (đủ ý, độ dài, nhịp nói, ngữ pháp quen thuộc), không phải điểm thi
export async function judge(q, r) {
  const tx = await transcribe(r.pcm), w = norm(tx || ''); if (w.length < 3) return { tx, none: true, score: 0, pcm: r.pcm }; logSpeak(70, w.length); const a = analyze(tx, r.pcm, r.sec);
  if (q.k === 'read') { const m = await matchText(q.en, tx), hit = Math.round(m.reduce((x, y) => x + y, 0) / m.length * 100); const pace = a.wpm < 90 ? 70 : a.wpm > 185 ? 80 : 100; return { tx, a, pcm: r.pcm, miss: norm(q.en).filter((_, i) => m[i] < .4), score: Math.round(hit * .85 + pace * .15), parts: [['Đọc đúng từ', hit], ['Nhịp đọc', pace]] }; }
  const key = [...new Set(norm(q.m))].filter(x => !STOP.has(x) && x.length > 2), said = new Set(w.map(x => x.replace(/(ing|ed|es|s)$/, ''))); const cov = key.filter(x => said.has(x.replace(/(ing|ed|es|s)$/, ''))).length / Math.max(1, key.length);
  const len = Math.min(100, Math.round(w.length / (q.sec * 1.35) * 100)), flu = Math.max(20, Math.min(100, Math.round((a.wpm < 110 ? a.wpm / 110 * 100 : 100) - a.pauses * 7 - a.fill * 3))), gr = Math.max(30, 100 - a.gram.length * 18), top = Math.min(100, Math.round(cov / (q.k === 'info' ? .5 : q.k === 'pic' ? .32 : .18) * 100));
  return { tx, a, pcm: r.pcm, score: Math.round(top * .3 + len * .25 + flu * .25 + gr * .2), parts: [['Đúng nội dung', top], ['Đủ dài', len], ['Trôi chảy', flu], ['Ngữ pháp quen thuộc', gr]] };
}
const col = v => v >= 80 ? 'var(--green)' : v >= 55 ? 'var(--orange)' : 'var(--red)';
export function report(q, r) {
  if (r.none) return h('p.warn', {}, 'Mình nghe được quá ít. Nói to hơn và thử lại câu này nhé.');
  return h('div', {}, h('div.card.exr', {}, ring(r.score / 100, String(r.score), 84, col(r.score)), h('div.exb', {}, r.parts.map(([t, v]) => h('div.dim', {}, h('span', {}, t), bar(v / 100, col(v)), h('b', {}, v)))), h('div.exn', {}, h('p', {}, q.k === 'read' && r.miss?.length ? ['Từ máy chưa nghe ra: ', h('b', { lang: 'en' }, [...new Set(r.miss)].slice(0, 6).join(', '))] : paceNote(r.a.wpm)), h('p.tr1', { lang: 'en' }, r.tx), h('div.rowb', {}, btn('Nghe lại bài nói', () => playBlob(wav(r.pcm)), { icon: 'ear', cls: 'mini' })))),
    r.a.gram.length > 0 && group('Nên sửa', r.a.gram.map(g => h('div.row', {}, tile('edit', 'orange'), h('div.rt', {}, h('b', {}, g.fix), h('small', {}, g.why))))));
}
export const sample = q => { const b = h('div.card.smp', { hidden: true }, h('small.k', {}, q.k === 'read' ? 'Nghĩa của đoạn văn' : 'Câu trả lời mẫu'), q.k !== 'read' && h('p', { lang: 'en' }, q.m), h('p.vi', {}, q.mvi)); return [h('div.rowb.mid', {}, btn(q.k === 'read' ? 'Nghe mẫu' : 'Nghe câu mẫu', () => play(q.ma), { icon: 'volume' }), btn(q.k === 'read' ? 'Xem nghĩa' : 'Xem câu mẫu', e => { b.hidden = !b.hidden; if (!b.hidden) e.currentTarget.blur(); }, { icon: 'eye' })), b]; };
export const vExams = () => {
  const D = id => st.done['e:' + id], n = DB.iv.filter((_, i) => D('iv.' + i)).length;
  return page('Thi nói, phỏng vấn', { sub: 'Luyện nói có giờ, có câu mẫu và góp ý' }, speechBanner(), h('div.tiles', {}, DB.exams.map((x, i) => h('button.tcard', { type: 'button', onclick: () => go('exam', x.id) }, tile('cap', ['orange', 'purple'][i % 2], true), h('b', {}, 'Nói kiểu TOEIC'), h('small', {}, x.vi), h('small', {}, D(x.id) ? `Cao nhất ${D(x.id).best}` : '11 câu, khoảng 20 phút'), bar(D(x.id) ? D(x.id).best / 100 : 0))), h('button.tcard', { type: 'button', onclick: () => go('interview') }, tile('badge', 'green', true), h('b', {}, 'Phỏng vấn xin việc'), h('small', {}, '10 câu hay gặp nhất, có mẹo trả lời'), bar(n / DB.iv.length))),
    group('Bài thi có gì', Object.entries(PARTS).filter(([k]) => k !== 'iv').map(([k, [t]], i) => h('div.row', {}, tile({ read: 'book', pic: 'eye', ask: 'talk', info: 'list', op: 'bubble' }[k], ['orange', 'purple', 'green', 'blue', 'teal'][i]), h('div.rt', {}, h('b', {}, t), h('small', {}, HELP[k]))))), h('p.hint', {}, 'Đề do app tự soạn theo khung 11 câu của bài thi TOEIC Speaking. Điểm ở đây chỉ để luyện, không phải điểm TOEIC.'));
};
export function vExam(id) {
  const x = DB.exams.find(e => e.id === id); if (!x) return go('exams'); const Q = items(x), res = []; let mode = null, i = 0, alive = true, tick, tok = 0; const box = h('div.exam', {}); onLeave(() => { alive = false; tok++; clearInterval(tick); stopAll(); cancelRec(); });
  const intro = () => { box.replaceChildren(h('div.card.game', {}, h('h3', {}, '11 câu, khoảng 20 phút'), h('p', {}, 'Thi thử: đồng hồ chạy như đề thật, hết giờ tự sang câu sau, chấm ở cuối. Luyện từng câu: không giới hạn giờ, xem được câu mẫu.'), h('div.rowb.mid', {}, btn('Thi thử', () => { mode = 'test'; warm().catch(() => { }); show(); }, { icon: 'clock', cls: 'prim' }), btn('Luyện từng câu', () => { mode = 'prac'; show(); }, { icon: 'mic' })))); };
  const head = q => [h('div.card.exh', {}, h('div.exh1', {}, h('b', {}, PARTS[q.k][0]), h('small.cnt', {}, `Câu ${i + 1} trên ${Q.length}`)), h('small', {}, HELP[q.k]), bar((i + (mode === 'test' ? 0 : 1)) / Q.length))];
  const body = q => [q.ctx && h('div.card.ctx', {}, h('p', { lang: 'en' }, q.ctx.en), h('p.vi', {}, q.ctx.vi)), q.tb && table(q.tb), q.k === 'read' ? h('div.card.rd1', {}, h('p', { lang: 'en' }, q.en)) : q.k === 'pic' ? scene(q.s) : h('div.card.freeq', {}, h('p.q', { lang: 'en' }, q.en), mode === 'prac' && h('p.vi', {}, q.vi), h('div.cap.mid', {}, ibtn('volume', 'Nghe câu hỏi', () => play(q.a))))];
  const top = () => { const m = document.querySelector('#main'); if (m) m.scrollTop = 0; };
  function show() {
    if (i >= Q.length) return end(); const q = Q[i], me = ++tok, out = h('div', {}), clk = h('b.clock', {}, ''), lab = h('small', {}, ''), pb = h('div.pbar', {}, h('i')), ctl = h('div.rowb.mid', {}); let rec = false;
    const T = (s, all) => { clk.textContent = F(s); pb.firstChild.style.width = Math.min(100, (1 - s / all) * 100) + '%'; };
    const next = d => { tok++; clearInterval(tick); stopAll(); cancelRec(); i = Math.max(0, i + d); show(); };
    async function talk() {
      if (rec) return stopRec(); stopAll(); rec = true; clearInterval(tick); setT(lab, 'Đang nghe, bạn nói đi'); clk.classList.add('on'); if (mode === 'prac') { out.replaceChildren(); setT(rb.lastChild, 'Dừng'); rb.classList.add('on'); }
      let r, e; try { r = await record({ max: q.sec, auto: false, onLevel: (v, s) => T(q.sec - s, q.sec) }); } catch (x) { e = x; } rec = false; clk.classList.remove('on'); if (me !== tok || !alive) return; rb.classList.remove('on'); setT(rb.lastChild, 'Nói lại');
      if (e) { setT(lab, micError(e)); lab.classList.add('err'); if (mode === 'test') ctl.replaceChildren(btn('Dừng thi thử', () => { mode = null; i = 0; res.length = 0; intro(); })); return; }
      if (mode === 'test') { res.push({ q, r }); next(1); return; } setT(lab, 'Đang chấm…'); try { const j = r ? await judge(q, r) : { none: true }; if (me !== tok) return; out.replaceChildren(report(q, j)); if (!j.none) { finish('e:' + x.id + '.' + i, j.score); sfx(j.score >= 75 ? 'good' : 'ok'); } setT(lab, ''); T(q.sec, q.sec); } catch { setT(lab, 'Bộ nghe chưa sẵn sàng. Kiểm tra mạng ở lần mở đầu tiên rồi thử lại.'); }
    }
    const rb = btn('Bắt đầu nói', talk, { icon: 'mic', cls: 'prim' });
    if (mode === 'prac') { T(q.sec, q.sec); ctl.append(rb); box.replaceChildren(...[...head(q), ...body(q), h('div.card.exc', {}, h('div.exck', {}, clk, lab), pb, ctl), out, ...sample(q), h('div.rowb.mid.nx', {}, i > 0 && btn('Câu trước', () => next(-1), { icon: 'left' }), btn(i < Q.length - 1 ? 'Câu sau' : 'Về danh sách', () => i < Q.length - 1 ? next(1) : go('exams'), { cls: 'prim' }))].filter(Boolean)); top(); return; }
    // thi thử: nghe câu hỏi, chuẩn bị, rồi tự thu
    const prep = q.prep ?? PARTS[q.k][1]; ctl.append(btn('Nói luôn', () => { if (!rec) talk(); else stopRec(); }, { icon: 'right' }), btn('Dừng thi thử', () => { tok++; clearInterval(tick); cancelRec(); stopAll(); mode = null; i = 0; res.length = 0; intro(); })); box.replaceChildren(...[...head(q), ...body(q), h('div.card.exc', {}, h('div.exck', {}, clk, lab), pb, ctl)].filter(Boolean)); top(); T(prep, prep || 1); setT(lab, 'Chuẩn bị');
    (async () => { if (q.ctx) await play(q.ctx.a); if (me !== tok || rec) return; if (q.a && q.k !== 'read' && q.k !== 'info') await play(q.a); if (me !== tok || rec) return; const go1 = async () => { if (me !== tok || rec) return; if (q.k === 'info') { setT(lab, 'Nghe câu hỏi'); await play(q.a); if (me !== tok || rec) return; } sfx('rec'); setTimeout(() => { if (me === tok && !rec) talk(); }, 350); }; let left = prep; const t0 = Date.now(); clearInterval(tick); tick = setInterval(() => { left = prep - (Date.now() - t0) / 1000; T(left, prep || 1); if (left <= 0) { clearInterval(tick); go1(); } }, 200); })();
  }
  async function end() {
    tok++; clearInterval(tick); const p = h('p.lead', {}, 'Đang chấm bài…'), pb = bar(0); box.replaceChildren(h('div.card.game', {}, h('h3', {}, 'Bạn đã làm xong 11 câu!'), p, pb)); const out = []; for (const [n, { q, r }] of res.entries()) { let j; try { j = r ? await judge(q, r) : { none: true, score: 0 }; } catch { j = { none: true, score: 0 }; } if (!alive) return; out.push([q, j]); pb.firstChild.style.width = (n + 1) / res.length * 100 + '%'; }
    const avg = Math.round(out.reduce((a, [, j]) => a + j.score, 0) / Math.max(1, out.length)); finish('e:' + x.id, avg); mark('free'); save(); sfx('done'); const by = k => { const l = out.filter(([q]) => q.k === k); return Math.round(l.reduce((a, [, j]) => a + j.score, 0) / Math.max(1, l.length)); };
    box.replaceChildren(h('div.card.exr', {}, ring(avg / 100, String(avg), 104, col(avg)), h('div.exb', {}, ['read', 'pic', 'ask', 'info', 'op'].map(k => h('div.dim', {}, h('span', {}, PARTS[k][0]), bar(by(k) / 100, col(by(k))), h('b', {}, by(k))))), h('p.exn', {}, 'Điểm này chỉ để bạn so với chính mình giữa các lần luyện, không phải điểm TOEIC.')), ...out.map(([q, j], n) => h('details.card.exd', {}, h('summary', {}, h('b', {}, `Câu ${n + 1}. `, h('span', {}, PARTS[q.k][0])), h('span.pill', {}, j.score)), q.k === 'pic' ? scene(q.s) : h('p', { lang: 'en' }, q.en), report(q, j), ...sample(q))), h('div.rowb.mid', {}, btn('Làm lại', () => { i = 0; res.length = 0; mode = null; intro(); }, { icon: 'repeat' }), btn('Về danh sách', () => go('exams'), { cls: 'prim' }))); top();
  }
  intro(); return page(lang() === 'en' ? x.en : x.vi, { sub: 'Theo khung 11 câu của TOEIC Speaking', back: 'exams' }, speechBanner(), box);
}
export function vInterview() {
  let i = 0, me = 0; const box = h('div.exam', {}); onLeave(() => { me = -1; stopAll(); cancelRec(); }); const L = DB.iv;
  const show = au => { const q = { ...L[i], k: 'iv', sec: 90 }, t = ++me, out = h('div', {}), clk = h('b.clock', {}, F(90)), lab = h('small', {}, ''), pb = bar(0); let rec = false;
    const rb = btn('Bắt đầu nói', async () => { if (rec) return stopRec(); stopAll(); rec = true; out.replaceChildren(); setT(rb.lastChild, 'Dừng'); rb.classList.add('on'); clk.classList.add('on'); setT(lab, 'Đang nghe, bạn nói đi'); let r, e; try { r = await record({ max: 90, auto: false, onLevel: (v, s) => { clk.textContent = F(90 - s); pb.firstChild.style.width = s / .9 + '%'; } }); } catch (x) { e = x; } rec = false; if (t !== me) return; rb.classList.remove('on'); clk.classList.remove('on'); setT(rb.lastChild, 'Nói lại'); if (e) { setT(lab, micError(e)); return; } setT(lab, 'Đang chấm…'); try { const j = r ? await judge({ ...q, sec: 30 }, r) : { none: true }; if (t !== me) return; out.replaceChildren(report(q, j)); setT(lab, ''); if (!j.none) { finish('e:iv.' + i, j.score); mark('free'); sfx(j.score >= 75 ? 'good' : 'ok'); } } catch { setT(lab, 'Bộ nghe chưa sẵn sàng. Kiểm tra mạng ở lần mở đầu tiên rồi thử lại.'); } }, { icon: 'mic', cls: 'prim' });
    const mv = d => { cancelRec(); stopAll(); i = (i + d + L.length) % L.length; show(true); document.querySelector('#main').scrollTop = 0; };
    box.replaceChildren(h('div.card.exh', {}, h('div.exh1', {}, h('b', {}, 'Phỏng vấn'), h('small.cnt', {}, `Câu ${i + 1} trên ${L.length}`)), bar((i + 1) / L.length)), h('div.card.freeq', {}, h('p.q', { lang: 'en' }, q.en), h('p.vi', {}, q.vi), h('div.cap.mid', {}, ibtn('volume', 'Nghe câu hỏi', () => play(q.a)))), h('div.tipbox', {}, icon('bulb'), h('p', {}, q.tip)), h('div.card.exc', {}, h('div.exck', {}, clk, lab), pb, h('div.rowb.mid', {}, rb)), out, ...sample(q), h('div.rowb.mid.nx', {}, btn('Câu trước', () => mv(-1), { icon: 'left' }), btn('Câu sau', () => mv(1), { cls: 'prim' }))); if (au) play(q.a); };
  show(false); return page('Phỏng vấn xin việc', { sub: 'Nói như đang ngồi trước người phỏng vấn', back: 'exams' }, speechBanner(), box);
}
