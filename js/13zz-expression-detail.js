/* ===== 13zz-expression-detail.js ｜ v1.5.1 表情與小動作（球數情境） =====
   載入順序：13zy 之後、14 之前。只補原本沒有的情境：球數壓力、判好壞球後的反應、界外球、投手疲勞。
   只用表情與頭／上身的小幅疊加，不動手臂與球棒；不改判定、時間點、能力值；用自己的亂數。
   關閉：網址 ?expr=0。快轉時不作用。 */
'use strict';
(function () {
  if (typeof rigStep !== 'function' || typeof FACE === 'undefined' || !FACE.table || /[?&]expr=0/.test(location.search)) return;
  Object.assign(FACE.table, {
    ez_bear: { lu: .3, ll: .25, bY: -.35, bA: .55, mC: -.15, mW: 1, mO: .08, mT: .7, pu: -.2, spd: 7 },            // 兩好球：咬牙護好球帶
    ez_sure: { lu: .2, ll: .2, bY: .15, bK: .5, mC: .35, mS: .6, spd: 7 },                                          // 球數領先：有把握
    ez_jam: { lu: .25, ll: .2, bY: -.3, bA: .35, mC: -.2, mW: .9, sw: .45, spd: 6 },                                // 投手危機
    ez_tired: { lu: .45, bY: .1, bA: -.55, mC: -.25, mW: .8, mO: .4, mR: .6, sw: .8, bl: .5, talk: .22, br: 1.4, spd: 6 },  // 喘氣
    ez_puff: { lu: .35, bY: .1, bA: -.2, mC: 0, mW: .55, mO: .35, mR: 1, bl: .2, gz: 'down', spd: 12 },            // 呼一口氣
    ez_grit: { lu: .7, ll: .45, bY: -.3, bA: .5, mC: -.3, mW: 1.2, mO: .25, mT: 1, spd: 14 },                       // 咬牙「可惜」
    ez_good: { bY: .3, mC: .6, mW: 1.05, ll: .25, lu: .1, spd: 10 }
  });
  let seed = 20261205;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const cl = (x, a, b) => x < a ? a : x > b ? b : x;
  const BUSY = /^(windup|pitch|swing|recover|bunt|throw|catch|pcatch)$/;
  const WAIT = /^(stance|crouch|stretch|sig|sign|cset|ready)$/;      // 這些是「等球」姿勢，可以有表情與小動作
  const HOLD = ['ez_bear', 'ez_sure', 'ez_jam', 'ez_tired'];
  const S = { pl: null, balls: 0, strikes: 0, swung: false, whiff: false, queue: [], n: {} };
  const free = r => !r.anim || WAIT.test(r.anim.name);
  const live = () => typeof PL !== 'undefined' && PL;

  function emote(r, name, dur) { if (FACE.emote(r, name, dur)) { r.fx.em.ez = 1; S.n[name] = (S.n[name] || 0) + 1; } }
  /* 持續表情：只在沒有別的表情、沒有動作時掛上；一有動作立刻交還 */
  function hold(r, name) {
    const f = r.fx, em = f.em; if (em && !(em.ez && HOLD.indexOf(em.name) >= 0)) return;
    if (!name) { if (em) f.em = null; return; }
    f.em = { name, t: .2, ez: 1 };
  }
  function react(who, kind, face, delay, dur) { S.queue.push({ who, kind, face, delay, dur, wait: 1.5 }); }
  const rigOf = who => typeof E === 'undefined' ? null : who === 'B' ? E.bat && E.bat.rig : E.F && E.F[who] && E.F[who].rig;

  /* 頭／上身的小動作 */
  function gesture(r, g, k, u) {
    const env = Math.sin(Math.PI * u);
    if (g.kind === 'nod') add(r, r.head.rotation, 'x', .2 * Math.max(0, Math.sin(u * Math.PI * 3)) * env);
    else if (g.kind === 'shake') add(r, r.head.rotation, 'y', .3 * Math.sin(u * Math.PI * 5) * env);
    else if (g.kind === 'tilt') { add(r, r.head.rotation, 'z', .2 * env * k); add(r, r.head.rotation, 'x', -.07 * env); }
    else if (g.kind === 'look') add(r, r.head.rotation, 'y', .75 * k * Math.min(1, env * 1.8));
    else if (g.kind === 'drop') add(r, r.head.rotation, 'x', .28 * Math.min(1, env * 1.6));
    else if (g.kind === 'puff') { add(r, r.head.rotation, 'x', -.14 * Math.sin(Math.PI * cl(u * 2, 0, 1)) + .16 * Math.sin(Math.PI * cl(u * 2 - 1, 0, 1))); add(r, r.torso.rotation, 'x', .07 * env); }
  }
  function add(r, obj, key, d) { const o = obj[key], v = o + d; obj[key] = v; r._ez.push([obj, key, o, v]); }
  function undo(r) { const L = r._ez; if (!L) { r._ez = []; return; } for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; if (Math.abs(q[0][q[1]] - q[3]) < 1e-9) q[0][q[1]] = q[2]; } L.length = 0; }

  /* 看球數變化，決定誰要有反應 */
  function watch(br) {
    const pl = E.bat.pl || br.pl || br, a = br.anim;
    if (a && (a.name === 'swing' || a.name === 'bunt')) { S.swung = true; if (a.opt && a.opt.whiff) S.whiff = true; }
    if (a && a.name === 'recover' && a.opt && a.opt.whiff) S.whiff = true;
    if (pl !== S.pl) { S.pl = pl; S.balls = G.balls; S.strikes = G.strikes; S.swung = S.whiff = false; S.queue.length = 0; return; }
    const ball = G.balls > S.balls && G.balls < 4, strike = G.strikes > S.strikes && G.strikes < 3;
    const foul = S.swung && !S.whiff && !live() && G.phase === 'pre';
    if (foul) {
      react('B', rnd() < .5 ? 'shake' : 'puff', 'ez_grit', .25, 1.0);
      if (rnd() < .5) react('P', 'puff', 'ez_puff', .5, 1.0);
    } else if (ball) {
      if (rnd() < .65) react('B', 'nod', 'ez_good', .45, .9);
      if (rnd() < (G.balls >= 3 ? .8 : .35)) react('P', rnd() < .5 ? 'shake' : 'puff', G.balls >= 3 ? 'ez_puff' : 'frustrated', .6, 1.0);
    } else if (strike && !S.swung) {
      const x = rnd(); react('B', x < .45 ? 'look' : x < .75 ? 'tilt' : 'puff', x < .75 ? 'disbelief' : 'ez_puff', .4, 1.2);
      if (rnd() < .6) react('P', 'nod', 'smirk', .55, .9);
      if (rnd() < .5) react('C', 'nod', 'ez_good', .5, .8);
    } else if (strike && S.whiff) {
      if (rnd() < .4) react('B', 'drop', 'ez_grit', 1.0, 1.0);
      if (rnd() < .45) react('P', 'nod', 'ez_sure', .6, .9);
    }
    if (ball || strike || foul) S.swung = S.whiff = false;
    S.balls = G.balls; S.strikes = G.strikes;
  }
  function pump(r, who, dt) {
    for (let i = S.queue.length - 1; i >= 0; i--) {
      const q = S.queue[i]; if (q.who !== who) continue;
      if (q.delay > 0) { q.delay -= dt; continue; }
      if (free(r) && !live() && r.run < .05) { r._ezg = { kind: q.kind, t: 0, dur: q.dur }; emote(r, q.face, q.dur + .25); S.queue.splice(i, 1); }
      else if ((q.wait -= dt) <= 0) S.queue.splice(i, 1);
    }
  }
  function mood(who) {
    if (G.phase !== 'pre' || live()) return null;
    const risp = !!(G.on && (G.on[1] || G.on[2]));
    if (who === 'B') return G.strikes === 2 ? 'ez_bear' : G.balls - G.strikes >= 2 ? 'ez_sure' : null;
    const p = typeof curPitcher === 'function' && curPitcher();
    if (p && p.fatigue >= 68) return 'ez_tired';
    return risp || G.balls === 3 ? 'ez_jam' : G.strikes === 2 && G.balls <= 1 ? 'ez_sure' : null;
  }

  const prev = rigStep;
  rigStep = function (r, dt) {
    if (r && r._ez) undo(r);
    prev(r, dt);
    if (window.__ff || !r || !r.fx || !r.head || !r.torso || typeof G === 'undefined' || G.mode !== 'play' || G.over || typeof E === 'undefined') return;
    try {
      const who = r === rigOf('B') ? 'B' : r === rigOf('P') ? 'P' : r === rigOf('C') ? 'C' : null;
      const busy = r.anim && BUSY.test(r.anim.name);
      if (busy && r.fx.em && r.fx.em.ez) r.fx.em = null;      // 投球、揮棒、接傳時交還原本表情
      if (who === 'B') watch(r);
      if (who) { pump(r, who, dt); if (who !== 'C') hold(r, !busy && free(r) && r.run < .05 ? mood(who) : null); }
      const g = r._ezg; if (!g) return;
      g.t += dt; if (g.t >= g.dur || busy || r.run > .05 || live()) { r._ezg = null; return; }
      if (!r._ez) r._ez = [];
      let k = 1;
      if (g.kind === 'look') { const C = rigOf('C'); if (C) { let y = Math.atan2(C.root.position.x - r.root.position.x, C.root.position.z - r.root.position.z) - r.root.rotation.y; y = Math.atan2(Math.sin(y), Math.cos(y)); k = y < 0 ? -1 : 1; } }
      gesture(r, g, k, g.t / g.dur);
    } catch (e) { if (!S.err) { S.err = 1; console.error('[expr]', e); } }
  };
  window.EXPR_DBG = S;
})();
