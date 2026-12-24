/* ===== bundle03-13t3_13z.js ｜ v1.6.93 整合檔：依序合併 7 個原檔（載入順序不變）；每段以「>>> FILE」標出原檔名，搜尋即可定位 =====
   13t3-su-doll.js
   13u-pickoff-buttons.js
   13v-great-replay.js
   13w-hr-show.js
   13x-steal-buttons.js
   13y-ball-beacon.js
   13z-runner-tracker.js
*/
/* >>>>>>>>>> FILE: 13t3-su-doll.js >>>>>>>>>> */
/* ===== 13t3-su-doll.js ｜ 「小使」絨毛娃娃專屬外觀：方圓拉長的頭型、刺繡風五官（半睜黑眼／弧形眉／U 形鼻線＋單邊鼻涕／D 形嘴／交叉網格腮紅）、
   法被外套造型（阿使小老弟：藏青祭典圖案外套＋藍色內衫）、黃色細長手腳＋黑鞋 =====
   只改「外觀」：不動比賽邏輯、能力值、判定、亂數；只對生涯角色（vis.hx===1，且 vis.doll>0 或 vis.outfit===2）生效，電腦球員／教練／裁判完全不受影響。
   角色欄位（13c 的 sanitize 會補預設）：doll 0～2（0 一般、1 小使臉＝頭型＋刺繡五官、2 小使臉＋娃娃身形：細長手腳、小身體）、outfit 2（法被外套）、legCol（腿色，空白＝不改）。
   做法：
   ① 頭：把頭的球換成「超橢球」（方圓、下巴寬），膚色加一層很淡的絨毛雜訊；五官是一整片貼在頭前面的畫布貼圖（刺繡線條），座標直接取自參考照片；
      另有一張「眨眼」貼圖，每隔幾秒換一下（包住 rigStep，快轉時不更新）。原本的眼睛／眉毛／鼻／嘴／腮紅全部藏起來，13t 的表情層對小使臉不建立。
   ② 耳朵縮小壓扁（帶黑色耳內線）、黃色脖子、頭往上抬一點露出脖子。
   ③ 法被外套（outfit 2）：藏青底＋狐狸面具／鯛魚燒／櫻花／招財貓／燈籠圖案的外套（前面敞開）、寬短袖、藍色內衫；手臂與腿黃色、手是膚色、鞋黑色。
   載入位置：必須在 13t2 之後、14 之前。關閉：SUD.on=false（頭回到原本的球、外套退回浴衣）。 */
'use strict';
const SUD = { on: true, ver: 1, tex: {}, mat: {}, geo: {} };
/* 頭的超橢球：|x/a|^n + |y/b|^n + |z/c|^n = 1（n 越大越方）。單位與 03 的頭一致（原本半徑 .52） */
const SU_VAR = {      // 兩種小使：1＝圓潤臉、五官大（小使寶寶用）、2＝長臉、五官較小（阿使小老弟用）；身形與髮捲高度不看 doll，而看 outfit（法被外套＝細長身形＋短髮捲）。b＝頭半高、dy＝頭中心下移（頂部不變、下巴變長）、fs＝刺繡五官縮放、fy＝五官上移；貼圖涵蓋 y＝top 往下 rh 的範圍；S／cx／cy＝參考照片上 1 個頭單位＝946 像素、頭中心在 (877,1208)
  1: { a: .49, b: .5, c: .49, n: 2.3, dy: -.03, top: .49, rh: 1.2, fs: .93, fy: 0, S: 946, cx: 877, cy: 1208, W: 1024, H: 1252,
    tx: .518, rim: .45,      // tx＝耳內黑線的 x（與 1.zip 一樣：在頭表面外 .028）；rim＝髮罩前緣（髮際線）的高度，要在眉毛上方
    hairS: [[.45, .44, .84], [.37, .66, .46], [.1, .89, .85]],      // 小使錐頭髮捲 [半徑, 中心高度, 壓扁比, (後腦前後壓縮 zk＝1, 前後位移 zo＝0)]：法被外套（outfit 2）＝較矮。v1.1.69：只留最底層、倒數第二層、最頂層（原本第 2、3 層拿掉），最頂層降到貼在倒數第二層上，頭頂高度矮很多
    hairT: [[.45, .44, .84], [.38, .7, .47], [.09, .93, .9]] },      // 其他服裝＝較高（頂層 y 由 1.32 降到 .93，貼在倒數第二層上）
  2: { a: .47, b: .58, c: .5, bk: .78, n: 3.0, dy: -.04, top: .54, rh: 1.28, fs: .9, fy: .015, S: 946, cx: 877, cy: 1208, W: 1024, H: 1311,
    tx: .518, rim: .49,
    hairS: [[.48, .50, .55, .85, .06], [.4, .7, .46, .92, .03], [.1, .93, .85]],      // v1.1.69：同上只留 3 層；底層與倒數第二層前後壓縮（zk）並往前移（zo），後腦不再凸出一圈（前緣位置幾乎不變，只有後面變薄）
    hairT: [[.48, .50, .55, .85, .06], [.4, .72, .47, .92, .03], [.09, .96, 1]] }
};
const suV = v => (v === 2 ? 2 : 1), suH = v => SU_VAR[suV(v)];
function suZ(x, y, H) { const t = 1 - Math.pow(Math.abs(x / H.a), H.n) - Math.pow(Math.abs((y - H.dy) / H.b), H.n); return t > 0 ? H.c * Math.pow(t, 1 / H.n) : 0; }
function suGrad(x, y, z, H) {
  const { a, b, c, n } = H, gx = Math.sign(x) * Math.pow(Math.abs(x / a), n - 1) / a, gy = Math.sign(y) * Math.pow(Math.abs(y / b), n - 1) / b, gz = Math.sign(z) * Math.pow(Math.abs(z / c), n - 1) / c, L = Math.hypot(gx, gy, gz) || 1;
  return [gx / L, gy / L, gz / L];
}
function suHeadGeo(v) {
  const H = suH(v), gk = 'head' + suV(v); if (SUD.geo[gk]) return SUD.geo[gk]; const { a, b, c, n } = H, g = new THREE.SphereGeometry(1, 48, 34), p = g.attributes.position, nm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.pow(Math.pow(Math.abs(x), n) + Math.pow(Math.abs(y), n) + Math.pow(Math.abs(z), n), -1 / n), X = x * f * a, Y = y * f * b, Z = z * f * c, N = suGrad(X, Y, Z, H);
    const bk = Z < 0 ? (H.bk || 1) : 1; p.setXYZ(i, X, Y + H.dy, Z * bk); nm.setXYZ(i, N[0], N[1], N[2] / bk);      // bk＝後腦前後壓縮（只壓 z<0 的後半邊，臉不動；v1.1.74）
  }
  p.needsUpdate = true; nm.needsUpdate = true; g.computeBoundingSphere(); return SUD.geo[gk] = g;
}
/* 貼著頭型的髮罩：把頭的超橢球放大 sc 倍（髮的厚度），只取一塊（th0～th1＝由頭頂往下的角度，p0／pl＝繞一圈的起點與範圍）。髮型用它來「貼住」頭，不會懸空或分離 */
function suHugGeo(v, sc, th0, th1, p0, pl) {
  const gk = ['hug', suV(v), sc, th0.toFixed(3), th1.toFixed(3), p0.toFixed(3), pl.toFixed(3)].join('|'); if (SUD.geo[gk]) return SUD.geo[gk];
  const H = suH(v), { a, b, c, n, dy } = H, g = new THREE.SphereGeometry(1, 44, 22, p0, pl, th0, th1 - th0), p = g.attributes.position, nm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.pow(Math.pow(Math.abs(x), n) + Math.pow(Math.abs(y), n) + Math.pow(Math.abs(z), n), -1 / n), X = x * f * a, Y = y * f * b, Z = z * f * c, N = suGrad(X, Y, Z, H);
    const bk = Z < 0 ? (H.bk || 1) : 1; p.setXYZ(i, X * sc, Y * sc + dy, Z * sc * bk); nm.setXYZ(i, N[0], N[1], N[2] / bk);
  }
  p.needsUpdate = true; nm.needsUpdate = true; g.computeBoundingSphere(); return SUD.geo[gk] = g;
}
function suHugTheta(v, sc, yRim) {      // 正前方的髮罩邊緣剛好在 yRim 高度時，要取到的角度
  const H = suH(v), { b, n, dy } = H;
  for (let t = .02; t < .6; t += .005) { const s = Math.sin(t * Math.PI), c = Math.cos(t * Math.PI), f = Math.pow(Math.pow(s, n) + Math.pow(c, n), -1 / n); if (dy + b * sc * f * c <= yRim) return t * Math.PI; }
  return Math.PI * .3;
}
function suPatchGeo(v) {      // 貼在頭前面的曲面（x、y 平面等距取樣，z 取頭表面再外推一點點）
  const H = suH(v), gk = 'patch' + suV(v); if (SUD.geo[gk]) return SUD.geo[gk]; const { a, rh, top, dy } = H, g = new THREE.PlaneGeometry(a * 2, rh, 56, 66), p = g.attributes.position, nm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + top - rh / 2, z = suZ(x * .995, (y - dy) * .995 + dy, H); p.setXYZ(i, x, y, z + .004); const N = suGrad(x * .995, (y - dy) * .995, Math.max(.02, z), H); nm.setXYZ(i, N[0], N[1], N[2]); }
  p.needsUpdate = true; nm.needsUpdate = true; return SUD.geo[gk] = g;
}
/* ---------- 刺繡臉貼圖：全部用參考照片（1.jpg）上量到的座標畫（照片像素），再縮放成貼圖；阿使小老弟版整體縮小 ---------- */
function suFaceTex(blink, v) {
  const H = suH(v), key = (blink ? 'fb' : 'fo') + suV(v); if (SUD.tex[key]) return SUD.tex[key]; const W = H.W, c = document.createElement('canvas'); c.width = W; c.height = H.H; const g = c.getContext('2d'), k = W / (2 * H.a) / H.S * H.fs;
  g.translate(W / 2, (H.top - H.fy) / H.rh * H.H); g.scale(k, k); g.translate(-H.cx, -H.cy); g.lineCap = 'round'; g.lineJoin = 'round';
  const INK = '#16100f';
  const thread = (pts, w0, w1) => {      // 一條會變粗細的線（頭尾細、中間粗）
    g.strokeStyle = INK; const n = pts.length - 1;
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, w = w0 + (w1 - w0) * Math.sin(Math.PI * t); g.lineWidth = w; g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke(); }
  };
  const curve = (pts, w) => { g.strokeStyle = INK; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } const q = pts[pts.length - 1]; g.lineTo(q[0], q[1]); g.stroke(); };
  const cheek = (cx, cy, r, seed) => {      // 腮紅：洋紅圓＋亂亂的黑色交叉縫線
    g.save(); g.fillStyle = '#b3337f'; g.beginPath(); g.ellipse(cx, cy, r, r * .96, 0, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(cx, cy, r * .99, r * .95, 0, 0, 6.2832); g.clip();
    let q = seed; const rn = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; }; g.strokeStyle = INK; g.lineWidth = 8.5;
    for (let i = 0; i < 6; i++) { const o = (i - 2.5) * r * .34 + (rn() - .5) * 10, a = -.62 + (rn() - .5) * .3; g.beginPath(); g.moveTo(cx + o - Math.cos(a) * r * 1.2, cy + o * .2 - Math.sin(a) * r * 1.2); g.lineTo(cx + o + Math.cos(a) * r * 1.2, cy + o * .2 + Math.sin(a) * r * 1.2); g.stroke(); }
    for (let i = 0; i < 5; i++) { const o = (i - 2) * r * .36 + (rn() - .5) * 10, a = 1.05 + (rn() - .5) * .3; g.beginPath(); g.moveTo(cx - o * .3 - Math.cos(a) * r * 1.2, cy + o - Math.sin(a) * r * 1.2); g.lineTo(cx - o * .3 + Math.cos(a) * r * 1.2, cy + o + Math.sin(a) * r * 1.2); g.stroke(); }
    g.restore();
  };
  cheek(527, 1160, 80, 11); cheek(1210, 1242, 74, 29);
  g.save(); if (suV(v) === 1) { g.translate(H.cx, H.cy - 19); g.scale(.9, .9); g.translate(-H.cx, -H.cy); }      // 小使寶寶（圓臉）的眉毛與阿使小老弟（長臉版 fs＝.9、上移 .015）相同
  thread([[418, 1028], [430, 975], [452, 920], [488, 878], [538, 848]], 5, 11);      // 眉毛：兩道細細的弧線，貼近臉的兩側
  thread([[1205, 913], [1262, 950], [1295, 1000], [1308, 1055], [1305, 1108]], 5, 11);
  g.restore();
  /* 鼻子：一條大 U 形粗線＋左鼻孔圓圈（流鼻涕）＋右鼻孔小拱 */
  curve([[612, 1192], [655, 1202], [700, 1230], [758, 1257], [830, 1272], [900, 1277], [966, 1266], [1016, 1238], [1044, 1190], [1043, 1140], [1022, 1106]], 11);
  g.strokeStyle = INK; g.lineWidth = 11; g.beginPath(); g.ellipse(715, 1200, 34, 33, 0, 0, 6.2832); g.stroke();
  g.beginPath(); g.moveTo(857, 1272); g.bezierCurveTo(855, 1236, 935, 1236, 933, 1272); g.stroke();
  /* 鼻涕：從左鼻孔垂下的淡青色一條 */
  g.fillStyle = '#7bbfbd'; g.beginPath(); g.moveTo(701, 1210); g.bezierCurveTo(728, 1210, 732, 1240, 727, 1290); g.bezierCurveTo(724, 1330, 718, 1344, 706, 1344); g.bezierCurveTo(686, 1344, 682, 1320, 681, 1285); g.bezierCurveTo(680, 1245, 682, 1210, 701, 1210); g.closePath(); g.fill();
  g.strokeStyle = '#5ea4a3'; g.lineWidth = 3; g.beginPath(); g.moveTo(682, 1240); g.bezierCurveTo(680, 1290, 686, 1330, 700, 1343); g.stroke();
  g.strokeStyle = '#b4e2df'; g.lineWidth = 5; g.beginPath(); g.moveTo(711, 1232); g.bezierCurveTo(716, 1262, 714, 1300, 707, 1326); g.stroke();
  /* 嘴：洋紅的 D 形，黑色粗邊 */
  g.beginPath(); g.moveTo(690, 1381); g.bezierCurveTo(742, 1394, 860, 1392, 907, 1398); g.bezierCurveTo(914, 1428, 862, 1447, 801, 1446); g.bezierCurveTo(731, 1445, 683, 1418, 690, 1381); g.closePath();
  g.fillStyle = '#c0408c'; g.fill(); g.strokeStyle = INK; g.lineWidth = 11; g.stroke();
  /* 眼睛：黑色粗框的橢圓，上半黑、下半露出一彎銀白（睜一半的呆呆眼）；眨眼時變成一條彎線。兩眼高度、傾斜、白色位置都不一樣（照片就是這樣） */
  const eye = (cx, cy, rx, ry, rot, p0, p1) => {
    g.save(); g.translate(cx, cy); g.rotate(rot);
    if (blink) { g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.moveTo(-rx * .92, -ry * .1); g.quadraticCurveTo(0, ry * .7, rx * .92, -ry * .1); g.stroke(); g.restore(); return; }
    g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 6.2832); g.fill();
    g.save(); g.beginPath(); g.ellipse(0, 0, rx - 13, ry - 11, 0, 0, 6.2832); g.clip();
    g.fillStyle = '#e8e8ee'; g.beginPath(); g.moveTo(p0[0] * rx, p0[1] * ry); g.lineTo(p1[0] * rx, p1[1] * ry); g.lineTo(p1[0] * rx, ry * 1.5); g.lineTo(p0[0] * rx, ry * 1.5); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(140,140,165,.5)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { const t = .18 + i * .16, x = (p0[0] + (p1[0] - p0[0]) * t) * rx, y = (p0[1] + (p1[1] - p0[1]) * t) * ry; g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + 3, ry); g.stroke(); }
    g.restore(); g.restore();
  };
  eye(557, 1020, 64, 39, -.14, [-1.1, .25], [1.1, -.3]);
  eye(1145, 1085, 68, 37, .36, [-1.1, -.15], [1.1, .5]);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return SUD.tex[key] = t;
}
function suFaceMat(blink, v) {
  const key = (blink ? 'fb' : 'fo') + suV(v); return SUD.mat[key] || (SUD.mat[key] = new THREE.MeshLambertMaterial({ map: suFaceTex(blink, v), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, emissive: 0x120e0c }));
}
/* ---------- 絨毛：很淡的雜訊貼圖（乘上膚色／髮色），讓表面有一點布料的顆粒感 ---------- */
function suPlushTex() {
  if (SUD.tex.plush) return SUD.tex.plush; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128); let q = 12345;
  for (let i = 0; i < 128 * 128; i++) { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; const v = 232 + (q >>> 24) * 23 / 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 5); return SUD.tex.plush = t;
}
function suSkinMat(col) { const k = 'sk' + col; return SUD.mat[k] || (SUD.mat[k] = new THREE.MeshLambertMaterial({ color: col, map: suPlushTex() })); }
/* ---------- 頭：換成超橢球＋貼上刺繡臉；耳朵、脖子 ---------- */
function lookDollHead(rig, vis) {
  const head = rig.head, ud = head.userData || {}, sk0 = head.children.find(c => c.isMesh && c.geometry === GEO.head); if (!sk0) return;
  const skin = suSkinMat(vis.skin); const dv = suV(vis.doll); sk0.geometry = suHeadGeo(dv); sk0.material = skin;
  for (const c of head.children) if (c.isMesh && (c.geometry === GEO.eye || c.geometry === GEO.cheek)) c.visible = false;      // 原本的眼睛、一般腮紅
  for (const ev of (ud.fxEyes || [])) { ev.e.visible = false; for (const x of ev.extra) x.visible = false; }
  for (const c of (ud.fxFace || [])) c.visible = false;
  const face = new THREE.Mesh(suPatchGeo(dv), suFaceMat(false, dv)); face.renderOrder = 3; head.add(face);
  let seed = 0; try { seed = (hashStr('sufx:' + ((rig.root && rig.root.id) || 1)) >>> 0) || 7; } catch (e) { seed = 7; }
  rig.suFace = { v: dv, mesh: face, t: 1.2 + (seed % 25) / 10, bt: 0, on: false, rs: seed };
  for (const e of head.children) if (e.isMesh && e.geometry === EAR_GEO) {      // 耳朵：小小一片，貼在頭兩側；帶一條黑色耳內線
    const s = e.position.x < 0 ? -1 : 1; e.position.set(s * (suH(dv).a - .02), -.03, -.01); e.scale.set(.5 * vis.ear, .86 * vis.ear, .55 * vis.ear); e.material = skin;
    const ar = new THREE.Mesh(new THREE.TorusGeometry(.026, .0075, 5, 12, Math.PI * 1.45), mat('#16100f')); ar.position.set(s * suH(dv).tx, -.015, .012); ar.rotation.set(0, s * Math.PI / 2, s > 0 ? .5 : 2.6); head.add(ar);
  }
  head.position.y += dv === 2 ? .3 : .1;      // 頭往上抬一點，露出黃色脖子
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.15, .17, .5, 14), mat(vis.armCol || '#f2de3a')); neck.position.set(0, 1.2, 0); rig.body.add(neck);
}
function suBlinkStep(r, dt) {
  const d = r.suFace; if (!d || window.__ff) return; if (dt > .1) dt = .1;
  if (d.on) { d.bt -= dt; if (d.bt <= 0) { d.on = false; d.mesh.material = suFaceMat(false, d.v); d.rs = (Math.imul(d.rs, 1664525) + 1013904223) >>> 0; d.t = 2 + (d.rs / 4294967296) * 3.8; } }
  else { d.t -= dt; if (d.t <= 0) { d.on = true; d.bt = .13; d.mesh.material = suFaceMat(true, d.v); } }
}
const _suRigStep = rigStep;
rigStep = function (r, dt) { _suRigStep(r, dt); if (r.suFace) { try { suBlinkStep(r, dt); } catch (e) { r.suFace = null; console.error('[su blink]', e); } } };

