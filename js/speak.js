import { h, icon, btn, ibtn, ring, toast, sfx, sheet, setT, tr } from './ui.js';
import { st, save, logSpeak, logSound, srsAdd } from './store.js';
import { play, playBlob, say, record, stopRec, cancelRec, micError, wav, CLIPS, clipPCM, pitch } from './audio.js';
import { scoreSpeech, speechState, onSpeech, warm, callWarm } from './speech.js';
import { IPA } from './score.js';
import { TIP, clipOf } from './data.js';
import { dimBars, soundBox, byShown } from './assess.js';
import { wordSheet, strip } from './v-word.js';
import { dims } from './media.js';
import { read } from './tts.js';
import { stressOf } from './stress.js';
import { lang } from './i18n.js';

export const grade = s => s >= 90 ? ['Rất tự nhiên!', 'good'] : s >= 75 ? ['Tốt lắm, gần chuẩn rồi.', 'good'] : s >= 55 ? ['Khá ổn, luyện thêm chỗ tô màu.', 'mid'] : ['Nghe mẫu rồi thử lại nhé.', 'low'];
// Điểm = trung bình điểm từng từ. Đúng cả từ lẫn âm: 1. Từ đúng nhưng lệch một âm: 0,6. Máy nghe ra từ khác: 0,45. Không nghe thấy: 0.
export function wordScore(w) { if (w.hit >= .99) return w.ok === false ? .6 : 1; if (w.hit > 0) return .6; if (w.unk || w.ok == null) return 0; return w.ok ? .45 : .2; }
// Trọng âm: so với bản đọc mẫu, chỉ báo khi lệch rõ
const refs = new Map();
async function stressBox(key, text, ws, pcm, toks) { const ip = (CLIPS[key]?.[4] || '').split(/\s+/), sh = toks.map(t => norm(t).length); if (ip.length !== sh.length) return null; const by = sh.flatMap((n, i) => n === 1 ? [ip[i]] : Array(n).fill(null)); const ref = await clipPCM(key); let r = refs.get(key); if (!r) { r = await callWarm('segs', { pcm: ref, text }); if (!r) return null; refs.set(key, r); if (refs.size > 80) refs.delete(refs.keys().next().value); } const L = stressOf(ws, pcm, r, ref, by); if (!L.length) return null; const bad = L.filter(x => x.at >= 0).slice(0, 3); const nth = n => lang() === 'en' ? ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][n] : n ? String(n + 1) : 'đầu';
  return bad.length ? h('ul.stx', {}, bad.map(x => h('li', {}, h('span.syl', { 'aria-hidden': 'true' }, Array.from({ length: x.n }, (_, i) => h(i === x.s ? 'i.s' : i === x.at ? 'i.x' : 'i'))), h('b', { lang: 'en' }, x.w), h('span', {}, `Nên nhấn âm tiết ${nth(x.s)}. Máy nghe bạn nhấn âm tiết ${nth(x.at)}.`)))) : L.length > 0 && h('p.stok', {}, icon('check'), h('span', {}, 'Trọng âm từ: không thấy chỗ lệch.'));
}
export const total = ws => ws.length ? Math.round(ws.reduce((a, w) => a + wordScore(w), 0) / ws.length * 100) : 0;
const cls = w => { const s = wordScore(w); return s >= .99 ? 'g' : s >= .45 ? 'y' : 'r'; };

// Tách câu hiển thị thành các từ, để tô màu theo kết quả chấm
export function tokens(text) { return text.split(/(\s+)/).map(t => /\S/.test(t) ? { t, w: /[a-z0-9]/i.test(t) } : { t, w: false }); }

