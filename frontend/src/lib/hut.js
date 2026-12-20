/*
 * The small rotating mud-hut model on the home page (thumbnail and the
 * "Explore Repair Model" dialog). Built with the npm `three` package.
 *
 *   const hut = createHut(canvas, { touchAction: 'pan-y' });   // null if WebGL is missing
 *   hut.hl('roof' | 'wall' | 'base' | null)                    // highlight one part
 *   hut.dispose()
 */
import * as THREE from 'three';

// three r155+ measures light in different units than the r128 this scene was
// tuned for; multiplying by PI keeps the same brightness.
const PI = Math.PI;

export function createHut(cv, { touchAction = 'pan-y' } = {}) {
  let R;
  try {
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  } catch (e) {
    return null;
  }

  const sc = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1.6, 0.1, 100);
  const G = new THREE.Group();

  sc.add(new THREE.HemisphereLight(0xfff1dc, 0x6b5236, 0.95 * PI));
  const sun = new THREE.DirectionalLight(0xffe2b8, 0.9 * PI);
  sun.position.set(4, 6, 5);
  sc.add(sun);
  sc.add(G);
  cam.position.set(0, 3.4, 8.8);
  cam.lookAt(0, 1.7, 0);

  const M = (c, flat) =>
    flat
      ? new THREE.MeshPhongMaterial({ color: c, flatShading: true, specular: 0x000000, shininess: 0 })
      : new THREE.MeshLambertMaterial({ color: c });

  const P = { roof: new THREE.Group(), wall: new THREE.Group(), base: new THREE.Group() };
  G.add(P.roof, P.wall, P.base);

  function wob(g, f) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const k = f(Math.atan2(z, x), y);
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
  }

  function add(g, m, grp, x, y, z) {
    const s = new THREE.Mesh(g, m);
    s.position.set(x || 0, y || 0, z || 0);
    grp.add(s);
    return s;
  }

  add(new THREE.CylinderGeometry(3.4, 3.4, 0.1, 48), M(0xd8b98a), G, 0, -0.05, 0);
  add(new THREE.CylinderGeometry(1.95, 2.05, 0.25, 40), M(0xa07a52), P.base, 0, 0.125, 0);

  const wg = new THREE.CylinderGeometry(1.75, 1.85, 1.7, 40, 6, true);
  wob(wg, (a, y) => 1 + 0.025 * Math.sin(a * 6 + y * 9));
  add(wg, M(0xb98b5e, true), P.wall, 0, 1.1, 0);
  add(new THREE.BoxGeometry(0.9, 1.3, 0.1), M(0x7a4a2a), P.wall, 0, 0.9, 1.86);
  add(new THREE.BoxGeometry(0.7, 1.15, 0.12), M(0x2a1a10), P.wall, 0, 0.83, 1.88);

  const wa = 1.3;
  const wn = add(new THREE.BoxGeometry(0.4, 0.4, 0.1), M(0x2a1a10), P.wall, Math.sin(wa) * 1.84, 1.45, Math.cos(wa) * 1.84);
  wn.rotation.y = wa;

  // cracks in the wall
  [[0.9, 0.5], [-1.0, 0.9], [2.3, 0.6]].forEach((c) => {
    for (let j = 0; j < 4; j++) {
      const aa = c[0] + (j % 2 ? 0.03 : -0.03);
      const b = add(new THREE.BoxGeometry(0.035, 0.28, 0.03), M(0x4a2e1a), P.wall, Math.sin(aa) * 1.86, c[1] + j * 0.24, Math.cos(aa) * 1.86);
      b.rotation.y = aa;
      b.rotation.z = j % 2 ? 0.35 : -0.35;
    }
  });

  // thatched roof
  const rg = new THREE.ConeGeometry(2.45, 1.9, 40, 5);
  wob(rg, (a, y) => 1 + 0.035 * Math.sin(a * 20 + y * 8));
  add(rg, M(0xc29a4a, true), P.roof, 0, 2.85, 0);
  [0.2, 0.45, 0.7].forEach((t) => {
    const r = add(new THREE.TorusGeometry(2.45 * (1 - t) + 0.04, 0.04, 6, 40), M(0x8f6a2c), P.roof, 0, 1.9 + t * 1.9, 0);
    r.rotation.x = Math.PI / 2;
  });
  const er = add(new THREE.TorusGeometry(2.45, 0.07, 6, 40), M(0x8f6a2c), P.roof, 0, 1.9, 0);
  er.rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.18, 12, 10), M(0x8a5a3a), P.roof, 0, 3.9, 0);

  G.rotation.y = 0.6;

  function hl(name) {
    Object.keys(P).forEach((k) => {
      P[k].traverse((m) => {
        if (m.material && m.material.emissive) m.material.emissive.setHex(k === name ? 0x6b3a00 : 0);
      });
    });
  }

  // drag to turn, slow spin when the visitor has not asked for less motion
  let drag = false;
  let lx = 0;
  const still = !window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  cv.style.touchAction = touchAction;

  const down = (e) => {
    drag = true;
    lx = e.clientX;
    cv.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (drag) {
      G.rotation.y += (e.clientX - lx) * 0.012;
      lx = e.clientX;
    }
  };
  const up = () => {
    drag = false;
  };
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);

  let raf = 0;
  let alive = true;
  function loop() {
    if (!alive) return;
    if (cv.offsetParent) {
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (cv.width !== Math.round(w * Math.min(window.devicePixelRatio, 2))) {
        R.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        R.setSize(w, h, false);
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
      }
      if (!drag && still) G.rotation.y += 0.004;
      R.render(sc, cam);
    }
    raf = requestAnimationFrame(loop);
  }
  loop();

  function dispose() {
    alive = false;
    cancelAnimationFrame(raf);
    cv.removeEventListener('pointerdown', down);
    cv.removeEventListener('pointermove', move);
    cv.removeEventListener('pointerup', up);
    cv.removeEventListener('pointercancel', up);
    sc.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    R.dispose();
  }

  return { hl, dispose };
}
