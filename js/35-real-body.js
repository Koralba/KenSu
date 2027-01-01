/* 35-real-body.js ｜ v1.17.0 寫實版球員引擎：雕塑人體（骨架蒙皮）、球衣與臉部貼圖、皮膚／布料著色、三段細節層級。
   由 36-player-look.js 提供每幀姿勢；模型資料 35-real-data.js 只在切到「寫實版」時才下載（可愛版不受影響）。
   模型來源：tools/realbody/（Python 雕塑＋烘焙）。只做畫面，不影響判定 */
(function () {
  'use strict';
  if (typeof THREE === 'undefined' || typeof scene === 'undefined') return;
  const T = THREE, RB = window.REALBODY = { ready: false, state: 0, players: new Set(), stat: {} }, cbs = [];
  let D = null, BIN = null, Zt = null, scalpC = null, normalTex = null, cavC = null, NB = 0, BX = null;
  const TOUCH = typeof IS_TOUCH !== 'undefined' ? IS_TOUCH : 'ontouchstart' in window, lvl = () => typeof GFX !== 'undefined' ? GFX.level : 'high';
  const texN = () => lvl() === 'low' ? 512 : TOUCH || lvl() === 'mid' ? 768 : 1024;
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
  const rng = s => { let n = s >>> 0 || 1; return (a, b) => { n ^= n << 13; n >>>= 0; n ^= n >> 17; n ^= n << 5; n >>>= 0; return a + (b - a) * (n / 4294967296); }; };
  const hash = s => { let n = 2166136261; for (const ch of String(s)) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0; return n; };
  const C = h => new T.Color(h), css = c => '#' + c.getHexString(), lum = h => { const c = C(h); return .3 * c.r + .59 * c.g + .11 * c.b; };

  /* ── 1. 載入與解碼 ── */
  RB.load = cb => {
    if (RB.ready) { if (cb) cb(); return; } if (cb) cbs.push(cb); if (RB.state) return; RB.state = 1;
    const go = () => { try { decode(); } catch (e) { RB.state = -1; console.warn('[real-body]', e); } };
    if (window.REAL_DATA) return go();
    const s = document.createElement('script'); s.src = 'js/35-real-data.js'; s.onload = go; s.onerror = () => { RB.state = 0; console.warn('[real-body] 模型資料下載失敗，稍後重試'); }; document.head.appendChild(s);
  };
  function decode() {
    D = window.REAL_DATA; const t = atob(D.bin), n = t.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = t.charCodeAt(i); BIN = u.buffer; D.bin = null;
    Zt = new Int16Array(BIN, D.face.o, D.face.nx * D.face.ny);
    NB = D.bones.length; BX = new Float32Array(NB * 12);      // 靜止姿勢的反矩陣：三軸＋各軸上的原點投影
    D.bones.forEach((m, i) => { for (let k = 0; k < 3; k++) { const a = [m[k], m[4 + k], m[8 + k]]; BX.set([a[0], a[1], a[2], a[0] * m[3] + a[1] * m[7] + a[2] * m[11]], i * 12 + k * 4); } });
    { const s = D.scalp, a = new Uint8Array(BIN, s.o, s.w * s.h); scalpC = canvas(s.w, s.h); const g = scalpC.getContext('2d'), im = g.createImageData(s.w, s.h); for (let i = 0; i < a.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = a[i]; } g.putImageData(im, 0, 0); }
    const done = () => { RB.state = 2; RB.ready = true; cbs.splice(0).forEach(f => f()); }, im = new Image();
    im.onload = () => { try { clothMaps(im); } catch (e) { console.warn('[real-body] 布料貼圖', e); } done(); }; im.onerror = done; im.src = D.img.cloth; D.img = null;
  }
  function clothMaps(im) {
    const N = texN() >= 1024 ? 1024 : 512, c = canvas(N), g = c.getContext('2d'); g.drawImage(im, 0, 0, N, N); const d = g.getImageData(0, 0, N, N), a = d.data; cavC = canvas(N); const g2 = cavC.getContext('2d'), e = g2.createImageData(N, N), b = e.data;
    for (let i = 0; i < a.length; i += 4) { const x = a[i] / 127.5 - 1, y = a[i + 1] / 127.5 - 1; b[i] = b[i + 1] = b[i + 2] = Math.min(255, a[i + 2] * 1.25); b[i + 3] = 255; a[i + 2] = (Math.sqrt(Math.max(0, 1 - x * x - y * y)) * .5 + .5) * 255; }
    g.putImageData(d, 0, 0); g2.putImageData(e, 0, 0); normalTex = new T.CanvasTexture(c); normalTex.anisotropy = 4;
  }
  const GEO_ = {}, SPH = new T.Sphere(new T.Vector3(0, .9, 0), 1.7);
  function geo(n) {
    if (GEO_[n]) return GEO_[n]; const h = D.mesh[n], g = new T.BufferGeometry(), p = new Uint16Array(BIN, h.o.p, h.n * 3), P = new Float32Array(h.n * 3), q = new Int8Array(BIN, h.o.n, h.n * 4), K = new Uint8Array(h.n * 4);
    for (let i = 0; i < p.length; i++) P[i] = h.lo[i % 3] + p[i] * h.sc[i % 3];
    for (let i = 0; i < h.n; i++) { const a = Math.round(255 * (.32 + .68 * clamp01(q[i * 4 + 3] / 127))); K[i * 4] = K[i * 4 + 1] = K[i * 4 + 2] = a; K[i * 4 + 3] = 255; }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 4, true)); g.setAttribute('color', new T.BufferAttribute(K, 4, true));
    if (h.o.u) g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(BIN, h.o.u, h.n * 2), 2, true)); else g.setAttribute('uv', new T.BufferAttribute(new Float32Array(h.n * 2), 2));
    if (h.o.i) { g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(BIN, h.o.i, h.n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(BIN, h.o.w, h.n * 4), 4, true)); }
    g.setIndex(new T.BufferAttribute(new Uint16Array(BIN, h.o.f, h.t * 3), 1)); if (h.o.i) g.boundingSphere = SPH; else g.computeBoundingSphere(); return (GEO_[n] = g);
  }

  /* ── 2. 著色：皮膚透光、布料絨光、髒汙、好球帶視窗（沿用原版捕手／主審淡化） ── */
  const AMB = { value: 1 }, HOLE = typeof GH_HOLE !== 'undefined' ? GH_HOLE : { value: new T.Vector4(0, 0, 1e-4, 1e-4) };
  const PHONG = T.ShaderChunk.lights_phong_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;',
    `float rbN = dot( geometry.normal, directLight.direction ), rbW = mix( 0.10, 0.34, rbSk );
	float dotNL = saturate( ( rbN + rbW ) / ( 1.0 + rbW ) );
	vec3 irradiance = dotNL * directLight.color * mix( vec3( 1.0 ), mix( vec3( 1.12, 0.84, 0.76 ), vec3( 1.0 ), smoothstep( -0.1, 0.55, rbN ) ), rbSk );`);
  const WRAP_OK = PHONG !== T.ShaderChunk.lights_phong_pars_fragment;
  function patch(m, U, kind) {      // kind：0 身體（圖集）、1 臉、2 其他裝備
    m.userData.hdM = 1;
    m.onBeforeCompile = sh => {
      sh.uniforms.uGhHole = HOLE; sh.uniforms.uGhStr = U.gh; sh.uniforms.uRbA = AMB; sh.uniforms.uRbD = U.dirt; sh.uniforms.uRbS = U.seed;
      sh.vertexShader = 'varying vec4 vGhClip;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGhClip = gl_Position;');
      let f = `uniform vec4 uGhHole; uniform float uGhStr; uniform float uRbA; uniform vec3 uRbD; uniform float uRbS; varying vec4 vGhClip; float rbSk = 0.0;
float rbH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rbV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rbH(i), rbH(i + vec2(1.0, 0.0)), f.x), mix(rbH(i + vec2(0.0, 1.0)), rbH(i + vec2(1.0, 1.0)), f.x), f.y); }
` + sh.fragmentShader;
      f = f.replace('void main() {', `void main() {
 if (uGhStr > 0.001) { vec2 nd = vGhClip.xy / vGhClip.w; float e = length((nd - uGhHole.xy) / uGhHole.zw); float w = uGhStr * (1.0 - smoothstep(1.0, 1.75, e)); float a = mix(1.0, 0.16, w); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > a) discard; }
 ` + (kind === 1 ? 'rbSk = 1.0;' : kind === 0 ? `vec2 rbP = vec2(vUv.x, 1.0 - vUv.y) * 1024.0;
 rbSk = (rbP.y > 400.0 && rbP.y < 544.0 && rbP.x > 512.0) || (rbP.y > 864.0 && rbP.x > 320.0) ? 1.0 : 0.0;` : ''));
      if (WRAP_OK) f = f.replace('#include <lights_phong_pars_fragment>', PHONG);
      if (kind < 2) f = f.replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\n specularStrength *= mix(0.55, 1.5, rbSk);');
      if (kind === 0) f = f.replace('#include <color_fragment>', `#include <color_fragment>
 { float dd = 0.0, u, v;
   if (rbP.y > 544.0 && rbP.y < 864.0 && rbP.x < 640.0) { u = fract(rbP.x / 320.0); v = (rbP.y - 544.0) / 320.0 * 0.985 - 0.10; float fr = 0.5 + 0.5 * cos((u - 0.30) * 6.2832); dd = uRbD.x * smoothstep(0.05, 0.45, v) * (0.45 + 0.55 * fr) + uRbD.y * 0.8 * exp(-pow((v - 0.47) / 0.11, 2.0)) * fr + uRbD.z * 0.9 * smoothstep(0.70, 0.90, v); }
   else if (rbP.y > 544.0 && rbP.y < 694.0) { u = (rbP.x - 640.0) / 384.0; dd = uRbD.x * (0.55 + 0.45 * cos((u - 0.62) * 6.2832)) + uRbD.y * 0.25; }
   else if (rbP.y < 400.0) { u = rbP.x / 1024.0; v = rbP.y / 400.0; dd = uRbD.y * (0.5 + 0.5 * cos((u - 0.25) * 6.2832)) * smoothstep(0.15, 0.6, v) + uRbD.x * 0.35 * smoothstep(0.6, 1.0, v); }
   else if (rbP.y < 544.0) dd = uRbD.y * 0.65 + uRbD.x * 0.22;
   else if (rbP.y < 864.0) dd = 0.10 + max(uRbD.x, uRbD.z) * 0.8;
   if (dd > 0.01) { float n = rbV(vUv * 34.0 + uRbS) * 0.6 + rbV(vUv * 96.0 + uRbS) * 0.4; float da = smoothstep(0.34, 0.80, dd * 1.15 + (n - 0.5) * 0.95); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.27, 0.155) * (0.78 + 0.44 * rbV(vUv * 150.0)), da * 0.80); } }`);
      f = f.replace('#include <envmap_fragment>', `#include <envmap_fragment>
 { float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += ` + (kind === 2 ? '(diffuseColor.rgb * 0.25 + 0.02)' : 'mix(diffuseColor.rgb * 0.34 + 0.02, diffuseColor.rgb * vec3(0.46, 0.30, 0.24), rbSk)') + ` * rim * uRbA * 0.6;
   vec3 nn = normalize(normal), vv = normalize(vViewPosition), rr = reflect(-vv, nn); float up = dot(rr, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), fz = pow(1.0 - clamp(dot(nn, vv), 0.0, 1.0), 4.0);
   outgoingLight += mix(vec3(0.15, 0.14, 0.12), vec3(0.60, 0.68, 0.82), smoothstep(-0.25, 0.65, up)) * (0.022 + 0.26 * fz) * ` + (kind === 2 ? '0.9' : 'mix(0.32, 0.55, rbSk)') + ` * uRbA; }`);
      if (kind < 2) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 { vec2 q = vUv * ` + (kind === 0 ? '1024.0' : '620.0') + `; float px = fwidth(q.x) + fwidth(q.y), k = 1.0 - smoothstep(0.6, 2.2, px); if (k > 0.0) { float h = ` + (kind === 1 ? 'rbV(q * 0.9) * 0.00032 + rbV(q * 0.33) * 0.0004' : kind === 0 ? 'mix((sin(q.x * 3.1416) * sin(q.y * 3.1416)) * 0.00022 + rbV(q * 0.11) * 0.0011, rbV(q * 0.9) * 0.00022, rbSk)' : 'rbV(q * 0.8) * 0.0003') + `; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2) * k); } }`);
      sh.fragmentShader = f;
    };
    m.extensions = Object.assign({}, m.extensions, { derivatives: true }); m.customProgramCacheKey = () => 'rb2' + kind; return m;
  }
  RB.icon = (t, cb) => icon(t, cb); RB.tame = h => tame(h); RB.AMB = AMB; RB.HOLE = HOLE; RB.PHONG = PHONG; RB.WRAP_OK = WRAP_OK;      // 可愛版（40-cute-body.js）共用
  RB.ambient = () => { if (typeof sun === 'undefined' || typeof hemi === 'undefined') return; const n = typeof G !== 'undefined' && G.night; AMB.value = Math.max(.3, Math.min(1.25, (.3 + sun.intensity * .5 + hemi.intensity * .45) * (n ? .8 : 1))); ENVM.forEach(m => { m.reflectivity = m.userData.rk * AMB.value; }); };
  const ENVM = new Set(); let envT = null;
  const env = () => { if (envT) return envT; const mk = (a, b, c) => { const k = canvas(64), g = k.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, a); q.addColorStop(.48, b); q.addColorStop(.54, c); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return k; }, s = mk('#5d97d8', '#eef5ff', '#3e6a33'); envT = new T.CubeTexture([s, s, mk('#4a86d6', '#6fa8ea', '#8cc0f2'), mk('#3e6a33', '#3e6a33', '#2c4a24'), s, s]); envT.needsUpdate = true; return envT; };

  /* ── 3. 球衣圖集（版面見 tools/realbody/body.py 的 ATLAS） ── */
  const ICON = new Map();
  function icon(team, cb) {      // 隊徽：沿用遊戲自己的 SVG，只轉一次
    const k = team && team.icon && (team.id || team.icon); if (!k) return null; let e = ICON.get(k); if (!e) { e = { im: new Image(), ok: false, w: [] }; ICON.set(k, e); e.im.onload = () => { e.ok = true; e.w.splice(0).forEach(f => f()); }; let s = team.icon; if (!/width=/.test(s.slice(0, 140))) s = s.replace('<svg ', '<svg width="160" height="160" '); e.im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); }
    if (!e.ok && cb) e.w.push(cb); return e.ok ? e.im : null;
  }
  const tame = h => { const c = C(h), a = {}; c.getHSL(a); c.setHSL(a.h, a.s * .90, Math.min(.90, a.l * .965)); return css(c); };      // 布料不會像螢光色那麼飽和
  function grain(g, x, y, w, h, n, a, R) { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,255,255,' + a + ')'; g.fillRect(x + R(0, w), y + R(0, h), R(.8, 2.2), R(.8, 2.2)); } }
  function paintKit(g, N, c, R) {
    const k = N / 1024; g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const rect = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, J = tame(c.jersey), Pn = tame(c.pants), TR = tame(c.trim), SK = c.skin, SO = tame(c.sock), BE = tame(c.belt), UN = c.under ? tame(c.under) : SK;
    const Y = y => (1.60 - y) / .615 * 400, ink = Math.abs(lum(c.trim) - lum(c.jersey)) > .28 ? TR : lum(c.jersey) > .5 ? '#1a1c26' : '#f4f2ec', edge = lum(ink) > .5 ? '#1a1c26' : '#f4f2ec';
    // 上衣
    rect(J, 0, 0, 1024, 400); grain(g, 0, 0, 1024, 560, 5200, .035, R);
    const collar = (col, d) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= 1024; x += 16) { const z = .064 * Math.cos((x / 1024 - .25) * Math.PI * 2); g.lineTo(x, Y(1.5555 - d - .42 * z)); } g.lineTo(1024, 0); g.fill(); };
    if (c.suit) { rect('#f4f4f6', 196, 0, 120, 400); g.fillStyle = '#8e1020'; g.beginPath(); g.moveTo(246, 30); g.lineTo(266, 30); g.lineTo(272, 300); g.lineTo(256, 320); g.lineTo(240, 300); g.fill(); g.fillStyle = J; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256 + s * 30, 20); g.lineTo(256 + s * 8, 330); g.lineTo(256 + s * 8, 400); g.lineTo(256 + s * 80, 400); g.lineTo(256 + s * 80, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.stroke(); } }
    else {
      collar(TR, -.004);
      for (const s of [-1, 1]) rect(TR, 256 + s * 21 - 2, 44, 4, 330); rect('rgba(0,0,0,.16)', 236, 44, 1.6, 330);
      for (const y of [1.495, 1.43, 1.36, 1.29, 1.22, 1.15, 1.08]) { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(256.6, Y(y) + .8, 5.4, 3.7, 0, 0, 7); g.fill(); g.fillStyle = lum(c.jersey) > .5 ? '#dcdad2' : '#c9ccd4'; g.beginPath(); g.ellipse(256, Y(y), 4.8, 3.2, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(254.6, Y(y) - .8, 1, 1.4); g.fillRect(256.6, Y(y) - .8, 1, 1.4); }
      const txt = (s, x, y, px, font, sp, lw, arc) => { g.save(); g.translate(x, y); g.scale(1, .65); g.font = font.replace('#', px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const ch = [...s], ws = ch.map(q => g.measureText(q).width + sp), W = ws.reduce((a, b) => a + b, 0), lim = arc ? 330 : 300, q = Math.min(1, lim / W); g.scale(q, 1); let at = -W / 2;
        for (const pass of [0, 1]) { at = -W / 2; ch.forEach((q2, i) => { const cx = at + ws[i] / 2, yy = arc ? cx * cx / 1500 : 0; if (pass) { g.fillStyle = ink; g.fillText(q2, cx, yy); } else { g.strokeStyle = edge; g.lineWidth = lw; g.strokeText(q2, cx, yy); } at += ws[i]; }); } g.restore(); };
      if (c.num !== '') { txt(c.num, 768, Y(1.315), 236, '900 #px "Arial Black","Noto Sans TC",Arial,sans-serif', 4, 15); if (c.word) txt(c.num, 334, Y(1.245), 74, '900 #px "Arial Black",Arial,sans-serif', 1, 7); else txt(c.num, 334, Y(1.36), 92, '900 #px "Arial Black",Arial,sans-serif', 1, 8); }
      if (c.name) txt(c.name, 768, Y(1.462), 60, '900 #px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', 12, 6, true);
      if (c.word) txt(c.word, 256, Y(1.375), 86, '900 italic #px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'.replace('900 italic', 'italic 900'), 10, 9);
    }
    rect(BE, 0, Y(1.0375), 1024, 60); rect('rgba(255,255,255,.10)', 0, Y(1.0375), 1024, 2);
    // 袖子
    for (const x of [0, 256]) { rect(J, x, 400, 256, 144); grain(g, x, 400, 256, 144, 420, .035, R); if (!c.suit) { rect(TR, x, 520, 256, 5); rect(TR, x, 529, 256, 6); }
      if (c.emblem && x === 0) { const im = c.emblem(); if (im) { g.save(); g.translate(x + 128, 400 + .62 * 144); g.scale(1, 1.95 / 2.33); g.drawImage(im, -19, -19, 38, 38); g.restore(); } } }
    // 手臂：膚色或緊身袖；手肘微紅
    for (const x of [512, 768]) { const un = c.under && (c.underOne ? x === 512 : true); rect(un ? UN : SK, x, 400, 256, 144);
      if (un) { grain(g, x, 400, 256, 144, 500, .03, R); rect('rgba(0,0,0,.25)', x, 400 + .93 * 144, 256, 2); }
      else { for (let i = 0; i < 46; i++) { g.fillStyle = i % 2 ? 'rgba(150,62,44,.05)' : 'rgba(255,224,196,.06)'; g.beginPath(); g.ellipse(x + R(8, 248), 400 + R(4, 140), R(6, 22), R(4, 12), 0, 0, 7); g.fill(); } const q = g.createRadialGradient(x + 192, 436, 2, x + 192, 436, 26); q.addColorStop(0, 'rgba(160,60,44,.20)'); q.addColorStop(1, 'rgba(160,60,44,0)'); g.fillStyle = q; g.fillRect(x + 150, 404, 84, 64); for (let i = 0; i < 260; i++) { g.strokeStyle = 'rgba(30,18,12,' + R(.05, .16) + ')'; g.lineWidth = .7; const hx = x + R(90, 250), hy = R(446, 528); g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + R(-3, 3), hy + R(3, 7)); g.stroke(); } }
      if (c.band && (c.band === 3 || (c.band === 1) === (x === 512))) { rect(tame(c.acc), x, 400 + .76 * 144, 256, 20); rect('rgba(255,255,255,.18)', x, 400 + .76 * 144, 256, 2); rect('rgba(0,0,0,.25)', x, 400 + .76 * 144 + 18, 256, 2); } }
    // 褲子、球襪
    for (const x of [0, 320]) { rect(Pn, x, 544, 320, 320); grain(g, x, 544, 320, 320, 1500, .028, R); if (!c.suit && !c.ump && c.stripe) { rect(TR, x + 153, 544, 14, 320); rect(Pn, x + 158.5, 544, 3, 320); }
      const ty = t => 544 + (t + .10) / .985 * 320; if (c.high) { rect(SO, x, ty(.615), 320, 120); rect('rgba(0,0,0,.30)', x, ty(.612), 320, 3.5); rect('rgba(0,0,0,.10)', x, ty(.585), 320, 1.5); for (let i = 0; i < 80; i++) rect(i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)', x + i * 4, ty(.625), 2, 110); if (c.sock2) { rect(tame(c.sock2), x, ty(.66), 320, 5); rect(tame(c.sock2), x, ty(.685), 320, 5); } } else { rect('rgba(0,0,0,.14)', x, ty(.857), 320, 1.5); } }
    rect(Pn, 640, 544, 384, 150); grain(g, 640, 544, 384, 150, 700, .028, R); if (!c.suit && !c.ump && c.stripe) for (const u of [.5, 0, 1]) { rect(TR, 640 + u * 384 - 3, 544, 6, 150); }
    rect(BE, 640, 544, 384, 33); rect('rgba(255,255,255,.14)', 640, 549, 384, 1); rect('rgba(0,0,0,.30)', 640, 576, 384, 2); for (const u of [.08, .17, .33, .42, .60, .75, .90]) rect(Pn, 640 + u * 384 - 3, 544, 6, 36);
    { const q = g.createLinearGradient(0, 552, 0, 574); q.addColorStop(0, '#f3ead0'); q.addColorStop(.5, '#a89a74'); q.addColorStop(1, '#d9ceb0'); g.fillStyle = q; g.fillRect(640 + 96 - 9, 552, 18, 21); rect(BE, 640 + 96 - 6, 556, 12, 13); rect('#cfc4a4', 640 + 95, 554, 2.4, 17); }
    for (const u of [.60, .90]) { g.strokeStyle = 'rgba(0,0,0,.20)'; g.lineWidth = 1.2; g.strokeRect(640 + u * 384 - 22, 612, 44, 40); }
    // 釘鞋：v＝.5 鞋面正上方、0／1 鞋底
    { const S = tame(c.shoe), x0 = 640, y0 = 694, W = 384, H = 170, X = z => x0 + (z + .095) / .31 * W, V = v => y0 + v * H, L = lum(c.shoe) > .5; rect(S, x0, y0, W, H); const acc = Math.abs(lum(c.trim) - lum(c.shoe)) > .2 ? TR : L ? '#20222a' : '#eceae4';
      for (const s of [-1, 1]) { g.save(); g.translate(0, V(.5)); g.scale(1, s); g.fillStyle = acc; g.beginPath(); g.moveTo(X(-.02), .16 * H); g.quadraticCurveTo(X(.05), .33 * H, X(.125), .17 * H); g.quadraticCurveTo(X(.05), .27 * H, X(-.02), .16 * H); g.fill(); g.fillStyle = L ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(X(-.088), .02 * H); g.lineTo(X(-.045), .02 * H); g.lineTo(X(-.03), .36 * H); g.lineTo(X(-.088), .36 * H); g.fill(); g.restore(); }
      rect('rgba(0,0,0,.18)', X(.135), y0, 60, H); for (const v of [0, .875]) { rect(c.sole || '#e9e7e0', x0, V(v), W, .125 * H); rect('#3a3a40', x0, V(v === 0 ? 0 : .955), W, .045 * H); } rect('rgba(0,0,0,.35)', x0, V(.125), W, 1.5); rect('rgba(0,0,0,.35)', x0, V(.875) - 1, W, 1.5);
      rect(L ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.10)', X(.035), V(.44), X(.105) - X(.035), .12 * H); g.strokeStyle = L ? '#33353d' : '#efeee9'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { const z = .042 + i * .0135; g.beginPath(); g.moveTo(X(z), V(.415)); g.lineTo(X(z + .006), V(.585)); g.moveTo(X(z + .006), V(.415)); g.lineTo(X(z), V(.585)); g.stroke(); } rect(acc, X(.022), V(.46), 9, .08 * H); }
    rect(SO, 0, 864, 320, 60);
    // 脖子
    rect(SK, 320, 864, 320, 160); { const ny = y => 864 + (1.72 - y) / .23 * 160, q = g.createLinearGradient(0, ny(1.67), 0, ny(1.60)); q.addColorStop(0, 'rgba(70,28,14,.22)'); q.addColorStop(1, 'rgba(70,28,14,0)'); g.fillStyle = q; g.fillRect(400, 864, 160, 80); for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? 'rgba(160,62,44,.06)' : 'rgba(255,224,196,.05)'; g.beginPath(); g.ellipse(R(320, 640), R(870, 960), R(8, 26), R(4, 10), 0, 0, 7); g.fill(); } rect(c.under ? UN : c.suit ? '#f4f4f6' : '#eceae6', 320, ny(1.5465), 320, 60); rect('rgba(0,0,0,.20)', 320, ny(1.5465), 320, 1.5); if (c.hairBack) { g.fillStyle = c.hairBack; g.globalAlpha = .55; g.fillRect(320, 864, 34, 20); g.fillRect(606, 864, 34, 20); g.globalAlpha = 1; } }
    // 手：左半手背、右半手心
    { const x0 = 640, y0 = 864, px = d => d / .24 * 190; if (c.gloves) { const A = tame(c.gloves[0]), B = tame(c.gloves[1]); rect(A, x0, y0, 384, 160); rect(B, x0 + px(.03), y0 + 52, px(.075), 56); rect(lum(c.gloves[0]) > .5 ? '#2a2c34' : '#e8e6e0', x0 + 192 + px(.035), y0 + 30, px(.06), 90); rect('rgba(255,255,255,.14)', x0 + 192 + px(.13), y0, 3, 160); rect(B, x0, y0, px(.032), 160); rect(B, x0 + 192, y0, px(.032), 160); rect('rgba(0,0,0,.3)', x0 + px(.032), y0, 1.5, 160); grain(g, x0, y0, 384, 160, 700, .05, R); }
      else { rect(SK, x0, y0, 384, 160); rect('rgba(255,206,180,.20)', x0 + 192, y0, 192, 160); for (const d of [.128, .155, .180]) { rect('rgba(120,48,34,.16)', x0 + px(d), y0, 4, 160); rect('rgba(120,48,34,.14)', x0 + 192 + px(d), y0, 2, 160); } for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(160,66,50,.20)'; g.beginPath(); g.ellipse(x0 + px(.122), y0 + 24 + i * 22, 7, 7, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,226,212,.75)'; g.beginPath(); g.ellipse(x0 + px([.197, .215, .208, .183][3 - i]) + (i === 3 ? 0 : 0), y0 + [25, 46, 69, 92][i], 5.5, 4.2, 0, 0, 7); g.fill(); } } }
    g.setTransform(1, 0, 0, 1, 0, 0); if (cavC) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .9; g.drawImage(cavC, 0, 0, N, N); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  }

  /* ── 4. 臉：高度表、每人臉型、皮膚貼圖、活動五官 ── */
  const FX = () => D.face.x, EX = .0312, EY = .0092, MY = -.0560;
  function Z0(x, y) { const F = D.face, a = Math.min(F.nx - 1.001, Math.abs(x) / F.x * (F.nx - 1)), b = Math.max(0, Math.min(F.ny - 1.001, (y + F.y) / (2 * F.y) * (F.ny - 1))), i = a | 0, j = b | 0, u = a - i, v = b - j, n = F.nx; return ((Zt[j * n + i] * (1 - u) + Zt[j * n + i + 1] * u) * (1 - v) + (Zt[j * n + n + i] * (1 - u) + Zt[j * n + n + i + 1] * u) * v) / F.s; }
  const G1 = (x, s) => Math.exp(-(x * x) / (s * s));
  function identity(vis, seed) {
    const R = rng(seed ^ 0x5bd1e995), n = vis.nose | 0, fat = clamp01(((vis.w || 1) - 1) * 2 + (vis.belly || 0) * 1.6);
    const I = { wide: R(.955, 1.045) + fat * .03, long: R(.97, 1.045) - fat * .01, jaw: R(.93, 1.08) + fat * .05, cheek: R(-.0016, .0018) + fat * .0045, chin: R(-.003, .0035), brow: R(-.0012, .0022), nw: (n === 3 ? 1.30 : n === 4 ? .9 : 1) * R(.88, 1.14), nh: (n === 2 ? 1.3 : n === 1 ? .78 : 1) * R(.86, 1.16), nl: (n === 4 ? .0045 : n === 1 ? -.003 : 0) + R(-.0018, .0018), lip: R(.8, 1.25) };
    I.X = (x, y) => x * I.wide * (1 + (I.jaw - 1) * smooth(-.02, -.09, y)) * (1 + (I.nw - 1) * G1(y + .027, .013) * G1(x, .019));
    I.Y = (x, y) => y * I.long - I.nl * G1(y + .027, .014) * G1(x, .016);
    I.dz = (x, y) => (I.nh - 1) * .016 * G1(y + .016, .022) * G1(x, .013) + I.cheek * G1(y + .036, .026) * G1(Math.abs(x) - .040, .024) + I.chin * G1(y + .094, .018) * G1(x, .026) + I.brow * G1(y - .027, .010) * G1(x, .055);
    I.z = (X, Y) => { const y = Y / I.long, x = X / (I.wide * (1 + (I.jaw - 1) * smooth(-.02, -.09, y))); return Z0(x, y) + I.dz(x, y); };
    return I;
  }
  const FU = (x, y) => { const a = Math.atan2(x, Z0(x, y) + .012) / Math.PI, q = Math.abs(a); return [(.5 + .5 * Math.sign(a) * (1.5 * q - .5 * q * q)) * 1024, (.135 - y) / .265 * 512]; };
  function paintFace(N, c, far) {      // 座標一律用臉部公尺座標；FU 轉成畫布
    const cv = canvas(N, N / 2), g = cv.getContext('2d'), k = N / 1024, vis = c.vis, R = rng(c.seed ^ 0x2545f491); g.scale(k, k); g.fillStyle = c.skin; g.fillRect(0, 0, 1024, 512);
    const sxAt = (x, y) => (FU(x + .003, y)[0] - FU(x - .003, y)[0]) / .006, SYY = 512 / .265;
    const soft = (x, y, rx, ry, col, a) => { const p = FU(x, y), w = rx * sxAt(x, y), h = ry * SYY; g.save(); g.translate(p[0], p[1]); g.scale(w, h); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(' + col + ',' + a + ')'); q.addColorStop(.5, 'rgba(' + col + ',' + a * .55 + ')'); q.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    const curve = (pts, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => { const q = FU(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke(); };
    const dark = lum(c.skin) < .45, dk = dark ? '40,16,8' : '104,44,26', rd = dark ? '120,36,26' : '196,62,48';
    for (let i = 0; i < 210; i++) soft(R(-.075, .075), R(-.11, .11), R(.004, .014), R(.004, .012), i % 3 ? i % 3 === 1 ? '120,82,40' : '255,216,182' : rd, .055);
    if (!far) for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(85,38,18,.11)' : 'rgba(255,228,205,.10)'; g.fillRect(R(250, 774), R(60, 480), 1.1, 1.1); }
    soft(0, .062, .05, .022, '255,232,205', .10); soft(0, .000, .006, .022, '255,234,210', .16); soft(0, -.0235, .007, .006, '255,230,210', .14);
    for (const s of [-1, 1]) {
      soft(s * .044, -.020, .024, .019, rd, .15); soft(s * .080, .000, .030, .036, rd, .13); soft(s * EX, .0165, .020, .010, dk, .24); soft(s * .018, .010, .009, .013, dk, .24); soft(s * EX, -.0035, .016, .0065, dark ? '50,18,12' : '128,66,62', .18);
      soft(s * .0125, -.012, .006, .018, dk, .14); soft(s * .050, -.052, .022, .030, dk, .11); soft(s * .0070, -.0350, .0052, .0036, '36,10,6', .75);
      curve([[s * .0150, -.0265], [s * .0178, -.031], [s * .0158, -.0350]], 'rgba(' + dk + ',.26)', 2.4);
      if (vis.aged) { curve([[s * .0185, -.033], [s * .026, -.045], [s * .0285, -.060]], 'rgba(' + dk + ',.34)', 3); curve([[s * .020, .0005], [s * .031, -.0035], [s * .042, .0005]], 'rgba(' + dk + ',.26)', 2.4); for (const y of [.046, .054, .062]) curve([[s * .004, y], [s * .022, y + .0016], [s * .042, y - .001]], 'rgba(' + dk + ',.17)', 2); for (const q of [-.3, .1, .5]) curve([[s * .0475, .009], [s * .055, .009 + q * .012]], 'rgba(' + dk + ',.22)', 1.8); }
    }
    soft(0, -.0395, .012, .004, dk, .22); soft(0, -.0735, .020, .005, dk, .26); soft(0, -.110, .05, .016, dk, .30); soft(0, .024, .008, .009, dk, .07); soft(0, -.052, .030, .018, rd, .05);
    // 鬍青／鬍子
    const bd = vis.beard | 0, bc = vis.beardCol || c.hair, mouth = (x, y) => Math.abs(x) < .0255 && Math.abs(y - MY) < .0105;
    if (!bd) { if (!dark) { soft(0, -.082, .050, .034, '46,48,62', .11); soft(0, -.0455, .024, .007, '46,48,62', .08); } if (!far) for (let i = 0; i < 2200; i++) { const x = R(-.056, .056), y = R(-.112, -.040), p = FU(x, y); if (!mouth(x, y)) { g.fillStyle = 'rgba(24,22,28,' + R(.05, .15) + ')'; g.fillRect(p[0], p[1], 1.4, 1.6); } } }
    else { g.strokeStyle = bc; const nS = (bd === 1 ? 2600 : 5200) * (far ? .5 : 1); g.lineWidth = far ? 2.6 : 1.3; g.globalAlpha = bd === 1 ? .34 : .72;
      for (let i = 0; i < nS; i++) { const x = R(-.068, .068), y = R(-.118, -.036), a = Math.abs(x), mu = y > -.050 && y < -.0385 && a < .0255, ch = y < -.0695 && a < .024 - Math.max(0, -.1 - y) * .4, side = a > .020 && y < -.050 + (a - .020) * 1.05 && y < .01, full = mu || ch || side || (y < -.072); const ok = bd === 4 ? mu : bd === 3 ? mu || ch || (a > .0225 && a < .0275 && y < -.045 && y > -.075) : full;
        if (ok && !mouth(x, y)) { const p = FU(x, y); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + x * 60 + R(-1.5, 1.5), p[1] + (bd === 1 ? 2 : R(4, 8))); g.stroke(); } } g.globalAlpha = 1; }
    // 髮根（平頭直接畫在頭皮上，其他髮型作為底色）
    { const t = canvas(256, 128), h = t.getContext('2d'); h.drawImage(scalpC, 0, 0, 256, 128); h.globalCompositeOperation = 'source-in'; h.fillStyle = c.hair; h.fillRect(0, 0, 256, 128); g.globalAlpha = vis.hair === 'bald' ? .10 : vis.hair === 'buzz' ? .80 : .88; g.drawImage(t, 0, 0, 1024, 512); g.globalAlpha = 1; if (vis.hair === 'buzz' && !far) { for (let i = 0; i < 5000; i++) { const x = R(0, 1024), y = R(0, 300); g.fillStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.05)'; g.fillRect(x, y, 1.6, 1.6); } } }
    if (vis.eyeblack) for (const s of [-1, 1]) { soft(s * .034, -.0115, .016, .0052, '10,9,10', .95); soft(s * .034, -.0115, .012, .0038, '10,9,10', .95); }
    if (far) {      // 中遠景：五官直接畫在貼圖上（近拍才用立體五官）
      const e = eyeSize(vis);
      for (const s of [-1, 1]) { const p = FU(s * EX, EY), w = e[0] * sxAt(s * EX, EY), h = e[1] * SYY; g.save(); g.translate(p[0], p[1]); g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, 7); g.clip(); g.fillStyle = '#e9e0d9'; g.fillRect(-w, -h, w * 2, h * 2); g.fillStyle = c.iris; g.beginPath(); g.ellipse(0, -h * .05, w * .46, h * 1.12, 0, 0, 7); g.fill(); g.fillStyle = '#0a0605'; g.beginPath(); g.ellipse(0, -h * .05, w * .22, h * .55, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(30,10,6,.45)'; g.fillRect(-w, -h, w * 2, h * .55); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(-w * .16, -h * .5, w * .13, h * .35); g.restore();
        g.strokeStyle = '#1a0e0a'; g.lineWidth = 5; g.beginPath(); g.ellipse(p[0], p[1], w * 1.04, h * 1.06, 0, Math.PI * 1.02, Math.PI * 1.98); g.stroke(); g.strokeStyle = 'rgba(' + dk + ',.5)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(p[0], p[1], w, h, 0, .1, Math.PI - .1); g.stroke();
        const bw = [1, 1, 1.45, .8, 1, .62][vis.brow | 0] || 1; g.strokeStyle = c.browC; g.lineCap = 'round'; for (let i = 0; i < 34; i++) { const u = i / 33, x = s * (.0100 + u * .0365), y = .0258 + Math.sin(Math.min(1, u * 1.25) * 1.95) * .0052 - u * u * .0026, q = FU(x, y); g.lineWidth = 9 * bw * (1 - u * .62); g.globalAlpha = .55; g.beginPath(); g.moveTo(q[0], q[1] + 2); g.lineTo(q[0] + s * 5, q[1] - 2); g.stroke(); } g.globalAlpha = 1; }
      const q0 = FU(0, MY), mw = .0225 * sxAt(0, MY); g.fillStyle = c.lipC; g.globalAlpha = .62; g.beginPath(); g.moveTo(q0[0] - mw, q0[1]); g.quadraticCurveTo(q0[0] - mw * .4, q0[1] - 11, q0[0], q0[1] - 7); g.quadraticCurveTo(q0[0] + mw * .4, q0[1] - 11, q0[0] + mw, q0[1]); g.quadraticCurveTo(q0[0], q0[1] + 24, q0[0] - mw, q0[1]); g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(50,16,14,.8)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(q0[0] - mw, q0[1]); g.quadraticCurveTo(q0[0], q0[1] + 3, q0[0] + mw, q0[1]); g.stroke();
    }
    return cv;
  }
  const eyeSize = vis => [.0142 * (.55 + .45 * (vis.eyeS || 1)), .0052 * (.5 + .5 * (vis.eyeH || 1))];
  const TEX = {}; function tex(key, w, h, draw) { if (TEX[key]) return TEX[key]; const c = canvas(w, h); draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return (TEX[key] = t); }
  const irisTex = col => tex('iris' + col, 256, 128, (g, w, h) => {
    const sc = g.createRadialGradient(128, 64, 30, 128, 64, 132); sc.addColorStop(0, '#efe8e2'); sc.addColorStop(.65, '#e4d9d1'); sc.addColorStop(1, '#b8988c'); g.fillStyle = sc; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(170,60,50,.16)'; g.lineWidth = .8; for (let i = 0; i < 16; i++) { const l = i % 2, y = 30 + (i * 37) % 70; g.beginPath(); g.moveTo(l ? 0 : w, y); g.quadraticCurveTo(l ? 30 : w - 30, y + ((i * 13) % 11) - 5, l ? 58 : w - 58, y + ((i * 7) % 15) - 7); g.stroke(); }
    const ir = g.createRadialGradient(128, 66, 6, 128, 64, 55); ir.addColorStop(0, '#2a160a'); ir.addColorStop(.45, col); ir.addColorStop(.8, col); ir.addColorStop(1, '#130a06'); g.fillStyle = ir; g.beginPath(); g.arc(128, 64, 55, 0, 7); g.fill();
    for (let i = 0; i < 130; i++) { const a = i / 130 * 6.2832, r0 = 26 + (i * 7) % 9, r1 = 42 + (i * 11) % 11; g.strokeStyle = i % 3 ? 'rgba(205,150,90,.22)' : 'rgba(20,8,4,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 64 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * r1, 64 + Math.sin(a) * r1); g.stroke(); }
    g.fillStyle = '#060302'; g.beginPath(); g.arc(128, 64, 23, 0, 7); g.fill(); });
  const glossTex = () => tex('gloss', 256, 128, (g, w, h) => { const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(45,16,10,.62)'); sh.addColorStop(.4, 'rgba(45,16,10,.06)'); sh.addColorStop(.88, 'rgba(45,16,10,0)'); sh.addColorStop(1, 'rgba(150,80,70,.28)'); g.fillStyle = sh; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(106, 45, 11, 9, -.4, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(150, 84, 5, 0, 7); g.fill(); });
  const browTex = () => tex('brow', 256, 64, g => { const R = rng(7); for (let i = 0; i < 430; i++) { const u = R(0, 1), x = 8 + u * 236, th = 17 * (1 - Math.pow(u, 2.2) * .72), y = 32 + R(-1, 1) * th, len = R(14, 28), a = -1.15 + u * 1.35 + R(-.175, .175); g.strokeStyle = 'rgba(255,255,255,' + R(.35, .95) * (u < .08 ? .5 : 1) + ')'; g.lineWidth = R(1, 2.3); g.beginPath(); g.moveTo(x, y + len * .22); g.quadraticCurveTo(x + Math.cos(a) * len * .5, y + Math.sin(a) * len * .35, x + Math.cos(a) * len, y + Math.sin(a) * len * .5); g.stroke(); } });
  const lashTex = () => tex('lash', 256, 32, g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 30); g.quadraticCurveTo(128, 8, 256, 22); g.lineTo(256, 32); g.lineTo(0, 32); g.fill(); g.strokeStyle = '#fff'; for (let i = 0; i < 70; i++) { const x = i / 70 * 256; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, 26); g.lineTo(x + (x - 128) * .05, 6 + (i * 7) % 11 + Math.abs(x - 128) * .04); g.stroke(); } });
  const teethTex = () => tex('teeth', 256, 64, g => { g.fillStyle = '#e9e4d8'; g.fillRect(0, 0, 256, 64); const s = g.createLinearGradient(0, 0, 256, 0); s.addColorStop(0, 'rgba(50,20,15,.75)'); s.addColorStop(.28, 'rgba(50,20,15,0)'); s.addColorStop(.72, 'rgba(50,20,15,0)'); s.addColorStop(1, 'rgba(50,20,15,.75)'); g.fillStyle = s; g.fillRect(0, 0, 256, 64); g.strokeStyle = 'rgba(120,90,70,.4)'; g.lineWidth = 2; for (const x of [58, 82, 103, 128, 153, 174, 198]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); } });
  const lipTex = () => tex('lip', 128, 64, g => { const v = g.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, '#d8d8d8'); v.addColorStop(.45, '#fff'); v.addColorStop(1, '#c4c4c4'); g.fillStyle = v; g.fillRect(0, 0, 128, 64); const R = rng(3); for (let i = 0; i < 80; i++) { g.strokeStyle = 'rgba(90,40,40,' + R(0, .16) + ')'; g.lineWidth = 1; const x = R(0, 128); g.beginPath(); g.moveTo(x, R(0, 20)); g.lineTo(x + R(-2.5, 2.5), R(30, 64)); g.stroke(); } });
  const dotTex = () => tex('dot', 64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const hairTex = () => tex('hairT', 256, 256, (g, w, h) => { const R = rng(11); g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1100; i++) { const x = R(0, w), y = R(0, h), v = R(86, 255) | 0; g.strokeStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.lineWidth = R(.7, 2); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + R(-7, 7), y + 24, x + R(-11, 11), y + R(30, 70)); g.stroke(); } });
  const leatherTex = () => tex('leather', 256, 256, (g, w, h) => { const R = rng(21); g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.10)'; g.beginPath(); g.arc(R(0, w), R(0, h), R(.6, 2.2), 0, 7); g.fill(); } });

  function patchMesh(F, nx, ny, mat, order, faceUV) {
    const g = new T.BufferGeometry(), N = (nx + 1) * (ny + 1), idx = [], P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), U = new Float32Array(N * 2);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(idx);
    const m = new T.Mesh(g, mat); m.renderOrder = order || 0; m.frustumCulled = false; m.userData.hdS = 1; F.live.add(m); F.own.push(g);
    m.set = fn => { let k = 0; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const u = i / nx, v = j / ny, q = fn(u, v), x = q[0], y = q[1], z = F.z(x, y), gx = (F.z(x + .0014, y) - z) / .0014, gy = (F.z(x, y + .0014) - z) / .0014, l = Math.hypot(gx, gy, 1);
      P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z + q[2]; Nn[k * 3] = -gx / l; Nn[k * 3 + 1] = -gy / l; Nn[k * 3 + 2] = 1 / l; if (faceUV) { const t = F.uv(x, y); U[k * 2] = t[0]; U[k * 2 + 1] = t[1]; } else if (q.length > 3) { U[k * 2] = q[3]; U[k * 2 + 1] = q[4]; } else { U[k * 2] = u; U[k * 2 + 1] = v; } }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true; };
    return m;
  }
  function liveFace(F, c) {      // 近拍五官：眼球、眼皮、睫毛、眉毛、嘴唇、牙舌，貼著臉部曲面即時變形
    const vis = c.vis, R = rng(c.seed ^ 77), mk = (p, lay) => { const m = new T.MeshPhongMaterial(Object.assign({ specular: 0x18100c, shininess: 12, polygonOffset: true, polygonOffsetFactor: -lay, polygonOffsetUnits: -lay * 2 }, p)); patch(m, F.U, 2); F.own.push(m); return m; };
    const [ew, eh0] = eyeSize(vis), eh = eh0 * R(.94, 1.06), tilt = R(.0003, .0016), own = F.own, ex = EX * F.I.wide, own2 = (p, lay) => { const m = new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -lay, polygonOffsetUnits: -lay * 2 }, p)); own.push(m); return m; };
    const mIris = mk({ map: irisTex(c.iris), specular: 0x555555, shininess: 90, emissive: 0x1c1916 }, 1), mGloss = own2({ map: glossTex() }, 2), mLid = mk({ map: F.nearT }, 3), mCrease = mk({ color: '#3a1c12', map: dotTex(), transparent: true, opacity: .42, depthWrite: false }, 5), mLash = mk({ color: '#140b08', map: lashTex(), transparent: true, depthWrite: false, side: T.DoubleSide }, 6);
    const P_ = (...a) => patchMesh(F, ...a), eyes = [-1, 1].map(k => ({ k, white: P_(14, 5, mIris, 1), gloss: P_(14, 5, mGloss, 2), up: P_(14, 4, mLid, 3, true), low: P_(14, 3, mLid, 3, true), lash: P_(14, 1, mLash, 5), lash2: P_(14, 1, mCrease, 4), fold: P_(14, 1, mCrease, 4) }));
    const bw = [1, 1, 1.4, .8, 1, .62][vis.brow | 0] || 1, mBrow = mk({ color: c.browC, map: browTex(), transparent: true, depthWrite: false, opacity: .94 }, 7), brows = [-1, 1].map(k => ({ k, m: P_(16, 2, mBrow, 6) }));
    const mLip = mk({ color: c.lipC, map: lipTex(), specular: 0x32201c, shininess: 30 }, 5), mLip2 = mk({ color: css(C(c.lipC).lerp(C('#c47a72'), .22)), map: lipTex(), specular: 0x40282a, shininess: 36 }, 5), mCav = mk({ color: '#260909', specular: 0 }, 2), mTeeth = mk({ map: teethTex(), specular: 0x555555, shininess: 60, emissive: 0x1a1814 }, 3), mTongue = mk({ color: '#a8484a', specular: 0x443030, shininess: 30 }, 3), mLine = mk({ color: '#4a201a' }, 7);
    const mouth = { cav: P_(16, 4, mCav, 1), teeth: P_(16, 1, mTeeth, 2), teeth2: P_(16, 1, mTeeth, 2), tongue: P_(12, 3, mTongue, 2), up: P_(20, 3, mLip, 3), low: P_(20, 3, mLip2, 3), line: P_(20, 1, mLine, 4) };
    const mBlush = own2({ color: 0xc8463c, map: dotTex(), opacity: 0 }, 3); [-1, 1].forEach(k => P_(8, 8, mBlush, 1).set((u, v) => [k * .044 + (u - .5) * .040, -.020 + (v - .5) * .030, .0008]));
    const drop = new T.MeshPhongMaterial({ color: 0xdff0ff, specular: 0xffffff, shininess: 120, transparent: true, opacity: .42, depthWrite: false }); own.push(drop);
    const bead = () => { const e = new T.Mesh(BALL, drop); e.visible = false; e.userData.hdS = 1; F.live.add(e); return e; }, sweat = [bead(), bead(), bead(), bead()], tears = [bead(), bead()];
    const base = { lu: .1, ll: 0, ew: 0, bY: 0, bA: 0, bK: 0, mC: .12, mW: 1, mO: 0, mR: 0, mT: 0, mG: 0, mS: 0, bl: 0, sw: 0, tr: 0, talk: 0 };
    let kEye = '', kBrow = '', kMouth = ''; const cv = (t, p) => Math.pow(Math.max(0, 1 - t * t), p), lp = F.I.lip, mw0 = R(.94, 1.10);
    F.anim = (fx, dt, now, extra) => {
      const P = fx ? fx.P : base, B = fx ? fx.base : base, rel = k => (P[k] || 0) - (B[k] || 0) * .7, blink = fx ? fx.blink || 0 : 0;      // 原版的「平常臉」偏卡通（笑眼、張嘴），寫實版只取三成
      const wide = clamp01(P.ew || 0), shut = clamp01(Math.max(.07 + rel('lu') * .85, blink) * (1 - wide * .8)), lo = clamp01(rel('ll')) * (1 - wide), gx = Math.max(-1, Math.min(1, extra.gx)), gy = Math.max(-1, Math.min(1, extra.gy));
      const ke = [shut, lo, wide, gx, gy].map(v => Math.round(v * 40)).join();
      if (ke !== kEye) { kEye = ke;
        for (const E of eyes) { const k = E.k, YT = t => EY + eh * (1 + wide * .4) * cv(t + .08, .7) * (1 - .06 * t) + tilt * t, YB = t => EY - eh * .78 * cv(t - .06, .85) + tilt * t, edge = t => YT(t) - (YT(t) - YB(t)) * shut, bot = t => Math.min(edge(t), YB(t) + (YT(t) - YB(t)) * lo * .5), at = u => { const t = k > 0 ? u * 2 - 1 : 1 - u * 2; return [t, k * (ex + t * ew)]; };
          E.white.set((u, v) => { const [t, x] = at(u), y = YB(t) + (YT(t) - YB(t)) * v; return [x, y, .0007 + .0012 * cv(t, .8), .5 + (x - k * ex) / (ew * 2) - gx * .17, .5 + (y - EY) / (eh * 2.05) - gy * .13]; });
          E.gloss.set((u, v) => { const [t, x] = at(u), y = YB(t) + (YT(t) - YB(t)) * v; return [x, y, .0011 + .0012 * cv(t, .8)]; });
          E.up.set((u, v) => { const [t, x] = at(u), y0 = edge(t), y1 = YT(t) + .0040 * cv(t * .9, .5) + wide * .001; return [x, y0 + (y1 - y0) * v, (.0030 * (1 - v) + .0004) * (.35 + .65 * cv(t, .5))]; });
          E.low.set((u, v) => { const [t, x] = at(u), y1 = bot(t), y0 = YB(t) - .0032 * cv(t * .9, .5); return [x, y0 + (y1 - y0) * v, (.0020 * v + .0004) * (.35 + .65 * cv(t, .5))]; });
          E.lash.set((u, v) => { const [t, x] = at(u), y = edge(t), th = .0006 + .0017 * cv(t - .15, .6); return [x * (1 + Math.max(0, t) * .008), y - .0005 + th * v + Math.max(0, t - .75) * .004 * v, .0037 * (.35 + .65 * cv(t, .5)), k > 0 ? u : 1 - u, v]; });
          E.lash2.set((u, v) => { const [t, x] = at(u), y = bot(t); return [x, y - .0008 + .0012 * v, .0027 * (.35 + .65 * cv(t, .5)), .2 + u * .6, .25 + v * .5]; });
          E.fold.set((u, v) => { const [t, x] = at(u), y = YT(t) + .0030 * cv(t * .85, .5) - shut * .0014; return [x, y + .0014 * v, .0035 * cv(t, .5) + .0007, .1 + u * .8, .2 + v * .6]; }); } }
      const bY = rel('bY'), bA = rel('bA'), bK = P.bK || 0, kb = [bY, bA, bK].map(v => Math.round(v * 40)).join();
      if (kb !== kBrow) { kBrow = kb; for (const b of brows) { const k = b.k; b.m.set((u, v) => { const t = k > 0 ? u : 1 - u, x = k * (.0098 + t * .0375) * F.I.wide, arch = Math.sin(Math.min(1, t * 1.25) * 1.95) * .0052 - t * t * .0026, y = .0258 + arch + bY * (.0070 - t * .0018) - bA * (.0070 - t * .0105) + (k > 0 ? bK * .005 : 0), th = .0088 * bw * (1 - t * t * .4); return [x + k * Math.max(0, bA) * (1 - t) * -.0024, y + (v - .5) * th, .0016 + Math.max(0, bY) * .0005, t, v]; }); } }
      const tk = (P.talk || 0) > .01 ? Math.abs(Math.sin(now / 62 + F.seed)) * P.talk : 0, mC = rel('mC'), open = clamp01(rel('mO') + tk * 1.3 + extra.pant), rnd = clamp01(rel('mR')), mS = (P.mS || 0) * .5, mT = clamp01(rel('mT') + (open > .25 ? .35 : 0)), mG = clamp01(rel('mG')), wm = Math.max(.7, Math.min(1.35, 1 + ((P.mW || 1) - (B.mW || 1)) + ((B.mW || 1) - 1) * .3));
      const km = [mC, open, rnd, wm, mS, mT, mG].map(v => Math.round(v * 40)).join();
      if (km !== kMouth) { kMouth = km; const hw = .0228 * mw0 * wm * (1 - rnd * .32), oh = open * .019, X = u => (u * 2 - 1) * hw, cy = t => MY + mC * .0074 * t * t - mC * .0016 + mS * t * .0038, par = t => cv(t, .62 + (1 - rnd) * .38), yT = u => { const t = u * 2 - 1; return cy(t) + (oh * (.14 + rnd * .22)) * par(t); }, yB = u => { const t = u * 2 - 1; return cy(t) - (oh * (.86 - rnd * .1) + Math.max(0, mC) * oh * .15) * par(t); };
        const bow = t => cv(t, .55) * (1 - .24 * Math.exp(-t * t / .022) + .12 * Math.exp(-(Math.abs(t) - .26) * (Math.abs(t) - .26) / .02)), hi = u => yT(u) + .0005 * lp + .0043 * lp * bow(u * 2 - 1), lw = u => yB(u) - .0006 * lp - .0058 * lp * cv(u * 2 - 1, .75);
        mouth.up.set((u, v) => [X(u), yT(u) + (hi(u) - yT(u)) * v, .0006 + Math.sin(Math.PI * (.12 + v * .82)) * .0022 * cv(u * 2 - 1, .5)]); mouth.low.set((u, v) => [X(u), lw(u) + (yB(u) - lw(u)) * v, .0006 + Math.sin(Math.PI * (.06 + v * .84)) * .0028 * cv(u * 2 - 1, .5)]); mouth.line.set((u, v) => [X(u) * 1.03, yT(u) + (v - .5) * (.0010 + (Math.abs(u - .5) > .47 ? .0005 : 0)), .0018 * cv(u * 2 - 1, .5) + .0010]);
        const show = oh > .0012; mouth.cav.visible = show; mouth.line.visible = !show || oh < .004; mouth.teeth.visible = show && mT > .12; mouth.teeth2.visible = show && mT > .55 && oh > .006; mouth.tongue.visible = oh > .007 && (mG > .12 || open > .55);
        if (show) { mouth.cav.set((u, v) => [X(u), yB(u) + (yT(u) - yB(u)) * v, .0007]); const th = u => Math.min(yT(u) - yB(u), .0044) * cv(u * 2 - 1, .2); mouth.teeth.set((u, v) => { const x = .06 + u * .88; return [X(x), yT(x) - th(x) * (1 - v), .0012, u, v]; }); mouth.teeth2.set((u, v) => { const x = .14 + u * .72; return [X(x), yB(x) + th(x) * .55 * v, .0011, u, 1 - v]; }); mouth.tongue.set((u, v) => { const x = .22 + u * .56; return [X(x), yB(x) + (yT(x) - yB(x)) * v * .42 * Math.sin(Math.PI * (.12 + u * .76)), .0010]; }); } }
      mBlush.opacity = clamp01(.02 + rel('bl') * .28);
      const sw = Math.max(rel('sw'), extra.sweat), t = now / 1000 + F.seed;
      sweat.forEach((m, i) => { m.visible = sw > .2; if (!m.visible) return; const q = (t * (.16 + i * .035) + i * .29) % 1, x = [-.050, .036, -.024, .058][i], y = [.044, .048, .050, .026][i] - q * q * .045, r = .0008 + .0008 * Math.min(1, sw); m.position.set(x, y, F.z(x, y) + .001); m.scale.set(r * .8, r * (1.1 + q), r * .65); });
      const tr = rel('tr'); tears.forEach((m, i) => { m.visible = tr > .15; if (!m.visible) return; const k = i ? 1 : -1, q = (t * .55 + i * .4) % 1, x = k * (EX + .005 + q * .005), y = EY - .008 - q * .046; m.position.set(x, y, F.z(x, y) + .0013); m.scale.set(.0021 * tr, .0036 * tr, .0016); });
    };
  }
  const BALL = new T.SphereGeometry(1, 14, 10);
  function merge(list) {      // 小零件併成一個網格
    let n = 0, m = 0; for (const [g] of list) { n += g.attributes.position.count; m += g.index.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint16Array(m), v = new T.Vector3(), nm = new T.Matrix3(); let o = 0, q = 0;
    for (const [g, M] of list) { const p = g.attributes.position, a = g.attributes.normal; nm.getNormalMatrix(M); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, (o + i) * 3); v.fromBufferAttribute(a, i).applyMatrix3(nm).normalize().toArray(N, (o + i) * 3); } for (let i = 0; i < g.index.count; i++) I[q + i] = g.index.getX(i) + o; o += p.count; q += g.index.count; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
  }
  const MX = (x, y, z, sx, sy, sz, rx, ry, rz) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx, sy, sz));
  const HAIR = { bald: 0, buzz: 0, short: 'short', undercut: 'short', mohawk: 'short', sidepart: 'short', kr: 'mid', mid: 'mid', bob: 'mid', flip: 'mid', layered: 'mid', wavy: 'mid', mullet: 'long', long: 'long', dreads: 'long', curly: 'curly', afro: 'curly', twist: 'curly', cornrow: 0, pony: 'tail', braid: 'tail', bun: 'short', topknot: 'short' };

  /* ── 5. 建立一位球員 ── */
  const DUMMY = [], IDENT = []; const capCache = new Map();
  function capTex(c) {
    const key = c.cap + '|' + (c.team && c.team.id) + '|' + !!c.ump; if (capCache.has(key)) return capCache.get(key); const cv = canvas(512, 256), t = new T.CanvasTexture(cv); t.anisotropy = 8; capCache.set(key, t);
    const draw = () => { const g = cv.getContext('2d'), base = tame(c.cap), R = rng(hash(key)); g.fillStyle = base; g.fillRect(0, 0, 512, 256); grain(g, 0, 0, 512, 256, 3600, .045, R);
      for (let i = 0; i < 6; i++) { const x = (i / 6 * .66) * 512; for (const [dx, a] of [[0, .32], [-2.4, .12], [2.4, .12]]) { g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.fillRect(x + dx, 0, 1.2, 256); } g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x + 28, 118, 2.2, 3, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 247, 338, 2); g.fillRect(0, 251, 338, 1);
      g.save(); g.beginPath(); g.rect(342, 0, 170, 128); g.clip(); for (let i = 1; i < 7; i++) { g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(342, 6 + i * 17, 170, 1.4); } g.restore(); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(342, 128, 170, 128);
      const im = !c.ump && icon(c.team, draw); if (im) g.drawImage(im, 169 - 21, 158 - 30, 42, 62); t.needsUpdate = true; };
    draw(); return t;
  }
  RB.make = function (r, c) {
    const root = new T.Group(); root.userData.rb = 1; scene.add(root); const vis = c.vis, R = rng(c.seed), own = [], U = { gh: { value: 0 }, dirt: { value: new T.Vector3() }, seed: { value: R(0, 40) } }, N = texN();
    c.iris = vis.eyeCol || ['#4a2a14', '#3a2010', '#54321a', '#2e1b10'][c.seed % 4]; c.hair = vis.hairCol || '#17110d'; c.browC = css(C(vis.brow === undefined ? c.hair : c.hair).multiplyScalar(lum(c.hair) > .5 ? .62 : .8).lerp(C('#1a100b'), lum(c.hair) > .5 ? .25 : .1)); c.lipC = css(C(c.skin).lerp(C('#9c4a48'), .38)); c.hairBack = HAIR[vis.hair] === 'long' || HAIR[vis.hair] === 'mid' ? c.hair : '';
    const cv = canvas(N), map = new T.CanvasTexture(cv); map.anisotropy = TOUCH ? 4 : 8; own.push(map);
    const repaint = () => { paintKit(cv.getContext('2d'), N, c, rng(c.seed)); map.needsUpdate = true; }; if (c.team) c.emblem = () => icon(c.team); if (c.team && !icon(c.team, () => { if (P.root.parent) repaint(); })) { /* 隊徽載入後會重畫一次 */ }
    const nT = lvl() === 'low' ? null : normalTex, bodyM = patch(new T.MeshPhongMaterial({ map, normalMap: nT, vertexColors: true, skinning: true, specular: 0x26221f, shininess: 15 }), U, 0); if (nT) bodyM.normalScale.set(1.55, 1.55); own.push(bodyM);
    while (DUMMY.length < NB) { DUMMY.push(new T.Bone()); IDENT.push(new T.Matrix4()); }
    const sk = new T.Skeleton(DUMMY, IDENT); sk.update = () => { if (sk.dirty && sk.boneTexture) { sk.boneTexture.needsUpdate = true; sk.dirty = false; } };
    const skinned = (g, m) => { const e = new T.SkinnedMesh(g, m); e.bindMode = 'detached'; e.skeleton = sk; e.castShadow = e.receiveShadow = true; e.userData.hdS = 1; root.add(e); return e; };
    const body = skinned(geo('b1'), bodyM), mesh = (g, m, p) => { const e = new T.Mesh(g, m); e.castShadow = e.receiveShadow = true; e.userData.hdS = 1; (p || root).add(e); return e; };
    const gear = (o, kind, refl) => { const m = patch(new T.MeshPhongMaterial(Object.assign({ vertexColors: true }, o)), U, kind || 2); if (refl) { m.envMap = env(); m.combine = T.AddOperation; m.reflectivity = refl; m.userData.rk = refl; ENVM.add(m); } own.push(m); return m; };
    let guard = null; if (c.catcher) guard = skinned(geo('gear'), patch(new T.MeshPhongMaterial({ color: C(tame(c.cap)).multiplyScalar(.86), vertexColors: true, skinning: true, specular: 0x555555, shininess: 46 }), U, 2)), own.push(guard.material);
    // 頭
    const head = new T.Group(); root.add(head); head.scale.setScalar(.985 + ((vis.hs || 1) - 1) * .5); const I = identity(vis, c.seed), farC = paintFace(512, c, true), farT = new T.CanvasTexture(farC); farT.anisotropy = 4; own.push(farT);
    const headM = patch(new T.MeshPhongMaterial({ map: farT, vertexColors: true, specular: 0x221b16, shininess: 20 }), U, 1); own.push(headM);
    const F = { head, own, U, I, z: I.z, uv: (x, y) => { const p = FU(x / I.wide, y / I.long); return [p[0] / 1024, 1 - p[1] / 512]; }, seed: R(0, 9), live: new T.Group(), nearT: null, anim: null }; F.live.visible = false; head.add(F.live);
    const hg = {}; const headGeo = n => { if (hg[n]) return hg[n]; const g0 = geo(n), g = new T.BufferGeometry(); for (const k of ['normal', 'color', 'uv']) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const a = g0.attributes.position.array, b = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2]; b[i] = I.X(x, y); b[i + 1] = I.Y(x, y); b[i + 2] = z + (z > 0 ? I.dz(x, y) * smooth(0, .03, z) : 0); } g.setAttribute('position', new T.BufferAttribute(b, 3)); g.computeBoundingSphere(); own.push(g); return (hg[n] = g); };
    const face = mesh(headGeo('h1'), headM, head), wear = [], hs = HAIR[vis.hair] === undefined ? 'short' : HAIR[vis.hair];
    if (hs) { const k = C(c.hair), m = gear({ color: k.multiplyScalar(1.25), map: hairTex(), specular: 0x35302a, shininess: 26 }); wear.push([mesh(geo('hair_' + hs), m, head), 'hair_' + hs, 'hair_' + hs + '1']); wear[0][0].scale.set(I.wide * 1.005, I.long, 1); }
    const hat = c.bare ? '' : c.helmet ? 'helmet' : c.catcher ? 'chelm' : 'cap'; let flap = null, hatM = null;
    if (hat === 'cap') { const m = gear({ map: capTex(c), specular: 0x14120f, shininess: 8, side: T.DoubleSide }); hatM = mesh(geo('cap'), m, head); wear.push([hatM, 'cap', 'cap1']); }
    else if (hat) { const m = gear({ color: C(tame(c.cap)), specular: 0x5c5c5c, shininess: 130, side: T.DoubleSide }, 2, .16); hatM = mesh(geo(hat), m, head); wear.push([hatM, hat, hat + '1']); if (hat === 'helmet') { flap = mesh(geo('cflap'), m, head);
      const dm = gear({ transparent: true, alphaTest: .05, specular: 0x555555, shininess: 60, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexColors: false }), put = () => { const im = icon(c.team, put); if (im) { dm.map = tex('dec' + c.team.id, 128, 128, g => g.drawImage(im, 0, 0, 128, 128)); dm.needsUpdate = true; dec.visible = true; } }, dec = mesh(new T.SphereGeometry(1, 10, 10, Math.PI / 2 - .22, .44, 1.00, .40), dm, head); dec.geometry.scale(.0980, .0985, .1190); dec.position.set(0, .0465, -.0095); dec.castShadow = false; dec.visible = false; own.push(dec.geometry); put(); wear.push([dec, null]); } }
    if (c.catcher || c.ump) wear.push([mesh(geo('mask'), gear({ color: 0x1d1e23, specular: 0x8a8f98, shininess: 60, vertexColors: false }), head), 'mask', 'mask1']);
    if (hatM) hatM.scale.set(I.wide, I.long, 1); if (flap) flap.scale.set(I.wide, I.long, 1);
    { const L = [], G_ = []; const zf = (x, y) => I.z(x, y); if (vis.glasses || vis.shades) { const ex = EX * I.wide, RIM = new T.TorusGeometry(1, .07, 5, 26); for (const s of [-1, 1]) { if (vis.shades) G_.push([BALL, MX(s * ex * 1.06, EY - .001, zf(ex, EY) + .0125, .0215, .0125, .0045, 0, s * .28, s * -.05)]); else { const q = vis.glasses === 2; L.push([RIM, MX(s * ex * 1.05, EY - .001, zf(ex, EY) + .0135, .0185, q ? .0125 : .0165, .0185, 0, s * .20, 0)]); } L.push([BALL, MX(s * .0665, EY + .004, .058, .0014, .0018, .033, 0, s * .34, 0)]); } L.push([BALL, MX(0, EY + .003, zf(0, EY) + .0055, .0105, .0016, .0016)]); own.push(RIM); }
      if (L.length) { const g = merge(L); own.push(g); wear.push([mesh(g, gear({ color: 0x1f2026, specular: 0x9aa0b0, shininess: 80, vertexColors: false }), head), null, 0]); } if (G_.length) { const g = merge(G_); own.push(g); wear.push([mesh(g, gear({ color: 0x0c1018, specular: 0xbfd4ff, shininess: 130, vertexColors: false }, 2, .3), head), null, 0]); }
      if (vis.earring) { const g = merge([[BALL, MX(-.0795 * I.wide, -.0275, -.006, .0036, .0036, .0036)], [BALL, MX(.0795 * I.wide, -.0275, -.006, .0036, .0036, .0036)]]); own.push(g); wear.push([mesh(g, gear({ color: 0xe6c25a, specular: 0xfff2b0, shininess: 90, vertexColors: false }), head), null, 0]); } }
    // 手：手套、球
    const gloveM = gear({ color: C(tame(c.glove)).multiplyScalar(.86), map: leatherTex(), specular: 0x1d1610, shininess: 18 }), hands = [0, 1].map(i => { const h = new T.Group(); root.add(h); const gl = mesh(geo(c.catcher ? 'mitt0' : 'glove0'), gloveM, h); gl.visible = false; gl.scale.x = i ? 1 : -1; return { h, gl, lv: -1 }; });
    if (gloveM.map) gloveM.map.wrapS = gloveM.map.wrapT = T.RepeatWrapping;
    gloveM.side = T.DoubleSide;
    repaint();
    const P = { r, c, root, body, sk, head, face, headM, F, guard, hands, flap, U, own, lod: -1, near: false, phi: [0, 0, 0, 0], tw: [0, 0], high: c.high, wear, farT, chain: null,
      setLod(l) { if (l === P.lod) return; P.lod = l; body.geometry = geo('b' + l); face.geometry = l < 2 ? headGeo('h' + l) : geo('h2'); if (guard) guard.geometry = geo(l ? 'gear1' : 'gear'); for (const [m, a, b] of wear) { if (a) m.geometry = geo(l ? b : a); else if (b === 0) m.visible = l < 2; } hands.forEach(h => { h.lv = -1; }); if (flap) flap.visible = l < 2; },
      setNear(v) { if (v === P.near) return; P.near = v; if (v && !F.nearT) { F.nearT = new T.CanvasTexture(paintFace(lvl() === 'low' || TOUCH ? 768 : 1024, c, false)); F.nearT.anisotropy = 8; own.push(F.nearT); liveFace(F, c); } headM.map = v ? F.nearT : farT; F.live.visible = v; },
      glove(i, on, shut) { const h = hands[i]; h.gl.visible = on; if (!on) return; const q = c.catcher ? (shut > .5 ? 1 : 0) : shut < .22 ? 0 : shut < .72 ? 1 : 2; if (q !== h.lv) { h.lv = q; h.gl.geometry = geo((c.catcher ? 'mitt' : 'glove') + q + (P.lod ? 'a' : '')); } },
      dispose() { RB.players.delete(P); scene.remove(root); own.forEach(o => { ENVM.delete(o); if (o.dispose) o.dispose(); }); if (sk.boneTexture) sk.boneTexture.dispose(); }, skin: q => skin(P, q) };
    RB.players.add(P); P.setLod(1); return P;
  };

  /* ── 6. 骨架：由姿勢（關節位置與方向）算出每根骨頭的矩陣；全程不配置物件 ── */
  const A3 = () => new Float64Array(3), A9 = () => new Float64Array(9);
  const FP = A9(), FW = A9(), FC = A9(), FNk = A9(), F0 = A9(), F1 = A9(), F2 = A9(), F3 = A9(), F4 = A9(), FH = A9(), FJ = A9(), v1 = A3(), v2 = A3(), v3 = A3(), v4 = A3(), v5 = A3(), v6 = A3();
  const nz = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
  const frame = (o, y, z) => { const d = y[0] * z[0] + y[1] * z[1] + y[2] * z[2]; let a = z[0] - y[0] * d, b = z[1] - y[1] * d, c = z[2] - y[2] * d; const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; o[3] = y[0]; o[4] = y[1]; o[5] = y[2]; o[6] = a; o[7] = b; o[8] = c; o[0] = y[1] * c - y[2] * b; o[1] = y[2] * a - y[0] * c; o[2] = y[0] * b - y[1] * a; return o; };      // [X,Y,Z] 三軸；Y 沿骨頭、Z 朝前
  const rotMin = (o, v, a, b) => { const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sx = a[0] + b[0], sy = a[1] + b[1], sz = a[2] + b[2], k = (sx * v[0] + sy * v[1] + sz * v[2]) / Math.max(.02, 1 + c), q = 2 * (a[0] * v[0] + a[1] * v[1] + a[2] * v[2]); const x = v[0] - k * sx + q * b[0], y = v[1] - k * sy + q * b[1], z = v[2] - k * sz + q * b[2]; o[0] = x; o[1] = y; o[2] = z; return nz(o); };
  const spin = (o, v, a, t) => { const c = Math.cos(t), s = Math.sin(t), d = (a[0] * v[0] + a[1] * v[1] + a[2] * v[2]) * (1 - c), x = v[0] * c + (a[1] * v[2] - a[2] * v[1]) * s + a[0] * d, y = v[1] * c + (a[2] * v[0] - a[0] * v[2]) * s + a[1] * d, z = v[2] * c + (a[0] * v[1] - a[1] * v[0]) * s + a[2] * d; o[0] = x; o[1] = y; o[2] = z; return o; };
  const ang = (a, b, ax) => { const d = ax[0] * b[0] + ax[1] * b[1] + ax[2] * b[2], x = b[0] - ax[0] * d, y = b[1] - ax[1] * d, z = b[2] - ax[2] * d; return Math.atan2(ax[0] * (a[1] * z - a[2] * y) + ax[1] * (a[2] * x - a[0] * z) + ax[2] * (a[0] * y - a[1] * x), a[0] * x + a[1] * y + a[2] * z); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const mid = (o, a, b) => { v5[0] = a[3] + b[3]; v5[1] = a[4] + b[4]; v5[2] = a[5] + b[5]; if (Math.hypot(v5[0], v5[1], v5[2]) < .05) { v5[0] = a[3]; v5[1] = a[4]; v5[2] = a[5]; } nz(v5); v6[0] = a[6] + b[6]; v6[1] = a[7] + b[7]; v6[2] = a[8] + b[8]; if (Math.hypot(v6[0], v6[1], v6[2]) < .05) { v6[0] = a[6]; v6[1] = a[7]; v6[2] = a[8]; } return frame(o, v5, v6); };
  let M = null;
  function bone(i, f, px, py, pz, sx, sy, sz) {
    const b = i * 12, o = i * 16, x0 = f[0] * sx, x1 = f[1] * sx, x2 = f[2] * sx, y0 = f[3] * sy, y1 = f[4] * sy, y2 = f[5] * sy, z0 = f[6] * sz, z1 = f[7] * sz, z2 = f[8] * sz, B = BX;
    for (let c = 0; c < 3; c++) { const p = B[b + c], q = B[b + 4 + c], r = B[b + 8 + c]; M[o + c * 4] = x0 * p + y0 * q + z0 * r; M[o + c * 4 + 1] = x1 * p + y1 * q + z1 * r; M[o + c * 4 + 2] = x2 * p + y2 * q + z2 * r; M[o + c * 4 + 3] = 0; }
    const d = B[b + 3], e = B[b + 7], g = B[b + 11]; M[o + 12] = px - x0 * d - y0 * e - z0 * g; M[o + 13] = py - x1 * d - y1 * e - z1 * g; M[o + 14] = pz - x2 * d - y2 * e - z2 * g; M[o + 15] = 1;
  }
  const bindAx = (o, R, i, k) => { const b = i * 12 + k * 4, x = BX[b], y = BX[b + 1], z = BX[b + 2]; o[0] = R[0] * x + R[3] * y + R[6] * z; o[1] = R[1] * x + R[4] * y + R[7] * z; o[2] = R[2] * x + R[5] * y + R[8] * z; return o; };      // 靜止姿勢的骨軸，跟著母體框架轉
  const sub = (o, a, b) => { o[0] = a.x - b.x; o[1] = a.y - b.y; o[2] = a.z - b.z; return o; };
  const set9 = (o, x, y) => { o[0] = x.x; o[1] = x.y; o[2] = x.z; o[3] = y.x; o[4] = y.y; o[5] = y.z; const d = o[0] * o[3] + o[1] * o[4] + o[2] * o[5]; o[0] -= o[3] * d; o[1] -= o[4] * d; o[2] -= o[5] * d; const l = Math.hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; o[6] = o[1] * o[5] - o[2] * o[4]; o[7] = o[2] * o[3] - o[0] * o[5]; o[8] = o[0] * o[4] - o[1] * o[3]; return o; };
  const quat9 = (o, q) => { const x = q.x, y = q.y, z = q.z, w = q.w; o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y + z * w); o[2] = 2 * (x * z - y * w); o[3] = 2 * (x * y - z * w); o[4] = 1 - 2 * (x * x + z * z); o[5] = 2 * (y * z + x * w); o[6] = 2 * (x * z + y * w); o[7] = 2 * (y * z - x * w); o[8] = 1 - 2 * (x * x + y * y); return o; };
  function twistZ(P, k, y, z0, want, wt, dt) {      // 讓膝蓋／手肘朝向彎曲方向；角度用阻尼跟隨，不會一格翻轉
    let a = wt > .001 ? ang(z0, want, y) * wt : 0; const d = wrap(a - P.phi[k]); P.phi[k] += Math.abs(d) > 2.4 && dt > .2 ? d : d * (1 - Math.exp(-dt * 22)); P.phi[k] = wrap(P.phi[k]); return P.phi[k];
  }
  const FREST = [], THUMB = { d: new T.Vector3(.60, -.68, .42).normalize(), to: new T.Vector3(-.34, -.50, .80).normalize() }; THUMB.ax = new T.Vector3().crossVectors(THUMB.d, THUMB.to).normalize(); THUMB.a = THUMB.d.angleTo(THUMB.to);
  function fingerRest() {      // 每個指節相對於上一節的位置（手掌座標）
    for (let s = 0; s < 2; s++) { const b = 4 + s * 26 + 5, h = D.bones[b], H = [h[0], h[4], h[8], h[1], h[5], h[9], h[2], h[6], h[10]], at = i => D.bones[b + i], a = []; for (let i = 1; i <= 14; i++) { const j = i <= 12 ? (i - 1) % 3 : i - 13, p = at(i), q = j ? at(i - 1) : h, d = [p[3] - q[3], p[7] - q[7], p[11] - q[11]]; a.push([H[0] * d[0] + H[1] * d[1] + H[2] * d[2], H[3] * d[0] + H[4] * d[1] + H[5] * d[2], H[6] * d[0] + H[7] * d[1] + H[8] * d[2]]); } FREST.push(a); }
  }
  function fingers(b, s, px, py, pz, curl, split, sc) {      // FH＝手掌框架
    if (!FREST.length) fingerRest(); const L = FREST[s], e = s ? 1 : -1;
    for (let f = 0; f < 4; f++) { let x = px, y = py, z = pz; FJ.set(FH); const k = Math.max(0, curl * (1 + (f - 1.5) * .07) + split * (f - 1.5) * .05);
      for (let j = 0; j < 3; j++) { const q = L[f * 3 + j]; x += (FJ[0] * q[0] + FJ[3] * q[1] + FJ[6] * q[2]) * sc; y += (FJ[1] * q[0] + FJ[4] * q[1] + FJ[7] * q[2]) * sc; z += (FJ[2] * q[0] + FJ[5] * q[1] + FJ[8] * q[2]) * sc; const a = -k * [.78, 1.02, .66][j], c = Math.cos(a), n = Math.sin(a); for (let i = 0; i < 3; i++) { const Y = FJ[3 + i], Z = FJ[6 + i]; FJ[3 + i] = Y * c + Z * n; FJ[6 + i] = -Y * n + Z * c; } bone(b + 6 + f * 3 + j, FJ, x, y, z, sc, sc, sc); } }
    let x = px, y = py, z = pz; FJ.set(FH); for (let j = 0; j < 2; j++) { const q = L[12 + j]; x += (FJ[0] * q[0] + FJ[3] * q[1] + FJ[6] * q[2]) * sc; y += (FJ[1] * q[0] + FJ[4] * q[1] + FJ[7] * q[2]) * sc; z += (FJ[2] * q[0] + FJ[5] * q[1] + FJ[8] * q[2]) * sc; const A = THUMB.ax, a = Math.min(1.15, curl * .62) * THUMB.a * (j ? .45 : .8); v4[0] = FJ[0] * A.x + FJ[3] * e * A.y + FJ[6] * e * A.z; v4[1] = FJ[1] * A.x + FJ[4] * e * A.y + FJ[7] * e * A.z; v4[2] = FJ[2] * A.x + FJ[5] * e * A.y + FJ[8] * e * A.z; for (let k = 0; k < 9; k += 3) { v3[0] = FJ[k]; v3[1] = FJ[k + 1]; v3[2] = FJ[k + 2]; spin(v3, v3, v4, a * e); FJ[k] = v3[0]; FJ[k + 1] = v3[1]; FJ[k + 2] = v3[2]; } bone(b + 18 + j, FJ, x, y, z, sc, sc, sc); }
  }
  function skin(P, q) {
    M = P.sk.boneMatrices; const w = q.w, dt = q.dt, bl = q.belly || 0;
    set9(FP, q.hx, q.upP); set9(FC, q.cx, q.upC); mid(FW, FP, FC);
    bone(0, FP, q.hip.x, q.hip.y, q.hip.z, w, 1, w); bone(1, FW, q.waist.x + FW[6] * bl * .06, q.waist.y + FW[7] * bl * .06, q.waist.z + FW[8] * bl * .06, w * (1 + bl * .35), 1, w * (1 + bl * 1.1)); bone(2, FC, q.chest.x, q.chest.y, q.chest.z, w, 1, w * (1 + (q.breathe || 0)));
    quat9(F0, q.head); mid(FNk, FC, F0); bone(3, FNk, q.neck.x, q.neck.y, q.neck.z, .5 + .5 * w, 1, .5 + .5 * w);
    for (let s = 0; s < 2; s++) {
      const b = 4 + s * 26, aw = q.aw * (.5 + .5 * w), S = q.sh[s], E = q.el[s], W = q.wr[s];
      // 手臂
      bindAx(v1, FC, b + 1, 1); bindAx(v2, FC, b + 1, 2); frame(F0, v1, v2); sub(v3, S, E); const l1 = Math.hypot(v3[0], v3[1], v3[2]) || .31; nz(v3); rotMin(v4, v2, v1, v3);
      const bx = E.x - (S.x + W.x) / 2, by = E.y - (S.y + W.y) / 2, bz = E.z - (S.z + W.z) / 2, bh = Math.hypot(bx, by, bz); v5[0] = -bx; v5[1] = -by; v5[2] = -bz; const ph = twistZ(P, s, v3, v4, v5, smooth(.03, .10, bh), dt);
      spin(v6, v4, v3, ph * .45); frame(F1, v3, v6); spin(v6, v4, v3, ph); frame(F2, v3, v6);      // F1 上臂、F2 手肘端
      sub(v1, E, W); const l2 = Math.hypot(v1[0], v1[1], v1[2]) || .31; nz(v1); v4[0] = F2[6]; v4[1] = F2[7]; v4[2] = F2[8]; rotMin(v2, v4, v3, v1); frame(F3, v1, v2);
      const ra = 1 - .20 * q.raise[s]; mid(F4, F0, F1); bone(b, F4, S.x, S.y, S.z, aw * ra, 1, aw * ra); bone(b + 1, F1, S.x, S.y, S.z, aw * (.5 + .5 * ra), l1 / .31, aw * (.5 + .5 * ra)); mid(F4, F2, F3); bone(b + 2, F4, E.x, E.y, E.z, aw, 1, aw); bone(b + 3, F3, E.x, E.y, E.z, aw, l2 / .31, aw);
      quat9(FH, q.hand[s]); { const a = (b + 3) * 12, h = (b + 5) * 12 + 8; let u = BX[a] * BX[h] + BX[a + 1] * BX[h + 1] + BX[a + 2] * BX[h + 2], t = BX[a + 8] * BX[h] + BX[a + 9] * BX[h + 1] + BX[a + 10] * BX[h + 2]; v4[0] = F3[0] * u + F3[6] * t; v4[1] = F3[1] * u + F3[7] * t; v4[2] = F3[2] * u + F3[8] * t; v5[0] = FH[6]; v5[1] = FH[7]; v5[2] = FH[8]; let tw = ang(v4, v5, v1); tw = P.tw[s] + wrap(tw - P.tw[s]) * (1 - Math.exp(-dt * 26)); P.tw[s] = wrap(tw); v6[0] = F3[6]; v6[1] = F3[7]; v6[2] = F3[8]; spin(v6, v6, v1, P.tw[s] * .55); frame(F4, v1, v6); bone(b + 4, F4, W.x, W.y, W.z, aw, l2 / .31, aw); }
      const hw = q.gloved[s] ? .30 : .94 + .06 * aw; bone(b + 5, FH, W.x, W.y, W.z, hw, hw, hw); fingers(b, s, W.x, W.y, W.z, q.curl[s], q.split[s], hw);
      // 腿
      const J = q.hj[s], K = q.kn[s], A = q.an[s], lw = q.lw * (.45 + .55 * w), sw = lw * (P.high ? .90 : 1); bindAx(v1, FP, b + 21, 1); bindAx(v2, FP, b + 21, 2); frame(F0, v1, v2); sub(v3, J, K); const m1 = Math.hypot(v3[0], v3[1], v3[2]) || .455; nz(v3); rotMin(v4, v2, v1, v3);
      const kx = K.x - (J.x + A.x) / 2, ky = K.y - (J.y + A.y) / 2, kz = K.z - (J.z + A.z) / 2; v5[0] = kx; v5[1] = ky; v5[2] = kz; const pk = twistZ(P, 2 + s, v3, v4, v5, smooth(.03, .12, Math.hypot(kx, ky, kz)), dt); spin(v6, v4, v3, pk); frame(F1, v3, v6);
      sub(v1, K, A); const m2 = Math.hypot(v1[0], v1[1], v1[2]) || .445; nz(v1); v4[0] = F1[6]; v4[1] = F1[7]; v4[2] = F1[8]; rotMin(v2, v4, v3, v1); frame(F3, v1, v2);
      mid(F4, F0, F1); bone(b + 20, F4, J.x, J.y, J.z, lw, 1, lw); bone(b + 21, F1, J.x, J.y, J.z, lw, m1 / .455, lw); mid(F4, F1, F3); bone(b + 22, F4, K.x, K.y, K.z, lw, 1, lw * 1.03); bone(b + 23, F3, K.x, K.y, K.z, sw, m2 / .445, sw);
      const yw = q.fyaw[s], pt = q.fpit[s], cy = Math.cos(yw), sy = Math.sin(yw), cp = Math.cos(pt), sp = Math.sin(pt), f = q.ft[s]; v1[0] = sy * sp; v1[1] = cp; v1[2] = cy * sp; v2[0] = sy * cp; v2[1] = -sp; v2[2] = cy * cp; frame(F4, v1, v2); bone(b + 24, F4, f.x, f.y, f.z, 1, 1, 1);
      const tp = q.toe[s], t2 = pt + tp, c2 = Math.cos(t2), s2 = Math.sin(t2), tx = f.x + F4[3] * .02 + F4[6] * .125, ty = f.y + F4[4] * .02 + F4[7] * .125, tz = f.z + F4[5] * .02 + F4[8] * .125; v1[0] = sy * s2; v1[1] = c2; v1[2] = cy * s2; v2[0] = sy * c2; v2[1] = -s2; v2[2] = cy * c2; frame(F4, v1, v2); bone(b + 25, F4, tx, ty, tz, 1, 1, 1);
    }
    P.sk.dirty = true;
  }
  RB.eye = { x: EX, y: EY };
})();
