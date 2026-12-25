// Phân tích bài nói tự do bằng luật. Chỉ báo điều đo được, không giả vờ hiểu nội dung.
const COMMON = new Set("the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us is are was were been has had did does done am being very really much many more lot thing things something here where why yes yeah okay oh um uh going went got made said".split(' '));
const RULES = [
  [/\b(i|you|we|they|he|she) very (like|love|want|enjoy|need|miss)\b/i, m => `"${m[0]}" nên là "${m[1]} really ${m[2]}"`, 'Very không đứng trước động từ.'],
  [/\b(he|she|it) (go|want|like|need|have|do|make|work|live|say|think|know|come|take|love|play)\b(?! to be)/i, m => `"${m[0]}" nên là "${m[1]} ${({ go: 'goes', have: 'has', do: 'does' })[m[2].toLowerCase()] || m[2] + 's'}"`, 'He, she, it cần thêm s ở thì hiện tại.'],
  [/\bpeople (is|was|has)\b/i, m => `"${m[0]}" nên là "people ${({ is: 'are', was: 'were', has: 'have' })[m[1].toLowerCase()]}"`, 'People là số nhiều.'],
  [/\b(two|three|four|five|six|seven|eight|nine|ten|many|several|a few) (year|month|week|day|hour|minute|friend|time|thing|book|car|video|kid|dog|cat|brother|sister|student)\b/i, m => `"${m[0]}" nên là "${m[1]} ${m[2]}s"`, 'Số nhiều cần thêm s.'],
  [/\bi am (agree|like|love|want|think|know|live|work|have|go)\b/i, m => `"${m[0]}" nên là "I ${m[1]}"`, 'Không dùng am trước động từ thường.'],
  [/\balthough\b[^.?!]*\bbut\b/i, () => 'Đã dùng "although" thì bỏ "but"', 'Tiếng Anh chỉ dùng một trong hai.'],
  [/\bbecause\b[^.?!]*,? so\b/i, () => 'Đã dùng "because" thì thường bỏ "so"', 'Tiếng Anh chỉ dùng một trong hai.'],
  [/\b(yesterday|last (night|week|month|year))\b[^.?!]*\b(i|we|they|he|she) (go|eat|see|buy|come|take|make|meet|have|is|are)\b/i, m => `Chuyện đã qua: "${m[3]} ${m[4]}" nên chia quá khứ`, 'Có yesterday, last week thì dùng thì quá khứ.'],
  [/\bdiscuss about\b/i, () => '"discuss about" nên là "discuss"', 'Discuss không đi với about.'],
  [/\b(have|has) (?:a )?(\d+|twenty|thirty|forty|fifty)(?: \w+)? years? old\b/i, () => 'Nói tuổi dùng "I\'m ... years old", không dùng have', 'Tuổi dùng động từ be.'],
  [/\bmore (better|easier|cheaper|faster|bigger|older|happier)\b/i, m => `"${m[0]}" nên là "${m[1]}"`, 'So sánh hơn chỉ dùng một dạng.'],
  [/\bi (?:have|has) been to there\b|\bgo to (there|home|here)\b/i, m => m[1] ? `"go to ${m[1]}" nên là "go ${m[1]}"` : 'Bỏ "to" trước "there"', 'There, here, home không cần to.']
];
const STYLE = [
  [/\bi am fine,? thank you\b/i, 'I\'m good, thanks. How about you?', 'Đáp lời chào'], [/\bin my opinion\b/i, 'If you ask me,', 'Nêu ý kiến'], [/\bi don't agree\b|\bi disagree\b/i, "That's not how I see it.", 'Phản đối nhẹ nhàng'],
  [/\bvery (good|nice)\b/i, 'really good / amazing', 'Khen'], [/\bvery tired\b/i, 'exhausted', 'Rất mệt'], [/\bvery busy\b/i, 'swamped', 'Rất bận'], [/\bvery (expensive)\b/i, 'It costs an arm and a leg.', 'Rất đắt'], [/\bvery hot\b/i, 'boiling', 'Rất nóng'], [/\bvery cold\b/i, 'freezing', 'Rất lạnh'], [/\bvery easy\b/i, 'super easy / a piece of cake', 'Rất dễ'],
  [/\bi want to (eat|drink|have|order)\b/i, "Can I get… / I'll have…", 'Gọi món'], [/\bi like (.{2,20}?) very much\b/i, "I'm really into it.", 'Nói sở thích'], [/\bi don't know\b/i, "I'm not sure. Let me look it up.", 'Khi chưa biết'], [/\bplay with my friends?\b/i, 'hang out with my friends', 'Đi chơi với bạn'], [/\bi think so too\b/i, "I couldn't agree more.", 'Đồng ý'], [/\ba lot of money\b/i, 'a ton of money', 'Nhiều tiền']
];
export function analyze(text, pcm, sec) {
  const words = (text.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) || []); const n = words.length;
  const F = 1600, fr = Math.floor(pcm.length / F), e = []; for (let i = 0; i < fr; i++) { let s = 0; for (let j = 0; j < F; j += 2) s += pcm[i * F + j] ** 2; e.push(Math.sqrt(s / (F / 2))); }
  const so = [...e].sort((a, b) => a - b), pk = so[Math.floor(so.length * .95)] || .01, nz = so[Math.floor(so.length * .1)] || 0, th = Math.max(pk * .12, nz * 1.8, .003); const on = e.map(v => v > th); let a = on.indexOf(true), b = on.lastIndexOf(true); if (a < 0) { a = 0; b = fr - 1; }
  let long = 0, run = 0, longest = 0; for (let i = a; i <= b; i++) { if (!on[i]) run++; else { if (run >= 8) long++; longest = Math.max(longest, run); run = 0; } }
  const span = Math.max(1, (b - a + 1) / 10), wpm = Math.round(n / span * 60); const fill = words.filter(w => ['um', 'uh', 'uhm', 'er', 'hmm', 'ah'].includes(w)).length;
  const uniq = new Set(words); const adv = [...uniq].filter(w => !COMMON.has(w) && w.length > 4); const gram = [], sty = [];
  for (const [re, f, why] of RULES) { const m = text.match(re); if (m) gram.push({ fix: f(m), why }); } for (const [re, better, when] of STYLE) { const m = text.match(re); if (m) sty.push({ you: m[0], better, when }); }
  const sents = text.split(/[.?!]+/).filter(x => x.trim().split(/\s+/).length > 1); return { n, sec: Math.round(span), wpm, pauses: long, longest: longest / 10, fill, uniq: uniq.size, adv: adv.slice(0, 14), gram, sty, avg: sents.length ? Math.round(n / sents.length * 10) / 10 : n };
}
export const paceNote = w => w < 80 ? 'Hơi chậm. Người Mỹ thường nói khoảng 120 đến 150 từ mỗi phút.' : w < 115 ? 'Tốc độ ổn cho người đang luyện. Nhắm tới 120 trở lên.' : w <= 170 ? 'Tốc độ tự nhiên khi trò chuyện.' : 'Khá nhanh. Chậm lại chút cho rõ lời.';
