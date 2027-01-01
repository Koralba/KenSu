/* ===== 03-players-ball-camera.js ｜ Q版球員外觀與姿勢／落地修正／球／擊球特效／煙火／止滑粉／鏡頭 =====
   載入順序 3/14；與其他 js/*.js 共用全域作用域（不是 module），順序見 FILE_MAP.md ===== */
'use strict';
/* ---------- chibi players ---------- */
/* v1.1.93：真正的鞋形（原本是 .24×.12×.38 的長方塊）：橢球壓成「平底、圓頂、腳尖變窄變低、腳跟與腳背較高」的鞋身，再疊一層白色鞋底。尺寸與舊方塊同大（長約 .4、寬約 .23、高約 .12），腳的位置不變。 */
function mkShoeGeo(wk, hk) {
  const g = new THREE.SphereGeometry(1, 30, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), toe = Math.max(0, z), heel = Math.max(0, -z);
    const w = .118 * wk * (1 - .34 * toe * toe) * (1 - .12 * heel * heel);      // 腳尖變窄、腳跟略收
    const H = (.125 - .06 * toe + .03 * heel) * hk;                              // 腳背／腳跟高、腳尖低
    p.setXYZ(i, x * w, (y * .5 + .5) * H - .06 + (hk < 1 ? -.01 : 0), z * .2 * (wk > 1 ? 1.03 : 1));
  }
  g.computeVertexNormals(); return g;
}
const GEO = {
  head: new THREE.SphereGeometry(.52, 44, 32), eye: new THREE.SphereGeometry(.058, 14, 10), cheek: new THREE.CircleGeometry(.07, 18),
  torso: new THREE.CylinderGeometry(.3, .27, .62, 28, 3), leg: new THREE.CylinderGeometry(.13, .115, .55, 20), arm: new THREE.CylinderGeometry(.1, .085, .5, 16),
  hand: new THREE.SphereGeometry(.11, 16, 12), shoe: mkShoeGeo(1, 1), sole: mkShoeGeo(1.06, .3), cap: new THREE.SphereGeometry(.545, 36, 16, 0, TAU, 0, Math.PI * .52),
  helm: new THREE.SphereGeometry(.56, 36, 20, 0, TAU, 0, Math.PI * .62), brim: new THREE.BoxGeometry(.62, .05, .4), glove: new THREE.SphereGeometry(.2, 20, 14)
};
/* ---------- v1.2.0 關節：手肘／膝蓋（手臂、腿由「一根圓柱」改成上下兩段＋關節球） ---------- */
const UARM_GEO = new THREE.CylinderGeometry(.1, .0925, .25, 16), FARM_GEO = new THREE.CylinderGeometry(.0925, .085, .25, 16), ELB_GEO = new THREE.SphereGeometry(.094, 14, 10),
  THIGH_GEO = new THREE.CylinderGeometry(.13, .1225, .275, 20), SHIN_GEO = new THREE.CylinderGeometry(.1225, .115, .275, 20), KNEE_GEO = new THREE.SphereGeometry(.122, 14, 10);
const shadowTex = canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const shadowGeo = new THREE.PlaneGeometry(1, 1);
const MAT = {}; const mat = (c) => MAT[c] || (MAT[c] = new THREE.MeshLambertMaterial({ color: c }));

/* ---------- 球員外觀／打擊姿勢／投球姿勢：依球員姓名決定（同一人每場都長一樣，不同人各有差異） ---------- */
function mkRng(seed) { let q = seed >>> 0 || 1; return () => { q ^= q << 13; q >>>= 0; q ^= q >> 17; q ^= q << 5; q >>>= 0; return q / 4294967296; }; }
const HAIR_COLS = ['#15110e', '#1b1612', '#241a14', '#2b2018', '#3a2a1c', '#4a3624', '#1a1a22', '#5a4030', '#6a4a2c', '#7a5a38', '#8a6a40', '#a07a48', '#b8905a'];
const HAIR_GRAY = ['#8a8a90', '#b4b4ba', '#d0d0d4', '#6a6a70'];
const HAIR_DYED = ['#7a4a22', '#9a6a2a', '#6a2a2a', '#b08a3a', '#c9a24a', '#8a1f1f', '#3a4a7a', '#5a3a6a'];
const HAIR_FUN = ['#f2e29a', '#e9e9f0', '#d8402e', '#27a6d8', '#8a44d8', '#ff7ab8', '#e8a23a', '#3ad8a0', '#2f6fe8', '#e8e84a', '#ff5a3a', '#c4c4cc', '#d83a8a', '#1fb85a'];      // 前衛染髮：金、白金、紅、藍、紫、粉、橘、薄荷
const SKINS = ['#ffd6b0', '#ffd2a8', '#f6c394', '#eebb8c', '#e3ac7c', '#d79e72', '#c98f64', '#bf8559', '#f8dcc4'];
const SKINS_F = SKINS.concat(['#f8dcc4', '#c68a5c', '#a8714a', '#8a5a3a', '#6e4630', '#563522', '#fbe3d0', '#e8b890', '#4a2e1e']);
/* 外籍球員（造型較前衛：染髮、髒辮、爆炸頭、鬍鬚、耳環、墨鏡）。球員名單可自行增減 */
const FOREIGN = new Set(['銳力獅', '羅戈', '勝騎士', '德保拉', '布雷克', '獅帝芬', '喬登', '馬傑森', '威克', '威能帝', '艾菩樂', '魔力藍', '梅賽鍶', '鋼龍', '魔神龍', '魔鷹', '艾速特', '坎南', '魔爾曼', '髙塩將樹', '鈴木駿輔']);
const FOREIGN_JP = new Set(['髙塩將樹', '鈴木駿輔']);
const EAR_GEO = new THREE.SphereGeometry(.09, 8, 6);
const wpick = (r, tbl) => { let s = 0; for (const x of tbl) s += x[1]; let q = r() * s; for (const x of tbl) { if ((q -= x[1]) < 0) return x[0]; } return tbl[0][0]; };
function visForBase(key) {      // 外觀只影響視覺，不影響任何能力值
  const fg = FOREIGN.has(key), jp = FOREIGN_JP.has(key), r = mkRng(hashStr('vis:' + key) ^ 0x9e3779b9), R = (a, b) => a + (b - a) * r(), pk = a => a[Math.floor(r() * a.length)];
  // ---- 體型：瘦高／普通／結實／肌肉／圓潤／嬌小／高壯 ----
  const bt = wpick(r, fg ? [['lean', 7], ['tall', 10], ['avg', 11], ['stout', 13], ['muscle', 20], ['round', 11], ['small', 1], ['big', 20], ['huge', 10]] : [['lean', 14], ['tall', 8], ['avg', 28], ['stout', 14], ['muscle', 9], ['round', 9], ['small', 11], ['big', 9], ['huge', 2]]);
  let h, w, hs, aw0 = null, belly = 0;
  switch (bt) {
    case 'lean': h = R(1.03, 1.1); w = R(.84, .93); hs = R(.93, 1.0); break;
    case 'avg': h = R(.98, 1.04); w = R(.97, 1.05); hs = R(.97, 1.04); break;
    case 'stout': h = R(.95, 1.01); w = R(1.1, 1.2); hs = R(1.0, 1.06); break;
    case 'muscle': h = R(1.0, 1.07); w = R(1.08, 1.16); hs = R(.95, 1.02); aw0 = R(1.12, 1.28); break;
    case 'round': h = R(.93, 1.0); w = R(1.15, 1.28); hs = R(1.02, 1.09); belly = R(.2, .36); break;
    case 'tall': h = R(1.1, 1.17); w = R(.9, .99); hs = R(.92, .98); break;
    case 'huge': h = R(1.08, 1.15); w = R(1.2, 1.34); hs = R(.93, .99); belly = R(.1, .3); aw0 = R(1.12, 1.3); break;
    case 'small': h = R(.86, .93); w = R(.88, .97); hs = R(1.04, 1.1); break;
    default: h = R(1.06, 1.14); w = R(1.12, 1.24); hs = R(.95, 1.02); if (r() < .4) belly = R(.08, .22);
  }
  // ---- 髮型：本土球員有光頭、辮子頭、包包頭等；外籍球員偏前衛 ----
  const hair = wpick(r, fg
    ? (jp ? [['buzz', 12], ['short', 20], ['mid', 16], ['long', 8], ['bun', 8], ['braid', 6], ['curly', 7], ['pony', 6], ['mullet', 6], ['bob', 5], ['mohawk', 3], ['topknot', 4], ['flip', 6], ['wavy', 4], ['undercut', 6]]
          : [['dreads', 14], ['afro', 9], ['braid', 6], ['cornrow', 8], ['twist', 7], ['mohawk', 6], ['mullet', 6], ['bob', 4], ['topknot', 5], ['short', 9], ['mid', 6], ['long', 7], ['curly', 6], ['bun', 6], ['bald', 8], ['buzz', 8], ['flip', 5], ['wavy', 5], ['undercut', 5]])
    : [['bald', 7], ['buzz', 12], ['short', 20], ['mid', 14], ['long', 6], ['pony', 5], ['curly', 6], ['braid', 6], ['bun', 4], ['dreads', 3], ['afro', 2], ['mullet', 4], ['bob', 4], ['cornrow', 2], ['twist', 2], ['mohawk', 2], ['topknot', 3], ['short', 6], ['flip', 7], ['wavy', 5], ['undercut', 7]]);
  const natural = pk(HAIR_COLS), hairCol = fg ? (r() < (jp ? .5 : .62) ? pk(HAIR_FUN) : r() < .06 ? pk(HAIR_GRAY) : natural) : (r() < .06 ? '#d8b868' : r() < .16 ? pk(HAIR_DYED) : r() < .05 ? pk(HAIR_GRAY) : natural);
  const tipCol = fg ? (r() < .65 ? pk(HAIR_FUN) : hairCol) : (hair === 'braid' ? (r() < .5 ? '#c0392b' : hairCol) : r() < .08 ? pk(HAIR_DYED) : hairCol);
  const br = r(), beard = fg ? (br < .20 ? 0 : br < .38 ? 1 : br < .60 ? 2 : br < .78 ? 3 : 4) : (br < .06 ? 1 : br < .10 ? 2 : br < .14 ? 3 : br < .18 ? 4 : 0);
  return { h, w, d: R(.92, 1.08), hs, ll: R(.96, 1.04), lw: R(.92, 1.0) + (w - 1) * .6, aw: aw0 !== null ? aw0 : R(.92, 1.0) + (w - 1) * .7, al: R(.97, 1.04),
    belly, skin: (fg && !jp) ? pk(SKINS_F) : pk(SKINS), hair, hairCol, tipCol, beardCol: natural, burn: hair !== 'bald' && r() < .3, beard: hair === 'bald' && !beard && r() < .5 ? 1 : beard,
    braids: r() < .45 ? 2 : 1, dreadN: 9 + Math.floor(r() * 4), dreadL: R(.5, .85),
    earring: fg ? (r() < .55 ? (r() < .6 ? 2 : 1) : 0) : (r() < .04 ? 1 : 0), shades: fg ? r() < .3 : r() < .02, eyeblack: r() < (fg ? .3 : .22),
    eyeSp: R(.9, 1.12), eyeS: R(.85, 1.15), eyeH: R(.9, 1.25), ear: R(.8, 1.3) };
}
/* 指定造型的球員（只影響外觀）：陳傑憲＝陣中最帥——身形修長勻稱的運動員體格、小臉、比例佳，俐落黑色短髮、乾淨無鬍、健康小麥膚色 */
const VIS_SPECIAL = {
  '陳傑憲': { h: 1.07, w: .99, d: 1.0, hs: .94, ll: 1.05, lw: .97, aw: 1.04, al: 1.03, belly: 0, skin: '#e9b78a', hair: 'short', hairCol: '#15110e', tipCol: '#15110e', beardCol: '#15110e',
    burn: true, beard: 0, earring: 0, shades: false, eyeblack: false, eyeSp: 1.04, eyeS: 1.0, eyeH: 1.12, ear: .9 }
};
VIS_SPECIAL['蘇家禾'] = { h: 1.13, w: .95, d: .95, hs: .9, ll: 1.1, lw: .95, aw: .98, al: 1.06, belly: 0, skin: '#f3cba6', hair: 'kr', hairCol: '#0c0c10', tipCol: '#0c0c10', beardCol: '#0c0c10',
  burn: false, beard: 0, earring: 0, shades: false, eyeblack: false, eyeSp: 1.06, eyeS: 1.05, eyeH: 1.18, ear: .85 };
function visFor(key) { const v = visForBase(key); return VIS_SPECIAL[key] ? Object.assign(v, VIS_SPECIAL[key]) : v; }
/* ---------- v1.1.25：每隊教練專屬外觀（與球員長得不一樣：年紀感、威嚴、部分是外國人）----------
   場上的教練（投手教練上場、抗議的教練）用 makeChibi({ pl: coachPl(team) })：依球隊 id 取固定造型，跨場、跨回放都一樣。
   vis.aged＝加皺紋（法令紋、眼袋、魚尾紋、額紋、下垂的臉頰），灰白髮與白眉；其餘欄位沿用球員的外觀系統。
   生涯模式會把隊伍換成別的 id：沒有專屬造型的隊伍，用隊伍 id 雜湊自動產生（同一隊永遠同一張臉，約一半本土、一半外國人）。 */
const COACH_BASE = { d: 1.0, ll: 1.0, lw: .98, aw: 1.0, al: 1.0, eyeSp: .95, eyeS: .92, eyeH: .85, ear: 1.25, burn: false, earring: 0, shades: false, eyeblack: false, aged: 1, brow: 2, braids: 1, dreadN: 9, dreadL: .6 };
const COACH_LOOK = {
  CTB: { h: .97, w: 1.16, hs: 1.04, belly: .2, skin: '#d79e72', hair: 'buzz', hairCol: '#d0d0d4', tipCol: '#d0d0d4', beard: 0, beardCol: '#d0d0d4', glasses: 0, nose: 1, mouth: 2, wrinkle: 2 },                                     // 兄弟：矮壯、白色小平頭、不苟言笑的老教頭
  UNI: { h: 1.15, w: 1.12, hs: .98, belly: .12, skin: '#f4c8a8', hair: 'short', hairCol: '#c9c9d0', tipCol: '#c9c9d0', beard: 4, beardCol: '#e2e2e8', glasses: 0, nose: 3, mouth: 1, wrinkle: 2, ear: 1.05, eyeS: .8 },            // 統一獅：高大的美籍教頭，銀髮＋白色八字鬍、高鼻
  RAK: { h: .94, w: .98, hs: 1.02, belly: 0, skin: '#e3ac7c', hair: 'bald', hairCol: '#9a9aa2', tipCol: '#9a9aa2', beard: 4, beardCol: '#e8e8ee', glasses: 1, nose: 1, mouth: 2, wrinkle: 3, eyeH: .75 },                       // 樂天：光頭＋白色八字鬍＋圓框眼鏡的日系老教練
  FBK: { h: 1.13, w: 1.18, hs: .96, belly: .08, skin: '#5a3a28', hair: 'buzz', hairCol: '#b8b8c0', tipCol: '#b8b8c0', beard: 3, beardCol: '#cfcfd6', glasses: 0, nose: 3, mouth: 2, wrinkle: 2, ear: 1.0, eyeS: 1.0 },       // 富邦：高壯的非裔教練，灰白短髮＋山羊鬍
  WCD: { h: 1.08, w: .9, hs: .98, belly: 0, skin: '#c98f64', hair: 'short', hairCol: '#8a8a90', tipCol: '#8a8a90', beard: 0, beardCol: '#8a8a90', glasses: 2, nose: 4, mouth: 2, wrinkle: 3, brow: 3, eyeH: .8 },               // 味全：瘦高、灰髮、方框眼鏡、眉頭深鎖的嚴厲教練
  TSG: { h: 1.0, w: 1.26, hs: 1.06, belly: .34, skin: '#c68a5c', hair: 'mid', hairCol: '#4a4a52', tipCol: '#4a4a52', beard: 4, beardCol: '#26262c', glasses: 0, nose: 3, mouth: 1, wrinkle: 2, ear: 1.1 },                    // 台鋼：圓滾滾的拉美籍教練，黑髮往後梳＋濃密黑鬍
  TPE: { h: .9, w: .92, hs: 1.06, belly: 0, skin: '#e3ac7c', hair: 'buzz', hairCol: '#f0f0f4', tipCol: '#f0f0f4', beard: 0, beardCol: '#f0f0f4', glasses: 1, nose: 1, mouth: 4, wrinkle: 4, brow: 5 },                       // 台灣隊：嬌小的白髮老教頭，皺紋最深
  ALL: { h: 1.17, w: 1.3, hs: .96, belly: .22, skin: '#8a5a3a', hair: 'bald', hairCol: '#e8e8ee', tipCol: '#e8e8ee', beard: 2, beardCol: '#f4f4f8', glasses: 0, nose: 3, mouth: 2, wrinkle: 3, ear: .9, aw: 1.2 }                   // 明星隊：魁梧的傳奇教頭，光頭＋滿臉白鬍
};
function coachVisFor(id) {
  if (COACH_LOOK[id]) return Object.assign({}, COACH_BASE, COACH_LOOK[id]);
  const r = mkRng(hashStr('coachlook:' + id) ^ 0x51ed270b), R = (a, b) => a + (b - a) * r(), pk = a => a[Math.floor(r() * a.length)], fg = r() < .5;
  const gray = pk(['#d0d0d4', '#b4b4ba', '#8a8a90', '#f0f0f4', '#6a6a70']), hair = pk(['bald', 'buzz', 'short', 'mid']), big = r() < .5;
  return Object.assign({}, COACH_BASE, { h: big ? R(1.08, 1.17) : R(.9, .99), w: big ? R(1.1, 1.28) : R(.88, 1.0), hs: R(.96, 1.06), belly: r() < .5 ? R(.12, .34) : 0,
    skin: fg ? pk(['#fbe3d0', '#f4c8a8', '#c68a5c', '#8a5a3a', '#5a3a28']) : pk(['#e3ac7c', '#d79e72', '#c98f64', '#bf8559']), hair, hairCol: gray, tipCol: gray, beardCol: gray,
    beard: fg ? pk([2, 3, 4, 4, 0]) : pk([0, 0, 4]), glasses: r() < .4 ? pk([1, 2]) : 0, nose: pk([1, 3, 4]), mouth: pk([1, 2, 2]), wrinkle: pk([2, 3, 4]), brow: pk([2, 3, 5]) });
}
function coachPl(team) {      // team：G.teams[i]（有 id）。回傳 makeChibi 用的 pl：名字 key 對應專屬外觀；背號 70～89（教練號碼）
  const id = (team && team.id) || 'X', key = '教練・' + id;
  if (!VIS_SPECIAL[key]) VIS_SPECIAL[key] = coachVisFor(id);
  return { name: key, num: 70 + (hashStr('cn:' + id) % 20), isCoach: true };
}
function addAgedFace(head, vis) {      // 皺紋：法令紋、眼袋、魚尾紋、額頭抬頭紋、嘴邊垂線（vis.wrinkle 1～4＝深淺／多寡）；用半透明深色「線」貼在臉上，不會凸出來
  const lv = vis.wrinkle || 2, k = .22 + lv * .07, ln = new THREE.MeshBasicMaterial({ color: '#2a120a', transparent: true, opacity: k, depthWrite: false }), bag = new THREE.MeshBasicMaterial({ color: '#2a120a', transparent: true, opacity: .1 + lv * .03, depthWrite: false });
  const bx = (w, h, x, y, rz, m) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m || ln), zz = Math.sqrt(Math.max(.01, .5 * .5 - x * x - (y * .55) * (y * .55))) + .006; q.position.set(x, y, zz); q.rotation.z = rz || 0; q.rotation.y = Math.asin(Math.max(-.9, Math.min(.9, x / .52))); q.renderOrder = 3; head.add(q); return q; };
  for (const s of [-1, 1]) {
    bx(.02, .13 + lv * .015, s * .135, -.185, s * -.45);                                  // 法令紋：鼻翼到嘴角
    if (lv >= 3) bx(.016, .09, s * .2, -.3, s * .12);                                     // 嘴邊垂線
    if (lv >= 2) { const q = bx(.15, .045, s * .17, -.105, s * -.08, bag); }              // 眼袋（淡淡的一道陰影）
    for (let i = 0; i < Math.min(3, lv); i++) bx(.06, .012, s * .335, -.035 + (i - 1) * .04, s * (.4 - i * .4));      // 魚尾紋
  }
  if (lv >= 2) for (let i = 0; i < lv; i++) bx(.24 - i * .025, .012, 0, .17 + i * .03, 0);      // 額頭抬頭紋（帽簷下緣可見的部分）
  if (lv >= 3) bx(.014, .06, 0, .105, 0);                                                 // 眉間川字紋
}

