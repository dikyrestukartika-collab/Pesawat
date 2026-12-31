// pipeline.js — Level 3–4 Upgrade: Langit Senja Bergradasi, Kontras Tebing Tegas, Fog Terkontrol
window.SkyPipeline = (() => {
  const RES_HEIGHTS = { '360p': 360, '480p': 480, '720p': 720, '1080p': 1080 };

  function loadSettings() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('skystrike_gfx') || '{}'); } catch (e) {}
    return {
      preset: saved.preset || 'NORMAL',
      res: saved.res || '720p',
      shadow: saved.shadow || 'Hemat',
      particles: saved.particles || 'Normal',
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
    renderer.toneMappingExposure = 0.88; // lebih kontras & tidak pucat
    applyShadow(renderer, s.shadow);
    applyResolution(renderer, s.res);
  }

  function applyAll(renderer, scene, settings) {
    setupRenderer(renderer, settings);
    if (scene && scene.fog) {
      scene.fog.density = settings.preset === 'RINGAN' ? 0.00145 : 0.00095;
    }
    if (settings.particles === 'Mati') return 0.0;
    if (settings.particles === 'Hemat') return 0.45;
    return 0.95;
  }

  function createSkyDomeTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');

    // Langit senja biru atas -> keemasan cakrawala (Level 3)
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#1e3a5f');
    grad.addColorStop(0.32, '#4a6fa5');
    grad.addColorStop(0.55, '#c9a68c');
    grad.addColorStop(0.68, '#f0b878');
    grad.addColorStop(1.0, '#2a343d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Gumpalan awan ringan (Level 4 style)
    ctx.fillStyle = 'rgba(255, 240, 220, 0.35)';
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * 512;
      const y = 140 + Math.random() * 145;
      const w = 40 + Math.random() * 95;
      const h = 10 + Math.random() * 26;
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function setupAtmosphere(scene) {
    // Fog tipis agar tebing dekat tetap tajam & berwarna
    scene.fog = new THREE.FogExp2(0xc4a48a, 0.00095);

    // Sky dome + matahari senja di depan
    const skyGeo = new THREE.SphereGeometry(950, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(),
      side: THREE.BackSide,
      fog: false
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Cahaya kontras: langit dingin vs tanah gelap, matahari hangat rendah
    const hemi = new THREE.HemisphereLight(0x8bb8e8, 0x26201a, 0.42);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffd2a0, 1.05);
    sun.position.set(160, 75, -240);
    scene.add(sun);

    return { hemi, sun, skyDome };
  }

  return { loadSettings, saveSettings, setupRenderer, applyResolution, applyShadow, applyAll, setupAtmosphere };
})();
