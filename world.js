// world.js — Procedural Geometry + Bump + Roughness + Baked Vertex AO + SSS + Distance Fog + ACES Filmic Tone Mapping
// Kompatibel penuh dengan main.js kamu: SkyWorld.init, SkyWorld.update, SkyWorld.riverCenter, SkyWorld.riverSlope
window.SkyWorld = (() => {
  const SEG_LEN = 120;
  const SEG_COUNT = 10;
  const WIDTH = 240;
  const segments = [];
  const clouds = [];

  let waterMesh = null;
  let waterBumpTex = null;
  let waterRoughTex = null;
  let rockBumpTex = null;
  let rockRoughTex = null;
  let initialized = false;
  let toneMappingApplied = false;

  // Arah matahari senja untuk fake Subsurface Scattering & Distance Fog
  const SUN_DIR = new THREE.Vector3(-0.6, 0.35, -0.7).normalize();
  // Warna kabut jarak jauh senja (hangat di cakrawala)
  const FOG_COLOR = new THREE.Color(0xcfa88a);

  function riverCenter(z) {
    return Math.sin(z * 0.0085) * 28 + Math.sin(z * 0.021) * 10;
  }

  function riverSlope(z) {
    return Math.cos(z * 0.0085) * 28 * 0.0085 + Math.cos(z * 0.021) * 10 * 0.021;
  }

  // Distance Fog berlapis: Exponential Fog + Height Fog tipis di atas sungai
  function setupDistanceFog(scene) {
    scene.fog = new THREE.FogExp2(FOG_COLOR.getHex(), 0.0022);
    if (!scene.background) {
      scene.background = FOG_COLOR.clone();
    }
  }

  // Aktifkan ACES Filmic Tone Mapping langsung pada WebGLRenderer (jika tersedia di main.js sebagai window.renderer atau global)
  function applyACES(renderer) {
    if (!renderer || toneMappingApplied) return;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    // Kompatibel untuk Three.js r152+ (outputColorSpace) maupun versi lama (outputEncoding)
    if (THREE.SRGBColorSpace && 'outputColorSpace' in renderer) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if (THREE.sRGBEncoding && 'outputEncoding' in renderer) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }
    toneMappingApplied = true;
  }

  // Suntikkan ACES Filmic Tone Mapping per-shader (fallback otomatis jika main.js tidak mengekspos renderer)
  function injectACESFilmic(mat, exposure = 1.05) {
    const prevCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      if (renderer) applyACES(renderer);
      if (prevCompile) prevCompile(shader, renderer);

      shader.uniforms.uAcesExposure = { value: exposure };
      shader.fragmentShader = `
        uniform float uAcesExposure;
        vec3 applyAcesFilmic(vec3 x) {
          const float a = 2.51;
          const float b = 0.03;
          const float c = 2.43;
          const float d = 0.59;
          const float e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }
      ` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `
        #include <tonemapping_fragment>
        // Jika renderer belum memakai ACESFilmicToneMapping, terapkan kurva ACES di shader
        #ifndef TONE_MAPPING
        gl_FragColor.rgb = applyAcesFilmic(gl_FragColor.rgb * uAcesExposure);
        #endif
        `
      );
    };
    return mat;
  }

  // Suntikkan efek Fake Subsurface Scattering + sedikit tint kabut cakrawala
  function applyFakeSSS(mat, sssColorHex, strength, power) {
    const sssColor = new THREE.Color(sssColorHex);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDir = { value: SUN_DIR };
      shader.uniforms.uSssColor = { value: sssColor };
      shader.uniforms.uSssStrength = { value: strength };
      shader.uniforms.uSssPower = { value: power };

      shader.fragmentShader = `
        uniform vec3 uSunDir;
        uniform vec3 uSssColor;
        uniform float uSssStrength;
        uniform float uSssPower;
      ` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 sssViewDir = normalize(vViewPosition);
        vec3 sssNormal = normalize(normal);
        vec3 sssLightDir = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
        vec3 sssHalf = normalize(sssLightDir + sssNormal * 0.45);
        float sssDot = pow(clamp(dot(sssViewDir, -sssHalf), 0.0, 1.0), uSssPower);
        gl_FragColor.rgb += uSssColor * sssDot * uSssStrength;
        #include <dithering_fragment>
        `
      );
    };
    return mat;
  }

  function getRockBump() {
    if (rockBumpTex) return rockBumpTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 6) {
      const shade = 95 + Math.floor(Math.sin(y * 0.12) * 30 + (Math.random() - 0.5) * 40);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 6);
    }
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const w = 4 + Math.random() * 14;
      const h = 2 + Math.random() * 6;
      const v = Math.random() > 0.5 ? 200 : 50;
      ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
      ctx.fillRect(x, y, w, h);
    }
    rockBumpTex = new THREE.CanvasTexture(c);
    rockBumpTex.wrapS = THREE.RepeatWrapping;
    rockBumpTex.wrapT = THREE.RepeatWrapping;
    rockBumpTex.repeat.set(4, 2);
    return rockBumpTex;
  }

  function getRockRoughness() {
    if (rockRoughTex) return rockRoughTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 8) {
      const v = 165 + Math.floor(Math.sin(y * 0.18) * 40 + (Math.random() - 0.5) * 35);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 256, 8);
    }
    for (let i = 0; i < 300; i++) {
      const v = Math.random() > 0.6 ? 115 : 240;
      ctx.fillStyle = `rgba(${v},${v},${v},0.25)`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 16, 4 + Math.random() * 8);
    }
    rockRoughTex = new THREE.CanvasTexture(c);
    rockRoughTex.wrapS = THREE.RepeatWrapping;
    rockRoughTex.wrapT = THREE.RepeatWrapping;
    rockRoughTex.repeat.set(4, 2);
    return rockRoughTex;
  }

  function getWaterBump() {
    if (waterBumpTex) return waterBumpTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 8) {
        const w = Math.sin(x * 0.08 + y * 0.15) * 0.5 + Math.cos(x * 0.12 - y * 0.09) * 0.5;
        const v = Math.floor(128 + w * 70);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 8, 4);
      }
    }
    waterBumpTex = new THREE.CanvasTexture(c);
    waterBumpTex.wrapS = THREE.RepeatWrapping;
    waterBumpTex.wrapT = THREE.RepeatWrapping;
    waterBumpTex.repeat.set(6, 18);
    return waterBumpTex;
  }

  function getWaterRoughness() {
    if (waterRoughTex) return waterRoughTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#262626';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 420; i++) {
      const v = 55 + Math.floor(Math.random() * 85);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 28, 3 + Math.random() * 5);
    }
    waterRoughTex = new THREE.CanvasTexture(c);
    waterRoughTex.wrapS = THREE.RepeatWrapping;
    waterRoughTex.wrapT = THREE.RepeatWrapping;
    waterRoughTex.repeat.set(6, 18);
    return waterRoughTex;
  }

  function vertexColorWithAO(h, distFromRiver, terracePhase) {
    const c = new THREE.Color();
    if (distFromRiver < 24) {
      c.setHex(0x2a3338);
    } else if (h < 2) {
      c.setHex(0x4f4338);
    } else if (h < 18) {
      c.setHex(0x6b5643);
    } else if (h < 34) {
      c.setHex(0x4a5d3f);
    } else {
      c.setHex(0x7c746a);
    }

    const depthAO = THREE.MathUtils.clamp(0.55 + (h / 45) * 0.45, 0.55, 1.0);
    const creaseAO = terracePhase < 0.25 ? (0.72 + terracePhase * 1.12) : 1.0;
    const bankAO = (distFromRiver >= 18 && distFromRiver <= 26) ? 0.72 : 1.0;

    c.multiplyScalar(depthAO * creaseAO * bankAO);
    return c;
  }

  function buildSegment(zStart, terrainMat, rockMat, trunkMat, leafMat) {
    const group = new THREE.Group();
    const geo = new THREE.PlaneGeometry(WIDTH, SEG_LEN, 24, 10);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = [];
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i) + zStart;
      const rc = riverCenter(vz);
      const dist = Math.abs(vx - rc);

      let y = -26;
      let terracePhase = 1.0;
      if (dist > 20) {
        const t = Math.min(1, (dist - 20) / 55);
        const n = Math.sin(vx * 0.14 + vz * 0.08) * 3.5 + Math.cos(vx * 0.07 - vz * 0.11) * 4.5;
        const baseH = t * t * 52 + n;
        const mod = ((baseH % 9) + 9) % 9;
        terracePhase = mod / 9;
        const terrace = Math.floor(baseH / 9) * 9 + mod * 0.45;
        y = -25 + terrace;
      }
      pos.setY(i, y);
      const col = vertexColorWithAO(y + 25, dist, terracePhase);
      colors.push(col.r, col.g, col.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.position.z = zStart;
    group.add(mesh);

    for (let k = 0; k < 6; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const pz = (Math.random() - 0.5) * SEG_LEN;
      const rc = riverCenter(zStart + pz);
      const px = rc + side * (25 + Math.random() * 24);
      if (k % 3 === 0) {
        const r = 2.2 + Math.random() * 3.2;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
        rock.position.set(px, -21 + Math.random() * 6, zStart + pz);
        rock.rotation.set(Math.random(), Math.random(), Math.random());
        group.add(rock);
      } else {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 3, 5), trunkMat);
        trunk.position.y = 1.5;
        const crown = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6.5, 6), leafMat);
        crown.position.y = 5.2;
        tree.add(trunk, crown);
        tree.position.set(px, -20 + Math.random() * 5, zStart + pz);
        group.add(tree);
      }
    }

    return { group, z: zStart };
  }

  function init(scene) {
    if (initialized) return;
    initialized = true;

    // Aktifkan Distance Fog senja di scene
    setupDistanceFog(scene);

    // Jika main.js menaruh renderer di window, langsung aktifkan ACES
    if (typeof window !== 'undefined' && window.renderer) {
      applyACES(window.renderer);
    }

    const rBump = getRockBump();
    const rRough = getRockRoughness();
    const wBump = getWaterBump();
    const wRough = getWaterRoughness();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1.0,
      roughnessMap: rRough,
      metalness: 0.04,
      flatShading: true,
      bumpMap: rBump,
      bumpScale: 1.4,
      fog: true
    });
    injectACESFilmic(terrainMat, 1.08);

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x5c534a,
      roughness: 1.0,
      roughnessMap: rRough,
      flatShading: true,
      bumpMap: rBump,
      bumpScale: 0.9,
      fog: true
    });
    injectACESFilmic(rockMat, 1.08);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3e2f24, roughness: 0.92, fog: true });
    injectACESFilmic(trunkMat, 1.08);

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x2f5233,
      roughness: 0.85,
      flatShading: true,
      fog: true
    });
    applyFakeSSS(leafMat, 0x99cc44, 0.45, 2.2);
    injectACESFilmic(leafMat, 1.08);

    const waterGeo = new THREE.PlaneGeometry(260, SEG_LEN * SEG_COUNT + 200);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x164e63,
      roughness: 0.85,
      roughnessMap: wRough,
      metalness: 0.72,
      emissive: 0x06202c,
      emissiveIntensity: 0.35,
      bumpMap: wBump,
      bumpScale: 0.55,
      fog: true
    });
    applyFakeSSS(waterMat, 0x22d3ee, 0.32, 3.0);
    injectACESFilmic(waterMat, 1.08);

    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = -25.5;
    scene.add(waterMesh);

    for (let i = 0; i < SEG_COUNT; i++) {
      const s = buildSegment(-i * SEG_LEN + 60, terrainMat, rockMat, trunkMat, leafMat);
      scene.add(s.group);
      segments.push(s);
    }

    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffe4cc,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: 0.42,
      fog: true
    });
    applyFakeSSS(cloudMat, 0xffaa66, 0.65, 1.8);
    injectACESFilmic(cloudMat, 1.08);

    for (let i = 0; i < 14; i++) {
      const cGroup = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(8 + Math.random() * 8, 0), cloudMat);
        puff.position.set((j - 1) * 11, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6);
        puff.scale.set(1.5, 0.55, 1.1);
        cGroup.add(puff);
      }
      cGroup.position.set((Math.random() - 0.5) * 260, 58 + Math.random() * 28, -i * 95);
      scene.add(cGroup);
      clouds.push(cGroup);
    }
  }

  function update(scene, camera, worldZ, dt, speedFactor) {
    if (!initialized) init(scene);
    if (waterMesh) {
      waterMesh.position.z = worldZ - SEG_LEN * 3.5;
      if (waterBumpTex) {
        waterBumpTex.offset.y -= dt * 0.25 * (speedFactor || 1);
        waterBumpTex.offset.x += dt * 0.04;
      }
      if (waterRoughTex) {
        waterRoughTex.offset.y -= dt * 0.22 * (speedFactor || 1);
        waterRoughTex.offset.x += dt * 0.03;
      }
    }

    // Dinamika kerapatan Distance Fog: makin rendah pesawat di dekat sungai, kabut terasa sedikit lebih tebal
    if (scene.fog && scene.fog.isFogExp2 && camera) {
      const alt = Math.max(0, camera.position.y + 25.5);
      const targetDensity = alt < 20 ? 0.0028 : 0.0020;
      scene.fog.density += (targetDensity - scene.fog.density) * Math.min(1, dt * 3);
    }

    let minZ = Infinity;
    for (const s of segments) if (s.z < minZ) minZ = s.z;
    for (const s of segments) {
      if (s.z > worldZ + SEG_LEN * 1.1) {
        const newZ = minZ - SEG_LEN;
        s.group.position.z += (newZ - s.z);
        s.z = newZ;
        minZ = newZ;
      }
    }

    for (const c of clouds) {
      c.position.z += dt * 4 * (speedFactor || 1);
      if (c.position.z > worldZ + 80) {
        c.position.z = worldZ - 980 - Math.random() * 180;
        c.position.x = riverCenter(c.position.z) + (Math.random() - 0.5) * 240;
      }
    }
  }

  return { init, update, riverCenter, riverSlope, applyACES };
})();
