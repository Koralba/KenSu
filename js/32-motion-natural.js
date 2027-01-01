/* v1.9.0 動作流暢度（只改畫面，畫完還原）：轉身不瞬轉、動作切換 0.16 秒銜接、投球時野手進入預備姿勢 */
(function () {
  if (typeof scene === 'undefined') return;
  const mem = new WeakMap(), saved = [], TIMED = /swing|pitch|throw|dive|slide|catch/;
  const wrap = v => Math.atan2(Math.sin(v), Math.cos(v));
  const set = (o, k, v) => { saved.push(o, k, o[k]); o[k] = v; };
  let last = performance.now();
  function smooth(r, dt, ready) {
    if (!r || !r.root || !r.armL) return;
    let m = mem.get(r); if (!m) mem.set(r, m = { yaw: r.root.rotation.y, an: r.anim && r.anim.name, t: 1, from: null, pose: null, r: 0 });
    const name = r.anim ? r.anim.name : null, parts = [r.armL, r.armR, r.legL, r.legR];
    if (name !== m.an) { m.from = m.pose; m.t = name && TIMED.test(name) ? 1 : 0; m.an = name; }
    m.t = Math.min(1, m.t + dt / .16);
    const d = wrap(r.root.rotation.y - m.yaw), step = Math.sign(d) * Math.min(Math.abs(d), 11 * dt);
    m.yaw = Math.abs(d) > 2.9 || (name && TIMED.test(name)) ? r.root.rotation.y : m.yaw + step;
    set(r.root.rotation, 'y', m.yaw);
    if (m.t < 1 && m.from) { const k = m.t * m.t * (3 - 2 * m.t); parts.forEach((p, i) => set(p.rotation, 'x', m.from[i] + wrap(p.rotation.x - m.from[i]) * k)); }
    m.r += ((ready && !name && !(r.run > .05) ? 1 : 0) - m.r) * (1 - Math.exp(-dt * 6));
    if (m.r > .01 && r.torso) {
      set(r.torso.rotation, 'x', r.torso.rotation.x + .17 * m.r);
      if (r.head) set(r.head.rotation, 'x', r.head.rotation.x - .12 * m.r);
      for (const p of [r.armL, r.armR]) set(p.rotation, 'x', p.rotation.x - .38 * m.r);
    }
    m.pose = parts.map(p => p.rotation.x);
  }
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function () {
    if (before) before.apply(this, arguments);
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    if (typeof E === 'undefined' || !E || !E.F) return;
    const p = E.F.P && E.F.P.rig, pitching = !!(p && p.anim && p.anim.name === 'pitch');
    for (const k in E.F) smooth(E.F[k].rig, dt, pitching && k !== 'P' && k !== 'C');
    for (const q of E.runners || []) smooth(q.rig, dt, false);
  };
  scene.onAfterRender = function () {
    for (let i = saved.length - 3; i >= 0; i -= 3) saved[i][saved[i + 1]] = saved[i + 2];
    saved.length = 0;
    if (after) after.apply(this, arguments);
  };
})();
