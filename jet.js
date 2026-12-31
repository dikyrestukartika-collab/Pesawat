// jet.js — Level 2–5 Upgrade: Sayap Menyapu (Swept Wing), PBR Lebih Tegas & Afterburner Ganda Cerah
window.SkyJet = (() => {
  function buildJet(primaryHex = 0xcbd5e1, accentHex = 0x1d4ed8, isPlayer = true) {
    const group = new THREE.Group();

    const pHexStr = '#' + new THREE.Color(primaryHex).getHexString();
    const aHexStr = '#' + new THREE.Color(accentHex).getHexString();
    const texSet = window.SkyTextures
      ? SkyTextures.createJetMetalSet(pHexStr, aHexStr)
      : { map: null, bumpMap: null };

    const bodyMat = new THREE.MeshStandardMaterial({
      color: primaryHex,
      map: texSet.map,
      bumpMap: texSet.bumpMap,
      bumpScale: 0.05,
      metalness: 0.65,
      roughness: 0.30
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      metalness: 0.55,
      roughness: 0.32
    });

    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.82,
      roughness: 0.36
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: isPlayer ? 0x38bdf8 : 0xf97316,
      metalness: 0.92,
      roughness: 0.08,
      transparent: true,
      opacity: 0.88,
      emissive: isPlayer ? 0x0c4a6e : 0x7c2d12,
      emissiveIntensity: 0.45
    });

    // Badan pesawat lebih aerodinamis
    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.40, 0.60, 5.6, 12).rotateX(Math.PI / 2),
      bodyMat
    );
    group.add(fuselage);

    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.40, 2.5, 12).rotateX(-Math.PI / 2),
      darkMat
    );
    nose.position.z = -4.05;
    group.add(nose);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), glassMat);
    canopy.scale.set(0.92, 0.70, 2.6);
    canopy.position.set(0, 0.42, -1.2);
    group.add(canopy);

    // Sayap menyapu ke belakang (swept wing) kiri & kanan
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, -1.2);
    wingShape.lineTo(3.5, 0.9);
    wingShape.lineTo(3.5, 1.55);
    wingShape.lineTo(0, 1.15);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: false });
    wingGeo.rotateX(Math.PI / 2);

    const rightWing = new THREE.Mesh(wingGeo, bodyMat);
    rightWing.position.set(0.25, 0.0, 0.25);
    group.add(rightWing);

    const leftWing = new THREE.Mesh(wingGeo, bodyMat);
    leftWing.scale.x = -1;
    leftWing.position.set(-0.25, 0.0, 0.25);
    group.add(leftWing);

    for (const s of [-1, 1]) {
      // Strip aksen & rail rudal
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6).rotateX(Math.PI / 2), accentMat);
      rail.position.set(s * 3.72, -0.04, 1.25);
      group.add(rail);

      // Ekor vertikal miring
      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 1.35), accentMat);
      vFin.position.set(s * 0.74, 0.75, 2.2);
      vFin.rotation.z = s * -0.26;
      group.add(vFin);

      // Nozzle ganda + Afterburner inti putih + luar oranye
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.9, 12).rotateX(Math.PI / 2), darkMat);
      nozzle.position.set(s * 0.38, -0.02, 2.85);
      group.add(nozzle);

      const burnerGroup = new THREE.Group();
      burnerGroup.name = 'burner';
      burnerGroup.position.set(s * 0.38, -0.02, 3.35);

      const outerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 2.4, 10).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: isPlayer ? 0xff7b00 : 0xff3b1f, transparent: true, opacity: 0.75 })
      );
      outerFlame.position.z = 1.15;

      const innerCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 1.55, 8).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfff5cc, transparent: true, opacity: 0.95 })
      );
      innerCore.position.z = 0.72;

      burnerGroup.add(outerFlame, innerCore);
      group.add(burnerGroup);
    }

    // Stabilizer horizontal
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.1, 1.05), bodyMat);
    hTail.position.set(0, 0.0, 2.45);
    group.add(hTail);

    return group;
  }

  return { buildJet };
})();
