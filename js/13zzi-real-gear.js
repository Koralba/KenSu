'use strict';
/* ===== 13zzi-real-gear.js ｜ 寫實造型、穿著與護具（v1.6.100）=====
   只改外觀，依姓名固定抽（mkRng，不用 Math.random），跨場／回放／區網對戰一致。
   A. 名單球員造型收斂到職棒場上常見範圍（生涯自訂角色的髮型五官不動）
   B. 穿著：短袖／緊身長袖／單邊袖套、高筒襪／長褲管、袖章
   C. 配件：護肘、護踝、面頰護片、走壘手套、後口袋打擊手套、運動項圈、運動墨鏡、修容落腮鬍、剃線／外露長髮
   D. 捕手護具改為圓弧分節造型
   關閉：RG.on=false（網址 ?rg=0） */
const RG = { on: !/[?&]rg=0/.test(location.search), geo: {} };
const RG_HAIR = ['short', 'short', 'buzz', 'fade', 'fade', 'undercut', 'sidepart', 'texcrop', 'texcrop', 'quiff', 'slick', 'curtain', 'mid', 'layered', 'sweep', 'kr', 'bald'];
const RG_HAIR_FG = ['buzz', 'buzz', 'bald', 'short', 'fade', 'fade', 'undercut', 'slick', 'mid', 'flip', 'wavy', 'curly', 'mullet', 'long', 'cornrow', 'twist', 'dreads', 'braid', 'afro', 'lowpony'];
const RG_OK = new Set(RG_HAIR.concat(RG_HAIR_FG, ['pony', 'flip', 'wavy', 'curly', 'mullet', 'spiky', 'pomp']));
const RG_BLACK = ['#15110e', '#1b1612', '#241a14', '#2b2018', '#3a2a1c'];
const RG_NAT = { '#7a5a38': 1, '#8a6a40': 1, '#a07a48': 1, '#b8905a': 1, '#4a3624': 1, '#5a4030': 1, '#6a4a2c': 1, '#d8b868': 1 };

/* ---------- A. 名單球員造型 ---------- */
function rgNormalize(v, key) {
  const r = mkRng(hashStr('real:' + key) ^ 0x2c1b3c6d), pk = a => a[Math.floor(r() * a.length)], sp = (VIS_SPECIAL && VIS_SPECIAL[key]) || {};
  const set = (k, x) => { if (!(k in sp)) v[k] = x; };
  const fg = typeof FOREIGN !== 'undefined' && FOREIGN.has(key), jp = typeof FOREIGN_JP !== 'undefined' && FOREIGN_JP.has(key), west = fg && !jp;
  if (!RG_OK.has(v.hair)) set('hair', pk(west ? RG_HAIR_FG : RG_HAIR));
  const gray = v.hairCol && lumOf(v.hairCol) > .5 && !RG_NAT[v.hairCol];
  if (!RG_BLACK.includes(v.hairCol)) set('hairCol', RG_NAT[v.hairCol] && (west || r() < .35) ? v.hairCol : gray && r() < .25 ? '#6a6a70' : pk(west ? RG_BLACK.concat(Object.keys(RG_NAT)) : RG_BLACK));
  set('tipCol', v.hairCol); set('beardCol', lumOf(v.hairCol) > .4 ? '#6a4a2c' : v.hairCol);
  set('snot', 0); set('acc', 0); set('headband', false); set('hatMode', 'std');
  if ([2, 3, 4].includes(v.cheek)) set('cheek', 0);
  if (![0, 1, 2, 4, 9, 10, 13].includes(v.eyeType | 0)) set('eyeType', pk([0, 1, 1, 2, 4, 9, 10, 13]));
  if (![0, 1, 2, 4].includes(v.mouth | 0)) set('mouth', pk([1, 1, 2, 4]));
  if (v.nose > 4) set('nose', pk([1, 2, 3, 4]));
  set('eyeCol', west && r() < .4 ? pk(['#3a6a9a', '#4a7a5a', '#6a4a2a']) : pk(['#3a2414', '#4a2e1a', '#5a3a1e']));
  set('eyeS', clamp(v.eyeS || 1, .88, 1.08)); set('ear', clamp(v.ear || 1, .85, 1.12));
  if (v.glasses && r() < .45) set('glasses', 0);
  if (v.necklace) { set('necklace', false); set('cord', true); }
  if (v.earring) set('earring', west && r() < .5 ? 1 : 0);
  /* 新造型：修容落腮鬍、剃線、外露長髮 */
  if (!(v.beard > 0) && r() < (west ? .35 : .1)) set('beard', 5);
  if (['fade', 'undercut', 'texcrop'].includes(v.hair) && r() < .35) set('hardpart', r() < .5 ? -1 : 1);
  if (['mid', 'long', 'mullet', 'wavy', 'layered'].includes(v.hair) && r() < .6) set('flow', true);
  if (!v.cord && r() < .22) set('cord', true);
}
{ const _v = visFor; visFor = function (key) { const v = _v.apply(this, arguments); if (RG.on && v && !v.aged && key !== '主審' && key !== '蘇家禾') try { rgNormalize(v, key); } catch (e) { console.error('[real look]', e); } return v; }; }

