/* ===== bundle02-13r_13t2.js ｜ v1.6.93 整合檔：依序合併 4 個原檔（載入順序不變）；每段以「>>> FILE」標出原檔名，搜尋即可定位 =====
   13r-koshien-skin.js
   13s-clay-skin.js
   13t-face-expression.js
   13t2-custom-look.js
*/
/* >>>>>>>>>> FILE: 13r-koshien-skin.js >>>>>>>>>> */
/* ===== 13r-koshien-skin.js ｜ 甲子園風外觀（參考圖 S__9216004.jpg）=====
   只改「外觀」：球場配色／陰天天空／甲子園看板／Q 版球員光澤與大頭／計分板／隊伍名單／壘包菱形／資料面板／擊球框。
   不動任何比賽邏輯、能力值、判定；全部靠包裝既有函式或重畫貼圖完成。
   關閉方式：把檔案開頭 KO.on 改成 false（或不載入此檔與 css/09-koshien.css）即可還原。
   載入位置：13g 之後、14 之前（見 FILE_MAP.md 規則）。 */
'use strict';
const KO = { on: true, glow: false };      // glow：打者腳下的青色發光框（false＝不顯示，恢復一般外觀）

/* =========================================================
   A. 3D 場景：配色、天空、看板（只在有 three.js 的環境執行）
   ========================================================= */
const KOC = {      // 色票（取自參考圖）
  dirt: '#34302d', dirt2: '#403b37', dirtDk: '#262321', grass: '#7e9f4e', grass2: '#8aa956', wall: '#17402a', wallTop: 0x153a26,
  stand: '#0f2a1f', fog: 0xaab6bd, mound: 0x3d3834
};
function koRand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function koRedrawGrass() {
  const c = grassTex.image; c.width = c.height = 512; const g = c.getContext('2d'), w = c.width, h = c.height, r = koRand(7);
  g.fillStyle = KOC.grass; g.fillRect(0, 0, w, h); g.fillStyle = KOC.grass2; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
  g.globalAlpha = .07; for (let i = 0; i < 5600; i++) { g.fillStyle = r() < .5 ? '#fff' : '#000'; g.fillRect(r() * w, r() * h, 2, 2); }
  g.globalAlpha = .12; for (let i = 0; i < 3400; i++) { g.fillStyle = r() < .5 ? '#5f8238' : '#a6c46e'; g.fillRect(r() * w, r() * h, 1.2, 5 + r() * 5); }
  g.globalAlpha = 1; grassTex.needsUpdate = true;
}
function koRedrawSkin() {      // 內野全黑土（參考圖：整個內野是近黑的炭灰色土）
  const c = skinTex.image, g = c.getContext('2d'), r = koRand(11); g.clearRect(0, 0, SK.N, SK.N);
  const S = v => v / SK.S * SK.N;
  g.fillStyle = KOC.dirt;
  g.beginPath(); g.arc(px(0), pz(SKIN.cz), S(SKIN.R), 0, TAU); g.fill(); g.beginPath(); g.arc(px(0), pz(1.5), S(6.8), 0, TAU); g.fill();
  const v = [[0, -3.4 - 2.5], [H - 2.8, -H], [0, -2 * H + 2.8], [-H + 2.8, -H]];      // 原本的草皮菱形也鋪成土（同色，略帶深淺）
  g.fillStyle = KOC.dirt; g.beginPath(); v.forEach((p, i) => i ? g.lineTo(px(p[0]), pz(p[1])) : g.moveTo(px(p[0]), pz(p[1]))); g.closePath(); g.fill();
  g.fillStyle = KOC.dirt2; for (let i = 0; i < 4; i++) { const a = BASES[i], b = BASES[(i + 1) % 4]; g.strokeStyle = KOC.dirt2; g.lineWidth = S(SKIN.lane + .7); g.lineCap = 'round'; g.beginPath(); g.moveTo(px(a.x), pz(a.z)); g.lineTo(px(b.x), pz(b.z)); g.stroke(); }
  g.fillStyle = KOC.dirt2; for (const b of BASES.slice(1)) { g.beginPath(); g.arc(px(b.x), pz(b.z), S(SKIN.bag), 0, TAU); g.fill(); }
  g.beginPath(); g.arc(px(0), pz(-15), S(3.6), 0, TAU); g.fill();
  g.save(); g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 7000; i++) { g.globalAlpha = .08 + r() * .12; g.fillStyle = r() < .5 ? '#1b1816' : '#5a534d'; const q = .5 + r() * 1.5; g.fillRect(r() * SK.N, r() * SK.N, q, q); }
  g.restore(); g.globalAlpha = 1;
  g.fillStyle = '#e9e9e9'; g.fillRect(px(-.6), pz(-15.15), S(1.2), S(.3));
  g.strokeStyle = '#f2f2f2'; g.lineWidth = S(.16); for (const s of [-1, 1]) g.strokeRect(px(s * 1.9 - .9), pz(-1.6), S(1.8), S(3.8)); g.strokeRect(px(-1.6), pz(2.6), S(3.2), S(2));
  g.fillStyle = '#f4f4f4'; g.beginPath(); g.moveTo(px(-.8), pz(0)); g.lineTo(px(.8), pz(0)); g.lineTo(px(.8), pz(.5)); g.lineTo(px(0), pz(1.1)); g.lineTo(px(-.8), pz(.5)); g.fill();
  skinTex.needsUpdate = true;
}
function koRedrawStand() {      // 看台：深綠混凝土階梯＋整排坐滿的 Q 版觀眾（由上往下畫，下排蓋住上排；隊色球衣、帽子、揮舞的手、小旗、加油牌）
  const c = crowdTex.image; c.width = 2048; c.height = 1024;      // 加大解析度（原 1024×256 一個人只有 1～2 像素）
  const g = c.getContext('2d'), W = c.width, Hh = c.height, r = koRand(21);
  g.fillStyle = '#0c2218'; g.fillRect(0, 0, W, Hh);
  const jer = ['#d9342b', '#2f6fd8', '#f3f3ee', '#f2c230', '#2c9a5a', '#e8812a', '#8a4ad0', '#58c6ea', '#25272c', '#f08fb0', '#c92a2a', '#c92a2a', '#2f6fd8', '#f3f3ee'],
    skin = ['#f2cba3', '#e8b98c', '#d9a074', '#c68a5c', '#f6d9bc'], hair = ['#15110e', '#2a1c14', '#4a3222', '#15110e', '#6b6b6b', '#1c1c24'];
  const rowH = 30, rows = Math.ceil(Hh / rowH) + 1, pitch = 15;
  for (let k = 0; k < rows; k++) {      // k=0 最上排
    const y0 = k * rowH, baseY = y0 + rowH;
    g.fillStyle = k % 2 ? '#14352a' : '#103026'; g.fillRect(0, y0 + rowH - 9, W, 9);      // 這一排的階梯面
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y0 + rowH - 3, W, 3);
    const off = (k % 2) * (pitch / 2) + r() * 3;
    for (let x = -pitch; x < W + pitch; x += pitch) {
      if (r() < .05) continue;      // 偶爾一個空位
      const px = x + off + (r() - .5) * 3, bw = 12 + r() * 3, bh = 13 + r() * 3, cy = baseY - 11;
      const col = jer[(r() * jer.length) | 0], arm = r() < .09, flag = r() < .015;
      g.fillStyle = col; g.beginPath(); g.moveTo(px - bw / 2, cy + bh * .55); g.quadraticCurveTo(px - bw / 2, cy - bh * .55, px, cy - bh * .6); g.quadraticCurveTo(px + bw / 2, cy - bh * .55, px + bw / 2, cy + bh * .55); g.closePath(); g.fill();
      if (arm) { g.strokeStyle = col; g.lineWidth = 3.2; g.lineCap = 'round'; const sd = r() < .5 ? -1 : 1; g.beginPath(); g.moveTo(px + sd * bw * .42, cy - 2); g.lineTo(px + sd * (bw * .6 + 3), cy - bh * 1.15); g.stroke(); g.fillStyle = skin[(r() * 5) | 0]; g.beginPath(); g.arc(px + sd * (bw * .6 + 3), cy - bh * 1.2, 2.3, 0, TAU); g.fill(); }
      if (flag) { const fx = px + 5; g.fillStyle = '#ddd'; g.fillRect(fx, cy - bh * 2.3, 1.6, bh * 1.8); g.fillStyle = jer[(r() * jer.length) | 0]; g.fillRect(fx + 1.6, cy - bh * 2.3, 8, 5.5); }
      const hy = cy - bh * .62 - 4.2, hr = 4.6 + r() * .6;
      g.fillStyle = skin[(r() * skin.length) | 0]; g.beginPath(); g.arc(px, hy, hr, 0, TAU); g.fill();
      const q = r();
      if (q < .42) { g.fillStyle = col; g.beginPath(); g.arc(px, hy - 1, hr + .6, Math.PI, TAU); g.fill(); g.fillRect(px - hr - .6, hy - 1.4, hr * 2 + 1.2, 1.8); g.fillRect(px - 1, hy - 1.4, hr + 3.5, 1.8); }      // 球帽（隊色）
      else if (q < .95) { g.fillStyle = hair[(r() * hair.length) | 0]; g.beginPath(); g.arc(px, hy - .8, hr + .3, Math.PI * 1.02, TAU * .995); g.fill(); }
    }
    if (k % 5 === 2) {      // 偶爾一長條加油布條／毛巾牆
      const bx = r() * (W - 360), bw2 = 160 + r() * 200; g.fillStyle = jer[(r() * 8) | 0]; g.globalAlpha = .9; g.fillRect(bx, y0 + 6, bw2, 12); g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.75)'; for (let t = 0; t < bw2 - 16; t += 22) g.fillRect(bx + 8 + t, y0 + 9, 10, 6);
    }
  }
  g.fillStyle = 'rgba(150,158,150,.92)'; for (let x = 240; x < W; x += 680) { g.fillRect(x, 0, 40, Hh); g.fillStyle = 'rgba(80,88,82,.9)'; g.fillRect(x + 34, 0, 6, Hh); g.fillStyle = 'rgba(150,158,150,.92)'; }      // 灰色樑柱
  const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  g.fillStyle = 'rgba(8,34,22,.58)'; g.fillRect(0, 0, W, Hh);      // 整體壓成深綠（參考圖看台近乎深綠色塊，觀眾只隱約可見）
  crowdTex.needsUpdate = true;
}
function koSkyTex() {      // 陰天：多層雜訊（fbm）雲，上方深灰藍、帶狀雲層、中間偶有淡藍缺口、地平線泛白（對照參考圖）
  const W = 2048, Hh = 1024, w = 640, h = 320, r = koRand(5), L = new Float32Array(65536); for (let i = 0; i < L.length; i++) L[i] = r();
  const sm = t => t * t * (3 - 2 * t), cl01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi), a = L[((yi & 255) << 8) | (xi & 255)], b = L[((yi & 255) << 8) | ((xi + 1) & 255)], c = L[(((yi + 1) & 255) << 8) | (xi & 255)], d = L[(((yi + 1) & 255) << 8) | ((xi + 1) & 255)]; return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
  const fbm = (x, y) => { let s = 0, a = .5, f = 1; for (let o = 0; o < 6; o++) { s += a * vn(x * f, y * f); f *= 2.03; a *= .5; } return s; };
  const c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#74869a'); gr.addColorStop(.38, '#9db0be'); gr.addColorStop(.72, '#c6d3da'); gr.addColorStop(1, '#e4e9ea'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  const gp = g.createRadialGradient(W * .5, Hh * .4, 0, W * .5, Hh * .4, W * .42); gp.addColorStop(0, 'rgba(150,192,222,.34)'); gp.addColorStop(1, 'rgba(150,192,222,0)'); g.fillStyle = gp; g.fillRect(0, 0, W, Hh);      // 中央偏上的淡藍天色
  const t = document.createElement('canvas'); t.width = w; t.height = h; const tg = t.getContext('2d'), im = tg.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ny = y / h; let u = x / w * 5.2, v = ny * 4.4; const wp = fbm(u * .55 + 9, v * .55 + 3); u += wp * 1.5; v += wp * .6;      // 領域扭曲 → 雲邊緣不規則
    const den = fbm(u * .9, v * 2.1), cover = sm(cl01((den - .40) / .30)), lit = fbm(u * 1.9 + 4, v * 3.8 + 7);
    const k = cl01(lit * 1.5 - .22 + (1 - ny) * .12), a = cover * (1 - .4 * ny * ny) * .93;      // 越靠地平線雲越淡
    const i = (y * w + x) * 4; d[i] = 92 + (240 - 92) * k; d[i + 1] = 110 + (244 - 110) * k; d[i + 2] = 128 + (246 - 128) * k; d[i + 3] = a * 255;
  }
  tg.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, W, Hh);
  const ev = g.createRadialGradient(W / 2, Hh * .5, Hh * .35, W / 2, Hh * .5, W * .72); ev.addColorStop(0, 'rgba(50,66,82,0)'); ev.addColorStop(1, 'rgba(50,66,82,.3)'); g.fillStyle = ev; g.fillRect(0, 0, W, Hh);      // 四角壓暗
  const tx = new THREE.CanvasTexture(c); tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; return tx;
}
/* ===== 看台尺寸／環形幾何 ===== */
const KOS = { D: 19, H: 10.5 };      // 看台水平深度／高度（公尺）。原本 34／24 太高，會把整片天空蓋住；縮小後上方才看得到雲層
function koRing(r0f, y0, r1f, y1, seg, uvLen) {      // 同 ringGeom，但貼圖週期調成「繞一圈剛好整數次」：中外野（phi=0）不會出現接縫、廣告被切一半
  let L = 0, prev = null;
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, R = r0f(i / seg * 360), p = [R * Math.sin(a), -R * Math.cos(a)]; if (prev) L += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; }
  return ringGeom(r0f, y0, r1f, y1, seg, L / Math.max(1, Math.round(L / uvLen)));
}
function koApplyShape() {      // 依目前球場（牆高／牆形）重建看台與牆面，並重畫牆面廣告
  stand.geometry.dispose(); stand.geometry = koRing(p => wallRadius(p), WALL_H, p => wallRadius(p) + KOS.D, WALL_H + KOS.H, 220, 2 * Math.hypot(KOS.D, KOS.H));      // 貼圖 2:1，週期 = 2 × 斜面長 → 觀眾不會被拉長
  const fh = WALL_H * .78; wall.geometry.dispose(); wall.geometry = koRing(wallRadius, 0, wallRadius, fh, 220, adTex.image.width / adTex.image.height * fh);      // 貼圖每公尺像素：橫＝直 → 文字與圖樣比例正確
  koRedrawWall();
}

/* ===== 牆面：贊助商廣告「貼」在全壘打牆上（比例與牆面實際尺寸一致，不拉伸、不被護墊遮住）===== */
function koAdCell(g, x, y, w, h, ad) {
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, ad[2]); gr.addColorStop(1, ad[3]);
  g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(x + 2, y + 3, w, h);      // 板子在牆上的投影
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x, y, w, h * .05); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, y + h * .95, w, h * .05);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = Math.max(2, h * .022); g.strokeRect(x + g.lineWidth, y + g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2);
  g.fillStyle = ad[1]; g.globalAlpha = .95; adLogo(g, ad[5], x + w / 2, y + h * .27, h * .16); g.globalAlpha = 1;
  const fit = (txt, wt, fs, fam, maxw) => { g.font = wt + ' ' + fs + 'px ' + fam; const mw = g.measureText(txt).width; if (mw > maxw) { fs *= maxw / mw; g.font = wt + ' ' + fs + 'px ' + fam; } };      // 太寬就整體縮小字級（不是橫向壓扁）
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ad[1];
  fit(ad[0], 900, h * .33, AD_FONT, w - h * .2); g.fillText(ad[0], x + w / 2, y + h * .6);
  g.globalAlpha = .88; fit(ad[4], 700, h * .1, 'Orbitron,' + AD_FONT, w - h * .24); g.fillText(ad[4], x + w / 2, y + h * .86); g.globalAlpha = 1;
}
function koRedrawWall() {
  const c = adTex.image, g = c.getContext('2d'), W = c.width, Hh = c.height, fh = WALL_H * .78, Y = m => Hh * (1 - m / fh);      // Y(m)：離地 m 公尺在貼圖上的 y
  g.clearRect(0, 0, W, Hh);
  const bg = g.createLinearGradient(0, 0, 0, Hh); bg.addColorStop(0, '#1d4d33'); bg.addColorStop(1, '#0f2f1e'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
  g.fillStyle = 'rgba(255,255,255,.07)'; for (let x = 0; x < W; x += 24) g.fillRect(x, 0, 2, Hh);      // 牆面墊板接縫
  const n = AD_TEXT.length, cw = W / n, top = Y(fh - .42), bot = Y(1.14);      // 護墊高 1 公尺：廣告只畫在護墊以上，標語不會被蓋住
  for (let i = 0; i < n; i++) koAdCell(g, i * cw + 8, top, cw - 16, bot - top, AD_TEXT[i]);
  g.fillStyle = 'rgba(240,244,240,.85)'; g.fillRect(0, Y(fh - .16), W, Hh * .018);      // 牆頂白線
  adTex.needsUpdate = true;
}

/* ===== 後方看板：中央電子計分板＋時鐘＋球場名稱招牌＋兩側 PLAY BALL／BASEBALL 橫幅 =====
   全部做成「與看台同圓心的垂直圓柱面板」：左右邊垂直、從本壘看上下邊是直線；不再逐頂點推擠，所以不會彎曲扭曲 */
const KOD = { group: null, board: null, frame: null, sign: null, signFrame: null, clock: null, post: null, plates: [], boardTex: null, signTex: null, boardKey: '', signName: '', venue: '', bg: null };
const KO_EN = { '洲際棒球場': 'INTERCONTINENTAL STADIUM', '亞太主球場': 'ASIA PACIFIC STADIUM', '桃園棒球場': 'TAOYUAN STADIUM', '新莊棒球場': 'XINZHUANG STADIUM', '天母棒球場': 'TIANMU STADIUM', '澄清湖棒球場': 'CHENGCHING LAKE STADIUM', '台北大巨蛋': 'TAIPEI DOME', '嘉義市立棒球場': 'CHIAYI CITY STADIUM', '斗六棒球場': 'DOULIU STADIUM', '花蓮縣立棒球場': 'HUALIEN STADIUM', '台東縣立棒球場': 'TAITUNG STADIUM' };
function koBandGeom(phi, hb, wM, hM, lean, rOff, hs) {      // phi：中心方位；hb：板底離牆頂高度；lean：向後傾角（弧度）；hs：以該高度的看台斜面半徑為基準（同一組疊放的板子共用，才會上下對齊在同一條後傾軸線上）
  const t = Math.tan(lean), R = wallRadius(phi) + KOS.D * (hs === undefined ? hb : hs) / KOS.H + rOff + (hs === undefined ? 0 : (hb - hs) * t), nx = 28, pos = [], uv = [], idx = [], a0 = phi * Math.PI / 180;
  for (let j = 0; j <= 1; j++) { const y = WALL_H + hb + hM * j, r = R + hM * j * t; for (let i = 0; i <= nx; i++) { const u = i / nx, a = a0 + (u - .5) * wM / R; pos.push(r * Math.sin(a), y, -r * Math.cos(a)); uv.push(u, j); } }
  for (let i = 0; i < nx; i++) idx.push(i, i + 1, nx + 1 + i, i + 1, nx + 2 + i, nx + 1 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function koSpaced(g, txt, cx, cy, gap) {      // 字距拉開的置中文字（模擬 KOSHIEN 那種橫排字樣）
  const ws = [...txt].map(ch => g.measureText(ch).width), tot = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1); let x = cx - tot / 2; g.textAlign = 'left';
  [...txt].forEach((ch, i) => { g.fillText(ch, x, cy); x += ws[i] + gap; });
}
function koFitFont(g, txt, wt, fs, fam, maxw) { g.font = wt + ' ' + fs + 'px ' + fam; const mw = g.measureText(txt).width; if (mw > maxw) { fs *= maxw / mw; g.font = wt + ' ' + fs + 'px ' + fam; } return fs; }
function koPlateTex(txt) {      // 參考圖的淺綠底橫幅
  return canvasTex(1024, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#dfe9b8'); gr.addColorStop(1, '#bccd8e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#143824'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#17402a'; g.textBaseline = 'middle';
    koFitFont(g, txt, 900, h * .56, "Orbitron,'Noto Sans TC',Impact,sans-serif", w * .8); koSpaced(g, txt, w / 2, h / 2 + 4, 14);
  });
}
function koClockTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#0b0d0c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ececec'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke();
    g.lineCap = 'round'; g.strokeStyle = '#ececec'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r0 = i % 3 ? 92 : 82; g.lineWidth = i % 3 ? 4 : 7; g.beginPath(); g.moveTo(128 + r0 * Math.sin(a), 128 - r0 * Math.cos(a)); g.lineTo(128 + 100 * Math.sin(a), 128 - 100 * Math.cos(a)); g.stroke(); }
    g.lineWidth = 10; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 40, 128 - 38); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 30, 128 - 66); g.stroke();
  });
}
function koDrawSign(name) {      // 招牌：白底深綠字，顯示「目前球場名稱」（換球場時重畫）
  if (!KOD.signTex) return; name = String(name || ''); if (name === KOD.signName) return; KOD.signName = name;
  const c = KOD.signTex.image, g = c.getContext('2d'), w = c.width, h = c.height;
  g.fillStyle = '#eef2ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#17402a'; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); g.lineWidth = 2; g.strokeRect(20, 20, w - 40, h - 40);
  g.fillStyle = '#17402a'; g.textBaseline = 'middle'; g.textAlign = 'center'; koFitFont(g, name, 900, h * .58, "'Noto Serif TC','Noto Sans TC',serif", w - 120); g.fillText(name, w / 2, h / 2 + 4);
  KOD.signTex.needsUpdate = true;
}
function koBuildDecor() {
  KOD.group = new THREE.Group();
  const bm = tex => new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), metal = () => new THREE.MeshBasicMaterial({ color: 0x2b3430, side: THREE.DoubleSide }), mk = (mat) => new THREE.Mesh(new THREE.BufferGeometry(), mat);
  KOD.boardTex = canvasTex(2048, 614, () => { }); KOD.board = mk(bm(KOD.boardTex)); KOD.frame = mk(metal());
  KOD.signTex = canvasTex(1024, 176, () => { }); KOD.sign = mk(bm(KOD.signTex)); KOD.signFrame = mk(metal());
  KOD.clock = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40), bm(koClockTex())); KOD.post = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1, 8), metal());
  KOD.plates = ['PLAY BALL', 'BASEBALL', 'BASEBALL', 'PLAY BALL'].map(t => mk(bm(koPlateTex(t))));
  KOD.group.add(KOD.frame, KOD.board, KOD.signFrame, KOD.sign, KOD.clock, KOD.post, ...KOD.plates); scene.add(KOD.group);
  for (const m of KOD.group.children) if (m.material) { m.material.polygonOffset = true; m.material.polygonOffsetFactor = -1; m.material.polygonOffsetUnits = -1; }
}
function koPlaceDecor(parkName) {      // 依目前球場外野牆形狀擺放（applyPark 之後呼叫）
  const L = .16, t = Math.tan(L), set = (m, geo) => { m.geometry.dispose(); m.geometry = geo; }, bh = Math.max(1.0, KOS.H - 11.0) + 1.6, ro = -1.4, BW = 28.5, BH = 8.55;
  set(KOD.board, koBandGeom(0, bh, BW, BH, L, ro)); set(KOD.frame, koBandGeom(0, bh - .55, BW + 1.2, BH + 1.1, L, ro + .3, bh));      // 計分板＋金屬外框（框在板後方 0.3 公尺）
  const sb = bh + BH + .6;      // 招牌：疊在計分板正上方，同一條後傾軸線（hs=bh），不會被板子擋住
  set(KOD.sign, koBandGeom(0, sb, 14, 2.5, L, ro, bh)); set(KOD.signFrame, koBandGeom(0, sb - .25, 14.6, 3.0, L, ro + .3, bh));
  [-30, -18, 18, 30].forEach((ph, i) => set(KOD.plates[i], koBandGeom(ph, KOS.H - 4.2, 10.5, 2.6, L, .8)));
  const hc = sb + 2.75 + 2.3, rc = wallRadius(0) + KOS.D * bh / KOS.H + ro + (hc - bh) * t, yc = WALL_H + hc, y0 = WALL_H + sb + 2.75;      // 時鐘立在招牌頂上，背景是天空
  KOD.clock.position.set(0, yc, -rc); KOD.clock.rotation.set(-L, 0, 0); KOD.post.position.set(0, (y0 + yc - 1.9) / 2, -(rc - (yc - y0) * t / 2)); KOD.post.scale.y = Math.max(.1, yc - 1.9 - y0);
  KOD.boardKey = ''; KOD.signName = ''; koDrawSign(parkName || (typeof G !== 'undefined' && G.wx && G.wx.venue) || '');
}
function koLedColor(hex) {      // 隊色太暗在黑底 LED 上看不清楚：往白色混合到夠亮
  let m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return '#ffb020'; const v = parseInt(m[1], 16); let R = v >> 16, Gc = (v >> 8) & 255, B = v & 255, lum = (.299 * R + .587 * Gc + .114 * B) / 255;
  if (lum < .55) { const k = (.62 - lum) / (1 - lum); R += (255 - R) * k; Gc += (255 - Gc) * k; B += (255 - B) * k; } return 'rgb(' + (R | 0) + ',' + (Gc | 0) + ',' + (B | 0) + ')';
}
function koLed(g, txt, x, cy, size, col, align, maxw, fam) {      // 發光的電子字：同色柔光 + 實心字
  txt = String(txt == null ? '' : txt); if (!txt) return; fam = fam || "Orbitron,'Noto Sans TC','Microsoft JhengHei',sans-serif";
  g.save(); g.textBaseline = 'middle'; g.textAlign = align || 'center'; koFitFont(g, txt, 800, size, fam, maxw || 9999); g.fillStyle = col;
  g.shadowColor = col; g.shadowBlur = size * .34; g.globalAlpha = .75; g.fillText(txt, x, cy); g.shadowBlur = size * .1; g.globalAlpha = 1; g.fillText(txt, x, cy); g.restore();
}
function koDrawBoard() {      // 電子計分板：球場英文名稱 ＋ 逐局比分表（隊色 LED）＋ 局數／好壞球／出局燈
  if (!KOD.board || typeof G === 'undefined' || !G.teams || !G.teams[0] || !G.teams[1]) return;
  const venue = (G.wx && G.wx.venue) || ''; if (venue !== KOD.signName) koDrawSign(venue);
  const key = JSON.stringify([G.line, G.score, G.hits, G.errs, G.inning, G.half, G.innings, G.strikes, G.balls, G.outs, venue, G.teams.map(t => t && [t.name, t.short, t.c1])]);
  if (key === KOD.boardKey) return; KOD.boardKey = key;
  const c = KOD.boardTex.image, g = c.getContext('2d'), W = c.width, Hh = c.height, T = G.teams, nm = s => (T[s] ? (T[s].name || T[s].short || '') : '');
  if (!KOD.bg) {      // 底圖（只畫一次）：黑色面板、灰色金屬外框、LED 方格
    const b = document.createElement('canvas'); b.width = W; b.height = Hh; const q = b.getContext('2d');
    q.fillStyle = '#060908'; q.fillRect(0, 0, W, Hh); const fr = q.createLinearGradient(0, 0, 0, Hh); fr.addColorStop(0, '#a6aea8'); fr.addColorStop(1, '#59625b');
    q.strokeStyle = fr; q.lineWidth = 26; q.strokeRect(13, 13, W - 26, Hh - 26); q.strokeStyle = '#1b211e'; q.lineWidth = 8; q.strokeRect(30, 30, W - 60, Hh - 60); KOD.bg = b;
    const p = document.createElement('canvas'); p.width = p.height = 5; const pg = p.getContext('2d'); pg.fillStyle = '#000'; pg.fillRect(0, 4, 5, 1); pg.fillRect(4, 0, 1, 5); KOD.dot = p;
  }
  g.clearRect(0, 0, W, Hh); g.drawImage(KOD.bg, 0, 0);
  const X0 = 56, X1 = W - 56, nameW = 560, tot = Math.max(9, G.innings || 9, (G.line && G.line[0] || []).length, (G.line && G.line[1] || []).length, G.inning || 0), n = Math.min(tot, 24), off = tot - n, cw = (X1 - X0 - nameW) / (n + 3), cx = i => X0 + nameW + (i + .5) * cw, fw = cw * .86;      // 超過 12 局：欄寬自動縮窄、字跟著縮小；超過 24 局只顯示最近 24 局（off＝被捲掉的局數）
  const en = KO_EN[venue] || String(venue).toUpperCase() || 'STADIUM';
  g.fillStyle = '#f2f4ee'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(255,255,255,.55)'; g.shadowBlur = 10; koFitFont(g, en, 900, 64, "'Noto Serif TC','Noto Serif',serif", W - 300); koSpaced(g, en, W / 2, 84, 16); g.shadowBlur = 0;      // 頂端：球場英文名稱（對照參考圖 KOSHIEN）
  const yH = [134, 206, 306, 406];
  g.strokeStyle = 'rgba(140,155,148,.6)'; g.lineWidth = 2; for (const y of yH) { g.beginPath(); g.moveTo(X0, y); g.lineTo(X1, y); g.stroke(); }
  g.beginPath(); g.moveTo(X0 + nameW, yH[0]); g.lineTo(X0 + nameW, yH[3]); g.moveTo(X0 + nameW + n * cw, yH[0]); g.lineTo(X0 + nameW + n * cw, yH[3]); g.stroke(); g.lineWidth = 1; g.globalAlpha = .5; for (let i = 1; i < n + 3; i++) { if (i === n) continue; g.beginPath(); g.moveTo(X0 + nameW + i * cw, yH[0]); g.lineTo(X0 + nameW + i * cw, yH[3]); g.stroke(); } g.globalAlpha = 1;
  if (G.inning - off >= 1 && G.inning - off <= n) { g.fillStyle = 'rgba(255,176,32,.17)'; g.fillRect(X0 + nameW + (G.inning - off - 1) * cw, yH[0], cw, yH[3] - yH[0]); }      // 目前局數整欄微亮
  koLed(g, 'TEAM', X0 + 24, 170, 46, '#58c6ea', 'left');
  for (let i = 1; i <= n; i++) koLed(g, i + off, cx(i - 1), 170, 48, G.inning === i + off ? '#ffffff' : '#58c6ea', 'center', fw);
  ['R', 'H', 'E'].forEach((l, i) => koLed(g, l, cx(n + i), 170, 48, '#ff7a5a', 'center', fw));
  for (let s = 0; s < 2; s++) {
    const y = (yH[s + 1] + yH[s + 2]) / 2, bat = G.half === s;
    if (bat) { g.fillStyle = '#ffb020'; g.shadowColor = '#ffb020'; g.shadowBlur = 14; g.beginPath(); g.moveTo(X0 + 14, y - 18); g.lineTo(X0 + 40, y); g.lineTo(X0 + 14, y + 18); g.closePath(); g.fill(); g.shadowBlur = 0; }
    koLed(g, nm(s), X0 + 56, y, 64, koLedColor(T[s] && T[s].c1), 'left', nameW - 80, "'Noto Sans TC','Microsoft JhengHei',sans-serif");
    for (let i = 1; i <= n; i++) { const v = (G.line && G.line[s] || [])[i + off - 1]; if (v !== undefined) koLed(g, v, cx(i - 1), y, 70, '#ffd23a', 'center', fw); }
    koLed(g, G.score[s] || 0, cx(n), y, 78, '#ffffff', 'center', fw); koLed(g, (G.hits && G.hits[s]) || 0, cx(n + 1), y, 78, '#ffffff', 'center', fw); koLed(g, (G.errs || [0, 0])[s] || 0, cx(n + 2), y, 78, '#ffffff', 'center', fw);
  }
  const fy = 492;      // 下方：局數、S／B／O 燈、聯盟標示
  if (G.inning) koLed(g, (G.half ? '▼ ' : '▲ ') + G.inning + (G.half ? ' 局下' : ' 局上'), X0 + 24, fy - 20, 74, '#ffb020', 'left', 640, "'Noto Sans TC','Microsoft JhengHei',sans-serif");
  koLed(g, 'CPBL 2027', X0 + 24, fy + 52, 40, '#58c6ea', 'left', 520);
  [['S', '#ffd23a', 2, G.strikes], ['B', '#4cf08a', 3, G.balls], ['O', '#ff4a3a', 2, G.outs]].forEach(([l, col, cnt, on], r) => {
    const y = fy - 54 + r * 56, x0 = W / 2 - 40; koLed(g, l, x0 - 40, y, 44, '#e8eee8');
    for (let k = 0; k < cnt; k++) { const lit = k < (on || 0); g.save(); g.fillStyle = lit ? col : 'rgba(80,92,86,.55)'; if (lit) { g.shadowColor = col; g.shadowBlur = 20; } g.beginPath(); g.arc(x0 + 18 + k * 56, y, 19, 0, TAU); g.fill(); g.restore(); }
  });
  koLed(g, venue, X1 - 24, fy - 12, 52, '#e8eee8', 'right', 640, "'Noto Serif TC','Noto Sans TC',serif");
  g.save(); g.globalAlpha = .34; g.fillStyle = g.createPattern(KOD.dot, 'repeat'); g.fillRect(34, 34, W - 68, Hh - 68); g.restore();      // LED 方格紋
  KOD.boardTex.needsUpdate = true;
}

