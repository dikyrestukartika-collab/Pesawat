// fx.js — Modul VFX (GPU Particles + Gravitasi Puing + Shader Afterburner + Speed Lines)
window.SkyFX = (() => {
  const MAX_P = 1800;
  let pOrigin, pVel, pStart, pLife, pSize, pColor, pGrav, pGeo, pMat, pCursor = 0;
  let flameOuterMat, flameInnerMat;
  let fxCanvas, fxCtx, streaks = [], flashEl;

  function init(scene) {
    flashEl = document.getElementById('flash-fx');
    fxCanvas = document.getElementById('speed-fx');
    fxCtx = fxCanvas.getContext('2d');
    resize();
    streaks = Array.from({ length: 28 }, () => ({
      angle: Math.random() * Math.PI * 2,
      dist: 0.25 + Math.random() * 0.55,
      len: 35 + Math.random() * 80,
      speed: 1.4 + Math.random() * 1.8,
      alpha: 0.12 + Math.random() * 0.25
    }));

    pOrigin = new Float32Array(MAX_P * 3);
    pVel    = new Float32Array(MAX_P * 3);
    pStart  = new Float32Array(MAX_P);
    pLife   = new Float32Array(MAX_P);
    pSize   = new Float32Array(MAX_P);
    pColor  = new Float32Array(MAX_P * 3);
    pGrav   = new Float32Array(MAX_P);

    pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pOrigin, 3));
    pGeo.setAttribute('aVel',     new THREE.BufferAttribute(pVel, 3));
    pGeo.setAttribute('aStart',   new THREE.BufferAttribute(pStart, 1));
    pGeo.setAttribute('aLife',    new THREE.BufferAttribute(pLife, 1));
    pGeo.setAttribute('aSize',    new THREE.BufferAttribute(pSize, 1));
    pGeo.setAttribute('aColor',   new THREE.BufferAttribute(pColor, 3));
    pGeo.setAttribute('aGrav',    new THREE.BufferAttribute(pGrav, 1));

    pMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute vec3 aVel; attribute float aStart; attribute float aLife; attribute float aSize; attribute vec3 aColor; attribute float aGrav;
        uniform float uTime; varying float vAlpha; varying vec3 vColor;
        void main(){
          float age = uTime - aStart;
          if(age < 0.0 || age > aLife){ gl_Position = vec4(9999.0); gl_PointSize = 0.0; vAlpha = 0.0; return; }
          float t = age / aLife;
          vec3 pos = position + aVel * age + vec3(0.0, 0.5 * aGrav * age * age, 0.0);
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((aSize * (1.0 + t * 1.25)) / max(1.0, -mv.z), 1.5, 96.0);
          vAlpha = pow(1.0 - t, 1.35);
          vColor = aColor * (1.25 - t * 0.35);
        }`,
      fragmentShader: `
        varying float vAlpha; varying vec3 vColor;
        void main(){
          float d = length(gl_PointCoord - vec2(0.5));
          if(d > 0.5) discard;
          gl_FragColor = vec4(vColor, smoothstep(0.5, 0.04, d) * vAlpha);
        }`
    });

    const pts = new THREE.Points(pGeo, pMat);
    pts.frustumCulled = false;
    scene.add(pts);

    // Shader Api Afterburner 2 Lapis
    flameOuterMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xff6b1a) } },
      vertexShader: `varying vec2 vUv; uniform float uTime; void main(){ vUv=uv; vec3 p=position; p.x+=sin(uTime*48.0+p.y*5.0)*0.07*(1.0-uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uColor; void main(){ float pulse=0.72+0.28*sin(uTime*60.0+vUv.y*12.0); float tip=smoothstep(0.0,0.9,vUv.y); gl_FragColor=vec4(uColor*pulse*1.2, tip*0.92); }`
    });
    flameInnerMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xfff4c2) } },
      vertexShader: `varying vec2 vUv; uniform float uTime; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uColor; void main(){ float pulse=0.82+0.18*cos(uTime*70.0+vUv.y*16.0); gl_FragColor=vec4(uColor*pulse*1.4, smoothstep(0.0,0.85,vUv.y)); }`
    });
  }

  function resize() {
    if (!fxCanvas) return;
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
  }

  function flash(color = 'rgba(255,220,140,0.38)') {
    if (!flashEl) return;
    flashEl.style.background = color;
    setTimeout(() => { flashEl.style.background = 'rgba(255,220,140,0)'; }, 100);
  }

  function emit(x, y, z, vx, vy, vz, life, size, hex, nowSec, grav = 4.0) {
    const i = pCursor % MAX_P;
    pCursor++;
    const c = new THREE.Color(hex);
    pOrigin[i*3] = x; pOrigin[i*3+1] = y; pOrigin[i*3+2] = z;
    pVel[i*3]    = vx; pVel[i*3+1]   = vy; pVel[i*3+2]   = vz;
    pStart[i]    = nowSec; pLife[i] = life; pSize[i] = size;
    pGrav[i]     = grav;
    pColor[i*3]  = c.r; pColor[i*3+1] = c.g; pColor[i*3+2] = c.b;
  }

  function flush() {
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.aVel.needsUpdate     = true;
    pGeo.attributes.aStart.needsUpdate   = true;
    pGeo.attributes.aLife.needsUpdate    = true;
    pGeo.attributes.aSize.needsUpdate    = true;
    pGeo.attributes.aColor.needsUpdate   = true;
    pGeo.attributes.aGrav.needsUpdate    = true;
  }

  function explode(pos, nowSec, big = false) {
    const k = big ? 1.8 : 1.0;
    // Kilatan inti putih
    for (let i = 0; i < 14 * k; i++) emit(pos.x, pos.y, pos.z, (Math.random()-0.5)*18*k, (Math.random()-0.5)*18*k, (Math.random()-0.5)*18*k, 0.3, 260*k, 0xfff6d6, nowSec, 0);
    // Bola api oranye
    for (let i = 0; i < 36 * k; i++) emit(pos.x, pos.y, pos.z, (Math.random()-0.5)*38*k, (Math.random()-0.5)*30*k + 4, (Math.random()-0.5)*38*k, 0.78+Math.random()*0.35, 180*k, 0xff7b29, nowSec, -8);
    // Percikan puing jatuh ke bawah (gravitasi negatif kuat!)
    for (let i = 0; i < 32 * k; i++) emit(pos.x, pos.y, pos.z, (Math.random()-0.5)*56*k, 6+Math.random()*22*k, (Math.random()-0.5)*56*k, 1.1+Math.random()*0.6, 72*k, 0xffe066, nowSec, -36);
    // Asap hitam tebal yang naik lalu menyebar
    for (let i = 0; i < 22 * k; i++) emit(pos.x, pos.y, pos.z, (Math.random()-0.5)*20*k, 5+Math.random()*12, (Math.random()-0.5)*20*k, 1.6+Math.random()*0.5, 220*k, 0x5c534c, nowSec, 3);
    flush();
  }

  function update(nowSec, dt, speedIntensity) {
    pMat.uniforms.uTime.value = nowSec;
    flameOuterMat.uniforms.uTime.value = nowSec;
    flameInnerMat.uniforms.uTime.value = nowSec;

    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    if (speedIntensity < 0.01) return;
    const cx = fxCanvas.width * 0.5, cy = fxCanvas.height * 0.45, maxR = Math.hypot(cx, cy);
    fxCtx.lineCap = 'round';
    for (const s of streaks) {
      s.dist += s.speed * dt * (0.7 + speedIntensity * 0.9);
      if (s.dist > 1.25) { s.dist = 0.22 + Math.random() * 0.2; s.angle = Math.random() * Math.PI * 2; }
      const r1 = s.dist * maxR; if (r1 < maxR * 0.28) continue;
      const r2 = r1 + s.len * (0.65 + speedIntensity * 0.85);
      fxCtx.strokeStyle = `rgba(225,240,255,${s.alpha * (0.45 + speedIntensity * 0.65)})`;
      fxCtx.lineWidth = 1.1 + speedIntensity * 0.9;
      fxCtx.beginPath();
      fxCtx.moveTo(cx + Math.cos(s.angle) * r1, cy + Math.sin(s.angle) * r1);
      fxCtx.lineTo(cx + Math.cos(s.angle) * r2, cy + Math.sin(s.angle) * r2);
      fxCtx.stroke();
    }
  }

  return {
    init, resize, flash, emit, flush, explode, update,
    getFlameOuter: () => flameOuterMat,
    getFlameInner: () => flameInnerMat
  };
})();
