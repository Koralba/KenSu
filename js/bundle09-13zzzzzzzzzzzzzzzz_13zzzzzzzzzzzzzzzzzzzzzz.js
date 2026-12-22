/* ===== bundle09-13zzzzzzzzzzzzzzzz_13zzzzzzzzzzzzzzzzzzzzzz.js ｜ v1.6.93 整合檔：依序合併 7 個原檔（載入順序不變）；每段以「>>> FILE」標出原檔名，搜尋即可定位 =====
   13zzzzzzzzzzzzzzzz-fine6.js
   13zzzzzzzzzzzzzzzzz-fine7.js
   13zzzzzzzzzzzzzzzzzz-fine8.js
   13zzzzzzzzzzzzzzzzzzz-fine9.js
   13zzzzzzzzzzzzzzzzzzzz-fine10.js
   13zzzzzzzzzzzzzzzzzzzzz-fine11.js
   13zzzzzzzzzzzzzzzzzzzzzz-fine12.js
*/
/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzzzz-fine6.js >>>>>>>>>> */
/* ===== 13zzzzzzzzzzzzzzzz-fine6.js ｜ v1.6.84：保送小跑＋丟棒（手握棒→鬆開）、「趴下」、板凳真實替補（背號＋名字標籤）、全隊背號、教練／跑者擊掌、板凳迎接得分者 =====
   純外觀層：疊加姿勢（包住 setRigPose）＋自己的球棒物件與簡易物理；不改判定／球數／比分；亂數用自己的 LCG；快轉略過。
   A. 保送（awardBase 內的 makeBatterRunner）：打者先「放手」丟棒（手臂外送、手掌張開、棒子輕拋落地彈跳滾動），再放鬆小跑（手臂擺幅縮小、身體直立、
      步幅略小、偶爾看向投手／一壘教練；速度 ×0.8、起跑多等 0.5 秒讓丟棒看得見）。
   B. 打者擊球後起跑（pre 結束那一刻、手上還有棒）：軟丟／反手拋／甩飛三種（機率 60／28／12），手掌同步張開。
   C. 「趴下」：壘指導教練在「有傳球正飛向跑者目的壘、跑者尚未滑壘」時比 f5_down（重新定義：雙臂外張、掌心向下連續下壓、膝蓋微彎、頭追跑者）。
      一壘教練管 1／2 壘，三壘教練管 3／本壘；同一教練 2.5 秒內不重複。
   D. 板凳區隊友改用 G.teams[side].bench 的真實替補（未上場者，最多 4 人）；球衣背號：球員自己的 num，沒有就用名字穩定雜湊配 1～69（同隊不重號，不改資料）。
      替補被派上場（bench 名單改變）→ 該隊友從板凳消失、名單重建。隊友 rig.root.name = 'bench:背號:姓名'；`F6.roster()` 可列出。
   E. v1.6.84：①保送丟棒改成「手握棒 0.32 秒（棒子下垂、手臂前伸）→鬆開」，棒物件沿用手上那根的位置／朝向／大小，落地依傾角算接觸高度、彈跳後慢慢躺平；
      ②buildTeam 後把空的球員 num 補成固定背號（野手／打者／投手／替補全隊一致、同隊不重號）；板凳隊友頭上有「背號 姓名」小標籤，鏡頭靠近（<26m）才淡入；
      ③跑者上一／三壘停妥 → 該壘教練上前擊掌（右手對左手、擊掌聲、跑者轉向教練後轉回）；④得分跑者走回休息區，經過板凳時最近 1～2 人上前擊掌迎接（跑者舉手回應）。
   關閉：`F6.on=false`；單項 `F6.walk／F6.toss／F6.down／F6.bench=false`；localStorage cpbl2027.fine6=0。計數 `F6.n`；錯誤只印一次 `[f6]`。 */
'use strict';
const F6 = { on: true, walk: true, toss: true, down: true, bench: true, hi5: true, rs: 20271224, n: {}, _e: 0, bats: [], nums: {}, sig: '', inAward: false, clock: 0, pend: [], tw: [], hd: new WeakMap(), sc: new WeakSet(), gt: new WeakSet() };
try { if (localStorage.getItem('cpbl2027.fine6') === '0') F6.on = false; } catch (e) { }
const f6Err = e => { if (!F6._e) { F6._e = 1; console.error('[f6]', e); } };
const f6Rnd = () => { F6.rs = (Math.imul(F6.rs, 1664525) + 1013904223) >>> 0; return F6.rs / 4294967296; };
const f6OK = () => { try { return F6.on && typeof arOK === 'function' && arOK(); } catch (e) { return false; } };
const f6C = (v, a, b) => v < a ? a : v > b ? b : v;
const f6SS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const f6W = (x, a, b, c, d) => f6SS((x - a) / Math.max(1e-6, b - a)) * (1 - f6SS((x - c) / Math.max(1e-6, d - c)));
const f6Add = (d, k, v) => { d[k] = (d[k] || 0) + v; };
const f6N = k => { F6.n[k] = (F6.n[k] || 0) + 1; };

/* ---------------- A/B. 丟棒：棒子物件＋簡易物理 ---------------- */
function f6Hands(r) { try { if (r._f6h) return r._f6h; const L = [], f = a => { const h = a && a.children && a.children.find(c => c.geometry === GEO.hand); if (h) L.push(h); }; f(r.armL); f(r.armR); r._f6h = L; return L; } catch (e) { return []; } }
function f6HandScale(r, k) { for (const h of f6Hands(r)) { if (h._f6s == null) h._f6s = h.scale.clone(); h.scale.set(h._f6s.x * (1 + .45 * k), h._f6s.y * (1 + .25 * k), h._f6s.z * (1 + .45 * k)); } }
function f6BatMesh(rig) { try { const bm = rig.batTilt && rig.batTilt.children[0]; return (bm && bm.children[0]) || null; } catch (e) { return null; } }
function f6Toss(rig, mode, side) {
  if (!F6.toss || !rig || !rig.bat || typeof THREE === 'undefined' || typeof HD === 'undefined' || !HD.batGeo) return;
  const m = new THREE.Mesh(HD.batGeo(undefined, true), HD.batMat), w = new THREE.Vector3(), qn = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1); let ok = false;
  try {      // 沿用手上那根棒的位置（幾何中心）／朝向／大小，丟出去的第一幀和手上完全重疊
    const src = f6BatMesh(rig); rig.root.updateMatrixWorld(true);
    if (src) { src.updateWorldMatrix(true, false); const g = src.geometry; if (!g.boundingBox) g.computeBoundingBox(); g.boundingBox.getCenter(w); w.applyMatrix4(src.matrixWorld); src.matrixWorld.decompose(new THREE.Vector3(), qn, sc); ok = isFinite(w.x + w.y + w.z); }
  } catch (e) { }
  if (!ok) { try { rig.bat.getWorldPosition(w); } catch (e) { } if (!isFinite(w.x + w.y + w.z)) w.set(rig.root.position.x, 1.1, rig.root.position.z); qn.setFromEuler(new THREE.Euler(0, f6Rnd() * 3, 1.2)); sc.set(1, 1, 1); }
  m.castShadow = true; m.position.copy(w); m.quaternion.copy(qn); m.scale.copy(sc); scene.add(m); rig.bat.visible = false;
  const s = side > 0 ? -1 : 1, q = f6Rnd();      // 朝遠離本壘板的一側
  const kind = mode === 'walk' ? (q < .75 ? 'soft' : 'back') : (q < .6 ? 'soft' : q < .88 ? 'back' : 'fling');
  let vx, vy, vz, sz, sy, bn;
  if (kind === 'soft') { vx = s * (.4 + f6Rnd() * .5); vy = 1.0 + f6Rnd() * .5; vz = .2 + f6Rnd() * .4; sz = s * (1 + f6Rnd() * 1.5); sy = (f6Rnd() - .5) * 2; bn = .28; }
  else if (kind === 'back') { vx = s * (1 + f6Rnd() * .8); vy = 1.8 + f6Rnd() * .6; vz = .4 + f6Rnd() * .6; sz = s * (3 + f6Rnd() * 2); sy = (f6Rnd() - .5) * 4; bn = .32; }
  else { vx = s * (2 + f6Rnd() * 1.4); vy = 3 + f6Rnd() * .8; vz = .8 + f6Rnd() * .8; sz = s * (7 + f6Rnd() * 3); sy = (f6Rnd() - .5) * 8; bn = .4; }
  F6.bats.push({ m, vx, vy, vz, sz, sy, bn, age: 0, rest: false, n: 0, hl: .7125 * Math.max(.2, sc.y), settle: 0, flat: new THREE.Quaternion() });
  rig._f6rel = { t: 0, kind }; f6N('toss_' + kind);
  try { if (typeof noiseBurst === 'function') noiseBurst(.04, 520, 2, .08, 'bandpass'); } catch (e) { }
}
const _f6ax = typeof THREE !== 'undefined' ? new THREE.Vector3() : null, _f6up = typeof THREE !== 'undefined' ? new THREE.Vector3(0, 1, 0) : null, _f6dir = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
function f6FlatQ(o) { const m = o.m; _f6ax.set(0, 1, 0).applyQuaternion(m.quaternion); _f6dir.set(_f6ax.x, 0, _f6ax.z); if (_f6dir.lengthSq() < 1e-4) _f6dir.set(1, 0, 0); _f6dir.normalize(); return o.flat.setFromUnitVectors(_f6up, _f6dir); }
function f6BatsStep(dt) {
  for (let i = F6.bats.length - 1; i >= 0; i--) {
    const o = F6.bats[i], m = o.m; o.age += dt;
    if (o.age > 6.5) { try { scene.remove(m); } catch (e) { } F6.bats.splice(i, 1); continue; }
    if (o.rest) { if (o.settle < 1) { o.settle = Math.min(1, o.settle + dt * 2.5); m.quaternion.slerp(o.flat, 1 - Math.exp(-14 * dt)); m.position.y += (.04 - m.position.y) * Math.min(1, dt * 14); } continue; }
    o.vy -= 9.8 * dt; m.position.x += o.vx * dt; m.position.y += o.vy * dt; m.position.z += o.vz * dt; m.rotation.z += o.sz * dt; m.rotation.y += o.sy * dt;
    _f6ax.set(0, 1, 0).applyQuaternion(m.quaternion); const gy = .04 + o.hl * Math.abs(_f6ax.y);      // 接觸高度依傾角：直立時是半根棒高、躺平時只剩棒徑
    if (m.position.y < gy) {
      m.position.y = gy;
      if (Math.abs(o.vy) > 1.1) { o.vy = -o.vy * o.bn; o.vx *= .65; o.vz *= .65; o.sz *= .55; o.sy *= .55; o.n++; if (o.n === 1) { try { if (typeof noiseBurst === 'function') noiseBurst(.06, 380, 2, .1, 'bandpass'); } catch (e) { } f6N('batBounce'); } }
      else { o.vy = 0; const f = Math.pow(.02, dt); o.vx *= f; o.vz *= f; o.sz *= Math.pow(.01, dt); o.sy *= Math.pow(.01, dt); m.quaternion.slerp(f6FlatQ(o), 1 - Math.exp(-5 * dt)); if (Math.hypot(o.vx, o.vz) < .05 && Math.abs(_f6ax.y) < .2) { o.rest = true; f6FlatQ(o); f6N('batRest'); } }
    }
  }
}
function f6BatsClear() { for (const o of F6.bats) { try { scene.remove(o.m); } catch (e) { } } F6.bats.length = 0; }

