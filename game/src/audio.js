// Synthesised WebAudio: engine that follows the throttle, wind, chimes,
// rescue winch, stall alarm, thunder, win/lose stingers. No audio files.
export function createAudio() {
  let ctx = null, master = null, engineOsc = null, engineGain = null, windGain = null;
  let muted = false;

  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(master);
    noise.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  return {
    start: ensureStarted,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    updateEngine(throttle, speed, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.11, speed / 900) : 0, t, 0.15);
    },
    ringChime(combo) { tone(880 + combo * 60, 0.35, 'sine', 0.25); tone(1320 + combo * 60, 0.5, 'sine', 0.18, null, 0.07); },
    rescueWinch() { tone(520, 0.5, 'triangle', 0.22, 780); tone(1040, 0.4, 'sine', 0.16, null, 0.32); },
    crateDrop() { tone(300, 0.45, 'sine', 0.18, 90); },
    crateLanded(good) { good ? this.ringChime(2) : tone(180, 0.4, 'triangle', 0.2, 110); },
    touchdown() { tone(95, 0.25, 'sine', 0.3, 55); },
    damage() { tone(140, 0.3, 'square', 0.16, 70); },
    stallAlarm() { tone(1180, 0.16, 'square', 0.07); },
    thunder() {
      if (!ctx) return;
      const src = ctx.createBufferSource();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 1.4, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
      const g = ctx.createGain(); g.gain.value = 0.5;
      src.connect(f).connect(g).connect(master); src.start();
    },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.24, null, i * 0.14)); },
    dirge() { [392, 370, 349, 311].forEach((f, i) => tone(f, 0.7, 'triangle', 0.22, null, i * 0.22)); },
    click() { tone(700, 0.08, 'sine', 0.12); },
  };
}
