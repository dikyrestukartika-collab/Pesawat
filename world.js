// world.js — Level 1–4 Upgrade: Tebing Gelap Kontras, Hutan Pinus InstancedMesh, Awan Ringan, Anti Lampu Dobel
window.SkyWorld = (() => {
  const SEG_LEN = 120;
  const SEG_COUNT = 8;
  const RIVER_Y = -26;
  const segs = [];
  let worldGroup = null;
  let waterMat = null;
  let clouds = [];
  let missileTex = null;

  function riverCenter(z) {
    return Math.sin(z * 0.0085) * 38 + Math.cos(z * 0.0038) * 18;
  }

  function riverSlope(z) {
    return Math.cos(z * 0.0085) * 38 * 0.0085 - Math.sin(z * 0.0038) * 18 * 0.0038;
  }

  function getMissileTex() {
    if (!missileTex && window.SkyTextures && SkyTextures.createMissileTex) {
      missileTex = SkyTextures.createMissileTex();
    }
    return missileTex;
  }

  function createRockTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a4036';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const w = 6 + Math.random() * 22;
      const h = 4 + Math.random() * 14;
      const shade = 52 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${shade + 10}, ${shade}, ${shade - 8})`;
      ctx.fillRect(x, y, w, h);
    }
    // Sedikit lumut/rumput gelap di celah
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = 'rgba(42, 62, 38, 0.45)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 16, 4 + Math.random() * 8);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    return tex;
  }

  function createWaterTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#14425c';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 180; i++) {
      const y = Math.random() * 256;
      const w = 24 + Math.random() * 80;
      const x = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.45 ? 'rgba(95, 165, 200, 0.24)' : 'rgba(12, 38, 56, 0.35)';
      ctx.fillRect(x, y, w, 2 + Math.random() * 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 6);
    return tex;
  }

  function buildSegment(zStart, rockMat, treeGeo, treeMat, beachMat) {
    const g = new THREE.Group();
    g.position.z = zStart;

    const segDepth = SEG_LEN + 2;
    const segWidth = 220;
    const cols = 18;
    const rows = 6;
    const geo = new THREE.PlaneGeometry(segWidth, segDepth, cols, rows);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const treePositions = [];

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wz = zStart + lz;
      const rc = riverCenter(wz);
      const dist = Math.abs(lx - rc);

      let y = RIVER_Y - 0.8;
      if (dist > 26) {
        const edge = (dist - 26);
        const n1 = window.SkyNoise && SkyNoise.fbm2D
          ? SkyNoise.fbm2D(lx * 0.018, wz * 0.018, 3)
          : (Math.sin(lx * 0.04) * Math.cos(wz * 0.04) * 0.5 + 0.5);
        y = RIVER_Y + Math.pow(edge * 0.095, 1.38) * 34 + n1 * 22;

        // Kumpulkan titik pohon di lereng landai
        if (edge > 6 && edge < 58 && Math.random() < 0.38) {
          treePositions.push({ x: lx, y: y - 0.6, z: lz, s: 0.75 + Math.random() * 0.85 });
        }
      } else if (dist > 20) {
        // Tepian pantai/batu kecil
        y = RIVER_Y + (dist - 20) * 0.45;
      }
      pos.setY(i, y);
    }
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(geo, rockMat);
    g.add(terrain);

    // Strip air sungai mengikuti segmen
    const wGeo = new THREE.PlaneGeometry(62, segDepth, 1, 1);
    wGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(wGeo, waterMat);
    water.position.set(riverCenter(zStart), RIVER_Y, 0);
    g.add(water);

    // Pohon pinus pakai InstancedMesh (ringan untuk FPS HP)
    if (treePositions.length > 0) {
      const inst = new THREE.InstancedMesh(treeGeo, treeMat, treePositions.length);
      const dummy = new THREE.Object3D();
      treePositions.forEach((tp, idx) => {
        dummy.position.set(tp.x, tp.y + 3.2 * tp.s, tp.z);
        dummy.scale.set(tp.s, tp.s * 1.15, tp.s);
        dummy.rotation.y = Math.random() * Math.PI * 2;
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      g.add(inst);
    }

    return g;
  }

  function buildCloudLayer(scene) {
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xf4dfd0,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });
    const cGeo = new THREE.SphereGeometry(18, 8, 6);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(cGeo, cloudMat);
      m.scale.set(2.2 + Math.random() * 1.8, 0.42 + Math.random() * 0.25, 1.4 + Math.random() * 1.2);
      m.position.set(
        (Math.random() - 0.5) * 260,
        42 + Math.random() * 38,
        -i * 65 - Math.random() * 40
      );
      scene.add(m);
      clouds.push(m);
    }
  }

  function init(scene) {
    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const rockMat = new THREE.MeshStandardMaterial({
      map: createRockTexture(),
      color: 0x8a7d72,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true
    });

    const beachMat = new THREE.MeshStandardMaterial({
      color: 0x6b6054,
      roughness: 0.95,
      metalness: 0.02
    });

    const waterTex = createWaterTexture();
    waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x206080,
      roughness: 0.18,
      metalness: 0.58,
      transparent: true,
      opacity: 0.92
    });

    const treeGeo = new THREE.ConeGeometry(2.1, 7.2, 6);
    const treeMat = new THREE.MeshStandardMaterial({
      color: 0x1e3f28,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true
    });

    for (let i = 0; i < SEG_COUNT; i++) {
      const zStart = -i * SEG_LEN + 80;
      const seg = buildSegment(zStart, rockMat, treeGeo, treeMat, beachMat);
      worldGroup.add(seg);
      segs.push(seg);
    }

    buildCloudLayer(scene);
  }

  function update(scene, camera, worldZ, dt, flowSpeed = 1.0) {
    if (waterMat && waterMat.map) {
      waterMat.map.offset.y -= dt * 0.45 * flowSpeed;
    }

    // Daur ulang segmen gunung agar tanpa batas
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s.position.z > worldZ + SEG_LEN * 1.4) {
        let minZ = Infinity;
        for (let j = 0; j < segs.length; j++) {
          if (segs[j].position.z < minZ) minZ = segs[j].position.z;
        }
        s.position.z = minZ - SEG_LEN;
      }
    }

    // Geser awan mengikuti kamera/pesawat
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      if (c.position.z > worldZ + 120) {
        c.position.z = worldZ - 820 - Math.random() * 140;
        c.position.x = riverCenter(c.position.z) + (Math.random() - 0.5) * 240;
      }
    }
  }

  return { init, update, riverCenter, riverSlope, getMissileTex };
})();
