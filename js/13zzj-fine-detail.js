'use strict';
/* 13zzj ｜ 細緻外觀：眼部、呼吸眨眼、專屬球棒／手套、球場細節。只改畫面；依姓名固定抽。關閉：?fd=0 */
(() => {
  if (/[?&]fd=0/.test(location.search) || typeof makeChibi !== 'function') return;
  const GC = {}, geom = (T, ...a) => { const k = T + a.map(v => (+v).toFixed(3)); return GC[k] || (GC[k] = new THREE[T](...a)); }, FM = {};
  const BK = {};
  function bake(p, id) {
    if (!BK[id]) {
      const by = new Map(), inv = new THREE.Matrix4(); p.updateWorldMatrix(true, true); inv.copy(p.matrixWorld).invert();
      p.traverse(o => { if (o === p || !o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        const a = by.get(o.material) || by.set(o.material, [[], []]).get(o.material); for (const v of g.attributes.position.array) a[0].push(v); for (const v of g.attributes.normal.array) a[1].push(v); g.dispose(); });
      BK[id] = [...by].map(([m, a]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a[0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a[1], 3)); return [g, m]; });
    }
    for (const c of p.children.slice()) p.remove(c);
    return BK[id].map(([g, m]) => add(p, g, m, 0, 0, 0));
  }
  const low = () => typeof LD !== 'undefined' && LD.low(), C = {}, M = (c, s) => C[c + '|' + s] || (C[c + '|' + s] = new THREE.MeshPhongMaterial({ color: c, shininess: s || 8, specular: 0x222222 }));
  const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
  const add = (p, g, m, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); p.add(o); return o; };
  const G = { lid: new THREE.TorusGeometry(.066, .011, 6, 14, Math.PI * .85), dot: new THREE.SphereGeometry(.014, 8, 6) };

  /* 球棒：[名稱, 握把段色, 棒身色, 木紋色, 亮度] */
  const WOOD = [['楓木原色', '#d9b47a', '#d9b47a', '#a67c48', 70], ['白樺', '#e8d3a8', '#e8d3a8', '#bfa06c', 45], ['梣木', '#c99a5c', '#c99a5c', '#7d5528', 30], ['黑漆', '#17130f', '#17130f', '#3a3028', 110], ['黑握原木棒頭', '#1b1512', '#d6ae72', '#9a7040', 80], ['原木握黑棒頭', '#d6ae72', '#1c1714', '#4a3a2a', 100], ['酒紅', '#4a1418', '#6e1c22', '#8a3a34', 100], ['深藍雙色', '#d9b47a', '#172a52', '#3a4c78', 100]];
  const bats = {};
  function batLook(key, num, geo0) {
    const id = key + '#' + num; if (bats[id]) return bats[id];
    const r = mkRng(hashStr('bat:' + key)), pk = a => a[Math.floor(r() * a.length)], w = pk(WOOD);
    geo0.computeBoundingBox(); const b = geo0.boundingBox, y0 = b.min.y, L = b.max.y - y0, R = b.max.x;
    const thick = .92 + r() * .12, hand = pk([.34, .37, .4]);
    const P = [[0, 0], [.6, .004], [.64, .022], [hand, .04], [hand, .3], [.48, .44], [.78, .58], [.98, .72], [1, .93], [.9, .98], [.55, .999], [0, 1]];
    const geo = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0] * R * thick, y0 + p[1] * L)), 24);
    const u = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < u.count; i++) u.setY(i, (p.getY(i) - y0) / L);
    const tape = pk(['#1a1a1a', '#eeeeea', '#8a1f24', '#1d3766', null]), tar = r() < .5;
    const map = tex(128, 512, (g) => { g.scale(.5, .5); const W = 256, H = 1024;
      const Y = t => H * (1 - t);
      g.fillStyle = w[2]; g.fillRect(0, 0, W, Y(.45)); g.fillStyle = w[1]; g.fillRect(0, Y(.45), W, H);
      g.strokeStyle = w[3]; g.globalAlpha = .5;
      for (let i = 0; i < 34; i++) { let x = r() * W; g.lineWidth = .6 + r() * 2; g.beginPath(); g.moveTo(x, 0); for (let y = 64; y <= H; y += 64) g.lineTo(x += (r() - .5) * 7, y); g.stroke(); }
      g.globalAlpha = 1;
      if (tar) { const s = g.createLinearGradient(0, Y(.46), 0, Y(.24)); s.addColorStop(0, 'rgba(50,28,8,0)'); s.addColorStop(.6, 'rgba(50,28,8,.75)'); s.addColorStop(1, 'rgba(50,28,8,0)'); g.fillStyle = s; g.fillRect(0, Y(.46), W, Y(.24) - Y(.46)); }
      if (tape) { g.fillStyle = tape; g.fillRect(0, Y(.25), W, Y(.02) - Y(.25)); g.strokeStyle = 'rgba(128,128,128,.6)'; g.lineWidth = 3; for (let y = Y(.25); y < Y(.02); y += 18) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + 14); g.stroke(); } }
      const ink = lumOf(w[2]) > .45 ? '#1c140c' : '#e8cf8a';
      for (const x of [W * .25, W * .75]) { g.save(); g.translate(x, Y(.72)); g.rotate(-Math.PI / 2); g.fillStyle = ink; g.textAlign = 'center'; g.font = 'italic bold 30px serif'; g.fillText(key + (num != null ? ' #' + num : ''), 0, 10); g.restore(); }
      g.fillStyle = ink; g.fillRect(0, Y(.55), W, 4); g.fillRect(0, Y(.535), W, 2);
    });
    return bats[id] = { geo, mat: new THREE.MeshPhongMaterial({ map, shininess: w[4], specular: 0x555048 }) };
  }

  /* 手套：皮色×縫線×球檔（十字／H 型／密封）；捕手手套加厚邊 */
  function glove(gm, key, catcher) {
    const r = mkRng(hashStr('mitt:' + key)), pk = a => a[Math.floor(r() * a.length)];
    const leather = M(pk(['#8a5a2a', '#6b3f1d', '#b07830', '#c8924a', '#232328', '#8e2620', '#203a68', '#d8b88a']), pk([10, 22, 40])), lace = M(pk(['#e8d2a0', '#3a2412', '#111111', '#f2f2ee', '#b3261e']), 6);
    gm.material = leather; for (const c of gm.children.slice()) gm.remove(c);
    gm.geometry.computeBoundingBox(); const b = gm.geometry.boundingBox, hx = (b.max.x - b.min.x) / 2, hy = (b.max.y - b.min.y) / 2, z = b.max.z;
    const cap = (x, y, zz, rad, len, rz) => { const g = new THREE.Group(); g.position.set(x, y, zz); g.rotation.z = rz; gm.add(g); add(g, geom('CylinderGeometry', rad * .85, rad, len, 10), leather, 0, len / 2, 0); add(g, geom('SphereGeometry', rad * .85, 10, 8), leather, 0, len, 0); };
    if (!catcher) for (let i = 0; i < 4; i++) cap((i - 1.45) * hx * .34, hy * .3, 0, hx * .21, hy * (i === 1 || i === 2 ? .52 : .4), -(i - 1.45) * .07);
    else add(gm, geom('TorusGeometry', hx * .82, hx * .24, 8, 24), leather, 0, 0, z * .5);
    cap(hx * .62, -hy * .4, 0, hx * .25, hy * .55, -.65);
    const web = pk(['cross', 'h', 'closed']), wx = hx * .66, wy = hy * .55, ws = hx * .5, fz = z + .012;
    const bar = (x, y, len, rz, th) => add(gm, geom('BoxGeometry', th || .014, len, .014), lace, x, y, fz, 0, 0, rz);
    if (web === 'closed') { add(gm, geom('BoxGeometry', ws, ws, .02), leather, wx, wy, z); for (const s of [-.5, .5]) bar(wx + s * ws, wy, ws, 0); }
    else if (web === 'h') { for (const s of [-.45, .45]) bar(wx + s * ws, wy, ws * 1.2, 0, .024); bar(wx, wy, ws * .9, Math.PI / 2, .024); }
    else for (const d of [-.3, 0, .3]) { bar(wx + d * ws, wy, ws * 1.2, .7); bar(wx + d * ws, wy, ws * 1.2, -.7); }
    for (let i = 0; i < 13; i++) { const a = Math.PI * (.95 + i / 12 * 1.1); add(gm, G.dot, lace, Math.cos(a) * hx * .78, Math.sin(a) * hy * .78, z * .8); }
    add(gm, geom('BoxGeometry', hx * 1.1, hy * .24, .05), leather, 0, -hy * .9, 0);
    add(gm, geom('CircleGeometry', hx * .15, 12), M('#e0b040', 80), -hx * .2, -hy * .9, .03);
    bake(gm, 'glove:' + key + catcher);
  }

  const own = mkRng(0x51a7e), mk = makeChibi;
  makeChibi = function (o) {
    const rig = mk.apply(this, arguments), R0 = Math.random;
    try {
      Math.random = own;
      if (!rig || o.ump || !o.pl || o.pl.isCoach || low()) return rig;
      const key = o.pl.name || 'x', vis = rig.vis || {}, head = rig.head;
      if (rig.batTilt) { let bw = null; rig.batTilt.traverse(c => { if (c.isMesh && c.material === HD.batMat) bw = c; }); if (bw) { const k = batLook(key, o.pl.num, bw.geometry); bw.geometry = k.geo; bw.material = k.mat; } }
      if (rig.glove) glove(rig.glove, key, !!o.catcher);
      if (!vis.aged) human(rig, o, key, vis, head);
    } catch (e) { console.error('[fine detail]', e); } finally { Math.random = R0; }
    return rig;
  };
  /* 擬真眼睛（眼白／虹膜／瞳孔／反光／上眼瞼）＋髮絲鬢角 */
  const E = { ball: new THREE.SphereGeometry(1, 16, 12), strand: new THREE.ConeGeometry(.009, 1, 4) };
  function human(rig, o, key, vis, head) {
    const r = mkRng(hashStr('human:' + key)), sk = head.children.find(c => c.geometry === GEO.head);
    const lidM = M(sk && sk.material.color ? '#' + sk.material.color.clone().multiplyScalar(.72).getHexString() : '#8a5a42');
    const lash = M('#1c120c'), eyes = [], lids = [], es = vis.eyeS || 1, t = vis.eyeType | 0;
    face(head, sk, key, r);
    if (t !== 3 && !rig.fx) {      /* 原表情系統有啟用時，眼睛交給它 */
      for (const c of head.children) { const p = c.geometry.parameters || {}; if (c.geometry === GEO.eye || p.radius === .088) c.visible = false; }
      const open = es * (vis.eyeH || 1) * (t === 2 || t === 4 ? .78 : t === 5 ? .7 : 1);
      for (const s of [-1, 1]) {
        const x = s * .17 * (vis.eyeSp || 1);
        add(head, E.ball, M('#ece6df', 40), x, -.02, .476).scale.set(.062 * es, .036 * open, .03);
        const iris = new THREE.Group(); iris.position.set(x, -.021, .506); head.add(iris); eyes.push({ g: iris, x });
        add(iris, E.ball, M(vis.eyeCol || '#3a2414', 90), 0, 0, 0).scale.set(.027, .027, .009);
        add(iris, E.ball, M('#050303', 90), 0, 0, .007).scale.set(.013, .013, .004);
        add(iris, G.dot, M('#ffffff', 90), .009, .01, .011).scale.setScalar(.45);
        const lid = add(head, G.lid, lash, x, -.04 + .016 * open, .508, 0, s * .28, Math.PI * .075); lid.scale.set(.98 * es, .72 * open, .7); lids.push(lid);
        const skinLid = add(head, E.ball, lidM, x, -.02 + .034 * open, .49); skinLid.scale.set(.066 * es, .012, .026);
      }
    }
    if (vis.hair !== 'bald') {
      const long = ['mid', 'long', 'mullet', 'wavy', 'layered', 'flip'].includes(vis.hair), short = ['buzz', 'fade'].includes(vis.hair);
      const N = long ? 190 : 130, im = new THREE.InstancedMesh(E.strand, M(vis.hairCol || '#15110e', 30), N), d = new THREE.Object3D();
      for (let i = 0; i < N; i++) {
        const side = i < 36, sg = i % 2 ? 1 : -1, az = side ? sg * (1.22 + r() * .14) : 1.75 + r() * (TAU - 3.5);
        const y = side ? .09 - r() * .17 : .12 - r() * (short ? .14 : .24), R = Math.sqrt(.27 - y * y) + .008;
        d.position.set(Math.sin(az) * R, y, Math.cos(az) * R);
        d.rotation.set(Math.PI + (r() - .5) * .5, 0, (r() - .5) * .6);
        d.scale.set(1, (short ? .025 : long ? .17 : .065) * (.7 + r() * .6), 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      }
      head.add(im); (head.userData.det || (head.userData.det = [])).push(im);
    }
    const n = hashStr(key);
    rig._fd = { eyes, lids, lidY: lids.map(l => l.scale.y), t: (n % 1000) / 100, z: rig.torso.scale.z, lag: .12 + (n % 17) / 100, seen: 0, yaw: 0, pit: 0, crouch: 0, keep: {} };
  }

  /* 立體鼻型＋皮膚質感（膚色暖暈、眼窩與鼻側陰影、毛孔、雀斑、痣、鬍青） */
  function face(head, sk, key, r) {
    if (!sk || !sk.material) return;
    for (const c of head.children) { const p = c.position, g = c.geometry; if (c.isMesh && g && Math.abs(p.x) < .001 && p.z > .5 && p.y > -.13 && p.y < -.04 && /Sphere|Cone/.test(g.type)) c.visible = false; }
    const skin = sk.material, w = .85 + r() * .35, len = .9 + r() * .22;
    const nose = new THREE.Group(); head.add(nose);
    const part = (x, y, z, sx, sy, sz, m) => { const o = add(nose, E.ball, m || skin, x, y, z); o.scale.set(sx, sy, sz); return o; };
    part(0, -.048, .503, .022 * w, .08 * len, .027).rotation.x = -.2;
    part(0, -.108, .517, .033 * w, .029, .034);
    for (const s of [-1, 1]) { part(s * .029 * w, -.118, .503, .021 * w, .019, .023); part(s * .018 * w, -.134, .513, .01, .005, .008, M('#4a241c', 2)); }
    const np = bake(nose, 'nose:' + key + skin.color.getHexString()); nose.position.z = .2; for (const c of np) c.position.z = -.2; head.userData.det = np.slice();
    const id = key + skin.color.getHexString() + (skin.map ? skin.map.uuid : '');
    if (FM[id]) { sk.material = FM[id]; return; }
    r = mkRng(hashStr('skin:' + key));
    const stubble = r() < .45, freckle = r() < .18;
    const map = tex(256, 128, (g) => { g.scale(.5, .5);
      g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 256);
      const px = x => 128 + Math.asin(x / .52) / TAU * 512, py = y => Math.acos(y / .52) / Math.PI * 256;
      const soft = (x, y, rx, ry, col) => { g.save(); g.translate(px(x), py(y)); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, 'rgba(' + col + ')'); q.addColorStop(1, 'rgba(' + col.replace(/[^,]+$/, '0') + ')'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore(); };
      for (const s of [-1, 1]) {
        soft(s * .17, .0, 17, 12, '150,90,70,.1'); soft(s * .055, -.07, 6, 20, '150,85,60,.14');
        soft(s * .25, -.13, 22, 15, '225,105,85,.2'); soft(s * .36, -.25, 22, 30, '130,85,65,.09');
      }
      soft(0, -.165, 8, 5, '140,75,60,.25'); soft(0, -.325, 17, 7, '140,80,65,.22');
      for (let i = 0; i < 2600; i++) { g.fillStyle = i % 3 ? 'rgba(130,80,55,.09)' : 'rgba(255,255,255,.3)'; g.fillRect(r() * 256, 60 + r() * 150, 1, 1); }
      if (stubble) for (let i = 0; i < 700; i++) { const x = (r() - .5) * .55, y = -.19 - r() * .25; if (Math.abs(x) < .1 && y > -.3) continue; g.fillStyle = 'rgba(60,45,40,.14)'; g.fillRect(px(x), py(y), 1, 1.6); }
      g.fillStyle = 'rgba(140,70,40,.35)';
      if (freckle) for (let i = 0; i < 45; i++) g.fillRect(px((r() - .5) * .5), py(-.07 - r() * .09), 1.6, 1.6);
      if (r() < .3) { g.fillStyle = 'rgba(60,30,20,.8)'; g.beginPath(); g.arc(px((r() - .5) * .5), py(-.1 - r() * .2), 1.6, 0, TAU); g.fill(); }
    });
    const fm = skin.clone(); fm.map = map; fm.needsUpdate = true; sk.material = FM[id] = fm;
  }

  /* 反應：看到球後延遲一下才轉眼、轉頭；守備預備壓低；沒事時換重心、張望、鬆肩 */
  const V = new THREE.Vector3(), lim = (v, a) => Math.max(-a, Math.min(a, v));
  const undo = (f, k, obj, ax) => { const s = f.keep[k]; if (s && obj.rotation[ax] === s[1]) obj.rotation[ax] = s[0]; };
  const nudge = (f, k, obj, ax, v) => { const base = obj.rotation[ax]; obj.rotation[ax] = base + v; f.keep[k] = [base, obj.rotation[ax]]; };
  const step = rigStep;
  rigStep = function (r, dt) {
    const f = r && r._fd; if (!f) return step.apply(this, arguments);
    const parts = [['hy', r.head, 'y'], ['hx', r.head, 'x'], ['bz', r.body, 'z'], ['bx', r.body, 'x'], ['al', r.armL, 'z'], ['ar', r.armR, 'z']];
    if (r.batTilt) parts.push(['bt', r.batTilt, 'z']);
    for (const p of parts) undo(f, ...p);
    step.apply(this, arguments);
    const d = Math.min(dt || 0, .05); f.t += d;
    { const det = r.head.userData.det, near = r.fx ? r.fx.near !== false : true; if (det && f.near !== near) { f.near = near; for (const o of det) o.visible = near; } }
    const idle = !r.anim && !(r.run > .05), live = ballMesh.visible;
    f.seen = live ? f.seen + d : 0;
    let yaw = 0, pit = 0, gx = 0, gy = 0;
    if (f.seen > f.lag) {
      r.body.updateWorldMatrix(true, false); r.body.worldToLocal(V.copy(ballMesh.position)).sub(r.head.position);
      const a = Math.atan2(V.x, V.z) - r.head.rotation.y;
      if (Math.abs(a) < 2) { yaw = lim(a * .75, .8); pit = lim(-Math.atan2(V.y, Math.hypot(V.x, V.z)) * .5, .35); gx = lim(a - yaw, .5) * .03; gy = lim(-pit, .3) * .025; }
    } else if (idle) {
      const c = (f.t + f.lag * 40) % 9; yaw = c > 6 && c < 7.6 ? (f.lag > .2 ? .4 : -.4) : 0;
      gx = Math.floor(f.t * .7) % 3 * .008 - .008;
    }
    const k = 1 - Math.exp(-d * 9);
    f.yaw += (yaw - f.yaw) * k; f.pit += (pit - f.pit) * k;
    f.crouch += ((idle && live && r.glove && r.ready ? .14 : 0) - f.crouch) * k;
    if (!r.anim || r.anim.name === 'run') { nudge(f, 'hy', r.head, 'y', f.yaw); nudge(f, 'hx', r.head, 'x', f.pit); }
    if (idle) {
      nudge(f, 'bx', r.body, 'x', f.crouch);
      if (!live) {
        nudge(f, 'bz', r.body, 'z', Math.sin(f.t * .8) * .028);
        const s = (f.t + f.lag * 70) % 13, roll = s < 1.2 ? Math.sin(s / 1.2 * Math.PI) * .14 : 0;
        nudge(f, 'al', r.armL, 'z', roll); nudge(f, 'ar', r.armR, 'z', -roll);
        if (r.batTilt) nudge(f, 'bt', r.batTilt, 'z', Math.sin(f.t * 3.1) * .06);
      }
    }
    for (const e of f.eyes) { e.g.position.x = e.x + gx; e.g.position.y = -.021 + gy; }
    const blink = (f.t + f.lag * 10) % (3.2 + f.lag * 8) < .11;
    f.lids.forEach((l, i) => { l.scale.y = blink ? .08 : f.lidY[i]; });
    for (const e of f.eyes) e.g.visible = !blink;
    r.torso.scale.z = f.z * (1 + .018 * Math.sin(f.t * 2.1));
  };

  /* 球場：草葉紋理、全壘打黃線、護墊接縫、距離標示 */
  const speck = (g, w, h, n, cols, len) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(Math.random() * w, Math.random() * h, 1.5, len); } };
  if (grassTex.image && grassTex.image.getContext) { const c = grassTex.image; speck(c.getContext('2d'), c.width, c.height, 5000, ['rgba(20,90,30,.28)', 'rgba(170,230,130,.22)'], 4); grassTex.needsUpdate = true; }
  const park = new THREE.Group(); scene.add(park);
  function dress() {
    for (const o of park.children.slice()) { park.remove(o); o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    const basic = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const inR = d => p => wallRadius(p) - d;
    add(park, ringGeom(inR(.12), WALL_H - .12, inR(.12), WALL_H + .04, 220, 74), basic(0xffd21a), 0, 0, 0);
    const sg = new THREE.Group(), sm = basic(0x07150b); park.add(sg);
    for (let phi = -44; phi <= 44; phi += 4) { const a = phi * Math.PI / 180, R = wallRadius(phi) - .12; add(sg, new THREE.PlaneGeometry(.06, 1), sm, R * Math.sin(a), .5, -R * Math.cos(a), 0, -a, 0); }
    { const pos = []; sg.updateMatrixWorld(true); for (const o of sg.children) { const g = o.geometry.toNonIndexed(); g.applyMatrix4(o.matrix); pos.push(...g.attributes.position.array); g.dispose(); o.geometry.dispose(); }
      park.remove(sg); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); add(park, g, sm, 0, 0, 0); }
    for (const phi of [-43, -23, 0, 23, 43]) {
      const a = phi * Math.PI / 180, R = wallRadius(phi) - .18;
      const map = tex(128, 64, (g) => { g.fillStyle = '#0d2a18'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#ffe680'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.round(R), 64, 34); });
      add(park, new THREE.PlaneGeometry(3, 1.5), new THREE.MeshBasicMaterial({ map }), R * Math.sin(a), Math.min(1.9, WALL_H * .5), -R * Math.cos(a), 0, -a, 0);
    }
  }
  const ap = applyPark; applyPark = function () { const r = ap.apply(this, arguments), R0 = Math.random; try { Math.random = own; dress(); } catch (e) { console.error('[park detail]', e); } finally { Math.random = R0; } return r; };
  try { dress(); } catch (e) { console.error('[park detail]', e); }
})();

