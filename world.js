// world.js — Modul Lingkungan 3D (Tekstur Camo Jet, Gunung Salju & Hutan Cemara)
window.SkyWorld = (() => {
  const CHUNK_LEN = 180;
  const CHUNK_COUNT = 5;
  const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const smoothNoise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return hash2(ix,iy)*(1-u)*(1-v) + hash2(ix+1,iy)*u*(1-v) + hash2(ix,iy+1)*(1-u)*v + hash2(ix+1,iy+1)*u*v;
  };
  const riverCenter = z => Math.sin(z * 0.0075) * 42 + Math.sin(z * 0.0031) * 28;
  const riverSlope  = z => Math.cos(z * 0.0075) * 42 * 0.0075 + Math.cos(z * 0.0031) * 28 * 0.0031;

  function terrainHeight(x, z) {
    const dist = Math.abs(x - riverCenter(z));
    if (dist < 22) return -26.5;
    const bank = Math.max(0, dist - 22);
    const cliff = Math.pow(Math.min(bank / 62, 2.3), 1.58) * 52;
    const fbm = smoothNoise(x * 0.03, z * 0.03) * 18 + smoothNoise(x * 0.07, z * 0.07) * 8;
    return -26 + cliff + fbm * Math.min(bank / 24, 1.0);
  }

  function makeCanvasTex(size, drawFn, rx = 1, ry = 1) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    drawFn(cv.getContext('2d'), size);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    return tex;
  }

  function buildPineGeo() {
    const c1 = new THREE.ConeGeometry(2.1, 4.2, 6); c1.translate(0, 2.4, 0);
    const c2 = new THREE.ConeGeometry(1.6, 3.8, 6); c2.translate(0, 4.6, 0);
    const c3 = new THREE.ConeGeometry(1.0, 3.2, 6); c3.translate(0, 6.7, 0);
    const pos = [], norm = [];
    [c1, c2, c3].forEach(g => {
      const ng = g.toNonIndexed();
      ng.computeVertexNormals();
      pos.push(...ng.attributes.position.array);
      norm.push(...ng.attributes.normal.array);
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    return out;
  }

  // Tekstur loreng kamuflase abu-abu/putih/hitam (ala referensi Unity Fighter Jet)
  function makeCamoTex(baseHex, midHex, darkHex) {
    return makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);
      // Bercak kamuflase organik
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 2 === 0 ? midHex : darkHex;
        const x = Math.random() * s, y = Math.random() * s;
        const rx = 18 + Math.random() * 44, ry = 10 + Math.random() * 28;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Garis panel pesawat & paku keling halus
      ctx.strokeStyle = 'rgba(12,18,26,0.45)';
      ctx.lineWidth = 2;
      for (let p = 32; p < s; p += 48) {
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 120; i++) {
        const x = Math.random() * s, y = Math.random() * s;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random()-0.5)*26, y + (Math.random()-0.5)*5); ctx.stroke();
      }
    });
  }

  let playerCamoTex, enemyCamoTex, missileTex, waterBump, terrainMat, pineGeo, pineMat;
  let chunks = [], clouds = [], river, skyDome, sunLight, sunDir;

  function init(scene) {
    sunDir = new THREE.Vector3(0.32, 0.14, -0.94).normalize();
    skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(950, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, uniforms: { uSunDir: { value: sunDir } },
        vertexShader: `varying vec3 vDir; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vDir=normalize(position); gl_Position=projectionMatrix*viewMatrix*wp; }`,
        fragmentShader: `
          uniform vec3 uSunDir; varying vec3 vDir;
          void main(){
            vec3 d=normalize(vDir); float h=clamp(d.y,0.0,1.0);
            vec3 zenith=vec3(0.06,0.19,0.44), midSky=vec3(0.24,0.46,0.72), horizon=vec3(0.95,0.58,0.34);
            vec3 col=mix(horizon,midSky,smoothstep(0.0,0.24,h)); col=mix(col,zenith,smoothstep(0.20,0.85,h));
            float mu=max(dot(d,uSunDir),0.0);
            col+=vec3(1.0,0.65,0.32)*pow(mu,8.0)*0.52+vec3(1.0,0.86,0.62)*pow(mu,48.0)*0.72+vec3(1.0,0.98,0.92)*pow(mu,360.0)*1.9;
            if(d.y<0.0) col=mix(horizon,vec3(0.18,0.22,0.28),smoothstep(0.0,-0.25,d.y));
            gl_FragColor=vec4(col,1.0);
          }`
      })
    );
    scene.add(skyDome);
    scene.add(new THREE.HemisphereLight(0x7aa4d6, 0x3b2d26, 0.85));
    sunLight = new THREE.DirectionalLight(0xffd6a5, 2.25);
    scene.add(sunLight);

    const rockBump = makeCanvasTex(256, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const f = smoothNoise(x*0.04, y*0.04)*0.55 + smoothNoise(x*0.09, y*0.09)*0.3 + smoothNoise(x*0.22, y*0.22)*0.15;
        const v = Math.floor(Math.max(0, Math.min(255, f * 255))), i = (y*s+x)*4;
        img.data[i]=img.data[i+1]=img.data[i+2]=v; img.data[i+3]=255;
      }
      ctx.putImageData(img, 0, 0);
    }, 5, 4);

    waterBump = makeCanvasTex(256, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
        const w = smoothNoise(x*0.08, y*0.18)*0.6 + smoothNoise(x*0.18, y*0.32)*0.4;
        const v = Math.floor(Math.max(0, Math.min(255, w * 255))), i = (y*s+x)*4;
        img.data[i]=img.data[i+1]=img.data[i+2]=v; img.data[i+3]=255;
      }
      ctx.putImageData(img, 0, 0);
    }, 6, 18);

    // Tekstur loreng kamuflase pemain (abu-putih-hitam) & musuh (gelap-merah bata)
    playerCamoTex = makeCamoTex('#d8dee6', '#7b8794', '#2c353f');
    enemyCamoTex  = makeCamoTex('#4c3a3a', '#2d2424', '#8b2626');

    // Tekstur rudal belang hitam/merah/putih agar terlihat jelas saat terbang
    missileTex = makeCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(0, s * 0.18, s, s * 0.14);
      ctx.fillStyle = '#1f2937'; ctx.fillRect(0, s * 0.56, s, s * 0.12);
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, s * 0.80, s, s * 0.08);
    });

    const cloudPuffTex = makeCanvasTex(256, (ctx, s) => {
      ctx.clearRect(0,0,s,s);
      [[0.5,0.52,0.34],[0.32,0.58,0.25],[0.68,0.56,0.26],[0.42,0.42,0.24],[0.58,0.44,0.22]].forEach(([bx,by,br])=>{
        const cx=bx*s,cy=by*s,r=br*s,g=ctx.createRadialGradient(cx,cy-r*0.2,r*0.1,cx,cy,r);
        g.addColorStop(0,'rgba(255,244,228,0.78)'); g.addColorStop(0.45,'rgba(225,198,182,0.42)');
        g.addColorStop(0.8,'rgba(130,125,145,0.14)'); g.addColorStop(1,'rgba(90,95,120,0)');
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();
      });
    });
    cloudPuffTex.wrapS = cloudPuffTex.wrapT = THREE.ClampToEdgeWrapping;

    terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, bumpMap: rockBump, bumpScale: 2.8, roughness: 0.9, metalness: 0.03 });
    pineGeo = buildPineGeo();
    pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });

    river = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 1400),
      new THREE.MeshStandardMaterial({ color:0x164666, metalness:0.86, roughness:0.16, bumpMap:waterBump, bumpScale:0.55, emissive:0x22202e, emissiveIntensity:0.32 })
    );
    river.rotation.x = -Math.PI / 2;
    river.position.y = -25.6;
    scene.add(river);

    chunks = [];
    for (let i = 0; i < CHUNK_COUNT; i++) chunks.push(buildChunk(scene, -i * CHUNK_LEN));

    clouds = [];
    const cloudMatHigh = new THREE.SpriteMaterial({ map:cloudPuffTex, transparent:true, opacity:0.62, depthWrite:false, fog:true });
    const cloudMatLow  = new THREE.SpriteMaterial({ map:cloudPuffTex, transparent:true, opacity:0.3, depthWrite:false, fog:true });
    for (let i = 0; i < 28; i++) {
      const zPos = -i * 30 - 40, near = i % 4 === 0;
      const sp = new THREE.Sprite(near ? cloudMatLow : cloudMatHigh);
      sp.position.set(riverCenter(zPos) + (near ? (Math.random()-0.5)*44 : (Math.random()-0.5)*320), near ? (2+Math.random()*18) : (32+Math.random()*58), zPos);
      const sc = near ? (46+Math.random()*34) : (78+Math.random()*88);
      sp.scale.set(sc * 1.7, sc * 0.72, 1);
      sp.userData.nearPath = near;
      scene.add(sp);
      clouds.push(sp);
    }
  }

  function buildChunk(scene, zStart) {
    const g = new THREE.Group();
    const geo = new THREE.PlaneGeometry(330, CHUNK_LEN, 56, 32);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, colors = [], col = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const vx=pos.getX(i), localZ=pos.getZ(i), wz=zStart+localZ, rc=riverCenter(wz), xW=vx+rc*0.5;
      pos.setX(i, xW); const vy=terrainHeight(xW, wz); pos.setY(i, vy);
      const dist = Math.abs(xW - rc), n = smoothNoise(xW*0.09, wz*0.09);
      // Palet gunung salju + tebing batu gelap + lembah hijau
      if (dist < 23.2) col.setHex(0xe8eef2);
      else if (dist < 26.2) col.setHex(0xb8a484);
      else if (vy < -6) col.setHex(n > 0.42 ? 0x2c562e : 0x4b6e30);
      else if (vy < 14) col.setHex(n > 0.48 ? 0x5c5552 : 0x3e3937);
      else if (vy < 28) col.setHex(n > 0.52 ? 0xdde5ec : 0x4d4a48);
      else col.setHex(0xf1f5f9);
      colors.push(col.r, col.g, col.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, terrainMat));

    const inst = new THREE.InstancedMesh(pineGeo, pineMat, 140), dummy = new THREE.Object3D(), tc = new THREE.Color();
    let placed = 0;
    for (let i = 0; i < 300 && placed < 140; i++) {
      const localZ = (Math.random()-0.5)*CHUNK_LEN, wz = zStart+localZ, rc = riverCenter(wz);
      const wx = rc + (Math.random()<0.5?-1:1)*(25 + Math.random()*46), wy = terrainHeight(wx, wz);
      if (wy > 10 || wy < -24) continue;
      dummy.position.set(wx, wy - 0.6, localZ);
      const s = 0.7 + Math.random()*0.95;
      dummy.scale.set(s, s*1.12, s);
      dummy.rotation.y = Math.random()*Math.PI*2;
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);
      tc.setHex(Math.random() < 0.25 ? 0x4d7c2b : (Math.random() < 0.5 ? 0x1d4724 : 0x2f5e2e));
      inst.setColorAt(placed, tc);
      placed++;
    }
    inst.count = placed;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    g.add(inst);
    g.position.z = zStart;
    scene.add(g);
    return g;
  }

  function buildJet(tint = 0xffffff, stripeHex = 0x1652c0, isPlayer = true) {
    const jet = new THREE.Group();
    const tex = isPlayer ? playerCamoTex : enemyCamoTex;
    const hull = new THREE.MeshStandardMaterial({ map:tex, color:tint, bumpMap:tex, bumpScale:0.08, metalness:0.72, roughness:0.32 });
    const stripe = new THREE.MeshStandardMaterial({ color:stripeHex, metalness:0.58, roughness:0.25 });
    const dark = new THREE.MeshStandardMaterial({ color:0x1b2028, metalness:0.94, roughness:0.2 });
    const glass = new THREE.MeshStandardMaterial({ color:0x162b3e, metalness:0.96, roughness:0.06, emissive:0x0c1e2e });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.74,4.9,14), hull); body.rotation.x=Math.PI/2; body.scale.set(1.35,1,0.72); jet.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.48,2.6,14), hull); nose.rotation.x=-Math.PI/2; nose.position.set(0,-0.05,-3.6); nose.scale.set(1.2,1,0.78); jet.add(nose);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.38,14,10), glass); canopy.scale.set(0.82,0.62,2.4); canopy.position.set(0,0.44,-1.45); jet.add(canopy);

    const ws = new THREE.Shape(); ws.moveTo(0,0.65); ws.lineTo(3.55,-0.85); ws.lineTo(3.55,-1.55); ws.lineTo(0,-1.2);
    const wGeo = new THREE.ExtrudeGeometry(ws,{depth:0.1,bevelEnabled:false}); wGeo.rotateX(-Math.PI/2);
    const wR = new THREE.Mesh(wGeo,hull); wR.position.set(0.35,0.02,0.2); jet.add(wR);
    const wL = wR.clone(); wL.scale.x=-1; wL.position.x=-0.35; jet.add(wL);

    const sR = new THREE.Mesh(new THREE.BoxGeometry(2.7,0.12,0.4),stripe); sR.position.set(1.95,0.04,0.68); sR.rotation.y=-0.38; jet.add(sR);
    const sL = sR.clone(); sL.position.x=-1.95; sL.rotation.y=0.38; jet.add(sL);

    for (const s of [-1, 1]) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.38,0.42,1.65), dark); intake.position.set(s*0.76,-0.05,-0.85); jet.add(intake);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,1.5,8), dark); rail.rotation.x=Math.PI/2; rail.position.set(s*3.9,0.02,1.25); jet.add(rail);
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.09,6,6), new THREE.MeshBasicMaterial({color:s<0?0xff3333:0x33ff66})); nav.position.set(s*3.9,0.05,0.55); jet.add(nav);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08,1.45,1.18), hull); fin.position.set(s*0.74,0.7,1.88); fin.rotation.z=s*-0.32; fin.rotation.x=0.25; jet.add(fin);
      const stab = new THREE.Mesh(new THREE.BoxGeometry(1.55,0.07,0.92), hull); stab.position.set(s*1.18,-0.04,2.28); stab.rotation.y=s*-0.25; jet.add(stab);
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.26,0.95,12), dark); noz.rotation.x=Math.PI/2; noz.position.set(s*0.38,-0.02,2.55); jet.add(noz);

      const fOut = new THREE.Mesh(new THREE.ConeGeometry(0.36,4.2,12).rotateX(-Math.PI/2), isPlayer ? SkyFX.getFlameOuter() : new THREE.MeshBasicMaterial({color:0xff5533,transparent:true,opacity:0.85}));
      fOut.position.set(s*0.38,-0.02,4.9); fOut.name='burner'; jet.add(fOut);
      if (isPlayer) {
        const fIn = new THREE.Mesh(new THREE.ConeGeometry(0.18,2.6,10).rotateX(-Math.PI/2), SkyFX.getFlameInner());
        fIn.position.set(s*0.38,-0.02,4.1); fIn.name='burner'; jet.add(fIn);
      }
    }
    return jet;
  }

  function update(scene, camera, worldZ, dt, waterSpeed) {
    river.position.z = worldZ - 420;
    waterBump.offset.y -= dt * waterSpeed;
    skyDome.position.copy(camera.position);
    sunLight.position.copy(camera.position).addScaledVector(sunDir, 400);

    chunks.forEach(ch => {
      if (ch.position.z > worldZ + CHUNK_LEN * 0.9) {
        const minZ = Math.min(...chunks.map(c => c.position.z));
        scene.remove(ch);
        chunks[chunks.indexOf(ch)] = buildChunk(scene, minZ - CHUNK_LEN);
      }
    });
    clouds.forEach(sp => {
      if (sp.position.z > worldZ + 35) {
        const newZ = worldZ - 680 - Math.random() * 140;
        const near = sp.userData.nearPath;
        sp.position.set(riverCenter(newZ) + (near ? (Math.random()-0.5)*44 : (Math.random()-0.5)*320), near ? (2+Math.random()*18) : (32+Math.random()*58), newZ);
      }
    });
  }

  return { init, buildJet, update, riverCenter, riverSlope, getMissileTex: () => missileTex };
})();
