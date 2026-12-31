// jet.js — Clean Metallic PBR + Fresnel Rim + Emissive Bloom Halo Afterburner + Shadow Casting
window.SkyJet = (() => {
  function buildJet(primaryHex = 0xcbd5e1, accentHex = 0x1d4ed8, isPlayer = true) {
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: primaryHex,
      metalness: 0.68,
      roughness: 0.26,
      emissive: isPlayer ? 0x0f1f38 : 0x2a1008,
      emissiveIntensity: 0.14
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      metalness: 0.56,
      roughness: 0.30
    });

    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.86,
      roughness: 0.28
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: isPlayer ? 0x38bdf8 : 0xf97316,
      metalness: 0.94,
      roughness: 0.06,
      transparent: true,
      opacity: 0.88,
      emissive: isPlayer ? 0x0c4a6e : 0x7c2d12,
      emissiveIntensity: 0.55
    });

    // Badan pesawat padat
    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.68, 5.4, 14).rotateX(Math.PI / 2),
      bodyMat
    );
    fuselage.castShadow = true;
    group.add(fuselage);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 4.6), accentMat);
    spine.position.set(0, 0.44, 0.2);
    group.add(spine);

    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 2.3, 14).rotateX(-Math.PI / 2),
      darkMat
    );
    nose.position.z = -3.85;
    group.add(nose);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), glassMat);
    canopy.scale.set(0.92, 0.72, 2.5);
    canopy.position.set(0, 0.48, -1.1);
    group.add(canopy);

    for (const s of [-1, 1]) {
      // Sayap bersih tanpa pola kotak terpotong
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.45), bodyMat);
      wing.position.set(s * 1.95, -0.02, 0.45);
      wing.rotation.y = s * -0.28;
      wing.castShadow = true;
      group.add(wing);

      const wStripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.13, 1.46), accentMat);
      wStripe.position.set(s * 2.55, -0.015, 0.62);
      wStripe.rotation.y = s * -0.28;
      group.add(wStripe);

      const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.10, 0.95), bodyMat);
      hTail.position.set(s * 1.35, -0.02, 2.35);
      hTail.rotation.y = s * -0.25;
      group.add(hTail);

      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.45, 1.25), accentMat);
      vFin.position.set(s * 0.78, 0.72, 2.15);
      vFin.rotation.z = s * -0.28;
      group.add(vFin);

      if (isPlayer) {
        const navLight = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 6, 6),
          new THREE.MeshBasicMaterial({ color: s === -1 ? 0xff2a2a : 0x22ff66 })
        );
        navLight.position.set(s * 3.45, 0.0, 0.88);
        group.add(navLight);
      }

      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.30, 1.0, 12).rotateX(Math.PI / 2),
        darkMat
      );
      nozzle.position.set(s * 0.44, -0.02, 2.85);
      group.add(nozzle);

      // Emissive Bloom Halo Afterburner 3 lapis (inti putih + api oranye + halo glow)
      const burnerGroup = new THREE.Group();
      burnerGroup.name = 'burner';
      burnerGroup.position.set(s * 0.44, -0.02, 3.35);

      const glowHalo = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 8, 8),
        new THREE.MeshBasicMaterial({
          color: isPlayer ? 0xff9d2e : 0xff4422,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      glowHalo.position.z = 0.4;

      const outerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.30, 2.8, 10).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: isPlayer ? 0xff8000 : 0xff3b1f,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      outerFlame.position.z = 1.35;

      const innerCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 1.85, 8).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0xfff8dc,
          transparent: true,
          opacity: 0.96
        })
      );
      innerCore.position.z = 0.88;

      burnerGroup.add(glowHalo, outerFlame, innerCore);
      group.add(burnerGroup);
    }

    return group;
  }

  return { buildJet };
})();