function addHairEars(head, vis, bare) {
  const hm = mat(vis.hairCol), sk = mat(vis.skin), PI = Math.PI;
  for (const s of [-1, 1]) { const e = new THREE.Mesh(EAR_GEO, sk); e.position.set(s * .5, -.04, -.02); e.scale.setScalar(vis.ear); head.add(e); }
  const band = (len, rad, p0, pl) => { const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 16, 8, p0, pl, PI * .5, PI * len), hm); head.add(m); return m; };
  const T = vis.hair;
  if (T === 'bald') { /* 光頭：不加髮片 */ }
  else if (T === 'buzz') band(.07, .53, PI * .85, PI * 1.3);
  else if (T === 'short') band(.12, .535, PI * .8, PI * 1.4);
  else if (T === 'kr') {      // 韓系髮型：蓬鬆有層次的瀏海、兩側微蓋耳、後腦自然收尾
    const cap = (r, p0, pl, t0, tl, sy) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12, p0, pl, t0, tl), hm); if (sy) m.scale.y = sy; head.add(m); return m; };
    cap(.552, 0, PI * 2, 0, PI * .36, 1.05);                                   // 頂部蓬鬆
    cap(.545, PI * .8, PI * 1.4, PI * .36, PI * .2);                           // 兩側＋後腦上緣
    cap(.54, PI * .8, PI * 1.4, PI * .56, PI * .12);                           // 兩側鬢角蓋耳上緣
    band(.2, .54, PI * .75, PI * 1.5);                                         // 後頸收尾
    for (let i = 0; i < 7; i++) {                                              // 斜分瀏海：髮束由頭頂往前額垂落
      const a = PI * (.28 + i * .07), f = new THREE.Mesh(new THREE.BoxGeometry(.13, .22 + (i % 2) * .05, .05), hm);
      f.position.set(-Math.cos(a) * .47, .22 - (i % 2) * .02, Math.sin(a) * .47); f.rotation.set(-.55, -(a - PI * .5) * .9, (3 - i) * .06); head.add(f);
    }
    const q = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), hm); q.scale.set(1.5, .7, 1.1); q.position.set(.05, .5, .1); head.add(q);   // 頂部瀏海蓬度
  }
  else if (T === 'flip') { band(.12, .535, PI * .8, PI * 1.4); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 3.0, t = new THREE.Mesh(new THREE.SphereGeometry(.075, 6, 5), hm); t.scale.set(1, 1.3, 1.6); t.position.set(Math.sin(a) * .54, -.02 - (i % 2) * .04, -Math.cos(a) * .54); head.add(t); } }      // 帽簷下往外翻的髮尾
  else if (T === 'wavy') { band(.18, .538, PI * .75, PI * 1.5); for (let r2 = 0; r2 < 2; r2++) for (let i = 0; i < 8; i++) { const a = (i / 7 - .5) * 3.2, t = new THREE.Mesh(new THREE.SphereGeometry(.095, 7, 5), hm); t.position.set(Math.sin(a) * (.53 + r2 * .03), -.06 - r2 * .13, -Math.cos(a) * (.53 + r2 * .03)); head.add(t); } }      // 波浪捲髮
  else if (T === 'undercut') { band(.06, .53, PI * .8, PI * 1.4); const tp = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .14), hm); tp.position.set(0, .12, -.48); tp.rotation.x = .2; head.add(tp); }      // 兩側剃短、後腦留長
  else if (T === 'mid') band(.18, .538, PI * .75, PI * 1.5);
  else if (T === 'long') { band(.24, .54, PI * .75, PI * 1.5); const b = new THREE.Mesh(new THREE.BoxGeometry(.7, .5, .14), hm); b.position.set(0, -.3, -.4); b.rotation.x = .12; head.add(b); }
  else if (T === 'pony') { band(.12, .535, PI * .8, PI * 1.4); const ball = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), hm); ball.position.set(0, .0, -.57); head.add(ball); const tail = new THREE.Mesh(new THREE.CylinderGeometry(.08, .03, .42, 8), hm); tail.position.set(0, -.2, -.62); tail.rotation.x = -.15; head.add(tail); }
  else if (T === 'curly') { band(.1, .53, PI * .8, PI * 1.4); for (let i = 0; i < 14; i++) { const ph = PI * (.85 + 1.3 * i / 13), th = PI * (.53 + (i % 2) * .08), c = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), hm); c.position.set(-.54 * Math.cos(ph) * Math.sin(th), .54 * Math.cos(th), .54 * Math.sin(ph) * Math.sin(th)); head.add(c); } }
  else if (T === 'braid') {       // 辮子頭：1～2 條粗辮從後腦垂下，尾端綁色圈
    band(.12, .535, PI * .8, PI * 1.4); const tm = mat(vis.tipCol);
    for (const bx of (vis.braids === 2 ? [-.2, .2] : [0])) {
      for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(.105 - i * .008, 8, 6), hm); sp.position.set(bx, -.1 - i * .16, -.5 - i * .03); sp.scale.y = 1.15; head.add(sp); }
      const tp = new THREE.Mesh(new THREE.SphereGeometry(.062, 6, 5), tm); tp.position.set(bx, -.1 - 6 * .16, -.5 - 6 * .03); head.add(tp);
    }
  }
  else if (T === 'dreads') {      // 髒辮：後腦一圈細長辮，尾端可染色
    band(.15, .54, PI * .78, PI * 1.44); const tm = mat(vis.tipCol), n = vis.dreadN;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - .5) * 2.3, L = vis.dreadL * (.78 + ((i * 37) % 5) * .1), g = new THREE.Group();
      g.position.set(Math.sin(a) * .5, -.06, -Math.cos(a) * .5); g.rotation.set(.12, 0, Math.sin(a) * .22);
      const up = new THREE.Mesh(new THREE.CylinderGeometry(.048, .04, L * .68, 6), hm); up.position.y = -L * .34; g.add(up);
      const dn = new THREE.Mesh(new THREE.CylinderGeometry(.04, .03, L * .34, 6), tm); dn.position.y = -L * .68 - L * .15; g.add(dn); head.add(g);
    }
  }
  else if (T === 'afro') {        // 爆炸頭：帽簷下蓬起的髮團
    band(.1, .53, PI * .8, PI * 1.4);
    for (let i = 0; i < 15; i++) { const a = (i / 14 - .5) * 3.8, row = i % 3, rad = .5 + (row === 1 ? .09 : 0), y = row === 2 ? .1 : row === 1 ? .0 : -.1, sp = new THREE.Mesh(new THREE.SphereGeometry(.17 + (i % 2) * .03, 8, 6), hm); sp.position.set(Math.sin(a) * rad, y, -Math.cos(a) * rad); head.add(sp); }
  }
  else if (T === 'bun') { band(.12, .535, PI * .8, PI * 1.4); const bn = new THREE.Mesh(new THREE.SphereGeometry(.19, 10, 8), hm); bn.position.set(0, .12, -.56); head.add(bn); const rb = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 6, 12), mat(vis.tipCol)); rb.position.set(0, .12, -.56); rb.rotation.y = PI / 2; head.add(rb); }
  else if (T === 'mullet') { band(.16, .538, PI * .78, PI * 1.44); const b = new THREE.Mesh(new THREE.BoxGeometry(.62, .46, .16), hm); b.position.set(0, -.3, -.42); b.rotation.x = .15; head.add(b); for (const sx of [-1, 1]) { const sd = new THREE.Mesh(new THREE.BoxGeometry(.1, .3, .22), hm); sd.position.set(sx * .47, -.18, -.1); head.add(sd); } }
  else if (T === 'bob') { band(.2, .54, PI * .75, PI * 1.5); const b = new THREE.Mesh(new THREE.BoxGeometry(.74, .36, .15), hm); b.position.set(0, -.18, -.43); head.add(b); for (const sx of [-1, 1]) { const sd = new THREE.Mesh(new THREE.BoxGeometry(.1, .36, .34), hm); sd.position.set(sx * .5, -.1, -.08); head.add(sd); } }
  else if (T === 'cornrow') { band(.1, .535, PI * .8, PI * 1.4); const tm = mat(vis.tipCol); for (let i = 0; i < 5; i++) { const x = (i - 2) * .15, c = new THREE.Mesh(new THREE.BoxGeometry(.05, .46, .05), hm); c.position.set(x, -.02, -.5 + Math.abs(i - 2) * .03); head.add(c); const tp = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 5), tm); tp.position.set(x, -.27, -.5 + Math.abs(i - 2) * .03); head.add(tp); } }
  else if (T === 'twist') { band(.1, .535, PI * .8, PI * 1.4); for (let i = 0; i < 18; i++) { const a = (i % 9 / 8 - .5) * 3.2, row = i < 9 ? 0 : 1, t = new THREE.Mesh(new THREE.SphereGeometry(.075, 6, 5), hm); t.scale.y = 1.9; t.position.set(Math.sin(a) * (.52 + row * .04), -.02 - row * .14, -Math.cos(a) * (.52 + row * .04)); head.add(t); } }
  else if (T === 'mohawk') { band(.08, .53, PI * .85, PI * 1.3); for (let i = 0; i < 7; i++) { const m2 = new THREE.Mesh(new THREE.BoxGeometry(.07, .2 - i * .008, .12), hm); m2.position.set(0, .3 - i * .045, -.12 - i * .075); m2.rotation.x = .3 + i * .09; head.add(m2); } }
  else if (T === 'topknot') { band(.1, .535, PI * .8, PI * 1.4); const k = new THREE.Mesh(new THREE.SphereGeometry(.15, 10, 8), hm); k.position.set(0, .32, -.34); head.add(k); const rb = new THREE.Mesh(new THREE.TorusGeometry(.12, .02, 6, 12), mat(vis.tipCol)); rb.position.set(0, .24, -.32); rb.rotation.x = PI / 2 - .3; head.add(rb); }
  /* ===== 第二批髮型／脫帽頭頂補片／眼鏡／髮帶（只是新增外觀；球員與舊角色沒有這些欄位時完全不受影響） =====
     bare＝脫帽模式（角色編輯器的「全程不戴」）：頭頂沒有帽子遮住，所以要補上頭頂的髮片、蓬度與瀏海 */
  { const TOPLESS = { bald: 1, mohawk: 1, kr: 1 }, TAU2 = PI * 2, tipM = mat(vis.tipCol), T2 = vis.hair;
    const cap2 = (r, p0, pl, t0, tl, sy) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, p0, pl, t0, tl), hm); if (sy) m.scale.y = sy; head.add(m); return m; };
    const bx = (w, h, d, x, y, z, rx, rz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hm); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; head.add(m); return m; };
    const sp = (r, x, y, z, sx, sy, sz, mt) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mt || hm); m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); head.add(m); return m; };
    const spike = (dx, dy, dz, len, rad) => { const d = new THREE.Vector3(dx, dy, dz).normalize(), m = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 6), hm); m.position.copy(d).multiplyScalar(.5 + len * .3); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); head.add(m); };
    if (bare && !TOPLESS[T2]) { cap2(.536, 0, TAU2, 0, PI * .45); cap2(.537, PI * .8, PI * 1.4, PI * .45, PI * .07); }      // 脫帽：頭頂髮片（前額留出髮際線，後腦補滿）
    if (T2 === 'spiky') { band(.1, .535, PI * .8, PI * 1.4); if (bare) for (let i = 0; i < 17; i++) { const a = i * 2.4, th = i === 0 ? .05 : i < 9 ? .55 : 1.0; spike(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a), .26, .075); } }      // 刺蝟頭
    else if (T2 === 'slick') { band(.1, .535, PI * .8, PI * 1.4); if (bare) sp(.2, 0, .46, -.05, 1.5, .55, 1.6); }      // 油頭
    else if (T2 === 'sidepart') { band(.12, .535, PI * .8, PI * 1.4); if (bare) { bx(.34, .1, .1, -.1, .44, .38, -.7, .35); bx(.26, .07, .1, .2, .47, .3, -.55, -.2); } }      // 旁分
    else if (T2 === 'bowl') { band(.2, .54, PI * .75, PI * 1.5); if (bare) { cap2(.56, 0, TAU2, 0, PI * .5); bx(.66, .13, .07, 0, .1, .5, .1); } }      // 鍋蓋頭
    else if (T2 === 'curtain') { band(.15, .536, PI * .78, PI * 1.44); if (bare) { bx(.26, .22, .07, -.15, .27, .44, -.45, .5); bx(.26, .22, .07, .15, .27, .44, -.45, -.5); } }      // 中分
    else if (T2 === 'pomp') { band(.08, .53, PI * .85, PI * 1.3); if (bare) sp(.2, 0, .52, .18, 1.5, .9, 1.4); }      // 飛機頭
    else if (T2 === 'twintail') { band(.12, .535, PI * .8, PI * 1.4); for (const s of [-1, 1]) { sp(.075, s * .44, .16, -.36, 1, 1, 1, tipM); const t = new THREE.Mesh(new THREE.CylinderGeometry(.1, .035, .6, 8), hm); t.position.set(s * .5, -.18, -.4); t.rotation.z = s * .12; head.add(t); } }      // 雙馬尾
    else if (T2 === 'twinbun') { band(.12, .535, PI * .8, PI * 1.4); for (const s of [-1, 1]) { sp(.17, s * .34, .4, -.28); const rb = new THREE.Mesh(new THREE.TorusGeometry(.14, .02, 6, 12), tipM); rb.position.set(s * .34, .3, -.26); rb.rotation.x = PI / 2 - .5; head.add(rb); } }      // 雙丸子
    else if (T2 === 'hipony') { band(.12, .535, PI * .8, PI * 1.4); sp(.09, 0, .4, -.4, 1, 1, 1, tipM); const t = new THREE.Mesh(new THREE.CylinderGeometry(.11, .035, .62, 8), hm); t.position.set(0, .15, -.58); t.rotation.x = .55; head.add(t); }      // 高馬尾
    else if (T2 === 'fade') { band(.09, .532, PI * .82, PI * 1.36); band(.045, .545, PI * .85, PI * 1.3); if (bare) bx(.42, .09, .46, 0, .5, -.02); }      // 漸層削邊
    else if (T2 === 'wolf') { band(.2, .54, PI * .75, PI * 1.5); bx(.58, .5, .14, 0, -.3, -.42, .18); bx(.4, .46, .12, 0, -.5, -.46, .25); for (const s of [-1, 1]) sp(.1, s * .47, -.06, -.1, 1, 1.5, 1); }      // 狼尾
    else if (T2 === 'shaggy') { band(.14, .536, PI * .78, PI * 1.44); if (bare) for (let i = 0; i < 11; i++) { const a = i * 2.4, th = (.15 + (i % 4) * .09) * PI; sp(.1 + (i % 3) * .015, Math.sin(th) * Math.cos(a) * .52, Math.cos(th) * .52, Math.sin(th) * Math.sin(a) * .52); } }      // 凌亂短髮
    if (vis.glasses) {      // 眼鏡：1 圓框、2 方框、3 運動護目鏡（鏡片半透明）
      const gm = new THREE.MeshLambertMaterial({ color: '#16181e', side: THREE.DoubleSide }), g3 = vis.glasses === 3, lens = new THREE.MeshLambertMaterial({ color: g3 ? '#2a6fb0' : '#9ec8e8', transparent: true, opacity: g3 ? .55 : .26, side: THREE.DoubleSide }), ex = .17 * vis.eyeSp;
      if (g3) {
        const gg = new THREE.Mesh(new THREE.CylinderGeometry(.575, .575, .15, 22, 1, true, -PI * .3, PI * .6), lens); gg.position.y = -.025; head.add(gg);
        for (const yy of [-.105, .05]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.577, .577, .02, 22, 1, true, -PI * .3, PI * .6), gm); r.position.y = yy; head.add(r); }
        const st = new THREE.Mesh(new THREE.CylinderGeometry(.548, .548, .05, 22, 1, true, PI * .3, PI * 1.4), gm); st.position.y = -.025; head.add(st);
      } else {
        for (const s of [-1, 1]) {
          const x = s * ex;
          if (vis.glasses === 1) { const fr = new THREE.Mesh(new THREE.TorusGeometry(.1, .014, 6, 20), gm); fr.position.set(x, -.015, .56); head.add(fr); const ln = new THREE.Mesh(new THREE.CircleGeometry(.1, 16), lens); ln.position.set(x, -.015, .557); head.add(ln); }
          else { const B = (w, h, px, py) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .014), gm); m.position.set(x + px, -.015 + py, .56); head.add(m); }; B(.21, .014, 0, .075); B(.21, .014, 0, -.075); B(.014, .15, .105, 0); B(.014, .15, -.105, 0); const ln = new THREE.Mesh(new THREE.PlaneGeometry(.2, .14), lens); ln.position.set(x, -.015, .557); head.add(ln); }
          const tp = new THREE.Mesh(new THREE.BoxGeometry(.014, .014, .56), gm); tp.position.set(s * .385, -.03, .28); tp.rotation.y = -s * .39; head.add(tp);      // 鏡腳
        }
        const br = new THREE.Mesh(new THREE.BoxGeometry(.1, .014, .014), gm); br.position.set(0, -.005, .56); head.add(br);      // 鼻樑架
      }
    }
    if (vis.headband) { const hb = new THREE.Mesh(new THREE.TorusGeometry(.53, .034, 6, 26), mat(vis.accCol || '#e8c040')); hb.rotation.x = PI / 2; hb.position.y = .1; head.add(hb); sp(.05, 0, .1, -.56, 1, 1, 1, mat(vis.accCol || '#e8c040')); }      // 髮帶（脫帽時看得到）
  }
  if (vis.burn) for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.07, .22, .07), hm); b.position.set(s * .49, -.1, .17); head.add(b); }
  if (vis.beard) { const m = new THREE.MeshLambertMaterial({ color: vis.beardCol, transparent: vis.beard === 1, opacity: vis.beard === 1 ? .5 : 1 });
    if (vis.beard <= 2) head.add(new THREE.Mesh(new THREE.SphereGeometry(.525, 14, 8, 0, PI, PI * .64, PI * (vis.beard === 1 ? .12 : .17)), m));
    else { if (vis.beard === 4 || vis.beard === 3) { const st = new THREE.Mesh(new THREE.BoxGeometry(.3, .05, .07), m); st.position.set(0, -.2, .5); head.add(st); } if (vis.beard === 3) { const gt = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), m); gt.scale.set(1, 1.5, .7); gt.position.set(0, -.37, .46); head.add(gt); } } }
  if (vis.earring) for (const s of (vis.earring === 2 ? [-1, 1] : [-1])) { const e = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), mat(s < 0 ? '#f2c23a' : '#e4e8ee')); e.position.set(s * .56, -.15, -.02); head.add(e); }
  if (vis.eyeblack) for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.14, .035, .03), mat('#111')); m.position.set(s * .19, -.105, .468); m.rotation.z = -s * .15; head.add(m); }
  if (vis.shades) {               // 墨鏡掛在帽簷上方
    const sg = new THREE.Group(); sg.position.set(0, .46, .3); sg.rotation.x = .56; const lm = mat('#10141c');
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.2, .03, .12), lm); l.position.x = s * .15; sg.add(l); }
    const bg = new THREE.Mesh(new THREE.BoxGeometry(.1, .03, .03), lm); sg.add(bg); head.add(sg);
  }
}
/* ---------- 角色編輯器的五官預設／項鍊／護腕（vis 沒有這些欄位＝0＝不畫，球員與舊角色外觀完全不變） ---------- */
const shadeHex = (c, k) => { const h = String(c).replace('#', ''), v = [0, 2, 4].map(i => Math.max(0, Math.min(255, Math.round(parseInt(h.substr(i, 2), 16) * k)))); return '#' + v.map(x => x.toString(16).padStart(2, '0')).join(''); };
function eyeVariant(head, e, s, vis, sk) {      // 眼型：0 圓點眼（原本）、1 大圓眼、2 細長眼、3 笑眼、4 銳利眼、5 睏倦眼、6 亮晶晶
  const t = vis.eyeType | 0; if (!t) return; const x = s * .17 * vis.eyeSp, S1 = vis.eyeS, S2 = vis.eyeS * vis.eyeH;
  if (t === 1) { const w = new THREE.Mesh(new THREE.SphereGeometry(.088, 10, 8), mat('#ffffff')); w.position.set(x, -.02, .47); w.scale.set(S1, S2, .5); head.add(w); e.scale.multiplyScalar(1.12); }
  else if (t === 2) e.scale.set(S1 * 1.7, S1 * .38 * vis.eyeH, 1);
  else if (t === 3) { e.visible = false; const a = new THREE.Mesh(new THREE.TorusGeometry(.065, .017, 6, 10, Math.PI), mat('#1a1a1a')); a.position.set(x, -.03, .5); a.rotation.y = s * .35; a.scale.set(S1, S1, 1); head.add(a); }
  else if (t === 4) { e.scale.set(S1 * 1.35, S1 * .6 * vis.eyeH, 1); e.rotation.z = s * .3; }
  else if (t === 5) { const l = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), sk); l.position.copy(e.position); l.scale.set(S1, S2, S1); head.add(l); }
  else if (t === 9) { e.scale.set(S1 * 1.2, S1 * 1.1 * vis.eyeH, 1); e.rotation.z = -s * .3; }      // 垂眼
  else if (t === 10) { e.scale.set(S1 * 1.3, S1 * .8 * vis.eyeH, 1); e.rotation.z = s * .35; }      // 吊眼
  else if (t === 11) e.scale.set(S1 * 1.5, S1 * 1.5 * vis.eyeH, 1);      // 超大圓眼
  else if (t === 12) e.scale.set(S1 * .6, S1 * .6 * vis.eyeH, 1);      // 小豆眼
  else if (t === 13) e.scale.set(S1 * 1.3, S1 * .7 * vis.eyeH, 1);      // 單眼皮細眼
  else if (t === 7) e.scale.set(S1 * 1.3, S1 * 1.2 * vis.eyeH, 1);      // 半睜呆萌眼（娃娃款）：眼白大、上眼瞼壓下一半，由 13t 的 fxBase 決定眼瞼
  else if (t === 8) e.scale.set(S1 * 1.15, S1 * 1.05 * vis.eyeH, 1);      // 死魚眼：圓而無神、眼瞼半垂
  else if (t === 6) { e.scale.multiplyScalar(1.45); const g = new THREE.Mesh(new THREE.SphereGeometry(.02, 6, 5), mat('#ffffff')); g.position.set(x + .026, .012, .563); head.add(g); }
}
function addFace(head, vis, sk) {      // 眉毛、鼻子、嘴巴
  const bw = vis.brow | 0, hb = vis.aged ? vis.hairCol : (vis.hairCol && lumOf(vis.hairCol) < .55 ? vis.hairCol : '#5a4636');      // 教練（aged）：眉毛跟著灰白髮色
  if (bw) for (const s of [-1, 1]) {
    const w = bw === 5 ? .08 : bw === 2 ? .14 : .12, h = bw === 2 ? .052 : bw === 3 ? .034 : .028, rz = bw === 3 ? s * .3 : bw === 4 ? -s * .2 : bw === 2 ? s * .06 : 0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), mat(hb)); m.position.set(s * .17 * vis.eyeSp, .085 + (vis.eyeH - 1.1) * .06 + (bw === 5 ? .035 : 0), .492); m.rotation.z = rz; m.rotation.y = s * .32; head.add(m);
  }
  const nz = vis.nose | 0, skd = mat(shadeHex(vis.skin, .86)), PI = Math.PI;
  if (nz === 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(.038, 8, 6), skd); m.position.set(0, -.115, .505); head.add(m); }
  else if (nz === 2) { const m = new THREE.Mesh(new THREE.ConeGeometry(.04, .11, 6), skd); m.rotation.x = PI / 2; m.position.set(0, -.1, .52); head.add(m); }
  else if (nz === 3) { const m = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), skd); m.scale.set(1.7, 1, 1); m.position.set(0, -.12, .505); head.add(m); }
  else if (nz === 4) { const m = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), skd); m.scale.set(1, 2.2, 1); m.position.set(0, -.05, .51); head.add(m); }
  const mo = vis.mouth | 0, mc = mat('#8a2f2f');
  if (mo && vis.beard !== 2) {
    if (mo === 1) { const m = new THREE.Mesh(new THREE.TorusGeometry(.075, .013, 5, 12, PI), mc); m.rotation.z = PI; m.position.set(0, -.235, .452); head.add(m); }
    else if (mo === 2) { const m = new THREE.Mesh(new THREE.BoxGeometry(.13, .02, .02), mc); m.position.set(0, -.27, .452); head.add(m); }
    else if (mo === 3) { const m = new THREE.Mesh(new THREE.CircleGeometry(.095, 14, PI, PI), mat('#5a1c1c')); m.position.set(0, -.235, .455); head.add(m); const t = new THREE.Mesh(new THREE.PlaneGeometry(.15, .03), mat('#ffffff')); t.position.set(0, -.25, .457); head.add(t); }
    else if (mo === 4) { const m = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 5, 12, PI * .7), mc); m.rotation.z = PI + .35; m.position.set(.03, -.24, .452); head.add(m); }
    else if (mo === 5) { const m = new THREE.Mesh(new THREE.TorusGeometry(.03, .011, 5, 10), mc); m.position.set(0, -.27, .452); head.add(m); }
  }
}
function addExtras(rig, vis, suit) {      // 項鍊（胸前金鍊＋墜飾）、護腕（色彩用 vis.accCol）
  if (suit) return; const ac = mat(vis.accCol || '#e8c040');
  if (vis.necklace) { const zf = .29 * vis.w * vis.d + .012, ch = new THREE.Mesh(new THREE.TorusGeometry(.13, .012, 6, 16, Math.PI), ac); ch.rotation.z = Math.PI; ch.position.set(0, 1.06, zf); rig.body.add(ch); const pd = new THREE.Mesh(new THREE.SphereGeometry(.036, 8, 6), ac); pd.position.set(0, .93, zf + .006); rig.body.add(pd); }
  if (vis.wristband) for (const a of [rig.armL, rig.armR]) { const wr = new THREE.Mesh(new THREE.CylinderGeometry(.108, .104, .075, 8), ac); wr.position.y = -.43; a.add(wr); }
}
/* ===== v1.1.99：揮棒變化＋揮空反應。每次揮棒隨機抽一種「揮棒型」（SWV），揮空時再抽一種「揮空反應」（WRS）。
   只動身體／腿／手臂（擊球點前棒子路徑 th/tl/by 完全不變，擊球判定不受影響）；用自己的視覺亂數，不吃 Math.random（連線時是共用種子）。 ===== */
let _vsw = (Date.now() ^ 0x9e3779b9) >>> 0 || 1; function vRnd() { _vsw ^= _vsw << 13; _vsw >>>= 0; _vsw ^= _vsw >> 17; _vsw ^= _vsw << 5; _vsw >>>= 0; return _vsw / 4294967296; }
const SWV_Z = { n: 'std', fin: 1, lean: 0, kick: 1, step: 0, dip: 0, hop: 0, arm: 1, rel: 0, wide: 0 };
const SWV = [      // w＝抽中權重；fin＝送棒幅度、kick＝前腳抬高、step＝前腳多跨、dip＝重心多沉、arm＝手臂送出幅度、rel＝單手放開、wide＝雙腳張開
  { w: 26, n: 'std' },
  { w: 14, n: 'compact', fin: .6, kick: .45, arm: .7, step: -.04 },
  { w: 14, n: 'full', fin: 1.3, kick: 1.25, arm: 1.2, lean: .04 },
  { w: 11, n: 'uppercut', fin: 1.15, lean: -.1, dip: .05, arm: 1.1 },
  { w: 9, n: 'lunge', step: .2, dip: .05, lean: .07, kick: .6 },
  { w: 9, n: 'oneHand', fin: 1.15, rel: 1 },
  { w: 8, n: 'hop', hop: .07, kick: 1.3, fin: 1.05 },
  { w: 9, n: 'wide', wide: .16, dip: .07, kick: .3, fin: 1.0 }].map(o => Object.assign({}, SWV_Z, o));
const WRS_Z = { n: 'spin', th: .9, tl: .3, by: .7, lean: .08, leg: .12, hop: 0, fin: 1, rel: 0, pw: 1, hx: .1, hs: 0, hf: 0, hyo: 0, rbx: 0, ry: 0, ra: 0, dur: .85 };
const WRS = [      // 揮空反應（原本每次都是「整個身體前傾約 66° 差點摔倒」，現在改成下列多種、前傾最多約 22°）
  { w: 16, n: 'spin', th: 1.1, by: .9, lean: .08, leg: .12, hx: .1, dur: .85 },                                   // 順勢轉一圈，站穩
  { w: 16, n: 'shake', th: .5, by: .35, lean: .1, leg: 0, hx: .15, hs: .5, hf: 2.2, dur: 1.05 },                   // 站直搖頭苦笑
  { w: 11, n: 'stagger', th: .7, by: .5, lean: .38, leg: .32, hx: .12, dur: .95 },                                // 踉蹌向前跨一步
  { w: 10, n: 'hop', th: .9, by: .6, lean: -.12, leg: .1, hop: .08, hx: .05, dur: .9 },                           // 往後跳一小步
  { w: 11, n: 'oneHand', th: 1.4, tl: .5, by: .8, lean: .1, leg: .1, rel: 1, hx: .08, dur: 1 },                   // 單手放開、單手把棒甩出去
  { w: 10, n: 'slump', th: .3, by: .2, lean: .16, leg: .05, hx: .35, hs: .12, hf: 1.2, rbx: .22, ry: -.1, ra: -.18, dur: 1.25 },  // 垂肩洩氣、低頭
  { w: 11, n: 'check', th: 0, tl: .1, by: 0, lean: .05, leg: 0, fin: .5, pw: .6, hx: .12, hyo: .35, dur: .72 },   // 急停收棒、瞄一眼
  { w: 15, n: 'glance', th: .6, by: .5, lean: .06, leg: .05, hx: .02, hyo: .6, dur: 1.0 }].map(o => Object.assign({}, WRS_Z, o));
