/* 50-stadium.js ｜ v2.0.0 立體球場：階梯看台＋座椅、上層看台與包廂、屋頂、燈塔、LED 環帶、大型計分板、本壘後網、會動的觀眾。
   觀眾＝開場時用 3D 小人即時烘焙一張動作圖集（8 種人 × 8 種動作），再以實例化看板繪製，一次 draw call 畫一萬多人；
   依隊伍分主客應援區、依戰況起立歡呼／拍手／波浪舞、雨天撐傘、夜間閃光燈。只做畫面，不影響判定與比賽亂數。
   關閉：STADIUM.on=false 後重新整理，或網址加 ?stadium=0（回到平面觀眾貼圖）。 */
(function () {
  'use strict';
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof wallRadius !== 'function' || typeof KOS === 'undefined') return;
  const T = THREE, SP = window.STADIUM = { on: true, hype: [0, 0], n: 0 };
  try { if (/[?&]stadium=0/.test(location.search) || localStorage.getItem('cpbl_stadium') === '0') SP.on = false; } catch (e) { }
  if (!SP.on) return;
  const TOUCH = typeof IS_TOUCH !== 'undefined' && IS_TOUCH, lvl = () => typeof GFX !== 'undefined' ? GFX.level : 'high', PI = Math.PI, RAD = PI / 180;
  const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v, mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { const t = c01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rng = s => { let n = s >>> 0 || 1; return () => { n ^= n << 13; n >>>= 0; n ^= n >> 17; n ^= n << 5; n >>>= 0; return n / 4294967296; }; };

  /* ───────── 共用光線參數 ───────── */
  const U = { uT: { value: 0 }, uSunD: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color(1, 1, 1) }, uAmb: { value: new T.Color(.6, .6, .6) }, uNight: { value: 0 }, uWet: { value: 0 }, uFogC: { value: new T.Color() }, uFogR: { value: new T.Vector2(200, 600) }, uC1: { value: new T.Color('#d33') }, uC2: { value: new T.Color('#36c') }, uC1b: { value: new T.Color('#fff') }, uC2b: { value: new T.Color('#fff') }, uHype: { value: new T.Vector4(0, 0, -99, 0) }, uSeatA: { value: new T.Color('#1d3f7c') }, uSeatB: { value: new T.Color('#16305f') }, uFl: { value: 0 } };
  const FOG = 'uniform vec3 uFogC; uniform vec2 uFogR; vec3 fogIt(vec3 c, float d){ return mix(c, uFogC, smoothstep(uFogR.x, uFogR.y, d) * 0.85); }\n';
  const HS = 'float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); } float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }\n';

  /* ───────── 看台路徑：方位角 ↔ 沿牆長度 ───────── */
  const NS = 1440; let PHI = null, TOTAL = 0, SEC = 15.1, SCALE = 1, NSEC = 0;
  const pt = (phi, off) => { const a = phi * RAD, r = wallRadius(((phi + 180) % 360 + 360) % 360 - 180) + off; return [r * Math.sin(a), -r * Math.cos(a)]; };
  function path() {
    PHI = new Float32Array(NS + 1); let L = 0, q = pt(-180, 9); const len = new Float32Array(NS + 1);
    for (let i = 1; i <= NS; i++) { const p = pt(-180 + i / NS * 360, 9); L += Math.hypot(p[0] - q[0], p[1] - q[1]); len[i] = L; q = p; }
    TOTAL = L; NSEC = Math.round(L / SEC); SCALE = NSEC * SEC / L;      // 座位區剛好整數區
    for (let i = 0; i <= NS; i++) PHI[i] = len[i] * SCALE;      // PHI[i]＝該方位的路徑座標 s
  }
  const sOf = phi => { const x = (phi + 180) / 360 * NS, i = Math.max(0, Math.min(NS - 1, Math.floor(x))); return mix(PHI[i], PHI[i + 1], x - i); };
  function phiOf(s) { let a = 0, b = NS; while (b - a > 1) { const m = (a + b) >> 1; if (PHI[m] <= s) a = m; else b = m; } const k = (s - PHI[a]) / Math.max(1e-5, PHI[b] - PHI[a]); return -180 + (a + k) / NS * 360; }

  /* ───────── 幾何工具：把環帶寫進同一個緩衝 ───────── */
  const mkBuf = () => ({ p: [], n: [], u: [], t: [], i: [] });
  function band(B, f0, f1, t, o1, y1, o2, y2, seg, v0, v1) {      // 從方位 f0 到 f1 的帶狀面（o＝離牆距離、y＝高度），法線朝場內／朝上
    const b0 = B.p.length / 3, dr = o2 - o1, dy = y2 - y1, L = Math.hypot(dr, dy) || 1;
    for (let k = 0; k <= seg; k++) {
      const phi = f0 + (f1 - f0) * k / seg, a = phi * RAD, s = sOf(Math.max(-180, Math.min(180, phi))), p = pt(phi, o1), q = pt(phi, o2), nr = -dy / L, ny = dr / L, sx = Math.sin(a), cz = -Math.cos(a);
      B.p.push(p[0], y1, p[1], q[0], y2, q[1]); B.n.push(sx * nr, ny, cz * nr, sx * nr, ny, cz * nr); B.u.push(s, v0, s, v1); B.t.push(t, t);
      if (k < seg) { const i = b0 + k * 2; B.i.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    }
  }
  function quad(B, a, b, c, d, t, n) { const i = B.p.length / 3; for (const q of [a, b, c, d]) { B.p.push(q[0], q[1], q[2]); B.n.push(n[0], n[1], n[2]); B.t.push(t); } B.u.push(0, 0, 1, 0, 1, 1, 0, 1); B.i.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  const geoOf = B => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(B.u, 2)); g.setAttribute('aT', new T.Float32BufferAttribute(B.t, 1)); g.setIndex(B.i); return g; };

  /* ───────── 看台／建築材質（單一著色器，aT 決定部位） ─────────
     0 踏階 1 階面 2 椅背 3 女兒牆 4 包廂玻璃 5 樓板底 6 屋頂面 7 鋼構 8 外牆 */
  const bodyMat = new T.ShaderMaterial({
    uniforms: U, side: T.DoubleSide, extensions: { derivatives: true },
    vertexShader: 'attribute float aT; varying vec3 vW, vN; varying vec2 vU; varying float vT; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; vU = uv; vT = aT; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float uT, uNight, uWet, uFl; uniform vec3 uSunD, uSunC, uAmb, uSeatA, uSeatB; varying vec3 vW, vN; varying vec2 vU; varying float vT;\n' + FOG + HS + `
void main(){
  float t = floor(vT + 0.5), dist = length(vW - cameraPosition); vec3 N = normalize(vN), c; float emi = 0.0, gloss = 0.0; if (!gl_FrontFacing && t > 2.5) N = -N;
  float sec = floor(vU.x / 15.1), sx = vU.x - sec * 15.1, aisle = 1.0 - smoothstep(1.28, 1.34, sx); float gr = vn(vW.xz * 1.7 + vW.y) * 0.6 + vn(vW.xz * 7.0) * 0.4;
  vec3 con = vec3(0.50, 0.505, 0.52) * (0.80 + 0.34 * gr);
  if (t < 0.5) { c = mix(con * 0.72, con * 1.05, aisle); c *= 0.70 + 0.30 * smoothstep(0.0, 0.5, vU.y); float ln = smoothstep(0.95, 1.0, vU.y) * aisle; c = mix(c, vec3(0.86, 0.72, 0.16), ln * 0.8); }
  else if (t < 1.5) { c = mix(con * 0.50, con * 0.80, aisle) * (0.62 + 0.38 * vU.y); }
  else if (t < 2.5) { if (sx < 1.36) discard; float k = (sx - 1.36) / 0.916, f = fract(k), aa = fwidth(k); float gap = smoothstep(0.5 - 0.07 - aa, 0.5 - 0.02, abs(f - 0.5)); if (gap > 0.55 || (vU.y > 0.86 && abs(f - 0.5) > 0.36)) discard; c = mix(uSeatA, uSeatB, step(0.5, fract(sec * 0.5))) * (0.72 + 0.42 * vU.y) * (0.92 + 0.16 * h2(vec2(floor(k), sec))); c *= 1.0 - 0.28 * smoothstep(0.2, 0.0, abs(vU.y - 0.45)) * step(abs(f - 0.5), 0.3) * 0.5; gloss = 0.35; }
  else if (t < 3.5) { c = vec3(0.115, 0.135, 0.19) * (0.9 + 0.2 * gr); float cap = smoothstep(0.90, 0.94, vU.y); c = mix(c, vec3(0.62, 0.65, 0.70), cap); c *= 1.0 - 0.16 * smoothstep(0.03, 0.0, abs(fract(vU.x / 3.775) - 0.5) * 3.775 - 0.0); }
  else if (t < 4.5) { float w = vU.x / 3.775, f = fract(w); float id = floor(w); float fr = max(smoothstep(0.030, 0.018, min(f, 1.0 - f)), max(smoothstep(0.05, 0.03, vU.y), smoothstep(0.93, 0.96, vU.y))); float on = step(0.16, h1(id * 1.7)); vec3 warm = mix(vec3(1.0, 0.80, 0.52), vec3(0.86, 0.92, 1.0), step(0.72, h1(id * 3.1)));
    float ppl = smoothstep(0.20, 0.10, abs(fract(w * 3.0 + h1(id)) - 0.5)) * step(vU.y, 0.38 + 0.14 * h1(floor(w * 3.0))) * step(0.35, h1(floor(w * 3.0) + 7.0)); vec3 room = warm * (0.42 + 0.58 * smoothstep(0.1, 0.95, vU.y)) * (1.0 - 0.72 * ppl) * on;
    vec3 v = normalize(vW - cameraPosition), r = reflect(v, N); vec3 day = mix(vec3(0.10, 0.14, 0.20), vec3(0.46, 0.58, 0.74), smoothstep(-0.1, 0.6, r.y)); c = mix(day * 0.75 + room * 0.16, room * 0.95, uNight); c = mix(c, vec3(0.075, 0.085, 0.11), fr); emi = (1.0 - fr) * mix(0.35, 1.0, uNight); }
  else if (t < 5.5) { c = vec3(0.20, 0.215, 0.25) * (0.85 + 0.2 * gr); float lp = smoothstep(0.36, 0.30, abs(fract(vU.x / 7.55) - 0.5) * 7.55) * smoothstep(0.13, 0.09, abs(vU.y - 0.55)); c = mix(c, vec3(1.0, 0.93, 0.80) * 1.5, lp * (0.25 + 0.75 * uNight)); emi = lp; c *= 1.0 - 0.35 * vU.y; }
  else if (t < 6.5) { c = vec3(0.66, 0.69, 0.74) * (0.92 + 0.1 * gr); float rb = smoothstep(0.06, 0.02, abs(fract(vU.x / 3.775) - 0.5) * 3.775); c *= 1.0 - 0.22 * rb; gloss = 0.3; if (N.y < 0.0) { c *= 0.42; float st = smoothstep(0.10, 0.06, abs(vU.y - 0.26)) + smoothstep(0.10, 0.06, abs(vU.y - 0.66)); float dash = step(0.18, fract(vU.x / 1.887)); c = mix(c, vec3(1.0, 0.95, 0.84) * 1.7, st * dash * uNight); emi = st * dash * uNight; } }
  else if (t < 7.5) { c = vec3(0.40, 0.43, 0.48); gloss = 0.5; }
  else if (t < 8.5) { c = vec3(0.17, 0.19, 0.24) * (0.85 + 0.25 * gr); }
  else { c = vec3(0.20, 0.38, 0.28) * (0.9 + 0.2 * gr); c *= 1.0 - 0.25 * smoothstep(0.03, 0.0, abs(fract(vU.x / 1.887) - 0.5) * 1.887); }
  float nl = max(dot(N, uSunD), 0.0), sky = 0.55 + 0.45 * N.y; vec3 L = uAmb * sky + uSunC * nl * (1.0 - uNight);
  if (uNight > 0.5) { float up = smoothstep(4.0, 34.0, vW.y); L = uAmb * mix(1.05, 0.62, up) * (0.62 + 0.38 * N.y) + vec3(0.30, 0.30, 0.28) * max(dot(N, normalize(vec3(0.0, 24.0, -40.0) - vW)), 0.0); }
  vec3 o = c * L; if (gloss > 0.0) { vec3 v = normalize(cameraPosition - vW), hv = normalize(v + uSunD); o += uSunC * pow(max(dot(N, hv), 0.0), 40.0) * gloss * (1.0 - uNight) * 0.5; }
  o *= 1.0 - uWet * 0.22 * step(0.5, N.y); o = mix(o, c, clamp(emi, 0.0, 1.0)); o += vec3(0.5, 0.56, 0.72) * uFl * 0.25; gl_FragColor = vec4(fogIt(o, dist), 1.0); }` });

  /* ───────── LED 環帶 ───────── */
  const ledC = document.createElement('canvas'); ledC.width = TOUCH ? 2048 : 4096; ledC.height = 64; const ledT = new T.CanvasTexture(ledC); ledT.wrapS = T.RepeatWrapping; ledT.minFilter = T.LinearMipmapLinearFilter; ledT.anisotropy = 8; let ledKey = '';
  function ledDraw(force) {
    const g0 = typeof G !== 'undefined' ? G : {}, tm = g0.teams || [], st = i => { try { return teamStyle(i); } catch (e) { return null; } }, a = tm[0] || {}, b = tm[1] || {}, key = [a.name, b.name, g0.inning, g0.half, g0.wx && g0.wx.venue].join('|'); if (!force && key === ledKey) return; ledKey = key;
    const W = ledC.width, H = 64, g = ledC.getContext('2d'); g.fillStyle = '#04070f'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'left';
    const col = t => { const c = new T.Color(t && t.c1 || '#39f'), h = {}; c.getHSL(h); c.setHSL(h.h, Math.max(.55, h.s), Math.max(.5, h.l)); return '#' + c.getHexString(); }, items = [[a.name || '中職野球', col(a)], ['CPBL 2027', '#ffffff'], [b.name || 'PLAY BALL', col(b)], ['PLAY BALL', '#ffd34a'], ['全力應援', '#7fe3ff'], [(g0.wx && g0.wx.venue) || 'BASEBALL', '#ffffff']];
    let x = 30, k = 0; g.font = '900 40px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    while (x < W - 60) { const [s, c] = items[k++ % items.length], w = g.measureText(s).width; if (x + w > W - 20) break; g.fillStyle = c; g.fillText(s, x, H / 2 + 3); x += w + 46; g.fillStyle = c; g.globalAlpha = .55; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + i * 20, 14); g.lineTo(x + 12 + i * 20, 32); g.lineTo(x + i * 20, 50); g.lineTo(x + 7 + i * 20, 50); g.lineTo(x + 19 + i * 20, 32); g.lineTo(x + 7 + i * 20, 14); g.fill(); } g.globalAlpha = 1; x += 96; }
    ledT.needsUpdate = true;
  }
  const ledMat = new T.ShaderMaterial({ uniforms: Object.assign({ tL: { value: ledT } }, U), side: T.DoubleSide, extensions: { derivatives: true }, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform sampler2D tL; uniform float uT, uNight; uniform vec4 uHype; uniform vec3 uC1; varying vec2 vU; varying vec3 vW;\n' + FOG + `void main(){ vec2 u = vec2(vU.x / 130.0 - uT * 0.0065, vU.y); vec3 c = texture2D(tL, u).rgb; float hy = max(uHype.x, uHype.y); float ch = step(0.5, fract(vU.x / 6.0 - uT * 1.6)); c = mix(c, mix(uC1 * 1.1, vec3(1.0), 0.15) * (0.25 + ch), smoothstep(0.75, 0.95, hy)); vec2 px = vec2(vU.x * 9.0, vU.y * 16.0), f = abs(fract(px) - 0.5), w = fwidth(px); float lod = smoothstep(0.9, 0.3, max(w.x, w.y)); c *= mix(1.0, 1.25 * smoothstep(0.5, 0.30, f.x) * smoothstep(0.5, 0.30, f.y), lod * 0.8); float ed = smoothstep(0.0, 0.05, vU.y) * smoothstep(1.0, 0.95, vU.y); c = c * ed * mix(0.85, 1.35, uNight) + vec3(0.012, 0.016, 0.03); gl_FragColor = vec4(fogIt(c, length(vW - cameraPosition)), 1.0); }` });

  /* ───────── 觀眾動作圖集：3D 小人烘焙 ───────── */
  const COLS = 8, ROWS = 8; let atlas = null, atlasLook = '';
  function bakeAtlas(look) {
    if (atlasLook === look && atlas) return; atlasLook = look; const cute = look !== 'real', N = TOUCH || lvl() === 'low' ? 1024 : 2048;
    const sc = new T.Scene(), cam = new T.OrthographicCamera(-1.35, 1.35, 2.62, -.08, -10, 10); cam.position.set(0, .35, 3); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const hl = new T.HemisphereLight(0xffffff, 0x6a6a72, .62), dl = new T.DirectionalLight(0xffffff, .62), d2 = new T.DirectionalLight(0xffffff, .16); dl.position.set(-.55, 1.2, .8); d2.position.set(1, .3, .6); sc.add(hl, dl, d2);
    const L = c => { const m = new T.MeshPhongMaterial({ color: c, specular: 0, shininess: 1 }); return m; }, SK = L(0xff0000), SH = L(0x00ff00), DK = L(0x0000ff), PR = L(0xd8d8d8), SD = L(0x00a000), SPH = new T.SphereGeometry(1, 16, 12), CYL = new T.CylinderGeometry(1, 1, 1, 12), CAPG = new T.SphereGeometry(1, 16, 8, 0, 6.2832, 0, 1.65), CONE = new T.SphereGeometry(1, 18, 6, 0, 6.2832, 0, 1.15);
    const old = { t: renderer.getRenderTarget(), c: new T.Color(), a: renderer.getClearAlpha(), ac: renderer.autoClear, sh: renderer.shadowMap.enabled }; renderer.getClearColor(old.c);
    const rt = atlas || new T.WebGLRenderTarget(N, N, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, format: T.RGBAFormat }); rt.texture.anisotropy = 4;
    renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); rt.viewport.set(0, 0, N, N); rt.scissorTest = false; renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.clear();
    const v0 = new T.Vector3(), v1 = new T.Vector3(), UPV = new T.Vector3(0, 1, 0);
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const g = new T.Group(); sc.add(g); const R = rng(col * 97 + 11), fem = col % 2 === 1, big = col === 2 || col === 6, kid = col === 7, add = (geo, m, x, y, z, sx, sy, sz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); g.add(o); return o; };
      const limb = (a, b, r, m) => { v0.set(...a); v1.set(...b); const o = new T.Mesh(CYL, m), d = v1.clone().sub(v0), l = d.length(); o.position.copy(v0).add(v1).multiplyScalar(.5); o.scale.set(r, l, r); o.quaternion.setFromUnitVectors(UPV, d.normalize()); g.add(o); add(SPH, m, ...b, r * 1.02); add(SPH, m, ...a, r * 1.02); };
      const stand = row === 4 || row === 5 || row === 7, k = kid ? .78 : fem ? .94 : 1, hipY = (stand ? (cute ? .62 : .98) : (cute ? .50 : .55)) * k, tl = (cute ? .56 : .66) * k, w = (cute ? .30 : .235) * (big ? 1.28 : fem ? .88 : 1) * k, lean = row === 1 ? .10 : row === 2 || row === 3 ? .05 : 0, sx = row === 1 ? (R() - .5) * .12 : 0, chest = [sx, hipY + tl, lean], hr = (cute ? .345 : .178) * (kid ? .96 : 1), headY = hipY + tl + hr * (cute ? .86 : 1.28), head = [sx * 1.5, headY, lean + .03];
      // 腿
      for (const s of [-1, 1]) { if (stand) { limb([s * .11 * k, hipY, 0], [s * .14 * k, .05, 0], .105 * k, DK); add(SPH, PR, s * .14 * k, .05, .06, .09, .06, .15); } else { limb([s * .13 * k, hipY - .04, 0], [s * .17 * k, hipY - .02, .42 * k], .112 * k, DK); limb([s * .17 * k, hipY - .04, .42 * k], [s * .17 * k, .05, .46 * k], .088 * k, col % 3 === 2 ? SK : DK); add(SPH, PR, s * .17 * k, .05, .52 * k, .085, .06, .15); } }
      // 身體
      add(SPH, SH, sx * .4, hipY + tl * .30, lean * .3, w * (big ? 1.16 : 1.0), tl * .46, w * .80); add(SPH, SH, sx * .8, hipY + tl * .70, lean * .7, w * 1.06, tl * .44, w * .74); if (!cute) limb([chest[0], chest[1] - .06, chest[2]], [head[0], headY - hr * .5, head[2]], .066 * k, SK);
      if (col === 0 || col === 5) add(SPH, PR, sx * .8, hipY + tl * .62, lean + w * .62, w * .42, tl * .20, .05);      // 胸前字樣
      // 手臂
      const sy = hipY + tl * .86, arm = (s, e, h) => { const S = [chest[0] + s * w * 1.02, sy, chest[2]], E = [S[0] + s * e[0], S[1] + e[1], S[2] + e[2]], Hn = [S[0] + s * h[0], S[1] + h[1], S[2] + h[2]], r = (cute ? .085 : .066) * k; limb(S, E, r * 1.18, SH); limb(E, Hn, r, fem && col !== 1 ? SD : SK); add(SPH, SK, ...Hn, r * 1.25); return Hn; };
      let H0, H1; if (row === 0) { H0 = arm(-1, [.08, -.30, .10], [-.08, -.44, .36]); H1 = arm(1, [.08, -.30, .10], [-.08, -.44, .36]); if (col === 4) add(CYL, PR, H1[0], H1[1] + .1, H1[2] + .05, .075, .2, .075); }
      else if (row === 1) { H0 = arm(-1, [.12, -.28, .08], [-.10, -.10, .30]); H1 = arm(1, [.08, -.30, .10], [-.06, -.46, .34]); if (col % 3 === 0) add(CYL, PR, H0[0], H0[1] + .1, H0[2], .07, .2, .07); }
      else if (row === 2) { H0 = arm(-1, [.16, -.20, .16], [-.02, .02, .42]); H1 = arm(1, [.16, -.20, .16], [-.02, .02, .42]); }
      else if (row === 3) { H0 = arm(-1, [.12, -.20, .18], [-w * .86, .06, .44]); H1 = arm(1, [.12, -.20, .18], [-w * .86, .06, .44]); }
      else if (row === 4) { H0 = arm(-1, [.20, .16, .05], [.20, .54, .10]); H1 = arm(1, [.20, .16, .05], [.20, .54, .10]); }
      else if (row === 5) { H0 = arm(-1, [.14, .22, .05], [.02, .60, .12]); H1 = arm(1, [.22, .02, .10], [.34, .32, .16]); for (const h of [H0, H1]) limb([h[0], h[1], h[2] + .03], [h[0] * 1.25, h[1] + .46, h[2] + .06], .058, PR); }
      else if (row === 6) { H0 = arm(-1, [.08, -.30, .10], [-.10, -.42, .34]); H1 = arm(1, [.06, -.24, .16], [-.14, .06, .34]); limb(H1, [H1[0] - .08, headY + hr + .42, .22], .018, PR); const um = add(CONE, SH, H1[0] - .1, headY + hr - .05, .16, .80, .55, .80); um.rotation.z = (R() - .5) * .25; }
      else { H0 = arm(-1, [.16, -.22, .12], [-.02, -.02, .36]); H1 = arm(1, [.16, .22, .04], [.12, .62, .08]); const tw = add(SPH, PR, H1[0] + .22, H1[1] + .10, H1[2], .34, .11, .05); tw.rotation.z = .35; }
      // 頭
      add(SPH, SK, ...head, hr, hr * (cute ? .94 : 1.16), hr * (cute ? .94 : 1.04)); for (const s of [-1, 1]) add(SPH, DK, head[0] + s * hr * .36, headY + hr * (cute ? -.02 : .06), head[2] + hr * .90, hr * (cute ? .13 : .11), hr * (cute ? .17 : .09), .03); if (stand || row === 2) add(SPH, DK, head[0], headY - hr * .46, head[2] + hr * .86, hr * .26, hr * .17, .04);
      const cap = col === 0 || col === 2 || col === 4 || col === 7; if (cap) { const c = add(CAPG, SH, head[0], headY + hr * .18, head[2] - .01, hr * 1.07, hr * 1.02, hr * 1.08); c.rotation.x = -.05; add(SPH, SD, head[0], headY + hr * .28, head[2] + hr * 1.02, hr * .72, hr * .09, hr * .58); }
      else { const c = add(CAPG, DK, head[0], headY + hr * .16, head[2] - hr * .10, hr * 1.12, hr * 1.14, hr * 1.06); c.rotation.x = -.28; }
      if (fem) { const lg = col === 1 || col === 5; add(SPH, DK, head[0], headY - hr * (lg ? .35 : .05), head[2] - hr * .45, hr * 1.12, hr * (lg ? 1.35 : .95), hr * .62); if (col === 3) add(SPH, DK, head[0] + hr * 1.1, headY + hr * .4, head[2] - hr * .5, hr * .34); }
      if (col === 6) add(SPH, DK, head[0], headY + hr * .08, head[2] + hr * .93, hr * .74, hr * .13, .04);
      const c = N / COLS, q = N / ROWS; rt.viewport.set(col * c, row * q, c, q); renderer.setRenderTarget(rt); renderer.render(sc, cam); sc.remove(g);
    }
    rt.viewport.set(0, 0, N, N); renderer.setRenderTarget(old.t); renderer.setClearColor(old.c, old.a); renderer.autoClear = old.ac; renderer.shadowMap.enabled = old.sh;
    for (const m of [SK, SH, DK, PR, SD]) m.dispose(); for (const g of [SPH, CYL, CAPG, CONE]) g.dispose(); atlas = rt; FU.tA.value = rt.texture;
  }

  /* ───────── 觀眾材質 ───────── */
  const FU = Object.assign({ tA: { value: null }, uTex: { value: 2048 } }, U);
  const fanMat = new T.ShaderMaterial({
    uniforms: FU, side: T.DoubleSide, extensions: { derivatives: true },
    vertexShader: `attribute vec4 aP; attribute vec4 aS; uniform float uT, uWet, uNight; uniform vec4 uHype; uniform vec3 uSunD; varying vec2 vU, vC; varying vec4 vS; varying float vSh, vD, vSun, vFl; varying vec3 vW;
float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
void main(){ vec3 p = aP.xyz; float side = p.x > 0.0 ? uHype.x : uHype.y; float inf = smoothstep(-70.0, -20.0, p.z); side = mix(mix(uHype.x, uHype.y, 0.5), side, 0.35 + 0.65 * inf);
  float t = uT + aS.x * 23.0, hy = side, w = exp(-pow((aP.w - uHype.z) / 9.0, 2.0)); hy = max(hy, w * 1.15);      // 波浪舞
  float pose; float up = step(aS.y, hy * 1.05 - 0.10), beat = uT * (1.9 + 0.9 * hy);
  if (up > 0.5) { pose = aS.z < 0.34 ? 4.0 : aS.z < 0.72 ? 5.0 : 7.0; if (fract(beat * 0.5 + aS.x * 0.12) > 0.5) pose = pose == 4.0 ? 5.0 : pose == 5.0 ? 4.0 : 7.0; }
  else if (aS.y < hy * 1.8 + 0.06) pose = fract(beat + aS.x * 0.35) > 0.5 ? 2.0 : 3.0;
  else pose = fract(t * 0.07 + aS.w) > 0.62 ? 1.0 : 0.0;
  if (uWet > 0.12 && aS.w < uWet * 1.1 && up < 0.5) pose = 6.0;
  float bob = up * abs(sin(beat * 3.1416 + aS.x * 0.9)) * 0.26 * smoothstep(0.1, 0.7, hy) + sin(t * 0.9) * 0.012;
  vec3 v = cameraPosition - p; vec2 f = normalize(v.xz), ct = normalize(vec2(0.0, -26.0) - p.xz); f = normalize(mix(ct, f, 0.72)); vec3 R = vec3(f.y, 0.0, -f.x); float s = 0.90 + 0.16 * aS.x, flip = aS.w > 0.5 ? -1.0 : 1.0; float sway = up * sin(beat * 1.5708 + aS.w * 6.0) * 0.08;
  vec3 P = p + R * (position.x + sway * position.y) * 2.7 * s + vec3(0.0, position.y * 2.7 * s + bob - 0.02, 0.0); float col = floor(aS.w * 7.999);
  vU = (vec2(col, pose) + vec2(position.x * flip + 0.5, clamp(position.y, 0.0, 1.0)) * 0.984 + 0.008) / 8.0; vC = vec2(position.x + 0.5, position.y); vS = aS; vW = P; vec3 n = normalize(vec3(ct.x * 0.55, 0.84, ct.y * 0.55)); vSun = clamp(dot(n, uSunD) * 1.25, 0.0, 1.0); vSh = aS.w; vD = length(v);
  vFl = uNight * step(0.9965 - 0.012 * max(uHype.x, uHype.y), h1(aS.x * 133.7 + floor(uT * 7.0) * 0.618)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); }`,
    fragmentShader: `uniform sampler2D tA; uniform float uNight, uWet, uTex, uFl; uniform vec3 uSunC, uAmb, uC1, uC2, uC1b, uC2b; varying vec2 vU, vC; varying vec4 vS; varying float vSh, vD, vSun, vFl; varying vec3 vW;\n` + FOG + `float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
void main(){ vec2 du = dFdx(vU * uTex), dv = dFdy(vU * uTex); float lod = 0.5 * log2(max(max(dot(du, du), dot(dv, dv)), 1.0)); vec4 t = texture2D(tA, vU, -0.6); float a = t.a * (1.0 + lod * 0.22); if (a < 0.46) discard; t.rgb /= max(t.a, 0.2);
  vec4 sd = floor(vS * 1024.0 + 0.5) / 1024.0;      // 內插後的亂數種子有極小誤差，先取整再雜湊，否則衣服會變成雜點
  float q = h1(sd.x * 7.13 + sd.y), q2 = h1(sd.z * 3.7 + sd.x * 11.0), q3 = h1(sd.y * 17.0 + 2.2); vec3 tm = vW.x > 0.0 ? uC1 : uC2, tb = vW.x > 0.0 ? uC1b : uC2b; float mixOut = smoothstep(-25.0, -75.0, vW.z); if (q3 < mixOut * 0.30) { tm = vW.x > 0.0 ? uC2 : uC1; }
  vec3 shirt = q < 0.46 ? tm * (0.72 + 0.40 * q2) : q < 0.58 ? tb * (0.80 + 0.2 * q2) : q < 0.74 ? vec3(0.88, 0.88, 0.87) * (0.8 + 0.2 * q2) : q < 0.86 ? vec3(0.15, 0.17, 0.22) : vec3(0.35 + 0.6 * h1(q2 * 9.1), 0.35 + 0.5 * h1(q2 * 5.3), 0.38 + 0.55 * h1(q2 * 2.7));
  vec3 skin = mix(vec3(0.96, 0.78, 0.62), vec3(0.72, 0.50, 0.35), q3 * q3); vec3 hair = mix(vec3(0.09, 0.07, 0.065), vec3(0.34, 0.22, 0.14), step(0.82, q2)); vec3 pant = mix(vec3(0.16, 0.19, 0.27), vec3(0.52, 0.48, 0.42), step(0.66, q3)); vec3 dk = mix(pant, hair, smoothstep(0.34, 0.38, vC.y));
  float pr = min(t.r, min(t.g, t.b)); vec3 m = t.rgb - pr; vec3 c = m.r * skin + m.g * shirt + m.b * dk + pr * mix(vec3(1.18), tm * 1.35, step(0.5, q2));
  float roof = smoothstep(13.0, 17.0, length(vec2(0.0))) ; vec3 L = uAmb * 1.22 + uSunC * vSun * 0.95 * (1.0 - uNight); if (uNight > 0.5) L = uAmb * mix(1.42, 0.92, smoothstep(6.0, 34.0, vW.y)) * (0.86 + 0.28 * vS.x);
  c *= L * (0.90 + 0.20 * vS.z); c *= mix(0.62, 1.0, smoothstep(0.02, 0.34, vC.y)); c += vec3(0.5, 0.56, 0.72) * uFl * 0.22;
  if (vFl > 0.5) { float d = length((vC - vec2(0.5, 0.56)) * vec2(1.0, 1.0)); c += vec3(1.0, 0.97, 0.92) * smoothstep(0.20, 0.0, d) * 5.0; }
  gl_FragColor = vec4(fogIt(c, vD), 1.0); }` });

  /* ───────── 建造 ───────── */
  const root = new T.Group(); root.name = 'stadium'; scene.add(root); SP.root = root; let built = '', meshes = [], lamps = null, halos = [], cones = null, fanMesh = null, roofG = null, fanN = 0;
  const LOW = { D: KOS.D, H: KOS.H, rows: 16 }, UPI = { o: 15.2, y: 15, D: 13.2, H: 10.6, rows: 11 }, UPO = { o: 20.2, y: 13.4, D: 11, H: 8.4, rows: 9 };
  const TW = [[24, 35, 37], [-24, 35, 37], [49, 26, 41], [-49, 26, 41], [92, 34, 46], [-92, 34, 46], [140, 34, 46], [-140, 34, 46]];      // 方位、離牆、燈組高度
  function tier(B, f0, f1, t, yb, seg) {      // 一層看台：階面＋踏階＋椅背
    const dr = t.D / t.rows, dy = t.H / t.rows, o0 = t.o || 0;
    for (let j = 0; j < t.rows; j++) { const o = o0 + j * dr, y = yb + j * dy; band(B, f0, f1, 1, o, y - (j ? 0 : .02), o, y + dy, seg, 0, 1); band(B, f0, f1, 0, o, y + dy, o + dr, y + dy, seg, 1, 0); band(B, f0, f1, 2, o + dr * .80, y + dy + .28, o + dr * .92, y + dy + .98, seg, 0, 1); }
  }
  function fansFor(out, f0, f1, t, yb, dens, R) {
    const dr = t.D / t.rows, dy = t.H / t.rows, o0 = t.o || 0, s0 = sOf(f0), s1 = sOf(f1);
    for (let j = 0; j < t.rows; j++) for (let k = Math.floor(s0 / SEC); k <= s1 / SEC; k++) for (let i = 0; i < 15; i++) {
      const s = k * SEC + 1.36 + (i + .5) * .916; if (s < s0 + .6 || s > s1 - .6 || s > PHI[NS]) continue; const phi = phiOf(s), e = 1.2, a = pt(phi - e, 0), b = pt(phi + e, 0), tx = b[0] - a[0], tz = b[1] - a[1], L = Math.hypot(tx, tz) || 1, kk = Math.abs((tx * Math.cos(phi * RAD) + tz * Math.sin(phi * RAD)) / L), m = kk > .70 ? 1 : kk > .42 ? 2 : 3;      // 牆面與徑向接近平行的角落：前後排太擠就隔排坐
      if (j % m || R() > dens) continue; if (t === LOW && Math.abs(phi) < 6.1) continue;
      const p = pt(phi, o0 + (j + .52) * dr); out.push(p[0] + (R() - .5) * .14, yb + (j + 1) * dy, p[1] + (R() - .5) * .14, s, R(), R(), R(), R()); }
  }
  function build() {
    for (const m of meshes) { root.remove(m); if (m.geometry) m.geometry.dispose(); } meshes = []; if (roofG) { root.remove(roofG); roofG.geometry.dispose(); roofG = null; } path();
    const add = (g, m) => { const o = new T.Mesh(g, m); o.frustumCulled = false; root.add(o); meshes.push(o); return o; }, B = mkBuf(), LB = mkBuf(), W = WALL_H, lo = lvl() === 'low', q = lo ? .55 : 1, sg = a => Math.max(8, Math.round(a / 360 * 264 * q));
    // 下層看台（整圈）＋頂端女兒牆
    tier(B, -180, 180, LOW, W, sg(360)); band(B, -180, 180, 3, LOW.D + .15, W + LOW.H, LOW.D + .15, W + LOW.H + 1.25, sg(360), 0, 1);
    // 內野上層：包廂玻璃、樓板底、立面 LED、座位、背牆
    const up = (f0, f1, t, fac) => { const a = Math.abs(f1 - f0); band(B, f0, f1, 5, t.o, W + t.y - fac, t.o + t.D * .6, W + t.y - fac, sg(a), 0, 1); band(LB, f0, f1, 9, t.o - .06, W + t.y - fac + .25, t.o - .06, W + t.y - .25, sg(a), 0, 1); band(B, f0, f1, 3, t.o, W + t.y - fac, t.o, W + t.y + .62, sg(a), 0, 1); tier(B, f0, f1, t, W + t.y, sg(a)); band(B, f0, f1, 8, t.o + t.D + .1, W + t.y - fac - 1, t.o + t.D + .1, W + t.y + t.H + 1.5, sg(a), 0, 1);
      for (const f of [f0, f1]) { const a0 = pt(f, t.o), a1 = pt(f, t.o + t.D), y0 = W + t.y - fac, n = [Math.cos(f * RAD) * (f === f0 ? -1 : 1), 0, Math.sin(f * RAD) * (f === f0 ? -1 : 1)]; quad(B, [a0[0], y0, a0[1]], [a1[0], y0, a1[1]], [a1[0], W + t.y + t.H + 1.5, a1[1]], [a0[0], W + t.y + .7, a0[1]], 8, n); } };
    for (const s of [-1, 1]) { const f = s > 0 ? [56, 180] : [-180, -56]; band(B, f[0], f[1], 4, LOW.D + .5, W + LOW.H + .1, LOW.D + .5, W + UPI.y - 2.45, sg(124), 0, 1); up(f[0], f[1], UPI, 2.5); const p = s > 0 ? [13.5, 42.5] : [-42.5, -13.5]; up(p[0], p[1], UPO, 2.6); }
    // 中外野：計分板下方 LED
    band(LB, -13.2, 13.2, 9, LOW.D + .1, W + LOW.H + .05, LOW.D + .1, W + LOW.H + 1.2, 14, 0, 1);
    // 中外野打擊背景（batter's eye）：深綠素面，投手出手點後方乾淨、看得清楚球
    band(B, -6, 6, 10, -.02, W - .1, LOW.D * .62, W + LOW.H + .6, 16, 0, 1);
    // 計分板背架
    { const o = 23.4, f = 9.7, y0 = W + 2; band(B, -f, f, 8, o, W + 11.0, o + .6, W + 27.4, 20, 0, 1); for (let i = -4; i <= 4; i++) { const p = pt(i * 2.3, o + .9), h = .28; quad(B, [p[0] - h, y0, p[1]], [p[0] + h, y0, p[1]], [p[0] + h, W + 11.2, p[1]], [p[0] - h, W + 11.2, p[1]], 7, [0, 0, 1]); } }
    SP.body = add(geoOf(B), bodyMat); add(geoOf(LB), ledMat);
    // 屋頂（內野）：可隨巨蛋隱藏
    { const RB = mkBuf(); for (const s of [-1, 1]) { const f = s > 0 ? [60, 180] : [-180, -60]; band(RB, f[0], f[1], 6, 19, W + 31.2, 33.5, W + 29.6, sg(120), 0, 1); band(RB, f[0], f[1], 7, 19, W + 30.5, 19, W + 31.4, sg(120), 0, 1); for (let ph = 63; ph <= 177; ph += 9.5) { const p = pt(s * ph, 29.2), n = [-Math.sin(s * ph * RAD), 0, Math.cos(s * ph * RAD)], h = .24, tx = Math.cos(s * ph * RAD) * h, tz = Math.sin(s * ph * RAD) * h; quad(RB, [p[0] - tx, W + 24, p[1] - tz], [p[0] + tx, W + 24, p[1] + tz], [p[0] + tx, W + 30.2, p[1] + tz], [p[0] - tx, W + 30.2, p[1] - tz], 7, n); } } roofG = new T.Mesh(geoOf(RB), bodyMat); roofG.frustumCulled = false; root.add(roofG); }
    // 觀眾
    { const R = rng(20270401), k = (lo ? .46 : lvl() === 'mid' ? .78 : .94) * (TOUCH ? .86 : 1), L = []; fansFor(L, -180, 180, LOW, W, k, R); for (const s of [-1, 1]) { fansFor(L, s > 0 ? 56 : -180, s > 0 ? 180 : -56, UPI, W + UPI.y, k * .86, R); fansFor(L, s > 0 ? 13.5 : -42.5, s > 0 ? 42.5 : -13.5, UPO, W + UPO.y, k * .90, R); }
      const n = L.length / 8, P = new Float32Array(n * 4), S = new Float32Array(n * 4); for (let i = 0; i < n; i++) { P.set([L[i * 8], L[i * 8 + 1], L[i * 8 + 2], L[i * 8 + 3]], i * 4); S.set([L[i * 8 + 4], L[i * 8 + 5], L[i * 8 + 6], L[i * 8 + 7]], i * 4); }
      const g = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1, 1).translate(0, .5, 0); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); g.setAttribute('aP', new T.InstancedBufferAttribute(P, 4)); g.setAttribute('aS', new T.InstancedBufferAttribute(S.map(v => Math.floor(v * 1024) / 1024), 4)); g.instanceCount = n; fanN = SP.n = n; fanMesh = add(g, fanMat); fanMesh.name = 'fans'; }
    towers(); net(); board(); ledDraw(true);
  }

  /* ── 燈塔：桅杆、燈組、柔光、光束 ── */
  const lampMat = new T.MeshBasicMaterial({ color: 0x8d929c, fog: false }), frameMat = new T.MeshLambertMaterial({ color: 0x2c313c }), steel = new T.MeshLambertMaterial({ color: 0x8b919d });
  const haloT = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(.08, 'rgba(255,252,240,.55)'); r.addColorStop(.28, 'rgba(220,232,255,.16)'); r.addColorStop(1, 'rgba(180,205,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { g.save(); g.translate(128, 128); g.rotate(i * PI / 4 + .2); const l = g.createLinearGradient(-124, 0, 124, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,.30)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(-124, -1.1, 248, 2.2); g.restore(); } return new T.CanvasTexture(c); })();
  const haloMat = new T.SpriteMaterial({ map: haloT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, color: 0xffffff, opacity: 0 });
  const coneMat = new T.ShaderMaterial({ uniforms: { uA: { value: 0 }, uT: U.uT }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main(){ vU = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform float uA, uT; varying vec2 vU; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float k = pow(vU.y, 2.2) * smoothstep(0.0, 0.25, vU.y); float s = 0.82 + 0.18 * sin(vU.x * 37.0 + uT * 0.05); gl_FragColor = vec4(vec3(0.86, 0.92, 1.0), e * k * s * uA); }' });
  let towerG = null;
  function towers() {
    if (towerG) { root.remove(towerG); towerG.traverse(o => { if (o.geometry && !o.isSprite) o.geometry.dispose(); }); } towerG = new T.Group(); root.add(towerG); halos = []; const cx = 8, cy = 4, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc1 = new T.Vector3(1, 1, 1); const im = new T.InstancedMesh(new T.CircleGeometry(.66, 16), lampMat, TW.length * cx * cy), fr = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), frameMat, TW.length * (1 + cy)), ms = new T.InstancedMesh(new T.CylinderGeometry(.42, .78, 1, 10), steel, TW.length); im.frustumCulled = fr.frustumCulled = ms.frustumCulled = false; let n = 0, f = 0; const cg = new T.CylinderGeometry(4.5, 19, 60, 20, 1, true).translate(0, -30, 0), cn = new T.InstancedMesh(cg, coneMat, TW.length); cn.frustumCulled = false; cn.renderOrder = 7;
    TW.forEach(([phi, off, y], i) => {
      const p = pt(phi, off), yw = Math.atan2(-p[0], -26 - p[1]), dist = Math.hypot(p[0], p[1] + 26), pitch = Math.atan2(y - 2, dist); q.setFromEuler(e.set(pitch, yw, 0, 'YXZ')); const C = new T.Vector3(p[0], y, p[1]), at = (a, b, c) => new T.Vector3(a, b, c).applyQuaternion(q).add(C);
      for (let r = 0; r < cy; r++) for (let c = 0; c < cx; c++) im.setMatrixAt(n++, m4.compose(at((c - 3.5) * 1.58, (r - 1.5) * 1.62, .34), q, sc1));
      fr.setMatrixAt(f++, m4.compose(at(0, 0, -.25), q, new T.Vector3(cx * 1.58 + .7, cy * 1.62 + .7, .35))); for (let r = 0; r < cy; r++) fr.setMatrixAt(f++, m4.compose(at(0, (r - 1.5) * 1.62 + .78, .55), q, new T.Vector3(cx * 1.58 + .3, .07, .9)));
      ms.setMatrixAt(i, m4.compose(new T.Vector3(p[0], (y - 2) / 2, p[1]), new T.Quaternion(), new T.Vector3(1, y - 2, 1))); const s = new T.Sprite(haloMat); s.position.copy(at(0, 0, 1.4)); s.scale.setScalar(34); s.renderOrder = 9; towerG.add(s); halos.push(s);
      q.setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(-p[0], -y * 1.35, -26 - p[1]).normalize()); cn.setMatrixAt(i, m4.compose(C, q, sc1)); });
    towerG.add(im, fr, ms, cn); cones = cn; lamps = im; SP.towers = TW.map(([phi, off, y]) => { const p = pt(phi, off); return new T.Vector3(p[0], y, p[1]); });
  }

  /* ── 本壘後方護網＋界外標竿網 ── */
  let netM = null; const netT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = 'rgba(16,20,28,.85)'; g.lineWidth = 2.6; for (let i = -128; i < 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; })();
  function net() { if (netM) { root.remove(netM); netM.geometry.dispose(); } const g = ringGeom(p => wallRadius(p) + .25, WALL_H, p => wallRadius(p) + .25, WALL_H + 9.5, 220, 2.2), ix = g.index.array, keep = []; const P = g.attributes.position; for (let i = 0; i < ix.length; i += 3) { const a = Math.abs(Math.atan2(P.getX(ix[i]), -P.getZ(ix[i])) / RAD); if (a > 118) keep.push(ix[i], ix[i + 1], ix[i + 2]); } g.setIndex(keep); { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 4.3); } netM = new T.Mesh(g, new T.MeshBasicMaterial({ map: netT, transparent: true, opacity: .40, side: T.DoubleSide, depthWrite: false })); netM.renderOrder = 6; root.add(netM); }

  /* ── 大型計分板：沿用遊戲的 LED 貼圖，改版面（比分表＋目前打者／投手＋球速） ── */
  let frameM = null;
  function board() {
    if (typeof KOD === 'undefined' || !KOD.board) return; const set = (m, g) => { m.geometry.dispose(); m.geometry = g; }; set(KOD.board, koBandGeom(0, 12.1, 46, 13.8, .05, -.2)); set(KOD.frame, koBandGeom(0, 11.5, 47.4, 15.0, .05, .15, 12.1)); KOD.frame.material.color.setHex(0x10141d); set(KOD.sign, koBandGeom(0, 26.9, 24, 2.5, .05, -.1, 12.1)); set(KOD.signFrame, koBandGeom(0, 26.7, 24.6, 2.9, .05, .2, 12.1)); KOD.signFrame.material.color.setHex(0x10141d); KOD.clock.visible = KOD.post.visible = false; for (const p of KOD.plates) p.visible = false; KOD.signName = ''; KOD.boardKey = '';
  }
  { const _place = koPlaceDecor; koPlaceDecor = function () { const r = _place.apply(this, arguments); try { board(); koDrawSign(arguments[0] || (typeof G !== 'undefined' && G.wx && G.wx.venue) || ''); } catch (e) { } return r; }; }
  koDrawSign = function (name) { if (!KOD.signTex) return; name = String(name || ''); if (name === KOD.signName) return; KOD.signName = name; const c = KOD.signTex.image, g = c.getContext('2d'), w = c.width, h = c.height; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#10182a'); gr.addColorStop(1, '#070b15'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'center'; koFitFont(g, name, 900, h * .62, "'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif", w - 120); g.shadowColor = 'rgba(190,220,255,.9)'; g.shadowBlur = 16; g.fillStyle = '#f4f8ff'; g.fillText(name, w / 2, h / 2 + 5); g.shadowBlur = 0; KOD.signTex.needsUpdate = true; };
  const SANS = "'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif";
  koDrawBoard = function () {
    if (!KOD.board || typeof G === 'undefined' || !G.teams || !G.teams[0] || !G.teams[1]) return; const venue = (G.wx && G.wx.venue) || ''; if (venue !== KOD.signName) koDrawSign(venue);
    const B = typeof E !== 'undefined' && E.bat && E.bat.pl, fT = G.teams[1 - G.half], P = fT && fT.pitchers && fT.pitchers[fT.cur], sp = G.lastKmh || (typeof PT !== 'undefined' && PT && PT.kmh) || 0, st = B && (B.g || B.st || B);
    const key = JSON.stringify([G.line, G.score, G.hits, G.errs, G.inning, G.half, G.innings, G.strikes, G.balls, G.outs, venue, B && B.name, P && P.name, P && P.pc, sp, G.teams.map(t => t && [t.name, t.c1])]); if (key === KOD.boardKey) return; KOD.boardKey = key;
    const c = KOD.boardTex.image, g = c.getContext('2d'), W = c.width, Hh = c.height, TT = G.teams, rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }, tx = (s, x, y, px, col, al, mw, wt) => { s = String(s == null ? '' : s); g.textAlign = al || 'left'; g.textBaseline = 'middle'; g.fillStyle = col; let f = px; g.font = (wt || 800) + ' ' + f + 'px ' + SANS; const w = g.measureText(s).width; if (mw && w > mw) { f *= mw / w; g.font = (wt || 800) + ' ' + f + 'px ' + SANS; } g.fillText(s, x, y); };
    const bg = g.createLinearGradient(0, 0, 0, Hh); bg.addColorStop(0, '#0a1224'); bg.addColorStop(1, '#040811'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
    const X0 = 36, X1 = W - 36, tot = Math.max(9, G.innings || 9, G.inning || 0), n = Math.min(tot, 15), off = tot - n, nW = 520, cw = (X1 - X0 - nW) / (n + 3.3), cx = i => X0 + nW + (i + .5) * cw + (i >= n ? cw * .3 : 0);
    for (let i = 1; i <= n; i++) tx(i + off, cx(i - 1), 46, 40, G.inning === i + off ? '#ffd34a' : '#7f93b8', 'center', cw * .9); ['R', 'H', 'E'].forEach((l, i) => tx(l, cx(n + i), 46, 42, '#8fb7ff', 'center'));
    for (let s = 0; s < 2; s++) { const y = 82 + s * 118, col = koLedColor(TT[s].c1); g.fillStyle = s === G.half ? 'rgba(255,255,255,.085)' : 'rgba(255,255,255,.04)'; rr(X0, y, X1 - X0, 108, 16); g.fill(); g.fillStyle = TT[s].c1 || '#48f'; rr(X0, y, 14, 108, 7); g.fill(); tx(TT[s].name || TT[s].short, X0 + 40, y + 57, 60, col, 'left', nW - 90, 900); if (s === G.half) { g.fillStyle = '#ffd34a'; g.beginPath(); g.moveTo(X0 + nW - 34, y + 40); g.lineTo(X0 + nW - 12, y + 54); g.lineTo(X0 + nW - 34, y + 68); g.fill(); }
      for (let i = 1; i <= n; i++) { const v = (G.line && G.line[s] || [])[i + off - 1]; if (v !== undefined) tx(v, cx(i - 1), y + 57, 62, v > 0 ? '#ffe28a' : '#dfe8fb', 'center', cw * .9); } tx((G.score || [0, 0])[s] || 0, cx(n), y + 57, 78, '#fff', 'center', cw * 1.1, 900); tx((G.hits || [0, 0])[s] || 0, cx(n + 1), y + 57, 66, '#dfe8fb', 'center'); tx((G.errs || [0, 0])[s] || 0, cx(n + 2), y + 57, 66, '#dfe8fb', 'center'); }
    // 下半：打者卡、投手卡、球數
    const y = 330, h = 250, w1 = 760, w2 = 640, bt = TT[G.half], card = (x, w, t, lab, p, l2) => { g.fillStyle = 'rgba(255,255,255,.05)'; rr(x, y, w, h, 20); g.fill(); const q = g.createLinearGradient(x, 0, x + 190, 0); q.addColorStop(0, t.c1 || '#246'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); rr(x, y, w, h, 20); g.clip(); g.globalAlpha = .7; g.fillStyle = q; g.fillRect(x, y, 240, h); g.restore(); tx(p && (p.num != null ? p.num : '') || '', x + 92, y + h / 2 + 8, 120, '#fff', 'center', 150, 900); tx(lab, x + 196, y + 44, 30, '#8fb7ff', 'left', w - 220); tx(p ? p.name : '—', x + 196, y + 118, 84, '#fff', 'left', w - 230, 900); tx(l2, x + 196, y + 196, 40, '#ffd34a', 'left', w - 220); };
    const ba = B ? (typeof B.avg === 'number' ? B.avg : (st && st.ab ? st.h / st.ab : null)) : null; card(X0, w1, bt, 'NOW BATTING', B, B ? [B.pos || '', ba !== null && isFinite(ba) ? 'AVG ' + Number(ba).toFixed(3).replace(/^0/, '') : '', B.hr != null ? 'HR ' + B.hr : ''].filter(Boolean).join('　') || (bt.short || '') : ''); card(X0 + w1 + 20, w2, fT, 'PITCHER', P, P ? [(P.pc != null ? P.pc + ' 球' : ''), P.kmh ? '最速 ' + Math.round(P.kmh) : ''].filter(Boolean).join('　') : '');
    { const x = X0 + w1 + w2 + 40, w = X1 - x; g.fillStyle = 'rgba(255,255,255,.05)'; rr(x, y, w, h, 20); g.fill(); [['B', '#3ee08a', 3, G.balls], ['S', '#ffd34a', 2, G.strikes], ['O', '#ff5a4d', 2, G.outs]].forEach(([l, col, k, on], r) => { const yy = y + 52 + r * 72; tx(l, x + 46, yy, 50, '#dfe8fb', 'center', 0, 900); for (let i = 0; i < k; i++) { const lit = i < (on || 0); g.fillStyle = lit ? col : 'rgba(255,255,255,.12)'; if (lit) { g.shadowColor = col; g.shadowBlur = 22; } g.beginPath(); g.arc(x + 112 + i * 62, yy, 22, 0, TAU); g.fill(); g.shadowBlur = 0; } }); tx((G.half ? '▼' : '▲') + ' ' + (G.inning || 1), x + w - 24, y + 62, 62, '#ffd34a', 'right', w * .4, 900); if (sp) { tx(Math.round(sp), x + w - 24, y + 150, 84, '#fff', 'right', w * .42, 900); tx('km/h', x + w - 24, y + 210, 34, '#8fb7ff', 'right'); } }
    KOD.boardTex.needsUpdate = true;
  };

  /* ───────── 每幀：光線、應援氣氛、隊色 ───────── */
  const tc = new T.Color(), HSL = {}; let last = performance.now(), chk = 0, lastScore = null, lastOuts = 0, lastSt = 0, waveT = 30, wave = -99, kick = [0, 0], look0 = '', teamK = '';
  const vivid = (h, f) => { tc.set(h || f); tc.getHSL(HSL); if (HSL.l < .16) tc.setHSL(HSL.h, HSL.s, .16); return tc; };
  function teams() { const g = typeof G !== 'undefined' ? G : {}, t = g.teams; if (!t || !t[0] || !t[1]) return; const k = t[0].name + '|' + t[1].name; if (k === teamK) return; teamK = k; try { const a = teamStyle(1), b = teamStyle(0), C = (x, o) => { const j = vivid(x.jersey, '#888').getHSL({}); return j.s < .15 && j.l > .7 ? vivid(o.c1, '#36c').clone() : vivid(x.jersey, '#36c').clone(); }; U.uC1.value.copy(C(a, t[1])); U.uC2.value.copy(C(b, t[0])); U.uC1b.value.copy(vivid(t[1].c2 || a.cap, '#fff')); U.uC2b.value.copy(vivid(t[0].c2 || b.cap, '#fff')); const s = vivid(t[1].c1, '#1d3f7c').getHSL({}); U.uSeatA.value.setHSL(s.h, Math.min(.55, s.s * .7), .24); U.uSeatB.value.setHSL(s.h, Math.min(.5, s.s * .6), .17); } catch (e) { } ledDraw(true); }
  function mood(dt) {
    const g = typeof G !== 'undefined' ? G : {}; if (g.mode !== 'play') { const k = g.mode === 'title' || g.mode === 'menu' ? .34 : .25; for (let i = 0; i < 2; i++) SP.hype[i] += (k - SP.hype[i]) * Math.min(1, dt * .8); wave += dt * 34; if (wave > PHI[NS] + 30) wave = -60; return; }
    const sc = g.score || [0, 0], bat = g.half, home = i => i === 1 ? 0 : 1;      // hype[0]＝主隊應援區（一壘側）、[1]＝客隊
    if (lastScore) for (let s = 0; s < 2; s++) if (sc[s] > lastScore[s]) { kick[home(s)] = 1.05; kick[home(1 - s)] = Math.max(kick[home(1 - s)], .05); } lastScore = sc.slice(); if ((g.outs || 0) > lastOuts) kick[home(1 - bat)] = Math.max(kick[home(1 - bat)], .55); lastOuts = g.outs || 0; if ((g.strikes || 0) > lastSt && g.strikes === 2) kick[home(1 - bat)] = Math.max(kick[home(1 - bat)], .38); lastSt = g.strikes || 0;
    const on = (g.on || []).filter(Boolean).length, late = (g.inning || 1) >= (g.innings || 9) - 1, close = Math.abs(sc[0] - sc[1]) <= 2, cheer = typeof crowdCheer === 'function' ? c01((crowdCheer.v || 0) * .8) : 0; let live = 0; try { if (typeof PL !== 'undefined' && PL && PL.state === 'flight') live = ballMesh.position.y > 9 ? .55 : .25; } catch (e) { }
    for (let i = 0; i < 2; i++) { const mine = home(bat) === i; let w = mine ? .20 + on * .10 + (late && close ? .16 : 0) + live : .07 + (g.strikes === 2 ? .12 : 0) + (late && close ? .10 : 0) + live * .3; w = Math.max(w, cheer * (mine ? 1 : .55), kick[i]); kick[i] = Math.max(0, kick[i] - dt * .17); SP.hype[i] += (Math.min(1.1, w) - SP.hype[i]) * Math.min(1, dt * (w > SP.hype[i] ? 3.2 : .7)); }
    waveT -= dt; if (waveT < 0 && g.phase === 'pre') { waveT = 75 + (g.inning || 1) * 7; wave = -40; } if (wave > -90) { wave += dt * 42; if (wave > PHI[NS] + 40) wave = -99; }
  }
  function frame() {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; const g = typeof G !== 'undefined' ? G : {}, nt = !!g.night, dome = !!(g.wx && g.wx.dome && g.mode === 'play'); U.uT.value = (U.uT.value + dt) % 7200;
    if (typeof stand !== 'undefined' && stand.visible) stand.visible = false; if (typeof koFence !== 'undefined' && koFence && koFence.visible) koFence.visible = false;
    if (--chk < 0) { chk = 20; const key = [lvl(), WALL_H, wallRadius(0).toFixed(1), wallRadius(30).toFixed(1), wallRadius(90).toFixed(1)].join(); if (key !== built) { built = key; build(); teamK = ''; } const lk = window.PLAYERLOOK && PLAYERLOOK.get ? PLAYERLOOK.get() : 'cute'; if (lk !== look0) { look0 = lk; bakeAtlas(lk); FU.uTex.value = atlas.width; } teams(); ledDraw(); if (roofG) roofG.visible = !dome; }
    mood(dt); const rn = g.mode === 'play' && g.wxOn !== false && !dome ? g.rain || 0 : 0; U.uWet.value += (c01(rn * 2) - U.uWet.value) * Math.min(1, dt * .5); U.uHype.value.set(SP.hype[0], SP.hype[1], wave, 0); U.uNight.value = nt || dome ? 1 : 0; U.uFl.value = window.ATMOS ? ATMOS.flash || 0 : 0;
    const hd = typeof HDR !== 'undefined' && HDR.dir; if (hd) U.uSunD.value.copy(HDR.dir); else U.uSunD.value.copy(sun.position).normalize(); U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity * (nt ? .4 : .95)); U.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity * (nt ? 1.02 : dome ? .92 : .78)); if (nt) U.uAmb.value.lerp(tc.setRGB(.60, .64, .78), .25); U.uFogC.value.copy(scene.fog.color); U.uFogR.value.set(scene.fog.near, scene.fog.far);
    const on = nt && !dome ? 1 : 0, dk = window.ATMOS && ATMOS.dusk ? ATMOS.dusk : 0, lit = Math.max(on, dk > .3 ? dk * .7 : 0, rn > .25 && !dome ? .6 : 0); lampMat.color.setRGB(mix(.52, 5.2, lit), mix(.54, 5.0, lit), mix(.58, 4.5, lit)); haloMat.opacity = lit * (.34 + rn * .25 + (g.haze || 0) * .2); coneMat.uniforms.uA.value = lit * (.030 + rn * .07 + (g.haze || 0) * .06) * (nt ? 1 : .35); if (cones) cones.visible = lit > .02; for (const s of halos) s.visible = lit > .02; if (towerG) towerG.visible = !dome;
    if (KOD.board) { KOD.board.material.color.setScalar(nt || dome ? 1.22 : 1.0); KOD.sign.material.color.setScalar(nt || dome ? 1.3 : 1); }
  }
  // 掛在主鏡頭繪製前
  const before = scene.onBeforeRender; scene.onBeforeRender = function () { if (before) before.apply(this, arguments); };
  let err = 0; const _uc = updateCamera; updateCamera = function () { const r = _uc.apply(this, arguments); if (!window.__ff) { try { frame(); } catch (e) { if (err++ < 3) console.error('[stadium]', e); } } return r; };
  SP.cheer = (side, k) => { kick[side === 1 ? 0 : 1] = Math.max(kick[side === 1 ? 0 : 1], k || 1); };
  SP.rebake = () => { atlasLook = ''; look0 = ''; chk = 0; };
  SP.rebuild = () => { built = ''; chk = 0; };
  try { const q = new URLSearchParams(location.search).get('hype'); if (q) { mood = () => { SP.hype[0] = SP.hype[1] = +q; }; } } catch (e) { }
})();
