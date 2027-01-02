/* 56-zone-fit.js ｜ v2.2.0 好球帶比例＋圓形打擊圈
   A. 寫實版好球帶：Q 版的好球帶（寬 1.1 m、高 0.63～2.07 m）放在真人比例的打者旁邊太大。這裡把「看到的」好球帶縮成膝蓋上緣到胸口，
      球路、準心、落點、捕手手套、擊球特效用同一個換算一起縮，畫面上球在哪裡、判定就在哪裡；投打數值、判定、電腦 AI 完全不變。
      區網對戰不套用（兩台可能選不同風格，必須用同一組座標）。調大小只改 FIT。
   B. 打擊圈：方框＋球棒輪廓 → 一顆半透明的球（約九宮格一格大），強打再小一圈。畫的圓就是判定範圍。調大小只改 CUR。 */
(function () {
  'use strict';
  if (typeof w2s !== 'function' || typeof batTarget !== 'function') return;
  const mobile = () => typeof MOB !== 'undefined' && MOB && Math.min(innerWidth, innerHeight) < 600;
  const FIT = { pc: { sx: .74, sy: .70, yc: .985 }, mob: { sx: .80, sy: .75, yc: 1.02 } };
  const XO = 2.2, YT = 4.2, YB = .03;      // 離好球帶夠遠就回到原座標（觸身球、暴投、捕手移位都和人物對得上）
  const ZF = window.ZONEFIT = { FIT, force: null };
  const on = ZF.on = () => ZF.force !== null ? ZF.force : !!(window.PLAYERLOOK && PLAYERLOOK.get() === 'real' && window.REALBODY && REALBODY.ready && G.mode === 'play' && !(typeof vsOn === 'function' && vsOn()));
  const seg = (v, a0, a1, b0, b1) => b0 + (v - a0) * (b1 - b0) / (a1 - a0);
  const mx = (x, f) => { const a = Math.abs(x), e = ZW * f.sx; return a >= XO ? x : Math.sign(x) * (a <= ZW ? a * f.sx : seg(a, ZW, XO, e, XO)); };
  const my = (y, f) => { const t = ZC + ZH, b = ZC - ZH, t1 = f.yc + ZH * f.sy, b1 = f.yc - ZH * f.sy; return y >= YT || y <= YB ? y : y > t ? seg(y, t, YT, t1, YT) : y < b ? seg(y, YB, b, YB, b1) : f.yc + (y - ZC) * f.sy; };
  const ix = (x, f) => { const a = Math.abs(x), e = ZW * f.sx; return a >= XO ? x : Math.sign(x) * (a <= e ? a / f.sx : seg(a, e, XO, ZW, XO)); };
  const iy = (y, f) => { const t = ZC + ZH, b = ZC - ZH, t1 = f.yc + ZH * f.sy, b1 = f.yc - ZH * f.sy; return y >= YT || y <= YB ? y : y > t1 ? seg(y, t1, YT, t, YT) : y < b1 ? seg(y, YB, b1, YB, b) : ZC + (y - f.yc) / f.sy; };
  const fit = ZF.fit = () => mobile() ? FIT.mob : FIT.pc;
  /** 好球帶平面：判定座標 → 畫面座標（世界公尺） */
  ZF.map = (x, y) => { if (!on()) return { x, y }; const f = fit(); return { x: mx(x, f), y: my(y, f) }; };

  const _w = w2s; w2s = function (x, y, z) { if (z === 0 && CAMC.mode !== 'play' && on()) { const f = fit(); return _w(mx(x, f), my(y, f), 0); } return _w(x, y, z); };
  const _p = pointerToZone; pointerToZone = function () { const r = _p.apply(this, arguments); if (r && on()) { const f = fit(); r.x = ix(r.x, f); r.y = iy(r.y, f); } return r; };

  /* 球：出手時在投手手上，越接近本壘越貼近縮小後的落點（沿鏡頭視線算，所以和準心永遠對得上） */
  const tmp = new THREE.Vector3(), SPAN = Math.abs(MOUND.z) || 15; let last = null, hitOff = null;
  function shift(p, pt) {
    const f = fit(), c = camera.position; tmp.copy(p);
    if (p.z <= 0) { const dz = p.z - c.z, k = Math.abs(dz) < 1e-3 ? 1 : -c.z / dz, px = c.x + (p.x - c.x) * k, py = c.y + (p.y - c.y) * k, u = Math.max(0, Math.min(1, 1 + p.z / (SPAN * .92))), w = u * u * (3 - 2 * u); tmp.x += (mx(px, f) - px) * w / k; tmp.y = Math.max(.12, p.y + (my(py, f) - py) * w / k); }
    else if (pt) { const ex = isFinite(pt.fx) ? pt.fx : p.x, ey = isFinite(pt.fy) ? pt.fy : p.y; tmp.x += mx(ex, f) - ex; tmp.y = Math.max(.12, p.y + my(ey, f) - ey); }
    return tmp;
  }
  const _sb = setBall; setBall = function (p, vis, col, tfx) {
    if (vis && p && on()) {
      if (typeof _pp !== 'undefined' && p === _pp && PT && !PL && G.phase === 'flight') { const q = shift(p, PT); last = { dx: q.x - p.x, dy: q.y - p.y }; hitOff = null; return _sb.call(this, q, vis, col, tfx); }
      if (PL && PL.state === 'flight' && PL.t < .28 && last) { if (!hitOff || hitOff.pl !== PL) hitOff = { pl: PL, dx: last.dx, dy: last.dy }; const k = 1 - PL.t / .28, e = k * k * (3 - 2 * k); tmp.set(p.x + hitOff.dx * e, Math.max(.12, p.y + hitOff.dy * e), p.z); return _sb.call(this, tmp, vis, col, tfx); }      // 打出去的頭 0.3 秒平滑接回真實軌跡
    }
    return _sb.apply(this, arguments);
  };
  const _mp = mittPoint; mittPoint = function (pt, out) { const r = _mp.apply(this, arguments); if (on()) { const f = fit(), ex = isFinite(pt.fx) ? pt.fx : r.x, ey = isFinite(pt.fy) ? pt.fy : r.y; r.x += mx(ex, f) - ex; r.y = Math.max(.3, r.y + my(ey, f) - ey); } return r; };      // 捕手手套在看得到的落點接球
  for (const n of ['hitFeel', 'hitFeel2']) { const o = window[n]; if (typeof o !== 'function') continue; window[n] = function (res) { if (!on() || !res || res.px === undefined) return o.apply(this, arguments); const a = res.px, b = res.py, q = ZF.map(a, b); res.px = q.x; res.py = q.y; try { return o.apply(this, arguments); } finally { res.px = a; res.py = b; } }; }

  /* 平面上半徑 r 的圓，在畫面上的半徑（以好球帶中央為準，準心移到好球帶外也維持正圓、同樣大小） */
  const planeR = r => { const a = w2s(0, ZC, 0), b = w2s(r, ZC, 0), u = w2s(0, ZC + r, 0); return (Math.abs(b.x - a.x) + Math.abs(u.y - a.y)) / 2; };
  drawRing = function (x, y, r, col, lw, dash) { const a = w2s(x, y, 0), rad = planeR(r); octx.beginPath(); octx.arc(a.x, a.y, rad, 0, TAU); octx.strokeStyle = col; octx.lineWidth = lw; if (dash) octx.setLineDash(dash); octx.stroke(); octx.setLineDash([]); return { a, rad }; };

  /* ── 圓形打擊圈 ── */
  // 強打：圈較小＝較容易打不到，但圈內的擊球品質和一般相同（風險換長打）
  const CUR = ZF.CUR = { normal: .205, power: .165, bunt: .235 };      // 半徑（判定座標；九宮格一格＝寬 .367、高 .48）
  batTarget = function (b, ax, ay) { const bunt = !!G.callBunt, pw = powOn() && !bunt; return { R: (bunt ? CUR.bunt : pw ? CUR.power : CUR.normal) * (1 + (batZoneK(b, ax, ay) - 1) * .6) * (on() ? 1.06 : 1), k: 1 }; };      // k===1：代表「圓」
  const _bg = batGeom; batGeom = function (R0, cx, cy, side, k, mode) { if (k !== 1) return _bg.apply(this, arguments); const q = Math.min(1, R0 / CUR.normal), g = _bg.call(this, R0, cx, cy, side, .7 * q, mode); g.circ = R0; g.q = q; g.tb = -R0; g.th = R0; return g; };
  const _bc = batContact; batContact = function (g, px, py) { if (!g.circ) return _bc.apply(this, arguments); const dx = px - g.cx, dy = py - g.cy; return { t: (dx * g.ux + dy * g.uy) * g.q, w: (dx * g.nx + dy * g.ny) * (1 - (1 - g.q) * .4), d: Math.hypot(dx, dy), rr: g.circ }; };
  const _db = drawBat; drawBat = function (ax, ay, R0, col, lw, k, mode) {
    if (k !== 1) return _db.apply(this, arguments);
    const c = octx, dpr = ov.width / VW(), a = w2s(ax, ay, 0), r = planeR(R0), pw = mode === 'power', bu = mode === 'bunt', swung = /rgba\(255,255,255,\.4\)/.test(col);
    const edge = swung ? 'rgba(255,255,255,.55)' : pw ? '#ff7d45' : bu ? '#8dffae' : '#ffffff', seam = swung ? 'rgba(255,255,255,.35)' : pw ? 'rgba(255,214,120,.95)' : bu ? 'rgba(20,120,60,.9)' : 'rgba(226,48,52,.92)', t = performance.now() / 1000;
    c.save(); c.translate(a.x, a.y);
    const g = c.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r); g.addColorStop(0, pw ? 'rgba(255,196,130,.42)' : 'rgba(255,255,255,.40)'); g.addColorStop(.6, pw ? 'rgba(255,110,50,.20)' : 'rgba(255,255,255,.14)'); g.addColorStop(1, pw ? 'rgba(255,80,20,.34)' : 'rgba(210,225,245,.24)');
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = g; c.fill();
    c.save(); c.clip(); c.strokeStyle = seam; c.lineWidth = Math.max(1, r * .075); c.lineCap = 'round';      // 紅縫線：兩道弧＋短針腳
    for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 1.28, 0, r * .92, 0, TAU); c.stroke(); for (let i = -3; i <= 3; i++) { const q = i * .21, X = s * (r * 1.28 - Math.cos(q) * r * .92), Y = Math.sin(q) * r * .92, n = r * .11; c.beginPath(); c.moveTo(X - n, Y - n * .55 * s * (i < 0 ? -1 : 1)); c.lineTo(X + n, Y + n * .55 * s * (i < 0 ? -1 : 1)); c.globalAlpha = .75; c.stroke(); c.globalAlpha = 1; } }
    c.restore();
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = 'rgba(6,14,30,.55)'; c.lineWidth = Math.max(2.6, 3.4 * dpr); c.stroke();
    if (pw && !swung) { c.shadowColor = '#ff5a1f'; c.shadowBlur = (7 + 3 * Math.sin(t * 7)) * dpr; } c.strokeStyle = edge; c.lineWidth = Math.max(1.4, 1.9 * dpr); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.shadowBlur = 0;
    c.beginPath(); c.arc(0, 0, Math.max(1.3 * dpr, r * .085), 0, TAU); c.fillStyle = edge; c.fill();      // 中心＝甜蜜點
    c.restore(); return { a, rad: r };
  };
})();
