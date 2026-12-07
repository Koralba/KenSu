/* ===== 13zzb-steal-defense.js ｜ v1.5.3 盜壘防守：補位野手在跑者起跑時就衝向壘包 =====
   載入順序：13zza 之後、14 之前。真實盜壘：跑者一動，補位的中線內野手就跑到壘包旁等球，不是等捕手接到球才開始動。
   只改站位移動，不改判定。關閉：網址 ?stealdef=0 */
'use strict';
(function () {
  if (typeof tightenOnRunners !== 'function' || /[?&]stealdef=0/.test(location.search)) return;
  const prev = tightenOnRunners; let T = 0;
  tightenOnRunners = function (dt) {
    prev(dt);
    try {
      if (G.mode !== 'play' || G.over || window.__ff || (G.phase !== 'flight' && G.phase !== 'windup') || (typeof PL !== 'undefined' && PL)) return;
      T -= dt; if (T > 0) return; T = .15;
      for (const r of E.runners) {
        if (!r || r.bat || r.state !== 'run' || r.dir < 0 || r.to < 2 || r.to > 3) continue;
        const f = typeof pickFielderAt === 'function' && pickFielderAt(r.to); if (!f || f.hasBall || f.chaser || (f.pl && f.pl.out)) continue;
        const bs = baseSpot(r.to), tx = bs.x + (bs.x > 0 ? -.45 : bs.x < 0 ? .45 : (f.x >= 0 ? .6 : -.6)), tz = bs.z + (r.to === 2 ? 1.0 : .55);
        if (Math.hypot(f.tx - tx, f.tz - tz) < .15) continue;
        f.tx = tx; f.tz = tz; f.sp = Math.max(f.sp || 0, fspeed(f) * 1.25); f.wait = 0; f.hold = 0;
      }
    } catch (e) { if (!tightenOnRunners._err) { tightenOnRunners._err = 1; console.error('[stealdef]', e); } }
  };
})();