/* =========================================================
   法被外套（outfit 2）＋黃色手腳＋黑鞋
   ========================================================= */
function suHappiTex(base) {
  const key = 'hp' + base; if (SUD.tex[key]) return SUD.tex[key]; const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, W, W); g.lineJoin = 'round'; g.lineCap = 'round';
  const star = (cx, cy, r, n, ri, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? ri : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  const sakura = (cx, cy, r) => { g.fillStyle = '#ff4f8f'; for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; g.beginPath(); g.ellipse(cx + Math.cos(a) * r * .55, cy + Math.sin(a) * r * .55, r * .5, r * .36, a, 0, 6.2832); g.fill(); } g.fillStyle = '#ffd0e0'; g.beginPath(); g.arc(cx, cy, r * .22, 0, 6.2832); g.fill(); };
  const fox = (cx, cy, r) => {      // 狐狸面具：白色圓臉＋兩隻尖耳＋紅色花紋
    g.fillStyle = '#f7f1e6'; g.strokeStyle = '#1b1422'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - r * .95, cy - r * .1); g.lineTo(cx - r * .8, cy - r * 1.05); g.lineTo(cx - r * .2, cy - r * .65); g.quadraticCurveTo(cx, cy - r * .7, cx + r * .2, cy - r * .65); g.lineTo(cx + r * .8, cy - r * 1.05); g.lineTo(cx + r * .95, cy - r * .1); g.quadraticCurveTo(cx + r * .9, cy + r * .8, cx, cy + r * .95); g.quadraticCurveTo(cx - r * .9, cy + r * .8, cx - r * .95, cy - r * .1); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e0242e'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * r * .8, cy - r * .9); g.lineTo(cx + s * r * .55, cy - r * .55); g.lineTo(cx + s * r * .9, cy - r * .3); g.closePath(); g.fill(); g.beginPath(); g.ellipse(cx + s * r * .5, cy + r * .12, r * .13, r * .3, s * .6, 0, 6.2832); g.fill(); g.beginPath(); g.moveTo(cx + s * r * .22, cy + r * .5); g.lineTo(cx + s * r * .5, cy + r * .72); g.lineTo(cx + s * r * .1, cy + r * .72); g.closePath(); g.fill(); }
    g.strokeStyle = '#1b1422'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * r * .15, cy + r * .1); g.lineTo(cx + s * r * .42, cy + r * .02); g.stroke(); } g.fillStyle = '#1b1422'; g.beginPath(); g.arc(cx, cy + r * .3, r * .08, 0, 6.2832); g.fill();
  };
  const taiyaki = (cx, cy, r, rot) => { g.save(); g.translate(cx, cy); g.rotate(rot); g.fillStyle = '#f2b43a'; g.strokeStyle = '#a2661c'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, r, r * .62, 0, 0, 6.2832); g.fill(); g.stroke(); g.beginPath(); g.moveTo(r * .85, 0); g.lineTo(r * 1.5, -r * .5); g.lineTo(r * 1.4, 0); g.lineTo(r * 1.5, r * .5); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#a2661c'; g.beginPath(); g.arc(-r * .55, -r * .12, r * .08, 0, 6.2832); g.fill(); g.strokeStyle = '#c4801f'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(r * (-.1 + i * .3), 0, r * .35, -1, 1); g.stroke(); } g.restore(); };
  const neko = (cx, cy, r) => { g.fillStyle = '#f7f1e6'; g.strokeStyle = '#1b1422'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - r * .8, cy - r * .3); g.lineTo(cx - r * .7, cy - r); g.lineTo(cx - r * .2, cy - r * .6); g.lineTo(cx + r * .2, cy - r * .6); g.lineTo(cx + r * .7, cy - r); g.lineTo(cx + r * .8, cy - r * .3); g.quadraticCurveTo(cx + r * .9, cy + r * .6, cx, cy + r * .75); g.quadraticCurveTo(cx - r * .9, cy + r * .6, cx - r * .8, cy - r * .3); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#e0242e'; g.beginPath(); g.arc(cx - r * .45, cy - r * .45, r * .14, 0, 6.2832); g.fill(); g.strokeStyle = '#1b1422'; g.lineWidth = 3; g.beginPath(); g.arc(cx - r * .3, cy, r * .15, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(cx + r * .3, cy, r * .15, Math.PI, 0); g.stroke(); g.fillStyle = '#f2b43a'; g.beginPath(); g.arc(cx, cy + r * .72, r * .16, 0, 6.2832); g.fill(); };
  const lantern = (cx, cy, r) => { g.fillStyle = '#e0242e'; g.strokeStyle = '#6a0f16'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy, r * .72, r, 0, 0, 6.2832); g.fill(); g.stroke(); g.fillStyle = '#2a2230'; g.fillRect(cx - r * .42, cy - r * 1.18, r * .84, r * .2); g.fillRect(cx - r * .42, cy + r * .98, r * .84, r * .2); g.strokeStyle = '#f7e6a0'; g.lineWidth = 2; for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(cx, cy, r * .72 * (.3 + .35 * Math.abs(i)), r, 0, -Math.PI / 2, Math.PI / 2); g.stroke(); } };
  const cup = (cx, cy, r) => { g.fillStyle = '#e0242e'; g.beginPath(); g.moveTo(cx - r * .7, cy - r * .8); g.lineTo(cx + r * .7, cy - r * .8); g.lineTo(cx + r * .5, cy + r * .8); g.lineTo(cx - r * .5, cy + r * .8); g.closePath(); g.fill(); g.fillStyle = '#f7f1e6'; g.fillRect(cx - r * .62, cy - r * .2, r * 1.24, r * .38); };
  const leaf = (cx, cy, r) => { g.fillStyle = '#2fb589'; g.beginPath(); g.moveTo(cx - r, cy + r * .6); g.quadraticCurveTo(cx - r * .6, cy - r, cx + r, cy - r * .4); g.quadraticCurveTo(cx + r * .4, cy + r, cx - r, cy + r * .6); g.closePath(); g.fill(); g.strokeStyle = '#b8f0d8'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - r * .8, cy + r * .5); g.lineTo(cx + r * .6, cy - r * .3); g.stroke(); };
  const stripe = (cx, cy, r) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#c8c8d0' : '#6a6a78'; g.fillRect(cx - r, cy - r * .8 + i * r * .44, r * 2, r * .36); } };
  const bell = (cx, cy, r) => { g.fillStyle = '#f2b43a'; g.beginPath(); g.arc(cx, cy, r * .7, Math.PI, 0); g.lineTo(cx + r * .8, cy + r * .5); g.lineTo(cx - r * .8, cy + r * .5); g.closePath(); g.fill(); };
  const M = [fox, sakura, taiyaki, neko, lantern, cup, leaf, bell, stripe], G = 5, cell = W / G;
  let q = 7; const rn = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; };
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
    const i = (gx * 2 + gy * 3) % M.length, cx = (gx + .5) * cell + (rn() - .5) * 14, cy = (gy + .5) * cell + (rn() - .5) * 14, r = cell * (.27 + rn() * .06), f = M[i];
    for (const [ox, oy] of [[0, 0], [-W, 0], [W, 0], [0, -W], [0, W]]) { if (ox || oy) { if (cx + ox < -cell || cx + ox > W + cell || cy + oy < -cell || cy + oy > W + cell) continue; } g.save(); g.translate(ox, oy); if (f === taiyaki) f(cx, cy, r, (rn() - .5) * 1.2); else f(cx, cy, r); g.restore(); }
    if (gx % 2 === gy % 2) sakura(cx + cell * .38, cy + cell * .3, cell * .09);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return SUD.tex[key] = t;
}
function suLegs(rig, vis) {      // 黃色細長腿＋黑鞋（法被與浴衣共用）
  const legM = mat(vis.legCol), blk = mat('#0c0a0e');
  for (const l of [rig.legL, rig.legR]) l.traverse(m => { if (!m.isMesh) return; const g = m.geometry; if (g === THIGH_GEO || g === SHIN_GEO || g === KNEE_GEO || g === GEO.leg || g === SOCK_GEO) m.material = legM; else if (g === RING_GEO || g === STRIPE_GEO) m.visible = false; else if (g === SOLE_GEO || g === GEO.shoe || g === GEO.sole) m.material = blk; });
}
function lookHappi(rig, vis, o) {
  if (o && o.pl && o.pl.suit) return;
  const body = rig.body, jc = rig.torso.material, thigh = rig.legL.children.find(c => c.geometry === GEO.leg || c.geometry === THIGH_GEO), pcM = thigh && thigh.material;
  const skinM = mat(vis.skin), armM = mat(vis.armCol || '#f0de3c'), legM = mat(vis.legCol || vis.armCol || '#f0de3c'), inner = mat(vis.fanCol || '#1a3bb0'), blk = mat('#0c0a0e');
  const tex = suHappiTex(vis.fabCol || '#16203c'), mk = (rx, ry) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }); };
  const zf = .29 * vis.w * vis.d, shw = vis.sw || 1;
  rig.root.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry, mt = m.material;
    if (g === SOCK_GEO) { m.material = legM; return; }
    if (g === RING_GEO || g === STRIPE_GEO || g === BUCKLE_GEO || g === NUM_GEO || g === WRIST_GEO || g === COLLAR_GEO) { m.visible = false; return; }
    if (g === SOLE_GEO || g === GEO.shoe || g === GEO.sole) { m.material = blk; return; }
    if (g && g.type === 'BoxGeometry' && g.parameters && Math.abs(g.parameters.width - .035) < .001 && Math.abs(g.parameters.height - .5) < .001) { m.visible = false; return; }
    if (g === SLV_GEO) { m.material = armM; return; }
    if (mt === jc) { m.material = (g === GEO.torso || g === PEL_GEO) ? inner : armM; return; }      // 軀幹與骨盆＝藍色內衫；手臂、肩、手肘＝黃色
    if (pcM && mt === pcM) m.material = (g === PEL_GEO) ? inner : legM;
  });
  const belt = body.children.find(c => c.geometry && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters && Math.abs(c.geometry.parameters.radiusTop - .285) < .001 && Math.abs(c.geometry.parameters.height - .1) < .001); if (belt) belt.visible = false;
  for (const c of body.children) if (c.geometry === PEL_GEO) c.material = inner;
  /* 內衫下擺：藍色的寬短裙／短褲，鬆緊帶抓皺 */
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(.27, .3, .24, 16), inner); skirt.position.y = .46; skirt.scale.set(vis.w * 1.02, 1, vis.w * vis.d * 1.02); body.add(skirt);
  const gather = new THREE.Mesh(new THREE.TorusGeometry(.275, .02, 6, 18), mat(shadeHex(vis.fanCol || '#1a3bb0', .72))); gather.rotation.x = Math.PI / 2; gather.position.y = .56; gather.scale.set(vis.w, vis.w * vis.d, 1); body.add(gather);
  /* 外套本體：前面敞開的圓筒（藏青祭典圖案），加前襟滾邊 */
  const GAP = 1.05, shell = new THREE.Mesh(new THREE.CylinderGeometry(.345, .37, .74, 28, 1, true, GAP / 2, Math.PI * 2 - GAP), mk(2, .62)); shell.position.y = .82; shell.scale.set(vis.w * shw, 1, vis.w * vis.d); body.add(shell);
  const trimM = mat(vis.collarCol || '#d8d8e0');
  for (const s of [-1, 1]) {
    const a = s * GAP / 2, tr = new THREE.Mesh(new THREE.BoxGeometry(.03, .74, .035), trimM); tr.position.set(Math.sin(a) * .357 * vis.w * shw, .82, Math.cos(a) * .357 * vis.w * vis.d); tr.rotation.y = a; body.add(tr);
    const yoke = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5), mk(1, .3)); yoke.position.set(s * (.3 * vis.w * shw + .1) * .94, 1.12, 0); yoke.scale.set(1, .85, 1.05); body.add(yoke);      // 肩
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(.33, .345, .08, 24, 1, true, GAP / 2, Math.PI * 2 - GAP), mk(2, .1)); top.position.y = 1.2; top.scale.set(vis.w * shw, 1, vis.w * vis.d); body.add(top);
  /* 寬短袖：圓筒（只蓋住上臂），手臂（黃色）從袖口露出來 */
  for (const a of [rig.armL, rig.armR]) { const sl = new THREE.Mesh(new THREE.CylinderGeometry(.17, .225, .34, 14, 1, true), mk(1, .3)); sl.position.y = -.14; a.add(sl); }
}
/* =========================================================
   睡衣（outfit 3，阿使小老弟）：淺藍底、小熊／小狗／星星／雲朵卡通圖案；翻領＋藍色滾邊、藍釦子、胸前口袋；短袖、短褲；手腳黃色
   ========================================================= */
function suPajamaTex(base, line) {
  const key = 'pj' + base + line; if (SUD.tex[key]) return SUD.tex[key]; const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, W, W);
  g.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 0; x < W; x += 32) g.fillRect(x, 0, 11, W);      // 淡淡的直條
  g.lineJoin = 'round'; g.lineCap = 'round';
  const star = (cx, cy, r) => { g.strokeStyle = line; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.stroke(); };
  const cloud = (cx, cy, r) => { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(cx - r * .5, cy, r * .5, 0, 6.2832); g.arc(cx, cy - r * .25, r * .6, 0, 6.2832); g.arc(cx + r * .55, cy, r * .45, 0, 6.2832); g.fill(); };
  const bear = (cx, cy, r, col) => { g.fillStyle = col; g.strokeStyle = '#7a5a3a'; g.lineWidth = 2.5; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * r * .72, cy - r * .7, r * .34, 0, 6.2832); g.fill(); g.stroke(); } g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.fill(); g.stroke(); g.fillStyle = '#3a2a22'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * r * .36, cy - r * .1, r * .09, 0, 6.2832); g.fill(); } g.fillStyle = '#f7e6c8'; g.beginPath(); g.ellipse(cx, cy + r * .32, r * .38, r * .28, 0, 0, 6.2832); g.fill(); g.fillStyle = '#3a2a22'; g.beginPath(); g.ellipse(cx, cy + r * .2, r * .12, r * .08, 0, 0, 6.2832); g.fill(); };
  const dog = (cx, cy, r) => { bear(cx, cy, r, '#e0b070'); g.fillStyle = '#a9743a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * r * .95, cy - r * .1, r * .28, r * .6, s * .3, 0, 6.2832); g.fill(); } };
  const cell = 128; let q = 5; const rn = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; };
  for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
    const cx = (gx + .5) * cell + (rn() - .5) * 18, cy = (gy + .5) * cell + (rn() - .5) * 18, k = (gx + gy * 2) % 4;
    if (k === 0) bear(cx, cy, 24, '#e8b878'); else if (k === 1) star(cx, cy, 24); else if (k === 2) dog(cx, cy, 22); else cloud(cx, cy, 24);
    if ((gx + gy) % 2) star(cx + cell * .45, cy + cell * .3, 9);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return SUD.tex[key] = t;
}
function lookPajama(rig, vis, o) {
  if (o && o.pl && o.pl.suit) return;
  const body = rig.body, jc = rig.torso.material, thigh = rig.legL.children.find(c => c.geometry === GEO.leg || c.geometry === THIGH_GEO), pcM = thigh && thigh.material;
  const base = vis.fabCol || '#bcd8f2', line = vis.fanCol || '#4a86d9', armM = mat(vis.armCol || '#f0de3c'), legM = mat(vis.legCol || vis.armCol || '#f0de3c'), blk = mat('#0c0a0e');
  const tex = suPajamaTex(base, line), mk = (rx, ry) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }); };
  const shirt = mk(1.0, .8), zf = .29 * vis.w * vis.d, pipe = mat(line), lap = mat(vis.collarCol || '#e8f2ff');
  rig.root.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry, mt = m.material;
    if (g === SOCK_GEO) { m.material = legM; return; }
    if (g === RING_GEO || g === STRIPE_GEO || g === BUCKLE_GEO || g === NUM_GEO || g === WRIST_GEO || g === COLLAR_GEO) { m.visible = false; return; }
    if (g === SOLE_GEO || g === GEO.shoe || g === GEO.sole) { m.material = blk; return; }
    if (g && g.type === 'BoxGeometry' && g.parameters && Math.abs(g.parameters.width - .035) < .001 && Math.abs(g.parameters.height - .5) < .001) { m.visible = false; return; }
    if (g === SHO_GEO) { m.material = shirt; m.scale.multiplyScalar(1.12); return; }
    if (g === SLV_GEO) { m.material = armM; return; }
    if (mt === jc) { m.material = (g === GEO.torso || g === PEL_GEO) ? shirt : armM; return; }
    if (pcM && mt === pcM) m.material = (g === PEL_GEO) ? shirt : legM;
  });
  const belt = body.children.find(c => c.geometry && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters && Math.abs(c.geometry.parameters.radiusTop - .285) < .001 && Math.abs(c.geometry.parameters.height - .1) < .001); if (belt) belt.visible = false;
  for (const c of body.children) if (c.geometry === PEL_GEO) c.material = shirt;
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(.27, .31, .3, 18), mk(1.2, .5)); shorts.position.y = .44; shorts.scale.set(vis.w * 1.03, 1, vis.w * vis.d * 1.03); body.add(shorts);      // 睡褲
  const hem = new THREE.Mesh(new THREE.TorusGeometry(.305, .014, 6, 20), pipe); hem.rotation.x = Math.PI / 2; hem.position.y = .3; hem.scale.set(vis.w * 1.03, vis.w * vis.d * 1.03, 1); body.add(hem);
  for (const s of [-1, 1]) {      // 翻領：兩片淺色領片＋藍色滾邊
    const lp = new THREE.Mesh(new THREE.BoxGeometry(.13, .3, .03), lap); lp.position.set(s * .1, 1.04, zf + .02); lp.rotation.z = s * .5; body.add(lp);
    const pp = new THREE.Mesh(new THREE.BoxGeometry(.018, .31, .034), pipe); pp.position.set(s * .17, 1.02, zf + .026); pp.rotation.z = s * .5; body.add(pp);
  }
  for (let i = 0; i < 4; i++) { const bt = new THREE.Mesh(new THREE.SphereGeometry(.024, 8, 6), mat('#2f6fe8')); bt.position.set(0, .95 - i * .12, zf + .016); body.add(bt); }      // 藍釦子
  const pk = new THREE.Mesh(new THREE.BoxGeometry(.13, .11, .02), lap); pk.position.set(.15 * vis.w, .86, zf + .016); body.add(pk); const pe = new THREE.Mesh(new THREE.BoxGeometry(.14, .018, .024), pipe); pe.position.set(.15 * vis.w, .915, zf + .02); body.add(pe);      // 胸前口袋
  const nk = new THREE.Mesh(new THREE.CylinderGeometry(.2, .27, .16, 18), shirt); nk.position.y = 1.08; nk.scale.set(vis.w, 1, vis.w * vis.d); body.add(nk);      // 領口：蓋住脖子根部
  const nr = new THREE.Mesh(new THREE.TorusGeometry(.205, .02, 6, 20), lap); nr.rotation.x = Math.PI / 2; nr.position.y = 1.16; nr.scale.set(vis.w, vis.w * vis.d, 1); body.add(nr);
  for (const a of [rig.armL, rig.armR]) { const sl = new THREE.Mesh(new THREE.CylinderGeometry(.115, .135, .26, 12, 1, true), mk(.6, .25)); sl.position.y = -.12; a.add(sl); const sp = new THREE.Mesh(new THREE.TorusGeometry(.13, .012, 6, 14), pipe); sp.rotation.x = Math.PI / 2; sp.position.y = -.25; a.add(sp); }
}
/* ---------- 圓形腳（v1.2.10）：小使寶寶／阿使小老弟的腳是照片上那種圓滾滾的黑色圓球，不是球鞋形。
   把原本的鞋形（GEO.shoe）換成橢球、鞋底隱藏。鞋子掛在「小腿」子群組下，上面還有腿群組（lw／ll）與整體縮放，
   所以先算出祖先縮放再反向補償：世界尺寸＝橫向半徑 .135、前後 .17、高 .13；底部維持在原本鞋底的位置（著地點不變） ---------- */
