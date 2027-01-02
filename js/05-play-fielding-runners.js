/* ===== 05-play-fielding-runners.js ｜ 球進場內：守備計畫／傳球／跑者／觸殺／出局處理 =====
   載入順序 5/14；與其他 js/*.js 共用全域作用域（不是 module），順序見 FILE_MAP.md ===== */
'use strict';
/* =====================================================================
   Part 4b: ball in play — fielding plan, throws, runners, outs
   ===================================================================== */
let PL = null;
const _tmp = new V3();
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const baseSpot = b => BASES[b % 4];
function formationPos(pos) { const d = DEFAULT_POS[pos]; const s = G.shift && G.shift[pos]; return s ? { x: d.x + s.x, z: d.z + s.z } : d; }
function resetFormation(snap) {
  for (const pos of POS_LIST) { const f = E.F[pos], p = formationPos(pos); f.tx = p.x; f.tz = p.z; f.sp = 7.5 * FIELD_KV; f.cover = null; f.hasBall = false; f.dive = false; f.wait = 0; f.pkRush = false; if (snap) { f.x = p.x; f.z = p.z; } }
}
function moundY(x, z) { const d = Math.hypot(x - MOUND.x, z - MOUND.z); return d <= 2.3 ? .38 : d < 2.9 ? .38 * (2.9 - d) / .6 : 0; }      // 投手丘表面高度（圓台：頂面半徑 2.3、底部半徑 2.9）
const EXEC_K_IF = 1.24, EXEC_K_OF = 1.0;      // 追球野手的實際跑速倍率（內野／外野）：想再快或慢只改這兩個數字。v1.5.2：外野改成 1.0（外野跑速已直接以真實 m/s 為目標，見 04 的 ofChaseSpeed，規劃與實際跑動一致）
const FIELDER_IDLE_ANIMS = new Set(['cheer', 'headdown', 'hips', 'fidget', 'stretch', 'spit', 'fistpump', 'glovepound', 'point', 'sig', 'armshake', 'legkick', 'dust', 'rosin', 'angry', 'capadj', 'cset', 'kneel']);      // 站著做的小動作：野手一動起來就該中斷
function moveFielder(f, dt) {
  const dx = f.tx - f.x, dz = f.tz - f.z, d = Math.hypot(dx, dz), rig = f.rig;
  if (f.busy > 0) { f.busy -= dt; }
  if (f.wait > 0 && f.chaser && PL && PL.state === 'flight' && PL.ballPos && dist2(f.x, f.z, PL.ballPos.x, PL.ballPos.z) < 6) f.wait = 0;      // 球已在身邊：立刻動作
  if (f.wait > 0) { f.wait -= dt; rig.run = 0; if (rig.stride && (!rig.anim || rig.anim.name !== 'pitch')) rig.stride = Math.max(0, rig.stride - dt * 2.2); rig.root.position.x = f.x; rig.root.position.z = f.z + (rig.stride || 0); if (!(rig.anim && rig.anim.name === 'dive')) rig.root.position.y = moundY(rig.root.position.x, rig.root.position.z); return; }       // 反應時間（看球／起步判斷）
  f.v = f.v || 0;
  if (f.pl && f.pl.out && rig.anim && (rig.anim.name === 'down' || rig.anim.name === 'writhe') && rig.anim.opt && rig.anim.opt.hold) { f.v = 0; f.tx = f.x; f.tz = f.z; rig.run = 0; rig.root.position.x = f.x; rig.root.position.z = f.z; return; }      // 受傷倒地的野手：趴在原地不動（不再趴著滑行）
  if (d > 0.06 && !(f.hold > 0)) {
    let sp = f.sp || 4 * FIELD_KV, acc = 12 + (f.pl.fld || 55) * .05; if (f.pkRush && G.phase === 'pickoff') acc *= 2.6;      // 牽制：壘包手聽到就猛衝回壘包（起跑加速度加大）
    if (PL && PL.state === 'flight' && !f.manual && !f.hasBall) {      // 球在飛／滾時：野手實際跑動加快、起跑加速更猛（原本內野 MOVEK .78 ≈ 4.2 m/s 太慢）。只動執行不動規劃，所以安打／接殺的判定機率不變，只是少了「判定接得到、人卻慢半拍沒到」
      const isOFm = f.pos === 'LF' || f.pos === 'CF' || f.pos === 'RF';
      if (f.chaser) { sp *= isOFm ? EXEC_K_OF : EXEC_K_IF; acc *= 1.4; } else sp *= 1.1;
    }
    const vt = Math.min(sp, Math.sqrt(2 * acc * d) + .6);                                   // 接近目標時自然減速
    f.v += clamp(vt - f.v, -acc * 1.5 * dt, acc * dt);                                      // 加速度 → 起跑／煞車更流暢
    const st = Math.min(d, f.v * dt); f.x += dx / d * st; f.z += dz / d * st;
    const cAway = f.pos === 'C' && (f.hasBall || (f.x - DEFAULT_POS.C.x) * (f.x - DEFAULT_POS.C.x) + (f.z - DEFAULT_POS.C.z) * (f.z - DEFAULT_POS.C.z) > 2.25), ty = (f.pos === 'C' && !PL && !cAway) ? Math.atan2(-f.x, MOUND.z - f.z) : Math.atan2(dx, dz); let dy = ty - rig.root.rotation.y;      // 捕手擊球前即使橫移接球也面向投手
     dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (!(rig.anim && rig.anim.name === 'dive' && rig.anim.opt && rig.anim.opt.kind === 'side')) rig.root.rotation.y += dy * Math.min(1, dt * 14);   // 平滑轉身（側撲中維持面向球來的方向）
    if (rig.anim && f.v > .3 && FIELDER_IDLE_ANIMS.has(rig.anim.name) && !(f.pl && f.pl.out)) { rig.anim = null; if (rig.ready) rig.ready = false; }      // v1.5.6b：移動時取消純裝飾動作（歡呼／低頭／伸展／發呆…），否則只要 rig.anim 不是空的就不會播跑步步伐，人會平行滑行
    rig._rOn = f.v > (rig._rOn ? .14 : .3); { const tr = rig._rOn ? clamp(.4 + f.v * .2, .55, 1.8) : 0; rig.run = tr > 0 ? (rig.run > .05 ? rig.run + (tr - rig.run) * Math.min(1, dt * 10) : tr) : 0; }      // v1.5.6：起步／停步門檻加遲滯（.8 起、.35 才停），步頻平滑變化 → 走路不再一抖一抖      // 步頻／步幅跟著實際速度走（慢走小步、衝刺大步），腳不再滑行
    if (rig.anim && (rig.anim.name === 'stance' || rig.anim.name === 'crouch') && f.pos !== 'C') rig.anim = null;
    if (f.pos === 'C' && f.v > .9 && rig.anim && (rig.anim.name === 'crouch' || rig.anim.name === 'sign')) { rig.anim = null; rig._cRun = true; }      // 捕手離開蹲姿：站起來跑（原本蹲著滑行）
  } else { f.v *= Math.max(0, 1 - dt * 9); rig.run = 0; if (f.hold > 0) f.hold -= dt; if (f.pos === 'C' && rig._cRun && f.v < .3 && !PL && !rig.anim) { rig._cRun = false; rig.anim = { name: 'crouch', t: 0, dur: 1e9, opt: { hold: true } }; } }      // 回到定位、球已死：蹲回去
  if (rig.stride) { if (!rig.anim || rig.anim.name !== 'pitch') rig.stride = Math.max(0, rig.stride - dt * 2.2); }
  rig.root.position.x = f.x; rig.root.position.z = f.z + (rig.stride || 0);
  if (!(rig.anim && rig.anim.name === 'dive')) rig.root.position.y = moundY(rig.root.position.x, rig.root.position.z);
}
function fieldFace(f, dt) {                  // 野手站定時的朝向：未擊球＝全員看打者；球打出後＝全員看球（球在誰手上就看誰）
  const rig = f.rig; if (!rig || G.mode !== 'play' || G.phase === 'pickoff' || rig.run > 0 || f.hasBall || (f.v || 0) > .8) return;
  if (rig.anim && rig.anim.name !== 'stance' && !(f.pos === 'C' && rig.anim.name === 'crouch')) return;
  let tx, tz;
  if (PL) { tx = ballMesh.position.x; tz = ballMesh.position.z; }
  else if (f.pos === 'C') { tx = 0; tz = MOUND.z; }          // 捕手面向投手
  else { tx = E.bat ? E.bat.x : 0; tz = 0; }          // 投手也一樣：沒動作時一律轉回面向打者
  const dx = tx - f.x, dz = tz - f.z; if (dx * dx + dz * dz < .25) return;
  let dy = Math.atan2(dx, dz) - rig.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); rig.root.rotation.y += dy * Math.min(1, dt * 9);
}
function idleFace(f) { if (f.rig.run === 0 && PL === null) { const t = G.phase === 'pre' || G.phase === 'windup' || G.phase === 'flight'; if (t) faceRig(f.rig, f.pos === 'P' ? 0 : 0, f.pos === 'P' ? 3 : 0); } }