function pickW(list, avoidN) { let t = 0; for (const o of list) if (o.n !== avoidN) t += o.w; let x = vRnd() * t; for (const o of list) { if (o.n === avoidN) continue; x -= o.w; if (x <= 0) return o; } return list[0]; }
function pickSwingVar(r) { const v = pickW(SWV, r._lastSv); r._lastSv = v.n; const j = () => .92 + vRnd() * .16; return Object.assign({}, v, { fin: v.fin * j(), kick: v.kick * j(), arm: v.arm * j() }); }      // 同一個人連續兩次不會抽到同一型；再各加 ±8% 小亂數
function pickWhiffReact(r) { const v = pickW(WRS, r._lastWr); r._lastWr = v.n; return Object.assign({}, v, { dur: v.dur * (.92 + vRnd() * .16) }); }
const BS_DEF = { fsp: .22, yaw: -.45, lean: .1, crouch: .12, llx: -.1, lrx: .12, hd: 0, spread: .5, hy: 0, bth: -2.8, btl: .95, wag: .03, wagF: 3, tap: 0, tapF: 2, kick: 0, ld: .25, cth: 0, up: 0, cby: 0, fin: 1, finT: 1, rel: 0 };
const PS_DEF = { ab: .1, lift: 1, twist: .6, lean: 1, stride: 1, hi: 0, tilt: 0, tempo: 1 };
function batStyle(key) {      // 每位打者的預備動作與揮棒習慣
  const r = mkRng(hashStr('bat:' + key) ^ 0xc2b2ae35), R = (a, b) => a + (b - a) * r();
  return { fsp: R(.18, .3), yaw: R(-.7, -.25), lean: R(.02, .32), crouch: R(.1, .2), llx: R(-.3, .06), lrx: R(0, .32), hd: R(-.2, .22), spread: R(.38, .62), hy: R(.15, .4),
    bth: R(-3.0, -2.55), btl: R(.6, 1.25), wag: R(.015, .11), wagF: R(1.8, 5.2), tap: r() < .4 ? R(.4, 1) : 0, tapF: R(1.4, 2.6), kick: r() < .35 ? R(.45, 1) : R(0, .2),
    ld: R(.14, .4), cth: R(-.14, .14), up: R(-.03, .2), cby: R(-.1, .14), fin: R(.85, 1.2), finT: R(.8, 1.2), rel: r() < .4 ? R(.5, 1) : 0 };
}
function pitStyle(key) {      // 每位投手的投球姿勢：出手角度、抬腿高度、扭轉、前傾、跨步、雙手舉過頭、節奏
  const r = mkRng(hashStr('pit:' + key) ^ 0x85ebca6b), R = (a, b) => a + (b - a) * r(), k = r();
  const ab = k < .42 ? R(0, .12) : k < .8 ? R(.25, .5) : k < .94 ? R(.55, .78) : R(.85, 1.0);
  return { ab, lift: R(.75, 1.55), twist: R(.35, .95), lean: R(.68, 1.0), stride: R(.82, 1.2), hi: r() < .28 ? R(.5, 1) : 0, tilt: R(-.1, .1), tempo: R(.93, 1.1) };
}
const SIG_KINDS = ['highkick', 'rocker', 'turn', 'toetap', 'pump', 'sway', 'pause', 'quick'];
const SIG_DUR = { highkick: .9, rocker: 1.0, turn: .95, toetap: .75, pump: .85, sway: .85, pause: .95, quick: .4 };
function pitSig(p) {      // 每位投手固定一種「招牌預備動作」（高抬腿／後仰搖擺／轉身背對／點腳尖／雙臂上舉／左右搖晃／停頓／快速抬腳），投球前先做，讓打者知道要投了
  if (p._sig) return p._sig; const r = mkRng(hashStr('sig:' + (p.name || 'p')) ^ 0x9e3779b1), R = (a, b) => a + (b - a) * r();
  p._sig = { kind: SIG_KINDS[Math.floor(r() * SIG_KINDS.length)], amp: R(.75, 1.25), d: R(.85, 1.2), n: 2 + Math.floor(r() * 2) }; return p._sig;
}
const NUMTEX = {};
function numTex(n, fg, ol) { const k = n + fg + ol; return NUMTEX[k] || (NUMTEX[k] = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = '900 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = ol; g.strokeText(String(n), 32, 35); g.fillStyle = fg; g.fillText(String(n), 32, 35); })); }
function lumOf(c) { try { const h = String(c).replace('#', ''), v = h.length === 3 ? h.split('').map(x => parseInt(x + x, 16)) : [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); const l = (v[0] * .3 + v[1] * .59 + v[2] * .11) / 255; return isNaN(l) ? .5 : l; } catch (e) { return .5; } }
const SHO_GEO = new THREE.SphereGeometry(.118, 10, 8), SLV_GEO = new THREE.CylinderGeometry(.098, .09, .27, 8), SOCK_GEO = new THREE.CylinderGeometry(.127, .117, .27, 10), RING_GEO = new THREE.CylinderGeometry(.13, .13, .03, 10),
  STRIPE_GEO = new THREE.BoxGeometry(.026, .5, .07), SOLE_GEO = new THREE.BoxGeometry(.255, .035, .4), PEL_GEO = new THREE.CylinderGeometry(.285, .27, .2, 14), COLLAR_GEO = new THREE.TorusGeometry(.2, .036, 8, 32), FLAP_GEO = new THREE.BoxGeometry(.09, .22, .3),
  BUCKLE_GEO = new THREE.BoxGeometry(.1, .07, .03), WRIST_GEO = new THREE.CylinderGeometry(.104, .1, .06, 8), LOGO_GEO = new THREE.CircleGeometry(.09, 14), NUM_GEO = new THREE.PlaneGeometry(.36, .36), WEB_GEO = new THREE.BoxGeometry(.2, .05, .12);
function addGear(rig, o, vis, jc, pc, sk, vkey, suit) {      // 球衣領口與背號、長袖內衣、球襪、褲側線、鞋底、腰帶扣、帽徽、護腕、打擊手套、耳罩…
  const sc = mat(o.cap || o.jersey), wh = mat('#f4f4f4'), hR = mkRng(hashStr('gear:' + vkey) ^ 0x51ed270b), body = rig.body, zf = .29 * vis.w * vis.d;
  for (const a of [rig.armL, rig.armR]) a.add(new THREE.Mesh(SHO_GEO, jc));      // 圓肩：手臂與軀幹接合更自然
  { const pel = new THREE.Mesh(PEL_GEO, pc); pel.position.y = .5; pel.scale.set(vis.w, 1, vis.w * vis.d); body.add(pel); }      // 骨盆：腿與上身永遠連在一起
  if (suit) return;
  for (const a of [rig.armL, rig.armR]) { const sl = new THREE.Mesh(SLV_GEO, sc); sl.position.y = -.37; a.add(sl); }      // 長袖內衣袖口
  for (const l of [rig.legL, rig.legR]) {
    const sock = new THREE.Mesh(SOCK_GEO, sc); sock.position.y = -.41; l.add(sock); const ring = new THREE.Mesh(RING_GEO, wh); ring.position.y = -.31; l.add(ring);      // 球襪＋白色環
    const st = new THREE.Mesh(STRIPE_GEO, sc); st.position.set((l === rig.legL ? -1 : 1) * .126, -.2, 0); l.add(st);      // 褲側線
    // v1.6.30：移除長方體白色鞋底（SOLE_GEO 會在鞋底露出一整塊白色長方形）；鞋底改由貼合鞋形的 GEO.sole 負責
  }
  { const bk = new THREE.Mesh(BUCKLE_GEO, mat('#d9b44a')); bk.position.set(0, .6, zf + .01); body.add(bk); }
  { const cl = new THREE.Mesh(COLLAR_GEO, sc); cl.rotation.x = Math.PI / 2; cl.position.y = 1.165; cl.scale.set(vis.w, vis.w * vis.d, 1); body.add(cl); const pk = new THREE.Mesh(new THREE.BoxGeometry(.035, .5, .02), wh); pk.position.set(0, .92, zf + .004); body.add(pk); }      // 領口＋前排扣
  if (!o.bare) { const lg = new THREE.Mesh(LOGO_GEO, wh); lg.position.set(0, .2, .522); rig.head.add(lg); }      // 帽徽
  if (!o.catcher && !o.ump && o.pl && o.pl.num != null && o.pl.num !== '') { const dark = lumOf(o.jersey) > .62, pl = new THREE.Mesh(NUM_GEO, new THREE.MeshLambertMaterial({ map: numTex(o.pl.num, dark ? (o.cap || '#222') : '#ffffff', dark ? '#ffffff' : '#111111'), transparent: true })); pl.position.set(0, .9, -(zf + .008)); pl.rotation.y = Math.PI; pl.scale.set(vis.w, 1, 1); body.add(pl); }      // 背號
  if (hR() < .55) { const wr = new THREE.Mesh(WRIST_GEO, hR() < .5 ? wh : mat('#1b1b20')); wr.position.y = -.5; (hR() < .5 ? rig.armL : rig.armR).add(wr); }      // 護腕
  if (o.helmet) { const fl = new THREE.Mesh(FLAP_GEO, rig.head.children.find(c => c.material && c.material.shininess) ? rig.head.children.find(c => c.material && c.material.shininess).material : jc); fl.position.set(.535, -.03, .02); rig.head.add(fl); }      // 打擊頭盔耳罩
  if (o.bat) for (const a of [rig.armL, rig.armR]) { const hd = a.children.find(c => c.geometry === GEO.hand); if (hd) hd.material = mat(hR() < .6 ? '#1b1b20' : (o.cap || '#1b1b20')); }      // 打擊手套
}
function addCatcherGear(rig, vis, col) {      // 捕手護具：面罩、護胸、護膝護脛
  const dk = mat('#23262e'), cm = mat(col || '#2a3a6a'), B = (w, h, d, m, x, y, z, par) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); par.add(b); return b; };
  B(.68 * vis.w, .6, .3, cm, 0, .9, .17, rig.body); B(.08, .56, .03, dk, 0, .9, -.3, rig.body).rotation.z = .55; B(.08, .56, .03, dk, 0, .9, -.3, rig.body).rotation.z = -.55;
  for (const l of [rig.legL, rig.legR]) { B(.23, .4, .14, cm, 0, -.33, .13, l); B(.21, .13, .17, dk, 0, -.09, .14, l); }
  const mk = new THREE.Group(); for (let i = 0; i < 3; i++) B(.6, .03, .05, dk, 0, -.2 + i * .14, .52, mk); for (const x of [-.18, 0, .18]) B(.03, .46, .05, dk, x, -.02, .53, mk); rig.head.add(mk);
  const tr = new THREE.Mesh(new THREE.TorusGeometry(.535, .028, 6, 18), dk); tr.rotation.x = Math.PI / 2; tr.position.y = .04; rig.head.add(tr);
  if (rig.glove) rig.glove.scale.setScalar(1.35);
}
function addUmpGear(rig, vis) {      // 主審護胸（v1.1.98：頭頂的灰色面罩／條狀物已移除，不再顯示）
  const dk = mat('#2b2b33'); const b = new THREE.Mesh(new THREE.BoxGeometry(.64 * vis.w, .55, .26), dk); b.position.set(0, .9, .15); rig.body.add(b);
}
function addJoints(rig, o) {      // 把手臂拆成「上臂＋前臂（手肘）」、腿拆成「大腿＋小腿（膝蓋）」；前臂帶著手／護腕／袖口，小腿帶著球襪／鞋。肢體總長與原本完全相同，沒有彎曲時看起來跟舊版一樣
  for (const a of [rig.armL, rig.armR]) {
    const m0 = a.children.find(c => c.geometry === GEO.arm); if (!m0) continue;
    const fa = new THREE.Group(); fa.position.y = -.25; a.add(fa);
    m0.geometry = UARM_GEO; m0.position.y = -.125;
    const fm = new THREE.Mesh(FARM_GEO, m0.material); fm.position.y = -.125; fa.add(fm); fa.add(new THREE.Mesh(ELB_GEO, m0.material));
    for (const c of a.children.slice()) { if (c === fa || c === m0 || c === rig.glove) continue; if (c.position.y <= -.3) { a.remove(c); c.position.y += .25; fa.add(c); } }
    a._fa = fa;
  }
  for (const l of [rig.legL, rig.legR]) {
    const m0 = l.children.find(c => c.geometry === GEO.leg); if (!m0) continue;
    const ka = new THREE.Group(); ka.position.y = -.275; l.add(ka);
    m0.geometry = THIGH_GEO; m0.position.y = -.1375;
    const sm = new THREE.Mesh(SHIN_GEO, m0.material); sm.position.y = -.1375; ka.add(sm); ka.add(new THREE.Mesh(KNEE_GEO, m0.material));
    for (const c of l.children.slice()) { if (c === ka || c === m0) continue; if (c.position.y <= -.3) { l.remove(c); c.position.y += .275; ka.add(c); } else if (c.geometry === STRIPE_GEO) { c.scale.y = .55; c.position.y = -.14; } }
    l._ka = ka;
  }
}
function makeChibi(o) {
  const suit = !!(o.pl && o.pl.suit), vkey = o.pl ? o.pl.name : 'x' + Math.random(), vis = o.vis || visFor(vkey), root = new THREE.Group(), jc = mat(suit ? '#141a2a' : o.jersey), pc = mat(suit ? '#10151f' : (o.pants || '#f4f4f4')), sk = mat(o.skin || vis.skin), cc = mat(o.cap || o.jersey);
  const bare = !suit && vis.hatMode === 'bare', shw = vis.sw || 1;      // 角色的帽子設定：std 標準（打擊戴頭盔）／cap 不戴頭盔（打擊也戴球帽）／bare 全程不戴
  if (!suit && o.helmet && (vis.hatMode === 'cap' || vis.hatMode === 'visor' || bare)) o = Object.assign({}, o, { helmet: false });      // visor＝遮陽帽圈（只有帽簷＋頭帶，髮型全露；由 13t2 把帽頂藏起來）
  if (bare) o = Object.assign({}, o, { bare: true });
  const sh = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .04; sh.scale.set(1.8, 1.8, 1); root.add(sh);
  const body = new THREE.Group(); root.add(body);
  const torso = new THREE.Mesh(GEO.torso, jc); torso.position.y = .86; body.add(torso); torso.scale.set(vis.w * shw, 1, vis.w * vis.d);
  if (vis.belly > .02) { const bl = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 10), jc); bl.scale.set(vis.w * .95, .75, .8 + vis.belly * 2); bl.position.set(0, .78, .08); body.add(bl); }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(.285, .285, .1, 32), mat(suit ? '#0b0b0e' : (o.belt || '#222'))); belt.position.y = .6; body.add(belt); belt.scale.set(vis.w, 1, vis.w * vis.d);
  if (suit) {      // 正式西裝：白襯衫、深色翻領、紅領帶、金色口袋巾
    const zf = .29 * vis.w * vis.d, M = (w, h, d, c, x, y, z, rz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); if (rz) m.rotation.z = rz; body.add(m); return m; };
    M(.24, .48, .03, '#f7f7fb', 0, .92, zf + .004);
    M(.095, .5, .04, '#141a2a', .125, .92, zf + .016, -.2); M(.095, .5, .04, '#141a2a', -.125, .92, zf + .016, .2);
    M(.065, .38, .03, '#b0132b', 0, .86, zf + .024); M(.09, .08, .04, '#b0132b', 0, 1.07, zf + .026);
    M(.075, .04, .035, '#f2c14e', .19, .98, zf + .026);
  }
  const head = new THREE.Group(); head.position.y = 1.62; body.add(head); head.scale.setScalar(vis.hs * (o.bat ? .86 : 1)); if (o.bat) head.position.y = 1.6;      // 打者：頭小一點、不再陷進肩膀
  head.add(new THREE.Mesh(GEO.head, sk));
  for (const s of [-1, 1]) { const e = new THREE.Mesh(GEO.eye, mat('#1a1a1a')); e.position.set(s * .17 * vis.eyeSp, -.02, .485); e.scale.set(vis.eyeS, vis.eyeS * vis.eyeH, 1); head.add(e); eyeVariant(head, e, s, vis, sk); if (vis.blush !== false) { const ch = new THREE.Mesh(GEO.cheek, new THREE.MeshBasicMaterial({ color: 0xff9a9a, transparent: true, opacity: .55 })); ch.position.set(s * .3, -.12, .42); ch.lookAt(s * .6, -.12, 1.2); head.add(ch); } }
  addFace(head, vis, sk); if (vis.aged) addAgedFace(head, vis);
  const capm = new THREE.Mesh(o.helmet ? GEO.helm : GEO.cap, o.helmet ? new THREE.MeshPhongMaterial({ color: o.cap || o.jersey, shininess: 80 }) : cc); capm.rotation.x = -.1; capm.position.y = .03; head.add(capm);
  const brim = new THREE.Mesh(GEO.brim, o.helmet ? capm.material : cc); brim.position.set(0, .13, .5); brim.rotation.x = .12; head.add(brim); if (suit || bare) { capm.visible = false; brim.visible = false; } addHairEars(head, vis, bare);
  const mkLimb = (x, y, geo, len, m, hand) => { const g = new THREE.Group(); g.position.set(x, y, 0); const l = new THREE.Mesh(geo, m); l.position.y = -len / 2; g.add(l); if (hand) { const h = new THREE.Mesh(GEO.hand, sk); h.position.y = -len - .02; g.add(h); } return g; };
  const armL = mkLimb(.4, 1.12, GEO.arm, .5, jc, true), armR = mkLimb(-.4, 1.12, GEO.arm, .5, jc, true); body.add(armL, armR); { const sx = .3 * vis.w * shw + .1; armL.position.x = sx; armR.position.x = -sx; for (const a of [armL, armR]) a.scale.set(vis.aw, vis.al, vis.aw); }
  const legL = mkLimb(-.17, .56, GEO.leg, .55, pc), legR = mkLimb(.17, .56, GEO.leg, .55, pc); root.add(legL, legR); { const lx = .17 * (.85 + .15 * vis.w); legL.position.x = -lx; legR.position.x = lx; for (const l of [legL, legR]) l.scale.set(vis.lw, vis.ll, vis.lw); }
  for (const l of [legL, legR]) { const s = new THREE.Mesh(GEO.shoe, mat(['#1d1d22', '#1d1d22', '#1d1d22', '#f2f2f2', '#b31b1b', '#16306a'][hashStr('shoe:' + vkey) % 6])); s.position.set(0, -.56, .06); l.add(s); const so = new THREE.Mesh(GEO.sole, mat('#ececec')); so.position.set(0, -.56, .06); l.add(so); }
  let legBase = null, bodyY = 0; if (o.bat) { const sy = vis.ll * 1.18, y0 = .55 * sy + .01; for (const l of [legL, legR]) { l.position.y = y0; l.scale.y = sy; } legBase = { y0, sy }; bodyY = y0 - .56; }      // 打者：腿加長約 18%，上半身整體抬高；蹲低時腿縮短＝膝蓋彎曲
  let gloveM = null, bat = null;
  if (o.glove) { gloveM = new THREE.Mesh(GEO.glove, mat(['#8a5a2a', '#6b3f1d', '#a8742f', '#2a2a30', '#9a2a22', '#1f3a6a', '#c28a3a'][hashStr('glove:' + vkey) % 7])); gloveM.position.set(0, -.58, .1); armL.add(gloveM); const wb = new THREE.Mesh(WEB_GEO, mat('#3a2412')); wb.position.set(0, .12, .06); gloveM.add(wb); }
  let batTilt = null;
  if (o.bat) {
    bat = new THREE.Group(); batTilt = new THREE.Group(); bat.add(batTilt);
    const bm = new THREE.Group(); bm.rotation.z = -Math.PI / 2; batTilt.add(bm);          // bat extends along +x of the tilt group
    const bw = new THREE.Mesh(HD.batGeo(), HD.batMat); bm.add(bw); body.add(bat);      // v1.3.0：車床整根球棒（圓頂頂端、握把膠帶、圓球底），取代原本三段平頂圓柱
  }
  root.scale.setScalar((o.scale || 1) * vis.h);
  const rig = { root, body, head, torso, armL, armR, legL, legR, bat, batTilt, glove: gloveM, anim: null, t: 0, run: 0, side: 1, baseY: 0, fade: 1, vis, bs: batStyle(vkey), ps: pitStyle(vkey), legBase, bodyY };
  rig.mats = [];
  try { addGear(rig, o, vis, jc, pc, sk, vkey, suit); addExtras(rig, vis, suit); if (o.catcher) addCatcherGear(rig, vis, o.cap || o.jersey); if (o.ump) addUmpGear(rig, vis); addJoints(rig, o); } catch (e) { console.error(e); }
  return rig;
}
// ----- animations -----
// 左打者整個身體是鏡像（body.scale.x=-1），身體轉動方向（轉體／側傾）也要反向，否則會往反方向轉、揮棒軌跡變形
function jointPose(r, p) {      // p.ale／p.are＝左／右手肘彎曲（弧度，越大越彎、前臂往前抬）；p.lke／p.rke＝左／右膝彎曲（小腿往後折）
  const aL = r.armL._fa, aR = r.armR._fa, lL = r.legL._ka, lR = r.legR._ka;
  if (aL) aL.rotation.x = -(p.ale || 0); if (aR) aR.rotation.x = -(p.are || 0);
  if (lL) lL.rotation.x = p.lke || 0; if (lR) lR.rotation.x = p.rke || 0;
  if (r.glove && aL && !r._gOff) {      // 手套掛在上臂座標上；手肘彎曲時讓手套繞手肘跟著前臂走（v1.1.27：左投止滑粉時手套暫時掛在右臂 r._gR，跟著右肘）
    if (!r._gj) r._gj = r.glove.position.clone();
    const e = -((r._gR ? p.are : p.ale) || 0); if (e !== 0 || r._gjOn) { const c = Math.cos(e), s = Math.sin(e), dy = r._gj.y + .25, dz = r._gj.z; r.glove.position.set(r._gj.x, -.25 + dy * c - dz * s, dz * c + dy * s); r.glove.rotation.x = e; r._gjOn = e !== 0; }
  }
}
function gloveToArm(r, right) {      // 把手套換到右臂（左投止滑粉：拿球的是左手，手套要在右手上）／換回左臂
  if (!r || !r.glove) return; const to = right ? r.armR : r.armL; r._gR = !!right; if (r._gj) r.glove.position.copy(r._gj); r.glove.rotation.x = 0; r._gjOn = false; if (r.glove.parent !== to) to.add(r.glove);
}
function setRigPose(r, p) { jointPose(r, p); const sg = r.side < 0 ? -1 : 1; r.body.rotation.set(p.bx || 0, (p.by || 0) * sg, (p.bz || 0) * sg);let yy = p.y || 0; if (p.sq) yy = Math.max(yy, SQ_HIP - HIP_Y * Math.cos(p.bx || 0) - (r.bodyY || 0)); r.body.position.y = yy + (r.bodyY || 0);      // p.sq＝深蹲姿：骨盆最低只能到「大腿水平＋小腿貼地」能撐住的高度（不再坐進地裡）
 r.armL.rotation.set(p.alx || 0, 0, p.alz || 0); r.armR.rotation.set(p.arx || 0, 0, p.arz || 0); r.legL.rotation.x = p.llx || 0; r.legR.rotation.x = p.lrx || 0; r.legL.rotation.z = p.llz || 0; r.legR.rotation.z = p.lrz || 0;
  if (!r.legBase && r.vis) { r.legL.scale.y = r.vis.ll * (1 - .45 * (p.llk || 0)); r.legR.scale.y = r.vis.ll * (1 - .45 * (p.lrk || 0));
    const up = Math.max(0, p.y || 0), jk = clamp((up - .12) * 3, 0, 1);      // 跳躍：雙腿跟著身體離地，空中收膝、前後微擺（不再留在地面）
    r.legL.position.y = r.legR.position.y = .56 + up; if (jk > 0) { r.legL.rotation.x -= .5 * jk; r.legR.rotation.x -= .3 * jk; r.legL.scale.y *= 1 - .22 * jk; r.legR.scale.y *= 1 - .22 * jk; } }      // 抬腿時小腿收起（膝蓋彎曲）
  if (r.legBase) { const cr = clamp(-(p.y || 0), 0, .4), y0 = r.legBase.y0; r.legL.position.y = r.legR.position.y = y0 - cr + Math.max(0, p.y || 0); r.legL.scale.y = r.legR.scale.y = r.legBase.sy * (y0 - cr) / y0; } r.head.rotation.set(p.hx || 0, p.hy || 0, p.hz || 0); followHip(r, p); groundRig(r); }
/* ---------- 髖部跟隨：腿的髖關節永遠接在骨盆上 ----------
   舊版身體是繞「腳底原點」前傾／側傾／倒下，但雙腿固定在原地不動：揮棒收尾（上身前傾約 .5～.8 弧度）、撲壘、滑壘、倒地時，骨盆被轉到離腿 .3～.7 的地方，看起來「腳跟身體脫離」。
   現在每次擺完姿勢：① 腿的支點（髖）移到骨盆實際位置（水平＋傾斜造成的下沉；蹲低造成的重疊照舊）；② 腿跟著身體傾斜角度一起傾斜（輕微前傾約 65%，倒地／撲壘等大角度 100%＝身體與腿連成一直線），
   腳因此仍大致留在原處，且腿一定接在身體上。打者的上半身與球棒座標完全不動（揮棒與擊球點同步不受影響），只有下半身跟上來。 */
const _hipV = new THREE.Vector3(), HIP_Y = .56, SQ_HIP = .32;
/* ---------- 蹲姿腿部 IK（v1.2.1）：捕手／野手蹲低時，髖跟著骨盆降到實際位置，大腿前抬、膝蓋彎曲，鞋底平貼地面 ----------
   舊版蹲低只把上半身往下壓，腿的髖關節仍留在站姿高度並整條向前轉，骨盆直接沉進土裡、腳被埋住。
   現在：以骨盆當髖點，用兩段式 IK（大腿 .275、膝到鞋底 .3675，乘上腿長比例）解大腿角與膝彎，腳底固定在髖前方約 .1 的地面上。 */
function squatIK(r, p) {
  const b = r.body; b.updateMatrix(); _hipV.set(0, HIP_Y, 0).applyMatrix4(b.matrix);
  for (const lg of [r.legL, r.legR]) {
    const s = lg.scale.y, L1 = .275 * s, L2 = .3675 * s, sx = lg === r.legL ? -1 : 1;
    lg.position.set(sx * r._hx0 + _hipV.x, _hipV.y, _hipV.z);
    const dy = .012 - _hipV.y, dz = (p.fz == null ? .1 : p.fz), D = clamp(Math.hypot(dy, dz), Math.abs(L1 - L2) + .03, (L1 + L2) * .995);
    const K = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1)), G = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
    lg.rotation.set(Math.atan2(-dz, -dy) - G, 0, 0); lg._ka.rotation.x = K;
  }
}
function followHip(r, p) {
  const b = r.body, L = r.legL, R = r.legR; if (!b || !L || !R) return;
  if (r._hx0 == null) { r._hx0 = Math.abs(R.position.x); r._hz0 = R.position.z; }
  b.updateMatrix(); _hipV.set(0, HIP_Y, 0).applyMatrix4(b.matrix);
  const bx = b.rotation.x, bz = b.rotation.z, dx = _hipV.x, dz = _hipV.z, dyT = _hipV.y - (b.position.y + HIP_Y);      // 傾斜造成的位移（不含蹲低）
  const tl = Math.max(Math.abs(bx), Math.abs(bz)), kb = clamp((tl - .75) / .4, 0, 1), f = .65 + .35 * kb * kb * (3 - 2 * kb);
  L.position.x = -r._hx0 + dx; R.position.x = r._hx0 + dx; L.position.z = R.position.z = r._hz0 + dz;
  L.position.y += dyT; R.position.y += dyT;
  if (!r.legBase && kb > 0) { const ex = kb * (_hipV.y - L.position.y); L.position.y += ex; R.position.y += ex; }      // 倒地／撲壘／滑壘等大角度：髖也跟著降到骨盆高度（腿接在躺下的身體上）
  L.rotation.x += bx * f; R.rotation.x += bx * f; L.rotation.z += bz * f; R.rotation.z += bz * f;
  if (p.sq && L._ka && R._ka && !r.legBase) squatIK(r, p);      // 蹲姿：髖跟著骨盆下降、膝蓋彎曲，雙腳平貼地面
  if (r.legBase) {      // 打者：腿縮放讓腳底回到原本高度（傾斜時腿的垂直長度變短，不讓腳懸空）
    const lb = r.legBase, cr = clamp(-(p.y || 0), 0, .4), pv0 = lb.y0 - cr, F = pv0 - .6425 * lb.sy * (pv0 / lb.y0), ca = Math.max(.35, Math.cos(bx * f) * Math.cos(bz * f));
    const sc = clamp((L.position.y - F) / (.6425 * ca), .4 * lb.sy, 1.6 * lb.sy); L.scale.y = R.scale.y = sc;
  }
}
/* ---------- 落地修正：不論身高、腿長、打者加長腿、滑壘／撲壘／蹲低等任何姿勢，雙腳與身體都不會陷進地面 ----------
   舊版腿的支點固定在 .56，但鞋底底部在 -.64（×腿長比例），站著就陷進地面約 .08～.14，蹲低／滑壘更深。
   每次擺姿勢後，用鞋底四角算「腳」的最低點、用骨盆／軀幹上下圓盤／頭／雙手／手套算「身體」的最低點：
   ① 腳陷進去 → 身體＋雙腿一起往上補到鞋底剛好貼地；② 身體（滑壘、撲壘、倒地等）比腳陷得更深 → 只把身體再往上補，腿不跟著懸空。 */
const _gp = new THREE.Vector3();
const _SOLE = [[-.125, -.6425, -.14], [.125, -.6425, -.14], [-.125, -.6425, .26], [.125, -.6425, .26]];
const _DISK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function rigLowest(r, out) {      // 回傳（腳、身體）在人物座標系的最低高度；人物原點＝地面
  r.body.updateMatrix(); r.legL.updateMatrix(); r.legR.updateMatrix(); r.armL.updateMatrix(); r.armR.updateMatrix();
  let mf = 1e9, mb = 1e9;
  for (const lg of [r.legL, r.legR]) { const ka = lg._ka; if (ka) ka.updateMatrix(); for (const q of _SOLE) { _gp.set(q[0], q[1], q[2]); if (ka) { _gp.y += .275; _gp.applyMatrix4(ka.matrix); } _gp.applyMatrix4(lg.matrix); if (_gp.y < mf) mf = _gp.y; } }
  const bm = r.body.matrix, vw = r.vis ? r.vis.w : 1;
  for (const dk of [[.4, .27 * vw], [.55, .27 * vw], [1.17, .3 * vw]]) for (const q of _DISK) { _gp.set(q[0] * dk[1], dk[0], q[1] * dk[1]).applyMatrix4(bm); if (_gp.y < mb) mb = _gp.y; }
  _gp.set(0, r.head.position.y, 0).applyMatrix4(bm); { const hy = _gp.y - .5 * (r.head.scale.y || 1); if (hy < mb) mb = hy; }
  for (const a of [r.armL, r.armR]) { if (a._fa) { a._fa.updateMatrix(); _gp.set(0, -.27, 0).applyMatrix4(a._fa.matrix); } else _gp.set(0, -.52, 0); _gp.applyMatrix4(a.matrix).applyMatrix4(bm); const hy = _gp.y - .12; if (hy < mb) mb = hy; }
  if (r.glove) { _gp.copy(r.glove.position).applyMatrix4(r.armL.matrix).applyMatrix4(bm); const gy = _gp.y - .2 * (r.glove.scale.x || 1); if (gy < mb) mb = gy; }
  out.f = mf; out.b = mb; return out;
}
/* ---------- 真實頂點落地檢查（v1.2.1）：骨盆圓柱底面、胸甲、手掌、鞋底…用「每個網格最凸出的頂點」算最低點 ----------
   上面的快速估算只看幾個圓盤，骨盆（高 .2、底面在 .4）、捕手護胸／面罩、手掌等會漏掉。姿勢偏低（估算最低點 < .3）才啟動精算，站姿／跑步不增加負擔。 */
const _HDIR = (() => { const a = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) a.push([x, y, z]); return a; })();
const _hullM = new THREE.Matrix4(), _hullV = new THREE.Vector3();
function hullOf(g) {      // 幾何體的極端頂點（26 個方向各取一個），存在幾何體上共用
  if (g._hull) return g._hull; const pa = g.attributes && g.attributes.position, out = []; if (!pa) return (g._hull = out);
  for (const d of _HDIR) { let bi = 0, bv = -1e9; for (let i = 0; i < pa.count; i++) { const v = pa.getX(i) * d[0] + pa.getY(i) * d[1] + pa.getZ(i) * d[2]; if (v > bv) { bv = v; bi = i; } } out.push(pa.getX(bi), pa.getY(bi), pa.getZ(bi)); }
  return (g._hull = out);
}
function hullSets(r) {      // 人物的網格分成「雙腿」與「身體（含手臂、頭、護具；不含球棒）」兩組，只建一次
  if (r._hs) return r._hs; const skip = new Set(), leg = [], body = [];
  if (r.bat) r.bat.traverse(o => skip.add(o));
  const shadowGeoRef = (typeof shadowGeo !== 'undefined') ? shadowGeo : null;
  for (const lg of [r.legL, r.legR]) lg.traverse(o => { if (o.isMesh && !skip.has(o)) { leg.push(o); skip.add(o); } });
  r.body.traverse(o => { if (o.isMesh && !skip.has(o) && o.geometry !== shadowGeoRef) body.push(o); });
  return (r._hs = { leg, body });
}
function paramOK(g, rad, h) {      // 有些幾何體建好後又被 geometry.scale() 縮放過，parameters 已失真：用包圍盒驗證才採用公式
  if (g._pOK !== undefined) return g._pOK; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y;
  return (g._pOK = Math.abs(sx / 2 - rad) < rad * .03 + .002 && (h == null ? Math.abs(sy / 2 - rad) < rad * .03 + .002 : Math.abs(sy - h) < h * .03 + .002) && Math.abs(bb.max.y + bb.min.y) < .01);
}
function hullMin(r, list) {      // 人物座標系中，這組網格的最低高度
  let mn = 1e9;
  for (const o of list) {
    if (!o.visible) continue; let p = o, vis = true; while (p && p !== r.root) { if (p.visible === false) { vis = false; break; } p = p.parent; } if (!vis) continue;
    _hullM.identity(); for (p = o; p && p !== r.root; p = p.parent) { p.updateMatrix(); _hullM.premultiply(p.matrix); }
    const g = o.geometry, e = _hullM.elements, gp = g.parameters;
    if (g.type === 'SphereGeometry' && gp && gp.phiLength > 6.2 && gp.thetaLength > 3.1 && paramOK(g, gp.radius)) { const y = e[13] - gp.radius * Math.hypot(e[1], e[5], e[9]); if (y < mn) mn = y; continue; }      // 整顆球／橢球：中心高度 − 半徑 × y 列長度（任何旋轉都精確）
    if (g.type === 'CylinderGeometry' && gp && gp.thetaLength > 6.2 && paramOK(g, Math.max(gp.radiusTop, gp.radiusBottom), gp.height)) { const hh = gp.height / 2; for (const [sy, rr] of [[-hh, gp.radiusBottom], [hh, gp.radiusTop]]) { const y = e[13] + e[5] * sy - rr * Math.hypot(e[1], e[9]); if (y < mn) mn = y; } continue; }      // 圓柱：上下兩個圓盤的最低點
    const h = hullOf(g); for (let i = 0; i < h.length; i += 3) { const y = _hullV.set(h[i], h[i + 1], h[i + 2]).applyMatrix4(_hullM).y; if (y < mn) mn = y; }
  }
  return mn;
}
const _gl = { f: 0, b: 0 };
function groundRig(r) {
  if (!r || !r.body || !r.legL || !r.legR || !r.armL || !r.armR || !r.head) return;
  rigLowest(r, _gl);
  if (_gl.b < .3) { const hs = hullSets(r); r.root.updateMatrix(); const hb = hullMin(r, hs.body), hf = hullMin(r, hs.leg); if (hb < 1e8) _gl.b = hb; if (hf < 1e8) _gl.f = hf; }      // 姿勢偏低才精算
  const GC = .045;      // 地面實際表面（紅土貼圖層、投手丘頂面、白線）比基準面高約 .04～.06，腳底留 4.5 公分間隙才不會陷進土裡
  const lf = _gl.f < GC ? GC - _gl.f : 0;                                  // 腳要補多少（留 1 公分間隙，避免與地面 z-fighting）
  const lb = Math.max(lf, _gl.b < GC ? GC - _gl.b : 0);                    // 身體要補多少（至少跟腳一樣多）
  if (lb > 0) { r.body.position.y += lb; r.legL.position.y += lb; r.legR.position.y += lb; }      // 身體與雙腿一起抬（滑壘／倒地躺在地上，不讓髖與腿分家）
}
function rigPlay(r, name, dur, opt) { r.anim = { name, t: 0, dur: dur || 1, opt: opt || {} }; }
/* ---------- 捕手接球：手套一定在球最後到達的位置 ----------
   原本 'catch' 動作是固定把左手高舉(-2.4 弧度，接近過頭)並站直，不管球落在哪；球落在下緣時，球在下面、手套卻在上面「接空氣」，
   而且接完 0.3 秒就收手站起來、球卻還停在原處。現在：
   ① solveCatchPose：球飛到一半時，在捕手的實際骨架上掃描「手臂抬起角度／前傾／蹲高」，找出手套最靠近球終點的姿勢（只用 setRigPose＋世界座標，不新增模型）
   ② catcherPose：蹲姿平順過渡到該姿勢；再把手套本體在手臂座標內微調，讓手套中心與球終點完全重合（上限 .34 公尺）
   ③ 接球瞬間手套被球打得往後「頓」一下（球越快越明顯），球跟著手套一起動，然後手套維持在原位直到捕手回傳（hold） */
