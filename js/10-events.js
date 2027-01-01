/* ===== 10-events.js ｜ 特殊事件：ABS 鷹眼挑戰／觸身球衝突／驅逐／傷退換人／沒收比賽 =====
   載入順序 10/14；與其他 js/*.js 共用全域作用域（不是 module），順序見 FILE_MAP.md ===== */
'use strict';
/* =====================================================================
   Part 6c: 特殊事件 — ABS 鷹眼挑戰 / 觸身球衝突 / 傷退換人 / 沒投手沒收
   ===================================================================== */
const FIELD_CAT = { C: 'C', '1B': '1B', '2B': 'MI', SS: 'MI', '3B': '3B', LF: 'OF', CF: 'OF', RF: 'OF', DH: 'DH', P: 'P' };
function fitPenalty(nat, cur) { if (!nat || nat === cur) return 0; if (cur === 'DH') return 0; if (cur === 'C') return nat === 'C' ? 0 : .38; if (nat === 'C') return .12; const a = FIELD_CAT[nat], b = FIELD_CAT[cur]; if (a === b) return .04; if ((a === 'MI' && b === '3B') || (a === '3B' && b === 'MI')) return .07; if (a === 'DH') return .22; return .13; }
const EV = { abs: null, brawl: null, inj: null, hawk: null };
function evInit() {
  try { E.rage = null; clearMedic(); clearBlood(); if (E.argC) { scene.remove(E.argC.rig.root); E.argC = null; } } catch (e) { }
  G.abs = [3, 3]; G.coachOut = [false, false]; G.freeze = false; G.clk = 0; G.judgeTok = (G.judgeTok || 0) + 1; rpHide(); G.tilt = [0, 0]; G.day = (() => { const r = Math.random(); return r < .28 ? .6 + Math.random() * .25 : r < .76 ? .9 + Math.random() * .25 : 1.3 + Math.random() * .45; })(); G.umpSkill = .85 + Math.random() * .3; G.injQ = []; G.absStat = [{ ch: 0, ok: 0 }, { ch: 0, ok: 0 }];
  G.frust = [0, 0]; G.errPl = {}; G.visits = [3, 3]; G.hbpN = [0, 0]; G.brawlN = 0; G.forfeit = -1; G.lastLoc = null; G.log = []; G.coach = []; EV.abs = EV.brawl = EV.inj = EV.hawk = null;
  updateAbsHud();
}
const sideName = s => G.teams[s].short;
function absPanelOn(team) { if (typeof vsOn === 'function' && vsOn() && MYH() !== team) { if (EV.abs) { try { toast(EV.abs.protest ? '對手教練考慮是否抗議…' : '對手考慮是否 ABS 挑戰…', '#fff', '#555'); } catch (e) { } } return; } $('absPanel').classList.remove('hide'); }      // 連線：只有被誤判那隊的手機會出現挑戰面板
function updateAbsHud() {      // 兩隊剩餘挑戰次數：整合在右上角 ABS 挑戰面板內（●＝剩餘、淡色＝已用、逐＝教練被驅逐）
  const e = $('absCnt'); if (!e) return;
  const pip = t => G.coachOut[t] ? '<s class="ko">逐</s>' : '<b>' + '●'.repeat(Math.max(0, G.abs[t])) + '</b><u>' + '●'.repeat(Math.max(0, 3 - G.abs[t])) + '</u>';
  const chip = t => '<span class="ac' + (MYH() === t ? ' me' : '') + '"><i>' + G.teams[t].short + '</i>' + pip(t) + '</span>';
  e.className = MYH() >= 0 ? 'solo' : ''; e.innerHTML = G.absOn ? (MYH() >= 0 ? chip(MYH()) : chip(0) + chip(1)) : '';
}
/* ---------------- 主審判決（有誤判機率，越貼邊越容易誤判） ---------------- */
function umpireCall(pt) {
  const sdf = zoneSDF(pt.fx, pt.fy), truth = sdf <= 0;
  const Cp = E.F.C && E.F.C.pl, fr = (((Cp && Cp.fld) || 60) - 60) * .0016;      // 捕手接球技術（守備值）：邊角球更容易被判好球
  const blownP = clamp((.30 - Math.abs(sdf) * 1.2) * (G.umpSkill || 1) + (truth ? (-fr * .6) : (sdf < .14 ? fr : 0)), 0, .34);
  const blown = Math.random() < blownP;
  return { strike: blown ? !truth : truth, truth, sdf, blown, px: pt.fx, py: pt.fy };
}
function absEndMark(on, call) {       // 決勝球（三好球／第四壞球）：面板轉紅＋燈號閃爍，讓玩家一眼看出「已經三好球了」
  const p = $('absPanel'); if (p) { p.classList.toggle('abs-end', !!on); }
  const sel = on && call ? (call.strike ? '.lamp.s' : '.lamp.b') : null;
  document.querySelectorAll('.lamp.s,.lamp.b').forEach(e => e.classList.remove('pend'));
  if (sel) document.querySelectorAll(sel).forEach(e => { e.classList.add('on'); e.classList.add('pend'); });
  else if (typeof updateLamps === 'function') updateLamps();
}
function absFlow(pt, call, done) {
  const kindOf = st => st ? 'strikeLook' : 'ball';
  const wronged = call.strike ? G.half : 1 - G.half;               // 這個判決對誰不利
  const ending = call.strike ? G.strikes >= 2 : G.balls >= 3;
  const base = G.absOn && !pt.ibb && !G.over, hum = vsOn() ? wronged : (G.career && G.role && !(humanBats() || humanPitches())) ? -1 : G.human;      // 生涯模式：玩家沒上場（板凳／輪不到你）時，這隊的好壞球挑戰交給電腦教練決定
  const busy = E.runners.some(r => r.state === 'run') || pt.wild;
  const humanCan = base && hum >= 0 && G.abs[hum] > 0 && !G.coachOut[hum];
  const aiCan = !vsOn() && base && hum !== wronged && G.abs[wronged] > 0 && !G.coachOut[wronged] && !busy;      // 盜壘進行中不等 ABS，捕手要立刻傳球
  const finish = st => { G.phase = 'result'; done(kindOf(st)); };
  try { const bad = call.strike !== call.truth; for (const t of [0, 1]) if (frustOf(t) > 0) addFrust(t, -.03); if (bad) addFrust(wronged, .12 + (ending ? .08 : 0)); } catch (e) { }      // 被誤判不利：不爽值上升
  if (aiCan && aiWantsChallenge(wronged, call, ending)) { G.phase = 'abs'; say(`${sideName(wronged)}提出挑戰`); after(.3, () => runChallenge(wronged, call, finish)); return; }
  if (busy) { if (humanCan && wronged === hum && !ending && !pt.wild) G.absPend = { pt, call, team: hum, b0: G.balls, s0: G.strikes }; G.phase = 'result'; done(kindOf(call.strike)); absShowPend(); return; }      // 跑者起跑／暴投：捕手立刻傳球，不等 ABS（非決勝球可事後挑戰）
  if (humanCan && wronged === hum && ending) {           // 決勝球／跑者起跑：立即決定
    G.phase = 'abs'; absEndMark(true, call);
    say(call.strike ? `主審判好球，<em>三振</em>。要挑戰嗎？<em>(C)</em>` : `主審判壞球，<em>保送</em>。要挑戰嗎？<em>(C)</em>`);
    const wait = call.strike && G.outs >= 2 ? 7 : 3.6; EV.abs = { t: wait, max: wait, team: hum, onGo: () => runChallenge(hum, call, finish), onSkip: () => finish(call.strike) };
    $('absTitle').textContent = call.strike ? '🦅 三好球！' : '🦅 四壞球！'; $('absGo').textContent = 'ABS 挑戰 [C]'; absPanelOn(hum); $('absRem').textContent = (call.strike ? '三振' : '保送') + `・剩${G.abs[hum]}次`; $('absBarI').style.width = '100%'; return;
  }
  if (humanCan && !ending && !busy) { G.absPend = { pt, call, team: hum, b0: G.balls, s0: G.strikes }; done(kindOf(call.strike)); absShowPend(); return; }   // 非決勝球：下一球投出前都能挑戰
  after(.05, () => finish(call.strike));
}
function absShowPend() {
  const d = G.absPend; if (!d || EV.abs) return;
  if (d.go && G.phase === 'pre') { d.go = false; runPend(); return; }
  $('absTitle').textContent = '🦅 ABS'; $('absGo').textContent = 'ABS 挑戰 [C]'; $('absRem').textContent = `${d.call.strike ? '好球' : '壞球'}・剩${G.abs[d.team]}次`; $('absBarI').style.width = '100%'; absPanelOn(d.team);
}
function coachBack() { if (E.argC && E.argC.st !== 'out') argCoachOut(false); }
function absClearPend() { G.absPend = null; G.protPend = null; if (!EV.abs) $('absPanel').classList.add('hide'); }
function showProtPend() {
  const d = G.protPend; if (!d) return;
  $('absTitle').textContent = '👨‍🏫 抗議'; $('absGo').textContent = '😡 抗議 [R]'; $('absRem').textContent = '維持原判・可向主審抗議'; $('absBarI').style.width = '100%'; absPanelOn(d.team);
}
function runProtPend() {
  const d = G.protPend; if (!d || G.phase !== 'pre' || G.over || EV.abs) return;
  G.protPend = null; $('absPanel').classList.add('hide'); G.phase = 'abs'; say('教練出面向主審抗議！'); startProtestMash(d.team, d.call, d.cb);
}
function runPend() {
  if (!G.absPend && G.protPend) { runProtPend(); return; }
  const d = G.absPend; if (!d || G.over || EV.abs) return;
  if (G.phase !== 'pre') { d.go = true; $('absRem').textContent = '已提出，準備挑戰…'; return; }      // v1.16.17：判決一出就能按
  G.absPend = null; $('absPanel').classList.add('hide'); G.phase = 'abs'; argCoachIn(d.team); G.absStat[d.team].ch++; flowSfx('whistle'); toast('ABS 挑戰！', '#aef', '#07c');
  showHawk(d.call, () => {
    if (d.call.strike !== d.call.truth) {
      G.absStat[d.team].ok++; updateAbsHud(); toast('改判！', '#9fffb0', '#0a8'); flowSfx('cheer', 1); G.log.push('ABS改判');
      say(`<em>改判！</em>${d.call.truth ? '好球' : '壞球'}，挑戰成功`);
      after(.75, () => { hideHawk(); coachBack(); G.balls = d.b0; G.strikes = d.s0; G.phase = 'result'; pitchResult(d.call.truth ? 'strikeLook' : 'ball'); });
    } else {
      G.abs[d.team]--; updateAbsHud(); toast('維持原判', '#ffe08a', '#c60'); flowSfx('out'); say(`維持原判，剩 ${G.abs[d.team]} 次`);
      after(.9, () => {
        const cb = st => { if (st !== d.call.strike) { G.balls = d.b0; G.strikes = d.s0; G.phase = 'result'; pitchResult(st ? 'strikeLook' : 'ball'); } else { G.phase = 'pre'; G.preT = 0; } };
        if (vsOn() || G.human !== d.team || G.over) { maybeProtest(d.team, d.call, cb); return; }      // 連線／電腦教練：維持原本流程
        /* 單機玩家教練：不再擋住比賽。直接回到下一球的準備，面板留著「抗議」鍵；下一球投出前隨時可以按（R／點按鈕），按下去才暫停到吵完為止 */
        hideHawk(); coachBack(); G.phase = 'pre'; G.preT = 0; G.protPend = { team: d.team, call: d.call, cb }; showProtPend();
      });
    }
  });
}
function absResolveInput(go) {
  if (!EV.abs) return; const a = EV.abs; EV.abs = null; absEndMark(false); $('absPanel').classList.add('hide'); $('absGo').textContent = 'ABS 挑戰'; $('absTitle').textContent = '🦅 ABS 挑戰'; go ? a.onGo() : a.onSkip();
}
const frustOf = t => (G.frust || (G.frust = [0, 0]))[t] || 0;
function addFrust(t, v) { (G.frust || (G.frust = [0, 0]))[t] = clamp(frustOf(t) + v, 0, 1); }      // 教練「不爽值」：被誤判沒挑戰、挑戰失敗、同一場多次被判不利會累積，之後更容易挑戰／抗議；每個打席慢慢消氣
function aiWantsChallenge(team, call, ending) {
  const L = lvl(); const noise = .13 / (1 + L.learn * .45);
  const seen = call.sdf + gauss() * noise;                           // 教練「看到」的位置也有誤差
  const believeWrong = call.strike ? seen > 0 : seen <= 0;
  const lev = 1 + (ending ? .55 : 0) + ((G.on[1] || G.on[2]) ? .2 : 0) + (lateGame() ? .2 : 0) + (G.balls === 3 && G.strikes === 2 ? .2 : 0);
  const budget = G.abs[team] <= 1 ? (ending ? .8 : .45) : 1;
  const base = believeWrong ? (.30 + clamp(Math.abs(seen) * 1.5, 0, .3)) : .025;
  const hot = 1 + frustOf(team) * .6 + (call.strike !== call.truth && Math.abs(seen) > .1 ? .15 : 0);      // 明顯誤判、或本場已經很不爽：更想挑戰
  return Math.random() < clamp(base * lev * budget * hot * (L.learn > 0 ? 1 : .6), 0, .92);
}
function runChallenge(team, call, finish) {
  argCoachIn(team); G.absStat[team].ch++; flowSfx('whistle'); toast('ABS 挑戰！', '#aef', '#07c');
  showHawk(call, () => {
    const overturn = call.strike !== call.truth;
    if (overturn) {
      G.absStat[team].ok++; updateAbsHud(); addFrust(team, -.25); try { if (cosmeticOK()) { emote(E.F.P && E.F.P.rig, 'cheer', .9, {}, true); faceEmote(E.bat && E.bat.rig, 'laugh', 1.5); } } catch (e) { }
      toast('改判！', '#9fffb0', '#0a8'); flowSfx('cheer', 1);
      say(`<em>ABS 鷹眼確認：原判誤判！</em>改判為${call.truth ? '好球' : '壞球'}，${sideName(team)}挑戰成功，次數保留！`);
      G.log.push('ABS改判');
      after(.75, () => { hideHawk(); coachBack(); finish(call.truth); });
    } else {
      G.abs[team]--; updateAbsHud(); addFrust(team, .22); toast('維持原判', '#ffe08a', '#c60'); flowSfx('out'); try { if (cosmeticOK()) { emote(E.bat && E.bat.rig, 'headdown', 1.0, {}, true); faceEmote(E.bat && E.bat.rig, 'angry', 1.5); } } catch (e) { }
      say(`ABS 確認原判正確，維持${call.strike ? '好球' : '壞球'}。${sideName(team)}剩 ${G.abs[team]} 次挑戰`);
      after(.9, () => maybeProtest(team, call, finish));
    }
  });
}
/* ---------------- 鷹眼回放畫面 ---------------- */
function showHawk(call, cb) {      // v1.19.6 轉播式鷹眼：①本壘後方視角重播球路 → ②鏡頭推到好球帶正面 → ③落點特寫、距離與判定
  const h = $('hawk'); h.classList.remove('hide');
  h.style.cssText = 'transform:translate(-50%,-50%);top:50%;padding:0;border:0;background:none;width:min(94vw,66vh,540px)';
  const W = 540, H = 720, cv = document.createElement('canvas'), k = Math.min(3, (window.devicePixelRatio || 1) * 1.25);
  cv.width = W * k; cv.height = H * k; cv.style.cssText = 'display:block;width:100%;border-radius:14px;box-shadow:0 18px 60px #000c';
  h.innerHTML = ''; h.appendChild(cv);
  const g = cv.getContext('2d'); g.scale(k, k);
  const pt = call.pt, z0 = pt ? pt.start.z : -17, end = pt ? pitchBase(pt, 1, new V3()) : null;
  const path = v => { if (!pt) return [call.px * v, 1.9 + (call.py - 1.9) * v, z0 * (1 - v)];
    const p = pitchBase(pt, v, new V3()), w = v * v * v; return [p.x + (call.px - end.x) * w, p.y + (call.py - end.y) * w, p.z * (1 - w)]; };
  const ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, T = clamp;
  let cam;      // 透視鏡頭：x、看的高度 y、距本壘板距離 d、焦距 f、地平線 oy
  const P = (x, y, z) => { const q = cam.f / Math.max(.6, cam.d - z); return [W / 2 + (x - cam.x) * q, cam.oy - (y - cam.y) * q, q]; };
  const poly = (pts, fill, stroke, lw) => { g.beginPath(); pts.forEach((p, i) => { const s = P(...p); g[i ? 'lineTo' : 'moveTo'](s[0], s[1]); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } };
  const text = (s, x, y, size, col, align) => { g.font = `900 ${size}px 'Noto Sans TC',sans-serif`; g.textAlign = align || 'center'; g.fillStyle = col; g.fillText(s, x, y); };
  const ball = (x, y, r, spin, alpha) => { g.save(); g.globalAlpha = alpha; g.translate(x, y);
    const gr = g.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r); gr.addColorStop(0, '#fff'); gr.addColorStop(.7, '#ece7da'); gr.addColorStop(1, '#a9a293');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.clip(); g.rotate(spin); g.strokeStyle = '#c4232c'; g.lineWidth = Math.max(1, r * .09); g.setLineDash([r * .09, r * .09]);
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 1.25, 0, r * .92, 0, 7); g.stroke(); } g.restore(); };
  const scene3d = () => {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#050b16'); sky.addColorStop(.42, '#132a45'); sky.addColorStop(.43, '#1d4a2c'); sky.addColorStop(1, '#0d2616'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const circle = (cz, r, col) => poly(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 6.2832; return [Math.cos(a) * r, 0, Math.min(cam.d - 1, cz + Math.sin(a) * r)]; }), col);
    circle(z0, 2.4, '#8a603c'); circle(0, 3, '#96693f');
    poly([[-ZW, 0, -.5], [ZW, 0, -.5], [ZW, 0, -.05], [0, 0, .45], [-ZW, 0, -.05]], '#f4f4ee', '#0006', 1.5);
    for (const s of [-1, 1]) poly([[s * .9, 0, -1.3], [s * 2.2, 0, -1.3], [s * 2.2, 0, 1.3], [s * .9, 0, 1.3]], null, '#ffffffaa', 2);
  };
  const zone = strong => { const a = ZW, y0 = ZC - ZH, y1 = ZC + ZH, F = z => [[-a, y0, z], [a, y0, z], [a, y1, z], [-a, y1, z]];
    poly(F(-.5), null, '#bfe6ff55', 1.5); for (const [x, y] of F(0)) poly([[x, y, -.5], [x, y, 0]], null, '#bfe6ff55', 1.5);
    poly(F(0), `rgba(150,205,255,${strong ? .14 : .08})`, '#fff', strong ? 3.5 : 2.5);
    for (const i of [1, 2]) { const x = -a + 2 * a * i / 3, y = y0 + 2 * ZH * i / 3; poly([[x, y0, 0], [x, y1, 0]], null, '#ffffff40', 1); poly([[-a, y, 0], [a, y, 0]], null, '#ffffff40', 1); } };
  const WIND = .5, FLY = 2.1, ZOOM = 1.1; let t0 = 0, done = false, show = 0;
  const draw = now => {
    if (h.classList.contains('hide') || !cv.isConnected) return;
    if (!t0) t0 = now;
    const t = (now - t0) / 1000, v = T((t - WIND) / FLY, 0, 1), m = ease(T((t - WIND - FLY - .25) / ZOOM, 0, 1));
    cam = { x: mix(.25, 0, m), y: mix(ZC + .55, ZC, m), d: mix(6.5, 5, m), f: mix(900, 1300, m), oy: mix(390, 350, m) };
    scene3d(); zone(m > .5);
    const n = 48, fade = 1 - m * .75;      // 球路：近粗遠細的軌跡帶
    for (let i = 1; i <= n; i++) { const a = path(v * (i - 1) / n), b = path(v * i / n), A = P(...a), B = P(...b); g.strokeStyle = `rgba(255,${90 + i * 2},70,${(.15 + .65 * i / n) * fade})`; g.lineCap = 'round'; g.lineWidth = Math.max(1, ZPAD * B[2] * .9 * i / n); if (v > 0) { g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); } }
    const p3 = path(v), S = P(...p3), r = Math.max(3, ZPAD * S[2]), G0 = P(p3[0], 0, p3[2]);
    g.fillStyle = '#0007'; g.beginPath(); g.ellipse(G0[0], G0[1], r, r * .25, 0, 0, 7); g.fill();
    ball(S[0], S[1], r, v * 22, mix(1, .88, m));
    const head = g.createLinearGradient(0, 0, W, 0); head.addColorStop(0, '#0a5bd8'); head.addColorStop(1, '#06244f'); g.fillStyle = head; g.fillRect(0, 0, W, 62);
    text('ABS 挑戰', 22, 42, 30, '#fff', 'left'); text(`原判 ${call.strike ? '好球' : '壞球'}`, W - 22, 41, 22, '#ffe08a', 'right');
    if (pt && pt.kmh) text(`${Math.round(pt.kmh)} km/h`, W - 22, 94, 24, '#fff', 'right');
    text(m >= 1 ? '本壘板落點' : m > 0 ? '推近好球帶…' : '球路追蹤', 22, 94, 20, '#9fd6ff', 'left');
    if (m >= 1 && !done) { done = true; EV.hawk = pAfter(.6, () => { show = performance.now(); EV.hawk = pAfter(2.8, cb); }); }
    if (show) verdict(S, r, T((now - show) / 350, 0, 1));
    requestAnimationFrame(draw);
  };
  const verdict = (S, r, a) => {
    const cm = Math.abs(call.sdf) * ZCM, changed = call.strike !== call.truth, col = call.truth ? '#ffb400' : '#22b455';
    const dx = Math.abs(call.px) - ZW, dy = Math.abs(call.py - ZC) - ZH, side = dx >= dy;
    g.save(); g.globalAlpha = a;
    // 放大鏡：球與最接近的好球帶邊線
    const cx = 428, cy = 196, R = 88, z = Math.min(4.2, 60 / r), ex = side ? W / 2 + Math.sign(call.px || 1) * ZW * cam.f / cam.d : S[0], ey = side ? S[1] : cam.oy - (Math.sign(call.py - ZC || 1) * ZH) * cam.f / cam.d;
    const mx = (ex + S[0]) / 2, my = (ey + S[1]) / 2, Z = (x, y) => [cx + (x - mx) * z, cy + (y - my) * z];
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = '#081a30f2'; g.fill(); g.save(); g.clip();
    const b = Z(S[0], S[1]), e = Z(ex, ey); ball(b[0], b[1], r * z, .6, .95);
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); if (side) { g.moveTo(e[0], cy - R); g.lineTo(e[0], cy + R); } else { g.moveTo(cx - R, e[1]); g.lineTo(cx + R, e[1]); } g.stroke(); g.restore();
    g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    g.setLineDash([4, 5]); g.strokeStyle = '#ffffff99'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(S[0], S[1] - r); g.lineTo(cx - R * .8, cy + R * .6); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#04101ef2'; g.fillRect(0, 560, W, 160); g.fillStyle = col; g.fillRect(0, 560, W, 8);
    text(call.truth ? '好球 STRIKE' : '壞球 BALL', W / 2, 622, 52, col);
    text(changed ? '改判　OVERTURNED' : '維持原判　CONFIRMED', W / 2, 662, 26, '#fff');
    text(cm < .05 ? '球緣剛好壓在好球帶邊線' : `球緣在好球帶${call.truth ? '內' : '外'} ${cm.toFixed(1)} 公分（${side ? (call.px > 0 ? '右側' : '左側') : (call.py > ZC ? '上緣' : '下緣')}）`, W / 2, 700, 20, '#bfe6ff');
    g.restore();
  };
  requestAnimationFrame(draw);
}
function hideHawk() { $('hawk').classList.add('hide'); }
/* ---------------- 教練抗議（ABS 確認原判後） ---------------- */
const pAfter = (sec, fn) => G.freeze ? rpAt(Math.round(sec * 1000), fn) : after(sec, fn);      // 比賽凍結中（跑壘 ABS）game 計時器不會走，改用真實時間計時
function maybeProtest(team, call, finish, forceAI) {
  const close = clamp(1 - Math.abs(call.sdf) * 3.2, 0, 1);
  /* 連線：兩台都跳出同一個抗議面板，只有該隊的手機能操作；連點結果由該隊手機用 PROT 事件送給兩台（13p） */
  const ai = !vsOn() && (forceAI != null ? forceAI : G.human !== team);
  if (ai) {
    const p = clamp(.02 + close * .10 + frustOf(team) * .16 + (G.brawlN > 0 ? .02 : 0), 0, .32) * (lateGame() ? 1.3 : 1) * (G.coachOut[team] ? 0 : 1);      // 不爽值越高、越關鍵的局面，教練越容易衝出來抗議
    if (Math.random() < p && G.evt > 0) { addFrust(team, -.3); say(`${sideName(team)}總教練不服氣，衝出來向主審抗議！`); argCoachIn(team); pAfter(.5, () => runProtest(team, call, finish, .25 + Math.random() * .6)); return; }
    hideHawk(); coachBack(); finish(call.strike); return;
  }
  hideHawk(); say(`維持原判。要抗議嗎？(<em>R</em>)`);
  EV.abs = { t: 4.5, max: 4.5, team, protest: true, onGo: () => startProtestMash(team, call, finish), onSkip: () => { coachBack(); finish(call.strike); } };
  const bt = $('absGo'); bt.textContent = '😡 抗議 [R]'; $('absTitle').textContent = '👨‍🏫 教練出面抗議？'; $('absRem').textContent = '抗議？'; absPanelOn(team); $('absBarI').style.width = '100%';
}
function startProtestMash(team, call, finish) {
  argCoachIn(team);
  EV.brawl = { kind: 'protest', mash: 0, t: 0, dur: 3, team, call, finish }; $('mashUi').classList.remove('hide'); $('mashTx').textContent = '連點 / 連按空白鍵 來向主審抗議！'; $('mashBar').style.width = '0%'; if (vsOn() && MYH() !== team) $('mashUi').classList.add('hide');
}
function argCoachIn(team) {
  if (E.argC) { if (E.argC.st !== 'out') return; scene.remove(E.argC.rig.root); E.argC = null; } const st = teamStyle(team), rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, pl: coachPl(G.teams[team]) }); scene.add(rig.root);      // 教練：每隊專屬外觀（見 03 的 COACH_LOOK）
  const sx = team === 1 ? 24 : -24, d = team === 1 ? 1 : -1; rig.root.position.set(sx, 0, -6); rig.run = 1.6;
  E.argC = { rig, x: sx, z: -6, tx: d * 1.9, tz: 1.5, st: 'in', t: 0, sx, team }; flowSfx('whistle', .6);
}
function argCoachOut(ej) { const c = E.argC; if (!c) return; c.rig.root.position.y = 0; c.rig.root.rotation.z = 0; c.st = 'out'; c.t = 0; c.tx = c.sx; c.tz = -6; c.sp = ej ? 4.2 : 6.2; c.rig.anim = null; if (ej) c.rig.anim = { name: 'point', t: 0, dur: 1e9, opt: {} }; }
function updateArgCoach(dt) {
  const c = E.argC; if (!c) return; c.t += dt; const r = c.rig;
  try { rigStep(r, dt); } catch (e) { }      // 教練走路／爭論動作：原本沒人驅動骨架，只會滑行
  const go = (tx, tz, sp) => { const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz); if (d > .15) { const k = Math.min(d, sp * dt); c.x += dx / d * k; c.z += dz / d * k; faceRig(r, tx, tz); r.run = 1.5; r.root.position.x = c.x; r.root.position.z = c.z; return false; } r.run = 0; return true; };
  if (c.st === 'in') { if (go(c.tx, c.tz, 6.4)) { c.st = 'argue'; c.t = 0; faceRig(r, 0, 3); r.anim = { name: 'rage', t: 0, dur: 1e9, opt: { hold: true } }; flowSfx('cheer', 1.1); crowdCheer(1.4); } }
  else if (c.st === 'argue') {
    // 激烈爭吵：跳動、左右猛晃、朝主審逼近，氣勢（連按條）越高越誇張，鏡頭與觀眾跟著震動
    const pct = (EV.brawl && EV.brawl.kind === 'protest') ? clamp(EV.brawl.mash / 24, 0, 1) : 0, k = 1 + pct * 1.6, d = c.team === 1 ? 1 : -1;
    r.root.position.x = c.x + Math.sin(c.t * 19) * .22 * k - d * Math.abs(Math.sin(c.t * 5.5)) * .5 * k;
    r.root.position.z = c.z + Math.abs(Math.sin(c.t * 7)) * .55 * k;
    r.root.position.y = Math.abs(Math.sin(c.t * 13)) * .3 * k;
    r.root.rotation.z = Math.sin(c.t * 17) * .09 * k; faceRig(r, 0, 3);
    if (!c.sfxT || c.t - c.sfxT > .7) { c.sfxT = c.t; flowSfx('cheer', .9 + pct * .5); crowdCheer(1.2 + pct); }
    CAMC.shake = Math.max(CAMC.shake || 0, .06 + pct * .16);
    if (c.t > 1.3 && c.cb) { const f = c.cb; c.cb = null; f(); }
  }
  else if (c.st === 'out') { if (go(c.tx, c.tz, c.sp || 6)) { scene.remove(r.root); E.argC = null; } }
}
/* 教練抗議成功、主審改判後：吃到虧的「對方」球員表現不爽、很激動（跺腳揮手＋生氣表情）以示抗議。只做外觀，不影響比賽結果；區網對戰／快轉不做。
   對方在守備＝投手、捕手與幾位野手轉向主審；對方在進攻＝打者與壘上跑者。每個人起始時間錯開，看起來不是同步的。 */