/* ---------------- start a ball in play ---------------- */
function launchBall(res, pt) {
  if (res.sty === undefined) res.sty = pickBatStyle(res);      // 只是描述用的名稱，不影響球路
  const a = res.ang * Math.PI / 180, th = res.th * Math.PI / 180;
  const evS = res.ev * FIELD_KB;      // v1.5.0：場地放大 1.5 倍 → 初速 ×1.31（補空氣阻力），飛行／滾動距離跟著放大、全壘打率不變
  const v0 = new V3(evS * Math.cos(a) * Math.sin(th), evS * Math.sin(a), -evS * Math.cos(a) * Math.cos(th));
  const p0 = res.px !== undefined ? new V3(clamp(res.px, -1.6, 1.6), clamp(res.py, .25, 1.9), clamp(res.pz, -1.2, .05)) : new V3(pt ? clamp(pt.fx * .9, -1.6, 1.6) : 0, pt ? clamp(pt.fy, .25, 1.9) : .95, -0.05);
  const env = ballEnv(res), sim = simulateBall(p0, v0, 12, env), cl = classifyBatted(sim), sneak = false;      // v1.19.0：出棒後就照物理飛，不再事後替球加速「送出牆外」
  const hang = (() => { let m = 0; for (const s of sim.S) if (s.y > m) m = s.y; return m; })();
  const kind = res.bunt ? 'bunt' : res.ang < 8 ? 'gb' : res.ang < 20 ? (hang < 9 ? 'ld' : 'fb') : res.ang < 42 ? 'fb' : 'pu';
  PL = { id: ++G.playId, res, sim, cl, kind, t: 0, state: 'flight', holder: null, thr: null, plan: null, fair: cl.fair, foul: !cl.fair && !cl.hr, bunt: !!res.bunt, err: false, fc: false, outsMade: 0, runsMade: 0, batterOut: false, tAge: 0, loose: null, announced: false, env, luck: res.luck || 0, hang, sneak };
  PL.dist = Math.max(...sim.S.map(s => Math.hypot(s.x, s.z)));
  const lp = sim.over || sim.first; PL.land = lp ? { d: Math.hypot(lp.x, lp.z), t: lp.t } : null;
  const plan = planFielding(sim, cl, PL.foul, res);
  if (plan.robHR) cl.hr = false;                                           // 全壘打被跳起來抓走！
  PL.plan = plan;
  if ((plan.kind === 'hr' || (PL.foul && plan.kind !== 'catch')) && sim.over) hrTailPrep(PL);      // v1.5.6：界外球飛出牆外也接上尾段（原本球在牆外 6 公尺處停止取樣 → 卡在半空就轉場）
  //      // 全壘打：把球「飛出牆外、落在看台」的尾段算完（球不再在牆外凍住）
  if (plan.kind === 'hr' && plan.miss && !plan.grd) { const mf = plan.miss, pl0 = PL, ot = (sim.over && sim.over.t) || 2, weakHit = (res.ev || 99) < 41; after(Math.max(.2, ot - .5), () => { if (PL !== pl0 || (mf._fmUsed === pl0)) return; mf.rig.anim = { name: 'jumpcatch', t: 0, dur: 1.1, opt: { wall: true, h: (sim.over && sim.over.y) || 3.6, miss: 1, hold: false, pre: 1 } }; toast('差一點就攔下！', '#fff', '#8a5ad8'); say(`<em>${POS_FULL[mf.pos]}${mf.pl.name}貼牆躍起、伸長了手套…</em>${weakHit ? '球就在手套上方飛過牆頭，剛好出去的全壘打！' : '球差一點點就被攔下，還是飛出了全壘打牆！'}`, 3200); } ); }
  const rv = plan.robHR ? null : absReviewSetup(sim, cl, plan);
  G.phase = 'inplay';
  if (sim.pud) { const plp = PL; after(Math.max(.2, sim.pud.t), () => { if (PL === plp) { toast('積水！球速驟減', '#fff', '#3a8ad8'); flowSfx('bounce', .5); } }); }
  setBall(sim.S[0], true, '#fff');
  maybeInjureOnBall(res, plan);
  { const sm = sim, pl0 = PL; const note = res.broken ? ['斷棒！', '#fff', '#c84'] : res.tip ? [res.tipText || '擦棒高飛', '#fff', '#68a'] : (sm.hug && cl.fair) ? ['貼線球！', '#fff', '#2a8'] : sm.chop ? ['高彈跳球', '#fff', '#a5f'] : sm.bagHit ? ['碰到壘包！', '#fff', '#a5f'] : sm.bumps ? ['不規則滾地球', '#fff', '#a5f'] : sm.wallTop ? ['擦牆頭！', '#fff', '#e83'] : (sm.sty && STY_NOTE[sm.sty]) ? STY_NOTE[sm.sty] : null;
    if (note) after(.7, () => { if (PL === pl0) toast(note[0], note[1], note[2]); }); }
  if (rv) { absReviewLaunch(rv, plan); return; }
  if (PL.foul) {
    recallRunners();
    if (plan.kind === 'catch') { /* foul fly caught */ assignRoles(plan); } else { PL.t = 0; for (const f of Object.values(E.F)) { if (plan.f === f) { f.tx = plan.x; f.tz = plan.z; f.sp = fspeed(f) * 1.2; f.wait = plan.react || .3; } } }
    flowOnContact(PL); return;
  }
  launchFair(plan, cl);
}
function launchFair(plan, cl, fin) {
  const sim = PL.sim;
  const br = makeBatterRunner(); PL.br = br;
  if (cl.grd && !cl.hr) {      // 場地規則二壘安打：球彈出場外成死球，打者與所有跑者各安全進 2 個壘
    for (let i = 2; i >= 0; i--) { const r = G.on[i]; if (!r) continue; r.goal = Math.min(4, i + 3); r.state = 'run'; r.from = i + 1; r.to = i + 2; r.s = (r.lead || 0) / BASE_LEN; r.dir = 1; r.isForce = true; G.on[i] = null; }
    for (const r of E.runners) { if (r !== br && r.state === 'run' && r.goal < 4) { r.goal = Math.min(4, Math.max(r.from, 0) + 2); r.dir = 1; r.isForce = true; r.stall = 0; } }
    br.goal = 2; plan.kind = 'hr'; plan.grd = true; PL.grd = true; const pl0 = PL, ot = (sim.over && sim.over.t) || 2; after(pl0.review ? .05 : Math.max(.4, ot), () => { if (PL === pl0) { toast('球彈出場外！場地規則二壘安打', '#fff', '#2a7ad8'); flowSfx('cheer', 1.6); crowdCheer(1.2); } });
  } else
  if (cl.hr) { for (let i = 2; i >= 0; i--) { const r = G.on[i]; if (!r) continue; r.goal = 4; r.state = 'run'; r.from = i + 1; r.to = i + 2; r.s = (r.lead || 0) / BASE_LEN; r.dir = 1; r.isForce = true; G.on[i] = null; } for (const r of E.runners) { if (r !== br && r.state === 'run' && r.goal < 4) { r.goal = 4; r.dir = 1; r.isForce = true; r.stall = 0; } } br.goal = 4; br.spd *= .86; plan.kind = 'hr'; }
  // v1.16.36：記下擊球當下每位跑者的原壘（飛球接殺後必須回原壘踩壘）
  PL.orig = []; G.on.forEach((r, i) => { if (r) PL.orig.push([r, i + 1]); }); for (const r of E.runners) if (r !== br && r.state === 'run' && !r.bat && r.from >= 1) PL.orig.push([r, r.from]);
  setupForced();
  if (plan.air && plan.kind === 'catch' && G.outs < 2) recallRunners();      // 兩出局：一擊出就跑（接殺即換局）
  assignRoles(plan);
  if (fin) fin(); else flowOnContact(PL);
}
const EASY_CATCH_Y = f => (f.pos === 'LF' || f.pos === 'CF' || f.pos === 'RF') ? 2.0 : 1.9;      // 站著不用跳就能接的最高球高（手套舉到頭附近）；超過這個高度才需要跳起來
const OF_READ_ERR_K = 5.0, OF_REACT_BASE = .68;      // v1.5.2：外野手起步反應基底（原 .29）。外野跑速降到真實值後，靠『起步更快（看球路判斷更早）』把整體安打率拉回改前水準（蒙地卡羅 BABIP 代理 40.8%）      // v1.5.2：外野高飛球落點判斷誤差倍率（原 3.5）。外野跑速降到真實值後，用這個把飛球安打率拉回原水準（量測見 docs/changes-v1.5.2.md）
const AIR_SPD = 1.14;      // 外野手追空中球時的衝刺倍率（追飛球全速跑，比一般跑位快）
function planFielding(sim, cl, foul, res) {
  const S = sim.S, list = Object.values(E.F), luck = res ? res.luck : 0;
  const firstT = sim.first ? sim.first.t : 99;
  if (sim.over && (cl.hr || cl.grd)) {                           // home run / 場地規則二壘安打 : outfielder to the wall
    const o = sim.over; let best = null, bd = 1e9;
    for (const p of ['LF', 'CF', 'RF']) { const f = E.F[p]; const d = dist2(f.x, f.z, o.x, o.z); if (d < bd) { bd = d; best = f; } }
    const wr = wallRadius(o.phi) - 1.2, k = wr / Math.hypot(o.x, o.z); let missF = null;
    const ROBY = WALL_H + .8;      // 擦牆頭的球（高度在牆頂上 0.8 m 內）：外野手可攀牆探手搶救
    if (best && o.y < ROBY && !foul && !cl.grd) {                  // 擦著牆頭的球：外野手有機會跳起來把全壘打抓回來
      const fl = best.pl.fld || 55, spd = fspeed(best), react = .42 - fl * .0012 + Math.abs(gauss()) * .06;
      const need = react + spd / (2 * (12 + fl * .05)) + Math.max(0, dist2(best.x, best.z, o.x * k, o.z * k) - 1.0) / spd, margin = o.t - need;
      if (margin > -.1) {
        const weak = res ? clamp((41 - (res.ev || 41)) / 6, 0, 1) : 0;      // 沒打得很扎實的全壘打（初速偏低、剛好過牆）更容易被攔下
        const pr = best.pl.ultra ? .85 : clamp((.04 + margin * .34 + (fl - 60) * .003 + (spd - 6.5) * .02 + (ROBY - o.y) * .22 + weak * .1 - luck * .04) * fancyK(), 0, .5);      // 守備、腳程越好越容易；本場精彩守備已多時會遞減（避免太常出現）
        if (Math.random() < pr) return { kind: 'catch', f: best, x: o.x * k, z: o.z * k, t: o.t, air: true, dive: true, great: true, robHR: true, react, y: o.y, weakHR: weak > .35 };
        if (pr > .03 && Math.random() < .75) missF = best;      // 有跳起來、但差一點點沒搆到
      }
    }
    // v1.3.10：只有「過牆時高度遠高於任何人能搆到的範圍（牆頂上 2.3 m 以上）、而且離界外線夠遠」的全壘打才算 sure＝確定飛出去，
    //          才在擊球瞬間就演出全壘打特效／追焦鏡頭；其餘（擦牆頭、剛好過牆、貼近邊線）維持正常畫面，球快過牆前才切到演出，野手（電腦／玩家）都還有機會跳起來搶救。
    const sure = !cl.grd && !foul && o.y >= WALL_H + 2.3 && Math.abs(o.phi == null ? 0 : o.phi) < 38;
    return { kind: 'hr', grd: !!cl.grd, f: best, x: o.x * k, z: o.z * k, t: o.t, air: true, over: o, react: .3, miss: missF, sure };
  }
  const limit = (x, z) => Math.hypot(x, z) < wallRadius(Math.atan2(x, -z) * 180 / Math.PI) - 0.3;
  // 強勁擊球係數：初速越快、仰角越低（滾地／平飛強襲），野手能判斷的時間越短、可伸手的範圍越小 → 強打者的球更容易穿越或落地成安打
  const hardK = (res && !res.bunt ? clamp(((res.ev || 25) - 27) / 15, 0, 1) * (res.ang < 24 ? 1 : .3) : 0) + (res && res.sweetK > 0 && res.ang < 30 ? res.sweetK * .1 : 0);      // v1.0.9：甜蜜點的強勁球更難接      // 強襲穿越球：手套範圍更小、反應時間更短
  const cands = [];
  for (const f of list) {
    const fl = f.pl.fld || 55, spd = fspeed(f) * 1.0, lag = spd / (2 * (12 + fl * .05)), isOF = f.pos === 'LF' || f.pos === 'CF' || f.pos === 'RF';
    const readErr = (1 + nightK() * .1 + hazeK() * .12) * Math.abs(gauss()) * Math.max(.02 * windK(), .17 - fl * .0014 + windK() * .09) * (res && res.ang > 14 ? (isOF ? OF_READ_ERR_K /*R7:外野高飛球落點判斷誤差×3.5(原1)，補回 fb 安打率；v1.5.2 外野跑速改真實尺度後降到 OF_READ_ERR_K*/ : 1) + windK() * 1.1 : .35);     // 風大時高飛球更難判斷落點（風向風速仍在變化→守備差的更吃虧）     // 判斷落點的失誤（守備差、高飛球更明顯）
    let react = (isOF ? OF_REACT_BASE : .47) - fl * .0018 + readErr * (res && res.ang >= 6 && res.ang < 24 ? 1 + hardK * .9 : 1) + lag + rainK() * .05 - (G.lv >= 3 && G.human !== 1 - G.half ? .035 : 0);
    react += hardK * (.07 + (1 - clamp(fl / 85, 0, 1)) * .09) + clamp(gauss() * .03, -.05, .05);
      if (isOF && res) react += (res.crisp || 0) * .46;      // v1.16.13：紮實擊中的強勁球，外野手判斷較慢、不再總是先到定位      // 外野手：不再有隨機「慢半拍」（正常安打不會因外野手突然發呆變成長打），二三壘安打應來自落點遠離守備員、慢滾或彈牆      // 起步好壞不一，偶爾判斷失誤慢半拍；強勁球看不清＋每次起跑好壞不同（好的起跑能多救一顆、差的起跑會慢半拍）
    const pNB = f.pos === 'P' && !(res && res.bunt);      // 投手投完球重心在前、站位又離打者近：強勁平飛球／直擊球很難處理，高飛球交給內野手與捕手
    if (pNB) { react += 0.12 + hardK * 0.3; if (res && res.ang >= 42) continue; }
    const ult = !!f.pl.ultra, reach = ult ? 2.6 : (pNB ? 0.7 : /*R6:手套範圍*/ .7) - hardK * .34;      // 傳說球員：手套範圍超大、不受強勁球影響                                                                  // 球速越快，手套實際能構到的範圍越小
    if (res && res.bunt) { react += (f.pos === 'P' ? .06 : 0); if (res.sneak) react += (.06 + Math.abs(gauss()) * .06) * (aiExpectBunt() ? .5 : 1) * (1.15 - fl * .004); }   // 投手剛投完球重心未穩；奇襲短打讓全隊來不及反應
    let got = null, dive = null, sup = null;
    const slack = isOF ? (Math.random() < .15 ? Math.random() * .08 : 0) : (Math.random() < .45 ? Math.random() * .22 : 0);      // 邊緣球：野手可能判斷／衝刺差一點點，球落在身前（不再是『算得到就一定接到』）
    const wT = sim.wallT || 1e9;
    for (let i = 0; i < S.length; i += 2) {
      const s = S[i]; if (sim.over && s.t > sim.over.t) break;
      // 外野全壘打牆邊：球在碰牆前，外野手可貼牆接殺（球高度超過 2.8m 要起跳攀牆，成功率看守備能力與球高）；碰牆之後的球算地滾球
      const rad = Math.hypot(s.x, s.z), wr = wallRadius(Math.atan2(s.x, -s.z) * 180 / Math.PI), nearWall = rad > wr - 2.4 && s.t <= wT + .02;
      const leap = s.y > 2.8 && s.y <= WALL_H + .5 && nearWall;
      if (s.y > 2.8 && !leap) continue;
      let sx = s.x, sz = s.z;
      if (!limit(sx, sz) && !foul) { if (rad <= wr + .7 && s.t <= wT + .05) { const k = (wr - .9) / rad; sx *= k; sz *= k; } else continue; }
      if (f.pos === 'C' && s.z < -2.5) continue;
      if (f.pos === 'C' && res && res.foulTip) continue;
      let d = dist2(f.x, f.z, sx, sz); if (G.tacGap && s.y < 1.2 && (f.pos === '1B' || f.pos === '2B' || f.pos === 'SS' || f.pos === '3B') && !(res && res.bunt)) d += G.tacGap; if (f.pos === 'C' && res && res.bunt) d = Math.max(0, d - 2.2);          // 捕手蹲在本壘後方，短打球／小飛球近在眼前
      const back = res && res.ang >= 14 ? Math.max(0, Math.hypot(sx, sz) - Math.hypot(f.x, f.z)) * .012 : 0;      // 往後退著跑／轉身追球比較慢
      const sp = (s.t < firstT - .02 && s.t <= wT + .02) ? spd * AIR_SPD : spd, ov1 = Math.max(0, d - reach), ov2 = pNB ? 99 : Math.max(0, d - (ult ? 6.0 : 2.3 - hardK * .45)), ov3 = pNB ? 99 : Math.max(0, d - (ult ? 8.0 : 3.0 - hardK * .6));      // 投手不能飛身撲接／極限伸展
      const need = react * clamp(ov1 / 1.4, 0, 1) + ov1 / sp + (leap ? .22 : 0) + (ov1 > 0 ? back : 0);      // 球在手套範圍內＝野手本來就站在那裡，不需要起步反應；範圍外才要判斷＋起跑＋跑到
      const airOk = s.t < firstT - .02 && s.t <= wT + .02 && s.y > .55;
      if (leap) { if (!dive && need <= s.t && airOk) dive = { f, t: s.t, x: sx, z: sz, air: true, dive: true, leap: true, y: s.y, react: react - lag }; continue; }
      // v1.3.10：跳接只在「球一路都在站著接不到的高度、等球降下來又來不及」時才用。
      // 以前一找到「最早趕得到」的時間點就收工，那時球還在 2~2.8 m 高處，導致幾乎每顆高飛球都被判成跳接；
      // 現在找到後會繼續往後看：球降到手套高度（easyY 以下）時野手也接得到 → 就等球降下來穩穩接，不跳。
      const easyY = EASY_CATCH_Y(f);
      if (got && got.y > easyY && airOk && s.y <= easyY && need + slack <= s.t) { got = { f, t: s.t, x: sx, z: sz, air: airOk, dive: false, y: s.y, react: react - lag }; break; }
      if (!got && need + slack <= s.t) { got = { f, t: s.t, x: sx, z: sz, air: airOk, dive: false, y: s.y, react: react - lag }; if (!airOk || s.y <= easyY) break; continue; }
      if (got) continue;
      if (!dive) { const need2 = react * clamp(ov2 / 1.4, 0, 1) + ov2 / sp + (ov2 > 0 ? back : 0); if (need2 <= s.t && s.t > .35) dive = { f, t: s.t, x: sx, z: sz, air: airOk, dive: true, y: s.y, react: react - lag }; }
      if (!sup) { const need3 = react * clamp(ov3 / 1.4, 0, 1) + ov3 / sp + (ov3 > 0 ? back : 0); if (need3 <= s.t && s.t > .5 && s.y < 2.4) sup = { f, t: s.t, x: sx, z: sz, air: airOk, dive: true, y: s.y, react: react - lag, superTry: true }; }
    }
    if (got) cands.push(got); else if (dive) cands.push(dive); else if (sup) cands.push(sup);
  }
  if (cands.length) {
    const pPen = c => c.f.pos === 'P' && !(res && res.bunt) && dist2(c.x, c.z, c.f.x, c.f.z) > 4.5 ? .14 : 0;      // 同樣趕得到時，優先讓內野手處理
    cands.sort((a, b) => (a.t + (a.dive ? .25 : 0) + pPen(a)) - (b.t + (b.dive ? .25 : 0) + pPen(b)));
    let c = cands[0];
    if (c.dive) {
      const fl = c.f.pl.fld || 55;
      const p = c.f.pl.ultra ? .97 : c.leap ? clamp(.26 + fl * .004 - (c.y - 2.8) * .38 + luck * .03 - rainK() * .12, .04, .75) : clamp((c.superTry ? .03 + fl * .003 : .38 + fl * .0035) + luck * .03 - rainK() * .12 - stormK() * .1, .03, .8);
      if (Math.random() > (c.f.pl.ultra ? p : p - hardK * .10)) { // dive fails : ball goes through, next chaser
        const rest = cands.filter(x => x !== c && !x.dive);
        c.failedDive = true; if (rest.length) { c = rest[0]; c.failDive = cands[0]; } else { c = chasePlan(sim, S, list, foul); c.failDive = cands[0]; }
      } else c.great = true;                                       // 飛身撲接／極限伸展成功＝精彩守備
    }
    if (c.f.pl.ultra && !c.dive && !c.failedDive && c.t > .5 && Math.random() < .65) { c.dive = true; c.great = true; }      // 傳說球員：大機率以飛身撲接／美技處理球
    c.kind = c.air ? 'catch' : 'field'; if (!c.air && c.kind === 'field' && c.y > 1.2) c.kind = 'field';
    return c;
  }
  return chasePlan(sim, S, list, foul);
}
function rechaseBall(pl) {
  if (typeof FM !== 'undefined' && FM.rechase(pl)) return;      // 手動守備：沒接到球時由玩家繼續追（js/13g-manual-fielding.js）
  // 守備員沒能在預定時間趕到球落點：從「現在」重新找最快能攔到球的人
  const sim = pl.sim, S = sim.S, t0 = pl.t, last = S[S.length - 1], old = pl.plan; let best = null, bt = 1e9;
  for (const f of Object.values(E.F)) {
    if ((f.pos === 'C' || f.pos === 'P') && Math.hypot(last.x, last.z) > 28 * FIELD_K) continue;
    const spd = fspeed(f) * 1.1; let pick = null;
    const lag = (f._fmWhiff === pl) ? Math.max(0, (f._fmLockUntil || 0) - (pl.tAge || 0)) + (f.hold > 0 ? f.hold : 0) : 0;      // v1.2.19：美技空撲的人還趴在地上，要加上起身時間，球就會交給更近的野手
    for (let i = 0; i < S.length; i += 3) { const s = S[i]; if (s.t < t0 + .05 || s.y > 1.6) continue; if (.15 + lag + dist2(f.x, f.z, s.x, s.z) / spd <= s.t - t0) { pick = { x: s.x, z: s.z, t: s.t }; break; } }
    if (!pick) pick = { x: last.x, z: last.z, t: Math.max(sim.tEnd, t0 + lag + dist2(f.x, f.z, last.x, last.z) / spd + .2) };
    { const wr = wallRadius(Math.atan2(pick.x, -pick.z) * 180 / Math.PI) - 1.0, rd = Math.hypot(pick.x, pick.z); if (rd > wr) { pick.x *= wr / rd; pick.z *= wr / rd; } }      // 球貼牆停住：野手站到牆前撿，不要把目標點設在牆裡
    if (pick.t < bt) { bt = pick.t; best = { kind: 'chase', f, x: pick.x, z: pick.z, t: pick.t, air: false, dive: false, react: .05, missed: true }; }
  }
  if (!best) return; if (old && old.f) old.f.chaser = false;
  const wf = (old && old.f && old.f._fmWhiff === pl) ? old.f : null, wh0 = wf ? Math.max(wf.hold || 0, (wf._fmLockUntil || 0) - (pl.tAge || 0)) : 0;
  pl.plan = best; assignRoles(best);
  if (wf && wf !== best.f) { wf.hold = Math.max(wf.hold || 0, wh0); wf.tx = wf.x; wf.tz = wf.z; wf.chaser = false; }      // assignRoles 會把 hold 歸零：空撲的人繼續趴著，不能立刻起身去跑位
  try { if (wf && wf !== best.f && typeof FM !== 'undefined' && FM.selected === wf && FM.uiOK && FM.uiOK()) FM.select(best.f, false); } catch (e) { }      // 手動守備：操控權交給新的追球者
}
function chasePlan(sim, S, list, foul) {
  const last = S[S.length - 1]; let best = null, bt = 1e9;
  for (const f of list) {
    if ((f.pos === 'C' || f.pos === 'P') && Math.hypot(last.x, last.z) > 28 * FIELD_K) continue;
    const spd = fspeed(f) * 1.04; let pick = null;
    for (let i = 0; i < S.length; i += 3) { const s = S[i]; if (s.y > 1.6) continue; const d = dist2(f.x, f.z, s.x, s.z); if (.3 + d / spd <= s.t) { pick = { x: s.x, z: s.z, t: s.t }; break; } }
    if (!pick) pick = { x: last.x, z: last.z, t: Math.max(sim.tEnd, dist2(f.x, f.z, last.x, last.z) / spd + .3) };
    if (pick.t < bt) { bt = pick.t; best = { kind: 'chase', f, x: pick.x, z: pick.z, t: pick.t, air: false, dive: false, react: .3 }; }
  }
  return best;
}
function assignRoles(plan) {
  const F = E.F, ch = plan.f; const cover = {};
  for (const f of Object.values(F)) { f.cover = null; f.sp = 4.6 * FIELD_KV; f.hold = 0; f.assist = false; }
  ch.tx = plan.x; ch.tz = plan.z; ch.sp = fspeed(ch) * (plan.air && plan.kind === 'catch' ? AIR_SPD : 1); ch.chaser = true; { const w0 = Math.max(0, plan.react !== undefined ? plan.react : .3); ch.wait = (plan.air && plan.kind === 'catch') ? Math.min(w0, (ch.pos === 'LF' || ch.pos === 'CF' || ch.pos === 'RF') ? .1 : .16) : Math.min(w0, .1); }      // 起步反應時間上限：不再呆站著等球經過身旁才追
  for (const f of Object.values(F)) if (f !== ch) f.chaser = false;
  if (plan.dive) ch.dive = true;
  const infieldPlay = Math.hypot(plan.x, plan.z) < 36 * FIELD_K;
  const gs = (PL && PL.sim && PL.sim.S) ? ballGuess(ch, 6, true, .5) : { x: plan.x, z: plan.z };      // 其他野手只依球的出手方向移動
  const gdx = gs.x, gdz = gs.z;
  const setT = (f, x, z, sp) => { f.tx = x; f.tz = z; f.sp = sp || fspeed(f) * .95; f.wait = .04 + Math.random() * .06 - ((f.pl.fld || 55) - 55) * .001; };
  const near = (a, b) => dist2(a.x, a.z, plan.x, plan.z) < dist2(b.x, b.z, plan.x, plan.z) ? a : b;
  // base coverage
  const b1 = baseSpot(1), b2 = baseSpot(2), b3 = baseSpot(3);
  const used = new Set([ch]);
  const take = (pos, base, dx, dz) => { const f = F[pos]; if (used.has(f)) return null; used.add(f); const b = baseSpot(base); setT(f, b.x + (dx || 0), b.z + (dz || 0)); cover[base] = f; f.cover = base; return f; };
  if (infieldPlay) {
    if (PL.bunt && ch.pos !== '1B' && ch.pos !== '2B') take('2B', 1, -.6, .5);          // 短打：一壘手前衝後，由二壘手補一壘
    else if (ch.pos !== '1B') { if (!take('1B', 1, -.6, .5)) { } else { } if (ch.pos === 'P' || ch.pos === '2B') { } }
    if (ch.pos === '1B') { if (!take('P', 1, -.3, 1.2)) { } }
    const farMI = plan.x > 0 ? F.SS : F['2B']; const nearMI = farMI === F.SS ? F['2B'] : F.SS;
    if (!used.has(farMI)) { used.add(farMI); const b = baseSpot(2); setT(farMI, b.x + (farMI === F.SS ? -.8 : .8), b.z + .4); cover[2] = farMI; farMI.cover = 2; }
    else if (!used.has(nearMI)) { used.add(nearMI); const b = baseSpot(2); setT(nearMI, b.x, b.z + .4); cover[2] = nearMI; nearMI.cover = 2; }
    if (!used.has(F['3B'])) take('3B', 3, .5, .5);
    if (!used.has(F.C)) { used.add(F.C); setT(F.C, 0, 1.6, 6); cover[0] = F.C; F.C.cover = 0; } else { cover[0] = ch; }
    if (!used.has(F.P) && ch.pos !== 'P') { used.add(F.P); setT(F.P, MOUND.x + (plan.x > 0 ? 1.5 : -1.5), MOUND.z + .6, 5); }      // 投手只在投手丘附近等待，不再跑離丘
    for (const p of ['LF', 'CF', 'RF']) if (!used.has(F[p])) { used.add(F[p]); const fo = F[p], bx = fo.x * .92 + clamp(plan.x * .3, -6, 6), bz = fo.z * .9; setT(fo, bx, bz, 5); }      // 外野手依球的方向往同側靠攏補位
    if (!cover[1]) cover[1] = F['1B']; if (!cover[3]) cover[3] = F['3B'];
  } else {
    // outfield : relay men
    const relay = plan.x > 0 ? F['2B'] : F.SS; const other = relay === F['2B'] ? F.SS : F['2B'];
    const dx = plan.x, dz = plan.z; const dm = Math.hypot(dx, dz);
    if (!used.has(relay)) { used.add(relay); setT(relay, dx / dm * 30 * .5, dz / dm * 30 * .5 - 10, 6); relay.cover = 'relay'; cover.relay = relay; }
    if (!used.has(other)) { used.add(other); const b = baseSpot(2); setT(other, b.x, b.z + .5); cover[2] = other; other.cover = 2; }
    take('3B', 3, .5, .5); take('1B', 1, -.6, .5);
    if (!used.has(F.C)) { used.add(F.C); setT(F.C, 0, 1.6, 6); cover[0] = F.C; F.C.cover = 0; }
    if (!used.has(F.P)) { used.add(F.P); setT(F.P, MOUND.x, MOUND.z, 5); }      // 外野方向的球：投手留在投手丘，不再繞到本壘後方
    for (const p of ['LF', 'CF', 'RF']) if (!used.has(F[p])) {      // 其他外野手：看球的方向立刻往落點靠攏，站在追球者後方補位（後援），而非往內側跑
      used.add(F[p]); const fo = F[p], k = .55, tx0 = lerp(fo.x, plan.x, k), tz0 = lerp(fo.z, plan.z, k), n = Math.hypot(tx0, tz0) || 1, ow = wallRadius(Math.atan2(tx0, -tz0) * 180 / Math.PI) - 3, rr = Math.min(n + 4, ow), kk = rr / n;
      setT(fo, tx0 * kk, tz0 * kk, fspeed(fo) * .98); fo.wait = Math.min(fo.wait, .16);
    }
    if (!cover[2]) cover[2] = F.SS; if (!cover[1]) cover[1] = F['1B']; if (!cover[3]) cover[3] = F['3B'];
  }
  PL.cover = cover;
  if (!PL.foul && !(PL.res && PL.res.bunt) && (plan.kind === 'catch' || plan.kind === 'field')) {      // 協防：附近另一名野手也衝向同一顆球（搶救／補位），有機會與隊友同時靠近
    const noRun = !G.on.some(x => x); let best = null, bd = 1e9;
    for (const f of Object.values(F)) {
      if (f === ch || f.pos === 'C' || f.pos === 'P' || f.cover === 1) continue; if (f.cover && !(plan.air && noRun)) continue;
      const d = dist2(f.x, f.z, plan.x, plan.z); if (d > (plan.air ? 13 : 8) || d < 2) continue;
      if (d / fspeed(f) > (plan.t || 1) + .4) continue; if (d < bd) { bd = d; best = f; }
    }
    if (best && Math.random() < (plan.air ? .55 : .25)) { best.assist = true; best.cover = null; best.tx = gdx + (best.x - gdx) * .1; best.tz = gdz + (best.z - gdz) * .1; best.sp = fspeed(best) * .97; best.wait = .2 + Math.random() * .2; PL.assist = best; }
  }
}

