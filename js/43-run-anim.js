/* ===== 43-run-anim.js ｜ v1.19.8 跑者移動時一定要有跑步步伐（殘留的表情／收棒動作不可讓人「滑行」到壘上） */
'use strict';
{
  const _rs = rigStep, IDLE = /^(handsknee|hips|headdown|fidget|stretch|kneel|spit|dust|armshake|glovepound|legkick|sig|cheer|point)$/, KEEP = /run|slide|dive|swing|bunt|jump|fall|trip|down|hbp|writhe/;
  rigStep = function (r, dt) {
    try {
      const q = typeof E !== 'undefined' && E.runners && E.runners.find(x => x.rig === r);
      if (q && r.root) {
        const p = r.root.position, d = r._lp ? Math.hypot(p.x - r._lp.x, p.z - r._lp.z) : 0; (r._lp || (r._lp = { x: 0, z: 0 })).x = p.x; r._lp.z = p.z;
        if (q.state === 'run' && dt > 0 && d < 3 && d / dt > 2.5 && !(r.anim && KEEP.test(r.anim.name))) { r.anim = null; if (!(r.run > .05)) r.run = 1.2; }
      }
      // v2.2.0：野手、教練、下一棒也一樣——已經在跑了，就不再停在撐膝、扠腰這類站著做的小動作裡被「平移」過去
      if (!q && r.anim && r.root && dt > 0 && IDLE.test(r.anim.name)) { const p = r.root.position, l = r._lq || (r._lq = { x: p.x, z: p.z }), d = Math.hypot(p.x - l.x, p.z - l.z); l.x = p.x; l.z = p.z; if (d < 3 && d / dt > 2.2 && (r._lqN = (r._lqN || 0) + 1) > 2) { r.anim = null; r._lqN = 0; if (!(r.run > .05)) r.run = 1; } } else if (r._lq) { r._lq = null; r._lqN = 0; }
    } catch (e) { }
    return _rs.apply(this, arguments);
  };
}
