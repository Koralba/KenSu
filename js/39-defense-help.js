/* v1.16.39 守備補位：①沒有任務的野手不再原地站著（靠近球路的上前攔、其他人繞到球後方補位）
   ②球落地後，若別的野手能明顯更快處理，就改由他接手（原追球者轉為補位） */
'use strict';
{
  const idle = f => !f.chaser && !f.cover && !f.assist && f.pos !== 'C' && f.pos !== 'P' && !(f.pl && f.pl.out) && PL.holder !== f && Math.hypot((f.tx ?? f.x) - f.x, (f.tz ?? f.z) - f.z) < .6;
  const help = plan => {
    if (!PL || !PL.sim || !plan || plan.kind === 'hr' || PL.foul) return;
    const path = PL.sim.S.filter(s => s.t < 2.2 && s.y < 2.6);
    for (const f of Object.values(E.F)) {
      if (f === plan.f || !idle(f)) continue;
      let q = null, qd = 1e9; for (const s of path) { const v = dist2(f.x, f.z, s.x, s.z); if (v < qd) { qd = v; q = s; } }
      const dl = dist2(f.x, f.z, plan.x, plan.z);
      if (q && qd < 7) { f.tx = lerp(f.x, q.x, .85); f.tz = lerp(f.z, q.z, .85); f.sp = fspeed(f); }      // 球從身邊過：上前攔
      else if (dl < 45) { const r = Math.hypot(plan.x, plan.z) || 1, back = 6, k = Math.max(0, 1 - 4 / Math.max(4, dl));      // 繞到追球者後方補位
        const bx = plan.x * (1 + back / r), bz = plan.z * (1 + back / r), out = Math.hypot(bx, bz), max = wallRadius(Math.atan2(bx, -bz) * 180 / Math.PI) - 1.5, m = Math.min(1, max / out);
        f.tx = lerp(f.x, bx * m, k); f.tz = lerp(f.z, bz * m, k); f.sp = fspeed(f) * .85; }
      else continue;
      f.wait = .25 + Math.random() * .2;      // 判斷球路的反應時間
    }
  };
  const roles = assignRoles;
  assignRoles = function (plan) { const r = roles.apply(this, arguments); try { help(plan); } catch (e) { console.warn('[def]', e); } return r; };
  let acc = 0;
  const up = updatePlay;
  updatePlay = function (dt) {
    const r = up.apply(this, arguments);
    try {
      const P = PL && PL.plan;
      if (P && !(typeof humanPitches === 'function' && humanPitches()) && PL.state === 'flight' && !PL.foul && !PL.pick && (P.kind === 'field' || P.kind === 'chase') && PL.sim.first && PL.t > PL.sim.first.t + .2 && !(P.f && P.f.hasBall) && (acc += dt) > .3) {
        acc = 0;
        const pk = smartInterceptor(PL.sim.S, PL.t), old = P.f;
        if (pk && pk.f !== old && pk.f.pos !== 'C' && !(pk.f.pl && pk.f.pl.out) && PL.swaps !== 2) {
          const b = ballMesh.position, dOld = dist2(old.x, old.z, b.x, b.z), dNew = dist2(pk.f.x, pk.f.z, b.x, b.z);
          if (dNew < 6 && dNew < dOld * .55) { PL.swaps = (PL.swaps || 0) + 1; old.chaser = false;
            PL.plan = Object.assign({}, P, { kind: 'chase', f: pk.f, x: pk.x, z: pk.z, t: pk.t, air: false, dive: false }); const f = pk.f; f.chaser = true; f.cover = null; f.hold = 0; f.wait = 0; f.tx = pk.x; f.tz = pk.z; f.sp = fspeed(f) * 1.1; }
        }
      }
    } catch (e) { console.warn('[def]', e); }
    return r;
  };
}
