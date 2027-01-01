/* 23-motion-flow｜動作流暢與守備跑壘細節。只改畫面姿勢，不改判定。
   關閉：MF.on=false 或 localStorage cpbl2027.mflow='0' */
(function () {
  'use strict';
  if (typeof rigStep !== 'function' || typeof ballMesh === 'undefined') return;
  const MF = window.MF = { on: true };
  try { if (localStorage.getItem('cpbl2027.mflow') === '0') MF.on = false; } catch (e) { }
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const FAST = /swing|bunt|catch|cset|hbp|bk_/;          // 與球同步的動作：過渡要極短
  const nodes = r => [r.body, r.head, r.armL, r.armR, r.legL, r.legR, r.armL._fa, r.armR._fa, r.legL._ka, r.legR._ka].filter(Boolean);
  const bv = { x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, t: 0, hit: -9 };
  function ballState() {
    const n = performance.now() / 1000, d = n - bv.t, p = ballMesh.position;
    if (d > .008) {
      if (d < .2 && ballMesh.visible) { bv.x = (p.x - bv.px) / d; bv.y = (p.y - bv.py) / d; bv.z = (p.z - bv.pz) / d; }
      else bv.x = bv.y = bv.z = 0;
      if (Math.hypot(bv.x, bv.z) > 12) bv.hit = n;
      bv.px = p.x; bv.py = p.y; bv.pz = p.z; bv.t = n;
    }
    return n;
  }
  function layers(r, s, dt, n) {
    const a = r.anim, name = a ? a.name : '';
    if (name && name !== 'run') return;
    const add = (o, k, v) => { if (o) o.rotation[k] += v; };
    const m = r.body.scale.x < 0 ? -1 : 1;
    const gArm = r._gR ? r.armR : r.armL;
    const elbow = (arm, v) => add(arm && arm._fa, 'x', -v), knee = (leg, v) => add(leg && leg._ka, 'x', v);
    const p = r.root.position, vx = (p.x - s.x) / dt, vz = (p.z - s.z) / dt;
    let sp = Math.hypot(vx, vz); if (sp > 15) sp = 0;
    const k = Math.min(1, dt * 9);
    const acc = cl((sp - s.sp) / dt, -20, 20); s.sp += (sp - s.sp) * k;
    s.acc += (acc - s.acc) * Math.min(1, dt * 6);
    const dir = sp > .8 ? Math.atan2(vx, vz) : s.dir, turn = sp > .8 ? cl(wrap(dir - s.dir) / dt, -5, 5) : 0;
    s.dir = dir; s.turn += (turn - s.turn) * Math.min(1, dt * 8);
    const run = cl(s.sp / 6, 0, 1);
    // 起跑前傾、煞車後仰屈膝、轉彎（繞壘）向內傾
    add(r.body, 'x', cl(s.acc * .014, -.16, .14));
    add(r.body, 'z', cl(-s.turn * s.sp * .011, -.2, .2));
    add(r.head, 'z', cl(s.turn * s.sp * .006, -.1, .1));
    const brake = cl(-s.acc / 12, 0, 1) * cl(s.sp / 3, 0, 1);
    knee(r.legL, brake * .4); knee(r.legR, brake * .25);
    // 衝刺：手肘隨擺臂收放
    if (run > .3) { const sw = Math.sin(r._ph || 0) * .22 * run * m; elbow(r.armL, sw); elbow(r.armR, -sw); }
    if (!r.glove || r.bat) return;          // 以下只給守備員
    let yaw = 0, pitch = 0, fly = 0, low = 0, ready = 0;
    if (ballMesh.visible) {
      const b = ballMesh.position, dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
      yaw = cl(wrap(Math.atan2(dx, dz) - r.root.rotation.y) - r.body.rotation.y, -1.15, 1.15);      // 追球時回頭盯球
      pitch = cl(-Math.atan2(b.y - 1.6, Math.max(d, .5)), -.7, .35);
      if (b.y > 1.7 && bv.y < 0 && d < 5) fly = cl((5 - d) / 3.5, 0, 1) * cl((9 - b.y) / 5, 0, 1);
      if (b.y < .6 && d < 3.5 && Math.hypot(bv.x, bv.z) > 2) low = cl((3.5 - d) / 2.5, 0, 1);
      if (n - bv.hit < .5 && sp < 1) ready = 1;                                  // 球出棒／出手瞬間的預備啟動
    }
    s.yaw += (yaw - s.yaw) * k; s.pit += (pitch - s.pit) * k; s.fly += (fly - s.fly) * k;
    s.low += (low - s.low) * k; s.rdy += (ready - s.rdy) * Math.min(1, dt * 14);
    add(r.head, 'y', s.yaw); add(r.head, 'x', s.pit);
    // 高飛球：手套高舉、另一手護套
    if (s.fly > .01) {
      const w = s.fly;
      gArm.rotation.x += (-2.45 - gArm.rotation.x) * w; elbow(gArm, .25 * w);
      const o = gArm === r.armL ? r.armR : r.armL; o.rotation.x += (-1.7 - o.rotation.x) * w * .6; elbow(o, .8 * w);
    }
    // 滾地球：壓低上身、手套下探
    if (s.low > .01) {
      const w = s.low * (1 - s.fly);
      add(r.body, 'x', .34 * w); gArm.rotation.x += (-.75 - gArm.rotation.x) * w;
      knee(r.legL, .35 * w); knee(r.legR, .35 * w); add(r.head, 'x', -.2 * w);
    }
    if (s.rdy > .01) {
      const w = s.rdy;
      add(r.body, 'x', .1 * w); add(r.armL, 'x', -.25 * w); add(r.armR, 'x', -.25 * w); elbow(r.armL, .35 * w); elbow(r.armR, .35 * w);
      knee(r.legL, .22 * w); knee(r.legR, .22 * w); add(r.legL, 'x', -.1 * w); add(r.legR, 'x', -.1 * w);
    }
    // 待命：重心左右轉移、手肘自然微彎（每人節奏不同）
    if (!a && s.sp < .3) {
      const ph = r.t * .9 + r.root.id;
      add(r.body, 'z', Math.sin(ph) * .022); add(r.head, 'y', Math.sin(ph * .53) * .09 * (ballMesh.visible ? 0 : 1));
      elbow(r.armL, .2 + Math.sin(ph * 1.7) * .05); elbow(r.armR, .2 - Math.sin(ph * 1.7) * .05);
    }
  }
  const sm = (u, a, b) => { const t = cl((u - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const bell = (u, a, b, c, d) => sm(u, a, b) * (1 - sm(u, c, d));
  const to = (o, k, v, w) => { if (o) o.rotation[k] += (v - o.rotation[k]) * w; };
  // 分解動作：下肢先啟動 → 轉髖轉肩 → 手肘甩出 → 收尾
  function action(r, s, dt) {
    const a = r.anim; if (!a || !(a.dur > 0)) return;
    const u = cl(a.t / a.dur, 0, 1), h = (a.opt && a.opt.hand) || 1;
    const arm = h > 0 ? r.armR : r.armL, off = h > 0 ? r.armL : r.armR, lead = h > 0 ? r.legL : r.legR, back = h > 0 ? r.legR : r.legL;
    const el = (x, v, w) => to(x._fa, 'x', -v, w), kn = (x, v, w) => to(x._ka, 'x', v, w);
    const eyes = w => to(r.head, 'y', cl(-r.body.rotation.y, -.9, .9), w);      // 轉身時眼睛仍盯目標
    if (a.name === 'windup') {
      const lift = bell(u, .05, .35, .45, .6), stride = bell(u, .48, .64, .8, .97), ft = bell(u, .68, .82, .9, 1);
      kn(lead, 1.45, lift); kn(back, .18, lift);                       // 抬腿收小腿、軸心腳微屈
      kn(lead, .55, stride); kn(back, .75, stride);                    // 跨步落地、蹬板
      el(arm, 1.65, bell(u, .3, .46, .54, .68)); el(arm, .12, bell(u, .56, .68, .74, .84));      // 引臂→甩出
      el(off, 1.5, bell(u, .08, .3, .46, .56)); el(off, .2, bell(u, .46, .56, .6, .7)); el(off, 1.6, sm(u, .64, .76) * (1 - sm(u, .9, 1)));
      r.body.rotation.x += .2 * ft; to(arm, 'z', h * .45, ft);         // 手臂收向另一側
      to(back, 'x', .65, ft); kn(back, 1.05, ft);                      // 後腳順勢揚起
      eyes(bell(u, .05, .25, .9, 1));
    } else if (a.name === 'throw' || a.name === 'gthrow') {
      const load = bell(u, .02, .28, .36, .52), rel = bell(u, .38, .55, .65, .8), ft = bell(u, .55, .72, .86, 1);
      el(arm, 1.55, load); el(arm, .15, rel); el(off, .3, load); el(off, 1.45, rel);
      to(off, 'x', -1.35, load * .7);                                  // 手套指向目標
      to(lead, 'x', -.55, rel); kn(lead, .5, rel + ft * .5 > 1 ? 1 : rel + ft * .5); kn(back, .6, load);
      to(back, 'x', .5, ft); kn(back, .85, ft); r.body.rotation.x += .2 * ft; to(arm, 'z', h * .4, ft); eyes(bell(u, 0, .2, .85, 1));
    } else if (a.name === 'dive' && r.glove) {
      const g = r._gR ? r.armR : r.armL, f = g === r.armL ? r.armR : r.armL, fly = bell(u, .05, .3, .55, .85), land = sm(u, .72, 1);
      to(g, 'x', -3.0, fly); el(g, 0, fly); to(f, 'x', -1.6, fly * .6); el(f, .7, fly);      // 手套手全伸、另一手打開平衡
      to(r.legL, 'x', .5, fly); to(r.legR, 'x', -.1, fly); kn(r.legL, .35, fly); kn(r.legR, 1.1, fly);      // 雙腿一前一後
      r.body.rotation.z += .14 * fly * (g === r.armL ? 1 : -1); el(f, 1.1, land); r.head.rotation.x -= .12 * land;
    } else if (a.name === 'pickup' && r.glove) {
      const w = bell(u, .1, .4, .55, .85), f = r._gR ? r.armL : r.armR;
      to(f, 'x', -.8, w); el(f, .75, w); to(r.head, 'x', .35, w);      // 另一手護球、低頭看進手套
    }
  }
  // 跳接：身體拉弓、手套手伸到底、落地屈膝緩衝
  function air(r, s, dt) {
    if (!r.glove || r.bat || (r.anim && /dive|slide|windup/.test(r.anim.name))) { s.air = s.land = 0; return; }
    const up = r.body.position.y - (r.bodyY || 0), w = cl((up - .12) * 3, 0, 1);
    if (s.air > .25 && w <= .05) s.land = 1;
    s.air = w; s.land = Math.max(0, (s.land || 0) - dt * 3.5);
    const g = r._gR ? r.armR : r.armL, l = Math.sin(Math.PI * s.land);
    r.body.rotation.x += -.16 * w + .22 * l; to(g._fa, 'x', 0, w);
    if (r.legL._ka) r.legL._ka.rotation.x += .35 * w + .55 * l;
    if (r.legR._ka) r.legR._ka.rotation.x += .9 * w + .55 * l;
  }
  // 手肘改變後，手套要跟著前臂（同 jointPose 的算法）
  function gloveSync(r) {
    const fa = (r._gR ? r.armR : r.armL)._fa; if (!r.glove || !fa || !r._gj || r._gOff) return;
    const e = fa.rotation.x, c = Math.cos(e), n = Math.sin(e), dy = r._gj.y + .25, dz = r._gj.z;
    r.glove.position.set(r._gj.x, -.25 + dy * c - dz * n, dz * c + dy * n); r.glove.rotation.x = e;
  }
  // 疊加／淡入會改變上身角度：雙腿要跟著髖部移動，再重新做一次貼地修正（否則腿與身體分家、部位陷地）
  const HP = new THREE.Vector3();
  const hip = r => { r.body.updateMatrix(); HP.set(0, HIP_Y, 0).applyMatrix4(r.body.matrix); return [HP.x, HP.y, HP.z, r.body.rotation.x, r.body.rotation.z]; };
  function reattach(r, a) {
    if (!r.legL || !r.legR) return;
    const b = hip(r), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) + Math.abs(b[3] - a[3]) + Math.abs(b[4] - a[4]) < 1e-4) return;
    for (const L of [r.legL, r.legR]) {
      L.position.x += dx; L.position.y += dy; L.position.z += dz;
      L.rotation.x += (b[3] - a[3]) * .65; L.rotation.z += (b[4] - a[4]) * .65;
    }
    if (typeof groundRig === 'function') groundRig(r);
  }
  const _rs = rigStep;
  rigStep = function (r, dt) {
    let s = r && r._mf;
    // 先還原上一幀的原始角度，避免疊加值累積
    if (s && s.raw) { for (const [o, x, y, z] of s.raw) o.rotation.set(x, y, z); s.raw = null; }
    if (s && s.g) { const [q, x, y, z, rx] = s.g; if (!r._gOff) { q.position.set(x, y, z); q.rotation.x = rx; } s.g = null; }
    _rs.apply(this, arguments);
    if (!MF.on || !r || !r.root || !r.armL || !(dt > 0)) return;
    try {
      const n = ballState(), list = nodes(r), name = r.anim ? r.anim.name : (r.run > .05 ? 'run' : 'idle'), p = r.root.position;
      if (!s || n - s.n > .25) s = r._mf = { x: p.x, z: p.z, sp: 0, acc: 0, dir: 0, turn: 0, yaw: 0, pit: 0, fly: 0, low: 0, rdy: 0, name, n, k: 1, dur: 0, from: null, shown: null };
      if (name !== s.name) { s.name = name; s.from = s.shown; s.k = 0; s.dur = FAST.test(name) ? .05 : /dive|slide|jump/.test(name) ? .09 : .17; }
      s.raw = list.map(o => [o, o.rotation.x, o.rotation.y, o.rotation.z]);
      const q = r.glove; if (q && !r._gOff) s.g = [q, q.position.x, q.position.y, q.position.z, q.rotation.x];
      const h0 = hip(r);
      layers(r, s, Math.min(dt, .05), n); action(r, s, dt); air(r, s, Math.min(dt, .05));
      // 動作切換時由上一個姿勢淡入，消除瞬間跳姿
      if (s.from && s.k < 1) {
        s.k = Math.min(1, s.k + dt / s.dur);
        const e = s.k * s.k * (3 - 2 * s.k);
        for (const [o, x, y, z] of s.from) { const t = o.rotation; t.set(x + wrap(t.x - x) * e, y + wrap(t.y - y) * e, z + wrap(t.z - z) * e); }
      }
      reattach(r, h0); gloveSync(r);
      s.shown = list.map(o => [o, o.rotation.x, o.rotation.y, o.rotation.z]);
      s.x = p.x; s.z = p.z; s.n = n;
    } catch (e) { if (!MF._err) { MF._err = 1; console.warn('[motion-flow]', e); } }
  };
})();