/* ---------------- 姿勢疊加：放手丟棒（手臂外送＋手掌張開）、保送小跑 ---------------- */
function f6Pose(r, p) {
  const R = (() => { try { return (E.runners || []).find(q => q.rig === r) || null; } catch (e) { return null; } })();
  let d = null, q = null;
  const rel = r._f6rel;
  if (rel) {
    const u = f6C(rel.t / .55, 0, 1), k = f6W(u, 0, .25, .55, 1); d = {};
    const hard = rel.kind === 'fling' ? 1.5 : rel.kind === 'back' ? 1.1 : .7;
    f6Add(d, 'arx', -.6 * hard * k); f6Add(d, 'are', -.3 * k); f6Add(d, 'arz', .35 * hard * k); f6Add(d, 'alx', .25 * k); f6Add(d, 'alz', -.15 * k);   // 手臂放手外送
    f6Add(d, 'bx', .05 * k); f6Add(d, 'hy', .25 * k); f6HandScale(r, f6W(u, 0, .15, .5, .9));                                                           // 手掌張開
    if (u >= 1) { r._f6rel = null; f6HandScale(r, 0); }
  }
  const pd = r._f6pend;
  if (pd) { const u = f6SS((F6.clock - pd.t0) / pd.d); d = d || {}; f6Add(d, 'arx', -.3 * u); f6Add(d, 'alx', -.2 * u); f6Add(d, 'bx', -.05 * u); f6Add(d, 'hx', .12 * u); f6Add(d, 'hy', .1 * u); }      // 鬆手前：手臂前伸、低頭看棒
  const hi = r._f6hi;
  if (hi) { const u = (F6.clock - hi.t0) / hi.dur; if (u >= 1) r._f6hi = null; else { const k = f6W(u, 0, .25, .7, 1), sn = 1 + .06 * Math.sin(u * 20); d = d || {}; if (hi.hand !== 'r') { f6Add(d, 'alx', -2.35 * k * sn); f6Add(d, 'ale', .25 * k); f6Add(d, 'alz', .25 * k); } if (hi.hand !== 'l') { f6Add(d, 'arx', -2.35 * k * sn); f6Add(d, 'are', .25 * k); f6Add(d, 'arz', -.25 * k); } f6Add(d, 'bx', .05 * k); } }
  if (R && R.f6walk && R.state === 'run' && r.run > .1) {      // 保送小跑
    d = d || {}; q = {};
    for (const k of ['alx', 'arx', 'ale', 'are', 'bx', 'llx', 'lrx']) q[k] = (p[k] || 0) * (k === 'llx' || k === 'lrx' ? .72 : .5);   // 縮小擺幅
    const t = r.t || 0, look = f6W(R.s, .1, .3, .6, .85);
    f6Add(d, 'hy', Math.sin(t * 1.3) * .12 + .35 * look * Math.sin(t * .9));      // 偶爾轉頭看投手／一壘教練
    f6Add(d, 'hx', -.03); f6Add(d, 'y', .015 * Math.abs(Math.sin(t * 6.5)));
    if (!R._f6c) { R._f6c = 1; f6N('walkJog'); }
  }
  if (!d && !q) return p;
  const o = Object.assign({}, p);
  if (q) for (const k in q) o[k] = q[k];
  if (d) for (const k in d) o[k] = (o[k] || 0) + d[k];
  return o;
}

/* ---------------- C. 趴下手勢（重新定義 f5_down）＋觸發 ---------------- */
if (typeof NT_ACT !== 'undefined') {
  const env = u => f6W(u, 0, .15, .85, 1);
  NT_ACT.f5_down = { dur: 1.5, face: 'shout', pose(r, a, u) {
    const k = env(u), pump = Math.abs(Math.sin(a.t * 9));
    return { alx: (-.85 - .35 * pump) * k, arx: (-.85 - .35 * pump) * k, ale: .12 * k, are: .12 * k, alz: .55 * k, arz: -.55 * k, bx: .22 * k, y: (-.08 - .03 * pump) * k, lke: .35 * k, rke: .35 * k, hx: .08 * k };
  } };
  const hi5 = left => ({ dur: 1.25, face: 'grin', pose(r, a, u) { const k = f6W(u, 0, .22, .68, 1), sn = 1 + .06 * Math.sin(u * 20), o = { bx: .07 * k, hx: -.05 * k, y: .02 * k * Math.abs(Math.sin(a.t * 8)) };
    if (left) { o.alx = -2.35 * k * sn; o.ale = .25 * k; o.alz = .25 * k; } else { o.arx = -2.35 * k * sn; o.are = .25 * k; o.arz = -.25 * k; }
    if (!a._s && u > .42) { a._s = 1; f6N('hi5'); try { if (typeof noiseBurst === 'function') noiseBurst(.05, 1800, 2, .12, 'bandpass'); } catch (e) { } } return o; } });
  NT_ACT.f6_hi5 = hi5(false); NT_ACT.f6_hi5l = hi5(true);
  if (typeof FX_ANIM !== 'undefined') { FX_ANIM.f5_down = 'shout'; FX_ANIM.f6_hi5 = 'grin'; FX_ANIM.f6_hi5l = 'grin'; }
}
function f6CoachTick(dt) {
  if (!F6.down || typeof FL === 'undefined' || !FL.coaches || !FL.coaches.length) return;
  for (const c of FL.coaches) if (c._f6d > 0) c._f6d -= dt;
  if (typeof PL === 'undefined' || !PL || !PL.thr || PL.thr.t >= PL.thr.dur) return;
  const th = PL.thr;
  for (const R of (E.runners || [])) {
    if (!R || R.state !== 'run' || R.dir <= 0 || R.sliding || R.to < 1) continue;
    if (R.s < .3 || R.s > .85) continue;
    const bs = BASES[R.to % 4]; if (!bs || Math.hypot(th.x1 - bs.x, th.z1 - bs.z) > 4) continue;      // 傳球目標就是這名跑者要去的壘
    const cb = R.to <= 2 ? 1 : 3, c = FL.coaches.find(q => q.base === cb); if (!c || c.rig.anim || c._f6d > 0) continue;
    c._f6d = 2.5; c.rig.anim = { name: 'f5_down', t: 0, dur: 1.5, opt: {} }; f6N('coachDown');
    try { const pr = R.rig.root.position; if (typeof faceRig === 'function') faceRig(c.rig, pr.x, pr.z); } catch (e) { }
  }
}

