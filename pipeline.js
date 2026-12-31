// pipeline.js — Render Pipeline Stabil (Default NORMAL, Anti Overexposure, Resolusi 360p–1080p, Bayangan)
window.SkyPipeline = (() => {
  const RES_HEIGHTS = { '360p': 360, '480p': 480, '720p': 720, '1080p': 1080 };

  function loadSettings() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('skystrike_gfx') || '{}'); } catch (e) {}
    return {
      preset: saved.preset || 'NORMAL',
      res: saved.res || '720p',
      shadow: saved.shadow || 'Hemat',       // Mati | Hemat | Normal
      particles: saved.particles || 'Normal', // Mati | Hemat | Normal
      aa: typeof saved.aa === 'boolean' ? saved.aa : true
    };
  }

  function saveSettings(s) {
    try { localStorage.setItem('skystrike_gfx', JSON.stringify(s)); } catch (e) {}
  }

  function applyResolution(renderer, resKey) {
    const targetH = RES_HEIGHTS[resKey] || 720;
    const winW = window.innerWidth || 360;
    const winH = window.innerHeight || 640;
    // Hitung pixel ratio agar tinggi buffer mendekati targetH tanpa buram berlebihan
    const ratio = Math.max(0.5, Math.min(2.0, targetH / Math.max(1, winH)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(winW, winH, false);
  }

  function applyShadow(renderer, shadowMode) {
    if (shadowMode === 'Mati') {
      renderer.shadowMap.enabled = false;
    } else if (shadowMode === 'Hemat') {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.BasicShadowMap;
    } else {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
  }

  function setupRenderer(renderer, settings) {
    const s = settings || loadSettings();
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputEncoding = THREE.sRGBEncoding;
    // Exposure diturunkan supaya tidak silau/putih
    renderer.toneMappingExposure = 0.92;
    applyShadow(renderer, s.shadow);
    applyResolution(renderer, s.res);
  }

  function applyAll(renderer, scene, settings) {
    setupRenderer(renderer, settings);
    if (scene && scene.fog) {
      scene.fog.density = settings.preset === 'RINGAN' ? 0.0020 : 0.0014;
    }
    if (settings.particles === 'Mati') return 0.0;
    if (settings.particles === 'Hemat') return 0.45;
    return 0.95;
  }

  function setupAtmosphere(scene) {
    // Fog hangat natural, tidak terlalu pekat putih
    scene.fog = new THREE.FogExp2(0xc9b09a, 0.0014);

    // Lampu lembut agar tidak bentrok/dobel dengan lampu dari world.js
    const hemi = new THREE.HemisphereLight(0xdceeff, 0x3b4852, 0.45);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe5c4, 0.85);
    sun.position.set(120, 140, -180);
    scene.add(sun);

    return { hemi, sun };
  }

  return { loadSettings, saveSettings, setupRenderer, applyResolution, applyShadow, applyAll, setupAtmosphere };
})();
