/* 24-body-space｜人物不重疊：只在「畫圖當下」把靠太近的人物推開，畫完立刻還原，完全不影響判定與走位。
   關閉：BSP.on=false */
(function () {
  'use strict';
  if (typeof rigStep !== 'function' || typeof renderer === 'undefined' || typeof scene === 'undefined') return;
  const BSP = window.BSP = { on: true, min: .95 };
  const seen = new Set(), _rs = rigStep, _rd = renderer.render.bind(renderer);
  rigStep = function (r) { if (r && r.root) seen.add(r); return _rs.apply(this, arguments); };
  let last = performance.now();
  renderer.render = function (sc, cam) {
    if (sc !== scene || !BSP.on) return _rd(sc, cam);
    const now = performance.now(), k = Math.min(1, (now - last) / 1000 * 14); last = now;
    const set = /^(pre|windup|flight)$/.test(G.phase), a = [];
    for (const r of seen) {
      const o = r.root;
      if (o.parent !== scene) { if (!o.parent) seen.delete(r); continue; }
      if (!o.visible) { r._bo = null; continue; }
      // 投打對決時，投手／捕手／打者固定不動（要對準球），由其他人讓位
      const fix = set && (r.bat || (E.F && ((E.F.P && E.F.P.rig === r) || (E.F.C && E.F.C.rig === r))));
      a.push({ r, x: o.position.x, z: o.position.z, x0: o.position.x, z0: o.position.z, w: fix ? 0 : 1 });
    }
    for (let it = 0; it < 3; it++) for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const p = a[i], q = a[j], W = p.w + q.w; if (!W) continue;
      let dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d >= BSP.min) continue;
      if (d < .01) { dx = 1; dz = 0; d = 1; }
      const push = (BSP.min - Math.hypot(q.x - p.x, q.z - p.z)) / d;
      p.x -= dx * push * p.w / W; p.z -= dz * push * p.w / W; q.x += dx * push * q.w / W; q.z += dz * push * q.w / W;
    }
    for (const p of a) {
      const b = p.r._bo || (p.r._bo = { x: 0, z: 0 });
      b.x += (p.x - p.x0 - b.x) * k; b.z += (p.z - p.z0 - b.z) * k;
      p.r.root.position.x = p.x0 + b.x; p.r.root.position.z = p.z0 + b.z;
    }
    try { return _rd(sc, cam); } finally { for (const p of a) { p.r.root.position.x = p.x0; p.r.root.position.z = p.z0; } }
  };
})();