const _cgT = new THREE.Vector3(), _cgV = new THREE.Vector3();
function solveCatchPose(r, T) {
  if (!r || !r.glove || !r.armL) return null;
  const ck = Math.round(T.y * 25) + ':' + Math.round(T.z * 50); if (r._cgc && r._cgc[ck]) return r._cgc[ck];      // 同一個高度的球解過就直接用（解只跟 y、z 有關；x 由身體左右移動處理）：整場只有前幾球需要實際計算
  if (!r._gBase) r._gBase = r.glove.position.clone(); else r.glove.position.copy(r._gBase);
  const rx = r.root.position.x, best = { c: 1e9, k: 1e9, alx: -1.1, bx: .35, y: -.45, gx: 0 };
  const test = (bx, yy, alx) => {      // 擺姿勢→量手套離球終點多遠（只看 y、z；x 由身體左右移動解決）；稍微偏好原本的蹲姿，所以同樣接得到時不會亂變形
    setRigPose(r, { bx, y: yy, alx, arx: -.55, llx: -.9, lrx: -.9, hx: .1, sq: 1 }); r.root.updateMatrixWorld(true); r.glove.getWorldPosition(_cgV);
    const d = Math.hypot(_cgV.y - T.y, _cgV.z - (T.z + .1)), k = d + .015 * (Math.abs(bx - .35) + Math.abs(yy + .45));
    if (k < best.k) { best.k = k; best.c = d; best.bx = bx; best.y = yy; best.alx = alx; best.gx = _cgV.x - rx; }
  };
  for (const bx of [.35, .1, -.2]) { for (const yy of [-.45, -.6, -.25, 0, .12, .25]) for (let alx = -3.1; alx <= .5; alx += .22) test(bx, yy, alx); if (best.c < .03) break; }      // v1.1.25：加「站起身」(y +.12／+.25)與更大的舉臂角，高球也構得到      // 粗掃
  { const b0 = best.bx, y0 = best.y, a0 = best.alx; for (const db of [-.08, 0, .08]) for (const dy of [-.07, 0, .07]) for (const da of [-.1, 0, .1]) test(b0 + db, y0 + dy, a0 + da); }      // 細修
  setRigPose(r, { bx: .35, alx: -1.1, arx: -.4, llx: -.9, lrx: -.9, y: -.45, sq: 1 });      // 掃描完還原成蹲姿，避免這一幀畫面停在掃描的最後一個姿勢
  (r._cgc || (r._cgc = {}))[ck] = best;
  return best;
}
function catcherPose(r, a, o) {
  const g = o.cg, T = o.T, pre = a.name === 'cset';
  const e = pre ? smx(clamp(a.t / Math.max(.05, a.dur), 0, 1)) : 1, L0 = (x0, x1) => x0 + (x1 - x0) * e;
  setRigPose(r, { bx: L0(.35, g.bx), alx: L0(-1.1, g.alx), arx: L0(-.4, -.55), llx: -.9, lrx: -.9, y: L0(-.45, g.y), hx: .1 * e, sq: 1 });
  const gl = r.glove; if (!gl) return; if (!r._gBase) r._gBase = gl.position.clone();
  let tx = T.x, ty = T.y, tz = T.z, rc = 0;
  if (!pre) {
    const tt = a.t, amp = clamp(((o.kmh || 130) - 100) * .0014, .02, .08);
    rc = amp * Math.min(1, tt / .04) * Math.exp(-tt * 9);                                       // 球打進手套：手套被往後頂一下再回正（有分量的「啪」）
    tz += rc; ty -= rc * .45;
    if (tt > .06 && tt < .32 && tweens.length === 0 && ballMesh.visible && Math.hypot(ballMesh.position.x - T.x, ballMesh.position.y - T.y, ballMesh.position.z - T.z) < .4) ballMesh.position.set(tx, ty, tz);      // 球黏在手套裡跟著動
    if (tt > 2.4) { r.anim = { name: 'crouch', t: 0, dur: 1e9, opt: { hold: true } }; return; }      // 保險：沒人回傳也不會永遠舉著手
  }
  r.root.updateMatrixWorld(true); _cgT.set(tx, ty, tz + .1); r.armL.worldToLocal(_cgT); _cgT.sub(r._gBase);      // 手套中心＝球後方一點點（球在手套口袋前緣，看得到球）
  const L = _cgT.length(); if (L > .6) _cgT.multiplyScalar(.6 / L);      // v1.1.25：手套離肩膀的伸展量上限 .34→.6，球落在邊角時手臂真的會伸出去接
  gl.position.copy(r._gBase).addScaledVector(_cgT, e); r._gOff = true;
}
/* ---------- 揮棒殘影（棒身劃過的白色弧光）＋擊球衝擊環 ---------- */
const SWISH = [], RINGS = [], _swV = new THREE.Vector3();
function swishAdd(r, u) {
  return;      // v1.0.9：不再畫揮棒殘影（白色弧光／煙霧感），改靠身體與手臂動作表現出力揮棒
  if (u < .26 || u > .72 || window.__ff || !r.batTilt || !r.batTilt.children[0] || SWISH.length > 70) return;
  if (r.anim && r.anim.opt && r.anim.opt.whiff) return;      // 揮空不畫白色殘影：靠揮棒姿勢與鏡頭晃動表現「用力揮空」
  const bm = r.batTilt.children[0]; r.root.updateMatrixWorld(true);
  const w = u < .5 ? 1 : 1 - (u - .5) / .22;                                                   // 擊球點最亮，之後漸淡
  for (const yy of [.95, 1.2, 1.45]) {
    _swV.set(0, yy, 0); bm.localToWorld(_swV);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff1d0, opacity: 0 }));
    sp.position.copy(_swV); sp.scale.setScalar(.2 + (yy - .95) * .22); sp.renderOrder = 9; scene.add(sp); SWISH.push({ sp, t: 0, w: Math.max(.2, w) });
  }
}
const ringTex = canvasTex(128, 128, (g, w, h) => { const q = g.createRadialGradient(64, 64, 34, 64, 64, 62); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.62, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
function spawnRing(x, y, z, size, col) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); if (col) sp.material.color.set(col);
  sp.position.set(x, y, z); sp.scale.set(.1, .1, 1); sp.renderOrder = 10; scene.add(sp); RINGS.push({ sp, t: 0, size });
}
function updateSwishRings(dt) {
  for (let i = 0; i < SWISH.length; i++) { const o = SWISH[i]; o.t += dt; const u = o.t / .16; o.sp.material.opacity = Math.max(0, (1 - u) * .55 * o.w); if (u >= 1) { scene.remove(o.sp); o.sp.material.dispose(); SWISH.splice(i, 1); i--; } }
  for (let i = 0; i < RINGS.length; i++) { const o = RINGS[i]; o.t += dt; const u = o.t / .26, e = 1 - Math.pow(1 - Math.min(1, u), 2.4); o.sp.scale.setScalar(.1 + o.size * e); o.sp.material.opacity = Math.max(0, 1 - u) * .85; if (u >= 1) { scene.remove(o.sp); o.sp.material.dispose(); RINGS.splice(i, 1); i--; } }
}
/* ---------- v1.2.0 滑壘／撲壘／撲接 姿勢表（關鍵姿勢相加混合；左右腳對調用 flipP） ---------- */
const FLIP_K = { llx: 'lrx', lrx: 'llx', lke: 'rke', rke: 'lke', alx: 'arx', arx: 'alx', ale: 'are', are: 'ale', alz: 'arz', arz: 'alz', llz: 'lrz', lrz: 'llz' };
function flipP(p) { const o = {}; for (const k in p) { const n = FLIP_K[k]; if (n) o[n] = /z$/.test(k) ? -p[k] : p[k]; else o[k] = p[k]; } return o; }
function poseMix(a) { const o = {}; for (const [w, p] of a) if (w > .0005) for (const k in p) o[k] = (o[k] || 0) + p[k] * w; return o; }
const SLD_S = { bx: -.6, y: -.7, hx: .38, llx: -.62, lke: .06, lrx: -.2, rke: 1.7, lrz: -.28, alx: -2.3, ale: .55, alz: .3, arx: .8, are: .25, arz: -.45 };      // 腳先滑壘：領先腳伸直搆壘、另一腳彎曲壓在下面（勾式）、上身後仰、一手高舉護指一手往後撐地保持平衡
const SLD_P = { bx: .32, y: -.3, hx: -.2, llx: -.95, lke: 1.45, lrx: -.9, rke: 1.55, alx: -.55, ale: .7, arx: -.55, are: .7 };      // 滑完彈起：身體前傾、雙腿深蹲
const DIV_S = { bx: 1.36, y: -.5, hx: -.95, alx: -2.85, ale: .12, alz: .14, arx: -2.85, are: .12, arz: -.14, llx: .25, lke: .75, lrx: .1, rke: .45 };      // 頭部先撲壘：胸口貼地、雙臂前伸、雙腿在後微彎
const DIV_P = { bx: .5, y: -.3, hx: -.35, alx: -.7, ale: 1.0, arx: -.7, are: 1.0, llx: -.8, lke: 1.5, lrx: -.4, rke: 1.7 };      // 撲完雙手撐地、膝蓋收回準備站起
/* ---------- v1.1.25：被球砸中的痛苦動畫 'hbpPain'（依部位＋傷勢 sev 0～1 決定動作；sev 越高倒得越深、越快）----------
   opt: { part: head|torso|arm|hand|thigh|knee|foot, sev: 0～1, li: +1＝被打中的是左手／左腿（rig.armL／legL）、-1＝右 }
   姿勢三階段（L0 站著痛苦、L1 單膝／雙膝跪地、L2 倒地蜷縮），L＝0～2 隨時間往目標階段（由 sev 決定）滑過去；
   sev<.34：只到 L0（踉蹌、甩手、單腳跳）；.34～.7：跪地；>.7：倒地翻滾。
   hax／hae／haz＝被打中那一側的手臂（肩、肘、外展）、oax／oae／oaz＝另一隻手；hlx／hlk／hlz＝被打中那一側的腿（髖、膝、外展）、olx／olk／olz＝另一隻腿。 */
