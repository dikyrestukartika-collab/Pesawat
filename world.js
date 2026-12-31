// world.js — Fix: Tebing nyambung sempurna (tanpa gunung melayang/bolong), warna batu gelap & pinus lebat, tanpa awan piringan
window.SkyWorld = (() => {
  const SEG_LEN = 120;
  const SEG_COUNT = 9;
  const RIVER_Y = -26;
  const segs = [];
  let worldGroup = null;
  let waterMat = null;
  let rockMat = null;
  let treeGeo = null;
  let treeMat = null;
  let missileTex = null;

  function riverCenter(z) {
    return Math.sin(z * 0.0085) * 32 + Math.cos(z * 0.0038) * 14;
  }

  function riverSlope(z) {
    return Math.cos(z * 0.0085) * 32 * 0.0085 - Math.sin(z * 0.0038) * 14 * 0.0038;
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
    ctx.fillStyle = '#3f3d3b';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 800; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const w = 8 + Math.random() * 24;
      const h = 4 + Math.random() * 14;
      const shade = 48 + Math.floor(Math.random() * 44);
      ctx.fillStyle = `rgb(${shade + 6}, ${shade + 2}, ${shade - 4})`;
      ctx.fillRect(x, y, w, h);
    }
    // Lumut/rumput pinus gelap di celah tebing
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = 'rgba(34, 58, 34, 0.55)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 20, 6 + Math.random() * 10);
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
    ctx.fillStyle = '#123e57';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 220; i++) {
      const y = Math.random() * 256;
      const w = 22 + Math.random() * 88;
      const x = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.42 ? 'rgba(130, 195, 225, 0.28)' : 'rgba(10, 32, 48, 0.42)';
      ctx.fillRect(x, y, w, 2 + Math.random() * 2.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 6);
    return tex;
  }

  function terrainHeight(wx, wz) {
    const rc = riverCenter(wz);
    const dist = Math.abs(wx - rc);
    if (dist <= 22) return RIVER_Y - 1.2;
    if (dist <= 30) return RIVER_Y + (dist - 22) * 0.52;

    const edge = Math.min(dist - 30, 110);
    const n1 = Math.sin(wx * 0.028 + wz * 0.022) * 0.5 + 0.5;
    const n2 = Math.cos(wx * 0.065 - wz * 0.038) * 0.5 + 0.5;
    const ridge = Math.sin(wx * 0.015) * Math.sin(wz * 0.012) * 14;
    return RIVER_Y + 4.2 + edge * 0.56 + (n1 * 22 + n2 * 10 + ridge) * Math.min(1, edge / 26);
  }

  function buildSegment(zStart) {
    const g = new THREE.Group();
    g.position.z = zStart;

    // Sedikit overlap (SEG_LEN + 1.5) & pakai koordinat dunia (wz) supaya sambungan mulus
    const segDepth = SEG_LEN + 1.5;
    const segWidth = 280;
    const cols = 30;
    const rows = 8;
    const geo = new THREE.PlaneGeometry(segWidth, segDepth, cols, rows);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const treePositions = [];

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wz = zStart + lz;
      const y = terrainHeight(lx, wz);
      pos.setY(i, y);

      const rc = riverCenter(wz);
      const dist = Math.abs(lx - rc);
      if (dist > 32 && dist < 76 && Math.random() < 0.36) {
        treePositions.push({ x: lx, y: y - 0.6, z: lz, s: 0.72 + Math.random() * 0.78 });
      }
    }
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(geo, rockMat);
    g.add(terrain);

    // Strip air sungai ikut lebar penuh sehingga tidak ada celah bolong saat belok
    const wGeo = new THREE.PlaneGeometry(160, segDepth, 1, 1);
    wGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(wGeo, waterMat);
    water.position.set(0, RIVER_Y, 0);
    g.add(water);

    if (treePositions.length > 0) {
      const inst = new THREE.InstancedMesh(treeGeo, treeMat, treePositions.length);
      const dummy = new THREE.Object3D();
      treePositions.forEach((tp, idx) => {
        dummy.position.set(tp.x, tp.y + 3.0 * tp.s, tp.z);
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

  function init(scene) {
    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    rockMat = new THREE.MeshStandardMaterial({
      map: createRockTexture(),
      color: 0x766e66,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true
    });

    const waterTex = createWaterTexture();
    waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x1e5c7a,
      roughness: 0.16,
      metalness: 0.62,
      transparent: true,
      opacity: 0.94
    });

    treeGeo = new THREE.ConeGeometry(2.0, 6.8, 6);
    treeMat = new THREE.MeshStandardMaterial({
      color: 0x1c4026,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true
    });

    for (let i = 0; i < SEG_COUNT; i++) {
      const zStart = -i * SEG_LEN + 80;
      const seg = buildSegment(zStart);
      worldGroup.add(seg);
      segs.push(seg);
    }
  }

  function update(scene, camera, worldZ, dt, flowSpeed = 1.0) {
    if (waterMat && waterMat.map) {
      waterMat.map.offset.y -= dt * 0.45 * flowSpeed;
    }

    // Daur ulang segmen + rebuild geometri di z baru agar sambungan gunung selalu mulus
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s.position.z > worldZ + SEG_LEN * 1.4) {
        let minZ = Infinity;
        for (let j = 0; j < segs.length; j++) {
          if (segs[j].position.z < minZ) minZ = segs[j].position.z;
        }
        const newZ = minZ - SEG_LEN;
        worldGroup.remove(s);
        const replacement = buildSegment(newZ);
        worldGroup.add(replacement);
        segs[i] = replacement;
      }
    }
  }

  return { init, update, riverCenter, riverSlope, getMissileTex };
})();
