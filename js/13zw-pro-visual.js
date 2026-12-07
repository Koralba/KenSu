/* ===== 13zw-pro-visual.js ｜ v1.4.7 畫質升級：細顆粒棕紅土／棋盤割草紋／暖色長影日光／弧形帽簷／頭身比／手套帽子背號臉部／斜切大字橫幅 =====
   載入順序：13zv 之後、14 之前（覆寫 13s 的繪圖函式，並包裝 applyLighting／makeChibi）。
   只改外觀：不使用 Math.random（不影響比賽亂數）、不改任何判定、能力值、存檔。
   關閉：網址加 ?pro=0，或 console 執行 localStorage.cpbl_pro='0' 後重新整理。 */
'use strict';
(function () {
  try { if (/[?&]pro=0/.test(location.search) || localStorage.getItem('cpbl_pro') === '0') return; } catch (e) { }
  if (typeof CLAY === 'undefined' || !CLAY.on || typeof KO === 'undefined' || !KO.on || typeof scene === 'undefined') return;
  const PRO = window.PRO_VIS = { ver: '1.4.7' };
  const hiPC = !IS_TOUCH && GFX.level === 'high' && renderer.capabilities.maxTextureSize >= 4096;

  /* ---------- 1) 紅土：改棕黃紅土、斑塊大幅減淡、增加細顆粒 ---------- */
  Object.assign(CLC, { base: '#a9663c', packed: '#7a4a31', mound: '#98603d', packedLip: 'rgba(232,190,142,.5)' });
  const _mottle = clayMottle;
  clayMottle = function (g, N, seed, o) {
    return _mottle(g, N, seed, Object.assign({}, o, { dark: [104, 62, 36], light: [214, 158, 106], amp: (o.amp || .5) * .36 }));
  };
  const _skin = clayRedrawSkin;
  clayRedrawSkin = function () {
    CLAY.N = hiPC ? 3072 : 2048; skinTex.dispose(); _skin();
    const g = skinTex.image.getContext('2d'), N = skinTex.image.width;
    g.save(); g.globalCompositeOperation = 'source-atop';      // 只畫在土上
    claySpeckle(g, N, Math.round(N * N / 110), 913, ['#5c351f', '#7d4a2b', '#d29a6a', '#e6b98a'], .18, .42, 1, N / 1100);
    g.restore(); skinTex.needsUpdate = true;
  };
  const _track = clayBuildTrack;
  clayBuildTrack = function () { _track(); const t = track.material.map, g = t.image.getContext('2d'); g.save(); g.globalAlpha = .38; g.fillStyle = '#9c6a42'; g.fillRect(0, 0, t.image.width, t.image.height); g.restore(); t.needsUpdate = true; };

  /* ---------- 2) 草皮：深淺棋盤割草紋＋逐格草葉方向 ---------- */
  clayRedrawGrass = function () {
    const w = GFX.level === 'low' ? 512 : hiPC ? 2048 : 1024, c = grassTex.image, r = clayRand(7);
    grassTex.dispose(); c.width = c.height = w;
    const g = c.getContext('2d'), n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#36792f' : '#4c973c'; g.fillRect(i * s, j * s, s, s); }
    _mottle(g, w, 601, { dark: [22, 66, 24], light: [126, 170, 72], amp: .2, c1: 3, c2: 10, c3: 44, w1: 1, w2: 1, w3: .8 });
    g.lineCap = 'round';
    const blades = Math.round(w * w / 34);
    for (let k = 0; k < blades; k++) {
      const x = r() * w, y = r() * w, odd = (Math.floor(x / s) + Math.floor(y / s)) % 2, L = (2 + r() * 5) * w / 1024;
      const a = (odd ? 0 : -Math.PI / 2) + (r() - .5) * .9;      // 相鄰兩格割草方向相差 90 度
      g.strokeStyle = r() < .5 ? 'rgba(18,58,20,.34)' : 'rgba(158,200,92,.24)'; g.lineWidth = (.6 + r() * .8) * w / 1024;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    }
    grassTex.needsUpdate = true;
  };
  koRedrawGrass = clayRedrawGrass; koRedrawSkin = clayRedrawSkin;
  function repaint() {
    clayRedrawGrass(); clayRedrawSkin(); clayBuildMound(); clayBuildTrack();
    if (clayHome) { const c = clayHome.tex.image; clayDrawHome(c.getContext('2d'), c.width); clayHome.tex.needsUpdate = true; }
  }
  try { repaint(); } catch (e) { console.error('[pro field]', e); }

  /* ---------- 3) 白天晴朗時：暖色主光、較低的太陽角度（影子拉長、立體感增加） ---------- */
  const _al = applyLighting;
  applyLighting = function () {
    const res = _al.apply(this, arguments);
    try {
      const title = typeof CAMC !== 'undefined' && CAMC.mode === 'title';
      if (!title && !G.night) {
        const dry = clamp(1 - (G.rain || 0) * 2, 0, 1) * clamp(1 - cloudK(), 0, 1);      // 陰雨、多雲時維持原本光線
        if (dry > .01) {
          sun.color.setHex(0xffe6bd); sun.intensity += .36 * dry; hemi.intensity += .06 * dry;
          hemi.color.setHex(0xe9f0ff); hemi.groundColor.setHex(0x9a8060);
          sun.position.set(-44, 80 - 20 * dry, 56);
          if (typeof HDR !== 'undefined' && HDR.hdLight) HDR.hdLight();
        }
      }
    } catch (e) { if (!PRO.err) { PRO.err = e; console.error('[pro light]', e); } }
    return res;
  };
  try { if (!(typeof CAMC !== 'undefined' && CAMC.mode === 'title')) applyLighting(); } catch (e) { }

  /* ---------- 4) 球員：帽簷由方塊改成圓弧下彎；頭略縮小，身形比例更接近球員 ---------- */
  try {
    const sh = new THREE.Shape();
    sh.moveTo(-.31, -.2); sh.bezierCurveTo(-.34, .1, -.2, .23, 0, .23); sh.bezierCurveTo(.2, .23, .34, .1, .31, -.2); sh.quadraticCurveTo(0, -.12, -.31, -.2);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: .028, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 3, curveSegments: 24 });
    bg.translate(0, 0, -.014); bg.rotateX(Math.PI / 2);      // 形狀的 +y 轉成 +z（帽簷往前）
    const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) - x * x * .75 + .025); }
    bg.computeVertexNormals(); bg.computeBoundingSphere();
    GEO.brim.dispose(); GEO.brim.copy(bg);
  } catch (e) { console.error('[pro brim]', e); }
  const _mk = makeChibi;
  makeChibi = function () {
    const r = _mk.apply(this, arguments);
    try { r.head.scale.multiplyScalar(.9); r.head.position.y -= .03; } catch (e) { }
    return r;
  };

  /* ---------- 5) 球員精緻化：真正的手套外形／帽頂鈕與車縫線／帽徽／高解析背號／衣服飾條／臉部補光 ---------- */
  try {      // 手套：球體改成扁平的掌心＋四指分瓣＋拇指（幾何物件不換，既有辨識照常）
    const p = GEO.glove.attributes.position, R = .2;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) / R, y = p.getY(i) / R, z = p.getZ(i) / R;
      const top = Math.max(0, y), groove = Math.pow(Math.abs(Math.sin((x + 1) * Math.PI * 2)), .35);
      y = y * 1.05 + top * top * (.34 * groove - .1);
      const thumb = Math.exp(-((x - .85) ** 2 + (y + .05) ** 2) / .12); x += thumb * .3; y += thumb * .22;
      z *= .5 - .08 * top; if (z > 0) z -= .2 * Math.max(0, 1 - (x * x + y * y));      // 掌心內凹
      p.setXYZ(i, x * R * 1.08, y * R, z * R);
    }
    GEO.glove.computeVertexNormals(); GEO.glove.boundingBox = null; GEO.glove.boundingSphere = null;
  } catch (e) { console.error('[pro glove]', e); }

  const texCache = {};
  const cached = (k, w, h, draw) => texCache[k] || (texCache[k] = canvasTex(w, h, draw));
  function numberTex(n, fg, ol) {
    return cached('n' + n + fg + ol, 256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.font = '900 ' + (String(n).length > 1 ? 168 : 196) + 'px "Orbitron","Arial Black",Impact,sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 26; g.strokeStyle = ol; g.strokeText(String(n), 128, 136, 240); g.fillStyle = fg; g.fillText(String(n), 128, 136, 240);
    });
  }
  const logoTex = col => cached('l' + col, 128, 128, (g) => {      // 原創帽徽：白底球縫線＋隊色外圈
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#fbfaf6'; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fill();
    g.lineWidth = 10; g.strokeStyle = col; g.stroke();
    g.lineWidth = 5; g.strokeStyle = '#c9302c';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(64 + s * 66, 64, 42, s > 0 ? Math.PI * .7 : -Math.PI * .3, s > 0 ? Math.PI * 1.3 : Math.PI * .3); g.stroke(); }
  });
  const BTN = new THREE.SphereGeometry(.045, 14, 10), SEAM = new THREE.TorusGeometry(.548, .006, 5, 40, Math.PI), PIPE = new THREE.TorusGeometry(.099, .012, 6, 24);
  const SEAM_H = new THREE.TorusGeometry(.563, .006, 5, 40, Math.PI), FNUM = new THREE.PlaneGeometry(.17, .17);
  const lit = new WeakSet();
  function faceFill(m) { if (!m || lit.has(m) || !m.emissive) return; lit.add(m); m.emissive.copy(m.color).multiplyScalar(.13); }

  function refine(r, o) {
    const head = r.head, body = r.body, jersey = o.jersey || '#888', cap = o.cap || jersey, dark = lumOf(jersey) > .62;
    const trim = lumOf(cap) > .75 ? '#c9ccd4' : '#f4f4f4';
    let capMesh = null;
    for (const c of head.children) {
      if (c.geometry === GEO.head || c.geometry === GEO.hand) faceFill(c.material);
      if (c.geometry === GEO.cap || c.geometry === GEO.helm) capMesh = c;
      if (c.geometry === GEO.cheek && c.material && c.material.opacity > .3) c.material.opacity = .26;
      if (c.geometry === LOGO_GEO) { c.material = new THREE.MeshLambertMaterial({ map: logoTex(cap), transparent: true }); c.scale.setScalar(1.18); c.position.set(0, .27, .525); c.rotation.x = -.42; }
    }
    if (r.fx && r.fx.cheeks) for (const c of r.fx.cheeks) c.op = Math.min(c.op, .26);      // v1.5.1：13t 每幀會用 op 覆寫腮紅透明度，這裡一併調低
    if (capMesh && capMesh.visible) {      // 帽頂鈕＋兩道車縫線（掛在帽子上，脫帽時一起消失）
      const rad = capMesh.geometry === GEO.helm ? .56 : .545, shade = mat('#' + new THREE.Color(cap).lerp(new THREE.Color(lumOf(cap) > .5 ? '#000000' : '#ffffff'), .22).getHexString());
      const btn = new THREE.Mesh(BTN, shade); btn.position.y = rad; btn.scale.y = .55; capMesh.add(btn);
      for (const a of [Math.PI / 4, -Math.PI / 4]) { const t = new THREE.Mesh(capMesh.geometry === GEO.helm ? SEAM_H : SEAM, shade); t.rotation.y = a; capMesh.add(t); }
    }
    if (o.ump || (o.pl && o.pl.suit)) return;
    for (const a of [r.armL, r.armR]) { const t = new THREE.Mesh(PIPE, mat(trim)); t.rotation.x = Math.PI / 2; t.position.y = -.2; a.add(t); }      // 袖口飾條
    if (o.catcher || !o.pl) return;
    let n = o.pl.num, back = body.children.find(c => c.geometry === NUM_GEO);
    if (n == null || n === '') n = 1 + hashStr('num:' + o.pl.name) % 69;      // 名單沒有背號：用姓名產生固定的示意背號（只畫在球衣上）
    const fg = dark ? (cap || '#222') : '#ffffff', ol = dark ? '#ffffff' : '#111111';
    const m = new THREE.MeshLambertMaterial({ map: numberTex(n, fg, ol), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const zf = .3 * r.vis.w * r.vis.d;
    if (!back) { back = new THREE.Mesh(NUM_GEO, m); body.add(back); } else back.material = m;
    back.position.set(0, .93, -(zf + .012)); back.rotation.y = Math.PI; back.scale.set(r.vis.w * 1.12, 1.08, 1);
    const fn = new THREE.Mesh(FNUM, m); fn.position.set(.14 * r.vis.w, .9, zf + .014); fn.rotation.y = .3; body.add(fn);
    r._nums = [back, fn].map(q => [q, Math.abs(q.scale.x)]);
  }
  const _mk2 = makeChibi;
  makeChibi = function (o) { const r = _mk2.apply(this, arguments); try { refine(r, o || {}); } catch (e) { if (!PRO.err) { PRO.err = e; console.error('[pro player]', e); } } return r; };

  /* ---------- 6) 大字橫幅：斜切色塊風格 ---------- */
  const css = document.createElement('style');
  css.textContent = `
  #outBanner .ob-t,#hrBanner .hb-t{display:inline-block;font-family:'Orbitron','Noto Sans TC',sans-serif;font-weight:900;font-style:italic;-webkit-text-stroke:0;
    padding:.12em .6em .16em;transform:skewX(-8deg);border-left:.14em solid #fff;box-shadow:0 .1em .3em #0007;text-shadow:0 .05em 0 #0005}
  #outBanner .ob-t{background:linear-gradient(180deg,#ef5350,#b71c1c);color:#fff;font-size:clamp(38px,8vw,92px)}
  #hrBanner .hb-t{background:linear-gradient(180deg,#5fd39a,#25885b);color:#fff;font-size:clamp(40px,8vw,104px)}
  #hrBanner.gs .hb-t{background:linear-gradient(180deg,#ffd54f,#e08600);color:#3a1600;font-size:clamp(34px,7vw,92px);-webkit-text-stroke:0}
  #outBanner .ob-s,#hrBanner .hb-s{display:table;margin:0 auto;padding:.25em 1.1em;background:#0b1410d9;transform:skewX(-8deg)}
  #outBanner .ob-s:empty,#hrBanner .hb-s:empty{display:none}
  body.mob #outBanner .ob-t{font-size:clamp(32px,8vw,56px)}body.mob #hrBanner .hb-t{font-size:clamp(30px,8vw,60px)}`;
  document.head.appendChild(css);
})();

