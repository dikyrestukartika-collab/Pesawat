// sound.js — Modul Audio Prosedural SkyStrike 3D (Updated)
window.SkySound = (() => {
  let sfxOn = true;
  let actx = null;
  let noiseBuf = null;
  let engOsc = null;
  let engGain = null;

  function init() {
    if (!actx) {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      const len = actx.sampleRate * 1.2;
      noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      engOsc = actx.createOscillator();
      engGain = actx.createGain();
      const flt = actx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 300;
      engOsc.type = 'sawtooth';
      engOsc.frequency.value = 64;
      engGain.gain.value = 0;
      engOsc.connect(flt);
      flt.connect(engGain);
      engGain.connect(actx.destination);
      engOsc.start();
    }
    if (actx.state === 'suspended') actx.resume();
  }

  function updateEngine(speedFactor, active) {
    if (!engOsc || !engGain || !actx) return;
    const now = actx.currentTime;
    engOsc.frequency.setTargetAtTime(60 * speedFactor + 18, now, 0.08);
    engGain.gain.setTargetAtTime(sfxOn && active ? 0.05 : 0, now, 0.12);
  }

  function tone(freq, dur, type = 'sawtooth', vol = 0.1, endFreq = null) {
    if (!sfxOn || !actx) return;
    const now = actx.currentTime;
    const osc = actx.createOscillator();
    const g = actx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(actx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function playNoise(dur, cutoff = 900, vol = 0.2) {
    if (!sfxOn || !actx || !noiseBuf) return;
    const now = actx.currentTime;
    const src = actx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = actx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff, now);
    flt.frequency.exponentialRampToValueAtTime(120, now + dur);
    const g = actx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(actx.destination);
    src.start(now);
    src.stop(now + dur);
  }

  return {
    init,
    isEnabled: () => sfxOn,
    toggle: () => { sfxOn = !sfxOn; return sfxOn; },
    updateEngine,
    shoot:     () => { tone(620, 0.08, 'square', 0.09, 170); playNoise(0.06, 2200, 0.07); },
    hit:       () => { tone(1350, 0.055, 'triangle', 0.12, 920); },
    boom:      () => { playNoise(0.65, 650, 0.36); tone(95, 0.52, 'sawtooth', 0.22, 22); },
    flare:     () => { playNoise(0.45, 2400, 0.24); tone(1200, 0.25, 'triangle', 0.14, 320); },
    roll:      () => { playNoise(0.32, 1400, 0.14); tone(260, 0.32, 'sine', 0.1, 680); },
    beep:      () => tone(940, 0.08, 'sine', 0.09, 780),
    lowArmor:  () => tone(420, 0.14, 'square', 0.07, 290)
  };
})();
