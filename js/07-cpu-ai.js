/* ===== 07-cpu-ai.js ｜ 電腦大腦：守備站位／配球／打擊／盜壘／牽制／換人 =====
   載入順序 7/14；與其他 js/*.js 共用全域作用域（不是 module），順序見 FILE_MAP.md ===== */
'use strict';
/* =====================================================================
   Part 5: CPU brain  (pitch calling / batting / baserunning / defence / bench)
   ===================================================================== */
const LVL = [      // ctl=控球散佈倍率(越小越準)、wild=暴投倍率、lvAdj=電腦球種等級加減、brk=球威(變化幅度)倍率、spd=球速修正、hit=電腦打者揮棒誤差倍率(越小越會打)
  { name: '弱', noise: 2.0, temp: .9, think: .55, steal: 1.0, sr: .3, srT: .8, hnr: 0, shift: false, learn: 0, mid: 1.3, plain: 1.3, ctl: .62, wild: .3, lvAdj: -1.8, brk: .78, spd: -.035, hit: 1.4 },
  { name: '普通', noise: 1.1, temp: .5, think: .75, steal: .85, sr: .5, srT: .55, hnr: .55, shift: true, learn: .5, mid: .5, plain: .35, ctl: .74, wild: .45, strk: .55, lvAdj: -.4, brk: .93, spd: -.01, hit: 1.05 },
  { name: '強', noise: .7, temp: .28, think: .92, steal: .75, sr: .68, srT: .38, hnr: .85, shift: true, learn: 1, mid: 0, plain: 0, ctl: 1, wild: 1, lvAdj: .6, brk: 1.06, spd: .01, hit: .9 },
  { name: '宗師', noise: .24, temp: .07, think: 1.0, steal: .6, sr: .82, srT: .25, hnr: 1, shift: true, learn: 2.0, mid: 0, plain: 0, ctl: .9, wild: 1, lvAdj: 1.6, brk: 1.2, spd: .025, hit: .75 }
];
const lvl = () => LVL[G.lv];
function phi(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
function pStrikeAt(tx, ty, sg) {
  const px = phi((ZW + .08 - tx) / sg) - phi((-ZW - .08 - tx) / sg), py = phi((ZC + ZH + .08 - ty) / sg) - phi((ZC - ZH - .08 - ty) / sg);
  return px * py;
}
function outsideDist(x, y) { return Math.max(Math.abs(x) - ZW, Math.abs(y - ZC) - ZH); }
function bhist(b) { return G.batHist[b.name + b.num] || (G.batHist[b.name + b.num] = { sw: 0, chase: 0, balls: 0, whiff: {}, hard: {}, seen: 0, take: 0, strikes: 0, lowChase: 0, highChase: 0 }); }
function strengthOf(b) { return b.con * .5 + b.pow * .45 + b.eye * .1; }
const heat = b => ((b && b.st && b.st.ab >= 2 && b.st.h / b.st.ab >= .66) ? 5 : 0) + (moodOf(b) - 55) * .08;      // 手感：本場連續安打、心情好的打者，電腦投手會更小心（反之心情差的較不被重視）
function runDiff(side) { return G.score[side] - G.score[1 - side]; }
function lateGame() { return G.inning >= G.innings - 1; }

/* -------- defensive positioning -------- */
function computeShift() {
  G.shift = {}; G.tacGap = 0; const L = lvl(); if (!L.shift) { try { runnerHoldShift(false); } catch (e) { } applyHumanTactics(); return; }
  const b = curBatter(), runners = G.on, outs = G.outs, def = 1 - G.half, diff = runDiff(def);
  const hand = E.bat ? E.bat.hand : b.hand === 'L' ? 'L' : 'R';
  const pullSign = hand === 'R' ? -1 : 1;
  const pull = clamp((b.pow - b.con * .6) / 60, -.3, 1.0);
  const sh = (p, x, z) => { const o = G.shift[p] || { x: 0, z: 0 }; o.x += x * FIELD_K; o.z += z * FIELD_K; G.shift[p] = o; };      // v1.5.0：站位位移量 ×場地倍率
  // outfield depth
  const d = b.pow >= 75 ? -7 : b.pow >= 60 ? -2 : b.pow < 45 ? 6 : 3;
  for (const p of ['LF', 'CF', 'RF']) sh(p, pullSign * 5 * pull, d);
  { const w = G.wx; if (G.wxOn && w && !w.dome && !w.off) { const c = Math.cos(w.dir * Math.PI / 180), k = clamp((w.spd || 0) / 6, 0, 1); for (const p of ['LF', 'CF', 'RF']) sh(p, 0, -c * 3.5 * k); } }      // 順風外野手後退、逆風前進
  // infield pull shift
  const ix = pullSign * 2.6 * pull * (b.pow > 70 ? 1.2 : 1);
  for (const p of ['1B', '2B', 'SS', '3B']) sh(p, ix, 0);
  // runner on third, <2 out, tight late game : infield in
  let infIn = false;
  if (runners[2] && outs < 2 && (lateGame() ? diff <= 1 : diff <= 0)) { infIn = true; for (const p of ['1B', '2B', 'SS', '3B']) sh(p, p === '1B' || p === '3B' ? 0 : 0, 6.5); sh('P', 0, 0); for (const p of ['LF', 'CF', 'RF']) sh(p, 0, 4); }
  // double play depth : runner on first with <2 outs
  else if (runners[0] && outs < 2) { sh('SS', 2.4, 1.8); sh('2B', -2.4, 1.8); }
  // late and close with runner : corners guard the line
  if (lateGame() && diff >= 0 && diff <= 2 && outs < 2) { sh('1B', 2.4, 0); sh('3B', -2.4, 0); for (const p of ['LF', 'RF']) sh(p, p === 'LF' ? -4 : 4, 6); }
  // bunt expectation
  if (aiExpectBunt()) { sh('1B', 1.5, 6); sh('3B', -1.5, 6); sh('P', 0, 1.3); }
  // runner on second, 2 outs : outfield in a bit
  if (runners[1] && outs === 2) for (const p of ['LF', 'CF', 'RF']) sh(p, 0, 4);
  try { runnerHoldShift(infIn); } catch (e) { }      // 壘上有人：壘包手貼壘、中線內野手靠近二壘防盜壘
  applyHumanTactics();
}
/* -------- 壘上有人的守備站位（防盜壘／牽制）：一壘手貼壘守住跑者、負責盜壘補位的中線內野手靠近二壘、三壘有人時三壘手貼線 -------- */
function stealCoverPos() {      // 盜壘時負責接二壘傳球的中線內野手：拉打側的人留守原位、另一人補位 → 右打者由二壘手接、左打者由游擊手接（想改回舊規則只改這一行）
  const rhb = E.bat ? E.bat.side > 0 : (curBatter() && curBatter().hand !== 'L'); return rhb ? '2B' : 'SS';
}
function holdSpot(p, x, z) { const d = DEFAULT_POS[p]; G.shift[p] = { x: x - d.x, z: z - d.z }; }
function runnerHoldShift(infIn) {
  const on = G.on || [], b1 = on[0], b2 = on[1], b3 = on[2]; if (!(b1 || b2 || b3)) return;
  const bunt = aiExpectBunt(), outs = G.outs, cov = stealCoverPos(), oth = cov === 'SS' ? '2B' : 'SS', sg = p => p === 'SS' ? -1 : 1;
  const B1 = BASES[1], B3 = BASES[3];
  if (b1 && !bunt) holdSpot('1B', B1.x - .8, B1.z - .3);      // 一壘有人：一壘手腳貼壘包、面向投手（隨時接牽制；短打警戒時改成趨前）
  if (!infIn) {      // v1.5.3：壘上有人時，防守壘包的人直接站在壘包旁 1～2 公尺（以前離壘包 4～10 公尺，等於讓人盜壘）
    const B2 = BASES[2], bz = B2.z + 1.3, gx = sg(cov) * 1.7;
    if (b1 && !b2) { holdSpot(cov, gx, bz); holdSpot(oth, sg(oth) * 4.3, B2.z + (outs < 2 ? 3.8 : 4.6)); }      // 補位者貼二壘、另一人守雙殺位置但也很近
    else if (b1 && b2) { holdSpot('SS', -1.8, bz); holdSpot('2B', 3.8, B2.z + 3.6); }
    else if (b2) { holdSpot('SS', -1.8, bz); holdSpot('2B', 3.8, B2.z + 3.8); }
    if ((b2 || b3) && !bunt) holdSpot('3B', B3.x + .95, B3.z - .7);      // 二／三壘有人：三壘手貼線守壘（防三壘盜壘、牽制）
  }
}
function tightenOnRunners(dt) {      // 跑者離壘變大／有意盜壘時，補位的內野手再往壘包靠近一步（約 3 公尺）
  if (G.mode !== 'play' || G.over || PL || !(G.phase === 'pre' || G.phase === 'windup')) return;
  G.tightT = (G.tightT || 0) - dt; if (G.tightT > 0) return; G.tightT = .25;
  const hot = i => { const r = G.on[i]; return !!r && r.state === 'on' && !G.on[i + 1] && ((r.lead || 0) > 2.2 * LEAD_K || r.tellRead || stealIntent(r)); };
  const go = (f, x, z) => { if (!f || f.cover || f.hasBall || f.chaser || (f.pl && f.pl.out)) return; if (Math.hypot(f.tx - x, f.tz - z) < .15) return; f.tx = x; f.tz = z; f.sp = Math.max(f.sp || 0, 5.5 * FIELD_KV); f.wait = 0; };
  if (hot(0)) go(E.F[stealCoverPos()], (stealCoverPos() === 'SS' ? -1.3 : 1.3), BASES[2].z + 1.0);
  if (hot(1)) { go(E.F.SS, -1.4, BASES[2].z + 1.0); go(E.F['3B'], BASES[3].x + .8, BASES[3].z - .6); }
}
const TAC_INF = {
  in:   { name: '前進守備', desc: '內野手大幅趨前，擋住三壘跑者回本壘；兩側空檔變大、較容易被穿出安打' },
  dp:   { name: '雙殺布陣', desc: '二壘手、游擊手往二壘壘包靠攏，一壘有人時更容易發動雙殺' },
  bunt: { name: '警戒短打', desc: '一、三壘手與投手提前趨前，隨時處理短打滾地球' }
};
const TAC_OF = {
  deep: { name: '長打警戒', desc: '外野手集體後退，防全壘打與深遠二壘安打；淺飛球較容易落地' },
  pull: { name: '拉打警戒', desc: '外野整體往打者的拉打方向偏移（右打者往左外野、左打者往右外野）' },
  push: { name: '推打警戒', desc: '外野整體往打者的推打方向偏移（右打者往右外野、左打者往左外野）' }
};
function applyHumanTactics() {            // 玩家守備時選擇的戰術站位：覆蓋電腦自動站位（只調整站位，不直接決定結果）
  const T = G.tac; G.tacGap = 0; if (!T || G.human < 0 || G.human !== 1 - G.half || !G.shift) return;
  const b = curBatter(); if (!b) return; const hand = E.bat ? E.bat.hand : b.hand === 'L' ? 'L' : 'R', ps = hand === 'R' ? -1 : 1;
  const set = (p, x, z) => { G.shift[p] = { x: x * FIELD_K, z: z * FIELD_K }; };
  if (T.inf) {
    for (const p of ['1B', '2B', 'SS', '3B']) delete G.shift[p];
    if (T.inf === 'in') { set('1B', 0, 6.5); set('3B', 0, 6.5); set('2B', 0, 8); set('SS', 0, 8); G.tacGap = .8; }
    else if (T.inf === 'dp') { set('SS', 3.6, -2.2); set('2B', -3.6, -2.2); }
    else if (T.inf === 'bunt') { delete G.shift.P; set('1B', 1.5, 7); set('3B', -1.5, 7); set('P', 0, 1.6); set('2B', 2.2, 1); set('SS', 1.5, 0); }
  }
  if (T.of) {
    for (const p of ['LF', 'CF', 'RF']) delete G.shift[p];
    if (T.of === 'deep') { set('LF', -3, -9); set('CF', 0, -10); set('RF', 3, -9); }
    else if (T.of === 'pull') { const k = ps * 10; set('LF', k, -2); set('CF', k * .9, -1); set('RF', k * 1.2, -1); }
    else if (T.of === 'push') { const k = -ps * 9; set('LF', k, -2); set('CF', k * .9, -1); set('RF', k * 1.2, -1); }
  }
}
function aiExpectBunt() {
  const b = curBatter(), r = G.on; if (G.outs >= 2) return false;
  if (!(r[0] || r[1])) return false; if (r[2] && !r[1] && !r[0]) return false;
  const off = G.half, diff = runDiff(off);
  const weak = b.isPitcherBat || strengthOf(b) < 52; if (lateGame() && diff <= 0 && diff >= -1 && strengthOf(b) < 68) return true;
  return weak && diff >= -2 && diff <= 1;
}

/* -------- pitch selection -------- */
function pitcherModelKey() { const p = curPitcher(); return p.name + p.num; }
function updatePitcherModel(pt, batter) {
  const k = pitcherModelKey(); const m = G.pmodel[k] || (G.pmodel[k] = { all: {}, bycount: {}, loc: {} });
  { const ky = G.strikes === 2 ? 't' : 'n', e = m.loc[ky]; pt.exp = e && e.n >= 3 ? { x: e.x, y: e.y } : null; if (!e) m.loc[ky] = { x: pt.fx, y: pt.fy, n: 1 }; else { e.n++; e.x += (pt.fx - e.x) * .25; e.y += (pt.fy - e.y) * .25; } }      // 打者記住投手慣用的落點（先取預期、再更新，避免偷看這一球）
  m.all[pt.id] = (m.all[pt.id] || 0) + 1; const ck = G.balls + '-' + G.strikes; (m.bycount[ck] || (m.bycount[ck] = {}))[pt.id] = ((m.bycount[ck][pt.id]) || 0) + 1;
}
function aiPickPitch(p, b) {
  const L = lvl(), side = E.bat.side, inside = -side;
  if (G.intWalk) { return { id: 'ST', x: -inside * 1.95, y: ZC + .1, ibb: true }; }
  const bh = bhist(b), bal = G.balls, str = G.strikes;
  const first1 = G.on[0] || G.on[1] || G.on[2];
  const dangerous = strengthOf(b) + heat(b) > 76, open1 = !G.on[0];
  const careful = (dangerous && open1 && G.outs < 2 && (G.on[1] || G.on[2]) && lateGame()) || (dangerous && open1 && G.on[1] && G.on[2] && G.outs < 2);
  const last = G.lastPitch;
  const xs = [-1.05, -.75, -.4, 0, .4, .75, 1.05], ys = [ZC - 1.05, ZC - .62, ZC - .25, ZC + .05, ZC + .35, ZC + .7, ZC + 1.0];
  const items = [], scores = [];
  for (const pi of p.pitches) {
    const spec = PITCHES[pi.id], sg = ctlSigma(p, pi.id, pi.lv);
    const bxv = spec.bx * pi.lv / 7 * (p.hand === 'R' ? 1 : -1);
    const away = bxv * side > .15 ? 1 : (bxv * side < -.15 ? -1 : 0);              // moves away from the batter ?
    const kmh = p.kmh * (p.ultra && FAST_T[pi.id] ? 1 : spec.sp);
    for (const tx of xs) for (const ty of ys) {
      const pS = pStrikeAt(tx, ty, sg), od = outsideDist(tx, ty), near = Math.exp(-Math.max(0, od) / .42);
      const rate = batterZoneRating(b, tx, ty);
      const cen = clamp(1 - Math.hypot(tx / ZW, (ty - ZC) / ZH) / 1.2, 0, 1);
      let sc = 0;
      const gB = L.temp >= .28 ? 1 : .45;      // 頂級電腦（選球幾乎固定取最高分）的好球加成減半，避免好球率過高
      const need = (str < 2 ? (L.strk || 0) : 0) + (bal === 3 ? 3.2 : (bal === 2 && str < 2 ? 1.3 : str === 2 ? -.15 : bal > str ? .8 + .1 * gB : (bal === 0 && str === 0) ? .45 + .35 * gB : .45 + .2 * gB));      // 開球與落後球數時更積極搶好球，不再一開始就用壞球試探
      const cpk = (bal >= str && str < 2) ? (gB === 1 ? .65 : .9) : 1;      // 沒領先時減少「避開紅中」的程度（原本太怕被打，造成壞球率偏高）
      sc += need * pS;
      if (rate >= -1) sc += pS * (-.45 * rate);
      sc -= pS * cen * (.6 * cpk + (bh.hard[pi.id] || 0) * .1);
      if (L.mid) sc += pS * cen * L.mid * (bal === 3 ? .6 : 1);                      // 簡單／普通：偏愛好球帶中央（紅中）
      const chase = (1 - pS) * near * (1.15 - b.eye * .007) * (str === 2 ? 1.5 : str === 1 ? .6 : bal === 3 ? -2 : .1) * (1 - Math.min(.8, (L.mid || 0) * .6));
      sc += chase * (od > 0 ? 1 : 0.2);
      if (od > .55) sc -= .9 * (1 - pS);                      // far-off pitches are useless
      if (L.learn > 0 && bh.hl) for (const q of bh.hl) { const dd = Math.hypot(q.x - tx, q.y - ty); if (dd < .4) sc -= (.4 - dd) * 1.1 * L.learn * pS; }
      if (str === 2 && L.learn > 0) sc += (Math.hypot(spec.bx, spec.by) * BRK_REF * pi.lv / 7) * (1 - pS) * near * .55 * L.learn;      // 兩好球：用變化最大的球種配合好球帶邊緣決勝
      sc += pi.lv / 7 * .6 + (pi.id === 'ST' ? (kmh - 140) * .012 : 0);
      if (L.plain) { if (pi.id === 'ST') sc += L.plain * .9; else sc -= L.plain * (.35 + pi.lv / 7 * .45); }      // 簡單／普通：多投沒有變化的直球
      if (last) { sc += Math.min(30, Math.abs(kmh - last.kmh)) / 30 * .5; if (last.id === pi.id) sc -= .15 + (G.seq.length > 1 && G.seq[G.seq.length - 2] === pi.id ? .45 : 0); if (last.id === pi.id && Math.abs(last.fx - tx) < .3 && Math.abs(last.fy - ty) < .3) sc -= .45; }
      if (L.learn > 0 && bh.whiff[pi.id]) sc += Math.min(.8, bh.whiff[pi.id] * .35) * L.learn;
      if (L.learn > 0) { if (bh.lowChase > 1 && ty < ZC - .5 && od > 0) sc += .4 * L.learn; if (bh.highChase > 1 && ty > ZC + .5 && od > 0) sc += .4 * L.learn; if (bh.chase / Math.max(1, bh.balls) > .5 && od > 0 && od < .5) sc += .3 * L.learn; }
      if (away > 0 && ty < ZC + .2) { sc += .25 * Math.max(0, tx * -inside) * .5; }
      if (away < 0) { sc += (tx * inside > .2 && tx * inside < .9 ? .22 : 0); }
      if (p.hand !== (E.bat.hand) && away > 0) sc += .12;
      // situation
      if (G.on[0] && G.outs < 2 && ty < ZC - .15 && (['SK', 'FK', 'CH', 'SH', 'CU'].includes(pi.id) || spec.gb)) sc += .5 * pS;
      if (G.on[2] && G.outs < 2 && sg > .3 && ty < ZC - .8 && (['FK', 'CU'].includes(pi.id) || spec.dirt)) sc -= .9;
      if ((G.on[0] || G.on[1] || G.on[2]) && ty < ZC - .95 && sg > .26) sc -= .5 * (sg - .2) * 3;
      if (G.on[2] && str === 2 && pi.id === 'ST' && ty > ZC + .3) sc += .45;
      if (aiExpectBunt() && ty > ZC + .3 && pi.id === 'ST') sc += .9 * pS;
      if (careful) { sc -= pS * cen * 1.2; sc += (1 - pS) * near * .9; if (bal === 3) sc += pS * .6; }
      if (b.isPitcherBat) { sc += pS * .6; }
      if (p.fatigue > 55) sc -= cen * pS * .3;
      items.push({ id: pi.id, x: tx, y: ty }); scores.push(sc);
    }
  }
  const c = softmaxPick(items, scores, L.temp);
  return { id: c.id, x: c.x + gauss() * .03, y: c.y + gauss() * .03 };
}

/* -------- batting -------- */
function guessPitch(b) {
  const L = lvl(); if (L.learn === 0) return null;
  const p = curPitcher(), m = G.pmodel[pitcherModelKey()]; const ck = G.balls + '-' + G.strikes;
  const w = {}; let tot = 0;
  for (const pi of p.pitches) { let v = (pi.id === 'ST' ? 2.0 : 1.0) * (1 - Math.min(.7, L.learn * 0)); if (m) { v += (m.all[pi.id] || 0) * .4 + (m.bycount[ck] ? (m.bycount[ck][pi.id] || 0) * 1.1 : 0); } w[pi.id] = v; tot += v; }
  if (G.lastPitch && G.seq.length) { const lp = G.lastPitch.id; if (lp !== 'ST' && w.ST) w.ST *= 1.25; if (lp === 'ST' && Math.random() < .5) for (const k in w) if (k !== 'ST') w[k] *= 1.15; }
  let best = null, bv = -1; for (const k in w) { const v = w[k] * (.85 + Math.random() * .3 / Math.max(.3, L.learn)); if (v > bv) { bv = v; best = k; } }
  return best;
}
function aiBatPlan(pt, b) {
  const L = lvl(), bh = bhist(b), bal = G.balls, str = G.strikes;
  const eyeS = clamp(1.45 - b.eye * .008, .5, 1.3), N = L.noise * (.8 + .2 * moodVol(b));
  const guess = guessPitch(b), match = guess === pt.id;
  const hit = !!G.hitAndRun;
  // perceived location
  const pn = (.05 + (100 - b.eye) * .0034) * N * (match ? .6 : (guess ? 1.15 : 1)) * (1 + (pt.id === 'ST' ? 0 : pt.lv * .045));
  const px = pt.fx + gauss() * pn, py = pt.fy + gauss() * pn;
  const od = outsideDist(px, py);
  const sit = G.on, out = G.outs;
  // intentional walk / take signs
  if (G.intWalk) return { swing: false };
  // bunt ?
  if (G.callBunt) {
    const noise = (.26 - b.bunt * .0018) * N * .8;
    return { swing: true, bunt: true, tc: pt.T - .01 + gauss() * .02 * N, cx: pt.fx + gauss() * noise, cy: pt.fy + gauss() * noise, power: false, take: od > .25 && !(G.squeeze === 'suicide' && od < .5) };
  }
  let p;
  if (od < -.2) p = .6; else if (od < 0) p = .46; else if (od < .15) p = .38; else if (od < .35) p = .14; else p = .04;
  if (od > 0) p *= eyeS * (str === 2 ? 2.2 : 1);
  if (str === 2) { p = od < .05 ? .97 : p; if (od > 0 && od < .42) p = Math.max(p, .72 - b.eye * .003); }
  const z = batterZoneRating(b, px, py); if (z >= 1 && od < 0) p += .08 * z; if (z <= -1 && od < 0) p -= .1 * -z;
  if (bal === 3 && str === 0) p = (od < -.35 && strengthOf(b) > 66 && L.learn > 0 ? .35 : od < -.1 ? .08 : .0);
  else if (bal >= 2 && str < 2 && od < 0) p += .07;
  // 每個打席隨機決定「打擊心態」：積極／正常／耐心（受選手積極度、打擊強度、選球與 AI 難度影響），不再固定前兩球不揮
  if (!G.seq.length || !G._apr || G._aprKey !== b.name + b.num) { const ag = ((b.agg || 50) - 50) * .006, st = (strengthOf(b) - 60) * .003, ey = (b.eye - 60) * .0025; G._aprKey = b.name + b.num; G._apr = clamp(gauss() * (.2 + .08 * L.noise) + ag + st - ey - (L.learn > 1 ? .04 : 0), -.55, .7); }
  { const ap = G._apr, early = str < 2 && bal < 3;
    if (early && od < .12) { p *= 1 + ap * (str === 0 && bal === 0 ? 1.0 : .7); }
    if (early && od < -.05) { const fl = (.14 + Math.max(0, ap + .25) * .38) * (L.learn === 0 ? 1.15 : L.learn >= 2 ? .85 : 1); p = Math.max(p, fl * (str === 0 && bal === 0 ? 1 : .9)); }     // 好球帶內至少有一定揮棒機率，弱／強打者機率不同
    if (early && od > .12 && od < .4 && Math.random() < .05 * L.noise * (1 + Math.max(0, ap))) p = Math.max(p, .5);                                         // 偶爾被壞球誘出（追球）
    if (od < -.1 && str < 2 && Math.random() < .06 * (1 + L.noise * .5)) p *= .35;                                                                         // 偶爾好球也放著看
  }
  if (bal === 3 && str === 2) p = od < .12 ? .98 : .0;
  if (match && od < 0) p += .1;
  { const pp0 = curPitcher(); if (L.learn > 0 && od > -.1) { const wildish = clamp((pp0.fatigue || 0) * .003 + (100 - pp0.ctl) * .004 - .1, 0, .3); p *= 1 - wildish * (b.eye / 100) * L.learn * (str === 2 ? .3 : 1); } }      // 投手控球差／疲勞時，選球好的打者更有耐心
  if (hit) { p = od < .4 ? .93 : .1; }
  if (G.runnerGo && G.runnerGo.length && !hit) { p = od < -.1 ? Math.max(p, .5) : p * .5; }
  // pitcher low fatigue etc.
  if (Math.random() > clamp(p, 0, .99)) return { swing: false };
  // swing details
  const lastP = G.lastPitch; let foolV = 0, foolL = 0, foolBias = 0;      // 前後兩球的速差、位置落差，以及邊角球，都會讓電腦打者更難掌握
  if (lastP && lastP.kmh) { const dv = Math.abs(pt.kmh - lastP.kmh); foolV = clamp((dv - 8) / 30, 0, 1); foolBias = (pt.kmh < lastP.kmh ? -1 : .6) * foolV * .028; const ld = Math.hypot(pt.fx - lastP.fx, pt.fy - lastP.fy); foolL = clamp((ld - .6) / 1.2, 0, 1); }
  const edgeK = clamp(Math.hypot(px / ZW, (py - ZC) / ZH) - .7, 0, .7), eyeR = clamp(1.15 - b.eye * .006, .6, 1);
  const foolK = 1 + clamp((foolV * .3 + foolL * .18 + edgeK * .35) * eyeR, 0, .55), foolT = 1 + foolV * .7 * eyeR;
  const sg0 = ((.1 + (100 - b.con) * .0034) * N * (match ? .7 : (guess ? 1.1 : 1)) * (1 + (pt.id === 'ST' ? 0 : pt.lv * .05))) + .09 + Math.max(0, pt.kmh - 125) * .0016;
  const sg = sg0 * foolK * (L.hit || 1);      // 難度越低電腦打者揮棒越不準
  const R0 = batterR(b, pt, false);
  let power = false;
  const midMiddle = od < -.3 && Math.hypot(px / ZW, (py - ZC) / ZH) < .75;
  if (str < 2 && L.learn > 0 && b.pow > 62 && (midMiddle || (bal > str && od < -.15)) && Math.random() < clamp((b.pow - 50) / 60 + (bal > str ? .25 : 0), 0, .8)) power = true;
  if (str === 2 || b.isPitcherBat) power = false;
  const sgf = (str === 2 && L.learn > 0 && b.con > 55) ? .9 : 1;                 // 兩好球縮短揮棒、專注碰球
  let cx = px + gauss() * sg * sgf, cy = py + gauss() * sg * sgf;
  if (L.learn > 0 && pt.exp) { const w = .22 * L.learn * (1 + (b.eye - 50) * .006), dx0 = pt.exp.x - cx, dy0 = pt.exp.y - cy; if (Math.hypot(dx0, dy0) < .6) { cx += dx0 * w * .5; cy += dy0 * w * .5; } }
  // situational intent
  const shift = clamp(R0 * (power ? .70 : 1), .2, .8);
  if (L.learn > 0.5) {
    if (sit[2] && out < 2 && !sit[0]) cy -= shift * .35;                 // need a fly ball
    else if (sit[0] && out < 2 && !sit[1]) cy += shift * .22;            // avoid DP (hit it in the air)
    else if (sit[0] && out < 2) cy -= shift * .15;
  }
  let tc = pt.T - .012 + foolBias * eyeR + gauss() * foolT * (.011 + (100 - b.eye) * .00035) * N * (match ? .65 : (guess ? 1.0 : .9)) * (1 - Math.min(.25, G.seq.length * .06 * L.learn));      // 看過幾球後，時機掌握越來越準
  if (guess && !match) tc += (guess === 'ST' ? 1 : -1) * (pt.id === 'ST' ? 0 : .03) * (guess === 'ST' && pt.id !== 'ST' ? -1 : 1) * -.6 * N;
  if (L.learn > .5) {                                                    // spray intent
    const s = E.bat.side;
    if (sit[1] && !sit[2] && out < 2) tc += .018 * s * -1 * -1 * 0 + (s > 0 ? .018 : .018);       // go the other way
    else if (b.pow > 68 && bal >= str && od < -.1 && !power) tc -= .012;
  }
  return { swing: true, tc, cx, cy, power, bunt: false, take: false };
}
function aiBuntCall() {
  const b = curBatter(), r = G.on; if (!aiExpectBunt()) return false;
  const L = lvl(); if (L.learn === 0) return Math.random() < .25;
  let pS = b.isPitcherBat ? .92 : lateGame() ? .75 : .5;
  if (G.strikes === 2) return false; if (G.balls === 3) return false;
  pS *= [.85, .85, 1, 1.08][G.lv] || 1;                                      // 越強的電腦越懂得該在什麼時候犧牲
  if (humanDefTac('bunt')) pS *= L.learn >= 2 ? .3 : .55; else if (humanDefTac('in')) pS *= L.learn >= 2 ? .7 : .85;      // 玩家擺出警戒短打／前進守備：聰明的電腦會放棄硬bunt
  // infield playing in/fast defence -> less bunt
  return Math.random() < pS;
}

const humanDefTac = k => (vsOn() || (G.human >= 0 && G.human === 1 - G.half)) && !!(G.tac && G.tac.inf === k);
function aiSqueezeCall() {                    // 擠壓短打（強迫取分）：三壘有人、不到兩出局、比數接近時，電腦依難度與打者短打能力決定要不要賭一分
  const L = lvl(), b = curBatter(), r = G.on[2]; G.squeeze = null;
  if (L.learn === 0 || !r || r.state !== 'on' || G.outs >= 2 || G.intWalk) return false;
  if (G.strikes === 2 || G.balls === 3) return false;
  const diff = runDiff(G.half), late = lateGame(), sk = b.bunt || 55;
  if (!(late ? diff >= -2 && diff <= 1 : diff >= -1 && diff <= 0)) return false;
  if (!b.isPitcherBat && strengthOf(b) > 74 && sk < 75) return false;      // 強打者直接讓他打
  let p = (.05 + (sk - 50) * .003 + (late ? .07 : 0) + (diff === 0 ? .04 : 0) + (G.outs === 0 ? .03 : 0) + (b.isPitcherBat ? .18 : 0) + (r.pl.spd - 55) * .0012) * ([0, .5, 1, 1.4][G.lv] || 0);
  if (humanDefTac('bunt')) p *= .35; else if (humanDefTac('in')) p *= .7;
  if (Math.random() >= clamp(p, 0, .4)) return false;
  const suicide = r.pl.spd >= 55 && sk >= 60 && Math.random() < .35 + G.lv * .15;      // 自殺式：投手一出手三壘跑者就起跑；安全式：先看球再決定
  G.callBunt = true; G.sneak = suicide; G.squeeze = suicide ? 'suicide' : 'safety'; if (suicide) G.runnerGo = [2];
  return true;
}
function aiSneakBunt() {                      // 奇襲短打：腳程快、短打技術好的打者，在守備沒防備時偷襲
  const L = lvl(), b = curBatter(); if (L.learn === 0 || G.intWalk || b.isPitcherBat) return false;
  if (G.strikes === 2 || G.balls === 3 || G.on[2] || aiExpectBunt() || strengthOf(b) > 76) return false;
  const p = clamp((b.spd - 62) * .0034 + (b.bunt - 55) * .0016, 0, .1) * (G.on[0] || G.on[1] ? .6 : 1) * (G.outs === 2 ? .5 : 1) * ([0, 1, 1.25, 1.5][G.lv] || 1) * (humanDefTac('bunt') ? .4 : 1);
  return Math.random() < p;
}
/* -------- offensive calls : steals / hit&run -------- */
function aiOffenseCall() {
  G.callBunt = false; G.hitAndRun = false; G.runnerGo = []; G.squeeze = null; const L = lvl(); const off = G.half;
  const b = curBatter(), r = G.on, out = G.outs, diff = runDiff(off);
  if (aiSqueezeCall()) return;
  if (aiBuntCall()) { G.callBunt = true; G.sneak = false; return; }
  if (aiSneakBunt()) { G.callBunt = true; G.sneak = true; return; }
  const p = curPitcher(), c = E.F.C.pl;
  const tPitch = flightT(p.kmh * .9) + flightLag(p.kmh * .9) + .85 * .7 * 1.02;                // 起跑（抬腿）後：剩餘投球動作＋球飛行時間
  const tCatch = tPitch + .22 + (c.fld < 55 ? .05 : 0);
  let sendIdx = -1;
  // evaluate steal of 2B / 3B only (home steal : rare)
  for (const i of [1, 0]) {
    const run = r[i]; if (!run || run.state !== 'on') continue; if (r[i + 1]) continue;
    if (i === 1 && r[2]) continue; const to = baseSpot(i + 2);
    const from = baseSpot(i + 1);
    const lead = Math.max(.9, (run.leadMax || 2.2) * (1 - (run.wary || 0) * .3)); const runT = (BASE_LEN - lead) / (run.spd * stealSpdK(run)) + (1 - stealStartK(run)) * .42 * stealRamp(run) + .2;      // 與 05 實際跑動同一套公式（含盜壘速度倍率與起步加速）
    const dist = dist2(0, 1.6, to.x, to.z), throwT = tCatch + dist / armSpeed(c, dist);
    const margin = throwT - runT - stealThreat(run) * .0 - (defenseThreat().r === run ? .0 : 0) + (defenseThreat().t > 1.2 ? -.06 : 0);
    const agg = run.pl.agg || 50; let need = L.steal * 0 + (L.steal - .68) * 1.2 + .15 - (agg - 50) * .0035 - (G.lv >= 2 ? .03 : 0) + (run.wary || 0) * .22 + .1;      // 被牽制過：跑者更保守（立即起跑有被牽制的風險，再加一點保守）
    if (out === 2) need -= .02; if (diff >= 3 || diff <= -4) need += .3; if (out === 0 && i === 0) need += .05;
    if (G.strikes === 2 && out === 2) need -= .02;
    if (strengthOf(b) + heat(b) > 78 && i === 0 && out < 2) need += .12;
    need -= clamp((moodOf(run.pl) - 55) * .0012, -.04, .04) + clamp((p.shaky || 0) * .008, 0, .05);      // 跑者自信（心情好）、投手不穩（連續被打）時，跑者更敢跑
    if (lateGame() && Math.abs(diff) <= 1) need -= .03;
    if (margin > need && run.pl.spd >= 52 && L.learn > 0 && G.lv >= 1) {
      if (Math.random() < clamp((.28 + (margin - need) * 1.3) * (.7 + agg / 100 * .6), 0, .9) * (1 - clamp((run.wary || 0) * .6, 0, .75))) { sendIdx = i; }
    }
  }
  if (sendIdx < 0 && L.hnr > 0 && r[0] && r[0].state === 'on' && !r[1] && out < 2 && G.strikes < 2 && b.con >= 58 && r[0].pl.spd >= 45) {      // 打帶跑：一壘有人、打者擅長擊球時，電腦也會喊出打帶跑（難度愈高愈常用）
    let ph = L.hnr * (.06 + (b.con - 58) * .004 + (G.balls > G.strikes ? .06 : 0)) * (strengthOf(b) > 80 ? .45 : 1) * ((diff >= 3 || diff <= -3) ? .5 : 1) * (r[2] ? .5 : 1);
    if (humanDefTac('in')) ph *= .8; if (Math.random() < ph) { G.runnerGo = [0]; G.hitAndRun = true; return; }
  }
  if (sendIdx >= 0) {
    G.runnerGo = (sendIdx === 1 && G.on[0] && G.on[0].state === 'on' && !G.on[2] && G.on[0].pl.spd >= 55 && G.lv >= 2 && Math.random() < .3) ? [1, 0] : [sendIdx];      // 偶爾雙盜壘
    if (G.on[sendIdx + 1 - 1] && b.con > 66 && !G.on[sendIdx + 1] && G.strikes < 2 && Math.random() < .25) G.hitAndRun = true;
  }
}
/* -------- 盜壘：威脅判斷（捕手/投手預判）＋跑者加速曲線 -------- */
function readRunners() {                   // 電腦守備方每球讀取跑者：離壘明顯拉大（或有意盜壘）→ 提高警戒
  let any = false; const readP = clamp(.55 + G.lv * .12, .5, .95);
  for (const i of [0, 1, 2]) { const r = G.on[i]; if (!r) continue; r.tellRead = false; if (i === 2 || r.state !== 'on' || G.on[i + 1]) continue;
    const base = Math.max(.9, (r.leadMax || 2.2) * (1 - (r.wary || 0) * .3));
    if (((r.lead || 0) > base * 1.1 + .2 || stealIntent(r)) && Math.random() < readP) { r.tellRead = true; any = true; } }
  G.stealAlert = any; return any;
}
function stealThreat(r) {                  // 0~2.2：跑速快、盜壘企圖心高、大幅離壘、本場已嘗試盜壘 → 威脅高
  const pl = r.pl, lead = (r.leadMax || 2.2) * (1 - (r.wary || 0) * .3);
  return clamp((r.tellRead ? .8 : 0) + (pl.spd - 50) * .028 + ((pl.agg || 50) - 50) * .011 + (lead - 2.2) * .25 + (r.stealTry || 0) * .3 - .25 - (r.wary || 0) * .25, 0, 2.2);
}
function defenseThreat() {                 // 目前防守方最該提防的跑者
  let m = 0, who = null; for (const i of [0, 1]) { const r = G.on[i]; if (!r || r.state !== 'on' || G.on[i + 1]) continue; const t = stealThreat(r); if (t > m) { m = t; who = r; } } return { t: m, r: who };
}
function stealIdxs() {      // 目前「盜壘指示」會跑的壘上跑者（0＝一壘、1＝二壘、2＝三壘盜本壘）；前方有人沒動的會跑到壘前等
  if (!G.stealReq) return [];
  const ok = i => !!G.on[i] && G.on[i].state === 'on'; let want;
  if (G.stealSet && G.stealSet.length) want = G.stealSet; else if (G.stealSel != null) want = [G.stealSel]; else { const f = [2, 1, 0].find(ok); want = f == null ? [] : [f]; }
  return [2, 1, 0].filter(i => want.includes(i) && ok(i));
}
function stealBlocked(r) {      // 盜壘中：下一個壘包被「沒有推進」的跑者佔著（或是正在折返回該壘的跑者）→ 前面過不去
  const b = r.to; if (b < 1 || b > 3) return false;
  const o = G.on[b - 1]; if (o && o !== r && o.state === 'on') return true;
  return E.runners.some(q => q !== r && q.state === 'run' && q.dir < 0 && q.from === b);
}
/* v2.2.0 盜壘速度重新平衡（壘間 30 m）：全速 跑速 55＝8.3、75＝8.7、90＝9.0 m/s（職棒快腿約 9 m/s；原本跑速 90 會到 11 m/s，捕手怎麼傳都來不及，跑速 55 則幾乎必死）。
   起跑到全速：慢腿約 1.1 秒、快腿約 .8 秒。看準投手抬腿才跑：盜二壘 跑速 55 約三成、75 約六成、90 約八成成功；起跑快慢每次略有不同（r.jmp）。 */
const stealRamp = r => clamp(1.02 - (r.pl.spd - 55) * .005, .78, 1.3);
const stealStartK = r => clamp(.52 + (r.pl.spd - 55) * .002, .44, .62);
const STEAL_V = s => 8.3 + (s - 55) * .020;      // 盜壘全速（公尺／秒）
const stealSpdK = r => STEAL_V(r.pl.spd || 55) / ((5.6 + (r.pl.spd || 55) * .036) * MOVEK * RUN_SLOW) * (r.jmp || 1);
function startSteal(idxs, pre0) {
  for (const i of idxs) {
    const r = G.on[i]; if (!r || r.state !== 'on') continue; const nb = r.from + 1;
    if (nb < 4 && G.on[nb - 1] && !r.earlyGo) continue;
    r.state = 'run'; r.goal = nb; r.to = nb; r.dir = 1; r.s = (r.lead || 0) / BASE_LEN; r.pre = pre0 != null ? pre0 : clamp(.3 - (r.pl.spd - 50) * .0008 - ((r.pl.agg || 50) - 50) * .0004 + Math.abs(gauss()) * .04, .16, .5); r.accT = 0; r.jmp = clamp((i === 1 ? 1.065 : 1) + gauss() * .026, .94, 1.09); r.bkWatch = null; r.bkDone = false; r.stealTry = (r.stealTry || 0) + 1; r.stealer = true; r.stealRun = true; r.squeeze = (G.squeeze === 'suicide' && i === 2); G.on[i] = null; r.isForce = false;
  }
}

/* -------- 立即盜壘（按下盜壘＝跑者當場盡全力起跑；投手還沒抬腿前可隨時牽制刺殺跑者） -------- */
function stealWindowOpen() { return G.mode === 'play' && !G.over && (G.phase === 'pre' || (G.phase === 'windup' && !G.legUp)); }
function pickWindowOpen() { return G.mode === 'play' && !G.over && (G.phase === 'pre' || G.phase === 'windup'); }      // 投手牽制／傳球：只要球還在投手手上（含抬腿後、出手前）都能做
function launchEarlySteal(idxs) {      // 點跑者＝該跑者先大步離壘（約0.4秒，這時投手可牽制），接著馬上起跑；下一壘沒人推進就跑到壘前等
  if (!stealWindowOpen() || !idxs || !idxs.length) return false;
  const L = lvl(), go = [];
  for (const i of idxs) {
    const r = G.on[i]; if (!r || r.state !== 'on' || r.stepGo || i > 2) continue;
    r.stepGo = true; r.stepT = .42; r.earlyGo = true; r.decided = false; r.watchT = 0; r.waiting = false;
    r.reactT = Math.max(.1, L.srT * (.5 + Math.random() * .4) * (1 + (curPitcher().fatigue || 0) * .004)); go.push(i);      // v1.1.104：投手／捕手看到跑者大步離壘的反應再快一點（原本 .75～1.35 倍，現在 .5～.9 倍）
  }
  if (!go.length) return false;
  G.stealReq = false; G.stealSel = null; G.stealSet = null; G.earlyRun = true;
  try { coverSteal(go.filter(i => i < 2)); } catch (e) { }
  if (minePitches() && G.human >= 0) { say('<em>跑者大步離壘、準備盜壘！</em>投手還沒抬腿前，按 <em>E</em> 可以牽制刺殺'); toast('跑者要盜壘！按 E 牽制', '#fff', '#d9961c'); }
  else { say('<em>跑者大步離壘，盜壘！</em>'); toast('盜壘！', '#ffe9a0', '#c60'); }
  return true;
}
function humanSteal(i) { if (mineBats() && G.human >= 0) vsAct('STEAL', [i]); }
function updateStealWatch(dt) {
  if (G.mode !== 'play' || G.over) return;
  try { tightenOnRunners(dt); } catch (e) { }
  if (G.earlyAt >= 0) { if (!stealWindowOpen()) G.earlyAt = -1; else { G.earlyAt -= dt; if (G.earlyAt < 0) { G.earlyAt = -1; const ix = (G.earlyIdx || []).filter(i => G.on[i] && G.on[i].state === 'on'); launchEarlySteal(ix); } } }
  if (engBats() && G.human >= 0 && G.stealReq && G.offCall !== 'hitrun' && !G.callBunt && stealWindowOpen()) { const ix = stealIdxs(); if (ix.length) launchEarlySteal(ix); else G.stealReq = false; }
  for (const r of G.on.slice()) if (r && r.stepGo) { r.stepT -= dt; if (r.stepT <= 0) { r.stepGo = false; const i = G.on.indexOf(r); if (r.state === 'on' && i >= 0) startSteal([i], .05 + Math.random() * .05); } }      // 大步離壘完 → 馬上盡全力起跑
  try { watchRetreat(dt); } catch (e) { console.error(e); }
  if (!G.earlyRun) return;
  if (!E.runners.some(r => r.earlyGo && (r.state === 'run' || r.stepGo))) { if (G.phase !== 'pickoff') G.earlyRun = false; return; }
  const homeOnly = engPitches() && !G.intWalk; if (homeOnly && (vsOn() || !E.runners.some(r => r.earlyGo && !r.bat && r.state === 'run' && r.to === 4))) return;      // v1.19.0：盜本壘時，玩家投手也會自動反應（來不及叫玩家按鍵）
  if (!stealWindowOpen() || G.cpuBusy || G.rosinBusy) return;      // 電腦投手才自動判斷；玩家投手自己按 E
  const L = lvl();
  for (const r of E.runners) {
    if (!r.earlyGo || r.decided || r.bat || !(r.stepGo || (r.state === 'run' && r.dir > 0))) continue;
    const home = r.state === 'run' && r.to === 4; if (homeOnly && !home) continue;
    r.watchT += dt; if (r.watchT < r.reactT) continue; r.decided = true;      // 反應時間：難度愈高、投手愈有精神，愈快發現跑者大步離壘／起跑
    const stepping = !!r.stepGo, i = stepping ? G.on.indexOf(r) : r.from - 1;
    let p = L.sr * (1 + pickAbility(Math.max(0, i)) * 1.3) * (1 - (r.wary || 0) * .3);
    p = Math.min(.97, p * 1.45 + .2);      // v1.1.104：偷跑被發現後出手牽制／傳球的機率拉高（不再傻傻讓人盜壘）
    if (!stepping) { p *= r.s < .3 ? 1 : r.s < .5 ? .75 : .4; }
    if (home) p = clamp(.72 + pickAbility(2) * .5 + L.sr * .15, .72, .96);      // 盜本壘就在投手正前方，幾乎都看得到
    if (Math.random() < p) { if (stepping) { if (i >= 0) { if (commitStealThrough(i)) return; r.stepGo = false; r.earlyGo = false; doPickoff(i); return; } } else { if (stealPickoff(r)) return; } }      // v1.5.2：玩家已按盜壘的跑者不會被牽制動作自動叫回壘（見 commitStealThrough）
    G.stealAlert = true; if (G.phase === 'pre') G.pitchDelay = Math.min(G.pitchDelay, G.preT + .04 + Math.random() * .1);      // 不牽制：改成快速投球，讓捕手趕快傳球
  }
}
/* ===== v1.5.2 玩家盜壘：按下盜壘＝跑者往前跑，被牽制也「不會自動回壘」，只有按【退回】才會折返 =====
   以前：玩家按盜壘後跑者先大步離壘（約 0.4 秒），這時電腦投手若牽制（doPickoff），會把盜壘取消、跑者自動撲回原壘，玩家沒按退回也被叫回。
   現在：玩家進攻、跑者已按盜壘（stepGo／earlyGo）時，牽制動作改成「跑者立刻起跑，投手轉身傳向他要去的壘包」（沿用 stealPickoff）：
     · 不按退回 → 繼續往前跑，球比人先到壘包就被觸殺、人比球早到就盜壘成功（結果看球速與跑速，不再由機率骰決定）。
     · 按【退回】（或 Q）→ 跑者煞車折返；球傳到前壘時若已折返且沒過半，安全回原壘；球改傳原壘則進入夾殺流程（stealPickoff／leg2 原有邏輯）。
   只套用在「玩家（或連線對手）操控的進攻方」；電腦跑者、玩家投手去牽制電腦跑者的舊流程不變。 */
function humanStealCommit(r) { return !!r && r.state === 'on' && !r.bat && (r.stepGo || r.earlyGo) && engBats() && G.human >= 0; }
function commitStealThrough(i) {
  const r = G.on[i]; if (!humanStealCommit(r) || G.phase === 'pickoff' || !pickWindowOpen()) return false;
  r.stepGo = false; r.earlyGo = true; r.decided = true; r.watchT = 0; r.waiting = false;
  startSteal([i], .05);      // 立刻起跑（跳過剩下的大步離壘時間）
  if (r.state !== 'run') { r.earlyGo = false; return false; }      // 沒辦法起跑（不該發生）→ 回到舊流程
  G.earlyRun = true;
  if (!stealPickoff(r)) { G.stealAlert = true; if (G.phase === 'pre') G.pitchDelay = Math.min(G.pitchDelay, G.preT + .04 + Math.random() * .1); }      // 傳不出去（例如沒人接球）→ 當作沒牽制，改快速投球
  return true;
}
function pickFielderAt(b) {      // 壘包 b（1~3；4＝本壘）上接球的野手
  return b === 1 ? E.F['1B'] : b === 2 ? E.F[stealCoverPos()] : b === 3 ? E.F['3B'] : b === 4 ? E.F.C : null;
}
const BASE_ZH = ['本', '一', '二', '三', '本'];
function stealPickoff(r) {      // 投手對「盜壘中的跑者」牽制：跑者往前衝＝傳向他要去的壘包；跑者已經煞車折返＝傳回他的原壘；球傳出去後跑者若改變方向，野手會再把球傳向另一端（夾殺）
  const P = E.F.P, back0 = !!(r && r.dir < 0), tb = r ? (back0 ? r.from : r.to) : 0, tgt = pickFielderAt(tb);
  if (!P || !tgt || tb < 1 || r.state !== 'run' || r.bat || G.phase === 'pickoff' || !pickWindowOpen()) return false;
  { const bs0 = baseSpot(tb); if (dist2(tgt.x, tgt.z, bs0.x, bs0.z) > (tb === 4 ? 5.5 : 3.2)) return false; }      // v1.5.3：壘包上沒有人就不傳（投手不會把球丟進空壘），改由捕手正常處理
  if (G.phase === 'windup') PT = null;      // 還沒抬腿：取消這次投球
  pitcherToMound(); G.phase = 'pickoff'; G.pickCount++; G.earlyRun = true;
  const pp = curPitcher(); pp.pkLoad = (pp.pkLoad || 0) + .6; pp.fatigue = calcFatigue(pp);
  const tok = G.pkTok = (G.pkTok || 0) + 1, alive = () => tok === G.pkTok && !G.over && G.mode === 'play';
  const cvOf = b => { const bs = baseSpot(b); if (b === 4) return { x: -.65, z: -.35 };      // 本壘：捕手跨到三壘側的本壘前緣接球，正對跑者
    return { x: bs.x + (bs.x > 0 ? -.5 : bs.x < 0 ? .5 : 0), z: bs.z + (b === 2 ? 1.2 : .6) }; };
  const cv = cvOf(tb), hd = pp.hand === 'L' ? -1 : 1;
  const wild = Math.random() < clamp(.035 - pickAbility(r.from - 1) * .05, .008, .08);
  r.decided = true; faceRig(P.rig, cv.x, cv.z); faceRig(tgt.rig, P.x, P.z); P.rig.anim = FMV.pickoffThrow(P, hd, tb - 1);
  tgt.tx = cv.x; tgt.tz = cv.z; tgt.sp = fspeed(tgt) * 1.6; tgt.wait = 0; tgt.hold = 0; tgt.v = Math.max(tgt.v || 0, 4); tgt.pkRush = true;
  if (back0) say(`<em>${pp.name}</em>看到<em>${r.pl.name}</em>折返，立刻回身傳回${BASE_ZH[tb]}壘！`);
  else say(tb === 4 ? `<em>${r.pl.name}</em>衝向本壘！<em>${pp.name}</em>立刻退板、快傳給捕手！` : `<em>${pp.name}</em>發現<em>${r.pl.name}</em>起跑，轉身傳向${BASE_ZH[tb]}壘！`);
  toast(tb === 4 ? '盜本壘！' : '牽制！', '#fff', tb === 4 ? '#e8452a' : '#2a7ae8'); if (tb === 4) { const F3 = E.F['3B'], b3 = baseSpot(3); if (F3) { F3.tx = b3.x; F3.tz = b3.z - .3; F3.sp = fspeed(F3) * 1.1; F3.wait = 0; } tgt.rig.anim = null; }
  const inFlight = q => q.state === 'run' && !q.waiting && q.s < 1 && (q.earlyGo || q.stealer);
  let relayDone = false;
  const second = f1 => {      // v1.5.3：雙盜壘／多名跑者同時起跑：第一球處理完，接球野手立刻把球傳向另一名跑者要去的壘包，不是站著發呆
    const q = E.runners.find(x => x !== r && !x.bat && inFlight(x)); if (!q || relayDone) return false;
    const bq = q.dir < 0 ? q.from : q.to, t2 = pickFielderAt(bq); if (!t2 || t2 === f1 || bq < 1 || bq > 4) return false;
    relayDone = true; const cv2 = cvOf(bq), bs2 = baseSpot(bq);
    faceRig(f1.rig, cv2.x, cv2.z); faceRig(t2.rig, f1.x, f1.z); f1.rig.anim = { name: 'throw', t: 0, dur: .3, opt: { hand: 1 } };
    t2.tx = cv2.x; t2.tz = cv2.z; t2.sp = fspeed(t2) * 1.2; t2.wait = 0; t2.hold = 0;
    say(`<em>${f1.pl.name}</em>立刻把球傳向${BASE_ZH[bq]}壘，要擋下另一名跑者！`, 1800);
    after(.12, () => {
      if (!alive()) return; flowSfx('pick', .4);
      ballTween({ x: f1.x, y: 1.6, z: f1.z }, gl(f1, cv2), clamp(throwDur(f1, cv2), .3, .8), .4, () => {
        if (!alive()) return; flowSfx('mitt'); t2.rig.anim = { name: 'catch', t: 0, dur: .3, opt: {} };
        waitTag(bq, t2, q, () => {
          if (!alive()) return; tagAnim(t2, q, 'tag');
          if (q.state === 'run' && !(q.dir > 0 ? q.to === bq : q.from === bq % 4)) { leg2(t2, 1, q); return; }
          const near = dist2(t2.x, t2.z, bs2.x, bs2.z) <= 1.9 || touchesRunner(t2, q);
          if (near && q.state === 'run' && ((q.dir > 0 && q.to === bq && q.s < runnerThr(q) - .026) || (q.dir < 0 && q.from === bq % 4 && q.s > runnerBackThr()))) { tagCall(t2, q, 'tag'); if (q.state === 'out') toast('阻殺成功！', '#fff', '#f55'); }
          after(.9, finish);
        });
      });
    });
    return true;
  };
  const finish = () => {
    if (!alive()) return;
    if (!relayDone && E.runners.some(q => q !== r && !q.bat && inFlight(q))) { if (second(tgt)) return; }
    if (E.runners.some(q => inFlight(q) && !q.bat)) { after(.12, finish); return; }
    G.earlyRun = false; if (G.outs >= 3) { endHalf(); return; } cleanupRunners(); prePitch();
  };
  const gl = (from, to) => { const dx = from.x - to.x, dz = from.z - to.z, l = Math.hypot(dx, dz) || 1; return { x: to.x + dx / l * .5, y: 1.2, z: to.z + dz / l * .5 }; };      // 球落在接球者「身前的手套」
  const waitTag = (b, f, q, cb) => {      // v1.19.0：球先到＝守在壘前等跑者滑進來才觸殺；以前跑者還在十幾公尺外就直接宣判出局
    let n = 0; const loop = () => {
      if (!alive()) return; const fx = f.x, fz = f.z, tx = f.rig.root.rotation.y; GLV.hold(f, { x: fx + Math.sin(tx) * .42, y: b === 4 ? .8 : .65, z: fz + Math.cos(tx) * .42 });
      if (q.state !== 'run' || ++n > 200) { cb(); return; } runnerXZ(q, _rp); faceRig(f.rig, _rp.x, _rp.z); const toB = q.dir > 0 ? q.to === b : q.from === b % 4; if (!toB) { cb(); return; }
      if (dist2(f.x, f.z, _rp.x, _rp.z) < 1.35 || (q.dir > 0 ? q.s >= runnerThr(q) - .05 : q.s <= runnerBackThr() + .05)) { cb(); return; }
      if (n === 1 && q.dir > 0 && !q._rv && !(engBats() && G.human >= 0) && (runnerThr(q) - q.s) * BASE_LEN / q.spd > .7 && Math.random() < .5) { q._rv = 1; q.dir = -1; q.goal = q.from; q.ret = true; q.accT = stealRamp(q); if (q.sliding) { q.sliding = false; q.rig.anim = null; } say(`<em>${q.pl.name}</em>發現球已經先到，急忙煞車折返！`, 1800); }      // 電腦跑者看到球已先到：有一半機會折返，變成夾殺
      { const bs = baseSpot(b), dx = _rp.x - bs.x, dz = _rp.z - bs.z, d = Math.hypot(dx, dz) || 1, go = q.dir > 0 ? clamp(d - 1.6, 0, 3.2) : 0; f.tx = bs.x + dx / d * Math.max(.5, go); f.tz = bs.z + dz / d * Math.max(.5, go); f.sp = 4.2; f.wait = 0; f.hold = 0; f.pkRush = false; }      // 拿著球沿壘線往前迎上去
      after(.033, loop);
    }; loop();
  };
  const caught = (b, f, rr) => {      // 球到了壘包 b、野手 f 手上：這一刻跑者在哪裡？
    rr = rr || r; if (rr.state !== 'run') return 'gone';
    if (rr.state === 'run' && !(rr.dir > 0 ? rr.to === b : rr.from === b % 4)) return 'other';      // 跑者已轉向另一端（含未過半就折返）→ 一律回傳刺殺
    { const bs1 = baseSpot(b); if (dist2(f.x, f.z, bs1.x, bs1.z) > 1.9 && !touchesRunner(f, rr) && dist2(f.x, f.z, runnerXZ(rr, _rp).x, _rp.z) > 1.6) return 'empty'; }      // v1.5.3：接球的人不在壘包旁、也碰不到跑者 → 不能判出局
    if (rr.dir > 0) return rr.s < runnerThr(rr) - .026 ? 'tag' : 'safe';
    return rr.s > runnerBackThr() ? 'tag' : 'safe';
  };
  const leg2 = (f1, pass, x = r) => {      // 夾殺：持球野手把球傳向跑者現在要去的那一端
    if (!alive()) return;
    if (x.state !== 'run') { after(.7, finish); return; }
    const b2 = x.dir < 0 ? x.from : x.to, t2 = pickFielderAt(b2);
    if (!t2 || t2 === f1 || pass >= 6) { if (x.state === 'run') { say(`${x.pl.name}在壘間來回，終於安全回到壘上！`); } after(.7, finish); return; }
    const cv2 = cvOf(b2);
    faceRig(f1.rig, cv2.x, cv2.z); faceRig(t2.rig, f1.x, f1.z); f1.rig.anim = { name: 'throw', t: 0, dur: .3, opt: { hand: 1 } };
    t2.tx = cv2.x; t2.tz = cv2.z; t2.sp = fspeed(t2) * 1.15; t2.wait = 0; t2.hold = 0;
    say(`<em>${x.pl.name}</em>被夾在壘間！球傳向${BASE_ZH[b2]}壘！`, 1800);
    after(.15, () => {
      if (!alive()) return; flowSfx('pick', .4);
      ballTween({ x: f1.x, y: 1.6, z: f1.z }, gl(f1, cv2), clamp(throwDur(f1, cv2), .3, .8), .4, () => {
        if (!alive()) return; flowSfx('mitt'); t2.rig.anim = { name: 'catch', t: 0, dur: .3, opt: {} };
        waitTag(b2, t2, x, () => {
          if (!alive()) return; if (x.state === 'run') tagAnim(t2, x, 'tag'); const c = caught(b2, t2, x);
          if (c === 'tag') { tagCall(t2, x, 'tag'); if (x.state === 'out') toast('夾殺出局！', '#fff', '#f55'); after(.9, finish); }
          else if (c === 'other' && x.state === 'run') leg2(t2, pass + 1, x);
          else { say(`${x.pl.name}安全！`); after(.8, finish); }
        });
      });
    });
  };
  after(.18, () => {
    if (!alive()) return; const h = new V3(); try { pitcherHandPos(h); } catch (e) { h.set(P.x, 1.5, P.z); } flowSfx('pick', .4);
    const to = wild ? { x: cv.x + (cv.x >= 0 ? 3 : -3), y: 1.2, z: cv.z + 3.5 } : gl(P, cv);
    ballTween({ x: h.x, y: h.y, z: h.z }, to, clamp(throwDur(P, cv), .3, .8), .45, () => {
      if (!alive()) return; flowSfx('mitt'); tgt.rig.anim = { name: 'catch', t: 0, dur: .3, opt: {} };
      (wild ? f => after(.14, f) : f => waitTag(tb, tgt, r, f))(() => {
        if (!alive()) return; if (r.state === 'run') tagAnim(tgt, r, 'tag');
        if (wild) { say('牽制暴傳！球跑掉了，跑者安全！'); toast('牽制暴傳', '#fff', '#d9731a'); if (r.state === 'run' && r.dir > 0 && r.to < 4 && r.goal === r.to && baseFree(r.to + 1, r)) r.goal = r.to + 1; after(.9, finish); return; }
        const c = caught(tb, tgt);
        if (c === 'tag') { tagCall(tgt, r, 'tag'); if (r.state === 'out') toast('牽制刺殺！', '#fff', '#f55'); after(.9, finish); }
        else if (c === 'empty') { say(`壘包旁沒有人接球！<em>${r.pl.name}</em>安全！`); after(.9, finish); }
        else if (c === 'other') leg2(tgt, 1);      // 球傳向「要盜的壘」但跑者已折返（或反過來）→ 馬上傳向另一端
        else if (r.state === 'on' && !back0 && r.from === tb - 1) { say(`<em>${r.pl.name}</em>及時退回原壘，安全！`); after(.9, finish); }
        else { if (!back0 || r.dir > 0) { say(SAY.steal(r, true)); toast('盜壘成功！', '#fff27a', '#2a9a3a'); } else say(`<em>${r.pl.name}</em>回壘安全！`); after(.9, finish); }
      });
    });
  });
  after(20, () => { if (tok === G.pkTok && !G.over && G.mode === 'play' && G.phase === 'pickoff') { G.earlyRun = false; if (G.outs >= 3) endHalf(); else { cleanupRunners(); prePitch(); } } });      // 保險
  return true;
}
function watchRetreat(dt) {      // 電腦投手看到盜壘跑者「煞車折返」：球還在手上就評估「傳回原壘」能不能比跑者先到，能的話高機率回傳刺殺；否則改快速投球，讓捕手接手（捕手的 holderThink 同樣會比較兩端）
  if (!pickWindowOpen() || G.cpuBusy || G.rosinBusy || G.phase === 'pickoff' || (engPitches() && !G.intWalk)) return;
  const L = lvl(), P = E.F.P; if (!P) return;
  for (const r of E.runners) {
    if (r.state !== 'run' || r.dir >= 0 || !r.stealer || r.bat || r.bkDone || r.from < 1 || r.from > 3) continue;
    if (r.bkWatch == null) { r.bkWatch = 0; r.bkReact = Math.max(.08, L.srT * (.3 + Math.random() * .35) * (1 + (curPitcher().fatigue || 0) * .004)); }      // v1.1.104：看到折返的反應更快
    r.bkWatch += dt; if (r.bkWatch < r.bkReact) continue; r.bkDone = true;
    const bs = baseSpot(r.from), tBall = .5 + throwDur(P, bs) * .85, tRun = r.s * BASE_LEN / (r.spd * (stealStartK(r) + .4)), margin = tRun - tBall;
    let p = margin > -.35 ? clamp(.45 + margin * .9, .4, .95) : .2; p *= (.65 + .35 * (L.think || .75));      // v1.1.104：折返時回傳原壘的意願更高
    if (Math.random() < p && stealPickoff(r)) return;
    G.stealAlert = true; if (G.phase === 'pre') G.pitchDelay = Math.min(G.pitchDelay, G.preT + .1 + Math.random() * .2);
  }
}

/* -------- pickoff -------- */
/* 跑者「有意盜壘」：AI 已決定要跑、或玩家下了盜壘指示 → 會把離壘拉得更遠（也更容易被牽制） */
function stealIntent(r) {
  if (!r || r.state !== 'on') return false; const i = G.on.indexOf(r); if (i < 0) return false;
  if (r.stepGo || (G.runnerGo && G.runnerGo.includes(i))) return true;
  if (engBats() && G.stealReq) return stealIdxs().includes(i);
  return false;
}
function effLead(r) {                       // 目前想站的離壘距離：基本離壘 × 警戒心縮減；有意盜壘則再拉遠
  const base = r.leadMax || 2.2, w = r.wary || 0, it = stealIntent(r);
  const far = Math.max(1, r.leadF || 1);      // v1.6.98：選超大／極限時放寬距離上限
  let v = Math.min(4.2 * LEAD_K * far, Math.max(.9, base * (1 - w * .3)) * (it ? 1.22 : 1) + (it ? .4 : 0)); if (r.stepGo) v = Math.min(5 * LEAD_K * far, v + 1.4);      // 盜壘前先大步離壘
  if (G.leadMode && engBats() && G.human >= 0) return Math.min(4.8 * LEAD_K * far, Math.max(.5, v * (G.leadMode > 0 ? 1.3 : .65)));      // 玩家進攻：大幅離壘／保守離壘
  return v;
}
function pickTargetFielder(i) {            // 牽制時接球的壘包手：一／三壘＝一／三壘手；二壘＝誰離壘包近誰去
  if (i === 0) return E.F['1B']; if (i === 2) return E.F['3B'];
  const b2s = baseSpot(2); return dist2(E.F.SS.x, E.F.SS.z, b2s.x, b2s.z) <= dist2(E.F['2B'].x, E.F['2B'].z, b2s.x, b2s.z) ? E.F.SS : E.F['2B'];
}
function pickAbility(i) {                   // 牽制能力：投手控球／疲勞、接牽制的壘包手守備、左投牽制一壘
  const pp = curPitcher(), tgt = pickTargetFielder(i);
  return clamp(((pp.ctl || 60) - 55) * .008 + (((tgt && tgt.pl && tgt.pl.fld) || 55) - 55) * .006 + (i === 0 && pp.hand === 'L' ? .12 : 0) - (pp.fatigue || 0) * .002, -.25, .6);
}
function aiPickoffThink() {
  const L = lvl(), al = !!G.stealAlert; if (L.learn === 0 && !al) return -1;
  const pp = curPitcher(); if ((pp.fatigue || 0) > 80 && !al) return -1;              // 體力見底不再亂牽制
  for (const i of [0, 1, 2]) {
    const r = G.on[i]; if (!r || r.state !== 'on') continue;
    const lead = r.lead || 0, danger = (r.pl.spd - 50) * .01 + Math.max(0, lead - 2.0 * LEAD_K) * .16 + stealThreat(r) * .08;
    if (G.pickCount >= 2 + (danger > .3 ? 1 : 0) + (r.tellRead ? 1 : 0)) continue;
    let pr = ((i === 0 ? .1 : .05) + clamp(danger, 0, .4) * .55 + (r.stealTry || 0) * .05 + ((r.lead || 0) > 3 * LEAD_K ? .06 : 0)) * (1 - (r.wary || 0) * .4) * (1 - (pp.fatigue || 0) * .006);
    if (moodOf(pp) < 35) pr *= 1.25;      // 心情焦躁的投手，會更頻繁地回頭牽制
    if (r.tellRead) pr = Math.max(pr, (.22 + G.lv * .06) * (1 - (r.wary || 0) * .3));      // 看穿跑者企圖：積極牽制
    if (Math.random() < pr) return i;
  }
  return -1;
}
function pickoffSuccess(r) {
  // 以「投出牽制球當下」的離壘距離判定（跑者回壘途中不算）：離壘遠、跑速慢、牽制能力高 → 機率較高。
  // 正常離壘（約 2 公尺內）幾乎不會被牽制出局；戰術大幅離壘／盜壘預備（離壘 3.4～5 公尺）則有明顯機率被牽制出局（約 25～60%）。
  const ab = pickAbility(r.from - 1), lead = Math.max(0, (r.leadAtPick !== undefined ? r.leadAtPick : (r.lead || 0)) - BASE_HALF), spd = r.pl.spd || 55;      // v1.4.5：離壘距離以壘包邊緣起算（腳碰到壘包邊就算回壘），不是壘包中心
  const safe = 2.35 + (spd - 55) * .014 - (r.wary || 0) * .2;                    // 跑速快的跑者離較遠仍回得來
  let p;
  if (lead > safe) p = (lead - safe) * .24 + .03 + ab * .22 + (r.pkIntent ? .04 : 0) - (spd - 60) * .002;
  else p = lead >= 1.8 ? .008 + (lead - 1.8) / Math.max(.3, safe - 1.8) * .03 : 0;
  p = clamp(p, 0, .62); if (lead >= 1.8) p = Math.max(p, .008);
  return Math.random() < p;
}

/* -------- bench management -------- */
function aiManagePitcher(sideIdx) {
  // CPU 總教練：只在「兩個打者之間」判斷，且不會隨便換——
  //  1) 體力見底／被打爆（緊急）  2) 體力下降、表現不佳、長時間不穩（至少面對 3 名打者後）
  //  3) 關鍵局面針對特定打者（右投對強力左打 → 換左投）  4) 最後一局領先 1~3 分 → 終結者
  //  換投後同半局不再換、新投手至少面對 2 名打者；牛棚只剩 1 人時除非緊急否則保留
  if (G.role && typeof CPRO !== 'undefined' && CPRO.bullpenCall(sideIdx)) return;      // 職業賽季：牛棚新人登板
  const t = G.teams[sideIdx]; if ((G.human === sideIdx && !G.role && !vsOn()) || G.over || G.forfeit >= 0) return;
  const p = t.pitchers[t.cur]; if (!p || p.out) return;
  const pool = availPitchers(sideIdx).filter(o => !(G.role && o.p.isMe)); if (!pool.length) return;      // 電腦不會自己挑你的角色登板
  const nb = G.teams[1 - sideIdx].lineup[G.bi[1 - sideIdx]];
  const diff = G.score[sideIdx] - G.score[1 - sideIdx], left = G.innings - G.inning;
  const nR = G.on.filter(x => x).length, risp = !!(G.on[1] || G.on[2]), clean = G.outs === 0 && nR === 0;
  const faced = (p.outs || 0) + (p.hA || 0) + (p.bbA || 0) + (p.hbp || 0);
  const fat = p.fatigue || 0, er = p.er || 0, mood = moodOf(p), shaky = p.shaky || 0;
  const key = G.inning * 2 + G.half, justChanged = t.lastChg === key;
  const blowout = diff <= -6 || diff >= 8, reserve = pool.length <= 1 && left >= 2;
  const rel = q => q.ctl * .35 + q.kmh * .4 + (100 - (q.fatigue || 0)) * .1;
  let why = '', pickI = -1;
  const emergency = fat >= 72 || er >= 6 || (er >= 4 && mood < 22 && shaky >= 5);
  if (emergency && !(reserve && fat < 85 && er < 8) && (faced >= 2 || fat >= 85)) why = fat >= 72 ? '體力見底' : '連續失分';
  if (!why && faced >= 3 && !justChanged && !reserve) {
    if (fat >= 58 && (clean || fat >= 66)) why = '體力下降';
    else if (!blowout && er >= (p.role === 'SP' ? 4 : 3) && mood < 40 && shaky >= 3) why = '表現不佳';
    else if (!blowout && shaky >= 5 && nR > 0 && mood < 45) why = '投球不穩';
    else if (p.role === 'SP' && p.pc >= 100 && clean && !blowout) why = '投球數偏高';
  }
  if (!why && !justChanged && p.role !== 'CL' && G.inning >= G.innings && diff > 0 && diff <= 3 && clean) {
    const cl = pool.find(o => o.p.role === 'CL'); if (cl) { pickI = cl.i; why = '終結者登板'; }
  }
  if (!why && !justChanged && !reserve && faced >= 3 && p.role !== 'CL' && nb && (nb.hand === 'L' || nb.hand === 'R') && (t.mchg || 0) < Math.max(1, Math.floor(G.innings / 3))) {
    const lev = (risp ? 1 : 0) + (nR > 0 ? .4 : 0) + (G.inning >= G.innings - 1 && Math.abs(diff) <= 2 ? 1 : 0);
    const edge = nb.hand === 'L' && p.hand === 'R' ? 'L' : (nb.hand === 'R' && p.hand === 'L' && lev >= 1.4 ? 'R' : '');
    if (edge && lev >= 1 && strengthOf(nb) >= 57 && mood < 62 && Math.random() < (edge === 'L' ? .55 : .3)) {
      const cands = pool.filter(o => o.p.hand === edge && o.p.role === 'RP' && (o.p.fatigue || 0) < 30 && rel(o.p) >= rel(p) - 8).sort((a, b) => rel(b.p) - rel(a.p));
      if (cands.length) { pickI = cands[0].i; why = edge === 'L' ? '針對左打者換左投' : '針對右打者換右投'; t.mchg = (t.mchg || 0) + 1; }
    }
  }
  if (!why) return;
  const i = pickI >= 0 ? pickI : chooseReliever(sideIdx, nb);
  if (i >= 0) changePitcher(sideIdx, i, false, why);
}
function aiPinch() {
  if (G.role && typeof CPRO !== 'undefined' && CPRO.benchCall(G.half)) return;      // 職業賽季：板凳候補被叫上場（js/13e-career-pro.js）
  const side = G.half; if ((G.human === side && !G.role && !vsOn()) || !lvl().learn || G.over) return; const t = battingTeam(); if (!t.bench || !t.bench.length) return;
  const b = curBatter(); if (b.slot === undefined || b.isPitcherBat || b.isMe) return;      // 生涯模式：電腦不會把你的角色換掉
  const lev = ((G.on[1] || G.on[2]) && G.outs < 2 ? 1 : 0) + (Math.abs(runDiff(side)) <= 2 ? .6 : 0);
  if (G.inning >= Math.max(3, G.innings - 2) && lev >= 1.2 && Math.random() < .5) {
    const c = t.bench.filter(x => !x.out && !x.isMe && fitPenalty(x.nat, b.pos) <= .13 && b.pos !== 'C'); c.sort((a, z) => strengthOf(z) - strengthOf(a));
    if (c[0] && strengthOf(c[0]) > strengthOf(b) + 8) { const s2 = subInto(side, b, c[0]); if (s2) { say(`代打！${sideName(side)}換上 <em>${s2.name}</em> 代替 ${b.name}`); toast('代打', '#fff', '#39f'); G.log.push('代打'); } return; }
  }
  if (G.inning >= Math.max(3, G.innings - 2) && lev >= .6 && Math.random() < .35 && b.pos !== 'C') {      // 左右打對決：同手打者換上較佔優勢的板凳
    const ph = curPitcher();
    if (b.hand === ph.hand && b.hand !== 'S') { const c = t.bench.filter(x => !x.out && !x.isMe && x.hand !== ph.hand && fitPenalty(x.nat, b.pos) <= .13 && strengthOf(x) >= strengthOf(b) - 4).sort((a, z) => strengthOf(z) - strengthOf(a))[0];
      if (c) { const s2 = subInto(side, b, c); if (s2) { say(`${sideName(side)}看準左右對決，換上 <em>${s2.name}</em> 代打 ${b.name}`); toast('代打', '#fff', '#39f'); G.log.push('代打'); return; } } }
  }
  if (G.on[0]) {
    const r = G.on[0]; if (r && !r.pl.isMe && r.pl.spd < 52 && G.inning >= G.innings - 1 && G.outs < 2 && Math.abs(runDiff(side)) <= 1 && Math.random() < .55) {
      const c = t.bench.filter(x => !x.out && !x.isMe && x.spd >= 74 && fitPenalty(x.nat, r.pl.pos) <= .13).sort((a, z) => z.spd - a.spd)[0];
      if (c) { const old = r.pl, s2 = subInto(side, old, c); if (s2) { r.pl = s2; r.spd = (5.6 + s2.spd * .036) * MOVEK * RUN_SLOW; r.rig.limp = 0; say(`代跑！${s2.name}代替 ${old.name} 站上一壘`); } }
    }
  }
}
function aiIntentionalWalk() {
  if (G.intWalk) return true; if (engPitches()) return false; const L = lvl(); if (L.learn < 1) return false;
  const b = curBatter(), t = battingTeam(), nxt = t.lineup[(G.bi[G.half] + 1) % 9], out = G.outs, diff = runDiff(1 - G.half);
  if (G.on[0] || out === 2 && !G.on[1] && !G.on[2]) { if (G.on[0]) return false; }
  if (!(G.on[1] || G.on[2])) return false; if (G.on[0]) return false;
  if (!lateGame() && !(G.on[1] && G.on[2])) return false;
  if (diff < -1 || diff > 3 && !(G.on[1] && G.on[2])) return false;
  if (strengthOf(b) + heat(b) - strengthOf(nxt) < 14 || strengthOf(b) + heat(b) < 72) return false;
  if (out === 2 && G.on[2] && !G.on[1]) return Math.random() < .3;
  return out < 2 ? Math.random() < .55 : true;
}

