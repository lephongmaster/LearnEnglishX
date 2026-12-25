// Trò chuyện với Alex: hỏi tiếp theo điều người học vừa nói. Chọn câu bằng từ khóa và luật, giọng thu sẵn, chạy trên mọi máy, không cần mạng.
import { h, icon, toast, btn, ibtn, tile, ring, group, sfx, shuffle, setT, dot } from './ui.js';
import { st, save, finish, logSpeak } from './store.js';
import { play, stopAll, cancelRec, playBlob, wav, preload } from './audio.js';
import { DB } from './data.js';
import { micButton, speechBanner } from './speak.js';
import { transcribe } from './speech.js';
import { analyze, paceNote } from './analyze.js';
import { go, page, onLeave } from './app.js';
import { avatar } from './v-talk.js';
import { engine, think, mouth, cut, drop, why } from './brain.js';
import { promptSheet } from './ai.js';
import { neuralAsk } from './v-voice.js';

const any = a => a[Math.random() * a.length | 0];
const wordsOf = t => t.toLowerCase().replace(/[’`]/g, "'").match(/[a-z0-9]+(?:'[a-z]+)*/g) || [];
const YES = /^(yes|yeah|yep|yup|sure|of course|definitely|absolutely|i do|i am|a little|sometimes)\b/, NO = /^(no|nope|not really|never|not at all|i don't|i'm not)\b/;
const DUNNO = /\b(don't know|do not know|not sure|no idea|can't think|hard to say)\b/, REP = /\b(say (that|it) again|repeat( that| it)?|pardon|one more time|slow(er| down)|didn't (catch|hear|get) (that|it|you)|(didn't|don't) understand)\b/;
const SAD = /\b(died|passed away|death of|has cancer|got cancer|divorced?|broke up|got fired|(i'm|i am|feel|feeling|felt|was|so|very|really) (sad|lonely|depressed|heartbroken)|lost (my|our) (job|dad|mom|father|mother|parents|wife|husband|son|daughter|brother|sister|friend|dog|cat|house|home|money))\b/, GLAD = /\b(love|loved|great|happy|amazing|awesome|won|best|fun|wonderful|excited|proud|beautiful|delicious)\b/;
const HELP = /\b(kill(ing)? myself|want to die|wanna die|suicid\w*|hurt(ing)? myself|end my life|don't want to live)\b/;
const NEW = /\b(talk about|chat about|change the (subject|topic)|something else|another (topic|question)|(new|different) (topic|question))\b/, BYE = /\b(goodbye|bye|see you|gotta go|have to go|need to go|got to go|talk to you later)\b/;
const ASK = /\b((how|what) about (you|yours)|and you|same for you|what's yours)\b/, QW = /^(so |and |but |well |okay |ok |alex )*(what|how|where|when|why|who|which|do|does|did|are|is|have|can|could|would) (you|your|do you|is your|are you|about you|did you|would you|have you|was your|kind of|[a-z]+ (do|did|are|is|would) you)\b/;
const hit = (ws, tx, k) => { if (/[ ']/.test(k)) { const i = tx.indexOf(k); return i < 0 ? -1 : tx.slice(0, i).split(' ').length - 1; } return ws.findIndex(w => w === k || w === k + 's' || (k.length > 3 && w.startsWith(k)) || (k.length > 3 && k.endsWith('e') && w === k.slice(0, -1) + 'ing')); };

export function newChat(topic) { const s = { used: new Set(), n: 0, push: false, last: null }; enter(s, topic); return s; }
function enter(s, topic) { s.topic = topic; s.c = DB.chat[topic]; s.t = DB.topics.find(t => t.id === topic); }
const openers = s => s.t.free.map((q, i) => ({ en: q.en, vi: q.vi, a: s.c.q[i], id: s.topic + '.q' + i }));
const take = (s, x) => { s.used.add(x.a); s.last = x; return x; };
const say = k => any(DB.say[k]);
export const opening = s => [say('hi'), take(s, any(openers(s)))];
function next(s) { const g = s.c.g.find(x => !s.used.has(x.a)) || shuffle(openers(s)).find(x => !s.used.has(x.a)); if (g) return [take(s, g)]; return jump(s); }
function jump(s, id) { const L = DB.topics.map(t => t.id).filter(t => t !== s.topic && openersLeft(s, t)); enter(s, id || any(L.length ? L : DB.topics.map(t => t.id))); return [say('turn'), take(s, shuffle(openers(s)).find(x => !s.used.has(x.a)) || any(openers(s)))]; }
const openersLeft = (s, t) => DB.chat[t].q.some(a => !s.used.has(a));
function topicIn(tx, cur) { const w = wordsOf(tx), t = ' ' + w.join(' ') + ' '; for (const lv of [x => [x.id, ...DB.chat[x.id].al], x => DB.chat[x.id].y.flatMap(y => y.k)]) { let best = null, at = 1e9; for (const x of DB.topics) if (x.id !== cur) for (const k of lv(x)) { const i = t.indexOf(' ' + k + ' '); if (i >= 0 && i < at) { at = i; best = x.id; } } if (best) return best; } return null; }
// Trả về { kind, lines }: các câu Alex nói lần lượt. kind: ok, miss, rep, bye, help
export function answer(s, raw) {
  const tx = ' ' + (raw || '').toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9'?.! ]+/g, ' ').replace(/\s+/g, ' ').trim(), t = tx.trim(), ws = wordsOf(t), n = ws.length;
  if (HELP.test(t)) return { kind: 'help', lines: [] };
  if (!n || (n === 1 && ws[0].length < 2 && ws[0] !== 'i')) return { kind: 'miss', lines: [say('miss')] };
  if (n < 12 && REP.test(t)) return { kind: 'rep', lines: [say('rep'), s.last] };
  s.n++; const pushed = s.push; s.push = false;
  if (n < 12 && BYE.test(t)) return { kind: 'bye', lines: [say('bye')] };
  const m = t.match(NEW); if (m && n < 20) { const else_ = /\b(else|another|new|different|change)\b/.test(t), id = topicIn(t.slice(m.index + m[0].length), s.topic); if (id || else_) return { kind: 'ok', lines: jump(s, id) }; if (/\b(let's|lets|can we|could we|want to|wanna|would like to|i'd like to) (talk|chat) about\b/.test(t)) { s.push = true; return { kind: 'ok', lines: [say('unk')] }; } }
  if (SAD.test(t) && !/\b(not|never|don't|isn't) (\w+ )?(sad|lonely|depressed)\b/.test(t)) { s.push = s.sad = true; return { kind: 'ok', lines: [say('sorry'), say('soft')] }; }
  if (s.sad) { s.sad = false; return { kind: 'ok', lines: [say('care'), ...jump(s)] }; } // chuyện buồn: không hỏi xoáy thêm, sang chuyện khác
  const tail = t.split(/(?<=[.?!]) /).at(-1).replace(/[.?!]+$/, '');
  if (ASK.test(tail) || QW.test(tail)) { const me = s.c.me; if (!s.used.has(me.a)) { s.used.add(me.a); return { kind: 'ok', lines: [me, say('back'), ...next(s)] }; } return { kind: 'ok', lines: [say('ask'), say('back'), ...next(s)] }; }
  if (n < 6 && /\bthank(s| you)\b/.test(t)) return { kind: 'ok', lines: [say('thx'), ...next(s)] };
  if (n < 9 && DUNNO.test(t)) { if (pushed) return { kind: 'ok', lines: [say('ack'), ...next(s)] }; s.push = true; return { kind: 'ok', lines: [say('dunno')] }; }
  const clean = t.replace(/\bkinds? of\b/g, ' '), cw = wordsOf(clean); let best = null, bp = 1e9, bh = 0;
  for (const y of s.c.y) { if (s.used.has(y.a)) continue; const p = y.k.map(k => hit(cw, clean, k)).filter(i => i >= 0); if (p.length && (p.length > bh || (p.length === bh && Math.min(...p) < bp))) { best = y; bh = p.length; bp = Math.min(...p); } }
  if (best && !(n < 4 && (YES.test(t) || NO.test(t)) && bh < 1)) { take(s, best); return { kind: 'ok', lines: [best] }; }
  if (n < 5 && !pushed) { const k = YES.test(t) ? 'yes' : NO.test(t) ? 'no' : 'more'; s.push = true; return { kind: 'ok', lines: [say(k)] }; }
  const glad = GLAD.test(t) && !/\b(not|don't|didn't|never|isn't|wasn't) (\w+ )?(love|great|happy|fun|the best|best)\b/.test(t);
  return { kind: 'ok', lines: [say(glad ? 'good' : 'ack'), ...next(s)] };
}

const START = [['Well, I usually…', 'À, tôi thường…'], ['To be honest, …', 'Nói thật thì…'], ['I guess it depends on…', 'Chắc là còn tùy…'], ['Last week, I…', 'Tuần trước tôi…'], ['The thing I like most is…', 'Điều tôi thích nhất là…'], ["I've never tried that, but…", 'Tôi chưa thử bao giờ, nhưng…'], ['It reminds me of…', 'Nó làm tôi nhớ tới…'], ['How about you?', 'Còn bạn thì sao?']];
const TURNS = 8;
export const PERSONA = (n, topic, known) => `You are Alex, a warm, funny guy from Chicago, on a relaxed voice call with ${n}, a Vietnamese friend who is learning English (intermediate). Talk exactly like a real person on the phone, not like a teacher or an assistant.
Topic to start with: ${topic}.${known ? `\nFrom earlier calls you remember they said: "${known}". Bring it up only if it fits.` : ''}
How you talk:
- Casual spoken American English with contractions. One to three short sentences, under 40 words in total.
- React to what they actually said first (surprise, a laugh, agreement, a tiny story of your own), then usually one easy follow-up question. Sometimes just comment and let them lead. Do not ask two questions at once, and do not start every reply the same way.
- Their words come from speech recognition, so guess what they meant when a word looks odd. If it makes no sense at all, ask them to say it again, naturally.
- No lists, no emoji, no markdown, no stage directions.
- If they seem to be in crisis or mention hurting themselves, drop the act, be kind, and tell them to call someone they trust or local emergency services (115 in Vietnam).
After your reply, add these lines, each on its own line:
VI: a natural Vietnamese translation of your reply.
TIP: only if they made a clear mistake or there is a much more natural way to say it: the better English sentence, then " | ", then a short reason in Vietnamese. Leave this line out otherwise.`;
const split = t => { const i = t.search(/\n\s*(VI|TIP)\s*:/); const say = (i < 0 ? t : t.slice(0, i)).replace(/[*_#`]/g, '').trim(), g = k => t.match(new RegExp('(?:^|\\n)\\s*' + k + '\\s*:\\s*(.+)'))?.[1].trim() || ''; const [en, vi = ''] = g('TIP').split('|').map(x => x.trim()); return { say, vi: g('VI'), tip: /[a-z]{2}/i.test(en) && !/^(none|n\/a|no tip)/i.test(en) ? { en, vi } : null }; };
export function vChat(id) {
  let topic = DB.chat[id] ? id : '', s = null, alive = true, busy = false, miss = 0, k = 0, ai = null, ctl = null, spk = null, tips = [], showVi = st.set.vi !== false; const mine = [];
  const log = h('div.chat', { 'aria-live': 'polite' }), panel = h('div.panel', {}); const turns = []; onLeave(() => { alive = false; ctl?.abort(); spk?.stop(); stopAll(); cancelRec(); });
  const scroll = () => { const m = document.querySelector('#main'); requestAnimationFrame(() => m.scrollTo({ top: m.scrollHeight, behavior: 'smooth' })); };
  const bubble = (who, en, v, replay) => { const b = h('div.b.' + who, {}, who === 'them' && avatar('Alex'), h('div.bb', {}, h('p', { lang: 'en' }, en), v && h('small.bvi', { hidden: !showVi }, v), replay && ibtn('volume', 'Nghe lại', replay))); log.append(b); scroll(); return b; };
  const them = async L => { for (const x of L) { if (!alive) return; bubble('them', x.en, x.vi, () => play(x.a)); await play(x.a); } };
  const sel = h('select', { 'aria-label': 'Chủ đề trò chuyện', onchange: e => go('chat', e.target.value || 'any') }, h('option', { value: '' }, 'Bất cứ chuyện gì'), DB.topics.map(t => h('option', { value: t.id, selected: t.id === topic }, t.vi)));
  const vb = btn(showVi ? 'Ẩn nghĩa' : 'Hiện nghĩa', () => { showVi = !showVi; sfx('tap'); setT(vb.lastChild, showVi ? 'Ẩn nghĩa' : 'Hiện nghĩa'); log.querySelectorAll('.bvi').forEach(x => { x.hidden = !showVi; }); }, { icon: 'eye', cls: 'hint' });
  let typing = false, micB = null; const hf = btn('Rảnh tay', () => { st.set.hands = !st.set.hands; save(); sfx('tap'); hfs(); toast(st.set.hands ? 'Alex nói xong là micro tự mở, như gọi điện.' : 'Bấm micro mỗi khi bạn muốn nói.'); }, { icon: 'phone', cls: 'hint' }), hfs = () => hf.setAttribute('aria-pressed', String(!!st.set.hands)); hfs();
  const relay = () => { if (alive && st.set.hands && !typing && panel.contains(micB) && !document.hidden) micB.press(); };
  function draw() {
    const c = START[k % START.length]; const inp = h('input', { type: 'text', lang: 'en', placeholder: 'Gõ câu trả lời bằng tiếng Anh', 'aria-label': 'Gõ câu trả lời', autocomplete: 'off', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) snd(); } }); const snd = () => { const v = inp.value.trim(); if (v && !busy) { inp.value = ''; reply(v, null); } };
    const ty = h('div.typer', { hidden: !typing }, inp, ibtn('right', 'Gửi', snd)), type = v => { typing = v; ty.hidden = !v; if (v) inp.focus({ preventScroll: true }); };
    const mic = micButton({ max: 45, silence: 2.2, before: () => { spk?.stop(); stopAll(); }, onresult: async r => { const tx = await transcribe(r.pcm); if (alive) await reply(tx, r); }, onerror: () => type(true) }); micB = mic;
    panel.replaceChildren(h('div.dp', {}, h('div.hints', {}, h('small.k', {}, 'Bí ý thì mở đầu bằng'), h('div.opt', {}, h('b', { lang: 'en' }, c[0]), h('small', {}, c[1])), h('div.icons.lb', {}, btn('Câu khác', () => { k++; sfx('tap'); draw(); }, { icon: 'swap', cls: 'mini', aria: 'Cách mở đầu khác' }), btn('Gõ chữ', () => type(ty.hidden), { icon: 'edit', cls: 'mini', aria: 'Gõ chữ' }), mine.length > 1 && btn('Kết thúc', () => { spk?.stop(); stopAll(); end(); }, { icon: 'check', cls: 'mini', aria: 'Kết thúc và xem nhận xét' }))), mic), ty);
  }
  // Một lượt của AI: chữ hiện dần, đọc từng câu ngay khi viết xong
  async function aiTurn(first) {
    ctl = new AbortController(); spk?.stop(); spk = await mouth(); if (!alive) return; const b = bubble('them', '…'), p = b.querySelector('p'); b.classList.add('wait'); let at = 0;
    try {
      const all = await think(PERSONA(st.set.name, s.t.en, (st.alex || '').slice(0, 400)), turns, { signal: ctl.signal, onText: t => { if (!alive) return; const x = split(t).say; if (!x) return; b.classList.remove('wait'); p.textContent = x; const [L, n] = cut(x + (/\n/.test(t) ? ' ' : ''), at); at = n; L.forEach(z => spk.add(z)); scroll(); } });
      if (!alive) return; const o = split(all); b.classList.remove('wait'); p.textContent = o.say || '…'; const [L, n] = cut(o.say + ' ', at); L.forEach(z => spk.add(z)); const rest = (o.say + ' ').slice(n).trim(); if (rest) spk.add(rest); turns.push({ role: 'assistant', content: o.say });
      const bb = b.querySelector('.bb'); if (o.vi) bb.append(h('small.bvi', { hidden: !showVi, lang: 'vi' }, o.vi)); bb.append(ibtn('volume', 'Nghe lại', async () => { spk?.stop(); spk = await mouth(); spk.add(o.say); }));
      if (o.tip && !first) { tips.push(o.tip); log.append(h('div.ctip', {}, icon('bulb'), h('div', {}, h('b', { lang: 'en' }, o.tip.en), o.tip.vi && h('small', { lang: 'vi' }, o.tip.vi)))); } scroll(); await spk.done(); return true;
    } catch (e) { if (!alive) return; const w = why(e); if (w === 'stop') return; b.remove(); spk?.stop(); ai = null; if (w === 'no') drop(); log.append(h('p.hint.mid', {}, w === 'limit' ? 'AI đang tới giới hạn sử dụng. Alex soạn sẵn nói tiếp với bạn nhé.' : 'Không gọi được AI lúc này. Alex soạn sẵn nói tiếp với bạn nhé.')); if (first) await them(opening(s)); else return false; return true; }
  }
  async function reply(tx, r) {
    if (busy) return; busy = true; let on = false; try {
      if (ai && !HELP.test((tx || '').toLowerCase())) {
        if (!wordsOf(tx || '').length) { sfx('miss'); await them([say('miss')]); on = true; return; } spk?.stop(); bubble('me', tx, null, r && (() => playBlob(wav(r.pcm)))); mine.push({ tx, a: analyze(tx, r ? r.pcm : new Float32Array(3200), r ? r.sec : 0), voice: !!r }); if (r) logSpeak(70, wordsOf(tx).length); k++; s.n++; draw(); turns.push({ role: 'user', content: tx }); while (turns.length > 24) turns.shift(); if (turns[0]?.role === 'assistant') turns.shift();
        const ok = await aiTurn(); on = true; if (ok !== false) return; mine.pop(); k--; s.n--; log.querySelectorAll('.b.me').forEach((x, i, a) => i === a.length - 1 && x.remove());
      }
      const a = answer(s, tx); if (a.kind === 'help') return care(); if (a.kind === 'miss') { miss++; sfx('miss'); await them(a.lines); return; } if (a.kind === 'rep') { bubble('me', tx); await them(a.lines.slice(0, 1)); if (alive && a.lines[1]) await play(a.lines[1].a, { rate: .8 }); return; }
      miss = 0; bubble('me', tx, null, r && (() => playBlob(wav(r.pcm)))); mine.push({ tx, a: analyze(tx, r ? r.pcm : new Float32Array(3200), r ? r.sec : 0), voice: !!r }); if (r) logSpeak(70, wordsOf(tx).length); sfx('ok'); k++; await new Promise(z => setTimeout(z, 350)); if (!alive) return;
      if (a.kind === 'bye') { await them(a.lines); if (alive) end(true); return; } if (!ai && s.n >= TURNS) { await them([any(DB.say.ack), any(DB.say.bye)]); if (alive) end(true); return; }
      draw(); await them(a.lines); on = true;
    } finally { busy = false; if (on) relay(); }
  }
  function care() { alive && panel.replaceChildren(h('div.card.fin', {}, h('h3', {}, 'Nghe như bạn đang rất khó khăn'), h('p', {}, 'Mình chỉ là một bài tập nói, không giúp được chuyện này. Nếu bạn đang nghĩ tới việc làm hại bản thân, hãy gọi ngay cho một người bạn tin, hoặc số cấp cứu nơi bạn ở. Ở Việt Nam là 115.'), h('div.rowb', {}, h('a.btn.prim', { href: 'tel:115' }, 'Gọi 115'), btn('Về trang Hội thoại', () => go('talk'))))); scroll(); }
  function end() {
    if (!alive || !mine.length) return go('talk'); const v = mine.filter(x => x.voice), n = mine.reduce((a, x) => a + x.a.n, 0), sec = v.reduce((a, x) => a + x.a.sec, 0), vn = v.reduce((a, x) => a + x.a.n, 0), wpm = sec > 3 ? Math.round(vn / sec * 60) : 0, text = mine.map(x => x.tx).join(' '), uq = f => [...new Map(mine.flatMap(x => x.a[f]).map(g => [g.fix || g.better, g])).values()], gram = uq('gram'), sty = uq('sty'), avg = Math.round(n / mine.length * 10) / 10;
    finish('c:' + s.topic, Math.min(100, n)); if (wpm && vn >= 25) { st.free.push({ t: Date.now(), q: 'Alex: ' + s.t.en, wpm, n: vn, uniq: new Set(wordsOf(text)).size, pauses: v.reduce((a, x) => a + x.a.pauses, 0), text: text.slice(0, 900) }); if (st.free.length > 60) st.free.shift(); } save(); sfx('done');
    if (tips.length) gram.splice(0, gram.length, ...[...new Map(tips.map(t => [t.en, { fix: t.en, why: t.vi }])).values()].slice(-8)); if (n > 15) st.alex = mine.map(x => x.tx).join(' ').slice(-400); save();
    const S = (b, l) => h('div.stat', {}, h('b', {}, b), h('small', {}, l));
    panel.replaceChildren(h('div.card.fin', {}, ring(Math.min(1, mine.length / TURNS), String(mine.length), 96), h('h3', {}, 'Bạn đã trò chuyện không cần kịch bản!'), h('p', {}, avg < 7 ? 'Câu của bạn còn ngắn. Lần sau thử thêm "because…" hoặc một ví dụ nhé.' : 'Bạn trả lời đủ dài để người ta muốn nghe tiếp.'), h('div.stats', {}, S(n, 'từ đã nói'), S(String(avg).replace('.', dot()), 'từ mỗi lượt'), wpm ? S(wpm, 'từ mỗi phút') : null), wpm ? h('p', {}, paceNote(wpm)) : null,
      gram.length ? group('Nên sửa', gram.map(g => h('div.row', {}, tile('edit', 'orange'), h('div.rt', {}, h('b', {}, g.fix), h('small', {}, g.why))))) : null, sty.length ? group('Nói kiểu Mỹ hơn', sty.map(g => h('div.row', {}, tile('spark', 'purple'), h('div.rt', {}, h('b', { lang: 'en' }, g.better), h('small', {}, `Thay cho "${g.you}". ${g.when}.`))))) : null,
      !gram.length && !sty.length ? h('p.hint', {}, 'App không thấy lỗi quen thuộc nào. App chỉ dò các lỗi phổ biến của người Việt, nên vẫn có thể còn lỗi khác.') : null, h('div.rowb', {}, btn('Nói chuyện khác', () => go('chat', 'any', true), { icon: 'shuffle' }), btn('Nói tiếp chủ đề này', () => go('chat', s.topic, true), { cls: 'prim', icon: 'repeat' })))); scroll();
  }
  async function begin() { start.remove(); s = newChat(topic || any(DB.topics).id); preload([s.c.q[0], DB.say.ack[0].a]); draw(); busy = true; try { ai = await eng; if (!alive) return; if (ai) { turns.push({ role: 'user', content: '(The call just connected. Say hi like a friend picking up the phone, and start the topic.)' }); await aiTurn(true); } else await them(opening(s)); } finally { busy = false; } relay(); }
  const stt = h('p', {}, 'Đang xem máy này có AI không…'), eng = engine(); eng.then(e => setT(stt, e ? e.kind === 'claude' ? 'Alex đang dùng Claude: hiểu trọn câu bạn nói, trả lời như người thật. Tính vào gói Claude bạn đang có.' : 'Alex đang dùng AI có sẵn trong Chrome: hiểu câu bạn nói, miễn phí, chạy ngay trên máy.' : 'Alex hỏi, bạn trả lời gì cũng được. Alex nghe vài từ khóa rồi hỏi tiếp, nên đôi lúc sẽ hỏi hơi lệch. Chạy được cả khi không có mạng.'));
  const call = () => promptSheet('Gọi điện với AI', PERSONA(st.set.name, topic ? DB.topics.find(t => t.id === topic).en : 'anything about daily life').replace(/After your reply, add these lines[\s\S]*$/, 'When I make a clear mistake, answer naturally first, then tell me the better way to say it in one short sentence. Start by saying hi.'), h('p.hint', {}, 'Dán xong, bật chế độ giọng nói của app đó. Đây là cách giống nói với người thật nhất trên iPhone. Bản miễn phí của họ có giới hạn mỗi ngày.'));
  const start = h('div.card.intro', {}, avatar('Alex', true), h('h3', {}, 'Alex, người bạn ở Chicago'), stt, h('label.pickt', {}, h('span', {}, 'Nói về'), sel), h('p.hint', {}, 'Bạn hỏi lại được: "How about you?", "Can you say that again?", "Let\'s talk about food."'), h('div.rowb.mid', {}, btn('Bắt đầu nói chuyện', begin, { icon: 'play', cls: 'prim' }), btn('Gọi điện với AI', call, { icon: 'phone' })), neuralAsk());
  return page('Trò chuyện với Alex', { sub: 'Nói chuyện tự do, không kịch bản', back: 'talk', tools: [hf, vb], cls: 'dialog' }, speechBanner(), log, start, panel);
}
