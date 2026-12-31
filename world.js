// world.js — Procedural Noise + Bump Map + Roughness Map + Ambient Occlusion + Planar/Fresnel Water + Directional Shadow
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

  function createRockMaps() {
    const size = 256;
    const cCol = document.createElement('canvas'); cCol.width = cCol.height = size;
    const cBump = document.createElement('canvas'); cBump.width = cBump.height = size;
    const cRough = document.createElement('canvas'); cRough.width = cRough.height = size;

    const ctxC = cCol.getContext('2d');
    const ctxB = cBump.getContext('2d');
    const ctxR = cRough.getContext('2d');

    ctxC.fillStyle = '#dcd7d0'; ctxC.fillRect(0, 0, size, size);
    ctxB.fillStyle = '#808080'; ctxB.fillRect(0, 0, size, size);
    ctxR.fillStyle = '#e0e0e0'; ctxR.fillRect(0, 0, size, size);

    for (let i = 0; i < 1100; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const w = 6 + Math.random() * 20;
      const h = 3 + Math.random() * 12;
      const shade = 165 + Math.floor(Math.random() * 82);
      ctxC.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
      ctxC.fillRect(x, y, w, h);

      const bVal = 60 + Math.floor(Math.random() * 165);
      ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      ctxB.fillRect(x, y, w, h);

      const rVal = 175 + Math.floor(Math.random() * 75);
      ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      ctxR.fillRect(x, y, w, h);
    }

    const map = new THREE.CanvasTexture(cCol);
    const bumpMap = new THREE.CanvasTexture(cBump);
    const roughnessMap = new THREE.CanvasTexture(cRough);
    [map, bumpMap, roughnessMap].forEach(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(4, 3);
    });
    return { map, bumpMap, roughnessMap };
  }

  function createWaterMaps() {
    const size = 256;
    const cCol = document.createElement('canvas'); cCol.width = cCol.height = size;
    const cBump = document.createElement('canvas'); cBump.width = cBump.height = size;
    const ctxC = cCol.getContext('2d');
    const ctxB = cBump.getContext('2d');

    // Pantulan warna langit senja halus di air (Planar tint)
    const grad = ctxC.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0.0, '#10364f');
    grad.addColorStop(0.5, '#1c5c7c');
    grad.addColorStop(1.0, '#10364f');
    ctxC.fillStyle = grad;
    ctxC.fillRect(0, 0, size, size);

    ctxB.fillStyle = '#808080';
    ctxB.fillRect(0, 0, size, size);

    for (let i = 0; i < 280; i++) {
      const y = Math.random() * size;
      const w = 22 + Math.random() * 92;
      const x = Math.random() * size;
      const bright = Math.random() > 0.42;
      ctxC.fillStyle = bright ? 'rgba(180, 222, 240, 0.30)' : 'rgba(8, 28, 46, 0.42)';
      ctxC.fillRect(x, y, w, 2 + Math.random() * 2.5);

      const b = bright ? 210 : 55;
      ctxB.fillStyle = `rgba(${b},${b},${b},0.65)`;
      ctxB.fillRect(x, y, w, 2 + Math.random() * 2.5);
    }

    const map = new THREE.CanvasTexture(cCol);
    const bumpMap = new THREE.CanvasTexture(cBump);
    [map, bumpMap].forEach(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 6);
    });
    return { map, bumpMap };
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

    const segDepth = SEG_LEN + 1.5;
    const segWidth = 280;
    const cols = 36;
    const rows = 10;
    const geo = new THREE.PlaneGeometry(segWidth, segDepth, cols, rows);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color(0xc2b293);
    const cForest = new THREE.Color(0x284a2a);
    const cRock = new THREE.Color(0x555250);
    const cSnow = new THREE.Color(0xf0f4f8);
    const tmpCol = new THREE.Color();
    const treePositions = [];

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wz = zStart + lz;
      const y = terrainHeight(lx, wz);
      pos.setY(i, y);

      const hAbove = y - RIVER_Y;
      // Ambient Occlusion sederhana di dasar lembah / tepi sungai
      const ao = THREE.MathUtils.clamp(0.76 + hAbove * 0.012, 0.72, 1.0);

      if (hAbove < 3.2) {
        tmpCol.copy(cSand);
      } else if (hAbove < 24) {
        tmpCol.copy(cForest).lerp(cRock, Math.max(0, (hAbove - 14) / 14));
      } else if (hAbove < 52) {
        tmpCol.copy(cRock);
      } else {
        tmpCol.copy(cRock).lerp(cSnow, Math.min(1, (hAbove - 52) / 16));
      }
      tmpCol.multiplyScalar(ao);

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;

      const rc = riverCenter(wz);
      const dist = Math.abs(lx - rc);
      if (dist > 31 && dist < 74 && hAbove > 3.0 && hAbove < 34 && Math.random() < 0.62) {
        treePositions.push({ x: lx, y: y - 0.5, z: lz, s: 0.72 + Math.random() * 0.85 });
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(geo, rockMat);
    terrain.receiveShadow = true;
    g.add(terrain);

    const wGeo = new THREE.PlaneGeometry(160, segDepth, 1, 1);
    wGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(wGeo, waterMat);
    water.position.set(0, RIVER_Y, 0);
    water.receiveShadow = true;
    g.add(water);

    if (treePositions.length > 0) {
      const inst = new THREE.InstancedMesh(treeGeo, treeMat, treePositions.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      treePositions.forEach((tp, idx) => {
        dummy.position.set(tp.x, tp.y + 3.0 * tp.s, tp.z);
        dummy.scale.set(tp.s, tp.s * 1.18, tp.s);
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

    const rMaps = createRockMaps();
    rockMat = new THREE.MeshStandardMaterial({
      map: rMaps.map,
      bumpMap: rMaps.bumpMap,
      bumpScale: 0.45,
      roughnessMap: rMaps.roughnessMap,
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.04,
      flatShading: false
    });

    const wMaps = createWaterMaps();
    waterMat = new THREE.MeshStandardMaterial({
      map: wMaps.map,
      bumpMap: wMaps.bumpMap,
      bumpScale: 0.18,
      color: 0x226888,
      roughness: 0.12,
      metalness: 0.72,
      transparent: true,
      opacity: 0.94
    });

    treeGeo = new THREE.ConeGeometry(2.1, 7.0, 6);
    treeMat = new THREE.MeshStandardMaterial({
      color: 0x1b3f24,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: false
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
      if (waterMat.bumpMap) waterMat.bumpMap.offset.y -= dt * 0.45 * flowSpeed;
    }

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
