// main.js — Asli Kamu (Full Fitur GFX, Auto-Lock, Flare, Roll) + BGM music.m4a & Polish Sinematik
(() => {
  const gfxSettings = window.SkyPipeline ? SkyPipeline.loadSettings() : {
    preset: 'NORMAL', res: '720p', shadow: 'Hemat', particles: 'Normal', aa: true
  };

  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !!gfxSettings.aa,
    powerPreference: 'high-performance'
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 1200);

  let gfxQuality = 0.95;
  if (window.SkyPipeline) {
    gfxQuality = SkyPipeline.applyAll(renderer, scene, gfxSettings);
    SkyPipeline.setupAtmosphere(scene);
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    scene.fog = new THREE.FogExp2(0xc9b09a, 0.00125);
  }

  // Sedikit polish eksposur & rim light sinematik
  if (renderer.toneMappingExposure) renderer.toneMappingExposure = Math.max(renderer.toneMappingExposure, 0.96);
  const rimLight = new THREE.DirectionalLight(0xffb870, 0.65);
  rimLight.position.set(-80, 45, 90);
  scene.add(rimLight);

  if (window.SkyFX && SkyFX.init) {
    SkyFX.init(scene);
    if (SkyFX.setMode) SkyFX.setMode(gfxSettings.particles);
  }
  if (window.SkySplash && SkySplash.init) SkySplash.init(scene);
  if (window.SkyWorld && SkyWorld.init) SkyWorld.init(scene);

  // --- Integrasi BGM music.m4a (otomatis cek sfx/music.m4a lalu music.m4a) ---
  let bgmOn = true;
  const bgm = new Audio('sfx/music.m4a');
  bgm.loop = true;
  bgm.volume = 0.35;
  bgm.addEventListener('error', () => {
    if (bgm.src.includes('sfx/music.m4a')) {
      bgm.src = 'music.m4a';
    }
  });
  function syncBgm(shouldPlay) {
    if (!bgmOn || !shouldPlay) { bgm.pause(); return; }
    bgm.play().catch(() => {});
  }

  function createJet(primaryHex, accentHex, isPlayer) {
    if (window.SkyJet && SkyJet.buildJet) return SkyJet.buildJet(primaryHex, accentHex, isPlayer);
    if (window.SkyWorld && SkyWorld.buildJet) return SkyWorld.buildJet(primaryHex, accentHex, isPlayer);
    return new THREE.Mesh(new THREE.BoxGeometry(3, 1, 5), new THREE.MeshStandardMaterial({ color: accentHex }));
  }

  function getMissileTexture() {
    if (window.SkyWorld && typeof SkyWorld.getMissileTex === 'function') return SkyWorld.getMissileTex();
    if (window.SkyTextures && typeof SkyTextures.createMissileTex === 'function') return SkyTextures.createMissileTex();
    return null;
  }

  const player = createJet(0xdbe3ec, 0x1652c0, true);
  scene.add(player);

  const shadowGeo = new THREE.CircleGeometry(4.2, 16);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x050b14, transparent: true, opacity: 0.4, depthWrite: false });
  const jetShadow = new THREE.Mesh(shadowGeo, shadowMat);
  jetShadow.scale.set(1.15, 1, 1.35);
  scene.add(jetShadow);

  // Modal Pengaturan Grafik
  const gfxModal = document.getElementById('gfx-modal');
  const btnGfxOpen = document.getElementById('btn-gfx-open');
  const btnGfxClose = document.getElementById('btn-gfx-close');

  function syncGfxButtons() {
    document.querySelectorAll('.gfx-opts').forEach(group => {
      const key = group.dataset.key;
      const cur = String(gfxSettings[key]);
      group.querySelectorAll('.gfx-opt').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.val === cur);
      });
    });
    jetShadow.visible = (gfxSettings.shadow !== 'Mati') && !gameOver;
  }

  if (btnGfxOpen && gfxModal) {
    btnGfxOpen.addEventListener('click', () => {
      syncGfxButtons();
      gfxModal.classList.add('open');
    });
    btnGfxClose.addEventListener('click', () => {
      gfxModal.classList.remove('open');
    });
    document.querySelectorAll('.gfx-opts').forEach(group => {
      const key = group.dataset.key;
      group.querySelectorAll('.gfx-opt').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.val;
          if (key === 'aa') {
            const newAa = (val === 'true');
            if (newAa !== gfxSettings.aa) {
              gfxSettings.aa = newAa;
              if (window.SkyPipeline) SkyPipeline.saveSettings(gfxSettings);
              location.reload();
              return;
            }
          } else {
            gfxSettings[key] = val;
            if (window.SkyPipeline) {
              SkyPipeline.saveSettings(gfxSettings);
              gfxQuality = SkyPipeline.applyAll(renderer, scene, gfxSettings);
            }
            if (key === 'particles' && window.SkyFX && SkyFX.setMode) {
              SkyFX.setMode(val);
            }
            syncGfxButtons();
          }
        });
      });
    });
  }

  let playing = false, paused = false, dying = false, gameOver = false;
  let score = 0, wave = 1, armor = 100, flares = 5, flareTimer = 0;
  let bestScore = parseInt(localStorage.getItem('skystrike_best') || '0', 10);
  const bestEl = document.getElementById('best-val');
  if (bestEl) bestEl.textContent = bestScore;

  let weaponHeat = 0, overheatCd = 0, flareCd = 0;
  let worldZ = 0, offsetX = 0, offsetY = 4, shake = 0;
  let fireCd = 0, spawnCd = 0, beepCd = 0, lowArmorCd = 0, splashCd = 0;
  let rollTimer = 0, rollCd = 0, rollDir = 1, iFrameTimer = 0, hitSmokeTimer = 0;
  let lockTarget = null, lockCharge = 0;
  const LOCK_TIME_REQUIRED = 0.65;

  const bullets = [], enemies = [], missiles = [], flareObjs = [], debrisObjs = [], keys = {};
  let ix = 0, iy = 0, firing = false;

  const overlay = document.getElementById('overlay');
  const ovTitle = document.getElementById('ov-title');
  const ovMsg   = document.getElementById('ov-msg');
  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnRoll  = document.getElementById('btn-roll');
  const btnFlare = document.getElementById('btn-flare');
  const btnFire  = document.getElementById('btn-fire');
  const cdRollEl = document.getElementById('cd-roll');
  const cdFlareEl = document.getElementById('cd-flare');
  const cdFireEl  = document.getElementById('cd-fire');
  const reticle = document.getElementById('reticle');
  const lockDistEl = document.getElementById('lock-dist');
  const warnBanner = document.getElementById('warn-banner');
  const missileDistEl = document.getElementById('missile-dist');
  const warnWater = document.getElementById('warn-water');

  function vib(pattern) { if (navigator.vibrate) navigator.vibrate(pattern); }
  function safeSound(fnName, ...args) { if (window.SkySound && typeof SkySound[fnName] === 'function') SkySound[fnName](...args); }
  function riverCenter(z) { return (window.SkyWorld && typeof SkyWorld.riverCenter === 'function') ? SkyWorld.riverCenter(z) : 0; }
  function riverSlope(z) { return (window.SkyWorld && typeof SkyWorld.riverSlope === 'function') ? SkyWorld.riverSlope(z) : 0; }

  function updateHud() {
    document.getElementById('score-val').textContent = score;
    document.getElementById('wave-val').textContent = wave;
    document.getElementById('armor-txt').textContent = `${armor}%`;
    document.getElementById('armor-bar').style.width = `${armor}%`;
    document.getElementById('flare-txt').textContent = `${flares}/5`;
    document.querySelectorAll('#flare-dots .f-dot').forEach((d, i) => d.classList.toggle('on', i < flares));
    const heatPct = Math.round(weaponHeat * 100);
    document.getElementById('heat-txt').textContent = overheatCd > 0 ? 'PANAS!' : `${heatPct}%`;
    document.getElementById('heat-bar').style.width = `${Math.min(100, heatPct)}%`;
  }

  function updateCooldownUI() {
    if (rollCd > 0) { btnRoll.classList.add('cd'); cdRollEl.textContent = `${rollCd.toFixed(1)}s`; } else btnRoll.classList.remove('cd');
    if (flareCd > 0 || flares <= 0) {
      btnFlare.classList.add('cd');
      cdFlareEl.textContent = flareCd > 0 ? `${flareCd.toFixed(1)}s` : `${(5 - flareTimer).toFixed(1)}s`;
    } else btnFlare.classList.remove('cd');
    if (overheatCd > 0) { btnFire.classList.add('cd'); cdFireEl.textContent = `${overheatCd.toFixed(1)}s`; } else btnFire.classList.remove('cd');
  }

  function showGameOver(reason = 'Pesawat hancur!') {
    playing = false; paused = false; dying = false; gameOver = true; firing = false;
    safeSound('stopShoot'); syncBgm(false);
    player.visible = false; jetShadow.visible = false;
    if (btnPause) btnPause.textContent = 'PAUSE';
    if (score > bestScore) { bestScore = score; localStorage.setItem('skystrike_best', String(bestScore)); }
    ovTitle.textContent = 'MISI SELESAI';
    ovMsg.innerHTML = `${reason} Skor akhir: <b>${score}</b> (Wave ${wave}). Rekor terbaik: <b>${bestScore}</b>.`;
    btnStart.textContent = 'MULAI ULANG';
    overlay.classList.remove('hidden'); overlay.style.display = 'flex';
  }

  function togglePause() {
    if (!playing || gameOver) return;
    paused = !paused;
    if (btnPause) btnPause.textContent = paused ? 'LANJUT' : 'PAUSE';
    if (paused) {
      firing = false; safeSound('stopShoot'); safeSound('updateEngine', 1.0, false); syncBgm(false);
      ovTitle.textContent = 'JEDA'; ovMsg.innerHTML = `Permainan dijeda. Skor: <b>${score}</b> (Wave ${wave}).`;
      btnStart.textContent = 'LANJUTKAN'; overlay.classList.remove('hidden'); overlay.style.display = 'flex';
    } else {
      syncBgm(true);
      overlay.classList.add('hidden'); overlay.style.display = 'none'; lastT = performance.now();
    }
  }

  function startGame() {
    if (paused) { togglePause(); return; }
    safeSound('init'); syncBgm(true);
    playing = true; paused = false; dying = false; gameOver = false;
    score = 0; wave = 1; armor = 100; flares = 5; flareTimer = 0;
    weaponHeat = 0; overheatCd = 0; flareCd = 0;
    rollTimer = 0; rollCd = 0; iFrameTimer = 0; hitSmokeTimer = 0;
    lockTarget = null; lockCharge = 0; offsetX = 0; offsetY = 4; spawnCd = 0.8;
    player.visible = true; jetShadow.visible = (gfxSettings.shadow !== 'Mati');
    if (btnPause) btnPause.textContent = 'PAUSE';
    enemies.forEach(e => scene.remove(e.mesh)); enemies.length = 0;
    bullets.forEach(b => scene.remove(b.mesh)); bullets.length = 0;
    missiles.forEach(m => scene.remove(m.mesh)); missiles.length = 0;
    flareObjs.forEach(f => scene.remove(f.mesh)); flareObjs.length = 0;
    debrisObjs.forEach(d => scene.remove(d.mesh)); debrisObjs.length = 0;
    updateHud(); updateCooldownUI();
    overlay.classList.add('hidden'); overlay.style.display = 'none';
    lastT = performance.now();
  }

  btnStart.addEventListener('click', startGame);
  btnStart.addEventListener('touchstart', e => { e.preventDefault(); startGame(); }, { passive: false });
  if (btnPause) {
    btnPause.addEventListener('click', togglePause);
    btnPause.addEventListener('touchstart', e => { e.preventDefault(); togglePause(); }, { passive: false });
  }

  const joy = document.getElementById('joy'), knob = document.getElementById('knob');
  let joyId = null, jx = 0, jy = 0;
  joy.addEventListener('touchstart', e => {
    e.preventDefault();
    const t = e.changedTouches[0]; joyId = t.identifier;
    const r = joy.getBoundingClientRect(); jx = r.left + r.width / 2; jy = r.top + r.height / 2;
  }, { passive: false });
  window.addEventListener('touchmove', e => {
    if (joyId === null) return;
    for (const t of e.changedTouches) if (t.identifier === joyId) {
      let dx = t.clientX - jx, dy = t.clientY - jy, d = Math.hypot(dx, dy);
      if (d > 36) { dx = dx / d * 36; dy = dy / d * 36; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      ix = dx / 36; iy = dy / 36;
    }
  }, { passive: false });
  const endJ = e => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; ix = iy = 0; knob.style.transform = 'translate(0,0)'; } };
  window.addEventListener('touchend', endJ); window.addEventListener('touchcancel', endJ);

  btnFire.addEventListener('touchstart', e => { e.preventDefault(); firing = true; }, { passive: false });
  btnFire.addEventListener('touchend', () => { firing = false; safeSound('stopShoot'); });
  btnFire.addEventListener('touchcancel', () => { firing = false; safeSound('stopShoot'); });
  btnFire.addEventListener('mousedown', () => firing = true);
  window.addEventListener('mouseup', () => { firing = false; safeSound('stopShoot'); });

  function createFlareRocketMesh() {
    const g = new THREE.Group();
    const mTex = getMissileTexture();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 1.9, 8).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: mTex, color: mTex ? 0xffffff : 0xe2e8f0, roughness: 0.3, metalness: 0.72, emissive: 0x331400 })
    );
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    nose.position.z = 1.25;
    const fin1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.45), new THREE.MeshBasicMaterial({ color: 0xe63946 })); fin1.position.z = -0.65;
    const fin2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.45), new THREE.MeshBasicMaterial({ color: 0xe63946 })); fin2.position.z = -0.65;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfff0a8 })); flame.position.z = -1.1;
    g.add(body, nose, fin1, fin2, flame);
    return g;
  }

  function triggerFlare() {
    if (!playing || paused || dying || gameOver || flares <= 0 || flareCd > 0) return;
    flares--; flareCd = 0.8; safeSound('flare'); vib(35);
    if (window.SkyFX) SkyFX.flash('rgba(255,215,110,0.4)');
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const mesh = createFlareRocketMesh();
      mesh.position.set(player.position.x + side * 2.6, player.position.y - 0.4, player.position.z - 2.0);
      scene.add(mesh);
      flareObjs.push({
        mesh, targetEnemy: enemies[i % enemies.length] || null,
        vx: side * (16 + Math.random() * 10), vy: 4 + Math.random() * 4, vz: -180,
        dir: new THREE.Vector3(side * 0.2, 0.05, -1).normalize(), life: 3.2
      });
    }
    missiles.forEach((m, idx) => { m.diverted = true; m.targetFlare = flareObjs[flareObjs.length - 1 - (idx % Math.min(4, flareObjs.length))]; });
    updateHud(); updateCooldownUI();
  }
  btnFlare.addEventListener('click', triggerFlare);
  btnFlare.addEventListener('touchstart', e => { e.preventDefault(); triggerFlare(); }, { passive: false });

  function triggerRoll() {
    if (!playing || paused || dying || gameOver || rollCd > 0) return;
    rollTimer = 0.65; iFrameTimer = 1.05; rollCd = 1.6;
    rollDir = ix < -0.1 ? -1 : (ix > 0.1 ? 1 : (Math.random() < 0.5 ? -1 : 1));
    safeSound('roll'); vib(25); updateCooldownUI();
  }
  btnRoll.addEventListener('click', triggerRoll);
  btnRoll.addEventListener('touchstart', e => { e.preventDefault(); triggerRoll(); }, { passive: false });

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    if (e.code === 'KeyF') triggerFlare();
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerRoll();
    if (e.code === 'KeyM') {
      const on = (window.SkySound && SkySound.toggle) ? SkySound.toggle() : !bgmOn;
      bgmOn = on; syncBgm(playing && !paused && !gameOver);
      document.getElementById('btn-sfx').textContent = `SFX: ${on ? 'ON' : 'OFF'}`;
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') safeSound('stopShoot'); });

  document.getElementById('btn-sfx').addEventListener('click', e => {
    const on = (window.SkySound && SkySound.toggle) ? SkySound.toggle() : !bgmOn;
    bgmOn = on; syncBgm(playing && !paused && !gameOver);
    e.target.textContent = `SFX: ${on ? 'ON' : 'OFF'}`;
  });

  function createMissileMesh() {
    const g = new THREE.Group();
    const mTex = getMissileTexture();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.24, 2.3, 8).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: mTex, color: mTex ? 0xffffff : 0xe2e8f0, roughness: 0.35, metalness: 0.65 })
    );
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b3b })); tip.position.z = 1.5;
    const fin1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.55), new THREE.MeshBasicMaterial({ color: 0x334155 })); fin1.position.z = -0.78;
    const fin2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.55), new THREE.MeshBasicMaterial({ color: 0x334155 })); fin2.position.z = -0.78;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffa640 })); glow.position.z = -1.25;
    g.add(body, tip, fin1, fin2, glow);
    return g;
  }

  function spawnDebris(pos) {
    const matDark = new THREE.MeshStandardMaterial({ color: 0x3b3532, metalness: 0.6, roughness: 0.5 });
    const matRed  = new THREE.MeshStandardMaterial({ color: 0x8b2626, metalness: 0.5, roughness: 0.5 });
    for (let i = 0; i < 6; i++) {
      const w = 0.6 + Math.random() * 1.4, h = 0.2 + Math.random() * 0.4, d = 0.8 + Math.random() * 1.6;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), i % 2 === 0 ? matDark : matRed);
      mesh.position.copy(pos); scene.add(mesh);
      debrisObjs.push({
        mesh, vx: (Math.random() - 0.5) * 26, vy: 6 + Math.random() * 14, vz: (Math.random() - 0.5) * 26,
        rx: (Math.random() - 0.5) * 8, ry: (Math.random() - 0.5) * 8, rz: (Math.random() - 0.5) * 8, life: 2.2
      });
    }
  }

  function spawnEnemy() {
    const zSpawn = worldZ - 260;
    const mesh = createJet(0xe5e7eb, 0xc0392b, false);
    mesh.rotation.y = Math.PI;
    mesh.position.set(riverCenter(zSpawn) + (Math.random() - 0.5) * 26, -4 + Math.random() * 20, zSpawn);
    scene.add(mesh);
    enemies.push({ mesh, hp: 2, fireCd: 1.8 + Math.random() * 1.4, phase: Math.random() * 6 });
  }

  function shootPlayer() {
    if (overheatCd > 0) return;
    safeSound('shoot');
    shake = Math.max(shake, 0.08);
    weaponHeat = Math.min(1.0, weaponHeat + 0.085);
    if (weaponHeat >= 1.0) { overheatCd = 2.0; firing = false; safeSound('stopShoot'); }
    const isLocked = lockTarget && lockCharge >= LOCK_TIME_REQUIRED && lockTarget.mesh.parent;
    for (const s of [-1.45, 1.45]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 4.2), new THREE.MeshBasicMaterial({ color: isLocked ? 0x38e8ff : 0xffe066 }));
      m.position.set(player.position.x + s, player.position.y, player.position.z - 2.6);
      scene.add(m);
      bullets.push({ mesh: m, target: isLocked ? lockTarget : null, life: 1.8 });
    }
  }

  function triggerPlayerDeath(nowSec, reason) {
    if (gameOver) return;
    armor = 0; updateHud(); safeSound('boom'); vib([120, 60, 200]);
    if (window.SkyFX) { SkyFX.flash('rgba(255,90,40,0.52)'); SkyFX.explode(player.position, nowSec, true); }
    if (window.SkySplash && offsetY <= -22) SkySplash.spawn(player.position.x, -25.2, player.position.z, 20, 1.4);
    spawnDebris(player.position); shake = 2.4; showGameOver(reason);
  }

  let lastT = performance.now(), fAcc = 0, fCnt = 0;
  const BASE_SPEED = 88, tmpNoz = new THREE.Vector3(), tmpDir = new THREE.Vector3(), projVec = new THREE.Vector3();

  function loop(now) {
    requestAnimationFrame(loop);
    if (paused) return;

    const dt = Math.min((now - lastT) / 1000, 0.05);
    const nowSec = now / 1000;
    lastT = now;

    fAcc += dt; fCnt++;
    if (fAcc >= 0.5) { document.getElementById('fps-val').textContent = Math.round(fCnt / fAcc); fAcc = 0; fCnt = 0; }

    let mx = ix, my = iy;
    if (keys['KeyA'] || keys['ArrowLeft']) mx = -1;
    if (keys['KeyD'] || keys['ArrowRight']) mx = 1;
    if (keys['KeyW'] || keys['ArrowUp']) my = -1;
    if (keys['KeyS'] || keys['ArrowDown']) my = 1;

    const speedFactor = 1.0 + Math.max(0, my) * 0.35 + Math.abs(mx) * 0.08 + (rollTimer > 0 ? 0.18 : 0);
    const speed = gameOver ? 0 : BASE_SPEED * speedFactor;
    document.getElementById('spd-val').textContent = gameOver ? 0 : Math.round(824 * speedFactor);
    safeSound('updateEngine', speedFactor, playing && !gameOver);

    worldZ -= speed * dt;
    if (window.SkyWorld && SkyWorld.update) SkyWorld.update(scene, camera, worldZ, dt, gameOver ? 0.15 : 1.55 * speedFactor);
    if (window.SkySplash) SkySplash.update(dt);

    for (let i = debrisObjs.length - 1; i >= 0; i--) {
      const d = debrisObjs[i]; d.life -= dt; d.vy -= 36 * dt;
      d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.rx * dt; d.mesh.rotation.y += d.ry * dt; d.mesh.rotation.z += d.rz * dt;
      if (d.mesh.position.y < -25.4 && d.mesh.position.y > -27 && window.SkySplash) SkySplash.spawn(d.mesh.position.x, -25.2, d.mesh.position.z, 6, 0.9);
      if (Math.random() < 0.35 * gfxQuality && window.SkyFX) SkyFX.emit(d.mesh.position.x, d.mesh.position.y, d.mesh.position.z, 0, 2, 0, 0.5, 65, 0x555555, nowSec, 2);
      if (d.life <= 0 || d.mesh.position.y < -27) { scene.remove(d.mesh); debrisObjs.splice(i, 1); }
    }

    for (let i = flareObjs.length - 1; i >= 0; i--) {
      const f = flareObjs[i]; f.life -= dt;
      if (f.targetEnemy && f.targetEnemy.mesh.parent) {
        tmpDir.copy(f.targetEnemy.mesh.position).sub(f.mesh.position).normalize();
        f.dir.lerp(tmpDir, Math.min(1, dt * 8.5)).normalize();
        f.mesh.position.addScaledVector(f.dir, (speed + 195) * dt);
        f.mesh.lookAt(f.targetEnemy.mesh.position);
        if (f.mesh.position.distanceTo(f.targetEnemy.mesh.position) < 6.0) {
          safeSound('boom'); vib(45); shake = 0.85;
          if (window.SkyFX) SkyFX.explode(f.targetEnemy.mesh.position, nowSec, false);
          spawnDebris(f.targetEnemy.mesh.position);
          const idx = enemies.indexOf(f.targetEnemy);
          if (idx !== -1) {
            scene.remove(f.targetEnemy.mesh); enemies.splice(idx, 1); score += 100;
            if (lockTarget === f.targetEnemy) { lockTarget = null; lockCharge = 0; }
            const nw = 1 + Math.floor(score / 600);
            if (nw > wave) { wave = nw; armor = Math.min(100, armor + 15); }
            updateHud();
          }
          scene.remove(f.mesh); flareObjs.splice(i, 1); continue;
        }
      } else {
        f.mesh.position.x += f.vx * dt; f.mesh.position.y += f.vy * dt; f.mesh.position.z -= (speed + 155) * dt;
      }
      if (Math.random() < 0.7 * gfxQuality && window.SkyFX) SkyFX.emit(f.mesh.position.x, f.mesh.position.y, f.mesh.position.z, (Math.random()-0.5)*3, (Math.random()-0.5)*3, 0, 0.45, 95, 0xffb703, nowSec, 1);
      if (f.life <= 0) { scene.remove(f.mesh); flareObjs.splice(i, 1); }
    }

    if (playing && !gameOver) {
      if (iFrameTimer > 0) iFrameTimer = Math.max(0, iFrameTimer - dt);
      if (hitSmokeTimer > 0) hitSmokeTimer = Math.max(0, hitSmokeTimer - dt);
      if (rollCd > 0) rollCd = Math.max(0, rollCd - dt);
      if (flareCd > 0) flareCd = Math.max(0, flareCd - dt);
      if (overheatCd > 0) { overheatCd = Math.max(0, overheatCd - dt); weaponHeat = Math.max(0, overheatCd / 2.0); }
      else if (!firing && !keys['Space']) weaponHeat = Math.max(0, weaponHeat - dt * 0.42);

      if (rollTimer > 0) { rollTimer = Math.max(0, rollTimer - dt); offsetX = THREE.MathUtils.clamp(offsetX + rollDir * 36 * dt, -18, 18); }
      else offsetX = THREE.MathUtils.clamp(offsetX + mx * 30 * dt, -18, 18);
      offsetY = THREE.MathUtils.clamp(offsetY - my * 22 * dt, -24.5, 24);

      warnWater.style.display = (offsetY < -14.5) ? 'block' : 'none';
      if (offsetY < -17.5 && window.SkySplash) {
        splashCd -= dt;
        if (splashCd <= 0) { SkySplash.spawn(player.position.x, -25.2, player.position.z + 1.5, 5, 0.75); splashCd = 0.08; }
      }
      if (offsetY <= -24.2) triggerPlayerDeath(nowSec, 'Pesawat jatuh ke sungai!');
      if (armor <= 25 && !gameOver) { lowArmorCd -= dt; if (lowArmorCd <= 0) { safeSound('lowArmor'); lowArmorCd = 0.85; } }

      let nearest = null, nearestDist = 175;
      for (const en of enemies) {
        const dz = player.position.z - en.mesh.position.z;
        if (dz > 12 && dz < nearestDist) { nearestDist = dz; nearest = en; }
      }
      if (nearest) {
        if (lockTarget !== nearest) { lockTarget = nearest; lockCharge = 0; }
        const wasLocked = lockCharge >= LOCK_TIME_REQUIRED;
        lockCharge = Math.min(LOCK_TIME_REQUIRED, lockCharge + dt);
        if (!wasLocked && lockCharge >= LOCK_TIME_REQUIRED) safeSound('lockOk');
        projVec.copy(lockTarget.mesh.position).project(camera);
        if (projVec.z < 1) {
          reticle.style.left = `${(projVec.x * 0.5 + 0.5) * window.innerWidth}px`;
          reticle.style.top = `${(-projVec.y * 0.5 + 0.5) * window.innerHeight}px`;
        }
        lockDistEl.textContent = `${Math.round(nearestDist)}m`;
      } else {
        lockTarget = null; lockCharge = 0; reticle.style.left = '50%'; reticle.style.top = '44%';
      }
      reticle.classList.toggle('locked', lockTarget !== null && lockCharge >= LOCK_TIME_REQUIRED);

      fireCd -= dt;
      if ((firing || keys['Space']) && fireCd <= 0 && overheatCd <= 0) { shootPlayer(); fireCd = 0.14; }
      if (flares < 5) { flareTimer += dt; if (flareTimer >= 5.0) { flareTimer = 0; flares++; updateHud(); } }
      spawnCd -= dt;
      if (spawnCd <= 0) { spawnEnemy(); spawnCd = Math.max(1.2, 2.7 - wave * 0.16); }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.life -= dt;
        if (b.target && b.target.mesh.parent) {
          tmpDir.copy(b.target.mesh.position).sub(b.mesh.position).normalize();
          b.mesh.position.addScaledVector(tmpDir, (speed + 230) * dt);
          b.mesh.lookAt(b.target.mesh.position);
        } else b.mesh.position.z -= (speed + 210) * dt;
        let hit = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const en = enemies[j];
          if (b.mesh.position.distanceTo(en.mesh.position) < 6.2) {
            en.hp--; hit = true; safeSound('hit'); vib(18);
            if (window.SkyFX) for (let k = 0; k < 4; k++) SkyFX.emit(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, (Math.random()-0.5)*28, (Math.random()-0.5)*28, (Math.random()-0.5)*28, 0.28, 70, 0xffb703, nowSec, -20);
            if (en.hp <= 0) {
              safeSound('boom'); vib(55); shake = 1.0;
              if (window.SkyFX) SkyFX.explode(en.mesh.position, nowSec, false);
              spawnDebris(en.mesh.position); scene.remove(en.mesh); enemies.splice(j, 1); score += 100;
              if (lockTarget === en) { lockTarget = null; lockCharge = 0; }
              const nw = 1 + Math.floor(score / 600);
              if (nw > wave) { wave = nw; armor = Math.min(100, armor + 15); }
              updateHud();
            }
            break;
          }
        }
        if (hit || b.life <= 0) { scene.remove(b.mesh); bullets.splice(i, 1); }
      }

      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i]; en.phase += dt * 1.4;
        en.mesh.position.z += (speed * 0.45 - speed) * dt;
        en.mesh.position.x = riverCenter(en.mesh.position.z) + Math.sin(en.phase) * 14;
        if (iFrameTimer <= 0 && en.mesh.position.distanceTo(player.position) < 4.5) {
          safeSound('boom'); if (window.SkyFX) SkyFX.explode(en.mesh.position, nowSec, false); spawnDebris(en.mesh.position);
          scene.remove(en.mesh); enemies.splice(i, 1);
          armor = Math.max(0, armor - 35); hitSmokeTimer = 3.0; shake = 1.8; vib([80, 40, 120]); updateHud();
          if (armor <= 0) { triggerPlayerDeath(nowSec, 'Bertabrakan dengan jet musuh!'); break; }
          continue;
        }
        en.fireCd -= dt;
        if (en.fireCd <= 0 && en.mesh.position.z < player.position.z - 55) {
          en.fireCd = Math.max(2.6, 4.0 - wave * 0.12);
          const m = createMissileMesh(); m.position.copy(en.mesh.position); scene.add(m);
          missiles.push({ mesh: m, dir: new THREE.Vector3(0, 0, 1), diverted: false, targetFlare: null, life: 5.5 });
        }
        if (en.mesh.position.z > worldZ + 30) { scene.remove(en.mesh); enemies.splice(i, 1); }
      }

      let incoming = false, closestMissileDist = Infinity;
      for (let i = missiles.length - 1; i >= 0; i--) {
        const ms = missiles[i]; ms.life -= dt;
        if (Math.random() < 0.55 * gfxQuality && window.SkyFX) SkyFX.emit(ms.mesh.position.x, ms.mesh.position.y, ms.mesh.position.z, 0, 0, 0, 0.4, 52, 0xd8d8d8, nowSec, 2);
        if (!ms.diverted && rollTimer > 0 && ms.mesh.position.distanceTo(player.position) < 28) { ms.diverted = true; ms.targetFlare = null; }
        if (!ms.diverted) {
          incoming = true;
          const d = ms.mesh.position.distanceTo(player.position);
          if (d < closestMissileDist) closestMissileDist = d;
          tmpDir.copy(player.position).sub(ms.mesh.position).normalize();
          ms.dir.lerp(tmpDir, Math.min(1, dt * 2.2)).normalize();
          ms.mesh.position.addScaledVector(ms.dir, (speed * 0.72 + 12) * dt);
          ms.mesh.lookAt(ms.mesh.position.x + ms.dir.x * 10, ms.mesh.position.y + ms.dir.y * 10, ms.mesh.position.z + ms.dir.z * 10);
        } else if (ms.targetFlare && ms.targetFlare.mesh.parent) {
          tmpDir.copy(ms.targetFlare.mesh.position).sub(ms.mesh.position).normalize();
          ms.dir.lerp(tmpDir, Math.min(1, dt * 6.5)).normalize();
          ms.mesh.position.addScaledVector(ms.dir, (speed + 38) * dt);
          ms.mesh.lookAt(ms.targetFlare.mesh.position);
          if (ms.mesh.position.distanceTo(ms.targetFlare.mesh.position) < 4.0) {
            safeSound('boom'); if (window.SkyFX) SkyFX.explode(ms.mesh.position, nowSec, false);
            scene.remove(ms.mesh); missiles.splice(i, 1); continue;
          }
        } else { ms.mesh.position.y -= 18 * dt; ms.mesh.position.z += 35 * dt; }

        if (!ms.diverted && iFrameTimer <= 0 && ms.mesh.position.distanceTo(player.position) < 2.6) {
          armor = Math.max(0, armor - 25); hitSmokeTimer = 3.5; safeSound('boom'); vib(90); shake = 1.4;
          if (window.SkyFX) { SkyFX.flash('rgba(255,60,40,0.42)'); SkyFX.explode(player.position, nowSec, false); }
          scene.remove(ms.mesh); missiles.splice(i, 1); updateHud();
          if (armor <= 0) { triggerPlayerDeath(nowSec, 'Pesawat hancur terkena rudal!'); break; }
          continue;
        }
        if (ms.life <= 0 || ms.mesh.position.z > worldZ + 32) { scene.remove(ms.mesh); missiles.splice(i, 1); }
      }
      warnBanner.style.display = incoming ? 'block' : 'none';
      if (incoming && closestMissileDist < Infinity) {
        missileDistEl.textContent = Math.round(closestMissileDist);
        beepCd -= dt; if (beepCd <= 0) { safeSound('beep'); beepCd = Math.max(0.14, closestMissileDist / 260); }
      }
      updateHud(); updateCooldownUI();
    } else {
      reticle.classList.remove('locked'); reticle.style.left = '50%'; reticle.style.top = '44%';
      warnBanner.style.display = 'none'; warnWater.style.display = 'none';
    }

    const rcNow = riverCenter(worldZ), slope = riverSlope(worldZ), yawCurve = -Math.atan(slope);
    player.position.set(rcNow + offsetX, offsetY, worldZ);
    player.rotation.y = yawCurve;

    jetShadow.position.set(player.position.x, -25.4, player.position.z);
    jetShadow.rotation.y = yawCurve;
    jetShadow.visible = (gfxSettings.shadow !== 'Mati') && !gameOver && player.visible;
    const altRatio = THREE.MathUtils.clamp(1 - (offsetY + 25.4) / 55, 0.25, 1.0);
    shadowMat.opacity = 0.42 * altRatio;
    jetShadow.scale.set(0.7 + altRatio * 0.7, 1, 0.9 + altRatio * 0.7);

    if (!gameOver) {
      if (rollTimer > 0) player.rotation.z = -rollDir * (1 - rollTimer / 0.65) * Math.PI * 2;
      else player.rotation.z = THREE.MathUtils.lerp(player.rotation.z, -mx * 0.85 - slope * 1.1, dt * 10);
      player.rotation.x = THREE.MathUtils.lerp(player.rotation.x, my * 0.3, dt * 8);
    }

    const targetFov = 62 + (speedFactor - 1.0) * 20;
    if (Math.abs(camera.fov - targetFov) > 0.05) { camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 6); camera.updateProjectionMatrix(); }

    if (player.visible && !gameOver && window.SkyFX && gfxQuality > 0) {
      for (const s of [-0.38, 0.38]) {
        tmpNoz.set(s, -0.02, 3.15).applyMatrix4(player.matrixWorld);
        if (Math.random() < 0.75 * gfxQuality) {
          SkyFX.emit(tmpNoz.x, tmpNoz.y, tmpNoz.z, (Math.random()-0.5)*1.4, (Math.random()-0.5)*1.4, 22+Math.random()*8, 0.22, 68, 0xffaa22, nowSec, 0);
        }
      }
      if ((hitSmokeTimer > 0 || armor <= 50) && Math.random() < (armor <= 25 ? 0.7 : 0.45) * gfxQuality) {
        tmpNoz.set(0.38, 0.05, 2.6).applyMatrix4(player.matrixWorld);
        SkyFX.emit(tmpNoz.x, tmpNoz.y, tmpNoz.z, (Math.random()-0.5)*4, 2+Math.random()*4, 18, 0.75, 90, armor <= 25 ? 0x222222 : 0x666666, nowSec, 3);
      }
    }
    if (window.SkyFX) SkyFX.flush();

    shake = Math.max(0, shake - dt * 3.0);
    const tShake = shake + (gameOver ? 0 : (speedFactor - 1.0) * 0.14);
    const sx = (Math.random() - 0.5) * tShake * 0.9, sy = (Math.random() - 0.5) * tShake * 0.9;
    camera.position.lerp(new THREE.Vector3(rcNow + offsetX * 0.65 - Math.sin(yawCurve) * 12 + sx, offsetY + 4.8 + sy, worldZ + Math.cos(yawCurve) * 12), dt * 7);
    const lookZ = worldZ - 48;
    camera.lookAt(riverCenter(lookZ) + offsetX * 0.35, offsetY - 1.5, lookZ);
    // Efek dynamic banking ringan pada kamera ala chase camera
    camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, -mx * 0.07 - slope * 0.09, dt * 6);

    player.children.forEach(c => { if (c.name === 'burner') c.scale.set(1, (0.95 + Math.random() * 0.58) * speedFactor, 1); });
    renderer.render(scene, camera);
    if (window.SkyFX) SkyFX.update(nowSec, dt, gameOver ? 0 : speedFactor - 1.0 + 0.15);
  }
  requestAnimationFrame(loop);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (window.SkyPipeline) SkyPipeline.applyResolution(renderer, gfxSettings.res);
    else renderer.setSize(window.innerWidth, window.innerHeight);
    if (window.SkyFX && SkyFX.resize) SkyFX.resize();
  });
})();
