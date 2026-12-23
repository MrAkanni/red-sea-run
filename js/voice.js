// Red Sea Run — narrator: plays the recorded clips in voice/, and falls back to the device's own voice.
export class Narrator {
  constructor({ ctx, out, duck, fallback }) { this.getCtx = ctx; this.getOut = out; this.duck = duck; this.fallback = fallback; this.tok = 0; this.src = []; this.buf = new Map(); this.idx = null; }
  index() { if (!this.idx) this.idx = fetch('./voice/index.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { this.idx = null; return {}; }); return this.idx; }
  stop() {
    this.tok++; for (const s of this.src) { try { s.stop(); } catch (e) { /* already ended */ } } this.src = [];
    try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { /* not available */ }
    this.duck(false);
  }
  async clip(f) {
    if (this.buf.has(f)) return this.buf.get(f);
    const r = await fetch(`./voice/${f}.mp3`); if (!r.ok) throw new Error('no clip');
    const b = await this.getCtx().decodeAudioData(await r.arrayBuffer());
    if (this.buf.size > 11) this.buf.delete(this.buf.keys().next().value);
    this.buf.set(f, b); return b;
  }
  // parts: [{ key, pick? }]; pick lists which answers of a quiz clip to read, in the order shown on screen
  async say(parts, plain) {
    this.stop(); const t = this.tok, ctx = this.getCtx();
    if (!ctx) return this.fallback(plain);
    try {
      const idx = await this.index(), jobs = [];
      for (const p of parts) {
        const e = idx[p.key]; if (!e) throw new Error('not recorded');
        const b = await this.clip(e[0]); if (t !== this.tok) return;
        if (p.pick) for (const w of p.pick) { const s = e.slice(1).find(x => x[0] === w); if (!s) throw new Error('not recorded'); jobs.push([b, Math.max(0, s[1] - 0.06), s[2] - s[1] + 0.2, 0.3]); }
        else jobs.push([b, 0, b.duration, 0.25]);
      }
      this.duck(true); let at = ctx.currentTime + 0.06;
      for (const [b, from, len, gap] of jobs) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(this.getOut()); s.start(at, from, len); at += len + gap; this.src.push(s); }
      this.src[this.src.length - 1].onended = () => { if (t === this.tok) this.duck(false); };
    } catch (e) { if (t === this.tok) this.fallback(plain); }
  }
}
