// fx.js — Level 5–6 Upgrade: Partikel Halus GPU + Motion Blur / Speed Lines Dinamis + Color Grading Subtle
window.SkyFX = (() => {
  const MAX_PARTICLES = 1200;
  let sceneRef = null, points = null;
  let posArr, colArr, velArr, lifeArr, gravArr;
  let writeIdx = 0;
  let enabled = true;

  let flashEl = null, speedCanvas = null, speedCtx = null;
  let speedLines = [];
  let filmGrainAlpha = 0.03;

  function createSoftSpriteTexture() {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.78)');
    g.addColorStop(0.68, 'rgba(255,255,255,0.22)');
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
      size: 2.0,
      map: createSoftSpriteTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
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
      for (let i = 0; i < 36; i++) {
        speedLines.push({
          angle: Math.random() * Math.PI * 2,
          dist: 0.30 + Math.random() * 0.58,
          len: 36 + Math.random() * 90,
          speed: 0.9 + Math.random() * 1.6,
          width: 1.0 + Math.random() * 1.2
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
    const count = isBig ? 85 : 48;
    const spd = isBig ? 42 : 28;
    for (let i = 0; i < count; i++) {
      const col = i % 3 === 0 ? 0xffe599 : (i % 3 === 1 ? 0xff7b1a : 0xc92a2a);
      emit(
        pos.x, pos.y, pos.z,
        (Math.random() - 0.5) * spd * 2,
        (Math.random() - 0.5) * spd * 2,
        (Math.random() - 0.5) * spd * 2,
        0.32 + Math.random() * 0.48,
        isBig ? 130 : 90,
        col,
        nowSec,
        -10
      );
    }
    if (isBig) flash('rgba(255, 160, 60, 0.48)');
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

      // Speed lines / radial motion blur Level 6
      const alpha = enabled ? Math.min(0.42, Math.max(0, boostFactor * 0.58)) : 0;
      if (alpha > 0.04) {
        const cx = w / 2, cy = h * 0.46;
        const maxR = Math.hypot(cx, cy);
        speedCtx.strokeStyle = `rgba(255, 240, 210, ${alpha})`;
        speedLines.forEach(l => {
          l.dist += dt * l.speed * (0.9 + boostFactor * 1.8);
          if (l.dist > 1.08) l.dist = 0.28 + Math.random() * 0.20;
          const r1 = l.dist * maxR;
          const r2 = r1 + l.len * (0.6 + boostFactor * 1.1);
          speedCtx.lineWidth = l.width;
          speedCtx.beginPath();
          speedCtx.moveTo(cx + Math.cos(l.angle) * r1, cy + Math.sin(l.angle) * r1);
          speedCtx.lineTo(cx + Math.cos(l.angle) * r2, cy + Math.sin(l.angle) * r2);
          speedCtx.stroke();
        });

        // Subtle warm-blue cinematic edge tint saat ngebut
        const vig = speedCtx.createRadialGradient(cx, cy, maxR * 0.42, cx, cy, maxR * 0.98);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, `rgba(10, 22, 42, ${Math.min(0.28, boostFactor * 0.35)})`);
        speedCtx.fillStyle = vig;
        speedCtx.fillRect(0, 0, w, h);
      }
    }
  }

  return { init, setMode, resize, emit, explode, flash, flush, update };
})();
