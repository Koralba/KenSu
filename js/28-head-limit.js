'use strict';
/* v1.6.1：頭部轉動限制（只影響畫面，不動判定）
   ① 多層看球／轉頭動畫疊加沒有總上限，會轉到背後 → 所有疊加完成、繪製前限制頭相對軀幹的角度。
   ② 大角度只能是短暫的：側看超過約 1 秒，就在 0.8 秒內收回到接近正前方（約 15 度）；視線回正後才能再轉看。
   ③ 轉頭速度有上限，不會瞬間甩頭。
   例外：投手準備／投球中身體側站、頭看捕手，那就是他的「前方」，不收回。
   畫完立刻還原原值，不干擾各層的「上一幀還原」機制。關閉：網址 ?neck=0 */
(function () {
  if (/[?&]neck=0/.test(location.search) || typeof setRigPose !== 'function' || typeof scene === 'undefined') return;
  const rigs = new Set(), saved = [];
  const sp = setRigPose;
  setRigPose = function (r) { if (r && r.head) rigs.add(r); return sp.apply(this, arguments); };
  const rs = rigStep;
  rigStep = function (r) { if (r && r.head) rigs.add(r); return rs.apply(this, arguments); };
  const SOFT = .8, MAX = 1.15,      // 短暫轉看：最多約 66 度
    BIG = .45, KEEP = 1.0, BACK = .8, REST = .26,      // 超過 26 度算「側看」；維持 1 秒後收回到約 15 度
    SPEED = 5.5;      // 弧度／秒
  const PITCHING = /^(stretch|sig|windup|pitch|nod|legkick)$/;
  const cl = (v, a) => v < -a ? -a : v > a ? a : v;
  const soft = v => { v = Math.atan2(Math.sin(v), Math.cos(v)); const a = Math.abs(v); return a <= SOFT ? v : Math.sign(v) * (SOFT + (MAX - SOFT) * Math.tanh((a - SOFT) / (MAX - SOFT))); };
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function () {
    if (before) before.apply(this, arguments);
    const now = performance.now();
    for (const r of rigs) {
      if (!r.root.parent) { rigs.delete(r); continue; }      // 已移出場景（下次再擺姿勢會重新登記）
      const h = r.head, e = h.rotation, x = e.x, y = e.y, z = e.z, t = r.torso ? r.torso.rotation.y : 0;
      let s = r._neck; if (!s || now - s.at > 500) s = r._neck = { hold: 0, y: 0, at: now, fresh: true };
      const dt = Math.min(.05, Math.max(0, (now - s.at) / 1000)); s.at = now;
      let want = soft(y - t);
      const pitcher = r.anim && PITCHING.test(r.anim.name) && typeof E !== 'undefined' && E.F && E.F.P && E.F.P.rig === r;
      if (!pitcher) {
        s.hold = Math.abs(want) > BIG ? Math.min(KEEP + BACK + .6, s.hold + dt) : Math.max(0, s.hold - dt * 1.6);
        let k = Math.max(0, Math.min(1, (s.hold - KEEP) / BACK)); k = k * k * (3 - 2 * k);
        want = cl(want, MAX + (REST - MAX) * k);
      } else s.hold = 0;
      if (s.fresh) { s.y = want; s.fresh = false; } else s.y += cl(want - s.y, SPEED * dt);
      const ny = t + s.y, nx = cl(x, .9), nz = cl(z, .6);
      if (Math.abs(ny - y) < 1e-6 && nx === x && nz === z) continue;
      saved.push(h, x, y, z); e.set(nx, ny, nz); h.updateMatrixWorld(true);
    }
  };
  scene.onAfterRender = function () {
    for (let i = 0; i < saved.length; i += 4) saved[i].rotation.set(saved[i + 1], saved[i + 2], saved[i + 3]);
    saved.length = 0;
    if (after) after.apply(this, arguments);
  };
})();
