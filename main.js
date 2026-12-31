// main.js — Versi Langsung Jalan (Tanpa Build / Tanpa dist/jet.js)
// Cocok langsung dengan pipeline.js, world.js, jet.js di repo GitHub kamu.
(() => {
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const gfxSettings = window.SkyPipeline ? SkyPipeline.loadSettings() : { preset: 'NORMAL', res: '720p', shadow: 'Hemat', particles: 'Normal' };
  if (window.SkyPipeline) SkyPipeline.setupRenderer(renderer, gfxSettings);
  else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  const scene = new THREE.Scene();
  if (window.SkyPipeline) SkyPipeline.setupAtmosphere(scene);
  else {
    scene.background = new THREE.Color(0x4a6990);
    scene.fog = new THREE.FogExp2(0xdcc0a0, 0.0011);
    scene.add(new THREE.HemisphereLight(0x9bc4f0, 0x201a16, 0.6));
    const d = new THREE.DirectionalLight(0xffcf94, 1.4);
    d.position.set(100, 60, -250);
    scene.add(d);
  }

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 1600);
  if (window.SkyWorld) SkyWorld.init(scene);

  const player = window.SkyJet ? SkyJet.buildJet(0xcbd5e1, 0x1d4ed8, true) : new THREE.Group();
  scene.add(player);

  // State
  let running = false, paused = false, sfxOn = true;
  let score = 0, wave = 1, armor = 100, heat = 0, flares = 5, flareTimer = 0;
  let px = 0, py = 12, pz = 0, vx = 0, vy = 0, roll = 0, rollSpin = 0;
  const SPEED = 95;
  const input = { x: 0, y: 0, fire: false };
  const keys = {};

  const bullets = [];
  const enemies = [];
  const particles = [];
  const bulletGeo = new THREE.BoxGeometry(0.28, 0.28, 4.2);
  const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfff08a });
  const partGeo = new THREE.BoxGeometry(0.9, 0.9, 0.9);

  // UI refs
  const uiScore = document.getElementById('uiScore');
  const uiWave = document.getElementById('uiWave');
  const uiFps = document.getElementById('uiFps');
  const uiArmorTxt = document.getElementById('uiArmorTxt');
  const uiArmorBar = document.getElementById('uiArmorBar');
  const uiHeatTxt = document.getElementById('uiHeatTxt');
  const uiHeatBar = document.getElementById('uiHeatBar');
  const uiFlareTxt = document.getElementById('uiFlareTxt');
  const uiFlarePips = [...document.querySelectorAll('#uiFlarePips .pip')];
  const uiSpeed = document.getElementById('uiSpeed');
  const warnEl = document.getElementById('warn');
  const reticleEl = document.getElementById('reticle');
  const overlay = document.getElementById('overlay');

  function updateHUD() {
    uiScore.textContent = Math.floor(score);
    uiWave.textContent = wave;
    uiArmorTxt.textContent = Math.round(armor) + '%';
    uiArmorBar.style.width = Math.max(0, armor) + '%';
    uiHeatTxt.textContent = Math.round(heat) + '%';
    uiHeatBar.style.width = Math.min(100, heat) + '%';
    uiFlareTxt.textContent = flares + '/5';
    uiFlarePips.forEach((p, i) => p.classList.toggle('on', i < flares));
  }

  function spawnEnemy() {
    const rc = window.SkyWorld ? SkyWorld.riverCenter(pz - 360) : 0;
    const e = window.SkyJet ? SkyJet.buildJet(0x334155, 0xef4444, false) : new THREE.Group();
    e.position.set(rc + (Math.random() - 0.5) * 44, 6 + Math.random() * 24, pz - 320 - Math.random() * 140);
    e.rotation.y = Math.PI;
    scene.add(e);
    enemies.push({ mesh: e, hp: 3, phase: Math.random() * Math.PI * 2 });
  }

  function spawnExplosion(pos, colorHex = 0xff8822, count = 12) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? colorHex : 0xffeeaa, transparent: true, opacity: 1 }));
      m.position.copy(pos);
      scene.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 32,
        vy: (Math.random() - 0.5) * 24 + 6,
        vz: (Math.random() - 0.5) * 32,
        life: 0.55 + Math.random() * 0.35
      });
    }
  }

  function fireBullet() {
    if (heat >= 98) return;
    heat = Math.min(100, heat + 7);
    const m = new THREE.Mesh(bulletGeo, bulletMat);
    m.position.set(px, py - 0.2, pz - 4);
    scene.add(m);
    bullets.push({ mesh: m, vz: -320, life: 1.4 });
  }

  function useFlare() {
    if (!running || paused || flares <= 0) return;
    flares--;
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 1 }));
      m.position.set(px + (Math.random() - 0.5) * 4, py - 1, pz + 3);
      scene.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 42,
        vy: -8 + Math.random() * 12,
        vz: -SPEED * 0.3,
        life: 0.9
      });
    }
    updateHUD();
  }

  // Controls
  const joy = document.getElementById('joy');
  const knob = document.getElementById('knob');
  let joyTid = null;
  function handleJoy(e) {
    const t = [...e.touches].find(x => x.identifier === joyTid);
    if (!t) return;
    const r = joy.getBoundingClientRect();
    const dx = t.clientX - (r.left + r.width / 2);
    const dy = t.clientY - (r.top + r.height / 2);
    const max = r.width * 0.38;
    const dist = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, dist / max);
    input.x = (dx / dist) * k;
    input.y = -(dy / dist) * k;
    knob.style.transform = `translate(${(dx / dist) * max * k}px, ${(dy / dist) * max * k}px)`;
  }
  joy.addEventListener('touchstart', e => { e.preventDefault(); joyTid = e.changedTouches[0].identifier; handleJoy(e); }, { passive: false });
  joy.addEventListener('touchmove', e => { e.preventDefault(); handleJoy(e); }, { passive: false });
  const endJoy = e => {
    if ([...e.changedTouches].some(x => x.identifier === joyTid)) {
      joyTid = null; input.x = 0; input.y = 0; knob.style.transform = '';
    }
  };
  joy.addEventListener('touchend', endJoy);
  joy.addEventListener('touchcancel', endJoy);

  const btnFire = document.getElementById('btnFire');
  btnFire.addEventListener('touchstart', e => { e.preventDefault(); input.fire = true; }, { passive: false });
  btnFire.addEventListener('touchend', () => input.fire = false);
  btnFire.addEventListener('mousedown', () => input.fire = true);
  btnFire.addEventListener('mouseup', () => input.fire = false);

  document.getElementById('btnFlare').addEventListener('touchstart', e => { e.preventDefault(); useFlare(); }, { passive: false });
  document.getElementById('btnFlare').addEventListener('click', useFlare);

  const triggerRoll = () => { if (rollSpin <= 0.1) rollSpin = Math.PI * 2; };
  document.getElementById('btnRoll').addEventListener('touchstart', e => { e.preventDefault(); triggerRoll(); }, { passive: false });
  document.getElementById('btnRoll').addEventListener('click', triggerRoll);

  document.getElementById('btnPause').addEventListener('click', () => {
    if (!running) return;
    paused = !paused;
    document.getElementById('btnPause').textContent = paused ? 'LANJUT' : 'PAUSE';
  });

  document.getElementById('btnSfx').addEventListener('click', () => {
    sfxOn = !sfxOn;
    document.getElementById('btnSfx').textContent = sfxOn ? 'SFX: ON' : 'SFX: OFF';
  });

  document.getElementById('btnPlay').addEventListener('click', () => {
    score = 0; wave = 1; armor = 100; heat = 0; flares = 5;
    px = 0; py = 12; pz = 0; vx = 0; vy = 0; roll = 0; rollSpin = 0;
    enemies.forEach(e => scene.remove(e.mesh)); enemies.length = 0;
    bullets.forEach(b => scene.remove(b.mesh)); bullets.length = 0;
    for (let i = 0; i < 3; i++) spawnEnemy();
    running = true; paused = false;
    overlay.style.display = 'none';
    updateHUD();
  });

  window.addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyF') useFlare(); if (e.code === 'Space') input.fire = true; });
  window.addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') input.fire = false; });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (window.SkyPipeline) SkyPipeline.applyResolution(renderer, gfxSettings.res);
    else renderer.setSize(window.innerWidth, window.innerHeight, false);
  });

  // Loop
  let last = performance.now(), fpsAcc = 0, fpsCnt = 0, fireCd = 0;
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    fpsAcc += dt; fpsCnt++;
    if (fpsAcc >= 0.4) {
      uiFps.textContent = Math.round(fpsCnt / fpsAcc);
      fpsAcc = 0; fpsCnt = 0;
    }

    if (paused) return;

    const ix = ((keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)) || input.x;
    const iy = ((keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0)) || input.y;

    if (running) {
      pz -= SPEED * dt;
      const rc = window.SkyWorld ? SkyWorld.riverCenter(pz) : 0;
      vx += (ix * 42 - vx) * Math.min(1, dt * 6);
      vy += (iy * 28 - vy) * Math.min(1, dt * 6);
      px += vx * dt;
      py = Math.max(-14, Math.min(48, py + vy * dt));

      // Jaga agar tetap di koridor lembah
      const dx = px - rc;
      if (Math.abs(dx) > 26) px = rc + Math.sign(dx) * 26;

      if (rollSpin > 0) {
        const step = Math.min(rollSpin, dt * 11);
        rollSpin -= step;
        roll += step;
      } else {
        roll += (-ix * 0.72 - roll) * Math.min(1, dt * 8);
      }

      warnEl.style.display = py < -6 ? 'block' : 'none';
      heat = Math.max(0, heat - dt * 22);
      if (flares < 5) {
        flareTimer += dt;
        if (flareTimer >= 5) { flareTimer = 0; flares++; }
      }
      fireCd -= dt;
      if (input.fire && fireCd <= 0) { fireBullet(); fireCd = 0.11; }

      uiSpeed.textContent = Math.round(800 + Math.abs(vx) * 2.2);
      updateHUD();
    } else {
      pz -= 45 * dt;
      const rc = window.SkyWorld ? SkyWorld.riverCenter(pz) : 0;
      px = rc + Math.sin(now * 0.0008) * 12;
      py = 12 + Math.cos(now * 0.001) * 4;
      roll = -Math.cos(now * 0.0008) * 0.35;
    }

    player.position.set(px, py, pz);
    player.rotation.set(iy * 0.25, 0, roll);

    camera.position.set(px * 0.78 + (window.SkyWorld ? SkyWorld.riverCenter(pz) * 0.22 : 0), py + 6.5, pz + 20);
    camera.lookAt(px, py + 1.2, pz - 45);

    if (window.SkyWorld) SkyWorld.update(scene, camera, pz, dt, 1.0);

    // Bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.mesh.position.z += b.vz * dt;
      b.life -= dt;
      let hit = false;
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (b.mesh.position.distanceTo(e.mesh.position) < 6.5) {
          hit = true;
          e.hp--;
          if (e.hp <= 0) {
            spawnExplosion(e.mesh.position, 0xff7722, 16);
            scene.remove(e.mesh);
            enemies.splice(j, 1);
            score += 100;
            wave = 1 + Math.floor(score / 500);
          }
          break;
        }
      }
      if (hit || b.life <= 0) {
        scene.remove(b.mesh);
        bullets.splice(i, 1);
      }
    }

    // Enemies + reticle
    let nearest = null, minD = Infinity;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.mesh.position.z -= (SPEED * 0.58) * dt;
      e.mesh.position.x += Math.sin(now * 0.0015 + e.phase) * 14 * dt;
      const d = pz - e.mesh.position.z;
      if (d > 0 && d < minD) { minD = d; nearest = e; }
      if (e.mesh.position.z > pz + 25) {
        scene.remove(e.mesh);
        enemies.splice(i, 1);
      }
    }
    if (running && enemies.length < Math.min(2 + wave, 6)) spawnEnemy();

    if (running && nearest) {
      const p = nearest.mesh.position.clone().project(camera);
      if (p.z < 1) {
        reticleEl.style.display = 'block';
        reticleEl.style.left = ((p.x * 0.5 + 0.5) * window.innerWidth) + 'px';
        reticleEl.style.top = ((-p.y * 0.5 + 0.5) * window.innerHeight) + 'px';
      } else reticleEl.style.display = 'none';
    } else reticleEl.style.display = 'none';

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.material.opacity = Math.max(0, p.life);
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
