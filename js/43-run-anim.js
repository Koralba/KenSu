/* ===== 43-run-anim.js ｜ v1.19.6 跑者移動時一定要有跑步步伐（殘留的表情／收棒動作不可讓人「滑行」到壘上） */
'use strict';
{
  const _rs = rigStep, KEEP = /run|slide|dive|swing|bunt|jump|fall|trip|down|hbp|writhe/;
  rigStep = function (r, dt) {
    try {
      const q = typeof E !== 'undefined' && E.runners && E.runners.find(x => x.rig === r);
      if (q && r.root) {
        const p = r.root.position, d = r._lp ? Math.hypot(p.x - r._lp.x, p.z - r._lp.z) : 0; (r._lp || (r._lp = { x: 0, z: 0 })).x = p.x; r._lp.z = p.z;
        if (q.state === 'run' && dt > 0 && d < 3 && d / dt > 2.5 && !(r.anim && KEEP.test(r.anim.name))) { r.anim = null; if (!(r.run > .05)) r.run = 1.2; }
      }
    } catch (e) { }
    return _rs.apply(this, arguments);
  };
}