/* ---------------- runners ---------------- */
function makeRunnerFromRig(pl, rig, from) {
  const r = { pl, rig, from, to: from + 1, s: 0, dir: 1, goal: from, state: 'on', spd: 0, lead: 0, leadT: 0, isForce: false, id: ++G.runnerId || (G.runnerId = 1) };
  r.spd = (5.6 + (pl.spd || 55) * 0.036) * MOVEK * RUN_SLOW;       // m/s
  { const k0 = G.inning * 2 + G.half, tmp = pl.limpKey === k0; rig.limp = pl.injLeg ? 1 : tmp ? .7 : 0; if (tmp && !pl.injLeg) r.spd *= pl.limpMul || .85; }       // 腿部受傷：一跛一跛、變慢
  E.runners.push(r); return r;
}
function makeBatterRunner() {
  const b = E.bat; const rig = b.rig; rig.ready = false; if (!rig.anim || (rig.anim.name !== 'swing' && rig.anim.name !== 'bunt')) { rig.bat.visible = false; rig.anim = null; }
  const r = makeRunnerFromRig(b.pl, rig, 0); r.state = 'run'; r.to = 1; r.s = 0; r.goal = 1; r.bat = true; r.isForce = true; r.forceBase = 1; /* v1.4.6 速度平衡：打者從靜止起跑，不再比壘上跑者快（原 ×0.97、揮棒再 ×1.18 → 本壘到一壘 3.2～4.3 秒，比職棒快 0.4～0.5 秒）；現在跑速 30／55／99 約 4.8／4.3／3.65 秒 */
  r.pos = { x: b.x, z: b.z }; r.pre = (rig.anim && rig.anim.name === 'swing') ? clamp((rig.anim.dur - rig.anim.t) * .9 + .12, .3, .8) : (PL && PL.bunt ? clamp((PL.res.sneak ? .08 : .13) + (b.side > 0 ? .05 : 0) + (60 - (b.pl.bunt || 60)) * .002, .05, .28) : 0.12); if (PL && PL.bunt) r.spd *= (PL.res.sneak ? .98 : .95);      // 觸擊：打者要先收棒轉身，實際起跑與加速比一般跑者慢（約 4.2 秒到一壘的水準）                       // short start delay (swing recovery)
  E.bat = null; return r;
}
function setupForced() {
  // chain of forced runners
  const on = G.on; let chain = true;
  for (let i = 0; i < 3; i++) if (on[i]) on[i].noForce = false;
  for (let i = 0; i < 3; i++) {
    const r = on[i]; if (r && chain) { r.isForce = true; r.forceBase = i + 2; r.goal = Math.max(r.goal, i + 2); r.state = 'run'; r.to = i + 2; r.from = i + 1; r.s = r.lead / BASE_LEN; r.dir = 1; on[i] = null; }
    else if (r) { chain = false; r.isForce = false; } else chain = false;
  }
}
function runnerXZ(r, out) {
  const a = baseSpot(r.from), b = baseSpot(r.to);
  if (r.bat && r.from === 0 && r.s === 0 && r.pre > 0) { out.x = r.pos.x; out.z = r.pos.z; return out; }
  if (r.state === 'on') { const n = baseSpot(r.from + 1), L = r.lead || 0, d = BASE_LEN; out.x = a.x + (n.x - a.x) / d * L; out.z = a.z + (n.z - a.z) / d * L; return out; }
  out.x = lerp(a.x, b.x, r.s); out.z = lerp(a.z, b.z, r.s); return out;
}
const _rp = { x: 0, z: 0 };
function wantSlide(r) {      // 接近壘包時要不要滑壘（每個壘包只決定一次）：積極搶壘＝多數跑者都會滑；跑速太慢的人才正常跑過去；越快越早滑
  if (r.dir < 0 || r.to < 1 || r.to > 4 || r.s < .5) return false;
  const spd = r.pl.spd || 55; if (spd < 42 && r.forceSlide !== r.to) return false;
  const sd = clamp(2.1 + (spd - 50) * .035 + Math.max(0, spd - 60) * .012, 1.7, 4.3) / BASE_LEN;      // 跑速越快越早開始滑（跑速 90 比原本再早約 0.36 公尺）
  if (1 - r.s > (r.forceSlide === r.to ? Math.max(sd, 3.4 / BASE_LEN) : sd)) return false;
  if (r.slideTo === r.to && !(r.forceSlide === r.to && !r.slideYes)) return !!r.slideYes;      // v1.6.40 玩家按「滑壘」：強制本壘包滑壘
  r.slideTo = r.to;
  const thrownHere = !!(PL && PL.state === 'thrown' && PL.thr && !PL.thr.relay && PL.thr.b % 4 === r.to % 4);
  let p;
  if (r.stealRun || r.forceSlide === r.to) p = 1;
  else if (!PL || PL.done || (PL.plan && PL.plan.kind === 'hr')) p = .08;      // 全壘打慢跑、沒有守備動作時不滑
  else {
    p = clamp(.62 + (spd - 55) * .02, .3, .96);
    if (thrownHere) p += .3; else if (PL.state === 'held' || PL.state === 'thrown') p += .15;
    if (r.goal > r.to) p *= .4;                                   // 還要繼續往下一壘跑：不滑，直接衝
    if (r.to === 1) p = r.bat ? (thrownHere ? .72 : (PL.state === 'held' || PL.state === 'thrown') ? .4 : .1) : p;      // 打者上一壘：球正傳向一壘（close play）時多半會撲壘
  }
  r.slideYes = Math.random() < clamp(p, 0, 1);
  if (r.slideYes) {      // 滑壘方式：打者上一壘＝頭部先撲；本壘／其他壘包多半腳先滑，偶爾頭部先滑（跑越快、越搶時間越愛撲）
    const close = thrownHere || (PL && PL.state === 'thrown');
    r.slideHF = r.to === 1 ? Math.random() < (close ? .85 : .5) : r.to === 4 ? Math.random() < .28 : Math.random() < (.22 + (r.stealRun ? .18 : 0) + (close ? .12 : 0));
  }
  if (r.slideHF && r.rig && r.rig.vis && r.rig.vis.doll) r.slideHF = false;      // 小使寶寶／阿使小老弟：一律腳先滑（頭先撲看起來像用頭滑壘）
  return r.slideYes;
}
function startSlide(r) {
  const spd = r.pl.spd || 55; r.sliding = true;
  r.slideReach = (clamp(.28 + (spd - 50) * .012 + Math.max(0, spd - 60) * .0035, .2, .95) + (r.slideHF ? .7 : .3) + Math.max(0, ((r.rig && r.rig.vis && r.rig.vis.ll) || 1) - 1) * .5) / BASE_LEN;      // v1.1.42：手腳實際伸出去的長度（頭先撲手伸得最遠、腿長的造型更長）也算進判定，畫面上腳／手碰到壘包就算到壘，不再「碰到了卻判出局」      // 腳（手）先伸到壘包：跑得越快滑得越遠 → 搶到少許時間，盜壘成功率小幅提高
  r.rig.run = 0; r.rig.anim = { name: r.slideHF ? 'hdive' : 'slide', t: 0, dur: r.slideHF ? .95 : 1.05, opt: {} }; r.dustT = 0;
  try { const p = runnerXZ(r, { x: 0, z: 0 }); dirtPuff(p.x, p.z, 1.3); flowSfx('swing', .5); if (spd >= 72) crowdCheer(.3); } catch (e) { }
}
/* v1.1.43：ABS 跑壘判決的時間差改用「實際模擬」：跑者還要多久碰到壘（與判出局的門檻 runnerThr 完全同一條線），用跟 updateRunners 相同的速度公式往前推算，不再用定速近似 */
/* v1.4.5：到壘判定＝身體任何一處碰到壘包「邊緣」就算（壘包畫面 1.5 m 見方、半寬 BASE_HALF；腳／手再伸出 FOOT_R 或滑壘的 slideReach），不必走到壘包正中心。
   舊版：跑過去要 s≥.985（中心前 0.3 m，其實已在壘包內但還沒到邊緣判定）、滑壘要手腳伸到中心附近。 */
