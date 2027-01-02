'use strict';
/* ===== 13zzh-life-detail.js ｜ 角色細節與動作生動化（v1.6.99）=====
   只改外觀：不動判定、能力值、亂數（用自己的 mkRng，不影響區網對戰鎖步）。
   A. 外觀：弧形鬍子／下巴鬍、手指＋拇指、手套縫線、胸前隊名、前排扣、鞋帶
   B. 動態：手勢隨動作握拳／張開、呼吸（跑完較喘）、頭部慣性、落地緩衝、待機小表情
   載入位置：13zzg 之後、14 之前。關閉：LD.on=false（網址 ?ld=0 亦可） */
const LD = { on: !/[?&]ld=0/.test(location.search), geo: {}, rnd: mkRng(0x1d7a11), mats: {} };
LD.low = () => { try { return localStorage.getItem('cpbl_gfx') === 'low'; } catch (e) { return false; } };

/* ---------- 幾何工具 ---------- */
function ldMerge(list) {      // [geometry, x,y,z, sx,sy,sz, rx,rz]
  const pos = [], nor = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
  for (const [src, x, y, z, sx, sy, sz, rx, rz] of list) {
    const g = src.index ? src.toNonIndexed() : src.clone(); q.setFromEuler(e.set(rx || 0, 0, rz || 0)); g.applyMatrix4(m.compose(p.set(x, y, z), q, s.set(sx, sy, sz)));
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); g.dispose();
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return out;
}
const ldBall = () => LD.geo.ball || (LD.geo.ball = new THREE.SphereGeometry(1, 8, 6));
const ldBox = () => LD.geo.box || (LD.geo.box = new THREE.BoxGeometry(1, 1, 1));
function ldFingers() {      // 四指（含指節起伏），原點＝指根
  return LD.geo.fing || (LD.geo.fing = ldMerge([-1.5, -.5, .5, 1.5].map(i => {
    const len = Math.abs(i) > 1 ? .044 : .052; return [ldBall(), i * .045, -len * .8, .006, .025, len, .034, 0, i * .05];
  })));
}
function ldThumb() { return LD.geo.thumb || (LD.geo.thumb = ldMerge([[ldBall(), 0, -.03, 0, .031, .058, .033], [ldBall(), 0, .012, -.008, .038, .036, .038]])); }
function ldMustache() {      // 沿頭部球面彎曲、兩端收尖的鬍子
  if (LD.geo.mus) return LD.geo.mus;
  const N = 20, M = 8, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N * 2 - 1, x = t * .14, y = -.178 - .045 * t * t + .006 * Math.cos(t * Math.PI), z = Math.sqrt(.52 * .52 - x * x - y * y) + .004;
    const r = .027 * (1 - Math.pow(Math.abs(t), 1.7) * .86) * (1 - .25 * Math.exp(-t * t * 60));
    for (let j = 0; j <= M; j++) { const a = j / M * TAU; pos.push(x, y + Math.cos(a) * r, z + Math.sin(a) * r * .7); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return LD.geo.mus = g;
}
function ldStitch() {      // 手套縫線：以射線貼在實際手套表面（正反面）
  if (LD.geo.stitch) return LD.geo.stitch;
  const tmp = new THREE.Mesh(GEO.glove, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), list = [];
  tmp.updateMatrixWorld();
  const hit = (x, y, dir) => { ray.set(new THREE.Vector3(x, y, dir), new THREE.Vector3(0, 0, -dir)); const h = ray.intersectObject(tmp)[0]; return h ? h.point.z + dir * .005 : null; };
  const dash = (x, y, dir, rz) => { const z = hit(x, y, dir); if (z != null) list.push([ldBox(), x, y, z, .007, .019, .006, 0, rz || 0]); };
  for (const d of [1, -1]) {
    for (const x of [-.104, 0, .104]) for (let y = .015; y < .17; y += .028) dash(x, y, d);
    for (let k = 0; k <= 12; k++) { const a = Math.PI * (1.08 + .84 * k / 12); dash(Math.cos(a) * .135, Math.sin(a) * .13 + .015, d, a); }
  }
  tmp.material.dispose(); return LD.geo.stitch = ldMerge(list);
}
function ldWordTex(txt, ink, edge) {
  const k = 'w' + txt + ink + edge;
  return LD.mats[k] || (LD.mats[k] = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, map: canvasTex(384, 112, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.font = '900 ' + (txt.length > 3 ? 62 : 74) + 'px "Noto Sans TC","Noto Sans CJK TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 13; g.strokeStyle = edge; g.strokeText(txt, w / 2, h / 2, w - 30); g.fillStyle = ink; g.fillText(txt, w / 2, h / 2, w - 30);
  }) }));
}
function ldTeam(o) {
  if (typeof G === 'undefined' || !G.teams) return null;
  return G.teams.find(t => t && o.jersey === t.c1) || G.teams.find(t => t && o.jersey === t.c2 && o.belt === t.c1) || null;
}

