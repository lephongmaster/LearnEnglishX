// Ngữ pháp để nói: quy tắc ngắn, câu mẫu, bài tập chọn rồi nói cả câu
import { h, icon, btn, tile, ring, bar, heroCard, sfx, shuffle } from './ui.js';
import { st, finish, srsAdd } from './store.js';
import { play, stopAll, cancelRec } from './audio.js';
import { DB, hue } from './data.js';
import { speakCard, speechBanner } from './speak.js';
import { lang } from './i18n.js';
import { go, page, onLeave } from './app.js';
const T = g => lang() === 'en' ? [g.en, g.vi, 'vi'] : [g.vi, g.en, 'en'];
export function vGrammar() {
  const G = DB.grammar, d = g => st.done['g:' + g.id], n = G.filter(d).length, nx = G.find(g => !d(g)) || G[0]; const [a, b, l] = T(nx);
  return page('Ngữ pháp để nói', { sub: 'Quy tắc ngắn, học xong nói luôn' }, heroCard({ k: 'Bài tiếp theo', t: a, s: b, en: l === 'en', p: n / G.length, v: `${n}/${G.length}`, btn: 'Bắt đầu', fn: () => go('gram', nx.id), note: '4 câu bài tập, có nói' }), h('div.tiles.gtl', {}, G.map((g, i) => { const [x, y, z] = T(g); return h('button.tcard', { type: 'button', onclick: () => go('gram', g.id) }, tile('book', hue(i), true), h('b', { lang: lang() }, x), h('small', { lang: z }, y), bar(d(g) ? d(g).best / 100 : 0)); })));
}
export function vGram(id) {
  const G = DB.grammar, k = G.findIndex(g => g.id === id), g = G[k]; if (!g) return go('grammar'); const [t, s, sl] = T(g), en = lang() === 'en'; onLeave(() => { stopAll(); cancelRec(); }); const box = h('div', {});
  const quiz = () => { let i = 0, ok = 0; const step = () => { stopAll(); cancelRec();
    if (i >= g.qs.length) { const v = Math.round(ok / g.qs.length * 100); finish('g:' + g.id, v); sfx('done'); const nx = G[k + 1]; box.replaceChildren(h('div.card.game', {}, h('div.fin', {}, ring(ok / g.qs.length, `${ok}/${g.qs.length}`, 96), h('h3', {}, v === 100 ? 'Nắm chắc rồi!' : 'Khá rồi, thử lại để chắc hơn.'), h('div.rowb', {}, btn('Làm lại', quiz, { icon: 'repeat' }), nx ? btn('Bài sau', () => go('gram', nx.id), { cls: 'prim' }) : btn('Về danh sách', () => go('grammar'), { cls: 'prim' }))))); return; }
    const q = g.qs[i], after = h('div', {}); let lock = false; const blank = h('span.blank', {}, '____'), P = q.q.split('___'); const O = shuffle(q.opts.map((o, x) => [o, x === 0])); const bs = O.map(([o, r]) => h('button.choice', { type: 'button', lang: 'en', onclick: e => { if (lock) return; lock = true; if (r) ok++; else e.currentTarget.classList.add('wrong'); bs[O.findIndex(z => z[1])].classList.add('right'); sfx(r ? 'good' : 'miss'); blank.textContent = q.opts[0] === '–' ? '' : q.opts[0]; blank.classList.add('on'); srsAdd(q.id); after.replaceChildren(h('div.note.gwhy', {}, h('p', {}, icon('bulb'), h('span', { lang: lang() }, en ? q.whyEn : q.why))), h('p.lead', {}, 'Giờ nói cả câu nhé.'), speakCard(q, { plain: true }), btn('Tiếp', () => { i++; step(); }, { cls: 'prim' })); play(q.a); } }, o === '–' ? '(–)' : o));
    box.replaceChildren(h('div.card.game', {}, h('small.cnt', {}, `${i + 1} / ${g.qs.length}`), h('p.vi', {}, q.vi), h('p.en.gq', { lang: 'en' }, P[0], blank, P[1]), h('div.choices.tri', {}, bs), after)); }; step(); box.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  box.append(h('div.card.game', {}, h('h3', {}, 'Bài tập'), h('p', {}, 'Chọn chữ đúng, rồi nói cả câu.'), btn('Bắt đầu', quiz, { icon: 'play', cls: 'prim' })));
  return page(t, { sub: [h('span', { lang: sl }, s)], back: 'grammar' }, speechBanner(), h('div.card.rule', {}, tile('bulb', hue(k), true), h('div', {}, h('p', { lang: lang() }, en ? g.ruleEn : g.rule), h('small', { lang: sl }, en ? g.rule : g.ruleEn))), h('div.cards', {}, g.ex.map(x => h('div.card', {}, speakCard(x, {})))), box);
}