const BASE_HALF = .75, FOOT_R = .3, BASE_TOUCH = BASE_HALF + FOOT_R;
function runnerThr(r) { return r.sliding ? 1 - (r.slideReach || 0) - BASE_HALF / BASE_LEN - .004 : 1 - BASE_TOUCH / BASE_LEN; }
function runnerBackThr() { return BASE_TOUCH / BASE_LEN; }      // 折返回壘：離原壘中心 ≤ 這個比例（碰到邊緣）就安全
function runnerEta(r) {
  if (r.dir < 0) return Math.max(0, r.s - runnerBackThr()) * BASE_LEN / Math.max(1, r.spd);
  const thr = runnerThr(r); if (r.s >= thr) return 0; let s = r.s, acc = r.accT, t = 0;
  for (let i = 0; i < 1800; i++) {
    let rk = 1; if ((r.stealer || r.turnRamp) && acc !== undefined) { acc += 1 / 60; const k0 = stealStartK(r); rk = k0 + (1 - k0) * clamp(acc / stealRamp(r), 0, 1); }
    if (r.stealRun) rk *= stealSpdK(r);
    const rate = r.spd * rk * (1 + Math.min(r.pushN || 0, 10) * .006) / BASE_LEN; s += rate / 60; t += 1 / 60;
    if (s >= thr) return Math.max(0, t - (s - thr) / Math.max(1e-6, rate));
  } return t;
}
function updateRunners(dt) {
  G.rclk = (G.rclk || 0) + dt;      // 跑壘專用時鐘（只在跑者更新時前進）：記錄跑者踩壘的時間，供 close play 判斷「球比跑者晚到多久」
  for (const r of E.runners) {
    if (r.sliding && r.state !== 'run' && !(r.rig.anim && (r.rig.anim.name === 'slide' || r.rig.anim.name === 'hdive'))) r.sliding = false;
    if (r.sliding && r.state === 'run') { r.dustT = (r.dustT || 0) - dt; if (r.dustT <= 0) { r.dustT = .12; try { runnerXZ(r, _rp); dirtPuff(_rp.x, _rp.z, .5); } catch (e) { } } }
    if (r.state === 'home' && r._jog !== undefined && !G.walkoff) {      // v1.19.0：得分後握拳半秒就小跑回休息區，不再站在本壘上一直跳
      r._jog += dt; if (r._jog > .5) { const p = r.rig.root.position, sx = G.half === 1 ? 1 : -1, t = p.z < 2.4 && Math.abs(p.x) < 3.6 ? { x: sx * 4.2, z: 3.2 } : { x: sx * 15, z: 7 }, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); if (d > .3) { const v = Math.min(3.8, 1.4 + (r._jog - .5) * 4) * dt; p.x += dx / d * v; p.z += dz / d * v; if (r.rig.anim && r.rig.anim.name === 'fistpump') r.rig.anim = null; r.rig.run = .95; let dy = Math.atan2(dx, dz) - r.rig.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.rig.root.rotation.y += dy * Math.min(1, dt * 9); } else r.rig.run = 0; }
    }
    if (r.state === 'out' || r.state === 'home') { r.fadeT = (r.fadeT || 0) + dt; if (r.fadeT > 1.2 && r.rig.root.visible) r.rig.root.visible = false; continue; }
    if (r.state === 'on') {   // lead ramp
      const live = (G.phase === 'pre' || G.phase === 'windup' || G.phase === 'flight') && !PL, hold = G.phase === 'pickoff' && r.pkHold;      // 牽制進行中：跑者維持離壘，直到投手球出手後才反應回壘（不再球一投出去就瞬間縮回壘包、卻仍被判出局）
      const want = (live || hold) ? (r.leadMax ? effLead(r) * (1 - clamp(r.wary || 0, 0, 1) * .5) : 0) : 0, rate = G.phase === 'pickoff' && r.pkRate ? r.pkRate : 3;
      // v1.16.26 第二離壘：投手出手後墊步往下一壘多跨幾步（一、二壘跑者）
      const sec = want > 0 && G.phase === 'flight' && !r.stealer && r.from < 3 ? 1.1 : 0;
      r.lead += clamp(want + sec - r.lead, -rate * dt, 3 * dt);
    } else if (r.state === 'run') {
      if (r.stall > 0) { r.stall -= dt; runnerXZ(r, _rp); r.rig.root.position.set(_rp.x, 0, _rp.z); if (r.stall <= 0) { r.rig.anim = null; r.slipped = false; } continue; }
      const blk = r.dir > 0 && r.to >= 1 && r.to <= 3 && !r.isForce && !r.bat && stealBlocked(r), wt = blk && r.earlyGo && !PL && G.phase !== 'result'; r.waiting = wt;
      if (wt && r.s >= .9) { r.s = .9; r.rig.run = 0; runnerXZ(r, _rp); r.rig.root.position.set(_rp.x, 0, _rp.z); const nb2 = baseSpot(r.to); faceRig(r.rig, nb2.x, nb2.z); continue; }      // 下一壘的人沒推進：停在壘前等他離開（這時被刺殺＝盜壘失敗）
      if (blk && !wt) {      // 前面壘包有人沒動：盜壘跑者必須折返、趕在球到前回到原壘，否則被傳殺出局
        r.dir = -1; r.goal = r.from; r.ret = true; r.pre = 0; r.accT = stealRamp(r); if (r.sliding) { r.sliding = false; r.rig.anim = null; }
        if (!r.blkSaid) { r.blkSaid = true; say(`<em>${r.pl.name}</em>發現前面的壘包有人沒動，趕緊折返！`, 2200); }
      }
      if (r.pre > 0) { r.pre -= dt; r.rig.run = 0; if (r.pre > 0) { runnerXZ(r, _rp); r.rig.root.position.set(_rp.x, 0, _rp.z); continue; } if (r.bat && r.rig.bat) { r.rig.bat.visible = false; r.rig.anim = null; } }
      const ahead = r.dir > 0;
      let rk = 1; if ((r.stealer || r.turnRamp) && r.accT !== undefined) { r.accT += dt; const k0 = stealStartK(r); rk = k0 + (1 - k0) * clamp(r.accT / stealRamp(r), 0, 1); }       // 盜壘起跑：由慢到快加速（起步比例、加速時間都依跑速：快的人起步猛、很快全速）
      if (r.stealRun && r.dir > 0) rk *= stealSpdK(r);
      if (!r.stealer && !r.turnRamp && !r.trot) { r.gT = (r.gT || 0) + dt; rk *= .7 + .36 * Math.min(1, r.gT / 1.2); }      // 起跑加速（全程時間大致不變）
      if (!r.sliding && !r.trot) { r.stepT = (r.stepT || 0) - dt; if (r.stepT <= 0) { r.stepT = .22; try { runnerXZ(r, _rp); dirtPuff(_rp.x, _rp.z, r.gT < .4 || r.stealer ? .32 : .18); } catch (e) { } } }       // 盜壘衝刺：全速再依個人跑速額外加成／折扣（跑速 90 約 +15%、跑速 30 約 −10%）
      r.s += r.dir * r.spd * rk * (r.dir > 0 ? 1 + Math.min(r.pushN || 0, 10) * .006 : 1) / BASE_LEN * dt;      // 玩家連點「推進」：每點一下跑得稍微更拼（最多約 +6%）
      if (ahead && r.thrT == null) { const thr0 = runnerThr(r); if (r.s >= thr0) r.thrT = (G.rclk || 0) - Math.max(0, r.s - thr0) / Math.max(1e-6, r.spd * rk / BASE_LEN); }      // 碰到壘的精確時刻（跨過判定線的那一刻，含幀內插）
      if (ahead && !r.sliding && wantSlide(r)) startSlide(r);
      if (ahead && r.s >= (r.sliding ? runnerThr(r) + .004 : 1)) { if (homeTag(r)) continue; r.s = 1; runnerArrive(r); }      // 滑壘：手腳碰到壘包邊緣就算到壘；一般跑壘：判定在邊緣（runnerThr），人繼續跑到壘包上才停
      else if (!ahead && r.s <= 0) { r.s = 0; runnerBack(r); }
    }
    runnerXZ(r, _rp); const rig = r.rig;
    if (r.state === 'run') { faceRig(rig, lerp(baseSpot(r.from).x, baseSpot(r.to).x, clamp(r.s + .2 * r.dir, 0, 1)), lerp(baseSpot(r.from).z, baseSpot(r.to).z, clamp(r.s + .2 * r.dir, 0, 1))); rig.run = 1.5; if (r.sliding) { rig.run = 0; } }
    else { rig.run = 0; r.gT = 0; if (r.state === 'on') {
      const dl = (r.lead || 0) - (r._pld === undefined ? (r.lead || 0) : r._pld); r._pld = r.lead || 0; if (dl < -1e-4) r._retT = .25; else if (r._retT > 0) r._retT -= dt;      // v1.4.5：離壘距離正在縮短＝回壘中。以前一律面向「下一壘」，撲回壘時變成臉朝前進方向、身體卻往回壘方向移動（倒退、反人體工學）
      const rb = (r._retT > 0) || (rig.anim && (rig.anim.name === 'hdive' || rig.anim.name === 'slide')), n = rb ? baseSpot(r.from) : baseSpot(r.from + 1); faceRig(rig, n.x, n.z); if (!rig.anim) rig.ready = true; } }
    rig.root.position.set(_rp.x, 0, _rp.z);
  }
  reconcileRunners();
}
function homeTag(r) {      // 跑者碰到壘包的那一刻，球已經在守壘的人手上 → 出局（封殺或觸殺）。回傳 true＝先不讓他上壘／得分。v1.19.0：從「只管本壘」擴大到每個壘，以前二、三壘要手套真的碰到滑壘者的身體中心才算，球明明先到卻判安全
  if (G.walking || r.dir <= 0 || r.to < 1 || r.to > 4 || r.ruledSafe || !PL || (PL.foul && !PL.foulOut) || G.outs >= 3 || r.state !== 'run') return false;
  if (r.reviewed) return !!G.freeze;      // 判決／挑戰進行中：等結果
  const f = PL.holder; if (!f || PL.state !== 'held' || (f.pl && f.pl.out)) return false;
  const nb = r.to, h = baseSpot(nb), force = nb < 4 && forcedNow(r), dB = dist2(f.x, f.z, h.x, h.z); runnerXZ(r, _rp);
  const ux = h.x - _rp.x, uz = h.z - _rp.z, k = clamp(((f.x - _rp.x) * ux + (f.z - _rp.z) * uz) / Math.max(1e-6, ux * ux + uz * uz), 0, 1);
  if (force ? dB > 1.3 : dB > 2.0 && dist2(f.x, f.z, _rp.x + ux * k, _rp.z + uz * k) > 1.1) return false;      // 沒守在壘上、也不在跑者進壘的路線上＝碰不到
  const lead = f.gotT == null ? 1 : Math.max(0, (G.rclk || 0) - f.gotT), lying = f.rig.anim && FMV.LYING[f.rig.anim.name]; if (PL.pick && !force) return false; if (lying && lead < .5) return false;
  if (!force && nb < 4) {      // 觸殺需要把手套放到跑者身上：球早到 .12 秒以上一定來得及；只早一點點時，滑得漂亮的跑者有機會躲過
    const need = .05 + clamp((dB - .6) * .08, 0, .1), late = clamp((need + .07 - lead) / .14, 0, 1), slip = r.sliding ? .02 : 0;
    if (Math.random() < late * .75 + slip) { r.ruledSafe = false; say(lead < need + .07 ? `球幾乎同時到！<em>${r.pl.name}</em>在手套拍下之前碰到${BASE_NM2[nb]}！` : `<em>${r.pl.name}</em>用勾腿滑壘閃過觸殺！`, 2400); return false; }
  }
  if (!r.bat && !force) r.isForce = false;
  tagAnim(f, r, force ? 'force' : 'tag'); if (!force) { say(`${POS_FULL[f.pos]}${f.pl.name}在${nb === 4 ? '本壘前' : BASE_NM2[nb]}觸殺<em>${r.pl.name}</em>！`); toast('觸殺！', '#fff', '#e22'); }
  tagReview(f, r, force ? 'force' : 'tag', lead, true);      // 時間差＝球比跑者早到多久
  return r.state !== 'run' || !!G.freeze;
}
const BASE_NM2 = ['本壘', '一壘', '二壘', '三壘', '本壘'];
function reconcileRunners() {
  const occ = {};
  for (const r of E.runners) {
    if (r.state !== 'on' || r.from < 1 || r.from > 3) continue;
    const o = occ[r.from];
    if (!o) { occ[r.from] = r; continue; }
    const keep = G.on[r.from - 1] === r ? r : o, lose = keep === r ? o : r; occ[r.from] = keep; G.on[r.from - 1] = keep; lose.isForce = false; putOut(lose, 'tag');
  }
}
function runnerArrive(r) {
  if (r.earlyGo && !r.bat && !PL && r.to >= 2 && r.to <= 3) { r.earlyGo = false; try { say(SAY.steal(r, true)); toast('盜壘成功！', '#fff27a', '#2a9a3a'); } catch (e) { } }
  r.arrForced = forcedNow(r);      // 到壘當下是不是被強迫進壘（沒被強迫的跑者，球晚到就是安全，不會被誤判成出局）
  r.stealRun = false; r.from = r.to; r.ruledSafe = false; r.reviewed = false; r.arrT = G.rclk || 0; r.arrT2 = r.thrT != null ? r.thrT : r.arrT; r.thrT = null;
  r.turnRamp = false; if (!r.stealer) r.accT = undefined;
  const pq = !!(r.pushQ && PL && !PL.done && !PL.caught && PL.tAge <= r.pushQ && r.dir > 0 && r.from >= 1 && r.from <= 3 && baseFree(r.from + 1, r)); r.pushQ = 0;      // 抵達壘包前玩家已按下推進：不停下來，直接衝向下一壘（不用等站穩再按第二次）
  if (pq) { r.goal = Math.max(r.goal, r.from + 1); r.pushN = (r.pushN || 0) + 1; r.pushUntil = PL.tAge + 2; }
  if (r.from >= 1 && r.from <= 3 && !r.slipped && !r.sliding) maybeSlip(r, r.stealer ? 1.6 : 1);
  if (r.from >= 1 && r.from <= 3) { if (r.stealer) maybeInjureRunner(r, 'slide'); else if (r.bat && r.from === 3) maybeInjureRunner(r, 'sprint'); else if (PL && PL.state === 'thrown') maybeInjureRunner(r, 'slide'); }
  if (r.trot && r.from >= 1 && r.from <= 3) { try { hrBaseFx(r.from); } catch (e) { } }
  if (r.from >= 4) { r.state = 'home'; const hrBat = r.bat && PL && PL.plan && PL.plan.kind === 'hr' && !PL.plan.grd; r.rig.anim = hrBat ? { name: 'cel' + (1 + Math.floor(Math.random() * 7)), t: 0, dur: 2.2 + Math.random() * .9, opt: {} } : { name: 'fistpump', t: 0, dur: .55, opt: {} }; r.rig.run = 0; if (!hrBat) { r._jog = 0; r.rig._scored = 1; } if (hrBat) { r.fadeT = -(r.rig.anim.dur + 1.6); flowSfx('cheer', 2); crowdCheer(1.6); try { hrHomeFx(); } catch (e) { console.error(e); } } scoreRunner(r); return; }
  if (r.goal > r.from && baseFree(r.from + 1, r)) { r.to = r.from + 1; r.s = 0; r.dir = 1; if (r.sliding) { r.sliding = false; r.rig.anim = null; } }
  else if (G.on[r.from - 1] && G.on[r.from - 1] !== r) { r.state = 'on'; r.s = 0; r.to = r.from + 1; putOut(r, 'tag'); }
  else { r.state = 'on'; r.s = 0; r.lead = 0; r.to = r.from + 1; G.on[r.from - 1] = r; r.goal = r.from; if (r.bat) r.bat = false; if (!r.sliding) r.rig.anim = null; }
}
function runnerBack(r) { r.turnRamp = false; r.pushQ = 0; r.stealer = false; r.stealRun = false; r.earlyGo = false; r.stepGo = false; r.waiting = false; r.ret = false; r.blkSaid = false; r.accT = undefined; r.state = 'on'; r.s = 0; r.dir = 1; r.lead = 0; r.to = r.from + 1; r.goal = r.from; if (r.from === 0) { r.state = 'out'; return; } G.on[r.from - 1] = r; }
function recallRunners() {          // 界外球／空中接殺：已起跑的跑者（盜壘、強迫進壘）立刻跑回原壘
  for (const r of E.runners) {
    if (r.state !== 'run' || r.bat || r.dir < 0 || r.from < 1) continue;
    r.dir = -1; r.goal = r.from; r.isForce = false; r.ret = true; r.pre = Math.min(r.pre || 0, .1); r.accT = stealRamp(r);
  }
}
const forcedNow = r => {      // v1.1.23：這一刻跑者是不是「被強迫進壘」？只有「打者上一壘」與「被後面的人逼著走的那一個壘」才算；已經到了被逼的壘包、還想再往下一壘（含打者一壘打後想上二壘、盜壘、推進）都不算強迫，一律要持球野手用手套碰到人才出局
  if (!r || r.noForce || r.dir <= 0 || r.to < 1) return false;
  const fb = r.forceBase != null ? r.forceBase : (r.bat ? 1 : 0);
  return !!(r.isForce || r.bat) && r.to <= fb;
};      // v1.1.22：現在還被「逼」著進壘嗎？後面那位跑者被判出局後，前面的人不再被強迫（只能觸殺，不能只踩壘封殺）
function baseFree(b, r) { if (b >= 4) return true; const o = G.on[b - 1]; return !o || o === r; }
function scoreRunner(r) {
  if (r.tag && PL) PL.sacFly = true;
  const t = G.half; G.score[t]++; G.line[t][G.inning - 1] = (G.line[t][G.inning - 1] || 0) + 1;
  if (PL) { PL.runsMade++; G.runsPlay.push(r); }
  r.pl.runsScored = (r.pl.runsScored || 0) + 1;
  flowOnRun(r);
}
function putOut(r, how) {
  if (r.state === 'out' || r.state === 'home') return;
  if (G.outs >= 3) { r.state = 'out'; r.rig.run = 0; r.rig.anim = { name: 'down', t: 0, dur: 1, opt: { hold: true } }; r.fadeT = -.6; for (let i = 0; i < 3; i++) if (G.on[i] === r) G.on[i] = null; return; }      // 第三個出局數已成立，不再多記出局
  const wasForce = r.isForce || r.bat;
  r.state = 'out'; r.rig.run = 0; r.rig.anim = { name: 'down', t: 0, dur: 1, opt: { hold: true } }; r.fadeT = -.6;
  for (let i = 0; i < 3; i++) if (G.on[i] === r) G.on[i] = null;
  G.outs++; if (PL) { PL.outsMade++; if (r.bat) PL.batterOut = true; else PL.fc = true; }
  curPitcher().outs++;
  { const k0 = r.bat ? 0 : (r.from || 0); for (const o of E.runners) if (o !== r && !o.bat && o.isForce && (o.from || 0) > k0 && (o.state === 'run' || o.state === 'on')) o.noForce = true; }      // 棒球規則：被逼著進壘的跑者，只要「後面那位」被判出局，逼他的人沒了 → 封殺取消，改成必須觸殺
  flowOnOut(r, how, wasForce);
  if (PL && PL.outsMade >= 2) dpNote(PL.outsMade);
}

