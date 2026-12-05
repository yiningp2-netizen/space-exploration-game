// All sound is synthesized with WebAudio: short oscillator blips, no audio files.
// The context is created on the first user gesture, so a silent screenshot never needs it.
export function createAudio() {
  let context = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function blip(frequency, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const start = ctx.currentTime + when;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.setThrust(false);
      return muted;
    },
    get muted() {
      return muted;
    },
    setThrust(on) {
      const ctx = ensure();
      if (ctx === null) return;
      if (on && !muted && thrustNodes === null) {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = 52;
        gain.gain.value = 0.045;
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start();
        thrustNodes = { oscillator, gain };
      } else if (!on && thrustNodes !== null) {
        const { oscillator, gain } = thrustNodes;
        gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
        oscillator.stop(ctx.currentTime + 0.15);
        thrustNodes = null;
      }
    },
    scanTick() {
      blip(1180, 0.09, 'sine', 0.05);
    },
    discovery() {
      blip(660, 0.16, 'sine', 0.08);
      blip(990, 0.28, 'sine', 0.08, 0.12);
    },
    collision() {
      blip(110, 0.22, 'square', 0.09);
      blip(70, 0.3, 'triangle', 0.08, 0.03);
    },
    refuel() {
      blip(520, 0.12, 'sine', 0.05);
      blip(780, 0.18, 'sine', 0.05, 0.1);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.32, 'sine', 0.08, i * 0.14));
    },
    lose() {
      [392, 311, 233].forEach((f, i) => blip(f, 0.4, 'triangle', 0.08, i * 0.18));
    },
  };
}
