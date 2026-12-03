// Tiny synthesized sound effects (WebAudio, no audio files): coin chimes, build
// thunks, error buzzes and the nightly bell. Nothing loads over the network.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },

    click() { tone(660, 0.06, 'triangle', 0.12); },
    coin() {
      tone(988, 0.09, 'sine', 0.16);
      tone(1319, 0.14, 'sine', 0.14, 0.07);
    },
    tip() {
      tone(1047, 0.08, 'sine', 0.14);
      tone(1319, 0.08, 'sine', 0.14, 0.06);
      tone(1568, 0.16, 'sine', 0.14, 0.12);
    },
    build() {
      tone(180, 0.12, 'square', 0.10, 0, 320);
      tone(520, 0.10, 'triangle', 0.12, 0.09);
    },
    upgrade() {
      tone(523, 0.09, 'triangle', 0.13);
      tone(659, 0.09, 'triangle', 0.13, 0.07);
      tone(784, 0.14, 'triangle', 0.13, 0.14);
    },
    error() { tone(140, 0.18, 'sawtooth', 0.10, 0, 90); },
    angry() { tone(220, 0.16, 'sawtooth', 0.08, 0, 130); },
    bell() {
      tone(784, 0.5, 'sine', 0.16);
      tone(1175, 0.6, 'sine', 0.10, 0.12);
    },
    win() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.11));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, i * 0.16));
    },
  };
}