const HBP_PRE = {
  head: [{ bx: -.28, hx: -.3, hax: -2.35, hae: 2.0, haz: .5, oax: -2.35, oae: 2.0, oaz: .5, hlk: .55, olk: .55, hlx: -.2, olx: .1, y: -.12 },
         { bx: .7, hx: .45, hax: -2.4, hae: 2.2, haz: .55, oax: -2.4, oae: 2.2, oaz: .55, hlx: -1.2, hlk: 1.4, olx: .1, olk: 1.7, y: -.4 },
         { bx: .55, bz: 1.28, hx: .3, hax: -1.9, hae: 1.9, haz: .4, oax: -1.5, oae: 1.6, oaz: .3, hlx: .7, hlk: .9, olx: .25, olk: .6, y: -.12 }],
  torso: [{ bx: .55, hx: .2, hax: -1.0, hae: 1.7, haz: -.35, oax: -1.0, oae: 1.7, oaz: -.35, hlk: .6, olk: .6, hlx: -.35, olx: -.35, y: -.15 },
          { bx: .95, hx: .35, hax: -1.1, hae: 1.8, haz: -.35, oax: -1.1, oae: 1.8, oaz: -.35, hlx: -1.2, hlk: 1.4, olx: .1, olk: 1.7, y: -.4 },
          { bx: .75, bz: 1.3, hx: .3, hax: -1.2, hae: 1.9, haz: -.3, oax: -1.2, oae: 1.9, oaz: -.3, hlx: .9, hlk: 1.3, olx: .5, olk: 1.2, y: -.12 }],
  arm: [{ bx: .35, hx: .15, hax: -.9, hae: 1.6, haz: -.25, oax: -1.05, oae: 1.4, oaz: -.4, hlk: .5, olk: .5, hlx: -.25, olx: -.1, y: -.1 },
        { bx: .85, hx: .3, hax: -.9, hae: 1.7, haz: -.25, oax: -1.1, oae: 1.5, oaz: -.4, hlx: -1.2, hlk: 1.4, olx: .1, olk: 1.7, y: -.4 },
        { bx: .6, bz: 1.2, hx: .2, hax: -1.1, hae: 1.8, haz: -.2, oax: -1.2, oae: 1.5, oaz: -.3, hlx: .8, hlk: 1.0, olx: .3, olk: .7, y: -.12 }],
  hand: [{ bx: .5, hx: .25, hax: -1.3, hae: .9, haz: .1, oax: -1.0, oae: 1.5, oaz: -.35, hlk: .55, olk: .55, hlx: -.3, olx: -.2, y: -.12 },
         { bx: .9, hx: .35, hax: -1.2, hae: 1.2, haz: .05, oax: -1.1, oae: 1.6, oaz: -.35, hlx: -1.2, hlk: 1.4, olx: .1, olk: 1.7, y: -.4 },
         { bx: .65, bz: 1.25, hx: .25, hax: -1.2, hae: 1.5, haz: -.1, oax: -1.2, oae: 1.7, oaz: -.3, hlx: .8, hlk: 1.0, olx: .3, olk: .8, y: -.12 }],
  leg: [{ bx: .45, hx: .15, hax: -.85, hae: .3, haz: -.1, oax: -.85, oae: .3, oaz: .1, hlx: -.55, hlk: 1.35, hlz: 0, olx: .05, olk: .3, y: -.05 },
        { bx: .75, hx: .25, hax: -1.0, hae: .4, haz: -.1, oax: -1.0, oae: .4, oaz: .1, hlx: -1.3, hlk: 1.5, olx: .1, olk: 1.7, y: -.4 },
        { bx: .55, bz: 1.25, hx: .2, hax: -1.2, hae: .5, haz: -.1, oax: -1.0, oae: .6, oaz: .1, hlx: -.7, hlk: 1.5, olx: .6, olk: 1.0, y: -.12 }],
  low: [{ bx: .6, hx: .2, hax: -.9, hae: .2, haz: -.1, oax: -.9, oae: .2, oaz: .1, hlx: .15, hlk: 1.7, olx: .05, olk: .3, y: -.05 },
        { bx: .95, hx: .3, hax: -1.1, hae: .3, haz: -.1, oax: -1.1, oae: .3, oaz: .1, hlx: -1.3, hlk: .5, olx: .1, olk: 1.7, y: -.4 },
        { bx: .6, bz: 1.25, hx: .2, hax: -1.3, hae: .4, haz: -.1, oax: -1.0, oae: .5, oaz: .1, hlx: -.9, hlk: .9, olx: .5, olk: 1.1, y: -.12 }]
};
const HBP_GRP = { head: 'head', torso: 'torso', arm: 'arm', hand: 'hand', thigh: 'leg', knee: 'low', foot: 'low' };
const _hbpW = new THREE.Vector3();
function hbpPainPose(r, a) {
  if (r.bat && !r._batHid && a.t > .05) {      // 被打中就鬆手：手上的球棒隱藏，改在腳邊放一根掉在地上的球棒（動畫結束時還原）
    r._batHid = true; r.bat.visible = false; try { const d = new THREE.Mesh(HD.batGeo(1.04, true), HD.batMat); d.rotation.z = Math.PI / 2; d.rotation.y = .5; r.root.getWorldPosition(_hbpW); d.position.set(_hbpW.x + .5, .07, _hbpW.z + .35); scene.add(d); r._dropBat = d; } catch (e) { }
  }
  const o = a.opt || {}, t = a.t, sev = clamp(o.sev == null ? .5 : o.sev, window.PLAYERLOOK && PLAYERLOOK.get() === 'real' ? .45 : 0, 1), grp = HBP_GRP[o.part] || 'torso', P = HBP_PRE[grp], li = o.li >= 0 ? 1 : -1;
  const Lt = clamp(sev * 2.5 - .35, 0, 2), L = Lt * sstep(clamp((t - .1) / (.35 + .75 * (1 - sev)), 0, 1)), f = L < 1 ? L : L - 1, A = P[L < 1 ? 0 : 1], B = P[L < 1 ? 1 : 2], m = {};
  for (const k in A) m[k] = A[k]; for (const k in B) { const av = A[k] || 0; m[k] = av + (B[k] - av) * f; } for (const k in A) if (!(k in B)) m[k] = A[k] * (1 - f);
  const j = Math.exp(-t * 9) * (.3 + .7 * sev), tr = Math.sin(t * 17) * .03 * (.4 + sev), wr = L > 1 ? (L - 1) : 0, w1 = Math.sin(t * 8.5), w2 = Math.sin(t * 3.3), low = 1 - clamp(L, 0, 1);
  const pose = { bx: (m.bx || 0) - j * .6 + w2 * .09 * wr, bz: (m.bz || 0) + w1 * .07 * wr, hx: (m.hx || 0) - j * .4 + tr, y: (m.y || 0) + (grp === 'head' || grp === 'torso' ? 0 : low * Math.abs(Math.sin(t * 9)) * .13) };
  if (grp === 'head') pose.bz += Math.sin(t * 5) * .12 * low;      // 頭部被打中：站著搖晃
  const hax = (m.hax || 0) + (grp === 'hand' ? Math.sin(t * 14) * .5 * (1 - L / 2) : 0), hlx = (m.hlx || 0) + wr * w1 * .3 * sev;
  const hit = { ax: hax, ae: m.hae || 0, az: m.haz || 0, lx: hlx, lk: m.hlk || 0, lz: m.hlz || 0 }, oth = { ax: m.oax || 0, ae: m.oae || 0, az: m.oaz || 0, lx: (m.olx || 0) - wr * w1 * .25 * sev, lk: m.olk || 0, lz: m.olz || 0 };
  const Lh = li > 0 ? hit : oth, Rh = li > 0 ? oth : hit;      // 被打中的是左側（li>0）→ 左手左腿用 hit
  pose.alx = Lh.ax; pose.ale = Lh.ae; pose.alz = Lh.az; pose.arx = Rh.ax; pose.are = Rh.ae; pose.arz = -Rh.az;
  pose.llx = Lh.lx; pose.lke = Lh.lk; pose.llz = Lh.lz; pose.lrx = Rh.lx; pose.rke = Rh.lk; pose.lrz = -Rh.lz;
  setRigPose(r, pose);
}
function rigStep(r, dt) {
  const a = r.anim; r.t += dt;
  if (r._gOff && r.glove && !(a && a.opt && a.opt.cg)) { r.glove.position.copy(r._gBase); r._gOff = false; }      // 捕手接球時手套被「帶到球的位置」；接球動作結束就還原
  /* v1.5.6：走路／跑步不再卡頓。
     ① 步伐相位原本＝ r.t × (8.2 + r.run)：r.t 是累積時間、r.run 每幀都在變，相位每幀被「乘法」甩一大步 → 腳一直亂跳。改成逐幀累加（r._ph += dt × 頻率），頻率變了相位也連續。
     ② 起步／停步原本在 r.run 跨過 0.05 的那一幀，姿勢由「站姿」瞬間跳成「跑姿」（或反過來）。改成用 r._rw（0～1）把跑姿與站姿混合，約 0.15 秒淡入淡出。 */
  const wantRun = r.run > 0.05 && !(a && a.name !== 'run');
  if (wantRun) r._rw = Math.min(1, (r._rw || 0) + dt * 7); else if (a) r._rw = 0; else if (r._rw > 0) r._rw = Math.max(0, r._rw - dt * 7);
  if (wantRun || (!a && r._rw > 0)) {                                // running cycle（v1.2.0 重做：異側手腳擺動、手肘約 90 度、膝蓋彎曲收腿、身體前傾＋踩地起伏）
    const rn = wantRun ? r.run : (r._rn || .6); r._rn = rn;
    const lm = r.limp || 0, sp = clamp(rn / 1.5, .45, 1.3), m = r.body.scale.x < 0 ? -1 : 1;      // m<0：左打者的身體是鏡像，手臂左右要對調
    r._ph = ((r._ph || 0) + Math.min(dt, .05) * (8.2 + rn) * (1 - lm * .38)) % (Math.PI * 200); const ph = r._ph;
    const kL = sp * (1 - lm * .69), fL = Math.sin(ph), fR = -fL, thg = (f, k) => -.14 - .8 * k * f, kne = (c, k) => clamp(.78 + .66 * Math.cos(c + .45), .08, 1.5) * (.5 + .5 * k);
    const aP = -.1 - .85 * sp * fL, aM = -.1 - .85 * sp * fR, eP = 1.3 + .3 * fL, eM = 1.3 + .3 * fR, bx = .2 + .1 * sp + lm * .1;      // aP／eP＝與 legL 異側（+x）那隻手臂；aM／eM＝另一隻
    const P = { llx: thg(fL, kL), lrx: thg(fR, sp), lke: kne(ph, kL), rke: kne(ph + Math.PI, sp), alx: m > 0 ? aP : aM, arx: m > 0 ? aM : aP, ale: m > 0 ? eP : eM, are: m > 0 ? eM : eP, alz: .06, arz: -.06, bx, hx: -.5 * (bx - .08), by: -.12 * sp * fL, bz: lm * fL * .16, y: Math.abs(Math.cos(ph)) * (.07 * sp - lm * .03) };
    const w = r._rw == null ? 1 : r._rw;
    if (w < 1) { const e = w * w * (3 - 2 * w), I = { alz: .05, arz: -.05, bx: r.ready ? .22 : 0, llx: r.ready ? -.18 : 0, lrx: r.ready ? -.18 : 0, alx: r.ready ? .5 : 0, arx: r.ready ? .5 : 0 }; for (const k in P) P[k] = (I[k] || 0) + (P[k] - (I[k] || 0)) * e; }      // 跑姿與站姿混合
    setRigPose(r, P); return;
  }
  if (!a && r._batHid) { r._batHid = false; if (r.bat) r.bat.visible = true; if (r._dropBat) { scene.remove(r._dropBat); r._dropBat = null; } }      // 觸身痛苦動作結束：球棒還原
  if (!a) { const b = Math.sin(r.t * 2 + (r.root.id % 7)) * .02; setRigPose(r, { alz: .05, arz: -.05, y: b, bx: r.ready ? .22 : 0, llx: r.ready ? -.18 : 0, lrx: r.ready ? -.18 : 0, alx: r.ready ? .5 : 0, arx: r.ready ? .5 : 0 }); if (r.bat) { r.bat.position.set(0, 0, 0); } return; }
  a.t += dt; const u = a.warp ? (a.t < a.warp ? a.u0 + (.5 - a.u0) * a.t / a.warp : clamp(.5 + .5 * (a.t - a.warp) / Math.max(.01, a.dur - a.warp), 0, 1)) : clamp(a.t / a.dur, 0, 1), o = a.opt;      // warp：按下→接觸（u=.5）用 warp 秒，之後慢慢送棒收棒
  
  switch (a.name) {
    case 'windup': {           // pitcher; hand = +1 right
      const h = o.hand || 1;
      const lift = u < .55 ? sstep(u / .55) : 1 - sstep((u - .55) / .3), arm = u < .5 ? -2.6 * sstep(u / .5) : -2.6 + 5.4 * sstep((u - .5) / .45);
      const pose = { by: (u < .5 ? -h * .6 * sstep(u / .5) : -h * .6 + h * .9 * sstep((u - .5) / .5)), bx: u > .7 ? .5 * sstep((u - .7) / .3) : 0, llx: -1.3 * lift * (h > 0 ? 1 : 1), lrx: u > .6 ? .5 * sstep((u - .6) / .3) : 0, alx: -1.2 * lift, arx: 0 };
      if (h > 0) { pose.arx = arm; pose.alx = -1.2 * lift - .6 * sstep(u); } else { pose.alx = arm; pose.arx = -1.2 * lift; }
      setRigPose(r, pose); break;
    }
    case 'pitch': {            // 完整投球動作：重心後移→抬腿→跨步(身體前移)→手臂揮出(出手在 u=.62)→收尾回正
      const h = o.hand || 1, PS = r.ps || PS_DEF, S = 1.05 * PS.stride, REL = .62, ss = sstep, tw = PS.twist, LK = .8 * PS.lean;
      const lift = u < .06 ? 0 : u < .27 ? ss((u - .06) / .21) : u < .36 ? 1 : u < .5 ? 1 - ss((u - .36) / .14) * .75 : .25 * (1 - ss((u - .5) / .12));      // 標準投球：抬腿到最高點稍停（平衡點）再踏出
      const stride = u < .38 ? 0 : u < .62 ? ss((u - .38) / .24) : u < .74 ? 1 : 1 - ss((u - .74) / .26);
      // 手臂角度 θ（rotation.x，負＝向前）：合掌(θ≈-1.1) → 向下、向後拉到後方水平(θ=1.6) → 由上方甩過頭頂(θ=π) → 前上方出手(θ=4.2) → 收尾回垂直(θ=2π)
      let arm;
      if (u < .34) arm = -1.05 - .15 * ss(u / .34) - PS.hi * 1.7 * Math.sin(Math.PI * u / .34); else if (u < .5) arm = -1.2 + 2.8 * ss((u - .34) / .16); else if (u < REL) arm = 1.6 + 2.6 * ss((u - .5) / (REL - .5)); else if (u < .8) arm = 4.2 + 1.3 * ss((u - REL) / (.8 - REL)); else arm = 5.5 + .78 * ss((u - .8) / .2);
      const glove = u < .34 ? -1.05 - PS.hi * 1.7 * Math.sin(Math.PI * u / .34) : u < .5 ? -1.05 - .45 * ss((u - .34) / .16) : u < REL ? -1.5 + 1.1 * ss((u - .5) / (REL - .5)) : -.4 + .4 * ss((u - REL) / (1 - REL));
      const yaw = u < .12 ? 0 : u < .5 ? -h * tw * ss((u - .12) / .38) : u < REL ? -h * tw + h * (tw + .5) * ss((u - .5) / (REL - .5)) : h * .5 * (1 - ss((u - REL) / .38));
      const lean = u < .12 ? -.1 * ss(u / .12) : u < .34 ? -.1 + .02 * ss((u - .12) / .22) : u < REL ? -.08 + (LK + .08) * ss((u - .34) / (REL - .34)) : LK * (1 - ss((u - .78) / .22) * .95);
      const pose = { by: yaw, bx: lean, y: -.06 * ss(clamp((u - .45) / .17, 0, 1)) * (u < .8 ? 1 : 1 - ss((u - .8) / .2)), hx: .12 * ss(clamp((u - .2) / .3, 0, 1)) * (1 - ss(clamp((u - .8) / .2, 0, 1))), alz: u < .34 ? -.45 : 0, arz: u < .34 ? .45 : 0, hz: PS.tilt * ss(clamp((u - .3) / .3, 0, 1)) * (1 - ss(clamp((u - .8) / .2, 0, 1))) };
      { const abk = u < .34 ? 0 : u < .5 ? ss((u - .34) / .16) : u < .8 ? 1 : 1 - ss((u - .8) / .2), ab = PS.ab * abk; if (h > 0) pose.arz -= ab; else pose.alz += ab; pose.bz = -h * PS.ab * .22 * abk; }
      const lead = -1.45 * PS.lift * lift + (u > .5 ? .55 * stride : 0), trail = u > .56 ? .5 * ss((u - .56) / .16) * (1 - ss((u - .8) / .2)) : 0;     // 前腳抬起→踏出；後腳拖地
      const tuck = lift * (u < .5 ? 1 : 0) + (u >= .5 ? Math.max(0, 1 - stride * 1.6) * lift : 0);
      if (h > 0) { pose.llx = lead; pose.lrx = trail; pose.arx = arm; pose.alx = glove; pose.llk = tuck; } else { pose.lrx = lead; pose.llx = trail; pose.alx = arm; pose.arx = glove; pose.lrk = tuck; }
      {      // v1.4.8：手肘與膝蓋——合掌時屈肘 → 分手後引臂彎肘約 90 度 → 出手瞬間伸直 → 收尾微屈；抬腿折膝 → 前腳落地撐住 → 出手後撐直
        const key = k => { if (u <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (u <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * ss((u - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[k.length - 1][1]; };
        const te = key([[0, 1.35], [.34, 1.45], [.44, .35], [.52, 1.55], [.57, 1.7], [REL, .12], [.8, .55], [1, .25]]);      // 投球手
        const ge = key([[0, 1.35], [.34, 1.45], [.5, .3], [REL, 1.5], [.8, 1.7], [1, .6]]);      // 手套手：先伸向目標再收到胸前
        const fk = key([[0, 0], [.06, 0], [.27, 1.55], [.36, 1.6], [.5, .55], [REL, .62], [.74, .3], [.9, .12], [1, 0]]);      // 前腳
        const bk = key([[0, .08], [.34, .28], [.5, .5], [REL, .35], [.72, .9], [.86, .5], [1, 0]]);      // 後腳（軸心腳）
        if (h > 0) { pose.are = te; pose.ale = ge; pose.lke = fk; pose.rke = bk; } else { pose.ale = te; pose.are = ge; pose.rke = fk; pose.lke = bk; }
        pose.llk = (pose.llk || 0) * .35; pose.lrk = (pose.lrk || 0) * .35;      // 抬腿改用真正的膝關節，不再靠整條腿縮短
      }
      setRigPose(r, pose); r.stride = S * stride; break;
    }
    case 'swing': if (!o.sv) { o.sv = pickSwingVar(r); o.wr = pickWhiffReact(r); } batterPose(r, 'swing', u); swishAdd(r, u); if (u >= 1 && r.bat && E.bat && E.bat.rig === r) { r.anim = { name: 'recover', t: 0, dur: o.whiff ? (o.wr ? o.wr.dur : .85) : .9, opt: { whiff: o.whiff, practice: o.practice, sv: o.sv, wr: o.wr } }; return; } break;
    case 'recover': batterPose(r, 'recover', u); if (u >= 1) { if (E.bat && E.bat.rig === r && G.phase !== 'inplay') batterStance(); else r.anim = null; } return;
    case 'bunt': batterPose(r, 'bunt', 1); break;
    case 'throw': {
      const e = u < .35 ? -2.4 * sstep(u / .35) : -2.4 + 4.4 * sstep((u - .35) / .35);
      setRigPose(r, { by: .4 * Math.sin(u * Math.PI) * (o.hand || 1), arx: e, alx: -.6, llx: -.3 * Math.sin(u * 3.14), bx: .25 * u }); break;
    }
    case 'capadj': { const h = o.hand || 1, k = sstep(clamp(u / .25, 0, 1)) * (1 - sstep(clamp((u - .72) / .28, 0, 1))), tap = Math.sin(a.t * 13) * .12 * k, pose = { bx: .1 * k, hx: .08 * k, llx: -.05, lrx: .05, y: -.02 * k }; if (h > 0) { pose.arx = -1.8 * k + tap; pose.are = 1.5 * k - tap; pose.alx = -.3 * k; pose.ale = .2 * k; } else { pose.alx = -1.8 * k + tap; pose.ale = 1.5 * k - tap; pose.arx = -.3 * k; pose.are = .2 * k; } setRigPose(r, pose); break; }      // 壓帽沿（上臂抬起、手肘彎，手才碰得到帽沿）、整理帽子
    case 'wipe': { const h = o.hand || 1, k = sstep(clamp(u / .2, 0, 1)) * (1 - sstep(clamp((u - .8) / .2, 0, 1))), sw = Math.sin(a.t * 9) * .4 * k, pose = { bx: .14 * k, hx: .16 * k, y: -.03 * k }; if (h > 0) { pose.arx = -1.6 * k + sw * .3; pose.are = (1.75 + sw * .9) * k; pose.arz = -.25 * k; pose.ale = .2 * k; } else { pose.alx = -1.6 * k + sw * .3; pose.ale = (1.75 + sw * .9) * k; pose.alz = .25 * k; pose.are = .2 * k; } setRigPose(r, pose); break; }      // 用袖子擦汗（前臂來回抹過額頭）
    case 'glovepound': { const k = sstep(clamp(u / .15, 0, 1)) * (1 - sstep(clamp((u - .85) / .15, 0, 1))), pn = Math.abs(Math.sin(a.t * 8)) * .32 * k; setRigPose(r, { ale: 1.0 * k, are: 1.0 * k, bx: .2 * k, alx: -1.0 * k, arx: (-1.15 + pn) * k, alz: -.3 * k, arz: .3 * k, y: -.04 * k }); break; }      // 拳頭敲手套：集中精神
    case 'handsknee': { const k = sstep(clamp(u / .2, 0, 1)) * (1 - sstep(clamp((u - .85) / .15, 0, 1))); setRigPose(r, { lke: .3 * k, rke: .3 * k, ale: .15 * k, are: .15 * k, bx: .62 * k, alx: .3 * k, arx: .3 * k, llx: -.15 * k, lrx: -.15 * k, y: -.2 * k, hx: -.25 * k }); break; }      // 雙手撐膝蓋的守備預備
    case 'fistpump': { const h = o.hand || 1, k = Math.sin(Math.PI * clamp(u, 0, 1)), pu = Math.abs(Math.sin(u * Math.PI * 2)); const pose = { bx: -.05 * k, hx: -.2 * k, y: .06 * pu }; if (h > 0) { pose.alx = -.5 * k; pose.ale = .5 * k; pose.arx = (-1.3 - .9 * pu) * k; pose.are = (1.5 - 1.1 * pu) * k; pose.arz = -.2 * k; } else { pose.arx = -.5 * k; pose.are = .5 * k; pose.alx = (-1.3 - .9 * pu) * k; pose.ale = (1.5 - 1.1 * pu) * k; pose.alz = .2 * k; } setRigPose(r, pose); break; }      // 三振後握拳怒吼
    case 'hips': { const k = sstep(clamp(u / .15, 0, 1)) * (1 - sstep(clamp((u - .88) / .12, 0, 1))), br = Math.sin(a.t * 2.4) * .02; setRigPose(r, { ale: 1.6 * k, are: 1.6 * k, bx: .08 * k + br, hx: .38 * k, alx: -.25 * k, arx: -.25 * k, alz: .95 * k, arz: -.95 * k, y: -.03 * k }); break; }      // 雙手扠腰低頭（被轟之後）
    case 'shrug': { const k = sstep(clamp(u / .25, 0, 1)) * (1 - sstep(clamp((u - .75) / .25, 0, 1))); setRigPose(r, { ale: 1.1 * k, are: 1.1 * k, bx: .05 * k, alx: -.7 * k, arx: -.7 * k, alz: .75 * k, arz: -.75 * k, hz: .18 * k, hx: .1 * k }); break; }      // 聳肩攤手（保送、判決不滿）
    case 'bk_slam': case 'bk_snap': case 'bk_drop': case 'bk_stomp': case 'bk_shake': case 'bk_pound': case 'bk_sigh': case 'bk_scream': case 'bk_kick': case 'bk_glare': {      // 被三振後的懊惱動作（13q 的 KFX.react 設定）：疊在打擊預備姿勢上
      if (!r.bat) { r.anim = null; return; } batterPose(r, 'stance', 0);
      const ee = sstep(clamp(u / .15, 0, 1)) * (1 - sstep(clamp((u - .85) / .15, 0, 1))), nm = a.name, ab = Math.abs(Math.sin(a.t * 8));
      if (nm === 'bk_shake') { r.head.rotation.y += Math.sin(a.t * 9) * .55 * ee; r.head.rotation.x += .4 * ee; r.body.rotation.x += .12 * ee; r.armL.rotation.z -= .3 * ee; r.armR.rotation.z += .3 * ee; }
      else if (nm === 'bk_stomp') { r.legL.rotation.x += -.9 * ab * ee; r.body.position.y -= .05 * ab * ee; r.head.rotation.x += .5 * ee; r.body.rotation.x += .15 * ee; r.armL.rotation.z -= .35 * ee; r.armR.rotation.z += .35 * ee; }
      else if (nm === 'bk_pound') { const s2 = Math.abs(Math.sin(a.t * 6.5)); r.body.rotation.x += .3 * s2 * ee; r.bat.position.y -= .45 * s2 * ee; r.bat.position.z += .12 * s2 * ee; r.head.rotation.x += .3 * ee; }
      else if (nm === 'bk_slam') { const w = sstep(clamp(u / .3, 0, 1)), d = sstep(clamp((u - .3) / .12, 0, 1)); r.armL.rotation.x = r.armR.rotation.x = -2.9 * w + 3.3 * d; r.body.rotation.x += -.18 * w + .55 * d * (1 - .5 * sstep(clamp((u - .6) / .4, 0, 1))); r.head.rotation.x += .35 * d; if (u >= .34 && !a.fx) { a.fx = 1; try { KFX.toss(r, 'slam'); } catch (e) { } } }
      else if (nm === 'bk_snap') { const w = sstep(clamp(u / .3, 0, 1)) * (1 - sstep(clamp((u - .6) / .2, 0, 1))); if (u < .6) { r.armL.rotation.x = r.armR.rotation.x = -1.05 * w; r.legL.rotation.x += -1.3 * w; r.body.rotation.x += .22 * w; } else { r.armL.rotation.x = r.armR.rotation.x = .1; r.body.rotation.x += .3 * ee; r.head.rotation.x += .5 * ee; } if (u >= .5 && !a.fx) { a.fx = 1; try { KFX.snapBat(r); } catch (e) { } } }
      else if (nm === 'bk_sigh') { const sg = Math.sin(a.t * 3.2) * ee; r.head.rotation.x += .55 * ee; r.head.rotation.y += sg * .5; r.body.rotation.x += .3 * ee; r.body.position.y -= .04 * ee; r.armL.rotation.x += .35 * ee; r.armR.rotation.x += .35 * ee; r.armL.rotation.z -= .25 * ee; r.armR.rotation.z += .25 * ee; r.bat.position.y -= .25 * ee; }      // 無奈：垂頭喪氣、慢慢搖頭嘆氣、球棒垂下
      else if (nm === 'bk_scream') { const w = sstep(clamp(u / .25, 0, 1)) * (1 - sstep(clamp((u - .78) / .22, 0, 1))), sk = Math.sin(a.t * 22) * .05 * w; r.head.rotation.x += -.7 * w; r.body.rotation.x += -.28 * w + sk; r.armL.rotation.x = -2.6 * w; r.armR.rotation.x = -2.6 * w; r.armL.rotation.z -= .5 * w; r.armR.rotation.z += .5 * w; r.legL.rotation.x += .15 * w; r.legR.rotation.x += -.15 * w; }      // 不甘心：仰天怒吼、雙臂高舉
      else if (nm === 'bk_kick') { const k2 = Math.max(0, Math.sin(a.t * 9)) * ee, k3 = Math.max(0, Math.sin(a.t * 9 + 3.1)) * ee; r.legL.rotation.x += -1.1 * k2 + .5 * k3; r.legR.rotation.x += .5 * k2 + -1.1 * k3; r.body.rotation.x += .28 * ee; r.head.rotation.x += .55 * ee; r.armL.rotation.z -= .3 * ee; r.armR.rotation.z += .3 * ee; r.body.position.y -= .03 * (k2 + k3); }      // 氣到猛踢打擊區的土
      else if (nm === 'bk_glare') { const g = sstep(clamp(u / .22, 0, 1)) * (1 - sstep(clamp((u - .82) / .18, 0, 1))); r.body.rotation.y += .6 * g; r.head.rotation.y += -.35 * g; r.head.rotation.x += -.05 * g; r.armL.rotation.x -= 1.0 * g; r.armR.rotation.x -= 1.0 * g; r.armL.rotation.z -= .5 * g; r.armR.rotation.z += .5 * g; r.body.rotation.x += .1 * g; }      // 不服氣：轉身瞪向投手／主審、握拳
      else { const d = sstep(clamp((u - .15) / .15, 0, 1)); r.armL.rotation.x = r.armR.rotation.x = -2.2 * ee; r.body.rotation.x += .25 * ee; r.head.rotation.x += .3 * ee; if (u >= .25 && !a.fx) { a.fx = 1; try { KFX.toss(r, 'drop'); } catch (e) { } } }
      if (u >= 1) { r.anim = null; if (E.bat && E.bat.rig === r && G.phase !== 'inplay') batterStance(); } return;
    }
    case 'headdown': { const k = sstep(clamp(u / .3, 0, 1)); setRigPose(r, { bx: .22 * k, hx: .55 * k, alx: .15 * k, arx: .15 * k, y: -.03 * k }); break; }      // 被三振後低頭
    case 'gthrow': { const w = sstep(clamp(u / .3, 0, 1)), s2 = sstep(clamp((u - .3) / .1, 0, 1)), e = 1 - sstep(clamp((u - .78) / .22, 0, 1)), sh = Math.sin(a.t * 18) * .03 * s2; setRigPose(r, { bx: (-.2 * w + .75 * s2) * e + sh, hx: (-.3 * w + .85 * s2) * e, alx: (-2.6 * w + 3.5 * s2) * e, arx: (.5 * w - .9 * s2) * e + Math.sin(a.t * 16) * .12 * s2 * e, y: -.04 * s2 * e }); if (u >= .34 && !a.fx) { a.fx = 1; try { TANTRUM.toss(r, !!(a.opt && a.opt.big)); } catch (e2) { } } break; }      // v1.3.9 投手摔手套：後仰舉臂 → 用力往前甩 → 喘氣
    case 'spit': { const k1 = sstep(clamp(u / .35, 0, 1)), k2 = sstep(clamp((u - .35) / .15, 0, 1)), e = 1 - sstep(clamp((u - .8) / .2, 0, 1)); setRigPose(r, { bx: (-.08 * k1 + .35 * k2) * e, hx: (-.35 * k1 + .95 * k2) * e, alx: .12 * e, arx: .12 * e }); if (u >= .5 && !a.fx) { a.fx = 1; try { TANTRUM.spit(r); } catch (e2) { } } break; }      // v1.3.9 吐口水：頭後仰 → 往前一甩 → 吐出
    case 'sign': { const f = sstep(clamp(u / .1, 0, 1)) * (1 - sstep(clamp((u - .9) / .1, 0, 1))), fg = Math.sin(a.t * 14) * .18 * f; setRigPose(r, { ale: .9, are: .8 + 2 * fg, bx: .35, alx: -1.1, arx: -.4 + .45 * f + fg, llx: -.9, lrx: -.9, y: -.45, hx: .06 * Math.sin(a.t * 3) * f, sq: 1 }); break; }      // 捕手蹲著比暗號
    case 'dust': { const k = sstep(clamp(u / .15, 0, 1)) * (1 - sstep(clamp((u - .85) / .15, 0, 1))), sw = Math.sin(a.t * 10) * .35 * k; setRigPose(r, { lke: .15 * k, rke: .15 * k, ale: .35 * k, are: .35 * k, bx: .42 * k, alx: (.15 + sw) * k, arx: (.15 - sw) * k, alz: -.15 * k, arz: .15 * k, y: -.08 * k, hx: .18 * k }); break; }      // 拍掉褲子上的塵土
    case 'fidget': { batterPose(r, 'stance', 0); const env = Math.sin(Math.PI * clamp(u, 0, 1)), w = Math.sin(a.t * 7) * env; r.body.rotation.z += w * .05; r.head.rotation.y += Math.sin(a.t * 4) * .25 * env; r.legL.rotation.x += w * .18; r.legR.rotation.x -= w * .18; groundRig(r); break; }      // 打者在打擊區晃動、調整站姿
    case 'sig': {              // 投球前的招牌準備動作（每位投手不同）：抬腳／後仰搖擺／轉身／點腳尖…
      const h = o.hand || 1, kd = o.kind || 'highkick', A = o.amp || 1, ss = sstep, ld = h > 0 ? 'l' : 'r', rear = h > 0 ? 'r' : 'l';
      const bump = (x, y) => u < x ? ss(u / x) : u < y ? 1 : 1 - ss((u - y) / (1 - y));      // 升起→停住→放下
      const pose = { bx: .22, alx: -1.2, arx: -1.2, alz: -.5, arz: .5, llx: -.1, lrx: .1, y: -.04, hx: .18 };
      const lead = (x, tk) => { pose[ld + 'lx'] = x; pose[ld + 'lk'] = tk || 0; pose[rear + 'lx'] = rear === 'l' ? -.1 : .1; };
      if (kd === 'highkick') { const k = bump(.3, .68); lead(-1.55 * A * k, k); pose.bx = .22 - .14 * k; pose.y = -.04 + .05 * k; pose.hx = .18 - .3 * k; pose.alx = pose.arx = -1.2 - .9 * k; }
      else if (kd === 'pause') { const k = bump(.28, .8); lead(-1.15 * A * k, k); pose.bx = .22 - .06 * k; pose.hx = .18 + Math.sin(a.t * 28) * .02 * k; }
      else if (kd === 'rocker') { pose.bx = .22 - .5 * ss(clamp(u / .35, 0, 1)) + .8 * ss(clamp((u - .35) / .3, 0, 1)) - .3 * ss(clamp((u - .65) / .35, 0, 1)); pose.y = -.04 - .06 * Math.sin(Math.PI * u); const kk = ss(clamp((u - .6) / .15, 0, 1)) * (1 - ss(clamp((u - .85) / .15, 0, 1))); lead(.3 * bump(.3, .45) * (1 - kk) - .7 * A * kk, kk * .6); }
      else if (kd === 'turn') { const k = bump(.35, .62); pose.by = -h * 1.8 * A * k; lead(-.7 * k, .5 * k); pose.hx = .18 - .08 * k; }
      else if (kd === 'toetap') { const tp = Math.abs(Math.sin(u * Math.PI * (o.n || 2))) * (u < .92 ? 1 : 1 - ss((u - .92) / .08)); lead(-.75 * A * tp, .3 * tp); pose.bx = .22 + .03 * tp; }
      else if (kd === 'pump') { const w = .5 - .5 * Math.cos(u * Math.PI * 2 * (o.n || 2)); pose.alx = pose.arx = -1.2 - 1.05 * w; pose.alz = -.5 * (1 - w * .6); pose.arz = .5 * (1 - w * .6); pose.bx = .22 - .1 * w; pose.y = -.04 + .03 * w; lead(-.3 * w, .1 * w); }
      else if (kd === 'sway') { const sw = Math.sin(u * Math.PI * 4), env = Math.sin(Math.PI * u); pose.bz = .14 * sw * env; pose.by = .15 * sw * env; pose.llx = -.1 - .35 * Math.max(0, sw) * env; pose.lrx = .1 - .35 * Math.max(0, -sw) * env; pose.y = -.04 - .03 * Math.abs(sw) * env; }
      else { const k = bump(.4, .6); lead(-.8 * k, .4 * k); }      // quick：快速抬腳（有跑者時的滑步）
      setRigPose(r, pose); break;
    }
    case 'nod': {              // 投手看捕手暗號：點頭 1~2 次（雙手收在胸前）
      const n = Math.max(0, Math.sin(u * Math.PI * (o.n || 3))) * .42;
      setRigPose(r, { bx: .14, alx: -1.1, arx: -1.1, alz: -.5, arz: .5, hx: n, hy: Math.sin(u * Math.PI) * .1 * (o.hand || 1), llx: -.04, lrx: .05 }); break;
    }
    case 'armshake': {         // 投球手臂甩一甩、轉肩放鬆
      const h = o.hand || 1, sw = Math.sin(u * Math.PI * 3) * .95 * Math.sin(u * Math.PI), pose = { bx: .06, bz: Math.sin(u * Math.PI * 3) * .04, hx: .1 * Math.sin(u * 6), hy: .08 * Math.sin(u * 4) };
      if (h > 0) { pose.arx = -.7 + sw; pose.alx = -.3; } else { pose.alx = -.7 + sw; pose.arx = -.3; }
      setRigPose(r, pose); break;
    }
    case 'legkick': {          // 踩投手板、小幅抬腳調整重心
      const k = Math.sin(u * Math.PI), kk = Math.sin(Math.min(1, u * 1.6) * Math.PI) * .8 + k * .2;
      setRigPose(r, { bx: .1 * k, y: .035 * k, alx: -1.05, arx: -1.05, alz: -.5, arz: .5, llx: (o.leg || 1) > 0 ? -.8 * kk : 0, lrx: (o.leg || 1) > 0 ? 0 : -.8 * kk, hx: .12 * k }); break;
    }
    case 'stretch': {          // 站定：雙手併在胸前、低頭看捕手，準備起動
      const k = sstep(u * 2.5);
      setRigPose(r, { bx: .22 * k, alx: -1.2 * k, arx: -1.2 * k, alz: -.5 * k, arz: .5 * k, llx: -.1 * k, lrx: .1 * k, y: -.04 * k, hx: .18 * k * (1 + Math.sin(a.t * 9) * .15) }); if (u >= 1) a.dur = 1e9; return;
    }
    /* v1.2.9 姿勢精修（用 harness/browser/opt.py＋cand.py 實測手掌網格位置後定案；Q 版手臂只有 .52 長，手要到嘴／胸口／帽緣只能靠低頭、收手肘）
       ① 呵手：頭低下約 22 度、雙手併在嘴前，一呵一吸，雙手上下小幅錯動搓熱（手套由 13zk 暫時收起，露出手掌）
       ② 搓手取暖：雙手合在胸口、肩膀聳起，上下搓動（約 5 Hz）
       ③ 發抖：縮頸、握拳靠胸、雙膝併攏微彎，抖—停—抖（約 17 Hz，間歇）
       ④ 壓帽：頭往握帽的手那側歪、低頭，手貼在帽緣，身體前傾，順風微晃 */
    case 'hl_blow': {
      const k = sstep(clamp(u / .18, 0, 1)) * (1 - sstep(clamp((u - .84) / .16, 0, 1))), ph = a.t * 5.2, ex = Math.max(0, Math.sin(ph)), rb = Math.sin(a.t * 9.5) * .07 * k, wd = (r.armL.position.x - .37) * 1.8;      /* wd：肩寬補償，寬肩的人手要多往內收才合得攏 */
      setRigPose(r, { bx: (.3 - .02 * ex) * k, hx: (.38 + .07 * ex) * k, y: (-.05 - .01 * ex) * k, alx: -1.39 * k + rb, arx: -1.39 * k - rb, ale: .3 * k, are: .3 * k, alz: -(.55 + wd) * k, arz: (.55 + wd) * k, lke: .3 * k, rke: .3 * k }); break;
    }
    case 'hl_rub': {
      const k = sstep(clamp(u / .2, 0, 1)) * (1 - sstep(clamp((u - .86) / .14, 0, 1))), rb = Math.sin(a.t * 10.5) * .1 * k, sw = Math.sin(a.t * 2.6) * .02 * k, wd = (r.armL.position.x - .37) * 1.8;
      setRigPose(r, { bx: .2 * k, bz: sw, hx: .25 * k, y: -.05 * k, alx: -.9 * k + rb, arx: -1.1 * k - rb, ale: .9 * k, are: 1.0 * k, alz: -(.7 + wd) * k, arz: (.7 + wd) * k, lke: .12 * k, rke: .12 * k }); break;
    }
    case 'hl_shiver': {
      const k = sstep(clamp(u / .14, 0, 1)) * (1 - sstep(clamp((u - .86) / .14, 0, 1))), g = sstep(clamp((Math.sin(a.t * 3.4 + 1) + .35) * 2.2, 0, 1)), tr = k * (.25 + .75 * g), sv = Math.sin(a.t * 106), sw = Math.sin(a.t * 91 + 1.3), wd = (r.armL.position.x - .37) * 1.4;
      setRigPose(r, { bx: .25 * k, bz: sv * .02 * tr, hx: .15 * k, hz: sw * .03 * tr, y: -.07 * k + sv * .008 * tr, alx: -1.0 * k, arx: -1.0 * k, ale: 1.6 * k + sw * .06 * tr, are: 1.6 * k - sw * .06 * tr, alz: -(.8 + wd) * k + sv * .03 * tr, arz: (.8 + wd) * k - sv * .03 * tr, llz: .08 * k, lrz: -.08 * k, lke: .28 * k, rke: .28 * k, llx: sv * .025 * tr, lrx: -sv * .025 * tr }); break;
    }
    case 'hl_cap': {
      const h = o.hand || 1, k = sstep(clamp(u / .22, 0, 1)) * (1 - sstep(clamp((u - .8) / .2, 0, 1))), sw = Math.sin(a.t * 3.1) * .03 * k, pr = Math.sin(a.t * 4.4) * .04 * k;
      const pose = { bx: (.3 + sw) * k, bz: -h * .03 * k, hx: .44 * k, hz: h * .42 * k, y: -.04 * k, llz: .05 * k, lrz: -.05 * k, lke: .15 * k, rke: .15 * k };
      if (h > 0) { pose.arx = -2.21 * k + pr; pose.are = .51 * k; pose.arz = -.43 * k; pose.alx = -.1 * k; pose.ale = .4 * k; pose.alz = .15 * k; }
      else { pose.alx = -2.21 * k + pr; pose.ale = .51 * k; pose.alz = .43 * k; pose.arx = -.1 * k; pose.are = .4 * k; pose.arz = -.15 * k; }
      setRigPose(r, pose); break;
    }
    case 'rosin': {            // 止滑粉（真實流程）：①投球手把球放到手套上 → ②投球手伸下去抓粉（拍粉袋 3 下）→ ③起身、手指／掌心搓抹粉 → ④從手套裡把球拿回、握在投球手上
      // 球的位置由 13-ui-input-menu 的 rosinBallPos() 依同一組時間軸跟著手走（手上→手套→手上）
      const h = o.hand || 1, ss = sstep, c01 = x => clamp(x, 0, 1);
      const rise = ss(c01(u / .08)) * (1 - ss(c01((u - .95) / .05)));                       // 雙手舉到胸前（結尾放鬆回垂手）
      const bend = ss(c01((u - .16) / .12)) * (1 - ss(c01((u - .52) / .10)));              // 彎腰往粉袋方向
      const wBag = ss(c01((u - .16) / .10)) * (1 - ss(c01((u - .52) / .08)));              // 投球手離開手套、伸向粉袋的比重
      const pu = c01((u - .30) / .22), d = (u > .30 && u < .52) ? .5 - .5 * Math.cos(Math.PI * 6 * pu) : (u <= .30 ? 0 : 0);   // 抓粉：下去碰粉袋→抬起，共 3 次（d=1 時手碰到袋）
      const rubW = ss(c01((u - .58) / .04)) * (1 - ss(c01((u - .80) / .04)));              // 搓粉
      const deep = window.PLAYERLOOK && PLAYERLOOK.get() === 'real';      // 寫實身形蹲得更低才摸得到粉袋
      const bxN = (deep ? .95 : .7) * bend + .12 * rise * (1 - bend);                                      // 目前身體前傾量
      const chest = -1.15 - bxN;                                                            // 讓手在世界座標維持在胸前（不隨彎腰晃掉）
      const rubS = Math.sin(a.t * 15) * rubW;
      const tx = (chest * (1 - wBag) + (-.7 + .5 * d) * wBag) * rise + (-.12 + rubS * .16) * rubW;
      const te = (.55 * (1 - wBag) + (.05) * wBag) * rise + .5 * rubW;
      const tIn = (.45 * (1 - wBag) + .05 * wBag) * rise + .15 * rubW + rubS * .12;
      const gx = chest * rise, ge = .55 * rise, gIn = .45 * rise;                           // 手套手：一直舉在胸前托著球
      const pose = { bx: bxN, by: -.2 * h * bend, y: -.45 * bend, hx: .25 * bend + .1 * rise * (1 - bend) - .12 * rubW, llx: -.2 * bend, lrx: -.2 * bend, lke: (deep ? 1.35 : .8) * bend, rke: (deep ? 1.35 : .8) * bend };      // 彎腰＋屈膝蹲低，手才碰得到地上的粉袋（v1.1.27：身體 -.3→-.45、加膝彎，拍粉袋時手到袋心約 .16m）
      if (h > 0) { pose.arx = tx; pose.are = te; pose.arz = tIn; pose.alx = gx; pose.ale = ge; pose.alz = -gIn; }
      else { pose.alx = tx; pose.ale = te; pose.alz = -tIn; pose.arx = gx; pose.are = ge; pose.arz = gIn; }
      setRigPose(r, pose);
      if (d > .9) { if (!a._pdn) { a._pdn = 1; rosinHandFx(r, h, 14, .6); } } else if (d < .5) a._pdn = 0;      // 手碰粉袋：震落一撮細粉
      if (u > .60 && u < .80) { const kk = Math.floor((u - .60) / .03); if (kk !== a._rk) { a._rk = kk; if (kk % 2 === 0) rosinHandFx(r, h, 5, .15); } }      // 搓粉：細粉從指掌間飄落
      break;
    }
    case 'pcatch': { const k = Math.sin(Math.PI * clamp(u, 0, 1)); setRigPose(r, { bx: .35 - .12 * k, alx: -1.1 - .5 * k, arx: -.4 - .2 * k, llx: -.9, lrx: -.9, y: -.45 + .05 * k, hx: .12 * k, sq: 1 }); break; }      // 蹲捕：接球時手套前伸、身體微微後仰
    case 'cset': case 'catch': if (o.cg && o.T) { catcherPose(r, a, o); break; } setRigPose(r, { alx: -2.4 * Math.sin(Math.min(u * 1.6, 1) * Math.PI / 2), bx: .1, llx: -.2, lrx: -.2 }); break;      // 捕手有 cg（依球落點解出的姿勢）就用 catcherPose：手套會到球的位置；其他野手接球維持原本動作
    case 'dive': { const e = sstep(u); setRigPose(r, { bx: 1.3 * e, alx: -2.75, ale: .1, arx: -2.55, are: .3, alz: .12, arz: -.12, llx: .3, lke: .8, lrx: .05, rke: .45, hx: -.7 * e, y: -.3 * u }); r.root.position.y = (typeof moundY === 'function') ? moundY(r.root.position.x, r.root.position.z) : 0; /* v1.2.6 投手丘撲接不再陷進丘面 */ break; }      // 撲接：雙臂前伸、雙腿在後微彎、頭抬起看球
    case 'pickup': setRigPose(r, { lke: 1.0 * Math.sin(u * Math.PI), rke: .8 * Math.sin(u * Math.PI), ale: .35 * Math.sin(u * Math.PI), are: .35 * Math.sin(u * Math.PI), bx: .95 * Math.sin(Math.min(1, u * 1.15) * Math.PI) + .1, alx: .2 - 1.0 * sstep(u), arx: .2 - 1.0 * sstep(u), llx: -.5 * Math.sin(u * Math.PI), lrx: .4 * Math.sin(u * Math.PI), y: -.25 * Math.sin(u * Math.PI) }); break;
    case 'slide': { const ld = (r.root.id & 1) ? 1 : -1, wS = sstep(clamp(u / .14, 0, 1)) * (1 - sstep(clamp((u - .62) / .16, 0, 1))), wP = sstep(clamp((u - .62) / .16, 0, 1)) * (1 - sstep(clamp((u - .8) / .2, 0, 1))), sd = sstep(clamp((u - .14) / .45, 0, 1)) * .05;
      const S = ld > 0 ? SLD_S : flipP(SLD_S), pz = poseMix([[wS, S], [wP, SLD_P]]); pz.bx = (pz.bx || 0) - sd * wS; setRigPose(r, pz); break; }      // 腳先滑壘：滑行中身體再慢慢往後躺一點；之後彈起成蹲姿再站直
    case 'hdive': { const wS = sstep(clamp(u / .16, 0, 1)) * (1 - sstep(clamp((u - .58) / .18, 0, 1))), wP = sstep(clamp((u - .58) / .18, 0, 1)) * (1 - sstep(clamp((u - .78) / .22, 0, 1)));
      setRigPose(r, poseMix([[wS, DIV_S], [wP, DIV_P]])); break; }      // 頭部先撲壘：平撲滑行，之後雙手撐地收膝站起
    case 'cheer': setRigPose(r, { lke: .7 * Math.abs(Math.sin(a.t * 7)), rke: .7 * Math.abs(Math.sin(a.t * 7)), ale: .3 + .25 * Math.sin(a.t * 14), are: .3 - .25 * Math.sin(a.t * 14), alx: -2.9 + Math.sin(a.t * 14) * .3, arx: -2.9 - Math.sin(a.t * 14) * .3, alz: .3, arz: -.3, y: Math.abs(Math.sin(a.t * 7)) * .55 }); if (u >= 1) a.dur = 1e9; return;
    case 'down': setRigPose(r, { lke: .3, rke: .3, ale: .2, are: .2, bx: .7, alx: .4, arx: .4, y: -.15 }); return;
    case 'rage': { const q = Math.sin(a.t * 11), q2 = Math.sin(a.t * 5.3); setRigPose(r, { lke: Math.max(0, q) * .9, rke: Math.max(0, -q) * .9, ale: 1 + .6 * q, are: 1 - .6 * q, bx: .28 + q2 * .08, by: q2 * .35, alx: -2.5 + q * .5, arx: -2.7 - q * .5, alz: .5, arz: -.5, llx: q * .55, lrx: -q * .55, hx: -.2 + q * .15, y: Math.abs(q) * .2 }); break; }      // 暴怒：跺腳、雙手亂揮
    case 'ko': setRigPose(r, { bx: .15, bz: 1.45, alx: -.3, arx: .3, llx: .1, lrx: -.05, hx: .4, y: -.05 }); return;      // 昏倒：整個人倒地不動
    case 'kneel': setRigPose(r, { lke: .9, rke: 2.1, ale: .3, are: .3, bx: .85, alx: -.5, arx: -.5, llx: -.9, lrx: .2, hx: .2, y: -.32 }); return;      // 跪地查看／受驚
    case 'writhe': { const w1 = Math.sin(a.t * 8.5), w2 = Math.sin(a.t * 3.3); setRigPose(r, { ale: 1 + .5 * w1, are: 1 - .5 * w1, lke: .9 + .5 * w1, rke: .6 - .5 * w1, bx: .55 + w2 * .12, bz: 1.28 + w1 * .1, alx: -1.1 + w1 * .7, arx: -.7 - w1 * .7, llx: .7 + w1 * .55, lrx: .25 - w1 * .55, hx: .3 + w2 * .2, y: -.12 }); return; }      // 被球砸中：側倒在地，抱著痛處翻滾
    case 'hbpPain': hbpPainPose(r, a); return;      // 被球砸中：依部位＋傷勢的痛苦動作（見 hbpPainPose）
    // ---- 全壘打回到本壘的慶祝動作（隨機抽一種）----
    case 'cel1': { const j = Math.abs(Math.sin(a.t * 4.2)); setRigPose(r, { lke: .9 * j, rke: .9 * j, ale: .2, are: .2, alx: -2.95, arx: -2.95, alz: .35, arz: -.35, y: j * .8, bx: -.12 * j, llx: -.4 * j, lrx: -.4 * j }); if (u >= 1) r.anim = { name: 'cheer', t: 0, dur: 1, opt: {} }; return; }          // 連續大跳＋雙手高舉
    case 'cel2': { const e = sstep(u); setRigPose(r, { lke: .5 * Math.abs(Math.sin(a.t * 3)), rke: .5 * Math.abs(Math.sin(a.t * 3)), are: .1, ale: .3, by: e * Math.PI * 4, arx: -3.0, alx: .2, y: Math.abs(Math.sin(a.t * 3)) * .3 }); if (u >= 1) r.anim = { name: 'cheer', t: 0, dur: 1, opt: {} }; return; }                      // 單手指天旋轉兩圈
    case 'cel3': { if (u < .55) setRigPose(r, { lke: .4 * Math.abs(Math.sin(a.t * 5)), rke: .4 * Math.abs(Math.sin(a.t * 5)), are: .08, ale: .25, arx: -3.05, alx: .3, hx: -.5, y: Math.abs(Math.sin(a.t * 5)) * .25, bz: Math.sin(a.t * 5) * .06 }); else setRigPose(r, { lke: .2 * Math.sin((u - .55) / .45 * Math.PI), rke: .2 * Math.sin((u - .55) / .45 * Math.PI), ale: .25, are: .25, bx: .95 * Math.sin((u - .55) / .45 * Math.PI), alx: .2, arx: .2 }); if (u >= 1) r.anim = { name: 'cheer', t: 0, dur: 1, opt: {} }; return; }   // 指天感謝後鞠躬
    case 'cel4': { const s = Math.sin(a.t * 7); setRigPose(r, { ale: 1.9 + s * .15, are: 1.9 - s * .15, lke: .15, rke: .15, alz: 1.5, arz: -1.5, alx: -.5 + s * .3, arx: -.5 - s * .3, bz: s * .12, y: Math.abs(s) * .12, hx: -.15 }); if (u >= 1) r.anim = { name: 'cheer', t: 0, dur: 1, opt: {} }; return; }                          // 擺肌肉秀
    case 'cel5': { const s = Math.sin(a.t * 6), s2 = Math.sin(a.t * 12); setRigPose(r, { ale: .9 + .4 * Math.abs(s2), are: .9 + .4 * Math.abs(s2), lke: Math.max(0, s2) * .7, rke: Math.max(0, -s2) * .7, by: s * .5, bz: s2 * .14, alx: -2.4 * Math.max(0, s), arx: -2.4 * Math.max(0, -s), llx: s2 * .5, lrx: -s2 * .5, y: Math.abs(s) * .15 }); if (u >= 1) r.anim = { name: 'cheer', t: 0, dur: 1, opt: {} }; return; }  // 搖擺舞
    case 'cel6': { const b = Math.abs(Math.sin(a.t * 2.6)); setRigPose(r, { lke: .12 * b, rke: .12 * b, ale: .3, are: .3, bx: .85 * b, alz: 1.3, arz: -1.3, alx: -.2, arx: -.2, hx: -.3 * b }); if (u >= 1) r.anim = { name: 'cheer', t: 0, dur: 1, opt: {} }; return; }                                   // 向球迷三鞠躬
    case 'cel7': { const e = clamp(u * 2, 0, 1), jmp = Math.sin(Math.PI * e), p2 = Math.sin(a.t * 12) * (u > .5 ? 1 : 0); setRigPose(r, { lke: .9 * jmp, rke: .9 * jmp, ale: .45 + .4 * Math.abs(p2), are: .45 + .4 * Math.abs(p2), bx: -.7 * jmp, y: jmp * 1.1, alx: -2.9 + p2 * .5, arx: -2.9 - p2 * .5, alz: .3, arz: -.3, llx: -.5 * jmp, lrx: -.5 * jmp }); if (u >= 1) r.anim = { name: 'cheer', t: 0, dur: 1, opt: {} }; return; }  // 後仰高跳＋雙拳連揮
    case 'point': setRigPose(r, { arx: -1.55, alx: 0 }); return;
    case 'eject': { const s = sstep(clamp(u / .18, 0, 1)), j = u > .18 ? Math.sin((u - .18) * 26) * .28 : 0; setRigPose(r, { arx: -2.95 * s + j * s, arz: -.45 * s, alx: -.25 * s, bx: .14 * s, hx: -.15 * s, y: .04 * s }); break; }      // 主審驅逐手勢：單手高舉、用力往外比（拇指向外甩）
    case 'ump': setRigPose(r, { arx: -2.7 * sstep(u), alx: 0 }); break;
    case 'ready': setRigPose(r, { bx: .55, alx: .9, arx: .9, llx: -.5, lrx: -.5, y: -.22 }); return;
    case 'crouch': setRigPose(r, { bx: .35, alx: -1.1, arx: -.4, llx: -.9, lrx: -.9, y: -.45, sq: 1 }); return;
    default: setRigPose(r, {});
  }
  if (u >= 1 && !o.hold) { r.anim = null; }
}
const GHOST_OP = .42;      // 捕手／主審在打擊視角的透明度（越小越透明；下限見 setGhostOp，絕不會完全隱形）
function ghostRig(r, op) {
  // 半透明（讓好球帶看得清楚）的捕手／主審：整段打擊視角（含擊球後鏡頭跟隨）都透明；只有捕手去撿球、換其他攝影視角、與裁判理論／驅逐出場時才是實體（updateGhostRigs 淡入淡出）。
  // 透明時從背後看不應透出臉部五官（眼睛、眉毛、臉頰、眼睛下的黑貼、鬍子、墨鏡、帽簷等位在頭前方的零件），一律隱藏；變回實體時再顯示。
  if (!r._gh) {
    const g = r._gh = { hid: [], mats: [], op: 1, u: { value: 0 } };
    const front = o => o.position.z > .1 || (o.isGroup && o.children.length > 0 && o.children.every(c => c.position.z > .1));      // 面罩（捕手：位置在頭中心、桿子在臉前面的群組）也算「臉前面的零件」
    if (r.head) r.head.children.forEach(o => { if (!o.isMesh && !o.isGroup) return; const gm = o.geometry, pr = gm && gm.parameters; if (front(o) || (pr && pr.phiStart === 0 && pr.phiLength === Math.PI) || gm === GEO.eye || gm === GEO.cheek || (gm && gm.type === 'TorusGeometry')) { if (o.visible) g.hid.push(o); } });      // 面罩的圈圈（Torus）也一起隱藏
    if (r.suFace && r.suFace.mesh && g.hid.indexOf(r.suFace.mesh) < 0) g.hid.push(r.suFace.mesh);      // 小使刺繡臉貼圖：半透明時隱藏
    r.root.traverse(o => ghostTrack(g, o));
  }
  setGhostOp(r, op);
}
const GH_HOLE = { value: new THREE.Vector4(0, 0, 0.0001, 0.0001) };      // 視窗：中心 (x,y)、半徑 (rx,ry)（NDC，-1..1）
function ghostPatch(m, g) {      // 在材質上加「螢幕空間抖動鏤空」：視窗內依強度（g.u）把像素抖動丟掉，視窗外照常繪製（仍是不透明＋寫入深度，陰影也不受影響）
  if (m._ghp || !(m.isMeshPhongMaterial || m.isMeshBasicMaterial || m.isMeshLambertMaterial || m.isMeshStandardMaterial)) return; m._ghp = 1;
  m.onBeforeCompile = function (sh) {
    sh.uniforms.uGhHole = GH_HOLE; sh.uniforms.uGhStr = g.u;
    sh.vertexShader = 'varying vec4 vGhClip;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGhClip = gl_Position;');
    sh.fragmentShader = 'uniform vec4 uGhHole; uniform float uGhStr; varying vec4 vGhClip;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n if (uGhStr > 0.001) { vec2 nd = vGhClip.xy / vGhClip.w; float e = length((nd - uGhHole.xy) / uGhHole.zw); float w = uGhStr * (1.0 - smoothstep(1.0, 1.75, e)); float a = mix(1.0, 0.16, w); float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (n > a) discard; }\n');
  };
  m.customProgramCacheKey = () => 'ghole1'; m.needsUpdate = true;
}
const _ghV = new THREE.Vector3(), _ghM = new THREE.Matrix4();
function ghostHoleUpdate() {      // 把「好球帶＋打擊區（含打者）」投影到螢幕，算出視窗的位置與大小
  try {
    if (typeof camera === 'undefined') return; camera.updateMatrixWorld(true); _ghM.copy(camera.matrixWorld).invert();
    const bx = (E.bat && E.bat.x != null) ? E.bat.x : 1.9, bz = (E.bat && E.bat.z != null) ? E.bat.z : .35;
    const P = [[-.5, .3, 0], [.5, .3, 0], [-.5, 1.4, 0], [.5, 1.4, 0], [bx - .6, .05, bz], [bx + .6, .05, bz], [bx - .6, 2.0, bz], [bx + .6, 2.0, bz], [0, 0, .1]];
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const q of P) { _ghV.set(q[0], q[1], q[2]).applyMatrix4(_ghM); if (_ghV.z > -.1) { x0 = -1.2; x1 = 1.2; y0 = -1.2; y1 = 1.2; break; } _ghV.applyMatrix4(camera.projectionMatrix); if (_ghV.x < x0) x0 = _ghV.x; if (_ghV.x > x1) x1 = _ghV.x; if (_ghV.y < y0) y0 = _ghV.y; if (_ghV.y > y1) y1 = _ghV.y; }
    GH_HOLE.value.set((x0 + x1) / 2, (y0 + y1) / 2, Math.max(.12, (x1 - x0) / 2 * 1.3 + .05), Math.max(.12, (y1 - y0) / 2 * 1.3 + .06));
  } catch (e) { }
}
function ghostTrack(g, o) {      // 把一個 mesh 的材質換成專屬複本並登記；材質被換膚（甲子園／黏土／自訂外觀）換掉時會重新登記
  if (!o.isMesh || !o.material || o.geometry === shadowGeo || Array.isArray(o.material) || (o.material.map && o.material.map === shadowTex)) return;
  const m0 = o.material, old = g.mats.find(q => q.o === o);
  const op0 = m0.opacity == null || !isFinite(m0.opacity) ? 1 : m0.opacity, base = op0 < .999 && g.op < .999 && Math.abs(op0 - g.op * (old ? old.op : 1)) < .02 ? (old ? old.op : 1) : op0;      // 新材質若是沿用半透明複本的透明度，要還原成原本的不透明度，免得透明度被乘兩次而隱形
  const m = m0.clone(); o.material = m; ghostPatch(m, g);
  if (old) { old.m = m; old.tr = !!m0.transparent && base < .999; old.dw = m0.depthWrite !== false; old.op = base; }
  else g.mats.push({ o, m, tr: !!m0.transparent, dw: m0.depthWrite !== false, op: base });
}
function ghostSync(r) {      // 每隔一段時間檢查：材質被換掉、或新長出來的零件（外觀更新）都重新套上半透明設定
  const g = r && r._gh; if (!g) return;
  let dirty = false; for (const q of g.mats) if (q.o.material !== q.m) { dirty = true; break; }
  const seen = new Set(g.mats.map(q => q.o)); let n = 0; r.root.traverse(o => { if (o.isMesh) n++; });
  /* v1.5.83：零件「數量不變但被換掉」（如擬真手套）也要補套半透明，不能只比數量 */
  r.root.traverse(o => { if (o.isMesh && (dirty || !seen.has(o))) { const q = g.mats.find(x => x.o === o); if (!q || o.material !== q.m) ghostTrack(g, o); } });
  setGhostOp(r, g.op);
}
function ghostK(r, o) {      // v1.6.56：上半身（頭盔、面罩、肩膀）更透明，身體下半維持較清楚的原色
  try { const g = r._gh; if (!g._bb) g._bb = new THREE.Box3().setFromObject(r.root); const bb = g._bb, h = (bb.max.y - bb.min.y) || 1, c = new THREE.Box3().setFromObject(o); return (((c.min.y + c.max.y) / 2 - bb.min.y) / h) > .62 ? .6 : 1; } catch (e) { return 1; }
}
function setGhostOp(r, op) {
  const g = r && r._gh; if (!g) return; if (!isFinite(op)) op = 1; op = Math.min(1, Math.max(GHOST_OP * .8, op)); const solid = op >= .995; g.op = op;      // 下限：就算算出怪值也不會完全隱形
  g.u.value = solid ? 0 : Math.min(1, Math.max(0, (1 - op) / (1 - GHOST_OP)));      // v1.6.64：不再改材質透明度（半透明會有零件互相透出／排序疊影的怪異感）；改成螢幕空間的柔邊「視窗」——只有好球帶＋打者那一塊畫面把捕手／主審抖動淡化，視窗外完全實體
  const show = op >= .9; for (const o of g.hid) o.visible = show;
}
function ghostEjecting() {      // 與裁判理論／驅逐出場／全武行：主審、捕手要以實體顯示
  try {
    if (typeof EJ_CARD !== 'undefined' && EJ_CARD) return true;
    if (E.ump && E.ump.anim && E.ump.anim.name === 'eject') return true;
    if (typeof EV !== 'undefined' && EV && EV.brawl) return true;
    if (G.phase === 'brawl') return true;
  } catch (e) { }
  return false;
}
function catcherFetching() {      // 捕手離開本壘後方去撿球／追球（暴投、捕逸、界外彈開等）
  const C = E.F && E.F.C; if (!C) return false; const d = DEFAULT_POS.C;
  if ((C.x - d.x) * (C.x - d.x) + (C.z - d.z) * (C.z - d.z) > 6.25) return true;      // 離開原位超過 2.5 公尺
  try { if (typeof PL !== 'undefined' && PL && (PL.looseF === C || (PL.holder === C && PL.state === 'loose'))) return true; } catch (e) { }
  return false;
}
function ghostWanted(r) {      // 捕手／主審要不要半透明：整段「打擊視角」（含擊球後鏡頭跟隨的那一小段）都維持半透明，不再依投球階段忽隱忽現
  if (G.mode !== 'play' || typeof CAMC === 'undefined' || (CAMC.mode !== 'bat' && CAMC.mode !== 'batfollow')) return false;      // 換成其他攝影視角 → 正常顯示
  if (ghostEjecting()) return false;
  if (r && E.ump && r === E.ump && E.argC && E.argC.st === 'argue') return false;      // 教練上前與主審理論時，主審正常顯示
  if (r && E.F && E.F.C && r === E.F.C.rig && catcherFetching()) return false;      // 捕手去撿球時正常顯示
  return true;      // v1.6.59：只要鏡頭在打擊區視角（bat／batfollow）就一律半透明；其餘視角（上面已 return false）一律實體顯示。原 v1.6.56 的 ghostBlocks（只有擋到打者才透明）不再使用
}
function ghostBlocks(r) {
  try {
    const b = E.bat && E.bat.rig; if (!b || !r || typeof camera === 'undefined') return true;
    const V = ghostBlocks._v || (ghostBlocks._v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
    const rp = r.root.position, bp = b.root.position; if (camera.position.distanceTo(rp) > camera.position.distanceTo(bp) + .6) return false;      // 在擊球員後方的人擋不到
    V[0].set(rp.x, rp.y + 1.0, rp.z).project(camera); V[1].set(bp.x, bp.y + 1.0, bp.z).project(camera); V[2].set(rp.x, rp.y + 1.7, rp.z).project(camera); V[3].set(rp.x, rp.y, rp.z).project(camera);
    if (V[0].z > 1 || V[1].z > 1) return false;
    const asp = (innerWidth || 1) / (innerHeight || 1), hs = Math.abs(V[2].y - V[3].y), dx = (V[0].x - V[1].x) * asp, dy = V[0].y - V[1].y, th = hs * ((r._gh && r._gh.op < .9) ? .95 : .7) + .03;      // 螢幕上的人影大小決定重疊範圍（已半透明時放寬一點，避免邊緣閃動）
    return Math.hypot(dx, dy) < th;
  } catch (e) { return true; }
}
let GHOST_T = 0;
function updateGhostRigs(dt) {
  ghostHoleUpdate();
  const k = Math.min(1, Math.max(0, dt || .016) * 9); GHOST_T = (GHOST_T || 0) + 1;
  for (const r of [E.F && E.F.C && E.F.C.rig, E.ump]) { const g = r && r._gh; if (!g) continue; if (GHOST_T % 20 === 0) ghostSync(r); const tg = ghostWanted(r) ? GHOST_OP : 1; let op = g.op + (tg - g.op) * k; if (Math.abs(tg - op) < .01) op = tg; if (op !== g.op) setGhostOp(r, op); }
}
const smx = k => k * k * (3 - 2 * k);
const BP_KEYS = ['by', 'bx', 'bz', 'y', 'llz', 'lrz', 'llx', 'lrx', 'alx', 'arx', 'alz', 'arz', 'hx', 'hy', 'hz', 'px', 'py', 'pz', 'th', 'tl'];
function bsParams(r, kind, u) {          // 依該打者的個人風格，算出（站姿／揮棒／短打）的身體與球棒姿勢
  const S = r.bs || BS_DEF, t = r.t, P = {}, wg = Math.sin(t * S.wagF), bob = Math.sin(t * 3) * .03, ax = -1.25 + S.hd;
  const base = { px: -.1, py: 1.14 - S.hd * .45 - (r.bodyY || 0), pz: .45 - S.hd * .2 };      // 球棒位置扣掉上半身抬高量：揮棒打擊區高度不變
  if (kind === 'swing') {
    const op = r.anim && r.anim.opt, wh = op && op.whiff ? 1 : 0, V = (op && op.sv) || SWV_Z, W = wh ? ((op && op.wr) || WRS_Z) : WRS_Z, vk = smx(clamp((u - .18) / .3, 0, 1)); let th, tl, by;      // V＝這次的揮棒型、W＝揮空反應（vk：u≤.18 為 0，與站姿蓄力銜接不跳動）
    const th0 = S.bth, tl0 = S.btl, by0 = S.yaw, th1 = th0 - S.ld, tl1 = tl0 - .1, by1 = by0 - S.ld, th2 = -.2 + S.cth, tl2 = .03 + S.up, by2 = .8 + S.cby;
    if (u < .15) { const k = smx(u / .15); th = th0 + (th1 - th0) * k; tl = tl0 + (tl1 - tl0) * k; by = by0 + (by1 - by0) * k; }
    else if (u < .5) { const x = (u - .15) / .35, kb = Math.pow(x, 1.55), kh = Math.pow(x, 2.3), kt = Math.pow(x, 2.0); th = th1 + (th2 - th1) * kh; tl = tl1 + (tl2 - tl1) * kt; by = by1 + (by2 - by1) * kb; }      // 加速段：越揮越快、擊球點速度最大；身體(kb)先轉、手與棒頭(kh)稍晚才追上＝鞭打感（原本是對稱的 smoothstep，擊球瞬間速度反而是 0，看起來像「停一下再揮」）
    else { const y = (u - .5) / .5, kf = 1 - Math.pow(1 - y, 2.2), vf = V.fin * (wh ? W.fin : 1); th = th2 + (1.35 * vf + W.th * wh) * S.fin * kf; tl = tl2 + (1.1 * vf + W.tl * wh) * S.finT * kf; by = by2 + (.5 * vf + W.by * wh) * S.fin * kf; }      // 送棒：從擊球點的速度順勢帶出去、再慢慢收（不是從 0 速重新起跑）；送棒更大、身體轉得更徹底
    const sm5 = u > .5 ? smx((u - .5) / .5) : 0, whx = wh ? W.lean * sm5 : 0, lg = wh ? W.leg * sm5 : 0, kick = S.kick * V.kick * Math.sin(Math.PI * clamp(u / .42, 0, 1)) * .95, relv = Math.max(S.rel, V.rel, wh ? W.rel : 0), rk = relv > 0 && u > .62 ? smx((u - .62) / .38) * relv : 0, stepK = V.step * vk * (1 - .5 * smx(clamp((u - .6) / .4, 0, 1)));
    const dip = .07 * Math.sin(Math.PI * clamp(u / .55, 0, 1)), hd0 = .2 * (u < .6 ? 1 : 1 - smx((u - .6) / .4));      // 揮棒時重心先下沉再頂起；頭部壓低盯著擊球點
    Object.assign(P, { hx: hd0, by, bx: S.lean + .1 * Math.sin(Math.PI * clamp(u / .6, 0, 1)) + (u > .15 ? S.up * 1.6 * smx(clamp((u - .15) / .35, 0, 1)) : 0) + whx + V.lean * vk, y: -S.crouch * (1 - .6 * u) - dip - V.dip * vk * (1 - smx(clamp((u - .4) / .3, 0, 1))) + V.hop * Math.sin(Math.PI * clamp((u - .3) / .45, 0, 1)) + W.hop * wh * Math.sin(Math.PI * clamp((u - .5) / .5, 0, 1)), llx: S.llx * (1 - u) + .12 * u - kick - stepK + lg, lrx: S.lrx * (1 - u) - .1 * u - lg,
      alx: ax, arx: ax, alz: -S.spread + rk * 1.3, arz: S.spread, hy: S.hy * (1 - .6 * u), llz: -S.fsp * (1 - .45 * u) - V.wide * vk, lrz: S.fsp * (1 - .45 * u) + V.wide * vk }, base, { th, tl });
    // v1.0.9 出力揮棒：蓄力（雙手後拉、重心後坐）→ 蹬地轉髖（重心前送、後腳蹬）→ 雙臂伸直送出擊球 → 全力送棒（手臂繞過肩、上身頂起）。棒子路徑（th/tl/by）完全不動，只加身體與手臂，擊球判定與棒影不受影響
    { const loadK = smx(clamp(u / .15, 0, 1)) * (1 - smx(clamp((u - .15) / .22, 0, 1))), driveK = smx(clamp((u - .12) / .38, 0, 1)), finK = smx(clamp((u - .5) / .4, 0, 1)), pw = wh ? W.pw : 1;
      const dA = .17 * loadK - (.15 * driveK * (1 - finK) + .3 * finK * pw) * V.arm; P.alx += dA; P.arx += dA;
      P.bz = (P.bz || 0) + .085 * loadK - .06 * driveK * (1 - finK) - .035 * finK;      // 重心：先坐到後腳、再壓向前腳
      P.y += -.05 * loadK - .03 * driveK * (1 - finK) + .05 * finK;                    // 蓄力下沉、蹬地後頂起
      P.lrx += .2 * driveK * (1 - .4 * finK); P.lrz += .1 * finK;                      // 後腳蹬地、腳尖轉向投手
      P.llx -= .1 * driveK * (1 - finK);                                               // 前腳踩穩頂住
      P.bx += .05 * driveK * (1 - finK) * pw; }
  } else if (kind === 'stance') {
    const tapK = S.tap * Math.pow(Math.max(0, Math.sin(t * S.tapF)), 5);
    Object.assign(P, { by: S.yaw, bx: S.lean, y: -S.crouch + bob, llx: S.llx - tapK * .55, lrx: S.lrx, alx: ax + wg * S.wag * .5, arx: ax + wg * S.wag * .5, alz: -S.spread, arz: S.spread, hy: S.hy, llz: -S.fsp, lrz: S.fsp },
      { px: base.px, py: base.py + bob + wg * S.wag * .25, pz: base.pz, th: S.bth + wg * S.wag * .6, tl: S.btl + wg * S.wag * 1.4 });
  } else {
    Object.assign(P, { bx: .5, by: .95, alx: -1.0, arx: -1.0, alz: -.45, arz: .45, llx: -.4, lrx: -.4, llz: -.15, lrz: .15, y: -.1, px: 0, py: 1.0 - (r.bodyY || 0), pz: .5, th: -1.57, tl: .05 });
  }
  return P;
}
function batterPose(r, kind, u) {
  const bat = r.bat, tilt = r.batTilt; if (!bat) return; let P;
  if (kind === 'recover') {            // 揮完（尤其揮空）後：先停一下收揮棒，再自然回到自己的預備姿勢
    const A = bsParams(r, 'swing', 1), B = bsParams(r, 'stance', 0), k = smx(clamp((u - .12) / .88, 0, 1)); P = {};
    for (const key of BP_KEYS) P[key] = (A[key] || 0) + ((B[key] || 0) - (A[key] || 0)) * k;
    const op = r.anim && r.anim.opt, W = op && op.whiff ? op.wr : null;
    if (W) {      // 揮空反應（疊加在收棒動作上；u=0 時為 0 與揮棒終點銜接）：低頭、搖頭、瞄一眼、垂肩
      const env = smx(clamp(u / .22, 0, 1)) * (1 - smx(clamp((u - .6) / .4, 0, 1))), sg = r.side < 0 ? -1 : 1;
      P.hx = (P.hx || 0) + W.hx * env; P.hy = (P.hy || 0) + (W.hyo * sg + Math.sin(u * W.hf * Math.PI * 2) * W.hs) * env;
      P.bx = (P.bx || 0) + W.rbx * env; P.y = (P.y || 0) + W.ry * env; P.alx = (P.alx || 0) + W.ra * env; P.arx = (P.arx || 0) + W.ra * env;
    }
  } else P = bsParams(r, kind, u);
  if (kind === 'stance') {      // 球飛來時打者逐漸「蓄力」：手往後拉、重心微沉、前腳準備踏出，按下揮棒才能瞬間爆發（不再從靜止站姿直接彈出）
    r.loadK = (r.loadK || 0) + ((r.loadT || 0) - (r.loadK || 0)) * .2;
    if (r.loadK > .01) { const L = bsParams(r, 'swing', .22), k = r.loadK; for (const key of BP_KEYS) P[key] = (P[key] || 0) + ((L[key] || 0) - (P[key] || 0)) * k; }
  }
  setRigPose(r, P); bat.position.set(P.px || 0, P.py || 0, P.pz || 0); bat.rotation.set(0, P.th || 0, 0); tilt.rotation.set(0, 0, P.tl || 0);
  if (r.batShake) { const el = r.t - r.batShake.t0; if (el > .4 || el < 0) r.batShake = null; else tilt.rotation.z += Math.sin(el * 95) * r.batShake.amp * Math.exp(-el * 11); }      // 擊球後棒身餘震：甜蜜點只有輕輕一抖，吃到握把／球頭、擦棒則震得明顯
}
function faceRig(r, x, z) { const dx = x - r.root.position.x, dz = z - r.root.position.z; if (dx * dx + dz * dz > 1e-4) r.root.rotation.y = Math.atan2(dx, dz); }

/* ---------- ball ---------- */
const seamTex = canvasTex(256, 128, (g, w, h) => {      // 棒球縫線貼圖：旋轉才看得出球種
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8281e'; g.lineWidth = 5;
  for (const off of [h * .3, h * .7]) { g.beginPath(); for (let x = 0; x <= w; x += 4) { const y = off + Math.sin(x / w * Math.PI * 4) * h * .13; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  g.lineWidth = 2; for (let x = 0; x < w; x += 10) { const y1 = h * .3 + Math.sin(x / w * Math.PI * 4) * h * .13, y2 = h * .7 + Math.sin(x / w * Math.PI * 4) * h * .13; g.beginPath(); g.moveTo(x, y1 - 6); g.lineTo(x + 3, y1 + 6); g.moveTo(x, y2 - 6); g.lineTo(x + 3, y2 + 6); g.stroke(); }
});
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * .9, 14, 10), new THREE.MeshPhongMaterial({ color: 0xffffff, map: seamTex, shininess: 60 })); ballMesh.visible = false; scene.add(ballMesh);
const ballShadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); ballShadow.rotation.x = -Math.PI / 2; ballShadow.position.y = .05; ballShadow.scale.set(1, 1, 1); ballShadow.visible = false; scene.add(ballShadow);
const TRAIL_N = 26; const trail = []; for (let i = 0; i < TRAIL_N; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * (.8 - i / TRAIL_N * .55), 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .0 })); m.visible = false; scene.add(m); trail.push(m); }
const trailPos = [];
function setBall(p, vis, trailCol, tfx) {
  ballMesh.visible = vis; ballShadow.visible = vis; if (!vis) { trail.forEach(t => t.visible = false); return; }
  ballMesh.position.set(p.x, p.y, p.z); ballShadow.position.set(p.x, .05, p.z); const s = 1.1 + p.y * .12; ballShadow.scale.set(s, s, 1); ballShadow.material.opacity = clamp(1 - p.y * .022, .3, 1);
  ballShadow.material.opacity = clamp(1 - p.y / 40, .25, 1);
  if (trailCol !== undefined) {
    trailPos.unshift(p.clone ? p.clone() : new V3(p.x, p.y, p.z)); if (trailPos.length > TRAIL_N) trailPos.pop();
    const tn = tfx ? tfx.n : TRAIL_N, top = tfx ? tfx.op : .5, fl = tfx && tfx.flicker ? .55 + Math.random() * .45 : 1;
    for (let i = 0; i < TRAIL_N; i++) { const t = trail[i], q = trailPos[i]; if (q && i > 0 && i < tn) { t.visible = true; t.position.copy(q); t.material.color.set(trailCol); t.material.opacity = (1 - i / tn) * top * fl; } else t.visible = false; }
  } else { trailPos.length = 0; trail.forEach(t => t.visible = false); }
}

