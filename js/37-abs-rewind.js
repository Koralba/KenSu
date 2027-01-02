/* v1.16.18 ABS 事後改判：三振／保送先照常進行；下一球投出前挑戰，整個比賽狀態倒回判決瞬間再套用正確判決。
   例外（仍停下等決定）：第三個出局的三振、再見保送、連線對戰。 */
'use strict';
{
  const SKIP = new Set(['rig', 'anim', 'abs', 'absStat', 'coachOut', 'absPend', 'protPend', 'judgeTok', 'introTok']);
  const plain = o => o && (Array.isArray(o) || Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
  const take = () => {      // 原地紀錄：還原時保留物件參照（球員、跑者仍是同一個物件）
    const log = new Map();
    const walk = o => { if (!plain(o) || log.has(o)) return; const copy = Array.isArray(o) ? o.slice() : Object.assign({}, o); log.set(o, copy); for (const k of Object.keys(o)) if (!SKIP.has(k)) walk(o[k]); };
    walk(G); walk(E.runners);
    const figs = E.runners.map(r => ({ r, p: r.rig.root.position.clone(), q: r.rig.root.quaternion.clone(), v: r.rig.root.visible }));
    return { log, list: E.runners, figs };
  };
  const rewind = s => {
    TIMERS.length = 0; PL = null; G.introTok = (G.introTok || 0) + 1; G.judgeTok = (G.judgeTok || 0) + 1;
    for (const r of E.runners) scene.remove(r.rig.root);
    for (const [o, c] of s.log) {
      if (Array.isArray(o)) { o.length = 0; o.push(...c); continue; }
      for (const k of Object.keys(o)) if (!(k in c) && !SKIP.has(k)) delete o[k];
      for (const k of Object.keys(c)) if (!SKIP.has(k)) o[k] = c[k];
    }
    E.runners = s.list;
    for (const f of s.figs) { scene.add(f.r.rig.root); f.r.rig.root.position.copy(f.p); f.r.rig.root.quaternion.copy(f.q); f.r.rig.root.visible = f.v; f.r.rig.anim = null; }
    setupBatter(); computeShift(); resetFormation(true); setCamBat();
    updateLamps(); updateScoreboard(); updatePlayerBoxes();
  };

  const flow = absFlow;
  absFlow = function (pt, call, done) {
    if (call) Object.defineProperty(call, 'pt', { value: pt, writable: true, configurable: true });
    const wronged = call.strike ? G.half : 1 - G.half, ending = call.strike ? G.strikes >= 2 : G.balls >= 3;
    const hum = G.career && G.role && !(humanBats() || humanPitches()) ? -1 : G.human;
    const lastOut = call.strike && G.outs >= 2;
    const walkOff = !call.strike && G.half === 1 && G.inning >= G.innings && G.on.every(Boolean) && G.score[1] + 1 > G.score[0];
    const busy = pt.wild || E.runners.some(r => r.state === 'run');
    if (!(ending && !lastOut && !walkOff && !busy && G.absOn && !pt.ibb && !G.over && !(typeof vsOn === 'function' && vsOn()) && hum === wronged && G.abs[hum] > 0 && !G.coachOut[hum])) return flow.apply(this, arguments);
    const snap = take();
    done(call.strike ? 'strikeLook' : 'ball');
    G.absPend = { pt, call, team: hum, b0: G.balls, s0: G.strikes, snap };
    absShowPend();
    $('absRem').textContent = (call.strike ? '三振' : '保送') + `・可改判・剩${G.abs[hum]}次`;
  };

  const pend = runPend;
  runPend = function () {
    const d = G.absPend;
    if (!d || !d.snap) return pend.apply(this, arguments);
    if (G.over || EV.abs) return;
    G.absPend = null; $('absPanel').classList.add('hide');
    rewind(d.snap);
    G.phase = 'abs'; argCoachIn(d.team); G.absStat[d.team].ch++; flowSfx('whistle'); toast('ABS 挑戰！', '#aef', '#07c');
    showHawk(d.call, () => {
      const ok = d.call.strike !== d.call.truth, strike = ok ? d.call.truth : d.call.strike;
      if (ok) { G.absStat[d.team].ok++; G.log.push('ABS改判'); toast('改判！', '#9fffb0', '#0a8'); say(`<em>改判！</em>${strike ? '好球' : '壞球'}，挑戰成功`); }
      else { G.abs[d.team]--; toast('維持原判', '#ffe08a', '#c60'); say(`維持原判，剩 ${G.abs[d.team]} 次`); }
      updateAbsHud();
      after(.9, () => { hideHawk(); coachBack(); PT = d.pt; G.phase = 'result'; pitchResult(strike ? 'strikeLook' : 'ball'); });
    });
  };
}

/* v1.16.22 挑戰順序：①打者／捕手摸頭示意（約 1.7 秒）→ ②鷹眼回放 → ③判定 → ④改判／維持原判 */
{
  const review = showHawk;
  showHawk = function (call, cb) {
    const team = call.strike ? G.half : 1 - G.half, bat = team === G.half;
    try { if (typeof arOK === 'function' && arOK()) { if (bat) arBat('helmet'); else arPose(arRigs().C, 'tap', 1.6); } } catch (e) { console.warn('[abs-tap]', e); }
    toast(bat ? '🖐 打者輕拍頭盔，要求挑戰' : '🖐 捕手輕拍頭盔，要求挑戰', '#fff', '#07c');
    say(`${bat ? '打者' : '捕手'}拍頭盔向主審要求 ABS 挑戰`);
    pAfter(1.7, () => review.call(this, call, cb));
  };
  const pend = runPend;
  runPend = function () {      // 投手抬手中按下挑戰：先中止這次投球
    const d = G.absPend;
    if (d && !d.snap && !EV.abs && G.phase === 'windup' && !(G.runnerGo && G.runnerGo.length)) { TIMERS.length = 0; PT = null; G.phase = 'pre'; G.preT = 0; if (E.F.P) E.F.P.rig.anim = null; }
    return pend.apply(this, arguments);
  };
}
