// Sound, synthesised live with WebAudio — no audio files, nothing to download. A kick
// is a short low thump, the whistle is two tones, and a goal gets a burst of filtered
// noise that sounds like a crowd roaring. Everything is silent until the player first
// interacts, as browsers require.

export function createAudio() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** Call from any user gesture: unlocks audio on browsers that start it suspended. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function thump(frequency, duration, gainValue) {
    const ctx = ensure();
    if (!ctx || !enabled) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * 0.4), ctx.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  function whistleBlast(duration) {
    const ctx = ensure();
    if (!ctx || !enabled) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(2350, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime + duration - 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  function crowdRoar() {
    const ctx = ensure();
    if (!ctx || !enabled) return;
    const length = Math.floor(ctx.sampleRate * 1.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      const envelope = Math.min(1, index / (ctx.sampleRate * 0.15)) * Math.max(0, 1 - index / length);
      data[index] = (Math.random() * 2 - 1) * envelope * 0.5;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.6;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  return {
    unlock,
    /** A boot kick on the ball. */
    kick() {
      thump(150, 0.12, 0.25);
    },
    /** The referee's whistle: one blast to start, three to end. */
    whistle(times) {
      for (let index = 0; index < times; index += 1) {
        setTimeout(() => whistleBlast(0.45), index * 550);
      }
    },
    /** The crowd erupting for a goal. */
    cheer() {
      crowdRoar();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
  };
}
