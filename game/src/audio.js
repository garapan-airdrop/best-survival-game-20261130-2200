// Embervale — tiny procedural sound effects with WebAudio. No audio files:
// every sound is a few oscillators shaped in code. Silent until the player
// first interacts (autoplay policy), and never throws when audio is absent.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol || 0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish; a failed blip never stops the game.
    }
  }

  chop() {
    this.tone(140, 0.09, 'square', 0.1, 70);
    this.tone(320, 0.05, 'triangle', 0.06, 180);
  }

  pickup() {
    this.tone(660, 0.08, 'sine', 0.1, 990);
  }

  craft() {
    this.tone(523, 0.1, 'triangle', 0.1);
    setTimeout(() => this.tone(784, 0.14, 'triangle', 0.1), 90);
  }

  eat() {
    this.tone(440, 0.07, 'sine', 0.09, 560);
    setTimeout(() => this.tone(560, 0.08, 'sine', 0.08, 700), 70);
  }

  hurt() {
    this.tone(180, 0.18, 'sawtooth', 0.12, 60);
  }

  wolf() {
    this.tone(220, 0.5, 'sawtooth', 0.05, 110);
  }

  dawn() {
    this.tone(392, 0.3, 'triangle', 0.08, 523);
    setTimeout(() => this.tone(523, 0.35, 'triangle', 0.08, 659), 140);
  }

  gameOver() {
    this.tone(330, 0.4, 'triangle', 0.1, 165);
    setTimeout(() => this.tone(165, 0.7, 'triangle', 0.1, 82), 200);
  }
}