/* ---------------- 擊掌：教練⇄跑者、板凳⇄得分者 ---------------- */
function f6Tween(rig, tx, tz, dur, restoreYaw) { const p = rig.root.position; F6.tw.push({ rig, x0: p.x, z0: p.z, tx, tz, t: 0, dur, ry: restoreYaw ? rig.root.rotation.y : null }); }
function f6TweenStep(dt) {
  for (let i = F6.tw.length - 1; i >= 0; i--) {
    const o = F6.tw[i]; o.t += dt; const u = o.t / o.dur, k = f6W(u, .05, .3, .62, .95);
    try { if (u >= 1 || !o.rig.root.parent) { o.rig.root.position.x = o.x0; o.rig.root.position.z = o.z0; if (o.ry != null) o.rig.root.rotation.y = o.ry; F6.tw.splice(i, 1); } else { o.rig.root.position.x = o.x0 + (o.tx - o.x0) * k; o.rig.root.position.z = o.z0 + (o.tz - o.z0) * k; } } catch (e) { F6.tw.splice(i, 1); }
  }
}
function f6Hi5Tick(dt) {
  f6TweenStep(dt); if (!F6.hi5 || G.mode !== 'play') return;
  if (G.phase === 'pre' && G.on && typeof FL !== 'undefined' && FL.coaches) for (let i = 0; i < 3; i++) {      // 跑者上一／三壘停妥 → 該壘教練上前擊掌
    const R = G.on[i]; if (!R || !R.rig || R.state !== 'on' || R.rig.anim || F6.hd.get(R.rig) === i + 1) continue; const base = i + 1; if (base === 2) continue;
    const c = FL.coaches.find(q => q.base === base); if (!c || c.rig.anim) continue; F6.hd.set(R.rig, base); if (f6Rnd() > (base === 1 ? .85 : .6)) continue;
    const rp = R.rig.root.position, cp = c.rig.root.position, dc = Math.hypot(cp.x - rp.x, cp.z - rp.z); if (dc > 7 || dc < .3) continue;
    const tx = rp.x + (cp.x - rp.x) / dc * 1.1, tz = rp.z + (cp.z - rp.z) / dc * 1.1;
    f6Tween(c.rig, tx, tz, 1.25, false); try { faceRig(c.rig, rp.x, rp.z); faceRig(R.rig, cp.x, cp.z); } catch (e) { }
    f6Tween(R.rig, rp.x, rp.z, 1.25, true); c.rig.anim = { name: 'f6_hi5', t: 0, dur: 1.25, opt: {} }; R.rig.anim = { name: 'f6_hi5l', t: 0, dur: 1.25, opt: {} }; f6N('coachHi5');
  }
  if (typeof WK !== 'undefined' && WK.list.length && F5.mates.length) for (const w of WK.list) {      // 得分跑者走回休息區 → 經過板凳最近 1～2 人上前擊掌
    const rg = w.rig; if (!rg || !F6.sc.has(rg) || F6.gt.has(rg)) continue; const p = rg.root.position;
    const near = F5.mates.map(m => ({ m, d: Math.hypot(m.rig.root.position.x - p.x, m.rig.root.position.z - p.z) })).filter(o => o.d < 4 && !o.m.rig.anim).sort((a, b) => a.d - b.d).slice(0, 2);
    if (!near.length) continue; F6.gt.add(rg);
    near.forEach((o, k) => { const mp = o.m.rig.root.position, dd = Math.max(.3, o.d), st = Math.min(.9, Math.max(0, dd - .9)); f6Tween(o.m.rig, mp.x + (p.x - mp.x) / dd * st, mp.z + (p.z - mp.z) / dd * st, 1.25, true); try { faceRig(o.m.rig, p.x, p.z); } catch (e) { } o.m.rig.anim = { name: k ? 'f6_hi5l' : 'f6_hi5', t: 0, dur: 1.25, opt: {} }; });
    rg._f6hi = { t0: F6.clock, dur: 1.1, hand: near.length > 1 ? 'b' : 'l' }; try { faceEmote(rg, 'joyshout', 1.2); } catch (e) { } f6N('benchGreet');
  }
}