const SU_FOOT_GEO = new THREE.SphereGeometry(1, 20, 14);
function suFeet(rig, vis) {
  const blk = mat('#0c0a0e');
  for (const l of [rig.legL, rig.legR]) l.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry;
    if (g === GEO.sole || g === SOLE_GEO) { m.visible = false; return; }
    if (g !== GEO.shoe) return;
    let sx = 1, sy = 1, o = m.parent; while (o && o !== rig.root) { sx *= o.scale.x; sy *= o.scale.y; o = o.parent; }
    sx = Math.max(sx, .2); sy = Math.max(sy, .2);
    const ry = .13 / sy, bottom = m.position.y - .06;      // 原鞋底在鞋子座標 y－.06
    m.geometry = SU_FOOT_GEO; m.material = blk; m.scale.set(.135 / sx, ry, .17 / sx); m.position.set(0, bottom + ry, m.position.z);
  });
}
/* =========================================================
   包住 makeChibi（要在 13t2 之後）
   ========================================================= */
const _suMakeChibi = makeChibi;
makeChibi = function (o) {
  const rig = _suMakeChibi.apply(this, arguments), v = rig && rig.vis;
  try {
    if (SUD.on && v && v.hx) {
      if (v.doll) lookDollHead(rig, v);
      if ((v.outfit | 0) === 3) lookPajama(rig, v, o); else if ((v.outfit | 0) === 2) lookHappi(rig, v, o); else if ((v.outfit | 0) === 1 && v.legCol && !(o && o.pl && o.pl.suit)) suLegs(rig, v);
      if ((v.doll || (v.outfit | 0) >= 2) && !(o && o.pl && o.pl.suit)) suFeet(rig, v);      // 圓形腳（小使寶寶、阿使小老弟）
    }
  } catch (e) { console.error('[su doll]', e); }
  return rig;
};
;

/* >>>>>>>>>> FILE: 13u-pickoff-buttons.js >>>>>>>>>> */
'use strict';
/* 13u-pickoff-buttons.js ｜ 牽制按鈕改到「每個壘包旁」
   - 玩家投球時，壘上每個有跑者的壘包旁邊各出現一顆「牽制」按鈕（把壘包的 3D 位置投影到螢幕上，跟著鏡頭走；壘包在畫面外就貼在螢幕邊緣並加箭頭）。
   - 點哪顆就牽制哪個壘包的跑者：直接呼叫 11 的 doPickoff(i)（i＝0／1／2＝一／二／三壘）。
   - 隨時可牽制：投球前（pre）、以及投手還沒抬腿的出手動作中（windup 且 !G.legUp，含跑者已經起跑／探頭準備盜壘時）；抬腿之後不可（投手一旦開始投球動作就不能再傳壘）。
   - 離壘越遠，按鈕越紅、會脈動（r.lead ＞ 2.4 公尺），提示「這個人可以抓」。
   - 區網對戰（v1.1.67 起）也啟用：按鈕只給「自己正在守備」的那支手機看；按下後用 vsAct('PICK') 排進共同時鐘（13p 的 VS.H.PICK），兩台在同一步執行同一個牽制，條件與單機完全一樣（投球前、投手還沒抬腿的出手動作中都能牽制）；鍵盤 E 照舊可用。
   - 啟用時用 body.pkOv 把舊的 #btnPick 藏起來。
   依賴：04 的 G／E／vsOn／engPitches／doPickoff／baseSpot、03 的 camera／CAMC。 */
const PKB = (function () {
  const CSS = `
.pkb{position:fixed;z-index:45;display:none;min-width:58px;padding:7px 11px;border-radius:999px;border:2px solid rgba(255,255,255,.85);background:linear-gradient(#3b8be8,#1d5fb8);color:#fff;font:900 14px 'Noto Sans TC',sans-serif;letter-spacing:.04em;box-shadow:0 3px 10px rgba(0,0,0,.45);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transform:translate(-50%,-50%);white-space:nowrap}
.pkb:active{transform:translate(-50%,-50%) scale(.92)}
.pkb.far{background:linear-gradient(#ff6a4a,#d6361b);animation:pkbP .7s ease-in-out infinite alternate}
@keyframes pkbP{to{box-shadow:0 0 0 6px rgba(255,90,60,.35),0 3px 10px rgba(0,0,0,.45)}}
body.pkOv #btnPick{display:none!important}
@media (max-width:700px){.pkb{padding:6px 9px;font-size:13px;min-width:50px}}`;
  const els = []; let cssOK = false, last = '';
  function css() { if (cssOK) return; cssOK = true; const s = document.createElement('style'); s.id = 'pkbCss'; s.textContent = CSS; document.head.appendChild(s); }
  function canPick() {
    try {
      if (typeof G === 'undefined' || !G || G.mode !== 'play' || G.over || G.freeze || (typeof PL !== 'undefined' && PL)) return false;
      if (typeof vsOn === 'function' && vsOn()) { if (typeof minePitches !== 'function' || !minePitches() || !(MYH() >= 0) || (G.phase === 'pre' && (VS.pitching || VS.pend))) return false; }      // 連線：只有「自己守備」的手機有按鈕；這球已經送出投球就不能再牽制（兩台已排好同一步開投）
      else if (typeof engPitches !== 'function' || !engPitches()) return false;
      if (G.intWalk || G.rosinBusy || G.batFetch) return false;
      return G.phase === 'pre' || (G.phase === 'windup' && !G.legUp);
    } catch (e) { return false; }
  }
  function mk(i) {
    const b = document.createElement('button'); b.className = 'pkb'; b.type = 'button'; b.dataset.i = i;
    const go = e => { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); if (!canPick()) return; try { if (typeof vsOn === 'function' && vsOn()) vsAct('PICK', [i]); else doPickoff(i); } catch (err) { console.error(err); } };
    b.addEventListener('pointerdown', go);
    ['mousedown', 'touchstart', 'click', 'touchend', 'pointerup'].forEach(ev => b.addEventListener(ev, e => { e.stopPropagation(); if (ev !== 'touchstart') e.preventDefault(); }));      // 不要讓點擊穿透到下面的「投球／揮棒」
    document.body.appendChild(b); els[i] = b; return b;
  }
  const _v = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  /* 壘包右側定位＋避讓：預設貼在壘包「右邊」；若會壓到其他操作按鈕（下方動作鍵／揮棒鈕／球種／推進回壘／傳球／記分板）或另一顆壘包按鈕，
     依序改試：壘包右上、右下、左側，都不行才縮到最不擋的位置。回傳 {x,y}＝按鈕中心的螢幕座標。 */
  const BLK = '#acts .abtn,#actMore,#btnAct,#btnPow,#btnBuntT,#pitchPanel .pbtn,#btnPush,#btnBack,#throwPanel,#koTop,#fmAssist';
  let _bk = null, _bt = 0;
  function blockers(self) {
    const now = performance.now(); if (!_bk || now - _bt > 30) {
      _bk = []; _bt = now;
      document.querySelectorAll(BLK).forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 2 && r.height > 2) { const s = getComputedStyle(e); if (s.display !== 'none' && s.visibility !== 'hidden') _bk.push(r); } });
    }
    const o = []; document.querySelectorAll('.stb,.pkb').forEach(e => { if (e !== self && e.style.display === 'block') o.push(e.getBoundingClientRect()); });
    return _bk.concat(o);
  }
  function spotFor(b, x, y, rc) {
    const w = b.offsetWidth || 70, h = b.offsetHeight || 32, g = 12, bl = blockers(b), pad = 5;
    const cl = (cx, cy) => [Math.max(rc.left + w / 2 + 4, Math.min(rc.right - w / 2 - 4, cx)), Math.max(rc.top + h / 2 + 50, Math.min(rc.bottom - h / 2 - 8, cy))];
    const cand = [[x + g + w / 2, y], [x + g + w / 2, y - h - 6], [x + g + w / 2, y + h + 6], [x - g - w / 2, y], [x + g + w / 2, y - 2 * h - 12], [x - g - w / 2, y - h - 6]];
    let best = null, bestOv = 1e9;
    for (const c of cand) {
      const [cx, cy] = cl(c[0], c[1]); let ov = 0;
      for (const r of bl) { const ix = Math.min(cx + w / 2 + pad, r.right) - Math.max(cx - w / 2 - pad, r.left), iy = Math.min(cy + h / 2 + pad, r.bottom) - Math.max(cy - h / 2 - pad, r.top); if (ix > 0 && iy > 0) ov += ix * iy; }
      if (ov === 0) return { x: cx, y: cy };
      if (ov < bestOv) { bestOv = ov; best = { x: cx, y: cy }; }
    }
    return best;
  }
  function place(i, r) {
    const b = els[i] || mk(i), cv = document.getElementById('gl'); if (!cv || !_v) { b.style.display = 'none'; return; }
    const rc = cv.getBoundingClientRect(), sp = baseSpot(i + 1);
    _v.set(sp.x, .3, sp.z).project(camera);
    if (_v.z > 1) { b.style.display = 'none'; return; }      // 壘包在鏡頭後面
    let x = rc.left + (_v.x * .5 + .5) * rc.width, y = rc.top + (-_v.y * .5 + .5) * rc.height;
    b.style.display = 'block';
    const sp2 = spotFor(b, x, y, rc), clipped = x > rc.right - 8 || x < rc.left + 8 || y < rc.top + 40 || y > rc.bottom - 60;      // 壘包本身在畫面外才標箭頭
    b.style.left = sp2.x + 'px'; b.style.top = sp2.y + 'px';
    const nm = ['一壘', '二壘', '三壘'][i], arrow = clipped ? (i === 0 ? ' ▶' : i === 2 ? '◀ ' : ' ▲') : '';
    const txt = (i === 2 && clipped ? arrow : '') + '牽制' + nm + (i !== 2 && clipped ? arrow : '');
    if (b.textContent !== txt) b.textContent = txt;
    b.classList.toggle('far', (r.lead || 0) > 2.4);
  }
  function tick() {
    requestAnimationFrame(tick);
    try {
      css(); const ok = canPick(); document.body.classList.toggle('pkOv', ok);
      let key = '';
      for (let i = 0; i < 3; i++) {
        const r = ok && G.on && G.on[i]; const show = !!(r && r.state === 'on');
        if (!show) { if (els[i]) els[i].style.display = 'none'; continue; }
        place(i, r); key += i;
      }
      last = key;
    } catch (e) { }
  }
  requestAnimationFrame(tick);
  return { canPick, get shown() { return last; } };
})();
;

/* >>>>>>>>>> FILE: 13v-great-replay.js >>>>>>>>>> */
'use strict';
/* 13v-great-replay.js ｜ 精彩美技回放（做法與 13q 三振回放相同：錄影環狀緩衝 → 凍結比賽 → 多機位慢動作重播 → 還原）
   ① 觸發：包住 06 的 onFielded(f)——這一球的 plan.great 為真（電腦或玩家的飛身撲接／極限伸展／攀牆搶下全壘打）而且球真的接住（PL.state==='held'）時記下「美技」。
   ② 播放時機：包住 11 的 flowOnPlayEnd(pl)——這個打席／球的處理完全結束、準備進下一球之前才暫停比賽播回放，播完再繼續原本流程（不會在跑者還在跑時凍結）。
   ③ 錄影：每幀錄 9 位野手＋壘上／跑壘中的跑者的 3D 姿勢＋球位置（環狀緩衝約 6.5 秒），回放時逐幀還原（與 13q 同一套 pack／applyRig）。
   ④ 機位（依野手位置自動算）：1 轉播遠景（本壘後方高處，看球飛向野手）→ 2 側面（垂直於本壘→野手方向，看撲接）→ 3 迎面特寫（野手前方，看球進手套），接球瞬間放慢；可「跳過」或 Space／Enter／Esc／點畫面。
   ⑤ 偏好：回放視窗右下可開關（localStorage cpbl2027.grep=0 關閉）。區網對戰（vsOn）、快轉（window.__ff）停用，避免鎖步不同步／拖慢快轉；13q 三振回放播放中不重疊。
   依賴：03 的 CAMC／setBall／ballMesh，04 的 G／E／after，06 的 onFielded／flowOnPlayEnd（11）。載入位置：13u 之後、14 之前。 */
