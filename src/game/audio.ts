export class Sfx {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  unlock() {
    const ac = this.ensure();
    if (ac.state === "suspended") void ac.resume();
  }

  private ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.4, this.ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    }
    return this.ctx;
  }

  private buzz(ms: number) {
    if (this.muted || !navigator.vibrate) return;
    try {
      navigator.vibrate(ms);
    } catch {
      /* ignore */
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, to?: number, delay = 0) {
    if (this.muted) return;
    const ac = this.ensure();
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  private puff(dur: number, gain: number, freq: number) {
    if (this.muted || !this.noise) return;
    const ac = this.ensure();
    const src = ac.createBufferSource();
    src.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq;
    const g = ac.createGain();
    const t0 = ac.currentTime;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur);
  }

  stuff(kind: "c" | "r") {
    this.puff(0.09, 0.18, 180);
    this.tone(kind === "c" ? 150 : 120, 0.12, "sine", 0.16, 70);
    if (kind === "c") {
      this.tone(720, 0.06, "square", 0.035, 540, 0.02);
      this.tone(540, 0.07, "square", 0.03, 400, 0.08);
    } else {
      this.tone(880, 0.05, "sine", 0.04, 660, 0.03);
    }
    this.buzz(12);
  }

  boop(power: number) {
    const f = 280 + power * 180;
    this.tone(f, 0.09, "sine", 0.1, f * 1.8);
    this.puff(0.05, 0.05, 500);
    this.buzz(power > 0.7 ? 18 : 8);
  }

  morph() {
    this.tone(220, 0.18, "sine", 0.08, 740);
    this.tone(480, 0.1, "triangle", 0.05, 180, 0.08);
    this.puff(0.08, 0.06, 900);
    this.buzz(16);
  }

  tuck() {
    this.tone(420, 0.06, "sine", 0.06, 260);
  }

  burst() {
    this.puff(0.35, 0.28, 240);
    this.tone(160, 0.3, "sawtooth", 0.06, 50);
    this.tone(520, 0.12, "square", 0.04, 140, 0.02);
    this.tone(300, 0.16, "sine", 0.08, 90, 0.05);
    this.buzz(70);
  }

  perfect() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.06, undefined, i * 0.07));
  }

  close() {
    this.tone(392, 0.14, "triangle", 0.05);
    this.tone(440, 0.18, "sine", 0.04, 360, 0.12);
  }

  bad() {
    this.tone(240, 0.28, "sawtooth", 0.04, 90);
    this.puff(0.12, 0.08, 200);
  }

  sparkle() {
    this.tone(880, 0.08, "sine", 0.05, 1320);
  }

  creak() {
    this.tone(110, 0.16, "triangle", 0.05, 80);
    this.puff(0.12, 0.06, 140);
  }

  deny() {
    this.tone(180, 0.08, "square", 0.03, 140);
  }
}