/* ===== 個性：打擊架式、站姿氣質、習慣動作、隨局勢起伏的情緒（依姓名固定；只改表現） ===== */
(() => {
  if (/[?&]fd=0/.test(location.search) || typeof rigStep !== 'function') return;
  const pick = (a, x) => a[Math.floor(x * a.length) % a.length];
  /* 打擊架式：在原本的個人參數上套用流派 */
  const STANCE = [
    { yaw: -.68, spread: .45, lean: .08 },                               // 開放式
    { yaw: -.27, spread: .5, lean: .18 },                                // 閉鎖式
    { crouch: .2, spread: .62, lean: .3, kick: .05 },                    // 低重心寬站
    { crouch: .1, spread: .39, lean: .03, kick: .9 },                    // 直立高抬腿
    { bth: -2.98, btl: .65, wag: .02, tap: 0 },                          // 高舉不動
    { bth: -2.6, btl: 1.22, wag: .1, wagF: 4.6 },                        // 平放快搖
    { tap: .9, tapF: 2.2, wag: .04, kick: .1 },                          // 點地抓節奏
    { hy: .39, lean: .22, rel: .9, fin: 1.18, finT: 1.18 }               // 大幅拉弓、長打收棒
  ];
  if (typeof batStyle === 'function') { const bs = batStyle; batStyle = function (key) { return Object.assign(bs.apply(this, arguments), STANCE[hashStr('stance:' + key) % STANCE.length]); }; }
  /* 個性：gap＝小動作間隔秒數、head＝抬頭低頭、lean＝身體前傾、good／calm／bad＝各心情的習慣（b 打者、p 投手、f 野手） */
  const P = [
    { n: '熱血', live: ['intense', 'effort'], happy: ['joyshout', 'grin'], upset: ['angry', 'frustrated'], rest: ['intense', 'focus'], gap: 5, head: -.05, lean: .04, good: ['fistpump', 'nod'], bad: ['spit', 'hips'], b: ['stretch', 'spit', 'nod'], p: ['rosin', 'nod', 'wipe'], f: ['glovepound', 'spit', 'glovepound'] },
    { n: '沉穩', live: ['focus', 'focus'], happy: ['smile'], upset: ['thinking', 'sigh'], rest: ['idle', 'focus'], gap: 11, head: 0, lean: 0, good: ['nod'], bad: ['nod', 'capadj'], b: ['capadj'], p: ['rosin', 'capadj'], f: ['stretch', 'hips'] },
    { n: '緊張', live: ['alert', 'worry'], happy: ['smile', 'surprise'], upset: ['worry', 'sad'], rest: ['worry', 'alert', 'thinking'], gap: 4, head: .08, lean: .05, good: ['nod', 'wipe'], bad: ['headdown', 'wipe'], b: ['dust', 'capadj', 'wipe'], p: ['wipe', 'rosin', 'capadj'], f: ['capadj', 'glovepound', 'wipe'] },
    { n: '自信', live: ['focus', 'smirk'], happy: ['proud', 'smirk'], upset: ['shrug', 'squint'], rest: ['smirk', 'idle'], gap: 8, head: -.09, lean: -.03, good: ['fistpump', 'shrug'], bad: ['shrug', 'hips'], b: ['stretch', 'capadj'], p: ['nod', 'capadj'], f: ['hips', 'shrug'] },
    { n: '專注', live: ['focus', 'squint'], happy: ['smile', 'proud'], upset: ['squint', 'sigh'], rest: ['focus', 'squint'], gap: 9, head: .04, lean: .06, good: ['nod'], bad: ['handsknee', 'nod'], b: ['dust', 'nod'], p: ['rosin', 'nod'], f: ['handsknee', 'glovepound'] },
    { n: '開朗', live: ['alert', 'focus'], happy: ['laugh', 'grin'], upset: ['shrug', 'sigh'], rest: ['smile', 'idle'], gap: 6, head: -.04, lean: 0, good: ['fistpump', 'nod', 'shrug'], bad: ['shrug', 'capadj'], b: ['stretch', 'nod'], p: ['capadj', 'shrug'], f: ['stretch', 'nod', 'glovepound'] }
  ];
  const mk = makeChibi;
  makeChibi = function (o) {
    const r = mk.apply(this, arguments);
    if (r && o.pl && !o.ump && !o.pl.isCoach) { const h = hashStr('soul:' + (o.pl.name || 'x')); r._soul = { c: P[h % P.length], pl: o.pl, feel: 0, wait: 2 + h % 70 / 10, n: h % 997, outs: null, sc: null, due: 0, pit: false, keep: [] }; }
    return r;
  };
  const step = rigStep;
  rigStep = function (r, dt) {
    const s = r && r._soul; if (!s) return step.apply(this, arguments);
    for (const [o, ax, base, set] of s.keep) if (o.rotation[ax] === set) o.rotation[ax] = base;
    s.keep.length = 0;
    step.apply(this, arguments);
    const d = Math.min(dt || 0, .05), c = s.c, a = r.anim && r.anim.name;
    if (a === 'windup' || a === 'pitch' || a === 'stretch' || a === 'sig') s.pit = true;
    /* 局勢 → 情緒：出局對投手是好事、對打者是壞事；失分相反。情緒會慢慢平復 */
    if (typeof G !== 'undefined' && G && G.score) {
      const sc = G.score[0] + G.score[1], me = r.bat ? -1 : s.pit ? 1 : .5;
      if (s.outs != null) { if (G.outs > s.outs) { s.feel = me; s.due = .4 + s.n % 9 / 10; } if (sc > s.sc) { s.feel = -me; s.due = .5 + s.n % 8 / 10; } }
      s.outs = G.outs; s.sc = sc;
    }
    s.feel *= Math.exp(-d / 25);
    const up0 = s.feel + (moodOf(s.pl) - 55) / 90;
    if (r.fx && !r.fx.em && typeof faceEmote === 'function' && (s.face = (s.face || 1 + s.n % 5) - d) <= 0) {
      s.n += 41; s.face = 2.5 + s.n % 40 / 10;
      const set = ballMesh.visible ? c.live : up0 > .4 ? c.happy : up0 < -.3 ? c.upset : c.rest;
      faceEmote(r, pick(set, s.n % 97 / 97), 1.2 + s.n % 12 / 10);
    }
    if (r.anim || r.run > .05) return;
    const up = s.feel + (moodOf(s.pl) - 55) / 90;
    const nudge = (o, ax, v) => { const base = o.rotation[ax]; o.rotation[ax] = base + v; s.keep.push([o, ax, base, o.rotation[ax]]); };
    nudge(r.head, 'x', c.head - Math.max(-.08, Math.min(.16, up * .14)));
    nudge(r.body, 'x', c.lean + (up < -.35 ? .07 : 0));
    if (ballMesh.visible || !r.root.visible || typeof emote !== 'function') return;
    let act = null;
    if (s.due > 0) { s.due -= d; if (s.due <= 0) act = pick(s.feel > 0 ? c.good : c.bad, (s.n += 37) % 100 / 100); }
    else if ((s.wait -= d) <= 0) {
      s.wait = c.gap * (.7 + (s.n += 53) % 100 / 120);
      act = pick(up > .45 ? c.good : up < -.35 ? c.bad : r.bat ? c.b : s.pit ? c.p : c.f, s.n % 89 / 89);
    }
    if (act) emote(r, act, act === 'handsknee' || act === 'hips' ? 1.5 : 1.0, { hand: s.pl.hand === 'R' ? 1 : -1 });
  };
})();