/* ---------------- ball advance / throws ---------------- */
function throwDur(from, toXZ) { const d = dist2(from.x, from.z, toXZ.x, toXZ.z); return d / armSpeed(from.pl, d); }
function ballETA(b) {
  const B = baseSpot(b); if (!PL) return 99;
  if (PL.state === 'flight') { const pl = PL.plan; if (pl.kind === 'hr') return 99; const tr = Math.max(0, pl.t - PL.t); const d = dist2(pl.x, pl.z, B.x, B.z); return tr + .26 + d / armSpeed(pl.f.pl, d) + (d > 48 * FIELD_K ? .55 : 0) + (pl.dive ? .5 : 0); }
  if (PL.state === 'held') { const f = PL.holder; const d = dist2(f.x, f.z, B.x, B.z); return .3 + d / armSpeed(f.pl, d) + (d > 48 * FIELD_K ? .5 : 0); }
  if (PL.state === 'thrown') { const t = PL.thr, rem = t.dur - t.t; if (t.b === b % 4) return rem; const d = dist2(t.to.x, t.to.z, B.x, B.z); return rem + .45 + d / armSpeed(t.to.pl, d); }
  if (PL.kind === 'wp' && PL.loose && PL.looseF) {      // v1.6.31 暴投：球還在滾時，用「捕手實際離球多遠＋撿球＋傳到該壘」估時間（以前固定 2.2 秒，跟捕手遠近無關，跑者幾乎都不敢跑）
    const nb = PL.looseF, m = LOOSE.meet(PL.loose, nb), dT = dist2(m.x, m.z, B.x, B.z);
    return Math.max(m.t, (PL.loose.see || 0) - PL.loose.t) + .16 + .24 + dT / armSpeed(nb.pl, dT) + (dT > 48 * FIELD_K ? .5 : 0);
  }
  return 2.2 + dist2(PL.loose ? PL.loose.x : 0, PL.loose ? PL.loose.z : 0, B.x, B.z) / 28;
}
function holderThink(f) {
  if (!PL || PL.state !== 'held' || PL.holder !== f || PL.tagChase) return;
  const runners = E.runners.filter(r => r.state === 'run');
  let best = null;
  for (const r of runners) {
    const tb = r.dir > 0 ? r.to : r.from; const b = tb % 4; if (r.dir > 0 && r.to === 4) { /* home */ }
    const rem = r.dir > 0 ? (1 - r.s) * BASE_LEN : r.s * BASE_LEN, tArr = rem / r.spd + (r.pre > 0 ? r.pre : 0);
    const spot = baseSpot(tb); const d = dist2(f.x, f.z, spot.x, spot.z);
    const cov = PL.cover && PL.cover[b]; let recv = cov;
    let tThrow;
    if (recv === f && f.pl && f.pl.out) recv = nearestCover(spot.x, spot.z, f);      // 受傷倒地的持球者：不可自己持球跑壘，改傳給隊友
    if (recv === f) { tThrow = dist2(f.x, f.z, spot.x, spot.z) / (fspeed(f) * 1.05) + .1; }
    else { if (!recv || recv.chaser) recv = nearestCover(spot.x, spot.z, f); tThrow = (PL.bunt ? clamp(.24 - ((f.pl.fld || 55) - 55) * .002, .14, .32) : .24) + d / armSpeed(f.pl, d) + (d > 48 * FIELD_K ? .5 : 0); }
    if (recv && recv !== f) { const dR = dist2(recv.x, recv.z, spot.x, spot.z); if (dR > 1.8) tThrow = Math.max(tThrow, dR / (fspeed(recv) * 1.1) + .15); }       // 補位的人要先跑到壘包才接得到球
    const margin = tArr - tThrow;
    const prio = (forcedNow(r) ? .12 : 0) + tb * .05 - (tb === 4 && G.outs === 2 ? 0 : 0) + (tb === 4 ? .08 : 0);
    const sc = margin + prio;
    if (!best || sc > best.sc) best = { r, b, tb, margin, sc, recv, self: recv === f, tThrow, tArr };
  }
  if (!best) { return; }
  if (humanDef(f) && !PL.done) { if (assistAuto() && smartBack(f, best)) { closeAsk(); return; } openAsk(f, best, best); if (assistAuto() && PL.ask) PL.ask.T = PL.ask.t = ASSIST_ASK_T; return; }      // 輔助守備：折返跑者也交給電腦聰明處理
  if (smartBack(f, best)) return;      // v1.1.104：跑者折返回壘時，電腦野手比較「自己追／傳給更近的人追／堵回壘的壘包」誰最能把他殺掉
  { const rd = rundownTarget(f); if (rd) { startTagChase(f, rd); if (PL.tagChase) { PL.tagChase.rd = true; PL.tagChase.n = PL.rdPass || 0; PL.tagChase.pt = .35; } return; } }      // 跑者卡在兩壘之間、回不去也跑不到 → 持球者直接追最近的跑者夾殺
  { const tg = bestTagChase(f); if (tg && aiPrefersTag(f, best, tg)) { startTagChase(f, tg.r); return; } }
  // 第一優先：把球傳到需要防守的壘包（來不及阻殺也要傳，牽制跑者、不讓其他跑者多跑）；遠處野手由中繼員接力
  if (best.self) { f.tx = baseSpot(best.b).x; f.tz = baseSpot(best.b).z; f.sp = selfRunSpeed(f); f.selfTag = best.b; f.hold = 0; PL.selfTag = f; return; }
  throwTo(f, best.recv, best.b, best);
}
/* ---------------- 野手持球直接用身體觸殺跑者 ---------------- */
function runnerTaggable(r) {
  if (!r || r.state !== 'run' || r.sliding || r.ruledSafe) return false;
  if (r.bat && r.from === 0) return r.pre <= 0 && r.s < runnerThr(r);
  if (r.pre > 0) return false;
  return r.dir > 0 ? (r.s > .03 && r.s < runnerThr(r)) : (r.s > runnerBackThr() && r.s < runnerThr(r));
}
function runnerFuture(r, t) { const s1 = clamp(r.s + r.dir * r.spd * t / BASE_LEN, 0, 1), a = baseSpot(r.from), b = baseSpot(r.to); return { x: lerp(a.x, b.x, s1), z: lerp(a.z, b.z, s1) }; }
function bestTagChase(f, loose) {          // 持球者能否在跑者到壘前追上並觸殺？回傳最有把握的那位
  if (!PL || !f) return null; const sp = fspeed(f) * 1.05, lag = (f.hold > 0 ? f.hold : 0) + .12; let best = null, near = null;
  for (const r of E.runners) {
    if (!runnerTaggable(r)) continue; runnerXZ(r, _rp);
    const dNow = dist2(f.x, f.z, _rp.x, _rp.z), tArr = (r.dir > 0 ? 1 - r.s : r.s) * BASE_LEN / r.spd;
    if (!near || dNow < near.dist) near = { r, tI: tArr, margin: 0, dist: dNow };
    if (tArr < .25) continue;
    for (let t = .12; t <= tArr - .08; t += .08) { const q = runnerFuture(r, t); if (dist2(f.x, f.z, q.x, q.z) / sp + lag <= t) { const m = tArr - t; if (!best || m > best.margin) best = { r, tI: t, margin: m, dist: dNow }; break; } }
  }
  return best || (loose ? near : null);
}
/* ===== v1.1.104：跑者折返回壘時的聰明守備（電腦野手，含輔助守備的隊友） =====
   以前：跑者盜壘途中反悔折返，持球的電腦野手只會把球傳向「原壘」或笨笨追人，追不到就讓他安全跑回去。
   現在：持球者先算「跑者最快多久回到原壘」，再比較三種殺法，挑「能搶在他回壘前碰到人」且餘裕最大的：
     ① 自己拿球直接追　② 把球先傳給離跑者更近／更好追的另一位野手去追　③ 傳給（或叫）守在原壘的野手提早堵在壘包前觸殺
   都來不及就照原本邏輯（傳壘包）。傳來傳去最多 4 次，不會無限互傳；電腦等級低時偶爾還是會慢半拍。 */
