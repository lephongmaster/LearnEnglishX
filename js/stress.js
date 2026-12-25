// Chấm trọng âm của từ: so độ mạnh, độ dài, độ cao của từng nguyên âm với bản đọc mẫu, trong cùng một từ
const VO = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)/, SR = 16000;
const IV = /ˈ|ˌ|eɪ|aɪ|oʊ|aʊ|ɔɪ|[ɑæʌəɔɛɪiʊuɝɚ]/g;
export function marks(ipa) { // "əbˈaʊt" -> { n: 2, s: 1 }: số âm tiết và âm tiết nhấn
  let n = 0, s = -1, p = false; for (const [x] of ipa.matchAll(IV)) { if (x === 'ˈ') p = true; else if (x === 'ˌ') p = false; else { if (p && s < 0) s = n; p = false; n++; } } return { n, s };
}
function f0(x, a, b) { // độ cao trung vị trong một nguyên âm
  const r = []; for (let c = a; c + 640 <= b + 320; c += 160) { const i = Math.max(0, Math.min(x.length - 960, c)); let best = 0, bl = 0, e0 = 0; for (let k = 0; k < 480; k++) e0 += x[i + k] ** 2; if (e0 < 1e-4) continue; for (let l = 45; l < 230; l++) { let s = 0, e = 0; for (let k = 0; k < 480; k += 2) { s += x[i + k] * x[i + k + l]; e += x[i + k + l] ** 2; } const v = s / Math.sqrt(e * e0 / 2 + 1e-9); if (v > best * 1.03) { best = v; bl = l; } } if (best > .55) r.push(12 * Math.log2(SR / bl / 100)); } r.sort((p, q) => p - q); return r.length ? r[r.length >> 1] : null;
}
export function feats(w, pcm) { // mỗi nguyên âm: [dB, log độ dài, nửa cung]
  const v = (w.segs || []).filter(s => VO.test(s.p)); return v.map(s => { const a = Math.max(0, Math.round(s.b * SR)), b = Math.min(pcm.length, Math.round((s.b + s.d) * SR)); let e = 0, n = 0; for (let i = a; i + 160 <= b; i += 80) { let q = 0; for (let k = 0; k < 160; k++) q += pcm[i + k] ** 2; e = Math.max(e, q / 160); n++; } return [10 * Math.log10(e + 1e-8), Math.log(Math.max(.03, s.d)), n > 2 ? f0(pcm, a, b) : null]; });
}
export const W = [.06, .9, 0, .9]; // trọng số: dB, độ dài, độ cao, ngưỡng. Đo trên giọng máy: bắt 57% từ nhấn sai, báo nhầm 2,3%
export function compare(u, r, s, wt = W) { // trả về âm tiết người nói nhấn nhầm, hoặc -1
  if (u.length !== r.length || u.length < 2) return null; const P = k => u.some(x => x[k] == null) || r.some(x => x[k] == null); const d = u.map((x, i) => { let t = 0; for (let k = 0; k < 3; k++) if (!P(k)) { const c = Math.max(-1, Math.min(1, (x[k] - u[s][k] - (r[i][k] - r[s][k])) / [12, 1, 8][k])); t += c * [12, 1, 8][k] * wt[k]; } return t; }); // mức nổi lên so với mẫu, lấy âm nhấn đúng làm gốc 0
  let b = -1; d.forEach((x, i) => { if (i !== s && x > wt[3] && (b < 0 || x > d[b])) b = i; }); return { at: b, v: b < 0 ? 0 : d[b], d };
}
// us, rs: kết quả chấm của người học và của bản mẫu (cùng câu). ipas: phiên âm từng từ chuẩn hóa, null nếu không khớp
export function stressOf(us, pu, rs, pr, ipas) {
  const out = []; us.forEach((w, i) => { const r = rs[i], p = ipas[i]; if (!p || !w.segs || !r?.segs || w.hit < .5) return; const m = marks(p); if (m.n < 2 || m.s < 0) return; const a = feats(w, pu), b = feats(r, pr); if (a.length !== m.n || b.length !== m.n) return; const c = compare(a, b, m.s); if (c) out.push({ i, w: w.w, n: m.n, s: m.s, at: c.at, ipa: p }); }); return out;
}