/* ---------- hit burst ---------- */
const burstTex = canvasTex(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(64, 64, 2, 64, 64, 60); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,230,120,.9)'); r.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 4; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); g.stroke(); }
});
const bursts = [];
function spawnBurst(x, y, z, size, col) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: burstTex, transparent: true, depthTest: false, depthWrite: false })); if (col) sp.material.color.set(col); sp.position.set(x, y, z); sp.scale.set(.2, .2, 1); sp.renderOrder = 10; scene.add(sp); bursts.push({ sp, t: 0, size });
}
/* ---------- 全壘打煙火秀 ---------- */
const dotTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.28, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
/* ---------- 止滑粉：兩層粒子——① 細粉顆粒（銳利的小點、受重力往下飄落、在光線下微微閃爍）② 輕薄粉霧（不規則雲塊、慢慢擴散變淡） ---------- */
const POWDER = [];      // 止滑粉粒子上限
const _hz = (ix, iy, sd) => { const n = Math.sin(ix * 127.1 + iy * 311.7 + sd * 74.7) * 43758.5453; return n - Math.floor(n); };
const _vn = (x, y, sd) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), a = _hz(ix, iy, sd), b = _hz(ix + 1, iy, sd), c = _hz(ix, iy + 1, sd), d = _hz(ix + 1, iy + 1, sd); return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; };
const HAZE_TEX = [11, 29, 53].map(sd => canvasTex(128, 128, (g, w, h) => {      // v1.1.1 粉塵雲：fBm 雜訊做出絮狀、有厚薄與破碎邊緣的雲團（不再是一顆顆圓球）
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2), r = Math.hypot(dx, dy);
    let n = 0, amp = .5, f = 3.2; for (let o = 0; o < 4; o++) { n += _vn(x / w * f + sd, y / h * f + sd * .7, sd + o) * amp; amp *= .5; f *= 2.05; }
    const rad = Math.pow(Math.max(0, 1 - r), 1.15), core = Math.pow(Math.max(0, 1 - r * 1.25), 2) * .55;
    const a = Math.max(0, Math.min(1, rad * (n * 1.55 - .18) + core));
    const i = (y * w + x) * 4; im.data[i] = 255; im.data[i + 1] = 255; im.data[i + 2] = 255; im.data[i + 3] = Math.round(a * 255);
  }
  g.putImageData(im, 0, 0);
}));
const rosinHazeTex = HAZE_TEX[0];
const rosinGrainTex = canvasTex(32, 32, (g, w, h) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
function powderPuff(x, y, z, n, spread, vx, vy, vz, size, o) {      // 粉霧：絮狀雲團，出手瞬間快速膨脹、再慢慢飄散淡出；有浮力與亂流、會被前方物體遮住（depthTest）
  o = o || {};
  for (let i = 0; i < n && POWDER.length < 1400; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: HAZE_TEX[(Math.random() * 3) | 0], transparent: true, depthTest: true, depthWrite: false, color: o.col || 0xf6f4ee, opacity: o.op || .5, rotation: Math.random() * 6.28 })); sp.renderOrder = 11;
    const s0 = size * (.6 + Math.random() * .8); sp.position.set(x + gauss() * .04, y + gauss() * .04, z + gauss() * .04); sp.scale.setScalar(s0); scene.add(sp);
    POWDER.push({ sp, t: 0, op: (o.op || .5) * (.6 + Math.random() * .5), grow: o.grow === undefined ? 2.6 : o.grow, sw: o.sw || 0, buoy: o.buoy || 0, ph: Math.random() * 6.28, spin: (Math.random() - .5) * .8, life: (o.life || .7) * (1 + Math.random() * (o.lv === undefined ? 1.3 : o.lv)), vx: vx + gauss() * spread, vy: vy + Math.abs(gauss()) * spread * .6, vz: vz + gauss() * spread, s0 });
  }
}
function dirtPuff(x, z, k) {      // v1.5.2：紅土塵＝貼地、淡、很快散掉的土色薄霧（取代原本的黃色爆閃與白色粉霧）
  return;      // v1.5.4：依使用者要求取消所有揚土／沙塵特效
  if (window.__ff) return; k = k || 1; powderPuff(x, .07, z, Math.max(1, Math.round(3 * k)), .22, 0, .08, 0, .2 * (.7 + .3 * k), { col: 0xa97d57, op: .17, grow: 1.5, life: .38, lv: .6 });
}
function powderGrains(x, y, z, n, vx, vy, vz, spread, o) {      // 細粉顆粒：有大有小、空氣阻力大、受重力飄落，翻滾時閃光
  o = o || {};
  for (let i = 0; i < n && POWDER.length < 1400; i++) {
    const c = new THREE.Color(0xfffdf4).lerp(new THREE.Color(0xe9e3d2), Math.random() * .6);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: rosinGrainTex, transparent: true, depthTest: true, depthWrite: false, color: c, opacity: 1 })); sp.renderOrder = 12;
    const s0 = (o.size || 1) * (.016 + Math.pow(Math.random(), 2.2) * .05); sp.position.set(x + gauss() * .02, y + gauss() * .02, z + gauss() * .02); sp.scale.setScalar(s0); scene.add(sp);
    POWDER.push({ sp, g: o.g === undefined ? 1 : o.g, t: 0, op: o.op || .95, grow: 0, sw: .5, ph: Math.random() * 6.28, spin: 0, life: (o.life || 1.2) * (.6 + Math.random() * .9), vx: vx + gauss() * spread, vy: vy + gauss() * spread * .8, vz: vz + gauss() * spread, s0 });
  }
}
const _rosinV = new THREE.Vector3();
function rosinHandFx(r, h, n, vy) {      // 手碰粉袋／雙手搓粉：手上震落一小撮細粉＋一縷薄霧
  if (window.__ff || !r) return; const arm = h > 0 ? r.armR : r.armL; if (!arm) return;
  try { r.root.updateMatrixWorld(true); _rosinV.set(0, -.58, .1); arm.localToWorld(_rosinV); } catch (e) { return; }
  powderPuff(_rosinV.x, _rosinV.y, _rosinV.z, 3, .06, 0, .1, 0, .13, { op: .3, life: 1.1, grow: 2.8, sw: .35 });
  powderGrains(_rosinV.x, _rosinV.y, _rosinV.z, n, 0, vy, 0, .45, { op: .9, life: 1.2 });
}
function rosinBagSlapFx(b, h) {      // 手拍粉袋：粉袋被拍扁，一團白粉往上翻湧成柱、往兩側散開，底部有灰影，細粉顆粒向四周彈出
  powderPuff(b.x, b.y + .06, b.z, 5, .16, h * .1, .9, 0, .22, { op: .62, life: 1.9, grow: 4.2, sw: .8, buoy: .35 });
  powderPuff(b.x, b.y + .04, b.z, 5, .2, 0, .35, 0, .3, { op: .3, life: 2.2, grow: 4.8, sw: .9, col: 0xcfcdc6, buoy: .12 });
  powderPuff(b.x, b.y + .05, b.z, 8, .5, 0, .12, 0, .16, { op: .38, life: 1.1, grow: 3.4, sw: .5 });      // 沿地面擴散的環狀粉霧
  powderGrains(b.x, b.y + .08, b.z, 46, h * .1, 1.4, 0, 1.0, { life: 1.6 });
}
function rosinRubFx(hp, h) {      // 雙手搓粉：掌間細粉飄落＋一小縷薄霧
  powderPuff(hp.x, hp.y, hp.z, 3, .1, h * .1, .3, .2, .14, { op: .42, life: 1.5, grow: 3.8, sw: .6, buoy: .18 });
  powderGrains(hp.x, hp.y, hp.z, 30, h * .05, .3, .1, .5, { life: 1.5 });
}
function rosinBurstFx(hp, sd, pt) {      // 出手瞬間：指尖爆出一團粉雲（先快速膨脹、再順球路拖出尾跡慢慢散開）＋大小不一的顆粒＋逆光亮點
  const x = hp.x, y = hp.y, z = hp.z;
  powderPuff(x, y, z, 9, .38, sd * .6, .35, 2.7, .3, { op: .6, life: 1.6, grow: 4.4, sw: .75, buoy: .15 });      // 主體粉雲
  powderPuff(x, y, z, 6, .26, sd * .4, .15, 1.5, .36, { op: .28, life: 2.0, grow: 5, sw: .85, col: 0xcfcdc6, buoy: .1 });      // 灰色底層：讓雲有體積與陰影
  powderPuff(x, y, z, 6, .2, sd * .2, .1, .6, .2, { op: .3, life: 2.4, grow: 4.4, sw: .8, buoy: .12 });      // 久留的淡霧
  powderGrains(x, y, z, 110, sd * .5, .5, 2.4, .95, { life: 1.6 });      // 向前散開的顆粒
  powderGrains(x, y, z, 34, sd * .25, .2, 6.6, .32, { life: .75, size: .85 });      // 順球飛行方向的快速細粉
  powderGrains(x, y - .05, z, 30, sd * .7, -.1, 1.0, .6, { life: 2.2, size: 1.25 });      // 較大顆、落得慢
  for (let i = 0; i < 12; i++) fwSpawn(x + gauss() * .03, y + gauss() * .03, z + gauss() * .03, sd * (.6 + Math.random() * 1.6) + gauss() * .5, Math.random() * 1.4, 1 + Math.random() * 3, '#ffffff', .35 + Math.random() * .3, .028 + Math.random() * .02, 2.4, 2.4);
  const bp = ballMesh.position;
  for (let k = 1; k <= 9; k++) after(.035 * k, () => { if (PT !== pt) return; powderGrains(bp.x, bp.y, bp.z, 6, sd * .08, .05, .5, .14, { life: .9, size: .85, op: .85 - k * .06 }); powderPuff(bp.x, bp.y, bp.z, 1, .05, 0, .02, .3, .17, { op: .3 - k * .02, life: 1.0, grow: 3.6, sw: .35 }); });      // 沿球路拖出的粉煙尾跡
  after(.07, () => { pitcherHandPos(_hp); powderGrains(_hp.x, _hp.y, _hp.z, 26, sd * .3, .2, 1.4, .55, { life: 1.5 }); powderPuff(_hp.x, _hp.y, _hp.z, 4, .15, sd * .3, .1, .8, .2, { op: .36, life: 1.7, grow: 3.8, sw: .6, buoy: .1 }); });
  after(.18, () => { pitcherHandPos(_hp); powderGrains(_hp.x, _hp.y, _hp.z, 14, sd * .2, .1, .7, .4, { life: 1.7 }); });
  CAMC.shake = Math.max(CAMC.shake || 0, .02);
}
function updatePowder(dt) {
  for (let i = 0; i < POWDER.length; i++) {
    const q = POWDER[i]; q.t += dt; const u = q.t / q.life;
    if (q.g) {      // 顆粒：空氣阻力＋重力＝先衝出去、再慢慢飄落；落到地面就貼地淡出
      const d = Math.max(0, 1 - dt * 2.6); q.vx *= d; q.vz *= d; q.vy = q.vy * Math.max(0, 1 - dt * 1.4) - 2.6 * q.g * dt;
      q.vx += Math.sin(q.t * 4.1 + q.ph) * q.sw * dt; q.vz += Math.cos(q.t * 3.3 + q.ph) * q.sw * dt;
      const sp = q.sp; sp.position.x += q.vx * dt; sp.position.y += q.vy * dt; sp.position.z += q.vz * dt;
      if (sp.position.y < .03) { sp.position.y = .03; q.vx = q.vy = q.vz = 0; if (u < .75) q.t = q.life * .75; }
      sp.material.opacity = q.op * Math.min(1, u * 20) * Math.pow(Math.max(0, 1 - u), 1.1) * (.65 + .35 * Math.sin(q.t * 24 + q.ph));      // 翻滾閃爍
    } else {      // 粉霧：緩緩擴散、微微下沉、輕輕旋轉、淡出
      const d = Math.max(0, 1 - dt * 2.4); q.vx *= d; q.vy = q.vy * d + (q.buoy ? q.buoy : -.06) * dt; q.vz *= d; if (q.sw) { q.vx += Math.sin(q.t * 3.1 + q.ph) * q.sw * dt; q.vz += Math.cos(q.t * 2.6 + q.ph) * q.sw * dt; }
      q.sp.position.x += q.vx * dt; q.sp.position.y += q.vy * dt; q.sp.position.z += q.vz * dt; q.sp.scale.setScalar(q.s0 * (1 + q.grow * (1 - Math.pow(1 - Math.min(1, u * 1.5), 2.2)))); q.sp.material.rotation += q.spin * dt;
      q.sp.material.opacity = q.op * Math.min(1, u * 10) * Math.pow(Math.max(0, 1 - u), 1.5);
    }
    if (u >= 1) { scene.remove(q.sp); q.sp.material.dispose(); POWDER.splice(i, 1); i--; }
  }
}
function hitImpactFx(res, hx, hy, hard, F, sweet) {      // 擊球衝擊：火花沿球飛出方向噴出（不是單純圓形爆光）、木屑粉塵、延遲的第二圈衝擊波；擦棒／吃棒只有一小撮灰塵
  if (window.__ff || !res || res.bunt) return; const k = .35 + F * .9;
  if (res.tip || F < .3) return;
  const n = Math.round((6 + hard * 16) * k), a0 = Math.atan2(res.vy || 0, 1);
  for (let i = 0; i < n; i++) { const sp = (5 + Math.random() * 8) * (.6 + hard * .7), sx = gauss() * .45, sy = (Math.random() - .35) * .5 + Math.sin(a0) * .3;
    fwSpawn(hx, hy, .12, sx * sp * .5, sy * sp, -sp * (.5 + Math.random() * .5), Math.random() < .5 ? '#fff6c8' : '#ffd27a', .1 + Math.random() * .16, .045 + Math.random() * .05, 2, 3.2); }      // 火花：朝外野方向噴射
  if (sweet && hard > .45) setTimeout(() => { try { spawnRing(hx, hy, -.3, .8 + hard * 1.6, '#fff3b0'); } catch (e) { } }, 70);      // 第二圈衝擊波（擴散到球身後方）
}
const FW = { pool: [], live: [], rockets: [], on: false };
const FW_COLS = ['#ff4d4d', '#ffd34d', '#4dd2ff', '#7dff7d', '#ff7de9', '#ffffff', '#ffa63d', '#b57dff'];
function fwSprite() { let s = FW.pool.pop(); if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); s.renderOrder = 12; } scene.add(s); return s; }
function fwSpawn(x, y, z, vx, vy, vz, col, life, size, grav, drag) {
  if (FW.live.length > 1100) return; const sp = fwSprite(); sp.position.set(x, y, z); sp.material.color.set(col); sp.material.opacity = 1; sp.scale.setScalar(size);
  FW.live.push({ sp, vx, vy, vz, t: 0, life, size, grav: grav === undefined ? 9 : grav, drag: drag === undefined ? 1.5 : drag });
}
function fwExplode(kind, x, y, z, c1, c2, sc) {
  fwSpawn(x, y, z, 0, 0, 0, '#ffffff', .22, 14 * sc, 0, 0);                                   // 爆開瞬間的閃光
  const P = (vx, vy, vz, i, life, gr) => fwSpawn(x, y, z, vx, vy, vz, (c2 && i % 2) ? c2 : c1, life || (1.5 + Math.random() * .7), 1.1 * sc + Math.random() * .5, gr, 1.4);
  if (kind === 'peony') for (let i = 0; i < 80; i++) { const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1), sp = 15 * sc * (.65 + Math.random() * .35); P(sp * Math.sin(ph) * Math.cos(th), sp * Math.cos(ph), sp * Math.sin(ph) * Math.sin(th), i); }
  else if (kind === 'ring') for (let i = 0; i < 56; i++) { const a = i / 56 * 6.283, sp = 17 * sc; P(Math.cos(a) * sp, Math.sin(a) * sp, (Math.random() - .5) * 2, i); }
  else if (kind === 'heart') for (let i = 0; i < 72; i++) { const t = i / 72 * 6.283, hx = 16 * Math.pow(Math.sin(t), 3), hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); P(hx * .95 * sc, (hy + 3) * .95 * sc, (Math.random() - .5) * 2, i, 1.8, 3); }
  else if (kind === 'star') for (let i = 0; i < 75; i++) { const seg = Math.floor(i / 15), f = (i % 15) / 15, a0 = seg * 4 * Math.PI / 5, a1 = (seg + 1) * 4 * Math.PI / 5, px = Math.cos(a0) * (1 - f) + Math.cos(a1) * f, py = Math.sin(a0) * (1 - f) + Math.sin(a1) * f; P(px * 17 * sc, py * 17 * sc + 2, (Math.random() - .5) * 2, i, 1.7, 3); }
  else if (kind === 'willow') for (let i = 0; i < 60; i++) { const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1), sp = 11 * sc * (.6 + Math.random() * .4); P(sp * Math.sin(ph) * Math.cos(th), sp * Math.cos(ph) + 2, sp * Math.sin(ph) * Math.sin(th), 0, 2.8 + Math.random() * 1, 3.2); }
  else if (kind === 'double') { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; P(Math.cos(a) * 18 * sc, Math.sin(a) * 18 * sc, 0, 0); P(Math.cos(a) * 9 * sc, Math.sin(a) * 9 * sc, 0, 1); } }
  if (typeof flowSfx === 'function') { flowSfx('boom', clamp(sc * .8, .4, 1)); setTimeout(() => flowSfx('crackle', .7), 260); }
}
function fwLaunch(x, z, ty, kind, c1, c2, sc, rise) { FW.rockets.push({ x, y: 1, z, vy: (ty - 1) / rise, ty, kind, c1, c2, sc }); }
function fwFountain(x, z, dur) { FW.rockets.push({ fountain: true, x, z, t: 0, dur }); }
function fireworkShow(dur, power) {                        // 煙火秀：陸續升空、多種花型、最後連發大結尾，並配合場邊噴泉火花
  if (FW.on) return; FW.on = true; const kinds = ['peony', 'ring', 'heart', 'star', 'willow', 'double']; dur = dur || 10; power = power || 1;
  const n = 9 + Math.round(power * 4); fwFountain(-34, -72, dur * .7); fwFountain(0, -80, dur * .7); fwFountain(34, -72, dur * .7);
  for (let i = 0; i < n; i++) {
    const t = .3 + (dur - 2.6) * i / n + Math.random() * .4, k = kinds[Math.floor(Math.random() * kinds.length)], c1 = FW_COLS[Math.floor(Math.random() * FW_COLS.length)], c2 = Math.random() < .5 ? FW_COLS[Math.floor(Math.random() * FW_COLS.length)] : null;
    after(t, () => fwLaunch((Math.random() - .5) * 110, -78 - Math.random() * 40, 30 + Math.random() * 26, k, c1, c2, .85 + Math.random() * .5, .8 + Math.random() * .25));
  }
  const n2 = 6 + Math.round(power * 4);      // 近景煙火：升在內野／場中上空，鏡頭跟著跑者時一定看得到
  for (let i = 0; i < n2; i++) { const t = 1 + (dur - 3.5) * i / n2 + Math.random() * .5, k = kinds[Math.floor(Math.random() * kinds.length)], c1 = FW_COLS[Math.floor(Math.random() * FW_COLS.length)];
    after(t, () => fwLaunch((Math.random() - .5) * 70, -18 - Math.random() * 40, 20 + Math.random() * 12, k, c1, Math.random() < .5 ? '#ffd34d' : null, .7 + Math.random() * .4, .8)); }
  for (let j = 0; j < 6; j++) after(dur - 1.6 + j * .12, () => fwLaunch(-55 + j * 22 + Math.random() * 8, -85 - Math.random() * 25, 34 + Math.random() * 18, kinds[Math.floor(Math.random() * kinds.length)], FW_COLS[(j * 3) % FW_COLS.length], '#ffd34d', 1.25, .75));       // 結尾連發
  after(dur + 3.5, () => { FW.on = false; });
}
const HRC = { list: [], t: 0 };
function hrCrewSpawn() {      // 全壘打：隊友從休息區衝出來，在本壘旁等著迎接
  hrCrewClear(); const st = teamStyle(G.half), sx = Math.random() < .5 ? -1 : 1;
  for (let i = 0; i < 4; i++) { const rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, scale: .95 }); scene.add(rig.root);
    const x0 = sx * (11 + i * .9), z0 = 4.5 + i * .6; rig.root.position.set(x0, 0, z0); rig.run = 1.6;
    HRC.list.push({ rig, x: x0, z: z0, tx: (i < 2 ? -1 : 1) * (1.8 + (i % 2) * .8), tz: 2.4 + (i % 2) * .8, st: 'run', d: .4 + i * .3 }); }
  HRC.t = 0;
}
function hrCrewClear() { for (const c of HRC.list) scene.remove(c.rig.root); HRC.list = []; }
function hrCrewCheer(big) { for (const c of HRC.list) { c.st = 'cheer'; c.rig.run = 0; c.rig.anim = { name: big ? 'cel1' : 'cheer', t: 0, dur: big ? 2.4 : 1, opt: {} }; } HRC.t = 0; HRC.end = 5.5; }
function hrBaseFx(b) {      // 打者踩到壘包：壘包爆出金色火花與小煙火，壘包面板同步閃一下
  const p = baseSpot(b); fwSpawn(p.x, .5, p.z, 0, 0, 0, '#fff2a0', .5, 7, 0, 0);
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, sp = 4 + Math.random() * 3; fwSpawn(p.x, .3, p.z, Math.cos(a) * sp, 6 + Math.random() * 4, Math.sin(a) * sp, i % 3 ? '#ffd34d' : '#ffffff', .9 + Math.random() * .5, .9, 9, 1.3); }
  fwLaunch(p.x, p.z, 14 + Math.random() * 5, ['ring', 'peony', 'star'][b % 3], FW_COLS[(b * 2) % FW_COLS.length], '#ffd34d', .55, .55);
  try { const el = $(['b1', 'b2', 'b3', 'bh'][b - 1]); if (el && el.animate) el.animate([{ offset: .5, background: '#fff7a0', boxShadow: '0 0 14px 4px #ffd21a,0 0 30px 9px #ff7a1a', transform: 'rotate(45deg) scale(1.5)' }], { duration: 700, iterations: 2 }); } catch (e) { }
}
function hrHomeFx() {      // 回到本壘：噴泉、環形煙火、金色彩帶、全員歡呼
  fwFountain(-1.8, 1.5, 2.6); fwFountain(1.8, 1.5, 2.6); fwFountain(0, 3, 2.2);
  for (let j = 0; j < 8; j++) after(.1 + j * .22, () => fwLaunch((Math.random() - .5) * 40, -6 - Math.random() * 30, 16 + Math.random() * 12, ['peony', 'ring', 'star', 'heart', 'double'][j % 5], FW_COLS[(j * 3) % FW_COLS.length], '#ffd34d', .7 + Math.random() * .3, .65));
  const cols = ['#ffd34d', '#ff4d4d', '#4dd2ff', '#7dff7d', '#ff7de9', '#ffffff'];
  for (let i = 0; i < 110; i++) after(Math.random() * 2.2, () => fwSpawn((Math.random() - .5) * 34, 13 + Math.random() * 5, 4 - Math.random() * 28, (Math.random() - .5) * 2.5, -1 - Math.random() * 1.5, (Math.random() - .5) * 2.5, cols[i % cols.length], 4 + Math.random() * 1.5, .5 + Math.random() * .3, 1.6, 1.2));
  hrCrewCheer(true); crowdCheer(2); try { CAMC.shake = Math.max(CAMC.shake || 0, .2); flashScreen(.3); } catch (e) { }
}
function updateFireworks(dt) {
  for (const r of E.runners) { if (r && r.trot && r.state === 'run' && r.rig && r.rig.root.visible) { const q = r.rig.root.position; for (let k = 0; k < 2; k++) fwSpawn(q.x + (Math.random() - .5) * .5, .25 + Math.random() * .3, q.z + (Math.random() - .5) * .5, (Math.random() - .5) * 2, 1 + Math.random() * 2, (Math.random() - .5) * 2, k ? '#ffd34d' : '#ffffff', .55 + Math.random() * .3, .55, 3, 1.5); } }      // 慢跑時腳下拖出金色火花尾跡
  if (HRC.list.length) { HRC.t += dt; for (const c of HRC.list) { if (c.st === 'run') { if (c.d > 0) { c.d -= dt; c.rig.run = 0; } else { const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz); if (d < .25) { c.st = 'wait'; c.rig.run = 0; c.rig.anim = { name: 'cheer', t: 0, dur: 1, opt: {} }; faceRig(c.rig, 0, 0); } else { const v = Math.min(d, 5.5 * dt); c.x += dx / d * v; c.z += dz / d * v; c.rig.run = 1.6; faceRig(c.rig, c.tx, c.tz); } } } c.rig.root.position.set(c.x, 0, c.z); rigStep(c.rig, dt); }
    if (HRC.end && HRC.t > HRC.end || HRC.t > 40 || G.mode !== 'play') { hrCrewClear(); HRC.end = 0; } }
  for (let i = FW.rockets.length - 1; i >= 0; i--) {
    const r = FW.rockets[i];
    if (r.fountain) { r.t += dt; for (let k = 0; k < 3; k++) fwSpawn(r.x + (Math.random() - .5), 1, r.z, (Math.random() - .5) * 7, 17 + Math.random() * 9, (Math.random() - .5) * 5, Math.random() < .5 ? '#ffe9a0' : '#ffb347', .9 + Math.random() * .5, .7, 11, 1); if (r.t > r.dur) FW.rockets.splice(i, 1); continue; }
    r.y += r.vy * dt; fwSpawn(r.x, r.y, r.z, (Math.random() - .5) * 2, -3, (Math.random() - .5) * 2, '#ffcf80', .5, .8, 3, 2);
    if (r.y >= r.ty) { fwExplode(r.kind, r.x, r.y, r.z, r.c1, r.c2, r.sc); FW.rockets.splice(i, 1); }
  }
  for (let i = FW.live.length - 1; i >= 0; i--) {
    const p = FW.live[i]; p.t += dt; const k = Math.exp(-dt * p.drag); p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; const sp = p.sp; sp.position.x += p.vx * dt; sp.position.y += p.vy * dt; sp.position.z += p.vz * dt;
    const u = p.t / p.life; if (u >= 1 || sp.position.y < .2) { scene.remove(sp); FW.pool.push(sp); FW.live.splice(i, 1); continue; }
    sp.material.opacity = (1 - u * u) * (.75 + .25 * Math.sin(p.t * 40 + i)); sp.scale.setScalar(p.size * (1 - u * .45));
  }
}
function updateBursts(dt) { updatePowder(dt); updateSwishRings(dt); if (typeof updatePickTags === 'function') updatePickTags(); if (typeof updateStealTags === 'function') updateStealTags(); if (typeof updateRosinTag === 'function') updateRosinTag(dt); for (let i = 0; i < bursts.length; i++) { const b = bursts[i]; b.t += dt; const u = b.t / .28; b.sp.scale.setScalar(.2 + b.size * Math.min(1, u * 1.4)); b.sp.material.opacity = Math.max(0, 1 - u); if (u >= 1) { scene.remove(b.sp); bursts.splice(i, 1); i--; } } }
/* ---------- camera controller ---------- */
const CAMC = { mode: 'title', pos: new V3(0, 30, 50), look: new V3(0, 0, -25), fov: 46, tpos: new V3(), tlook: new V3(), tfov: 46, k: 3, kl: 0, orbit: 0, shake: 0, pt: 0, has: false, px: 0, pz: 0, vx: 0, vz: 0, fy: 1.5, _pm: false, near: 0, slow: 0 };
function camSnap() { CAMC.pos.copy(CAMC.tpos); CAMC.look.copy(CAMC.tlook); CAMC.fov = CAMC.tfov; }
function setCamBat(snap) { CAMC.mode = 'bat'; CAMC.tpos.set(0, 4.6, 9.4); CAMC.tlook.set(0, 1.45, -9); CAMC.tfov = 42 * (VP.fk || 1); CAMC.k = 4; if (snap) camSnap(); }
function setCamPlayTarget(f) { CAMC.mode = 'play'; }
/* ---------- 擊球後追焦鏡頭 ----------
   舊版：鏡頭貼在球後方低位跟拍，球飛到外野時鏡頭也跑進外野，內野與跑壘完全看不到、視角又太近。
   新版：鏡頭固定在本壘後方高處（類似電視轉播的高機位），只隨球的方向小幅平移；
   看的位置在「內野中心」與「球／跑者」之間依距離加權，內野球多看場面、遠飛球多看球；
   球慢下來（被接殺、持球）時把還在跑的跑者一起納入畫面；球速越快鏡頭提前量越大，球不會跑出畫面。 */
