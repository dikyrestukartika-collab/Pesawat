// jet.js — Model 3D Jet Tempur Prosedural dengan Tekstur PBR (Level 1–6)
window.SkyJet = (() => {
  function buildJet(primaryHex = 0xdbe3ec, accentHex = 0x1652c0, isPlayer = true) {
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
      metalness: 0.58,
      roughness: 0.36
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      metalness: 0.5,
      roughness: 0.35
    });

    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.72,
      roughness: 0.42
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: isPlayer ? 0x38bdf8 : 0xf97316,
      metalness: 0.9,
      roughness: 0.12,
      transparent: true,
      opacity: 0.85,
      emissive: isPlayer ? 0x0c4a6e : 0x7c2d12,
      emissiveIntensity: 0.35
    });

    // Badan pesawat (fuselage)
    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.62, 5.4, 10).rotateX(Math.PI / 2),
      bodyMat
    );
    group.add(fuselage);

    // Hidung lancip (nose cone)
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 2.2, 10).rotateX(-Math.PI / 2),
      darkMat
    );
    nose.position.z = -3.8;
    group.add(nose);

    // Kokpit (canopy)
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 12, 8),
      glassMat
    );
    canopy.scale.set(0.95, 0.72, 2.55);
    canopy.position.set(0, 0.42, -1.1);
    group.add(canopy);

    // Sayap utama (swept wings)
    const wingGeo = new THREE.BoxGeometry(7.2, 0.12, 2.1);
    const wings = new THREE.Mesh(wingGeo, bodyMat);
    wings.position.set(0, -0.05, 0.35);
    group.add(wings);

    // Strip aksen di ujung sayap
    for (const s of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 1.8), accentMat);
      tip.position.set(s * 3.15, -0.05, 0.55);
      group.add(tip);

      // Wingtip missile rail
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6).rotateX(Math.PI / 2), darkMat);
      rail.position.set(s * 3.65, -0.06, 0.55);
      group.add(rail);
    }

    // Ekor horizontal (tailplanes)
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 1.1), bodyMat);
    hTail.position.set(0, 0.02, 2.25);
    group.add(hTail);

    // Sirip vertikal kembar (twin vertical stabilizers)
    for (const s of [-1, 1]) {
      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.45, 1.3), accentMat);
      vFin.position.set(s * 0.72, 0.72, 2.15);
      vFin.rotation.z = s * -0.22;
      group.add(vFin);

      // Engine nozzle + afterburner
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.28, 0.85, 10).rotateX(Math.PI / 2),
        darkMat
      );
      nozzle.position.set(s * 0.38, -0.02, 2.75);
      group.add(nozzle);

      const burnerMat = new THREE.MeshBasicMaterial({
        color: isPlayer ? 0xffb347 : 0xff5a36,
        transparent: true,
        opacity: 0.92
      });
      const burner = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 1.9, 8).rotateX(Math.PI / 2),
        burnerMat
      );
      burner.name = 'burner';
      burner.position.set(s * 0.38, -0.02, 3.95);
      group.add(burner);
    }

    return group;
  }

  return { buildJet };
})();