let koSceneReady = false, koSky = null, koGlow = null, koFence = null, koMtn = null;
function koFenceGeom() { return ringGeom(p => wallRadius(p) + KOS.D, WALL_H + KOS.H, p => wallRadius(p) + KOS.D, WALL_H + KOS.H + 2.4, 220, 8); }
function koSceneInit() {
  if (koSceneReady) return; koSceneReady = true;
  koRedrawGrass(); koRedrawSkin(); koRedrawStand();
  koApplyShape(); koBuildDecor(); koPlaceDecor(); koSky = koSkyTex();
  const an = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8;      // 斜視角貼圖更清晰（牆面廣告、看台、草皮）
  for (const tx of [adTex, crowdTex, grassTex, skinTex, KOD.boardTex, KOD.signTex]) if (tx) tx.anisotropy = Math.min(16, an);
  const ft = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(205,212,208,.75)'; g.lineWidth = 3; for (let i = -h; i < w + h; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } g.lineWidth = 8; g.beginPath(); g.moveTo(0, 4); g.lineTo(w, 4); g.stroke(); }, true);
  koFence = new THREE.Mesh(koFenceGeom(), new THREE.MeshBasicMaterial({ map: ft, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false })); scene.add(koFence);      // 看台頂端的鐵絲網
  const mt = canvasTex(1024, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(120,142,168,.95)'); gr.addColorStop(1, 'rgba(160,176,192,.9)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 190); g.bezierCurveTo(140, 150, 230, 70, 380, 60); g.bezierCurveTo(470, 54, 520, 120, 640, 120); g.bezierCurveTo(780, 120, 880, 170, w, 196); g.lineTo(w, h); g.closePath(); g.fill(); });
  const mtn = new THREE.Mesh(new THREE.PlaneGeometry(520, 130), new THREE.MeshBasicMaterial({ map: mt, transparent: true, fog: false, depthWrite: false })); mtn.position.set(120, 38, -470); scene.add(mtn); koMtn = mtn;      // 遠方藍灰色山丘（參考圖中央偏右）
  wallTop.material.color.setHex(KOC.wallTop); wallPad.material.color.setHex(0x0e2a1a); moundMesh.material.color.setHex(KOC.mound);
  roof.visible = false; backWall.visible = false; track.visible = false; ROOFL.visible = false; LIGHT_TOWERS.forEach(t => t.g.visible = false);
  for (const o of POLES) o.m.material.color.setHex(0xf2e04a);
  /* 打擊區的青色光暈（參考圖：打者腳下發光的框） */
  const gt = canvasTex(256, 512, (g, w, h) => {
    const rg = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, h * .55); rg.addColorStop(0, 'rgba(120,235,255,.0)'); rg.addColorStop(1, 'rgba(120,235,255,.55)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(200,250,255,.95)'; g.lineWidth = 7; g.shadowColor = '#5fe8ff'; g.shadowBlur = 22; g.beginPath(); g.moveTo(34, 60); g.lineTo(w - 34, 60); g.lineTo(w - 12, h - 60); g.lineTo(12, h - 60); g.closePath(); g.stroke();
    g.lineWidth = 3; g.shadowBlur = 8; g.beginPath(); g.moveTo(60, 120); g.lineTo(w - 60, 120); g.moveTo(40, h - 130); g.lineTo(w - 40, h - 130); g.stroke();
  });
  koGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.0), new THREE.MeshBasicMaterial({ map: gt, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  koGlow.rotation.x = -Math.PI / 2; koGlow.position.y = .07; koGlow.renderOrder = 2; koGlow.visible = false; scene.add(koGlow);
}
function koDrawVignette(c, W, Hh) { const g = c.createRadialGradient(W / 2, Hh * .5, Math.min(W, Hh) * .4, W / 2, Hh * .5, Math.hypot(W, Hh) * .62); g.addColorStop(0, 'rgba(20,30,40,0)'); g.addColorStop(1, 'rgba(20,30,40,.26)'); c.fillStyle = g; c.fillRect(0, 0, W, Hh); }

if (KO.on && typeof THREE !== 'undefined' && typeof scene !== 'undefined') {
  /* 天氣／光線：任何天氣與日夜都用參考圖的陰天色調（暴雨時仍會比較暗）；保留原本的雨、風、閃電等效果 */
  const _applyLighting = applyLighting;
  applyLighting = function () {
    koSceneInit();
    const bg = scene.background, tmp = new THREE.Color(); scene.background = tmp;
    try { _applyLighting.apply(this, arguments); } finally { scene.background = (bg && bg.isTexture) ? bg : koSky; }
    scene.background = koSky;
    const dk = clamp(1 - (hemi.intensity / .8), 0, .4);      // 原本的雨天會把光調暗，沿用那個暗度
    scene.fog.color.setHex(KOC.fog).multiplyScalar(1 - dk * .8); scene.fog.near = Math.max(scene.fog.near, 160); scene.fog.far = Math.max(scene.fog.far, 430);
    hemi.color.setHex(0xe4eaee); hemi.groundColor.setHex(0x4a5648); hemi.intensity = .92 - dk * .5;
    sun.color.setHex(0xf0f4f7); sun.intensity = .36 - dk * .2; sun.position.set(-30, 80, 50);
    flood1.intensity = flood2.intensity = flood3.intensity = 0;
    wallMat.color.setScalar(1); stand.material.color.setScalar(1 - dk * .4); dark.material.color.setHex(0x16281d);
    skyDome.visible = false;
  };
  const _updateNight = updateNight;
  updateNight = function (dt) {
    _updateNight.apply(this, arguments);
    skyDome.visible = false; moon.visible = false; stars.forEach(s => s.visible = false); lightPool.visible = false; CL.forEach(o => o.p.visible = false);
    LIGHT_TOWERS.forEach(x => { x.halo.visible = false; x.beam.visible = false; x.g.visible = false; }); ROOFL.visible = false; RIM.forEach(o => o.p.visible = false);
  };
  const _applyPark = applyPark;
  applyPark = function () { const r = _applyPark.apply(this, arguments); try { koSceneInit(); wallTop.material.color.setHex(KOC.wallTop); roof.visible = false; backWall.visible = false; track.visible = false; koApplyShape(); koPlaceDecor(arguments[0]); if (koFence) { koFence.geometry.dispose(); koFence.geometry = koFenceGeom(); } } catch (e) { console.error(e); } return r; };
  const _drawSky = drawSky;
  drawSky = function (c, W, Hh) { if (!G.wxOn || !G.wx || G.wx.dome || G.wx.off) { koDrawVignette(c, W, Hh); return; } try { drawRainbowFx(c, W, Hh); } catch (e) { } koDrawVignette(c, W, Hh); };      // 晴天暖色陽光不適用於陰天畫面；但雨後的彩虹特效要畫（彩虹出現時才有內容）
  koSceneInit();
  scene.background = koSky;
}

/* ---------- 主畫面／選單的天空 ----------
   問題：主畫面鏡頭從高處往下看，會把「遠方藍灰色山丘」那片大平面與陰天灰天空一起拍進來，天空出現一整塊突兀的灰色。
   做法：只在主畫面／選單（CAMC.mode === 'title'）改用明亮藍天、霧色與地平線同色，並隱藏遠山平面；
         一離開主畫面（開賽／場地介紹等）立刻還原成原本的甲子園陰天（呼叫原本的 applyLighting）。比賽中的畫面完全不變。 */
function koTitleSkyTex() {
  const W = 1024, Hh = 512, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d'), r = koRand(23);
  const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#3f86d8'); gr.addColorStop(.05, '#6aaeea'); gr.addColorStop(.1, '#a8d4ff'); gr.addColorStop(1, '#a8d4ff');      // 地平線處＝原本的霧色 a8d4ff，遠處草皮才不會出現色帶
  g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 16; i++) {      // 柔和的淡雲
    const x = r() * W, y = 6 + r() * 70, w = 80 + r() * 150, h = w * (.14 + r() * .1); g.save(); g.translate(x, y); g.scale(1, h / w);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, w); rg.addColorStop(0, 'rgba(255,255,255,.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, w, 0, TAU); g.fill(); g.restore();
  }
  const tx = new THREE.CanvasTexture(c); tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; return tx;
}
if (KO.on && typeof THREE !== 'undefined' && typeof scene !== 'undefined' && typeof updateCamera === 'function' && typeof CAMC !== 'undefined') {
  let titleTex = null, onTitle = false;
  const koTitleSync = () => {
    if (CAMC.mode === 'title') {
      if (!titleTex) titleTex = koTitleSkyTex();
      if (scene.background !== titleTex) scene.background = titleTex;
      scene.fog.color.setHex(0xa8d4ff); scene.fog.near = 140; scene.fog.far = 360;
      if (koMtn) koMtn.visible = false;
      onTitle = true;
    } else if (onTitle) {
      onTitle = false; if (koMtn) koMtn.visible = true;
      try { applyLighting(); } catch (e) { }      // 還原甲子園陰天的天空／霧／光源
    }
  };
  const _updateCamera = updateCamera;
  updateCamera = function () { try { koTitleSync(); } catch (e) { } return _updateCamera.apply(this, arguments); };
  const _applyLighting2 = applyLighting;
  applyLighting = function () { const r = _applyLighting2.apply(this, arguments); try { if (CAMC.mode === 'title') koTitleSync(); } catch (e) { } return r; };
}

/* =========================================================
   B. Q 版球員：頭更大、眼睛更亮、頭盔／帽子有光澤高光
   ========================================================= */
if (KO.on && typeof THREE !== 'undefined' && typeof makeChibi === 'function') {
  const HL = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .62, depthWrite: false }), HL_GEO = new THREE.SphereGeometry(1, 10, 8), EYE_HL = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const _makeChibi = makeChibi;
  makeChibi = function (o) {
    const rig = _makeChibi.apply(this, arguments);
    try {
      const head = rig.head; head.scale.multiplyScalar(1.18); head.scale.y *= .97; head.position.y += .08;      // 頭再大一點（參考圖頭身比約 1:1.3）
      for (const m of head.children) if (m.geometry === GEO.eye) {
        m.scale.x *= 1.22; m.scale.y *= 1.3; const hl = new THREE.Mesh(HL_GEO, EYE_HL); hl.scale.set(.02, .02, .012); hl.position.set(.022, .026, .05); m.add(hl);
      }
      const capm = head.children.find(c => c.material && c.material.shininess), hasHelm = !!(o && o.helmet);
      if (capm) { capm.material = capm.material.clone(); capm.material.specular && capm.material.specular.setHex(0xffffff); capm.material.shininess = 150; }
      if (!(o && (o.bare || (o.pl && o.pl.suit)))) {
        if (capm && capm.visible !== false) {
          const rr = hasHelm ? .575 : .56, d = new THREE.Vector3(-.38, .82, .3).normalize(), hl = new THREE.Mesh(HL_GEO, HL);
          hl.material = HL.clone(); hl.material.opacity = .4; hl.material.polygonOffset = true; hl.material.polygonOffsetFactor = -2;
          hl.scale.set(hasHelm ? .12 : .09, hasHelm ? .07 : .05, .004); hl.position.copy(d).multiplyScalar(rr); hl.position.y += capm.position.y; hl.lookAt(hl.position.clone().add(d)); head.add(hl);
        }
      }
      const cache = new Map();      // 皮膚／球衣／褲子由 Lambert 換成帶柔和高光的 Phong（參考圖角色表面有圓潤的光澤）
      rig.root.traverse(m => {
        const mt = m.material; if (!m.isMesh || !mt || !(mt.isMeshLambertMaterial || mt.userData.hdLambert) || mt.map || mt.transparent) return;
        let q = cache.get(mt); if (!q) { q = new THREE.MeshPhongMaterial({ color: mt.color.clone(), specular: 0x3a3a3a, shininess: 32 }); cache.set(mt, q); } m.material = q;
      });
    } catch (e) { console.error(e); }
    return rig;
  };
}

/* 打擊區光暈：跟著目前打者走 */
function koTickScene() {
  if (!koGlow || typeof G === 'undefined' || typeof E === 'undefined') return;
  if (typeof G !== 'undefined' && G.mode === 'play') koDrawBoard();
  const b = E.bat, show = !!(KO.on && KO.glow && b && b.rig && G.mode === 'play' && (G.phase === 'pre' || G.phase === 'windup' || G.phase === 'flight'));
  koGlow.visible = show; if (!show) return;
  const p = b.rig.root.position; koGlow.position.x = p.x; koGlow.position.z = p.z + .35; koGlow.material.opacity = .72 + .18 * Math.sin(performance.now() / 260);
}

/* =========================================================
   C. 擊球框：青色半透明方框（參考圖）＋保留實際球棒判定輪廓；好球帶改白框＋四角三角
   ========================================================= */