const GREP = (function () {
  const NODES = ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'glove'], STR = 4 + NODES.length * 7 + 6, NF = 480, KEEP = 6.5, MAXR = 14;
  const ring = []; let head = 0, cnt = 0, ct = 0, lastReal = performance.now(), cur = null, job = null;
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const live = () => { try { return typeof G !== 'undefined' && G && G.mode === 'play' && !G.over; } catch (e) { return false; } };
  const vsx = () => { try { return !!vsOn(); } catch (e) { return false; } };
  const prefOn = () => { try { return localStorage.getItem('cpbl2027.grep') !== '0'; } catch (e) { return true; } };
  const setPref = v => { try { localStorage.setItem('cpbl2027.grep', v ? '1' : '0'); } catch (e) { } };
  const kfxBusy = () => { try { return typeof KFX !== 'undefined' && KFX.active; } catch (e) { return false; } };
  const fxOK = () => live() && !window.__ff && !vsx() && !kfxBusy();

  /* ---------- 錄影（與 13q 相同的姿勢封裝） ---------- */
  const _tmpR = [], _seen = new Set();      // 重複使用的暫存（每幀錄影不配置新陣列，手機才不會因垃圾回收而頓）
  const sameRigs = (a, b) => { if (!a || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
  function rigsNow() {
    const out = _tmpR; out.length = 0; _seen.clear(); const add = o => { const r = o && o.rig; if (r && r.root && !_seen.has(r) && out.length < MAXR) { _seen.add(r); out.push(r); } };
    try { for (const k in E.F) add(E.F[k]); const rs = E.runners || []; for (let i = 0; i < rs.length; i++) add(rs[i]); } catch (e) { }
    return out;
  }
  function pack(rig, a, o) {
    const p = rig.root.position; a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = rig.root.rotation.y; let k = o + 4;
    for (const n of NODES) { const g = rig[n]; if (g) { a[k] = g.position.x; a[k + 1] = g.position.y; a[k + 2] = g.position.z; a[k + 3] = g.rotation.x; a[k + 4] = g.rotation.y; a[k + 5] = g.rotation.z; a[k + 6] = g.scale.y; } k += 7; }
    const bt = rig.bat; if (bt) { a[k] = bt.position.x; a[k + 1] = bt.position.y; a[k + 2] = bt.position.z; a[k + 3] = bt.rotation.y; a[k + 4] = rig.batTilt ? rig.batTilt.rotation.z : 0; a[k + 5] = bt.visible ? 1 : 0; } else a[k + 5] = 0;
    a[o + STR - 1] = rig.root.visible ? 1 : 0;      // 最後一格記可見與否（跑者得分後會隱藏）
  }
  function applyRig(rig, da, oa, db, ob, u) {
    const L = j => { const x = da[oa + j]; if (!db) return x; const y = db[ob + j]; if (j === 3) { let d = y - x; d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return x + d * u; } return x + (y - x) * u; };
    rig.root.position.set(L(0), L(1), L(2)); rig.root.rotation.y = L(3); let k = 4;
    for (const n of NODES) { const g = rig[n]; if (g) { g.position.set(L(k), L(k + 1), L(k + 2)); g.rotation.x = L(k + 3); g.rotation.y = L(k + 4); g.rotation.z = L(k + 5); g.scale.y = L(k + 6); } k += 7; }
    const bt = rig.bat; if (bt) { bt.position.set(L(k), L(k + 1), L(k + 2)); bt.rotation.y = L(k + 3); if (rig.batTilt) rig.batTilt.rotation.z = L(k + 4); bt.visible = da[oa + k + 5] > .5; }
    rig.root.visible = da[oa + STR - 1] > .5;
  }
  function sample() {
    const now = performance.now(), dt = Math.min(.05, (now - lastReal) / 1000); lastReal = now;
    if (!live() || G.freeze || window.__ff || document.hidden || cur || vsx()) return;
    ct += dt; const rigs = rigsNow(); if (!rigs.length) return;
    const fr = ring[head] || (ring[head] = { t: 0, b: [0, 0, 0], bv: false, rigs: [], data: new Float32Array(MAXR * STR) }), bp = ballMesh.position;
    const pf = ring[(head - 1 + NF) % NF]; fr.t = ct; fr.bv = !!ballMesh.visible; fr.b[0] = bp.x; fr.b[1] = bp.y; fr.b[2] = bp.z; fr.rigs = (pf && pf !== fr && sameRigs(pf.rigs, rigs)) ? pf.rigs : rigs.slice();
    for (let i = 0; i < rigs.length; i++) pack(rigs[i], fr.data, i * STR);
    head = (head + 1) % NF; cnt = Math.min(NF, cnt + 1);
  }
  function snap() {
    const out = []; if (!cnt) return out; const now = ring[(head - 1 + NF) % NF].t;
    for (let i = cnt - 1; i >= 0; i--) { const fr = ring[(head - 1 - (cnt - 1 - i) + NF * 2) % NF]; if (now - fr.t > KEEP) break; out.push({ t: fr.t, b: fr.b.slice(), bv: fr.bv, rigs: fr.rigs.slice(), data: fr.data.slice(0, fr.rigs.length * STR) }); }
    return out.reverse();
  }
  function locate(F, tt) {
    const n = F.length; if (tt <= F[0].t) return [0, 0, 0]; if (tt >= F[n - 1].t) return [n - 1, n - 1, 0];
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (F[mid].t <= tt) lo = mid; else hi = mid; }
    return [lo, hi, (tt - F[lo].t) / Math.max(1e-6, F[hi].t - F[lo].t)];
  }
  function applyAt(F, tt) {
    const [i, j, u] = locate(F, tt), A = F[i], B = F[j];
    A.rigs.forEach((rig, ia) => { const ib = i === j ? -1 : B.rigs.indexOf(rig); applyRig(rig, A.data, ia * STR, ib >= 0 ? B.data : null, ib * STR, u); });
    const bb = i === j ? A.b : [A.b[0] + (B.b[0] - A.b[0]) * u, A.b[1] + (B.b[1] - A.b[1]) * u, A.b[2] + (B.b[2] - A.b[2]) * u];
    setBall({ x: bb[0], y: bb[1], z: bb[2] }, A.bv && (i === j || B.bv)); return bb;
  }

  /* ---------- 記下美技（接球當下） ---------- */
  const _onFielded = onFielded;
  onFielded = function (f) {
    let great = false, plan = null; try { plan = PL && PL.plan; great = !!(plan && plan.great && plan.f === f); } catch (e) { }
    const r = _onFielded.apply(this, arguments);
    try {
      if (great && PL && PL.state === 'held' && PL.holder === f && fxOK()) job = { pl: PL, f, Tc: ct, x: f.x, z: f.z, dive: !!plan.dive, rob: !!plan.robHR, air: !!plan.air, age: PL.tAge || 0, resume: null };
    } catch (e) { console.error(e); }
    return r;
  };

  /* ---------- 這一球處理完、進下一球之前：暫停比賽播回放，播完再繼續 ---------- */
  const _flowEnd = (typeof flowOnPlayEnd === 'function') ? flowOnPlayEnd : null;
  if (_flowEnd) {
    flowOnPlayEnd = function (pl) {
      const self = this, args = arguments, j = job; job = null;
      try {
        if (j && j.pl === pl && fxOK() && prefOn() && !G.freeze && !G.over) {
          j.resume = () => _flowEnd.apply(self, args);
          if (start(j)) return;
        }
      } catch (e) { console.error(e); if (!cur) G.freeze = false; if (j && !j._ran) { j._ran = true; return _flowEnd.apply(self, args); } }
      return _flowEnd.apply(self, args);
    };
  } else console.warn('GREP：找不到 flowOnPlayEnd，美技回放停用');

  /* ---------- 回放 ---------- */
  const CSS = `#grCam{position:fixed;inset:0;z-index:9500;color:#fff;font-family:'Noto Sans TC',sans-serif;touch-action:manipulation}
#grCam .kc-bar{position:absolute;left:0;right:0;background:#000;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 3vw;box-sizing:border-box}
#grCam .kc-top{top:0;height:11%;background:linear-gradient(#000 70%,rgba(0,0,0,0))}#grCam .kc-bot{bottom:0;height:14%;background:linear-gradient(rgba(0,0,0,0),#000 35%)}
#grCam .kc-t{font-weight:900;font-size:clamp(14px,2.6vw,24px);letter-spacing:.06em;text-shadow:0 0 8px #e90}#grCam .kc-t i{display:inline-block;width:.7em;height:.7em;border-radius:50%;background:#fb2;margin-right:.4em;animation:gcB 1s infinite}
@keyframes gcB{50%{opacity:.25}}
#grCam .kc-cam{font-size:clamp(12px,2vw,18px);color:#ffe08a;font-weight:700}#grCam .kc-info{font-size:clamp(11px,1.8vw,16px);opacity:.92}
#grCam button{cursor:pointer;border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.12);color:#fff;border-radius:999px;padding:.35em 1em;font-size:clamp(12px,1.8vw,16px);font-weight:700;margin-left:6px}
#grCam .kc-fl{position:absolute;left:50%;top:66%;transform:translate(-50%,0);text-align:center;opacity:0;white-space:nowrap;pointer-events:none}
#grCam .kc-fl.on{animation:gcF 1.5s ease-out forwards}#grCam .kc-fl b{display:block;font-size:clamp(22px,5vw,46px);font-weight:900;text-shadow:0 2px 10px #000,0 0 18px #fb2}#grCam .kc-fl small{font-size:clamp(12px,2.2vw,20px);color:#ffe08a;text-shadow:0 1px 6px #000}
@keyframes gcF{0%{opacity:0;transform:translate(-50%,10px) scale(.8)}12%{opacity:1;transform:translate(-50%,0) scale(1.1)}25%{transform:translate(-50%,0) scale(1)}85%{opacity:1}100%{opacity:0}}
body.grcam #hud,body.grcam #pinfo,body.grcam #sb,body.grcam #topbar,body.grcam #caption,body.grcam #leftCol,body.grcam #pitchPanel,body.grcam #acts,body.grcam #absPanel,body.grcam #touchBtns,body.grcam #throwPanel,body.grcam #fmLayer,body.grcam #fmAssist{visibility:hidden!important}`;
  function css() { if (document.getElementById('grCss')) return; const s = document.createElement('style'); s.id = 'grCss'; s.textContent = CSS; document.head.appendChild(s); }
  const keyH = e => { if (!cur) return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); if (e.type === 'keydown') skip(); } };
  // pre／post＝接球前／後要播多久（秒）；sp＝播放速度；sl＝接球前後的慢動作倍率；nw＝慢動作範圍；hf＝接球瞬間停格
  const PASSES = [
    { kind: 'wide', name: '鏡頭 1／3　轉播遠景', sp: 1.7, sl: .5, nw: .2, pre: 2.0, post: .5, h0: .05, hf: .1 },
    { kind: 'side', name: '鏡頭 2／3　側面', sp: 1.15, sl: .4, nw: .2, pre: 1.0, post: .6, h0: .05, hf: .2 },
    { kind: 'front', name: '鏡頭 3／3　迎面特寫', sp: 1.0, sl: .3, nw: .25, pre: .6, post: .8, h0: .05, hf: .4 }
  ];
  function start(j) {
    if (cur || !fxOK() || G.freeze) return false;
    const F = snap(); if (F.length < 20) return false;
    const Tn = F[F.length - 1].t; if (j.Tc - F[0].t < .6 || j.Tc > Tn) return false;
    const cs = typeof CAMC !== 'undefined' ? CAMC : null; if (!cs) return false;
    const cp = []; rigsNow().slice().forEach(r => { const a = new Float32Array(STR); pack(r, a, 0); cp.push([r, a]); });      // 現況姿勢：回放結束後還原
    const saved = { mode: cs.mode, pos: cs.pos.clone(), look: cs.look.clone(), fov: cs.fov, tpos: cs.tpos.clone(), tlook: cs.tlook.clone(), tfov: cs.tfov, k: cs.k, kl: cs.kl, ball: { x: ballMesh.position.x, y: ballMesh.position.y, z: ballMesh.position.z, v: !!ballMesh.visible } };
    css(); G.freeze = true;
    const fx = j.x, fz = j.z, L = Math.hypot(fx, fz) || 1, ux = fx / L, uz = fz / L;      // u＝本壘→野手 的單位向量
    let sx = -uz, sz = ux; if (Math.hypot(fx + sx * 11, fz + sz * 11) > Math.hypot(fx - sx * 11, fz - sz * 11)) { sx = -sx; sz = -sz; }      // 側面機位放在球場內側（不會跑到牆外）
    const ui = document.createElement('div'); ui.id = 'grCam';
    ui.innerHTML = `<div class="kc-bar kc-top"><span class="kc-t"><i></i>美技回放 REPLAY</span><span class="kc-cam"></span></div><div class="kc-fl"></div><div class="kc-bar kc-bot"><span class="kc-info"></span><span><button class="kc-tg"></button><button class="kc-skip">跳過 ⏭</button></span></div>`;
    document.body.appendChild(ui); document.body.classList.add('grcam');
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(ev => ui.addEventListener(ev, e => { e.stopPropagation(); }));
    ui.addEventListener('click', () => skip());
    ui.querySelector('.kc-skip').onclick = e => { e.stopPropagation(); skip(); };
    const tg = ui.querySelector('.kc-tg'), tgT = () => { tg.textContent = prefOn() ? '回放：開' : '回放：關'; }; tgT(); tg.onclick = e => { e.stopPropagation(); setPref(!prefOn()); tgT(); };
    const how = j.rob ? '攀牆搶下全壘打' : j.dive ? (j.air ? '飛身撲接' : '撲接滾地球') : '極限守備';
    let nm = ''; try { nm = (j.f.pl && j.f.pl.name) || ''; } catch (e) { }
    ui.querySelector('.kc-info').textContent = `${j.f.pos} ${nm}　${how}`;
    cur = { F, Tc: j.Tc, Tn, t0: 0, tEnd: 0, tt: 0, pi: 0, hold: .1, stage: 'pass', vt: 0, saved, cp, ui, j, fx, fz, ux, uz, sx, sz, how, last: performance.now(), fired: false, sub: null };
    document.addEventListener('keydown', keyH, true); document.addEventListener('keyup', keyH, true);
    newPass();
    const me = cur; me.sub = { cam: dt => { if (cur === me) tick(dt); }, pose: () => { if (cur === me) { try { applyAt(me.F, me.stage === 'pass' ? me.tt : me.tEnd); } catch (e) { } } }, fail: () => { if (cur === me) stop(false); } };
    try { if (typeof RSYNC === 'undefined' || !RSYNC.add(me.sub)) { me.sub = null; requestAnimationFrame(loop); } } catch (e) { me.sub = null; requestAnimationFrame(loop); }
    return true;
  }
  function newPass() { const P = PASSES[cur.pi]; cur.t0 = Math.max(cur.F[0].t, cur.Tc - P.pre); cur.tEnd = Math.min(cur.Tn, cur.Tc + P.post); cur.tt = cur.t0; cur.hold = P.h0; cur.fired = false; try { cur.ui.querySelector('.kc-fl').classList.remove('on'); } catch (e) { } cur.ui.querySelector('.kc-cam').textContent = `${P.name}　慢動作`; cam(P.kind, true, cur.tt, applyAt(cur.F, cur.tt)); }
  function cam(kind, snapNow, tt, bb) {
    const cs = CAMC, c = cur, prog = clampN((tt - c.t0) / Math.max(.1, c.tEnd - c.t0), 0, 1), fx = c.fx, fz = c.fz; let pos, look, fov;
    const blend = (w) => [mix(fx, bb[0], w), mix(1.0, Math.max(.7, bb[1]), w), mix(fz, bb[2], w)];      // 看向「野手」與「球」之間
    if (kind === 'wide') { pos = [fx * .2, 8.5, 17]; look = blend(.85); fov = clampN(2 * Math.atan(16 / Math.max(20, Math.hypot(fx - pos[0], fz - pos[2]))) * 57.3, 15, 52) * (1 - .2 * prog); }      // 本壘後方高處：看球飛向野手
    else if (kind === 'side') { pos = [fx + c.sx * 11, 2.1, fz + c.sz * 11]; look = blend(.55 + .35 * prog); fov = 36 - 8 * prog; }      // 側面：看撲接的動作
    else { pos = [fx - c.ux * 9 + c.sx * 2.2, 1.5, fz - c.uz * 9 + c.sz * 2.2]; look = blend(.5 + .5 * prog); fov = 34 - 12 * prog; }      // 迎面：看球進手套
    cs.mode = 'rcam'; cs.shake = 0; cs.tpos.set(pos[0], pos[1], pos[2]); cs.tlook.set(look[0], look[1], look[2]); cs.tfov = fov * (typeof VP !== 'undefined' && VP.fk || 1); cs.k = 10; cs.kl = 0;
    if (snapNow) { cs.pos.copy(cs.tpos); cs.look.copy(cs.tlook); cs.fov = cs.tfov; }
  }
  function loop() { if (!cur) return; requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(.05, (now - cur.last) / 1000); cur.last = now; try { tick(dt); } catch (e) { console.error(e); stop(false); } }      // 備援：RSYNC 掛不上時才用
  const ss = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function tick(dt) {
    dt = Math.min(.05, Math.max(0, dt || 0));
    if (G.over || G.mode !== 'play') return stop(false);
    G._camBad = 0; const P = PASSES[cur.pi]; let bb;
    if (cur.stage === 'pass') {
      if (cur.hold > 0) cur.hold -= dt;
      else {
        const w = 1 - ss(Math.abs(cur.tt - cur.Tc) / (P.nw * 2.2)); cur.tt += dt * P.sp * (1 - (1 - P.sl) * w);
        if (!cur.fired && cur.tt >= cur.Tc) { cur.tt = cur.Tc; cur.fired = true; cur.hold = P.hf; if (cur.pi === PASSES.length - 1) flash('🧤 精彩美技！', cur.how); }
        if (cur.tt >= cur.tEnd) { cur.tt = cur.tEnd; if (cur.pi + 1 < PASSES.length) { cur.pi++; newPass(); return; } cur.stage = 'verdict'; cur.vt = 0; verdict(); }
      }
      bb = applyAt(cur.F, cur.tt); cam(P.kind, false, cur.tt, bb);
    } else { cur.vt += dt; bb = applyAt(cur.F, cur.tEnd); cam(PASSES[PASSES.length - 1].kind, false, cur.tEnd, bb); if (cur.vt > .8) stop(true); }
  }
  function flash(t, s) { const f = cur.ui.querySelector('.kc-fl'); f.innerHTML = `<b>${t}</b><small>${s}</small>`; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  function verdict() { cur.ui.querySelector('.kc-cam').textContent = `${cur.j.f.pos}　${cur.how}`; }
  function skip() { if (!cur) return; if (cur.stage === 'pass') { cur.pi = PASSES.length - 1; cur.stage = 'verdict'; cur.vt = 0; cur.tEnd = Math.min(cur.Tn, cur.Tc + PASSES[cur.pi].post); cur.tt = cur.tEnd; verdict(); } else cur.vt = 99; }
  function stop(done, jj) {
    const c = cur; cur = null; const j = c ? c.j : jj; if (!c) return; try { if (c.sub && typeof RSYNC !== 'undefined') RSYNC.del(c.sub); } catch (e) { }
    try { document.removeEventListener('keydown', keyH, true); document.removeEventListener('keyup', keyH, true); } catch (e) { }
    try { c.cp.forEach(([r, a]) => applyRig(r, a, 0, null, 0, 0)); const s = c.saved.ball; setBall({ x: s.x, y: s.y, z: s.z }, s.v); } catch (e) { }
    try { const s = c.saved, cs = CAMC; cs.mode = s.mode; cs.pos.copy(s.pos); cs.look.copy(s.look); cs.fov = s.fov; cs.tpos.copy(s.tpos); cs.tlook.copy(s.tlook); cs.tfov = s.tfov; cs.k = s.k; cs.kl = s.kl; } catch (e) { }
    try { c.ui.remove(); document.body.classList.remove('grcam'); } catch (e) { }
    G.freeze = false; lastReal = performance.now();
    if (j && j.resume && !j._ran) { j._ran = true; try { j.resume(); } catch (e) { console.error(e); } }      // 繼續原本被暫停的「這一球結束」流程
  }
  (function rec() { requestAnimationFrame(rec); try { if (cur) return; sample(); } catch (e) { } })();
  return { start, stop, get active() { return !!cur; } };
})();
;