/* ---------- v1.4.8 手機節奏：觸控裝置在球打進場內後，整個場面以 0.92 倍速進行 ----------
   跑者、野手、傳球、計時器一起放慢，彼此比例不變（出局／安打平衡不受影響），只是多一點反應時間。
   區網對戰（鎖步）與自動模擬快轉不套用。關閉：網址 ?pace=0。（獨立於 ?pro=0） */
(function () {
  'use strict';
  if (typeof step !== 'function' && typeof window.addEventListener !== 'function') return;
  if (/[?&]pace=0/.test(location.search)) return;
  addEventListener('DOMContentLoaded', () => {
    if (typeof step !== 'function' || !IS_TOUCH) return;
    const _step = step; window.PACE_PLAY = .92;
    step = function (dt) {
      const slow = G.mode === 'play' && G.phase === 'inplay' && !window.__ff && !(typeof vsOn === 'function' && vsOn());
      return _step(slow ? dt * window.PACE_PLAY : dt);
    };
  });
})();

/* v1.4.9 修正：左打者的身體是左右鏡像（body.scale.x<0），背號要再翻一次才不會變成反字 */
(function () {
  'use strict';
  if (typeof rigStep !== 'function') return;
  const _rs = rigStep;
  rigStep = function (r, dt) { _rs(r, dt); if (r._nums) { const s = r.body.scale.x < 0 ? -1 : 1; for (const [q, w] of r._nums) q.scale.x = w * s; } };
})();
