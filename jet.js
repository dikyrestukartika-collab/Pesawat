// jet.js — Procedural Geometry + Bump + Roughness + AO + Fresnel Rim + Lightweight Emissive Bloom
// Kompatibel penuh dengan main.js kamu: SkyJet.buildJet(primaryHex, accentHex, isPlayer)
window.SkyJet = (() => {
  let hullBumpTex = null;
  let hullRoughTex = null;
  let hullAoTex = null;
  let glowSpriteTex = null;

  function getHullBump() {
    if (hullBumpTex) return hullBumpTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }

    ctx.strokeStyle = '#a8a8a8';
    ctx.lineWidth = 1;
    for (let y = 2; y < 256; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }

    ctx.fillStyle = '#cfcfcf';
    for (let y = 8; y < 256; y += 64) {
      for (let x = 8; x < 256; x += 16) {
        ctx.fillRect(x, y, 2, 2);
        ctx.fillRect(x, y + 48, 2, 2);
      }
    }

    hullBumpTex = new THREE.CanvasTexture(c);
    hullBumpTex.wrapS = THREE.RepeatWrapping;
    hullBumpTex.wrapT = THREE.RepeatWrapping;
    hullBumpTex.repeat.set(2, 2);
    return hullBumpTex;
  }

  function getHullRoughness() {
    if (hullRoughTex) return hullRoughTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#686868';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        const v = 88 + Math.floor(((x * 13 + y * 7) % 42));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }

    ctx.strokeStyle = '#d8d8d8';
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }

    for (let i = 0; i < 180; i++) {
      const y = Math.random() * 256;
      const v = Math.random() > 0.5 ? 145 : 70;
      ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
      ctx.fillRect(Math.random() * 220, y, 20 + Math.random() * 45, 1);
    }

    hullRoughTex = new THREE.CanvasTexture(c);
    hullRoughTex.wrapS = THREE.RepeatWrapping;
    hullRoughTex.wrapT = THREE.RepeatWrapping;
    hullRoughTex.repeat.set(2, 2);
    return hullRoughTex;
  }

  function getHullAO() {
    if (hullAoTex) return hullAoTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(70,70,70,0.45)';
    ctx.lineWidth = 10;
    for (let y = 0; y < 256; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(30,30,30,0.85)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }

    ctx.fillStyle = 'rgba(60,60,60,0.5)';
    for (let y = 8; y < 256; y += 64) {
      for (let x = 8; x < 256; x += 16) {
        ctx.fillRect(x - 1, y - 1, 4, 4);
        ctx.fillRect(x - 1, y + 47, 4, 4);
      }
    }

    hullAoTex = new THREE.CanvasTexture(c);
    hullAoTex.wrapS = THREE.RepeatWrapping;
    hullAoTex.wrapT = THREE.RepeatWrapping;
    hullAoTex.repeat.set(2, 2);
    return hullAoTex;
  }

  // Tekstur radial glow untuk Lightweight Emissive Bloom (ringan tanpa UnrealBloomPass)
  function getGlowTexture() {
    if (glowSpriteTex) return glowSpriteTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.22, 'rgba(255,255,255,0.65)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    glowSpriteTex = new THREE.CanvasTexture(c);
    return glowSpriteTex;
  }

  function createBloomSprite(colorHex, size, opacity = 0.85) {
    const mat = new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(size, size, 1);
    return sp;
  }

  function applyFresnelRim(mat, rimColorHex, strength, power) {
    const rimColor = new THREE.Color(rimColorHex);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimColor };
      shader.uniforms.uRimStrength = { value: strength };
      shader.uniforms.uRimPower = { value: power };

      shader.fragmentShader = `
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        uniform float uRimPower;
      ` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 frViewDir = normalize(vViewPosition);
        vec3 frNormal = normalize(normal);
        float fr = pow(1.0 - max(dot(frViewDir, frNormal), 0.0), uRimPower);
        gl_FragColor.rgb += uRimColor * fr * uRimStrength;
        #include <dithering_fragment>
        `
      );
    };
    return mat;
  }

  function ensureUV2(geo) {
    if (geo && geo.attributes && geo.attributes.uv && !geo.attributes.uv2) {
      geo.setAttribute('uv2', geo.attributes.uv);
    }
    return geo;
  }

  function buildJet(primaryHex = 0xdbe3ec, accentHex = 0x1652c0, isPlayer = true) {
    const g = new THREE.Group();
    const bumpMap = getHullBump();
    const roughnessMap = getHullRoughness();
    const aoMap = getHullAO();
    const rimHex = isPlayer ? 0xffd2a1 : 0xff5a5a;

    const matBody = new THREE.MeshStandardMaterial({
      color: primaryHex,
      metalness: 0.62,
      roughness: 0.85,
      roughnessMap,
      bumpMap,
      bumpScale: 0.08,
      aoMap,
      aoMapIntensity: 0.65
    });
    applyFresnelRim(matBody, rimHex, isPlayer ? 0.55 : 0.75, 2.8);

    const matAccent = new THREE.MeshStandardMaterial({
      color: accentHex,
      metalness: 0.5,
      roughness: 0.82,
      roughnessMap,
      bumpMap,
      bumpScale: 0.06,
      aoMap,
      aoMapIntensity: 0.55
    });
    applyFresnelRim(matAccent, rimHex, isPlayer ? 0.48 : 0.65, 2.6);

    const matDark = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.7,
      roughness: 0.9,
      roughnessMap,
      bumpMap,
      bumpScale: 0.05,
      aoMap,
      aoMapIntensity: 0.7
    });
    applyFresnelRim(matDark, isPlayer ? 0x7dd3fc : 0xff8080, 0.4, 3.0);

    const matGlass = new THREE.MeshStandardMaterial({
      color: isPlayer ? 0x38bdf8 : 0xff4d4d,
      metalness: 0.92,
      roughness: 0.1,
      emissive: isPlayer ? 0x072d4a : 0x3b0808,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.88
    });
    applyFresnelRim(matGlass, isPlayer ? 0xbae6fd : 0xffb3b3, 0.95, 2.2);

    // 1. Fuselage utama
    const fuselage = new THREE.Mesh(
      ensureUV2(new THREE.CylinderGeometry(0.46, 0.72, 5.2, 10).rotateX(Math.PI / 2)),
      matBody
    );
    g.add(fuselage);

    // Nose cone tajam
    const nose = new THREE.Mesh(
      ensureUV2(new THREE.ConeGeometry(0.46, 2.35, 10).rotateX(-Math.PI / 2)),
      matAccent
    );
    nose.position.set(0, -0.02, -3.75);
    g.add(nose);

    // Spine / punggung aerodinamis
    const spine = new THREE.Mesh(
      ensureUV2(new THREE.BoxGeometry(0.42, 0.28, 3.8)),
      matAccent
    );
    spine.position.set(0, 0.42, 0.35);
    g.add(spine);

    // 2. Kanopi kaca
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 12, 8),
      matGlass
    );
    canopy.scale.set(0.86, 0.68, 2.55);
    canopy.position.set(0, 0.5, -1.15);
    g.add(canopy);

    // Soft bloom tipis di atas kanopi kaca
    const canopyBloom = createBloomSprite(isPlayer ? 0x38bdf8 : 0xff4d4d, 1.8, 0.24);
    canopyBloom.position.set(0, 0.65, -1.05);
    g.add(canopyBloom);

    // 3. Air intake kiri & kanan
    const intakeGeo = ensureUV2(new THREE.BoxGeometry(0.48, 0.44, 2.1));
    const intakeHoleGeo = new THREE.BoxGeometry(0.36, 0.32, 0.12);
    const matHole = new THREE.MeshBasicMaterial({ color: 0x05080b });
    for (const s of [-1, 1]) {
      const intake = new THREE.Mesh(intakeGeo, matDark);
      intake.position.set(s * 0.72, -0.08, -0.45);
      g.add(intake);
      const hole = new THREE.Mesh(intakeHoleGeo, matHole);
      hole.position.set(s * 0.72, -0.08, -1.52);
      g.add(hole);
    }

    // 4. Sayap delta utama
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.45, -1.2);
    wingShape.lineTo(3.55, 1.35);
    wingShape.lineTo(3.45, 2.05);
    wingShape.lineTo(0.45, 1.85);
    wingShape.closePath();

    const wingGeo = ensureUV2(new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1
    }));
    wingGeo.rotateX(Math.PI / 2);

    const rightWing = new THREE.Mesh(wingGeo, matBody);
    rightWing.position.set(0, 0.04, 0.1);
    g.add(rightWing);

    const leftWing = rightWing.clone();
    leftWing.scale.x = -1;
    g.add(leftWing);

    // Wingtip missile / pylon + Navigasi strobe bloom (merah kiri, hijau kanan)
    const tipGeo = ensureUV2(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 6).rotateX(Math.PI / 2));
    for (const s of [-1, 1]) {
      const pylon = new THREE.Mesh(tipGeo, matAccent);
      pylon.position.set(s * 3.55, -0.02, 1.45);
      g.add(pylon);

      const navColor = s === -1 ? 0xff2a2a : 0x22ff88;
      const navBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 6),
        new THREE.MeshBasicMaterial({ color: navColor })
      );
      navBulb.position.set(s * 3.62, 0.02, 1.75);
      g.add(navBulb);

      const navBloom = createBloomSprite(navColor, 0.95, 0.72);
      navBloom.position.set(s * 3.62, 0.02, 1.75);
      g.add(navBloom);
    }

    // 5. Canard depan
    const canardGeo = ensureUV2(new THREE.BoxGeometry(1.15, 0.06, 0.65));
    for (const s of [-1, 1]) {
      const canard = new THREE.Mesh(canardGeo, matAccent);
      canard.position.set(s * 0.95, 0.05, -2.0);
      canard.rotation.y = s * -0.35;
      g.add(canard);
    }

    // 6. Stabilizer horizontal belakang
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0.35, 0);
    tailShape.lineTo(1.75, 0.85);
    tailShape.lineTo(1.65, 1.35);
    tailShape.lineTo(0.35, 1.15);
    tailShape.closePath();
    const tailGeo = ensureUV2(new THREE.ExtrudeGeometry(tailShape, { depth: 0.07, bevelEnabled: false }));
    tailGeo.rotateX(Math.PI / 2);
    const tailR = new THREE.Mesh(tailGeo, matDark);
    tailR.position.set(0, 0.04, 1.85);
    g.add(tailR);
    const tailL = tailR.clone();
    tailL.scale.x = -1;
    g.add(tailL);

    // 7. Twin vertical tail fins
    const finGeo = ensureUV2(new THREE.BoxGeometry(0.09, 1.45, 1.25));
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, matAccent);
      fin.position.set(s * 0.72, 0.82, 2.05);
      fin.rotation.z = s * -0.28;
      fin.rotation.x = 0.25;
      g.add(fin);
    }

    // 8. Nozzle mesin kembar, Afterburner halo, & Additive Emissive Bloom
    const nozGeo = ensureUV2(new THREE.CylinderGeometry(0.28, 0.34, 0.65, 10).rotateX(Math.PI / 2));
    const burnerGeo = new THREE.ConeGeometry(0.26, 2.1, 8).rotateX(Math.PI / 2);
    const burnerColor = isPlayer ? 0x38e8ff : 0xff6b35;
    const burnerMat = new THREE.MeshBasicMaterial({
      color: burnerColor,
      transparent: true,
      opacity: 0.88
    });
    const coreGeo = new THREE.ConeGeometry(0.14, 1.35, 8).rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    for (const s of [-0.38, 0.38]) {
      const noz = new THREE.Mesh(nozGeo, matDark);
      noz.position.set(s, -0.02, 2.75);
      g.add(noz);

      const burner = new THREE.Mesh(burnerGeo, burnerMat);
      burner.name = 'burner';
      burner.position.set(s, -0.02, 3.85);
      g.add(burner);

      const core = new THREE.Mesh(coreGeo, coreMat);
      core.name = 'burner';
      core.position.set(s, -0.02, 3.45);
      g.add(core);

      // Additive Emissive Bloom di sekitar mulut nozzle afterburner
      const bloomHalo = createBloomSprite(burnerColor, 2.6, 0.82);
      bloomHalo.position.set(s, -0.02, 3.15);
      g.add(bloomHalo);

      const bloomCore = createBloomSprite(0xffffff, 1.25, 0.9);
      bloomCore.position.set(s, -0.02, 3.05);
      g.add(bloomCore);
    }

    return g;
  }

  return { buildJet };
})();