function backRunnersNow() { return E.runners.filter(r => r.state === 'run' && !r.bat && r.dir < 0 && runnerTaggable(r) && r.from >= 1 && r.from <= 3); }
function runnerBackETA(r) { return Math.max(.05, Math.max(0, r.s - runnerBackThr()) * BASE_LEN / Math.max(3, r.spd * .97) + (r.accT < 0 ? -r.accT : 0)); }      // 折返跑者回到原壘還要幾秒（含轉身煞車）
function smartBackPlan(f, best0) {
  const bk = backRunnersNow(); if (!bk.length) return null;
  if (E.runners.some(r => r.state === 'run' && !bk.includes(r))) {      // 還有別人在往前跑（打者跑向一壘、雙盜壘等）
    // v1.6.67：以前一律交回原本的判斷（＝持球者直接追折返的人）。現在只有「持球者還殺得到前進的那位（餘裕 > 0.12 秒）」才交回；殺不到前進的人，就照聰明折返處理（傳給更近的野手／堵壘包）
    if (best0 === undefined || !best0 || (!bk.includes(best0.r) && best0.margin > .12)) return null;
  }
  const REACH = .7; let best = null;
  for (const r of bk) {
    const tR = runnerBackETA(r); if (tR < .3) continue;      // 幾乎已經回壘：來不及了
    const spF = fspeed(f) * 1.05, lag = (f.hold > 0 ? f.hold : 0) + .1;
    for (let t = .1; t <= tR - .04; t += .06) { const q = runnerFuture(r, t); if (Math.max(0, dist2(f.x, f.z, q.x, q.z) - REACH) / spF + lag <= t) { const c = { kind: 'self', r, g: f, margin: tR - t, sc: tR - t + .08 }; if (!best || c.sc > best.sc) best = c; break; } }      // ① 自己追（沒有傳球失誤風險，略加分）
    if ((PL.rdPass || 0) >= 4) continue;
    for (const g of Object.values(E.F)) {      // ②③ 傳給另一位野手（可能是離跑者近的人，也可能是守在原壘的人）
      if (!g || g === f || !g.pl || g.pl.out || g.chaser || g === PL.tossFrom) continue;
      const d = dist2(f.x, f.z, g.x, g.z); if (d > 42 * FIELD_K) continue;
      const tT = .2 + d / armSpeed(f.pl, d) + .12, spG = fspeed(g) * 1.05;
      for (let t = tT; t <= tR - .04; t += .06) { const q = runnerFuture(r, t); if (tT + Math.max(0, dist2(g.x, g.z, q.x, q.z) - REACH) / spG <= t) { const c = { kind: 'toss', r, g, margin: tR - t, sc: tR - t - .05 - (d > 30 * FIELD_K ? .1 : 0) }; if (!best || c.sc > best.sc) best = c; break; } }
    }
  }
  return best && best.margin >= 0 ? best : null;
}
function defToss(f, g, r) {      // 把球傳給更適合去追／堵跑者的隊友，他接到後會再判斷（追人、或繼續傳）
  const pl = PL; if (!pl || pl.state !== 'held' || pl.holder !== f) return;
  pl.rdPass = (pl.rdPass || 0) + 1; pl.tossFrom = f; g.tx = g.x; g.tz = g.z; g.hold = 0; g.wait = 0; g.chaser = false;
  const dd = dist2(f.x, f.z, g.x, g.z); pl.state = 'thrown'; f.hasBall = false; f.rig.anim = FMV.throwAnim(f, g.x, g.z, { feed: true }); faceRig(f.rig, g.x, g.z);
  pl.thr = { from: f, to: g, b: -1, t: 0, dur: dd / (armSpeed(f.pl, dd) * .95) + .04, x0: f.x, z0: f.z, x1: g.x, z1: g.z, wild: false, relay: false, ret: true, delay: .02, info: null, rd: true };
  pl.holder = null; pl.retCb = () => { pl.retCb = null; if (PL === pl && pl.state === 'held' && pl.holder === g && G.outs < 3) holderThink(g); };
  say(`${POS_FULL[f.pos]}${f.pl.name}看到<em>${r.pl.name}</em>折返，把球傳給${POS_FULL[g.pos]}${g.pl.name}去追殺！`, 1800);
}
function smartBack(f, best0) {      // 電腦持球者：折返跑者的聰明處理。回傳 true＝已有動作
  if (!PL || PL.state !== 'held' || PL.holder !== f || PL.tagChase || PL.done || PL.foul || G.outs >= 3) return false;
  if (!backRunnersNow().length) return false;
  const L = lvl(); if (Math.random() > .6 + .4 * (L.think || .75)) return false;      // 弱電腦偶爾還是會慢半拍
  const pl = smartBackPlan(f, best0); if (!pl) return false;
  const r = pl.r, cv = PL.cover && PL.cover[r.from % 4];
  if (cv && cv !== f && cv !== pl.g && !cv.chaser && !(cv.pl && cv.pl.out)) { const bs = baseSpot(r.from); cv.tx = bs.x + (bs.x > 0 ? -.4 : bs.x < 0 ? .4 : 0); cv.tz = bs.z + .4; cv.sp = fspeed(cv) * 1.2; cv.hold = 0; cv.wait = 0; }      // 原壘的守備員提早站到壘包前，堵住回壘路線
  if (pl.kind === 'self') { startTagChase(f, r); if (PL.tagChase) { PL.tagChase.rd = true; PL.tagChase.n = PL.rdPass || 0; PL.tagChase.pt = .25; } return true; }
  defToss(f, pl.g, r); return true;
}
function defenseReactRetreat(r) {      // 跑者剛按下「回壘」：守備方立刻反應（原壘的野手先衝向壘包、持球者馬上重新判斷）
  try {
    if (!PL || PL.done || !r || r.from < 1 || r.from > 3) return;
    const cv = PL.cover && PL.cover[r.from % 4], bs = baseSpot(r.from);
    if (cv && !cv.chaser && !(cv.pl && cv.pl.out) && PL.holder !== cv) { cv.tx = bs.x + (bs.x > 0 ? -.4 : bs.x < 0 ? .4 : 0); cv.tz = bs.z + .4; cv.sp = fspeed(cv) * 1.2; cv.hold = 0; cv.wait = 0; }
    PL.idleT = Math.max(PL.idleT || 0, .3);
  } catch (e) { }
}
function rundownTarget(f) {      // 夾殺：離壘的跑者（含「推進」又被球堵到的）既沒比球早回原壘、也沒比球早到下一壘，且就在持球者附近 → 回傳最近的那位
  if (!PL || PL.done || G.outs >= 3 || PL.tagChase || PL.state !== 'held' || PL.holder !== f) return null;
  let pick = null;
  for (const r of E.runners) {
    if (!runnerTaggable(r) || r.from < 1 || forcedNow(r) || r.bat && r.from < 1) continue;
    runnerXZ(r, _rp); const d = dist2(f.x, f.z, _rp.x, _rp.z); if (d > 15) continue;
    const aF = baseSpot(r.from), aT = baseSpot(r.to), dF = dist2(f.x, f.z, aF.x, aF.z), dT = dist2(f.x, f.z, aT.x, aT.z);
    const tBallBack = .3 + dF / armSpeed(f.pl, dF), tBallFwd = .3 + dT / armSpeed(f.pl, dT);
    const tBack = (r.dir < 0 ? r.s : r.s + .0) * BASE_LEN / r.spd, tFwd = (1 - r.s) * BASE_LEN / r.spd;
    const safeBack = tBack < tBallBack - .12, safeFwd = tFwd < tBallFwd - .12;      // 任何一個方向能比球早到壘＝安全，不用夾殺
    if (safeBack || safeFwd) continue;
    if (!pick || d < pick.d) pick = { r, d };
  }
  return pick ? pick.r : null;
}
function rundownToss(f, pin) {      // 夾殺時，追人的野手把球短傳給從另一端逼近的隊友
  const pl = PL; if (!pl || pl.state !== 'held' || pl.holder !== f) return;
  endTagChase(false); pl.rdPass = (pl.rdPass || 0) + 1; pin.tx = pin.x; pin.tz = pin.z; pin.hold = 0; pin.wait = 0;
  const dd = dist2(f.x, f.z, pin.x, pin.z); pl.state = 'thrown'; f.hasBall = false; f.rig.anim = FMV.throwAnim(f, pin.x, pin.z, { feed: true }); faceRig(f.rig, pin.x, pin.z);
  pl.thr = { from: f, to: pin, b: -1, t: 0, dur: dd / (armSpeed(f.pl, dd) * .9) + .04, x0: f.x, z0: f.z, x1: pin.x, z1: pin.z, wild: false, relay: false, ret: true, delay: .02, info: null, rd: true };
  pl.holder = null; pl.retCb = () => { pl.retCb = null; if (PL === pl && pl.state === 'held' && pl.holder === pin && G.outs < 3) holderThink(pin); };
  say(`${POS_FULL[f.pos]}${f.pl.name}把球傳給${POS_FULL[pin.pos]}${pin.pl.name}，繼續夾殺！`, 1800);
}
function aiPrefersTag(f, best, tg) {       // 電腦自行判斷：直接追人觸殺，還是傳球給壘包上的守備員
  const N = lvl().noise, thr = best.margin;
  if (best.tb === 4 && best.r !== tg.r && best.margin > -.4) return false;
  if (best.r === tg.r && thr > .35 && tg.dist > 3.5) return false;
  const score = tg.margin + (tg.dist < 6 ? (6 - tg.dist) * .04 : 0) + gauss() * .07 * N;
  return score > .1 && (thr < .25 || tg.dist < 5.5 || tg.margin > thr);
}
function startTagChase(f, r) {
  PL.tagChase = { f, r, t: 0 }; f.hold = 0; f.wait = 0; f.sp = fspeed(f) * 1.08; f.chaser = false; f.hasBall = true; f.selfTag = null; PL.selfTag = null;
  say(`${POS_FULL[f.pos]}${f.pl.name}拿著球直接追向 <em>${r.pl.name}</em>，要用身體觸殺！`);
}
function endTagChase(think) {
  const tc = PL && PL.tagChase; if (!tc) return; PL.tagChase = null; const f = tc.f; f.tx = f.x; f.tz = f.z;
  if (think) after(.12, () => { if (PL && PL.state === 'held' && PL.holder === f && G.outs < 3) holderThink(f); });
}
function updateTagChase(dt) {
  const tc = PL.tagChase; if (!tc) return; const f = tc.f; let r = tc.r; tc.t += dt;
  if (PL.holder !== f || !runnerTaggable(r) || G.outs >= 3 || tc.t > (tc.rd ? 12 : 7)) { endTagChase(true); return; }
  runnerXZ(r, _rp); let d = dist2(f.x, f.z, _rp.x, _rp.z);
  if (tc.rd) {      // 夾殺：隨時改追「離持球者最近」的跑者
    tc.rt = (tc.rt || 0) - dt;
    if (tc.rt <= 0) { tc.rt = .2; for (const o of E.runners) { if (o === r || !runnerTaggable(o) || o.from < 1 || o.isForce) continue; const p = runnerXZ(o, { x: 0, z: 0 }), dd = dist2(f.x, f.z, p.x, p.z); if (dd < d - 1.2) { tc.r = r = o; d = dd; runnerXZ(r, _rp); } } }
  }
  const tl = clamp(d / (fspeed(f) * 1.08), 0, 1.2), q = runnerFuture(r, tl * .9);
  f.tx = q.x; f.tz = q.z; f.sp = fspeed(f) * 1.08; f.hold = 0; f.wait = 0;
  if (tc.rd) {      // 另一端的補位野手往跑者逼近，形成夾擊；距離拉開時由他接球
    const a = baseSpot(r.from), b2 = baseSpot(r.to), far = dist2(f.x, f.z, a.x, a.z) > dist2(f.x, f.z, b2.x, b2.z) ? r.from : r.to, sp = baseSpot(far);
    if (!tc.pin || tc.pinBase !== far || tc.pin === f) { let pin = (PL.cover && PL.cover[far % 4]) || nearestCover(sp.x, sp.z, f); if (pin === f) pin = nearestCover(sp.x, sp.z, f); tc.pin = pin; tc.pinBase = far; }
    const pin = tc.pin;
    if (pin && pin !== f) {
      pin.tx = lerp(sp.x, _rp.x, .4); pin.tz = lerp(sp.z, _rp.z, .4); pin.sp = fspeed(pin) * 1.05; pin.hold = 0; pin.wait = 0; pin.chaser = false;
      tc.pt -= dt; const dP = dist2(pin.x, pin.z, _rp.x, _rp.z);
      if (tc.lastDir !== undefined && tc.lastDir !== r.dir) tc.pt = Math.min(tc.pt, 0); tc.lastDir = r.dir;      // v1.6.67：跑者反覆折返（轉身）時，立刻重新評估傳球，不再硬追
      if (tc.pt <= 0 && (PL.rdPass || 0) < 5 && d > 2.4 && dP < d - 1.5 && dist2(f.x, f.z, pin.x, pin.z) < 24) rundownToss(f, pin);      // v1.6.67：門檻放寬（原 d>4.6、dP<d-2.2、距離<22）：離隊友近一點就傳，不再只會一直追
    }
  }
}
function tagCheck() {                      // 持球野手身體碰到跑者（跑者不在壘包上）＝觸殺出局
  const f = PL.holder; if (!f || PL.pick || (PL.foul && !PL.foulOut) || G.outs >= 3) return;
  for (const r of E.runners) {
    if (!runnerTaggable(r)) continue; runnerXZ(r, _rp);
    if (dist2(f.x, f.z, _rp.x, _rp.z) < .85) {
      if (!r.bat) r.isForce = false; tagAnim(f, r, 'tag'); tagCall(f, r, 'tag');
      say(`${POS_FULL[f.pos]}${f.pl.name}直接用手套觸殺<em>${r.pl.name}</em>！`); toast('觸殺！', '#fff', '#e22');
      if (PL.tagChase && PL.tagChase.r === r) endTagChase(true); break;
    }
  }
  if (G.outs >= 3) return;
  for (const r of E.runners) {      // 球已在手：①被強迫進壘的跑者，持球者踩上壘包就封殺；②滑壘中的跑者（不在 runnerTaggable 內），手套碰到就觸殺
    if (r.state !== 'run' || r.ruledSafe || r.reviewed || r.dir <= 0 || r.pre > 0) continue;
    if (r.s >= runnerThr(r)) continue;
    const bs = baseSpot(r.to);
    if (forcedNow(r) && dist2(f.x, f.z, bs.x, bs.z) <= (f.manual ? TAG_BASE_R_MANUAL : TAG_BASE_R)) { tagAnim(f, r, r.to >= 4 ? 'tag' : 'force'); tagCall(f, r, r.to >= 4 ? 'tag' : 'force'); break; }      // 持球踩壘封殺（玩家手動操控的野手踩壘範圍稍大，方向鍵不用走得剛好）
    if (r.sliding && touchesRunner(f, r)) { tagAnim(f, r, 'tag'); tagCall(f, r, 'tag'); break; }
  }
}
function nearestCover(x, z, except) {      // 補位人選：排除正在追球的野手
  let b = null, bd = 1e9; for (const f of Object.values(E.F)) { if (f === except || f.chaser || (PL && PL.looseF === f)) continue; const d = dist2(f.x, f.z, x, z); if (d < bd) { bd = d; b = f; } }
  return b || nearestFielderTo(x, z, except);
}
function nearestFielderTo(x, z, except) { let b = null, bd = 1e9; for (const f of Object.values(E.F)) { if (f === except) continue; const d = dist2(f.x, f.z, x, z); if (d < bd) { bd = d; b = f; } } return b; }
function throwTo(f, recv, b, info, forceRelay) {
  const spot = b >= 0 ? baseSpot(b) : { x: recv.x, z: recv.z }, d = dist2(f.x, f.z, spot.x, spot.z);
  let to = recv, relay = !!forceRelay;
  if (!relay && d > 50 * FIELD_K && PL.cover && PL.cover.relay && b !== 0 && PL.cover.relay !== f && !PL.directThrow) { to = PL.cover.relay; relay = true; }
  const target = relay ? { x: to.x, z: to.z } : spot;
  // 遠距離傳球：外野手（或超遠距離）通常要落地彈跳一次才到接球者手上；肩力強的野手在合理距離內有機會像雷射一樣直接傳到位
  const tdist = dist2(f.x, f.z, target.x, target.z), arm0 = f.pl.arm || 60, isOF0 = f.pos === 'LF' || f.pos === 'CF' || f.pos === 'RF', hopD = (isOF0 ? 30 : 50) * FIELD_K;      // v1.5.12：v1.5.0 場地放大 1.5 倍時漏乘 FIELD_K，外野手傳超過約 27 m 就一律彈地／滾地（滾地期望時間比真實慢 40%）；彈地／雷射／滾地的距離門檻全部乘上 FIELD_K
  let hop = false, laser = false, roll = false;
  if (tdist > hopD && f.pos !== 'C' && f.pos !== 'P') {
    const laserMax = hopD + clamp((arm0 - 62) * 1.0, 0, 38) * FIELD_K;
    const pL = laserMax > hopD && tdist <= laserMax ? clamp((arm0 - 62) / 34, 0, 1) * clamp(1 - (tdist - hopD) / (laserMax - hopD), .15, 1) * .4 : 0;      // 雷射肩要夠強、距離不能太遠，而且機率不高
    if (Math.random() < pL) laser = true;
    else {
      hop = true;      // 遠距離回傳：多半要彈地才到；太遠或肩力弱的野手會彈兩下、再貼地滾一小段才到接球者手上
      const rollP = clamp((tdist - hopD - 25 * FIELD_K) / (50 * FIELD_K), 0, .85) * (1 + clamp((70 - arm0) / 60, -.3, .5));
      if (Math.random() < rollP) { roll = true; hop = false; }
    }
  }
  const wm = laser ? .5 : roll ? .95 : hop ? .8 : 1;
  const dpTry = !!PL && PL.outsMade === 1 && b === 1 && (f.pos === '2B' || f.pos === 'SS' || f.pos === '3B'), rushK = (dpTry ? 1.55 * (FMV.on && FMV.slideAt(2) ? 1.2 : 1) : 1) * (PL.plan && PL.plan.dive && PL.plan.f === f && !PL.plan.robHR && PL.outsMade === 0 ? 1.6 : 1);      // 轉傳雙殺很倉促、撲接後來不及站穩就傳：暴傳機率提高
  const wild = clamp(0.018 * (1 + (70 - (f.pl.arm || 60)) / 60) * (d > 45 * FIELD_K ? 1.5 : 1) + (f.pl.fld < 50 ? .01 : 0), .007, .08) * (1 + rainK() * 1.6) * moodVol(f.pl) * wm * rushK * chaosK(1 - G.half) > Math.random() && !PL.cleanThrow;      // 傳歪機率：傳球者肩力／守備、當下心情與低潮、當天運氣與場面氣氛(chaosK)、雨天暴雨，不是人人固定加成
  PL.state = 'thrown'; f.hasBall = false; f.rig.anim = FMV.throwAnim(f, target.x, target.z, { dp: dpTry, feed: (b === 2 || b === 3) && !!PL && PL.outsMade === 0 && !relay }); faceRig(f.rig, target.x, target.z);
  const ofk = isOF0 ? 1 - .05 * clamp((60 - tdist) / 40, 0, 1) : 1;      // 外野手近距離傳球出手較快（最多 5%）；遠距離的加速已由 armSpeed(pl,d) 的距離倍率負責，不再固定乘 .9
  // 情況修正：撲接後起身再傳（慢、出手多花 .1 秒）、邊跑邊傳（略慢）、雨天球濕（略慢）、轉傳雙殺倉促出手（略快、出手時間短）
  const dived = !!(PL.plan && PL.plan.dive && PL.plan.f === f && !PL.plan.robHR && PL.outsMade === 0);
  const sit = (dived ? .93 : 1) * ((f.v || 0) > 4 ? .96 : 1) * (1 - rainK() * .05) * (dpTry ? 1.03 : 1), rel = .05 + (dived ? .1 : 0) - (dpTry ? .02 : 0);
  const dur = (tdist / (armSpeed(f.pl, tdist) * sit) + rel) * ofk * (laser ? .94 : roll ? 1.3 + clamp((tdist - hopD) / (70 * FIELD_K), 0, .22) : hop ? 1.06 + clamp((tdist - hopD) / (55 * FIELD_K), 0, .2) : 1);      // 彈地／滾地的球比較慢，跑者多出更多時間
  if (dpTry && FMV.on && FMV.slideAt(2) && !PL._dpJump) { PL._dpJump = 1; say(`<em>${POS_FULL[f.pos]}${f.pl.name}踩壘後跳起閃過滑壘的跑者，轉身傳向一壘！</em>`, 2200); }
  if (roll && tdist > 45) say(`<em>${POS_FULL[f.pos]}${f.pl.name}距離太遠，球彈了兩下才滾向壘包…</em>`, 2500);
  if (laser && tdist > 40) { toast('雷射肩！', '#fff', '#0a9'); say(`<em>${POS_FULL[f.pos]}${f.pl.name}的雷射肩！</em>一傳到位！`, 2500); }
  PL.thr = { dp: dpTry, rushed: rushK > 1.5 && !dpTry, hop, roll, laser, wkind: (() => { const q = Math.random(); return q < .4 ? 'wide' : q < .75 ? 'over' : 'short'; })(), from: f, to, b, t: 0, dur, x0: f.x, z0: f.z, x1: target.x, z1: target.z, wild, relay, delay: f.pos === 'C' && PL.kind === 'steal' && G.exLag != null ? clamp(.20 + (b === 3 ? .14 : 0) + G.exLag * .5 - ((f.pl.arm || 60) - 60) * .0016 - ((f.pl.fld || 60) - 60) * .0008 - (G.stealAlert ? .02 : 0) - (G.lastPitchout ? .07 : 0) + gauss() * .065, .08, .60) : f.pos === 'C' ? clamp((.2 - (f.pl.arm || 60) * .0016 - (f.pl.fld || 60) * .0006 - (G.stealWatch || 0) * .05 - (G.stealAlert ? .03 : 0) - (G.lastPitchout ? .07 : 0)) * (PL.kind === 'steal' ? .6 : 1), .02, .14) : .06, info };
  if (!relay && to !== f) { const dR = dist2(to.x, to.z, spot.x, spot.z); if (dR > 1.8) { to.tx = spot.x; to.tz = spot.z; to.sp = fspeed(to) * 1.1; PL.thr.delay += clamp(dR / (fspeed(to) * 1.1) + .1 - dur, 0, .55); } }   // 壘上沒人：先等補位的野手跑到壘包再傳
  { const th = PL.thr, L = Math.hypot(th.x1 - th.x0, th.z1 - th.z0) || 1, ux = (th.x1 - th.x0) / L, uz = (th.z1 - th.z0) / L; th.vx = ux * L / dur; th.vz = uz * L / dur; th.y1 = 1.25;      // v1.19.0：球飛向接球者「身前的手套」，不是飛進身體中心
    if (wild) { const sd = Math.random() < .5 ? -1 : 1; if (th.wkind === 'over') { th.y1 = 2.7 + Math.random() * 1.1; th.x1 += -uz * sd * Math.random() * .9; th.z1 += ux * sd * Math.random() * .9; } else if (th.wkind === 'short') { th.hop = true; th.roll = false; th.y1 = .35; th.x1 += -uz * sd * (.7 + Math.random() * .6); th.z1 += ux * sd * (.7 + Math.random() * .6); } else { const o = 1.5 + Math.random() * 1.3; th.x1 += -uz * sd * o; th.z1 += ux * sd * o; } }      // 傳歪：一出手方向就是偏的（以前球先飛到手上才瞬間跑到別處）
    else if (L > 2) { const k = Math.min(.5, L * .2); th.x1 -= ux * k; th.z1 -= uz * k; } }
  PL.holder = null; flowOnThrow(PL.thr);
}
const thrArc = T => GRAV * T * T / 8;      // 拋物線頂點高度（出手與落點等高時）＝g·T²／8
function throwBallAt(th, u, out) {      // 傳球在 0～1 進度的位置：出手高度 1.8 m，弧高由飛行時間決定；彈地球落地後依恢復係數彈起
  const x = lerp(th.x0, th.x1, u), z = lerp(th.z0, th.z1, u), y0 = 1.8, y1 = th.y1 == null ? 1.25 : th.y1, T = th.dur; let y; const par = (a, b, q, h) => lerp(a, b, q) + 4 * h * q * (1 - q);
  if (th.hop) { const c = .66; if (u < c) y = par(y0, BALL_R, u / c, thrArc(T * c)); else { const q = (u - c) / (1 - c); y = par(BALL_R, y1, q, Math.max(.06, thrArc(T * (1 - c)))); } }
  else if (th.roll) { if (u < .46) y = par(y0, BALL_R, u / .46, thrArc(T * .46)); else if (u < .70) y = par(BALL_R, BALL_R, (u - .46) / .24, thrArc(T * .24)); else if (u < .82) y = par(BALL_R, BALL_R, (u - .70) / .12, thrArc(T * .12)); else y = lerp(BALL_R, .32, clamp((u - .94) / .06, 0, 1)); }
  else y = par(y0, y1, u, thrArc(T)); out.x = x; out.y = Math.max(BALL_R, y); out.z = z; return out;
}
const TAG_BASE_R_MANUAL = 1.25;      // 玩家手動操控的持球野手：離壘包中心這麼近就算踩到壘（電腦野手仍是 TAG_BASE_R）
const TAG_BASE_R = .95;      // 守備員距壘包中心在此範圍內才算「站在壘包上」（公尺）
function touchesRunner(f, r) { runnerXZ(r, _rp); return dist2(f.x, f.z, _rp.x, _rp.z) <= (r.sliding ? 1.25 : .95); }      // 手套碰得到跑者（滑壘中的跑者較貼地，範圍稍大＝掃壘觸殺）
function onThrowArrive(th) {
  const to = th.to, f = to;
  if (th.wild) { // errant throw : rolls loose
    PL.err = true; G.errs[1 - G.half]++;
    const k = th.wkind || 'wide'; if (!th.dp && !th.rushed) say(`<em>${POS_FULL[th.from.pos]}${th.from.pl.name}傳球${k === 'over' ? '傳過頭了' : k === 'short' ? '傳得太低、彈在壘前' : '傳偏了'}！</em>球滾向一旁，守備員得再去撿。`);
    { const keep = k === 'short' ? .45 : .8, sd = gauss() * (k === 'short' ? .5 : .05), c = Math.cos(sd), q = Math.sin(sd); PL.loose = LOOSE.make(ballMesh.position, { x: (th.vx * c - th.vz * q) * keep, y: k === 'short' ? 1.5 + Math.random() * 1.5 : -GRAV * th.dur * .45, z: (th.vx * q + th.vz * c) * keep }, .28); }      // 球沿著原本的傳球方向繼續飛、落地、彈跳、滾動
    PL.state = 'loose'; flowOnError(th.from, 'throw');
    if (th.dp) say(`<em>想轉成雙殺，但${POS_FULL[th.from.pos]}${th.from.pl.name}的轉傳偏離目標！</em>雙殺泡湯了！`); else if (th.rushed) say(`<em>${POS_FULL[th.from.pos]}${th.from.pl.name}撲接後來不及站穩，倉促傳球偏掉了！</em>`);
    { const nb = LOOSE.who(PL.loose) || to; PL.looseF = nb; nb.sp = fspeed(nb) * 1.05; } PL.thr = null; return;
  }
  if (!th.relay && !th.ret && dist2(to.x, to.z, th.x1, th.z1) > 2.6) {      // 接球的人不在壘包上＝空壘，球落地滾動，沒有任何人出局
    PL.thr = null; PL.loose = LOOSE.make(ballMesh.position, { x: (th.vx || 0) * .9, y: -GRAV * th.dur * .45, z: (th.vz || 0) * .9 }, .15); PL.state = 'loose'; { const nb = LOOSE.who(PL.loose) || to; PL.looseF = nb; nb.sp = fspeed(nb) * 1.05; } say('壘包上沒有人補位，球傳進空壘！'); return;
  }
  if (!th.relay && !th.ret && !PL.cleanThrow && E.runners.some(r => r.state === 'run')) {      // 接傳球偶爾會漏接／掉球（守備差、雨天、彈地球更容易）
    const rc = (f.pl.cat == null ? (f.pl.fld || 55) : f.pl.cat) * .6 + (f.pl.fld || 55) * .4;
    if (Math.random() < clamp((.009 + (65 - rc) * .0004 + rainK() * .03 + (th.hop ? .012 : 0) + (th.roll ? .012 : 0)) * chaosK(1 - G.half), .006, .08) * moodVol(f.pl) * (th.laser ? 1.3 : 1) * (th.dp ? 1.5 : 1)) { PL.thr = null; dropBall(f, false); if (!th.dp) say(`<em>${POS_FULL[f.pos]}${f.pl.name}沒接好，球掉到身旁！</em>`); if (th.dp) say(`<em>${POS_FULL[f.pos]}${f.pl.name}接傳球時掉了球！</em>雙殺落空！`); return; }
  }
  PL.thr = null; PL.state = 'held'; PL.holder = f; f.hasBall = true; f.gotT = G.rclk || 0; if (!(f.rig.anim && f.rig.anim._th === th)) f.rig.anim = FMV.on ? FMV.receiveAnim(f, th) : { name: 'catch', t: 0, dur: .3, opt: {} };      // v1.2.16：一壘伸展接球／踩壘轉傳接球
  if (th.ret) { flowSfx('mitt', .7); after(.2, () => { if (PL && PL.retCb) PL.retCb(); }); return; }
  if (!th.relay) {
    // tag check at base th.b
    const b4 = th.b === 0 ? 4 : th.b;
    const bsp = baseSpot(b4), onBase = dist2(f.x, f.z, bsp.x, bsp.z) <= TAG_BASE_R;      // 守備員是否「親自站在壘包上」
    for (const r of E.runners.slice()) {
      if (r.state !== 'run' || r.ruledSafe) continue;
      if (r.dir > 0 && r.to === b4) {
        if (r.s < runnerThr(r)) {
          if (forcedNow(r) && onBase) { tagAnim(f, r, th.b === 0 ? 'tag' : 'force'); tagCall(f, r, th.b === 0 ? 'tag' : 'force'); }      // 被強迫進壘：守備員踩著壘包、球先到＝封殺
          else if (touchesRunner(f, r)) { tagAnim(f, r, 'tag'); tagCall(f, r, 'tag'); }      // 其他情況：球到了但人不在壘包上／沒被強迫，必須用手套碰到跑者才算觸殺
        }
      }
      else if (r.dir < 0 && r.from === b4 % 4) { if (touchesRunner(f, r)) { tagAnim(f, r, 'tag'); tagCall(f, r, 'tag'); } }      // 折返回原壘的跑者：同樣要碰到人
    }
    safeCheck(f, b4);
    f.waitT = .0;
  }
  after(.05, () => { if (PL && !PL.done && PL.state === 'held' && PL.holder === f) { if (G.outs >= 3) return; holderThink(f); } });
}
