// pipeline.js — Render Pipeline, Atmospheric Scattering & Tone Mapping (Level 3–6)
window.SkyPipeline = (() => {
  function setupRenderer(renderer, mode = 'ULTRA') {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputEncoding = THREE.sRGBEncoding;
    applyMode(renderer, null, mode);
  }

  function applyMode(renderer, scene, mode = 'ULTRA') {
    const dpr = window.devicePixelRatio || 1;
    if (mode === 'RINGAN') {
      renderer.setPixelRatio(0.85);
      renderer.toneMappingExposure = 1.12;
      if (scene && scene.fog) scene.fog.density = 0.0023;
      return 0.55;
    } else if (mode === 'NORMAL') {
      renderer.setPixelRatio(Math.min(dpr, 1.35));
      renderer.toneMappingExposure = 1.18;
      if (scene && scene.fog) scene.fog.density = 0.00168;
      return 1.0;
    } else {
      // ULTRA — Level 6 look
      renderer.setPixelRatio(Math.min(dpr, 1.75));
      renderer.toneMappingExposure = 1.24;
      if (scene && scene.fog) scene.fog.density = 0.00142;
      return 1.35;
    }
  }

  function setupAtmosphere(scene) {
    // Atmospheric scattering hangat seperti referensi Level 3–6
    scene.fog = new THREE.FogExp2(0xd8a882, 0.00142);

    const hemi = new THREE.HemisphereLight(0xffe6cc, 0x3b4d5e, 1.05);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffdfb0, 1.85);
    sun.position.set(120, 140, -180);
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7cc8ff, 0.65);
    rim.position.set(-90, 40, 120);
    scene.add(rim);

    return { hemi, sun, rim };
  }

  return { setupRenderer, applyMode, setupAtmosphere };
})();