export function micButton(o) { // nút micro lớn dùng chung; o: {onresult(rec), max, auto, silence, before}
  let on = false, busy = false; const lv = h('i.lv'), b = h('button.mic', { type: 'button', 'aria-label': 'Bấm để nói', onclick: go }, lv, icon('mic')), cap = h('small.miccap.idle', { 'aria-live': 'polite' }, 'Bấm để nói'); new MutationObserver(() => cap.classList.toggle('idle', [tr('Bấm để nói'), tr('Nói lại')].includes(cap.textContent))).observe(cap, { childList: true });
  const w = h('div.micw', {}, b, cap);
  async function go() {
    if (busy) return; if (on) { stopRec(); return; }
    on = true; b.classList.add('on'); b.setAttribute('aria-label', tr('Bấm để dừng')); setT(cap, 'Đang mở micro…'); sfx('rec'); let r; warm().catch(() => { });
    try { await o.before?.(); r = await record({ max: o.max || 14, auto: o.auto ?? st.set.auto, silence: o.silence || 1.3, onStart: () => { setT(cap, (o.auto ?? st.set.auto) ? 'Đang nghe… ngưng nói là tự dừng' : 'Đang nghe… bấm để dừng'); o.onstart?.(); }, onLevel: (v, s) => { lv.style.transform = `scale(${1 + v * .55})`; o.onlevel?.(v, s); } }); }
    catch (e) { end(); setT(cap, micError(e)); cap.classList.add('err'); sfx('miss'); o.onerror?.(e); return; }
    end(); if (!r) { setT(cap, 'Bấm để nói'); return; }
    if (r.spoke < .12) { setT(cap, 'Mình chưa nghe thấy tiếng. Nói to hơn chút nhé.'); sfx('miss'); o.onsilent?.(); return; }
    sfx('stop'); busy = true; b.classList.add('busy'); setT(cap, speechState() === 'ready' ? 'Đang chấm…' : 'Đang chuẩn bị bộ nghe, lần đầu hơi lâu…');
    try { await o.onresult(r); setT(cap, 'Nói lại'); } catch (e) { setT(cap, 'Bộ nghe chưa sẵn sàng. Kiểm tra mạng ở lần mở đầu tiên rồi thử lại.'); cap.classList.add('err'); } finally { busy = false; b.classList.remove('busy'); }
  }
  function end() { on = false; b.classList.remove('on'); b.setAttribute('aria-label', tr('Bấm để nói')); lv.style.transform = ''; cap.classList.remove('err'); }
  w.press = go; w.caption = t => { setT(cap, t); }; return w;
}

// Nút chuyển câu: "3 trên 8"
export const stepper = (i, n, prev, next) => h('div.cap.step', {}, ibtn('left', 'Câu trước', prev), h('b', {}, `${i + 1} trên ${n}`), ibtn('right', 'Câu sau', next));
export function issueList(ws, onFix) {
  const seen = new Set(), out = [];
  for (const w of ws) {
    if (w.ok === false && w.err) {
      const e = w.err, first = e.want.split(' ')[0], tip = TIP[first]; const k = w.w + e.want; if (seen.has(k)) continue; seen.add(k);
      const want = e.want.split(' ').map(x => IPA[x] || x).join(''), got = e.got ? IPA[e.got] : '';
      out.push(h('li', {}, h('b', {}, w.w), h('span', {}, e.drop ? `Thiếu âm cuối /${want}/. ` : `Nghe giống /${got}/ hơn /${want}/. `, tip?.[1]), tip && onFix && btn('Luyện âm', () => onFix(tip[0]), { cls: 'mini' })));
    } else if (w.hit < .5 && !seen.has(w.w)) { seen.add(w.w); out.push(h('li', {}, h('b', {}, w.w), h('span', {}, 'Máy chưa nghe ra từ này. Đọc chậm và rõ hơn.'))); }
  }
  return out.length ? h('ul.issues', {}, out.slice(0, 5)) : null;
}
export function logWords(ws) { for (const w of ws) { if (!w.ph || w.hit < .5) continue; const bad = w.err?.want?.split(' ') || []; for (const p of new Set(w.ph)) if (TIP[p]) logSound(p, !bad.includes(p)); } }