/* >>>>>>>>>> FILE: 13w-hr-show.js >>>>>>>>>> */
'use strict';
/* 13w-hr-show.js ｜ 全壘打強化：更盛大的慶祝＋更多球員互動＋全壘打回放（完整的擊球→飛行→飛出牆外）
   不改動 03／05／06 的原有慶祝（煙火秀、隊友迎接、壘包火花），而是「包住」它們再疊加：
   ① 盛大慶祝（包住 11 的 hrTrotStart；一般全壘打與 ABS 判決的全壘打都會觸發）：全壘打牆一整排噴泉、多波大型煙火＋結尾連發、全場金色彩帶雨、滿貫／三分砲／超遠距離字幕，遠距離時有機率「甩棒」（用 13q 的 KFX.toss 變成 3D 球棒）。
   ② 球員互動：
      ‧ 包住 03 的 hrCrewSpawn：迎接的隊友由 4 人增為 8 人。
      ‧ 包住 03 的 hrHomeFx（打者踏回本壘）：所有隊友衝過去把打者圍成一圈，抵達後各自做不同的慶祝動作、面向打者，過半數到齊時中央再爆一波火花；打者本人也有圍住的歡呼。
      ‧ 鏡頭在打者回到本壘時改成環繞特寫（拉近、繞一圈），結束後還原。
      ‧ 玩家自己的球隊轟出全壘打時，跑壘途中畫面下方會出現「慶祝動作」選單（v1.1.93 起預設不顯示、由電腦隨機選；要自己選：localStorage cpbl2027.hrpick=1）（跳躍歡呼／指天旋轉／謝幕鞠躬／展翅／舞步／高高跳起），回到本壘時用你選的動作（沒選＝維持原本隨機）。選單右上角 × 可關閉並記住（localStorage cpbl2027.hrpick=0）。
      ‧ 包住 03 的 hrBaseFx：每踩一壘多一點火花與歡呼。
   ③ 全壘打回放：每幀錄全場野手／跑者／打者／捕手／主審姿勢＋球（環狀緩衝約 9.5 秒）。球飛完（出牆→落進看台→停住）後約 0.6 秒存下這一段；整個全壘打流程結束、進下一球之前，凍結比賽只播「單一追焦鏡頭」：從打者擊球開始、鏡頭一路追著球，飛過全壘打牆、落進看台為止（擊球、過牆、落地三個瞬間放慢），可「跳過」或 Space／Enter／Esc／點畫面；右下可開關（localStorage cpbl2027.hrrep=0）。
   ④ 區網對戰（vsOn）、快轉（window.__ff）全部停用；13q 三振回放／13v 美技回放播放中不重疊。
   依賴：11 的 hrTrotStart／flowOnPlayEnd，03 的 CAMC／fwLaunch／fwSpawn／fwFountain／HRC／makeChibi／teamStyle／faceRig／setBall／ballMesh／wallRadius／crowdCheer／flashScreen／toast，04 的 G／E／after，05 的 PL，11 的 flowOnPlayEnd，13q 的 KFX（選用）。載入位置：13v 之後、14 之前。 */