if (KO.on && typeof drawBat === 'function') {
  drawBat = function (ax, ay, R0, col, lw, k, mode) {
    const g = batGeom(R0, ax, ay, E.bat ? E.bat.side : 1, k, mode), c = octx, dpr = ov.width / VW();
    const tl = w2s(ax - R0, ay + R0, 0), br = w2s(ax + R0, ay - R0, 0), x = tl.x, y = tl.y, w = br.x - tl.x, h = br.y - tl.y;
    const pw = mode === 'power', bu = mode === 'bunt', swung = /rgba\(255,255,255,\.4\)/.test(col);
    const edge = swung ? 'rgba(255,255,255,.55)' : pw ? '#ff9a5a' : bu ? '#8dffae' : '#a6eef5';
    c.save(); c.fillStyle = swung ? 'rgba(150,150,150,.22)' : 'rgba(120,130,134,.4)'; c.fillRect(x, y, w, h);
    c.strokeStyle = edge; c.lineWidth = Math.max(2, 2.4 * dpr); if (pw) { c.shadowColor = '#ff7a3a'; c.shadowBlur = lw * 3; } c.strokeRect(x, y, w, h); c.shadowBlur = 0;
    const P = (t, ww) => w2s(g.cx + g.ux * t + g.nx * ww, g.cy + g.uy * t + g.ny * ww, 0), N = 10, rr = t => g.r * (1 - .4 * clamp(t / g.th, 0, 1));
    c.beginPath(); let q = P(g.tb, g.r); c.moveTo(q.x, q.y);      // 實際球棒判定輪廓（淡）：棒身位置與判定範圍不變
    for (let i = 0; i <= N; i++) { const t = g.tb + (g.th - g.tb) * i / N; q = P(t, rr(t)); c.lineTo(q.x, q.y); }
    for (let i = N; i >= 0; i--) { const t = g.tb + (g.th - g.tb) * i / N; q = P(t, -rr(t)); c.lineTo(q.x, q.y); }
    c.closePath(); c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = Math.max(1, 1.3 * dpr); c.stroke(); c.fillStyle = 'rgba(255,255,255,.1)'; c.fill();
    const s0 = P(-R0 * .3, g.r * .7), s1 = P(R0 * .3, g.r * .7), s2 = P(R0 * .3, -g.r * .7), s3 = P(-R0 * .3, -g.r * .7);
    c.beginPath(); c.moveTo(s0.x, s0.y); c.lineTo(s1.x, s1.y); c.lineTo(s2.x, s2.y); c.lineTo(s3.x, s3.y); c.closePath(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();      // 甜蜜點帶
    c.restore();
    const m = P(0, 0); return { a: m, rad: Math.abs(h) / 2 };
  };
}
if (KO.on && typeof drawOverlay === 'function' && typeof octx !== 'undefined') {
  const _drawOverlay = drawOverlay;
  drawOverlay = function () {
    const c = octx, proto = CanvasRenderingContext2D.prototype.strokeRect;
    c.strokeRect = function (x, y, w, h) {      // 只攔截「好球帶外框」（白、.85）：改畫灰色半透明＋白框＋四角三角；其他 strokeRect 照舊
      if (this.strokeStyle === 'rgba(255, 255, 255, 0.85)' || this.strokeStyle === 'rgba(255,255,255,.85)') {
        const dpr = ov.width / VW(); this.save(); this.fillStyle = 'rgba(190,200,205,.07)'; this.fillRect(x, y, w, h); this.strokeStyle = 'rgba(245,248,250,.9)'; this.lineWidth = Math.max(2, 2 * dpr); proto.call(this, x, y, w, h);
        const t = Math.min(Math.abs(w), Math.abs(h)) * .11; this.fillStyle = 'rgba(245,248,250,.95)';
        const X0 = Math.min(x, x + w), Y0 = Math.min(y, y + h), X1 = Math.max(x, x + w), Y1 = Math.max(y, y + h);
        for (const [cx, cy, sx, sy] of [[X0, Y0, 1, 1], [X1, Y0, -1, 1], [X0, Y1, 1, -1], [X1, Y1, -1, -1]]) { this.beginPath(); this.moveTo(cx, cy); this.lineTo(cx + sx * t, cy); this.lineTo(cx, cy + sy * t); this.closePath(); this.fill(); }
        this.restore(); return;
      }
      return proto.apply(this, arguments);
    };
    try { return _drawOverlay.apply(this, arguments); } finally { delete c.strokeRect; }
  };
}

/* =========================================================
   D. HUD：比分板／隊伍名單／壘包菱形／資料面板（資料全部來自既有的 G，不改任何狀態）
   ========================================================= */
const KOH = { key: {}, el: null };
function koG9(v) { return clamp(Math.round(+v || 0), 20, 99); }      // 能力值直接顯示 20～99（內部範圍 30～99；舊版 ÷11 壓成 1～9 個位數，已修正）
function koEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }
function koBuildHud() {
  const hud = document.getElementById('hud'); if (!hud || document.getElementById('koHud')) return;
  const d = document.createElement('div'); d.id = 'koHud';
  d.innerHTML = '<div id="koTop"></div><div class="koSide home" id="koHome"></div><div class="koSide away" id="koAway"></div><div id="koDia"></div><div id="koInfo"></div>';
  hud.insertBefore(d, hud.firstChild); KOH.el = d;
}
function koSet(id, html) { const e = document.getElementById(id); if (e && KOH.key[id] !== html) { KOH.key[id] = html; e.innerHTML = html; } }
function koRowsFor(s) {
  const t = G.teams[s]; if (!t || !t.lineup || !t.lineup.length) return '';
  const n = t.lineup.length, bi = ((G.bi && G.bi[s]) || 0) % n, atBat = G.half === s, out = [];
  for (let k = 0; k < 3; k++) { const i = (bi + k) % n, p = t.lineup[i]; if (!p) continue; out.push('<div class="rw' + (atBat && k === 0 ? ' cur' : '') + (!atBat ? ' dim' : '') + '"><em>' + (i + 1) + 'P</em><span>' + koEsc(p.name) + '</span><u>' + koEsc(p.pos || '') + '</u></div>'); }
  return out.join('');
}
function koNextHtml() {      // 手機／平板：打者卡底部顯示「下兩棒」（電腦版有 HOME／AWAY 面板，此列以 CSS 隱藏）
  try {
    const t = G.teams[G.half]; if (!t || !t.lineup || !t.lineup.length) return '';
    const n = t.lineup.length, bi = ((G.bi && G.bi[G.half]) || 0) % n; let h = '';
    for (let k = 1; k <= 2; k++) { const i = (bi + k) % n, q = t.lineup[i]; if (q) h += '<span><em>' + (i + 1) + '</em>' + koEsc(q.name) + '</span>'; }
    return h ? '<div class="nx"><small>下棒</small>' + h + '</div>' : '';
  } catch (e) { return ''; }
}
function koUpdateHud() {
  if (!KO.on || typeof G === 'undefined' || !G.teams || !G.teams[0] || !G.teams[1] || !KOH.el) return;
  const w = G.wx, wind = (w && !w.off && !w.dome) ? w : null, rain = (typeof rainK === 'function' && G.wxOn) ? rainK() : 0;
  const lamp = (cls, n, on) => { let h = ''; for (let i = 0; i < n; i++) h += '<i class="' + (i < on ? 'on' : '') + '"></i>'; return '<div class="' + cls + '">' + { s: 'S', b: 'B', o: 'O' }[cls] + ' ' + h + '</div>'; };
  // 天氣（簡化）：第一行風向風速、第二行「天氣圖示＋氣溫」；室內球場只顯示室內、天氣關閉只顯示 —
  let wxLine = '', wxTitle = ''; try { if (w && w.off) wxLine = '—'; else if (w && w.dome) wxLine = '🏟 ' + (w.temp != null ? w.temp + '°' : ''); else if (w) { const sk = skyLabel(); wxLine = (G.night && sk[1] !== '🌙' ? '🌙' : sk[1]) + ' ' + w.temp + '°'; wxTitle = ' title="' + koEsc(sk[0] + '・' + w.temp + '°C' + (typeof windImpactTxt === 'function' && typeof windClass === 'function' ? '　' + windImpactTxt(windClass()) : '')) + '"'; } } catch (e) { }
  const mineSide = (typeof VS !== 'undefined' && VS && VS.on && VS.me != null) ? VS.me : G.human;      // 我方：區網對戰看自己這台的隊伍，其他模式看 G.human（-1＝雙人同機，不標示）
  const row = s => { const t = G.teams[s] || {}, me = s === mineSide, tc = /^#[0-9a-f]{3,8}$/i.test(t.c1 || '') ? t.c1 : '#4a90ff'; return '<div class="tr' + (G.half === s ? ' at' : '') + (me ? ' me' : '') + '" style="--tc:' + tc + '"><em class="ar">' + (G.half === s ? '▶' : '') + '</em><b>' + (G.score[s] || 0) + '</b><span>' + koEsc(t.name || t.short) + '</span>' + (me ? '<i class="mine">我方</i>' : '') + '</div>'; };
  koSet('koTop', '<div class="inn"><span>' + G.inning + '局</span><span>' + (G.half ? '下' : '上') + '</span></div><div class="tm">' + row(0) + row(1) + '</div><div class="sbo">' + lamp('s', 2, G.strikes) + lamp('b', 3, G.balls) + lamp('o', 2, G.outs) + '</div><div class="wx"' + wxTitle + '><div class="wd">' + (wind ? '<i style="transform:rotate(' + ((wind.dir || 0) - 90).toFixed(0) + 'deg)">◀</i>' + Math.round(wind.spd || 0) + ' m' : (w && w.dome ? '室內' : '— m')) + '</div><div class="wt">' + wxLine + '</div></div>');
  koSet('koHome', '<div class="hd">HOME</div>' + koRowsFor(1)); koSet('koAway', '<div class="hd">AWAY</div>' + koRowsFor(0));
  const bs = (i, x, y) => '<i class="bs' + (G.on && G.on[i] ? ' on' : '') + '" style="left:' + x + '%;top:' + y + '%"></i>';
  koSet('koDia', '<div class="fr"></div>' + bs(1, 50, 14) + bs(0, 86, 50) + bs(2, 14, 50) + '<i class="bs h" style="left:50%;top:88%"></i><div class="ot">' + G.outs + ' Out</div>');
  let b = null, p = null; try { b = curBatter(); p = curPitcher(); } catch (e) { }
  if (!b || !p) return;
  const st = b.st || {}, avg = st.ab ? (st.h / st.ab).toFixed(3) : '0.000', k = Math.max(p.kx || 0, p.kA || 0), fat = clamp(100 - (p.fatigue || 0), 0, 100), kmh = Math.round(p.kmh || 0);
  const stf = (typeof stuffOf === 'function') ? stuffOf(p) : 50, role = { SP: 'SP', RP: 'RP', CL: 'CL' }[p.role] || 'RP';
  // 各球種球威：每種球路各自一個等級（F～S），目前這球要投的球種（玩家選的）會標亮
  let pz = ''; try { (p.pitches || []).forEach(q => { const sp = PITCHES[q.id]; if (!sp) return; const v = pitchStf(p, q.id); pz += '<i' + (G.selPitch === q.id && typeof minePitches === 'function' && minePitches() ? ' class="on"' : '') + ' title="' + koEsc(sp.jp) + '球威 ' + v + '" style="--c:' + sp.col + '"><em>' + koEsc(sp.short.replace(/球$/, '')) + '</em>' + gr(v) + '</i>'; }); } catch (e) { }
  const sc = (l, v) => '<div>' + l + '<b>' + v + '</b></div>';
  const mdv = x => { let m = 55; try { m = Math.round(moodOf(x)); } catch (e) { } let f = '', w = '', c = '#ffe14a'; try { f = moodFace(m); w = moodWord(m); c = moodColor(m); } catch (e) { } return '<span class="md" style="color:' + c + '"><em>' + f + '</em>心情<b>' + m + '</b>' + w + '</span>'; };
  const fc = fat >= 55 ? '#7dff7d' : fat >= 30 ? '#ffe14a' : '#ff6a5a';
  koSet('koInfo',
    '<div class="pn bt"><div class="st">' + sc('力量', koG9(b.pow)) + sc('打擊', koG9(b.con)) + sc('速度', koG9(b.spd)) + sc('傳球', koG9(b.arm)) + sc('守備', koG9(b.fld)) + '</div>' +
    '<div class="nm"><small>' + (((G.bi && G.bi[G.half]) || 0) + 1) + '</small><span>' + koEsc(b.name) + '</span><b>' + koEsc(b.pos || '') + '</b><u>' + (b.hand === 'L' ? '左' : b.hand === 'S' ? '兩' : '右') + '</u></div>' +
    '<div class="ft">' + avg + ' HR ' + (st.hr || 0) + ' RBI ' + (st.rbi || 0) + ' (' + (st.h || 0) + '/' + (st.ab || 0) + ')</div>' +
    '<div class="dt">' + mdv(b) + '</div>' + koNextHtml() + '</div>' +
    '<div class="pn pt"><div class="st">' + sc('控球', koG9(p.ctl)) + sc('球速', kmh) + '<div class="kk">' + k + '<i>K</i></div></div>' +
    '<div class="nm"><small>' + role + '</small><span>' + koEsc(p.name) + '</span><u>' + (p.hand === 'L' ? '左' : '右') + '</u></div>' +
    '<div class="pz">' + pz + '</div>' +
    '<div class="ft">' + (p.pc || 0) + ' P　體力<i><u style="width:' + Math.round(fat) + '%"></u></i><strong style="color:' + fc + '">' + Math.round(fat) + '</strong></div>' +
    '<div class="dt"><span class="ou">出局<b>' + (G.outs || 0) + '</b></span>' + mdv(p) + '</div></div>');
}
if (KO.on) {
  document.body.classList.add('ko');
  const _boot = () => { koBuildHud(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _boot); else _boot();
  setInterval(() => { try { koBuildHud(); koUpdateHud(); } catch (e) { } }, 120);
  const _tick = () => { try { koTickScene(); } catch (e) { } requestAnimationFrame(_tick); }; requestAnimationFrame(_tick);
}
;

/* >>>>>>>>>> FILE: 13s-clay-skin.js >>>>>>>>>> */
/* ===== 13s-clay-skin.js ｜ 職棒野球魂風外觀：紅土內野／割草紋草皮／警戒區／深藍牆面／明亮日光（參考圖 1221.png）=====
   只改「外觀」：內野紅土（本壘周圍深褐壓實土＋外圈橘紅土）、本壘高解析細節貼圖（白線磨損、腳印、粉塵）、
   投手丘、草皮割草紋、外野警戒區紅土帶、深藍牆面、藍色看台、明亮暖色日光與藍天。
   不動任何比賽邏輯、能力值、判定；全部靠重畫貼圖與包裝既有函式完成。
   關閉方式：把檔案開頭 CLAY.on 改成 false（或把 baseball.html 裡這個 <script> 拿掉）→ 還原成甲子園黑土外觀。
   載入位置：必須在 13r-koshien-skin.js 之後、14 之前（本檔覆寫 13r 的 koRedraw* 並包裝 applyLighting／applyPark）。 */
'use strict';
const CLAY = { on: true, N: 2048, HOME: 14 };      // N：內野貼圖邊長（像素）；HOME：本壘細節貼圖涵蓋的公尺數

/* =========================================================
   A. 小工具：亂數、可平鋪的值雜訊
   ========================================================= */
function clayRand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function clayField(w, h, cell, oct, seed) {      // 多層值雜訊（左右上下可無縫平鋪），回傳 0~1 的 Float32Array
  const out = new Float32Array(w * h), r = clayRand(seed), sm = t => t * t * (3 - 2 * t); let amp = 1, tot = 0, f = cell;
  for (let o = 0; o < oct; o++) {
    const gx = Math.max(2, Math.round(f)), gy = Math.max(2, Math.round(f * h / w)), G = new Float32Array(gx * gy); for (let i = 0; i < G.length; i++) G[i] = r();
    for (let y = 0; y < h; y++) {
      const v = y / h * gy, yi = Math.floor(v), yf = sm(v - yi), y0 = (yi % gy) * gx, y1 = ((yi + 1) % gy) * gx;
      for (let x = 0; x < w; x++) {
        const u = x / w * gx, xi = Math.floor(u), xf = sm(u - xi), x0 = xi % gx, x1 = (xi + 1) % gx;
        const a = G[y0 + x0], b = G[y0 + x1], c = G[y1 + x0], d = G[y1 + x1];
        out[y * w + x] += amp * (a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf);
      }
    }
    tot += amp; amp *= .5; f *= 2.1;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function claySmooth(g) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; }
function clayMottle(g, N, seed, o) {      // 在畫布上疊「深／淺」兩層雜訊斑塊（大塊起伏＋中塊＋細顆粒）
  const M = 512, a = clayField(M, M, o.c1 || 4, 3, seed), b = clayField(M, M, o.c2 || 16, 3, seed + 1), d = clayField(M, M, o.c3 || 64, 2, seed + 2);
  const dk = document.createElement('canvas'), lt = document.createElement('canvas'); dk.width = dk.height = lt.width = lt.height = M;
  const dg = dk.getContext('2d'), lg = lt.getContext('2d'), di = dg.createImageData(M, M), li = lg.createImageData(M, M), D = di.data, L = li.data;
  const cd = o.dark, cl = o.light, k = o.amp || .5;
  for (let i = 0; i < M * M; i++) {
    const s = ((a[i] - .5) * (o.w1 || 1.4) + (b[i] - .5) * (o.w2 || 1) + (d[i] - .5) * (o.w3 || .7)) * 2.2;
    const p = i * 4, dv = Math.max(0, -s) * k, lv = Math.max(0, s) * k;
    D[p] = cd[0]; D[p + 1] = cd[1]; D[p + 2] = cd[2]; D[p + 3] = Math.min(255, dv * 255);
    L[p] = cl[0]; L[p + 1] = cl[1]; L[p + 2] = cl[2]; L[p + 3] = Math.min(255, lv * 255);
  }
  dg.putImageData(di, 0, 0); lg.putImageData(li, 0, 0); g.save(); claySmooth(g); g.drawImage(dk, 0, 0, N, N); g.drawImage(lt, 0, 0, N, N); g.restore();
}
function claySpeckle(g, N, n, seed, cols, amin, amax, smin, smax) {      // 細小的石粒／顆粒
  const r = clayRand(seed); g.save();
  for (let i = 0; i < n; i++) { g.globalAlpha = amin + r() * (amax - amin); g.fillStyle = cols[(r() * cols.length) | 0]; const q = smin + r() * (smax - smin); g.fillRect(r() * N, r() * N, q, q * (.6 + r() * .8)); }
  g.restore();
}

/* =========================================================
   B. 內野紅土（整張 90×90 公尺的貼圖）
   ========================================================= */
const CLC = { base: '#ad4f2b', packed: '#6a3a2a', packedLip: 'rgba(226,166,124,.55)', mound: '#8c4b33' };
function clayRedrawSkin() {
  const N = CLAY.N; SK.N = N; const c = skinTex.image; c.width = c.height = N;
  const g = c.getContext('2d'), S = v => v / SK.S * N, mk = () => { const k = document.createElement('canvas'); k.width = k.height = N; return k; };
  g.clearRect(0, 0, N, N);
  /* ① 遮罩：哪些地方是土（外圈弧、本壘圈、壘間跑道、壘包圈、投手丘），草皮菱形挖空露出下面的割草紋草皮 */
  const mk1 = mk(), mg = mk1.getContext('2d'); mg.fillStyle = '#fff';
  mg.beginPath(); mg.arc(px(0), pz(SKIN.cz), S(SKIN.R), 0, TAU); mg.fill();
  mg.beginPath(); mg.arc(px(0), pz(1.5), S(6.8), 0, TAU); mg.fill();
  const inset = 2.0, V = [[0, -inset * 1.7 - 2.5], [H - inset * 1.4, -H], [0, -2 * H + inset * 1.4], [-H + inset * 1.4, -H]];
  const poly = ctx => { ctx.beginPath(); V.forEach((p, i) => i ? ctx.lineTo(px(p[0]), pz(p[1])) : ctx.moveTo(px(p[0]), pz(p[1]))); ctx.closePath(); };
  mg.globalCompositeOperation = 'destination-out'; poly(mg); mg.fill(); mg.globalCompositeOperation = 'source-over';
  mg.strokeStyle = '#fff'; mg.lineCap = 'round'; mg.lineWidth = S(SKIN.lane + .3); mg.beginPath();
  for (let i = 0; i < 4; i++) { const a = BASES[i], b = BASES[(i + 1) % 4]; mg.moveTo(px(a.x), pz(a.z)); mg.lineTo(px(b.x), pz(b.z)); } mg.stroke();
  for (const b of BASES.slice(1)) { mg.beginPath(); mg.arc(px(b.x), pz(b.z), S(SKIN.bag), 0, TAU); mg.fill(); }
  mg.beginPath(); mg.arc(px(0), pz(-15), S(3.7), 0, TAU); mg.fill();
  const soft = mk(), sg = soft.getContext('2d'); try { sg.filter = 'blur(' + (N / 1536 * 1.1).toFixed(2) + 'px)'; } catch (e) { } sg.drawImage(mk1, 0, 0); sg.filter = 'none';
  /* ② 土的顏色：橘紅底 → 斑塊 → 耙痕 → 本壘壓實深褐 → 壘包磨損 → 顆粒 */
  const cc = mk(), cg = cc.getContext('2d'), r = clayRand(31);
  cg.fillStyle = CLC.base; cg.fillRect(0, 0, N, N);
  clayMottle(cg, N, 101, { dark: [112, 52, 30], light: [238, 150, 98], amp: .62, c1: 3, c2: 12, c3: 50, w1: 1.5, w2: 1.1, w3: .6 });
  cg.save(); cg.lineCap = 'butt';      // 耙痕：沿外圈弧的同心細弧＋沿壘線的平行細線
  for (let i = 0; i < 260 * 2; i++) {
    const R = 6 + r() * (SKIN.R - 6), a0 = r() * TAU, len = .25 + r() * 1.1; cg.strokeStyle = r() < .5 ? 'rgba(120,56,32,.07)' : 'rgba(240,170,120,.06)'; cg.lineWidth = S(.04 + r() * .06);
    cg.beginPath(); cg.arc(px(0), pz(SKIN.cz), S(R), a0, a0 + len); cg.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const a = BASES[i], b = BASES[(i + 1) % 4], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
    for (let k = 0; k < 36; k++) { const o = (r() - .5) * 4.4, t0 = r() * .7, t1 = t0 + .15 + r() * .3; cg.strokeStyle = r() < .5 ? 'rgba(110,52,30,.07)' : 'rgba(238,168,118,.06)'; cg.lineWidth = S(.04 + r() * .05); cg.beginPath(); cg.moveTo(px(a.x + dx * t0 + nx * o), pz(a.z + dz * t0 + nz * o)); cg.lineTo(px(a.x + dx * Math.min(1, t1) + nx * o), pz(a.z + dz * Math.min(1, t1) + nz * o)); cg.stroke(); }
  }
  cg.restore();
  cg.lineCap = 'round'; cg.strokeStyle = 'rgba(104,52,34,.30)'; cg.lineWidth = S(SKIN.lane * .85); cg.beginPath();      // 壘間跑道：踩實、略深
  for (let i = 0; i < 4; i++) { const a = BASES[i], b = BASES[(i + 1) % 4]; cg.moveTo(px(a.x), pz(a.z)); cg.lineTo(px(b.x), pz(b.z)); } cg.stroke();
  for (const b of BASES) { const rg = cg.createRadialGradient(px(b.x), pz(b.z), 0, px(b.x), pz(b.z), S(SKIN.bag - .3)); rg.addColorStop(0, 'rgba(96,48,32,.55)'); rg.addColorStop(1, 'rgba(96,48,32,0)'); cg.fillStyle = rg; cg.beginPath(); cg.arc(px(b.x), pz(b.z), S(SKIN.bag - .3), 0, TAU); cg.fill(); }
  { const rg = cg.createRadialGradient(px(0), pz(-15), 0, px(0), pz(-15), S(4.2)); rg.addColorStop(0, 'rgba(110,56,36,.7)'); rg.addColorStop(.7, 'rgba(110,56,36,.4)'); rg.addColorStop(1, 'rgba(110,56,36,0)'); cg.fillStyle = rg; cg.beginPath(); cg.arc(px(0), pz(-15), S(4.2), 0, TAU); cg.fill(); }
  { const rg = cg.createRadialGradient(px(0), pz(1.5), 0, px(0), pz(1.5), S(7)); rg.addColorStop(0, 'rgba(98,54,38,1)'); rg.addColorStop(.88, 'rgba(104,57,40,1)'); rg.addColorStop(.95, 'rgba(112,62,42,.9)'); rg.addColorStop(1, 'rgba(120,66,44,0)'); cg.fillStyle = rg; cg.beginPath(); cg.arc(px(0), pz(1.5), S(7), 0, TAU); cg.fill(); }      // 本壘壓實深褐
  cg.strokeStyle = CLC.packedLip; cg.lineWidth = S(.2); cg.beginPath(); cg.arc(px(0), pz(1.5), S(6.82), 0, TAU); cg.stroke();      // 圈緣淡色細邊（參考圖的那條弧）
  clayMottle(cg, N, 211, { dark: [58, 28, 18], light: [190, 120, 86], amp: .33, c1: 6, c2: 26, c3: 90, w1: .8, w2: 1.2, w3: 1 });
  claySpeckle(cg, N, 16000, 41, ['#4a2214', '#7a3a22', '#f0b080', '#e49a68'], .14, .34, .8, 2.6);
  cg.globalCompositeOperation = 'destination-in'; cg.drawImage(soft, 0, 0); cg.globalCompositeOperation = 'source-over';
  g.drawImage(cc, 0, 0);
  /* ③ 土與草交界：草邊緣的一圈陰影（只畫在土這一側）*/
  g.save(); g.globalCompositeOperation = 'source-atop'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(70,32,20,.30)'; g.lineWidth = S(.5); poly(g); g.stroke();
  g.strokeStyle = 'rgba(70,32,20,.26)'; g.lineWidth = S(.5); g.beginPath(); g.arc(px(0), pz(SKIN.cz), S(SKIN.R), 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(244,184,138,.20)'; g.lineWidth = S(.16); g.beginPath(); g.arc(px(0), pz(SKIN.cz), S(SKIN.R - .3), 0, TAU); g.stroke();      // 外緣內側淡色亮邊
  g.restore();
  skinTex.needsUpdate = true;
}

/* ---------- 本壘高解析細節貼圖：本壘板、打擊區／捕手區白線（會磨損）、腳印與粉塵 ---------- */
let clayHome = null;
function clayDrawHome(g, W) {
  const P = CLAY.HOME, K = W / P, hx = x => (x + P / 2) * K, hz = z => (z - 1.5 + P / 2) * K, r = clayRand(77), M = v => v * K;
  g.clearRect(0, 0, W, W);
  const cl = document.createElement('canvas'); cl.width = cl.height = W; const cg = cl.getContext('2d');
  cg.fillStyle = CLC.packed; cg.fillRect(0, 0, W, W);
  clayMottle(cg, W, 301, { dark: [52, 26, 17], light: [176, 112, 80], amp: .55, c1: 3, c2: 11, c3: 44, w1: 1.1, w2: 1.4, w3: .9 });
  clayMottle(cg, W, 331, { dark: [48, 22, 14], light: [200, 134, 98], amp: .28, c1: 14, c2: 55, c3: 160, w1: .6, w2: 1, w3: 1.2 });
  const blob = (x, z, rad, col, a) => { const X = hx(x), Z = hz(z), R = M(rad), rg = cg.createRadialGradient(X, Z, 0, X, Z, R); rg.addColorStop(0, col.replace('A', a)); rg.addColorStop(1, col.replace('A', 0)); cg.fillStyle = rg; cg.beginPath(); cg.ellipse(X, Z, R, R * (.55 + r() * .4), r() * 3.14, 0, TAU); cg.fill(); };
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 5; blob(Math.cos(a) * d, 1.5 + Math.sin(a) * d, .18 + r() * .55, 'rgba(206,140,102,A)', .16 + r() * .22); }      // 淡色粉塵
  for (let i = 0; i < 40; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 5; blob(Math.cos(a) * d, 1.5 + Math.sin(a) * d, .2 + r() * .6, 'rgba(46,22,14,A)', .12 + r() * .2); }      // 深色濕斑
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) blob(s * (1.4 + r() * 1.1), -1.2 + r() * 3.4, .12 + r() * .3, r() < .5 ? 'rgba(60,30,20,A)' : 'rgba(214,150,112,A)', .22 + r() * .2);      // 打擊區腳印／蹬痕
  for (let i = 0; i < 7; i++) blob(-1.1 + r() * 2.2, 2.5 + r() * 2, .25 + r() * .4, 'rgba(210,146,108,A)', .3);      // 捕手區較鬆的土
  claySpeckle(cg, W, 52000, 55, ['#3e1c10', '#6a3422', '#e4a678', '#f2c09a'], .16, .4, 1.2, 4.2);
  const rg = cg.createRadialGradient(hx(0), hz(1.5), M(5.1), hx(0), hz(1.5), M(6.7)); rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');      // 邊緣漸層淡出，與下層內野貼圖無縫銜接
  cg.globalCompositeOperation = 'destination-in'; cg.fillStyle = rg; cg.fillRect(0, 0, W, W); cg.globalCompositeOperation = 'source-over';
  g.drawImage(cl, 0, 0);
  /* 白線＋本壘板：先畫在獨立畫布，打上小缺口與糊邊（粉筆線被踩、被風吹的磨損感），再疊上去 */
  const ch = document.createElement('canvas'); ch.width = ch.height = W; const hg = ch.getContext('2d');
  hg.strokeStyle = '#f4f1ea'; hg.lineWidth = M(.17); hg.lineJoin = 'miter';
  for (const s of [-1, 1]) hg.strokeRect(hx(s * 1.9 - .9), hz(-1.6), M(1.8), M(3.8));
  hg.strokeRect(hx(-1.6), hz(2.6), M(3.2), M(2));
  hg.fillStyle = '#f7f5ef'; hg.beginPath(); hg.moveTo(hx(-.8), hz(0)); hg.lineTo(hx(.8), hz(0)); hg.lineTo(hx(.8), hz(.5)); hg.lineTo(hx(0), hz(1.1)); hg.lineTo(hx(-.8), hz(.5)); hg.closePath(); hg.fill();
  hg.save(); hg.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 520; i++) { hg.globalAlpha = .35 + r() * .6; const q = M(.015 + r() * .05); hg.beginPath(); hg.ellipse(r() * W, r() * W, q * (1 + r() * 2), q, r() * 3.14, 0, TAU); hg.fill(); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { hg.globalAlpha = .75; const x = hx(s * 1.9 + (r() - .5) * 2), z = hz(-1.6 + r() * 3.8), q = M(.05 + r() * .1); hg.beginPath(); hg.ellipse(x, z, q * 1.8, q, r() * 3.14, 0, TAU); hg.fill(); }
  hg.restore();
  g.save(); try { g.filter = 'blur(' + (K / 146 * 1.2).toFixed(2) + 'px)'; } catch (e) { } g.globalAlpha = .55; g.drawImage(ch, 0, 0); g.filter = 'none'; g.globalAlpha = 1; g.drawImage(ch, 0, 0); g.restore();
  g.save(); g.globalAlpha = .1; g.fillStyle = '#000'; g.beginPath(); g.moveTo(hx(.78), hz(.04)); g.lineTo(hx(.84), hz(.04)); g.lineTo(hx(.84), hz(.56)); g.lineTo(hx(.04), hz(1.17)); g.lineTo(hx(0), hz(1.1)); g.lineTo(hx(.8), hz(.5)); g.fill(); g.restore();
}
function clayBuildHome() {
  if (clayHome) { clayHome.tex.needsUpdate = true; return; }
  const W = 2048, tex = canvasTex(W, W, g => clayDrawHome(g, W)); tex.anisotropy = 16;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(CLAY.HOME, CLAY.HOME), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, .03, 1.5); m.renderOrder = 2; scene.add(m); clayHome = { m, tex };
}

/* ---------- 投手丘：貼上紅土花紋、加投手板 ---------- */
let clayRubber = null;
function clayBuildMound() {
  const t = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = CLC.mound; g.fillRect(0, 0, w, h);
    clayMottle(g, w, 401, { dark: [66, 32, 20], light: [210, 140, 100], amp: .42, c1: 2, c2: 7, c3: 28 });
    const rg = g.createRadialGradient(w / 2, h / 2, w * .1, w / 2, h / 2, w * .5); rg.addColorStop(0, 'rgba(96,48,32,.28)'); rg.addColorStop(.7, 'rgba(96,48,32,0)'); rg.addColorStop(1, 'rgba(210,150,110,.08)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    claySpeckle(g, w, 2400, 9, ['#4a2214', '#e8a878'], .1, .22, .8, 2);
  });
  t.anisotropy = 16; moundMesh.material.map = t; moundMesh.material.color.setHex(0xffffff); moundMesh.material.needsUpdate = true;
  if (!clayRubber) { clayRubber = new THREE.Mesh(new THREE.BoxGeometry(1.2, .05, .22), new THREE.MeshLambertMaterial({ color: 0xf6f3ea })); clayRubber.position.set(MOUND.x, .405, MOUND.z); scene.add(clayRubber); }
}

/* ---------- 外野警戒區：牆前紅土帶 ---------- */
function clayBuildTrack() {
  const t = canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = '#b05a34'; g.fillRect(0, 0, w, h);
    clayMottle(g, w, 501, { dark: [112, 52, 30], light: [232, 152, 104], amp: .5, c1: 10, c2: 40, c3: 120, w1: 1, w2: 1, w3: .8 });
    claySpeckle(g, w, 3600, 15, ['#5a2a18', '#f0b888'], .12, .3, .8, 2);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(60,28,16,.22)'); gr.addColorStop(.12, 'rgba(60,28,16,0)'); gr.addColorStop(.9, 'rgba(60,28,16,0)'); gr.addColorStop(1, 'rgba(40,18,10,.45)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, true);
  t.anisotropy = 16; track.material.map = t; track.material.color.setHex(0xffffff); track.material.needsUpdate = true; track.visible = true;
}

/* =========================================================
   C. 草皮：割草紋＋自然色差（取代棋盤格）
   ========================================================= */
