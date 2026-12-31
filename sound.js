// sound.js — Hybrid Audio (Anti Dobel-Dobel + Slot Jet Flyby + Fallback Web Audio)
window.SkySound = (() => {
  let sfxOn = true;
  let actx = null;
  let noiseBuf = null;
  let engOsc = null;
  let engGain = null;

  // Menggunakan nama file asli di folder sfx/ (di-encode otomatis saat dimuat)
  const realFiles = {
    shoot: 'sfx/Suara Efek Senapan Otomatis Amekisa - Fedopilauno Sounds.mp3',
    boom:  'sfx/Sound Effect Bunyi Ledakan 2 - Hylos Barbar TV.mp3',
    flare: 'sfx/Flares Sound Effect - Sound Effect Database.mp3',
    hit:   'sfx/Hit_Boom_Impact_Thud (Movie Trailer Cinematic) - Sound Effect - Movie Man.mp3',
    roll:  'sfx/Windy Whoosh - Sound Effect for editing - Sound Library.mp3',
    flyby: 'sfx/Jet Flyby - Sound Effect (4K) - sndfcx.mp3'
  };
  const loadedAudios = {};
  let activeShootAudio = null;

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
      flt.frequency.value = 260;
      engOsc.type = 'sawtooth';
      engOsc.frequency.value = 58;
      engGain.gain.value = 0;
      engOsc.connect(flt);
      flt.connect(engGain);
      engGain.connect(actx.destination);
      engOsc.start();

      // Muat file MP3 asli dari folder sfx/ dengan encodeURI agar spasi & tanda kurung aman
      Object.entries(realFiles).forEach(([k, url]) => {
        const a = new Audio();
        a.src = encodeURI(url);
        a.preload = 'auto';
        a.addEventListener('canplaythrough', () => { loadedAudios[k] = a; }, { once: true });
        a.load();
      });
    }
    if (actx.state === 'suspended') actx.resume();
  }

  function playRealOrFallback(key, vol, fallbackFn, singleInstance = false) {
    if (!sfxOn) return;
    const base = loadedAudios[key];
    if (base) {
      if (singleInstance && key === 'shoot') {
        if (!activeShootAudio) {
          activeShootAudio = base;
          activeShootAudio.volume = vol;
        }
        // Jika masih berbunyi, biarkan lanjut agar tidak dobel/tumpuk
        if (!activeShootAudio.paused && activeShootAudio.currentTime > 0 && !activeShootAudio.ended) {
          return;
        }
        activeShootAudio.currentTime = 0;
        activeShootAudio.play().catch(() => {});
        return;
      }
      const clone = base.cloneNode();
      clone.volume = vol;
      clone.play().catch(() => {});
      return;
    }
    fallbackFn();
  }

  function stopShoot() {
    if (activeShootAudio) {
      activeShootAudio.pause();
      activeShootAudio.currentTime = 0;
    }
  }

  function updateEngine(speedFactor, active) {
    if (!engOsc || !engGain || !actx) return;
    const now = actx.currentTime;
    engOsc.frequency.setTargetAtTime(56 * speedFactor + 16, now, 0.08);
    engGain.gain.setTargetAtTime(sfxOn && active ? 0.045 : 0, now, 0.12);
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
    flt.frequency.exponentialRampToValueAtTime(110, now + dur);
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
    toggle: () => { sfxOn = !sfxOn; if (!sfxOn) stopShoot(); return sfxOn; },
    updateEngine,
    shoot:    () => playRealOrFallback('shoot', 0.45, () => { playNoise(0.07, 1900, 0.16); tone(190, 0.06, 'sawtooth', 0.08, 70); }, true),
    stopShoot,
    hit:      () => playRealOrFallback('hit',   0.5,  () => { tone(1350, 0.055, 'triangle', 0.12, 920); }),
    boom:     () => playRealOrFallback('boom',  0.8,  () => { playNoise(0.75, 580, 0.42); tone(82, 0.6, 'sawtooth', 0.25, 20); }),
    flare:    () => playRealOrFallback('flare', 0.55, () => { playNoise(0.45, 2400, 0.24); tone(1200, 0.25, 'triangle', 0.14, 320); }),
    roll:     () => playRealOrFallback('roll',  0.55, () => { playNoise(0.35, 1300, 0.16); tone(240, 0.32, 'sine', 0.09, 620); }),
    flyby:    () => playRealOrFallback('flyby', 0.6,  () => { playNoise(0.8, 950, 0.2); tone(180, 0.75, 'sawtooth', 0.08, 65); }),
    beep:     () => tone(940, 0.08, 'sine', 0.09, 780),
    lockOk:   () => tone(1280, 0.11, 'sine', 0.11, 1560),
    lowArmor: () => tone(420, 0.14, 'square', 0.07, 290)
  };
})();
