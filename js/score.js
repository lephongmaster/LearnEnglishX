// Chấm phát âm: chạy được trong worker và trong Node để kiểm thử.
// Ý tưởng: cho bộ giải mã chọn giữa cách đọc đúng và các lỗi người Việt hay mắc; cái nào khớp âm thanh hơn thì thắng.
export const CONF = {
  TH: ['T', 'S'], DH: ['D', 'Z'], SH: ['S'], V: ['B', 'Y'], Z: ['S'], P: ['B'], ZH: ['Z', 'SH'],
  JH: ['Z', 'CH'], R: ['L', 'Z'], CH: ['SH', 'T'], S: ['SH'], L: ['N'], AE: ['EH'], IH: ['IY'], IY: ['IH']
};
const CONS = new Set('B CH D DH F G HH JH K L M N NG P R S SH T TH V W Y Z ZH'.split(' '));
const KEEPABLE = new Set(['M', 'N', 'NG', 'R', 'L', 'W', 'Y']);
export const IPA = { AA: 'ɑ', AE: 'æ', AH: 'ʌ', AO: 'ɔ', AW: 'aʊ', AY: 'aɪ', B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', EH: 'ɛ', ER: 'ɝ', EY: 'eɪ', F: 'f', G: 'ɡ', HH: 'h', IH: 'ɪ', IY: 'i', JH: 'dʒ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ', OW: 'oʊ', OY: 'ɔɪ', P: 'p', R: 'ɹ', S: 's', SH: 'ʃ', T: 't', TH: 'θ', UH: 'ʊ', UW: 'u', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ' };

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export function num2w(n) {
  n = Math.floor(n);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[n / 10 | 0] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' ' + num2w(n % 100) : '');
  if (n < 1e6) return num2w(n / 1000) + ' thousand' + (n % 1000 ? ' ' + num2w(n % 1000) : '');
  return String(n);
}
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const ord = n => num2w(n).replace(/[a-z]+$/, w => ORD[w] || (w.endsWith('y') ? w.slice(0, -1) + 'ieth' : w + 'th'));
const EXP = { gonna: 'going to', wanna: 'want to', gotta: 'got to', kinda: 'kind of', lotta: 'lot of', outta: 'out of', didja: 'did you', wouldja: 'would you', whatcha: 'what are you', dontcha: "don't you", cuppa: 'cup of', "'im": 'him', "'e": 'he', "'er": 'her', ok: 'okay', alright: 'all right', tv: 't v', yeah: 'yes', yep: 'yes', yup: 'yes', "'cause": 'because', ya: 'you', mister: 'mr' };
export function norm(s) {
  return s.toLowerCase().replace(/[’‘`]/g, "'").replace(/wi-?\s?fi/g, 'wifi')
    .replace(/\$(\d+)\.(\d\d)/g, '$1 $2').replace(/(\d)[:.](\d\d)\b/g, '$1 $2').replace(/(\d),(\d{3})/g, '$1$2')
    .replace(/(\d+)(st|nd|rd|th)\b/g, (m, n) => ord(+n)).replace(/\$ ?(\d+)(?!\d|[.,]\d)/g, (m, n) => `${n} ${n === '1' ? 'dollar' : 'dollars'}`).replace(/\b(1[1-9]|20)(\d\d)\b(?! ?(dollars|percent|people|miles|feet))/g, (m, a, b) => +a === 20 && +b < 10 ? m : `${a} ${b === '00' ? 'hundred' : +b < 10 ? 'oh ' + +b : +b}`)
    .replace(/\b911\b/g, 'nine one one').replace(/\d+/g, m => ' ' + num2w(+m) + ' ').replace(/[^a-z' ]+/g, ' ').replace(/(^|\s)'+(?!im\b|e\b|er\b|cause\b)/g, '$1').replace(/'+(\s|$)/g, '$1').trim().split(/\s+/).filter(Boolean);
}
const CTR = { "i'm": 'i am', "it's": 'it is', "that's": 'that is', "what's": 'what is', "let's": 'let us', "where's": 'where is', "there's": 'there is', "here's": 'here is', "who's": 'who is', "she's": 'she is', "he's": 'he is' };
export function flat(words) { // tách dạng rút gọn để so khớp
  const out = [];
  words.forEach((w, i) => {
    let e = EXP[w] || CTR[w] || w.replace(/n't$/, ' not').replace(/'re$/, ' are').replace(/'ll$/, ' will').replace(/'ve$/, ' have').replace(/'d$/, ' would');
    if (w === "can't") e = 'can not'; if (w === "won't") e = 'will not';
    e.split(' ').forEach(x => out.push([x, i]));
  });
  return out;
}
// so chuỗi từ mục tiêu với chuỗi máy nghe được, trả về mảng tỉ lệ khớp cho từng từ mục tiêu
export function matchWords(target, heard, same = (a, b) => a === b) {
  const A = flat(target), B = flat(heard), n = A.length, m = B.length;
  const D = Array.from({ length: n + 1 }, (_, i) => { const r = new Float32Array(m + 1); r[0] = i; return r; });
  for (let j = 0; j <= m; j++) D[0][j] = j;
  const c = (i, j) => (A[i][0] === B[j][0] ? 0 : same(A[i][0], B[j][0]) ? 0.05 : 1.2);
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + c(i - 1, j - 1));
  const ok = new Float32Array(target.length), tot = new Float32Array(target.length);
  A.forEach(a => tot[a[1]]++);
  let i = n, j = m;
  while (i > 0 && j > 0) {
    const k = c(i - 1, j - 1);
    if (Math.abs(D[i][j] - (D[i - 1][j - 1] + k)) < 1e-4) { if (k < 1) ok[A[i - 1][1]]++; i--; j--; }
    else if (Math.abs(D[i][j] - (D[i - 1][j] + 1)) < 1e-4) i--; else j--;
  }
  return Array.from(ok, (v, q) => v / (tot[q] || 1));
}

export class Scorer {
  constructor(mod, dec, lex = {}) { this.d = dec; this.known = new Map(); this.lex = lex; this.vow = /^[AEIOU]/; }
  pron0(w) { return this.lex[w] || this.d.lookup_word(w) || null; }
  pron(w) { const p = this.pron0(w); if (p) return p; const g = this.g2p?.(w); if (g) this.lex[w] = g; return g || null; }
  same(a, b) { if (a === b) return true; const x = this.pron(a), y = this.pron(b); if (!x || !y) return false; const f = s => s.replace(/ (T|D)$/, ''); return x === y || (a.length > 3 && f(x) === f(y)); } // iced latte nghe như ice latte là bình thường
  prep(w) {
    if (this.known.has(w)) return this.known.get(w);
    let base = this.pron(w); if (!base) { this.known.set(w, null); return null; }
    const id = 'x' + this.known.size, all = [base];
    for (let i = 2; i < 5; i++) { const q = this.d.lookup_word(`${w}(${i})`); if (q) all.push(q); else break; }
    const names = []; const V = [];
    const add = (ph, meta) => { const s = ph.join(' '); if (!s || V.some(v => v.s === s)) return; const n = id + 'v' + V.length; this.d.add_words([n, s]); V.push({ s, n, ph, ...meta }); };
    all.forEach(s => add(s.split(' '), { ok: true }));
    const ph = base.split(' ');
    if (ph.at(-1) === 'T' && ph.length > 2) add([...ph.slice(0, -1), 'D'], { ok: true }); // t gõ nhẹ kiểu Mỹ
    ph.forEach((x, i) => {
      if (x === 'T' && i > 0 && i < ph.length - 1 && this.vow.test(ph[i - 1]) && this.vow.test(ph[i + 1])) add(ph.map((z, j) => j === i ? 'D' : z), { ok: true });
      if (x === 'S' && ph[i + 1] === 'T' && ph[i + 2] === 'R') return;
      for (const y of CONF[x] || []) {
        if (x === 'Z' && i === ph.length - 1) continue;           // z cuối từ người Mỹ cũng đọc nhẹ đi
        if (x === 'V' && i === ph.length - 1) continue;
        if (x === 'P' && i > 0) continue;                         // chỉ /p/ đầu từ mới bật hơi
        if (x === 'L' && i > 0 && CONS.has(ph[i - 1])) continue;
        if ((x === 'IH' || x === 'IY') && (ph[i + 1] === 'R' || ph[i + 1] === 'NG' || i === ph.length - 1 || ph.length < 3 || ph.length > 4)) continue;
        if (x === 'AE' && (ph[i + 1] === 'N' || ph[i + 1] === 'M' || ph.length < 3)) continue;
        add(ph.map((z, j) => j === i ? y : z), { ok: false, i, want: x, got: y });
      }
    });
    let k = ph.length, n = 0;
    while (k > 1 && CONS.has(ph[k - 1]) && !KEEPABLE.has(ph[k - 1]) && n < 3) { k--; n++; if (k > 1 || !CONS.has(ph[0])) add(ph.slice(0, k), { ok: false, i: k, want: ph.slice(k).join(' '), got: '', drop: true }); }
    const r = { w, ph, V }; this.known.set(w, r); return r;
  }
  // chỉ căn thời điểm từng từ, không xét lỗi
  align(words, pcm) {
    const info = words.map(w => this.prep(w)), seq = info.filter(Boolean); if (!seq.length) return null;
    this.d.set_grammar(`#JSGF V1.0;\ngrammar a;\npublic <s> = ${seq.map(x => `( ${x.V.filter(v => v.ok).map(v => v.n).join(' | ')} )`).join(' ')} ;`);
    this.d.start(); this.d.process_audio(new Float32Array(pcm), false, true); this.d.stop(); const segs = (this.d.get_alignment({ align_level: 0 })?.w || []).filter(s => /^x\d+v\d+/.test(s.t)); if (segs.length !== seq.length) return null; let k = 0; return info.map(x => x ? { b: segs[k].b, d: segs[k++].d } : null);
  }
  // focus: âm đang luyện, được soi kỹ hơn
  run(words, pcm, focus = '') {
    const info = words.map(w => this.prep(w));
    const g = info.map((x, i) => {
      if (!x) return null;
      const nx = info[i + 1], nextCons = nx ? CONS.has(nx.ph[0]) : true;
      const alts = x.V.filter(v => {
        if (v.ok) return true;
        // người Mỹ cũng nuốt t/d cuối từ khi từ sau bắt đầu bằng phụ âm hoặc ở cuối câu
        if (v.drop && /^(T|D)$/.test(v.want) && nextCons && focus !== 'T' && focus !== 'D') return false;
        if (x.w.length < 4 && !v.drop && focus !== v.want && /^(IH|IY|AE)$/.test(v.want)) return false;
        return true;
      }).map(v => {
        let p = v.ok ? 1 : (v.drop ? 1e-9 : ({ ZH: 1e-9, JH: 1e-9, R: 1e-6, CH: 1e-8, V: 1e-6, L: 1e-8, IH: 1e-10, IY: 1e-10, AE: 1e-10, S: 1e-12 }[v.want] ?? 1e-6));
        if (!v.ok && focus && (v.want.includes(focus))) p = Math.sqrt(p);
        return `/${p}/ ${v.n}`;
      });
      return `( ${alts.join(' | ')} )`;
    });
    const seq = g.filter(Boolean); if (!seq.length) return null;
    this.d.set_grammar(`#JSGF V1.0;\ngrammar g;\npublic <s> = ${seq.join(' ')} ;`);
    this.d.start(); this.d.process_audio(new Float32Array(pcm), false, true); this.d.stop();
    const al = this.d.get_alignment({ align_level: 1 });
    const segs = (al?.w || []).filter(s => /^x\d+v\d+/.test(s.t));
    if (segs.length !== seq.length) return null;
    let k = 0;
    return words.map((w, i) => {
      if (!info[i]) return { w, unk: true };
      const s = segs[k++], v = info[i].V.find(q => q.n === s.t.replace(/\(\d+\)$/, ''));
      return { w, b: s.b, d: s.d, ph: info[i].ph, ok: v.ok, err: v.ok ? null : { i: v.i, want: v.want, got: v.got, drop: !!v.drop }, segs: (s.w || []).map(p => ({ p: p.t, b: p.b, d: p.d })) };
    });
  }
}