function clayRedrawGrass() {
  const c = grassTex.image; c.width = c.height = 1024; const g = c.getContext('2d'), w = 1024, r = clayRand(7);
  g.fillStyle = '#3f8636'; g.fillRect(0, 0, w, w);
  const bands = 4, bh = w / bands; for (let i = 0; i < bands; i++) { g.fillStyle = i % 2 ? '#3a7d32' : '#4a9540'; g.fillRect(0, i * bh, w, bh); }
  clayMottle(g, w, 601, { dark: [30, 82, 30], light: [118, 176, 78], amp: .26, c1: 3, c2: 9, c3: 36, w1: 1.2, w2: 1, w3: .7 });
  g.lineCap = 'round'; for (let i = 0; i < 16000; i++) { const x = r() * w, y = r() * w, L = 3 + r() * 7, a = -Math.PI / 2 + (r() - .5) * .9; g.strokeStyle = r() < .5 ? 'rgba(34,92,34,.2)' : 'rgba(150,204,98,.16)'; g.lineWidth = .8 + r() * .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  grassTex.needsUpdate = true;
}

/* =========================================================
   D. 牆面（深藍底＋贊助看板）、看台（藍色座椅＋觀眾）、天空
   ========================================================= */
function clayRedrawWall() {
  const c = adTex.image, g = c.getContext('2d'), W = c.width, Hh = c.height, fh = WALL_H * .78, Y = m => Hh * (1 - m / fh);
  g.clearRect(0, 0, W, Hh);
  const bg = g.createLinearGradient(0, 0, 0, Hh); bg.addColorStop(0, '#22397a'); bg.addColorStop(1, '#0f1d46'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
  g.fillStyle = 'rgba(255,255,255,.06)'; for (let x = 0; x < W; x += 24) g.fillRect(x, 0, 2, Hh);
  const n = AD_TEXT.length, cw = W / n, top = Y(fh - .42), bot = Y(1.14);
  for (let i = 0; i < n; i++) { if (typeof koAdCell === 'function') koAdCell(g, i * cw + 8, top, cw - 16, bot - top, AD_TEXT[i]); else drawAdCell(g, i * cw + 8, top, cw - 16, bot - top, AD_TEXT[i]); }
  g.fillStyle = 'rgba(244,246,250,.9)'; g.fillRect(0, Y(fh - .16), W, Hh * .018);
  adTex.needsUpdate = true;
}
function clayRedrawStand() {      // v1.17.0：主隊／客隊應援區配色、自然衣著色、空位、舉手與毛巾、逐排明暗（原本是均勻的彩色雜點）
  const c = crowdTex.image; c.width = 2048; c.height = 1024; const g = c.getContext('2d'), W = c.width, Hh = c.height, r = clayRand(21);
  g.fillStyle = '#1c2437'; g.fillRect(0, 0, W, Hh);
  const tm = typeof G !== 'undefined' && G.teams ? G.teams : [], tame = (h, k) => { const q = new THREE.Color(h || '#888'), a = {}; q.getHSL(a); q.setHSL(a.h, a.s * .72, Math.min(.80, a.l * k)); return '#' + q.getHexString(); };
  const fanH = tm[1] ? [tame(tm[1].c1, .92), tame(tm[1].c1, .78), tame(tm[1].cap, 1)] : ['#a93a34'], fanA = tm[0] ? [tame(tm[0].c1, .92), tame(tm[0].c1, .78), tame(tm[0].cap, 1)] : ['#3a5f9a'];
  const plain = ['#d9d6cd', '#cfcac0', '#b9b6ae', '#8f949c', '#4a4f5a', '#2c3038', '#31445f', '#5b6f86', '#7a4b42', '#9b8a72', '#6d7f6a', '#c5b59a', '#e2e0da', '#3a3530', '#93a5b4', '#b07c6a'], skin = ['#e2b48c', '#d8a67c', '#c9946a', '#b27e56', '#e9c4a2'], hair = ['#15110e', '#2a1c14', '#3d2b20', '#15110e', '#6b6b6b', '#1c1c24'];
  const rowH = 30, rows = Math.ceil(Hh / rowH) + 1, pitch = 15, pk = a => a[(r() * a.length) | 0];
  for (let k = 0; k < rows; k++) {
    const y0 = k * rowH, baseY = y0 + rowH, lit = .92 + r() * .12;
    g.fillStyle = k % 2 ? '#2d3a55' : '#27334c'; g.fillRect(0, y0, W, rowH); g.fillStyle = '#39486a'; g.fillRect(0, y0 + rowH - 9, W, 7); g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, y0 + rowH - 3, W, 3);
    const off = (k % 2) * (pitch / 2) + r() * 3;
    for (let x = -pitch; x < W + pitch; x += pitch) {
      const zone = Math.sin(x / W * TAU) , px0 = x + off + (r() - .5) * 3.4;
      if (r() < .09 + .10 * (1 - Math.abs(zone))) { g.fillStyle = 'rgba(70,92,140,.55)'; g.fillRect(px0 - 5, baseY - 17, 10, 11); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(px0 - 5, baseY - 8, 10, 2); continue; }      // 空椅
      const up = r() < .07, bw = 11.5 + r() * 3.4, bh = 12 + r() * 3.5 + (up ? 4 : 0), cy = baseY - 11 - (up ? 3 : 0), fan = r() < .28 + .34 * Math.abs(zone), col = fan ? pk(zone > 0 ? fanH : fanA) : pk(plain), arm = r() < (fan ? .13 : .04);
      g.fillStyle = 'rgba(0,0,0,.30)'; g.beginPath(); g.ellipse(px0 + 1.5, cy + 2, bw * .6, bh * .62, 0, 0, TAU); g.fill();
      g.fillStyle = col; g.beginPath(); g.moveTo(px0 - bw / 2, cy + bh * .6); g.quadraticCurveTo(px0 - bw / 2, cy - bh * .52, px0, cy - bh * .58); g.quadraticCurveTo(px0 + bw / 2, cy - bh * .52, px0 + bw / 2, cy + bh * .6); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.20)'; g.fillRect(px0 + bw * .18, cy - bh * .3, bw * .3, bh * .85); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(px0 - bw * .42, cy - bh * .32, bw * .26, bh * .5);
      if (arm) { g.strokeStyle = col; g.lineWidth = 3; g.lineCap = 'round'; const sd = r() < .5 ? -1 : 1; g.beginPath(); g.moveTo(px0 + sd * bw * .42, cy - 2); g.lineTo(px0 + sd * (bw * .55 + 3), cy - bh * 1.1); g.stroke(); g.fillStyle = pk(skin); g.beginPath(); g.arc(px0 + sd * (bw * .55 + 3), cy - bh * 1.15, 2.1, 0, TAU); g.fill(); if (fan && r() < .4) { g.fillStyle = zone > 0 ? fanH[0] : fanA[0]; g.fillRect(px0 + sd * (bw * .55 + 3) - 1.2, cy - bh * 1.15 - 9, 2.6, 9); } }
      const hy = cy - bh * .6 - 3.9, hr = 4.1 + r() * .5, sk = pk(skin); g.fillStyle = sk; g.beginPath(); g.ellipse(px0, hy, hr * .88, hr * 1.06, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(70,30,14,.32)'; g.beginPath(); g.ellipse(px0 + hr * .4, hy + .6, hr * .46, hr * .9, 0, 0, TAU); g.fill();
      const q = r();
      if (q < .36) { g.fillStyle = fan ? col : pk(plain); g.beginPath(); g.arc(px0, hy - 1, hr + .4, Math.PI, TAU); g.fill(); g.fillRect(px0 - hr - .4, hy - 1.4, hr * 2 + .8, 1.7); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(px0 - hr * .8, hy + .1, hr * 1.8, 1.1); }
      else if (q < .97) { g.fillStyle = pk(hair); g.beginPath(); g.ellipse(px0, hy - 1, hr + .2, hr + .4, 0, Math.PI * 1.0, TAU); g.fill(); if (q > .72) { g.fillRect(px0 - hr - .2, hy - 1, 1.8, 6); g.fillRect(px0 + hr - 1.6, hy - 1, 1.8, 6); } }
    }
    g.fillStyle = 'rgba(0,0,0,' + (1 - lit).toFixed(3) + ')'; if (lit < 1) g.fillRect(0, y0, W, rowH);
  }
  for (let x = 240; x < W; x += 680) { const q = g.createLinearGradient(x, 0, x + 40, 0); q.addColorStop(0, '#7f8797'); q.addColorStop(.8, '#a2a9b6'); q.addColorStop(1, '#3d4659'); g.fillStyle = q; g.fillRect(x, 0, 40, Hh); g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < Hh; y += 15) g.fillRect(x, y, 40, 4); g.fillStyle = 'rgba(232,196,70,.55)'; for (let y = 4; y < Hh; y += 15) g.fillRect(x + 2, y, 36, 1); }
  const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, 'rgba(8,12,28,.28)'); gr.addColorStop(.45, 'rgba(8,12,28,.04)'); gr.addColorStop(1, 'rgba(0,0,0,.14)'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  crowdTex.needsUpdate = true;
}
/* 換隊時重畫觀眾配色（只在開賽時做一次） */
{ const _nf = newGame; let key = ''; newGame = function () { const q = _nf.apply(this, arguments); try { const k = (G.teams || []).map(t => t.c1 + t.cap).join(); if (k && k !== key && typeof CLAY !== 'undefined' && CLAY.on) { key = k; koRedrawStand(); } } catch (e) { console.warn('[crowd]', e); } return q; }; }
let claySky = null;
function claySkyTex() {      // 晴朗的藍天：上方深藍、地平線偏白，點綴柔和白雲
  const W = 1024, Hh = 512, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d'), r = clayRand(13);
  const gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#2f6fc4'); gr.addColorStop(.35, '#69a6e2'); gr.addColorStop(.72, '#b4d6f0'); gr.addColorStop(1, '#dcecf6'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 30; i++) { const x = r() * W, y = 30 + r() * 300, w = 90 + r() * 200, h = w * (.12 + r() * .1); g.save(); g.translate(x, y); g.scale(1, h / w); const rg = g.createRadialGradient(0, 0, 0, 0, 0, w); rg.addColorStop(0, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, w, 0, TAU); g.fill(); g.restore(); }
  const tx = new THREE.CanvasTexture(c); tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; return tx;
}

/* =========================================================
   E. 套用：覆寫 13r 的重繪函式、重畫一次、包裝光線與球場切換
   ========================================================= */
function clayApplyLook() {
  KOC.mound = 0x8c4b33; KOC.wallTop = 0x16244a; KOC.fog = 0xd2e4f2;
  clayRedrawGrass(); clayRedrawSkin(); clayRedrawStand(); clayRedrawWall();
  clayBuildHome(); clayBuildMound(); clayBuildTrack();
  wallTop.material.color.setHex(KOC.wallTop); wallPad.material.color.setHex(0x0b1634); dark.material.color.setHex(0x233a2a);
  const an = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8; for (const tx of [grassTex, skinTex]) tx.anisotropy = Math.min(16, an);
  if (typeof koFence !== 'undefined' && koFence) koFence.material.opacity = .3;
}
let clayNightSky = null;
function clayNightSkyTex() {      // 夜空：近乎全黑的深藍黑漸層（天頂最黑、地平線略帶一點藍），星月由 3D 的 stars／moon 另外畫
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#010207'); gr.addColorStop(.55, '#02040b'); gr.addColorStop(1, '#060a16'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const tx = new THREE.CanvasTexture(c); tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; return tx;
}
function clayLight() {      // 接在 13r 的陰天光線之後：改成明亮暖色日光＋藍天（保留原本雨天變暗的幅度）
  const dk = clamp((.92 - hemi.intensity) / .5, 0, .8), nightSky = !!G.night && !(G.wx && G.wx.dome);
  if (!claySky) claySky = claySkyTex();
  if (nightSky) {      // 夜間：天空與遠方霧色改成近黑（原本夜裡也套用白天的藍天貼圖，所以夜空是亮藍色）
    if (!clayNightSky) clayNightSky = clayNightSkyTex();
    scene.background = clayNightSky; scene.fog.color.setHex(0x03050b);
    try { skyDome.material.color.setHex(0x070c18).multiplyScalar(1 - cloudK() * .35); } catch (e) { }      // 夜空球：地平線 #070c18 往天頂漸暗到幾乎全黑
  } else { scene.background = claySky; scene.fog.color.setHex(0xd2e4f2).multiplyScalar(1 - dk * .75); }
  hemi.color.setHex(0xfff6ec); hemi.groundColor.setHex(0x8a6450); hemi.intensity = .84 - dk * .45;
  sun.color.setHex(0xfff0da); sun.intensity = .44 - dk * .22; sun.position.set(-30, 80, 50);
  if (typeof koMtn !== 'undefined' && koMtn) koMtn.visible = false;
  track.visible = true;
}
if (CLAY.on && typeof KO !== 'undefined' && KO.on && typeof THREE !== 'undefined' && typeof scene !== 'undefined' && typeof koSceneInit === 'function') {
  koRedrawSkin = clayRedrawSkin; koRedrawGrass = clayRedrawGrass; koRedrawWall = clayRedrawWall; koRedrawStand = clayRedrawStand;
  clayApplyLook();
  const _applyLighting = applyLighting;
  applyLighting = function () {
    const r = _applyLighting.apply(this, arguments);
    try { if (!(typeof CAMC !== 'undefined' && CAMC.mode === 'title')) clayLight(); } catch (e) { console.error(e); }
    return r;
  };
  const _updateNight13s = updateNight;      // 13r 把夜空球／星／月全部藏起來了；夜間（非圓頂）把它們叫回來：深色夜空球＋星星＋月亮
  updateNight = function (dt) {
    const r = _updateNight13s.apply(this, arguments);
    try { const nt = !!G.night && !(G.wx && G.wx.dome); if (nt) { skyDome.visible = true; moon.visible = true; stars.forEach(x => x.visible = true); } } catch (e) { console.error(e); }
    return r;
  };
  const _applyPark = applyPark;
  applyPark = function () { const r = _applyPark.apply(this, arguments); try { track.visible = true; } catch (e) { console.error(e); } return r; };
  try { if (!(CAMC.mode === 'title')) applyLighting(); } catch (e) { console.error(e); }
}
;

/* >>>>>>>>>> FILE: 13t-face-expression.js >>>>>>>>>> */
/* ===== 13t-face-expression.js ｜ 球員表情系統：有眼白／虹膜／高光的眼睛、眼瞼眨眼與瞇眼、可動眉毛、畫布繪製的嘴型（牙齒／舌頭／歪嘴）、
   臉紅／汗珠／淚水／青筋符號，依「動作名稱」與「比賽狀況」自動切換表情 =====
   只改「外觀」：不動任何比賽邏輯、能力值、判定、亂數（使用自己的亂數產生器，不會影響區網對戰的鎖步同步）。
   做法：包住 03 的 eyeVariant／addFace（記錄原本的五官）、makeChibi（建完人物後加上表情層）、rigStep（每幀依 rig.anim.name 換表情）。
   原本的眼睛／眉毛／嘴巴會被隱藏，改由本檔的「表情層」繪製；角色編輯器選的眼型(eyeType)／眉型(brow)／嘴型(mouth)
   會變成該角色「平常的臉」（笑眼角色平常是彎彎的笑眼、嘴型 3 平常就是露齒笑…），表情只是在上面疊加。
   載入位置：必須在 13s-clay-skin.js 之後、14 之前（要包在 13d／13r 對 makeChibi 的包裝外面，才看得到它們放大後的眼睛）。
   遠景自動降級：鏡頭離人物超過 FACE.far 就只畫眼白＋虹膜＋眉毛＋嘴（約 7 個零件），近景才畫眼瞼／瞳孔／高光（約 19 個）。
   快轉（window.__ff）時完全不更新。
   關閉：把 FACE.on 改成 false（或拿掉 baseball.html 裡這個 <script>）→ 回到原本的臉。
   給其他檔觸發表情：FACE.emote(rig, 'angry', 1.5)；全部人物測試：FACE.all('laugh', 3)；可用名稱見 FACE.table。 */
'use strict';
const FACE = { on: true, near: 46, far: 56, ver: 1, list: [], table: null };
const FX_Z = .3;      // 表情層整體往前 .3：03 的 ghostRig 會把「位置 z>.1」的頭部零件全部藏起來，半透明的捕手／主審背面就不會透出表情
const FX_KEYS = ['lu', 'll', 'bY', 'bA', 'bK', 'mC', 'mW', 'mO', 'mR', 'mT', 'mG', 'mS', 'ew', 'pu', 'bl', 'sw', 'tr', 'vn', 'talk'];
/* 參數說明（全部 0 或預設＝平常的臉）：
   lu 上眼瞼閉合 0~1　ll 下眼瞼上推（瞇眼／笑眼）0~1　bY 眉毛高度 -1~1　bA 眉毛傾斜（+ 生氣＝內側壓低；- 難過＝內側抬高）　bK 單邊挑眉
   mC 嘴角（+ 笑 / - 垂）　mW 嘴寬　mO 嘴張開　mR 圓嘴（O 型）　mT 露牙　mG 露舌　mS 歪嘴　ew 睜大眼　pu 瞳孔縮放
   bl 臉紅　sw 汗珠　tr 淚水　vn 青筋符號　talk 嘴巴開合抖動（喊叫／大笑） */
const FX_ZERO = { lu: 0, ll: 0, bY: 0, bA: 0, bK: 0, mC: .12, mW: 1, mO: 0, mR: 0, mT: 0, mG: 0, mS: 0, ew: 0, pu: 0, bl: 0, sw: 0, tr: 0, vn: 0, talk: 0 };

/* =========================================================
   A. 表情預設（只列出與「平常的臉」不同的欄位；gz＝視線；br＝眨眼頻率倍率；spd＝切換速度）
   ========================================================= */
FACE.table = {
  idle: {},
  smile: { mC: .7, mW: 1.1, ll: .22, bY: .08, bl: .3 },
  grin: { mC: .85, mW: 1.25, mO: .45, mT: 1, mG: .2, ll: .45, lu: .08, bY: .2, bl: .5, gz: 'cam' },
  laugh: { mC: .9, mW: 1.35, mO: .78, mT: 1, mG: .55, ll: .7, lu: .42, bY: .25, bl: .7, talk: .22, spd: 14 },
  joyshout: { mC: .45, mW: 1.38, mO: 1, mT: .9, mG: .8, ll: .55, lu: .5, bY: .05, bA: .35, bl: .8, talk: .18, spd: 14 },
  proud: { lu: .86, ll: .4, bY: .35, bA: -.3, mC: .55, mW: 1, bl: .5, gz: 'up' },
  smirk: { mC: .45, mS: .9, bK: .6, ll: .2, lu: .14, gz: 'cam' },
  focus: { lu: .26, ll: .1, bY: -.35, bA: .4, mC: -.05, mW: .85, pu: -.2, br: .35 },
  intense: { lu: .42, ll: .3, bY: -.55, bA: .8, mC: -.1, mW: 1.25, mO: .28, mT: 1, pu: -.3, br: .2, spd: 14 },
  effort: { lu: .35, ll: .25, bY: -.3, bA: .55, mC: -.15, mW: 1.2, mO: .5, mT: .85, mG: .2, sw: .35, bl: .35, spd: 14 },
  contact: { lu: .5, ll: .3, bY: -.3, bA: .6, mC: 0, mW: 1.2, mO: .55, mT: .9, mG: .2, bl: .3, spd: 18 },
  run: { lu: .16, ll: .1, bY: -.2, bA: .3, mC: -.05, mW: .95, mO: .35, mT: .4, sw: .25, bl: .25 },
  alert: { bY: .2, bA: .12, ew: .1, mC: 0, mW: .9, pu: .1, br: .6 },
  catchface: { ew: .2, bY: .25, mC: 0, mW: .9, mO: .12, br: .3, spd: 16 },
  thinking: { bY: .1, bK: .55, lu: .12, mC: .05, mW: .85, gz: 'fwd' },
  wipe: { lu: .7, ll: .3, bY: -.2, bA: .2, mC: -.1, mO: .2, sw: .8, bl: .3 },
  surprise: { ew: 1, bY: .9, bA: -.1, mO: .7, mR: 1, mW: .55, mC: 0, pu: .5, spd: 18 },
  worry: { bY: .5, bA: -.8, mC: -.5, mW: .9, mO: .2, lu: .1, ew: .3, sw: .5, gz: 'down' },
  sad: { bY: -.1, bA: -.85, lu: .4, mC: -.7, mW: .9, gz: 'down', br: 1.3 },
  sigh: { bY: -.15, bA: -.7, lu: .55, mC: -.35, mW: .85, mO: .3, mR: 1, gz: 'down' },
  whiff: { bY: -.2, bA: -.6, lu: .3, mC: -.45, mW: 1.1, mO: .45, mR: .5, mT: .3, gz: 'down', spd: 14 },
  frustrated: { bY: -.4, bA: .6, lu: .4, ll: .2, mC: -.5, mW: 1.1, mO: .35, mT: .8, bl: .5, spd: 14 },
  shrug: { bY: .45, bA: -.5, lu: .15, mC: -.3, mW: 1, mS: .5, gz: 'fwd' },
  angry: { bY: -.7, bA: 1, lu: .3, ll: .45, mC: -.55, mW: 1.25, mO: .5, mT: 1, vn: 1, bl: .8, spd: 16 },
  scream: { bY: -.4, bA: .9, lu: .55, ll: .5, mC: -.2, mW: 1.35, mO: 1, mT: .9, mG: .9, vn: .9, bl: .9, talk: .18, spd: 16 },
  shout: { bY: .1, bA: .2, mC: 0, mW: 1.1, mO: .6, mT: .7, mG: .3, talk: .3, spd: 14 },
  squint: { lu: .8, ll: .5, bY: -.5, bA: .7, mC: -.25, mW: 1.2, mO: .3, mT: .9, spd: 16 },
  pain: { lu: 1, ll: .5, bY: .2, bA: -.9, mC: -.5, mW: 1.1, mO: .75, mT: .7, sw: .7, tr: .8, talk: .1, spd: 14 },
  knockout: { lu: 1, bA: -.3, mC: -.1, mO: .45, mR: 1, mW: .7, gz: 'down' }
};

/* rig.anim.name → 表情（需要看動畫進度 u 的用函式） */
const FX_ANIM = {
  windup: (u) => u < .4 ? 'focus' : 'intense', pitch: (u) => u < .5 ? 'intense' : 'effort', sig: 'focus', stretch: 'focus', legkick: 'focus', armshake: 'effort', rosin: 'wipe', wipe: 'wipe',
  nod: 'thinking', capadj: 'focus', glovepound: 'intense', fistpump: 'joyshout', hips: 'sigh', shrug: 'shrug', headdown: 'sad', dust: 'idle', fidget: 'focus', handsknee: 'alert', ready: 'alert', crouch: 'focus',
  sign: 'thinking', pcatch: 'catchface', cset: 'catchface', catch: 'catchface', swing: (u) => u < .45 ? 'intense' : 'contact', bunt: 'focus',
  recover: (u, a) => (a.opt && a.opt.whiff) ? 'whiff' : 'effort', throw: (u) => u < .5 ? 'intense' : 'effort', pickup: 'focus',
  dive: 'squint', hdive: 'squint', slide: 'squint', down: 'worry', kneel: 'worry', writhe: 'pain', hbpPain: 'pain', rage: 'scream', ko: 'knockout', eject: 'scream', ump: 'shout', point: 'shout',
  cheer: 'grin', cel1: 'laugh', cel2: 'joyshout', cel3: (u) => u < .55 ? 'proud' : 'smile', cel4: 'smirk', cel5: 'laugh', cel6: 'smile', cel7: 'joyshout',
  bk_slam: 'angry', bk_snap: 'angry', bk_stomp: 'angry', bk_pound: 'angry', bk_kick: 'angry', bk_glare: 'angry', bk_drop: 'frustrated', bk_shake: 'sigh', bk_sigh: 'sigh', bk_scream: 'scream'
};
function fxAnimKey(a, u, r) { const m = FX_ANIM[a.name]; if (!m) return 'idle'; return typeof m === 'function' ? m(u, a, r) : m; }

/* =========================================================
   B. 共用貼圖（只畫一次）
   ========================================================= */
