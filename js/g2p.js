// Chữ sang âm (tiếng Anh Mỹ) cho giọng tự nhiên và phần tra từ. Bản viết gọn theo quy tắc của Misaki (Apache 2.0).
import { num2w } from './score.js';
let T = '', IX = null; // dict.bin: mỗi dòng "từ\tphiên âm\tnghĩa", đã sắp thứ tự
export const loaded = () => !!T;
export async function loadDict(url) {
  if (T) return; const r = await fetch(url); if (!r.ok) throw new Error('dict'); const buf = await r.arrayBuffer(), u = new Uint8Array(buf);
  T = u[0] === 31 && u[1] === 139 ? await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(buf);
  IX = []; for (let p = 0; p < T.length;) { IX.push(p); const q = T.indexOf('\n', p); if (q < 0) break; p = q + 1; }
}
export function raw(w) { // tìm nhị phân
  let a = 0, b = IX ? IX.length - 1 : -1; while (a <= b) { const m = (a + b) >> 1, p = IX[m], t = T.indexOf('\t', p), k = T.slice(p, t); if (k === w) { const e = T.indexOf('\n', p); const [, i, s] = T.slice(p, e < 0 ? T.length : e).split('\t'); return { w, ipa: i, s }; } k < w ? a = m + 1 : b = m - 1; } return null;
}
export function prefix(q, n = 12) { // gợi ý khi gõ
  let a = 0, b = IX ? IX.length : 0; while (a < b) { const m = (a + b) >> 1, k = T.slice(IX[m], T.indexOf('\t', IX[m])); k < q ? a = m + 1 : b = m; } const out = []; for (; a < IX.length && out.length < n; a++) { const k = T.slice(IX[a], T.indexOf('\t', IX[a])); if (!k.startsWith(q)) break; const e = T.indexOf('\n', IX[a]); if (T[(e < 0 ? T.length : e) - 1] !== '\t') out.push(k); } return out;
}
const VOW = new Set('AIOQWYaiuæɑɒɔəɛɜɪʊʌᵻɐ'), TAU = new Set('AIOWYiuæɑəɛɪɹʊʌ');
const sS = s => 'ptkfθ'.includes(s.at(-1)) ? s + 's' : 'szʃʒʧʤ'.includes(s.at(-1)) ? s + 'ᵻz' : s + 'z';
const sD = s => 'pkfθʃsʧ'.includes(s.at(-1)) ? s + 't' : s.at(-1) === 'd' ? s + 'ᵻd' : s.at(-1) !== 't' ? s + 'd' : TAU.has(s.at(-2)) ? s.slice(0, -1) + 'ɾᵻd' : s + 'ᵻd';
const sG = s => s.at(-1) === 't' && TAU.has(s.at(-2)) ? s.slice(0, -1) + 'ɾɪŋ' : s + 'ɪŋ';
const LET = { a: 'ˈA', b: 'bˈi', c: 'sˈi', d: 'dˈi', e: 'ˈi', f: 'ˈɛf', g: 'ʤˈi', h: 'ˈAʧ', i: 'ˈI', j: 'ʤˈA', k: 'kˈA', l: 'ˈɛl', m: 'ˈɛm', n: 'ˈɛn', o: 'ˈO', p: 'pˈi', q: 'kjˈu', r: 'ˈɑɹ', s: 'ˈɛs', t: 'tˈi', u: 'jˈu', v: 'vˈi', w: 'dˈʌbᵊlju', x: 'ˈɛks', y: 'wˈI', z: 'zˈi' };
// đoán cách đọc cho từ lạ, tên riêng: quy tắc chữ cái đơn giản
const LTS = [['tion', 'ʃən'], ['sion', 'ʒən'], ['ough', 'O'], ['augh', 'ɔ'], ['igh', 'I'], ['tch', 'ʧ'], ['sch', 'sk'], ['nh', 'n'], ['ng', 'ŋ'], ['ch', 'ʧ'], ['sh', 'ʃ'], ['th', 'θ'], ['ph', 'f'], ['wh', 'w'], ['ck', 'k'], ['qu', 'kw'], ['kn', 'n'], ['wr', 'ɹ'], ['ee', 'i'], ['ea', 'i'], ['oo', 'u'], ['ou', 'W'], ['ow', 'O'], ['oa', 'O'], ['oy', 'Y'], ['oi', 'Y'], ['ai', 'A'], ['ay', 'A'], ['ei', 'A'], ['ey', 'i'], ['ie', 'i'], ['au', 'ɔ'], ['aw', 'ɔ'], ['ew', 'u'], ['ue', 'u'], ['er', 'əɹ'], ['ir', 'ɜɹ'], ['ur', 'ɜɹ'], ['ar', 'ɑɹ'], ['or', 'ɔɹ'], ['ce', 'sɛ'], ['ci', 'sɪ'], ['cy', 'si'], ['ge', 'ʤɛ'], ['x', 'ks'], ['a', 'æ'], ['b', 'b'], ['c', 'k'], ['d', 'd'], ['e', 'ɛ'], ['f', 'f'], ['g', 'ɡ'], ['h', 'h'], ['i', 'ɪ'], ['j', 'ʤ'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'], ['o', 'O'], ['p', 'p'], ['q', 'k'], ['r', 'ɹ'], ['s', 's'], ['t', 't'], ['u', 'ʌ'], ['v', 'v'], ['w', 'w'], ['y', 'i'], ['z', 'z']];
function guess(w) {
  let o = '', s = w.replace(/(.)\1/g, '$1'); const longE = /^[^aeiou]*[aeiou][^aeiou]e$/.test(s); if (/[^aeiou]e$/.test(s) && s.length > 3) s = s.slice(0, -1);
  for (let i = 0; i < s.length;) { const r = LTS.find(([k]) => s.startsWith(k, i)); if (!r) { i++; continue; } let p = r[1]; if (longE && /^[aeiou]$/.test(r[0])) p = { a: 'A', e: 'i', i: 'I', o: 'O', u: 'u' }[r[0]]; if (r[0] === 'a' && i === s.length - 1) p = 'ə'; o += p; i += r[0].length; }
  const k = [...o].findIndex(c => VOW.has(c)); return k < 0 ? [...w].map(c => LET[c] || '').join('') : o.slice(0, k) + 'ˈ' + o.slice(k);
}
export function ipa1(w) { // một từ thường, trả về ký hiệu Misaki
  w = w.toLowerCase(); const g = k => raw(k)?.ipa || ''; let x = g(w); if (x) return x;
  if (w.endsWith("'s")) { x = ipa1(w.slice(0, -2)); return x && sS(x); } if (w.endsWith("'")) return ipa1(w.slice(0, -1)); if (w.endsWith("in'")) return ipa1(w.slice(0, -1) + 'g').replace(/ŋ$/, 'n');
  const m = w.match(/^(.+)('ll|'d|'ve|'re|n't)$/); if (m) return ipa1(m[1]) + { "'ll": 'ᵊl', "'d": 'd', "'ve": 'v', "'re": 'ɹ', "n't": 'ᵊnt' }[m[2]];
  if (/s$/.test(w) && !/ss$/.test(w)) { x = g(w.slice(0, -1)) || (/ies$/.test(w) && g(w.slice(0, -3) + 'y')) || (/es$/.test(w) && g(w.slice(0, -2))); if (x) return sS(x); }
  if (/ed$/.test(w)) { x = g(w.slice(0, -1)) || g(w.slice(0, -2)) || (/ied$/.test(w) && g(w.slice(0, -3) + 'y')) || (/(.)\1ed$/.test(w) && g(w.slice(0, -3))); if (x) return sD(x); }
  if (/ing$/.test(w)) { x = g(w.slice(0, -3)) || g(w.slice(0, -3) + 'e') || (/(.)\1ing$/.test(w) && g(w.slice(0, -4))); if (x) return sG(x); }
  if (/ly$/.test(w)) { x = g(w.slice(0, -2)); if (x) return x + 'li'; }
  for (let i = 3; i <= w.length - 3; i++) { const a = g(w.slice(0, i)), b = g(w.slice(i)); if (a && b && w.length > 7) return a + b.replace('ˈ', 'ˌ'); }
  return /^[^aeiouy]{2,5}$/.test(w) ? [...w].map(c => LET[c] || '').join('') : guess(w);
}
const WEAK = { a: 'ɐ', an: 'ɐn', am: 'æm', i: 'ˌI' };
const ABB = { 'mr.': 'mister', 'mrs.': 'missus', 'ms.': 'miz', 'dr.': 'doctor', 'st.': 'street', 'vs.': 'versus', 'etc.': 'et cetera', 'e.g.': 'for example', 'i.e.': 'that is', '&': 'and', '%': 'percent', '+': 'plus', '@': 'at', '=': 'equals' };
export function expand(t) { // số, tiền, giờ, viết tắt thành chữ
  return t.replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').replace(/\b(mr|mrs|ms|dr|st|vs|etc)\.(?=\s|$)/gi, m => ABB[m.toLowerCase()]).replace(/\b(e\.g\.|i\.e\.)/gi, m => ABB[m.toLowerCase()])
    .replace(/\$(\d[\d,]*)(?:\.(\d\d))?/g, (_, a, b) => { const n = +a.replace(/,/g, ''); return `${num2w(n)} dollar${n === 1 ? '' : 's'}` + (+b ? ` and ${num2w(+b)} cent${+b === 1 ? '' : 's'}` : ''); })
    .replace(/\b(\d{1,2}):(\d\d)\b/g, (_, a, b) => num2w(+a) + (+b ? ' ' + (+b < 10 ? 'oh ' : '') + num2w(+b) : " o'clock"))
    .replace(/\b(1[1-9]|20)(\d\d)\b(?!,)/g, (m, a, b) => a === '20' && +b < 10 ? num2w(+m) : num2w(+a) + ' ' + (+b ? (+b < 10 ? 'oh ' : '') + num2w(+b) : 'hundred'))
    .replace(/(\d+)(st|nd|rd|th)\b/g, (_, n) => ord(+n)).replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d+)\.(\d+)/g, (_, a, b) => num2w(+a) + ' point ' + [...b].map(d => num2w(+d)).join(' ')).replace(/\d+/g, m => m.length > 6 ? [...m].map(d => num2w(+d)).join(' ') : num2w(+m)).replace(/[&%+@=]/g, m => ' ' + ABB[m] + ' ');
}
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const ord = n => num2w(n).replace(/\w+$/, w => ORD[w] || (w.endsWith('y') ? w.slice(0, -1) + 'ieth' : w + 'th'));
export function phonemes(text) { // cả câu
  const tk = expand(text).replace(/\s+/g, ' ').match(/[A-Za-z]+(?:'[A-Za-z]+)*'?|[.,!?;:…—"()-]| /g) || []; let out = ''; const P = [];
  tk.forEach((t, i) => { if (!/[a-z]/i.test(t)) { P.push(null); return; } const l = t.toLowerCase(); P.push(l in WEAK ? WEAK[l] : l === 'the' || l === 'to' || l === 'used' ? l : t.length > 1 && t === t.toUpperCase() && !raw(l)?.s ? [...l].map(c => LET[c] || '').join('') : ipa1(l)); });
  tk.forEach((t, i) => {
    let p = P[i]; if (p == null) { out += t === '-' || t === '(' || t === ')' ? (t === '-' && tk[i - 1] !== ' ' ? '' : ',') : t === '"' ? '' : t; return; }
    let nx = null; for (let j = i + 1; j < tk.length && nx == null; j++) if (P[j] != null) nx = P[j] === 'the' ? 'ð' : P[j] === 'to' ? 't' : P[j]; else if (/[.,!?;:]/.test(tk[j])) break; const v = nx ? VOW.has([...nx].find(c => !'ˈˌ'.includes(c))) : null;
    if (p === 'the') p = v ? 'ði' : 'ðə'; else if (p === 'to') p = v == null ? 'tu' : v ? 'tʊ' : 'tə'; else if (p === 'used') p = nx && P.slice(i + 1).find(x => x != null) === 'to' ? 'jˈust' : 'jˈuzd'; else if (p === 'ɐ' && v == null) p = 'ˈA'; out += p;
  }); return out.replace(/ +([.,!?;:])/g, '$1').replace(/,{2,}/g, ',').trim();
}
// ký hiệu Misaki sang IPA quen thuộc để hiển thị
export const toIPA = s => s.replace(/[AIOWYʤʧᵊᵻɾT]/g, c => ({ A: 'eɪ', I: 'aɪ', O: 'oʊ', W: 'aʊ', Y: 'ɔɪ', 'ʤ': 'dʒ', 'ʧ': 'tʃ', 'ᵊ': 'ə', 'ᵻ': 'ɪ', 'ɾ': 't', T: 't' })[c]).replace(/ɜɹ/g, 'ɝ').replace(/əɹ/g, 'ɚ').replace(/ɡ/g, 'g').replace(/ɹ/g, 'r').replace(/(^| )([^aæɑɒɔəɛɜɪʊʌiueoɝɚˈˌ ]+)([ˈˌ])/g, '$1$3$2').replace(/(tʃ|dʒ|[bdfghjklmnprstvwzðʃʒθ])([ˈˌ])/g, '$2$1');
// đưa từ đã chia về dạng gốc để tra nghĩa
const IRR = {}; 'am is are was were been being:be|has had having:have|does did done doing:do|went gone:go|said:say|made:make|took taken:take|came:come|saw seen:see|knew known:know|got gotten:get|gave given:give|found:find|thought:think|told:tell|became:become|left:leave|felt:feel|brought:bring|began begun:begin|kept:keep|held:hold|wrote written:write|stood:stand|heard:hear|meant:mean|met:meet|ran:run|paid:pay|sat:sit|spoke spoken:speak|led:lead|grew grown:grow|lost:lose|fell fallen:fall|sent:send|built:build|understood:understand|drew drawn:draw|broke broken:break|spent:spend|rose risen:rise|drove driven:drive|bought:buy|wore worn:wear|chose chosen:choose|ate eaten:eat|slept:sleep|won:win|taught:teach|caught:catch|fought:fight|threw thrown:throw|forgot forgotten:forget|sold:sell|flew flown:fly|drank drunk:drink|sang sung:sing|swam swum:swim|rode ridden:ride|woke woken:wake|stole stolen:steal|hid hidden:hide|shook shaken:shake|bit bitten:bite|blew blown:blow|froze frozen:freeze|hung:hang|stuck:stick|struck:strike|swore sworn:swear|tore torn:tear|lent:lend|bent:bend|dealt:deal|dug:dig|fed:feed|fled:flee|laid:lay|lit:light|shot:shoot|shone:shine|sought:seek|swept:sweep|wept:weep|wound:wind|children:child|men:man|women:woman|people:person|feet:foot|teeth:tooth|mice:mouse|better best:good|worse worst:bad|more most:much|less least:little|further farther:far|knives:knife|lives:life|wives:wife|leaves:leaf|halves:half|shelves:shelf|me my mine:I|him his:he|her hers:she|us our ours:we|them their theirs:they'.split('|').forEach(x => { const [a, b] = x.split(':'); a.split(' ').forEach(w => IRR[w] = b); });
export function lemmas(w) {
  w = w.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z]+|[^a-z]+$/g, ''); const o = [w], a = x => { if (x && x.length > 1 && !o.includes(x)) o.push(x); }; if (IRR[w]) a(IRR[w].toLowerCase());
  a(w.replace(/('s|s'|'ll|'d|'ve|'re|'m)$/, '')); if (/n't$/.test(w)) a({ "can't": 'can', "won't": 'will', "shan't": 'shall' }[w] || w.slice(0, -3));
  if (/ies$/.test(w)) a(w.slice(0, -3) + 'y'); if (/s$/.test(w) && !/(ss|us|is)$/.test(w)) { a(w.slice(0, -1)); if (/es$/.test(w)) a(w.slice(0, -2)); }
  for (const e of ['ed', 'ing', 'er', 'est']) if (w.endsWith(e) && w.length > e.length + 2) { const b = w.slice(0, -e.length); if (/(.)\1$/.test(b) && !/(ll|ss|zz|ff)$/.test(b)) a(b.slice(0, -1)); a(b + 'e'); a(b); if (/i$/.test(b)) a(b.slice(0, -1) + 'y'); if (/(ll|ss|zz|ff)$/.test(b)) a(b.slice(0, -1)); }
  if (/ly$/.test(w)) { a(w.slice(0, -2)); a(w.slice(0, -2) + 'le'); if (/ily$/.test(w)) a(w.slice(0, -3) + 'y'); } if (/in'?$/.test(w)) a(w.replace(/'?$/, 'g')); return o;
}
// tra một từ hoặc cụm: {w, base, ipa, pos:[{p, m:[…], ex}]}
export function lookup(q) {
  q = q.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/^[^a-z0-9]+|[^a-z0-9.']+$/g, ''); if (!q) return null; const mk = r => ({ base: r.w, pos: r.s ? r.s.split('~').map(x => { const [p, m, ex] = x.split('|'); return { p, m: m.split('; '), ex: ex ? ex.split('=') : null }; }) : [] });
  const sp = q.includes(' '), KEEP = /^(building|meeting|feeling|wedding|painting|parking|evening|morning|shopping|clothing|beginning|ending|warning|ceiling|dressing|housing|training|cooking|reading|writing|drawing|farming|marketing|earring|during|something|nothing|anything|everything|spring|string|bed|red|need|seed|speed|weed|deed|hundred|kindred)$/, L = sp ? [q, ...lemmas(q.split(' ')[0]).map(x => x + q.slice(q.indexOf(' ')))] : lemmas(q); let hit = null; for (const k of L) { const r = raw(k); if (r?.s) { hit = r; break; } } const exact = raw(q); let R = hit ? mk(hit) : { base: q, pos: [] };
  if (!sp && hit?.w === q && /(ing|ed)$/.test(q) && !KEEP.test(q) && !R.pos.some(x => x.p === 'a')) { const v = L.slice(1).map(raw).find(r => r?.s && /(^|~)v\|/.test(r.s)); if (v) { const b = mk(v); R = { base: v.w, pos: [...b.pos.filter(x => x.p === 'v'), ...R.pos].slice(0, 4) }; } }
  return { w: q, ipa: toIPA(sp ? phonemes(q) : ipa1(q)), known: !!(exact || hit), ...R };
}
