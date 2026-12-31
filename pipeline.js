// pipeline.js — Fix: Sky dome awan tebal bervolume (ringan di HP), matahari senja rendah di depan, fog & exposure dramatis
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
    renderer.toneMappingExposure = 0.96;
    applyShadow(renderer, s.shadow);
    applyResolution(renderer, s.res);
  }

  function applyAll(renderer, scene, settings) {
    setupRenderer(renderer, settings);
    if (scene && scene.fog) {
      scene.fog.density = settings.preset === 'RINGAN' ? 0.00145 : 0.00105;
    }
    if (settings.particles === 'Mati') return 0.0;
    if (settings.particles === 'Hemat') return 0.45;
    return 0.95;
  }

  function createSkyDomeTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');

    // Langit senja biru atas -> hangat keemasan di cakrawala
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#162b47');
    grad.addColorStop(0.28, '#395a84');
    grad.addColorStop(0.48, '#959194');
    grad.addColorStop(0.62, '#e3be92');
    grad.addColorStop(0.72, '#f5d2a4');
    grad.addColorStop(1.0, '#2a3946');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Pendar matahari rendah di depan cakrawala
    const sunGrad = ctx.createRadialGradient(512, 310, 8, 512, 310, 190);
    sunGrad.addColorStop(0.0, 'rgba(255, 250, 230, 0.95)');
    sunGrad.addColorStop(0.18, 'rgba(255, 215, 145, 0.55)');
    sunGrad.addColorStop(0.55, 'rgba(240, 175, 110, 0.16)');
    sunGrad.addColorStop(1.0, 'rgba(240, 175, 110, 0.0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Gumpalan awan tebal berlayer (bayangan bawah + rim terang atas)
    const drawCloudCluster = (cx, cy, scale) => {
      const puffs = 7;
      for (let i = 0; i < puffs; i++) {
        const ox = (i - (puffs - 1) / 2) * 28 * scale + (Math.random() - 0.5) * 18 * scale;
        const oy = (Math.random() - 0.5) * 16 * scale;
        const r = (22 + Math.random() * 20) * scale;
        // Sisi bawah agak gelap keunguan/abu
        ctx.fillStyle = 'rgba(72, 76, 94, 0.42)';
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy + 8 * scale, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
        // Sisi atas terang keemasan
        ctx.fillStyle = 'rgba(255, 245, 230, 0.58)';
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    for (let i = 0; i < 16; i++) {
      const cx = (i / 16) * 1024 + (Math.random() - 0.5) * 60;
      const cy = 145 + Math.random() * 95;
      drawCloudCluster(cx, cy, 0.75 + Math.random() * 0.85);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function setupAtmosphere(scene) {
    scene.background = new THREE.Color(0x4a6990);
    scene.fog = new THREE.FogExp2(0xd6b898, 0.00105);

    const skyGeo = new THREE.SphereGeometry(950, 28, 18);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(),
      side: THREE.BackSide,
      fog: false
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Cahaya dingin langit vs gelap lembah + matahari rendah keemasan dari depan
    const hemi = new THREE.HemisphereLight(0x9bc4f0, 0x201a16, 0.46);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffcf94, 1.35);
    sun.position.set(110, 58, -280);
    scene.add(sun);

    return { hemi, sun, skyDome };
  }

  return { loadSettings, saveSettings, setupRenderer, applyResolution, applyShadow, applyAll, setupAtmosphere };
})();