const FX = { tex: {}, geo: {}, mat: {}, irisMat: {} };
function fxCv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function fxCT(c) { const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }
function fxPO(m, l) { m.polygonOffset = true; m.polygonOffsetFactor = -l; m.polygonOffsetUnits = -l * 2; return m; }
function fxTexSclera() {      // 眼白：中央純白、邊緣帶一點被眼瞼遮住的陰影
  if (FX.tex.sc) return FX.tex.sc; const c = fxCv(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 30, 4, 32, 32, 31);
  r.addColorStop(0, '#ffffff'); r.addColorStop(.6, '#f7f3ee'); r.addColorStop(1, '#cdbfb6'); g.fillStyle = r; g.beginPath(); g.arc(32, 32, 31, 0, 6.2832); g.fill(); return FX.tex.sc = fxCT(c);
}
function fxTexIris(col) {      // 虹膜：中心較亮、外圈有深色輪廓環（瞳孔另外一片，才能縮放）
  const k = 'i' + col; if (FX.tex[k]) return FX.tex[k]; const c = fxCv(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, shadeHex(col, 1.9)); r.addColorStop(.45, shadeHex(col, 1.3)); r.addColorStop(.8, col); r.addColorStop(.93, shadeHex(col, .5)); r.addColorStop(1, shadeHex(col, .32));
  g.fillStyle = r; g.beginPath(); g.arc(32, 32, 31, 0, 6.2832); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832; g.beginPath(); g.moveTo(32 + Math.cos(a) * 12, 32 + Math.sin(a) * 12); g.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26); g.stroke(); }
  return FX.tex[k] = fxCT(c);
}
function fxTexShine() {      // 眼睛高光：大亮點（左上）＋小亮點（右下）＋虹膜下緣的反光弧
  if (FX.tex.sh) return FX.tex.sh; const c = fxCv(64, 64), g = c.getContext('2d');
  const rf = g.createRadialGradient(40, 46, 4, 36, 40, 22); rf.addColorStop(0, 'rgba(255,255,255,.0)'); rf.addColorStop(.7, 'rgba(255,255,255,.0)'); rf.addColorStop(1, 'rgba(255,255,255,.22)');
  g.fillStyle = rf; g.beginPath(); g.arc(32, 32, 28, 0, 6.2832); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(22, 20, 8.5, 9.5, -.35, 0, 6.2832); g.fill();
  g.globalAlpha = .9; g.beginPath(); g.arc(43, 44, 4.2, 0, 6.2832); g.fill(); return FX.tex.sh = fxCT(c);
}
function fxTexShineV(v) {      // 高光款式：0 大＋小亮點（原款）、1 只有一顆大亮點（溫和）、2 兩顆小亮點（豆豆眼）、3 大小亮點＋星芒（亮晶晶）
  if (!v) return fxTexShine(); const k = 'sh' + v; if (FX.tex[k]) return FX.tex[k]; const c = fxCv(64, 64), g = c.getContext('2d');
  const rf = g.createRadialGradient(40, 46, 4, 36, 40, 22); rf.addColorStop(0, 'rgba(255,255,255,0)'); rf.addColorStop(.7, 'rgba(255,255,255,0)'); rf.addColorStop(1, 'rgba(255,255,255,.22)'); g.fillStyle = rf; g.beginPath(); g.arc(32, 32, 28, 0, 6.2832); g.fill();
  g.fillStyle = '#fff';
  if (v === 1) { g.beginPath(); g.ellipse(24, 20, 11.5, 12.5, -.35, 0, 6.2832); g.fill(); }
  else if (v === 2) { g.beginPath(); g.arc(22, 21, 6.4, 0, 6.2832); g.fill(); g.beginPath(); g.arc(40, 41, 3, 0, 6.2832); g.fill(); }
  else { g.beginPath(); g.ellipse(22, 19, 9.5, 10.5, -.35, 0, 6.2832); g.fill(); g.beginPath(); g.arc(44, 45, 5.2, 0, 6.2832); g.fill(); g.beginPath(); g.moveTo(15, 42); g.lineTo(17, 46); g.lineTo(21, 48); g.lineTo(17, 50); g.lineTo(15, 54); g.lineTo(13, 50); g.lineTo(9, 48); g.lineTo(13, 46); g.closePath(); g.fill(); }
  return FX.tex[k] = fxCT(c);
}
function fxShineMat(v) { fxGeo(); if (!v) return FX.mat.shine; const k = 'shine' + v; return FX.mat[k] || (FX.mat[k] = fxPO(new THREE.MeshBasicMaterial({ map: fxTexShineV(v), transparent: true, depthWrite: false }), 4)); }
function fxLashMat(th, wing) {      // 上眼線（睫毛線）：沿眼白上緣的一道粗線，中間最粗、外眼角可帶小翹尾；th＝粗細 0~1.2
  const k = 'lash' + Math.round(th * 10) + (wing ? 'w' : ''); if (FX.mat[k]) return FX.mat[k];
  const c = fxCv(128, 128), g = c.getContext('2d'), cx = 64, cy = 64, R = 56; g.lineCap = 'round'; g.strokeStyle = '#1f1410'; g.fillStyle = '#1f1410';
  const N = 26; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, a0 = Math.PI + .22 + t0 * (Math.PI - .44), a1 = Math.PI + .22 + t1 * (Math.PI - .44), tm = (t0 + t1) / 2; g.lineWidth = Math.max(1.2, th * (3 + 10 * Math.pow(Math.sin(Math.PI * tm), .7))); g.beginPath(); g.arc(cx, cy, R, a0, a1 + .02); g.stroke(); }
  if (wing) { const a = Math.PI * 2 - .22, x0 = cx + Math.cos(a) * R, y0 = cy + Math.sin(a) * R; g.lineWidth = Math.max(2, th * 6); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + 9, y0 + 1, x0 + 16, y0 - 9 * th); g.stroke(); }
  return FX.mat[k] = fxPO(new THREE.MeshBasicMaterial({ map: fxCT(c), transparent: true, depthWrite: false }), 4);
}
function fxTexLid(rim) {      // 眼瞼：白色橢圓（乘上膚色）；上眼瞼下緣有一圈深色睫毛線（閉眼時就是那條線）
  const k = rim ? 'lr' : 'lp'; if (FX.tex[k]) return FX.tex[k]; const c = fxCv(64, 64), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 31, 0, 6.2832); g.fill();
  if (rim) { g.strokeStyle = '#2a1812'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(32, 32, 28, .12, Math.PI - .12); g.stroke(); }
  return FX.tex[k] = fxCT(c);
}
function fxTexSweat() { if (FX.tex.sw) return FX.tex.sw; const c = fxCv(48, 64), g = c.getContext('2d'); g.beginPath(); g.moveTo(24, 4); g.bezierCurveTo(40, 28, 44, 40, 24, 58); g.bezierCurveTo(4, 40, 8, 28, 24, 4); const r = g.createLinearGradient(8, 8, 40, 58); r.addColorStop(0, '#e8fbff'); r.addColorStop(1, '#6cc4ee'); g.fillStyle = r; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#2f86b8'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(17, 36, 3, 7, .3, 0, 6.2832); g.fill(); return FX.tex.sw = fxCT(c); }
function fxTexTear() { if (FX.tex.tr) return FX.tex.tr; const c = fxCv(32, 48), g = c.getContext('2d'); g.beginPath(); g.moveTo(16, 3); g.bezierCurveTo(28, 22, 30, 32, 16, 44); g.bezierCurveTo(2, 32, 4, 22, 16, 3); const r = g.createLinearGradient(6, 6, 26, 44); r.addColorStop(0, '#f2fdff'); r.addColorStop(1, '#8fd6f6'); g.fillStyle = r; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(60,140,190,.9)'; g.stroke(); return FX.tex.tr = fxCT(c); }
function fxTexVein() {      // 漫畫的「💢」青筋符號
  if (FX.tex.vn) return FX.tex.vn; const c = fxCv(64, 64), g = c.getContext('2d'); g.translate(32, 32); g.lineCap = 'round';
  for (const [w, col] of [[11, '#3b0a0a'], [6.5, '#ee3b33']]) { g.lineWidth = w; g.strokeStyle = col; for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.beginPath(); g.arc(17, 17, 12, Math.PI * 1.02, Math.PI * 1.48); g.stroke(); g.restore(); } }
  return FX.tex.vn = fxCT(c);
}
function fxGeo() {
  if (FX.geo.circ) return FX.geo; FX.geo.circ = new THREE.CircleGeometry(1, 20); FX.geo.plane = new THREE.PlaneGeometry(1, 1);
  FX.mat.sclera = fxPO(new THREE.MeshLambertMaterial({ color: 0xffffff, map: fxTexSclera(), emissive: 0x4a463f, transparent: false, alphaTest: .4 }), 1);
  FX.mat.pupil = fxPO(new THREE.MeshBasicMaterial({ color: 0x0b0707 }), 3);
  FX.mat.shine = fxPO(new THREE.MeshBasicMaterial({ map: fxTexShine(), transparent: true, depthWrite: false }), 4);
  FX.mat.sprVein = new THREE.SpriteMaterial({ map: fxTexVein(), transparent: true, depthWrite: false });
  FX.mat.sprSweat = new THREE.SpriteMaterial({ map: fxTexSweat(), transparent: true, depthWrite: false });
  FX.mat.sprTear = new THREE.SpriteMaterial({ map: fxTexTear(), transparent: true, depthWrite: false });
  return FX.geo;
}
function fxBrowArc(w, h) {      // 彎弧粗眉：一條往上拱的粗線（娃娃款）；尺寸直接烤進幾何（fxApply 每幀會重設 scale）
  const k = 'ba' + w.toFixed(3) + h.toFixed(3); if (FX.geo[k]) return FX.geo[k]; const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10 * 2 - 1; pts.push(new THREE.Vector3(t * w / 2, h * (1 - t * t) - h * .35, 0)); }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, .021, 6, false); return FX.geo[k] = g;
}
function fxMouthGeom(R) {      // 貼合頭部球面的彎曲平面（頭座標，z 已扣掉 FX_Z）
  const k = 'm' + R; if (FX.geo[k]) return FX.geo[k]; const g = new THREE.PlaneGeometry(.34, .17, 14, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = -.235 + p.getY(i); p.setXYZ(i, x, y, Math.sqrt(Math.max(.01, R * R - x * x - y * y)) + .006 - FX_Z); }
  p.needsUpdate = true; return FX.geo[k] = g;
}

/* =========================================================
   C. 嘴型繪製（128×64 畫布；1 個頭座標單位 = 376 像素）
   ========================================================= */
function fxDrawMouth(g, m) {
  const W = 128, H = 64, cx = 64, cy = 24, U = 376, lip = '#7d2a2d';
  g.clearRect(0, 0, W, H);
  const hw = .066 * m.mW * U * (1 - m.mR * .22), cr = .036 * U, oh = m.mO * .08 * U;
  const yc = cy - m.mC * cr, sk = m.mS * .022 * U, yL = yc + sk, yR = yc - sk;      // 左右嘴角；mS>0＝右嘴角較高（歪嘴笑）
  const yT = cy - m.mR * oh * .38, yB = cy + oh + (oh > 2 ? Math.max(0, m.mC) * cr * .55 : 0) + m.mR * oh * .1;
  const k = .75, cT = (yT - (yL + yR) / 8) / k, cB = (yB - (yL + yR) / 8) / k, xs = hw * (.55 + m.mR * .5);
  const top = () => { g.moveTo(cx - hw, yL); g.bezierCurveTo(cx - xs, cT, cx + xs, cT, cx + hw, yR); };
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (oh > 1.6) {
    const shape = () => { g.beginPath(); top(); g.bezierCurveTo(cx + xs, cB, cx - xs, cB, cx - hw, yL); g.closePath(); };
    g.save(); shape(); g.clip();
    const gr = g.createLinearGradient(0, yT - 4, 0, yB); gr.addColorStop(0, '#5a1c20'); gr.addColorStop(1, '#2e0b0f'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (m.mG > .04 && oh > 6) {      // 舌頭
      g.fillStyle = '#e5737d'; g.beginPath(); g.ellipse(cx, yB - oh * .26 - 1, hw * .52, Math.max(2, oh * .36 * (.4 + m.mG * .6)), 0, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(150,40,60,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, yB - oh * .5); g.lineTo(cx, yB - 2); g.stroke();
    }
    if (m.mT > .04) {      // 上排牙齒（嘴小時＝咬緊牙關，整個口腔都是牙＋中間一條縫）
      const th = m.mT * Math.min(oh + 3, Math.max(oh * .55, 9));
      g.fillStyle = '#f6f2ea'; g.beginPath(); top(); g.lineTo(cx + hw, yR + th); g.bezierCurveTo(cx + xs, cT + th * 1.3, cx - xs, cT + th * 1.3, cx - hw, yL + th); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(70,40,40,.22)'; g.lineWidth = 1; g.beginPath(); for (const f of [-.5, 0, .5]) { g.moveTo(cx + hw * f, yc - 6); g.lineTo(cx + hw * f, yc + th + 1); } g.stroke();
      if (oh < 12 && m.mT > .6) { g.strokeStyle = 'rgba(60,20,24,.6)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx - hw * .92, yc + oh * .5); g.lineTo(cx + hw * .92, yc + oh * .5); g.stroke(); }
    }
    g.restore();
    shape(); g.strokeStyle = lip; g.lineWidth = 2.8; g.stroke();
    if (m.mR > .5) { shape(); g.strokeStyle = 'rgba(200,100,105,.45)'; g.lineWidth = 1.2; g.stroke(); }
  } else {      // 閉嘴：一條有粗細的唇線＋下唇的淡淡反光
    g.beginPath(); top(); g.strokeStyle = lip; g.lineWidth = 3.4; g.stroke();
    const bz = t => { const a = 1 - t; return [a * a * a * (cx - hw) + 3 * a * a * t * (cx - xs) + 3 * a * t * t * (cx + xs) + t * t * t * (cx + hw), a * a * a * yL + 3 * a * a * t * cT + 3 * a * t * t * cT + t * t * t * yR]; };
    g.beginPath(); for (let i = 0; i <= 8; i++) { const p = bz(.22 + i * .07); i ? g.lineTo(p[0], p[1] + 3.6) : g.moveTo(p[0], p[1] + 3.6); } g.strokeStyle = 'rgba(205,110,110,.5)'; g.lineWidth = 2.2; g.stroke();
  }
}

/* =========================================================
   D. 平常的臉（由角色編輯器的眼型／眉型／嘴型換算）
   ========================================================= */
function fxBase(vis) {
  const b = Object.assign({}, FX_ZERO), et = vis.eyeType | 0, bw = vis.brow | 0, mo = vis.mouth | 0;
  if (et === 3) { b.lu = .92; b.ll = .4; } else if (et === 5) b.lu = .38; else if (et === 4) { b.bA += .25; b.lu = .1; }
  else if (et === 7) { b.lu = .5; b.ll = .06; b.bA -= .1; } else if (et === 8) { b.lu = .62; b.bA -= .2; } else if (et === 13) b.lu = .3; else if (et === 9) b.bA -= .2; else if (et === 10) b.bA += .2;      // 7 半睜呆萌眼、8 死魚眼
  if (bw === 7) b.bY -= .1;
  if (bw === 6) b.bY += .1;      // 6 彎弧粗眉（娃娃款）
  if (bw === 3) b.bA += .35; else if (bw === 4) b.bA -= .3; else if (bw === 5) b.bY += .25; else if (bw === 2) b.bY -= .05;
  if (mo === 1) { b.mC = .55; b.mW = 1.05; } else if (mo === 2) { b.mC = -.02; b.mW = .9; } else if (mo === 3) { b.mC = .75; b.mW = 1.25; b.mO = .4; b.mT = 1; b.mG = .15; b.ll = Math.max(b.ll, .3); }
  else if (mo === 4) { b.mC = .4; b.mS = .8; } else if (mo === 5) { b.mO = .28; b.mR = 1; b.mW = .45; b.mC = 0; }
  else if (mo === 6) { b.mC = .62; b.mW = 1.18; b.mO = .62; b.mG = .75; b.mT = 0; }      // 6 大張嘴＋粉紅舌頭（娃娃款）
  else if (mo === 7) { b.mC = .5; b.mW = .8; b.mO = .12; b.mS = 0; }      // 7 貓嘴
  else if (mo === 9) { b.mC = .3; b.mW = .5; b.mO = .2; b.mR = 1; }
  else if (mo === 10) { b.mC = .9; b.mW = 1.3; b.mO = .8; b.mT = 1; b.mG = .3; }
  else if (mo === 11) { b.mC = -.5; b.mW = .9; }
  else if (mo === 8) { b.mC = .55; b.mW = 1; b.mO = .3; b.mG = 1; b.mT = 0; }      // 8 吐舌頭
  return b;
}
const FX_IRIS = ['#2a1a12', '#2a1a12', '#33200f', '#33200f', '#3d2a18', '#1c1a22', '#4a3220', '#26303a', '#5a3a1e', '#6a4a24', '#1d2a44', '#22382c', '#3a2a3a', '#7a5428'];
/* ---------- v1.2.0 個性化的臉（野球魂風格：大而有神的眼睛、明顯的眉毛、各自的嘴型與眼神習慣） ----------
   沒有在角色編輯器選眼型／眉型／嘴型的球員（＝所有電腦球員），依「姓名」固定抽一種眼睛款式、眉型、平常的嘴、眼神偏向與眨眼節奏；
   sx／sy＝眼白大小倍率、ir＝虹膜占眼白比例、pr＝瞳孔大小、tilt＝眼睛傾斜（+吊眼 −垂眼）、lu／ll＝平常上／下眼瞼閉合量、lash＝上眼線粗細、sh＝高光款式、wing＝眼尾翹線、
   bw／bh／brz／by＝眉毛寬／粗／傾斜（+生氣 −垂）／高度偏移。角色編輯器有選的項目照選的，不被覆蓋。 */
const FX_EYES = [
  { n: 'normal', sx: 1, sy: 1, ir: .69, pr: .42, tilt: 0, lu: 0, ll: 0, lash: .55, sh: 0, wing: 0, bw: 1, bh: 1, brz: 0, by: 0 },
  { n: 'big', sx: 1.14, sy: 1.22, ir: .74, pr: .4, tilt: 0, lu: 0, ll: 0, lash: .75, sh: 3, wing: 0, bw: 1, bh: 1, brz: -.04, by: .012 },
  { n: 'sharp', sx: 1.1, sy: .8, ir: .66, pr: .36, tilt: .2, lu: .14, ll: 0, lash: 1.1, sh: 1, wing: 1, bw: 1.15, bh: 1.35, brz: .26, by: -.012 },
  { n: 'gentle', sx: 1.04, sy: 1.02, ir: .72, pr: .44, tilt: -.15, lu: .04, ll: .05, lash: .5, sh: 0, wing: 0, bw: 1, bh: .9, brz: -.14, by: .014 },
  { n: 'dot', sx: .8, sy: .86, ir: .9, pr: .22, tilt: 0, lu: 0, ll: 0, lash: .25, sh: 2, wing: 0, bw: .9, bh: 1.1, brz: .04, by: -.006 },
  { n: 'narrow', sx: 1.2, sy: .62, ir: .7, pr: .4, tilt: .07, lu: .06, ll: 0, lash: 1, sh: 1, wing: 1, bw: 1.2, bh: .9, brz: .1, by: -.008 },
  { n: 'sleepy', sx: 1.02, sy: .92, ir: .7, pr: .4, tilt: -.06, lu: .34, ll: .05, lash: .8, sh: 0, wing: 0, bw: 1.05, bh: 1, brz: -.1, by: -.005 },
  { n: 'sparkle', sx: 1.18, sy: 1.3, ir: .82, pr: .5, tilt: 0, lu: 0, ll: 0, lash: .65, sh: 3, wing: 0, bw: .95, bh: .9, brz: -.08, by: .018 }
];
const FX_MOUTHS = [{ mC: .12, mW: 1 }, { mC: .38, mW: 1.04 }, { mC: -.02, mW: .88 }, { mC: .22, mW: 1, mS: .45 }, { mC: .3, mW: .8 }, { mC: .08, mW: 1.12, mO: .12 }, { mC: .2, mW: .95 }];

/* =========================================================
   E. 包住 03 的 eyeVariant／addFace，記錄「原本的五官零件」之後好隱藏
   ========================================================= */
const _fxEyeVariant = eyeVariant;
eyeVariant = function (head, e, s, vis, sk) { const n = head.children.length; _fxEyeVariant(head, e, s, vis, sk); const ud = head.userData; (ud.fxEyes = ud.fxEyes || []).push({ e, s, extra: head.children.slice(n) }); };
const _fxAddFace = addFace;
addFace = function (head, vis, sk) { const n = head.children.length; _fxAddFace(head, vis, sk); head.userData.fxFace = head.children.slice(n); };

/* =========================================================
   F. 建立表情層
   ========================================================= */
function fxSurfZ(R, x, y, off) { return Math.sqrt(Math.max(.01, R * R - x * x - y * y)) + off - FX_Z; }
function faceBuild(rig, o) {
  const head = rig.head, vis = rig.vis || {}, ud = head.userData || {}, skM = head.children[0] && head.children[0].material; if (!skM || !ud.fxEyes) return;
  if (vis.hx && vis.doll) return;      // 小使娃娃臉（13t3）是整片刺繡貼圖，不建立表情層
  fxGeo(); const R = vis.beard === 2 ? .535 : .52, key = (o && o.pl && o.pl.name) || ('x' + rig.root.id), hs = hashStr('face:' + key);
  const root = new THREE.Group(); root.position.z = FX_Z; head.add(root);
  const f = rig.fx = { root, base: fxBase(vis), P: Object.assign({}, FX_ZERO), T: Object.assign({}, FX_ZERO), eyes: [], brows: [], cheeks: [], gx: 0, gy: 0, tgx: 0, tgy: 0, wx: 0, wy: 0, wt: 1, t: 0, acc: 0, near: true, blink: 0, bs: 0, bp: 0, bt: 1 + (hs % 30) / 10, rs: (hs >>> 0) || 7, ph: (hs % 628) / 100, em: null, gt: 0, gmode: 'ball', mkey: '' };
  const prs = mkRng((hs ^ 0x9e3779b1) >>> 0), PR = (a, b) => a + (b - a) * prs(), customEye = (vis.eyeType | 0) !== 0, customBrow = (vis.brow | 0) !== 0, customMouth = (vis.mouth | 0) !== 0;
  const EY = customEye ? FX_EYES[0] : FX_EYES[Math.floor(prs() * FX_EYES.length)], MOU = FX_MOUTHS[Math.floor(prs() * FX_MOUTHS.length)];
  const pers = f.pers = { szJ: PR(.93, 1.09), irJ: PR(.95, 1.05), shV: prs() < .6 ? EY.sh : Math.floor(prs() * 4), lashJ: PR(.8, 1.2), gx: PR(-.12, .12), gy: PR(-.1, .12), wander: PR(.65, 1.6), amp: PR(.6, 1.5), bt: PR(.7, 1.45), bwJ: PR(.9, 1.15), bhJ: PR(.85, 1.25), brzJ: PR(-.05, .06), byJ: PR(-.008, .01) };
  if (!customEye) { f.base.lu = Math.max(f.base.lu, EY.lu); f.base.ll = Math.max(f.base.ll, EY.ll); }
  if (!customMouth) Object.assign(f.base, MOU);
  Object.assign(f.P, f.base); const irisCol = vis.eyeCol || ((vis.eyeType | 0) === 7 ? '#15110e' : FX_IRIS[hs % FX_IRIS.length]);
  if ((vis.eyeType | 0) === 7) pers.gx = .55;      // 娃娃款：眼神固定偏向一邊（斜眼）
  /* 隱藏 13r 加在眼睛旁的白色小高光球（改用本檔的高光） */
  for (const c of head.children) { const gm = c.geometry, p = gm && gm.parameters; if (c.isMesh && gm && gm.type === 'SphereGeometry' && p && p.radius < .045 && c.material && c.material.color && c.material.color.getHex() === 0xffffff && c.position.z > .42 && Math.abs(c.position.y) < .2) c.visible = false; }
  for (const c of head.children) if (c.isMesh && c.geometry === GEO.cheek) f.cheeks.push({ m: c, op: c.material.opacity, col: c.material.color.clone() });
  /* 眼睛 */
  const lidU = skM.clone(), lidL = skM.clone(); lidU.map = fxTexLid(true); lidL.map = fxTexLid(false);
  for (const m of [lidU, lidL]) { m.alphaTest = .4; m.transparent = false; m.needsUpdate = true; } fxPO(lidU, 6); fxPO(lidL, 5);
  const irisM = FX.irisMat[irisCol] || (FX.irisMat[irisCol] = fxPO(new THREE.MeshBasicMaterial({ map: fxTexIris(irisCol), alphaTest: .35 }), 2)), G = FX.geo, et = vis.eyeType | 0;
  for (const ev of ud.fxEyes) {
    const e = ev.e, s = ev.s, x = e.position.x, y = e.position.y, zc = Math.sqrt(Math.max(.01, R * R - x * x - y * y)) + .007;
    let ex = Math.max(.04, .058 * Math.abs(e.scale.x)), ey = Math.max(.034, .058 * Math.abs(e.scale.y));
    let sx = ex * (et === 6 ? 1.2 : 1.42), sy = ey * (et === 6 ? 1.2 : 1.34), ix = ex * (et === 6 ? 1.06 : .98), iy = ey * .98;
    if (!customEye) { sx *= EY.sx * pers.szJ; sy *= EY.sy * pers.szJ; ix = Math.min(sx * EY.ir * pers.irJ, sx * .93); iy = Math.min(sy * EY.ir * 1.06 * pers.irJ, sy * .96); }
    const eg = new THREE.Group(); eg.rotation.order = 'YXZ'; eg.position.set(x, y, zc - FX_Z); eg.rotation.set(-Math.atan2(y, Math.hypot(x, zc)), Math.atan2(x, zc), (e.rotation.z || 0) + (customEye ? 0 : s * EY.tilt)); root.add(eg);
    const mk = (geo, mat, z, sc) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; m.scale.set(sc[0], sc[1], 1); eg.add(m); return m; };
    const sclera = mk(G.circ, FX.mat.sclera, 0, [sx, sy]), iris = mk(G.circ, irisM, .003, [ix, iy]), pupil = mk(G.circ, FX.mat.pupil, .006, [ix * .42, iy * .42]), shine = mk(G.plane, fxShineMat(pers.shV), .009, [ix * 2.15, iy * 2.15]), lash = mk(G.plane, fxLashMat(Math.min(1.3, EY.lash * pers.lashJ), EY.wing), .0075, [sx * 2.2 * (s < 0 ? -1 : 1), sy * 2.2]); lash.renderOrder = 4;
    const Yt = sy * 1.12, A = sx * 1.18, lu = mk(G.circ, lidU, .012, [A, 1]), ll = mk(G.circ, lidL, .011, [A, 1]); lu.visible = ll.visible = false; shine.renderOrder = 5;
    e.visible = false; let arc = null; for (const ex2 of ev.extra) { if (et === 3 && ex2.geometry && ex2.geometry.type === 'TorusGeometry') arc = ex2; else ex2.visible = false; }
    f.eyes.push({ s, g: eg, sclera, iris, pupil, shine, lash, lu, ll, sx, sy, ix, iy, Yt, A, mx: (sx - ix) * .62, my: (sy - iy) * .6, pr: customEye ? (et === 7 ? .7 : .42) : EY.pr, arc });
  }
  /* 眉毛（隱藏原本的，改用可動的；沒有選眉型的角色也給一對細眉，才有表情） */
  for (const c of (ud.fxFace || [])) if (c.position.y > .06 || c.position.y < -.2) c.visible = false;
  const bw = vis.brow | 0, hb = vis.hairCol && lumOf(vis.hairCol) < .55 ? vis.hairCol : '#5a4636', bm = mat(hb);
  let bwid = bw === 5 ? .08 : bw === 2 ? .14 : bw === 6 ? .15 : bw === 7 ? .15 : .12, bhei = bw === 2 || bw === 7 ? .052 : bw === 3 ? .034 : bw ? .028 : .024, brz = bw === 3 ? .3 : bw === 4 ? -.2 : bw === 2 ? .06 : bw === 6 ? -.17 : 0, byo = bw === 6 ? .02 : 0;
  if (!customBrow) { bwid *= EY.bw * pers.bwJ; bhei *= EY.bh * pers.bhJ; brz += EY.brz + pers.brzJ; byo = EY.by + pers.byJ; }
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(bw === 6 ? fxBrowArc(bwid * 1.25, .05) : new THREE.BoxGeometry(bwid, bhei, .03), bw === 6 ? mat('#14100e') : bm); m.rotation.order = 'YXZ'; root.add(m);
    f.brows.push({ m, s, x0: Math.abs(.17 * vis.eyeSp), y0: .085 + (vis.eyeH - 1.1) * .06 + (bw === 5 ? .035 : 0) + byo, rz0: s * brz * (bw === 4 ? 1 : 1), R });
  }
  /* 嘴 */
  const cv = fxCv(128, 64), tex = fxCT(cv), mm = fxPO(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), 7), mouth = new THREE.Mesh(fxMouthGeom(R), mm); mouth.renderOrder = 6; root.add(mouth);
  f.mouth = { cv, g: cv.getContext('2d'), tex };
  /* 符號：青筋、汗、淚 */
  const sp = (mt, sz) => { const s = new THREE.Sprite(mt); s.scale.set(sz, sz, 1); s.visible = false; root.add(s); return s; };
  f.vein = sp(FX.mat.sprVein, .26); f.sweat = sp(FX.mat.sprSweat, .12); f.tears = [sp(FX.mat.sprTear, .09), sp(FX.mat.sprTear, .09)];
  fxApply(f, 0, true); fxPush(rig);
}
function fxPush(rig) { if (typeof WeakRef === 'undefined') return; FACE.list.push(new WeakRef(rig)); if (FACE.list.length > 400) FACE.list = FACE.list.filter(w => w.deref()); }

/* =========================================================
   G. 每幀：決定表情、平滑過渡、眨眼、視線，再套到零件上
   ========================================================= */
