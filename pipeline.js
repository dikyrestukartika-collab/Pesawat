// pipeline.js — Full Shader/Rendering Suite (HP Optimized):
// ACES Tone Mapping + Directional Shadow + Sky Dome (Awan SSS di posisi kamera portrait) + Distance Fog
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
    renderer.toneMappingExposure = 1.04;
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

    // Langit senja bergradasi (biru gelap di puncak -> hangat emas di horizon)
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#122642');
    grad.addColorStop(0.24, '#2c4f7d');
    grad.addColorStop(0.42, '#7d889e');
    grad.addColorStop(0.55, '#dfb88d');
    grad.addColorStop(0.65, '#ffd79a');
    grad.addColorStop(1.0, '#243240');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Pendar matahari rendah (Subsurface glow di cakrawala depan)
    const drawSun = (sx) => {
      const sunGrad = ctx.createRadialGradient(sx, 220, 10, sx, 220, 230);
      sunGrad.addColorStop(0.0, 'rgba(255, 252, 235, 0.98)');
      sunGrad.addColorStop(0.14, 'rgba(255, 215, 130, 0.68)');
      sunGrad.addColorStop(0.48, 'rgba(245, 175, 100, 0.24)');
      sunGrad.addColorStop(1.0, 'rgba(245, 175, 100, 0.0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, 1024, 512);
    };
    drawSun(256);
    drawSun(768);

    // Awan tebal ber-SSS (Subsurface Scattering: bawah gelap, pinggir atas terang emas)
    // Ditaruh di y: 80–205 agar langsung kelihatan di frame atas kamera HP portrait
    const drawCloudCluster = (cx, cy, scale) => {
      const puffs = 9;
      for (let i = 0; i < puffs; i++) {
        const ox = (i - (puffs - 1) / 2) * 26 * scale + (Math.random() - 0.5) * 16 * scale;
        const oy = (Math.random() - 0.5) * 14 * scale;
        const r = (22 + Math.random() * 20) * scale;
        // Ambient Occlusion / bayangan bawah awan
        ctx.fillStyle = 'rgba(58, 62, 86, 0.52)';
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy + 10 * scale, r * 0.96, 0, Math.PI * 2);
        ctx.fill();
        // SSS rim terang keemasan di atas
        ctx.fillStyle = 'rgba(255, 245, 225, 0.72)';
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    for (let i = 0; i < 22; i++) {
      const cx = (i / 22) * 1024 + (Math.random() - 0.5) * 35;
      const cy = 85 + Math.random() * 115;
      drawCloudCluster(cx, cy, 0.72 + Math.random() * 0.85);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function setupAtmosphere(scene) {
    scene.background = new THREE.Color(0x4a6990);
    scene.fog = new THREE.FogExp2(0xdcc0a0, 0.00105);

    const skyGeo = new THREE.SphereGeometry(950, 28, 18);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(),
      side: THREE.BackSide,
      fog: false
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.rotation.y = Math.PI * 0.5;
    scene.add(skyDome);

    const hemi = new THREE.HemisphereLight(0x9bc4f0, 0x1e1814, 0.48);
    scene.add(hemi);

    // Directional Shadow Light dari matahari rendah depan
    const sun = new THREE.DirectionalLight(0xffcf94, 1.45);
    sun.position.set(110, 62, -280);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 512;
    sun.shadow.mapSize.height = 512;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 520;
    const d = 140;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0015;
    scene.add(sun);

    return { hemi, sun, skyDome };
  }

  return { loadSettings, saveSettings, setupRenderer, applyResolution, applyShadow, applyAll, setupAtmosphere };
})();
