// pipeline.js — Level 3–4 Jump: Pendar Matahari & Awan Tebal Tepat di Depan Kamera (Z-)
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
    renderer.toneMappingExposure = 1.02;
    applyShadow(renderer, s.shadow);
    applyResolution(renderer, s.res);
  }

  function applyAll(renderer, scene, settings) {
    setupRenderer(renderer, settings);
    if (scene && scene.fog) {
      scene.fog.density = settings.preset === 'RINGAN' ? 0.0014 : 0.00105;
    }
    if (settings.particles === 'Mati') return 0.0;
    if (settings.particles === 'Hemat') return 0.45;
    return 0.95;
  }

  function createSkyDomeTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');

    // Gradasi langit senja dramatis
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#122640');
    grad.addColorStop(0.28, '#2f5280');
    grad.addColorStop(0.46, '#848ca0');
    grad.addColorStop(0.58, '#e3be92');
    grad.addColorStop(0.68, '#ffda9e');
    grad.addColorStop(1.0, '#2a3846');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Gambar pendar matahari di tengah-bawah horizon (x = 256 -> menghadap depan setelah diputar)
    const drawSun = (sx) => {
      const sunGrad = ctx.createRadialGradient(sx, 275, 10, sx, 275, 220);
      sunGrad.addColorStop(0.0, 'rgba(255, 252, 235, 0.98)');
      sunGrad.addColorStop(0.14, 'rgba(255, 215, 130, 0.65)');
      sunGrad.addColorStop(0.45, 'rgba(245, 175, 100, 0.22)');
      sunGrad.addColorStop(1.0, 'rgba(245, 175, 100, 0.0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, 1024, 512);
    };
    drawSun(256);
    drawSun(768);

    // Awan tebal berlayer di atas cakrawala
    const drawCloudCluster = (cx, cy, scale) => {
      const puffs = 8;
      for (let i = 0; i < puffs; i++) {
        const ox = (i - (puffs - 1) / 2) * 26 * scale + (Math.random() - 0.5) * 16 * scale;
        const oy = (Math.random() - 0.5) * 14 * scale;
        const r = (22 + Math.random() * 20) * scale;
        ctx.fillStyle = 'rgba(70, 74, 96, 0.48)';
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy + 9 * scale, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 246, 230, 0.68)';
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    for (let i = 0; i < 20; i++) {
      const cx = (i / 20) * 1024 + (Math.random() - 0.5) * 40;
      const cy = 125 + Math.random() * 95;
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
    // Putar supaya matahari & awan langsung menghadap ke depan (sumbu -Z)
    skyDome.rotation.y = Math.PI * 0.5;
    scene.add(skyDome);

    const hemi = new THREE.HemisphereLight(0x9bc4f0, 0x201a16, 0.48);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffcf94, 1.4);
    sun.position.set(110, 58, -280);
    scene.add(sun);

    return { hemi, sun, skyDome };
  }

  return { loadSettings, saveSettings, setupRenderer, applyResolution, applyShadow, applyAll, setupAtmosphere };
})();