function oppFume(team) {
  if (!cosmeticOK()) return; const opp = 1 - team, rigs = [];
  if (G.half === opp) { if (E.bat && E.bat.rig) rigs.push(E.bat.rig); for (const r of G.on) if (r && r.state === 'on' && r.rig) rigs.push(r.rig); }
  else { for (const pos of ['P', 'C', '1B', '3B', 'SS', '2B']) { const f = E.F[pos]; if (f && f.rig && (pos === 'P' || pos === 'C' || Math.random() < .6)) rigs.push(f.rig); } }
  rigs.forEach((rig, i) => pAfter(.1 + i * .22 + Math.random() * .15, () => {
    if (!cosmeticOK()) return;
    try { const n = rig.root.position; faceRig(rig, 0, 3); } catch (e) { }
    rig.anim = { name: 'rage', t: 0, dur: 1.5 + Math.random() * .5, opt: {} }; faceEmote(rig, 'angry', 2.2);
  }));
}
function runProtest(team, call, finish, power) {
  const c = E.argC; if (c && c.st === 'in') { c.cb = () => runProtest0(team, call, finish, power); return; } runProtest0(team, call, finish, power);
}
function runProtest0(team, call, finish, power) {
  const close = clamp(1 - Math.abs(call.sdf) * 3.2, 0, 1);
  const ejP = clamp(.004 + Math.pow(power, 3.4) * .26 * (1 - close * .5), 0, .3), ovP = clamp((.10 + power * .38) * (.6 + close * .4), 0, .5);      // 驅逐：只有「吵到快滿檔」才有明顯風險（上限 30%）；改判機率拉高      // 抗議越激烈：改判機率上升；但過火（power 接近滿檔）驅逐機率會陡升
  const r = Math.random();
  if (r < ejP) {
    G.coachOut[team] = true; argCoachOut(true); updateAbsHud(); ejectScene({ role: '總教練', name: sideName(team), why: power > .8 ? '抗議過於激烈' : '抗議無效且失控' });
    say(`<em>${sideName(team)}總教練${power > .8 ? '抗議太過激烈，' : ''}被主審驅逐出場！</em>本場比賽不能再使用 ABS 挑戰了！`); G.log.push('教練驅逐');
    pAfter(1.6, () => { hideHawk(); finish(call.strike); });
  } else if (r < ejP + ovP) {
    argCoachOut(false); toast('抗議成功！改判！', '#9fffb0', '#0a8'); flowSfx('cheer', 1.2); crowdCheer(1); say(power > .5 ? '<em>主審被這番激烈的抗議說服了…</em>居然改判了！' : '主審被說服了…居然改判了！'); G.log.push('抗議改判'); try { oppFume(team); } catch (e) { }      /* 對方球員不爽、激動抗議 */
    pAfter(2.2, () => { hideHawk(); finish(!call.strike); });
  } else { argCoachOut(false); toast('維持原判', '#ffe08a', '#c60'); say('主審不為所動，維持原判。'); pAfter(1.0, () => { hideHawk(); finish(call.strike); }); }
}
/* ---------------- 球員替換 / 傷退 ---------------- */
function pickSub(side, pos, forRunner) {
  const t = G.teams[side]; const c = t.bench.filter(b => !b.out); if (!c.length) return null;
  const sc = b => { const pen = fitPenalty(b.nat, pos); return (b.con * .45 + b.pow * .25 + b.spd * (forRunner ? .6 : .1) + b.eye * .1) * (1 - pen * 1.3); };
  c.sort((a, b) => sc(b) - sc(a)); return c[0];
}
function subInto(side, old, sub, why) {
  const t = G.teams[side], i = t.lineup.indexOf(old); if (i < 0) return null;
  if (!sub) {                                                       // 板凳空了：臨時找人頂
    sub = genBatter(.7, old.pos, 99, old.slot || 5); sub.name = '臨時替補'; sub.nat = old.pos; sub.con = 52; sub.pow = 40; sub.spd = 55; sub.eye = 50; sub.fld = 50; sub.arm = 55; sub.out = false;
  } else t.bench.splice(t.bench.indexOf(sub), 1);
  setPos(sub, old.pos);
  old.out = true; (t.retired || (t.retired = [])).push(old); t.lineup[i] = sub; sub.slot = old.slot;
  if (side === 1 - G.half && old.pos !== 'DH' && E.F[old.pos]) swapFielderRig(old.pos, sub);
  return sub;
}
function swapFielderRig(pos, pl) {
  const f = E.F[pos]; if (!f) return; const st = teamStyle(1 - G.half); disposeRig(f.rig);
  const rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, glove: true, pl, catcher: pos === 'C' }); scene.add(rig.root); rig.root.position.set(f.x, 0, f.z); f.rig = rig; f.pl = pl; rig.ready = pos !== 'C'; faceRig(rig, 0, 0);
  if (pos === 'C') { rig.anim = { name: 'crouch', t: 0, dur: 1e9, opt: { hold: true } }; ghostRig(rig, GHOST_OP); }
}
const FIELD_INJ = ['奮力飛撲接球，手腕著地扭傷', '追球衝撞外野全壘打牆，肩膀受傷', '急停轉身瞬間腳踝扭到', '接球瞬間手指遭球直接撞擊挫傷', '與隊友相撞，膝蓋疼痛站不起來'];
function maybeInjureFielder(f) {
  if (!G.evt || !f || f.pos === 'P' || f.pl.out || !PL) return;
  const wall = (PL.sim && PL.sim.wallHit && Math.hypot(f.x, f.z) > 55 * FIELD_K) || (PL.plan && PL.plan.robHR);
  const dv = PL.plan && PL.plan.dive, dd = DEFAULT_POS[f.pos], far = dd && dist2(f.x, f.z, dd.x, dd.z) > 26 * FIELD_K;
  if (!dv && !wall && !far) return;
  const base = wall ? (PL.plan && PL.plan.robHR ? .075 : .045) : dv ? .03 : .0028;
  const p = base * (1 + (80 - (f.pl.fld || 60)) * .01) * durMul(f.pl) * (G.evt === 2 ? 1.9 : 1) * stormMul();
  if (Math.random() < p) {
    f.pl.out = true; G.injQ.push({ type: 'field', side: 1 - G.half, pl: f.pl, pos: f.pos, why: pick(far && !dv && !wall ? ['長距離追球急停，腳踝扭傷', '全力衝刺時大腿後側拉傷'] : FIELD_INJ) });
    f.rig.anim = { name: 'down', t: 0, dur: 1, opt: { hold: true } }; say(`<em>${f.pl.name}倒地了！</em>看起來是${pick(['手','腳','肩膀'])}受傷，趴著沒有起來…`); crowdCheer(0); flowSfx('whistle');
  }
}
function maybeInjurePitcher(p) {
  if (!G.evt || p.out) return; const side = 1 - G.half;
  const pr = (.00026 + Math.max(0, p.fatigue - 50) * .00007 + Math.max(0, p.pc - 95) * .0001) * durMul(p) * (G.evt === 2 ? 2.2 : 1) * stormMul();
  if (Math.random() < pr) { p.out = true; G.injQ.push({ type: 'pitch', side, pl: p, why: pick(['手肘突然傳來劇痛，抱著手臂蹲下', '投球瞬間肩膀拉傷，臉色發白', '大腿後側拉傷，一跛一跛']) }); }
}
function processInjuries(next) {
  if (G.over || G.forfeit >= 0) return;
  const e = G.injQ.shift(); if (!e) { next(); return; }
  const ttl = { pitch: '投手受傷退場！', run: '跑者受傷退場！', bat: '打者受傷退場！' }[e.type] || '野手受傷退場！';
  injCutscene(ttl, `${sideName(e.side)}　${e.pl.name}　${e.why}，需要換人！`, 2.8, () => {
    if (e.type === 'pitch') { if (G.teams[e.side].pitchers[G.teams[e.side].cur] === e.pl) removePitcher(e.side, 'injury'); }
    else if (e.type === 'run' || e.type === 'bat') { const sub = pickSub(e.side, e.pl.pos, e.type === 'run'), s2 = subInto(e.side, e.pl, sub); if (s2) { if (e.r) { e.r.pl = s2; e.r.spd = (5.6 + s2.spd * .036) * MOVEK * RUN_SLOW; e.r.rig.limp = 0; e.r.rig.anim = null; } say(`${sideName(e.side)}換人：${s2.name} ${e.type === 'run' ? '代跑' : '上場'}`); } }
    else { const sub = pickSub(e.side, e.pos), s2 = subInto(e.side, e.pl, sub); if (s2) { say(`${sideName(e.side)}換人：${e.pos} ${s2.name} 上場補位`); } }
    updatePlayerBoxes(); if (!G.over) after(.6, () => processInjuries(next));
  });
}
function injCutscene(title, detail, sec, cb) {
  const o = $('injOv'); $('injT').textContent = title; $('injD').textContent = detail; o.classList.remove('hide'); flowSfx('whistle'); toast('傷退', '#fff', '#e44');
  say(`<em>${title}</em> ${detail}`);
  after(sec, () => { o.classList.add('hide'); cb(); });
}
/* ---------------- 投手管理（被驅逐/受傷的投手不可再上；沒人可用 → 沒收比賽） ---------------- */
function availPitchers(side) { const t = G.teams[side]; return t.pitchers.map((p, i) => ({ p, i })).filter(o => !o.p.out && !o.p.used && o.i !== t.cur); }
function chooseReliever(side, nextBatter) {
  const c = availPitchers(side); if (!c.length) return -1;
  const diff = G.score[side] - G.score[1 - side], late = G.inning >= G.innings - 1;
  const sc = o => { const p = o.p; let s = p.ctl * .35 + p.kmh * .4 + p.pitches.length * 2 + (100 - p.fatigue) * .1;
    if (p.role === 'SP') s -= 28; if (p.role === 'CL') s += (late && diff > 0 && diff <= 3) ? 40 : -26;
    if (nextBatter && p.hand !== nextBatter.hand && nextBatter.hand !== 'S') s += 5 * (nextBatter.hand === 'L' && p.hand === 'L' ? 2 : 1); return s + Math.random() * 3; };
  c.sort((a, b) => sc(b) - sc(a)); return c[0].i;
}
function removePitcher(side, why) {
  const t = G.teams[side]; const p = t.pitchers[t.cur]; p.out = true; p.used = true;
  const ni = chooseReliever(side, side === 1 - G.half ? curBatter() : null);
  if (ni < 0) { doForfeit(side, why, p); return false; }
  changePitcher(side, ni, true); say(`${sideName(side)}由 <em>${t.pitchers[ni].name}</em> 緊急接替登板`); return true;
}
function doForfeit(side, why, p) {
  if (G.over || G.forfeit >= 0) return; G.forfeit = side; G.phase = 'forfeit'; PT = null; clearPlay(); tweens.length = 0; setBall({ x: 0, y: 0, z: 0 }, false);
  const wh = why === 'eject' ? '被驅逐出場' : why === 'injury' ? '受傷退場' : '無法再投球';
  say(`<em>${sideName(side)}已經沒有任何投手可以上場！</em>最後一位投手 ${p.name} ${wh}，依規則判定沒收比賽！`);
  toast('沒投手了！沒收比賽', '#fff', '#e22'); flowSfx('whistle'); flashScreen(.4); EV.abs = null; absEndMark(false); $('absPanel').classList.add('hide'); hideHawk();
  after(3.6, () => endGame());
}
/* ---------------- 觸身球事件 ---------------- */
const HBP_PART = { head: { n: '頭部', pain: 3.8, inj: .20 }, torso: { n: '肋骨', pain: 2.5, inj: .08 }, arm: { n: '手臂', pain: 1.9, inj: .07 }, hand: { n: '手腕', pain: 2.0, inj: .11 },
  thigh: { n: '大腿', pain: 1.9, inj: .05, leg: .85 }, knee: { n: '膝蓋', pain: 2.7, inj: .09, leg: .72 }, foot: { n: '腳踝', pain: 2.3, inj: .08, leg: .78 } };