const HRX = (function () {
  const NODES = ['body', 'head', 'armL', 'armR', 'legL', 'legR', 'glove'], STR = 4 + NODES.length * 7 + 6, NF = 600, KEEP = 9.5, MAXR = 16, TAU = Math.PI * 2;
  const ring = []; let head = 0, cnt = 0, ct = 0, lastReal = performance.now(), cur = null, job = null, trackPL = null, plT = 0, choice = null, pickEl = null, orb = null;
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a);
  const live = () => { try { return typeof G !== 'undefined' && G && G.mode === 'play' && !G.over; } catch (e) { return false; } };
  const vsx = () => { try { return !!vsOn(); } catch (e) { return false; } };
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const repOn = () => ls('cpbl2027.hrrep', '1') !== '0';
  const busy = () => { try { return (typeof KFX !== 'undefined' && KFX.active) || (typeof GREP !== 'undefined' && GREP.active); } catch (e) { return false; } };
  const fxOK = () => live() && !window.__ff && !vsx();

  /* ---------- 錄影（姿勢封裝與 13q／13v 相同） ---------- */
  const _tmpR = [], _seen = new Set();      // 重複使用的暫存（每幀錄影不配置新陣列，避免手機垃圾回收造成頓挫）
  function rigsNow() {
    const out = _tmpR; out.length = 0; _seen.clear(); const add = o => { const r = o && o.rig; if (r && r.root && !_seen.has(r) && out.length < MAXR) { _seen.add(r); out.push(r); } };
    try { add(E.bat); add(E.ump); for (const k in E.F) add(E.F[k]); const rs = E.runners || []; for (let i = 0; i < rs.length; i++) add(rs[i]); } catch (e) { }
    return out;
  }
  const sameRigs = (a, b) => { if (!a || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
  function pack(rig, a, o) {
    const p = rig.root.position; a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = rig.root.rotation.y; let k = o + 4;
    for (const n of NODES) { const g = rig[n]; if (g) { a[k] = g.position.x; a[k + 1] = g.position.y; a[k + 2] = g.position.z; a[k + 3] = g.rotation.x; a[k + 4] = g.rotation.y; a[k + 5] = g.rotation.z; a[k + 6] = g.scale.y; } k += 7; }
    const bt = rig.bat; if (bt) { a[k] = bt.position.x; a[k + 1] = bt.position.y; a[k + 2] = bt.position.z; a[k + 3] = bt.rotation.y; a[k + 4] = rig.batTilt ? rig.batTilt.rotation.z : 0; a[k + 5] = bt.visible ? 1 : 0; } else a[k + 5] = 0;
    a[o + STR - 1] = rig.root.visible ? 1 : 0;
  }
  function applyRig(rig, da, oa, db, ob, u) {
    const L = j => { const x = da[oa + j]; if (!db) return x; const y = db[ob + j]; if (j === 3) { let d = y - x; d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI; return x + d * u; } return x + (y - x) * u; };
    rig.root.position.set(L(0), L(1), L(2)); rig.root.rotation.y = L(3); let k = 4;
    for (const n of NODES) { const g = rig[n]; if (g) { g.position.set(L(k), L(k + 1), L(k + 2)); g.rotation.x = L(k + 3); g.rotation.y = L(k + 4); g.rotation.z = L(k + 5); g.scale.y = L(k + 6); } k += 7; }
    const bt = rig.bat; if (bt) { bt.position.set(L(k), L(k + 1), L(k + 2)); bt.rotation.y = L(k + 3); if (rig.batTilt) rig.batTilt.rotation.z = L(k + 4); bt.visible = da[oa + k + 5] > .5; }
    rig.root.visible = da[oa + STR - 1] > .5;
  }
  function sample() {
    const now = performance.now(), dt = Math.min(.05, (now - lastReal) / 1000); lastReal = now;
    if (!live() || G.freeze || window.__ff || document.hidden || cur || vsx()) return;
    ct += dt;
    if (PL !== trackPL) { trackPL = PL; plT = ct; if (job && PL && job.pl !== PL) job = null; }      // 記下「這一球」開始（擊球）的時間
    const rigs = rigsNow(); if (!rigs.length) return;
    const fr = ring[head] || (ring[head] = { t: 0, b: [0, 0, 0], bv: false, rigs: [], data: new Float32Array(MAXR * STR) }), bp = ballMesh.position;
    const pf = ring[(head - 1 + NF) % NF]; fr.t = ct; fr.bv = !!ballMesh.visible; fr.b[0] = bp.x; fr.b[1] = bp.y; fr.b[2] = bp.z; fr.rigs = (pf && pf !== fr && sameRigs(pf.rigs, rigs)) ? pf.rigs : rigs.slice();
    for (let i = 0; i < rigs.length; i++) pack(rigs[i], fr.data, i * STR);
    head = (head + 1) % NF; cnt = Math.min(NF, cnt + 1);
    if (job && !job.F && ct >= job.t0 + (job.stop != null ? job.stop + .6 : (job.over ? job.over.t : 5.5) + 1.0)) job.F = snap();      // 球飛出牆外約 1 秒：把整段擊球畫面存下來（跑壘慶祝要很久，不能等到最後才存）
  }
  function snap() {
    const out = []; if (!cnt) return out; const now = ring[(head - 1 + NF) % NF].t;
    for (let i = cnt - 1; i >= 0; i--) { const fr = ring[(head - 1 - (cnt - 1 - i) + NF * 2) % NF]; if (now - fr.t > KEEP) break; out.push({ t: fr.t, b: fr.b.slice(), bv: fr.bv, rigs: fr.rigs.slice(), data: fr.data.slice(0, fr.rigs.length * STR) }); }
    return out.reverse();
  }
  function locate(F, tt) {
    const n = F.length; if (tt <= F[0].t) return [0, 0, 0]; if (tt >= F[n - 1].t) return [n - 1, n - 1, 0];
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (F[mid].t <= tt) lo = mid; else hi = mid; }
    return [lo, hi, (tt - F[lo].t) / Math.max(1e-6, F[hi].t - F[lo].t)];
  }
  function applyAt(F, tt) {
    const [i, j, u] = locate(F, tt), A = F[i], B = F[j];
    A.rigs.forEach((rig, ia) => { const ib = i === j ? -1 : B.rigs.indexOf(rig); applyRig(rig, A.data, ia * STR, ib >= 0 ? B.data : null, ib * STR, u); });
    const bb = i === j ? A.b : [A.b[0] + (B.b[0] - A.b[0]) * u, A.b[1] + (B.b[1] - A.b[1]) * u, A.b[2] + (B.b[2] - A.b[2]) * u];
    setBall({ x: bb[0], y: bb[1], z: bb[2] }, A.bv && (i === j || B.bv)); return bb;
  }

  /* ================= ① 盛大慶祝 ================= */
  const KINDS = ['peony', 'ring', 'heart', 'star', 'willow', 'double'], COLS = ['#ffd34d', '#ff4d4d', '#4dd2ff', '#7dff7d', '#ff7de9', '#ffffff'];
  function bigShow(pl) {
    const n = pl.hrN || 1, d = (pl.dist || 90 * FIELD_K) / FIELD_K, big = n >= 3 || d >= 120;      // v1.5.0：d＝換算回原尺寸的距離（門檻不變）
    for (let i = -3; i <= 3; i++) { const dg = i * 13, a = dg * Math.PI / 180, r = wallRadius(dg) - 1.2; after(.2 + Math.abs(i) * .14, () => fwFountain(r * Math.sin(a), -r * Math.cos(a), 4.2 + n * .5)); }      // 牆邊一整排噴泉
    const waves = 2 + Math.min(3, n);
    for (let w = 0; w < waves; w++) for (let j = 0; j < 5; j++) after(.8 + w * 1.9 + j * .13, () => fwLaunch(rnd(-52, 52), rnd(-95, -30), rnd(26, 52), KINDS[(w + j) % KINDS.length], COLS[(w * 2 + j) % COLS.length], '#ffd34d', rnd(1.05, 1.65), rnd(.8, 1)));      // 多波大型煙火
    const fin = 4.2 + waves * .5; for (let j = 0; j < 8; j++) after(fin + j * .1, () => fwLaunch(-60 + j * 17, rnd(-92, -60), rnd(34, 54), KINDS[j % KINDS.length], COLS[j % COLS.length], '#ffd34d', 1.5, .75));      // 結尾齊發
    const N = 150 + n * 55; for (let i = 0; i < N; i++) after(rnd(.2, 3.4), () => fwSpawn(rnd(-42, 42), rnd(26, 36), rnd(-72, 14), rnd(-1.5, 1.5), rnd(-3, -1), rnd(-1.5, 1.5), i % 2 ? '#ffd34d' : COLS[i % COLS.length], rnd(3, 4.6), rnd(.5, .85), 2.2, 1.3));      // 全場金色彩帶雨
    crowdCheer(2.6); try { flowSfx('cheer', 2.8); } catch (e) { }
    if (n >= 4) toast('滿貫全壘打！！', '#fff27a', '#c2185b'); else if (n === 3) toast('三分砲！', '#fff27a', '#d84315'); else if (d >= 125) toast(Math.round(d * FIELD_K) + ' 公尺超級巨砲！', '#fff', '#6a1b9a');
    if (big) { after(1.2, () => { try { CAMC.shake = Math.max(CAMC.shake || 0, .4); flashScreen(.4); } catch (e) { } }); after(2.6, () => crowdCheer(2.4)); }
    if (d >= 100 && Math.random() < .55) after(.15, batFlip);      // 甩棒
  }
  function batFlip() {
    try { if (typeof KFX === 'undefined' || !fxOK()) return; const b = E.runners.find(r => r.bat) || E.bat, rig = b && b.rig; if (rig && rig.bat && rig.bat.visible) KFX.toss(rig, 'drop'); } catch (e) { }
  }

  /* ================= ② 球員互動 ================= */
  const CEL = ['cel1', 'cel7', 'cel2', 'cel5', 'cel4', 'cel3'];
  const PICKS = [['cel1', '🙌 跳躍歡呼'], ['cel2', '🌀 指天旋轉'], ['cel3', '🙇 謝幕鞠躬'], ['cel4', '✈️ 展翅'], ['cel5', '🕺 舞步'], ['cel7', '🦘 高高跳起']];
  function extraCrew() {
    if (!fxOK() || !HRC.list.length) return;
    const st = teamStyle(G.half), sx = Math.sign(HRC.list[0].x) || 1, spots = [[-4.2, 1.4], [4.2, 1.4], [-3.2, 3.9], [3.2, 3.9]];
    for (let i = 0; i < spots.length; i++) {
      const rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, scale: .95 }); scene.add(rig.root);
      const x0 = sx * (12 + i * 1.1), z0 = 5.2 + i * .5; rig.root.position.set(x0, 0, z0); rig.run = 1.6;
      HRC.list.push({ rig, x: x0, z: z0, tx: spots[i][0], tz: spots[i][1], st: 'run', d: .6 + i * .22 });
    }
  }
  let hx = 0, hz = 0, arrived = 0, burstDone = false;
  function rush(b) {
    const p = b && b.rig ? b.rig.root.position : { x: 0, z: 0 }; hx = p.x; hz = p.z; arrived = 0; burstDone = false;
    const L = HRC.list, N = L.length; if (!N) return; const a0 = Math.random() * TAU;
    L.forEach((c, i) => { const a = a0 + i / N * TAU; c.st = 'x'; c.tx = hx + Math.cos(a) * 1.6; c.tz = hz + Math.sin(a) * 1.6; c.dl = i * .09; c.arr = false; c.kind = CEL[i % CEL.length]; });
    HRC.end = 9.8;      // 多留一會兒，讓大家圍著慶祝
  }
  function crewTick(dt) {
    const L = HRC.list; if (!L.length) return;
    for (const c of L) {
      if (c.st !== 'x') continue; if (c.dl > 0) { c.dl -= dt; continue; }
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
      if (d < .2) {
        if (!c.arr) { c.arr = true; c.rig.run = 0; c.rig.anim = { name: c.kind, t: 0, dur: 2.2 + Math.random() * .8, opt: {} }; arrived++; if (!burstDone && arrived >= Math.ceil(L.length * .6)) { burstDone = true; centerBurst(); } }
        try { faceRig(c.rig, hx, hz); } catch (e) { }
      } else { if (c.rig.anim && c.rig.anim.name && /^cel|^cheer/.test(c.rig.anim.name)) c.rig.anim = null; const v = Math.min(d, 6.8 * dt); c.x += dx / d * v; c.z += dz / d * v; c.rig.run = 1.8; try { faceRig(c.rig, c.tx, c.tz); } catch (e) { } }
    }
  }
  function centerBurst() {      // 大家圍到打者身邊：中央爆出一波金色火花與煙火
    try {
      fwFountain(hx, hz, 1.8);
      for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, sp = rnd(3, 7); fwSpawn(hx, .6, hz, Math.cos(a) * sp, rnd(5, 11), Math.sin(a) * sp, i % 3 ? '#ffd34d' : '#ffffff', rnd(.9, 1.5), .9, 9, 1.3); }
      for (let j = 0; j < 4; j++) after(j * .16, () => fwLaunch(hx + rnd(-6, 6), hz - rnd(2, 14), rnd(16, 26), KINDS[(j + 2) % KINDS.length], COLS[(j * 2) % COLS.length], '#ffd34d', .9, .6));
      CAMC.shake = Math.max(CAMC.shake || 0, .22); flashScreen(.35); crowdCheer(2.4);
    } catch (e) { }
  }
  /* 打者回到本壘：環繞特寫鏡頭 */
  function orbitStart() {
    if (!fxOK()) return; const cs = CAMC;
    let a0 = 0; try { a0 = Math.atan2(camera.position.x - hx, camera.position.z - hz); } catch (e) { }
    orb = { t: 0, dur: 3.6, a0, mode0: cs.mode, k0: cs.k, r0: clampN(Math.hypot(camera.position.x - hx, camera.position.z - hz), 9, 30) };
  }
  function orbitTick(dt) {
    if (!orb) return;
    if (!fxOK() || (CAMC.mode !== 'rcam' && orb.t > 0 && orb.set)) { orb = null; return; }      // 比賽流程已經換鏡頭了：不去搶
    orb.t += dt; const u = clampN(orb.t / orb.dur, 0, 1), e = u * u * (3 - 2 * u), a = orb.a0 + e * 2.1, r = mix(orb.r0, 6.2, clampN(u * 2.2, 0, 1)), y = mix(14, 2.5, clampN(u * 2, 0, 1)) + Math.sin(u * Math.PI) * .6;
    const cs = CAMC; cs.mode = 'rcam'; orb.set = true; cs.tpos.set(hx + Math.sin(a) * r, y, hz + Math.cos(a) * r); cs.tlook.set(hx, 1.35, hz); cs.tfov = 44 * (typeof VP !== 'undefined' && VP.fk || 1); cs.k = 3.2; cs.kl = 0; try { G._camBad = 0; } catch (e) { }
    if (u >= 1) { cs.mode = orb.mode0 || 'hrtrot'; cs.k = orb.k0 || 2.4; orb = null; }
  }
  /* 慶祝動作選單（玩家自己的球隊轟出全壘打時） */
  function humanBatting() { try { return G.human >= 0 && G.human === G.half && (!G.role || (curBatter() && curBatter().isMe)); } catch (e) { return false; } }
  function pickShow(pl) {
    pickHide(); choice = null; if (!fxOK() || ls('cpbl2027.hrpick', '0') !== '1' || !humanBatting()) return;
    if (!document.getElementById('hrxCss')) { const s = document.createElement('style'); s.id = 'hrxCss'; s.textContent = `#hrxPick{position:fixed;left:50%;bottom:calc(22% + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;background:rgba(10,16,40,.78);border:1px solid rgba(255,225,120,.7);border-radius:14px;padding:8px 12px 10px;color:#fff;font-family:'Noto Sans TC',sans-serif;text-align:center;backdrop-filter:blur(4px);box-shadow:0 0 18px rgba(255,200,60,.45);max-width:94vw}
#hrxPick .t{font-weight:900;font-size:13px;color:#ffe08a;margin-bottom:6px;display:flex;justify-content:space-between;gap:12px}#hrxPick .t span{opacity:.75;cursor:pointer;font-weight:700}
#hrxPick .b{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}#hrxPick button{cursor:pointer;border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.12);color:#fff;border-radius:999px;padding:.4em .9em;font-size:13px;font-weight:700}#hrxPick button.on{background:#ffd34d;color:#222;border-color:#fff}`; document.head.appendChild(s); }
    const el = document.createElement('div'); el.id = 'hrxPick'; el.innerHTML = `<div class="t">🎉 選擇回本壘的慶祝動作<span class="x">✕ 不再顯示</span></div><div class="b">${PICKS.map(p => `<button data-c="${p[0]}">${p[1]}</button>`).join('')}</div>`;
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
    el.querySelectorAll('button').forEach(b => b.onclick = () => { choice = b.dataset.c; el.querySelectorAll('button').forEach(o => o.classList.toggle('on', o === b)); });
    el.querySelector('.x').onclick = () => { lsSet('cpbl2027.hrpick', '0'); choice = null; pickHide(); };
    document.body.appendChild(el); pickEl = el; pickEl._pl = pl;
  }
  function pickHide() { if (pickEl) { try { pickEl.remove(); } catch (e) { } pickEl = null; } }
  setInterval(() => { try { if (pickEl && (!PL || PL !== pickEl._pl || G.mode !== 'play')) pickHide(); } catch (e) { } }, 500);

  /* ---------- 包住原有函式 ---------- */
  /* 一般全壘打的慶祝寫在 11 的 flowOnContact 裡、ABS 判決的才走 06 的 hrCelebrate；兩條路都會呼叫 11 的 hrTrotStart(pl)，所以包這一個才兩邊都有 */
  try { const _c = hrTrotStart; hrTrotStart = function (pl) { const r = _c.apply(this, arguments); try { if (PL === pl && pl.plan && !pl.plan.grd && fxOK()) { arm(pl); bigShow(pl); pickShow(pl); } } catch (e) { console.error(e); } return r; }; } catch (e) { console.warn('HRX：無法包住 hrTrotStart', e); }
  try { const _c = hrCrewSpawn; hrCrewSpawn = function () { const r = _c.apply(this, arguments); try { extraCrew(); } catch (e) { console.error(e); } return r; }; } catch (e) { console.warn('HRX：無法包住 hrCrewSpawn', e); }
  try {
    const _c = hrHomeFx; hrHomeFx = function () {
      const r = _c.apply(this, arguments);
      try {
        if (!fxOK()) return r;
        const b = E.runners.find(q => q.bat && q.state === 'home') || E.runners.find(q => q.state === 'home');
        if (choice && b && b.rig) { b.rig.anim = { name: choice, t: 0, dur: 2.8, opt: {} }; b.fadeT = -(2.8 + 1.6); }      // 玩家選的慶祝動作
        pickHide(); rush(b); orbitStart();
      } catch (e) { console.error(e); } return r;
    };
  } catch (e) { console.warn('HRX：無法包住 hrHomeFx', e); }
  try { const _c = hrBaseFx; hrBaseFx = function (bs) { const r = _c.apply(this, arguments); try { if (fxOK()) { crowdCheer(1.2); const p = baseSpot(bs); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; fwSpawn(p.x, .4, p.z, Math.cos(a) * 3, rnd(6, 10), Math.sin(a) * 3, i % 2 ? '#fff2a0' : '#ff9d2f', rnd(.8, 1.3), .8, 9, 1.3); } } } catch (e) { } return r; }; } catch (e) { console.warn('HRX：無法包住 hrBaseFx', e); }

  /* ================= ③ 全壘打回放 ================= */
  function arm(pl) {
    const ov = pl.sim && pl.sim.over; let side = 1; try { side = (E.bat && E.bat.side != null) ? E.bat.side : (curBatter().side || 1); } catch (e) { }
    const tl = pl.sim && pl.sim.tail; job = { pl, t0: trackPL === pl ? plT : ct - 3, over: ov ? { x: ov.x, z: ov.z, t: ov.t } : null, land: tl ? tl.tLand : null, stop: tl ? tl.tStop : null, dist: pl.dist || 0, n: pl.hrN || 1, ang: pl.res && pl.res.ang, side, name: '', F: null, resume: null };
    try { job.name = curBatter().name || ''; } catch (e) { }
  }
  const CSS = `#hrCam{position:fixed;inset:0;z-index:9500;color:#fff;font-family:'Noto Sans TC',sans-serif;touch-action:manipulation}
#hrCam .kc-bar{position:absolute;left:0;right:0;background:#000;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 3vw;box-sizing:border-box}
#hrCam .kc-top{top:0;height:11%;background:linear-gradient(#000 70%,rgba(0,0,0,0))}#hrCam .kc-bot{bottom:0;height:14%;background:linear-gradient(rgba(0,0,0,0),#000 35%)}
#hrCam .kc-t{font-weight:900;font-size:clamp(14px,2.6vw,24px);letter-spacing:.06em;text-shadow:0 0 8px #3c9}#hrCam .kc-t i{display:inline-block;width:.7em;height:.7em;border-radius:50%;background:#4f8;margin-right:.4em;animation:hxB 1s infinite}
@keyframes hxB{50%{opacity:.25}}
#hrCam .kc-cam{font-size:clamp(12px,2vw,18px);color:#ffe08a;font-weight:700}#hrCam .kc-info{font-size:clamp(11px,1.8vw,16px);opacity:.92}
#hrCam button{cursor:pointer;border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.12);color:#fff;border-radius:999px;padding:.35em 1em;font-size:clamp(12px,1.8vw,16px);font-weight:700;margin-left:6px}
#hrCam .kc-fl{position:absolute;left:50%;top:64%;transform:translate(-50%,0);text-align:center;opacity:0;white-space:nowrap;pointer-events:none}
#hrCam .kc-fl.on{animation:hxF 1.7s ease-out forwards}#hrCam .kc-fl b{display:block;font-size:clamp(24px,5.4vw,50px);font-weight:900;text-shadow:0 2px 10px #000,0 0 18px #4f8}#hrCam .kc-fl small{font-size:clamp(12px,2.2vw,20px);color:#ffe08a;text-shadow:0 1px 6px #000}
@keyframes hxF{0%{opacity:0;transform:translate(-50%,10px) scale(.8)}12%{opacity:1;transform:translate(-50%,0) scale(1.1)}25%{transform:translate(-50%,0) scale(1)}85%{opacity:1}100%{opacity:0}}
body.hrcam #hud,body.hrcam #pinfo,body.hrcam #sb,body.hrcam #topbar,body.hrcam #caption,body.hrcam #leftCol,body.hrcam #pitchPanel,body.hrcam #acts,body.hrcam #absPanel,body.hrcam #touchBtns,body.hrcam #throwPanel,body.hrcam #fmLayer,body.hrcam #fmAssist,body.hrcam #hrxPick{visibility:hidden!important}`;
  function css() { if (document.getElementById('hrCss')) return; const s = document.createElement('style'); s.id = 'hrCss'; s.textContent = CSS; document.head.appendChild(s); }
  const keyH = e => { if (!cur) return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); if (e.type === 'keydown') skip(); } };
  // 單一追焦鏡頭：從打者擊球前一點點開始，一路追著球飛過全壘打牆、落進看台（a／b＝播放區間，Tend＝球停住後 0.5 秒）
  const PASSES = [{ kind: 'chase', name: '追焦鏡頭　擊球 → 出牆 → 落地', a: c => c.tc - .45, b: c => c.Tend, h0: .05 }];
  function start(j) {
    if (cur || !fxOK() || G.freeze || busy()) return false;
    const F = j.F; if (!F || F.length < 20) return false; const Tn = F[F.length - 1].t, tc = Math.max(F[0].t + .3, j.t0);
    let Tov = j.over ? j.t0 + j.over.t : null; if (Tov == null || Tov > Tn - .2) { let ie = -1; for (let i = F.length - 1; i >= 0; i--) if (F[i].bv) { ie = i; break; } Tov = ie >= 0 ? F[ie].t : tc + 3; }
    if (Tov - tc < .8) return false;
    const Tl = j.land != null ? Math.min(Tn, j.t0 + j.land) : Tov + 1, Tend = Math.min(Tn, (j.stop != null ? j.t0 + j.stop : Tl) + .5);
    const cs = typeof CAMC !== 'undefined' ? CAMC : null; if (!cs) return false;
    const cp = []; rigsNow().slice().forEach(r => { const a = new Float32Array(STR); pack(r, a, 0); cp.push([r, a]); });
    const saved = { mode: cs.mode, pos: cs.pos.clone(), look: cs.look.clone(), fov: cs.fov, tpos: cs.tpos.clone(), tlook: cs.tlook.clone(), tfov: cs.tfov, k: cs.k, kl: cs.kl, ball: { x: ballMesh.position.x, y: ballMesh.position.y, z: ballMesh.position.z, v: !!ballMesh.visible } };
    orb = null; css(); G.freeze = true; pickHide();
    let ox = 0, oz = 0; if (j.over) { ox = j.over.x; oz = j.over.z; } else { const bb = applyAt(F, Tov); ox = bb[0]; oz = bb[2]; }
    const R = Math.hypot(ox, oz) || 90, ux = ox / R, uz = oz / R; let sx = -uz, sz = ux; if (Math.hypot(ox * .8 + sx * 18, oz * .8 + sz * 18) > Math.hypot(ox * .8 - sx * 18, oz * .8 - sz * 18)) { sx = -sx; sz = -sz; }      // 側面機位放在球場內側
    const ui = document.createElement('div'); ui.id = 'hrCam';
    ui.innerHTML = `<div class="kc-bar kc-top"><span class="kc-t"><i></i>全壘打回放 REPLAY</span><span class="kc-cam"></span></div><div class="kc-fl"></div><div class="kc-bar kc-bot"><span class="kc-info"></span><span><button class="kc-tg"></button><button class="kc-skip">跳過 ⏭</button></span></div>`;
    document.body.appendChild(ui); document.body.classList.add('hrcam');
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(ev => ui.addEventListener(ev, e => { e.stopPropagation(); }));
    ui.addEventListener('click', () => skip());
    ui.querySelector('.kc-skip').onclick = e => { e.stopPropagation(); skip(); };
    const tg = ui.querySelector('.kc-tg'), tgT = () => { tg.textContent = repOn() ? '回放：開' : '回放：關'; }; tgT(); tg.onclick = e => { e.stopPropagation(); lsSet('cpbl2027.hrrep', repOn() ? '0' : '1'); tgT(); };
    ui.querySelector('.kc-info').textContent = `${j.name || ''}　${j.dist ? Math.round(j.dist) + ' 公尺 ' : ''}${j.n >= 4 ? '滿貫' : j.n === 3 ? '三分' : j.n === 2 ? '兩分' : ''}全壘打${j.ang != null ? '　仰角 ' + Math.round(j.ang) + '°' : ''}`;
    cur = { F, tc, Tov, Tl, Tend, Tn, t0: 0, tEnd: 0, tt: 0, pi: 0, hold: .05, stage: 'pass', vt: 0, saved, cp, ui, j, ox, oz, sx, sz, sd: j.side > 0 ? -1 : 1, last: performance.now(), fired: false, sub: null };
    document.addEventListener('keydown', keyH, true); document.addEventListener('keyup', keyH, true);
    newPass();
    const me = cur; me.sub = { cam: dt => { if (cur === me) tick(dt); }, pose: () => { if (cur === me) { try { applyAt(me.F, me.stage === 'pass' ? me.tt : me.tEnd); } catch (e) { } } }, fail: () => { if (cur === me) stop(false); } };
    try { if (typeof RSYNC === 'undefined' || !RSYNC.add(me.sub)) { me.sub = null; requestAnimationFrame(loop); } } catch (e) { me.sub = null; requestAnimationFrame(loop); }
    return true;
  }
  function newPass() { const P = PASSES[cur.pi]; cur.t0 = Math.max(cur.F[0].t, P.a(cur)); cur.tEnd = Math.min(cur.Tn, Math.max(P.b(cur), cur.t0 + .3)); cur.tt = cur.t0; cur.hold = P.h0; cur.fired = false; try { cur.ui.querySelector('.kc-fl').classList.remove('on'); } catch (e) { } cur.ui.querySelector('.kc-cam').textContent = P.name; cam(P.kind, true, cur.tt, applyAt(cur.F, cur.tt)); }
  function cam(kind, snapNow, tt, bb) {
    const cs = CAMC, c = cur, prog = clampN((tt - c.t0) / Math.max(.1, c.tEnd - c.t0), 0, 1); let pos, look, fov;
    if (kind === 'chase') {      // 追焦：鏡頭沿球飛行的方向跟在球後上方（略偏一側，有透視），最多停在離牆 20 公尺處，球繼續飛進看台
      const u = clampN((tt - c.tc) / 1.0, 0, 1), r = Math.max(1, Math.hypot(bb[0], bb[2])), ux = bb[0] / r, uz = bb[2] / r, wr = wallRadius(Math.atan2(bb[0], -bb[2]) * 180 / Math.PI);
      const back = (10 + clampN(r * .12, 0, 11)) * (.6 + .4 * u), rc = Math.min(r - back, wr - 20), beyond = clampN((r - wr + 8) / 22, 0, 1), side = (1 - u * .35) * 5 * c.sd;
      pos = [ux * rc - uz * side, 3.4 + clampN(bb[1] * .3, 0, 10) + (1 - u) * 1.1, uz * rc + ux * side];
      look = [bb[0] + ux * 5 * (1 - beyond), Math.max(1.4, bb[1] + .8), bb[2] + uz * 5 * (1 - beyond)];
      const d = Math.hypot(bb[0] - pos[0], bb[1] - pos[1], bb[2] - pos[2]); fov = clampN(2 * Math.atan(15 / Math.max(10, d)) * 57.3, 24, 52);
    }
    cs.mode = 'rcam'; cs.shake = 0; cs.tpos.set(pos[0], pos[1], pos[2]); cs.tlook.set(look[0], look[1], look[2]); cs.tfov = fov * (typeof VP !== 'undefined' && VP.fk || 1); cs.k = kind === 'chase' ? 7 : 10; cs.kl = 0;
    if (snapNow) { cs.pos.copy(cs.tpos); cs.look.copy(cs.tlook); cs.fov = cs.tfov; }
  }
  function loop() { if (!cur) return; requestAnimationFrame(loop); const now = performance.now(), dt = Math.min(.05, (now - cur.last) / 1000); cur.last = now; try { tick(dt); } catch (e) { console.error(e); stop(false); } }      // 備援：RSYNC 掛不上時才用
  const ss = x => { x = clampN(x, 0, 1); return x * x * (3 - 2 * x); };
  function tick(dt) {
    dt = Math.min(.05, Math.max(0, dt || 0));
    if (G.over || G.mode !== 'play') return stop(false);
    G._camBad = 0; const P = PASSES[cur.pi]; let bb;
    if (cur.stage === 'pass') {
      if (cur.hold > 0) cur.hold -= dt;
      else {
        const tt = cur.tt, wC = 1 - ss(Math.abs(tt - cur.tc) / .5), wO = 1 - ss(Math.abs(tt - cur.Tov) / .6), wL = 1 - ss(Math.abs(tt - cur.Tl) / .4);
        cur.tt += dt * (1.25 - Math.max(wC, wO, wL * .8) * .93);      // 擊球、過牆、落地三個瞬間平滑放慢（原本是瞬間切換速度，手機上看起來一頓一頓），其餘時間較快
        if (!cur.fired && cur.tt >= cur.Tov) { cur.fired = true; flash('💥 全壘打！', cur.j.dist ? Math.round(cur.j.dist) + ' 公尺' : ''); }
        if (cur.tt >= cur.tEnd) { cur.tt = cur.tEnd; cur.stage = 'verdict'; cur.vt = 0; verdict(); }
      }
      bb = applyAt(cur.F, cur.tt); cam(P.kind, false, cur.tt, bb);
    } else { cur.vt += dt; bb = applyAt(cur.F, cur.tEnd); cam(PASSES[0].kind, false, cur.tEnd, bb); if (cur.vt > .9) stop(true); }
  }
  function flash(t, s) { const f = cur.ui.querySelector('.kc-fl'); f.innerHTML = `<b>${t}</b><small>${s}</small>`; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  function verdict() { cur.ui.querySelector('.kc-cam').textContent = `${cur.j.name || ''}　${cur.j.dist ? Math.round(cur.j.dist) + ' 公尺' : ''}全壘打`; }
  function skip() { if (!cur) return; cur.vt = 99; cur.stage = 'verdict'; if (cur.tt < cur.tEnd) cur.tt = cur.tEnd; verdict(); }
  function stop(done) {
    const c = cur; if (!c) return; cur = null; const j = c.j; try { if (c.sub && typeof RSYNC !== 'undefined') RSYNC.del(c.sub); } catch (e) { }
    try { document.removeEventListener('keydown', keyH, true); document.removeEventListener('keyup', keyH, true); } catch (e) { }
    try { c.cp.forEach(([r, a]) => applyRig(r, a, 0, null, 0, 0)); const s = c.saved.ball; setBall({ x: s.x, y: s.y, z: s.z }, s.v); } catch (e) { }
    try { const s = c.saved, cs = CAMC; cs.mode = s.mode; cs.pos.copy(s.pos); cs.look.copy(s.look); cs.fov = s.fov; cs.tpos.copy(s.tpos); cs.tlook.copy(s.tlook); cs.tfov = s.tfov; cs.k = s.k; cs.kl = s.kl; } catch (e) { }
    try { c.ui.remove(); document.body.classList.remove('hrcam'); } catch (e) { }
    G.freeze = false; lastReal = performance.now();
    if (j && j.resume && !j._ran) { j._ran = true; try { j.resume(); } catch (e) { console.error(e); } }
  }
  function celebrating() {      // 本壘慶祝是否還在進行：隊友還在場上、環繞鏡頭、或打者還在（可見的）慶祝／跑壘
    try { if (HRC && HRC.list && HRC.list.length) return true; } catch (e) { }
    if (orb) return true;
    try { for (const r of E.runners || []) if (r && r.rig && r.rig.root.visible && (r.state === 'home' || r.state === 'run')) return true; } catch (e) { }
    return false;
  }
  /* 全壘打流程整個結束（跑完壘、慶祝完）、進下一球之前：暫停比賽播回放，播完再繼續 */
  try {
    const _flowEnd = flowOnPlayEnd;
    flowOnPlayEnd = function (pl) {
      const self = this, args = arguments, j = job;
      try {
        if (j && j.pl === pl) {
          job = null; if (!j.F && ct - j.t0 < KEEP - 1) j.F = snap();
          if (fxOK() && repOn() && !G.freeze && !G.over && j.F) {
            j.resume = () => _flowEnd.apply(self, args);
            /* 本壘慶祝（隊友圍住打者、環繞鏡頭、打者慶祝動作）還沒結束就先不播回放，等全部結束再播，不重疊；最多等 18 秒 */
            const t0 = performance.now(), go = () => {
              if (j._ran || cur) return;
              try {
                if (!live()) { j._ran = true; _flowEnd.apply(self, args); return; }
                if (performance.now() - t0 < 18000 && (celebrating() || G.freeze || busy() || (typeof uiHold === 'function' && uiHold()))) { setTimeout(go, 150); return; }
                if (!start(j) && !j._ran) { j._ran = true; _flowEnd.apply(self, args); }
              } catch (e) { console.error(e); if (!cur) G.freeze = false; if (!j._ran) { j._ran = true; _flowEnd.apply(self, args); } }
            };
            go(); return;
          }
        }
      } catch (e) { console.error(e); if (!cur) G.freeze = false; if (j && !j._ran) { j._ran = true; return _flowEnd.apply(self, args); } }
      return _flowEnd.apply(self, args);
    };
  } catch (e) { console.warn('HRX：無法包住 flowOnPlayEnd，全壘打回放停用', e); }

  let lastT = performance.now();
  (function rec() { requestAnimationFrame(rec); const n = performance.now(), dt = Math.min(.05, (n - lastT) / 1000); lastT = n; try { if (!cur) sample(); if (!G.freeze && !window.__ff) { crewTick(dt); orbitTick(dt); } } catch (e) { } })();
  return { start, stop, get active() { return !!cur; }, get choice() { return choice; } };
})();
;

