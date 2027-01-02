/* ===== 05b-loose-ball.js ｜ v1.19.0 鬆球物理＋手套接球點 =====
   ① 鬆球（暴投、捕逸、傳歪、掉球、失誤彈開、傳進空壘）：PL.loose 是一顆真的在動的球（x,y,z,vx,vy,vz,旋轉），
      每一步用 04 的 ballAero／ballBounce 算重力、彈跳、滾動、撞後網、撞牆。以前是直接決定落點再把球「瞬移」過去。
   ② 野手只能依球「目前的位置與速度」往前推（LOOSE.meet），捕手漏接後先愣 0.35～0.5 秒才轉身找球，不會提早站在落點等。
   ③ 接球：手套去找球（GLV）。每位野手每幀有一個手套目標點 f.gv＝{x,y,z,w}；寫實版（36）與可愛版（40）都把手套手伸到這裡。
      球在手上時，球就放在這個點上，所以球永遠在手套裡，不會在頭上、胸口或身體正中央。
   依賴：01、04。載入位置：05 之後、06 之前。判定部分只用固定公式與 Math.random（連線對戰已同步亂數）。 */
'use strict';
const LOOSE = {
  make(p, v, see, w) { return { x: p.x, y: Math.max(BALL_R, p.y || BALL_R), z: p.z, vx: v.x, vy: v.y, vz: v.z, w: w || { x: 0, y: 0, z: 0 }, t: 0, see: see || 0, roll: false, rest: false, n: 0 }; },
  _v: { x: 0, y: 0, z: 0 },
  sub(L, h, quiet) {
    if (L.rest) return; const v = LOOSE._v; v.x = L.vx; v.y = L.vy; v.z = L.vz;
    if (!L.roll) ballAero(v, L.w, 0, 0, L.y, 1, h);
    let nx = L.x + v.x * h, ny = L.roll ? BALL_R : L.y + v.y * h, nz = L.z + v.z * h;
    if (!L.roll && ny <= BALL_R && v.y < 0) {
      ny = BALL_R; const vin = -v.y, inf = Math.hypot(nx, nz) < 27 * FIELD_K; ballBounce(v, L.w, 0, 1, 0, clamp((inf ? .53 : .46) * (1 - rainBK() * .14) - .0075 * vin, .22, .55), inf ? .42 : .47);
      const k = 1 - clamp(vin * .006, 0, .14); v.x *= k; v.z *= k; L.n++; if (!quiet && vin > 1.4) { try { bounceSfx({ t: L.t, v: vin, x: nx, z: nz }); if (inf) dirtPuff(nx, nz, clamp(vin * .1, .25, .8)); } catch (e) { } }
      if (v.y < .55) { v.y = 0; L.roll = true; }
    }
    if (L.roll) { const s = Math.hypot(v.x, v.z), ns = Math.max(0, s - (1.95 + s * .085) * (1 + rainBK() * .42) * h); if (s > 1e-4) { v.x *= ns / s; v.z *= ns / s; } if (ns < .12) { v.x = v.z = 0; L.rest = true; } L.w.x = v.z / BALL_RR; L.w.z = -v.x / BALL_RR; }
    const r = Math.hypot(nx, nz), wr = wallRadius(Math.atan2(nx, -nz) * 180 / Math.PI) - .1;
    if (r > wr) { const N = wallNormal(Math.atan2(nx, -nz) * 180 / Math.PI); ballBounce(v, L.w, N.x, 0, N.z, .36, .35); nx *= wr / r; nz *= wr / r; if (L.roll) v.y = 0; }
    L.x = nx; L.y = ny; L.z = nz; L.vx = v.x; L.vy = v.y; L.vz = v.z;
  },
  step(L, dt) { L.t += dt; const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)), h = dt / n; for (let i = 0; i < n; i++) LOOSE.sub(L, h, false); L._a = null; },
  ahead(L) { if (L._a) return L._a; const q = LOOSE.make(L, { x: L.vx, y: L.vy, z: L.vz }, 0, { x: L.w.x, y: L.w.y, z: L.w.z }), A = [{ x: q.x, y: q.y, z: q.z }]; q.roll = L.roll; q.rest = L.rest; for (let i = 0; i < 50; i++) { for (let k = 0; k < 6; k++) LOOSE.sub(q, 1 / 60, true); A.push({ x: q.x, y: q.y, z: q.z }); if (q.rest) break; } return L._a = A; },      // 每 0.1 秒一點，最多往後看 5 秒
  meet(L, f, sp) {      // 這位野手最快在哪裡、幾秒後碰得到球
    const A = LOOSE.ahead(L); sp = Math.max(3, sp || fspeed(f)); for (let i = 0; i < A.length; i++) { const q = A[i]; if (q.y > 1.7) continue; if (Math.max(0, dist2(f.x, f.z, q.x, q.z) - .7) / sp + .12 <= i * .1) return { x: q.x, z: q.z, t: i * .1 }; }
    const q = A[A.length - 1]; return { x: q.x, z: q.z, t: Math.max((A.length - 1) * .1, Math.max(0, dist2(f.x, f.z, q.x, q.z) - .7) / sp + .12) };
  },
  who(L, except) { let b = null, bt = 1e9; for (const f of Object.values(E.F)) { if (!f || f === except || (f.pl && f.pl.out)) continue; const m = LOOSE.meet(L, f); if (m.t < bt) { bt = m.t; b = f; } } return b; },
  free: null,      // 投球漏接後、比賽流程還沒接手之前就已經在滾的球
  tick(dt) {
    const L = LOOSE.free; if (!L) return; if (PL || G.mode !== 'play' || !(G.phase === 'flight' || G.phase === 'result' || G.phase === 'abs')) { LOOSE.free = null; return; }
    LOOSE.step(L, dt); setBall(L, true); const C = E.F.C; if (C && L.t > L.see) { const m = LOOSE.meet(L, C); C.tx = m.x; C.tz = m.z; C.sp = fspeed(C) * 1.1; C.wait = 0; C.hold = 0; if (C.rig.anim && /down|crouch|cset|catch/.test(C.rig.anim.name)) C.rig.anim = null; }
  }
};

