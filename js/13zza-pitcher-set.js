/* ===== 13zza-pitcher-set.js ｜ v1.5.2 投手投球前姿勢 =====
   載入順序：13zz 之後、14 之前（rigStep 最外層）。只改投手的姿勢與投球前待機節奏，不改投球時間點與判定。
   · 投球前不再每隔不到半秒換一個小動作：固定做好預備姿勢，偶爾（約 7～12 秒）才壓帽或點頭一次。
   · 壘上無人：正面站投手板，雙手合於胸前 → 舉手過頭 → 收回胸前接投球。
   · 壘上有人：側身固定式（手套側朝本壘、頭看捕手、雙手併胸靜止）。
   · 動作切換時做約 0.2 秒的銜接，不再瞬間跳姿勢。關閉：網址 ?pset=0 */
'use strict';
(function () {
  if (typeof rigStep !== 'function' || /[?&]pset=0/.test(location.search)) return;
  const cl = x => x < 0 ? 0 : x > 1 ? 1 : x, ss = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const runners = () => !!(G.on && G.on.some(x => x));
  const isPitcher = r => typeof E !== 'undefined' && E.F && E.F.P && E.F.P.rig === r;
  const SIDE = 1.3;
  /* lift：0＝雙手在胸前、1＝舉過頭；side：0＝正面、1＝側身 */
  function pose(r, h, lift, side) {
    const p = { alx: -1.05 - 1.85 * lift, arx: -1.05 - 1.85 * lift, alz: -.45 + 1.2 * lift, arz: .45 - 1.2 * lift, ale: 1.35 - .75 * lift, are: 1.35 - .75 * lift,
      bx: .1 - .16 * lift, by: -h * SIDE * side, hx: .12 - .14 * lift, hy: h * SIDE * .92 * side, llx: -.05, lrx: .05, lke: .12 + .08 * side, rke: .12 + .08 * side, y: -.025 * side };
    setRigPose(r, p);
  }
  const PARTS = ['body', 'head', 'armL', 'armR', 'legL', 'legR'];
  function joints(r) { const L = PARTS.map(k => r[k].rotation); for (const k of ['armL', 'armR']) if (r[k]._fa) L.push(r[k]._fa.rotation); for (const k of ['legL', 'legR']) if (r[k]._ka) L.push(r[k]._ka.rotation); return L; }

  if (typeof prepAction === 'function') {
    const _pa = prepAction; let next = 0;
    prepAction = function () {
      const P = typeof E !== 'undefined' && E.F && E.F.P;
      if (!P || !P.rig || (typeof PL !== 'undefined' && PL) || G.phase !== 'pre') return _pa.apply(this, arguments);
      const a = P.rig.anim, h = curPitcher().hand === 'R' ? 1 : -1;
      if (a && a.name !== 'stretch') return 0;
      faceRig(P.rig, 0, 4);
      next -= 1;
      if (a && next <= 0) { next = 3 + (Math.random() * 3 | 0); const nm = Math.random() < .5 ? 'capadj' : 'nod', d = nm === 'nod' ? .9 : 1.1; P.rig.anim = { name: nm, t: 0, dur: d, opt: { hand: h, n: 2 } }; return d; }
      if (!a) P.rig.anim = { name: 'stretch', t: 0, dur: .4, opt: { hand: h } };
      return 2.2;
    };
  }

  const prev = rigStep;
  rigStep = function (r, dt) {
    prev(r, dt);
    if (!r || !r.armL || typeof G === 'undefined' || G.mode !== 'play' || !isPitcher(r)) return;
    try {
      const a = r.anim, set = G.phase === 'pre' || G.phase === 'windup';
      if (a && set && (a.name === 'stretch' || a.name === 'sig')) {
        const h = a.opt.hand || 1, on = runners();
        if (a.name === 'stretch') pose(r, h, 0, on ? 1 : 0);
        else { const u = cl(a.t / a.dur); pose(r, h, on ? 0 : u < .45 ? ss(u / .45) : 1 - ss((u - .55) / .45), on ? 1 : 0); }
      }
      /* 銜接：動作名稱一換，從上一幀的角度在 .2 秒內過渡（出手段不介入） */
      const L = joints(r), name = a ? a.name : '', S = r._ps2 || (r._ps2 = { name, last: null, from: null, t: 1 });
      if (name !== S.name) { S.from = S.last; S.t = 0; S.name = name; }
      if (S.from && S.t < .2 && !r.run) {
        S.t += dt; const k = ss(S.t / .2);
        for (let i = 0; i < L.length && i < S.from.length; i++) for (let j = 0; j < 3; j++) { const ax = 'xyz'[j], f = S.from[i][j]; let d = L[i][ax] - f; d = Math.atan2(Math.sin(d), Math.cos(d)); L[i][ax] = f + d * k; }
      }
      S.last = L.map(q => [q.x, q.y, q.z]);
    } catch (e) { if (!rigStep._err) { rigStep._err = 1; console.error('[pset]', e); } }
  };
})();