/* ---------------- D. 板凳隊友：真實替補名單＋背號 ---------------- */
function f6Hash(s) { try { if (typeof hashStr === 'function') return hashStr(s) >>> 0; } catch (e) { } let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function f6NumFor(team, pl) {
  if (pl && pl.num !== '' && pl.num != null) return String(pl.num);
  const key = (team.id || team.short || '?') + '|' + pl.name; if (F6.nums[key]) return F6.nums[key];
  const used = new Set(); for (const k in F6.nums) if (k.indexOf((team.id || team.short || '?') + '|') === 0) used.add(F6.nums[k]);
  for (const g of [].concat(team.lineup || [], team.bench || [], team.pitchers || [])) if (g && g.num !== '' && g.num != null) used.add(String(g.num));
  let n = f6Hash('no:' + key) % 69 + 1; for (let i = 0; i < 69 && used.has(String(n)); i++) n = n % 69 + 1;
  return F6.nums[key] = String(n);
}
function f6Number(t) { if (!t) return; for (const g of [].concat(t.lineup || [], t.bench || [], t.pitchers || [])) if (g && (g.num === '' || g.num == null)) g.num = f6NumFor(t, g); }      // 全隊背號：寫回球員 num（野手／打者／投手 rig 建立時就帶號碼）
function f6Label(num, name, color) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = 'rgba(10,14,22,.62)'; x.beginPath(); if (x.roundRect) x.roundRect(4, 8, 248, 48, 14); else x.rect(4, 8, 248, 48); x.fill();
  x.font = '800 30px "Noto Sans TC","Microsoft JhengHei",sans-serif'; x.textBaseline = 'middle'; x.fillStyle = color || '#ffd24a'; x.textAlign = 'left'; x.fillText(String(num), 18, 34);
  x.fillStyle = '#fff'; x.font = '700 26px "Noto Sans TC","Microsoft JhengHei",sans-serif'; x.fillText(String(name), 18 + 14 + x.measureText(String(num)).width, 34);
  const tx = new THREE.CanvasTexture(cv), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, opacity: 0, depthWrite: false }));
  sp.scale.set(1.9, .475, 1); sp.position.set(0, 2.45, 0); sp.visible = false; return sp;
}
function f6LabelStep(dt) {
  if (typeof camera === 'undefined') return; const wp = F6._wp || (F6._wp = new THREE.Vector3());
  for (const m of F5.mates) { const sp = m.lab; if (!sp) continue; try { m.rig.root.getWorldPosition(wp); const d = camera.position.distanceTo(wp), tg = .92 * f6SS((26 - d) / 8); sp.material.opacity += (tg - sp.material.opacity) * Math.min(1, dt * 6); sp.visible = sp.material.opacity > .02; } catch (e) { } }
}
function f6BenchList(team) { return ((team && team.bench) || []).filter(x => x && !x.out).slice(0, 4); }
function f6Sig(side) { const t = G.teams && G.teams[side]; return t ? side + ':' + f6BenchList(t).map(x => x.name).join(',') : ''; }
F6.roster = () => F5.mates.map(m => m.rig.root.name);
function f5BenchBuild() {      // 覆寫 fine5 的版本：改用真實替補＋背號
  f5BenchClear(); const side = G.half, team = G.teams && G.teams[side]; if (!team || typeof makeChibi !== 'function') return;
  const st = teamStyle(side), sx = side === 1 ? 1 : -1, list = F6.bench ? f6BenchList(team) : [];
  const n = F6.bench ? list.length : 4;
  for (let i = 0; i < n; i++) {
    const pl = list[i] || null, num = pl ? f6NumFor(team, pl) : '';
    const rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, helmet: false, pl: pl ? { name: pl.name, num } : undefined });
    const bx0 = (typeof WK !== 'undefined' ? WK.sideX : 15) + 1.6, bz0 = (typeof WK !== 'undefined' ? WK.sideZ : 7) - 1.6;      // 休息區（與 13zv／13zzs 一致：x=±15、z=+7）外側，留出得分者走回來停的位置
    const x = sx * (bx0 + i * 1.25), z = bz0 + (i % 2) * .6; rig.root.position.set(x, 0, z); scene.add(rig.root);
    try { faceRig(rig, sx * 3, -14); } catch (e) { }
    let lab = null; if (pl) { rig.root.name = 'bench:' + num + ':' + pl.name; if (pl.num === '' || pl.num == null) pl.num = num; try { lab = f6Label(num, pl.name, st.cap && /^#/.test(st.cap) && st.cap.length >= 7 && (parseInt(st.cap.slice(1, 3), 16) * .3 + parseInt(st.cap.slice(3, 5), 16) * .6 + parseInt(st.cap.slice(5, 7), 16) * .1) > 90 ? st.cap : '#ffd24a'); rig.root.add(lab); } catch (e) { lab = null; } }
    F5.mates.push({ rig, next: 1 + f5Rnd() * 3, mood: 0, pl, lab });
  }
  F5.key = (G.inning || 1) * 2 + (G.half || 0); F5.last = { outs: G.outs, sc: (G.score && G.score[side]) || 0, run: 0 }; F6.sig = f6Sig(side); f6N('benchBuild');
}

/* ---------------- 掛入 ---------------- */
{
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    try { if (r && p && F6.on && !window.__ff && f6OK() && (r._f6rel || r._f6pend || r._f6hi || (!r.anim && r.run > .1))) p = f6Pose(r, p); } catch (e) { f6Err(e); }
    return _srp.call(this, r, p);
  };
  const _rs = rigStep;
  rigStep = function (r, dt) {
    try { if (r && r._f6rel && dt > 0) r._f6rel.t += dt; } catch (e) { f6Err(e); }
    const res = _rs.apply(this, arguments);
    try { const pd = r && r._f6pend; if (pd && r.bat && r.bat.visible) { const u = f6SS((F6.clock - pd.t0) / pd.d); r.bat.position.y -= .12 * u; r.bat.position.z += .05 * u; } } catch (e) { f6Err(e); }      // 鬆手前：棒子微微下垂、往前送
    return res;
  };
  const _mbr = makeBatterRunner;
  makeBatterRunner = function () {
    let b = null, vis = false; const walk = F6.inAward;
    try { b = E.bat; vis = !!(b && b.rig && b.rig.bat && b.rig.bat.visible); } catch (e) { }
    const r = _mbr.apply(this, arguments);
    try {
      if (r && f6OK()) {
        r.f6side = b ? b.side : 1;
        if (walk && F6.walk) { r.f6walk = true; r.spd *= .8; r.pre = Math.max(r.pre || 0, .55); }
        if (walk && vis && b) { r.f6t = 1; if (F6.toss) { b.rig.bat.visible = true; b.rig._f6pend = { t0: F6.clock, d: .32 }; F6.pend.push({ rig: b.rig, t0: F6.clock, d: .32, side: b.side }); } else f6Toss(b.rig, 'walk', b.side); }      // 先握著棒 0.32 秒，再鬆手
      }
    } catch (e) { f6Err(e); }
    return r;
  };
  const _aw = awardBase;
  awardBase = function () { F6.inAward = true; try { return _aw.apply(this, arguments); } finally { F6.inAward = false; } };
  const _bt = buildTeam;
  buildTeam = function () { const t = _bt.apply(this, arguments); try { if (F6.on) f6Number(t); } catch (e) { f6Err(e); } return t; };
  const _sr = scoreRunner;
  scoreRunner = function (r) { try { if (r && r.rig) F6.sc.add(r.rig); } catch (e) { } return _sr.apply(this, arguments); };
  const _bc = f5BenchClear;
  f5BenchClear = function () { for (const m of F5.mates) if (m.lab) { try { m.lab.material.map.dispose(); m.lab.material.dispose(); } catch (e) { } m.lab = null; } return _bc.apply(this, arguments); };
  const _ur = updateRunners;
  updateRunners = function (dt) {
    try {
      if (dt > 0) F6.clock += dt;
      if (f6OK() && !window.__ff) {
        for (const R of (E.runners || [])) if (R && R.bat && !R.f6t && R.pre > 0 && R.pre - dt <= 0 && R.rig && R.rig.bat && R.rig.bat.visible) { R.f6t = 1; f6Toss(R.rig, 'hit', R.f6side || 1); }      // 擊球後起跑：pre 即將結束且手上還有棒 → 丟棒
        for (const R of (E.runners || [])) if (R && R.f6walk && R.rig && R.rig._f6pend && R.pre > 0 && R.pre - dt <= 0) { const j = F6.pend.findIndex(o => o.rig === R.rig); if (j >= 0) F6.pend.splice(j, 1); R.rig._f6pend = null; if (R.rig.bat && R.rig.bat.visible) f6Toss(R.rig, 'walk', R.f6side || 1); }      // 保險：起跑等待結束前一定鬆手
        for (let i = F6.pend.length - 1; i >= 0; i--) { const o = F6.pend[i]; if (F6.clock - o.t0 >= o.d) { F6.pend.splice(i, 1); o.rig._f6pend = null; if (o.rig.bat && o.rig.bat.visible) f6Toss(o.rig, 'walk', o.side); } }      // 保送：握棒時間到 → 鬆手
      }
    } catch (e) { f6Err(e); }
    const res = _ur.apply(this, arguments);
    try {
      if (f6OK()) {
        f6BatsStep(dt); f6CoachTick(dt); f6Hi5Tick(dt); f6LabelStep(dt);
        if (F6.bench && F5.mates.length && G.mode === 'play' && G.teams) { const sg = f6Sig(G.half); if (sg !== F6.sig) { f5BenchClear(); F6.sig = sg; } }
      } else if (F6.bats.length) f6BatsClear();
    } catch (e) { f6Err(e); }
    return res;
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzzzzz-fine7.js >>>>>>>>>> */
/* v1.6.85：①撿界外球不穿牆（野手與地面球限制在牆內、本壘後網前）②板凳隊友改在球員休息區看球，爭議／衝突時衝出、結束後走回。
   關閉：F7.on=false */
'use strict';
const F7 = { on: true, BACK_Z: 12.6, GAP: 1.3, DX: 18.8, DZ: 7.6, built: false, _e: 0 };
const f7Err = e => { if (!F7._e) { F7._e = 1; console.error('[f7]', e); } };
function f7In(x, z) {      // 回傳限制在球場可活動範圍內的座標
  const r = Math.hypot(x, z), m = wallRadius(Math.atan2(x, -z) * 180 / Math.PI) - F7.GAP;
  if (r > m) { x *= m / r; z *= m / r; }
  return { x, z: Math.min(z, F7.BACK_Z) };
}
function f7Keep(f) {
  if (!F7.on || !f || !f.rig) return;
  const t = f7In(f.tx, f.tz); f.tx = t.x; f.tz = t.z;
  const p = f7In(f.x, f.z);
  if (p.x !== f.x || p.z !== f.z) { f.x = p.x; f.z = p.z; f.v = 0; f.rig.root.position.x = p.x; f.rig.root.position.z = p.z; }
}
{
  const _mv = moveFielder;
  moveFielder = function (f, dt) { try { f7Keep(f); } catch (e) { f7Err(e); } const r = _mv.apply(this, arguments); try { f7Keep(f); } catch (e) { f7Err(e); } return r; };
  const _sb = setBall;      // 落地的球滾到牆／後網前就停住，野手才撿得到
  setBall = function (p) {
    try {
      if (F7.on && p && p.y < 1.6 && typeof PL !== 'undefined' && ((PL && (PL.foul || PL.looseF)) || COAST.co)) {
        const q = f7In(p.x, p.z);
        if (q.x !== p.x || q.z !== p.z) { const a = Array.from(arguments); a[0] = { x: q.x, y: p.y, z: q.z }; return _sb.apply(this, a); }
      }
    } catch (e) { f7Err(e); }
    return _sb.apply(this, arguments);
  };
  const _fs = COAST.foulStep;
  COAST.foulStep = function (pl, dt) {
    _fs.apply(this, arguments);
    try {
      const f = pl && pl.coF; if (!F7.on || !f || pl.coHeld || _co.y >= 1.6) return;
      const q = f7In(_co.x, _co.z);
      if (dist2(f.x, f.z, q.x, q.z) < 1.3) { pl.coHeld = true; f.chaser = false; f.tx = f.x; f.tz = f.z; f.hasBall = true; f.hold = .25; f.rig.anim = { name: 'pickup', t: 0, dur: .25, opt: {} }; }
    } catch (e) { f7Err(e); }
  };
}
/* ---- 球員休息區（左右各一座） ---- */
function f7Dugouts() {
  if (F7.built) return; F7.built = true;
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(sx * F7.DX, 0, F7.DZ);
    const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x * sx, y, z); g.add(m); };
    box(2.8, .06, 7, 0x55504a, .2, .03, 0);                  // 地板
    box(.2, 3, 7, 0x1d2c4a, 1.6, 1.5, 0);                    // 後牆
    box(3, .18, 7.3, 0x26344f, .25, 3.05, 0);                // 屋頂
    for (const z of [-3.5, 3.5]) { box(2.8, 1.2, .15, 0x1d2c4a, .2, .6, z); box(.14, 3, .14, 0xc9ced6, -1.1, 1.5, z); }
    box(.12, .1, 7, 0xc9ced6, -1.1, 1.05, 0);                // 前欄杆
    for (const z of [-2.3, 0, 2.3]) box(.1, 1, .1, 0xc9ced6, -1.1, .5, z);
    box(.5, .45, 6, 0x6b4a2a, 1.2, .3, 0);                   // 長椅
    scene.add(g);
  }
}
const f7Hot = () => !!((typeof EV !== 'undefined' && EV.brawl) || E.argC);
function f7Home(i, sx) { return { x: sx * (F7.DX - .45 + (i % 2) * .5), z: F7.DZ - 2.4 + i * 1.6 }; }
{
  const _bb = f5BenchBuild;
  f5BenchBuild = function () {
    _bb.apply(this, arguments);
    try {
      if (!F7.on) return; f7Dugouts(); const sx = G.half === 1 ? 1 : -1;
      F5.mates.forEach((m, i) => { const h = f7Home(i, sx); m.rig.root.position.set(h.x, 0, h.z); faceRig(m.rig, 0, -10); });
    } catch (e) { f7Err(e); }
  };
  const _bt = f5BenchTick;
  f5BenchTick = function (dt) {
    _bt.apply(this, arguments);
    try {
      if (!F7.on || G.mode !== 'play') return; f7Dugouts();
      const hot = f7Hot(), sx = G.half === 1 ? 1 : -1;
      F5.mates.forEach((m, i) => {
        const p = m.rig.root.position, h = f7Home(i, sx);
        // 爭議：衝到界外線旁圍觀聲援；肢體衝突（非抗議）衝得更近
        const fight = typeof EV !== 'undefined' && EV.brawl && EV.brawl.kind !== 'protest';
        const t = hot ? { x: sx * ((fight ? 4.5 : 9) + i * 1.2), z: 4.5 - (i % 2) * 1.4 } : h;
        const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
        if (d > .12) {
          const st = Math.min(d, (hot ? 7 : 3) * dt); p.x += dx / d * st; p.z += dz / d * st;
          m.rig.anim = null; m.rig.run = hot ? 1.6 : .8; faceRig(m.rig, t.x, t.z); m.moving = true;
        } else if (m.moving) { m.moving = false; m.rig.run = 0; faceRig(m.rig, 0, -10); }
      });
    } catch (e) { f7Err(e); }
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzzzzzz-fine8.js >>>>>>>>>> */
/* v1.6.86：①ABS 挑戰演出：捕手／打者摸頭盔＋教練指示 → 主審比回放手勢、聽耳機 → 才進檢視畫面
   ②全壘打／長打／失分安打後，守備方轉身不再盯著球，做失落／無奈／生氣／不安動作。關閉：F8.on=false */
'use strict';
const F8 = { on: true, seq: null, ch: [0, 0], _e: 0 };
const f8Err = e => { if (!F8._e) { F8._e = 1; console.error('[f8]', e); } };
const f8OK = () => F8.on && typeof AR !== 'undefined' && arOK() && G.mode === 'play' && !(typeof vsOn === 'function' && vsOn());
Object.assign(AR_POSE, {
  f8head: { arx: -2.35, are: 2.1, arz: -1.25, hx: .08, hy: 0 },                       // 摸頭盔
  f8order: { arx: -1.55, are: .1, arz: -.1, alx: -2.3, ale: 2.1, alz: 1.2, hy: 0 },   // 教練：指向主審＋摸頭
  f8circle: { arx: -2.9, are: .35, arz: -.2, hx: -.08, hy: 0 },                        // 主審：舉手畫圈（看回放）
  f8phone: { arx: -2.0, are: 2.3, arz: -1.2, alx: -2.0, ale: 2.3, alz: 1.2, hx: .14, hy: 0 },
  f8knees: { bx: .7, hx: .25, alx: -.75, arx: -.75, ale: .15, are: .15, llx: -.3, lrx: -.3, lke: .45, rke: .45, hy: 0 },
  f8hips: { alz: .6, arz: -.6, ale: 1.7, are: 1.7, alx: .25, arx: .25, hx: .1, bx: -.04, hy: 0 },
  f8down: { hx: .5, bx: .2, alx: .05, arx: .05, ale: .1, are: .1, hy: 0 },
  f8hat: { alx: -2.5, arx: -2.5, ale: 2.0, are: 2.0, alz: 1.0, arz: -1.0, hx: -.15, hy: 0 },   // 雙手抱頭
  f8shrug: { alz: .5, arz: -.5, alx: -.5, arx: -.5, ale: 1.2, are: 1.2, hx: .15, hy: 0 },
  f8kick: { hx: .35, bx: .1, lrx: 0, alz: .3, arz: -.3, hy: 0 },                      // 踢土
  f8wipe: { arx: -2.2, are: 2.0, arz: -.7, hx: .15, hy: 0 },                          // 擦汗
  f8nerv: { alx: -.8, arx: -.8, ale: 1.5, are: 1.5, alz: -.3, arz: .3, hy: 0 }        // 不安：手套抱胸前、左右張望
});
function f8Wave(t) {
  AR_POSE.f8circle.arz = -.25 + Math.cos(t * 13) * .35; AR_POSE.f8circle.arx = -2.85 + Math.sin(t * 13) * .25;
  AR_POSE.f8kick.lrx = -Math.max(0, Math.sin(t * 7)) * .9;
  AR_POSE.f8nerv.hy = Math.sin(t * 3.2) * .7; AR_POSE.f8down.hy = Math.sin(t * 4) * .18; AR_POSE.f8shrug.hy = Math.sin(t * 6) * .35;
}
/* ---------------- ① ABS 挑戰演出 ---------------- */
function f8Team() {      // 本次挑戰的是哪一隊：看誰的挑戰次數剛增加
  const now = [0, 1].map(t => (G.absStat && G.absStat[t] && G.absStat[t].ch) || 0), t = now[1] !== F8.ch[1] ? 1 : 0;
  F8.ch = now; return t;
}
function f8Seq(go) {
  const team = f8Team(), off = team === G.half, R = arRigs(), C = R.C, U = R.U;
  const who = off ? ((E.runners.find(q => !q.bat && q.state === 'on') || {}).rig || R.bat) : C;
  const made = !E.argC || E.argC.st === 'out';
  if (made && E.argC) { scene.remove(E.argC.rig.root); E.argC = null; }
  argCoachIn(team);
  if (E.argC) { E.argC.x = (team === 1 ? 1 : -1) * 7; E.argC.z = -.5; E.argC.rig.root.position.set(E.argC.x, 0, E.argC.z); }
  if (E.argC) { E.argC.tx = (team === 1 ? 1 : -1) * 4.2; E.argC.tz = -.8; }
  const cx = team === 1 ? -3 : 3; [C, U].forEach(r => { if (r) { r.anim = null; r.ready = false; faceRig(r, cx, -2); } });            // 捕手、主審起身，手勢才看得清楚
  const s = F8.seq = { team, who, rigs: [C, U, R.bat, who].filter((r, i, a) => r && a.indexOf(r) === i), t: 0, last: performance.now() };
  arPose(who, 'f8head', 1.7, .1); arFace(who, 'focus', 3);
  say(`${sideName(team)}${off ? '打者' : '捕手'}摸頭盔示意，教練指示挑戰！`);
  rpAt(1400, () => { if (F8.seq !== s) return; arPose(U, 'f8circle', 1.2); arFace(U, 'focus', 3); say('主審比出手勢：調閱回放確認。'); });
  rpAt(2700, () => { if (F8.seq !== s) return; arPose(U, 'f8phone', .9); });
  rpAt(3550, () => { if (F8.seq !== s) return; F8.seq = null; s.rigs.forEach(r => { r._ar = null; }); if (made) coachBack(); go(); });
  const loop = () => {
    if (F8.seq !== s) return;
    try {
      const n = performance.now(), dt = Math.min(.05, (n - s.last) / 1000); s.last = n; s.t += dt; f8Wave(s.t);
      if (s.t > 6) { F8.seq = null; return; }      // 保險：換場／重開時不殘留
      if (G.freeze) s.rigs.forEach(r => rigStep(r, dt));
    } catch (e) { f8Err(e); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
for (const [get, set] of [[() => showHawk, f => { showHawk = f; }], [() => showRaceReplay, f => { showRaceReplay = f; }], [() => showFieldReplay, f => { showFieldReplay = f; }]]) {
  const o = get();
  set(function () {
    const a = arguments, self = this;
    if (!f8OK() || F8.seq) return o.apply(self, a);
    try { f8Seq(() => o.apply(self, a)); } catch (e) { f8Err(e); F8.seq = null; return o.apply(self, a); }
  });
}
{
  const _ua = updateArgCoach;      // 挑戰時教練走到定位後是「下指示」，不是暴怒跳腳
  updateArgCoach = function (dt) {
    const c = E.argC, s = F8.seq;
    if (!s || !c || c.st !== 'argue') return _ua.apply(this, arguments);
    faceRig(c.rig, 0, 1.6); c.rig.run = 0; c.rig.anim = null;
    if (!c.rig._ar) arPose(c.rig, 'f8order', 3);
    rigStep(c.rig, dt);
  };
  const _r = renderer.render;      // 演出期間改用本壘特寫機位（畫完立刻還原）
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  renderer.render = function (sc, cam) {
    if (!F8.seq || sc !== scene || cam !== camera) return _r.apply(this, arguments);
    p.copy(cam.position); q.copy(cam.quaternion);
    cam.position.set(F8.seq.team === 1 ? -7 : 7, 3.4, -4.6); cam.lookAt(0, 1.4, 1.6); cam.updateMatrixWorld();
    try { return _r.apply(this, arguments); } finally { cam.position.copy(p); cam.quaternion.copy(q); cam.updateMatrixWorld(); }
  };
}
/* ---------------- ② 守備方失分反應 ---------------- */
function f8React(kind) {
  const hr = kind === 'HR' || kind === 'H4', pressed = !!(G.on && (G.on[1] || G.on[2]));
  const rest = ['f8hips', 'f8down', 'f8shrug', 'f8kick', 'f8hat', 'f8hips', 'f8down'];
  let i = (G.outs + G.inning + (G.bi ? G.bi[G.half] : 0)) % rest.length;
  for (const pos in E.F) {
    const f = E.F[pos]; if (!f || !f.rig) continue;
    let pose, face, wait = /^(LF|CF|RF)$/.test(pos) ? 1.1 : .6;
    if (pos === 'P') { pose = hr ? 'f8knees' : pressed ? 'f8nerv' : 'f8wipe'; face = hr ? 'sad' : 'worry'; }
    else if (pos === 'C') { pose = hr ? 'f8hips' : 'f8down'; face = 'frustrated'; }
    else { pose = rest[i++ % rest.length]; face = pose === 'f8kick' ? 'angry' : pose === 'f8hat' ? 'worry' : pose === 'f8down' ? 'sad' : 'sigh'; }
    f.f8 = { pose, face, wait, t: 0, dur: hr ? 9 : 4.5, on: false };
  }
}
function f8Stop(f) { if (f.f8 && f.f8.on && f.rig._ar) f.rig._ar = null; f.f8 = null; }
{
  const _ff = fieldFace;
  fieldFace = function (f, dt) {
    const s = f && f.f8, r = f && f.rig;
    if (!s || !r) return _ff.apply(this, arguments);
    try {
      s.t += dt; f8Wave(r.t);
      if (!F8.on || s.t > s.dur || G.phase === 'windup' || G.phase === 'flight') { f8Stop(f); return _ff.apply(this, arguments); }
      if (s.t < s.wait || r.run > 0 || f.hasBall || (f.v || 0) > .8) return _ff.apply(this, arguments);
      if (r.anim && (r.anim.name === 'crouch' || r.anim.name === 'stance' || r.anim.t >= r.anim.dur)) r.anim = null;
      if (r.anim) return;      // 其他情緒動作（例如投手摔手套）進行中：讓它演完
      if (!s.on) { s.on = true; arPose(r, s.pose, s.dur - s.t); arFace(r, s.face, s.dur - s.t); }
      // 轉身背對球：投手／外野面向本壘，捕手看向投手丘，內野面向投手
      const tx = 0, tz = /^(LF|CF|RF|P)$/.test(f.pos) ? 1 : MOUND.z;
      let dy = Math.atan2(tx - f.x, tz - f.z) - r.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.root.rotation.y += dy * Math.min(1, dt * 4);
    } catch (e) { f8Err(e); }
  };
  const _ht = hrTrotStart;
  hrTrotStart = function () { const x = _ht.apply(this, arguments); try { if (f8OK()) f8React('HR'); } catch (e) { f8Err(e); } return x; };
  let runs = 0;
  const _fa = finishAB;
  finishAB = function (kind) {
    const total = G.score[0] + G.score[1], scored = total > runs; runs = total;
    const x = _fa.apply(this, arguments);
    try { if (f8OK() && !G.over && G.outs < 3 && (/^H[234]$/.test(kind) || (kind === 'H1' && scored))) f8React(kind); } catch (e) { f8Err(e); }
    return x;
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzzzzzzz-fine9.js >>>>>>>>>> */
/* v1.6.87：球隊帽色一致。比賽中的球員（含教練）若角色設定成「遮陽帽圈／不戴帽」，或髮型／頭飾會蓋住帽子，
   全部改成戴該隊標準球帽（帽色＝球隊色），髮型換成帽子底下合理的樣式，頭頂的貓耳／光環／犄角等頭飾拿掉。
   只影響比賽中的外觀；生涯建立角色預覽、劇情場景不受影響。關閉：F9.on=false */
'use strict';
const F9 = { on: true, _e: 0, n: 0 };
const F9_TALL = { cone: 'short', sucone: 'short', saiyan: 'flip', spiky: 'flip', swirl: 'short', pineapple: 'short', ahoge: 'short', sprout: 'short', mushroom: 'bowl', afro: 'curly', puffs: 'curly', topknot: 'lowpony', bun: 'lowpony', spacebuns: 'twintail', twinbun: 'twintail', halfup: 'lowpony', jellyfish: 'bob', balding: 'buzz', combover: 'short' };
const F9_ACC = { 1: 1, 2: 1, 4: 1, 9: 1, 10: 1, 11: 1, 12: 1 };      // 頭頂類頭飾（貓耳、兔耳、皇冠、花、光環、犄角、海盜帽）
{
  const _mk = makeChibi;
  makeChibi = function (o) {
    try {
      if (F9.on && o && o.cap && !o.ump && !(o.pl && o.pl.suit) && G.mode === 'play') {
        const v0 = o.vis || visFor(o.pl ? o.pl.name : 'x'), hat = v0.hatMode;
        const fix = hat === 'visor' || hat === 'bare', tall = F9_TALL[v0.hair], acc = F9_ACC[v0.acc];
        if (fix || tall || (fix && acc)) {
          const v = Object.assign({}, v0, { hatMode: fix ? 'std' : hat });
          if (tall) { v.hair = tall; v.tipCol = v.hairCol; }
          if (fix && acc) v.acc = 0;
          o = Object.assign({}, o, { vis: v }); F9.n++;
        }
      }
    } catch (e) { if (!F9._e) { F9._e = 1; console.error('[f9]', e); } }
    return _mk.call(this, o);
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzzzzzzzz-fine10.js >>>>>>>>>> */
/* v1.6.88：中央大字通知（toast）排隊＋去重＋拉長停留，避免連發閃爍。
   ・每則至少相隔 1.9 秒；同樣文字 3 秒內不重複；排隊超過 3 則，丟掉最舊的非重要訊息；重要訊息（全壘打／得分／三振／出局…）不丟。
   ・動畫由 1.3 秒拉長到 1.9 秒。快轉、連線對戰直接放行。關閉：TQ.on=false */
'use strict';
const TQ = { on: true, q: [], last: 0, lastTxt: '', lastAt: 0, timer: 0, gap: 1900 };
{
  const st = document.createElement('style'); st.textContent = '#toast.show{animation-duration:1.9s!important}'; document.head.appendChild(st);
  const _t = toast, HI = /全壘打|得分|三振|出局|再見|逆轉|改判|維持原判|ABS|受傷|驅逐|比賽/;
  const pass = () => window.__ff || !TQ.on || G.mode !== 'play' || (typeof vsOn === 'function' && vsOn());
  const run = it => { TQ.last = performance.now(); TQ.lastTxt = it.txt; TQ.lastAt = TQ.last; try { _t.apply(null, it.args); } catch (e) { console.error('[tq]', e); } };
  const pump = () => {
    TQ.timer = 0; if (!TQ.q.length) return; const w = TQ.last + TQ.gap - performance.now();
    if (w > 20) { TQ.timer = setTimeout(pump, w); return; }
    const now = performance.now(); TQ.q = TQ.q.filter(i => i.hi || now - i.at < 3500);      // 等太久的次要訊息過期，避免跟場上動作脫節
    const it = TQ.q.shift(); if (it) run(it); if (TQ.q.length) TQ.timer = setTimeout(pump, TQ.gap);
  };
  toast = function (text) {
    const txt = String(text), now = performance.now();
    if (pass()) return _t.apply(this, arguments);
    if (txt === TQ.lastTxt && now - TQ.lastAt < 3000) return;                       // 同一句連續出現：不重播
    const it = { txt, args: arguments, at: now, hi: HI.test(txt) };
    if (now - TQ.last >= TQ.gap && !TQ.q.length) { run(it); return; }
    if (TQ.q.some(i => i.txt === txt)) return;
    TQ.q.push(it); while (TQ.q.length > 3) { const k = TQ.q.findIndex(i => !i.hi); TQ.q.splice(k < 0 ? 0 : k, 1); }
    if (!TQ.timer) TQ.timer = setTimeout(pump, Math.max(30, TQ.last + TQ.gap - now));
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzzzzzzzzz-fine11.js >>>>>>>>>> */
/* ===== v1.6.90 fine11：站壘動作＋教練暗號＋擊掌變化＋板凳衝出迎接（純外觀，不改判定／比分；快轉與連線對戰略過）=====
   A. 站壘：跑者上壘停妥、投手還沒準備前，每 3.5～7 秒做一個小動作（拍褲子灰塵／整理頭盔／雙手撐膝看投手／伸展肩膀／叉腰張望／輕拍手／原地小彈跳）；
      保送上壘者先「取下護肘」再整理頭盔。投手進入投球動作就立刻放下，回到領先姿勢。
   B. 教練暗號：一／三壘有人時，該壘教練每 9～15 秒做一串暗號（摸帽簷→拍腰帶→拍胸口／擦手臂，任選順序），跑者轉頭看、點頭。
   C. 擊掌變化：fine6 的跑者／教練擊掌，35% 換成碰拳、20% 換成教練拍頭盔（跑者低頭、笑）。
   D. 板凳衝出：全壘打、再見得分時，最近的 2～4 位隊友衝到本壘旁界外雙手高舉跳躍歡呼，約 3 秒後走回；投手一進入投球動作立刻瞬間歸位。
   關閉：F11.on=false；單項 F11.stand／sign／fist／rush=false。計數 F11.n；錯誤只印一次 [f11]。 */
'use strict';
const F11 = { on: true, stand: true, sign: true, fist: true, rush: true, walk: true, clock: 0, n: {}, _e: 0, q: [], rs: 20271225, hr: 0, tot: -1, rushing: null };
const f11N = k => { F11.n[k] = (F11.n[k] || 0) + 1; };
const f11Err = e => { if (!F11._e) { F11._e = 1; console.error('[f11]', e); } };
const f11Rnd = () => { F11.rs = (Math.imul(F11.rs, 1664525) + 1013904223) >>> 0; return F11.rs / 4294967296; };
const f11W = (u, a, b, c, d) => u <= a || u >= d ? 0 : u < b ? (u - a) / (b - a) : u <= c ? 1 : (d - u) / (d - c);
const f11OK = () => F11.on && typeof AR !== 'undefined' && G.mode === 'play' && !window.__ff && !(typeof vsOn === 'function' && vsOn());
Object.assign(AR_POSE, {
  f11dust: { bx: .3, hx: .3, arx: -.45, are: .25, arz: -.15, alx: .1, ale: .1, hy: 0 },
  f11helm: { arx: -2.3, are: 2.1, arz: -1.2, alx: .15, ale: 1.5, alz: .45, hx: .05, hy: 0 },
  f11knees: { bx: .5, hx: .15, alx: -.65, arx: -.65, ale: .15, are: .15, llx: -.2, lrx: -.2, lke: .35, rke: .35, hy: 0 },
  f11stretch: { alx: -1.25, ale: 2.3, alz: -.7, arx: -.35, are: .8, arz: -.3, bx: -.03, hx: -.05, hy: 0 },
  f11hips: { alz: .55, arz: -.55, ale: 1.7, are: 1.7, alx: .2, arx: .2, hx: .08, hy: 0 },
  f11clap: { alx: -1.3, arx: -1.3, ale: 1.4, are: 1.4, alz: -.25, arz: .25, hx: .12, hy: 0 },
  f11bounce: { alx: -.3, arx: -.3, ale: .5, are: .5, lke: .25, rke: .25, bx: .1, hy: 0 },
  f11guard: { arx: -1.0, are: 1.6, arz: -.4, alx: -.7, ale: 1.9, alz: .2, hx: .35, bx: .12, hy: 0 },
  f11s1: { arx: -2.35, are: 2.1, arz: -1.25, hx: .06, hy: 0 },                // 暗號：摸帽簷
  f11s2: { arx: -.35, are: 1.9, arz: -.55, hx: .04, hy: 0 },                  // 暗號：拍腰帶
  f11s3: { arx: -1.0, are: 2.25, arz: -.85, hx: .04, hy: 0 },                 // 暗號：拍胸口
  f11s4: { arx: -2.1, are: 2.4, arz: -1.0, hx: .1, hy: 0 },                   // 暗號：擦手臂／耳朵
  f11look: { alx: .05, arx: .05, ale: .2, are: .2, hx: .02, hy: 0 },
  f11cheer: { alx: -2.9, arx: -2.9, ale: .2, are: .2, alz: .45, arz: -.45, lke: .2, rke: .2, hx: -.12, hy: 0 }
});
function f11Wave(t) {
  AR_POSE.f11dust.arx = -.5 - Math.sin(t * 11) * .28; AR_POSE.f11helm.arz = -1.2 + Math.sin(t * 7) * .08;
  AR_POSE.f11clap.ale = 1.2 + Math.max(0, Math.sin(t * 9)) * .45; AR_POSE.f11clap.are = AR_POSE.f11clap.ale;
  AR_POSE.f11bounce.y = Math.abs(Math.sin(t * 5)) * .05; AR_POSE.f11look.hy = Math.sin(t * 1.5) * .55; AR_POSE.f11stretch.alx = -1.25 + Math.sin(t * 3) * .08;
  AR_POSE.f11cheer.y = Math.abs(Math.sin(t * 6.5)) * .16; AR_POSE.f11cheer.alz = .45 + Math.sin(t * 6.5) * .12; AR_POSE.f11cheer.arz = -AR_POSE.f11cheer.alz;
  AR_POSE.f11s4.arz = -1.0 + Math.sin(t * 12) * .12;
}
/* ---- C. 擊掌變化（NT_ACT）---- */
if (typeof NT_ACT !== 'undefined') {
  const fist = left => ({ dur: 1.25, face: 'grin', pose(r, a, u) { const k = f11W(u, 0, .22, .68, 1), b = Math.exp(-Math.pow((u - .45) / .07, 2)), v = -1.45 * k - .12 * b, o = { bx: .04 * k, hx: .1 * k };
    if (!a._s && u > .42) { a._s = 1; f11N('fist'); try { if (typeof noiseBurst === 'function') noiseBurst(.04, 900, 2, .1, 'lowpass'); } catch (e) { } }
    if (left) { o.alx = v; o.ale = .15 * k; o.alz = .1 * k; } else { o.arx = v; o.are = .15 * k; o.arz = -.1 * k; } return o; } });
  const pat = left => ({ dur: 1.3, face: 'grin', pose(r, a, u) { const k = f11W(u, 0, .25, .7, 1);
    if (left) return { hx: .38 * k, bx: .12 * k, y: -.03 * k };      // 跑者低頭讓教練拍
    return { arx: -2.3 * k + Math.sin(u * 16) * .14 * k, are: .5 * k, arz: -.2 * k, bx: .05 * k }; } });
  NT_ACT.f11_fist = fist(false); NT_ACT.f11_fistl = fist(true); NT_ACT.f11_pat = pat(false); NT_ACT.f11_patl = pat(true);
  if (typeof FX_ANIM !== 'undefined') for (const k of ['f11_fist', 'f11_fistl', 'f11_pat', 'f11_patl']) FX_ANIM[k] = 'grin';
}
/* ---- 主計時（掛在每幀都會跑的 updateArgCoach；比賽凍結時也會跑）---- */
function f11Tick(dt) {
  F11.clock += dt; f11Wave(F11.clock);
  for (let i = F11.q.length - 1; i >= 0; i--) { const e = F11.q[i]; if (F11.clock >= e.t) { F11.q.splice(i, 1); try { e.fn(); } catch (x) { f11Err(x); } } }
  const live = G.phase === 'pre' && !(typeof PL !== 'undefined' && PL) && !G.over && !EV.abs;
  if (!live) f11Release();
  if (F11.stand && live) f11Stand();
  if (F11.sign && live) f11Sign();
  if (F11.walk) f11Walk();
  if (F11.fist) f11Fist();
  if (F11.rush) f11Rush(dt);
}
function f11Release() {      // 投手一進入投球動作：站壘／暗號小動作立刻放下
  if (!G.on) return;
  for (let i = 0; i < 3; i++) { const R = G.on[i]; if (R && R.rig && R._f11a && R.rig._ar) R.rig._ar = null; if (R) R._f11a = 0; }
  if (typeof FL !== 'undefined' && FL.coaches) for (const c of FL.coaches) if (c._f11a && c.rig._ar) { c.rig._ar = null; c._f11a = 0; }
}
const F11_ACT = [['f11dust', 1.9, 'focus'], ['f11helm', 1.7, 'focus'], ['f11knees', 2.2, 'focus'], ['f11stretch', 2.0, 'smile'], ['f11hips', 2.2, 'focus'], ['f11clap', 1.5, 'smile'], ['f11bounce', 1.8, 'focus']];
function f11Stand() {
  if (!G.on) return;
  for (let i = 0; i < 3; i++) {
    const R = G.on[i], r = R && R.rig; if (!r || R.state !== 'on' || r.anim || r._f6hi || r._ar) continue;
    if (R._f11n == null) R._f11n = F11.clock + 1.2 + f11Rnd() * 2.5;
    if (F11.clock < R._f11n) continue;
    let a;
    if (R.f6walk && !R._f11g) { R._f11g = 1; a = ['f11guard', 2.4, 'sigh']; F11.q.push({ t: F11.clock + 2.5, fn: () => { if (R.state === 'on' && !r._ar && G.phase === 'pre') { arPose(r, 'f11helm', 1.6); R._f11a = 1; } } }); }
    else { do { a = F11_ACT[Math.floor(f11Rnd() * F11_ACT.length)]; } while (a[0] === R._f11l); }
    R._f11l = a[0]; R._f11a = 1; R._f11n = F11.clock + 3.5 + f11Rnd() * 3.5 + a[1];
    arPose(r, a[0], a[1], .2); try { arFace(r, a[2], a[1]); } catch (e) { } f11N('stand');
  }
}
function f11Sign() {
  if (typeof FL === 'undefined' || !FL.coaches || !G.on) return;
  for (const c of FL.coaches) {
    const b = c.base, R = (b === 1 || b === 3) && G.on[b - 1]; if (!R || !R.rig || R.state !== 'on' || c.rig.anim || c.rig._ar || R.rig._ar) continue;
    if (c._f11n == null) c._f11n = F11.clock + 5 + f11Rnd() * 6; if (F11.clock < c._f11n) continue;
    c._f11n = F11.clock + 9 + f11Rnd() * 6; const seq = ['f11s1', 'f11s2', 'f11s3', 'f11s4']; for (let i = seq.length - 1; i > 0; i--) { const j = Math.floor(f11Rnd() * (i + 1)); [seq[i], seq[j]] = [seq[j], seq[i]]; }
    try { faceRig(R.rig, c.rig.root.position.x, c.rig.root.position.z); } catch (e) { }
    arPose(R.rig, 'f11look', 1.4); R._f11a = 1; c._f11a = 1;
    seq.slice(0, 3).forEach((p, k) => { F11.q.push({ t: F11.clock + k * .8, fn: () => { if (G.phase === 'pre' && !c.rig.anim) { arPose(c.rig, p, .75, .1); c._f11a = 1; } } }); });
    F11.q.push({ t: F11.clock + 2.6, fn: () => { if (G.phase === 'pre' && R.state === 'on') { arPose(R.rig, 'f11look', .6); arPose(c.rig, 'f11look', .6); } } });
    f11N('sign'); break;
  }
}
function f11Fist() {      // fine6 一建立擊掌動畫就換款式
  if (typeof FL === 'undefined' || !FL.coaches || !G.on) return;
  for (const c of FL.coaches) {
    const a = c.rig.anim; if (!a || a.name !== 'f6_hi5' || a._f11) continue; a._f11 = 1;
    const v = f11Rnd(); if (v > .55) continue; const kind = v < .35 ? 'fist' : 'pat';
    const R = G.on.find(q => q && q.rig && q.rig.anim && q.rig.anim.name === 'f6_hi5l' && Math.hypot(q.rig.root.position.x - c.rig.root.position.x, q.rig.root.position.z - c.rig.root.position.z) < 3.5);
    a.name = 'f11_' + kind; if (R) R.rig.anim.name = 'f11_' + kind + 'l'; f11N(kind + 'Var');
  }
}
/* ---- E. 保送起跑：丟棒後約 0.7 秒，邊小跑邊摸帽簷向教練／隊友致意（60%）---- */
function f11Walk() {
  if (!E.runners) return;
  for (const R of E.runners) {
    if (!R.f6walk || R._f11w || R.state !== 'run' || !R.rig) continue; R._f11w = 1;
    if (f11Rnd() > .6) continue;
    F11.q.push({ t: F11.clock + .7, fn: () => { if (R.state === 'run' && R.rig.root.parent && !R.rig._ar) { arPose(R.rig, 'f11s1', .9, .15); try { arFace(R.rig, 'smile', 1.2); } catch (e) { } f11N('walkSalute'); } } });
  }
}
/* ---- D. 板凳衝出迎接 ---- */
function f11Rush(dt) {
  const tot = G.score[0] + G.score[1];
  if (F11.tot >= 0 && tot > F11.tot && !F11.rushing && F5 && F5.mates && F5.mates.length) {
    const walkoff = G.inning >= 9 && G.half === 1 && G.score[1] > G.score[0];
    if (F11.hr || walkoff) f11RushStart(walkoff);
  }
  F11.tot = tot;
  if (F11.hr && G.phase === 'pre' && !F11.rushing) F11.hr = Math.max(0, F11.hr - dt);
  const R = F11.rushing; if (!R) return;
  R.t += dt;
  const abort = G.mode !== 'play' || G.phase === 'windup' || G.phase === 'flight';
  for (const m of R.list) {
    const r = m.rig, p = r.root.position;
    if (abort) { p.x = m.x0; p.z = m.z0; r.root.rotation.y = m.ry; r.run = 0; r._ar = null; m.ph = 'done'; continue; }
    if (m.ph === 'go' || m.ph === 'back') {
      const tx = m.ph === 'go' ? m.tx : m.x0, tz = m.ph === 'go' ? m.tz : m.z0, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), sp = m.ph === 'go' ? 5.2 : 3.4;
      if (R.t < m.delay) continue;
      if (d < .12) { r.run = 0; if (m.ph === 'go') { m.ph = 'cheer'; m.t0 = R.t; try { faceRig(r, 0, 0); } catch (e) { } arPose(r, 'f11cheer', 2.6, .15); try { arFace(r, 'joyshout', 2.6); } catch (e) { } f11N('rushCheer'); } else { m.ph = 'done'; r.root.rotation.y = m.ry; } }
      else { const s = Math.min(d, sp * dt); p.x += dx / d * s; p.z += dz / d * s; r.run = m.ph === 'go' ? 1 : .55; try { faceRig(r, tx, tz); } catch (e) { } }
    } else if (m.ph === 'cheer' && R.t - m.t0 > 2.8) { m.ph = 'back'; r._ar = null; }
  }
  if (abort || R.list.every(m => m.ph === 'done')) { F11.rushing = null; F11.hr = 0; }
}
function f11RushStart(walkoff) {
  const free = F5.mates.filter(m => m.rig && m.rig.root.parent && !m.rig.anim && !m.rig._f6hi); if (!free.length) return;
  const side = Math.sign(free[0].rig.root.position.x) || 1, n = Math.min(free.length, walkoff ? 5 : 3);
  free.sort((a, b) => Math.hypot(a.rig.root.position.x, a.rig.root.position.z) - Math.hypot(b.rig.root.position.x, b.rig.root.position.z));
  F11.rushing = { t: 0, list: free.slice(0, n).map((m, i) => ({ rig: m.rig, ph: 'go', x0: m.rig.root.position.x, z0: m.rig.root.position.z, ry: m.rig.root.rotation.y, tx: side * (3.0 + i * .85), tz: -1.4 - (i % 2) * .8, delay: i * .22 })) };
  F11.hr = 0; f11N(walkoff ? 'rushWalkoff' : 'rushHR');
}
{
  const _ua = updateArgCoach;
  updateArgCoach = function (dt) { try { if (f11OK()) f11Tick(dt); } catch (e) { f11Err(e); } return _ua.apply(this, arguments); };
  const _ht = hrTrotStart;
  hrTrotStart = function () { const x = _ht.apply(this, arguments); try { if (f11OK()) F11.hr = 30; } catch (e) { f11Err(e); } return x; };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzzzzzzzzzz-fine12.js >>>>>>>>>> */
/* ===== v1.6.92 fine12：下一棒從後方近距離擦身而過 ===== 
   原本：下一棒先繞到打擊區後方的等候點（離出局者很遠），等出局者離開 3.4 公尺才進場。
   現在：①同側休息區的下一棒走「直線」往等候點，路線貼近出局者離場的路（只在他後方 ~1 公尺），兩人在半路擦身而過；
        ②出局者離開打擊區超過 1.6 公尺就放行（原 3.4），不再在等候點久等；③走路速度 4.4→4.9。
        擦身而過的瞬間（距離<1.7m）：出局者輕摸帽簷／低頭，下一棒點頭致意（各約 0.8 秒，60% 機率）。
   快轉、區網對戰、ER 關閉時全部沿用原流程。關閉：F12.on=false（路線與放行門檻都恢復原樣）；計數 F12.n；最小擦身距離 F12.minD（除錯用）。 */
'use strict';
const F12 = { on: true, speed: 4.9, clear: 1.6, behind: .95, n: {}, _e: 0, minD: 99, seen: new WeakSet() };
const f12Err = e => { if (!F12._e) { F12._e = 1; console.error('[f12]', e); } };
const f12OK = () => F12.on && typeof ER !== 'undefined' && ER.on && !window.__ff && G.mode === 'play' && !(typeof vsOn === 'function' && vsOn());
try { ER.speed = F12.speed; } catch (e) { }      // 待打者（13zzzzzz）走路也用 ER.speed
{
  const _path = erPath, _clear = erClear, _step = erStep;
  erPath = function (b) {
    const p = _path.apply(this, arguments);
    try {
      if (!f12OK() || Math.sign(b.x) !== erSide() || p.length !== 3) return p;      // 對側打者要繞過捕手後方，維持原路線
      const W = p[2], s = erSide(), Z = (typeof WK !== 'undefined' ? WK.sideZ : 7);
      return [[s * ER.startX, Z + F12.behind], [(s * ER.startX + W[0]) / 2, (Z + F12.behind + W[1]) / 2 + .2], W];      // 直線走向等候點，起點在離場路線後方約 1 公尺
    } catch (e) { f12Err(e); return p; }
  };
  erClear = function (b) {
    if (!f12OK()) return _clear.apply(this, arguments);
    for (const w of erWk()) { const q = w.rig.root.position; if (Math.hypot(q.x - b.x, q.z - b.z) < F12.clear) return false; }
    return true;
  };
  erStep = function (dt) {
    const keep = ER.speed; if (f12OK()) ER.speed = F12.speed;
    try { _step.call(this, dt); } finally { ER.speed = keep; }
    try { if (f12OK()) f12Pass(); } catch (e) { f12Err(e); }
  };
}
function f12Pass() {
  const st = ER.st; if (!st || !(st.ph === 'walk' || st.ph === 'hold')) return;
  const p = st.rig.root.position;
  for (const w of erWk()) {
    const q = w.rig.root.position, d = Math.hypot(p.x - q.x, p.z - q.z);
    if (d < F12.minD) F12.minD = d;
    if (d > 1.7 || F12.seen.has(w.rig)) continue; F12.seen.add(w.rig);
    if (erRnd() > .6) continue;
    try { arPose(st.rig, 'f11look', .8, .15); arPose(w.rig, 'f11s1', .8, .15); arFace(st.rig, 'smile', 1); } catch (e) { }
    F12.n.pass = (F12.n.pass || 0) + 1;
  }
}
;
