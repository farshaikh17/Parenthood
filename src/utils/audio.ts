/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SONGS, songBeats, type Song } from './songs';

/**
 * Every sound is made on the device; there are no recordings to download.
 * Browsers only allow sound after a tap, so every call may silently do nothing.
 */
export type Ambience = 'none' | 'night' | 'rain' | 'day' | QuietSound;
/** Fuller sounds, for sitting and listening to. */
export type QuietSound = 'train' | 'downpour' | 'sea' | 'wind' | 'fire' | 'hush';
const QUIET: readonly string[] = ['train', 'downpour', 'sea', 'wind', 'fire', 'hush'] satisfies QuietSound[];
export type CareSound = 'feed' | 'nurse' | 'feed_solids' | 'burp' | 'change_diaper' | 'cuddle' | 'put_to_sleep' | 'observe' | 'parent_break' | 'tummy_time' | 'bathe';

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

class SoundSynthesizer {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private room!: GainNode;
  private noise!: AudioBuffer;
  private enabled = true;
  private waiting = false;
  private carryOn = false;
  private nextSong = 0;
  /** Each baby has a voice of their own. */
  private pitch = 1;
  private crying: GainNode | null = null;
  private ambience: Ambience = 'none';
  private ambienceNodes: { out: GainNode; sources: AudioScheduledSourceNode[]; timer?: number } | null = null;
  private lullaby: { out: GainNode; timer: number; id: string } | null = null;
  private listeners = new Set<() => void>();

  /** Uses the given context instead of the speakers. For tests and for checking levels. */
  public attach(ctx: BaseAudioContext) { this.ctx = ctx; this.build(); }

