/* v1.19.8 動作銜接：換動作時從上一個姿勢柔順過渡（可愛版、寫實版共用同一副骨架）。
   投、打、傳、接、撲、滑等有精準時機的動作不過渡。 */
(function () {
  if (typeof rigStep !== 'function') return;
  const SHARP = /pitch|windup|swing|bunt|throw|catch|dive|slide|tag|rosin|hbp/i, base = rigStep;
  const parts = r => r._mbP || (r._mbP = (() => { const a = []; r.body.traverse(o => { if (o !== r.body && !o.isMesh && o.children.length && o !== r.glove) a.push(o); }); return a.map(o => ({ o, real: o.quaternion.clone(), shown: o.quaternion.clone(), from: o.quaternion.clone() })); })());
  rigStep = function (r, dt) {
    if (!r || !r.body) return base.apply(this, arguments);
    const P = parts(r);
    for (const p of P) if (r._mbOn) p.o.quaternion.copy(p.real);      // 先還原，避免過渡值被累加
    r._mbOn = false;
    const out = base.apply(this, arguments);
    const name = r.anim ? r.anim.name : r.run > .05 ? 'run' : '';
    if (name !== r._mbName) {
      const dur = SHARP.test(name) ? 0 : name === 'run' || r._mbName === 'run' ? .16 : .26;
      if (r._mbName !== undefined && dur) { for (const p of P) p.from.copy(p.shown); r._mbT = 0; r._mbD = dur; } else r._mbD = 0;
      r._mbName = name;
    }
    const on = r._mbD && (r._mbT += dt) < r._mbD, u = on ? r._mbT / r._mbD : 1, k = u * u * (3 - 2 * u);
    for (const p of P) { p.real.copy(p.o.quaternion); if (on) p.o.quaternion.copy(p.from).slerp(p.real, k); p.shown.copy(p.o.quaternion); }
    r._mbOn = !!on;
    return out;
  };
})();