/* >>>>>>>>>> FILE: 13x-steal-buttons.js >>>>>>>>>> */
'use strict';
/* 13x-steal-buttons.js ｜ 盜壘按鈕改到「每個壘包旁」（跟 13u 的牽制按鈕同一套做法）
   - 玩家進攻時，壘上每個有跑者的壘包旁邊各出現一顆「盜X壘」按鈕（把壘包的 3D 位置投影到螢幕上，跟著鏡頭走；壘包在畫面外就貼在螢幕邊緣並加箭頭）。
   - 點哪顆，那個壘包的跑者就立刻做準備動作（大步離壘）然後起跑盜壘。前方壘包有「還沒動」的跑者時＝雙盜壘（連續相鄰的跑者一起跑，按鈕改顯示「雙盜壘」／「全員盜壘」）。
   - 隨時都能按：投球前（pre）、投手出手動作中（windup，含抬腿之後）、球已經投出（flight，含打者揮棒的時機）。
       · 投手還沒抬腿前：呼叫 07 的 launchEarlySteal（準備動作約 0.42 秒，這時電腦投手仍有機會牽制）。
       · 抬腿之後／球已出手：投手已經不能傳壘，準備動作縮短（0.25／0.12 秒）後直接起跑；球投完時只要有人在跑，11 的 startBatteryPlay 會讓捕手傳球。
   - 區網對戰（v1.1.67 起）也啟用：按鈕只給「自己正在打擊」的那支手機看；按下後不直接動作，而是用 VS.tickAct 排進共同時鐘（動作 SGO／SBK／SAG，見 13p 的 VS.H），兩台在同一步執行同一個動作，所以功能與單機完全一樣（隨時盜壘、雙盜壘、退回、折返再盜、兩球之間預約）。
       執行端（VS.applying 期間）不看「是不是我的回合」，只看雙方共用的遊戲狀態，避免兩台判斷不同造成不同步；殘留旗標的清理也改在執行時做（不在每個畫面幀改遊戲狀態）。
   - 鍵盤 Q 在「投手已抬腿／球已投出」時改成直接起跑（見檔尾），其餘時間仍是舊的盜壘選擇面板。
   - 【退回】點了盜壘之後，同一顆按鈕立刻變成橘色「退回」：大步離壘準備中按退回＝取消盜壘；已經起跑按退回＝跑者煞車轉身、跑回原壘（轉身有短暫減速）。
       只要在球（捕手／野手傳球）到原壘前踩回原壘就安全、不會出局；來不及才被刺殺。回到壘包後按鈕自動變回「盜X壘」。
       跑者被夾在兩壘之間時，電腦守備會依情況把球傳向「要盜的壘包」或「原本的壘包」（見 07 的 stealPickoff／watchRetreat 與 05 的 holderThink／rundownTarget）。
   - 啟用時用 body.stOv 把舊的 #btnSteal 藏起來。
   依賴：04 的 G／E／vsOn／PL、09 的 canSteal 條件、07 的 launchEarlySteal／startSteal／coverSteal／stealWindowOpen、05 的 baseSpot、03 的 camera。 */
const STB = (function () {
  const CSS = `
.stb{position:fixed;z-index:45;display:none;min-width:58px;padding:7px 11px;border-radius:999px;border:2px solid rgba(255,255,255,.85);background:linear-gradient(#3fbf6a,#1f8a45);color:#fff;font:900 14px 'Noto Sans TC',sans-serif;letter-spacing:.04em;box-shadow:0 3px 10px rgba(0,0,0,.45);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transform:translate(-50%,-50%);white-space:nowrap}
.stb:active{transform:translate(-50%,-50%) scale(.92)}
body.stOv #btnSteal{display:none!important}
@media (max-width:700px){.stb{padding:6px 9px;font-size:13px;min-width:50px}}`;
  const els = []; let cssOK = false, last = '';
  function css() { if (cssOK) return; cssOK = true; const s = document.createElement('style'); s.id = 'stbCss'; s.textContent = CSS; document.head.appendChild(s); }
  let pend = null;      // 預約：兩球之間（判定／換打者／牽制後）按下，等下一球可以起跑時自動執行
  const vsMode = () => { try { return typeof vsOn === 'function' && vsOn(); } catch (e) { return false; } };
  const applying = () => vsMode() && !!VS.applying;      // 連線：正在「共同時鐘」上執行動作（兩台都會跑到這裡）
  const own = () => { try { return applying() || (typeof mineBats === 'function' && !!mineBats() && G.human >= 0); } catch (e) { return false; } };      // 介面層看「是不是我在打擊」；執行層（兩台同步）不能看這個
  const idle = q => !!q && q.state === 'on' && !q.stepGo;      // 在壘包上、還沒準備盜壘的跑者（殘留的 earlyGo 旗標不算）
  function sweep() { try { for (const q of G.on) if (q && q.state === 'on' && q.earlyGo && !q.stepGo) q.earlyGo = false; } catch (e) { } }      // 安全上壘後殘留的盜壘旗標：清掉（連線時只在執行動作的那一步做，兩台才一致）
  function canShow() {      // 有跑者就顯示按鈕：包含兩球之間（result／pickoff），不再只有 pre／windup／flight 才出現
    try {
      if (typeof G === 'undefined' || !G || G.mode !== 'play' || G.over || (typeof PL !== 'undefined' && PL)) return false;
      if (typeof mineBats !== 'function' || !mineBats() || !(G.human >= 0) || G.intWalk || G.walking) return false;
      return ['pre', 'windup', 'flight', 'result', 'pickoff', 'abs'].includes(G.phase);
    } catch (e) { return false; }
  }
  function canSteal() {
    try {
      if (typeof G === 'undefined' || !G || G.mode !== 'play' || G.over || G.freeze || (typeof PL !== 'undefined' && PL)) return false;
      if (!own()) return false;
      if (G.intWalk || G.walking) return false;
      return G.phase === 'pre' || G.phase === 'windup' || G.phase === 'flight';
    } catch (e) { return false; }
  }
  /* ---- 退回（盜壘中途反悔）---- */
  function retOK() {      // 跑者可以退回的時機：我方進攻；沒有打擊球的守備（盜壘傳球／暴投的捕手傳球 OK），打出去的球仍由原本的「回壘」鈕處理
    try {
      if (typeof G === 'undefined' || !G || G.mode !== 'play' || G.over || G.freeze) return false;
      if (!own()) return false;
      if (typeof PL !== 'undefined' && PL && !(PL.kind === 'steal' || PL.kind === 'wp')) return false;
      return true;
    } catch (e) { return false; }
  }
  function backOf(i) {      // 原壘 i（0＝一壘…）上「正在準備盜壘／已經起跑盜壘」的跑者；沒有就回 null
    const q = G.on && G.on[i];
    if (q && q.state === 'on' && q.stepGo) return q;      // 只認「大步離壘準備中」；安全上壘後殘留的 earlyGo 不算
    return (E.runners || []).find(r => r.state === 'run' && r.stealer && r.dir > 0 && !r.bat && r.from === i + 1 && !r.trot && r.s < .93 && !(r.sliding && r.s > .85)) || null;
  }
  function retOf(i) {      // 已按退回、正在跑回原壘 i 的跑者（按鈕要立刻恢復成「盜X壘」）
    return (E.runners || []).find(r => r.state === 'run' && r.stealer && r.dir < 0 && !r.bat && r.from === i + 1 && !r.trot) || null;
  }
  function again(i) {      // 折返途中又想盜：跑者再轉身往前跑（一樣有轉身減速）
    if (!retOK()) return false;
    const r = retOf(i); if (!r) return false;
    r.dir = 1; r.goal = r.to; r.ret = false; r.stealRun = true; r.earlyGo = true; r.waiting = false; r.pre = 0; r.accT = -.12;
    try { const b = baseSpot(r.to); faceRig(r.rig, b.x, b.z); } catch (e) { }
    try { say('<em>' + r.pl.name + '</em>又轉身衝向下一壘！', 2200); toast('盜壘！', '#ffe9a0', '#c60'); } catch (e) { }
    if (typeof PL !== 'undefined' && PL) { PL.idleT = .28; PL.endHold = 0; }
    return true;
  }
  function retreat(i) {
    if (!retOK()) return false;
    const r = backOf(i); if (!r) return false;
    if (r.state === 'on') {      // 還在大步離壘的準備動作：取消盜壘，原地待命
      r.stepGo = false; r.earlyGo = false; r.decided = true; r.watchT = 0; r.waiting = false; pend = null;
      try { say('<em>' + r.pl.name + '</em>取消盜壘，退回壘包'); toast('取消盜壘', '#cfe', '#07a'); } catch (e) { }
      return true;
    }
    r.dir = -1; r.goal = r.from; r.isForce = false; r.ret = true; r.tag = false; r.stealRun = false; r.earlyGo = false; r.waiting = false;
    r.pre = 0; r.pushN = 0; r.pushUntil = 0; r.hnr = false; r.squeeze = false;
    r.accT = -.12;      // 煞車＋轉身：前 0.12 秒只用起步速度，之後再加速（急轉身比一路往前跑吃虧，球一樣有機會先到）
    r.retreatAt = G.rclk || 0;
    if (r.sliding) { r.sliding = false; r.rig.anim = null; }
    try { const b = baseSpot(r.from); faceRig(r.rig, b.x, b.z); } catch (e) { }
    try { say('<em>' + r.pl.name + '</em>發現不對，急忙折返回壘！', 2200); toast('退回！', '#fff', '#c9511a'); } catch (e) { }
    if (typeof PL !== 'undefined' && PL) { PL.idleT = .28; PL.endHold = 0; }      // 守備方立刻重新判斷（傳原壘／夾殺）
    try { if (typeof defenseReactRetreat === 'function') defenseReactRetreat(r); } catch (e) { }      // v1.1.104：原壘的野手馬上衝向壘包
    return true;
  }
  function chainOf(i) {      // 雙盜壘：前方壘包有「還沒動」的跑者時，連他一起跑（連續相鄰的壘包都算；前方已在準備／起跑的不重複帶）
    const c = [i];
    for (let j = i + 1; j <= 2; j++) { const q = G.on[j]; if (!idle(q)) break; c.push(j); }
    return c;
  }
  function arm(i, quiet) {      // 投手已抬腿／球已投出的單一跑者：不會被牽制，縮短準備動作後直接起跑
    const r = G.on[i]; if (!idle(r)) return false;
    r.stepGo = true; r.stepT = G.phase === 'flight' ? .12 : .25; r.earlyGo = true; r.decided = true; r.watchT = 0; r.waiting = false;
    after(r.stepT + .02, () => { if (G.mode === 'play' && !G.over && !(typeof PL !== 'undefined' && PL) && r.state === 'on' && r.stepGo && r.earlyGo && G.on[i] === r) { r.stepGo = false; startSteal([i], .05 + Math.random() * .05); } });      // 保險：07 的 updateStealWatch 沒接手時，由這裡起跑；已起跑（state≠on）、球已打進場內或這球已結束（stepGo 被清掉）就不動作
    return true;
  }
  function go(i) {
    if (!canSteal()) return false;
    sweep(); const r = G.on[i]; if (!idle(r)) return false;
    const ch = chainOf(i);
    if (typeof stealWindowOpen === 'function' && stealWindowOpen()) {      // 投手還沒抬腿：跟舊的盜壘鍵同一套（準備動作 0.42 秒，電腦投手可能牽制）
      const ok = !!launchEarlySteal(ch);
      if (ok && ch.length > 1) try { say('<em>' + (ch.length === 2 ? '雙盜壘' : '全員盜壘') + '！</em>前面的跑者一起跑'); } catch (e) { }
      return ok;
    }
    const done = ch.filter(k => arm(k)); if (!done.length) return false;
    G.stealReq = false; G.stealSel = null; G.stealSet = null;
    try { coverSteal(done.filter(k => k < 2)); } catch (e) { }
    const tag = done.length === 1 ? '盜壘' : done.length === 2 ? '雙盜壘' : '全員盜壘';
    try { say('<em>跑者起跑，' + tag + '！</em>'); toast(tag + '！', '#ffe9a0', '#c60'); } catch (e) { }
    return true;
  }
  /* 連線：動作不直接執行，排進共同時鐘（兩台同一步套用）；單機：直接執行 */
  const RAW = { SGO: i => go(i), SBK: i => retreat(i), SAG: i => again(i) };
  function act(k, i) {
    if (vsMode() && !VS.applying) { try { VS.tickAct(k, [i]); } catch (e) { console.error(e); } return true; }
    return RAW[k](i);
  }
  function mk(i) {
    const b = document.createElement('button'); b.className = 'stb'; b.type = 'button'; b.dataset.i = i;
    const fire = e => { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); try { if (b.dataset.mode === 'back') { if (retOK()) act('SBK', i); return; } if (b.dataset.mode === 'again') { if (retOK()) act('SAG', i); return; } if (canSteal()) act('SGO', i); else if (canShow()) { pend = i; try { toast('已預約盜壘：下一球投出前起跑', '#ffe9a0', '#c60'); } catch (e2) { } } } catch (err) { console.error(err); } };
    b.addEventListener('pointerdown', fire);
    ['mousedown', 'touchstart', 'click', 'touchend', 'pointerup'].forEach(ev => b.addEventListener(ev, e => { e.stopPropagation(); if (ev !== 'touchstart') e.preventDefault(); }));      // 不要讓點擊穿透到下面的「揮棒／瞄準」
    [['height', 'auto'], ['width', 'auto'], ['max-height', 'none'], ['max-width', 'none'], ['white-space', 'nowrap'], ['writing-mode', 'horizontal-tb'], ['line-height', '1.25']].forEach(kv => b.style.setProperty(kv[0], kv[1], 'important'));      // 尺寸直接寫在按鈕上：不論 CSS 檔有沒有更新到、有沒有別的樣式撞名，盜壘／退回鈕都維持同樣的小膠囊
    document.body.appendChild(b); els[i] = b; return b;
  }
  const _v = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  /* 壘包右側定位＋避讓：預設貼在壘包「右邊」；若會壓到其他操作按鈕（下方動作鍵／揮棒鈕／球種／推進回壘／傳球／記分板）或另一顆壘包按鈕，
     依序改試：壘包右上、右下、左側，都不行才縮到最不擋的位置。回傳 {x,y}＝按鈕中心的螢幕座標。 */
  const BLK = '#acts .abtn,#actMore,#btnAct,#btnPow,#btnBuntT,#pitchPanel .pbtn,#btnPush,#btnBack,#throwPanel,#koTop,#fmAssist';
  let _bk = null, _bt = 0;
  function blockers(self) {
    const now = performance.now(); if (!_bk || now - _bt > 30) {
      _bk = []; _bt = now;
      document.querySelectorAll(BLK).forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 2 && r.height > 2) { const s = getComputedStyle(e); if (s.display !== 'none' && s.visibility !== 'hidden') _bk.push(r); } });
    }
    const o = []; document.querySelectorAll('.stb,.pkb').forEach(e => { if (e !== self && e.style.display === 'block') o.push(e.getBoundingClientRect()); });
    return _bk.concat(o);
  }
  function spotFor(b, x, y, rc) {
    const w = b.offsetWidth || 70, h = b.offsetHeight || 32, g = 12, bl = blockers(b), pad = 5;
    const cl = (cx, cy) => [Math.max(rc.left + w / 2 + 4, Math.min(rc.right - w / 2 - 4, cx)), Math.max(rc.top + h / 2 + 50, Math.min(rc.bottom - h / 2 - 8, cy))];
    const cand = [[x + g + w / 2, y], [x + g + w / 2, y - h - 6], [x + g + w / 2, y + h + 6], [x - g - w / 2, y], [x + g + w / 2, y - 2 * h - 12], [x - g - w / 2, y - h - 6]];
    let best = null, bestOv = 1e9;
    for (const c of cand) {
      const [cx, cy] = cl(c[0], c[1]); let ov = 0;
      for (const r of bl) { const ix = Math.min(cx + w / 2 + pad, r.right) - Math.max(cx - w / 2 - pad, r.left), iy = Math.min(cy + h / 2 + pad, r.bottom) - Math.max(cy - h / 2 - pad, r.top); if (ix > 0 && iy > 0) ov += ix * iy; }
      if (ov === 0) return { x: cx, y: cy };
      if (ov < bestOv) { bestOv = ov; best = { x: cx, y: cy }; }
    }
    return best;
  }
  function place(i, mode) {
    const b = els[i] || mk(i), cv = document.getElementById('gl'); if (!cv || !_v) { b.style.display = 'none'; return; }
    const rc = cv.getBoundingClientRect(), sp = baseSpot(i + 1);
    _v.set(sp.x, .3, sp.z).project(camera);
    if (_v.z > 1) { b.style.display = 'none'; return; }      // 壘包在鏡頭後面
    let x = rc.left + (_v.x * .5 + .5) * rc.width, y = rc.top + (-_v.y * .5 + .5) * rc.height;
    b.style.display = 'block';
    const sp2 = spotFor(b, x, y, rc), clipped = x > rc.right - 8 || x < rc.left + 8 || y < rc.top + 40 || y > rc.bottom - 60;      // 壘包本身在畫面外才標箭頭
    b.style.left = sp2.x + 'px'; b.style.top = sp2.y + 'px';
    const back = !!(mode === 'back'), again0 = mode === 'again';
    const n = back || again0 ? 1 : chainOf(i).length, nm = back ? '退回' : n === 1 ? ['盜二壘', '盜三壘', '盜本壘'][i] : n === 2 ? '雙盜壘' : '全員盜壘', arrow = clipped ? (i === 0 ? ' ▶' : i === 2 ? '◀ ' : ' ▲') : '';
    const txt = (i === 2 && clipped ? arrow : '') + nm + (i !== 2 && clipped ? arrow : '');
    b.dataset.mode = back ? 'back' : again0 ? 'again' : 'steal'; b.classList.toggle('stbk', back);
    if (b.textContent !== txt) b.textContent = txt;
  }
  function tick() {
    requestAnimationFrame(tick);
    try {
      css(); const ok = canSteal(), vis = canShow(), rok = retOK();
      if (!vsMode()) sweep();      // 安全上壘後殘留的盜壘旗標：清掉，按鈕只會顯示「盜X壘」（連線時改在執行動作時清，見 go）
      if (pend != null) { const rr = G.on && G.on[pend]; if (!vis || !rr || rr.state !== 'on') pend = null; else if (ok) { const k = pend; pend = null; act('SGO', k); } }
      let key = '', any = false;
      for (let i = 0; i < 3; i++) {
        const r = vis && G.on && G.on[i], rt = !r && rok && retOf(i);
        if (rt) { any = true; place(i, 'again'); key += i + 'a'; continue; }
        const canGo = !!idle(r), canBack = !canGo && rok && !!backOf(i);      // 還沒動＝盜X壘；準備中／起跑中＝退回；回到壘包後自動變回盜X壘
        if (!canGo && !canBack) { if (els[i]) els[i].style.display = 'none'; continue; }
        any = true; place(i, canBack ? 'back' : 'steal'); key += i + (canBack ? 'b' : 's');
      }
      document.body.classList.toggle('stOv', vis || any);
      last = key;
    } catch (e) { }
  }
  /* 鍵盤 Q：投手還沒抬腿前沿用舊行為（開盜壘選擇面板）；抬腿後／球已投出時舊面板只會預約下一球，
     所以這裡直接讓跑者起跑——有勾選盜壘指示（stealIdxs）就跑那幾位，否則跑最前面的跑者。 */
  window.addEventListener('keydown', e => {
    try {
      if (e.key !== 'q' && e.key !== 'Q') return;
      if (/^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '')) return;
      if (typeof EV !== 'undefined' && EV && (EV.brawl || EV.abs)) return;
      if (retOK()) { const bk = [0, 1, 2].filter(i => backOf(i)); if (bk.length && !G.on.some(r => idle(r))) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) bk.forEach(i => act('SBK', i)); return; } }      // 跑者都已在盜壘途中：Q＝全部退回
      if (!canSteal() || (typeof stealWindowOpen === 'function' && stealWindowOpen())) return;      // 空窗期才攔截，其餘交還 13 的舊邏輯
      e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
      let ix = typeof stealIdxs === 'function' ? stealIdxs() : [];
      if (!ix.length) { const f = [2, 1, 0].find(i => G.on[i] && G.on[i].state === 'on'); ix = f == null ? [] : [f]; }
      ix.forEach(i => act('SGO', i));
    } catch (err) { console.error(err); }
  }, true);
  requestAnimationFrame(tick);
  return { canSteal, go, retreat, again, backOf, act, get shown() { return last; } };
})();
;