/* ---------- v1.5.16 防守取景（玩家防守時）----------
   問題：球打到外野、或外野手持球準備傳回時，原本的高機位遠景（本壘後方）看不清球和野手。
   做法：玩家防守（非簡易、非連線、非快轉）、球還在場內進行時，每幀把「重點」框進畫面：
     ‧球在飛／滾（flight／loose）：球＋追球的野手（你操控的那位優先）
     ‧持球（held）：持球野手，加上跑壘中的跑者與他們要去的壘包（方便選傳球目標）
     ‧傳球中（thrown）：球＋接球者（剛出手時含傳球者）
   鏡頭放在「本壘 → 重點中心」連線上、中心後方，依重點範圍算距離與視角（最近 minD、最遠視角 64°），
   內野內的小場面（重點離本壘 40 公尺內）維持原本的遠景高機位，往外野才漸漸切換（DEFCAM.w）。
   DEFCAM.on＝false 可整個還原；localStorage cpbl2027.defcam=0 也可關。 */
const DEFCAM = { on: true, w: 0, cx: 0, cz: 0, rad: 0, minD: 24, ang: .58 };
try { if (localStorage.getItem('cpbl2027.defcam') === '0') DEFCAM.on = false; } catch (e) { }
function defCamPoints(focus) {
  const P = [[focus.x, focus.z]], st = PL.state, core = [[focus.x, focus.z]], add = (arr, x, z) => { if (isFinite(x) && isFinite(z)) arr.push([x, z]); };
  if (st === 'flight' || st === 'loose') { const f = (typeof FM !== 'undefined' && FM.selected) || (PL.plan && PL.plan.f) || PL.looseF; if (f) { add(P, f.x, f.z); add(core, f.x, f.z); } }
  else if (st === 'held' && PL.holder) { add(P, PL.holder.x, PL.holder.z); add(core, PL.holder.x, PL.holder.z); try { for (const r of E.runners) if (r.state === 'run' && r.rig) { const rp = r.rig.root.position; add(P, rp.x, rp.z); const b = baseSpot((r.to || 0) % 4); add(P, b.x, b.z); } } catch (e) { } }
  else if (st === 'thrown' && PL.thr) { const t = PL.thr; if (t.from && Math.hypot(focus.x - t.from.x, focus.z - t.from.z) < 16) { add(P, t.from.x, t.from.z); add(core, t.from.x, t.from.z); } if (t.to) { add(P, t.to.x, t.to.z); add(core, t.to.x, t.to.z); } else add(P, t.x1, t.z1); }      // 球離開傳球者 16 公尺後只框「球＋接球者」，長傳時鏡頭跟著球、隨接近逐漸拉近（兩端都框會變成整個球場）
  return { all: P, core };
}
function defFrame(P, fy) {      // 回傳 { c:[x,z], tpos, look, fov }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cl = Math.hypot(cx, cz) || 1, dx = cx / cl, dz = cz / cl, nx = -dz, nz = dx;      // 本壘→中心的方向 d、橫向 n
  let lat = 0, dep = 0; for (const q of P) { lat = Math.max(lat, Math.abs((q[0] - cx) * nx + (q[1] - cz) * nz) * 2); dep = Math.max(dep, Math.abs((q[0] - cx) * dx + (q[1] - cz) * dz) * 2); }
  const vf = Math.min(64, 50 * (VP.fk || 1)), th = Math.tan(vf * Math.PI / 360), thH = th * Math.max(.5, camera.aspect || 1.78);
  let dist = Math.max(DEFCAM.minD, ((lat / 2) * 1.3 + 5) / thH, ((dep / 2) * .6 + 4) * 1.3 / th);
  let fov = vf, B = dist * Math.cos(DEFCAM.ang), Hh = dist * Math.sin(DEFCAM.ang);
  const maxB = cl + 24;      // 鏡頭最多退到本壘後方 24 公尺
  if (B > maxB) { const need = dist; B = maxB; dist = B / Math.cos(DEFCAM.ang); Hh = dist * Math.sin(DEFCAM.ang); fov = Math.min(66, vf * need / dist); }
  return { c: [cx, cz], tpos: [cx - dx * B, Hh + 1.2, cz - dz * B], look: [cx, 1 + clamp(fy * .4, 0, 12), cz], fov, ext: Math.max(lat, dep) };
}
function defenseFrame(dt, focus) {
  const C = CAMC; let act = false;
  try { act = DEFCAM.on && !window.__ff && typeof PL !== 'undefined' && !!PL && G.mode === 'play' && G.human >= 0 && G.human === 1 - G.half && !G.easy && !(typeof vsOn === 'function' && vsOn()) && PL.state !== 'dead' && PL.state !== 'hrdone' && !(PL.plan && PL.plan.kind === 'hr') && !PL.done; } catch (e) { act = false; }
  const D = DEFCAM; let want = 0, fr = null;
  if (act) {
    const pts = defCamPoints(focus); fr = defFrame(pts.all, focus.y);
    if (fr.ext > 70) fr = defFrame(pts.core, focus.y);      // 重點太散（例如跑者在另一邊）：只框球與野手
    let rmax = 0; for (const q of pts.core) rmax = Math.max(rmax, Math.hypot(q[0], q[1]));
    want = clamp((rmax - 40) / 25, 0, 1);      // 內野小場面維持原遠景，往外野才切換
  }
  D.w += (want - D.w) * Math.min(1, dt * (want > D.w ? 3 : 2.2));
  if (!act && D.w < .01) { D.w = 0; D.has = false; return; }
  if (!fr) return;
  const a = Math.min(1, dt * 5);      // 重點中心／範圍先自己平滑一次，球彈跳、野手轉身時畫面不亂晃
  if (!D.has) { D.tp = fr.tpos.slice(); D.lk = fr.look.slice(); D.fov = fr.fov; D.has = true; } else { for (let i = 0; i < 3; i++) { D.tp[i] += (fr.tpos[i] - D.tp[i]) * a; D.lk[i] += (fr.look[i] - D.lk[i]) * a; } D.fov += (fr.fov - D.fov) * a; }
  const w = D.w; C.tpos.set(C.tpos.x + (D.tp[0] - C.tpos.x) * w, C.tpos.y + (D.tp[1] - C.tpos.y) * w, C.tpos.z + (D.tp[2] - C.tpos.z) * w);
  C.tlook.set(C.tlook.x + (D.lk[0] - C.tlook.x) * w, C.tlook.y + (D.lk[1] - C.tlook.y) * w, C.tlook.z + (D.lk[2] - C.tlook.z) * w);
  C.tfov = (C.tfov + (D.fov * (VP.fk ? 1 : 1) - C.tfov) * w);
  C.k = Math.max(C.k, 3.2 + 1.5 * w); C.kl = Math.max(C.kl || 0, 6 + 3 * w);
}
function camChase(dt, focus) {
  const C = CAMC, fx = focus.x, fz = focus.z, fy = focus.y;
  C.pt += dt;
  if (C.has && dt > 1e-4) { const ik = 1 / dt, kk = Math.min(1, dt * 8); C.vx += (clamp((fx - C.px) * ik, -80, 80) - C.vx) * kk; C.vz += (clamp((fz - C.pz) * ik, -80, 80) - C.vz) * kk; } else { C.vx = C.vz = 0; C.has = true; }
  C.px = fx; C.pz = fz;
  const spd = Math.hypot(C.vx, C.vz);
  let tx = fx, tz = fz, rx = 0, rz = 0, rn = 0;
  try { for (const r of E.runners) if (r.state === 'run' && r.rig) { const p = r.rig.root.position; rx += p.x; rz += p.z; rn++; } } catch (e) { }
  /* 外野追球特寫：球飛到外野、速度慢下來（滾動、彈跳、停在牆邊）時，鏡頭從本壘後方往外野推進，貼近球的後方；
     球被撿起、傳出去（速度突然變快）或球被持住不動 0.35 秒以上，就慢慢拉回遠景，讓玩家看得到內野與傳球目標。
     near：0＝遠景（原本的高機位），1＝外野特寫。 */
  /* 手動守備（玩家自己操控野手跑去撿球）：球在場內、還沒被任何人持住時，鏡頭一律貼近外野追球（球停在牆邊也不拉遠，
     不然玩家看不到球在哪）；球一被撿起（持球）就拉回遠景，方便看壘包與跑者、選傳球目標。
     mfo＝目前被玩家操控的野手（13g 的 FM.selected）；沒有手動守備時完全沿用上面的原本行為。 */
  let mfo = null, mLive = false;
  try { if (typeof FM !== 'undefined' && typeof PL !== 'undefined' && PL && FM.selected && FM.padNeeded()) { mfo = FM.selected; mLive = PL.state === 'flight' || PL.state === 'loose'; } } catch (e) { }
  { let want;
    if (mfo) {
      const out = clamp((Math.hypot(fx, fz) - 26) / 16, 0, 1), rolling = Math.max(.55, clamp(1 - (spd - 18) / 16, 0, 1));      // 手動：離本壘 26 公尺以上就開始推近；球再快也不會完全不推
      want = mLive ? out * rolling * clamp((C.pt - .35) / .5, 0, 1) : 0;      // 持球／傳球中 → 遠景
      C.slow = 0;
    } else {
      const out = clamp((Math.hypot(fx, fz + 0) - 42 * FIELD_K) / (26 * FIELD_K), 0, 1), rolling = clamp(1 - (spd - 10) / 14, 0, 1), st = (typeof PL !== 'undefined' && PL) ? PL.state : '';
      if (st === 'loose' || (st === 'flight' && fy < 1.3 && C.pt > .5)) {      // 球落地滾動／停住、還沒被撿起：鏡頭貼近球（距離越遠越近），球停住也不拉遠，方便找球、處理防守
        C.slow = 0; want = clamp(.62 + .38 * clamp((Math.hypot(fx, fz) - 12 * FIELD_K) / (30 * FIELD_K), 0, 1), 0, 1) * clamp((C.pt - .35) / .45, 0, 1);
      } else {
        C.slow = spd < 2.5 && C.pt > .8 ? C.slow + dt : 0;
        want = C.slow > .35 ? 0 : out * rolling * clamp((C.pt - .5) / .8, 0, 1);
      }
    }
    C.near += (want - C.near) * Math.min(1, dt * (want > C.near ? 2.6 : 2.0)); }
  const nr = C.near;
  if (rn) { const w = .55 * (1 - nr) * clamp(1 - spd / 9, 0, 1); tx = fx * (1 - w) + (rx / rn) * w; tz = fz * (1 - w) + (rz / rn) * w; }      // 球幾乎停住 → 改看跑者
  if (spd > 1) { const ld = Math.min(8, spd * .1); tx += C.vx / spd * ld; tz += C.vz / spd * ld; }      // 領先量：看球前進的方向
  const dd = Math.hypot(tx, tz), wB = clamp(.5 + dd / (160 * FIELD_K), .5, .78) * (1 - nr) + .95 * nr;
  const lx = tx * wB, lz = -22 * FIELD_K * (1 - wB) + tz * wB;
  C.fy += (Math.max(1, fy * .6) - C.fy) * Math.min(1, dt * 8);      // 高度另外平滑：球彈跳時畫面不上下抖，高飛球仍能快速抬頭追上
  const ly = 1 + (C.fy - 1) * wB, far = Math.min(dd, 110 * FIELD_K);
  const ramp = clamp(C.pt / .9, 0, 1);
  C.tlook.set(lx, ly, lz);
  { const wx = clamp(lx * .28, -10, 10), wy = 17 + far * .2 + Math.max(0, C.fy - 3) * .25, wz = 27;      // v1.5.1：遠景鏡頭拉高、拉遠      // 遠景：本壘後方、看台牆內側（牆半徑 ≥ 22）
    const cx = clamp(fx * .8, -50 * FIELD_K, 50 * FIELD_K), cy = 7.5 + Math.max(0, C.fy - 2) * .3, cz = Math.min(30, fz + 21);      // 特寫：球的後方（本壘一側）約 15 公尺、高 5 公尺（比以前近）
    C.tpos.set(wx + (cx - wx) * nr, wy + (cy - wy) * nr, wz + (cz - wz) * nr); }
  let nearFov = 40;
  if (mfo && nr > .01) {      // 手動追球：球和「我操控的野手」都要在畫面內——兩者拉開時，看的位置往野手偏、鏡頭多退後一些、視角稍寬
    const sep = Math.hypot(mfo.x - fx, mfo.z - fz), w = clamp((sep - 6) / 26, 0, .5) * nr;
    C.tlook.x += (mfo.x * wB - C.tlook.x) * w; C.tlook.z += (-22 * FIELD_K * (1 - wB) + mfo.z * wB - C.tlook.z) * w;
    const back = clamp(sep - 6, 0, 30) * .5 * nr; C.tpos.z = Math.min(34, C.tpos.z + back); C.tpos.y += clamp(sep - 6, 0, 30) * .12 * nr;
    nearFov = 50 + clamp(sep / 30, 0, 1) * 6;
  }
  C.tfov = ((58 + clamp(dd / (90 * FIELD_K), 0, 1) * 8) * (1 - nr) + nearFov * nr) * (VP.fk || 1);
  C.k = (3 + 1.2 * ramp) * (1 + nr * .6); C.kl = (7 + 2 * ramp) * (1 + nr * .4);      // 剛擊球時鏡頭慢慢拉開、看的方向與視角（fov）較快跟上
  defenseFrame(dt, focus);      // v1.5.16：玩家防守時，球／野手／傳球對象自動取景（外野追球、傳球回防都拉近到看得清楚）
  if (tz > 1.5 && C.vz > 0) {      // 球飛到本壘後方（界外高飛、擦棒球）：不然球會跑到鏡頭正上方 → 鏡頭移到本壘旁邊看球
    C.tpos.set((fx >= 0 ? -1 : 1) * 13, 8, 4); C.tlook.set(fx * .9, Math.max(1.2, C.fy * .85), fz); C.tfov = 58 * (VP.fk || 1);
  }
}
/* ---------- 全壘打飛行鏡頭（hrfly）：從打者背後一路追著球，看它飛過全壘打牆、落進看台 ----------
   球的「後上方」跟拍（人在球後面、略高），看的位置比球再往前一點，所以球永遠在畫面中央偏前、不會跑出去；
   鏡頭不會跑到牆外（卡在牆內側），球越過牆之後畫面停在牆邊、抬頭看球落下。 */