function fxRnd(f) { f.rs = (Math.imul(f.rs, 1664525) + 1013904223) >>> 0; return f.rs / 4294967296; }
const _fxV = new THREE.Vector3();
function fxGazeTarget(r, f, mode) {      // 把世界座標的目標換算成頭部座標的視線方向（-1~1）
  let tw = null;
  if (mode === 'cam' && typeof CAMC !== 'undefined') tw = CAMC.pos;
  else if (mode === 'ball' || mode === 'pit') {
    if (mode === 'pit' && typeof E !== 'undefined' && E.pit && E.pit.rig && E.pit.rig !== r) tw = E.pit.rig.root.position;
    else if (typeof ballMesh !== 'undefined' && ballMesh.visible) tw = ballMesh.position;
  }
  if (!tw) return false; _fxV.copy(tw); if (mode !== 'cam' && tw.y < 1) _fxV.y += 1.3; r.head.worldToLocal(_fxV); if (_fxV.z < .08) return false;
  f.tgx = clamp(Math.atan2(_fxV.x, _fxV.z) / .75, -1, 1); f.tgy = clamp(Math.atan2(_fxV.y, Math.hypot(_fxV.x, _fxV.z)) / .55, -1, 1); return true;
}
function fxSetLod(f, on) { f.near = on; }
function faceUpdate(r, dt) {
  const f = r.fx; if (!FACE.on || !f || window.__ff || !f.root.visible) return; if (dt > .1) dt = .1; f.t += dt;
  if (typeof CAMC !== 'undefined' && CAMC.pos) { const d = CAMC.pos.distanceTo(r.root.position); if (f.near && d > FACE.far) fxSetLod(f, false); else if (!f.near && d < FACE.near) fxSetLod(f, true); }
  if (!f.near) { f.acc += dt; if (f.acc < .1) return; dt = f.acc; f.acc = 0; }
  /* 1) 目前該是什麼表情 */
  const a = r.anim; let key = 'idle', u = 0;
  if (f.em && f.em.t > 0) { f.em.t -= dt; key = f.em.name; if (f.em.t <= 0) f.em = null; }
  else if (a) { u = a.dur > 0 && a.dur < 1e8 ? clamp(a.t / a.dur, 0, 1) : 0; key = fxAnimKey(a, u, r); }
  else if (r.run > .05) key = 'run';
  else if (typeof E !== 'undefined' && E.bat && E.bat.rig === r) key = 'focus';
  else if (r.ready) key = 'alert';
  const pre = FACE.table[key] || FACE.table.idle, B = f.base, T = f.T, P = f.P, kk = 1 - Math.exp(-dt * (pre.spd || 9));
  for (const k of FX_KEYS) { const v = pre[k]; T[k] = v !== undefined ? v : (B[k] !== undefined ? B[k] : 0); }
  if (key === 'idle' || key === 'focus' || key === 'alert' || key === 'thinking') { T.bY += Math.sin(f.t * .7 + f.ph) * .05; T.mC += Math.sin(f.t * .43 + f.ph * 2) * .04; }      // 平常也會有一點點細微的表情起伏
  for (const k of FX_KEYS) P[k] += (T[k] - P[k]) * kk;
  /* 2) 眨眼（自己的亂數；專注時眨得少；已經閉眼的表情不眨） */
  f.bt -= dt;
  if (!f.bs && f.bt <= 0) { f.bs = 1; f.bp = 0; }
  if (f.bs) { f.bp += dt / .17; f.blink = f.bp < .42 ? f.bp / .42 : 1 - (f.bp - .42) / .58; if (f.bp >= 1) { f.bs = 0; f.blink = 0; f.bt = (fxRnd(f) < .16 ? .14 : (2.2 + fxRnd(f) * 3.6) * (f.pers ? f.pers.bt : 1)) / (pre.br || 1); } else f.blink = clamp(f.blink, 0, 1); }
  /* 3) 視線：球飛行時盯著球；打者看投手；難過往下看；慶祝看鏡頭；其餘小幅度亂飄 */
  const mode = pre.gz || (typeof E !== 'undefined' && E.bat && E.bat.rig === r ? 'pit' : 'ball');
  f.wt -= dt; if (f.wt <= 0) { const pw = f.pers || { wander: 1, amp: 1 }; f.wt = (1.2 + fxRnd(f) * 2.2) / pw.wander; f.wx = (fxRnd(f) - .5) * .4 * pw.amp; f.wy = (fxRnd(f) - .5) * .25 * pw.amp; }
  if (mode === 'down') { f.tgx = f.wx * .3; f.tgy = -.85; } else if (mode === 'up') { f.tgx = f.wx * .3; f.tgy = .8; }
  else if (mode === 'fwd') { f.tgx = f.wx; f.tgy = f.wy; }
  else { f.gt -= dt; if (f.gt <= 0) { f.gt = .07; if (!fxGazeTarget(r, f, mode)) { f.tgx = f.wx; f.tgy = f.wy; } } }
  const gk = 1 - Math.exp(-dt * 16); f.gx += (f.tgx - f.gx) * gk; f.gy += (f.tgy - f.gy) * gk;
  fxApply(f, dt, false);
}
function fxApply(f, dt, first) {
  const P = f.P, near = f.near, bl = f.blink, R = f.brows.length ? f.brows[0].R : .52;
  /* 眼睛 */
  for (const E of f.eyes) {
    if (E.arc) { const on = P.lu > .72 && P.ew < .2; E.arc.visible = on; E.g.visible = !on; if (on) continue; }
    const cu = clamp(Math.max(P.lu, near ? bl : 0) * (1 - P.ew * .8), 0, 1), cl = clamp(P.ll * .55, 0, .6) * (1 - P.ew);
    E.g.scale.set(1 + P.ew * .1, (1 + P.ew * .3) * (near ? 1 : 1 - bl * .85), 1);
    if (near) {
      if (cu > .03) { E.lu.visible = true; E.lu.scale.set(E.A, E.Yt * cu, 1); E.lu.position.y = E.Yt * (1 - cu); } else E.lu.visible = false;
      if (cl > .03) { E.ll.visible = true; E.ll.scale.set(E.A, E.Yt * cl, 1); E.ll.position.y = -E.Yt * (1 - cl); } else E.ll.visible = false;
    } else E.lu.visible = E.ll.visible = false;
    E.pupil.visible = E.shine.visible = near;
    const pg = f.pers || { gx: 0, gy: 0 }, gx = clamp(f.gx + pg.gx, -1, 1) * E.mx, gy = clamp(f.gy + pg.gy, -1, 1) * E.my, ps = E.pr * (1 + P.pu * .35);
    E.iris.position.set(gx, gy, .003); E.pupil.position.set(gx, gy, .006); E.pupil.scale.set(E.ix * ps, E.iy * ps, 1); E.shine.position.set(gx * .35 - E.ix * .02, gy * .35 + E.iy * .02, .009);
  }
  /* 眉毛 */
  for (const b of f.brows) {
    const s = b.s, y = b.y0 + P.bY * .034 + (s > 0 ? P.bK * .03 : -P.bK * .012), x = s * Math.max(.05, b.x0 - P.bA * .014), z = fxSurfZ(b.R, x, y, .013);
    b.m.position.set(x, y, z); b.m.rotation.set(-Math.asin(clamp(y / b.R, -.9, .9)) * .9, Math.atan2(x, z + FX_Z), b.rz0 + s * P.bA * .5);
    b.m.scale.set(1 + Math.abs(P.bA) * .1, 1 + Math.max(0, P.bA) * .3, 1);
  }
  /* 臉紅 */
  for (const c of f.cheeks) { c.m.material.opacity = clamp(c.op + P.bl * .4, 0, .95); c.m.material.color.setRGB(1, .6 - P.bl * .18, .6 - P.bl * .22); }
  /* 嘴（量化後有變才重畫） */
  const tk = P.talk > .01 ? Math.sin(f.t * 16 + f.ph) * P.talk : 0, q = v => Math.round(v * 24) / 24;
  const m = { mC: q(P.mC), mW: q(P.mW), mO: q(clamp(P.mO + tk + Math.abs(tk) * .4, 0, 1)), mR: q(P.mR), mT: q(P.mT), mG: q(P.mG), mS: q(P.mS) };
  const mk = m.mC + ',' + m.mW + ',' + m.mO + ',' + m.mR + ',' + m.mT + ',' + m.mG + ',' + m.mS;
  if (mk !== f.mkey) { f.mkey = mk; fxDrawMouth(f.mouth.g, m); f.mouth.tex.needsUpdate = true; }
  /* 符號 */
  const t = f.t + f.ph, hv = P.vn > .1, hsw = P.sw > .15, htr = P.tr > .15;
  f.vein.visible = hv; if (hv) { const z = P.vn * (1 + .14 * Math.sin(t * 14)); f.vein.scale.set(.26 * z, .26 * z, 1); f.vein.position.set(.46, .44, .26 - FX_Z); }
  f.sweat.visible = hsw; if (hsw) { const st = (t * .9) % 1, z = Math.min(1, P.sw * 1.2) * Math.sin(Math.PI * st) ** .5; f.sweat.scale.set(.17 * z, .17 * z, 1); f.sweat.position.set(.4 + .03 * st, .2 - .42 * st, .3 - FX_Z); }
  for (let i = 0; i < 2; i++) { const sp = f.tears[i]; sp.visible = htr; if (htr) { const st = (t * .8 + i * .5) % 1, z = Math.min(1, P.tr * 1.2) * Math.sin(Math.PI * st) ** .5, sg = i ? 1 : -1; sp.scale.set(.09 * z, .1 * z, 1); sp.position.set(sg * (.27 + .02 * st), -.1 - .28 * st, .4 - FX_Z); } }
}

/* =========================================================
   H. 對外介面＋掛上 03 的函式
   ========================================================= */
FACE.emote = function (rig, name, dur, instant) { const f = rig && rig.fx; if (!f || !FACE.table[name]) return false; f.em = { name, t: dur > 0 ? dur : 1.5 }; if (instant) { const pre = FACE.table[name]; for (const k of FX_KEYS) f.P[k] = pre[k] !== undefined ? pre[k] : (f.base[k] || 0); fxApply(f, 0, true); } return true; };
FACE.clear = function (rig) { if (rig && rig.fx) rig.fx.em = null; };
FACE.all = function (name, dur) { let n = 0; for (const w of FACE.list) { const r = w.deref && w.deref(); if (r && FACE.emote(r, name, dur || 2)) n++; } return n; };      // 測試用：FACE.all('angry', 3)

const _fxMakeChibi = makeChibi;
makeChibi = function (o) { const rig = _fxMakeChibi.apply(this, arguments); try { if (FACE.on && rig && rig.head) faceBuild(rig, o); } catch (e) { console.error('[face]', e); } return rig; };
const _fxRigStep = rigStep;
rigStep = function (r, dt) { _fxRigStep(r, dt); if (r.fx) { try { faceUpdate(r, dt); } catch (e) { if (!FACE._err) { FACE._err = 1; console.error('[face]', e); } } } };
;

/* >>>>>>>>>> FILE: 13t2-custom-look.js >>>>>>>>>> */
/* ===== 13t2-custom-look.js ｜ 生涯角色外觀擴充：50 種髮型（每種輪廓明顯不同）、娃娃款五官（鼻線／鼻水／腮紅款式）、浴衣造型、遮陽帽 =====
   只改「外觀」：不動比賽邏輯、能力值、判定、亂數。只對生涯角色（CAREER.vis 輸出的 vis.hx===1）生效；電腦球員、教練、裁判完全不受影響。
   做法：
   ① 包住 03 的 addHairEars：vis.hx 的角色改用本檔的髮型庫（耳朵／眼鏡／髮帶／鬍子／耳環等配件仍由原函式畫，只是把 hair 換成 'bald'，kr 韓系沿用原本的）。
      每種髮型分「低處」（戴帽也看得到：帽簷下的鬢髮、後腦、馬尾、髮髻、穿出帽頂的尖刺…）與「頭頂」（脫帽／遮陽帽才看得到：瀏海、分線、髮量、旋渦）。
   ② 包住 makeChibi（要在 13t 之後載入，才看得到表情層）：建完人物後加上 臉部附加物（鼻型 5～8、鼻水、腮紅款式）、造型服裝（浴衣：布紋貼圖、腰帶、領口、袖子、手臂顏色）、遮陽帽。
   新增角色欄位（13c 的 sanitize 會補預設）：cheek 0～5、snot 0～2、outfit 0～1、pat 0～3、fabCol、fanCol、armCol（''＝膚色／球衣）、collarCol，hatMode 多一個 'visor'；eyeType 到 8、brow 到 6、nose 到 8、mouth 到 8。
   關閉：LOOK.on=false（髮型／附加物／服裝都回到原樣；hair 為新名稱時會變成光頭）。 */
'use strict';
const LOOK = { on: true, tex: {}, ver: 1 };
const LK_PI = Math.PI, LK_TAU = Math.PI * 2;
const LK_OLD = { kr: 1 };      // 沿用 03 原本實作的髮型

/* =========================================================
   A. 髮型庫
   ========================================================= */
function lookHair(head, vis, open) {
  const PI = LK_PI, TAU = LK_TAU, hm = mat(vis.hairCol), tm = mat(vis.tipCol), hd = mat(shadeHex(vis.hairCol, .78)), hl = mat(shadeHex(vis.hairCol, 1.2)), Y = new THREE.Vector3(0, 1, 0);
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m || hm); if (x != null) o.position.set(x, y, z); head.add(o); return o; };
  const sph = (r, x, y, z, sx, sy, sz, m) => { const o = add(new THREE.SphereGeometry(r, 10, 8), m, x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); return o; };
  const bx = (w, h, d, x, y, z, rx, ry, rz, m) => { const o = add(new THREE.BoxGeometry(w, h, d), m, x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); return o; };
  const cyl = (rt, rb, len, x, y, z, rx, ry, rz, m) => { const o = add(new THREE.CylinderGeometry(rt, rb, len, 8), m, x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); return o; };
  const cone = (rad, len, px, py, pz, dx, dy, dz, m) => { const d = new THREE.Vector3(dx, dy, dz).normalize(), o = add(new THREE.ConeGeometry(rad, len, 7), m); o.position.set(px, py, pz).addScaledVector(d, len / 2); o.quaternion.setFromUnitVectors(Y, d); return o; };
  const capp = (r, t0, tl, p0, pl, sy, m) => { const o = add(new THREE.SphereGeometry(r, 20, 12, p0, pl, PI * t0, PI * tl), m); if (sy) o.scale.y = sy; return o; };
  const nape = (len, r, p0, pl) => capp(r || .536, .5, len, p0 == null ? PI * .78 : p0, pl == null ? PI * 1.44 : pl);      // 帽簷下的一圈（兩側＋後腦）
  const LINE = { slick: .27, pomp: .26, undercut: .3, fade: .3, quiff: .3, combover: .3, sidepart: .33, texcrop: .34, buzz: .38, long: .39, kr: .4, short: .44, bowl: .47, hime: .46, airbang: .44, bob: .45, jellyfish: .45, layered: .42, mid: .36, curtain: .34, sweep: .42 }, GAPR = { slick: .75, pomp: .8, undercut: .7, fade: .7, quiff: .75, combover: .7, sidepart: .6, bowl: .3, hime: .35, bob: .35, airbang: .45 };
  const scalp = (r, th, gap, sy, m) => { const o = capp(r, 0, LINE[vis.hair] || th, PI / 2 + (GAPR[vis.hair] || gap), TAU - 2 * (GAPR[vis.hair] || gap), sy, m); const st = vis.hair; if (st === 'slick' || st === 'pomp' || st === 'undercut') cone(.07, .14, 0, .3, .5, 0, -1, .15, hd); if (st === 'curtain' || st === 'mid' || st === 'layered') bx(.025, .03, .5, 0, .56, .02, 0, 0, 0, hd); if (st === 'sidepart' || st === 'quiff') bx(.025, .03, .5, -.14, .555, .02, 0, 0, 0, hd); if (st === 'bowl' || st === 'hime' || st === 'bob') bx(.74, .02, .06, 0, .15, .52, 0, 0, 0, hd); return o; };                                  // 頭頂（前額留出髮際線；gap＝前額缺口半角）
  const full = (r, th, sy) => capp(r, 0, th, 0, TAU, sy);
  const bangs = (n, spread, y, len, tilt, w, m) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * spread; bx(w, len, .06, Math.sin(a) * .5, y - len / 2 + .04, Math.cos(a) * .5, -tilt, a, 0, m); } };
  const sideLocks = (len, w, y, z) => { for (const s of [-1, 1]) bx(w || .1, len, .2, s * .5, (y == null ? -.08 : y) - len / 2, z == null ? .02 : z); };
  const chain = (n, x, y, z, dx, dy, dz, r0, r1, m) => { for (let i = 0; i < n; i++) { const t = i / Math.max(1, n - 1); sph(r0 + (r1 - r0) * t, x + dx * i, y + dy * i, z + dz * i, 1, 1.12, 1, m); } };
  const ring = (r, x, y, z, rx, ry, rz, m) => { const o = add(new THREE.TorusGeometry(r, .026, 6, 14), m || tm, x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); return o; };
  const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const dome = (n, r, t0, t1, rad, k, sy) => { for (let i = 0; i < n; i++) { const th = PI * (t0 + (t1 - t0) * rnd(i, k)), ph = TAU * rnd(i, k + 5); sph(rad * (.85 + .3 * rnd(i, k + 9)), Math.sin(th) * Math.cos(ph) * r, Math.cos(th) * r * (sy || 1), Math.sin(th) * Math.sin(ph) * r); } };
  const H = {};
  H.bald = () => { };
  H.buzz = () => { nape(.07, .53, PI * .85, PI * 1.3); if (open) scalp(.536, .43, .55); };
  H.short = () => { nape(.12, .535, PI * .8, PI * 1.4); if (open) { scalp(.552, .4, .5); bangs(7, 1.5, .19, .12, .25, .12); } };
  H.undercut = () => { nape(.06, .53, PI * .82, PI * 1.36); sph(.1, 0, .16, -.5, 1.8, 1, .6); if (open) { scalp(.535, .46, .55); bx(.5, .2, .62, 0, .45, .02, .08); bx(.44, .14, .14, 0, .5, .38, -.55); } };
  H.flip = () => { nape(.12, .535, PI * .8, PI * 1.4); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 3.0; sph(.085, Math.sin(a) * .55, -.02 - (i % 2) * .05, -Math.cos(a) * .55, 1, 1.3, 1.7); } if (open) { scalp(.552, .4, .5); for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 1.5; bx(.1, .16, .08, Math.sin(a) * .5, .22, Math.cos(a) * .5, .8, a, 0); } } };
  H.mid = () => { nape(.2, .54, PI * .75, PI * 1.5); sideLocks(.34, .1); if (open) { scalp(.552, .4, .5); for (const s of [-1, 1]) bx(.3, .26, .07, s * .15, .26, .45, -.45, 0, s * -.5); } };
  H.curtain = () => { nape(.15, .536, PI * .78, PI * 1.44); sideLocks(.26, .1); if (open) { scalp(.545, .38, .62); for (const s of [-1, 1]) { bx(.3, .3, .07, s * .17, .27, .45, -.5, 0, s * -.55); bx(.2, .26, .07, s * .36, .12, .36, -.4, s * .6, s * -.4); } } };
  H.wavy = () => { nape(.18, .538, PI * .75, PI * 1.5); for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) { const a = (i / 7 - .5) * 3.2; sph(.095, Math.sin(a) * (.53 + r * .03), -.06 - r * .13, -Math.cos(a) * (.53 + r * .03)); } if (open) { scalp(.552, .4, .5); for (let i = 0; i < 5; i++) { const a = (i / 4 - .5) * 1.7; sph(.1, Math.sin(a) * .5, .2 + (i % 2) * .03, Math.cos(a) * .5, 1, 1.3, 1); } } };
  H.curly = () => { nape(.1, .53, PI * .8, PI * 1.4); for (let i = 0; i < 14; i++) { const ph = PI * (.85 + 1.3 * i / 13), th = PI * (.53 + (i % 2) * .08); sph(.1, -.54 * Math.cos(ph) * Math.sin(th), .54 * Math.cos(th), .54 * Math.sin(ph) * Math.sin(th)); } if (open) dome(22, .52, .05, .42, .12, 3); };
  H.long = () => { nape(.24, .54, PI * .75, PI * 1.5); bx(.7, .9, .14, 0, -.5, -.4, .1); sideLocks(.8, .11, -.06, .0); if (open) { scalp(.552, .4, .5); bangs(6, 1.5, .2, .16, .3, .14); } };
  H.bob = () => { nape(.2, .54, PI * .75, PI * 1.5); bx(.74, .36, .15, 0, -.18, -.43); for (const s of [-1, 1]) bx(.1, .38, .36, s * .5, -.12, -.06); if (open) { scalp(.56, .42, .5); bx(.66, .14, .06, 0, .13, .5, -.15); } };
  H.mullet = () => { nape(.16, .538, PI * .78, PI * 1.44); bx(.62, .66, .16, 0, -.42, -.42, .12); for (const s of [-1, 1]) bx(.1, .3, .22, s * .47, -.18, -.1); if (open) { scalp(.552, .38, .5); for (let i = 0; i < 6; i++) { const a = (i / 5 - .5) * 1.5; cone(.06, .2, Math.sin(a) * .46, .26, Math.cos(a) * .46, Math.sin(a) * .4, .8, Math.cos(a) * .4); } } };
  H.pony = () => { nape(.12, .535, PI * .8, PI * 1.4); sph(.1, 0, .02, -.57, 1, 1, 1, tm); cyl(.09, .03, .5, 0, -.26, -.66, -.1); cyl(.03, .09, .3, 0, -.62, -.7, -.1, 0, 0, hm); if (open) { scalp(.552, .4, .5); bangs(5, 1.1, .2, .1, .2, .13); } };
  H.lowpony = () => { nape(.14, .536, PI * .78, PI * 1.44); sph(.085, 0, -.12, -.56, 1, 1, 1, tm); cyl(.1, .045, .5, 0, -.42, -.6, -.05); cyl(.045, .02, .24, 0, -.78, -.6, 0, 0, 0); if (open) { scalp(.552, .4, .5); bangs(5, 1.2, .2, .1, .2, .13); } };
  H.bun = () => { nape(.12, .535, PI * .8, PI * 1.4); sph(.2, 0, .24, -.5); ring(.18, 0, .24, -.5, 0, PI / 2, 0); if (open) { scalp(.552, .4, .5); bangs(5, 1.1, .2, .1, .2, .13); } };
  H.topknot = () => { nape(.1, .535, PI * .8, PI * 1.4); sph(.2, 0, .66, -.04); ring(.14, 0, .53, -.04, PI / 2, 0, 0); if (open) scalp(.552, .4, .5); };
  H.braid = () => { nape(.12, .535, PI * .8, PI * 1.4); for (const x of [-.2, .2]) { chain(6, x, -.1, -.5, 0, -.16, -.03, .105, .068); sph(.062, x, -.1 - 6 * .16, -.5 - 6 * .03, 1, 1, 1, tm); } if (open) { scalp(.552, .4, .5); bx(.03, .06, .8, 0, .55, -.02, 0, 0, 0, tm); } };
  H.twinbraid = () => { nape(.12, .535, PI * .8, PI * 1.4); for (const s of [-1, 1]) { chain(7, s * .46, -.06, .0, s * .02, -.15, .04, .105, .066); sph(.06, s * .46 + s * .14, -.06 - 7 * .15, .24, 1, 1, 1, tm); } if (open) { scalp(.552, .4, .5); bangs(6, 1.3, .2, .12, .25, .12); } };
  H.cornrow = () => { nape(.1, .535, PI * .8, PI * 1.4); for (let i = 0; i < 5; i++) { const x = (i - 2) * .15; bx(.05, .46, .05, x, -.02, -.5 + Math.abs(i - 2) * .03); sph(.04, x, -.27, -.5 + Math.abs(i - 2) * .03, 1, 1, 1, tm); } if (open) { scalp(.536, .43, .5); for (let i = 0; i < 5; i++) { const x = (i - 2) * .14, rz = Math.sqrt(Math.max(.01, .34 - x * x)); for (let j = 0; j < 7; j++) { const t = j / 6, th = PI * (.07 + .34 * t) * 1; const y = Math.cos(th) * .565 * .99, zz = Math.sin(th) * .55 * (1 - Math.abs(x) * .6); sph(.032, x, y, zz * 1, 1, 1, 1); sph(.032, x, y, -zz * 1); } } } };
  H.twist = () => { nape(.1, .535, PI * .8, PI * 1.4); for (let i = 0; i < 18; i++) { const a = (i % 9 / 8 - .5) * 3.2, row = i < 9 ? 0 : 1; sph(.075, Math.sin(a) * (.52 + row * .04), -.02 - row * .14, -Math.cos(a) * (.52 + row * .04), 1, 1.9, 1); } if (open) { scalp(.536, .43, .55); for (let i = 0; i < 16; i++) { const th = PI * (.06 + .34 * rnd(i, 2)), ph = TAU * rnd(i, 7); cone(.055, .26, Math.sin(th) * Math.cos(ph) * .5, Math.cos(th) * .5, Math.sin(th) * Math.sin(ph) * .5, Math.sin(th) * Math.cos(ph) * .8, 1, Math.sin(th) * Math.sin(ph) * .8); } } };
  H.dreads = () => { nape(.15, .54, PI * .78, PI * 1.44); const n = 11; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.4, L = .72 * (.78 + ((i * 37) % 5) * .1), g = new THREE.Group(); g.position.set(Math.sin(a) * .5, -.06, -Math.cos(a) * .5); g.rotation.set(.12, 0, Math.sin(a) * .22); const up = new THREE.Mesh(new THREE.CylinderGeometry(.05, .042, L * .68, 6), hm); up.position.y = -L * .34; g.add(up); const dn = new THREE.Mesh(new THREE.CylinderGeometry(.042, .03, L * .34, 6), tm); dn.position.y = -L * .68 - L * .15; g.add(dn); head.add(g); } if (open) { scalp(.545, .4, .5); for (let i = 0; i < 9; i++) { const ph = PI * (.1 + i * .22), th = PI * .3; cyl(.045, .036, .5, Math.cos(ph) * .52, .3, -Math.sin(ph) * .5 + .02, Math.sin(ph) * -.55, 0, Math.cos(ph) * .55); } } };
  H.afro = () => { nape(.1, .53, PI * .8, PI * 1.4); for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const a = (i / 11 - .5) * 4.4 + (r % 2) * .2, y = [-.14, .04, .22][r]; sph(.22 + (i % 2) * .03, Math.sin(a) * (.52 + r * .06), y, -Math.cos(a) * (.52 + r * .06)); } for (let i = 0; i < 9; i++) { const a = i * 2.4; sph(.22, Math.sin(a) * .3, .56 + (i % 3) * .06, Math.cos(a) * .3 - .06); } };
  H.puffs = () => { nape(.12, .535, PI * .8, PI * 1.4); for (const s of [-1, 1]) { sph(.27, s * .4, .5, -.04); ring(.2, s * .4, .27, -.04, PI / 2, 0, 0); } if (open) scalp(.552, .4, .5); };
  H.spiky = () => { nape(.1, .535, PI * .8, PI * 1.4); for (let i = 0; i < 17; i++) { const a = i * 2.4, th = i === 0 ? .05 : i < 9 ? .5 : .95, d = new THREE.Vector3(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)); if (!open && th > .6 && d.y < .6) continue; cone(.085, .36, d.x * .46, d.y * .46, d.z * .46, d.x, d.y, d.z); } if (open) scalp(.545, .4, .5); };
  H.saiyan = () => { nape(.1, .535, PI * .8, PI * 1.4); const L = [[0, .3, .1, .64], [-.3, .35, .04, .56], [.3, .35, .04, .56], [-.5, .1, .22, .5], [.5, .1, .22, .5], [-.12, .3, -.3, .5], [.12, .3, -.3, .5], [0, .2, .5, .4]]; for (const [dx, dy, dz, len] of L) { const d = new THREE.Vector3(dx, 1, dz); cone(.15, len, d.x * .2, .45, d.z * .2, dx, 1.2, dz); } if (open) scalp(.545, .4, .5); };
  H.slick = () => { nape(.1, .535, PI * .8, PI * 1.4); if (open) { scalp(.562, .42, .5, 1.05); sph(.2, 0, .5, .16, 1.6, .6, 1.5); bx(.5, .06, .1, 0, .3, .46, -.35); } else bx(.5, .06, .3, 0, .06, -.4); };
  H.pomp = () => { nape(.08, .53, PI * .85, PI * 1.3); sph(.24, 0, .56, .24, 1.7, 1, 1.6); sph(.16, 0, .64, .0, 1.5, 1, 2.2); if (open) scalp(.545, .4, .5); };
  H.sidepart = () => { nape(.12, .535, PI * .8, PI * 1.4); if (open) { scalp(.552, .4, .5); bx(.36, .12, .12, -.12, .47, .36, -.7, 0, .35); bx(.26, .08, .1, .22, .5, .28, -.55, 0, -.2); bx(.02, .05, .8, .06, .56, .0, 0, 0, 0, tm); } else bx(.3, .1, .2, -.2, .2, .45, -.6, 0, .3); };
  H.sweep = () => { nape(.2, .54, PI * .75, PI * 1.5); bx(.1, .5, .22, .5, -.28, .02); if (open) { scalp(.552, .4, .5); bx(.62, .36, .07, .12, .2, .5, -.2, 0, .55); bx(.3, .3, .06, .38, .02, .45, -.2, 0, .8); } else bx(.5, .3, .07, .18, .12, .5, -.25, 0, .6); };
  H.bowl = () => { nape(.2, .54, PI * .75, PI * 1.5); if (open) { full(.575, .46); bx(.72, .15, .08, 0, .1, .53, .08); } else bx(.62, .13, .08, 0, .12, .54, .08); };
  H.mushroom = () => { nape(.2, .6, PI * .62, PI * 1.76); for (const s of [-1, 1]) bx(.12, .3, .45, s * .56, -.05, .0); if (open) { capp(.64, 0, .5, 0, TAU, .85); sph(.3, 0, .6, 0, 1.6, .6, 1.6); } else bx(.8, .1, .1, 0, .14, .52, .1); };
  H.hime = () => { nape(.24, .54, PI * .75, PI * 1.5); bx(.74, 1.0, .14, 0, -.55, -.4, .1); sideLocks(.85, .12, -.06, .02); for (const s of [-1, 1]) bx(.07, .46, .06, s * .38, -.05, .46, 0, 0, s * .05); if (open) { scalp(.552, .4, .5); bx(.66, .16, .07, 0, .13, .5, -.1); } };
  H.fade = () => { nape(.09, .532, PI * .82, PI * 1.36); nape(.045, .545, PI * .85, PI * 1.3); if (open) { scalp(.535, .43, .55); bx(.44, .12, .5, 0, .52, -.02); } };
  H.wolf = () => { nape(.2, .54, PI * .75, PI * 1.5); bx(.58, .5, .14, 0, -.3, -.42, .18); bx(.4, .46, .12, 0, -.5, -.46, .25); for (const s of [-1, 1]) sph(.1, s * .47, -.06, -.1, 1, 1.5, 1); if (open) { scalp(.552, .4, .5); for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 1.7; bx(.1, .22, .06, Math.sin(a) * .5, .12, Math.cos(a) * .5, -.4, a, (i - 3) * .06); } } };
  H.shaggy = () => { nape(.14, .536, PI * .78, PI * 1.44); for (let i = 0; i < 7; i++) { const a = (i / 6) * TAU; cone(.06, .22, Math.sin(a) * .5, -.1 - (i % 2) * .08, -Math.cos(a) * .5, Math.sin(a), -.3, -Math.cos(a)); } if (open) { scalp(.54, .4, .5); for (let i = 0; i < 11; i++) { const a = i * 2.4, th = (.15 + (i % 4) * .09) * PI; sph(.1 + (i % 3) * .015, Math.sin(th) * Math.cos(a) * .52, Math.cos(th) * .52, Math.sin(th) * Math.sin(a) * .52); } } };
  H.flattop = () => { nape(.07, .53, PI * .82, PI * 1.36); bx(.66, .16, .66, 0, .6, 0); if (open) scalp(.53, .43, .5); };
  H.perm = () => { nape(.14, .536, PI * .78, PI * 1.44); dome(14, .62, .52, .6, .115, 21, .9); dome(34, .56, .02, .45, .12, 4); };
  H.balding = () => { nape(.2, .54, PI * .75, PI * 1.5); capp(.55, .3, .2, PI * .62, PI * 1.76); if (open) { bx(.03, .04, .5, -.12, .54, -.02, 0, 0, 0); bx(.03, .04, .46, 0, .55, -.02); bx(.03, .04, .42, .12, .54, -.02); } };
  H.combover = () => { nape(.12, .535, PI * .8, PI * 1.4); if (open) { scalp(.53, .4, .6); for (let i = 0; i < 7; i++) { const z = -.28 + i * .09; bx(.62 - Math.abs(i - 3) * .04, .035, .05, -.04, Math.sqrt(Math.max(.01, .3 - z * z)) * .98 + .02, z, 0, 0, .3); } } };
  H.cone = () => { nape(.1, .535, PI * .8, PI * 1.4); cone(.5, .88, 0, .22, 0, 0, 1, 0); const o = add(new THREE.SphereGeometry(.5, 14, 8, 0, TAU, 0, PI * .12), hm); o.position.y = .12; };
  H.sucone = () => {      // 小使錐頭（絨毛娃娃款）：頭頂一座由下往上疊起的柔軟髮捲，頂端圓潤；右側有兩顆洋紅色圓點（髮尾色）
    const pm = (typeof suPlushTex === 'function') ? new THREE.MeshLambertMaterial({ color: vis.hairCol, map: suPlushTex() }) : hm;
    const dv = vis.doll | 0, D = (dv > 0 && typeof suH === 'function' && typeof suHugGeo === 'function') ? suH(dv) : null;
    if (D) {      // 小使臉：髮罩與髮捲都照這顆頭的形狀算，貼住頭頂與後腦；耳朵附近不放頭髮，耳朵才看得到
      const T = vis.outfit === 2 ? D.hairS : D.hairT;
      add(suHugGeo(dv, 1.045, 0, suHugTheta(dv, 1.045, D.rim), 0, TAU), pm);      // 頭頂髮罩（前緣＝髮際線，在眉毛上方）
      // 後腦不放頭髮：後腦與兩側維持臉的膚色（光溜溜），只有頭頂髮罩＋髮捲（v1.1.35）
      T.forEach(([r, y, k, zk = 1, zo = 0], i) => {
        if (i === T.length - 1) {      // v1.1.70：最頂層不再是小圓球，改成尖尖的軟錐尖（照實體娃娃）；底部稍微埋進下一層，尖端往上收細
          const [pr, py, pk, pzk = 1] = T[i - 1], bR = r * 3.1, h = r * 2.6, pts = [], by = py + pr * pk - .09;      // 底圓放寬、深埋進倒數第二層（接縫看不出來）；曲線 (1-t^1.6)^.8 是由寬到窄的圓滑弧，頂端自然圓頭，沒有「突然變尖」的轉折
          for (let j = 0; j <= 24; j++) { const t = j / 24; pts.push(new THREE.Vector2(Math.max(.003, bR * Math.pow(1 - Math.pow(t, 1.6), .8)), (h + (py + pr * pk - by) - .02) * t)); }
          add(new THREE.LatheGeometry(pts, 28), pm, 0, by, zo); return;
        }
        const o = add(new THREE.SphereGeometry(r, 30, 18), pm, 0, y, zo); o.scale.set(1, k, zk);
      });      // v1.1.69：髮捲只剩 3 層；zk／zo＝前後壓縮與位移（阿使小老弟後腦變薄）
      for (const [i, th, el] of [[1, 1.08, 0], [0, 1.08, 0]]) {      // 洋紅圓點（v1.1.73）：每一層各一顆（最頂層沒有），都貼在該層右側面的正中間、上下錯開不黏在一起
        const [r, y, k, zk = 1, zo = 0] = T[i], d = new THREE.Vector3(Math.sin(th) * Math.cos(el), 0, Math.cos(th) * Math.cos(el)), s = sph(.052, d.x * r * .985, y + Math.sin(el) * r * k * .985, d.z * r * zk * .985 + zo, 1, 1.9, .5, tm);
        s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(d.x, Math.sin(el) * .6, d.z).normalize());
      }
      return;
    }
    nape(.22, .535, PI * .78, PI * 1.44);
    const T = vis.outfit === 2 ? [[.56, .58, .44], [.47, .78, .46], [.37, .96, .5], [.25, 1.1, .56], [.13, 1.2, .85]] : [[.54, .58, .44], [.45, .84, .47], [.34, 1.08, .5], [.22, 1.28, .56], [.09, 1.46, 1]];      // 一般頭（沒有小使臉）沿用原本的髮捲
    { const cp = add(new THREE.SphereGeometry(.58, 24, 12, 0, TAU, 0, PI * .22), pm); cp.position.y = 0; }
    T.forEach(([r, y, k]) => { const o = add(new THREE.SphereGeometry(r, 30, 18), pm, 0, y, 0); o.scale.set(1, k, 1); });
    for (const [i, th, lift] of [[2, 1.0, .01], [0, 1.12, -.01]]) {
      const [r, y, k] = T[i], d = new THREE.Vector3(Math.sin(th), 0, Math.cos(th)), s = sph(.052, d.x * r * .985, y + lift, d.z * r * .985, 1, 1.9, .5, tm); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    }
  };
  H.swirl = () => {      // 螺旋錐頭（軟糖冰淇淋）：一圈圈往上縮小的髮環，髮環上有點點（髮尾色）
    nape(.1, .53, PI * .8, PI * 1.4);
    const rings = [[.585, .2, .62], [.5, .32, .6], [.41, .44, .58], [.31, .55, .56], [.2, .65, .54]];
    rings.forEach(([r, y, k], i) => { const o = sph(r, i % 2 ? .02 : -.02, y, i % 2 ? -.02 : .02, 1, k, 1); });
    cone(.13, .3, .02, .7, 0, .12, 1, .04);
    for (const [a, i, s] of [[.3, 0, .1], [2.5, 1, .09], [4.2, 0, .09], [5.4, 1, .08], [1.4, 2, .08], [3.5, 2, .075], [5.9, 2, .07]]) { const [r, y, k] = rings[i], d = new THREE.Vector3(Math.sin(a), .4, Math.cos(a)).normalize(); sph(s, d.x * r * 1.0, y + d.y * r * k * .62, d.z * r * 1.0, 1, 1, .5, tm).lookAt(d.x * 3, y + 1, d.z * 3); }
  };
  H.ahoge = () => { nape(.12, .535, PI * .8, PI * 1.4); if (open) { scalp(.552, .4, .5); bangs(7, 1.5, .19, .12, .25, .12); } const g = [[0, .54, .1], [.05, .68, .12], [.14, .78, .1], [.26, .83, .06]]; for (let i = 0; i < 3; i++) { const a = new THREE.Vector3(...g[i]), b = new THREE.Vector3(...g[i + 1]), d = b.clone().sub(a), o = add(new THREE.CylinderGeometry(.03 - i * .006, .035 - i * .006, d.length() + .02, 6)); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Y, d.clone().normalize()); } sph(.04, .27, .83, .06); };
  H.sprout = () => {      // 嫩芽：短髮＋頭頂兩片葉子（葉子用髮尾色）
    nape(.12, .535, PI * .8, PI * 1.4); if (open) { scalp(.552, .4, .5); bangs(7, 1.5, .19, .12, .25, .12); }
    const lm = tm; cyl(.025, .03, .14, 0, .6, .04, 0, 0, 0, lm);
    for (const s of [-1, 1]) { const o = sph(.16, s * .13, .75, .04, 1.5, .28, .8, lm); o.rotation.z = s * .55; }
  };
  H.pineapple = () => { nape(.1, .535, PI * .8, PI * 1.4); sph(.15, 0, .6, 0, 1.2, 1, 1.2); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, o = .5 + (i % 2) * .15; cone(.06, .5 + (i % 2) * .15, Math.sin(a) * .1, .62, Math.cos(a) * .1, Math.sin(a) * .85, 1, Math.cos(a) * .85, i % 3 === 0 ? tm : hm); } if (open) scalp(.552, .4, .5); };
  H.monk = () => { nape(.06, .525, PI * .85, PI * 1.3); sph(.1, 0, .58, .3, 1, 1.1, 1); sph(.075, -.12, .55, .32); sph(.075, .12, .55, .32); };
  H.airbang = () => { nape(.14, .536, PI * .78, PI * 1.44); sideLocks(.3, .08); if (open) { scalp(.552, .38, .55); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 1.4; bx(.05, .17, .03, Math.sin(a) * .5, .15, Math.cos(a) * .5 + .02, -.2, a, 0, i % 2 ? hl : hd); } } };
  H.layered = () => { nape(.22, .54, PI * .75, PI * 1.5); bx(.7, .5, .12, 0, -.3, -.42, .15); bx(.5, .4, .1, 0, -.5, -.44, .2, 0, 0, hd); sideLocks(.5, .1); if (open) { scalp(.552, .4, .5); bangs(7, 1.5, .2, .16, .3, .1, hl); } };
  H.jellyfish = () => { nape(.2, .545, PI * .75, PI * 1.5); for (let i = 0; i < 12; i++) { const a = (i / 11 - .5) * 4.2; cyl(.05, .03, .5, Math.sin(a) * .56, -.35, -Math.cos(a) * .56, 0, 0, Math.sin(a) * .25, i % 2 ? hm : hd); } if (open) { capp(.575, 0, .45, 0, TAU, .95); bangs(7, 1.6, .17, .2, .3, .12, hl); } };
  H.sidepony = () => { nape(.12, .535, PI * .8, PI * 1.4); sph(.09, .5, .2, -.1, 1, 1, 1, tm); cyl(.11, .035, .6, .62, -.14, -.12, 0, 0, -.2); if (open) { scalp(.552, .4, .5); bangs(5, 1.1, .2, .12, .25, .12); } };
  H.halfup = () => { nape(.2, .54, PI * .75, PI * 1.5); bx(.7, .8, .12, 0, -.42, -.42, .1); sideLocks(.6, .1); sph(.13, 0, .45, -.36); ring(.11, 0, .4, -.36, PI / 2, 0, 0); if (open) { scalp(.552, .4, .5); bangs(6, 1.4, .2, .14, .25, .12); } };
  H.texcrop = () => { nape(.09, .533, PI * .8, PI * 1.4); if (open) { scalp(.55, .4, .5); for (let i = 0; i < 12; i++) { const a = (i / 11 - .5) * 1.7; cone(.05, .2, Math.sin(a) * .47, .24, Math.cos(a) * .47, Math.sin(a) * .5, .5, Math.cos(a), i % 2 ? hl : hm); } } };
  H.quiff = () => { nape(.08, .53, PI * .85, PI * 1.3); sph(.2, 0, .55, .28, 1.4, .8, 1.5, hl); sph(.14, 0, .62, .1, 1.3, .8, 1.8); if (open) scalp(.545, .36, .55); };
  H.spacebuns = () => { nape(.12, .535, PI * .8, PI * 1.4); for (const s of [-1, 1]) { sph(.15, s * .26, .62, -.1); sph(.1, s * .26, .76, -.1, 1, 1, 1, tm); } if (open) { scalp(.552, .4, .5); bangs(6, 1.3, .2, .1, .2, .12); } };
  H.kr = () => { };
  H.twintail = () => { nape(.12, .535, PI * .8, PI * 1.4); for (const s of [-1, 1]) { sph(.085, s * .44, .16, -.36, 1, 1, 1, tm); cyl(.11, .035, .66, s * .52, -.2, -.4, 0, 0, s * .12); cyl(.035, .06, .25, s * .6, -.6, -.4, 0, 0, s * .12); } if (open) { scalp(.552, .4, .5); bangs(6, 1.3, .2, .12, .25, .12); } };
  H.twinbun = () => { nape(.12, .535, PI * .8, PI * 1.4); for (const s of [-1, 1]) { sph(.2, s * .42, .5, -.1); ring(.17, s * .42, .35, -.1, PI / 2, 0, s * .5); } if (open) { scalp(.552, .4, .5); bangs(6, 1.3, .2, .1, .2, .12); } };
  H.hipony = () => { nape(.12, .535, PI * .8, PI * 1.4); sph(.09, 0, .46, -.4, 1, 1, 1, tm); cyl(.12, .04, .5, 0, .62, -.62, .9, 0, 0); cyl(.04, .1, .42, 0, .3, -.95, .2, 0, 0); if (open) { scalp(.552, .4, .5); bangs(5, 1.1, .2, .1, .2, .13); } };
  (H[vis.hair] || H.short)();
}

