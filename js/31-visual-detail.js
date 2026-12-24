/* v1.8.0 臨場畫面細節：塵土／水花、手套揚塵、急停揚塵、強擊球鏡頭微震、暗角。只做畫面，不影響判定。低畫質時關閉 */
(function () {
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof camera === 'undefined') return;
  try { if (localStorage.getItem('cpbl_gfx') === 'low') return; } catch (e) { }
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv), pool = [];
  for (let i = 0; i < 90; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); pool.push({ s, t: 1, life: 1, vx: 0, vy: 0, vz: 0, size: 1, a: 0 }); }
  let pi = 0;
  const wet = () => typeof G !== 'undefined' && G && G.wxOn && G.wx && !G.wx.dome && !G.wx.off && G.rain > .08;
  function puff(px, py, pz, n, power, color) {
    const w = wet();
    for (let i = 0; i < n; i++) {
      const p = pool[pi = (pi + 1) % pool.length], a = Math.random() * 6.283, v = (.35 + Math.random() * .65) * power;
      p.t = 0; p.life = .35 + Math.random() * .35; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = (w ? 1.4 : .6) * Math.random() * power;
      p.size = w ? .12 : .22; p.a = .55; p.g = w ? 7 : 1.2; p.s.material.color.setHex(color || (w ? 0xcfe4ff : 0xc9a274));
      p.s.position.set(px, py, pz); p.s.visible = true;
    }
  }
  const vg = document.createElement('div'), gl = typeof renderer !== 'undefined' ? renderer.domElement : null;
  vg.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,transparent 58%,rgba(4,10,24,.55) 100%);opacity:.45;transition:opacity 1.6s ease';
  if (gl && gl.parentNode) gl.parentNode.insertBefore(vg, gl.nextSibling);
  const prev = new THREE.Vector3(), vel = new THREE.Vector3(), nv = new THREE.Vector3(), off = new THREE.Vector3(), men = new WeakMap();
  let had = false, last = performance.now(), shake = 0, moodT = 0;
  function update(dt, now) {
    if (typeof ballMesh !== 'undefined' && ballMesh.visible && dt > 0) {
      const b = ballMesh.position;
      if (had && b.distanceTo(prev) < 6) {
        nv.copy(b).sub(prev).divideScalar(dt);
        if (vel.y < -2 && nv.y >= 0 && b.y < .5) puff(b.x, .08, b.z, 7, Math.min(2.4, -vel.y * .2 + .5));
        const sp = nv.length();
        if (Math.hypot(b.x, b.z) < 4 && sp > 30 && vel.length() > 15 && vel.dot(nv) < 0) shake = Math.min(.09, (sp - 28) * .004);
        vel.copy(nv);
      } else vel.set(0, 0, 0);
      prev.copy(b); had = true;
    } else had = false;
    if (typeof E !== 'undefined' && E && E.F) {
      for (const f of Object.values(E.F).concat(E.runners || [])) {
        const r = f && f.rig; if (!r || !r.root) continue;
        const q = r.root.position; let m = men.get(r); if (!m) men.set(r, m = { x: q.x, z: q.z, v: 0, cool: 0, an: null });
        const v = dt > 0 ? Math.min(12, Math.hypot(q.x - m.x, q.z - m.z) / dt) : m.v;
        m.cool -= dt;
        if (m.v > 4.5 && v < m.v - 1.2 && m.cool <= 0) { puff(q.x, .1, q.z, 6, 1.1); m.cool = .8; }
        if (r.anim && r.anim.name === 'catch' && m.an !== r.anim && r.glove && had) { r.glove.getWorldPosition(off); if (off.distanceTo(prev) < 1.5) puff(off.x, off.y, off.z, 4, .5, 0xfff1d6); }
        m.an = r.anim; m.x = q.x; m.z = q.z; m.v = v;
      }
    }
    for (const p of pool) {
      if (!p.s.visible) continue;
      p.t += dt; const u = p.t / p.life; if (u >= 1) { p.s.visible = false; continue; }
      p.vy -= p.g * dt; const q = p.s.position; q.x += p.vx * dt; q.z += p.vz * dt; q.y = Math.max(.04, q.y + p.vy * dt);
      p.vx *= .93; p.vz *= .93; p.s.scale.setScalar(p.size * (1 + u * 2)); p.s.material.opacity = p.a * (1 - u) * (1 - u);
    }
    if (now - moodT > 800) { moodT = now; const G_ = typeof G !== 'undefined' ? G : null; vg.style.opacity = G_ && G_.mode === 'play' && G_.score && G_.inning >= (G_.innings || 9) - 1 && Math.abs(G_.score[0] - G_.score[1]) <= 2 ? '.85' : '.45'; }
  }
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  let moved = false; const keep = new THREE.Vector3();
  scene.onBeforeRender = function () {
    if (before) before.apply(this, arguments);
    try {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; update(dt, now);
      if (shake > .002) { keep.copy(camera.position); camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; camera.updateMatrixWorld(); moved = true; shake *= Math.exp(-dt * 11); }
    } catch (e) { if (!this._vd) { this._vd = 1; console.warn('[visual-detail]', e); } }
  };
  scene.onAfterRender = function () {
    if (moved) { camera.position.copy(keep); camera.updateMatrixWorld(); moved = false; }
    if (after) after.apply(this, arguments);
  };
})();
