/* ===== 13zy-play-detail.js ｜ v1.5.0 打擊／跑壘／守備細節 =====
   載入順序：13zx 之後、14 之前（rigStep 最外層）。只改看得到的姿勢與塵土：不改位置判定、時間點、能力值。
   做法：每幀先把上一幀自己加的量還原，原本的姿勢算完後再疊加，所以不會累積。
   打擊：後腳轉踝蹬地、擊球區低頭盯球。
   跑壘：起跑前傾、急停後仰、轉彎時身體向內傾。（v1.5.2：移除揮棒與跑壘揚土）
   守備：擊球瞬間內外野手墊步（split step）、追到滾地球前壓低重心。
   關閉：網址 ?detail=0。 */
'use strict';
(function () {
  if (typeof rigStep !== 'function' || /[?&]detail=0/.test(location.search)) return;
  const cl = (x, a, b) => x < a ? a : x > b ? b : x, ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
  const bump = (u, a, b) => u <= a || u >= b ? 0 : Math.sin(Math.PI * (u - a) / (b - a));
  const quiet = () => window.__ff || (typeof vsOn === 'function' && vsOn());
  function add(r, obj, k, d) { if (!d) return; const o = obj[k], v = o + d; obj[k] = v; r._pd.push([obj, k, o, v]); }
  function undo(r) { const L = r._pd; if (!L) { r._pd = []; return; } for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; if (Math.abs(q[0][q[1]] - q[3]) < 1e-9) q[0][q[1]] = q[2]; } L.length = 0; }
  function knees(r, l, rt) { const a = r.legL._ka, b = r.legR._ka; if (a && l) add(r, a.rotation, 'x', Math.max(0, l - a.rotation.x)); if (b && rt) add(r, b.rotation, 'x', Math.max(0, rt - b.rotation.x)); }
  const fielderOf = r => { if (typeof E === 'undefined' || !E.F) return null; for (const k in E.F) { const f = E.F[k]; if (f && f.rig === r) return f; } return null; };

  function batting(r, a) {
    const u = cl(a.t / a.dur, 0, 1), swing = a.name === 'swing';
    const turn = swing ? ss((u - .3) / .3) : 1 - ss((u - .55) / .45);      // 後腳腳尖轉向投手
    const back = r.side > 0 ? r.legL : r.legR;
    add(r, back.rotation, 'y', r.side * .75 * turn);
    if (swing) {
      add(r, r.head.rotation, 'x', .13 * bump(u, .25, .8));      // 低頭盯住擊球點
    }
  }
  function running(r, dt) {
    const p = r.root.position, m = r._m || (r._m = { x: p.x, z: p.z, v: 0, yaw: r.root.rotation.y, ac: 0, bank: 0, cd: 0 });
    const d = Math.hypot(p.x - m.x, p.z - m.z), moving = r.run > .05;
    let dy = r.root.rotation.y - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const v = d < 2 && dt > 0 ? d / dt : 0;      // d≥2＝換位置（瞬移），不算速度
    const pv = m.v; m.v += (v - m.v) * Math.min(1, dt * 9);
    const acc = dt > 0 ? cl((m.v - pv) / dt, -14, 14) : 0; m.ac += (acc - m.ac) * Math.min(1, dt * 7);
    const bank = moving && d < 2 && dt > 0 ? cl(-(dy / dt) * m.v * .012, -.2, .2) : 0; m.bank += (bank - m.bank) * Math.min(1, dt * 8);
    m.x = p.x; m.z = p.z; m.yaw = r.root.rotation.y; m.cd -= dt;
    const a = r.anim; if (a && a.name !== 'run') return;      // 滑壘／撲接／傳球中不疊加
    const lean = cl(m.ac * .016, -.16, .18) * (m.v > .5 || m.ac < -2 ? 1 : 0);
    if (Math.abs(lean) > .004) add(r, r.body.rotation, 'x', lean);
    if (Math.abs(m.bank) > .004) { add(r, r.body.rotation, 'z', m.bank); add(r, r.head.rotation, 'z', -m.bank * .7); }      // 身體傾、頭保持水平
  }
  function fielding(r, f, dt) {
    if (f.pos === 'P' || f.pos === 'C' || f.manual) { r._low = 0; return; }
    const live = typeof PL !== 'undefined' && PL && PL.state === 'flight' && PL.sim;
    if (live && r._split !== PL.id) { r._split = PL.id; r._splitT = PL.t < .3 ? 0 : 1; }
    const free = !r.anim;
    if (r._splitT < .3) {      // 墊步：小跳一下再屈膝落地
      r._splitT += dt; const u = cl(r._splitT / .3, 0, 1);
      if (free && r.run < .6) { add(r, r.root.position, 'y', .13 * bump(u, 0, .75)); const k = .55 * bump(u, .45, 1) + .2; knees(r, k, k); }
    }
    let low = 0;
    if (live && f.chaser && PL.ballPos && PL.ballPos.y < .9) low = ss((5 - Math.hypot(f.x - PL.ballPos.x, f.z - PL.ballPos.z)) / 3.5);
    r._low = (r._low || 0) + (low - (r._low || 0)) * Math.min(1, dt * 12);
    if (r._low > .02 && (free || r.anim.name === 'run')) {      // 追到球前壓低重心
      add(r, r.body.rotation, 'x', .34 * r._low); add(r, r.body.position, 'y', -.09 * r._low); add(r, r.head.rotation, 'x', -.18 * r._low);
      knees(r, .5 * r._low, .5 * r._low);
    }
  }
  const _rs = rigStep;
  rigStep = function (r, dt) {
    undo(r); _rs(r, dt);
    try {
      const a = r.anim;
      if (a && (a.name === 'swing' || a.name === 'recover') && r.bat) batting(r, a);
      running(r, dt);
      const f = fielderOf(r); if (f) fielding(r, f, dt);
    } catch (e) { if (!window.DETAIL_ERR) { window.DETAIL_ERR = e; console.error('[detail]', e); } }
  };
})();