/* =========================================================
   B. 包住 addHairEars（hx 角色用新髮型庫）
   ========================================================= */
const _lkAddHair = addHairEars;
addHairEars = function (head, vis, bare) {
  if (!LOOK.on || !vis || !vis.hx) return _lkAddHair.apply(this, arguments);
  const open = !!bare || vis.hatMode === 'visor', keep = LK_OLD[vis.hair] ? vis.hair : 'bald';
  _lkAddHair(head, Object.assign({}, vis, { hair: keep }), bare);      // 耳朵、眼鏡、髮帶、鬍子、耳環、眼下黑膏、墨鏡等仍由原函式畫
  if (!LK_OLD[vis.hair]) { const n0 = head.children.length; try { lookHair(head, vis, open); } catch (e) { console.error('[look hair]', e); } head.userData.hairM = head.children.slice(n0); }
};

/* =========================================================
   C. 臉部附加物：鼻型 5～8、鼻水、腮紅款式
   ========================================================= */
function lkCv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function lkTex(c) { const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }
function lkCheekTex(k) {
  const key = 'ch' + k; if (LOOK.tex[key]) return LOOK.tex[key]; const c = lkCv(128, 128), g = c.getContext('2d'); g.translate(64, 64); g.lineCap = 'round';
  if (k === 1) { const r = g.createRadialGradient(0, 0, 8, 0, 0, 60); r.addColorStop(0, 'rgba(255,110,130,.85)'); r.addColorStop(.7, 'rgba(255,120,140,.55)'); r.addColorStop(1, 'rgba(255,130,150,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 60, 0, TAU2()); g.fill(); }
  else if (k === 2) {      // 交叉網格腮紅（娃娃款）：粉紅圓＋黑色斜格線＋外框
    g.fillStyle = '#e85c86'; g.beginPath(); g.arc(0, 0, 58, 0, TAU2()); g.fill(); g.save(); g.beginPath(); g.arc(0, 0, 56, 0, TAU2()); g.clip(); g.strokeStyle = '#1a1014'; g.lineWidth = 5;
    for (let i = -80; i <= 80; i += 20) { g.beginPath(); g.moveTo(i - 60, -60); g.lineTo(i + 60, 60); g.stroke(); g.beginPath(); g.moveTo(i + 60, -60); g.lineTo(i - 60, 60); g.stroke(); } g.restore(); g.strokeStyle = '#1a1014'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 56, 0, TAU2()); g.stroke();
  }
  else if (k === 3) { g.strokeStyle = '#3a2a2a'; g.lineWidth = 6; for (const a of [-.3, 0, .3]) { g.beginPath(); g.moveTo(-40, a * 90); g.lineTo(40, a * 90 + a * 50); g.stroke(); } }
  else if (k === 4) { g.fillStyle = '#9a5a3a'; for (const [x, y, r] of [[-28, -14, 6], [-6, -26, 5], [18, -16, 6.5], [-20, 8, 5.5], [8, 2, 6], [30, 10, 5], [-2, 24, 5.5], [22, 28, 4.5], [-34, 26, 4.5]]) { g.beginPath(); g.arc(x, y, r, 0, TAU2()); g.fill(); } }
  else { g.fillStyle = '#ff5e8a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -LK_PI / 2 + i * LK_PI / 5, r = i % 2 ? 24 : 54; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.strokeStyle = '#c42a5a'; g.lineWidth = 4; g.stroke(); }
  return LOOK.tex[key] = lkTex(c);
}
function TAU2() { return LK_TAU; }
function lookFace(rig, vis) {
  const head = rig.head, R = .52, PI = LK_PI, surf = (x, y, off) => Math.sqrt(Math.max(.01, R * R - x * x - y * y)) + off, skd = mat(shadeHex(vis.skin, .84)), ink = mat('#14100e');
  const tube = (pts, rad, m) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], surf(p[0], p[1], p[2] == null ? .012 : p[2])))), 18, rad, 5, false), o = new THREE.Mesh(g, m); head.add(o); return o; };
  const nz = vis.nose | 0;
  if (nz === 5) {      // U 形鼻線（娃娃款）：從兩頰往鼻下彎成一條粗黑線，中間有小鼻頭
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 5 - 1; pts.push([t * .21, -.07 - .115 * (1 - t * t)]); } tube(pts, .016, ink);
    const nb = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), skd); nb.scale.set(1.15, .9, .8); nb.position.set(0, -.105, surf(0, -.105, .02)); head.add(nb);
    for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.SphereGeometry(.014, 6, 5), ink); d.position.set(s * .026, -.118, surf(s * .026, -.118, .052)); head.add(d); }
  } else if (nz === 6) {      // 豬鼻
    const sn = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), mat(shadeHex(vis.skin, .93))); sn.scale.set(1.6, 1.1, .6); sn.position.set(0, -.12, surf(0, -.12, .035)); head.add(sn);
    for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.SphereGeometry(.014, 6, 5), ink); d.scale.z = .5; d.position.set(s * .03, -.12, surf(s * .03, -.12, .075)); head.add(d); }
  } else if (nz === 7) { const rn = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), mat('#e0402e')); rn.position.set(0, -.11, surf(0, -.11, .05)); head.add(rn); const hl = new THREE.Mesh(new THREE.SphereGeometry(.017, 6, 5), mat('#ffd0c8')); hl.position.set(-.025, -.085, surf(0, -.11, .118)); head.add(hl); }
  else if (nz === 8) { const hk = new THREE.Mesh(new THREE.ConeGeometry(.05, .2, 6), skd); hk.rotation.x = PI / 2 + .35; hk.position.set(0, -.09, surf(0, -.09, .08)); head.add(hk); }
  const sn = vis.snot | 0;
  if (sn === 1) {      // 鼻水：從左鼻孔垂下一條淡藍色鼻涕，尾端圓圓一顆
    const m = new THREE.MeshLambertMaterial({ color: '#8fe0f2', emissive: '#2a6a80', transparent: true, opacity: .92 });
    tube([[-.04, -.14, .03], [-.046, -.19, .036], [-.05, -.25, .036]], .02, m); const dr = new THREE.Mesh(new THREE.SphereGeometry(.034, 8, 6), m); dr.scale.y = 1.25; dr.position.set(-.05, -.27, surf(-.05, -.27, .04)); head.add(dr);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(.009, 5, 4), mat('#ffffff')); hl.position.set(-.058, -.262, surf(-.05, -.27, .075)); head.add(hl);
  } else if (sn === 2) {      // 鼻涕泡泡
    const m = new THREE.MeshLambertMaterial({ color: '#bff0fa', emissive: '#3a8aa0', transparent: true, opacity: .62 }); const b = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 10), m); b.position.set(-.05, -.16, surf(-.05, -.16, .09)); head.add(b);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(.016, 5, 4), mat('#ffffff')); hl.position.set(-.075, -.13, surf(-.05, -.16, .15)); head.add(hl);
  }
  const ck = vis.cheek | 0;
  if (ck) for (const s of [-1, 1]) {
    const ch = new THREE.Mesh(new THREE.CircleGeometry(ck === 3 ? .12 : .108, 18), new THREE.MeshBasicMaterial({ map: lkCheekTex(ck), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    ch.position.set(s * .3, -.115, .425); ch.lookAt(s * .62, -.115, 1.25); head.add(ch);
  }
}

/* =========================================================
   D. 造型服裝：浴衣（布紋貼圖＋腰帶＋領口＋袖子＋手臂顏色）
   ========================================================= */
function lkFabTex(pat, base, fan, big) {
  const key = 'fab' + pat + base + fan + (big ? 'b' : 's'); if (LOOK.tex[key]) return LOOK.tex[key];
  const W = 512, H = 256, c = lkCv(W, H), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, W, H);
  const light = 'rgba(255,255,255,.3)', dark = 'rgba(0,0,0,.18)';
  if (pat === 0) { const N = 32; g.strokeStyle = light; g.lineWidth = 1.4; for (let y = 0; y < H; y += N) for (let x = 0; x < W; x += N) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + N, y + N); g.moveTo(x + N, y); g.lineTo(x, y + N); g.moveTo(x + N / 2, y); g.lineTo(x + N / 2, y + N); g.moveTo(x, y + N / 2); g.lineTo(x + N, y + N / 2); g.moveTo(x + N / 2, y); g.lineTo(x + N, y + N / 2); g.lineTo(x + N / 2, y + N); g.lineTo(x, y + N / 2); g.closePath(); g.stroke(); } }
  else if (pat === 1) { for (let x = 0; x < W; x += 32) { g.fillStyle = dark; g.fillRect(x, 0, 14, H); g.fillStyle = light; g.fillRect(x + 20, 0, 3, H); } }
  else if (pat === 2) { for (let i = 0; i < 46; i++) { const x = (i * 97) % W, y = (i * 53) % H; g.fillStyle = 'rgba(255,200,220,.85)'; for (let k = 0; k < 5; k++) { const a = k * LK_TAU / 5; g.beginPath(); g.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 5, 3.2, a, 0, LK_TAU); g.fill(); } g.fillStyle = '#e8a030'; g.beginPath(); g.arc(x, y, 2.4, 0, LK_TAU); g.fill(); } }
  else { g.strokeStyle = light; g.lineWidth = 2; for (let y = 0; y < H + 20; y += 16) for (let x = (y / 16 % 2) * 16; x < W + 32; x += 32) for (let r = 6; r <= 16; r += 5) { g.beginPath(); g.arc(x, y, r, LK_PI, 0); g.stroke(); } }
  if (big) {
    const motif = (cx, cy, r, col, flower, handle) => { if (handle) { g.fillStyle = '#f4c82a'; g.fillRect(cx - 5, cy + r - 6, 10, r * .8); } g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, LK_TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.stroke(); g.fillStyle = flower; for (let k = 0; k < 5; k++) { const a = k * LK_TAU / 5, fx = cx + Math.cos(a * 1) * r * .45, fy = cy + Math.sin(a) * r * .45; for (let j = 0; j < 5; j++) { const b = j * LK_TAU / 5; g.beginPath(); g.ellipse(fx + Math.cos(b) * 4.5, fy + Math.sin(b) * 4.5, 3.6, 2.4, b, 0, LK_TAU); g.fill(); } } };
    motif(80, 78, 46, fan, '#ffffff', true); motif(250, 150, 42, '#f2efe6', '#7aa6d8', false); motif(420, 80, 46, fan, '#ffffff', true); motif(160, 215, 36, '#f2efe6', '#7aa6d8', false); motif(350, 222, 38, fan, '#ffffff', false);
  }
  const t = lkTex(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return LOOK.tex[key] = t;
}
function lookOutfit(rig, vis, o) {
  if (!vis.outfit || (vis.outfit | 0) >= 2 || (o && o.pl && o.pl.suit)) return;      // outfit 2（法被外套）由 13t3 處理
  const body = rig.body, jc = rig.torso.material, thigh = rig.legL.children.find(c => c.geometry === GEO.leg || c.geometry === THIGH_GEO), pcM = thigh && thigh.material;
  const fab = new THREE.MeshLambertMaterial({ map: lkFabTex(vis.pat | 0, vis.fabCol, vis.fanCol, true) }), pants = new THREE.MeshLambertMaterial({ map: lkFabTex(vis.pat | 0, vis.fabCol, vis.fanCol, false) });
  if (pants.map) { pants.map = pants.map; }
  const armM = mat(vis.armCol || vis.skin), colM = mat(vis.collarCol), zf = .29 * vis.w * vis.d;
  rig.root.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry, mt = m.material;
    if (g === SLV_GEO) { m.material = armM; return; }
    if (g === SOCK_GEO) { m.material = pants; return; }
    if (g === RING_GEO || g === STRIPE_GEO || g === BUCKLE_GEO || g === NUM_GEO || g === WRIST_GEO) { m.visible = false; return; }
    if (g === COLLAR_GEO) { m.material = colM; return; }
    if (g && g.type === 'BoxGeometry' && g.parameters && Math.abs(g.parameters.width - .035) < .001 && Math.abs(g.parameters.height - .5) < .001) { m.visible = false; return; }      // 前排扣
    if (mt === jc) m.material = (g === FARM_GEO || g === ELB_GEO) ? armM : fab;
    else if (pcM && mt === pcM) m.material = pants;
  });
  const belt = body.children.find(c => c.geometry && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters && Math.abs(c.geometry.parameters.radiusTop - .285) < .001 && Math.abs(c.geometry.parameters.height - .1) < .001);
  if (belt) belt.visible = false;
  const obiM = new THREE.MeshLambertMaterial({ map: lkFabTex(vis.pat | 0, shadeHex(vis.fabCol, .8), vis.fanCol, true) });
  const obi = new THREE.Mesh(new THREE.CylinderGeometry(.305, .3, .26, 16), obiM); obi.position.y = .68; obi.scale.set(vis.w, 1, vis.w * vis.d); body.add(obi);
  const bow = new THREE.Mesh(new THREE.BoxGeometry(.4, .22, .1), obiM); bow.position.set(0, .68, -(zf + .1)); body.add(bow);
  for (const s of [-1, 1]) { const bt = new THREE.Mesh(new THREE.BoxGeometry(.09, .3, .05), obiM); bt.position.set(s * .1, .5, -(zf + .1)); bt.rotation.z = s * .12; body.add(bt); }
  for (const s of [-1, 1]) { const lp = new THREE.Mesh(new THREE.BoxGeometry(.1, .52, .035), colM); lp.position.set(s * .1, 1.0, zf + .016); lp.rotation.z = s * .42; body.add(lp); }
  for (const a of [rig.armL, rig.armR]) { const sl = new THREE.Mesh(new THREE.CylinderGeometry(.15, .185, .3, 10, 1, true), new THREE.MeshLambertMaterial({ map: fab.map, side: THREE.DoubleSide })); sl.position.y = -.16; a.add(sl); }
}