export function chart(a, b) { // so sánh ngữ điệu: nét liền là mẫu, nét đứt là bạn
  const W = 320, H = 92, line = p => { const v = p.filter(Boolean); if (v.length < 4) return null; const m = v.sort((x, y) => x - y)[v.length >> 1]; let s = 0, e = p.length - 1; while (!p[s]) s++; while (!p[e]) e--; let d = '', pen = false; for (let i = s; i <= e; i++) { if (!p[i]) { pen = false; continue; } const x = 8 + (i - s) / Math.max(1, e - s) * (W - 16), y = H / 2 - Math.max(-9, Math.min(9, 12 * Math.log2(p[i] / m))) / 9 * (H / 2 - 8); d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true; } return d; };
  const A = line([...a]), B = line([...b]); if (!A || !B) return null; const w = h('figure.pitch', { role: 'img', 'aria-label': 'Biểu đồ ngữ điệu của câu mẫu và của bạn' });
  w.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${A}" class="pa"/><path d="${B}" class="pb"/></svg>`; w.append(h('figcaption', {}, h('span.ka', {}, 'Mẫu'), h('span.kme', {}, 'Bạn'), h('em', {}, 'Lên xuống giọng'))); return w;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Thẻ luyện nói đầy đủ. p: {id,en,vi,note,old,ipa, f/m/a}, o: {focus, onscore, onFix, hideEn, autoplay}
export function speakCard(p, o = {}) {
  const key = clipOf(p, st.set.voice), clip = key && CLIPS[key]; let mb = null, scored = null; let showEn = !o.hideEn, last = null, mine = null, rate = 1, showIpa = st.set.ipa;
  const toks = tokens(p.en), spans = []; const en = h('p.en', { lang: 'en' }, toks.map(t => { if (!t.w) return t.t; const n = spans.length, s = h('span.w.tapw', { onclick: () => { if (!showEn) return; const x = scored && byShown(p.en, scored)[n]; wordSheet(strip(t.t), { en: p.en, vi: p.vi }, { extra: x && soundBox(x, mine) }); } }, t.t); spans.push(s); return s; }));
  const ipa = h('p.ipa', { hidden: !showIpa }, clip?.[4] ? '/' + clip[4] + '/' : ''); const vi = h('p.vi', {}, p.vi); const res = h('div.res', { 'aria-live': 'polite' });
  if (!showEn) { en.classList.add('hide'); ipa.hidden = true; }
  const reveal = () => { showEn = true; en.classList.remove('hide'); ipa.hidden = !showIpa; };
  const wt = clip?.[5]; const hi = t => spans.forEach((s, i) => s.classList.toggle('now', t >= 0 && !!wt && t >= wt[i] && (i + 1 >= wt.length || t < wt[i + 1])));
  const pl = async r => { cancelRec(); const ok = key ? await play(key, { rate: r, onTime: hi }) : await read(p.en, { rate: r }); if (ok === null) toast(key ? 'Chưa tải được giọng đọc. Kiểm tra mạng rồi thử lại.' : 'Máy này chưa có giọng đọc tiếng Anh.'); return ok; };
  const saved = () => st.saved.includes(p.id); const star = ibtn('star', saved() ? 'Bỏ lưu' : 'Lưu câu', () => { if (saved()) st.saved.splice(st.saved.indexOf(p.id), 1); else { st.saved.push(p.id); srsAdd(p.id); toast('Đã lưu, câu này sẽ vào phần Ôn tập.'); } sfx('tap'); star.classList.toggle('act', saved()); star.setAttribute('aria-label', tr(saved() ? 'Bỏ lưu' : 'Lưu câu')); save(); }, saved() ? 'act' : '');
  const mic = micButton({ max: clamp(p.en.split(' ').length * 1.1 + 4, 6, 20), silence: 1.1, onstart: () => { scored = null; res.replaceChildren(); spans.forEach(s => s.className = 'w tapw'); if (mb) mb.disabled = true; }, onresult: async r => {
    const s = await scoreSpeech(r.pcm, p.en, o.focus); mine = r.pcm;
    if (!s.heard && s.cover < .3 || s.cover < .15 && s.words.length > 2) { sfx('miss'); res.replaceChildren(h('p.warn', {}, s.heard ? `Máy nghe thành "${s.heard.replace(/[.\s]+$/, '')}". Bạn thử đọc đúng câu trên nhé.` : 'Mình nghe chưa ra câu nào. Lại gần micro và thử lại nhé.')); return; }
    reveal(); const sc = total(s.words); last = sc; scored = s.words; // tô màu: một từ hiển thị có thể gồm nhiều từ chuẩn hóa
    paint(spans, toks.filter(t => t.w).map(t => t.t), s.words); logSpeak(sc, s.words.length); logWords(s.words); if (p.id) srsAdd(p.id);
    const [g, c] = grade(sc); sfx(sc >= 75 ? 'good' : sc >= 55 ? 'ok' : 'miss');
    const box = h('div.scorebox', {}, ring(sc / 100, String(sc), o.big ? 92 : 72, c === 'good' ? 'var(--green)' : c === 'mid' ? 'var(--orange)' : 'var(--red)'), h('div', {}, h('b.gr', {}, g), h('small', {}, `Máy nghe: "${s.heard || '…'}"`), h('div.rowb', {}, !o.big && btn('Giọng bạn', () => playBlob(wav(mine)), { icon: 'ear', cls: 'mini' }), key && btn('So ngữ điệu', async e => { const b = e.currentTarget; b.disabled = true; const a = await clipPCM(key).catch(() => null); const f = a && chart(pitch(a), pitch(mine)); if (f) b.closest('.res').append(f); else toast('Câu quá ngắn để vẽ ngữ điệu.'); }, { icon: 'lips', cls: 'mini' }))));
    res.replaceChildren(box); if (mb) mb.disabled = false; const iss = issueList(s.words, o.onFix); if (o.big && key) clipPCM(key).then(ref => { if (scored === s.words && box.isConnected) box.after(dimBars(dims(s.words, { pcm: ref, dur: ref.length / 16000 - .2 }, mine, sc))); }).catch(() => { }); if (iss) res.append(iss); if (key && s.aligned) stressBox(key, p.en, s.words, r.pcm, toks.filter(t => t.w).map(t => t.t)).then(b => { if (b && scored === s.words && box.isConnected) res.append(b); }).catch(() => { }); o.onscore?.(sc, s);
  } });
  const ipaT = () => { showIpa = !showIpa; ipa.hidden = !showIpa || !showEn; }; const top = h('div.sptop', {}, h('div.sptxt', {}, en, ipa, vi), o.big && star), note = (p.note || p.old) && !o.plain && h('div.note', {}, p.old && p.old !== p.en && h('p', {}, h('s', { lang: 'en' }, p.old)), p.note && h('p', {}, icon('bulb'), p.note));
  const act = (ic, t, fn, dis) => h('button', { type: 'button', onclick: fn, disabled: dis }, icon(ic), h('span', {}, t));
  const el = o.big ? h('div.speak.big', {}, h('div.card.sent', {}, top, note), res, h('div.acts', {}, act('volume', 'Mẫu', () => pl(st.set.rate)), act('turtle', 'Chậm', () => pl(st.set.slow)), mb = act('ear', 'Giọng bạn', () => playBlob(wav(mine)), true), clip?.[4] && act('quote', 'Phiên âm', ipaT)), mic)
    : h('div.speak', {}, top, note, h('div.ctrl', {}, mic, h('div.icons', {}, ibtn('volume', 'Nghe mẫu', () => pl(st.set.rate)), ibtn('turtle', 'Nghe chậm', () => pl(st.set.slow)), clip?.[4] && ibtn('quote', 'Hiện phiên âm', ipaT), o.hideEn && ibtn('eye', 'Xem câu tiếng Anh', reveal), star)), res);
  el.play = () => pl(st.set.rate); el.reveal = reveal; el.score = () => last; if (o.autoplay) setTimeout(() => el.isConnected && el.play(), 350); return el;
}
// ghép kết quả từng từ chuẩn hóa vào chữ hiển thị
export function paint(spans, shown, ws) {
  const N = s => s.toLowerCase().replace(/[^a-z0-9']/g, ''); let k = 0; const need = shown.map(s => Math.max(1, countNorm(s))); spans.forEach((sp, i) => { const part = ws.slice(k, k + need[i]); k += need[i]; if (!part.length) return; const worst = part.reduce((a, b) => wordScore(a) <= wordScore(b) ? a : b); sp.className = 'w tapw ' + cls(worst); });
}
import { norm } from './score.js';
const countNorm = s => norm(s).length;
export function speechBanner() { const b = h('div.banner', { hidden: true }); const u = s => { b.hidden = s === 'ready' || s === 'off'; b.replaceChildren(icon(s === 'error' ? 'warning' : 'cpu'), h('span', {}, s === 'error' ? 'Bộ nghe chưa tải được. Mở app lúc có mạng rồi thử lại.' : 'Đang nạp bộ nghe, chỉ lâu ở lần đầu…')); }; u(speechState()); const off = onSpeech(s => { if (!b.isConnected && s === 'ready') { off(); return; } u(s); }); return b; }
