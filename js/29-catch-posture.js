/* v1.6.2 接球／後退接球姿勢協調
   ① 'catch' 依球高連續混合低／胸／高三種姿勢，接到後手套往身體收（卸力）；捕手（opt.cg）不動
   ② 追飛球：近距離後退＝面向球小步倒退；遠距離＝轉身跑、上身扭向球；快到落點時雙手舉向球
   ③ 轉彎時上身略向內傾。②③只在畫面輸出時套用、畫完還原，不影響判定 */
(function () {
  if (typeof rigStep !== 'function' || typeof scene === 'undefined') return;
  const C = (v, a, b) => v < a ? a : v > b ? b : v, L = (a, b, t) => a + (b - a) * t;
  const sm = t => { t = C(t, 0, 1); return t * t * (3 - 2 * t); };
  const wrapA = v => Math.atan2(Math.sin(v), Math.cos(v));
  const ball = () => typeof PL !== 'undefined' && PL && PL.ballPos;
  const LOW = { bx: .55, y: -.3, alx: -.75, arx: -.65, llx: -.8, lrx: -.45, hx: .25 };
  const MID = { bx: .12, y: -.09, alx: -1.45, arx: -1.2, llx: -.28, lrx: .14, hx: .08 };
  const HIGH = { bx: -.08, y: 0, alx: -2.75, arx: -2.15, llx: -.12, lrx: .12, hx: -.35 };
  const HOLD = { bx: .08, y: -.05, alx: -1.05, arx: -.95, llx: -.18, lrx: .1, hx: .15 };
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = L(a[k], b[k], t); return o; };
  const base = rigStep;
  rigStep = function (r, dt) {
    const res = base.apply(this, arguments);
    const a = r && r.anim;
    if (!a || a.name !== 'catch' || (a.opt && a.opt.cg) || !r.body) return res;
    if (a._h === undefined) { const b = ball(); a._h = b && Math.hypot(b.x - r.root.position.x, b.z - r.root.position.z) < 3 ? C(b.y, .2, 2.4) : 1.3; }
    const u = C(a.t / (a.dur || .3), 0, 1);
    let p = a._h < 1.2 ? mix(LOW, MID, sm((a._h - .35) / .85)) : mix(MID, HIGH, sm((a._h - 1.2) / .9));
    p = mix(p, HOLD, sm((u - .3) / .7));
    p.sq = p.y < -.15 ? 1 : 0;
    setRigPose(r, p);
    return res;
  };

  const st = new WeakMap(), saved = [];
  const set = (o, k, v) => { saved.push(o, k, o[k]); o[k] = v; };
  function pose(f, b, now) {
    const r = f.rig; if (!r || !r.root || !r.armL) return;
    let s = st.get(r); if (!s) st.set(r, s = { x: f.x, z: f.z, at: now, vx: 0, vz: 0, back: 0, look: 0, up: 0, lean: 0, hd: null });
    const dt = C((now - s.at) / 1000, 0, .05); s.at = now;
    if (dt > 0) {
      const k = 1 - Math.exp(-dt * 12);
      s.vx = L(s.vx, C((f.x - s.x) / dt, -12, 12), k); s.vz = L(s.vz, C((f.z - s.z) / dt, -12, 12), k);
    }
    s.x = f.x; s.z = f.z;
    const v = Math.hypot(s.vx, s.vz), busy = r.anim && r.anim.name !== 'run';
    let back = 0, look = 0, up = 0, rel = 0, el = 0, turn = 0;
    if (v > 1.5) { const hd = Math.atan2(s.vx, s.vz); if (s.hd !== null && dt > 0) turn = C(wrapA(hd - s.hd) / dt, -3, 3); s.hd = hd; } else s.hd = null;
    if (b && !busy && !f.hasBall && f.chaser && b.y > 2) {
      const dx = b.x - f.x, dz = b.z - f.z, d = Math.hypot(dx, dz);
      if (d < 45) {
        rel = wrapA(Math.atan2(dx, dz) - r.root.rotation.y);
        el = Math.atan2(b.y - 1.6, Math.max(.5, d)); look = 1;
        const away = v > .8 && (s.vx * dx + s.vz * dz) / (v * (d || 1)) < -.35;
        if (away && d < 9 && v < 5.5) back = 1;
        up = sm((7 - d) / 4) * sm((9 - b.y) / 4);
      }
    }
    const e = 1 - Math.exp(-dt * 9);
    s.back = L(s.back, back, e); s.look = L(s.look, look, e); s.up = L(s.up, up, e); s.lean = L(s.lean, -turn * C(v / 8, 0, 1) * .06, e);
    if (look) { s.rel = rel; s.el = el; }
    const tw = s.look * (1 - s.back) * C(s.rel || 0, -.7, .7);
    if (s.back > .01) {      // 面向球倒退：身體轉向球、步幅縮小反向、重心略前
      set(r.root.rotation, 'y', r.root.rotation.y + (s.rel || 0) * s.back);
      for (const leg of [r.legL, r.legR]) set(leg.rotation, 'x', leg.rotation.x * L(1, -.5, s.back));
      for (const arm of [r.armL, r.armR]) set(arm.rotation, 'x', L(arm.rotation.x, -.55, s.back * .8));
      set(r.body.rotation, 'x', L(r.body.rotation.x, .05, s.back));
    }
    if (r.torso && (Math.abs(tw) > .01 || Math.abs(s.lean) > .005)) {
      set(r.torso.rotation, 'y', r.torso.rotation.y + tw); set(r.torso.rotation, 'z', r.torso.rotation.z + s.lean);
    }
    if (s.look > .01 && r.head) set(r.head.rotation, 'x', L(r.head.rotation.x, -C(s.el || 0, 0, .65), s.look));
    if (s.up > .01) {
      const reach = -C(1.57 + (s.el || 0), 1.3, 2.8);
      set(r.armL.rotation, 'x', L(r.armL.rotation.x, reach, s.up));
      set(r.armR.rotation, 'x', L(r.armR.rotation.x, reach * .78, s.up));
    }
  }
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function () {
    if (before) before.apply(this, arguments);
    if (typeof E === 'undefined' || !E || !E.F) return;
    const b = ball(), now = performance.now();
    for (const k in E.F) if (k !== 'C') pose(E.F[k], b, now);
  };
  scene.onAfterRender = function () {
    for (let i = saved.length - 3; i >= 0; i -= 3) saved[i][saved[i + 1]] = saved[i + 2];
    saved.length = 0;
    if (after) after.apply(this, arguments);
  };
})();