  private build() {
    const ctx = this.ctx!;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14; limit.ratio.value = 8; limit.attack.value = 0.004; limit.release.value = 0.2;
    this.master.connect(limit); limit.connect(ctx.destination);
    // A small, soft room, so nothing sounds as if it's inside the phone
    const seconds = 1.1, length = Math.floor(ctx.sampleRate * seconds), impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = impulse.getChannelData(c); for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2; }
    const reverb = ctx.createConvolver(); reverb.buffer = impulse;
    this.room = ctx.createGain(); this.room.gain.value = 0.22;
    this.room.connect(reverb); reverb.connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  }

  private ready(): BaseAudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        // Before the first tap the browser would refuse, and complain about it
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) { this.waitForTap(); return null; }
        const Context = window.AudioContext || (window as any).webkitAudioContext;
        if (!Context) return null;
        this.ctx = new Context() as AudioContext;
        this.build();
        if (this.ambience !== 'none') window.setTimeout(() => this.setAmbience(this.ambience, true), 0);
        document.addEventListener('visibilitychange', () => {
          const c = this.ctx as AudioContext;
          if (document.visibilityState === 'hidden') { if (!this.carryOn) c.suspend?.(); } else if (this.enabled) c.resume?.();
        });
      }
      if (this.ctx.state === 'suspended' && document.visibilityState !== 'hidden') (this.ctx as AudioContext).resume?.().catch(() => {});
      return this.ctx;
    } catch { return null; }
  }

  /** The room's own sound begins with the player's first tap or key press. */
  private waitForTap() {
    if (this.waiting || typeof window === 'undefined') return;
    this.waiting = true;
    const wake = () => {
      window.removeEventListener('pointerup', wake); window.removeEventListener('keydown', wake);
      this.waiting = false;
      if (!this.ctx) this.ready();
    };
    window.addEventListener('pointerup', wake); window.addEventListener('keydown', wake);
  }

  public setEnabled(enabled: boolean) {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    if (this.ctx) { this.master.gain.cancelScheduledValues(this.ctx.currentTime); this.master.gain.setTargetAtTime(enabled ? 0.9 : 0, this.ctx.currentTime, 0.05); }
    if (!enabled) { this.stopLullaby(); this.stopAmbience(); }
    else this.setAmbience(this.ambience, true);
  }

  /** Whether sound keeps going behind another app, where the phone allows it. */
  public keepPlaying(on: boolean) { this.carryOn = on; }

  /** Everything gets quieter until it's gone. Turn sound off and on again to bring it back. */
  public fadeAway(seconds: number) {
    if (!this.ctx) return;
    const g = this.master.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + seconds);
  }

  public setVoice(seed: string) {
    let h = 7;
    for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 9973;
    this.pitch = 0.88 + (h % 100) / 100 * 0.26;
  }

  // Building blocks -------------------------------------------------------

  /** A gain that rises and falls, wired to the speakers and the room. */
  private out(at: number, peak: number, attack: number, hold: number, release: number, to: AudioNode = this.master): GainNode {
    const g = this.ctx!.createGain();
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.setValueAtTime(peak, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    g.connect(to); g.connect(this.room);
    return g;
  }

  private hiss(at: number, seconds: number, type: BiquadFilterType, from: number, to: number, q: number, peak: number, attack = 0.04, dest: AudioNode = this.master) {
    const ctx = this.ctx!, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = this.noise; s.loop = true;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + seconds);
    s.connect(f); f.connect(this.out(at, peak, attack, Math.max(0, seconds * 0.3), seconds * 0.7 - attack / 2, dest));
    s.start(at, Math.random() * 2); s.stop(at + seconds + 0.1);
  }

  /** A small throat: a buzzing source through the resonances of a mouth. */
  private voice(at: number, seconds: number, pitches: number[], mouth: [number, number, number][], peak: number, wobble: number, to: AudioNode = this.master) {
    const ctx = this.ctx!, src = ctx.createOscillator(), vib = ctx.createOscillator(), depth = ctx.createGain();
    src.type = 'sawtooth';
    pitches.forEach((p, i) => {
      const t = at + (seconds * i) / (pitches.length - 1);
      if (i === 0) src.frequency.setValueAtTime(p * this.pitch, t); else src.frequency.linearRampToValueAtTime(p * this.pitch, t);
    });
    vib.frequency.value = 6.2; depth.gain.value = wobble; vib.connect(depth); depth.connect(src.frequency);
    const g = this.out(at, peak, Math.min(0.09, seconds * 0.25), seconds * 0.45, seconds * 0.35, to);
    for (const [freq, q, level] of mouth) {
      const f = ctx.createBiquadFilter(), l = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; l.gain.value = level;
      src.connect(f); f.connect(l); l.connect(g);
    }
    src.start(at); vib.start(at); src.stop(at + seconds + 0.05); vib.stop(at + seconds + 0.05);
  }

  /** One tine of a music box. */
  private tine(at: number, note: number, peak: number, to: AudioNode) {
    const ctx = this.ctx!, f = midi(note);
    for (const [ratio, level, decay] of [[1, 1, 1.7], [2, 0.18, 0.8], [5.4, 0.1, 0.16]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * ratio;
      g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak * level, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      o.connect(g); g.connect(to);
      o.start(at); o.stop(at + decay + 0.05);
    }
  }

  private run(make: (at: number) => void) {
    const ctx = this.ready();
    if (!ctx) return;
    try { make(ctx.currentTime + 0.02); } catch { /* Sound is never worth an error. */ }
  }

  // The baby --------------------------------------------------------------

  /** Rising bursts with a gulp of air between them. Intensity 0.3 to 1. */
  public playCry(intensity = 0.7, seconds = 4) {
    this.run(at => {
      this.hush();
      const bus = this.ctx!.createGain();
      bus.connect(this.master);
      this.crying = bus;
      const count = Math.max(2, Math.round(seconds / 1.25)), base = 330 + intensity * 110;
      for (let i = 0; i < count; i++) {
        const t = at + i * 1.25, wide = 0.92 + ((i * 7) % 5) * 0.04;
        this.voice(t, 0.88, [base * 0.9, base * 1.3 * wide, base * 1.36 * wide, base * 1.2, base * 0.8], [[1050, 5, 1], [2700, 7, 0.6 * intensity], [3900, 8, 0.3 * intensity]], 0.16 + intensity * 0.24, 9 + intensity * 10, bus);
        this.hiss(t + 0.93, 0.22, 'bandpass', 900, 2200, 1.5, 0.012 + intensity * 0.012);
      }
    });
  }

  /** Fades out a cry that's still going. */
  public hush() {
    if (this.crying && this.ctx) this.crying.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    this.crying = null;
  }

  public playBabyCoo() {
    this.run(at => this.voice(at, 0.55, [270, 350, 390, 310], [[520, 4, 1], [1150, 6, 0.4]], 0.3, 4));
  }

  public playGrizzle() {
    this.run(at => { for (const [d, l] of [[0, 0.3], [0.42, 0.24], [0.8, 0.34]]) this.voice(at + d, l, [290, 330, 270], [[700, 5, 1], [1500, 6, 0.4]], 0.2, 12); });
  }

  public playGiggle() {
    this.run(at => { for (let i = 0; i < 5; i++) this.voice(at + i * 0.17, 0.13, [430 - i * 14, 520 - i * 18, 400 - i * 14], [[850, 4, 1], [1900, 6, 0.5]], 0.28, 3); });
  }

  public playSigh() {
    this.run(at => { this.hiss(at, 0.9, 'bandpass', 1300, 500, 1.2, 0.05, 0.2); this.voice(at + 0.12, 0.5, [280, 240, 200], [[480, 4, 1]], 0.07, 2); });
  }

  // Care ------------------------------------------------------------------

  public playCare(kind: CareSound) {
    this.hush();
    this.run(at => {
      switch (kind) {
        case 'feed': case 'nurse': case 'feed_solids':
          for (let i = 0; i < 4; i++) { this.hiss(at + 0.45 + i * 0.44, 0.12, 'bandpass', 700, 1500, 3, 0.07, 0.03); this.thud(at + 0.6 + i * 0.44, 190, 90, 0.12, 0.1); }
          break;
        case 'burp':
          for (let i = 0; i < 4; i++) this.thud(at + i * 0.45, 120, 62, 0.16, 0.3);
          break;
        case 'change_diaper':
          for (const d of [0.1, 0.32, 0.9, 1.05]) this.hiss(at + d, 0.2, 'highpass', 2600, 4200, 0.7, 0.035);
          this.hiss(at + 1.6, 0.22, 'bandpass', 3200, 5200, 1.5, 0.08, 0.02);
          break;
        case 'bathe':
          for (let i = 0; i < 3; i++) this.hiss(at + i * 0.65, 0.6, 'bandpass', 500, 1500, 0.9, 0.09, 0.15);
          for (let i = 0; i < 7; i++) this.drop(at + 0.3 + i * 0.26, 500 + ((i * 137) % 500));
          break;
        case 'put_to_sleep': this.thud(at + 0.3, 140, 80, 0.2, 0.12); this.hiss(at + 0.35, 0.5, 'lowpass', 900, 300, 0.7, 0.05, 0.1); [84, 79, 76, 72].forEach((n, i) => this.tine(at + 0.9 + i * 0.3, n, 0.07, this.master)); break;
        case 'tummy_time': for (let i = 0; i < 6; i++) this.hiss(at + i * 0.2 + (i > 2 ? 0.4 : 0), 0.09, 'bandpass', 5200, 6200, 4, 0.12, 0.01); break;
        case 'parent_break': this.hiss(at, 1.1, 'bandpass', 500, 1300, 3, 0.07, 0.15); this.tine(at + 1.4, 91, 0.035, this.master); break;
        case 'cuddle': this.playHeartbeat(); break;
        case 'observe': break;
      }
    });
  }

  private thud(at: number, from: number, to: number, seconds: number, peak: number, dest: AudioNode = this.master) {
    const o = this.ctx!.createOscillator();
    o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + seconds);
    o.connect(this.out(at, peak, 0.008, 0, seconds, dest)); o.start(at); o.stop(at + seconds + 0.05);
  }

  private drop(at: number, freq: number) {
    const o = this.ctx!.createOscillator();
    o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(freq * 2.1, at + 0.07);
    o.connect(this.out(at, 0.06, 0.005, 0, 0.08)); o.start(at); o.stop(at + 0.15);
  }

  public playBurp() {
    this.run(at => this.voice(at, 0.34, [105, 92, 118, 74], [[420, 3, 1], [950, 4, 0.6]], 0.42, 22));
  }

  public playHeartbeat(beats = 3) {
    this.run(at => { for (let i = 0; i < beats; i++) { this.thud(at + i * 0.9, 72, 44, 0.16, 0.5); this.thud(at + i * 0.9 + 0.27, 62, 40, 0.14, 0.32); } });
  }

  // The app ---------------------------------------------------------------

  /** Care went well: two notes from the music box. */
  public playSuccessChime() { this.run(at => { this.tine(at, 79, 0.09, this.master); this.tine(at + 0.13, 84, 0.09, this.master); }); }
  public playAlert() { this.run(at => { this.tine(at, 72, 0.08, this.master); this.tine(at + 0.2, 69, 0.08, this.master); }); }
  /** A new picture, or a new chapter. */
  public playFanfare() { this.run(at => [72, 76, 79, 84, 88].forEach((n, i) => this.tine(at + i * 0.12, n, 0.08, this.master))); }
  public playClick() { this.run(at => this.thud(at, 900, 500, 0.03, 0.08)); }

  // The room --------------------------------------------------------------

  private stopAmbience() {
    const a = this.ambienceNodes;
    if (!a || !this.ctx) return;
    const now = this.ctx.currentTime;
    a.out.gain.setTargetAtTime(0, now, 0.5);
    a.sources.forEach(s => s.stop(now + 3));
    window.clearInterval(a.timer);
    this.ambienceNodes = null;
  }

  public setAmbience(kind: Ambience, again = false) {
    if (kind === this.ambience && !again && this.ambienceNodes) return;
    this.ambience = kind;
    this.stopAmbience();
    // Never start audio by itself: the first tap anywhere creates the context
    if (kind === 'none' || !this.enabled) return;
    if (!this.ctx) { this.waitForTap(); return; }
    this.run(at => {
      const ctx = this.ctx!, out = ctx.createGain(), sources: AudioScheduledSourceNode[] = [];
      out.gain.setValueAtTime(0, at); out.gain.linearRampToValueAtTime(QUIET.includes(kind) ? 2.4 : 1, at + 3); out.connect(this.master);
      const bed = (type: BiquadFilterType, freq: number, level: number) => {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = level;
        s.connect(f); f.connect(g); g.connect(out); s.start(at); sources.push(s);
      };
      if (QUIET.includes(kind)) { this.ambienceNodes = { out, sources, timer: this.quiet(kind as QuietSound, at, out, sources) }; return; }
      bed('lowpass', 220, 0.03);
      if (kind === 'rain') { bed('highpass', 1800, 0.006); bed('bandpass', 700, 0.022); }
      const event = () => {
        if (!this.enabled || document.visibilityState === 'hidden') return;
        const t = ctx.currentTime + 0.05;
        if (kind === 'night') for (let i = 0; i < 3; i++) this.chirp(t + i * 0.07, 4100, 4100, 0.035, 0.006, out);
        if (kind === 'day' && Math.random() < 0.45) { const f = 2300 + Math.random() * 900; for (let i = 0; i < 3; i++) this.chirp(t + i * 0.16, f, f * 1.25, 0.09, 0.012, out); }
        if (kind === 'rain') for (let i = 0; i < 2; i++) this.chirp(t + Math.random() * 1.4, 900 + Math.random() * 700, 1900, 0.03, 0.012, out);
      };
      this.ambienceNodes = { out, sources, timer: window.setInterval(event, kind === 'night' ? 2300 : 1900) };
    });
  }

  /** Beds of noise that breathe, and small things that happen in them. Returns the timer that keeps them coming. */
  private quiet(kind: QuietSound, at: number, out: GainNode, sources: AudioScheduledSourceNode[]): number {
    const ctx = this.ctx!, any = (a: number, b: number) => a + Math.random() * (b - a);
    const bed = (type: BiquadFilterType, freq: number, q: number, level: number, swell?: { every: number; depth: number; bend?: number }) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = level;
      s.connect(f); f.connect(g); g.connect(out); s.start(at, Math.random() * 2); sources.push(s);
      if (!swell) return;
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 1 / swell.every; depth.gain.value = level * swell.depth; lfo.connect(depth); depth.connect(g.gain);
      if (swell.bend) { const bend = ctx.createGain(); bend.gain.value = swell.bend; lfo.connect(bend); bend.connect(f.frequency); }
      lfo.start(at); sources.push(lfo);
    };
    let every = 2, happen: (t: number) => void = () => {};
    if (kind === 'train') {
      bed('lowpass', 130, 0.7, 0.34, { every: 9, depth: 0.2 }); bed('bandpass', 420, 0.6, 0.035); bed('highpass', 2600, 0.5, 0.0035, { every: 23, depth: 0.7 });
      // Two wheels, a gap, two wheels
      every = 1.9;
      happen = t => { for (const [d, l] of [[0, 1], [0.17, 0.72], [0.62, 0.85], [0.79, 0.6]]) { this.thud(t + d, 128, 62, 0.13, 0.13 * l, out); this.hiss(t + d, 0.05, 'bandpass', 1500, 900, 1.4, 0.016 * l, 0.006, out); } };
    } else if (kind === 'downpour') {
      bed('highpass', 1500, 0.4, 0.016, { every: 17, depth: 0.35 }); bed('bandpass', 620, 0.5, 0.085, { every: 29, depth: 0.25 }); bed('lowpass', 170, 0.6, 0.1);
      every = 0.55;
      happen = t => { const f = any(700, 1700); this.chirp(t + any(0, 0.5), f, f * 1.9, 0.035, any(0.008, 0.026), out); };
    } else if (kind === 'sea') {
      bed('lowpass', 420, 0.5, 0.16, { every: 11, depth: 0.75, bend: 170 }); bed('bandpass', 1500, 0.4, 0.022, { every: 11, depth: 0.95, bend: 500 }); bed('lowpass', 260, 0.5, 0.1, { every: 17, depth: 0.6 });
    } else if (kind === 'wind') {
      bed('bandpass', 330, 2.2, 0.17, { every: 13, depth: 0.7, bend: 110 }); bed('bandpass', 620, 4, 0.05, { every: 19, depth: 0.9, bend: 170 }); bed('lowpass', 150, 0.5, 0.09);
    } else if (kind === 'fire') {
      bed('lowpass', 210, 0.6, 0.14, { every: 5, depth: 0.3 }); bed('bandpass', 900, 0.7, 0.009);
      every = 0.42;
      happen = t => { const n = Math.random() < 0.3 ? 3 : 1; for (let i = 0; i < n; i++) this.hiss(t + any(0, 0.4), any(0.015, 0.05), 'bandpass', any(1300, 3800), 900, 2, any(0.03, 0.13), 0.003, out); if (Math.random() < 0.18) for (let i = 0; i < 3; i++) this.chirp(t + i * 0.07, 4100, 4100, 0.035, 0.007, out); };
    } else {
      bed('lowpass', 300, 0.4, 0.14, { every: 8, depth: 0.35 }); bed('bandpass', 700, 0.5, 0.02, { every: 8, depth: 0.5 });
      // Somebody very small, breathing
      every = 4.4;
      happen = t => { this.hiss(t, 1.3, 'bandpass', 800, 1300, 1.6, 0.012, 0.6, out); this.hiss(t + 1.7, 1.6, 'bandpass', 1100, 600, 1.6, 0.015, 0.4, out); };
    }
    // On the audio clock and a little ahead, so the wheels never stumble
    let next = at + 1;
    const keep = () => { if (next < ctx.currentTime) next = ctx.currentTime + 0.1; while (next < ctx.currentTime + 2.5) { happen(next); next += every; } };
    keep();
    return window.setInterval(keep, 600);
  }

  /** What each quiet place says when you touch it. */
  public playQuietTouch(kind: QuietSound) {
    this.run(at => {
      if (kind === 'train') for (const f of [392, 466.2, 587.3]) { const o = this.ctx!.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.985, at); o.frequency.linearRampToValueAtTime(f, at + 0.2); o.connect(this.out(at, 0.022, 0.18, 0.5, 1.1)); o.start(at); o.stop(at + 2); }
      else if (kind === 'sea') this.hiss(at, 1.4, 'bandpass', 500, 1400, 0.8, 0.07, 0.3);
      else if (kind === 'wind') for (const [d, l] of [[0, 0.28], [0.5, 0.16], [0.74, 0.6]]) { const o = this.ctx!.createOscillator(); o.frequency.setValueAtTime(350, at + d); o.frequency.linearRampToValueAtTime(318, at + d + l); o.connect(this.out(at + d, 0.05, 0.05, l * 0.5, l * 0.5)); o.start(at + d); o.stop(at + d + l + 0.3); }
      else if (kind === 'fire') [96, 91, 88].forEach((n, i) => this.tine(at + i * 0.11, n, 0.035, this.master));
      else if (kind === 'hush') this.hiss(at, 1.3, 'bandpass', 1300, 500, 1.2, 0.03, 0.3);
    });
  }

  private chirp(at: number, from: number, to: number, seconds: number, peak: number, dest: AudioNode) {
    const o = this.ctx!.createOscillator(), g = this.ctx!.createGain();
    o.frequency.setValueAtTime(from, at); o.frequency.linearRampToValueAtTime(to, at + seconds);
    g.gain.value = 0.0001; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + seconds * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    o.connect(g); g.connect(dest); o.start(at); o.stop(at + seconds + 0.02);
  }

  // Lullabies -------------------------------------------------------------

  /** Id of the song playing now, or null. Pairs with subscribe() for useSyncExternalStore. */
  public playing = () => this.lullaby?.id ?? null;
  public subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  private changed() { this.listeners.forEach(f => f()); }

  /** Puts one time through the song on the clock and says when it ends. */
  public scheduleSong(song: Song, at: number, to: AudioNode): number {
    let t = at;
    for (const [note, beats] of song.notes) {
      if (note) this.tine(t, note, 0.11, to);
      t += beats * song.beatSeconds;
    }
    song.bass.forEach((n, i) => this.tine(at + (song.pickup + i * song.bar) * song.beatSeconds, n + 12, 0.05, to));
    return at + (songBeats(song) + 2) * song.beatSeconds;
  }

  /** Without an id, each winding plays the next tune. */
  public startLullaby(id?: string) {
    this.stopLullaby();
    this.run(at => {
      const ctx = this.ctx!, out = ctx.createGain();
      out.connect(this.master); out.connect(this.room);
      const song = SONGS.find(s => s.id === id) ?? SONGS[this.nextSong++ % SONGS.length];
      let next = this.scheduleSong(song, at + 0.1, out);
      const timer = window.setInterval(() => { if (ctx.currentTime > next - 1.5) next = this.scheduleSong(song, next, out); }, 500);
      this.lullaby = { out, timer, id: song.id };
      this.changed();
    });
  }

  public stopLullaby() {
    if (!this.lullaby || !this.ctx) return;
    window.clearInterval(this.lullaby.timer);
    const { out } = this.lullaby;
    out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35);
    window.setTimeout(() => out.disconnect(), 2500);
    this.lullaby = null;
    this.changed();
  }
}

export const soundFx = new SoundSynthesizer();