/* =========================================================
   E. 遮陽帽：只留帽簷＋頭帶，髮型全露
   ========================================================= */
function lookVisor(rig, vis, o) {
  if (vis.hatMode !== 'visor' || (o && o.pl && o.pl.suit)) return; const head = rig.head;
  for (const c of head.children) { if (c.geometry === GEO.cap || c.geometry === GEO.helm || c.geometry === LOGO_GEO) c.visible = false; }
  const brim = head.children.find(c => c.geometry === GEO.brim); if (!brim) return;
  const r = new THREE.Mesh(new THREE.TorusGeometry(.535, .04, 6, 26), brim.material); r.rotation.x = LK_PI / 2 + .05; r.position.y = .1; head.add(r);
}



/* ---------- 飾品（vis.acc 1~12）：貓耳／兔耳／耳機／皇冠／蝴蝶結／墨鏡／口罩／頭巾／花／光環／惡魔角／眼罩 ---------- */
function lookAcc(rig, vis) {
  const k = vis.acc | 0; if (!k) return; const head = rig.head, PI = LK_PI, c = mat(vis.accCol || '#e8c040'), dk = mat('#15110e'), M = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); head.add(o); return o; };
  const dbl = col => new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide });
  if (k === 1 || k === 2) for (const s of [-1, 1]) { const o = M(new THREE.ConeGeometry(k === 1 ? .17 : .1, k === 1 ? .3 : .55, 4), c, s * .3, .62, -.05); o.rotation.z = -s * (k === 1 ? .35 : .15); M(new THREE.ConeGeometry(.08, .2, 4), mat('#ff9ab8'), s * .3, .6, .0).rotation.z = o.rotation.z; }
  else if (k === 3) { const b = M(new THREE.TorusGeometry(.56, .035, 6, 20, PI), dk, 0, .02, 0); for (const s of [-1, 1]) M(new THREE.CylinderGeometry(.14, .14, .1, 12), c, s * .56, -.02, 0).rotation.z = PI / 2; }
  else if (k === 4) { M(new THREE.CylinderGeometry(.3, .34, .14, 10, 1, true), dbl(vis.accCol || '#e8c040'), 0, .66, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * LK_TAU; M(new THREE.ConeGeometry(.07, .2, 4), c, Math.sin(a) * .32, .78, Math.cos(a) * .32); } }
  else if (k === 5) { for (const s of [-1, 1]) { const o = M(new THREE.ConeGeometry(.12, .24, 4), c, s * .14, .6, .3); o.rotation.set(.9, 0, s * PI / 2 + s * .2); } M(new THREE.SphereGeometry(.06, 8, 6), c, 0, .6, .3); }
  else if (k === 6) { const m = new THREE.MeshLambertMaterial({ color: '#10141c' }); for (const s of [-1, 1]) M(new THREE.BoxGeometry(.24, .15, .03), m, s * .17, -.02, .53).rotation.y = s * .25; M(new THREE.BoxGeometry(.1, .03, .03), m, 0, 0, .545); }
  else if (k === 7) M(new THREE.SphereGeometry(.54, 14, 8, PI * .25, PI * .5, PI * .58, PI * .2), dbl('#f2f2f6'), 0, 0, 0);
  else if (k === 8) { const o = M(new THREE.TorusGeometry(.53, .06, 6, 24), c, 0, .12, 0); o.rotation.x = PI / 2; M(new THREE.SphereGeometry(.1, 8, 6), c, 0, .1, -.55); M(new THREE.BoxGeometry(.14, .3, .04), c, 0, -.05, -.58); }
  else if (k === 9) { for (let i = 0; i < 5; i++) { const a = i / 5 * LK_TAU; M(new THREE.SphereGeometry(.05, 6, 5), mat('#ff7ab8'), .38 + Math.cos(a) * .06, .42 + Math.sin(a) * .06, .3); } M(new THREE.SphereGeometry(.04, 6, 5), mat('#ffe02a'), .38, .42, .31); }
  else if (k === 10) M(new THREE.TorusGeometry(.26, .03, 6, 20), new THREE.MeshBasicMaterial({ color: '#fff3a0' }), 0, .95, 0).rotation.x = PI / 2;
  else if (k === 11) for (const s of [-1, 1]) M(new THREE.ConeGeometry(.07, .25, 6), mat('#d8402e'), s * .26, .64, .04).rotation.z = -s * .35;
  else if (k === 12) M(new THREE.BoxGeometry(.2, .17, .03), new THREE.MeshLambertMaterial({ color: '#15110e' }), .17, -.02, .52).rotation.y = .2;
}
/* =========================================================
   F. 包住 makeChibi（要在 13t 之後）
   ========================================================= */
const _lkMakeChibi = makeChibi;
makeChibi = function (o) {
  const rig = _lkMakeChibi.apply(this, arguments);
  try { if (LOOK.on && rig && rig.vis && rig.vis.hx) { lookFace(rig, rig.vis); { const n0 = rig.head.children.length; lookAcc(rig, rig.vis); rig._accM = rig.head.children.slice(n0); } lookOutfit(rig, rig.vis, o); lookVisor(rig, rig.vis, o); } } catch (e) { console.error('[look]', e); }
  return rig;
};

/* =========================================================
   G. 電腦／各隊球員的個人特色：依「姓名」固定抽（不用 Math.random，區網對戰兩邊一致；跨場、跨回放都同一張臉）
   包住 03 的 visFor：沒有 hx 的球員（電腦球員、對手、替補）補上 hx＋新髮型／五官／腮紅／鼻水／頭部飾品／瞳色／眼鏡／耳朵大小／膚色微調。
   特殊球員（VIS_SPECIAL）已寫死的欄位不會被蓋掉；教練（aged）與主審不動。關閉：LOOK.npc=false。
   ========================================================= */
LOOK.npc = true;
const LK_NEWH = ['sweep', 'hime', 'lowpony', 'twinbraid', 'ahoge', 'flattop', 'puffs', 'pineapple', 'monk', 'perm', 'sprout', 'airbang', 'layered', 'jellyfish', 'sidepony', 'halfup', 'texcrop', 'quiff', 'spacebuns', 'combover', 'saiyan'];
const LK_SKIN_J = ['#fbe3d0', '#ffd6b0', '#f6c394', '#eebb8c', '#e3ac7c', '#d79e72', '#c98f64'];
const ACC_COLS_LK = ['#e8c040', '#e8e8f0', '#d8402e', '#2f6fe8', '#1fb85a', '#ff7ab8', '#8a44d8', '#15110e'];
/* ---------- v1.5.8：各隊球員「風格套組」──不再每個欄位各自亂抽，而是先決定整體風格（清爽運動員／韓系／街頭潮男／老將／衝浪手…），
   再由該風格決定髮型、髮色、五官、鬍子、配件，並把頭帶／護腕／項鍊配成「本隊隊色」。同名同臉（用名字雜湊，區網對戰兩邊一致）。 ---------- */
LOOK.arch = true;
const LK_PAL = {
  black: ['#15110e', '#1b1612', '#241a14', '#2b2018'], brown: ['#3a2a1c', '#4a3624', '#5a4030', '#6a4a2c'], light: ['#7a5a38', '#8a6a40', '#a07a48', '#b8905a'],
  dyed: ['#7a4a22', '#9a6a2a', '#c9a24a', '#d8b868', '#8a1f1f', '#3a4a7a', '#5a3a6a'], blonde: ['#d8b868', '#e8d08a', '#f2e29a', '#e9e9f0', '#c4c4cc'],
  gray: ['#8a8a90', '#b4b4ba', '#d0d0d4', '#6a6a70'], fun: ['#d8402e', '#27a6d8', '#8a44d8', '#ff7ab8', '#e8a23a', '#3ad8a0', '#2f6fe8', '#1fb85a', '#f2e29a']
};
let _lkTeamMap = null;
function lkTeamOf(key) {
  if (!_lkTeamMap) { _lkTeamMap = new Map(); try { for (const T of TEAMS) { const D = CPBL[T.id]; if (!D) continue; for (const a of [D.bat, D.bench, D.sp, D.rp]) (a || []).forEach(x => { if (x && x.n && !_lkTeamMap.has(x.n)) _lkTeamMap.set(x.n, T); }); } } catch (e) { } }
  return _lkTeamMap.get(key) || null;
}
function lkLum(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return .5; const n = parseInt(m[1], 16); return (((n >> 16) & 255) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) / 255; }
/* 每個風格：[名稱, 權重, 適用(l 本土／f 外籍／j 日籍／a 全部), 函式(c)]；c 提供 hair／face／ch／pk／set／team */
const LK_ARCH = [
  ['clean', 13, 'l', c => { c.hair(['short', 'sidepart', 'curtain', 'kr', 'buzz', 'short'], 'black'); c.face([[1, 1, 1, 3], [0, 1, 1, 1], [1, 1, 1, 1], [3, 1, 1, 3], [0, 1, 1, 3]]); if (c.ch(.45)) c.wrist(); if (c.ch(.2)) c.set('eyeblack', true); }],
  ['koreanSoft', 9, 'l', c => { c.hair(['layered', 'quiff', 'curtain', 'airbang', 'sweep', 'kr'], c.ch(.5) ? 'brown' : 'black'); c.face([[3, 5, 1, 1], [9, 1, 1, 1], [1, 1, 1, 1], [3, 1, 1, 3]]); if (c.ch(.3)) c.set('glasses', 1); if (c.ch(.35)) { c.set('necklace', true); c.set('accCol', '#e8e8f0'); } c.visor(.25); }],
  ['streetFade', 9, 'l', c => { c.hair(['fade', 'undercut', 'texcrop', 'fade', 'flip'], 'black'); c.face([[4, 3, 2, 4], [4, 1, 2, 2], [1, 3, 1, 4], [10, 3, 2, 2]]); if (c.ch(.55)) { c.set('necklace', true); c.set('accCol', c.pk(['#e8c040', '#e8e8f0'])); } if (c.ch(.5)) c.wrist(); if (c.ch(.28)) c.set('earring', 1); if (c.ch(.12)) c.set('shades', true); else if (c.ch(.15)) c.set('glasses', 3); c.set('burn', true); }],
  ['veteran', 8, 'l', c => { c.hair(['short', 'buzz', 'bald', 'short', 'mid'], c.ch(.55) ? 'gray' : 'black'); c.face([[13, 2, 3, 2], [0, 2, 3, 2], [2, 2, 3, 1], [5, 4, 3, 2]]); c.set('beard', c.pk([0, 1, 1, 2, 3])); if (c.ch(.25)) c.set('glasses', c.pk([1, 2])); c.set('burn', true); if (c.ch(.4)) c.wrist(); }],
  ['surfer', 5, 'l', c => { c.hair(['wavy', 'shaggy', 'mid', 'curly', 'wolf'], c.ch(.55) ? 'light' : 'blonde'); c.face([[0, 2, 3, 3], [3, 1, 1, 3], [1, 2, 1, 3]]); c.set('burn', true); if (c.ch(.5)) c.set('beard', 1); if (c.ch(.4)) c.set('shades', true); if (c.ch(.5)) { c.set('necklace', true); c.set('accCol', '#27a6d8'); } c.visor(.3); }],
  ['scholar', 6, 'l', c => { c.hair(['curtain', 'sidepart', 'bowl', 'short', 'layered'], 'black'); c.face([[0, 1, 1, 1], [9, 1, 1, 1], [13, 5, 1, 1], [1, 1, 1, 1]]); c.set('glasses', c.pk([1, 1, 2, 2])); }],
  ['cheery', 8, 'l', c => { c.hair(['buzz', 'short', 'flip', 'mid', 'curly'], 'black'); c.face([[3, 2, 3, 10], [12, 5, 1, 10], [3, 1, 1, 3], [0, 1, 3, 3], [1, 1, 1, 10]]); if (c.ch(.35)) { c.set('cheek', c.pk([4, 1, 4])); c.set('blush', false); } }],
  ['fierce', 8, 'l', c => { c.hair(['spiky', 'pomp', 'flip', 'short', 'shaggy'], c.ch(.8) ? 'black' : 'dyed'); c.face([[2, 2, 3, 2], [2, 3, 3, 10], [4, 3, 2, 2], [10, 3, 2, 11]]); c.set('eyeblack', true); if (c.ch(.35)) c.band(); if (c.ch(.5)) c.wrist(); c.set('burn', true); }],
  ['dyedFashion', 8, 'l', c => { c.hair(['undercut', 'wolf', 'flip', 'texcrop', 'quiff', 'mid', 'layered', 'sweep'], c.ch(.55) ? 'dyed' : c.ch(.5) ? 'blonde' : 'fun'); c.face([[4, 3, 2, 2], [10, 3, 2, 4], [1, 1, 1, 3], [6, 1, 1, 4]]); if (c.ch(.45)) c.set('earring', 1); if (c.ch(.45)) { c.set('necklace', true); c.set('accCol', c.pk(['#e8c040', '#e8e8f0', c.team()])); } c.visor(.25); }],
  ['retro', 4, 'l', c => { c.hair(['slick', 'pomp', 'sidepart', 'flip'], 'black'); c.face([[2, 2, 2, 4], [4, 2, 8, 4], [0, 2, 3, 3]]); c.set('beard', c.pk([4, 4, 3, 1])); if (c.ch(.45)) c.set('glasses', 2); c.set('eyeblack', true); c.set('burn', true); }],
  ['rocker', 5, 'l', c => { c.hair(['wolf', 'mullet', 'shaggy', 'long', 'mid'], c.ch(.6) ? 'black' : c.ch(.5) ? 'dyed' : 'fun'); c.face([[4, 2, 2, 2], [10, 3, 2, 2], [4, 3, 2, 4]]); c.set('necklace', true); c.set('accCol', c.pk(['#e8e8f0', '#e8c040'])); if (c.ch(.5)) c.wrist(); if (c.ch(.25)) c.set('beard', 2); c.visor(.2); }],
  ['ponytail', 4, 'l', c => { c.hair(['pony', 'lowpony', 'hipony', 'topknot', 'bun', 'twintail'], 'black'); c.face([[1, 1, 1, 3], [9, 4, 1, 1], [0, 1, 1, 1], [3, 1, 1, 3]]); if (c.ch(.4)) c.band(); c.visor(.2); }],
  ['streetBraid', 3, 'a', c => { c.hair(['cornrow', 'braid', 'twist', 'dreads'], c.ch(.7) ? 'black' : 'dyed'); c.face([[2, 2, 3, 4], [3, 1, 3, 10], [4, 2, 2, 2]]); c.set('necklace', true); c.set('accCol', '#e8c040'); if (c.ch(.35)) c.set('shades', true); if (c.ch(.4)) c.set('earring', 1); }],
  ['idol', 5, 'l', c => { c.hair(['sweep', 'layered', 'quiff', 'airbang', 'kr'], c.ch(.4) ? 'brown' : c.ch(.5) ? 'dyed' : 'black'); c.face([[6, 1, 1, 1], [1, 1, 1, 1], [6, 1, 1, 3], [11, 1, 1, 1]]); if (c.ch(.35)) { c.set('cheek', c.pk([1, 5])); c.set('blush', false); } if (c.ch(.4)) c.set('earring', 1); c.visor(.3); }],
  ['puppy', 6, 'l', c => { c.hair(['curtain', 'wavy', 'airbang', 'short', 'layered'], c.ch(.4) ? 'brown' : 'black'); c.face([[9, 4, 1, 1], [9, 1, 1, 1], [1, 4, 1, 1], [5, 4, 1, 1]], 1.06, 1.12); if (c.ch(.2)) { c.set('cheek', 4); c.set('blush', false); } }],
  ['cool', 7, 'l', c => { c.hair(['short', 'undercut', 'texcrop', 'sidepart', 'fade'], c.ch(.15) ? 'gray' : 'black'); c.face([[4, 3, 2, 2], [13, 7, 2, 2], [10, 3, 2, 2], [4, 7, 2, 2]]); if (c.ch(.2)) c.set('glasses', 2); if (c.ch(.35)) c.wrist(); }],
  ['baldGuy', 4, 'l', c => { c.set('hair', 'bald'); c.face([[4, 3, 2, 2], [3, 2, 3, 10], [2, 2, 3, 2], [0, 2, 3, 1]]); c.set('beard', c.pk([1, 2, 2, 3, 4])); if (c.ch(.25)) c.set('shades', true); else if (c.ch(.2)) c.set('glasses', c.pk([1, 2, 3])); if (c.ch(.4)) { c.set('necklace', true); c.set('accCol', '#e8c040'); } if (c.ch(.25)) c.set('earring', 1); }],
  ['goggles', 3, 'l', c => { c.hair(['short', 'buzz', 'fade', 'undercut'], 'black'); c.face([[2, 3, 2, 2], [4, 3, 2, 2], [1, 1, 1, 3]]); c.set('glasses', 3); c.wrist(); }],
  ['tidyPro', 9, 'l', c => { c.hair(['sidepart', 'short', 'short', 'curtain', 'buzz'], c.ch(.2) ? 'brown' : 'black'); c.face([[1, 1, 1, 1], [0, 1, 1, 1], [4, 1, 2, 1], [13, 5, 1, 1]]); if (c.ch(.2)) c.set('glasses', c.pk([1, 2])); }],
  ['bigBro', 5, 'l', c => { c.hair(['buzz', 'short', 'bald', 'mid'], 'black'); c.face([[3, 2, 3, 10], [0, 2, 3, 3], [12, 5, 6, 1], [3, 1, 3, 3]]); c.set('beard', c.pk([0, 1, 2, 3])); if (c.ch(.3)) c.set('necklace', true); }],
  ['playful', 2, 'l', c => { c.hair(['ahoge', 'sprout', 'pineapple', 'puffs', 'mushroom'], c.ch(.5) ? 'brown' : 'black'); if (!['ahoge', 'mushroom'].includes(c.v.hair)) c.set('tipCol', c.pk(LK_PAL.fun)); c.face([[12, 5, 1, 10], [11, 1, 1, 3], [3, 1, 1, 3]]); c.visor(1); }],
  // —— 外籍（含部分日籍）——
  ['island', 7, 'f', c => { c.hair(['dreads', 'cornrow', 'braid', 'twist', 'afro'], c.ch(.65) ? 'black' : c.ch(.5) ? 'dyed' : 'fun'); c.face([[3, 1, 3, 10], [0, 2, 3, 3], [2, 2, 3, 4]]); if (c.ch(.35)) c.set('shades', true); c.set('necklace', true); c.set('accCol', '#e8c040'); c.set('earring', c.pk([1, 2, 2])); c.set('beard', c.pk([0, 1, 2, 3])); }],
  ['slugger', 7, 'f', c => { c.hair(['bald', 'buzz', 'short', 'bald'], 'black'); c.face([[2, 2, 3, 2], [4, 2, 3, 4], [0, 2, 3, 2]]); c.set('beard', c.pk([2, 3, 3, 4])); c.set('eyeblack', true); c.set('necklace', true); c.set('accCol', '#e8c040'); if (c.ch(.3)) c.set('shades', true); }],
  ['latin', 7, 'f', c => { c.hair(['slick', 'pomp', 'undercut', 'mid', 'flip'], c.ch(.8) ? 'black' : 'dyed'); c.face([[4, 2, 2, 4], [0, 2, 8, 3], [1, 2, 2, 3]]); c.set('beard', c.pk([2, 3, 4, 4])); c.set('necklace', true); c.set('accCol', '#e8c040'); c.set('earring', c.pk([0, 1, 2])); }],
  ['fgSurfer', 4, 'f', c => { c.hair(['wavy', 'mid', 'shaggy', 'long', 'flip'], c.ch(.6) ? 'blonde' : 'light'); c.face([[0, 2, 3, 3], [3, 1, 1, 3], [1, 2, 2, 3]]); c.set('burn', true); c.set('beard', c.pk([0, 1, 2])); if (c.ch(.5)) c.set('shades', true); }],
  ['jpNeat', 8, 'j', c => { c.hair(['kr', 'layered', 'fade', 'short', 'sidepart', 'curtain'], c.ch(.3) ? 'brown' : 'black'); c.face([[13, 5, 1, 1], [3, 1, 1, 1], [9, 1, 1, 1], [0, 1, 1, 3]]); if (c.ch(.3)) c.set('glasses', c.pk([1, 2])); c.set('beard', 0); if (c.ch(.35)) c.wrist(); }]
];
function lookNpc(v, key) {
  const r = mkRng(hashStr('npclook:' + key) ^ 0x7f4a7c15), R = (a, b) => a + (b - a) * r(), pk = a => a[Math.floor(r() * a.length)], sp = VIS_SPECIAL && VIS_SPECIAL[key] || {};
  v.hx = 1; const set = (k, val) => { if (!(k in sp)) v[k] = val; };
  const fg = typeof FOREIGN !== 'undefined' && FOREIGN.has(key), jp = typeof FOREIGN_JP !== 'undefined' && FOREIGN_JP.has(key);
  if (v.hair === 'mohawk') set('hair', 'spiky');
  const T = lkTeamOf(key), tc = () => { if (!T) return pk(ACC_COLS_LK); const a = T.c1, b = T.c2; return lkLum(a) < .16 && b ? b : a; };
  let used = false;
  if (LOOK.arch && r() < .78) {
    const pool = LK_ARCH.filter(a => a[2] === 'a' || (fg ? (jp ? a[2] === 'j' : a[2] === 'f') : a[2] === 'l')); let tot = 0; pool.forEach(a => tot += a[1]);
    if (pool.length) {
      let x = r() * tot, A = pool[0]; for (const a of pool) { x -= a[1]; if (x <= 0) { A = a; break; } }
      const c = {
        v, set, pk, ch: p => r() < p, team: tc,
        hair(list, pal) { const h = pk(list); set('hair', h); const col = pk(LK_PAL[pal] || LK_PAL.black); set('hairCol', col); set('tipCol', col); set('beardCol', v.hairCol && lkLum(v.hairCol) > .55 ? '#8a8a90' : (pk(LK_PAL.black))); },
        face(list, es, eh) { const f = pk(list); set('eyeType', f[0]); set('brow', f[1]); set('nose', f[2]); set('mouth', f[3]); if (es) set('eyeS', es); if (eh) set('eyeH', eh); },
        wrist() { set('wristband', true); set('accCol', tc()); }, band() { set('headband', true); set('accCol', tc()); },
        visor(p) { if (r() < p && v.hair && v.hair !== 'bald' && v.hair !== 'buzz') set('hatMode', 'visor'); }
      };
      try { A[3](c); used = true; v.lookArch = A[0]; } catch (e) { console.error('[look arch]', A[0], e); }
      if (v.hair === 'balding' || v.hair === 'combover') set('hatMode', 'visor');
      if (c.ch(.06)) { set('cheek', pk([1, 4, 4, 3])); set('blush', false); }      // 偶爾的雀斑／腮紅款式
      if (r() < .03) set('snot', pk([1, 2]));
    }
  }
  if (!used) {      // 沒套到風格套組的球員：維持 v1.1.29 的隨機個人特色
    if (r() < .42) { const h = pk(LK_NEWH); set('hair', h); if (['pineapple', 'sprout', 'puffs', 'spacebuns', 'twinbraid', 'sidepony', 'halfup'].includes(h)) set('tipCol', pk(HAIR_FUN)); }
    else if (r() < .03) { set('hair', pk(['swirl', 'cone', 'mushroom', 'balding'])); set('hatMode', 'visor'); }
    if (v.hair === 'balding' || v.hair === 'combover') set('hatMode', 'visor');
    if (r() < .6) set('eyeType', pk([1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13]));
    if (r() < .5) set('brow', pk([1, 2, 3, 4, 5, 7]));
    if (r() < .6) set('nose', pk([1, 1, 2, 3, 4, 5, 6, 7, 8]));
    if (r() < .6) set('mouth', pk([1, 2, 3, 3, 4, 5, 6, 7, 9, 10, 11]));
    if (r() < .22) { set('cheek', pk([1, 1, 3, 4, 4, 5, 2])); set('blush', false); }
    if (r() < .04) set('snot', pk([1, 2]));
    if (r() < .12) { set('acc', pk([1, 2, 3, 5, 6, 8, 9, 11, 12])); set('accCol', pk(ACC_COLS_LK)); }
    if (r() < .16 && !v.glasses) set('glasses', pk([1, 2, 3]));
    if (r() < .1) { set('headband', true); set('accCol', tc()); }
    if (r() < .12) set('necklace', true); if (r() < .22) set('wristband', true);
  }
  if (r() < .25) set('eyeCol', pk(['#5a3a1e', '#2f6fe8', '#1fb85a', '#8a44d8', '#d8402e', '#27a6d8', '#9a9aa4', '#e8c040']));
  set('ear', Math.max(.8, Math.min(1.5, (v.ear || 1) * R(.88, 1.32))));
  set('eyeSp', Math.max(.9, Math.min(1.12, (v.eyeSp || 1) * R(.96, 1.05)))); set('eyeS', Math.max(.85, Math.min(1.15, (v.eyeS || 1) * R(.93, 1.08))));
  if (v.skin && !('skin' in sp)) v.skin = shadeHex(v.skin, R(.93, 1.05));
}
const _lkVisFor = visFor;
visFor = function (key) { const v = _lkVisFor(key); if (LOOK.on && LOOK.npc && v && !v.hx && !v.aged && key !== '主審') { try { lookNpc(v, key); } catch (e) { console.error('[look npc]', e); } } return v; };
;