/* ===== 自動效能：依硬體選畫質；持續卡頓逐級降低；低電量降幀。玩家手動選過畫質就不干預。關閉：?auto=0 ===== */
(() => {
  if (/[?&](auto=0|gfx=)/.test(location.search) || typeof GFX === 'undefined' || !GFX.set) return;
  let auto = true; try { auto = !localStorage.getItem('cpbl_gfx'); } catch (e) { }
  const set = GFX.set, ORDER = ['high', 'mid', 'low'];
  GFX.set = function () { auto = false; return set.apply(this, arguments); };
  const lower = lv => { if (!auto || ORDER.indexOf(lv) <= ORDER.indexOf(GFX.level)) return; set(lv); try { localStorage.removeItem('cpbl_gfx'); } catch (e) { } };      // 自動選的不存檔，不算玩家的選擇
  const cap30 = () => { if (typeof PACE !== 'undefined' && PACE.auto) PACE.cap = 30; };
  const mem = navigator.deviceMemory || 8, cpu = navigator.hardwareConcurrency || 8;
  let lost = false; try { lost = sessionStorage.getItem('cpbl_lost') === '1'; } catch (e) { }
  if (lost || mem <= 2 || cpu <= 2) lower('low'); else if (mem <= 4 || cpu <= 4) lower('mid');
  renderer.domElement.addEventListener('webglcontextlost', () => { try { sessionStorage.setItem('cpbl_lost', '1'); } catch (e) { } lower('low'); });
  let sum = 0, n = 0, bad = 0, last = 0;
  function feed(ms) {
    if (ms > 250) return;      // 切分頁、載入造成的長停頓不算
    sum += ms; n++; if (sum < 5000) return;
    const avg = sum / n, tgt = 1000 / ((typeof PACE !== 'undefined' && PACE.cap) || 60); sum = n = 0;
    bad = avg > tgt * 1.3 ? bad + 1 : 0;
  }
  function tick(t) {
    requestAnimationFrame(tick);
    const play = typeof G !== 'undefined' && G && G.mode === 'play' && !document.hidden;
    if (play && last) feed(t - last);
    last = play ? t : 0;
    if (bad >= 3 && !ballMesh.visible) { bad = 0; if (GFX.level !== 'low') lower(ORDER[ORDER.indexOf(GFX.level) + 1]); else cap30(); }      // 投球空檔才切換，避免打擊瞬間頓一下
  }
  requestAnimationFrame(tick);
  if (navigator.getBattery) navigator.getBattery().then(b => {
    let mine = false;
    const f = () => { if (typeof PACE === 'undefined' || !PACE.auto) return; if (!b.charging && b.level <= .2) { if (!mine) { mine = true; cap30(); } } else if (mine) { mine = false; PACE.set('auto'); } };
    b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f); f();
  }).catch(() => { });
  window.AUTOPERF = { feed, state: () => ({ auto, bad, level: GFX.level }) };
})();