/* ---------- A. 外觀 ---------- */
function ldBuild(rig, o) {
  const d = rig.ld = { hands: [], curl: .45, open: 0, ph: LD.rnd() * TAU, ex: 0, lean: 0, leanV: 0, dip: 0, dipV: 0, py: 0, vy: 0, em: 2 + LD.rnd() * 6, yaw: null, off: {}, word: null };
  const vis = rig.vis || {}, suit = !!(o.pl && o.pl.suit);
  d.tsx = rig.torso.scale.x; d.tsz = rig.torso.scale.z; d.ay = rig.armL.position.y; d.hy = rig.head.position.y;
  if (LD.low()) return;
  /* 鬍子 */
  if (vis.beard && !rig.suFace) for (const m of rig.head.children) {
    const p = m.geometry && m.geometry.parameters; if (!p) continue;
    if (m.geometry.type === 'BoxGeometry' && p.width === .3 && p.height === .05) { m.geometry = ldMustache(); m.position.set(0, 0, 0); }
    else if (p.radius === .09 && m.position.y < -.3 && m.position.z > .4) { m.position.set(0, -.385, .338); m.scale.set(1.15, .85, .52); m.rotation.x = .75; }
  }
  /* 手指：只加在看得到的手 */
  for (const a of [rig.armL, rig.armR]) {
    const fa = a._fa || a, h = fa.children.find(c => c.geometry === GEO.hand); if (!h) continue;
    const s = a === rig.armL ? 1 : -1, f = new THREE.Group(); f.position.set(0, -.062, .012); f.add(new THREE.Mesh(ldFingers(), h.material)); h.add(f);
    const th = new THREE.Mesh(ldThumb(), h.material); th.position.set(-s * .082, -.012, .045); th.rotation.z = -s * .55; h.add(th);
    d.hands.push({ f, th, s, glove: a === rig.armL && !!rig.glove, bat: !!rig.bat });
  }
  /* 手套縫線 */
  if (rig.glove && !o.catcher) rig.glove.add(new THREE.Mesh(ldStitch(), mat('#f0dfb4')));
  /* 鞋帶 */
  if (!LD.geo.lace) {
    const p = GEO.shoe.attributes.position, top = z => { let y = -1; for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) - z) < .03 && Math.abs(p.getX(i)) < .07) y = Math.max(y, p.getY(i)); return y; };
    const L = []; for (const z of [.04, .085, .13]) { const y = top(z); if (y > -1) L.push([ldBox(), 0, y + .006, z, .105, .01, .016]); }
    LD.geo.lace = ldMerge(L);
  }
  for (const l of [rig.legL, rig.legR]) { const k = l._ka || l, sh = k.children.find(c => c.geometry === GEO.shoe); if (sh) sh.add(new THREE.Mesh(LD.geo.lace, mat('#f7f7f2'))); }
  if (suit) return;
  /* 前排扣＋胸前隊名 */
  const w = vis.w || 1, wd = w * (vis.d || 1), zf = .29 * wd;
  if (!o.catcher && !o.ump) {
    const bt = new THREE.Mesh(LD.geo.btn || (LD.geo.btn = ldMerge([.66, .9, 1.02].map(y => [ldBall(), 0, y, 0, .017, .017, .01]))), mat('#c9ccd4')); bt.position.z = zf + .016; rig.body.add(bt);
    const t = ldTeam(o);
    if (t && t.short) {
      const light = lumOf(o.jersey) > .6, ink = light ? (lumOf(t.c1) < .6 ? t.c1 : (t.cap || '#16233f')) : '#ffffff';
      const sw = vis.sw || 1;
      const m = new THREE.Mesh(LD.geo.word || (LD.geo.word = new THREE.CylinderGeometry(.308, .303, .14, 24, 1, true, -.82, 1.64)), ldWordTex(t.short, ink, light ? '#ffffff' : '#14141c'));
      m.position.y = .79; m.scale.set(w * sw, 1, vis.belly > .02 ? Math.max(wd, (.1 + .28 * (.8 + 2 * vis.belly)) / .306) : wd); rig.body.add(m); d.word = m; d.wsx = w * sw;
    }
  }
}

