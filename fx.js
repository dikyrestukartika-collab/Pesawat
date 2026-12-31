// fx.js — Sistem Partikel GPU, Ledakan Level 5, Flash & Speed Lines (Motion Blur Level 6)
window.SkyFX = (() => {
  const MAX_PARTICLES = 1400;
  let sceneRef = null, points = null;
  let posArr, colArr, sizeArr, velArr, lifeArr, maxLifeArr, gravArr;
  let writeIdx = 0;

  let flashEl = null, speedCanvas = null, speedCtx = null;
  let speedLines = [];

  function init(scene) {
    sceneRef = scene;
    posArr = new Float32Array(MAX_PARTICLES * 3);
    colArr = new Float32Array(MAX_PARTICLES * 3);
    sizeArr = new Float32Array(MAX_PARTICLES);
    velArr = new Float32Array(MAX_PARTICLES * 3);
    lifeArr = new Float32Array(MAX_PARTICLES);
    maxLifeArr = new Float32Array(MAX_PARTICLES);
    gravArr = new Float32Array(MAX_PARTICLES);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

    const mat = new THREE.PointsMaterial({
      size: 1.65,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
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
      for (let i = 0; i < 28; i++) {
        speedLines.push({
          angle: Math.random() * Math.PI * 2,
          dist: 0.25 + Math.random() * 0.55,
          len: 35 + Math.random() * 85,
          speed: 0.8 + Math.random() * 1.4
        });
      }
    }
  }

  function resize() {
    if (!speedCanvas) return;
    speedCanvas.width = window.innerWidth;
    speedCanvas.height = window.innerHeight;
  }

  function emit(x, y, z, vx, vy, vz, life, size, hexColor, nowSec = 0, grav = 0) {
    const i = writeIdx;
    writeIdx = (writeIdx + 1) % MAX_PARTICLES;

    posArr[i * 3] = x; posArr[i * 3 + 1] = y; posArr[i * 3 + 2] = z;
    velArr[i * 3] = vx; velArr[i * 3 + 1] = vy; velArr[i * 3 + 2] = vz;

    const c = new THREE.Color(hexColor);
    colArr[i * 3] = c.r; colArr[i * 3 + 1] = c.g; colArr[i * 3 + 2] = c.b;

    sizeArr[i] = size;
    lifeArr[i] = life;
    maxLifeArr[i] = life;
    gravArr[i] = grav;
  }

  function explode(pos, nowSec = 0, isBig = false) {
    const count = isBig ? 95 : 55;
    const spd = isBig ? 42 : 28;
    for (let i = 0; i < count; i++) {
      const col = i % 3 === 0 ? 0xfff3b0 : (i % 3 === 1 ? 0xff7b1a : 0xff2a00);
      emit(
        pos.x, pos.y, pos.z,
        (Math.random() - 0.5) * spd * 2,
        (Math.random() - 0.5) * spd * 2,
        (Math.random() - 0.5) * spd * 2,
        0.35 + Math.random() * 0.55,
        isBig ? 140 : 95,
        col,
        nowSec,
        -10
      );
    }
    if (isBig) flash('rgba(255, 160, 60, 0.55)');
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
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (lifeArr[i] > 0) {
        lifeArr[i] -= dt;
        velArr[i * 3 + 1] += gravArr[i] * dt;
        posArr[i * 3] += velArr[i * 3] * dt;
        posArr[i * 3 + 1] += velArr[i * 3 + 1] * dt;
        posArr[i * 3 + 2] += velArr[i * 3 + 2] * dt;
        if (lifeArr[i] <= 0) {
          posArr[i * 3 + 1] = -9999; // sembunyikan
        }
      }
    }
    flush();

    // Gambar speed lines / motion blur Level 6
    if (speedCtx && speedCanvas) {
      const w = speedCanvas.width, h = speedCanvas.height;
      speedCtx.clearRect(0, 0, w, h);
      const alpha = Math.min(0.45, Math.max(0, boostFactor * 0.65));
      if (alpha > 0.04) {
        const cx = w / 2, cy = h / 2;
        const maxR = Math.hypot(cx, cy);
        speedCtx.strokeStyle = `rgba(255, 245, 225, ${alpha})`;
        speedCtx.lineWidth = 1.6;
        speedLines.forEach(l => {
          l.dist += dt * l.speed * (0.8 + boostFactor * 1.6);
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

  return { init, resize, emit, explode, flash, flush, update };
})();