/* ---------- 共用幾何 ---------- */
function rgGeo() {
  const g = RG.geo; if (g.ok) return g; g.ok = 1;
  g.shell = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true, -1.35, 2.7);      // 面向 +z 的弧形護片
  g.ring = new THREE.TorusGeometry(1, .14, 6, 24); g.ball = new THREE.SphereGeometry(1, 14, 10); g.box = new THREE.BoxGeometry(1, 1, 1);
  g.sock = new THREE.CylinderGeometry(.126, .121, .2, 18); g.beard = (() => {      // 沿下巴線的修容鬍
    const N = 28, M = 6, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1, a = t * 1.32, y = -.405 + .29 * Math.pow(Math.abs(t), 2.2), rr = Math.sqrt(.52 * .52 - y * y) + .002, w = .062 * (1 - .55 * Math.pow(Math.abs(t), 3));
      for (let j = 0; j <= M; j++) { const q = j / M * TAU, yy = y + Math.cos(q) * w, r2 = Math.sqrt(Math.max(.02, .52 * .52 - yy * yy)) + .002 + Math.sin(q) * .012; pos.push(Math.sin(a) * Math.min(r2, rr + .03), yy, Math.cos(a) * r2); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
  })();
  return g;
}
function rgAdd(parent, geo, m, x, y, z, sx, sy, sz, rx, ry, rz) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (sx != null) o.scale.set(sx, sy, sz); o.rotation.set(rx || 0, ry || 0, rz || 0); parent.add(o); return o;
}
const rgDS = c => { const k = 'ds' + c; return RG.geo[k] || (RG.geo[k] = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })); };

function rgHelmGeo() {      // 前緣提高露出眼睛、後側與耳朵包覆較低
  if (RG.geo.helm) return RG.geo.helm; const g = GEO.helm.clone(), p = g.attributes.position, v = new THREE.Vector3(), R = .56, T0 = Math.PI * .62;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const th = Math.acos(clamp(v.y / R, -1, 1)), h = Math.hypot(v.x, v.z); if (h < 1e-5) continue;
    const front = clamp((v.z / h - .15) / .65, 0, 1), k = 1 - front * front * (3 - 2 * front) * .32, nt = th * k, az = Math.atan2(v.x, v.z); p.setXYZ(i, R * Math.sin(nt) * Math.sin(az), R * Math.cos(nt), R * Math.sin(nt) * Math.cos(az)); }
  g.computeVertexNormals(); return RG.geo.helm = g;
}

