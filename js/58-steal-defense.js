/* 58-steal-defense.js ｜ v2.2.0 電腦守備對盜壘的即時反應
   原本的空檔：①投手在拍粉袋／生氣／整理動作時完全不看跑者，要等動作演完（最長 3 秒多）；②已站定、決定不牽制時，仍照做完整套慢動作；
   ③暴投撿回球的人拿著球不傳。現在：看到起跑 → 中斷手上的事 → 立刻傳壘或滑步快投；持球的人一定馬上處理。
   只影響電腦守備；玩家自己投球、區網對戰不套用。關閉：STEALDEF.on=false */
(function () {
  'use strict';
  if (typeof updateStealWatch !== 'function' || typeof doPitch !== 'function') return;
  const SD = window.STEALDEF = { on: true, n: { stop: 0, quick: 0, held: 0 } };
  const cpuDef = () => SD.on && G.mode === 'play' && !G.over && !G.freeze && !(typeof vsOn === 'function' && vsOn()) && (!engPitches() || G.intWalk);
  const going = () => E.runners.filter(q => q && !q.bat && (q.stepGo || (q.state === 'run' && q.dir > 0 && (q.stealer || q.earlyGo))));
  let see = 0, need = 0, held = 0;
  const react = () => lvl().srT * (.32 + Math.random() * .22);      // 弱約 .35 秒、普通 .24、強 .16、宗師 .11

  function stopRoutine() {      // 粉袋、懊惱動作：手上的事放下，馬上回到投手板
    const P = E.F.P; if (!P || !P.rig) return; SD.n.stop++; G.rosinBusy = false; G.tantTok = (G.tantTok || 0) + 1;
    try { if (P.rig._gR) gloveToArm(P.rig, false); } catch (e) { }
    P.rig.anim = null; pitcherToMound(); G.prepT = 9; G.batFetch = false;
    try { say('<em>投手發現跑者起跑，立刻放下動作！</em>', 1600); } catch (e) { }
  }
  const _w = updateStealWatch; updateStealWatch = function (dt) {
    try {
      if (!cpuDef() || PL || !(G.phase === 'pre' || (G.phase === 'windup' && !G.legUp))) { see = 0; }
      else {
        const go = going();
        if (!go.length) see = 0;
        else {
          if (!see) need = react(); see += dt;
          if (see >= need) {
            if (G.rosinBusy) stopRoutine();
            const undecided = go.some(r => r.earlyGo && !r.decided);
            if (!undecided && !G.cpuBusy) {
              const P = E.F.P, a = P && P.rig && P.rig.anim;
              if (G.phase === 'pre') {      // 不牽制：站好就投，不再演小動作
                if (a && !/stretch|throw|catch/.test(a.name)) P.rig.anim = null; G.prepT = 9; G.pitchDelay = Math.min(G.pitchDelay, G.preT + .02); if (Math.hypot(P.x - DEFAULT_POS.P.x, P.z - DEFAULT_POS.P.z) < 1.2) pitcherToMound();
              } else if (G._sel && PT && !PT._slide && !PT.ibb) {      // 已站定、還沒抬腿：這一球改成滑步快投
                const s = G._sel; SD.n.quick++; PT = null; G.phase = 'pre'; E.F.P.rig.anim = null; doPitch(s); if (PT) PT._slide = true;
              }
            }
          }
        }
      }
    } catch (e) { console.warn('[steal-def]', e); }
    return _w.apply(this, arguments);
  };
  if (typeof aiMoundThink === 'function') { const o = aiMoundThink; aiMoundThink = function () { if (SD.on && going().length) return false; return o.apply(this, arguments); }; }      // 有人在跑時不會跑去開投手丘會議
  if (typeof aiPickoffThink === 'function') { const o = aiPickoffThink; aiPickoffThink = function () { if (SD.on && going().length) return -1; return o.apply(this, arguments); }; }

  /* 持球的電腦野手：跑者還在跑、球卻停在手上超過反應時間 → 重新判斷；判斷不出來就往最前面的跑者要去的壘包傳 */
  const _up = updatePlay; updatePlay = function (dt) {
    const r = _up.apply(this, arguments);
    try {
      if (!SD.on || !PL || PL.done || PL.state !== 'held' || !PL.holder || PL.tagChase || PL.selfTag || PL.ask || PL.caught && PL.foul || (PL.plan && PL.plan.kind === 'hr') || (typeof vsOn === 'function' && vsOn()) || G.freeze) { held = 0; return r; }
      const f = PL.holder; if (f.manual || (typeof humanDef === 'function' && humanDef(f))) { held = 0; return r; }
      const run = E.runners.filter(q => q.state === 'run' && !q.trot && !(q.pre > 0) && !(q.sliding && q.s > .97)); if (!run.length) { held = 0; return r; }
      held += dt; const lim = .14 + lvl().srT * .22; if (held < lim) return r; held = 0; f.hold = 0; if (f.rig.anim && /down|catch|pickup/.test(f.rig.anim.name) && f.rig.anim.t > .2) f.rig.anim = null;
      SD.n.held++; holderThink(f);
      if (PL && PL.state === 'held' && PL.holder === f && !PL.tagChase && !PL.selfTag) {
        const q = run.sort((a, b) => (b.from + b.s) - (a.from + a.s))[0], tb = q.dir > 0 ? q.to : q.from, b = tb % 4, sp = baseSpot(tb); let rc = PL.cover && PL.cover[b];
        if (!rc || rc === f) rc = nearestCover(sp.x, sp.z, f);
        if (rc && rc !== f && dist2(f.x, f.z, sp.x, sp.z) > 2.5) throwTo(f, rc, b, null); else { f.tx = sp.x; f.tz = sp.z; f.sp = selfRunSpeed(f); f.selfTag = b; PL.selfTag = f; }
      }
    } catch (e) { console.warn('[steal-def]', e); }
    return r;
  };
})();