/* ---------------- 手套接球點 ---------------- */
const GLV = {
  on: true, SH: 1.42, REACH: .98,      // 世界尺度下肩膀高度、手臂＋手套可伸出的距離
  front(f, out, d, y) { const th = f.rig.root.rotation.y; out.x = f.x + Math.sin(th) * d; out.z = f.z + Math.cos(th) * d; out.y = y; return out; },
  /* 球進手套前 .35 秒：手套往「球會進來的那一點」伸 */
  aim(f) {
    if (!PL || PL.done || f.manual && PL.state !== 'thrown') { if (!(PL && f.manual)) return null; }
    if (PL.state === 'flight' && PL.sim) {
      const plan = PL.plan; if (!plan || plan.f !== f || plan.kind === 'hr') return null; const S = PL.sim.S, left = plan.t - PL.t;
      if (left > .42) return null; const q = sampleAt(S, Math.min(Math.max(PL.t, plan.t), PL.sim.tEnd), GLV._q), now = sampleAt(S, Math.min(PL.t, PL.sim.tEnd), GLV._p);
      if (left <= 0) { q.x = now.x; q.y = now.y; q.z = now.z; } if (q.y > 3.4) return null; return { q, w: clamp(1 - left / .38, 0, 1) };
    }
    if (PL.state === 'thrown' && PL.thr && PL.thr.to === f && !(PL.thr.delay > 0)) { const th = PL.thr, left = th.dur - th.t; if (left > .42) return null; GLV._q.x = th.x1; GLV._q.y = th.y1 == null ? 1.25 : th.y1; GLV._q.z = th.z1; return { q: GLV._q, w: clamp(1 - left / .38, 0, 1) }; }
    if (PL.state === 'loose' && PL.looseF === f) { const L = PL.loose, d = dist2(f.x, f.z, L.x, L.z); if (d > 2 || L.y > 1.8) return null; GLV._q.x = L.x; GLV._q.y = L.y; GLV._q.z = L.z; return { q: GLV._q, w: clamp((2 - d) / 1, 0, 1) }; }
    return null;
  },
  _q: { x: 0, y: 0, z: 0 }, _p: { x: 0, y: 0, z: 0 }, _h: { x: 0, y: 0, z: 0 },
  clampReach(f, p) { const dx = p.x - f.x, dy = p.y - GLV.SH, dz = p.z - f.z, l = Math.hypot(dx, dy, dz); if (l > GLV.REACH) { const k = GLV.REACH / l; p.x = f.x + dx * k; p.y = Math.max(.14, GLV.SH + dy * k); p.z = f.z + dz * k; } return p; },
  carry(f, dt) {      // 球在手套裡：從接到的那一點順順收回胸前
    const c = f.gc || (f.gc = { x: ballMesh.position.x, y: ballMesh.position.y, z: ballMesh.position.z, t: 0, pl: PL }); c.t += dt;
    const low = c.y0 == null ? (c.y0 = c.y) : c.y0, T = low < .7 ? .34 : .26, u = clamp(c.t / T, 0, 1), e = u * u * (3 - 2 * u), h = GLV.front(f, GLV._h, .40, 1.12);
    if (c.ox == null) { c.ox = c.x - f.x; c.oz = c.z - f.z; }
    return { x: lerp(f.x + c.ox, h.x, e), y: lerp(c.y, h.y, e), z: lerp(f.z + c.oz, h.z, e) };
  },
  step(dt) {
    for (const k in E.F) { const f = E.F[k]; if (!f || !f.rig) continue; const g = f.gv || (f.gv = { x: f.x, y: 1.1, z: f.z, w: 0 });
      if (f.push) { const p = f.push, q = Math.min(1, dt / Math.max(1e-4, p.t)); f.x += p.x * q; f.z += p.z * q; p.x *= 1 - q; p.z *= 1 - q; p.t -= dt; if (p.t <= 0) f.push = null; }      // 接球時的小幅補步（最多 .35 m，分散在 .1 秒內，不瞬移）
      const held = PL && PL.state === 'held' && PL.holder === f && !f._stkOn; if (!held) f.gc = null;
      if (held) { g.x = ballMesh.position.x; g.y = ballMesh.position.y; g.z = ballMesh.position.z; g.w = Math.min(1, g.w + dt * 14); continue; }
      if (GLV.on && PL && !PL.done) GLV.prep(f);
      const a = GLV.on ? GLV.aim(f) : null; if (a) { const q = a.q; if (g.w < .02) { g.x = q.x; g.y = q.y; g.z = q.z; } const s = 1 - Math.exp(-dt * 26); g.x += (q.x - g.x) * s; g.y += (q.y - g.y) * s; g.z += (q.z - g.z) * s; if (PL.state === 'flight' && PL.t > PL.plan.t - .1 || PL.state === 'thrown' && PL.thr.dur - PL.thr.t < .1) { g.x = q.x; g.y = q.y; g.z = q.z; } g.w += (a.w - g.w) * Math.min(1, dt * 16); } else g.w = Math.max(0, g.w - dt * 6);
    }
  },
  /* 球快到之前先擺好接球姿勢：滾地球＝先彎腰把手套放低，平飛／高飛＝先舉好手套，接傳球＝先伸展 */
  prep(f) {
    const r = f.rig, a = r.anim; if (a && !FIELDER_IDLE_ANIMS.has(a.name)) return; if (f.manual && PL.state !== 'thrown') return;
    if (PL.state === 'flight') { const plan = PL.plan; if (!plan || plan.f !== f || plan.kind === 'hr' || plan.dive || plan.robHR || (FMV.on && f.fmvPre === plan) || (FMV.on && FMV.kindOf(f, plan))) return; const left = plan.t - PL.t, near = dist2(f.x, f.z, ballMesh.position.x, ballMesh.position.z);
      if (left < .02 || near > 16) return; const y = sampleAt(PL.sim.S, Math.min(plan.t, PL.sim.tEnd), GLV._p).y;
      if (y < .75) { if (left < .25 && (f.v || 0) < 5.5) r.anim = { name: 'pickup', t: 0, dur: .56, opt: { hold: false, pre: 1 } }; } else if (left < .17 && (f.v || 0) < 2.6) r.anim = { name: 'catch', t: 0, dur: .55, _h: clamp(y, .2, 2.4), opt: { pre: 1 } }; }
    else if (PL.state === 'thrown' && PL.thr && PL.thr.to === f && !PL.thr.wild && !(PL.thr.delay > 0)) { const th = PL.thr, left = th.dur - th.t; if (left < .16 && (f.v || 0) < 2.6) { r.anim = FMV.on ? FMV.receiveAnim(f, th) : { name: 'catch', t: 0, dur: .3, opt: {} }; if (r.anim) { r.anim.dur += .16; r.anim._th = th; if (r.anim.name === 'catch') r.anim._h = 1.25; } } }
  },
  /* 給顯示層（36 寫實版、40 可愛版）：這個模型的手套現在該伸到哪。回傳 null＝照原本姿勢 */
  want(r) {
    if (!GLV.on || typeof E === 'undefined' || !E.F) return null; for (const k in E.F) { const f = E.F[k]; if (!f || f.rig !== r) continue; if (!PL && f._gh) { if (f._gh.t < (G.clk || 0)) { f._gh = null; return null; } GLV._w.x = f._gh.x; GLV._w.y = f._gh.y; GLV._w.z = f._gh.z; GLV._w.w = 1; GLV._w.low = false; return GLV._w; }
      const g = f.gv; if (!g || !PL) return null;
      if (PL.state === 'held' && PL.holder === f) { const b = ballMesh.position; GLV._w.x = b.x; GLV._w.y = b.y; GLV._w.z = b.z; GLV._w.w = g.w; GLV._w.low = f.gc && f.gc.y0 < .7 && f.gc.t < .3; return GLV._w; }
      if (g.w < .02) return null; GLV._w.x = g.x; GLV._w.y = g.y; GLV._w.z = g.z; GLV._w.w = g.w; GLV._w.low = g.y < .75; return GLV._w; }
    return null;
  },
  hold(f, p) { f._gh = { x: p.x, y: p.y, z: p.z, t: (G.clk || 0) + .12 }; setBall(p, true); },      // 牽制／夾殺（沒有 PL 的流程）：球拿在這個點，手套也在這裡
  _w: { x: 0, y: 0, z: 0, w: 0, low: false },
  /* 球進手套的瞬間身體該在哪：球在身體前方約 .5 m；差太多就小幅補步（最多 .35 m） */
  settle(f, x, z, y) {
    const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz), dy = (y == null ? 1.1 : y) - GLV.SH, hz = Math.sqrt(Math.max(.04, GLV.REACH * GLV.REACH - dy * dy)), far = Math.min(.9, hz), near = .28; let want = clamp(d, near, far); if (Math.abs(want - d) < .02) return;
    let ux = dx / (d || 1), uz = dz / (d || 1); if (d < .05) { const th = f.rig.root.rotation.y; ux = -Math.sin(th); uz = -Math.cos(th); } const m = clamp(want - d, -.35, .35); f.push = { x: ux * m, z: uz * m, t: .1 };
  }
};
