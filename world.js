// world.js — Fixed: Tebing landai alami, pohon hanya di lereng aman, tidak ada dinding vertikal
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
    return Math.sin(z * 0.0085) * 34 + Math.cos(z * 0.0038) * 14;
  }

  function riverSlope(z) {
    return Math.cos(z * 0.0085) * 34 * 0.0085 - Math.sin(z * 0.0038) * 14 * 0.0038;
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
    ctx.fillStyle = '#5a5046';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const w = 8 + Math.random() * 22;
      const h = 5 + Math.random() * 14;
      const shade = 65 + Math.floor(Math.random() * 42);
      ctx.fillStyle = `rgb(${shade + 10}, ${shade}, ${shade - 8})`;
      ctx.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = 'rgba(48, 72, 42, 0.48)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 18, 5 + Math.random() * 10);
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
      ctx.fillStyle = Math.random() > 0.45 ? 'rgba(95, 165, 200, 0.28)' : 'rgba(12, 38, 56, 0.35)';
      ctx.fillRect(x, y, w, 2 + Math.random() * 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 6);
    return tex;
  }

  function terrainHeight(lx, wz) {
    const rc = riverCenter(wz);
    const dist = Math.abs(lx - rc);
    if (dist <= 22) return RIVER_Y - 0.8;
    if (dist <= 30) return RIVER_Y + (dist - 22) * 0.55;

    const edge = Math.min(dist - 30, 95);
    const n1 = Math.sin(lx * 0.032 + wz * 0.025) * 0.5 + 0.5;
    const n2 = Math.cos(lx * 0.07 - wz * 0.04) * 0.5 + 0.5;
    return RIVER_Y + 4.4 + edge * 0.52 + (n1 * 18 + n2 * 8) * Math.min(1, edge / 25);
  }

  function buildSegment(zStart, rockMat, treeGeo, treeMat) {
    const g = new THREE.Group();
    g.position.z = zStart;

    const segDepth = SEG_LEN + 2;
    const segWidth = 260;
    const cols = 28;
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
      if (dist > 32 && dist < 72 && Math.random() < 0.28) {
        treePositions.push({ x: lx, y: y - 0.5, z: lz, s: 0.75 + Math.random() * 0.7 });
      }
    }
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(geo, rockMat);
    g.add(terrain);

    const wGeo = new THREE.PlaneGeometry(60, segDepth, 1, 1);
    wGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(wGeo, waterMat);
    water.position.set(riverCenter(zStart), RIVER_Y, 0);
    g.add(water);

    if (treePositions.length > 0) {
      const inst = new THREE.InstancedMesh(treeGeo, treeMat, treePositions.length);
      const dummy = new THREE.Object3D();
      treePositions.forEach((tp, idx) => {
        dummy.position.set(tp.x, tp.y + 3.0 * tp.s, tp.z);
        dummy.scale.set(tp.s, tp.s * 1.1, tp.s);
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
      opacity: 0.24,
      depthWrite: false
    });
    const cGeo = new THREE.SphereGeometry(18, 8, 6);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(cGeo, cloudMat);
      m.scale.set(2.2 + Math.random() * 1.6, 0.36 + Math.random() * 0.18, 1.3 + Math.random() * 1.0);
      m.position.set(
        (Math.random() - 0.5) * 240,
        56 + Math.random() * 26,
        -i * 75 - Math.random() * 40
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
      color: 0x928578,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true
    });

    const waterTex = createWaterTexture();
    waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x206080,
      roughness: 0.2,
      metalness: 0.55,
      transparent: true,
      opacity: 0.92
    });

    const treeGeo = new THREE.ConeGeometry(2.0, 6.8, 6);
    const treeMat = new THREE.MeshStandardMaterial({
      color: 0x224a2d,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true
    });

    for (let i = 0; i < SEG_COUNT; i++) {
      const zStart = -i * SEG_LEN + 80;
      const seg = buildSegment(zStart, rockMat, treeGeo, treeMat);
      worldGroup.add(seg);
      segs.push(seg);
    }

    buildCloudLayer(scene);
  }

  function update(scene, camera, worldZ, dt, flowSpeed = 1.0) {
    if (waterMat && waterMat.map) {
      waterMat.map.offset.y -= dt * 0.45 * flowSpeed;
    }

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

    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      if (c.position.z > worldZ + 120) {
        c.position.z = worldZ - 820 - Math.random() * 140;
        c.position.x = riverCenter(c.position.z) + (Math.random() - 0.5) * 220;
      }
    }
  }

  return { init, update, riverCenter, riverSlope, getMissileTex };
})();