/* ---------- B～D. 穿著、配件、護具 ---------- */
function rgBuild(rig, o) {
  const suit = !!(o.pl && o.pl.suit); if (suit || o.ump || !o.pl || o.pl.isCoach || (rig.vis && rig.vis.aged)) return;
  const G0 = rgGeo(), vis = rig.vis || {}, key = o.pl.name || 'x', r = mkRng(hashStr('wear:' + key) ^ 0x5bd1e995), pk = a => a[Math.floor(r() * a.length)];
  const head = rig.head, skin = (head.children.find(c => c.geometry === GEO.head) || {}).material, team = o.cap || o.jersey || '#16233f';
  const accent = lumOf(team) > .75 ? '#16233f' : team, gear = mat(pk(['#15161b', '#22252e', accent, accent])), trim = mat(lumOf(o.jersey || '#888') > .6 ? accent : '#f4f4f4');
  const runner = !!o.helmet && !o.bat;
  /* 袖子：短袖露手臂／緊身長袖／單邊袖套 */
  const style = o.catcher ? 'long' : pk(['bare', 'bare', 'bare', 'long', 'long', 'one']), oneSide = r() < .5 ? 0 : 1;
  [rig.armL, rig.armR].forEach((a, i) => {
    const fa = a._fa; if (!fa) return;
    const sl = fa.children.find(c => c.geometry === SLV_GEO), under = sl ? sl.material : mat(team), bare = skin && (style === 'bare' || (style === 'one' && i !== oneSide));
    for (const c of fa.children) if (c.geometry === FARM_GEO || c.geometry === ELB_GEO) c.material = bare ? skin : under;
    if (sl) sl.visible = !bare;
  });
  /* 褲管：長褲蓋到鞋口／高筒襪 */
  const longPants = r() < .55;
  if (longPants) for (const l of [rig.legL, rig.legR]) {
    const k = l._ka; if (!k) continue; const shin = k.children.find(c => c.geometry === SHIN_GEO), sock = k.children.find(c => c.geometry === SOCK_GEO), ring = k.children.find(c => c.geometry === RING_GEO);
    if (!shin) continue; if (sock) sock.material = shin.material; if (ring) { ring.material = trim; ring.position.y -= .16; ring.scale.set(1.01, .45, 1.01); }
  }
  /* 袖章 */
  if (!o.catcher) { const a = rig.armL; rgAdd(a, G0.shell, rgDS('#f4f1e8'), 0, -.11, 0, .106, .082, .106, 0, Math.PI / 2, 0); rgAdd(a, G0.shell, rgDS(accent), 0, -.11, 0, .1075, .048, .1075, 0, Math.PI / 2, 0); }
  /* 打者護具 */
  if (o.bat) {
    if (r() < .6 && rig.armL._fa) { const f = rig.armL._fa; rgAdd(f, G0.shell, rgDS(gear.color.getStyle()), 0, -.03, 0, .122, .17, .122); for (const y of [.035, -.095]) rgAdd(f, G0.ring, mat('#101115'), 0, y, 0, .103, .103, .14, Math.PI / 2); }
    if (r() < .65) rig._ankle = [rig.legL, rig.legR].map(l => { const k = l._ka || l, q = new THREE.Group(); k.add(q); rgAdd(q, G0.shell, rgDS(gear.color.getStyle()), 0, -.17, .015, .152, .2, .16); rgAdd(q, G0.ball, gear, 0, -.27, .14, .085, .05, .05); for (const y of [-.11, -.23]) rgAdd(q, G0.ring, mat('#101115'), 0, y, 0, .128, .128, .14, Math.PI / 2); q.visible = false; return q; });
  }
  /* 頭盔：烤漆質感（原本像鏡面）、護耳改圓弧並與帽體同色、可加面頰護片 */
  const helm = head.children.find(c => c.geometry === GEO.helm);
  if (helm && helm.visible) {
    const old = helm.material, hm = new THREE.MeshPhongMaterial({ color: new THREE.Color(team), specular: 0x3c424e, shininess: 48 });
    for (const c of head.children) if (c.material === old || c.geometry === FLAP_GEO) c.material = hm;
    for (const c of head.children) if (c.geometry === FLAP_GEO) { c.geometry = G0.ball; c.scale.set(.055, .15, .17); }
    helm.geometry = rgHelmGeo(); for (const c of head.children) { if (c.geometry === GEO.brim) c.position.y = .165; if (c.geometry === LOGO_GEO) c.position.y = .3; }
    if (r() < .5) rig._cflap = [-1, 1].map(s => { const q = rgAdd(head, G0.ball, hm, s * .47, -.17, .24, .045, .085, .17, .15, s * .5, 0); q.visible = false; return q; });
  }
  /* 跑者走壘手套 */
  if (runner && r() < .5) { const f = rig.armL._fa; if (f) { rgAdd(f, G0.ball, mat(accent), 0, -.3, .012, .12, .15, .085); rgAdd(f, G0.ring, mat('#f4f4f4'), 0, -.19, 0, .1, .1, .2, Math.PI / 2); } }
  /* 後口袋打擊手套 */
  const zb = -(.28 * (vis.w || 1) * (vis.d || 1) + .012);
  if ((o.bat || runner) && r() < .55) { const c = mat(pk(['#f4f4f4', accent, '#15161b'])), x = r() < .5 ? -.13 : .13; for (const i of [-1, 0, 1]) rgAdd(rig.body, G0.ball, c, x + i * .028, .45 - Math.abs(i) * .012, zb, .017, .075, .022, .1, 0, i * .12); }
  /* 運動項圈 */
  if (vis.cord) { const c = mat(pk(['#15161b', '#15161b', accent])), zf = .29 * (vis.w || 1) * (vis.d || 1) + .018; rgAdd(rig.body, RG.geo.cord || (RG.geo.cord = new THREE.TorusGeometry(.14, .017, 6, 24, Math.PI)), c, 0, 1.085, zf, 1, 1, 1, 0, 0, Math.PI); }
  /* 運動墨鏡（架在帽簷上） */
  if (vis.shades) { const old = head.children.find(c => c.isGroup && Math.abs(c.position.y - .46) < .01); if (old) { old.visible = false; const q = new THREE.Group(); q.position.set(0, .34, .42); q.rotation.x = -.62; head.add(q);
    const lens = RG.geo.lens || (RG.geo.lens = new THREE.MeshPhongMaterial({ color: 0x1b2c44, specular: 0xbbe4ff, shininess: 120 }));
    for (const s of [-1, 1]) rgAdd(q, G0.ball, lens, s * .115, 0, .09 - .012, .11, .045, .02, 0, s * .28, s * -.08); rgAdd(q, G0.box, mat('#0b0c10'), 0, .034, .09, .3, .014, .02); } }
  /* 髮片圓潤化（方塊→髮束）；戴帽時收起會穿出帽頂的髮量 */
  const hc = vis.hairCol && new THREE.Color(vis.hairCol), capped = head.children.some(c => (c.geometry === GEO.cap || c.geometry === GEO.helm) && c.visible);
  if (!rig.suFace) for (const c of head.children) { const p = c.geometry && c.geometry.parameters; if (p && c.geometry.type === 'BoxGeometry' && Math.max(p.height, p.depth) > .15 && p.width < .2 && Math.abs(c.position.x) > .4 && c.position.z < .35) { c.geometry = G0.ball; c.scale.set(p.width * .5, p.height * .55, p.depth * .6); } }
  if (hc && !rig.suFace) for (const c of head.children) {
    const m = c.material, p = c.geometry && c.geometry.parameters; if (!c.isMesh || !m || !m.color || !p || Math.abs(m.color.r - hc.r) + Math.abs(m.color.g - hc.g) + Math.abs(m.color.b - hc.b) > .02) continue;
    if (capped && c.position.y > .2) { c.visible = false; continue; }
    if (c.geometry.type === 'BoxGeometry' && c.position.z < .2 && p.height > .18) { c.geometry = G0.ball; c.scale.set(p.width * .56, p.height * .56, p.depth * .66); }
  }
  /* 鬍型／髮型細節 */
  if (vis.beard === 5 && !rig.suFace) rgAdd(head, G0.beard, mat(vis.beardCol || '#241a14'), 0, 0, 0);
  if (vis.burn) for (const c of head.children) { const p = c.geometry && c.geometry.parameters; if (p && p.width === .07 && p.height === .22) { c.geometry = G0.ball; c.scale.set(.028, .12, .045); c.position.x *= 1.015; } }
  if (vis.hardpart && skin) for (let i = 0; i < 6; i++) { const a = vis.hardpart * (1.45 + i * .14), y = .07 - i * .006, rr = Math.sqrt(.56 * .56 - y * y) - .012; rgAdd(head, G0.box, skin, Math.sin(a) * rr, y, Math.cos(a) * rr, .085, .012, .012, 0, a, 0); }
  if (vis.flow) { const hm = mat(vis.hairCol); for (let i = -4; i <= 4; i++) { const a = Math.PI + i * .2, L = .17 - Math.abs(i) * .012; rgAdd(head, G0.ball, hm, Math.sin(a) * .5, -.24 - L * .4, Math.cos(a) * .47, .062, L, .045, .22, a + Math.PI, 0); } }
  /* 圓潤體型：胸前背號推到肚子外 */
  if (vis.belly > .02 && rig._nums) { const f = rig._nums[1] && rig._nums[1][0]; if (f) f.position.z = Math.max(f.position.z, .09 + .24 * (.8 + 2 * vis.belly)); }
  /* 帽徽貼回帽面 */
  for (const c of head.children) if (c.geometry === LOGO_GEO) c.position.z = .502;
  /* 捕手護具：方塊改為圓弧分節 */
  if (o.catcher) rgCatcher(rig, vis, accent);
}
function rgCatcher(rig, vis, col) {
  const G0 = rgGeo(), body = rig.body, w = vis.w || 1, main = mat(col), dk = mat('#20232b'), hi = mat(shadeHex(col, 1.35));
  let found = false;
  for (const c of body.children) { const p = c.geometry && c.geometry.parameters; if (p && c.geometry.type === 'BoxGeometry' && Math.abs(p.height - .6) < .001 && Math.abs(p.depth - .3) < .001) { c.visible = false; found = true; } }
  if (found) {
    rgAdd(body, G0.shell, rgDS('#20232b'), 0, .87, .02, .37 * w, .56, .36);
    [[1.06, .3], [.93, .34], [.8, .33], [.67, .29]].forEach(([y, wd], i) => rgAdd(body, G0.ball, i % 2 ? hi : main, 0, y, .35, wd * w * .82, .062, .05));
    for (const s of [-1, 1]) rgAdd(body, G0.ball, main, s * .34 * w, 1.13, .1, .13, .07, .19, 0, 0, s * -.35);
  }
  for (const l of [rig.legL, rig.legR]) {
    const k = l._ka || l; let hit = false;
    for (const c of l.children.concat(k.children)) { const p = c.geometry && c.geometry.parameters; if (p && c.geometry.type === 'BoxGeometry' && (p.depth === .14 || p.depth === .17) && (p.width === .23 || p.width === .21)) { c.visible = false; hit = true; } }
    if (!hit) continue;
    rgAdd(k, G0.shell, rgDS(col), 0, -.13, .02, .15, .25, .16); rgAdd(k, G0.ball, main, 0, .015, .12, .105, .09, .07); rgAdd(k, G0.ball, hi, 0, .02, .185, .06, .05, .018);
    for (const y of [-.07, -.19]) { rgAdd(k, G0.ball, dk, 0, y, .178, .11, .012, .012); rgAdd(k, G0.ring, dk, 0, y, 0, .128, .128, .14, Math.PI / 2); }
    rgAdd(k, G0.ball, main, 0, -.27, .15, .09, .045, .085);
  }
}
/* 左右打者：護踝與面頰護片放在朝投手那一側 */
function rgSide(rig) {
  const s = rig.side < 0 ? -1 : 1; if (rig._rgS === s) return; rig._rgS = s;
  if (rig._ankle) { rig._ankle[0].visible = s < 0; rig._ankle[1].visible = s > 0; }
  if (rig._cflap) { rig._cflap[0].visible = false; rig._cflap[1].visible = true; }
}
{ const _mk = makeChibi; makeChibi = function (o) { const r = _mk.apply(this, arguments); if (RG.on && !(typeof LD !== 'undefined' && LD.low())) try { rgBuild(r, o || {}); } catch (e) { console.error('[real gear]', e); } return r; }; }
{ const _rs = rigStep; rigStep = function (r, dt) { _rs.apply(this, arguments); if (r._ankle || r._cflap) rgSide(r); }; }
