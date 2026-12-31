// textures.js — Generator Tekstur PBR Prosedural (Albedo, Bump, Roughness) untuk Level 2–6
window.SkyTextures = (() => {
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function toTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (isColor) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  // Tekstur panel logam jet tempur (albedo + bump)
  function createJetMetalSet(baseHex = '#dbe3ec', accentHex = '#1e50a2') {
    const w = 256, h = 256;
    const cCol = makeCanvas(w, h), ctx = cCol.getContext('2d');
    const cBump = makeCanvas(w, h), btx = cBump.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, w, h);

    // Strip aksen sayap / badan
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, h * 0.42, w, h * 0.14);
    ctx.fillRect(w * 0.1, 0, w * 0.08, h);

    // Noise weathering halus
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const n = window.SkyNoise ? SkyNoise.fbm(x * 0.04, y * 0.04, 3) : Math.random();
        const alpha = (n - 0.5) * 0.14;
        ctx.fillStyle = alpha > 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${-alpha})`;
        ctx.fillRect(x, y, 2, 2);
        const bv = Math.floor(128 + (n - 0.5) * 40);
        btx.fillStyle = `rgb(${bv},${bv},${bv})`;
        btx.fillRect(x, y, 2, 2);
      }
    }

    // Garis panel & paku keling
    ctx.strokeStyle = 'rgba(20,30,45,0.28)';
    btx.strokeStyle = '#303030';
    ctx.lineWidth = 2;
    btx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      const p = i * (w / 4);
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
      btx.beginPath(); btx.moveTo(p, 0); btx.lineTo(p, h); btx.stroke();
      btx.beginPath(); btx.moveTo(0, p); btx.lineTo(w, p); btx.stroke();
    }

    return {
      map: toTex(cCol, 1, 1, true),
      bumpMap: toTex(cBump, 1, 1, false)
    };
  }

  // Tekstur batu tebing ngarai + bump
  function createCliffSet() {
    const w = 256, h = 256;
    const cCol = makeCanvas(w, h), ctx = cCol.getContext('2d');
    const cBump = makeCanvas(w, h), btx = cBump.getContext('2d');

    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const strata = window.SkyNoise ? SkyNoise.fbm(x * 0.02, y * 0.08, 4) : Math.random();
        const detail = window.SkyNoise ? SkyNoise.ridge(x * 0.06, y * 0.06, 3) : Math.random();
        const v = strata * 0.65 + detail * 0.35;
        const r = Math.floor(82 + v * 92);
        const g = Math.floor(68 + v * 72);
        const b = Math.floor(58 + v * 52);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 2, 2);
        const bv = Math.floor(v * 255);
        btx.fillStyle = `rgb(${bv},${bv},${bv})`;
        btx.fillRect(x, y, 2, 2);
      }
    }
    return {
      map: toTex(cCol, 4, 2, true),
      bumpMap: toTex(cBump, 4, 2, false)
    };
  }

  // Tekstur riak air sungai normal/bump
  function createWaterBump() {
    const w = 256, h = 256;
    const c = makeCanvas(w, h), ctx = c.getContext('2d');
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const n = window.SkyNoise ? SkyNoise.fbm(x * 0.06, y * 0.09, 3) : Math.random();
        const v = Math.floor(n * 255);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    return toTex(c, 6, 18, false);
  }

  // Tekstur bodi rudal / roket flare
  function createMissileTex() {
    const c = makeCanvas(128, 64), ctx = c.getContext('2d');
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(18, 0, 16, 64);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(88, 0, 14, 64);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(102, 0, 6, 64);
    return toTex(c, 1, 1, true);
  }

  return { createJetMetalSet, createCliffSet, createWaterBump, createMissileTex };
})();
