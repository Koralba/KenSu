'use strict';
/* v1.6.97：本壘攻防的捕手行為（卡位→接球壓低→撲身掃觸→舉手套示意／漏掉時回頭）。只改動作與走位，不改判定。關閉：CT.on=false */
const CT = { on: true, _e: 0 };
{ const err = e => { if (!CT._e) { CT._e = 1; console.error('[catcher]', e); } };
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const FREE = /^(ct_(ready|block)|crouch|cset|sign|ready|catch)$/;      // 只接手待機類動作；接球、傳球等進行中的動作不打斷
  const free = a => !a || (FREE.test(a.name) && (a.name !== 'catch' || a.t >= a.dur));
  const set = (rig, name, dur, opt) => { rig.anim = { name, t: 0, dur, opt: Object.assign({ hold: true }, opt) }; };
  function pose(r, a) {
    const t = a.t, k = ss(0, .18, t), br = Math.sin(t * 7) * .04;
    if (a.name === 'ct_ready')      // 張開雙腳、手套伸出當目標，重心輕微起伏
      return { bx: .28 * k, y: (-.16 + br * .5) * k, alx: (-1.25 + br) * k, alz: .2 * k, arx: -.55 * k, arz: -.35 * k, are: .6 * k, llz: .3 * k, lrz: -.3 * k, llx: -.35 * k, lrx: -.2 * k, lke: .6 * k, rke: .5 * k };
    if (a.name === 'ct_block')      // 持球：壓低、手套護在腳前、另一手蓋住手套
      return { bx: .6 * k, y: -.36 * k, hx: -.3 * k, alx: (-.75 + br) * k, alz: .1 * k, arx: (-.85 + br) * k, arz: .25 * k, are: .5 * k, llz: .34 * k, lrz: -.34 * k, llx: -.75 * k, lrx: -.4 * k, lke: 1.15 * k, rke: .95 * k };
    if (a.name === 'ct_tag') {      // 撲下掃觸（0～.45 秒）→ 壓住確認 → 起身高舉手套給主審看
      const down = ss(0, .14, t) * (1 - ss(.55, .85, t)), up = ss(.65, .92, t) * (1 - ss(1.55, 1.8, t)), sw = ss(.06, .4, t), sd = a.opt.sd || 1;
      return { bx: 1.0 * down - .08 * up, y: -.46 * down, by: sd * (.55 - 1.0 * sw) * down, hx: -.35 * down - .15 * up, alx: -.95 * down - 2.85 * up, alz: sd * (.55 - .8 * sw) * down + .65 * up, arx: -.6 * down - .5 * up, arz: -.5 * down - .3 * up, are: .5 * down + 1.1 * up, llz: .28 * down, lrz: -.28 * down, llx: -1.05 * down - .1 * up, lrx: .35 * down, lke: 1.35 * down, rke: 1.2 * down };
    }
    const m = ss(0, .2, t) * (1 - ss(.8, 1.1, t));      // ct_late：沒攔到，轉身探手後懊惱拍手套
    return { bx: .35 * m, by: .5 * m, y: -.12 * m, hx: .3 * m, alx: -1.0 * m, arx: (-1.0 + Math.sin(t * 16) * .25) * m, arz: .3 * m, are: .8 * m, lke: .4 * m, rke: .4 * m };
  }
  const _rs = rigStep, gv = new THREE.Vector3();
  rigStep = function (r, dt) {
    const res = _rs.apply(this, arguments);
    try {
      const a = r && r.anim; if (!a || !/^ct_/.test(a.name)) return res;
      setRigPose(r, pose(r, a));
      if (a.opt.face) faceRig(r, a.opt.face.x, a.opt.face.z);
      if (typeof PL !== 'undefined' && PL && PL.state === 'held' && PL.holder && PL.holder.rig === r && r.glove) { r.root.updateMatrixWorld(true); r.glove.getWorldPosition(gv); setBall(gv, true); }      // 球跟著手套走
      if (a.t >= a.dur) r.anim = null;
    } catch (e) { err(e); }
    return res;
  };
  const guard = () => { const c = PL && PL.cover && PL.cover[0]; return c && c.pos === 'P' ? c : E.F && E.F.C; };      // 暴投時可能由投手補本壘
  function step() {
    if (!CT.on || window.__ff || !PL || G.walking || G.freeze || PL.tagChase || (PL.plan && PL.plan.kind === 'hr')) return;
    const f = guard(); if (!f || f.manual || f.chaser || PL.looseF === f || (PL.holder && PL.holder !== f && PL.state === 'held' && PL.ask)) return;
    const h = baseSpot(4), run = E.runners.find(r => r.to === 4 && r.dir > 0 && r.state === 'run' && (r.s > .2 || r.bat === false));
    const mine = f._ct;
    if (mine && mine.pl === PL && mine.r.state === 'home') { f._ct = null; if (free(f.rig.anim)) set(f.rig, 'ct_late', 1.1); return; }
    if (!run || dist2(f.x, f.z, h.x, h.z) > 6) return;
    f._ct = { pl: PL, r: run };
    const b3 = baseSpot(3), d = dist2(h.x, h.z, b3.x, b3.z) || 1, has = PL.state === 'held' && PL.holder === f, k = has ? .9 : .65;
    f.tx = h.x + (b3.x - h.x) / d * k; f.tz = h.z + (b3.z - h.z) / d * k; f.sp = Math.max(f.sp || 0, 6); f.wait = 0;      // 卡在三壘方向的本壘前緣
    const a = f.rig.anim; if (!free(a)) return;
    runnerXZ(run, _rp);
    const face = has || !PL.thr ? { x: _rp.x, z: _rp.z } : { x: PL.thr.x0, z: PL.thr.z0 }, name = has ? 'ct_block' : 'ct_ready';      // 沒球看來球、有球盯跑者
    if (Math.hypot(f.tx - f.x, f.tz - f.z) < .3) { if (!a || a.name !== name) set(f.rig, name, 1e9, { face }); else a.opt.face = face; }
    else if (a && /^ct_/.test(a.name)) f.rig.anim = null;      // 移動中用跑步姿勢
  }
  const _ur = updateRunners;
  updateRunners = function (dt) { const res = _ur.apply(this, arguments); try { step(); } catch (e) { err(e); } return res; };
  const _ta = tagAnim;
  tagAnim = function (f, r, kind) {
    const res = _ta.apply(this, arguments);
    try {
      if (CT.on && !window.__ff && f && r && r.to === 4 && kind !== 'force' && (f.pos === 'C' || f.pos === 'P')) {
        runnerXZ(r, _rp); const th = f.rig.root.rotation.y, sd = (_rp.x - f.x) * Math.cos(th) - (_rp.z - f.z) * Math.sin(th) >= 0 ? 1 : -1;
        set(f.rig, 'ct_tag', 1.8, { sd, face: { x: _rp.x, z: _rp.z } }); f._ct = null;
        dirtPuff((f.x + _rp.x) / 2, (f.z + _rp.z) / 2, 1.6); CAMC.shake = Math.max(CAMC.shake || 0, .1);
      }
    } catch (e) { err(e); }
    return res;
  };
}