function camHRFly(dt, focus) {
  const C = CAMC, fx = focus.x, fy = focus.y, fz = focus.z; C.hf = (C.hf || 0) + dt;
  const r = Math.max(1, Math.hypot(fx, fz)), ux = fx / r, uz = fz / r, wr = wallRadius(Math.atan2(fx, -fz) * 180 / Math.PI);
  const u = clamp(C.hf / 1.0, 0, 1);                                                   // 剛擊球：鏡頭由打者背後慢慢拉開、追上球
  const back = (14 + clamp(r * .12, 0, 11)) * (.6 + .4 * u), rc = Math.min(r - back, wr - 20 + 15 * clamp((r - wr + 8) / 22, 0, 1));      // 鏡頭沿球的方向跟在後面；最多停在離牆 20 公尺處，球繼續飛出去
  const beyond = clamp((r - wr + 8) / 22, 0, 1), up = 5.2 + clamp(fy * .3, 0, 10) + (1 - u) * 1.1 + beyond * clamp(fy * .55 + 4, 0, 20);
  C.tpos.set(ux * rc - uz * 9 * beyond, up, uz * rc + ux * 9 * beyond);      // 越牆後拉高並往側邊移，不被外野記分板擋住
  const lead = 5 * (1 - beyond); C.tlook.set(fx + ux * lead, Math.max(1.4, fy + .8), fz + uz * lead);
  const d = Math.hypot(fx - C.tpos.x, fy - up, fz - C.tpos.z);                          // 球離鏡頭越遠視角越窄，球在畫面裡的大小大致維持
  C.tfov = clamp(2 * Math.atan((15 - 9 * beyond) / Math.max(10, d)) * 57.3, 12, 52) * (VP.fk || 1); C.k = 6 + 2 * u; C.kl = 9;      // v1.1.92：追球更緊（球不會掉到畫面上緣外）
}
function updateCamera(dt, focus) {
  CAMC.kl = 0;
  { const hm = CAMC.mode === 'hrfly'; if (hm && !CAMC._hullM) CAMC.hf = 0; CAMC._hullM = hm; }
  { const pm = CAMC.mode === 'play' || CAMC.mode === 'batfollow'; if (pm && !CAMC._pm) { CAMC.pt = 0; CAMC.has = false; CAMC.near = 0; CAMC.slow = 0; CAMC.fy = focus ? Math.max(1, focus.y * .6) : 1.5; } CAMC._pm = pm; }
  if (VENUE.on && CAMC.mode !== 'venue') { VENUE.on = false; VENUE.done = null; document.body.classList.remove('venuing'); $('venueIntro').classList.add('hide'); }
  if (CAMC.mode === 'venue' && VENUE.on) {
    VENUE.t += dt; const u = clamp(VENUE.t / VENUE.orbit, 0, 1), e = u * .6 + (u * u * (3 - 2 * u)) * .4, a = e * Math.PI * 2 * .96, sw = Math.sin(u * Math.PI);
    const R = (54 - 5 * sw) * FIELD_K, H = (42 - 6 * sw) * FIELD_K;
    CAMC.tpos.set(Math.sin(a) * R, H, -30 * FIELD_K + Math.cos(a) * R); CAMC.tlook.set(Math.sin(a + 1.2) * 4, 2, -30 * FIELD_K + Math.cos(a + 1.2) * 4); CAMC.tfov = 60 * (VP.fk || 1); CAMC.k = 6;
    if (VENUE.t >= VENUE.dur) venueEnd();
  } else if (CAMC.mode === 'pen' && BP.shotCur) {
    CAMC.tpos.copy(BP.shotCur.pos); CAMC.tlook.copy(BP.shotCur.look); CAMC.tfov = BP.shotCur.fov * (VP.fk || 1); CAMC.k = 5;
  } else if (CAMC.mode === 'title') {
    CAMC.orbit += dt * .08; const a = CAMC.orbit, r = 62;
    CAMC.tpos.set(Math.sin(a) * 12 * FIELD_K, 40 * FIELD_K, 38 * FIELD_K + Math.cos(a) * 3); CAMC.tlook.set(Math.sin(a * 1.3) * 6, 0, -27 * FIELD_K); CAMC.tfov = 58 * (VP.fk || 1); CAMC.k = 1.2;
  } else if ((CAMC.mode === 'play' || CAMC.mode === 'batfollow') && focus) {
    camChase(dt, focus);
  } else if (CAMC.mode === 'hrfly' && focus) {
    camHRFly(dt, focus);
  } else if (CAMC.mode === 'hrtrot' && focus) {
    CAMC.tlook.set(focus.x, 1.1, focus.z); CAMC.tpos.set(focus.x * .4, 15 + Math.hypot(focus.x, focus.z) * .15, focus.z + 26 * FIELD_K); CAMC.tfov = 52 * (VP.fk || 1); CAMC.k = 2.4;
  } else if (CAMC.mode === 'close' && focus) {
    CAMC.tlook.set(focus.x, 1, focus.z); CAMC.tpos.set(focus.x + (focus.x >= 0 ? 8 : -8), 7, focus.z + 12); CAMC.tfov = 46 * (VP.fk || 1); CAMC.k = 3.4;
  }
  const f = 1 - Math.exp(-dt * CAMC.k), fl = CAMC.kl ? 1 - Math.exp(-dt * CAMC.kl) : f;
  CAMC.pos.lerp(CAMC.tpos, f); CAMC.look.lerp(CAMC.tlook, fl); CAMC.fov += (CAMC.tfov - CAMC.fov) * (CAMC.kl ? fl : f);
  camera.position.copy(CAMC.pos);
  if (CAMC.shake > 0) { camera.position.x += (Math.random() - .5) * CAMC.shake; camera.position.y += (Math.random() - .5) * CAMC.shake; CAMC.shake = Math.max(0, CAMC.shake - dt * 2); }
  camera.fov = CAMC.fov; camera.lookAt(CAMC.look); camera.updateProjectionMatrix();
}
const AQ = { q: 1, acc: 0, n: 0, good: 0, last: 0, up: 0, wait: 6000 };      // 動態解析度：畫面吃緊（幀時間過長）就自動降一點像素比，順了再慢慢拉回
function adaptQuality(real) {
  if (typeof G === 'undefined' || G.mode !== 'play' || document.hidden) { AQ.acc = 0; AQ.n = 0; return; }
  AQ.acc += real; AQ.n++; if (AQ.n < 40) return; const avg = AQ.acc / AQ.n; AQ.acc = 0; AQ.n = 0; const now = performance.now();
  /* v1.4.3：有幀率節拍器（PACE，00-hd-core.js）時，幀間隔本來就被對齊到目標（60fps＝16.7ms），平均只要明顯高於目標就代表 GPU 追不上——
     所以門檻改成「目標的 1.2 倍才降／1.08 倍以內才升」（60fps 約 20ms／18ms）；沒節拍器（桌機）維持原本的 1/46、1/54 秒。 */
  const tgt = (typeof PACE !== 'undefined' && PACE.cap > 0) ? 1 / PACE.cap : 0, slowT = tgt ? tgt * 1.2 : 1 / 46, fastT = tgt ? tgt * 1.08 : 1 / 54;
  if (avg > slowT && AQ.q > .62) {
    /* v1.4.3：吃緊時先「減輕介面」再考慮降 3D 解析度——玻璃按鈕的 backdrop-filter 模糊每幀都要重算整個 3D 畫面背景，是手機 GPU 的隱形負擔；
       改成不模糊的半透明底色後外觀幾乎不變（對戰輕量模式 body.vsl 就是這樣做的），3D 畫質完全不受影響。介面減輕後觀察下一輪，仍吃緊才降解析度。 */
    if (!document.body.classList.contains('perfl')) { document.body.classList.add('perfl'); AQ.good = 0; AQ.last = now; return; }
    if (now - AQ.up < 15000) AQ.wait = Math.min(AQ.wait * 2, 60000); AQ.q = Math.max(.62, AQ.q - .12); AQ.good = 0; AQ.last = now; resize();      // 剛拉高又掉下來：下次等更久再試，避免畫質來回跳動
  }
  else if (avg < fastT && AQ.q < 1 && now - AQ.last > AQ.wait) { if (++AQ.good >= 4) { AQ.q = Math.min(1, AQ.q + .08); AQ.good = 0; AQ.last = AQ.up = now; resize(); } }
  else if (avg >= fastT) AQ.good = 0;
}
function resize() {
  measureVP(); const w = VP.w, h = VP.h, Q = GFX.cur, dpr = Math.min(Math.max(window.devicePixelRatio || 1, IS_TOUCH ? Q.flT : Q.flD), IS_TOUCH ? Q.capT : Q.capD);      // v1.2.11：桌機低 DPR 螢幕以 1.35 倍超取樣繪製（更清晰、邊緣更滑順；吃緊時 adaptQuality 會自動降回）
  // 依解析度自動調整像素比：像素總量過大的設備（高 DPR 平板）自動降比例，維持流暢又清晰
  const maxPx = (IS_TOUCH ? 4.8e6 : 7.5e6) * Q.pxK; const pr = Math.max(.7, Math.max(1, Math.min(dpr, Math.sqrt(maxPx / (w * h)))) * AQ.q * Q.q);
  VP.dpr = pr; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h;
  const ov = document.getElementById('ov'); ov.width = Math.round(w * pr); ov.height = Math.round(h * pr);
  // 直式／窄螢幕：垂直視角加大，確保水平視野不被裁切、比例不變形
  const asp = w / h, k = asp < 1.78 ? Math.min(1.9, Math.pow(1.78 / asp, .62)) : 1; VP.fk = k;
  if (CAMC.mode === 'bat') CAMC.tfov = 42 * k;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => { resize(); setTimeout(resize, 250); setTimeout(resize, 700); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
if (window.ResizeObserver) { try { new ResizeObserver(() => resize()).observe(document.getElementById('wrap')); } catch (e) { } }
document.addEventListener('fullscreenchange', () => setTimeout(resize, 120)); document.addEventListener('webkitfullscreenchange', () => setTimeout(resize, 120));
resize();
function crowdCheer(amt) { crowdCheer.v = Math.max(crowdCheer.v || 0, amt); }

