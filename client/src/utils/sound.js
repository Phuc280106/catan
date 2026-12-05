// Web Audio API procedural sound effects — zero external assets required

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('catan_muted') === 'true';
  }

  getContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('catan_muted', String(this.muted));
    return this.muted;
  }

  tone(freq, duration, type = 'sine', gainVal = 0.14, delay = 0, endFreq = null) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.tone(520, 0.06, 'triangle', 0.08, 0, 660);
  }

  playDiceRoll() {
    // Playful wooden dice rattle + bright pop
    const clicks = [0, 0.055, 0.11, 0.17, 0.23];
    clicks.forEach((d, i) => {
      this.tone(240 + i * 45 + Math.random() * 40, 0.045, 'square', 0.06, d, 160);
    });
    this.tone(587, 0.12, 'triangle', 0.13, 0.29, 784);
  }

  playBuild() {
    // Solid wooden thud + cheerful pop
    this.tone(180, 0.09, 'triangle', 0.18, 0, 110);
    this.tone(440, 0.12, 'sine', 0.12, 0.06, 660);
  }

  playGainResource() {
    // Sparkling arpeggio
    this.tone(523.25, 0.11, 'sine', 0.12, 0);      // C5
    this.tone(659.25, 0.11, 'sine', 0.12, 0.07);   // E5
    this.tone(783.99, 0.18, 'triangle', 0.13, 0.14); // G5
  }

  playRobber() {
    // Sneaky descending "uh-oh"
    this.tone(330, 0.16, 'sawtooth', 0.08, 0, 220);
    this.tone(220, 0.24, 'sawtooth', 0.08, 0.15, 145);
  }

  playTrade() {
    // Friendly shopkeeper bell
    this.tone(784, 0.12, 'sine', 0.11, 0);
    this.tone(1046.5, 0.2, 'sine', 0.12, 0.09);
  }

  playDevCard() {
    // Magical shimmer
    this.tone(440, 0.14, 'triangle', 0.1, 0);
    this.tone(554.37, 0.14, 'triangle', 0.1, 0.06);
    this.tone(659.25, 0.14, 'triangle', 0.1, 0.12);
    this.tone(880, 0.24, 'sine', 0.12, 0.18);
  }

  playTurnStart() {
    this.tone(587.33, 0.1, 'sine', 0.1, 0);
    this.tone(880, 0.18, 'sine', 0.11, 0.08);
  }

  playVictory() {
    // Triumphant fanfare
    const notes = [
      [523.25, 0.14, 0],
      [659.25, 0.14, 0.13],
      [783.99, 0.14, 0.26],
      [1046.5, 0.42, 0.39],
    ];
    notes.forEach(([f, dur, del]) => this.tone(f, dur, 'triangle', 0.15, del));
  }

  playError() {
    this.tone(210, 0.14, 'sawtooth', 0.08, 0, 150);
  }
}

export const sound = new SoundEngine();