const HBP_WHY = { head: ['頭部遭球直接擊中，倒地後頭暈目眩無法起身', '頭盔側面被砸中，眼神渙散需要攙扶'], torso: ['肋骨被球砸中，痛到蜷縮在地', '背部中彈，呼吸困難無法起身'], arm: ['球砸在手肘上，手臂麻到抬不起來', '前臂被擊中，疑似骨裂'], hand: ['球打在手腕上，疑似骨折跡象', '手指被砸中，痛到甩著手'],
  thigh: ['大腿被擊中，嚴重瘀血無法行走'], knee: ['觸身球擊中膝蓋，疑似韌帶受傷'], foot: ['腳踝被球砸中，完全無法承重'] };
/* ---------- 觀眾丟垃圾抗議（惡意觸身球驅逐投手時）：紙杯、紙團、寶特瓶從看台飛向投手丘，落地彈跳後散落場上，之後慢慢消失 ---------- */
const TRASH = []; let TRASH_Q = null;
function clearTrash() { for (const t of TRASH) { try { scene.remove(t.m); } catch (e) { } } TRASH.length = 0; TRASH_Q = null; }
function trashProtest() {
  if (G.mode !== 'play') return;
  TRASH_Q = { left: 46, gap: 0, t: 0 };
  say('<em>觀眾氣炸了！</em>看台上開始往場內丟垃圾，抗議惡意觸身！'); toast('觀眾丟垃圾抗議！', '#fff', '#b33');
  crowdCheer(0); try { flowSfx('out', .9); } catch (e) { }
}
const TRASH_KINDS = [
  () => new THREE.Mesh(new THREE.CylinderGeometry(.07, .05, .13, 8), new THREE.MeshPhongMaterial({ color: Math.random() < .5 ? 0xf2f2f2 : 0xd83a3a })),
  () => new THREE.Mesh(new THREE.IcosahedronGeometry(.09, 0), new THREE.MeshPhongMaterial({ color: 0xf4f4ee, flatShading: true })),
  () => new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, .27, 8), new THREE.MeshPhongMaterial({ color: 0x5aa8e8, transparent: true, opacity: .8 })),
  () => new THREE.Mesh(new THREE.BoxGeometry(.2, .12, .14), new THREE.MeshPhongMaterial({ color: Math.random() < .5 ? 0xe8c060 : 0x7ac870 }))
];
function spawnTrash() {
  const m = TRASH_KINDS[Math.floor(Math.random() * TRASH_KINDS.length)](), sg = Math.random() < .5 ? -1 : 1, tz = -4 - Math.random() * 18;
  const sx = sg * (Math.abs(tz) + 7 + Math.random() * 9), sy = 3.5 + Math.random() * 3.5, sz = tz + (Math.random() - .5) * 6;
  const ex = (Math.random() - .5) * 6, ez = MOUND.z + (Math.random() - .5) * 6, T = .9 + Math.random() * .6;
  m.position.set(sx, sy, sz); scene.add(m);
  TRASH.push({ m, x: sx, y: sy, z: sz, vx: (ex - sx) / T, vz: (ez - sz) / T, vy: (0.1 - sy + 4.9 * T * T) / T, rx: 6 + Math.random() * 8, rz: 4 + Math.random() * 7, t: 0, rest: 0, bn: 0 });
}
function updateTrash(dt) {
  const Q = TRASH_Q;
  if (Q) { Q.t += dt; Q.gap -= dt; while (Q.left > 0 && Q.gap <= 0) { spawnTrash(); Q.left--; Q.gap += .04 + Math.random() * .09; } if (Q.left <= 0) TRASH_Q = null; }
  for (let i = TRASH.length - 1; i >= 0; i--) {
    const p = TRASH[i]; p.t += dt;
    if (p.rest > 0 || p.y <= .06 && Math.abs(p.vy) < .6) { p.rest += dt; const k = Math.max(0, 1 - 5 * dt); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.z += p.vz * dt; p.y = .06; p.m.position.set(p.x, p.y, p.z); if (p.rest > 7) { const u = clamp((p.rest - 7) / 1.2, 0, 1); p.m.scale.setScalar(1 - u); if (u >= 1) { scene.remove(p.m); TRASH.splice(i, 1); } } continue; }
    p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < .06) { p.y = .06; if (Math.abs(p.vy) > .8 && p.bn < 3) { p.vy *= -.35; p.vx *= .6; p.vz *= .6; p.bn++; p.rx *= .6; p.rz *= .6; if (p.bn === 1 && Math.random() < .3) { try { flowSfx('bounce', .35); } catch (e) { } } } else { p.vy = 0; p.rest = .001; } }
    p.m.position.set(p.x, p.y, p.z); if (p.vy !== 0) { p.m.rotation.x += p.rx * dt; p.m.rotation.z += p.rz * dt; }
  }
}
/* ---------- 主審驅逐出場：主審吹哨＋舉手勢＋紅牌＋大字幕，被驅逐者再走回休息室 ---------- */
let EJ_CARD = null;
function ejectScene(info, cb) {
  info = info || {}; const e = $('ejectBanner'), um = E.ump;
  if (e) { e.querySelector('.ej-s').textContent = `${info.role || ''} ${info.name || ''}${info.why ? '　' + info.why : ''}`.trim(); e.classList.remove('hide', 'show'); void e.offsetWidth; e.classList.add('show'); clearTimeout(ejectScene.h); ejectScene.h = setTimeout(() => e.classList.add('hide'), 2750); }
  toast('驅逐出場！', '#fff', '#e22'); flowSfx('whistle'); flowSfx('out', .9); flashScreen(.3); CAMC.shake = Math.max(CAMC.shake || 0, .25); crowdCheer(1.2);
  if (um) {
    um.anim = { name: 'eject', t: 0, dur: 2.2, opt: {} };
    um.root.traverse(o => { if (o.isMesh && o.material && o.material.transparent && o.material.opacity < .9) { o._ejOp = o.material.opacity; o.material.opacity = .95; } });      // 主審平時半透明：驅逐時變清楚
    try {
      if (EJ_CARD) scene.remove(EJ_CARD.m);
      const m = new THREE.Mesh(new THREE.BoxGeometry(.42, .6, .03), new THREE.MeshBasicMaterial({ color: 0xe00000 })); m.position.set(um.root.position.x, 3.2, um.root.position.z); scene.add(m); EJ_CARD = { m, t: 0 };
    } catch (err) { }
    setTimeout(() => { um.root.traverse(o => { if (o._ejOp != null) { o.material.opacity = o._ejOp; o._ejOp = null; } }); if (EJ_CARD) { scene.remove(EJ_CARD.m); EJ_CARD = null; } }, 2300);
  }
  if (cb) after(2.0, cb);
}
function updateEjectCard(dt) { const c = EJ_CARD; if (!c || !E.ump) return; c.t += dt; const u = Math.min(1, c.t / .25); c.m.position.set(E.ump.root.position.x + .35, 2.6 + .6 * u + Math.sin(c.t * 9) * .08, E.ump.root.position.z); c.m.rotation.z = Math.sin(c.t * 9) * .25 - .2; c.m.scale.setScalar(.3 + .7 * u); }
function ejectWalk(side, cb) {      // 被驅逐的投手低頭走回休息室
  const f = E.F.P; if (!f || !f.rig) { cb(); return; }
  const sx = side === 1 ? 19 : -19; E.walk = { f, rig: f.rig, t: 0, tx: sx, tz: -7, cb, sp: 4.9, x0: f.x, z0: f.z }; f.rig.anim = null; f.wait = 0; f.hold = 0;
  say(`<em>${f.pl ? f.pl.name : '投手'}</em>被驅逐，低著頭走回休息室…`);
}
function updateEjectWalk(dt) {
  const W = E.walk; if (!W) return; W.t += dt; const f = W.f, d = dist2(f.x, f.z, W.tx, W.tz);
  if (d > .8 && W.t < 6.5) { f.tx = W.tx; f.tz = W.tz; f.sp = W.sp; f.wait = 0; f.hold = 0; }      // 交給 moveFielder 帶著走（有跑步／走路動畫、自動轉身）
  else { f.v = 0; f.rig.run = 0; f.x = W.x0; f.z = W.z0; f.tx = f.x; f.tz = f.z; E.walk = null; W.cb(); }      // 走到休息室：座標還給投手丘，再由接替的投手上場
}
function hbpEvent(pt) {
  const p = pt.p, b = curBatter(), side = 1 - G.half, T = G.teams[side], part = pt.hbpPart || 'torso', I = HBP_PART[part], K = G.evt === 2 ? 1.7 : 1, head = part === 'head';
  p.hbp++; G.hbpN[side]++; T.hbpTension++; adjustTilt(p, 8);
  const streak = p.hbpAt != null && G.pitchNo - p.hbpAt <= 24; p.hbpAt = G.pitchNo;       // 同一投手連續兩次觸身
  if (!G.evt) { awardBase('HBP'); return; }
  const streakEj = streak && Math.random() < .25 + (head ? .2 : 0) + (T.warned ? .15 : 0) + Math.max(0, T.hbpTension - 2) * .05;
  const ko = head && !b.isPitcherBat && Math.random() < clamp((.09 + Math.max(0, pt.kmh - 135) * .004 + Math.max(0, (pt.lv || 3) - 4) * .01) * K, 0, .4);      // 頭部觸身：球速越快、球威（變化等級）越高，越容易直接昏倒      // 頭部被打中：有機會直接昏倒
  // 惡意觸身球：同一投手累積 3 次、頭部被打中 2 次、警告後再中、或高速頭部觸身 → 直接驅逐
  const cnt = G.hbpN[side], reckless = p.hbp >= 2 && (streakEj || (ko && Math.random() < .25) || p.hbp >= 3 || (head && p.hbp >= 2) || (T.warned && cnt >= 3) || (head && pt.kmh >= 148 && T.hbpTension >= 3));      // 同一投手只投出第一顆觸身球：一律不算惡意
  if (!reckless && !T.warned && cnt >= 2) { T.warned = true; say('<em>主審對雙方球隊發出警告：再有觸身球將直接驅逐投手！</em>'); toast('警告！', '#fff', '#c60'); }
  const inj = b.isPitcherBat ? 0 : (I.inj * .3 + Math.max(0, pt.kmh - 148) * .0012) * K;
  const ang = clamp((.07 + (T.hbpTension - 1) * .08 + (b.pow > 85 ? .06 : 0) + (pt.kmh > 148 ? .05 : 0) + (head ? .14 : 0) + (lateGame() && Math.abs(runDiff(G.half)) <= 1 ? .05 : 0) + (G.hbpN[1 - side] > 0 ? .06 : 0)) * K, 0, .85);
  const finish = () => {
    if (G.over) return;
    if (reckless) {
      toast('惡意觸身球！', '#fff', '#e22'); flowSfx('out'); G.log.push('惡意觸身驅逐'); p.hbpBrawl = true;
      say(`<em>主審認定 ${p.name} ${streak ? '連續觸身' : '多次觸身'}、有惡意，驅逐出場！</em>`);
      ejectScene({ role: '投手', name: p.name, why: streak ? '連續觸身・惡意傷人' : '多次觸身・惡意傷人' });
      after(.8, () => { try { trashProtest(); } catch (e) { console.error(e); } });
      after(1.6, () => pitcherRage(2.2, () => ejectWalk(side, () => { if (G.over) return; if (!removePitcher(side, 'eject')) return; updatePlayerBoxes(); after(.9, () => { if (!G.over) awardBase('HBP'); }); }))); return;
    }
    awardBase('HBP');
  };
  // 傷勢程度 sev（0～1）：球速、球種等級（球威）、被打中的部位決定；重傷（會退場）一律 ≥ .85
  const sev0 = clamp(.12 + clamp((pt.kmh - 100) / 55, 0, 1) * .45 + clamp(((pt.lv || 3) - 2) / 5, 0, 1) * .15 + ({ head: .3, torso: .12, arm: .05, hand: .1, thigh: .04, knee: .12, foot: .08 }[part] || .08) + (Math.random() - .5) * .14, 0, 1);
  let sev = sev0;
  const down = sv => {      // 倒地／痛苦動作：依部位＋傷勢的 hbpPain 動畫＋可能流血
    if (sv != null) sev = sv;
    if (E.bat) {
      const rg = E.bat.rig, li = hbpLimb(rg, part, pt.fx); rg.run = 0;
      rg.anim = { name: 'hbpPain', t: 0, dur: 1e9, opt: { hold: true, part, sev, li } };
      try { if (cosmeticOK()) { hbpBleed(rg, part, li, sev); if (sev > .6) CAMC.shake = Math.max(CAMC.shake || 0, .06 + sev * .08); } } catch (e) { console.error(e); }
    }
    crowdCheer(0); flowSfx('whistle');
  };
  if (ko) {                                         // 昏倒：醫護人員＋擔架上場，送醫急救，不能再上場
    try { if (E.bat && cosmeticOK()) hbpBleed(E.bat.rig, 'head', 1, 1); } catch (e) { }
    koScene(b, pt, () => injCutscene('打者昏倒，送醫急救！', `${b.name}　頭部遭球直接擊中、失去意識，已由擔架抬出場外送醫急救，不得再上場！`, 3.4, () => {
      b.hospital = true; const old = b, sub = pickSub(G.half, old.pos, true), s2 = subInto(G.half, old, sub);
      if (E.bat) { E.bat.rig.anim = null; if (s2) E.bat.pl = s2; } if (E.F.P && E.F.P.rig) E.F.P.rig.anim = null; medicLeave();
      say(`${s2 ? '代跑／代打 ' + s2.name + ' 上場' : '換人'}。昏倒的打者仍判上一壘，${b.name}已被送往醫院`); updatePlayerBoxes(); G.log.push('昏倒送醫'); after(1.4, finish);
    })); return;
  }
  const r = Math.random();
  if (r < inj) {                                   // 重傷：倒地痛苦起不了身，必須退場
    const why = pick(HBP_WHY[part]); down(Math.max(sev0, .85)); say(`<em>${b.name}被球砸中${I.n}！</em>倒在地上痛苦翻滾，遲遲起不了身…`);
    after(1.8, () => injCutscene('打者被球擊傷！', `${b.name}　${why}，必須退場！`, 2.8, () => {
      const old = b, sub = pickSub(G.half, old.pos, true), s2 = subInto(G.half, old, sub);
      if (E.bat && s2) E.bat.pl = s2; say(`${s2 ? '代跑／代打 ' + s2.name + ' 上場' : '換人'}。受傷的打者仍判上一壘`); updatePlayerBoxes(); after(.8, finish);
    })); return;
  }
  if (r < inj + ang) { pt.reckless = reckless; startBrawl(pt, ang); return; }
  // 一般觸身：依部位倒地疼痛，再起身上壘；腿部被打到會跛行、甚至永久降低跑速
  down(sev0); const pain = I.pain * (.85 + Math.random() * .4) * (.6 + .8 * sev0); if (adjustMood) adjustMood(b, head ? -12 : -6);
  say(`<em>${b.name}被球砸中${I.n}！</em>${head ? '倒地抱頭，全場一片安靜…' : '痛得倒在地上翻滾…'}`);
  after(pain, () => {
    if (G.over) return; let leg = false; if (E.bat) E.bat.rig.anim = null;
    if (I.leg) {
      leg = true; b.limpKey = G.inning * 2 + G.half; b.limpMul = I.leg;
      if (Math.random() < (part === 'knee' ? .5 : .32) * K) { b.injLeg = 1; b.spd = Math.max(30, Math.round(b.spd * .8)); say(`<em>${b.name}傷到${I.n}，跑速明顯下降了！</em>`); }
      else say(`${b.name}勉強起身，一跛一跛地走向一壘…`);
    } else if (head) say(`${b.name}被攙扶起身，仍有點頭暈。`);
    try { if (cosmeticOK()) { if (E.bat && Math.random() < ang * 3) faceEmote(E.bat.rig, 'angry', 1.8); if (E.F.P && Math.random() < (reckless ? .1 : .55)) emote(E.F.P.rig, 'capadj', 1.0, { hand: p.hand === 'R' ? 1 : -1 }, true); } } catch (e) { }      // 起身後：打者瞪向投手；投手摘帽致歉
    // 電腦隊：腿傷或傷勢明顯時自動換代跑；玩家隊需自行用「代打／代跑」換人
    if (leg && G.human !== G.half && !b.isPitcherBat) {
      const close = lateGame() && Math.abs(runDiff(G.half)) <= 2, want = b.injLeg ? .92 : close ? .6 : .35;
      if (Math.random() < want) { const sub = pickSub(G.half, b.pos, true); if (sub && sub.spd > b.spd) { const s2 = subInto(G.half, b, sub); if (E.bat && s2) { E.bat.pl = s2; say(`${sideName(G.half)}換上 <em>${s2.name}</em> 代跑`); toast('代跑', '#fff', '#39f'); G.log.push('代跑'); updatePlayerBoxes(); } } }
    } else if (leg && G.human === G.half) toast('球員腿部受傷，可在壘上用「代打／代跑」換人', '#fff', '#c60');
    finish();
  });
}
/* ---------------- 板凳清空衝突 ---------------- */
function mkBrawlExtra(side, i) {
  const st = teamStyle(side); const rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, helmet: false }); scene.add(rig.root);
  const dir = side === 1 ? 1 : -1; rig.root.position.set(dir * 24 + rnd() * 2, 0, -5 + (i % 8) * 1.5); rig.run = 1.6;
  return { rig, side, x: rig.root.position.x, z: rig.root.position.z, tx: (Math.random() - .5) * 5.4, tz: MOUND.z + (Math.random() - .5) * 5.4, arr: false };
}
/* ---------- 血跡：臉上血痕、地上血漬 ---------- */
const BLOOD = { splats: [], mat: new THREE.MeshBasicMaterial({ color: 0xa80808 }) };
function addBloodFace(rig) { if (!rig || !rig.head || rig._blood) return; const g = new THREE.Group(); for (const q of [[.14, -.12, .475, .15, .2], [-.2, .02, .47, .1, .15], [0, -.3, .45, .22, .07], [-.05, .18, .48, .06, .14]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(q[3], q[4]), BLOOD.mat); m.position.set(q[0], q[1], q[2]); g.add(m); } rig.head.add(g); rig._blood = g; }
function removeBloodFace(rig) { if (rig && rig._blood && rig.head) { rig.head.remove(rig._blood); rig._blood = null; } }
function addBloodSplat(x, z, sz) { return; /* 已停用：不再產生地上血泊 */ 
   const m = new THREE.Mesh(new THREE.CircleGeometry(sz, 10), new THREE.MeshBasicMaterial({ color: 0x7a0a0a, transparent: true, opacity: .85, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .07 + Math.random() * .01, z); scene.add(m); BLOOD.splats.push(m); if (BLOOD.splats.length > 80) scene.remove(BLOOD.splats.shift()); }
function clearBlood() { BLOOD.splats.forEach(m => scene.remove(m)); BLOOD.splats.length = 0; }

/* ---------- v1.1.25：觸身球受傷流血（傷口血痕＋血滴＋噴濺），血痕留在該球員身上直到他的 rig 被換掉 ---------- */
const _hbV = new THREE.Vector3(), _hbV2 = new THREE.Vector3();
function hbpLimb(rig, part, fx) {      // 被打中的是左邊（+1，rig.armL／legL）還是右邊（-1）：看哪一隻在世界座標裡離球的落點 x 比較近（左打者身體是鏡像，所以不能用固定左右）
  const nodes = (part === 'arm' || part === 'hand') ? [rig.armL, rig.armR] : (part === 'thigh' || part === 'knee' || part === 'foot') ? [rig.legL, rig.legR] : null; if (!nodes || !nodes[0] || !nodes[1]) return 1;
  rig.root.updateMatrixWorld(true); nodes[0].getWorldPosition(_hbV); nodes[1].getWorldPosition(_hbV2); return Math.abs(_hbV.x - fx) <= Math.abs(_hbV2.x - fx) ? 1 : -1;
}
const HBP_SPOT = { head: [null, 0, .02], torso: ['body', .9, .3], arm: ['arm', -.3, .1], hand: ['arm', -.56, .08], thigh: ['leg', -.16, .1], knee: ['leg', -.42, .1], foot: ['leg', -.55, .12] };
function hbpWorld(rig, part, li, out) {      // 傷處的世界座標（噴血、鏡頭用）
  const sp = HBP_SPOT[part] || HBP_SPOT.torso; rig.root.updateMatrixWorld(true);
  const node = part === 'head' ? rig.head : sp[0] === 'body' ? rig.body : sp[0] === 'arm' ? (li > 0 ? rig.armL : rig.armR) : (li > 0 ? rig.legL : rig.legR);
  out.set(0, sp[1], sp[2]); node.localToWorld(out); return out;
}
function addBloodWound(rig, part, li, sev) {      // 傷口：貼在該部位上的血漬（大小依傷勢）＋往下流的血痕
  if (!rig) return; if (!rig._wounds) rig._wounds = [];
  const sp = HBP_SPOT[part] || HBP_SPOT.torso, node = part === 'head' ? rig.head : sp[0] === 'body' ? rig.body : sp[0] === 'arm' ? (li > 0 ? rig.armL : rig.armR) : (li > 0 ? rig.legL : rig.legR), g = new THREE.Group();
  const R = .05 + sev * .07, n = 2 + Math.round(sev * 3);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(R * (1 - i * .12), 8, 6), BLOOD.mat); m.scale.z = .3; m.position.set((Math.random() - .5) * R * 2.2, (Math.random() - .5) * R * 2.2, 0); g.add(m); }
  const nd = Math.round(1 + sev * 3);
  for (let i = 0; i < nd; i++) { const len = .1 + sev * .3 * (.5 + Math.random() * .5), d = new THREE.Mesh(new THREE.BoxGeometry(.022, len, .02), BLOOD.mat); d.position.set((i - (nd - 1) / 2) * R * .8, -len / 2 - R * .4, .004); g.add(d); }
  if (part === 'head') { g.position.set(li * .13, .16, .5); g.rotation.y = li * .26; g.scale.setScalar(.9); }
  else if (part === 'torso') { g.position.set(-.1 * li, sp[1], .29 * (rig.vis ? rig.vis.d : 1) + .03); }
  else { g.position.set(0, sp[1], sp[2] + .04); }
  node.add(g); rig._wounds.push(g);
}
function removeHbpWounds(rig) { if (rig && rig._wounds) { rig._wounds.forEach(g => g.parent && g.parent.remove(g)); rig._wounds = null; } }
function bloodSpray(rig, part, li, sev) {      // 傷處噴出血滴：重傷噴得多、頭部最明顯
  const p = hbpWorld(rig, part, li, new THREE.Vector3()), n = Math.round(2 + sev * 8);
  for (let i = 0; i < n; i++) after(i * .045, () => { try { spawnBurst(p.x + (Math.random() - .5) * .45, p.y + Math.random() * .35 - .05, p.z + Math.random() * .3, .1 + Math.random() * .16 + sev * .08, '#b00808'); } catch (e) { } });
}
function hbpBleed(rig, part, li, sev) {      // 流血判定：頭部較易流血；其他部位要夠重；重傷一定流血
  const bleed = part === 'head' ? sev > .3 : (sev > .55 && Math.random() < .35 + sev * .6) || sev > .85;
  if (!bleed) return false;
  if (part === 'head' && sev > .5) addBloodFace(rig);
  addBloodWound(rig, part, li, sev); bloodSpray(rig, part, li, sev); return true;
}
/* ---------- 頭部觸身昏倒：醫護人員＋擔架上場，送醫急救 ---------- */
function koScene(b, pt, done) {
  const P = E.F.P, bd = E.bat; if (!bd) { done(); return; }
  bd.rig.run = 0; bd.rig.anim = { name: 'ko', t: 0, dur: 1e9, opt: { hold: true } }; if (P && P.rig) P.rig.anim = { name: 'kneel', t: 0, dur: 1e9, opt: { hold: true } };
  toast('打者昏倒！', '#fff', '#e22'); flowSfx('whistle'); crowdCheer(0); CAMC.shake = .15; adjustTilt(pt.p, 25);
  say(`<em>${b.name}被球砸中頭部，整個人倒在地上一動也不動！</em>全場鴉雀無聲，醫護人員緊急衝上場…`);
  const sx = G.half === 1 ? 24 : -24, list = [];
  for (let i = 0; i < 3; i++) { const rig = makeChibi({ jersey: '#f4f4f4', pants: '#2a5ca8', cap: '#f4f4f4', belt: '#222' }); scene.add(rig.root); const z0 = -6 + i * 1.4; rig.root.position.set(sx, 0, z0); rig.run = 1.8; list.push({ rig, x: sx, z: z0, tx: bd.x + (i - 1) * .9 + (bd.side > 0 ? -.4 : .4), tz: bd.z + .9 - (i === 1 ? .5 : 0), arr: false }); }
  const st = new THREE.Mesh(new THREE.BoxGeometry(2.4, .12, .7), new THREE.MeshLambertMaterial({ color: 0xdcdcdc })); st.position.set(sx, .35, -4.5); scene.add(st);
  const crM = new THREE.MeshBasicMaterial({ color: 0x2aa84a }); for (const d of [[.3, .02, .08], [.08, .02, .3]]) { const cr = new THREE.Mesh(new THREE.BoxGeometry(d[0], d[1], d[2]), crM); cr.position.set(.9, .07, 0); st.add(cr); }
  E.medic = { list, st, sx, state: 'in', t: 0, bx: bd.x + (bd.side > 0 ? -1.1 : 1.1), bz: bd.z + .2, done, P, vic: null, vw: null, hid: null, gone: false, trip: 0, g1: false, g2: false };
}
function medicLeave() { const M = E.medic; if (!M) return; if (M.gone) { clearMedic(); return; } M.state = 'out'; M.t = 0; for (const m of M.list) { m.tx = M.sx; m.tz = -6; m.arr = false; m.rig.anim = null; m.rig.run = 1.5; } }
function clearMedic() { const M = E.medic; if (!M) return; for (const m of M.list) scene.remove(m.rig.root); scene.remove(M.st); if (M.hid && M.hid.root) M.hid.root.visible = true; E.medic = null; }
/* 醫護把昏倒的打者抬上擔架，沿途出現搞笑橋段（絆倒晃動、打者忽然舉手比讚又倒回去），再抬出場外 */
function medicLoad(M) {
  const bd = E.bat; if (!bd) { medicFinish(M); return; }
  const st = teamStyle(G.half), vr = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, helmet: true, pl: bd.pl });
  if (vr.root.children[0]) vr.root.children[0].visible = false;                 // 腳下陰影不要跟著躺平
  vr.root.rotation.y = -Math.PI / 2; const vw = new THREE.Group(); vw.add(vr.root); vw.rotation.z = -Math.PI / 2; vw.position.set(-1.1, 1.0, 0); M.st.add(vw);
  M.vic = vr; M.vw = vw; M.hid = bd.rig; bd.rig.root.visible = false;
  for (const m of M.list) { m.rig.anim = null; m.rig.run = 0; }
  M.state = 'load'; M.t = 0; flowSfx('mitt', .7);
  say(`<em>醫護人員小心翼翼地把${bd.pl.name}抬上擔架…</em>`);
}
function medicFinish(M) {
  for (const m of M.list) scene.remove(m.rig.root); scene.remove(M.st);
  M.gone = true; M.state = 'gone'; const f = M.done; M.done = null; f && f();
}
function medicCarry(M, dt) {
  const st = M.st, sp = st.position, tx = M.sx, tz = -4.5, dx = tx - sp.x, dz = tz - sp.z, d = Math.hypot(dx, dz);
  if (d < .7 || M.t > 11) { medicFinish(M); return; }
  const ux = dx / d, uz = dz / d, spd = M.trip > 0 ? 1.0 : 3.5, k = Math.min(d, spd * dt);
  sp.x += ux * k; sp.z += uz * k; st.rotation.y = Math.atan2(-uz, ux);
  if (M.trip > 0) { M.trip -= dt; const w = Math.sin(M.t * 24) * .34 * clamp(M.trip / .9, 0, 1); st.rotation.z = w; st.rotation.x = w * .6; if (M.trip <= 0) { st.rotation.z = 0; st.rotation.x = 0; const fm = M.list[2]; fm.rig.anim = null; } }
  else { st.rotation.z = Math.sin(M.t * 7) * .02; st.rotation.x = 0; }
  const put = (m, f, lat, run) => { m.x = sp.x + ux * f - uz * lat; m.z = sp.z + uz * f + ux * lat; m.rig.root.position.set(m.x, 0, m.z); faceRig(m.rig, tx, tz); m.rig.run = run; };
  const run = M.trip > 0 ? 0 : 1.5; put(M.list[0], -1.7, 0, run); put(M.list[2], 1.7, 0, M.trip > 0 ? 0 : 1.5); put(M.list[1], -3.2, .9, 1.6);
  if (!M.g1 && M.t > 1.0) {                       // 搞笑 1：前面的醫護絆倒，擔架劇烈晃動
    M.g1 = true; M.trip = .9; const fm = M.list[2]; fm.rig.anim = { name: 'down', t: 0, dur: 1, opt: { hold: true } };
    toast('哎呀！', '#fff', '#f90'); flowSfx('cheer', .7); crowdCheer(.6); CAMC.shake = .12;
    say('<em>抬擔架的醫護人員腳下一滑差點絆倒！</em>擔架劇烈晃動，打者差點滑下來…');
  }
  if (!M.g2 && M.t > 2.9 && M.vic) {              // 搞笑 2：昏倒的打者忽然舉手比讚，下一秒又倒回去
    M.g2 = true; M.vic.anim = { name: 'cheer', t: 0, dur: 1e9, opt: {} };
    toast('比讚！👍', '#fff27a', '#ff7a1a'); flowSfx('cheer', 1); crowdCheer(1.2);
    say('<em>昏倒的打者忽然舉起雙手比讚……</em>全場笑翻！');
    after(1.0, () => { if (M.vic) { M.vic.anim = null; } say('他又默默倒回擔架上，繼續被抬走…'); });
  }
}
function updateMedic(dt) {
  const M = E.medic; if (!M || M.gone) return; M.t += dt;
  for (const m of M.list) rigStep(m.rig, dt); if (M.vic) rigStep(M.vic, dt);
  const mv = (m, sp) => { const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz); if (d > .2) { const k = Math.min(d, sp * dt); m.x += dx / d * k; m.z += dz / d * k; m.rig.root.position.set(m.x, 0, m.z); faceRig(m.rig, m.tx, m.tz); return false; } m.rig.run = 0; return true; };
  if (M.state === 'in') {
    let all = true; M.list.forEach(m => { if (!m.arr) { if (mv(m, 6.6)) { m.arr = true; faceRig(m.rig, E.bat ? E.bat.x : 0, E.bat ? E.bat.z : 0); m.rig.anim = { name: 'kneel', t: 0, dur: 1e9, opt: { hold: true } }; } else all = false; } });
    const sp = M.st.position, dx = M.bx - sp.x, dz = M.bz - sp.z, d = Math.hypot(dx, dz); if (d > .2) { const k = Math.min(d, 6.4 * dt); sp.x += dx / d * k; sp.z += dz / d * k; all = false; }
    if (all) { M.state = 'tend'; M.t = 0; flowSfx('mitt', .6); }
  } else if (M.state === 'tend') {
    if (M.t > 1.5) medicLoad(M);
  } else if (M.state === 'load') {
    const u = clamp(M.t / .7, 0, 1); M.vw.position.y = .38 + .55 * (1 - u) * (1 - u) * Math.abs(Math.cos(u * 8));
    if (u >= 1) { M.vw.position.y = .38; M.state = 'carry'; M.t = 0; }
  } else if (M.state === 'carry') {
    medicCarry(M, dt);
  } else if (M.state === 'out') {
    let all = true; M.list.forEach(m => { if (!mv(m, 5.2)) all = false; });
    const sp = M.st.position, dx = M.sx - sp.x, dz = -4.5 - sp.z, d = Math.hypot(dx, dz); if (d > .2) { const k = Math.min(d, 4.6 * dt); sp.x += dx / d * k; sp.z += dz / d * k; all = false; }
    if (all) clearMedic();
  }
}
function pitcherRage(dur, cb) {
  const f = E.F.P; if (!f || !f.rig) { cb(); return; }
  E.rage = { f, t: 0, dur, cb, x0: f.x, z0: f.z, tx: -1.1, tz: MOUND.z + 8.5, bt: 0 };
  f.rig.anim = { name: 'rage', t: 0, dur: 1e9, opt: { hold: true } };
  toast('投手暴怒！', '#fff', '#e22'); flowSfx('cheer', 1.2); crowdCheer(1.2); CAMC.shake = .2;
  say(`<em>${f.pl ? f.pl.name : '投手'}氣炸了！</em>氣得跳腳，衝向本壘板和主審理論！`);
}
function updateRage(dt) {
  const R = E.rage; if (!R) return; R.t += dt; const f = R.f, u = clamp(R.t / 1.1, 0, 1), e = u * u * (3 - 2 * u);
  f.x = lerp(R.x0, R.tx, e); f.z = lerp(R.z0, R.tz, e); f.tx = f.x; f.tz = f.z; f.rig.root.position.set(f.x, 0, f.z); faceRig(f.rig, 0, 0);
  R.bt -= dt; if (R.bt <= 0) { R.bt = .33; spawnBurst(f.x + (Math.random() - .5) * .8, 2.3 + Math.random() * .5, f.z, .5, '#ff3020'); }
  if (R.t >= R.dur) { E.rage = null; f.x = R.x0; f.z = R.z0; f.tx = f.x; f.tz = f.z; f.rig.root.position.set(f.x, 0, f.z); f.rig.anim = null; f.rig.run = 0; faceRig(f.rig, 0, 0); R.cb(); }
}
function startBrawl(pt, anger) {
  G.brawlN++; G.phase = 'brawl'; const B = { kind: 'brawl', st: 'rush', t: 0, mash: 0, extras: [], pt, anger, dur: 3.6, batX: E.bat ? E.bat.x : 0, batZ: .35 };
  EV.brawl = B; $('brawlBanner').classList.remove('hide'); flowSfx('cheer', 1.8); crowdCheer(1.5); flashScreen(.25);
  for (let i = 0; i < 8; i++) { B.extras.push(mkBrawlExtra(0, i)); B.extras.push(mkBrawlExtra(1, i)); }
  const b = curBatter(), p = pt.p;
  say(`<em>觸身球！${b.name}不爽了，丟下球棒走向投手丘！</em>${p.name}也不甘示弱…雙方休息室全員衝出來了！！`); toast('板凳清空！', '#fff', '#e22');
  CAMC.mode = 'play'; lastFocus.set(0, 1.4, MOUND.z); CAMC.shake = .2;
  for (const pos of POS_LIST) { const f = E.F[pos]; if (pos === 'P') continue; f.tx = (Math.random() - .5) * 4.4; f.tz = MOUND.z + 1.5 + (Math.random() - .5) * 4; f.sp = 7.5; f.cover = null; f.hasBall = false; }
  const P = E.F.P; faceRig(P.rig, E.bat ? E.bat.x : 0, 1); P.rig.anim = { name: 'rage', t: 0, dur: 1e9, opt: { hold: true } };
  if (E.bat) { E.bat.rig.bat.visible = false; E.bat.rig.anim = null; E.bat.rig.run = 1.8; }
  after(1.9, () => beginMash());
}
function beginMash() {
  const B = EV.brawl; if (!B) return; B.st = 'mash'; B.t = 0; B.mash = 0;
  const humanBat = G.human === G.half, humanPit = G.human === 1 - G.half;
  B.humanSide = humanBat ? 'bat' : humanPit ? 'pit' : null;
  $('brawlBanner').textContent = '⚾ 觸身球！雙方球員衝出休息室，場面一片混亂！ ⚾';
  if (B.humanSide) { $('mashUi').classList.remove('hide'); $('mashTx').textContent = humanBat ? '連按【空白鍵】或連點滑鼠：衝向投手！' : '連按【空白鍵】或連點滑鼠：穩住隊友、壓住場面！'; $('mashBar').style.width = '0%'; }
  else say('兩隊球員在投手丘周圍推擠拉扯，裁判團努力拉開雙方…');
}
function registerMash() {
  const B = EV.brawl; if (!B) return; if (B.kind === 'protest') { B.mash += 1.5; B.idle = 0; return; }
  if (B.st === 'mash') { B.mash += 1.5; B.idle = 0; if (E.bat && G.human === G.half) E.bat.rig.root.position.y = .05; }
}
function updateBrawl(dt) {
  const B = EV.brawl; if (!B) return; B.t += dt;
  // 連按進度條：只要停手就快速掉回去，玩家必須持續狂按才能維持（電腦自動累積的一方不衰減）
  if (B.kind === 'protest' || (B.st === 'mash' && B.humanSide)) { B.idle = (B.idle == null ? 0 : B.idle) + dt; const dec = 4.0 + (B.idle > .3 ? 15 : 0) /* 集氣條下降速度（比以前快約三成） */; B.mash = Math.max(0, B.mash - dec * dt); }
  if (B.kind !== 'protest' && B.st === 'mash' && !B.humanSide) B.mash += dt * (B.cpuRate || (B.cpuRate = 4 + Math.random() * 11));      // 電腦對電腦：自動累積激烈程度
  if (B.kind === 'protest') {
    const pct = clamp(B.mash / 24, 0, 1); $('mashBar').style.width = pct * 100 + '%'; $('mashTx').textContent = pct < .3 ? '連點 / 連按空白鍵 來向主審抗議！' : pct < .8 ? '🔥 氣勢夠了！再激動一點，主審可能會改判！' : '⚠ 快過火了！再吵下去有被驅逐的風險！';
    if (B.t >= B.dur) { EV.brawl = null; $('mashUi').classList.add('hide'); const p = pct; if (vsOn()) vsProtEnd(B, p); else runProtest(B.team, B.call, B.finish, .15 + p * .85); }
    return;
  }
  // 打者衝向投手丘、外圍球員跑過來
  if (E.bat && B.st !== 'done') { const r = E.bat.rig, tx = -.7, tz = MOUND.z + 1.3, dx = tx - r.root.position.x, dz = tz - r.root.position.z, d = Math.hypot(dx, dz); if (d > .8) { const s = 7.5 * dt; r.root.position.x += dx / d * s; r.root.position.z += dz / d * s; faceRig(r, tx, tz); r.run = 1.8; } else { r.run = 0; r.anim = { name: 'scrum', t: 0, dur: 1e9, opt: { hold: true } }; } }
  for (const e of B.extras) { const r = e.rig, dx = e.tx - r.root.position.x, dz = e.tz - r.root.position.z, d = Math.hypot(dx, dz); if (d > .7) { const s = 7 * dt; r.root.position.x += dx / d * s; r.root.position.z += dz / d * s; faceRig(r, e.tx, e.tz); r.run = 1.6; } else if (!e.arr) { e.arr = true; r.run = 0; r.anim = { name: 'scrum', t: 0, dur: 1e9, opt: { hold: true } }; } }
  for (const pos of POS_LIST) { const f = E.F[pos]; if (pos === 'P') { if (B.t > 1.2 && (!f.rig.anim || f.rig.anim.name === 'rage')) f.rig.anim = { name: 'scrum', t: 0, dur: 1e9, opt: { hold: true } }; continue; } if (Math.hypot(f.tx - f.x, f.tz - f.z) < .4 && !f.rig.anim) f.rig.anim = { name: 'scrum', t: 0, dur: 1e9, opt: { hold: true } }; }
  if (B.st === 'mash') {
    const pct = clamp(B.mash / 26, 0, 1);
    if (B.humanSide) $('mashBar').style.width = pct * 100 + '%';
    const stage = pct >= .85 ? 3 : pct >= .6 ? 2 : pct >= .35 ? 1 : 0; if (stage > (B.stage || 0)) {
      B.stage = stage; CAMC.shake = .3 + stage * .14; flowSfx('cheer', 1 + stage * .3); crowdCheer(1.4); flashScreen(.18 + stage * .08);
      if (stage >= 1) { addBloodFace(E.bat && E.bat.rig); addBloodFace(E.F.P.rig); }
      B.extras.forEach((e, i) => { if (stage >= 2 && i % (stage === 2 ? 4 : 2) === 0) { e.arr = true; e.rig.run = 0; e.rig.anim = { name: 'writhe', t: 0, dur: 1e9, opt: { hold: true } }; } });
      if (stage === 3) { toast('場面失控！', '#fff', '#a00'); say('<em>拳頭、腳踢、場面一片混亂！球員一個接一個倒在地上！</em>'); }
    }
    B.bt = (B.bt || 0) - dt;
    if (stage >= 1 && B.bt <= 0) { B.bt = .2 - stage * .04; const n = stage; for (let k = 0; k < n; k++) { const x = MOUND.x + (Math.random() - .5) * 6, z = MOUND.z + (Math.random() - .5) * 6; } }
    if (B.t >= B.dur) finishBrawl(pct);
  }
}
function finishBrawl(pct) {
  const B = EV.brawl; B.st = 'done'; $('mashUi').classList.add('hide');
  const L = lvl(), p = B.pt.p, b = curBatter();
  const aiA = clamp(32 + Math.random() * 38 + (G.teams[1 - G.half].hbpTension - 1) * 5 + B.anger * 20, 15, 96), mine = pct * 100;
  let ba, pa; if (B.humanSide === 'bat') { ba = mine; pa = aiA; } else if (B.humanSide === 'pit') { pa = mine; ba = clamp(aiA + 6, 15, 98); } else { ba = clamp(30 + Math.random() * 55, 15, 96); pa = clamp(30 + Math.random() * 55, 15, 96); }
  const I = B.humanSide ? pct : clamp(B.mash / 26, 0, 1), g = .02 + .98 * Math.pow(I, 1.3), chaos = Math.max(ba, pa) / 100, pSide = 1 - G.half, T = G.teams[pSide], rep = Math.max(0, T.hbpTension - 1);
  const pitchEj = !!B.pt.reckless || Math.random() < clamp((.03 + rep * .10 + Math.pow(chaos, 1.6) * .5 + (pa > ba ? .04 : 0)) * g, 0, .92);
  const batEj = !b.isPitcherBat && Math.random() < clamp((Math.max(0, ba - 40) / 60 * .62 + chaos * .08) * g, 0, .8);
  const coachEj = Math.random() < .07 * chaos * g * (G.absOn ? 1 : 0);
  const margin = ba - pa, ij = Math.pow(clamp((I - .35) / .5, 0, 1), 1.4);      // 受傷機率隨混戰激烈程度（ij）快速上升：不激烈時幾乎不會有人受傷
  const brutal = Math.max(0, I - .6) * .45, pitHurt = (margin > 10 && Math.random() < clamp((ba - 70) * .014, 0, .35) * g * ij * .45) || Math.random() < brutal * .16;      // v1.6.61：混戰重傷退場機率約減半以上
  const batHurt = !b.isPitcherBat && ((margin < -10 && Math.random() < clamp((pa - 70) * .014, 0, .3) * g * ij * .45) || Math.random() < brutal * .12);
  // 全員歸位
  for (const e of B.extras) { e.rig.run = 1.5; e.rig.anim = null; e.rig.root.position.y = 0; }
  const back = () => { for (const e of B.extras) scene.remove(e.rig.root); B.extras = []; };
  setTimeout(back, 1200);
  { const rg = [E.bat && E.bat.rig, E.F.P.rig]; after(7, () => rg.forEach(removeBloodFace)); }
  for (const pos of POS_LIST) { const f = E.F[pos]; f.rig.anim = (pos === 'C') ? { name: 'crouch', t: 0, dur: 1e9, opt: { hold: true } } : null; }
  resetFormation(false); $('brawlBanner').classList.add('hide');
  const msgs = []; let injured = null;
  { const hurtF = [];                                  // 混戰太激烈：場上野手也可能被打傷，必須換人
    if (I > .6) for (const pos of POS_LIST) { if (pos === 'P' || hurtF.length >= (I > .85 ? 2 : 1)) continue; const f = E.F[pos]; if (!f || !f.pl || f.pl.out) continue; if (Math.random() < clamp((I - .6) * .16, 0, .09) * (G.evt === 2 ? 1.5 : 1)) hurtF.push(f); }
    for (const f of hurtF) { queueInj({ type: 'field', side: pSide, pl: f.pl, pos: f.pos || pos0(f), why: pick(['在混戰中被人打中臉部，血流不止', '被推倒後腳踝扭傷，無法站起來', '肋骨被踹中，痛到蜷縮在地', '被人一拳打中眼眶，視線模糊']) }); f.rig.anim = { name: 'writhe', t: 0, dur: 1e9, opt: { hold: true } }; msgs.push(`${f.pl.name}在混戰中被打傷倒地，無法繼續比賽！`); }
    function pos0(f) { return POS_LIST.find(q => E.F[q] === f); } }
  if (pitHurt) { injured = 'pit'; msgs.push(`${p.name}被${b.name}打成重傷，被迫退場！`); }
  else if (pitchEj) msgs.push(`投手 ${p.name} 被主審驅逐出場！`);
  if (batEj) msgs.push(`打者 ${b.name} 率先衝上投手丘，被主審驅逐出場！`);
  if (batHurt) msgs.push(`${b.name}在混戰中受傷，無法繼續比賽！`);
  if (coachEj) { G.coachOut[G.half] = true; msgs.push(`${sideName(G.half)}總教練也被驅逐，本場無法再用 ABS 挑戰！`); updateAbsHud(); }
  if (G.coach) G.log.push('板凳清空');
  if (msgs.length) { toast(pitHurt ? '投手被打傷！' : '驅逐出場！', '#fff', '#e22'); flowSfx('out'); }
  else toast(ba > pa ? '打者佔上風' : '被及時拉開', '#ffe08a', '#c60');
  say(msgs.length ? `<em>${msgs.join(' ')}</em>` : `${ba > pa ? '打者氣勢較盛' : '裁判團及時把雙方拉開'}，沒有人被驅逐。比賽將繼續，${b.name}上一壘。`);
  EV.brawl = null; G.phase = 'inplay-wait';
  after(1.8, () => {
    if (G.over) return;
    if (pitHurt || pitchEj) {
      p.hbpBrawl = true; if (pitHurt) { injCutscene('投手被打傷退場！', `${p.name}　${pick(['被當場撲倒在投手丘上，肋骨疑似挫傷', '手腕遭用力扭轉，痛苦地按著手臂', '肩膀脫臼，必須退場'])}`, 2.4, () => { cont(); }); return; }
    }
    cont();
    function cont() {
      if (pitchEj && !pitHurt && !p._raged) { p._raged = true; ejectScene({ role: '投手', name: p.name, why: B.pt.reckless ? '惡意觸身・引發衝突' : '參與肢體衝突' }); after(1.6, () => pitcherRage(2.0, () => ejectWalk(pSide, cont))); return; }
      if (batEj && !b._ejShown) { b._ejShown = true; ejectScene({ role: '打者', name: b.name, why: '率先衝上投手丘' }, cont); return; }
      if (pitHurt || pitchEj) { if (!removePitcher(pSide, pitHurt ? 'injury' : 'eject')) return; }
      if (batEj || batHurt) { const sub = pickSub(G.half, b.pos, true), s2 = subInto(G.half, b, sub); if (E.bat && s2) E.bat.pl = s2; if (s2) say(`${sideName(G.half)}換上 ${s2.name} 代跑`); }
      updatePlayerBoxes(); after(.9, () => { if (!G.over) awardBase('HBP'); });
    }
  });
}
function updateEvents(dt) {
  if (!EV.abs && G.absPend && G.phase === 'pre') { const tot = G.pitchDelay + 3.6; $('absBarI').style.width = (humanPitches() ? 100 : clamp((tot - G.preT) / tot * 100, 0, 100)) + '%'; }
  if (EV.abs) { EV.abs.t -= dt; $('absBarI').style.width = clamp(EV.abs.t / EV.abs.max * 100, 0, 100) + '%'; if (EV.abs.t <= 0) { const bt = $('absGo'); if (typeof vsOn === 'function' && vsOn()) { const pa = VS.applying; VS.applying = true; try { absResolveInput(false); } finally { VS.applying = pa; } } else absResolveInput(false);      // 連線：計時用共同步數，兩台同一步各自逾時＝「不挑戰」，不再只靠一方送訊息（另一方等不到就卡住）
 bt.textContent = 'ABS 挑戰'; $('absTitle').textContent = '🦅 ABS 挑戰'; } }
  if (G.lastLoc) G.lastLoc.t += dt;
  updateBrawl(dt); updateArgCoach(dt); updateRage(dt); updateEjectWalk(dt); updateEjectCard(dt); updateMedic(dt);
}
const _rs2 = rigStep;
rigStep = function (r, dt) {
  if (r.anim && r.anim.name === 'scrum') { r.t += dt; const s = Math.sin(r.t * (9 + (r.root.id % 5))), c = Math.cos(r.t * 7); setRigPose(r, { bx: .3, by: s * .5, alx: -1.9 + s * .7, arx: -1.9 - s * .7, llx: s * .3, lrx: -s * .3, y: Math.abs(c) * .12 }); return; }
  _rs2(r, dt);
};


