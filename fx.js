// fx.js — Sistem Partikel GPU dengan Sprite Bulat Halus (Anti Kotak Putih) + Kontrol Mati/Hemat/Normal
window.SkyFX = (() => {
  const MAX_PARTICLES = 1200;
  let sceneRef = null, points = null;
  let posArr, colArr, velArr, lifeArr, gravArr;
  let writeIdx = 0;
  let enabled = true;

  let flashEl = null, speedCanvas = null, speedCtx = null;
  let speedLines = [];

  function createSoftSpriteTexture() {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function init(scene) {
    sceneRef = scene;
    posArr = new Float32Array(MAX_PARTICLES * 3);
    colArr = new Float32Array(MAX_PARTICLES * 3);
    velArr = new Float32Array(MAX_PARTICLES * 3);
    lifeArr = new Float32Array(MAX_PARTICLES);
    gravArr = new Float32Array(MAX_PARTICLES);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      posArr[i * 3 + 1] = -9999;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

    const mat = new THREE.PointsMaterial({
      size: 2.2,
      map: createSoftSpriteTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      alphaTest: 0.02,
      blending: THREE.NormalBlending,
      depthWrite: false
    });

    points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);

    flashEl = document.getElementById('flash-fx');
    speedCanvas = document.getElementById('speed-fx');
    if (speedCanvas) {
      speedCtx = speedCanvas.getContext('2d');
      resize();
      for (let i = 0; i < 24; i++) {
        speedLines.push({
          angle: Math.random() * Math.PI * 2,
          dist: 0.28 + Math.random() * 0.55,
          len: 32 + Math.random() * 72,
          speed: 0.8 + Math.random() * 1.4
        });
      }
    }
  }

  function setMode(mode) {
    enabled = (mode !== 'Mati');
    if (points) points.visible = enabled;
    if (!enabled) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        lifeArr[i] = 0;
        posArr[i * 3 + 1] = -9999;
      }
      flush();
    }
  }

  function resize() {
    if (!speedCanvas) return;
    speedCanvas.width = window.innerWidth;
    speedCanvas.height = window.innerHeight;
  }

  function emit(x, y, z, vx, vy, vz, life, size, hexColor, nowSec = 0, grav = 0) {
    if (!enabled) return;
    const i = writeIdx;
    writeIdx = (writeIdx + 1) % MAX_PARTICLES;

    posArr[i * 3] = x; posArr[i * 3 + 1] = y; posArr[i * 3 + 2] = z;
    velArr[i * 3] = vx; velArr[i * 3 + 1] = vy; velArr[i * 3 + 2] = vz;

    const c = new THREE.Color(hexColor);
    colArr[i * 3] = c.r; colArr[i * 3 + 1] = c.g; colArr[i * 3 + 2] = c.b;

    lifeArr[i] = life;
    gravArr[i] = grav;
  }

  function explode(pos, nowSec = 0, isBig = false) {
    if (!enabled) return;
    const count = isBig ? 75 : 42;
    const spd = isBig ? 38 : 26;
    for (let i = 0; i < count; i++) {
      const col = i % 3 === 0 ? 0xffd166 : (i % 3 === 1 ? 0xff7b1a : 0xd62828);
      emit(
        pos.x, pos.y, pos.z,
        (Math.random() - 0.5) * spd * 2,
        (Math.random() - 0.5) * spd * 2,
        (Math.random() - 0.5) * spd * 2,
        0.3 + Math.random() * 0.45,
        isBig ? 120 : 85,
        col,
        nowSec,
        -10
      );
    }
    if (isBig) flash('rgba(255, 160, 60, 0.42)');
  }

  function flash(colorStr) {
    if (!flashEl) return;
    flashEl.style.background = colorStr;
    setTimeout(() => { flashEl.style.background = 'rgba(255,220,140,0)'; }, 120);
  }

  function flush() {
    if (!points) return;
    points.geometry.attributes.position.needsUpdate = true;
    points.geometry.attributes.color.needsUpdate = true;
  }

  function update(nowSec, dt, boostFactor = 0) {
    if (enabled) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        if (lifeArr[i] > 0) {
          lifeArr[i] -= dt;
          velArr[i * 3 + 1] += gravArr[i] * dt;
          posArr[i * 3] += velArr[i * 3] * dt;
          posArr[i * 3 + 1] += velArr[i * 3 + 1] * dt;
          posArr[i * 3 + 2] += velArr[i * 3 + 2] * dt;
          if (lifeArr[i] <= 0) {
            posArr[i * 3 + 1] = -9999;
          }
        }
      }
      flush();
    }

    if (speedCtx && speedCanvas) {
      const w = speedCanvas.width, h = speedCanvas.height;
      speedCtx.clearRect(0, 0, w, h);
      const alpha = enabled ? Math.min(0.32, Math.max(0, boostFactor * 0.45)) : 0;
      if (alpha > 0.04) {
        const cx = w / 2, cy = h / 2;
        const maxR = Math.hypot(cx, cy);
        speedCtx.strokeStyle = `rgba(255, 245, 225, ${alpha})`;
        speedCtx.lineWidth = 1.4;
        speedLines.forEach(l => {
          l.dist += dt * l.speed * (0.8 + boostFactor * 1.4);
          if (l.dist > 1.05) l.dist = 0.28 + Math.random() * 0.18;
          const r1 = l.dist * maxR;
          const r2 = r1 + l.len * (0.6 + boostFactor);
          speedCtx.beginPath();
          speedCtx.moveTo(cx + Math.cos(l.angle) * r1, cy + Math.sin(l.angle) * r1);
          speedCtx.lineTo(cx + Math.cos(l.angle) * r2, cy + Math.sin(l.angle) * r2);
          speedCtx.stroke();
        });
      }
    }
  }

  return { init, setMode, resize, emit, explode, flash, flush, update };
})();
