// Ba kiểu nguồn phát cùng một cách dùng: play(i, j, {rate, onTime(giây)}), stop(), pcm(i, j)
import { play, stopAll, clipPCM, CLIPS } from './audio.js';
import { read, synth, cancel, prefetch } from './tts.js';
import { decode16k, i16, f32, to16 } from './media.js';
import * as db from './db.js';
const SR = 16000; const cat = L => { const n = L.reduce((a, b) => a + b.length, 0), x = new Float32Array(n); let o = 0; for (const p of L) { x.set(p, o); o += p.length; } return x; };
export const LIMIT = () => /iPhone|iPad|Android/.test(navigator.userAgent) ? { min: 25, mb: 300 } : { min: 90, mb: 1500 };

// tệp nghe nhìn trên máy
export class MediaEng {
  constructor(el, it) { this.el = el; this.it = it; this.tok = 0; el.preservesPitch = true; el.webkitPreservesPitch = true; }
  time() { return this.el.currentTime; }
  stop() { this.tok++; clearInterval(this.iv); this.fin?.(false); if (!this.el.paused) this.el.pause(); }
  play(i, j, { rate = 1, onTime, from } = {}) {
    stopAll(); this.stop(); const me = ++this.tok, L = this.it.lines, b = from ?? L[i].b, e = j >= L.length ? Infinity : L[j].e, el = this.el; el.defaultPlaybackRate = rate; el.playbackRate = rate;
    return new Promise(res => { let done = false; const fin = this.fin = ok => { if (done) return; done = true; clearInterval(this.iv); el.removeEventListener('ended', end); el.removeEventListener('error', err); if (this.fin === fin) this.fin = null; onTime?.(-1); res(ok); }; const end = () => fin(true), err = () => fin(null); el.addEventListener('ended', end); el.addEventListener('error', err);
      const go = () => { if (me !== this.tok) return; el.playbackRate = rate; const p = el.play(); p?.catch?.(x => { if (me === this.tok && x.name !== 'AbortError') fin(null); }); this.iv = setInterval(() => { if (me !== this.tok) return; const t = el.currentTime; onTime?.(t); if (t >= e - .015) { this.tok++; el.pause(); fin(true); } }, 30); };
      if (Math.abs(el.currentTime - b) < .03 && el.readyState > 1) go(); else { let ok = false; const s = () => { if (ok) return; ok = true; el.removeEventListener('seeked', s); go(); }; el.addEventListener('seeked', s); el.currentTime = b; setTimeout(s, 1500); } });
  }
  async full(on) { if (this._f) return this._f; const id = 'pcm:' + this.it.id, h = await db.get('files', id); if (h) return this._f = f32(h.d); const l = LIMIT(), f = await db.get('files', this.it.id); if (!f?.blob) throw new Error('mat'); if (this.it.dur > l.min * 60 || f.blob.size > l.mb * 1e6) throw new Error('dai'); on?.(); const x = await decode16k(f.blob); db.put('files', { id, d: i16(x) }).catch(() => { }); return this._f = x; }
  async pcm(i, j, quick) { try { if (quick && !this._f && !(await db.get('files', 'pcm:' + this.it.id))) return null; const x = await this.full(), L = this.it.lines; return x.slice(Math.max(0, L[i].b * SR | 0), Math.ceil(L[j].e * SR)); } catch { return null; } }
  playRaw(b, e, rate = 1) { stopAll(); this.stop(); const me = ++this.tok, el = this.el; el.currentTime = b; el.playbackRate = rate; el.play().catch(() => { }); this.iv = setInterval(() => { if (me !== this.tok) return; if (el.currentTime >= e) { this.stop(); } }, 20); }
}
// video YouTube nhúng, điều khiển qua tin nhắn
export class YtEng {
  constructor(frame, it) { this.f = frame; this.it = it; this.tok = 0; this.t = 0; this.at = 0; this.st = -1; this.rate = 1; this.on = e => { if (e.source !== frame.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return; let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; } this.seen = true; const q = d.info; if (d.event === 'onError') this.err = q; if (q && typeof q === 'object') { if (q.currentTime != null) { this.t = q.currentTime; this.at = performance.now(); } if (q.playerState != null) this.st = q.playerState; if (q.duration) this.dur = q.duration; if (q.videoData?.title) this.title = q.videoData.title; } else if (d.event === 'onStateChange') this.st = q; }; addEventListener('message', this.on); this.hi = setInterval(() => { if (this.seen) { clearInterval(this.hi); return; } this.post({ event: 'listening', id: 1, channel: 'widget' }); }, 400); }
  post(o) { this.f.contentWindow?.postMessage(JSON.stringify(o), '*'); } cmd(func, ...args) { this.post({ event: 'command', func, args }); }
  time() { return this.t + (this.st === 1 ? (performance.now() - this.at) / 1000 * this.rate : 0); }
  off() { this.stop(); clearInterval(this.hi); removeEventListener('message', this.on); }
  stop() { this.tok++; clearInterval(this.iv); this.fin?.(false); if (this.st === 1 || this.st === 3) this.cmd('pauseVideo'); }
  play(i, j, { rate = 1, onTime, from } = {}) { stopAll(); this.stop(); const me = ++this.tok, L = this.it.lines, b = from ?? L[i]?.b ?? 0, e = j >= L.length ? Infinity : L[j].e; this.rate = rate; this.cmd('setPlaybackRate', rate); this.cmd('seekTo', b, true); this.cmd('playVideo'); const t0 = performance.now(); let live = false;
    return new Promise(res => { let done = false; const fin = this.fin = ok => { if (done) return; done = true; clearInterval(this.iv); if (this.fin === fin) this.fin = null; onTime?.(-1); res(ok); }; this.iv = setInterval(() => { if (me !== this.tok) return; const t = this.time(); if (!live) { if (this.st === 1 && Math.abs(t - b) < 3) live = true; else if (performance.now() - t0 > 12000) { fin(null); return; } else return; } onTime?.(t); if (t >= e - .05) { this.tok++; this.cmd('pauseVideo'); fin(true); } else if (this.st === 0) fin(true); }, 40); }); }
  async pcm() { return null; } playRaw(b, e, r) { stopAll(); this.stop(); const me = ++this.tok; this.cmd('seekTo', b, true); this.cmd('playVideo'); this.iv = setInterval(() => { if (me === this.tok && this.st === 1 && this.time() >= e) this.stop(); }, 40); }
}
// bài chỉ có chữ: từng dòng là một đoạn tiếng riêng (có sẵn trong app, hoặc đọc bằng giọng tự nhiên)
export class LineEng {
  constructor(it, o = {}) { this.it = it; this.o = o; this.tok = 0; }
  time() { return 0; } stop() { this.tok++; cancel(); }
  async play(i, j, { rate = 1, onTime, onLine } = {}) { const me = ++this.tok, L = this.it.lines; for (let k = i; k <= Math.min(j, L.length - 1); k++) { onLine?.(k); const l = L[k]; const ti = t => onTime?.(t, k); const pr = l.a ? play(l.a, { rate, onTime: ti }) : read(l.en, { rate, voice: this.it.voice, onTime: ti, onWait: this.o.onWait }); if (!l.a && L[k + 1] && !L[k + 1].a) prefetch(L[k + 1].en, this.it.voice); const ok = await pr; if (me !== this.tok) return false; if (ok !== true) return ok; if (k < j && k < L.length - 1) { await new Promise(r => setTimeout(r, 220)); if (me !== this.tok) return false; } } return true; }
  async pcm(i, j) { const L = this.it.lines, P = []; for (let k = i; k <= j; k++) { const l = L[k]; if (l.a) P.push(await clipPCM(l.a)); else { const s = await synth(l.en, this.it.voice).catch(() => null); if (!s) return null; P.push(to16(s.pcm, s.sr)); } if (k < j) P.push(new Float32Array(SR * .22)); } return cat(P); }
  words(k) { const l = this.it.lines[k], c = l.a && CLIPS[l.a]?.[5]; return c ? c.map((b, i) => [b, c[i + 1] ?? 99]) : l.w; }
  playRaw() { }
}