/* >>>>>>>>>> FILE: 13y-ball-beacon.js >>>>>>>>>> */
'use strict';
/* 13y-ball-beacon.js ｜ 球落地後的「找球提示」（v1.1.100 重做：質感簡潔版）
   球在場內落地滾動／停住、還沒被野手撿起（PL.state === 'loose'，或擊出的球已貼地滾動）時，球下方地面會出現：
   ① 一圈貼地的細緻白金色光環（輕微呼吸）② 一圈緩慢向外擴散、漸淡的細漣漪 ③ 光環上每隔約 2 秒「閃一下」（一顆小閃光短暫亮起即消失，位置每次不同），其餘時間完全靜止、不閃爍。
   一般混色（非加法發光）、有深度測試（會被牆／看台正常遮住，不再有穿牆的光暈或亂飄的星芒）；大小隨鏡頭距離微調，畫面上大小穩定。
   球被撿起（held）／傳出（thrown）／全壘打時淡出。只是畫面效果，不影響比賽邏輯（區網對戰兩邊各自顯示，不需同步）。
   關閉：localStorage cpbl2027.beacon=0。依賴：03 的 scene／ballMesh／camera，04 的 PL。 */
const BEACON = (function () {
  let on = true; try { on = localStorage.getItem('cpbl2027.beacon') !== '0'; } catch (e) { }
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof ballMesh === 'undefined') return { on: false };
  const mkTex = (w, fn) => { const c = document.createElement('canvas'); c.width = c.height = w; fn(c.getContext('2d'), w); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
  /* 主光環：實線細環＋極淡內填＋柔和外緣，銳利不暈 */
  const ringTex = mkTex(256, (g, w) => {
    const c = w / 2; const fill = g.createRadialGradient(c, c, 0, c, c, c * .74); fill.addColorStop(0, 'rgba(255,244,205,0)'); fill.addColorStop(1, 'rgba(255,244,205,.22)');
    g.fillStyle = fill; g.beginPath(); g.arc(c, c, c * .74, 0, Math.PI * 2); g.fill();
    g.shadowColor = 'rgba(255,226,120,.95)'; g.shadowBlur = 22; g.strokeStyle = 'rgba(255,250,225,1)'; g.lineWidth = 11; g.beginPath(); g.arc(c, c, c * .74, 0, Math.PI * 2); g.stroke();
    g.stroke(); g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2.4; g.beginPath(); g.arc(c, c, c * .74 - 9, 0, Math.PI * 2); g.stroke();
  });
  /* 漣漪：更細的單線環 */
  const rippleTex = mkTex(256, (g, w) => { const c = w / 2; g.strokeStyle = 'rgba(255,244,205,.95)'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * .8, 0, Math.PI * 2); g.stroke(); });
  const mkPlane = (tex, order) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); m.rotation.x = -Math.PI / 2; m.renderOrder = order; m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
  /* 小閃光：一個亮點＋細十字星芒，沿光環繞行 */
  const glintTex = mkTex(64, (g, w) => { const c = w / 2; const gr = g.createRadialGradient(c, c, 0, c, c, c); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,246,210,.7)'); gr.addColorStop(.5, 'rgba(255,240,190,.12)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 2; i++) { g.save(); g.translate(c, c); g.rotate(i * Math.PI / 2); g.beginPath(); g.moveTo(-c * .95, 0); g.quadraticCurveTo(0, -c * .05, c * .95, 0); g.quadraticCurveTo(0, c * .05, -c * .95, 0); g.fill(); g.restore(); } });
  const glints = [0].map(i => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); sp.renderOrder = 7; sp.visible = false; sp.frustumCulled = false; sp.userData = { a0: i * Math.PI, sp: .9 - i * .25, k: i ? .75 : 1 }; scene.add(sp); return sp; });
  const ring = mkPlane(ringTex, 6), ripple = mkPlane(rippleTex, 5), all = [ring, ripple].concat(glints);
  let fade = 0, t0 = 0, gt = 0;      // gt＝提示出現後經過的秒數（閃光用）
  function want() {
    try {
      if (!on || typeof PL === 'undefined' || !PL || PL.done || !ballMesh.visible || G.mode !== 'play') return false;
      if (PL.plan && PL.plan.kind === 'hr') return false;
      const y = ballMesh.position.y; if (PL.state === 'loose') return true;
      return PL.state === 'flight' && y < 1.2 && (PL.t || 0) > .45 && Math.hypot(ballMesh.position.x, ballMesh.position.z) > 6;      // 打出去的球已貼地滾動
    } catch (e) { return false; }
  }
  function tick(now) {
    requestAnimationFrame(tick);
    const w = want(), dt = Math.min(.1, (now - t0) / 1000 || .016); t0 = now;
    fade += ((w ? 1 : 0) - fade) * Math.min(1, dt * (w ? 6 : 10));
    if (fade < .02) { all.forEach(o => o.visible = false); gt = 0; return; }
    gt += dt;
    const p = ballMesh.position, d = camera.position.distanceTo(p), s = Math.max(1.7, Math.min(6.5, d * .05))      /* v1.5.15：場地放大 1.5 倍後光環在畫面上只剩約 14 px 的細線（看不到），放大約 2.2～2 倍並加粗加外發光 */, tt = now * .001;
    all.forEach(o => o.visible = true);
    const gy = .07 + Math.min(.0, p.y * 0);      // 貼地（球在空中時環仍在地面，指出球的地面位置）
    ring.position.set(p.x, gy, p.z); const br = 1 + .05 * Math.sin(tt * 2.6); ring.scale.set(s * 1.25 * br, s * 1.25 * br, 1); ring.material.opacity = fade * .85;
    const ph = (tt * .75) % 1; ripple.position.set(p.x, gy - .01, p.z); const rs = s * (1.25 + .9 * ph); ripple.scale.set(rs, rs, 1); ripple.material.opacity = fade * (1 - ph) * (1 - ph) * .55;
    const rw = s * 1.25 * br * .37;      // 光環在世界座標的半徑
    const FT = 2.0, FD = .4, c = gt - .3, k = c >= 0 ? c % FT : 99, idx = c >= 0 ? Math.floor(c / FT) : 0, env = k < FD ? Math.pow(Math.sin(Math.PI * k / FD), 2) : 0;      // 出現 .3 秒後第一次閃，之後每 2 秒閃 .4 秒；平時 env＝0（完全看不到）
    glints.forEach(sp => { const a = -.9 + idx * 2.4, rw2 = rw; sp.visible = env > .01; sp.position.set(p.x + Math.cos(a) * rw2, gy + .12, p.z + Math.sin(a) * rw2); sp.scale.setScalar(s * (.14 + .16 * env)); sp.material.opacity = fade * env * .95; });
  }
  requestAnimationFrame(tick);
  return { get on() { return on; }, set(v) { on = !!v; try { localStorage.setItem('cpbl2027.beacon', v ? '1' : '0'); } catch (e) { } } };
})();
;

/* >>>>>>>>>> FILE: 13z-runner-tracker.js >>>>>>>>>> */
'use strict';
/* 13z-runner-tracker.js ｜ 壘包計算版上的「跑者即時位置」
   球打出去後，左邊（甲子園版面的 #koDia，或一般版面的 #dia）壘包菱形上，每位跑者各有一個紅點，
   沿著壘間路線即時移動：站在壘上＝停在壘包上（有離壘就微微往前）、跑向下一壘＝從原壘拖出一條紅色進度線，點跟著跑，
   回壘（折返）時反方向移動；打者跑向一壘用橘色點。回到本壘得分、或被封殺／觸殺的跑者自動消失。
   區網對戰：對方撿球畫面拉近時，進攻方靠這個就能隨時知道每位跑者跑到哪裡（只讀取 E.runners，不影響比賽、不需要同步）。
   位置全部量測畫面上實際的壘包元素（不寫死座標），所以不同畫面比例／甲子園版型都對得上。
   關閉：localStorage cpbl2027.runhud=0。依賴：04 的 G／E、05 的跑者資料（r.from／r.to／r.s／r.dir／r.state／r.lead／r.bat）。 */
const RUNHUD = (function () {
  let enabled = true; try { enabled = localStorage.getItem('cpbl2027.runhud') !== '0'; } catch (e) { }
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.id = 'runHud'; svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:46;display:none;overflow:visible';
  const defs = document.createElementNS(NS, 'defs');
  defs.innerHTML = '<radialGradient id="rhG" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ff7a7a"/><stop offset="1" stop-color="#d4141c"/></radialGradient>' +
    '<radialGradient id="rhB" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ffc060"/><stop offset="1" stop-color="#e07000"/></radialGradient>';
  svg.appendChild(defs); document.body.appendChild(svg);
  const items = new Map();      // runner → { g, line, dot, ring }
  function mk() {
    const g = document.createElementNS(NS, 'g'), line = document.createElementNS(NS, 'line'), ring = document.createElementNS(NS, 'circle'), dot = document.createElementNS(NS, 'circle');
    line.setAttribute('stroke-linecap', 'round'); ring.setAttribute('fill', 'none'); dot.setAttribute('stroke', '#fff');
    g.appendChild(line); g.appendChild(ring); g.appendChild(dot); svg.appendChild(g); return { g, line, ring, dot };
  }
  const baseEls = () => {      // 取得 本壘／一壘／二壘／三壘 四個壘包元素的畫面中心點（甲子園版：#koDia 內的 .bs；一般版：#b*）
    const ko = document.getElementById('koDia');
    if (ko && ko.offsetWidth > 0 && document.body.classList.contains('ko')) {
      const bs = ko.querySelectorAll('.bs'); if (bs.length >= 4) return { home: bs[3], b1: bs[1], b2: bs[0], b3: bs[2], host: ko };
    }
    const d = document.getElementById('dia'); if (d && d.offsetWidth > 0) return { home: document.getElementById('bh'), b1: document.getElementById('b1'), b2: document.getElementById('b2'), b3: document.getElementById('b3'), host: d };
    return null;
  };
  const ctr = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  let last = 0, geo = null, geoT = -1e9, shown = false;      // 效能：最多每 50ms 更新一次（約 20 次／秒）、壘包位置每 0.4 秒才重新量測一次，沒有跑者時幾乎不花時間
  const hideAll = () => { if (shown) { svg.style.display = 'none'; shown = false; } };
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 50) return; last = now;
    try {
      if (!enabled || typeof G === 'undefined' || typeof E === 'undefined' || !G || G.mode !== 'play' || !E.runners) { hideAll(); return; }
      if (!E.runners.some(r => r && (r.state === 'run' || (r.state === 'on' && r.from >= 1)))) { hideAll(); for (const [r, it] of items) { it.g.remove(); items.delete(r); } return; }
      if (!geo || now - geoT > 400) {
        const hud = document.getElementById('hud'), B = baseEls(); if ((hud && hud.classList.contains('hide')) || !B) { hideAll(); return; }
        const hr0 = B.host.getBoundingClientRect(); geo = { hr: { width: hr0.width }, P: [ctr(B.home), ctr(B.b1), ctr(B.b2), ctr(B.b3), ctr(B.home)] }; geoT = now;      // 索引 0..4（4＝回到本壘）
      }
      const hr = geo.hr, P = geo.P;
      const rad = Math.max(4.2, Math.min(8, hr.width * .068)), live = new Set(); let any = false;
      for (const r of E.runners) {
        if (!r || (r.state !== 'on' && r.state !== 'run') || !(r.from >= 0 && r.from <= 3)) continue;
        if (r.state === 'on' && r.from < 1) continue;
        const a = P[r.from], to = r.state === 'run' ? Math.max(1, Math.min(4, r.to)) : Math.min(4, r.from + 1), b = P[to];
        let s = r.state === 'run' ? Math.max(0, Math.min(1, r.s || 0)) : Math.max(0, Math.min(.5, (r.lead || 0) / (typeof BASE_LEN !== 'undefined' ? BASE_LEN : 20)));
        const x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s, it = items.get(r) || (items.set(r, mk()), items.get(r)); live.add(r); any = true;
        const bat = !!r.bat && r.from === 0, run = r.state === 'run';
        it.g.style.display = '';
        it.line.setAttribute('x1', a[0]); it.line.setAttribute('y1', a[1]); it.line.setAttribute('x2', x); it.line.setAttribute('y2', y);
        it.line.setAttribute('stroke', bat ? '#ff9a2a' : '#ff3a3a'); it.line.setAttribute('stroke-width', Math.max(2, rad * .45)); it.line.setAttribute('opacity', run && s > .02 ? .85 : 0);
        it.dot.setAttribute('cx', x); it.dot.setAttribute('cy', y); it.dot.setAttribute('r', rad); it.dot.setAttribute('fill', bat ? 'url(#rhB)' : 'url(#rhG)'); it.dot.setAttribute('stroke-width', Math.max(1.2, rad * .22));
        it.dot.style.filter = 'drop-shadow(0 0 4px ' + (bat ? 'rgba(255,150,40,.95)' : 'rgba(255,50,50,.95)') + ')';
        const pu = run ? (.5 + .5 * Math.sin(now * .012)) : 0;      // 跑動中：外圈脈動
        it.ring.setAttribute('cx', x); it.ring.setAttribute('cy', y); it.ring.setAttribute('r', rad + 2 + pu * 3); it.ring.setAttribute('stroke', bat ? '#ffb050' : '#ff6a6a'); it.ring.setAttribute('stroke-width', 1.4); it.ring.setAttribute('opacity', run ? .75 - pu * .45 : 0);
      }
      for (const [r, it] of items) if (!live.has(r)) { it.g.remove(); items.delete(r); }
      svg.style.display = any ? '' : 'none'; shown = any;
    } catch (e) { }
  }
  requestAnimationFrame(frame);
  return { get on() { return enabled; }, set(v) { enabled = !!v; try { localStorage.setItem('cpbl2027.runhud', v ? '1' : '0'); } catch (e) { } } };
})();
;
