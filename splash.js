// splash.js — Efek Cipratan Air & Riak Sungai (Saat Jet Terbang Rendah / Puing Jatuh)
window.SkySplash = (() => {
  let sceneRef = null;
  const drops = [];
  let dropGeo = null;
  let dropMat = null;

  function init(scene) {
    sceneRef = scene;
    dropGeo = new THREE.SphereGeometry(0.38, 6, 6);
    dropMat = new THREE.MeshBasicMaterial({
      color: 0xe6f7ff,
      transparent: true,
      opacity: 0.82
    });
  }

  function spawn(x, y, z, count = 10, power = 1.0) {
    if (!sceneRef) return;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.position.set(x + (Math.random() - 0.5) * 2.5, y, z + (Math.random() - 0.5) * 2.5);
      const s = (0.6 + Math.random() * 1.1) * power;
      m.scale.set(s, s * 1.4, s);
      sceneRef.add(m);
      drops.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 18 * power,
        vy: (8 + Math.random() * 14) * power,
        vz: (Math.random() - 0.5) * 12 * power,
        life: 0.55 + Math.random() * 0.35
      });
    }
  }

  function update(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life -= dt;
      d.vy -= 38 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      if (d.life <= 0 || d.mesh.position.y < -26.5) {
        if (sceneRef) sceneRef.remove(d.mesh);
        drops.splice(i, 1);
      }
    }
  }

  return { init, spawn, update };
})();
