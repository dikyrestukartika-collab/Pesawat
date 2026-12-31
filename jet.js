// jet.js — Fix: Proporsi F/A-18 rapi, sayap menyapu menyatu, dual nozzle besar, afterburner inti putih + lampu ujung sayap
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
      bumpScale: 0.04,
      metalness: 0.62,
      roughness: 0.30
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      metalness: 0.50,
      roughness: 0.34
    });

    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.84,
      roughness: 0.32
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

    // Badan pesawat lebih padat
    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.68, 5.4, 12).rotateX(Math.PI / 2),
      bodyMat
    );
    group.add(fuselage);

    // Strip biru atas badan
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 4.6), accentMat);
    spine.position.set(0, 0.44, 0.2);
    group.add(spine);

    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 2.3, 12).rotateX(-Math.PI / 2),
      darkMat
    );
    nose.position.z = -3.85;
    group.add(nose);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), glassMat);
    canopy.scale.set(0.92, 0.72, 2.5);
    canopy.position.set(0, 0.48, -1.1);
    group.add(canopy);

    // Sayap menyapu ke belakang (miring proporsional & menyatu dengan badan)
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.45), bodyMat);
      wing.position.set(s * 1.95, -0.02, 0.45);
      wing.rotation.y = s * -0.28;
      group.add(wing);

      // Strip aksen biru di sayap
      const wStripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.13, 1.46), accentMat);
      wStripe.position.set(s * 2.55, -0.015, 0.62);
      wStripe.rotation.y = s * -0.28;
      group.add(wStripe);

      // Stabilizer horizontal belakang
      const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.10, 0.95), bodyMat);
      hTail.position.set(s * 1.35, -0.02, 2.35);
      hTail.rotation.y = s * -0.25;
      group.add(hTail);

      // Ekor vertikal miring ganda
      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.45, 1.25), accentMat);
      vFin.position.set(s * 0.78, 0.72, 2.15);
      vFin.rotation.z = s * -0.28;
      group.add(vFin);

      // Lampu navigasi ujung sayap (kiri merah, kanan hijau)
      if (isPlayer) {
        const navLight = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 6, 6),
          new THREE.MeshBasicMaterial({ color: s === -1 ? 0xff2a2a : 0x22ff66 })
        );
        navLight.position.set(s * 3.45, 0.0, 0.88);
        group.add(navLight);
      }

      // Nozzle mesin ganda besar
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.30, 1.0, 12).rotateX(Math.PI / 2),
        darkMat
      );
      nozzle.position.set(s * 0.44, -0.02, 2.85);
      group.add(nozzle);

      // Afterburner ganda cerah (inti putih + luar oranye)
      const burnerGroup = new THREE.Group();
      burnerGroup.name = 'burner';
      burnerGroup.position.set(s * 0.44, -0.02, 3.35);

      const outerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.30, 2.8, 10).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: isPlayer ? 0xff8000 : 0xff3b1f, transparent: true, opacity: 0.80 })
      );
      outerFlame.position.z = 1.35;

      const innerCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 1.85, 8).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfff8dc, transparent: true, opacity: 0.96 })
      );
      innerCore.position.z = 0.88;

      burnerGroup.add(outerFlame, innerCore);
      group.add(burnerGroup);
    }

    return group;
  }

  return { buildJet };
})();
