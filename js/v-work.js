// Tiếng Anh ở chỗ làm: hội thoại công việc, thuyết trình, phỏng vấn năm vòng
import { h, icon, btn, ibtn, tile, ring, bar, row, group, duo, sfx, setT } from './ui.js';
import { st, save, finish } from './store.js';
import { play, stopAll, cancelRec, record, stopRec, micError } from './audio.js';
import { DB } from './data.js';
import { speechBanner } from './speak.js';
import { warm } from './speech.js';
import { go, page, onLeave } from './app.js';
import { avatar } from './v-talk.js';
import { judge, report, sample, F } from './v-exam.js';
import { mark } from './v-learn.js';
const COL = ['orange', 'purple', 'green', 'blue', 'teal'];
export function vWork() {
  const d = st.done['mock'], tk = DB.talks.filter(t => st.done['tk:' + t.id]).length;
  return page('Tiếng Anh công việc', { sub: 'Thương lượng, bán hàng, họp, thuyết trình, phỏng vấn' }, h('div.tiles', {}, h('button.tcard', { type: 'button', onclick: () => go('presents') }, tile('spark', 'orange', true), h('b', {}, 'Luyện thuyết trình'), h('small', {}, 'Chấm mở bài, bố cục, câu kết'), bar(tk / DB.talks.length)), h('button.tcard', { type: 'button', onclick: () => go('mock') }, tile('badge', 'purple', true), h('b', {}, 'Phỏng vấn năm vòng'), h('small', {}, 'Theo nghề của bạn, từ nhân sự tới lương'), bar(d ? d.best / 100 : 0)), h('button.tcard', { type: 'button', onclick: () => go('exams') }, tile('cap', 'green', true), h('b', {}, 'Thi nói kiểu TOEIC'), h('small', {}, '2 đề và 10 câu phỏng vấn'), bar(0))),
    h('section', {}, h('h3.sech', {}, 'Hội thoại công việc'), h('div.tiles', {}, DB.biz.map((s, i) => { const t = DB.topics.find(t => t.id === s.topic), x = st.done['d:' + s.id]; return h('button.tcard', { type: 'button', onclick: () => go('dialog', s.id) }, tile(t.icon, COL[i % 5], true), ...duo(s), bar(x ? x.best / 100 : 0)); }))));
}
export function vMock() {
  let me = 0, job = DB.jobs.find(j => j.id === st.job?.id) || DB.jobs[0], tl = st.job?.t || '', co = st.job?.c || ''; const box = h('div.exam', {}); onLeave(() => { me = -1; stopAll(); cancelRec(); });
  const list = () => DB.stages.map((s, i) => ({ ...s, q: i === 2 ? job.q : s.q })); const top = () => { const m = document.querySelector('#main'); if (m) m.scrollTop = 0; };
  function setup() {
    const js = h('div.chips', {}); const dj = () => js.replaceChildren(...DB.jobs.map(j => h('button.chip', { type: 'button', 'aria-pressed': String(j === job), class: j === job ? 'on' : '', onclick: () => { job = j; sfx('tap'); dj(); } }, j.vi))); dj(); const a = h('input', { type: 'text', maxlength: 60, value: tl, placeholder: 'Ví dụ: Electrical Designer', 'aria-label': 'Vị trí ứng tuyển', oninput: e => { tl = e.target.value; } }), b = h('input', { type: 'text', maxlength: 60, value: co, placeholder: 'Tên công ty', 'aria-label': 'Công ty', oninput: e => { co = e.target.value; } });
    box.replaceChildren(h('div.card.mk', {}, h('h3', {}, 'Bạn ứng tuyển nghề gì?'), js, h('div.form', {}, h('label', {}, 'Vị trí (không bắt buộc)', a), h('label', {}, 'Công ty (không bắt buộc)', b)), h('div.rowb.mid', {}, btn('Vào phỏng vấn', () => { st.job = { id: job.id, t: tl.trim(), c: co.trim() }; save(); warm().catch(() => { }); run(); }, { icon: 'play', cls: 'prim' }))),
      group('Năm vòng', list().map((s, i) => row({ lead: avatar(s.name), t: s.vi, s: `${s.name}, ${s.q.length} câu` }))), h('p.hint', {}, 'Trả lời thật như đang ngồi phỏng vấn, mỗi câu tối đa 90 giây. Chấm hết ở cuối.')); top();
  }
  async function run() {
    const R = [], S = list(), all = S.flatMap((s, i) => s.q.map((q, j) => ({ s, i, j, q }))); const t = ++me;
    for (const [n, { s, i, j, q }] of all.entries()) {
      if (j === 0) { await new Promise(ok => { box.replaceChildren(h('div.card.game', {}, avatar(s.name, true), h('small.cnt', {}, `Vòng ${i + 1} trên ${S.length}`), h('h3', {}, s.vi.replace(/^Vòng \d: /, '').replace(/^./, c => c.toUpperCase())), h('p', {}, `${s.name} sẽ hỏi bạn ${s.q.length} câu.`), h('div.rowb.mid', {}, btn('Tôi sẵn sàng', ok, { cls: 'prim', icon: 'play' }), btn('Kết thúc sớm', () => { me++; R.length ? end(R, S) : setup(); })))); top(); }); if (t !== me) return; }
      const clk = h('b.clock', {}, F(90)), lab = h('small', {}, 'Nghe câu hỏi'), pb = bar(0), rb = btn('Trả lời', () => rec ? stopRec() : talk(), { icon: 'mic', cls: 'prim' }); let rec = false, done; const fin = new Promise(r => { done = r; });
      const talk = async () => { if (rec) return; rec = true; stopAll(); setT(lab, 'Đang nghe, bạn nói đi'); setT(rb.lastChild, 'Xong câu này'); rb.classList.add('on'); clk.classList.add('on'); let r, e; try { r = await record({ max: 90, auto: false, onLevel: (v, x) => { clk.textContent = F(90 - x); pb.firstChild.style.width = x / .9 + '%'; } }); } catch (x) { e = x; } rec = false; if (t !== me) return; rb.classList.remove('on'); clk.classList.remove('on'); if (e) { setT(rb.lastChild, 'Trả lời'); setT(lab, micError(e)); lab.classList.add('err'); return; } done(r); };
      box.replaceChildren(h('div.card.exh', {}, h('div.exh1', {}, h('b', {}, s.name), h('small.cnt', {}, `Câu ${n + 1} trên ${all.length}`)), bar((n + 1) / all.length)), h('div.card.freeq', {}, h('p.q', { lang: 'en' }, q.en), (tl || co) && h('p.hint', { lang: 'en' }, [tl, co].filter(Boolean).join(', ')), h('div.cap.mid', {}, ibtn('volume', 'Nghe câu hỏi', () => play(q.a)))), h('div.card.exc', {}, h('div.exck', {}, clk, lab), pb, h('div.rowb.mid', {}, rb, btn('Bỏ qua', () => { cancelRec(); done(null); }), btn('Kết thúc sớm', () => { me++; cancelRec(); stopAll(); R.length ? end(R, S) : setup(); })))); top();
      play(q.a).then(() => { if (t === me && !rec) setT(lab, 'Tới bạn trả lời'); }); const r = await fin; if (t !== me) return; R.push({ s, i, q, r });
    }
    end(R, S);
  }
  async function end(R, S) {
    const t = ++me, p = h('p.lead', {}, 'Đang chấm bài…'), pb = bar(0); box.replaceChildren(h('div.card.game', {}, h('h3', {}, 'Phỏng vấn xong rồi!'), p, pb)); top(); const O = []; for (const [n, x] of R.entries()) { const q = { ...x.q, k: 'iv', sec: 30 }; let j; try { j = x.r ? await judge(q, x.r) : { none: true, score: 0 }; } catch { j = { none: true, score: 0 }; } if (t !== me) return; O.push({ ...x, q, j }); pb.firstChild.style.width = (n + 1) / R.length * 100 + '%'; }
    const A = O.filter(o => !o.j.none), avg = A.length ? Math.round(A.reduce((a, o) => a + o.j.score, 0) / A.length) : 0; if (A.length) { finish('mock', avg); mark('free'); } sfx('done'); const by = i => { const l = A.filter(o => o.i === i); return l.length ? Math.round(l.reduce((a, o) => a + o.j.score, 0) / l.length) : null; }, srt = [...A].sort((a, b) => a.j.score - b.j.score);
    box.replaceChildren(h('div.card.exr', {}, ring(avg / 100, String(avg), 104), h('div.exb', {}, S.map((s, i) => { const v = by(i); return h('div.dim', {}, h('span', {}, `Vòng ${i + 1}`), bar((v || 0) / 100), h('b', {}, v ?? '–')); })), h('p.exn', {}, A.length ? 'Nghe lại câu thấp nhất, xem câu mẫu rồi nói lại.' : 'Chưa có câu trả lời nào để chấm.')),
      srt.length > 1 ? group('Nên luyện lại trước', srt.slice(0, 2).map(o => h('div.row', {}, ring(o.j.score / 100, String(o.j.score), 46), h('div.rt', {}, h('b', { lang: 'en' }, o.q.en), h('small', {}, o.q.tip))))) : null, ...O.map((o, n) => h('details.card.exd', {}, h('summary', {}, h('b', {}, `Câu ${n + 1}. `, h('span', { lang: 'en' }, o.q.en)), h('span.pill', {}, o.j.none ? '–' : o.j.score)), h('p.vi', { lang: 'vi' }, o.q.vi), h('div.tipbox', {}, icon('bulb'), h('p', {}, o.q.tip)), o.r ? report(o.q, o.j) : h('p.hint', {}, 'Bạn đã bỏ qua câu này.'), ...sample(o.q))), h('div.rowb.mid', {}, btn('Phỏng vấn lại', setup, { icon: 'repeat' }), btn('Xong', () => go('work'), { cls: 'prim' }))); top();
  }
  setup(); return page('Phỏng vấn năm vòng', { sub: 'Hỏi theo nghề của bạn, từ nhân sự tới lương', back: 'work' }, speechBanner(), box);
}
