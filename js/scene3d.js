/* Escena 3D de Nexo (Three.js): un estuche de audífonos que se abre, los audífonos salen flotando
   y dos cables se dibujan sobre el piso. Todo ligado al scroll; la cámara sigue un poco al mouse.
   Si el equipo no tiene WebGL, se muestra solo el texto. */
(function () {
  'use strict';
  const sec = document.getElementById('s3d'); if (!sec) return;
  const canvas = document.getElementById('s3d-canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const fallback = () => sec.classList.add('no3d');
  try { const t = document.createElement('canvas'); if (!(t.getContext('webgl2') || t.getContext('webgl'))) { fallback(); return; } } catch (e) { fallback(); return; }

  Promise.all([import('three'), import('three/addons/environments/RoomEnvironment.js'), import('three/addons/geometries/RoundedBoxGeometry.js')])
    .then(([THREE, env, rb]) => build(THREE, env.RoomEnvironment, rb.RoundedBoxGeometry))
    .catch((e) => { console.warn('Escena 3D no disponible:', e); fallback(); });

  function build(THREE, RoomEnvironment, RoundedBoxGeometry) {
    const { Group, Mesh, Vector3 } = THREE;
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const lerp = (a, b, t) => a + (b - a) * t;

    /* ---------- Render ---------- */
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.03).texture;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

    const key = new THREE.DirectionalLight(0xffffff, 2.3);
    key.position.set(5, 16, 9); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
    key.shadow.radius = 7; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfe8ff, 0.55); rim.position.set(-8, 6, -10); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe6e6ea, 0.35));

    const floor = new Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.2 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    /* ---------- Materiales ---------- */
    const white = new THREE.MeshPhysicalMaterial({ color: 0xf3f3f1, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.75 });
    const satin = new THREE.MeshPhysicalMaterial({ color: 0xeeeeec, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.5, envMapIntensity: 0.7 });
    const silicone = new THREE.MeshPhysicalMaterial({ color: 0xececee, roughness: 0.78, sheen: 0.5, sheenRoughness: 0.8, sheenColor: 0xffffff });
    const mesh = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xdcdce0, metalness: 1, roughness: 0.2 });
    const cavity = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.85 });
    const led = new THREE.MeshStandardMaterial({ color: 0x3dff7a, emissive: 0x2bff6a, emissiveIntensity: 2.2 });
    const cableW = new THREE.MeshPhysicalMaterial({ color: 0xf0f0ee, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.7 });
    const cableB = new THREE.MeshPhysicalMaterial({ color: 0x242428, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    const shadowAll = (o) => o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

    const root = new Group(); scene.add(root);

    /* ---------- Estuche ---------- */
    const W = 6, H = 4.6, D = 2.3, R = 1.45, B = 0.4, SEAM = 2.75;
    function roundRect(w, h, rt, rb) {
      const s = new THREE.Shape(), x = -w / 2;
      s.moveTo(x + rb, 0);
      s.lineTo(x + w - rb, 0); if (rb) s.absarc(x + w - rb, rb, rb, -Math.PI / 2, 0, false);
      s.lineTo(x + w, h - rt); if (rt) s.absarc(x + w - rt, h - rt, rt, 0, Math.PI / 2, false);
      s.lineTo(x + rt, h); if (rt) s.absarc(x + rt, h - rt, rt, Math.PI / 2, Math.PI, false);
      s.lineTo(x, rb); if (rb) s.absarc(x + rb, rb, rb, Math.PI, Math.PI * 1.5, false);
      return s;
    }
    function extrude(shape) {
      const depth = D - 2 * B;
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelSegments: 14, curveSegments: 72 });
      g.translate(0, B, -depth / 2);
      g.computeVertexNormals();
      return g;
    }
    const caseG = new Group(); root.add(caseG);
    const body = new Mesh(extrude(roundRect(W - 2 * B, SEAM - 2 * B, 0, R - B)), white);
    caseG.add(body);
    const hinge = new Group(); hinge.position.set(0, SEAM, -D / 2 + 0.06); caseG.add(hinge);
    const lid = new Mesh(extrude(roundRect(W - 2 * B, H - SEAM - 2 * B, R - B, 0)), white);
    lid.position.set(0, 0, D / 2 - 0.06); hinge.add(lid);
    // cavidades de los audífonos en la cara superior del cuerpo
    [-1.3, 1.3].forEach((x) => {
      const c = new Mesh(new THREE.CircleGeometry(0.66, 64), cavity);
      c.rotation.x = -Math.PI / 2; c.scale.set(1, 0.72, 1); c.position.set(x, SEAM + 0.003, 0.08); caseG.add(c);
      const s = new Mesh(new THREE.CircleGeometry(0.24, 40), cavity);
      s.rotation.x = -Math.PI / 2; s.position.set(x * 1.15, SEAM + 0.003, -0.55); caseG.add(s);
    });
    const ledM = new Mesh(new THREE.CircleGeometry(0.055, 24), led); ledM.position.set(0, 1.65, D / 2 + 0.004); caseG.add(ledM);
    shadowAll(caseG);

    /* ---------- Audífonos ---------- */
    function earbud(sign) {
      const g = new Group();
      const RX = 0.72, RY = 0.62, RZ = 0.68;
      const head = new Mesh(new THREE.SphereGeometry(1, 72, 54), white); head.scale.set(RX, RY, RZ); g.add(head);
      const tip = new Mesh(new THREE.SphereGeometry(0.44, 56, 40), silicone); tip.scale.set(1, 0.82, 1); tip.position.set(-0.42 * sign, 0.04, 0.46); g.add(tip);
      const stemG = new Group(); stemG.position.set(0.14 * sign, -0.32, -0.08); stemG.rotation.z = 0.12 * sign; g.add(stemG);
      const neck = new Mesh(new THREE.SphereGeometry(1, 48, 36), white); neck.scale.set(0.3, 0.42, 0.3); neck.position.y = -0.22; stemG.add(neck);
      const stem = new Mesh(new THREE.CylinderGeometry(0.215, 0.19, 1.25, 48, 1), white); stem.position.y = -0.82; stemG.add(stem);
      const cap = new Mesh(new THREE.CylinderGeometry(0.191, 0.191, 0.07, 48), metal); cap.position.y = -1.48; stemG.add(cap);
      const ring = new Mesh(new THREE.TorusGeometry(0.183, 0.012, 12, 48), metal); ring.rotation.x = Math.PI / 2; ring.position.y = -1.445; stemG.add(ring);
      const grill = (dir, r) => {
        const n = new Vector3(...dir).normalize();
        const m = new Mesh(new THREE.CircleGeometry(r, 40), mesh);
        m.position.set(n.x * RX * 1.004, n.y * RY * 1.004, n.z * RZ * 1.004);
        m.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), n); m.scale.set(1, 0.62, 1); g.add(m);
      };
      grill([0.45 * sign, 0.6, -0.66], 0.2);
      grill([0.1 * sign, -0.15, -0.99], 0.12);
      shadowAll(g);
      return g;
    }
    const budL = earbud(1), budR = earbud(-1);
    root.add(budL, budR);
    const IN_L = { p: [-1.3, SEAM - 0.2, -0.05], r: [0, 0, 0] }, OUT_L = { p: [-3.5, 5.3, 1.7], r: [0.32, 0.95, 0.28] };
    const IN_R = { p: [1.3, SEAM - 0.2, -0.05], r: [0, 0, 0] }, OUT_R = { p: [3.7, 4.5, 0.9], r: [-0.22, -1.05, -0.3] };

    /* ---------- Cables ---------- */
    function cable(points, mat, radius) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
      const geo = new THREE.TubeGeometry(curve, 720, radius, 20, false);
      const m = new Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
      geo.setDrawRange(0, 0);
      root.add(m);
      return { curve, geo, total: geo.index.count };
    }
    function connector(type, bootMat) {
      const g = new Group();
      const relief = new Mesh(new THREE.CylinderGeometry(0.105, 0.15, 0.36, 32), bootMat); relief.position.y = 0.1; g.add(relief);
      const boot = new Mesh(new RoundedBoxGeometry(0.5, 1.0, 0.32, 6, 0.13), bootMat); boot.position.y = 0.72; g.add(boot);
      const plug = type === 'c'
        ? new Mesh(new RoundedBoxGeometry(0.36, 0.5, 0.14, 6, 0.066), metal)
        : new Mesh(new RoundedBoxGeometry(0.3, 0.48, 0.09, 4, 0.03), metal);
      plug.position.y = 1.44; g.add(plug);
      if (type === 'c') { const hole = new Mesh(new RoundedBoxGeometry(0.26, 0.02, 0.06, 4, 0.02), mesh); hole.position.y = 1.69; g.add(hole); }
      shadowAll(g); g.scale.setScalar(0.001); root.add(g);
      return g;
    }
    function place(conn, curve, end) {
      const t = end ? 1 : 0;
      const p = curve.getPointAt(t), tan = curve.getTangentAt(t).normalize();
      if (!end) tan.negate();
      conn.position.copy(p).addScaledVector(tan, -0.12);
      conn.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), tan);
    }
    const Y = 0.1;
    const c1 = cable([[-7.8, Y, 4.4], [-6.0, Y, 2.9], [-4.2, Y, 3.2], [-2.6, Y, 4.3], [-0.6, Y, 4.4], [1.3, Y, 3.4], [3.0, Y, 2.6], [4.6, Y, 2.9], [5.8, Y, 3.9], [7.0, Y, 4.0], [7.9, Y, 3.0]], cableW, 0.1);
    const c2 = cable([[9.6, Y, -4.6], [7.4, Y, -2.6], [5.0, Y, -3.4], [2.8, Y, -4.6], [0.2, Y, -3.9], [-2.3, Y, -2.8], [-4.4, Y, -3.9], [-6.2, Y, -2.6], [-6.8, Y, -0.6], [-6.0, Y, 1.1]], cableB, 0.1);
    const k1a = connector('c', satin), k1b = connector('c', satin);
    const k2a = connector('c', cableB), k2b = connector('l', cableB);
    place(k1a, c1.curve, false); place(k1b, c1.curve, true);
    place(k2a, c2.curve, false); place(k2b, c2.curve, true);

    /* ---------- Tamaño y cámara ---------- */
    const sticky = sec.querySelector('.s3d-sticky');
    const target = new Vector3(); const base = new Vector3();
    function resize() {
      const w = sticky.clientWidth, h = sticky.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const wide = w / h > 1.15;
      root.position.x = wide ? 3.4 : 0;
      target.set(wide ? 2.4 : 0, wide ? 2.3 : 1.0, 0);
      base.set(target.x, wide ? 9 : 13, wide ? 21 : 36);
    }
    resize(); addEventListener('resize', resize);

    /* ---------- Entrada: scroll y mouse ---------- */
    let tp = 0, p = 0, mx = 0, my = 0, cmx = 0, cmy = 0;
    const read = () => { const r = sec.getBoundingClientRect(); tp = clamp(-r.top / (r.height - innerHeight)); };
    addEventListener('scroll', read, { passive: true }); read();
    if (fine && !reduced) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

    const caps = Array.from(sec.querySelectorAll('.cap')); const bar = document.getElementById('s3d-bar');
    let capOn = 0;
    const setVec = (o, a, b, t) => o.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));

    function update(time) {
      p = reduced ? tp : p + (tp - p) * 0.075;
      const t = time / 1000;
      // estuche
      caseG.rotation.y = lerp(-0.62, 0.32, ease(clamp(p / 0.9)));
      hinge.rotation.x = -1.95 * ease(ss(0.05, 0.3, p));
      // audífonos
      const k = ease(ss(0.2, 0.55, p));
      budL.visible = budR.visible = p > 0.07;
      const fl = reduced ? 0 : k;
      setVec(budL.position, IN_L.p, OUT_L.p, k); budL.position.y += Math.sin(t * 1.2) * 0.12 * fl;
      setVec(budR.position, IN_R.p, OUT_R.p, k); budR.position.y += Math.sin(t * 1.2 + 1.7) * 0.12 * fl;
      budL.rotation.set(lerp(0, OUT_L.r[0], k), lerp(0, OUT_L.r[1], k) + Math.sin(t * 0.5) * 0.25 * fl, lerp(0, OUT_L.r[2], k));
      budR.rotation.set(lerp(0, OUT_R.r[0], k), lerp(0, OUT_R.r[1], k) + Math.sin(t * 0.5 + 2) * 0.25 * fl, lerp(0, OUT_R.r[2], k));
      // cables que se dibujan
      [[c1, k1a, k1b, ss(0.42, 0.82, p)], [c2, k2a, k2b, ss(0.5, 0.9, p)]].forEach(([c, a, b, d]) => {
        c.geo.setDrawRange(0, Math.floor((c.total * d) / 6) * 6);
        a.scale.setScalar(Math.max(0.001, ease(ss(0, 0.04, d))));
        b.scale.setScalar(Math.max(0.001, ease(ss(0.96, 1, d))));
      });
      // cámara
      cmx += (mx - cmx) * 0.05; cmy += (my - cmy) * 0.05;
      camera.position.set(base.x + cmx * 2.2 + Math.sin(t * 0.15) * (reduced ? 0 : 0.35), base.y - cmy * 1.2 - p * 1.2, base.z - p * 2);
      camera.lookAt(target);
      // textos
      const idx = p < 0.36 ? 0 : p < 0.7 ? 1 : 2;
      if (idx !== capOn) { capOn = idx; caps.forEach((c, i) => c.classList.toggle('on', i === idx)); }
      if (bar) bar.style.transform = `scaleX(${p})`;
    }

    let visible = false, running = false;
    function loop(time) {
      if (!visible || document.hidden) { running = false; return; }
      update(time); renderer.render(scene, camera);
      requestAnimationFrame(loop);
    }
    const start = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) start(); }, { rootMargin: '200px' }).observe(sec);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) start(); });
    update(performance.now()); renderer.render(scene, camera);
    requestAnimationFrame(() => sec.classList.add('ready'));
    window.__s3d = { setProgress: (v) => { tp = v; p = v; update(performance.now()); renderer.render(scene, camera); } };
  }
})();
