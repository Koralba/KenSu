/* v1.16.2 球員風格：可愛版（原版）／寫實版，設定面板「🧢 球員風格」切換。寫實版只換外觀：原骨架照常做判定，
   身體移到 layer 31，另用真人比例、連續網格的模型跟隨它。網址 ?look=real／cute 可臨時指定 */
(function () {
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof makeChibi !== 'function') return;
  let look = 'cute'; try { look = localStorage.getItem('cpbl_look') || look; } catch (e) { }
  const q = /[?&]look=(real|cute)/.exec(location.search); if (q) look = q[1];
  const mk = makeChibi; makeChibi = function (o) { const r = mk.apply(this, arguments); r.root.userData.rig = r; r._o = o; return r; };
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), UP = V(0, 1, 0), live = new Map(), cache = {};
  const phong = (c, s, sh, map) => cache[[c, s, sh, map && map.uuid]] || (cache[[c, s, sh, map && map.uuid]] = new THREE.MeshPhongMaterial({ color: c, specular: s, shininess: sh, map: map || null, side: THREE.DoubleSide }));
  const BALL = new THREE.SphereGeometry(1, 20, 16), CYL = new THREE.CylinderGeometry(1, 1, 1, 18), DOME = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * .5), BRIM = new THREE.CylinderGeometry(1, 1, .014, 24, 1, false, -Math.PI / 2, Math.PI), MASK = new THREE.TorusGeometry(1, .09, 6, 20), BAND = new THREE.TorusGeometry(1, .065, 8, 40), PLANE = new THREE.PlaneGeometry(1, 1);
  const hex = m => '#' + (m && m.color ? m.color.getHexString() : 'ffffff');
  function jerseyTex(base, trim, num) {
    const key = base + trim + num; if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 7000; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.07)'; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
    g.fillStyle = trim; for (const x of [0, 506, 124, 384]) g.fillRect(x, 0, 6, 512); g.fillRect(0, 0, 512, 14);
    g.fillStyle = '#d8d8d8'; for (let y = 60; y < 420; y += 62) { g.beginPath(); g.arc(17, y, 4, 0, 7); g.fill(); }
    const lum = h => { const n = parseInt(h.slice(1), 16); return (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) / 255; };
    const ink = Math.abs(lum(trim) - lum(base)) > .3 ? trim : lum(base) > .5 ? '#14161f' : '#ffffff', edge = lum(ink) > .5 ? '#14161f' : '#ffffff';
    g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = edge; g.fillStyle = ink;
    for (const [x, y, px] of [[256, 215, 128], [458, 135, 50]]) { g.font = '900 ' + px + 'px Arial'; g.lineWidth = px * .09; g.strokeText(num, x, y); g.fillText(num, x, y); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return (cache[key] = t);
  }
  function pantTex(base, trim) {
    const key = 'p' + base + trim; if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.045)' : 'rgba(255,255,255,.06)'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    g.fillStyle = trim; for (const x of [60, 188]) g.fillRect(x, 0, 8, 256);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return (cache[key] = t);
  }
  // 連續管狀網格：每幀沿曲線重算頂點，關節沒有接縫
  const SIDES = 16;
  function tube(rings, mats, splits, parent) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(rings * (SIDES + 1) * 3), uv = [], idx = [];
    for (let i = 0; i < rings; i++) for (let j = 0; j <= SIDES; j++) uv.push(j / SIDES, i / (rings - 1));
    let from = 0; splits.concat(rings - 1).forEach((to, m) => { const start = idx.length; for (let i = from; i < to; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } geo.addGroup(start, idx.length - start, m); from = to; });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mats); mesh.frustumCulled = false; mesh.castShadow = true; parent.add(mesh); return mesh;
  }
  function ring(mesh, i, c, x, z, rx, rz) { const a = mesh.geometry.attributes.position; for (let j = 0; j <= SIDES; j++) { const t = j / SIDES * Math.PI * 2, s = Math.sin(t) * rx, k = Math.cos(t) * rz; a.setXYZ(i * (SIDES + 1) + j, c.x + x.x * s + z.x * k, c.y + x.y * s + z.y * k, c.z + x.z * s + z.z * k); } }
  const sample = (arr, u) => { const f = u * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(f)); return arr[i] + (arr[i + 1] - arr[i]) * (f - i); };
  function limb(mesh, a, m, b, radii, ref, w, fwd) {
    const leg = !!fwd, k0 = leg ? .12 : .18, e0 = .5 - k0 * .55, G1 = (u, c, s) => Math.exp(-((u - c) * (u - c)) / (s * s));
    const n = mesh.geometry.attributes.position.count / (SIDES + 1), p1 = m.clone().lerp(a, k0), p2 = m.clone().lerp(b, k0);
    const at = u => u < e0 ? a.clone().lerp(p1, u / e0) : u > 1 - e0 ? p2.clone().lerp(b, (u - 1 + e0) / e0) : (q => p1.clone().lerp(m, q).lerp(m.clone().lerp(p2, q), q))((u - e0) / (1 - 2 * e0));
    let x = ref.clone();
    for (let i = 0; i < n; i++) { const u = i / (n - 1), t = at(Math.min(1, u + .02)).sub(at(Math.max(0, u - .02))).normalize(); x.addScaledVector(t, -x.dot(t)).normalize(); const r = sample(radii, u) * w; const c = at(u); if (fwd) c.addScaledVector(fwd, .007 * G1(u, .22, .14) + .012 * G1(u, .5, .045) - .015 * G1(u, .68, .1)); ring(mesh, i, c, x, x.clone().cross(t), r, r); }
    mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.computeVertexNormals();
  }
  const R_ARM = [.063, .069, .058, .063, .059, .045, .047, .056, .053, .043, .035, .03, .029], R_LEG = [.11, .115, .107, .09, .072, .08, .067, .078, .08, .063, .048, .042, .044];
  // ── 可動五官：眼球、眼皮、睫毛、眉毛、嘴唇、牙舌都貼著臉部曲面即時變形 ──
  const HI = Math.min(window.innerWidth, window.innerHeight) >= 600 ? 1.5 : 1;      // 大螢幕臉部貼圖 1.5 倍解析度
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  function canvasTex(key, w, h, draw) { if (cache[key]) return cache[key]; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return (cache[key] = t); }
  function irisTex(col) {
    return canvasTex('iris' + col, 256, 128, (g, w, h) => {
      const sc = g.createRadialGradient(128, 64, 30, 128, 64, 132); sc.addColorStop(0, '#f1ebe5'); sc.addColorStop(.65, '#e6dbd3'); sc.addColorStop(1, '#b99b90'); g.fillStyle = sc; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(170,60,50,.16)'; g.lineWidth = .8; for (let i = 0; i < 16; i++) { const l = i % 2, y = 30 + (i * 37) % 70; g.beginPath(); g.moveTo(l ? 0 : w, y); g.quadraticCurveTo(l ? 30 : w - 30, y + ((i * 13) % 11) - 5, l ? 58 : w - 58, y + ((i * 7) % 15) - 7); g.stroke(); }
      const ir = g.createRadialGradient(128, 66, 6, 128, 64, 55); ir.addColorStop(0, '#2a160a'); ir.addColorStop(.45, col); ir.addColorStop(.8, col); ir.addColorStop(1, '#130a06'); g.fillStyle = ir; g.beginPath(); g.arc(128, 64, 55, 0, 7); g.fill();
      for (let i = 0; i < 130; i++) { const a = i / 130 * 6.2832, r0 = 26 + (i * 7) % 9, r1 = 42 + (i * 11) % 11; g.strokeStyle = i % 3 ? 'rgba(205,150,90,.22)' : 'rgba(20,8,4,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 64 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * r1, 64 + Math.sin(a) * r1); g.stroke(); }
      g.fillStyle = '#060302'; g.beginPath(); g.arc(128, 64, 23, 0, 7); g.fill();
    });
  }
  const glossTex = () => canvasTex('gloss', 256, 128, (g, w, h) => {      // 固定不隨視線移動：眼皮陰影、眼角、淚阜、角膜反光
    const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(45,16,10,.62)'); sh.addColorStop(.4, 'rgba(45,16,10,.06)'); sh.addColorStop(.88, 'rgba(45,16,10,0)'); sh.addColorStop(1, 'rgba(150,80,70,.28)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(106, 45, 11, 9, -.4, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(150, 84, 5, 0, 7); g.fill();
  });
  const browTex = () => canvasTex('brow', 256, 64, g => {      // 一根根的眉毛：內側較直立、外側順向收尖
    let n = 7; const R = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 430; i++) { const u = R(), x = 8 + u * 236, th = 17 * (1 - Math.pow(u, 2.2) * .72), y = 32 + (R() - .5) * 2 * th, len = 14 + R() * 14, a = -1.15 + u * 1.35 + (R() - .5) * .35;
      g.strokeStyle = 'rgba(255,255,255,' + (.35 + R() * .6) * (u < .08 ? .5 : 1) + ')'; g.lineWidth = 1 + R() * 1.3; g.beginPath(); g.moveTo(x, y + len * .22); g.quadraticCurveTo(x + Math.cos(a) * len * .5, y + Math.sin(a) * len * .35, x + Math.cos(a) * len, y + Math.sin(a) * len * .5); g.stroke(); }
  });
  const hairTex = () => { const t = canvasTex('hairT', 256, 256, (g, w, h) => { let n = 11; const R = () => (n = (n * 16807) % 2147483647) / 2147483647; g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const x = R() * w, y = R() * h, v = 90 + R() * 165 | 0; g.strokeStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.lineWidth = .7 + R() * 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (R() - .5) * 14, y + 24, x + (R() - .5) * 22, y + 30 + R() * 40); g.stroke(); } }); return t; };
  const lashTex = () => canvasTex('lash', 256, 32, g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 30); g.quadraticCurveTo(128, 8, 256, 22); g.lineTo(256, 32); g.lineTo(0, 32); g.fill(); g.strokeStyle = '#fff'; for (let i = 0; i < 70; i++) { const x = i / 70 * 256; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, 26); g.lineTo(x + (x - 128) * .05, 6 + (i * 7) % 11 + Math.abs(x - 128) * .04); g.stroke(); } });
  const teethTex = () => canvasTex('teeth', 256, 64, g => { g.fillStyle = '#eee9dc'; g.fillRect(0, 0, 256, 64); const s = g.createLinearGradient(0, 0, 256, 0); s.addColorStop(0, 'rgba(50,20,15,.75)'); s.addColorStop(.28, 'rgba(50,20,15,0)'); s.addColorStop(.72, 'rgba(50,20,15,0)'); s.addColorStop(1, 'rgba(50,20,15,.75)'); g.fillStyle = s; g.fillRect(0, 0, 256, 64); g.strokeStyle = 'rgba(120,90,70,.4)'; g.lineWidth = 2; for (const x of [58, 82, 103, 128, 153, 174, 198]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); } });
  const lipTex = () => canvasTex('lip', 128, 64, g => { const v = g.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, '#d8d8d8'); v.addColorStop(.45, '#ffffff'); v.addColorStop(1, '#c4c4c4'); g.fillStyle = v; g.fillRect(0, 0, 128, 64); let n = 3; const R = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 80; i++) { g.strokeStyle = 'rgba(90,40,40,' + R() * .16 + ')'; g.lineWidth = 1; const x = R() * 128; g.beginPath(); g.moveTo(x, R() * 20); g.lineTo(x + (R() - .5) * 5, 30 + R() * 34); g.stroke(); } });
  const dotTex = () => canvasTex('dot', 64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  // 貼在臉上的格狀曲面
  function patch(F, nx, ny, mat, order, faceUV) {
    const geo = new THREE.BufferGeometry(), N = (nx + 1) * (ny + 1), idx = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 2), 2)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = order || 0; mesh.frustumCulled = false; F.head.add(mesh); F.own.push(geo);
    mesh.set = fn => { const P = geo.attributes.position, Nn = geo.attributes.normal, U = geo.attributes.uv; let k = 0;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const u = i / nx, v = j / ny, q = fn(u, v), x = q[0], y = q[1], z = F.z(x, y), gx = (F.z(x + .0012, y) - z) / .0012, gy = (F.z(x, y + .0012) - z) / .0012, l = Math.hypot(gx, gy, 1);
        P.setXYZ(k, x, y, z + q[2]); Nn.setXYZ(k, -gx / l, -gy / l, 1 / l); if (faceUV) { const t = F.uv(x, y); U.setXY(k, t[0], t[1]); } else if (q.length > 3) U.setXY(k, q[3], q[4]); else U.setXY(k, u, v); }
      P.needsUpdate = Nn.needsUpdate = U.needsUpdate = true; };
    return mesh;
  }
  const shade = (hexc, k) => '#' + new THREE.Color(hexc).multiplyScalar(k).getHexString();
  function liveFace(F, vis, o) {
    const { head, own, EX, EY, skin, hc, R } = F, mk = (p, lay) => { const m = new THREE.MeshPhongMaterial(Object.assign({ specular: 0x18100c, shininess: 12, polygonOffset: true, polygonOffsetFactor: -lay, polygonOffsetUnits: -lay * 2 }, p)); own.push(m); return m; };
    const ew = .0138 * (vis.eyeS || 1) * R(.95, 1.06), eh = .0064 * (vis.eyeH || 1) * R(.92, 1.08), tilt = R(.0002, .0018);
    const iris = vis.eyeCol || ['#4a2a14', '#3a2010', '#54321a', '#2e1b10'][F.hs % 4];
    const mIris = mk({ map: irisTex(iris), specular: 0x666666, shininess: 90, emissive: 0x24201c }, 1), mGloss = new THREE.MeshBasicMaterial({ map: glossTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); own.push(mGloss);
    const mLid = mk({ map: F.faceTex, emissive: F.glow, specular: 0x1c130e, shininess: 11 }, 3), mCrease = mk({ color: '#2a140c', map: dotTex(), transparent: true, opacity: .5, depthWrite: false }, 5);
    const mLash = mk({ color: '#140b08', map: lashTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide }, 6);
    const eyes = [-1, 1].map(k => ({ k, white: patch(F, 14, 5, mIris, 1), gloss: patch(F, 14, 5, mGloss, 2), up: patch(F, 14, 4, mLid, 3, true), low: patch(F, 14, 3, mLid, 3, true), lash: patch(F, 14, 1, mLash, 5), lash2: patch(F, 14, 1, mCrease, 4), fold: patch(F, 14, 1, mCrease, 4) }));
    const bw = [1, 1, 1.45, .8, 1, .62][vis.brow | 0] || 1, mBrow = mk({ color: hc.length === 7 && hc !== '#17110d' ? shade(hc, .75) : '#170e0a', map: browTex(), transparent: true, depthWrite: false, opacity: .96 }, 7);
    mBrow.color.multiplyScalar(.62);
    const brows = [-1, 1].map(k => ({ k, m: patch(F, 16, 2, mBrow, 6) }));
    const lipC = new THREE.Color(skin).lerp(new THREE.Color('#9c4a48'), .4);
    const mLip = mk({ color: lipC.clone().multiplyScalar(1.02), map: lipTex(), specular: 0x4a302c, shininess: 34 }, 5), mLip2 = mk({ color: lipC.clone().lerp(new THREE.Color('#c06a66'), .25), map: lipTex(), specular: 0x5a3c36, shininess: 40 }, 5);
    const mCav = mk({ color: '#2a0a0a', specular: 0 }, 2), mTeeth = mk({ map: teethTex(), specular: 0x777777, shininess: 60, emissive: 0x222018 }, 3), mTongue = mk({ color: '#a8484a', specular: 0x553333, shininess: 30 }, 3), mLine = mk({ color: '#3c1512' }, 7);
    const mouth = { cav: patch(F, 16, 4, mCav, 1), teeth: patch(F, 16, 1, mTeeth, 2), teeth2: patch(F, 16, 1, mTeeth, 2), tongue: patch(F, 12, 3, mTongue, 2), up: patch(F, 20, 3, mLip, 3), low: patch(F, 20, 3, mLip2, 3), line: patch(F, 20, 1, mLine, 4) };
    const mBlush = new THREE.MeshBasicMaterial({ color: 0xc8463c, map: dotTex(), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); own.push(mBlush);
    const blush = [-1, 1].map(k => { const m = patch(F, 8, 8, mBlush, 1); m.set((u, v) => [k * .058 + (u - .5) * .044, -.022 + (v - .5) * .03, .0009]); return m; });
    if (vis.eyeblack) { const mEb = mk({ color: '#0c0a0a', map: dotTex(), transparent: true, depthWrite: false }, 2); for (const k of [-1, 1]) patch(F, 10, 4, mEb, 2).set((u, v) => [k * EX + (u - .5) * .042, -.0125 + (v - .5) * .014 - Math.abs(u - .5) * .002, .0011]); }
    const drop = new THREE.MeshPhongMaterial({ color: 0xdff0ff, specular: 0xffffff, shininess: 120, transparent: true, opacity: .42, depthWrite: false }); own.push(drop);
    const bead = () => { const e = new THREE.Mesh(BALL, drop); e.visible = false; head.add(e); return e; };
    const sweat = [bead(), bead(), bead(), bead()], tears = [bead(), bead()];
    const base = { lu: .1, ll: 0, ew: 0, bY: 0, bA: 0, bK: 0, mC: .12, mW: 1, mO: 0, mR: 0, mT: 0, mG: 0, mS: 0, bl: 0, sw: 0, tr: 0, talk: 0 };
    let kEye = '', kBrow = '', kMouth = '', blinkAt = R(1, 4), blinking = 0;
    const curve = (t, p) => Math.pow(Math.max(0, 1 - t * t), p);
    let isFar = false; const fine = blush.concat(...eyes.map(e => [e.gloss, e.lash2, e.fold]));
    F.lod = far => { if (far === isFar) return; isFar = far; for (const m of fine) m.visible = !far; };      // 遠景看不到的細節不畫，省效能
    F.anim = (fx, dt, now, extra) => {
      const P = fx ? fx.P : base, B = fx ? fx.base : base;      // 原版的「平常臉」偏卡通（笑眼、張嘴），寫實版只取三成
      const rel = k => (P[k] || 0) - (B[k] || 0) * .7;
      let blink = fx ? fx.blink || 0 : 0;
      if (!fx) { blinkAt -= dt; if (blinkAt <= 0) { blinking += dt / .16; blink = Math.sin(Math.min(1, blinking) * Math.PI); if (blinking >= 1) { blinking = 0; blinkAt = R(2, 5); } } }
      const wide = clamp01(P.ew || 0), shut = clamp01(Math.max(.07 + rel('lu') * .85, blink) * (1 - wide * .8)), lo = clamp01(rel('ll')) * (1 - wide);
      const gx = Math.max(-1, Math.min(1, extra.gx)), gy = Math.max(-1, Math.min(1, extra.gy));
      const ke = [shut, lo, wide, gx, gy].map(v => Math.round(v * 40)).join();
      if (ke !== kEye) { kEye = ke;
        for (const E of eyes) { const k = E.k;
          const X = t => k * (EX + t * ew), YT = t => EY + eh * (1 + wide * .4) * curve(t + .08, .7) * (1 - .06 * t) + tilt * t, YB = t => EY - eh * .74 * curve(t - .06, .85) + tilt * t;
          const edge = t => YT(t) - (YT(t) - YB(t)) * shut, bot = t => Math.min(edge(t), YB(t) + (YT(t) - YB(t)) * lo * .5);
          const T = u => k > 0 ? u * 2 - 1 : 1 - u * 2, tm = u => k > 0 ? T(u) : -T(u);      // u 一律由左到右（曲面朝外），t：-1 內眼角、+1 外眼角
          const at = u => { const t = k > 0 ? u * 2 - 1 : 1 - u * 2; return [t, X(t)]; };
          E.white.set((u, v) => { const [t, x] = at(u), y = YB(t) + (YT(t) - YB(t)) * v; return [x, y, .0009 + .0016 * curve(t, .8), .5 + (x - k * EX) / (ew * 2) * 1.0 - gx * .17, .5 + (y - EY) / (eh * 2.05) - gy * .13]; });
          E.gloss.set((u, v) => { const [t, x] = at(u), y = YB(t) + (YT(t) - YB(t)) * v; return [x, y, .0014 + .0016 * curve(t, .8)]; });
          E.up.set((u, v) => { const [t, x] = at(u), y0 = edge(t), y1 = YT(t) + .0042 * curve(t * .9, .5) + wide * .001; return [x, y0 + (y1 - y0) * v, (.0036 * (1 - v) + .0006) * (.35 + .65 * curve(t, .5))]; });
          E.low.set((u, v) => { const [t, x] = at(u), y1 = bot(t), y0 = YB(t) - .0034 * curve(t * .9, .5); return [x, y0 + (y1 - y0) * v, (.0024 * v + .0005) * (.35 + .65 * curve(t, .5))]; });
          E.lash.set((u, v) => { const [t, x] = at(u), y = edge(t), th = .0007 + .0019 * curve(t - .15, .6); return [x * (1 + Math.max(0, t) * .008), y - .0006 + th * v + Math.max(0, t - .75) * .004 * v, .0044 * (.35 + .65 * curve(t, .5)), k > 0 ? u : 1 - u, v]; });
          E.lash2.set((u, v) => { const [t, x] = at(u), y = bot(t); return [x, y - .0009 + .0013 * v, .0032 * (.35 + .65 * curve(t, .5)), .2 + u * .6, .25 + v * .5]; });
          E.fold.set((u, v) => { const [t, x] = at(u), y = YT(t) + .0032 * curve(t * .85, .5) - shut * .0016; return [x, y + .0016 * v, .0042 * curve(t, .5) + .0008, .1 + u * .8, .2 + v * .6]; });
        }
      }
      const bY = rel('bY'), bA = rel('bA'), bK = P.bK || 0, kb = [bY, bA, bK].map(v => Math.round(v * 40)).join();
      if (kb !== kBrow) { kBrow = kb;
        for (const b of brows) { const k = b.k;
          b.m.set((u, v) => { const t = k > 0 ? u : 1 - u, x = k * (.0115 * F.gap + t * .0445), arch = Math.sin(Math.min(1, t * 1.25) * Math.PI * .62) * .0062 - t * t * .0022;
            const y = .0262 + arch + bY * (.0085 - t * .0022) - bA * (.0085 - t * .0125) + (k > 0 ? bK * .006 : 0) + F.browY, th = .0102 * bw * (1 - t * t * .4);
            return [x + k * Math.max(0, bA) * (1 - t) * -.0028, y + (v - .5) * th, .0022 + Math.max(0, bY) * .0006, t, v]; });
        }
      }
      const tk = (P.talk || 0) > .01 ? Math.abs(Math.sin(now / 62 + F.seed)) * P.talk : 0;
      const mC = rel('mC'), open = clamp01(rel('mO') + tk * 1.3 + extra.pant), rnd = clamp01(rel('mR')), mS = (P.mS || 0) * .5, mT = clamp01(rel('mT') + (open > .25 ? .35 : 0)), mG = clamp01(rel('mG'));
      const wm = Math.max(.7, Math.min(1.35, 1 + ((P.mW || 1) - (B.mW || 1)) + ((B.mW || 1) - 1) * .3));
      const km = [mC, open, rnd, wm, mS, mT, mG].map(v => Math.round(v * 40)).join();
      if (km !== kMouth) { kMouth = km;
        const hw = .0232 * F.mouthW * wm * (1 - rnd * .32), oh = open * .021, ym = -.0725, lip = F.lip;
        const X = u => (u * 2 - 1) * hw, cy = t => ym + mC * .0082 * t * t - mC * .0018 + mS * t * .0042, par = t => curve(t, .62 + (1 - rnd) * .38);
        const yT = u => { const t = u * 2 - 1; return cy(t) + (oh * (.14 + rnd * .22)) * par(t); }, yB = u => { const t = u * 2 - 1; return cy(t) - (oh * (.86 - rnd * .1) + Math.max(0, mC) * oh * .15) * par(t); };
        const bow = t => curve(t, .55) * (1 - .24 * Math.exp(-t * t / .022) + .12 * Math.exp(-(Math.abs(t) - .26) * (Math.abs(t) - .26) / .02));
        const hi = u => yT(u) + .00052 * lip + .0047 * lip * bow(u * 2 - 1), lw = u => yB(u) - .0006 * lip - .0063 * lip * curve(u * 2 - 1, .75);
        mouth.up.set((u, v) => [X(u), yT(u) + (hi(u) - yT(u)) * v, .0007 + Math.sin(Math.PI * (.12 + v * .82)) * .0032 * curve(u * 2 - 1, .5)]);
        mouth.low.set((u, v) => [X(u), lw(u) + (yB(u) - lw(u)) * v, .0007 + Math.sin(Math.PI * (.06 + v * .84)) * .0038 * curve(u * 2 - 1, .5)]);
        mouth.line.set((u, v) => [X(u) * 1.035, yT(u) + (v - .5) * (.0011 + (Math.abs(u - .5) > .47 ? .0006 : 0)), .0022 * curve(u * 2 - 1, .5) + .0012]);
        const show = oh > .0012; mouth.cav.visible = show; mouth.line.visible = !show || oh < .004; mouth.teeth.visible = show && mT > .12; mouth.teeth2.visible = show && mT > .55 && oh > .006; mouth.tongue.visible = oh > .007 && (mG > .12 || open > .55);
        if (show) { mouth.cav.set((u, v) => [X(u), yB(u) + (yT(u) - yB(u)) * v, .0008]);
          const th = u => Math.min(yT(u) - yB(u), .0048) * curve(u * 2 - 1, .2);
          mouth.teeth.set((u, v) => { const x = .06 + u * .88; return [X(x), yT(x) - th(x) * (1 - v), .0014, u, v]; });
          mouth.teeth2.set((u, v) => { const x = .14 + u * .72; return [X(x), yB(x) + th(x) * .55 * v, .0013, u, 1 - v]; });
          mouth.tongue.set((u, v) => { const x = .22 + u * .56; return [X(x), yB(x) + (yT(x) - yB(x)) * v * .42 * Math.sin(Math.PI * (.12 + u * .76)), .0012]; }); }
      }
      mBlush.opacity = clamp01(.05 + rel('bl') * .3);
      const sw = Math.max(rel('sw'), extra.sweat), t = now / 1000 + F.seed;
      sweat.forEach((m, i) => { m.visible = sw > .3; if (!m.visible) return; const q = (t * (.16 + i * .035) + i * .29) % 1, x = [-.062, .044, -.028, .074][i], y = [.052, .058, .06, .03][i] - q * q * .05, r = .0009 + .0009 * Math.min(1, sw); m.position.set(x, y, F.z(x, y) + .0012); m.scale.set(r * .8, r * (1.1 + q), r * .65); });
      const tr = rel('tr'); tears.forEach((m, i) => { m.visible = tr > .15; if (!m.visible) return; const k = i ? 1 : -1, q = (t * .55 + i * .4) % 1, x = k * (EX + .006 + q * .006), y = EY - .009 - q * .052; m.position.set(x, y, F.z(x, y) + .0015); m.scale.set(.0024 * tr, .0042 * tr, .0018); });
    };
  }
  // 臉：五官（鼻、眼窩、眉骨、唇、下巴）直接塑在頭部網格上；沿用每位球員的眉、鼻、嘴、鬍、眼鏡、髮型、配件設定
  function face(vis, key, skin, head, add, M, own) {
    let n = 2166136261; for (const ch of String(key)) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0; const R = (a, b) => { n ^= n << 13; n >>>= 0; n ^= n >> 17; n ^= n << 5; n >>>= 0; return a + (b - a) * (n / 4294967296); };
    const wide = R(.91, 1.09), long = R(.93, 1.1), jaw = R(.7, .98), chin = R(-.003, .009), gap = R(.9, 1.11) * (vis.eyeSp || 1), lip = R(.65, 1.45), cheek = R(.4, 2), browR = R(.6, 1.9), deep = R(.95, 1.35), nose = vis.nose | 0, beard = vis.beard | 0, hc = vis.hairCol || '#17110d', hair = vis.hair || 'short';
    const nw = (nose === 3 ? 1.4 : 1) * R(.82, 1.24), nl = (nose === 4 ? 1.22 : nose === 1 ? .84 : 1) * R(.88, 1.14), nd = (nose === 2 ? 1.25 : 1) * R(.9, 1.28);
    const G2 = (dx, dy, sx, sy) => Math.exp(-(dx * dx) / (sx * sx) - (dy * dy) / (sy * sy));
    const EX = .033 * gap, EY = .0105, TIP = -.036 * nl;
    const bump = (x, y) => {      // 臉部起伏（鼻樑、鼻翼、眼窩、眉骨、顴骨、人中、下巴）
      const t = Math.min(1, Math.max(0, (EY - y) / (EY - TIP)));
      let d = (y >= TIP ? (.002 + .019 * t * t * nd) * (y > EY ? Math.exp(-((y - EY) * (y - EY)) / .0001) : 1) : .021 * nd * Math.exp(-((y - TIP) * (y - TIP)) / .000038)) * G2(x, 0, (.0068 + .0042 * t) * nw, 1);
      for (const q of [-1, 1]) { d += .0072 * G2(x - q * .0102 * nw, y - TIP + .001, .0058, .0056) - .0058 * deep * G2(x - q * EX, y - EY, .017, .0112) + .0026 * G2(x - q * EX, y - EY, .0095, .0062) + .0034 * cheek * G2(x - q * .058, y + .018, .022, .018) - .0012 * G2(x - q * .044, y + .05, .016, .018); }
      return d + .0046 * browR * G2(x, y - .0285, .055, .0085) + .0032 * G2(x, y + .074, .029, .015) - .001 * G2(x, y + .058, .0035, .008) - .002 * G2(x, y + .093, .022, .006) + (.0062 + chin) * G2(x, y + .112, .024, .016);
    };
    const unit = (x, y) => { const Y = Math.max(-.995, Math.min(.995, y / (.142 * long))), low = Math.max(0, -Y), k = 1 - (1 - jaw) * low * low, X = Math.max(-.99, Math.min(.99, x / (.114 * wide * k))); return [X, Y, Math.sqrt(Math.max(0, 1 - X * X - Y * Y)), low]; };
    const zAt = (x, y) => { const [, , Z, low] = unit(x, y); return Z * .126 * (1 - .12 * low * low) + bump(x, y) * Math.min(1, Z * 2.2); };
    const uvAt = (x, y) => { const [X, Y, Z] = unit(x, y); return [Math.atan2(Z, -X) / (Math.PI * 2), 1 - Math.acos(Y) / Math.PI]; };
    const geo = new THREE.SphereGeometry(1, 112, 84), a = geo.attributes.position; own.push(geo);
    for (let i = 0; i < a.count; i++) {
      let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const low = Math.max(0, -y), k = 1 - (1 - jaw) * low * low, fz = z;
      x *= .114 * wide * k; y *= .142 * long; z = z * .126 * (fz > 0 ? 1 - .12 * low * low : 1);
      if (fz > 0) z += bump(x, y) * Math.min(1, fz * 2.2);
      a.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = 1024 * HI; c.height = 512 * HI; const g = c.getContext('2d'), cx = 256; g.scale(HI, HI); g.fillStyle = skin; g.fillRect(0, 0, 1024, 512);
    const el = (x, y, rx, ry, col, rot) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, 7); g.fill(); };
    const soft = (x, y, rx, col, ry) => { g.save(); g.translate(x, y); g.scale(1, (ry || rx) / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); };
    for (let i = 0; i < 260; i++) soft(R(130, 385), R(130, 420), R(5, 16), i % 3 === 0 ? 'rgba(190,70,55,.07)' : i % 3 === 1 ? 'rgba(120,85,40,.06)' : 'rgba(255,215,180,.07)');      // 膚色不均
    for (let i = 0; i < 9000; i++) el(R(100, 420), R(110, 430), .7, .7, i % 2 ? 'rgba(85,38,18,.16)' : 'rgba(255,228,205,.13)');      // 毛孔
    soft(cx, 185, 75, 'rgba(255,228,200,.13)', 40); soft(cx, 268, 9, 'rgba(255,230,205,.22)', 34); soft(cx, 298, 10, 'rgba(255,220,200,.16)'); soft(cx, 376, 20, 'rgba(255,225,200,.14)', 12);      // 受光面
    for (const k of [-1, 1]) {
      const x = cx + k * 47 * gap;
      soft(x, 238, 34, 'rgba(105,48,28,.24)', 22); soft(x - k * 17, 243, 13, 'rgba(90,35,20,.3)'); soft(x, 262, 22, 'rgba(110,55,55,.13)', 7);      // 眼窩、臥蠶下緣
      soft(cx + k * 70, 292, 36, 'rgba(195,66,55,.16)', 27); soft(cx + k * 116, 340, 55, 'rgba(62,28,14,.2)', 70); soft(cx + k * 118, 214, 40, 'rgba(62,28,14,.13)');      // 血色、臉側陰影
      soft(cx + k * 13, 284, 7, 'rgba(100,45,28,.22)', 26);      // 鼻樑側影
      g.strokeStyle = 'rgba(95,40,24,.3)'; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + k * 17 * nw, 296); g.quadraticCurveTo(cx + k * 25 * nw, 305, cx + k * 17 * nw, 310); g.stroke();      // 鼻翼溝
      el(cx + k * 8 * nw, 308.5, 4.2, 2.3, 'rgba(48,18,10,.7)', k * .38); soft(cx + k * 8 * nw, 309, 8, 'rgba(80,30,18,.3)', 5);
      soft(cx + k * 30, 322, 6, 'rgba(100,45,28,.14)', 22);      // 法令
      if (vis.aged) { g.strokeStyle = 'rgba(70,30,15,.3)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx + k * 19, 300); g.quadraticCurveTo(cx + k * 38, 320, cx + k * 36, 348); g.moveTo(x - 15, 261); g.quadraticCurveTo(x, 267, x + 15, 260); g.moveTo(x + k * 20, 238); g.lineTo(x + k * 31, 233); g.moveTo(x + k * 20, 246); g.lineTo(x + k * 31, 249); for (const y of [182, 195]) { g.moveTo(cx + k * 8, y); g.quadraticCurveTo(cx + k * 34, y - 4, cx + k * 60, y + 2); } g.stroke(); }
    }
    soft(cx, 314, 20, 'rgba(95,40,24,.24)', 8); soft(cx, 326, 4, 'rgba(100,45,28,.2)', 10); soft(cx, 368, 22, 'rgba(85,36,22,.26)', 7); soft(cx, 420, 90, 'rgba(60,28,16,.2)', 26);
    if (!beard) for (let i = 0; i < 1800; i++) { const x = R(-70, 70), y = R(314, 402); if (Math.abs(x) > 27 || Math.abs(y - 340) > 13) el(cx + x, y, .8, .8, 'rgba(30,30,38,.17)'); }      // 刮過的鬍青
    const mw = 25 * R(.88, 1.18), my = 339;
    if (beard) { g.strokeStyle = vis.beardCol || hc; g.globalAlpha = beard === 1 ? .34 : .8; g.lineWidth = 1.1;
      for (let i = 0; i < (beard === 1 ? 1900 : 3400); i++) { const x = R(-78, 78), y = R(315, 405), mouth = Math.abs(x) < mw + 3 && Math.abs(y - my) < 13;
        const ok = beard === 4 ? y < 328 && y > 314 && Math.abs(x) < 36 : beard === 3 ? Math.abs(x) < 32 && (y > 354 || y < 326 && y > 314) : y > 322 + 40 * Math.max(0, 1 - Math.abs(x) / 70) || Math.abs(x) < 36 && y < 326 && y > 314 || y > 356;
        if (ok && !mouth) { g.beginPath(); g.moveTo(cx + x, y); g.lineTo(cx + x + x * .03 + R(-1.5, 1.5), y + (beard === 1 ? 1.6 : R(3, 6))); g.stroke(); } } g.globalAlpha = 1; }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    const glow = new THREE.Color(skin).multiply(new THREE.Color(.11, .06, .045));      // 模擬皮下透光的暖色
    if (t && t.image && t.image.getContext && !t._crisp) { t._crisp = 1; const cv = t.image, g = cv.getContext('2d'); g.save(); g.filter = 'contrast(1.13) saturate(1.06)'; g.drawImage(cv, 0, 0); g.restore(); t.needsUpdate = true; }      // 五官明暗更分明
    const fm = new THREE.MeshPhongMaterial({ map: t, emissive: glow, specular: 0x171009, shininess: 16 }), mesh = new THREE.Mesh(geo, fm); mesh.castShadow = true; head.add(mesh); own.push(t, fm);
    const EAR = new THREE.TorusGeometry(1, .34, 8, 18), ear = (vis.ear || 1) * R(.9, 1.1); own.push(EAR);
    for (const k of [-1, 1]) {
      const ex = k * .112 * wide; add('skin', head, ex, -.006, -.008, .007, .027 * ear, .017 * ear); add('skin', head, ex + k * .004, -.004, -.008, .013 * ear, .024 * ear, .012, EAR).rotation.y = Math.PI / 2;
      add('skin', head, ex, -.028 * ear, -.003, .007, .008, .008);
      if (vis.earring) add('gold', head, ex + k * .008, -.034 * ear, -.002, .0055, .0055, .0055);
    }
    if (vis.glasses || vis.shades) {
      const RIM = new THREE.TorusGeometry(1, .075, 6, 28); own.push(RIM);
      for (const k of [-1, 1]) {
        if (vis.shades) add('lens', head, k * EX * 1.08, EY, .1275, .027, .0125, .006).rotation.y = k * .2;
        else { add('frame', head, k * EX * 1.06, EY - .001, .131, .022, vis.glasses === 2 ? .0145 : .02, .022, RIM).rotation.y = k * .16; }
        add('frame', head, k * .078, EY + .005, .109, .0018, .0018, .032).rotation.y = -k * .75;
        add('frame', head, k * .107 * wide, EY + .004, .043, .0018, .0018, .044).rotation.y = -k * .17;
      }
      add('frame', head, 0, EY + .006, .1345, .013, .0022, .0022);
    }
    if (vis.headband) { const hb = add('acc', head, 0, .044, -.006, .116 * wide, .13, .2, BAND); hb.rotation.x = Math.PI / 2 - .12; }
    if (hair !== 'bald') {
      const hm = new THREE.MeshPhongMaterial({ color: new THREE.Color(hc).multiplyScalar(1.3), map: hairTex(), specular: 0x3a342e, shininess: 30 }), tm = new THREE.MeshPhongMaterial({ color: new THREE.Color(vis.tipCol || hc).multiplyScalar(1.3), map: hairTex(), specular: 0x3a342e, shininess: 30 }); own.push(hm, tm);
      const tuft = (x, y, z, sx, sy, sz, m, rz, rx) => { const e = add('hair', head, x, y, z, sx, sy, sz); e.material = m || hm; e.rotation.set(rx || 0, 0, rz || 0); return e; };
      const cap = (rx, ry, rz, th, tilt) => { const cg = new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * th); own.push(cg); const m = new THREE.Mesh(cg, hm); m.scale.set(rx, ry, rz); m.position.y = .004; m.rotation.x = tilt; head.add(m); };
      const puff = hair === 'buzz' ? 1.012 : 1.055; cap(.116 * wide * puff, .144 * long * puff, .128 * puff, .52, -.66);
      for (const k of [-1, 1]) tuft(k * .1065 * wide, .012, .035, .009, hair === 'buzz' ? .026 : .037, .017);      // 鬢角
      const back = hair !== 'buzz' && hair !== 'short';
      if (back) tuft(0, -.028, -.072, .097 * wide, .1, .062);
      if (hair === 'long' || hair === 'flip' || hair === 'mid' || hair === 'wavy' || hair === 'layered' || hair === 'kr') { const L = hair === 'long' ? .055 : .012; for (let i = 0; i < 9; i++) { const q = (i / 8 - .5) * 2.7; tuft(Math.sin(q) * .1 * wide, -.055 - L - (i % 2) * .014, -Math.cos(q) * .098, .027, .046 + L, .027, hm, Math.sin(q) * (hair === 'flip' ? .7 : .15), hair === 'wavy' ? (i % 2 ? .3 : -.3) : 0); } }
      if (hair === 'kr' || hair === 'sidepart' || hair === 'layered' || hair === 'wavy') for (let i = 0; i < 6; i++) tuft(-.058 + i * .022, .082 - (i % 2) * .005 - Math.abs(i - 2.5) * .004, .094 - Math.abs(i - 2.5) * .007, .017, .016, .016, hm, -.5);
      if (hair === 'curly' || hair === 'afro') { const big = hair === 'afro'; for (let i = 0; i < 26; i++) { const q = (i % 13 / 12 - .5) * 4.3, row = i < 13 ? 0 : 1, rr = big ? .128 : .112; tuft(Math.sin(q) * rr * wide, .026 - row * .058 + (i % 2) * .008, -Math.cos(q) * rr, big ? .033 : .022, big ? .033 : .022, big ? .033 : .022); } }
      if (hair === 'pony') { tuft(0, -.01, -.13, .03, .03, .03); for (let i = 0; i < 5; i++) tuft(0, -.045 - i * .032, -.142 - Math.sin(i * .7) * .012, .027 - i * .003, .034, .027 - i * .003); }
      if (hair === 'braid' || hair === 'dreads') { const many = hair === 'dreads' ? Math.min(14, vis.dreadN || 11) : vis.braids === 2 ? 2 : 1, len = hair === 'dreads' ? 5 : 7;
        for (let i = 0; i < many; i++) { const q = many > 2 ? (i / (many - 1) - .5) * 2.5 : many === 2 ? (i - .5) * .7 : 0; for (let j = 0; j < len; j++) tuft(Math.sin(q) * .112, -.045 - j * .03, -Math.cos(q) * .108 - j * .006, .016 - j * .001, .021, .016 - j * .001, j >= len - 2 ? tm : hm); } }
    }
    const F = { head, own, z: zAt, uv: uvAt, EX, EY, gap, skin, hc, R, faceTex: t, glow, hs: n >>> 3, seed: R(0, 9), mouthW: R(.92, 1.12), lip: .78 + lip * .28, browY: (vis.eyeH || 1) * .006 - .0062 };
    liveFace(F, vis);
    return F;
  }
  function build(r) {
    const o = r._o || {}; let skin = '#c98f68', cap = '#1c2340', pant = '#eeeeee', best = .15; const hide = [], shoes = [];
    r.root.traverse(m => {
      if (!m.isMesh) return; if (m.geometry === GEO.shoe) shoes.push(m); if (m.geometry === GEO.head) skin = hex(m.material); if (m.geometry === GEO.leg) pant = hex(m.material);
      let p = m, isBat = false; while (p && p !== r.root) { if (p === r.bat) isBat = true; p = p.parent; }
      if (isBat || m.geometry === shadowGeo) return; hide.push(m);
      const c = m.material && m.material.color; if (c && m.geometry !== GEO.head && m.geometry !== GEO.hand && m.geometry !== GEO.cheek && m.geometry !== GEO.glove) { const k = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b); if (k > best && !(c.r > c.g && c.g > c.b && c.b > .3)) { best = k; cap = '#' + c.getHexString(); } }
    });
    if (shoes.length < 2 || !r.armL || !r.legL) return null;
    skin = (r.vis && r.vis.skin) || skin; const jc = hex(r.torso.material), pl = o.pl || {}, num = o.ump ? '' : String(pl.num ?? pl.no ?? o.num ?? '');
    const vis = r.vis || {}, acc = typeof vis.accCol === 'string' ? vis.accCol : cap;
    const M = { jersey: phong('#ffffff', 0x1a1a20, 8, jerseyTex(jc, cap, num)), cloth: phong(jc, 0x1a1a20, 8), pant: phong(pant, 0x1a1a20, 8), legs: phong('#ffffff', 0x1a1a20, 8, pantTex(pant, cap)), acc: phong(acc, 0x333333, 20), gold: phong('#e6c25a', 0xfff2b0, 90), lid: phong(skin, 0x35231a, 18), mouth: phong('#3a1512', 0x221111, 10), frame: phong('#22232a', 0x99a0b0, 80), lens: phong('#0d1220', 0xbfd4ff, 140), skin: phong(skin, 0x35231a, 18), helm: phong(cap, 0xaab4c4, o.helmet ? 120 : 8), dark: phong('#17171b', 0x3a3a44, 35), trim: phong(cap, 0x222222, 20), white: phong('#e8e8ea', 0x333333, 30), hair: phong('#15100d', 0x222222, 20), lip: phong('#94564a', 0x222222, 20), glove: phong(hex(r.glove && r.glove.material || { color: new THREE.Color('#8a5a2a') }), 0x33261a, 25) };
    const root = new THREE.Group(); scene.add(root);
    const add = (m, parent, x, y, z, sx, sy, sz, geo) => { const e = new THREE.Mesh(geo || BALL, M[m]); e.position.set(x, y, z); e.scale.set(sx, sy, sz); e.castShadow = true; (parent || root).add(e); return e; };
    const head = new THREE.Group(); root.add(head);
    const own = [], fc = face(vis, pl.name || o.num || r.root.id, skin, head, add, M, own);
    const hard = !!o.helmet; const capM = add('helm', head, 0, hard ? .042 : .062, -.008, hard ? .14 : .129, hard ? .132 : .098, hard ? .152 : .14, DOME); add('helm', head, 0, hard ? .05 : .066, .122, .09, 1, .085, BRIM);
    const flap = o.helmet ? add('helm', head, .122, -.008, -.012, .024, .076, .06) : null;
    if (!hard) add('helm', head, 0, .151, -.008, .011, .007, .011);
    if (!hard) {      // 帽身六片車縫線
      capM.scale.y *= .9;
      capM.material = phong('#ffffff', 0x1a1a20, 10, canvasTex('cap' + cap, 256, 128, (g, w, h) => { g.fillStyle = cap; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.08)'; g.fillRect((i * 97) % w, (i * 57 + i % 7 * 13) % h, 2, 2); } for (let i = 0; i < 6; i++) { const x = (i + .5) * w / 6; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 1, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 2, 0, 1, h); g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc((i + 1) * w / 6 % w, h * .45, 2.5, 0, 7); g.fill(); } })); }
    const badge = new THREE.Mesh(PLANE, phong('#ffffff', 0x222222, 30, canvasTex('badge', 128, 128, g => { g.fillStyle = '#14161f'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.fillStyle = '#f4f2ec'; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.fill(); g.strokeStyle = '#c4242c'; g.lineWidth = 6; for (const k of [-1, 1]) { g.beginPath(); g.arc(64 + k * 62, 64, 42, k > 0 ? 2.3 : -.85, k > 0 ? 3.98 : .85); g.stroke(); } })));
    badge.material.transparent = true; badge.material.alphaTest = .5; badge.scale.set(.036, .036, 1); badge.position.set(0, hard ? .097 : .103, hard ? .1405 : .1265); badge.rotation.x = -.5; head.add(badge);
    const M2 = () => new THREE.Group();
    const arms = [r.armL, r.armR].map(src => { const hand = M2(); root.add(hand); const gl = M2(), hd = M2(); hand.add(gl, hd);
      const sk = o.bat ? 'dark' : 'skin', fg = o.bat ? 'white' : 'skin', joints = [], mitt = [];
      const node = (parent, x, y, z) => { const n = M2(); n.position.set(x, y, z); parent.add(n); return n; };
      add('glove', gl, 0, -.045, .006, .082, .086, .038);
      for (let i = 0; i < 4; i++) { const n = node(gl, -.052 + i * .035, -.092 + Math.abs(i - 1.5) * .008, .01); add('glove', n, 0, -.042, 0, .0205, .056, .022); add('dark', n, 0, -.002, .02, .0035, .03, .004); mitt.push(n); }
      const web = node(gl, .08, -.052, .012); add('glove', web, .013, -.004, .006, .027, .068, .028).rotation.z = .42; add('dark', web, -.022, -.046, .006, .03, .04, .008); mitt.push(web); add('trim', gl, 0, .022, .008, .058, .018, .046);
      add(sk, hd, 0, -.012, 0, .035, .046, .02); add(sk, hd, .004, -.02, .008, .028, .034, .016);
      for (let i = 0; i < 4; i++) { const n = node(hd, -.022 + i * .0147, -.046, .002), len = [1, 1.1, 1.05, .84][3 - i]; add(fg, n, 0, -.016 * len, 0, .0084, .021 * len, .0092); const m = node(n, 0, -.033 * len, 0); add(sk, m, 0, -.014 * len, 0, .0075, .018 * len, .0081); joints.push(n, m); }
      const th = add(sk, hd, .034, -.028, .016, .011, .028, .012); th.rotation.set(-.35, 0, .55);
      add(vis.wristband ? 'acc' : o.bat ? 'white' : 'skin', hd, 0, .036, 0, vis.wristband || o.bat ? .037 : .029, vis.wristband || o.bat ? .046 : .03, vis.wristband || o.bat ? .037 : .029, CYL);
      const shoulder = add('cloth', root, 0, 0, 0, .089, .105, .089);
      return { src, hand, gl, hd, joints, mitt, th, curl: .35, shut: .3, shoulder, mesh: tube(19, [M.cloth, M.trim, M.skin], [9, 10], root) }; });
    const legs = [r.legL, r.legR].map((src, i) => { const foot = M2(); foot.rotation.order = 'YXZ'; root.add(foot); add('dark', foot, 0, .052, .05, .066, .052, .14); add('trim', foot, 0, .066, .055, .068, .018, .11); add('white', foot, 0, .014, .05, .07, .016, .145);
      add('white', foot, 0, .092, .085, .026, .008, .048).rotation.x = .25; add('dark', foot, 0, .066, -.052, .056, .052, .062);
      const L = { src, shoe: shoes.find(x => { let p = x; while (p && p !== src) p = p.parent; return p; }) || shoes[i], foot, mesh: tube(19, [M.legs, M.trim], [14], root) };
      if (o.catcher) L.guard = add('dark', root, 0, 0, 0, .078, 1, .078, CYL);
      return L; });
    const torso = tube(15, [M.pant, M.dark, M.jersey], [3, 4], root);
    const neck = add('skin', root, 0, 0, 0, .067, .1, .065, CYL);
    const collar = add('trim', root, 0, 0, 0, .071, .071, .09, BAND), buckle = add('gold', root, 0, 0, 0, .028, .019, .008);
    const chain = vis.necklace ? add('gold', root, 0, 0, 0, .074, .092, .03, BAND) : null;
    let vest = null; if (o.catcher) { vest = M2(); root.add(vest); add('dark', vest, 0, 0, .12, .17, .23, .05); add('trim', vest, 0, .05, .165, .11, .1, .02); }
    if (o.catcher || o.ump) { for (const y of [-.07, 0]) add('dark', head, 0, y, .085, .11, .11, .11, MASK); add('dark', head, 0, -.02, .19, .008, .1, .008); }
    for (const m of hide) m.layers.set(31);
    const d = { gx: 0, gy: 0, tired: 0, faced: 0, acc: 0, turn: 0, head0: null, bp: 0, hipY: null, hipV: 0, root, head, flap, arms, legs, torso, neck, collar, buckle, chain, vest, hide, M, own, fc, belly: vis.belly || 0, aw: vis.aw || 1, lw: vis.lw || 1, w: 1 + ((vis.w || 1) - 1) * .7 + (vis.belly || 0) * .14, hy: null, cy: 0, lead: 0, s: {}, t: performance.now(), n: 0 };
    { const v = n => Math.sin((r.root.id + 1) * n) * .5; head.scale.set(.915 * (1 + v(12.9) * .07), .915 * (1 + v(78.2) * .04), .915); }      // 每人臉型略有不同
    const stitch = canvasTex('seam', 128, 64, (g, w, h) => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b3202a'; g.lineWidth = 3; g.setLineDash([2, 3]); for (const o of [-5, 5]) { g.beginPath(); for (let x = 0; x <= w; x += 2) g.lineTo(x, h / 2 + Math.sin(x / w * Math.PI * 4) * 18 + o); g.stroke(); } });
    const bg = new THREE.SphereGeometry(.038, 20, 14); own.push(bg);
    for (const a of arms) { a.hd.scale.setScalar(1.14); a.gl.scale.setScalar(1.2); a.ball = new THREE.Mesh(bg, phong('#ffffff', 0x333333, 18, stitch)); a.ball.visible = false; a.hand.add(a.ball); }
    d.buttons = [.17, .26, .35, .44, .53].map(h => { const b = add('trim', root, 0, 0, 0, .009, .009, .005); b.userData.h = h; return b; });
    if (r.bat) { const prof = [[0, 0], [.026, .002], [.026, .016], [.0128, .03], [.0128, .26], [.017, .4], [.029, .57], [.033, .66], [.033, .83], [.026, .855], [0, .86]].map(q => new THREE.Vector2(q[0], q[1]));
      const g = new THREE.LatheGeometry(prof, 24), tg = new THREE.CylinderGeometry(.0142, .0142, .22, 16); own.push(g, tg);
      d.bat = new THREE.Mesh(g, phong('#c99a5b', 0x8a6a40, 45)); const tape = new THREE.Mesh(tg, phong('#1b1b1f', 0x111111, 6)); tape.position.y = .14; d.bat.add(tape); root.add(d.bat);
      r.bat.traverse(m => { if (m.isMesh && m.layers.mask === 1) { m.layers.set(31); d.hide.push(m); } }); }
    for (const m of [M.jersey, M.legs]) { const t = m && m.map, cv = t && t.image; if (!cv || !cv.getContext || t._folds) continue; t._folds = 1;      // 布料皺褶陰影
      const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.save(); g.lineCap = 'round';
      for (let i = 0; i < 70; i++) { const x = (i * 0.618 % 1) * W, y = (i * 0.414 % 1) * H, l = W * (.03 + (i % 5) * .012); g.strokeStyle = i % 3 ? 'rgba(20,20,40,.07)' : 'rgba(255,255,255,.09)'; g.lineWidth = H * (.006 + (i % 4) * .003); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + H * .02 * ((i % 2) * 2 - 1), x + l, y + H * .006); g.stroke(); }
      g.restore(); t.needsUpdate = true; }
    live.set(r, d); return d;
  }
  // 兩段式 IK
  function ik(a, t, l1, l2, pole) {
    const d = t.clone().sub(a); let L = d.length() || 1e-4; const n = d.divideScalar(L), k = Math.max(1, L / ((l1 + l2) * .995)); l1 *= k; l2 *= k;
    L = Math.max(L, Math.abs(l1 - l2) + 1e-3); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(); return a.clone().addScaledVector(n, x).addScaledVector(p, h);
  }
  const reach = (a, t, m) => { const v = t.clone().sub(a); return v.length() > m ? v.setLength(m).add(a) : t; };      // 超過臂長／腿長就收回，不拉長四肢
  // 寫實動作：依原版動作名稱與進度 u 做關鍵影格；座標 (投球手側, 高, 朝目標)
  const ease = x => x * x * (3 - 2 * x);
  function key(K, u) { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const a = K[i - 1], b = K[i], z = K[i - 2] || a, c = K[i + 1] || b, h = b[0] - a[0] || 1, t = Math.max(0, Math.min(1, (u - a[0]) / h)), t2 = t * t, t3 = t2 * t;
    return a.map((v, n) => { const m0 = z === a ? 0 : (b[n] - z[n]) / (b[0] - z[0]) * h, m1 = c === b ? 0 : (c[n] - v) / (c[0] - a[0]) * h; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[n] + (t3 - t2) * m1; }); }
  // u, 側身量, 髖高, 髖前移, 前傾, 前腳x y z, 軸腳x y z, 投球手x y z, 手套x y z
  const PITCH = [
    [0, 1, .94, 0, .08, -.02, 0, .17, .02, 0, -.17, .06, 1.22, .2, -.02, 1.22, .22],
    [.27, 1.15, .97, -.04, -.02, -.02, .66, .08, .03, 0, -.08, .1, 1.3, .12, .02, 1.32, .14],
    [.45, 1, .82, .32, .02, -.05, .12, .82, .05, 0, -.1, .55, 1.3, -.35, -.12, 1.4, .8],
    [.54, .55, .78, .48, .18, -.08, 0, .98, .05, 0, -.08, .48, 1.68, .12, -.18, 1.3, .9],
    [.62, 0, .8, .62, .42, -.08, 0, .98, .08, .08, .02, .22, 1.72, 1.12, -.2, 1.08, .72],
    [.78, -.3, .74, .76, .75, -.08, 0, .98, .22, .42, .48, -.35, .62, 1.14, -.3, .98, .68],
    [1, -.15, .84, .74, .35, -.1, 0, .98, .22, 0, .86, -.05, .85, 1.02, -.28, .95, .92]];
  const THROW = [
    [0, .9, .9, 0, .08, -.08, .08, .3, .1, 0, -.2, .45, 1.45, -.25, -.12, 1.35, .5],
    [.25, .7, .86, .12, .1, -.1, 0, .55, .12, 0, -.2, .45, 1.68, -.12, -.16, 1.35, .55],
    [.5, 0, .86, .28, .35, -.1, 0, .6, .14, .06, -.1, .2, 1.72, .8, -.25, 1.1, .38],
    [1, -.3, .82, .38, .55, -.1, 0, .6, .2, .1, .25, -.3, .75, .75, -.28, 1, .3]];
  function motion(c) {
    const { an, u, P, feet, lead, T, G0, sideOf } = c, out = {};
    const put = v => { out.hip = P(0, v[2], v[3]); out.lean = v[4]; out.turn = v[1]; feet[lead] = P(v[5], Math.max(0, v[6]), v[7]); feet[1 - lead] = P(v[8], Math.max(0, v[9]), v[10]); const tp = P(v[11], v[12], v[13]), gp = P(v[14], v[15], v[16]); out.h = i => (i === T ? tp : gp).clone(); out.pole = i => i === T && v[12] > 1.35 ? P(1, .4, -.6).sub(P(0, 0, 0)) : null; };
    if (/pitch|windup/.test(an)) put(key(PITCH, u));
    else if (c.set) put(PITCH[0]);
    else if (/throw/.test(an)) put(key(THROW, u));
    else if (/pickup/.test(an)) { const k = Math.sin(Math.PI * Math.min(1, u * .9 + .1)); out.hip = P(0, .94 - .4 * k, 0); out.lean = .2 + .75 * k; feet[lead] = P(-.2, 0, .3); feet[1 - lead] = P(.24, 0, -.12); const low = P(-.06, .9 - .82 * k, .25 + .33 * k); const B = c.B && u < .65 && Math.hypot(c.B.x, c.B.z) < 1.1 ? c.B : null; if (B) low.lerp(B, ease(Math.min(1, u / .35))); out.h = i => low.clone().add(P(i === T ? .12 : 0, i === T ? .06 : 0, 0).sub(P(0, 0, 0))); }
    else if (c.ready || /catch/.test(an)) { const got = /catch/.test(an) ? ease(Math.max(0, Math.min(1, (u - .45) / .4))) : 0, low = c.ready ? 1 : .35; out.hip = P(0, .94 - .16 * low, -.03 * got); out.lean = .12 + .38 * low - .1 * got; feet[lead] = P(-.27, 0, .1); feet[1 - lead] = P(.27, 0, -.04);
      if (c.ready) out.h = i => P(i === T ? .16 : -.16, .62, .44);
      else if (G0) out.h = i => { const g = G0.clone().lerp(P(-.08, 1.2, .25), got); if (i === T) g.add(P(.14, -.03, -.02).sub(P(0, 0, 0))); return g; }; }
    return out;
  }
  // 寫實表情層：在原版表情上疊加情緒、眨眼、眼球微跳
  const MOOD = { pain: { lu: .7, bA: -.55, bY: -.2, mT: .8, mO: .35, mC: -.4 }, rage: { bA: .7, bY: -.4, mO: .5, mT: .8, mC: -.4, ew: .2 }, joy: { mC: .55, mO: .55, mT: .6, bY: .4 }, grit: { bA: .5, bY: -.35, lu: .2, mO: .32, mT: .75 }, catch: { bY: .2, mO: .14, ew: .15 }, focus: { lu: .22, ll: .2, bY: -.2, bA: .22, mC: -.06 }, run: { mO: .36, mT: .45, bA: .25, bY: -.15 } };
  const IDLE = [{}, {}, { mC: .22, ll: .15 }, { mC: -.12 }, { bY: .28 }, { lu: .18, ll: .25, bY: -.12 }, { talk: .16, mC: .08 }, { bA: -.25, mC: -.1 }];
  function mood(d, fx, an, u, sprint, focus, now, dt) {
    const sd = d.fc.seed, t = now / 1000 + sd, amp = .62 + .26 * Math.abs(Math.sin(sd * 7.13));
    const T = /pain|hbp|writhe/i.test(an) ? MOOD.pain : /sad/.test(an) ? { bA: -.5, mC: -.3, lu: .25 } : /rage|angry|bk_/i.test(an) ? MOOD.rage : /joy|cheer|fist/i.test(an) ? MOOD.joy : /swing|dive|slide/i.test(an) || (/pitch|throw/i.test(an) && u > .4 && u < .85) ? MOOD.grit : /catch|pickup/i.test(an) ? MOOD.catch : sprint ? MOOD.run : focus ? MOOD.focus : IDLE[Math.floor(Math.abs(Math.sin(Math.floor(t / 3.4) * 91.7 + sd)) * 997) % IDLE.length];
    const P = Object.assign({}, fx && fx.P), m = d.md || (d.md = {});
    for (const k of ['lu', 'll', 'ew', 'bY', 'bA', 'mO', 'mC', 'mT', 'mR', 'talk']) { m[k] = (m[k] || 0) + ((T[k] || 0) * amp - (m[k] || 0)) * Math.min(1, dt * (T === MOOD.pain || T === MOOD.grit ? 12 : 4.5)); P[k] = (P[k] || 0) + m[k]; }
    if (focus && !an && t % 5.5 < .7) { const e = Math.sin(Math.PI * (t % 5.5) / .7); P.mO += .16 * e; P.mR += .55 * e; }      // 出手／打擊前吐一口氣
    d.bk = (d.bk === undefined ? Math.random() * 3 : d.bk) - dt; if (d.bk < -.15) d.bk = Math.random() < .18 ? .12 : 1.6 + Math.random() * (focus ? 5 : 3.2);
    const blink = d.bk < 0 ? Math.sin(Math.PI * -d.bk / .15) : 0;
    return { P, base: (fx && fx.base) || {}, blink: Math.max(blink, (fx && fx.blink) || 0), gx: fx ? fx.gx : 0, gy: fx ? fx.gy : 0, tgy: fx ? fx.tgy : 0 };
  }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  function pose(r, d) {
    const now = performance.now(), dt = Math.min(.05, (now - d.t) / 1000); d.t = now;
    d.root.visible = shown(r.root); if (!d.root.visible) { if (E._hb === r && typeof ballMesh !== 'undefined') { ballMesh.traverse(m => m.layers.set(0)); E._hb = null; } return; }
    if (++d.n % 30 === 0) r.root.traverse(m => { if (m.isMesh && m.geometry !== shadowGeo && m.layers.mask === 1) { let p = m; while (p && p !== r.bat) p = p.parent; if (!p) { m.layers.set(31); d.hide.push(m); } } });
    const S = r.root.scale.y, O = r.root.position;
    d.root.position.copy(O); d.root.scale.setScalar(S);
    const w = (o, x, y, z) => o.localToWorld(V(x, y, z)).sub(O).divideScalar(S);
    const sm = (k, v, rate) => {      // v1.16.15：臨界阻尼彈簧（速度連續、有起步與收勢，不會一格就衝到新姿勢）
      const p = d.s[k]; if (!p || p.distanceTo(v) > 1.2) { d.s[k] = v.clone(); return v.clone(); }
      const fast = /swing|pitch|throw|catch|dive/i.test(r.anim ? r.anim.name : ''), om = (rate || 30) * (fast ? 2.2 : 1.25), ex = Math.exp(-om * dt), vel = p.vel || (p.vel = new THREE.Vector3());
      const x = p.clone().sub(v), tmp = vel.clone().addScaledVector(x, om).multiplyScalar(dt);
      vel.addScaledVector(tmp, -om).multiplyScalar(ex); p.copy(v).add(x.add(tmp).multiplyScalar(ex)); return p.clone(); };
    const b0 = w(r.body, 0, 0, 0), bf = w(r.body, 0, 0, 1).sub(b0).normalize(), bu = w(r.body, 0, 1, 0).sub(b0).normalize(), yaw = Math.atan2(bf.x, bf.z), upright = (bu.y > .85 || /pickup|throw|pitch/.test(r.anim ? r.anim.name : '')) && !(r.anim && /slide/.test(r.anim.name));
    if (d.hy === null) d.hy = d.cy = yaw;
    d.hy += wrap(yaw - d.hy) * Math.min(1, dt * 30); d.cy += wrap(yaw - d.cy) * Math.min(1, dt * 14);      // 髖先轉、肩後到
    const run = r.run > .1, hasBat = r.bat && shown(r.bat), breathe = Math.sin(d.bp + d.root.id) * (1 + d.tired * 2.2);
    const raw = d.legs.map(l => w(l.shoe, 0, 0, 0)), mid = raw[0].clone().add(raw[1]).multiplyScalar(.5);
    const feet = raw.map((f, i) => { const x = mid.x + (f.x - mid.x) * (run ? 1.1 : 1.7), z = mid.z + (f.z - mid.z) * (run ? 1.6 : 1.7); return sm('f' + i, V(x, Math.max(0, (f.y - .08) * 1.6), z)); });
    const mx = d.last ? r.root.position.x - d.last.x : 0, mz = d.last ? r.root.position.z - d.last.z : 0, v0 = d.v || 0;
    const moved = d.last ? Math.hypot(r.root.position.x - d.last.x, r.root.position.z - d.last.z) / S : 0; d.last = { x: r.root.position.x, z: r.root.position.z };
    if (dt > .001 && moved < 2) d.v = (d.v || 0) + (moved / dt - (d.v || 0)) * Math.min(1, dt * 10);
    const sprint = upright && !hasBat && (d.v || 0) > 1.5 && (!r.anim || /run/i.test(r.anim.name)), pace = Math.min(1, (d.v || 0) / 9);
    if (dt > .001) { const k = Math.min(1, dt * 7); d.acc += (Math.max(-25, Math.min(25, ((d.v || 0) - v0) / dt)) - d.acc) * k;      // 加速度與轉向
      let turnRate = 0; if (moved > .01 && moved < 2) { const h = Math.atan2(mx, mz); if (d.head0 !== null) turnRate = Math.max(-6, Math.min(6, wrap(h - d.head0) / dt)); d.head0 = h; } else d.head0 = null; d.turn += (turnRate - d.turn) * k; }
    d.tired = Math.max(0, Math.min(1, d.tired + (sprint ? dt * .28 : -dt * .085))); d.bp += dt * (1.45 + d.tired * 6.5);      // 跑完會喘
    d.ph = (d.ph || 0) + Math.min(moved, .6) * (Math.PI / (.55 + .55 * pace));
    const F = V(Math.sin(d.hy), 0, Math.cos(d.hy)), Rt = V(F.z, 0, -F.x);
    const anchor = d.legs.map(l => w(l.src, 0, 0, 0)), sideOf = i => anchor[i].clone().sub(anchor[1 - i]).dot(Rt) > 0 ? 1 : -1;      // 左右以髖部掛點判斷，雙腳交叉時不互換
    if (sprint) for (let i = 0; i < 2; i++) { const q = (((d.ph + i * Math.PI) / (Math.PI * 2)) % 1 + 1) % 1, A = .38 * (.55 + .55 * pace), k = (q - .38) / .62, z = q < .38 ? A * (1 - 2 * q / .38) : A * (2 * ease(k) - 1), y = q < .38 ? 0 : Math.sin(Math.PI * Math.pow(k, .7)) * (.16 + .4 * pace); feet[i] = V(mid.x, y, mid.z).addScaledVector(F, z).addScaledVector(Rt, sideOf(i) * .09); d.s['f' + i] = feet[i].clone(); }
    if (!upright) d.legs.forEach((l, i) => { const v = raw[i].clone().sub(w(l.src, 0, 0, 0)).multiplyScalar(1.6).add(w(r.body, 0, .6, 0)); v.y = Math.max(.04, v.y); feet[i] = sm('f' + i, v); });
    let hip;
    if (upright) { const low = Math.min(feet[0].y, feet[1].y), sp = Math.hypot(feet[0].x - feet[1].x, feet[0].z - feet[1].z) / 2; hip = V(mid.x, Math.sqrt(Math.max(.4, .972 - sp * sp)) + low - (run ? 0 : .02) + breathe * .004, mid.z); }
    else { hip = w(r.body, 0, .6, 0); hip.y = Math.max(.16, hip.y); }
    if (sprint) hip.set(mid.x, .95 + Math.abs(Math.sin(d.ph)) * .05 * pace, mid.z);
    if (r.anim && /slide/.test(r.anim.name)) { const dy = Math.max(0, Math.min(hip.y - .2, feet[0].y - .05, feet[1].y - .05)); hip.y -= dy; feet.forEach(f => f.y -= dy); }      // 滑壘貼地
    const still = upright && !run && !sprint && !hasBat && (d.v || 0) < .3 && !r.anim;
    if (still) hip.addScaledVector(Rt, Math.sin(now / 1900 + d.fc.seed) * .016);      // 待機重心左右轉移
    { const want = hip.y; hip = sm('hip', hip, 24);      // 重心用彈簧：落地、急停有自然的下沉回彈
      if (upright && d.hipY !== null && Math.abs(want - d.hipY) < .5) { d.hipV += ((want - d.hipY) * 380 - d.hipV * 27) * dt; d.hipY += d.hipV * dt; hip.y = d.hipY; } else { d.hipY = hip.y; d.hipV = 0; } }
    const lean = upright ? (sprint ? .14 + .24 * pace : run ? .3 : .17 + (still ? d.tired * .09 : 0)) + Math.max(-.2, Math.min(.16, d.acc * .014)) : 0, bank = upright && d.head0 !== null && (d.v || 0) > 2 ? Math.max(-.16, Math.min(.16, d.turn * d.v * .006)) : 0, hd0 = d.head0 || 0,
      up = sm('up', upright ? V(Math.sin(d.cy) * lean + bu.x * .5 + Math.cos(hd0) * bank, 1, Math.cos(d.cy) * lean + bu.z * .5 - Math.sin(hd0) * bank).normalize() : bu, 20).normalize();
    const ballW = typeof ballMesh !== 'undefined' && ballMesh.visible ? ballMesh.position.clone().sub(O).divideScalar(S) : null;
    const an = r.anim ? r.anim.name : '', u = r.anim && r.anim.dur > 0 ? Math.min(1, r.anim.t / r.anim.dur) : 0;
    let cyA = d.cy, hyA = d.hy, M = null;
    if (an !== d.lastAn) { d.lastAn = an; d.tr = 1; } d.tr = Math.max(0, (d.tr || 0) - dt / .25); const soft = /swing|pitch|throw|catch/i.test(an) ? 1 - d.tr * .45 : 1 - d.tr * .7;
    const gp = r.glove && r.glove.visible && r.glove.parent, fd = E.F && Object.values(E.F).find(f => f.rig === r), phase = typeof G !== 'undefined' ? G.phase : '';
    const y0 = r.root.rotation.y, F0 = V(Math.sin(y0), 0, Math.cos(y0)), R0 = V(F0.z, 0, -F0.x);
    { const tot = typeof G !== 'undefined' && G.score ? G.score[0] + G.score[1] : 0, outs = typeof G !== 'undefined' ? G.outs || 0 : 0, scored = d.tot !== undefined && tot > d.tot, out = d.outs !== undefined && outs > d.outs;
      if (scored || out) d.react = { k: !!fd !== scored ? 'joy' : 'sad', big: scored, t: -Math.random() * .4, v: Math.floor(Math.random() * 3) };      // 每人反應時間與方式不同
      d.tot = tot; d.outs = outs; if (d.react && (d.react.t += dt) > (d.react.big ? 3.2 : 2)) d.react = null; }
    const re = d.react && d.react.t > 0 && !an ? d.react : null;
    const catching = upright && !hasBat && !sprint && !run && (/^(crouch|cset)$/.test(an) || (fd && E.F && fd === E.F.C && !an && (phase === 'pre' || phase === 'windup')));
    if (catching) {      // 捕手蹲捕：臀部下沉、雙膝外開、手套伸向前方當目標、空手收在身後
      const gs = gp && w(gp, 0, 0, 0).sub(w(r.body, 0, 0, 0)).dot(Rt) > 0 ? 1 : -1, P = (x, y, z) => R0.clone().multiplyScalar(x).addScaledVector(F0, z).add(V(0, y, 0)), near = ballW && ballW.distanceTo(P(0, .7, .45)) < .9 ? ballW : null;
      M = { hip: P(0, .46, -.14), lean: .42, splay: .85, h: i => (i ? 1 : -1) === gs ? (near || P(gs * .08, .7, .5)).clone() : P(-gs * .2, .42, -.22) };
      feet[0] = P(sideOf(0) * .27, 0, .02); feet[1] = P(sideOf(1) * .27, 0, .02); cyA = hyA = y0;
    } else if (gp && !hasBat && !sprint && upright) {
      const gs = gp === r.armL || gp === r.armR ? (w(gp, 0, 0, 0).sub(w(gp === r.armL ? r.armR : r.armL, 0, 0, 0)).dot(Rt) > 0 ? 1 : -1) : 1, sT = -gs, T = sT > 0 ? 1 : 0, P = (x, y, z) => R0.clone().multiplyScalar(sT * x).addScaledVector(F0, z).add(V(0, y, 0));
      const mound = fd && E.F.P === fd, set = mound && !an && (phase === 'pre' || phase === 'windup');
      const ready = fd && !mound && fd !== E.F.C && !an && !run && !fd.hasBall && phase === 'windup';
      M = motion({ an, u, P, feet, lead: sideOf(0) === gs ? 0 : 1, T, set, ready, B: ballW, G0: ballW && ballW.distanceTo(P(0, 1.1, .3)) < 1.3 ? ballW : null, sideOf });
      if (M.turn !== undefined) cyA = hyA = y0 + sT * 1.5708 * M.turn;
    } else if (hasBat && upright && !run && (d.v || 0) < .35 && E.F && E.F.P) {      // 打擊：屈膝重心、跨步、蹬轉後腳
      const pp = E.F.P.rig.root.position.clone().sub(O).divideScalar(S).setY(0).normalize(), sw = /swing/.test(an), li = feet[0].dot(pp) > feet[1].dot(pp) ? 0 : 1, st = sw ? Math.sin(Math.PI * Math.min(1, u / .5)) : 0, rot = sw ? ease(Math.max(0, Math.min(1, (u - .15) / .35))) : 0;
      feet[li].addScaledVector(pp, .14 + .12 * ease(Math.min(1, u * 3))); feet[li].y += st * .05; feet[1 - li].addScaledVector(pp, -.14); feet[1 - li].y += rot * .07; hip.y -= .07; hip.addScaledVector(pp, -.05 + .14 * rot);
    } else if (/slide/.test(an)) {      // 滑壘：前腿伸直、後腿屈膝收在下面、上身後仰、雙手抬起
      const v = key([[0, .9, .3, 0], [.16, .24, -1.1, 1], [.66, .22, -1.2, 1], [1, .9, .15, 0]], u), k = v[3], P = (x, y, z) => R0.clone().multiplyScalar(x).addScaledVector(F0, z).add(V(0, y, 0));
      M = { hip: P(0, v[1], 0), lean: v[2], turn: 0, h: i => P((i ? 1 : -1) * .42, .9 - .35 * (1 - k) + .15 * k, -.15) }; cyA = hyA = y0;
      feet[0] = P(.1, .05 * k, .15 + .75 * k); feet[1] = P(-.1 - .22 * k, .03 * k, -.1 + .4 * k);
    } else if (!upright && /dive/.test(an) && gp) {      // 撲接：手套臂全伸、另一手撐地緩衝
      const gi = w(gp, 0, 0, 0).sub(hip).dot(Rt) > 0 ? 1 : 0;
      feet.forEach((f, i) => { f.copy(hip).addScaledVector(up, -.8).addScaledVector(Rt, sideOf(i) * .16); f.y = Math.max(.05, f.y + (i ? .1 : 0)); d.s['f' + i] = f.clone(); });      // 撲接時雙腿自然拖在身後
      M = { h: i => spine(.5).addScaledVector(up, i === gi ? .62 : .28).add(V(0, i === gi ? .04 : -.25, 0)).addScaledVector(Rt, (i ? 1 : -1) * (i === gi ? .12 : .36)) };
    }
    if (!M && upright && !run && !sprint && !hasBat && !r.anim && gp && (d.v || 0) < .3) {
      const gi = w(gp, 0, 0, 0).sub(hip).dot(Rt) > 0 ? 1 : 0, gs = gi ? 1 : -1, t = now / 1000 + d.fc.seed * 3, q = (t % 7.5) / 2.2, e = q < 1 ? Math.min(1, Math.sin(Math.PI * q) * 1.8) : 0, kind = Math.floor(t / 7.5) % 6, at = (x, y, z) => R0.clone().multiplyScalar(x).addScaledVector(F0, z).add(V(0, y, 0));
      if (d.tired > .55) { M = { hip: at(0, .84, -.1), lean: .7, h: i => V(mid.x, .56, mid.z).add(at((i ? 1 : -1) * .17, 0, .2)) }; }      // 累了：雙手撐膝喘氣
      else if (e > 0 && kind === 3) feet[1 - gi].addScaledVector(F0, e * (.12 + .1 * Math.sin(t * 9))).y += e * .03;      // 鞋尖撥土
      else if (e > 0) M = { h: (i, cur) => { const bare = i !== gi; let to = cur;
        if (kind === 0 && bare) to = hp.clone().addScaledVector(cf, .17).addScaledVector(cx, -gs * .05).addScaledVector(up, .08);      // 扶帽簷
        if (kind === 1) to = spine(.34).addScaledVector(cf, .27).addScaledVector(cx, bare ? gs * .03 - gs * .1 * Math.abs(Math.sin(t * 8)) : gs * .08);      // 拍手套
        if (kind === 2 && bare) to = cur.clone().addScaledVector(cf, Math.sin(t * 17) * .07).addScaledVector(cx, Math.cos(t * 13) * .04);      // 甩手放鬆
        if (kind === 4) to = spine(.12).addScaledVector(cx, (i ? 1 : -1) * .2);      // 扠腰
        if (kind === 5) to = spine(.72).addScaledVector(cx, (i ? 1 : -1) * .1).addScaledVector(cf, .06 + Math.sin(t * 3) * .03);      // 舉手伸展
        return cur.clone().lerp(to, e); } };
    }
    if (re && upright && !run && !sprint && !hasBat && (d.v || 0) < .3) {
      const env = Math.min(1, re.t * 4, ((re.big ? 3.2 : 2) - re.t) * 3);
      M = { h: (i, cur) => { let to = cur; const k = i ? 1 : -1;
        if (re.k === 'joy') { if (re.big && re.v === 0) to = spine(.86).addScaledVector(cx, k * .24);      // 雙手高舉
          else if (re.v === 2) to = spine(.4).addScaledVector(cf, .3).addScaledVector(cx, k * (.03 + .09 * Math.abs(Math.sin(re.t * 11))));      // 拍手
          else if (i) to = spine(.52 + .14 * Math.abs(Math.sin(re.t * 9))).addScaledVector(cf, .24).addScaledVector(cx, .2); }      // 握拳振臂
        else to = re.v ? spine(.12).addScaledVector(cx, k * .2) : cur.clone().addScaledVector(cf, .05);      // 扠腰或垂手
        return cur.clone().lerp(to, env); } };
    }
    if (M && M.hip) { hip = sm('mh', M.hip, 30 * soft); up.copy(sm('mu', V(F0.x * M.lean, 1, F0.z * M.lean).normalize(), 24).normalize()); feet.forEach((f, i) => d.s['f' + i] = f.clone()); d.hipY = hip.y; }
    const basis = a => { const f = upright || (M && M.hip) ? V(Math.sin(a), 0, Math.cos(a)) : bf.clone(), x = up.clone().cross(f).normalize(); return [x, x.clone().cross(up).normalize()]; };
    { // v1.16.16：投球／揮棒／守備／跑壘的發力層（髖先轉、肩後到；重心下沉與前移）
      const st = (a, b) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k); };
      let th = 0, tc = 0, cr = 0, ln = 0;      // 髖轉、肩轉、下沉、前傾
      if (/pitch|throw/i.test(an)) {
        const s = d.ti === 0 ? -1 : 1, P0 = /pitch/i.test(an), r0 = P0 ? .42 : .2, r1 = P0 ? .64 : .55, out = 1 - st(.82, 1);
        th = s * (.35 * st(0, r0 * .6) - .65 * st(r0, r1 - .08)) * out;
        tc = s * (.65 * st(0, r0 * .7) - 1.2 * st(r0 + .08, r1 + .06)) * out;
        cr = (P0 ? .11 : .06) * st(r0, r1) * out; ln = (.08 * -st(0, r0) + .46 * st(r0 + .06, r1 + .12)) * out;
      } else if (/swing/i.test(an) && E.F && E.F.P) {
        const p = E.F.P.rig.root.position, dir = Math.sign(Math.sin(Math.atan2(p.x - O.x, p.z - O.z) - y0)) || 1, out = 1 - st(.85, 1);
        th = dir * (-.22 * st(0, .14) + .68 * st(.12, .36)) * out;
        tc = dir * (-.45 * st(0, .16) + 1.0 * st(.22, .52)) * out;
        cr = .07 * st(.05, .3) * out; ln = .1 * st(.1, .35) * out;
      } else if (/pickup/i.test(an)) { const e = Math.sin(Math.PI * u); cr = .2 * e; ln = .4 * e; }
      else if (/catch/i.test(an)) { const e = Math.sin(Math.PI * Math.min(1, u * 1.3)); cr = .08 * e; ln = .12 * e; }
      else if (fd && E.F.P !== fd && fd !== E.F.C && !an && !run && !fd.hasBall && phase === 'windup') { cr = .13; ln = .24; }
      else if (sprint) ln = .1 + .14 * Math.min(1, pace);
      const q = 1 - Math.exp(-dt * 18), go = (k, v) => (d[k] = (d[k] || 0) + (v - (d[k] || 0)) * q);
      hyA += go('pTh', th); cyA += go('pTc', tc); hip.y = Math.max(.3, hip.y - go('pCr', cr));
      up.addScaledVector(F0, go('pLn', ln)).normalize();
    }
    const twist = sprint ? Math.sin(d.ph) * .16 * pace : 0;      // 跑步時肩膀與髖反向扭轉
    const [cx, cf] = basis(cyA + twist), [hx, hf] = basis(hyA - twist * .5);
    const spine = (h) => hip.clone().addScaledVector(up, h * .95);
    // 軀幹：臀→腰→胸→肩一體成形，扭轉量逐圈漸變
    const H = [-.14, -.09, -.01, .07, .11, .16, .22, .29, .36, .43, .5, .56, .61, .65, .67], RX = [.02, .128, .166, .158, .154, .15, .158, .175, .196, .216, .225, .205, .15, .075, .05], RZ = [.02, .092, .12, .112, .108, .106, .112, .124, .134, .136, .128, .112, .09, .065, .045];
    for (let i = 0; i < H.length; i++) { const k = Math.min(1, Math.max(0, H[i] / .45)), x = hx.clone().lerp(cx, k).normalize(); const z = x.clone().cross(up).normalize(), bl = d.belly * Math.exp(-Math.pow((H[i] - .15) / .12, 2)) * .2; ring(d.torso, i, spine(H[i]).addScaledVector(z, bl * .55), x, z, RX[i] * d.w * (1 + bl), RZ[i] * d.w * (H[i] > .25 && H[i] < .5 ? 1 + breathe * .015 : 1) + bl * .55); }
    d.torso.geometry.attributes.position.needsUpdate = true; d.torso.geometry.computeVertexNormals();
    const neck = spine(.63); d.neck.position.copy(neck).addScaledVector(up, .05); d.neck.quaternion.setFromUnitVectors(UP, up);
    const flat = (o, h, f, tilt) => { o.position.copy(spine(h)).addScaledVector(cf, f); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(cx, up, cf)); if (tilt) o.rotateX(tilt); };
    flat(d.collar, .648, .004, Math.PI / 2 - .2); if (d.chain) flat(d.chain, .6, .05, Math.PI / 2 - .75);
    d.buckle.position.copy(spine(.09)).addScaledVector(hf, .108 * d.w + d.belly * .11); d.buckle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hx, up, hf));
    if (d.vest) { d.vest.position.copy(spine(.3)); d.vest.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(cx, up, cf)); }
    const hp = neck.clone().addScaledVector(up, .168).addScaledVector(cf, .02);
    let tgt = ballW; if (!tgt) { const other = o => o && o.rig && o.rig !== r ? o.rig.root.position.clone().sub(O).divideScalar(S).setY(1.5) : null; tgt = other(E.F.P) || other(E.bat) || hp.clone().add(cf); }
    d.head.position.copy(hp); d.head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(cx, up, cf));
    const turn = Math.max(-1.3, Math.min(1.3, wrap(Math.atan2(tgt.x - hp.x, tgt.z - hp.z) - cyA))); d.hy2 = (d.hy2 || 0) + (turn - (d.hy2 || 0)) * Math.min(1, dt * 10); d.head.rotateY(d.hy2);
    const look = Math.max(-.22, Math.min(.5, Math.atan2(tgt.y - hp.y, Math.hypot(tgt.x - hp.x, tgt.z - hp.z) + .3))); d.hx2 = (d.hx2 || 0) + (look - (d.hx2 || 0)) * Math.min(1, dt * 8); if (re && re.k === 'sad') { d.head.rotateX(.34 * Math.min(1, re.t * 3)); d.head.rotateY(Math.sin(re.t * 6) * .16); } else if (!an && !run && !ballW) d.head.rotateY(Math.pow(Math.sin(now / 2900 + d.fc.seed * 5), 7) * .5);
    d.head.rotateX(-d.hx2 + Math.sin(now / 1700 + d.fc.seed * 3) * .025); d.head.rotateZ(Math.sin(now / 2600 + d.fc.seed) * .035);      // 抬頭看高飛球
    // 視線：球在臉前方就盯球，否則沿用原版表情系統的眼神
    const fx = r.fx; let gx = fx ? fx.gx * .7 : Math.sin(now / 1700 + d.fc.seed) * .25, gy = fx ? fx.gy * .7 : 0;
    { const v = tgt.clone().sub(hp).applyQuaternion(d.head.quaternion.clone().invert()); const down = fx && fx.tgy < -.7; if (!down && v.z > .1) { gx = Math.atan2(v.x, v.z) / .5; gy = Math.atan2(v.y, Math.hypot(v.x, v.z)) / .45; } }
    d.gx += (gx - d.gx) * Math.min(1, dt * 18); d.gy += (gy - d.gy) * Math.min(1, dt * 18);
    const camD = typeof camera !== 'undefined' ? camera.position.distanceTo(r.root.position) : 0;
    d.fc.lod(camD > 16);
    if (camD < 34 || !d.faced) { d.faced = 1; if (!(d.sac > now)) { d.sac = now + 500 + Math.random() * 1500; d.sx = (Math.random() - .5) * .22; d.sy = (Math.random() - .5) * .12; }
      d.fc.anim(mood(d, fx, an || (re ? re.k : ''), u, sprint, hasBat || (fd && E.F.P === fd && (phase === 'pre' || phase === 'windup')), now, dt), dt, now, { gx: d.gx + d.sx, gy: d.gy + d.sy, pant: d.tired > .35 ? (d.tired - .35) * .3 * (.6 + .4 * Math.sin(now / 160)) : 0, sweat: d.tired > .5 ? d.tired : 0 }); }
    // 手臂
    const effort = !!(r.anim && /throw|pitch|swing|catch|dive|cheer|joy|rage/i.test(r.anim.name)), shY = .49 + breathe * .006 - (re && re.k === 'sad' ? .022 : 0) + (effort ? .012 : 0);
    const sh = [spine(shY).addScaledVector(cx, -.215 * d.w), spine(shY).addScaledVector(cx, .215 * d.w)];
    const src = d.arms.slice().sort((a, b) => w(a.src, 0, 0, 0).dot(cx) - w(b.src, 0, 0, 0).dot(cx));
    let grip = null;
    if (hasBat) {
      const mesh = r.batTilt.children[0].children[0]; if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox, knob = w(mesh, 0, bb.min.y, 0), dir = w(mesh, 0, bb.max.y, 0).sub(knob).normalize();
      if (!d.lead && E.F.P) { const p = E.F.P.rig.root.position.clone().sub(O).divideScalar(S); d.lead = sh[0].distanceTo(p) < sh[1].distanceTo(p) ? 1 : 2; }
      if (!r.anim) dir.applyAxisAngle(up, Math.sin(now / 410 + d.fc.seed) * .06).applyAxisAngle(cf, Math.sin(now / 270 + d.fc.seed) * .06);      // 打擊預備晃棒
      const g1 = knob.clone().addScaledVector(dir, .075), g2 = knob.clone().addScaledVector(dir, .17);
      [g1, g2].forEach((g, n) => { const s0 = sh[d.lead === 2 ? 1 - n : n], fix = reach(s0, g, .6).clone().sub(g); g1.add(fix); g2.add(fix); knob.add(fix); });      // 搆不到時整支棒往身體收，手不離棒
      d.bat.position.copy(knob); d.bat.quaternion.setFromUnitVectors(UP, dir); d.bat.scale.y = r.batBroken ? .4 : 1; grip = { dir, t: d.lead === 2 ? [g2, g1] : [g1, g2] };
    }
    if (d.bat) d.bat.visible = !!hasBat;
    const an0 = r.anim ? r.anim.name : '', au0 = r.anim && r.anim.dur > 0 ? r.anim.t / r.anim.dur : 0;
    const fielder = E.F && Object.values(E.F).find(f => f.rig === r), mound = E.F && E.F.P && E.F.P.rig === r && typeof G !== 'undefined' && (G.phase === 'pre' || G.phase === 'windup');
    let holding = /pitch|windup/i.test(an0) ? au0 < .62 : !!((fielder && fielder.hasBall) || (mound && !/throw|pitch|windup/i.test(an0)));
    if (holding && ballW && !mound && ballW.distanceTo(spine(.3)) > 1.8) holding = false;      // 球已離手飛出
    const inGlove = holding && !mound && !/throw|pitch|windup/i.test(an0);
    if (typeof ballMesh !== 'undefined') { if (holding) { ballMesh.traverse(m => m.layers.set(31)); E._hb = r; } else if (E._hb === r) { ballMesh.traverse(m => m.layers.set(0)); E._hb = null; } }
    d.buttons.forEach(b => { const h = b.userData.h, k = Math.min(1, h / .45), z = hx.clone().lerp(cx, k).normalize().cross(up).normalize(); b.position.copy(spine(h)).addScaledVector(z, (h < .25 ? .11 : .133) * d.w + (h < .25 ? d.belly * .08 : 0)); });
    src.forEach((a, i) => {
      const has = !!r.glove && r.glove.visible && r.glove.parent === a.src; a.gl.visible = has; a.hd.visible = !has;
      let t, run2 = null;
      if (grip) t = grip.t[i];
      else {
        const s0 = w(a.src, 0, 0, 0), h0 = a.src._fa ? w(a.src._fa, 0, -.27, 0) : w(a.src, 0, -.52, 0);
        t = sh[i].clone().add(h0.sub(s0).multiplyScalar(1.25));
        if (has && ballW) { const g = w(r.glove, 0, 0, 0), k = Math.min(1, Math.max(0, (1.9 - g.distanceTo(ballW)) / .6)); if (k > 0) t.lerp(g, k); }      // 接近球時平滑伸向手套位置
        if (sprint) { const k = i ? 1 : -1, li = sideOf(0) === k ? 0 : 1, sw = -Math.sin(d.ph + li * Math.PI), a1 = sw * (.45 + .6 * pace), a2 = a1 + 1.45 + Math.max(0, sw) * .25;      // 跑步擺臂：手肘彎約 90 度前後擺
          const el = sh[i].clone().addScaledVector(F, Math.sin(a1) * .32).addScaledVector(up, -Math.cos(a1) * .32).addScaledVector(cx, k * .05); t = el.clone().addScaledVector(F, Math.sin(a2) * .29).addScaledVector(up, -Math.cos(a2) * .29); run2 = el; }
        t.y = Math.max(.04, t.y); t = reach(sh[i], sm('h' + i, M && M.h ? M.h(i, t) : t, 34 * soft), .61);
      }
      const e = sm('e' + i, run2 || ik(sh[i], t, .33, .3, (M && M.pole && M.pole(i)) || cx.clone().multiplyScalar(i ? .8 : -.8).add(V(0, -1, 0)).addScaledVector(cf, -.35)), 40 * soft);
      a.shoulder.position.copy(sh[i]).lerp(e, .09).addScaledVector(cx, i ? -.012 : .012); a.shoulder.quaternion.setFromUnitVectors(UP, sh[i].clone().sub(e).normalize()); a.shoulder.scale.set(.067 * d.w, .088, .067 * d.w);
      limb(a.mesh, sh[i], e, t.clone().lerp(e, .12), R_ARM, cf, d.w * d.aw);
      a.hand.position.copy(t);
      a.ball.visible = holding && (inGlove ? has : !has); if (!has) { d.throwHand = a.hand; d.ti = i; }
      if (has) a.ball.position.set((i ? 1 : -1) * .022, -.085, .048); else a.ball.position.set(0, -.066, .046);
      { const y = (grip ? grip.dir.clone() : e.clone().sub(t)).normalize(), side = i ? 1 : -1, z = has ? cf.clone().addScaledVector(cx, -side * .45) : cx.clone().multiplyScalar(-side).addScaledVector(cf, .15);      // 掌心朝內、手套口朝前
        z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-4) z.copy(cf).addScaledVector(y, -cf.dot(y)); z.normalize();
        if (grip) { const x = grip.dir.clone(), gy = e.clone().sub(t); gy.addScaledVector(x, -gy.dot(x)).normalize(); y.copy(gy); z.copy(x).cross(gy).normalize(); }      // 指節橫向包住握把
        a.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); a.hd.scale.x = a.gl.scale.x = side > 0 ? 1 : -1; }
      if (grip) a.hand.position.copy(t).sub(V(0, -.046, .03).applyQuaternion(a.hand.quaternion));
      const an = r.anim ? r.anim.name : '', au = r.anim && r.anim.dur > 0 ? Math.min(1, r.anim.t / r.anim.dur) : 0;
      const curl = grip ? 1.5 : a.ball.visible && !has ? .8 : /pitch|throw|windup/i.test(an) ? (au > .55 ? .08 : 1) : /slide|dive|shrug|surprise/i.test(an) ? .12 : /pain|hbp|writhe|rage|angry|fist|joy|cheer|bk_/i.test(an) ? 1.4 : sprint ? .95 : .34 + Math.sin(now / 1300 + i * 2 + d.fc.seed) * .1;
      a.curl += (curl - a.curl) * Math.min(1, dt * 14); a.joints.forEach((j, n) => j.rotation.x = -a.curl * (n % 2 ? .95 : .62) * (.9 + (n >> 1) * .06)); a.th.rotation.z = .55 - a.curl * .28;
      const near = ballW ? Math.max(0, 1 - a.hand.position.distanceTo(ballW) / .7) : 0, shut = /catch|pickup|tag/i.test(an) ? (au > .45 ? 1 : .05) : near > .55 ? 1 : .28;      // 手套：迎球張開、接到後收攏
      a.shut += (shut - a.shut) * Math.min(1, dt * 20); a.mitt.forEach(m => m.rotation.x = -a.shut * .95);
    });
    if (d.flap) d.flap.position.x = d.lead === 2 ? .122 : -.122;
    // 腿
    const order = sideOf(0) > 0 ? [1, 0] : [0, 1];
    order.forEach((fi, i) => {
      const l = d.legs[fi], h = hip.clone().addScaledVector(hx, i ? .088 : -.088).addScaledVector(up, -.04), ank = feet[fi].clone().add(V(0, .09, 0));
      const k = sm('k' + fi, ik(h, reach(h, ank, .945), .485, .47, hf.clone().addScaledVector(hx, (i ? 1 : -1) * ((M && M.splay) || .25))), 40);
      limb(l.mesh, h, k, reach(h, ank, .945), R_LEG, hx, d.w * d.lw, hf); l.foot.position.copy(feet[fi]); l.foot.rotation.y = hyA + (i ? .12 : -.12);
      const toe = upright ? Math.min(.75, Math.max(0, feet[fi].y - .02) * 1.7) * (sprint && Math.sin(d.ph + fi * Math.PI) > .35 ? -.35 : 1) : 0; l.foot.rotation.x += (toe - l.foot.rotation.x) * Math.min(1, dt * 22);      // 離地時腳尖下壓，跨步著地前勾起
      if (l.guard) { l.guard.position.copy(k).lerp(ank, .48).addScaledVector(hf, .02); l.guard.quaternion.setFromUnitVectors(UP, k.clone().sub(ank).normalize()); l.guard.scale.y = .4; }
    });
    d.root.updateMatrixWorld(true);
  }
  function drop(r, d, restore) { if (E._hb === r && typeof ballMesh !== 'undefined') { ballMesh.traverse(m => m.layers.set(0)); E._hb = null; } scene.remove(d.root); d.root.traverse(m => { if (m.isMesh && m.geometry.index && m.geometry.groups.length > 1 && m.geometry !== CYL && m.geometry !== BRIM) m.geometry.dispose(); }); d.own.forEach(x => x.dispose()); if (restore) for (const m of d.hide) m.layers.set(0); live.delete(r); }
  const seg = document.getElementById('lookSeg');
  const sw = document.createElement('button'); sw.id = 'lookSwitch'; sw.type = 'button'; sw.className = 'abtn'; sw.title = '切換球員外觀';
  sw.onclick = () => { set(look === 'real' ? 'cute' : 'real'); sw.blur(); }; (document.getElementById('actMore') || document.createElement('div')).appendChild(sw);      // v1.16.13：收進「☰ 更多」選單

  function sync() { if (sw) sw.textContent = look === 'real' ? '👤 球員風格：寫實版' : '🧸 球員風格：可愛版'; if (seg) [...seg.children].forEach(b => b.classList.toggle('on', b.dataset.l === look)); }
  function set(v) { look = v === 'real' ? 'real' : 'cute'; try { localStorage.setItem('cpbl_look', look); } catch (e) { } if (look === 'cute') for (const [r, d] of live) drop(r, d, true); sync(); }
  if (seg) seg.addEventListener('click', e => { const b = e.target.closest('button[data-l]'); if (b) { set(b.dataset.l); b.blur(); } });
  sync();
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function () { if (before) before.apply(this, arguments); tick(); };
  function tick() {
    if (look !== 'real' || typeof E === 'undefined' || !E || !E.F) return;
    for (const c of scene.children) { const r = c.userData.rig; if (r && !live.has(r) && !r._noReal) try { if (!build(r)) r._noReal = true; } catch (e) { r._noReal = true; console.warn('[look]', e.stack); } }
    for (const [r, d] of live) { if (r.root.parent !== scene) drop(r, d, true); else try { pose(r, d); } catch (e) { console.warn('[look]', e.stack); drop(r, d, true); r._noReal = true; } }
  };
  // v1.16.14：寫實版比賽球縮小；出手瞬間球從寫實模型的投球手離開
  const bigGeo = ballMesh.geometry, smallGeo = new THREE.SphereGeometry(BALL_R * .42, 14, 10);
  let rel = null, off = null, t0 = 0; const _h = new THREE.Vector3();
  function ballFix() {
    const real = look === 'real', g = real ? smallGeo : bigGeo; if (ballMesh.geometry !== g) ballMesh.geometry = g;
    const P = typeof E !== 'undefined' && E && E.F && E.F.P, d = real && P && live.get(P.rig);
    if (!d || PL || !d.throwHand) { rel = off = null; return; }
    if (E._hb === P.rig) { d.root.updateMatrixWorld(true); rel = d.throwHand.getWorldPosition(_h).clone(); off = null; return; }
    if (rel && G.phase === 'flight' && ballMesh.visible) { if (!off) { off = rel.clone().sub(ballMesh.position); t0 = performance.now(); if (off.length() > 2.5) off.set(0, 0, 0); }
      const k = 1 - (performance.now() - t0) / 200; if (k > 0) { ballMesh.position.addScaledVector(off, k); ballMesh.updateMatrixWorld(); } else rel = off = null; }
  }
  { const r0 = scene.onBeforeRender; scene.onBeforeRender = function () { r0.apply(this, arguments); try { ballFix(); } catch (e) { console.warn('[look-ball]', e); } }; }
  // 接殺後拿在手上的球不畫到貼地，避免看起來像落地
  { const up = updatePlay; updatePlay = function () { const r = up.apply(this, arguments); if (PL && PL.state === 'held' && PL.plan && PL.plan.air && ballMesh.position.y < .5) ballMesh.position.y = .5; return r; }; }
  window.PLAYERLOOK = { tick, set, get: () => look, count: () => live.size };
})();