/* ---------- B. 動態 ---------- */
const LD_FIST = /^(run|swing|recover|bunt|throw|jumpthrow|fistpump|rage|bk_|cel2|cel7|slide|sig|crouch)/;
const LD_OPEN = /^(cheer|cel1|cel5|shrug|hbp|writhe|down|ko|dive|hdive|eject|cel6)/;
function ldUndo(obj, key, d, k) {      // 只有當上一幀加的偏移還在（沒被姿勢覆寫）時才扣回
  const o = d.off[k]; if (o && obj[key] === o.set) obj[key] -= o.add; d.off[k] = null;
}
function ldAdd(obj, key, v, d, k) { obj[key] += v; d.off[k] = { set: obj[key], add: v }; }
function ldPre(r) {
  const d = r.ld; if (!d) return;
  ldUndo(r.head.rotation, 'x', d, 'hx'); ldUndo(r.head.rotation, 'z', d, 'hz'); ldUndo(r.head.position, 'y', d, 'hy');
  ldUndo(r.armL.position, 'y', d, 'al'); ldUndo(r.armR.position, 'y', d, 'ar');
}
function ldTick(r, dt) {
  const d = r.ld; if (!d || !LD.on || window.__ff || !r.root.visible) return; dt = Math.min(dt, .05); if (!(dt > 0)) return;
  if (typeof CAMC !== 'undefined' && CAMC.pos && CAMC.pos.distanceTo(r.root.position) > 60) return;
  const a = r.anim, name = a ? a.name : (r.run > .05 ? 'run' : ''), t = r.t;
  /* 手勢 */
  let curl = .42 + Math.sin(t * 1.3 + d.ph) * .1, open = 0;
  if (name === 'pitch' || name === 'windup') { const u = clamp(a.t / a.dur, 0, 1); curl = u < .6 ? .85 : .15; open = u > .62 && u < .9 ? .7 : 0; }
  else if (LD_OPEN.test(name)) { curl = 0; open = 1; }
  else if (LD_FIST.test(name)) curl = 1;
  const k = 1 - Math.exp(-dt * 14); d.curl += (curl - d.curl) * k; d.open += (open - d.open) * k;
  for (const h of d.hands) {
    const c = h.bat && name !== 'run' && !LD_OPEN.test(name) ? 1 : d.curl;
    h.f.rotation.x = -c * 1.5; h.f.scale.set(1 + d.open * .2, 1 + d.open * .25 - c * .15, 1);
    h.th.rotation.x = -c * .7; h.th.rotation.z = -h.s * (.55 + d.open * .5 - c * .35);
  }
  /* 呼吸：跑動後喘氣，慢慢平復 */
  d.ex = r.run > .05 || name === 'run' ? Math.min(1, d.ex + dt * .45) : Math.max(0, d.ex - dt * .11);
  d.bp = (d.bp || d.ph) + dt * (1.9 + d.ex * 4.2);
  const br = Math.sin(d.bp), amp = .011 + d.ex * .026;
  r.torso.scale.x = d.tsx * (1 + br * amp * .55); r.torso.scale.z = d.tsz * (1 + br * amp);
  if (!a && r.run <= .05) { ldAdd(r.armL.position, 'y', br * amp * .5, d, 'al'); ldAdd(r.armR.position, 'y', br * amp * .5, d, 'ar'); }
  /* 落地緩衝＋頭部慣性（彈簧） */
  const y = r.body.position.y, vy = (y - d.py) / dt; if (d.vy < -.55 && vy > -.12) d.dipV -= Math.min(.5, -d.vy * .22); d.py = y; d.vy = vy;
  d.dipV += (-d.dip * 190 - d.dipV * 17) * dt; d.dip = clamp(d.dip + d.dipV * dt, -.07, .04);
  const yaw = r.root.rotation.y + r.body.rotation.y; let dy = d.yaw == null ? 0 : yaw - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw = yaw;
  if (Math.abs(dy) < 1) d.leanV -= dy * 2.2;
  d.leanV += (-d.lean * 120 - d.leanV * 12) * dt; d.lean = clamp(d.lean + d.leanV * dt, -.16, .16);
  ldAdd(r.head.position, 'y', d.dip, d, 'hy'); ldAdd(r.head.rotation, 'x', -d.dip * 1.6 + br * amp * .5 * (1 + d.ex), d, 'hx'); ldAdd(r.head.rotation, 'z', d.lean, d, 'hz');
  if (d.word) d.word.scale.x = d.wsx * (r.body.scale.x < 0 ? -1 : 1);      // 左打者身體鏡像時，隊名不能反過來
  /* 待機小表情 */
  if (!a && r.run <= .05 && r.fx && typeof FACE !== 'undefined' && FACE.emote) {
    if ((d.em -= dt) <= 0) {
      const bat = typeof E !== 'undefined' && E.bat && E.bat.rig === r;
      const pool = d.ex > .45 ? ['sigh', 'wipe'] : bat ? ['focus', 'squint', 'intense', 'smirk'] : r.ready ? ['focus', 'shout', 'smile', 'squint', 'thinking'] : ['smile', 'thinking', 'grin', 'sigh', 'smirk'];
      FACE.emote(r, pool[(LD.rnd() * pool.length) | 0], .5 + LD.rnd() * .9); d.em = 4 + LD.rnd() * 7;
    }
  }
}

{ const _mk = makeChibi; makeChibi = function (o) { const r = _mk.apply(this, arguments); if (LD.on) try { ldBuild(r, o || {}); } catch (e) { console.error('[life]', e); } return r; }; }
{ const _rs = rigStep; rigStep = function (r, dt) { ldPre(r); _rs.apply(this, arguments); try { ldTick(r, dt); } catch (e) { if (!LD.err) { LD.err = 1; console.error('[life]', e); } } }; }
