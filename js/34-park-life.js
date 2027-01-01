/* v1.12.0 紅土踩痕、觀眾起伏、球員輪廓光。只做畫面；低畫質關閉 */
(function () {
  if (typeof THREE === 'undefined' || typeof scene === 'undefined') return;
  try { if (localStorage.getItem('cpbl_gfx') === 'low') return; } catch (e) { }
  // 輪廓光：外野側低角度背光，勾出球員邊緣（地面法線朝上，幾乎不受影響）
  const rim = new THREE.DirectionalLight(0xdfe9ff, .28); rim.position.set(30, 14, -90); scene.add(rim);

  // 觀眾：疊一層稀疏人影，上下起伏；球在場內時較激動
  let fans = null, ft = null, fans2 = null, ft2 = null;
  if (typeof stand !== 'undefined' && typeof crowdTex !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
    const pal = ['#e8d0b0', '#ffffff', '#ffd23a', '#ff6a4a', '#6cc8ff'];
    for (let i = 0; i < 1500; i++) { const x = Math.random() * 1024, y = 8 + Math.random() * 240; g.fillStyle = pal[i % 5]; g.fillRect(x, y, 2, 3); if (i % 4 === 0) g.fillRect(x - 2, y - 3, 1, 4); }
    ft = new THREE.CanvasTexture(c); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.copy(crowdTex.repeat);
    fans = new THREE.Mesh(stand.geometry, new THREE.MeshBasicMaterial({ map: ft, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    stand.add(fans);
    ft2 = ft.clone(); ft2.offset.x = .37; ft2.needsUpdate = true;
    fans2 = new THREE.Mesh(stand.geometry, fans.material.clone()); fans2.material.map = ft2; fans2.material.opacity = .35; stand.add(fans2);
  }

  // 踩痕
  let dirt = null;
  try { const c = skinTex.image; dirt = { d: c.getContext('2d').getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; } catch (e) { }
  const v = new THREE.Vector3();
  function onDirt(x, z) {
    if (!dirt || typeof skin === 'undefined') return false;
    skin.updateMatrixWorld(); skin.worldToLocal(v.set(x, skin.position.y, z));
    const u = v.x / SK.S + .5, t = .5 - v.y / SK.S; if (u < 0 || u >= 1 || t < 0 || t >= 1) return false;
    return dirt.d[(Math.floor(t * dirt.h) * dirt.w + Math.floor(u * dirt.w)) * 4 + 3] > 200;
  }
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const sole = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'); g.shadowColor = '#fff'; g.shadowBlur = 4; g.fillStyle = '#fff'; for (const [y, rx, ry] of [[22, 10, 16], [49, 8, 9]]) { g.beginPath(); g.ellipse(16, y, rx, ry, 0, 0, 7); g.fill(); } g.globalCompositeOperation = 'destination-out'; g.shadowBlur = 0; for (let y = 10; y < 58; y += 7) g.fillRect(4, y, 24, 2); return new THREE.CanvasTexture(c); })();
  let fadeN = 0; const prints = [], who = new WeakMap(); let pi = 0, half = '';
  // v1.17.0：180 個腳印合併成一個網格（每個頂點自帶透明度），原本每個腳印各一次 draw call
  const NP = 180, pPos = new Float32Array(NP * 12), pCol = new Float32Array(NP * 16), pUv = new Float32Array(NP * 8), pIdx = new Uint16Array(NP * 6), pGeo = new THREE.BufferGeometry();
  for (let i = 0; i < NP; i++) { pUv.set([0, 1, 1, 1, 0, 0, 1, 0], i * 8); pIdx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6); for (let k = 0; k < 4; k++) pCol.set([1, 1, 1, 0], i * 16 + k * 4); prints.push({ i, a: 0 }); }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 4)); pGeo.setAttribute('uv', new THREE.BufferAttribute(pUv, 2)); pGeo.setIndex(new THREE.BufferAttribute(pIdx, 1));
  const pMesh = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0x4a2710, map: sole, transparent: true, vertexColors: true, depthWrite: false })); pMesh.frustumCulled = false; pMesh.renderOrder = 5; pMesh.visible = false; scene.add(pMesh);
  const alpha = (p, v) => { for (let k = 0; k < 4; k++) pCol[p.i * 16 + k * 4 + 3] = v; pGeo.attributes.color.needsUpdate = true; };
  function place(p, x, z, yaw) { const c = Math.cos(yaw), n = Math.sin(yaw); [[-.11, -.21], [.11, -.21], [-.11, .21], [.11, .21]].forEach(([u, v], k) => { pPos[p.i * 12 + k * 3] = x + u * c + v * n; pPos[p.i * 12 + k * 3 + 1] = .065; pPos[p.i * 12 + k * 3 + 2] = z - u * n + v * c; }); pGeo.attributes.position.needsUpdate = true; }
  function stamp(q, yaw, side) {
    const x = q.x + Math.cos(yaw) * side * .14, z = q.z - Math.sin(yaw) * side * .14;
    if (!onDirt(x, z)) return;
    const p = prints[pi = (pi + 1) % prints.length]; p.a = .4 + wet * .3 + Math.random() * .12; place(p, x, z, yaw); alpha(p, p.a); pMesh.visible = true;
  }
  let wet = 0; const pools = [];
  const pt = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 4, 32, 32, 31); q.addColorStop(0, '#fff'); q.addColorStop(.65, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const pm = new THREE.MeshPhongMaterial({ color: 0x3d3a3c, specular: 0xbfd4ee, shininess: 90, map: pt, transparent: true, opacity: 0, depthWrite: false });
  function makePools() {
    for (let i = 0; i < 4000 && pools.length < 46; i++) {
      const x = (Math.random() - .5) * 60, z = (Math.random() - .5) * 80; if (!onDirt(x, z)) continue;
      const m = new THREE.Mesh(geo, pm); m.position.set(x, .06, z); m.scale.set(.6 + Math.random() * 1.5, 1, .4 + Math.random() * .8); m.rotation.y = Math.random() * 3; m.renderOrder = 4.5; m.visible = false; scene.add(m); pools.push(m);
    }
  }
  let last = performance.now();
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function () {
    if (before) before.apply(this, arguments);
    try {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
      const g = typeof G !== 'undefined' ? G : null;
      const off = !g || !g.wxOn || (g.wx && (g.wx.dome || g.wx.off)), rain = off || typeof rainK !== 'function' ? 0 : rainK();
      wet = off ? 0 : Math.max(0, Math.min(1, wet + dt * (rain > .06 ? .03 + rain * .08 : -.01)));
      if (wet > .25 && !pools.length) makePools();
      pm.opacity = Math.max(0, wet - .25) * .8; for (const m of pools) m.visible = !(window.ATMOS && ATMOS.on) && pm.opacity > .01;
      rim.intensity = (g && g.night ? .34 : .22) * (1 - .6 * Math.max(rain, off ? 0 : g.cloud || 0));   // 陰雨天背光變弱
      if (fans) {
        const hot = typeof PL !== 'undefined' && PL ? 1 : 0;
        ft.offset.y = Math.abs(Math.sin(now / (hot ? 130 : 420))) * (hot ? .006 : .0025);
        fans.material.color.setScalar(g && g.night ? .7 : 1);
        ft2.offset.y = Math.abs(Math.sin(now / (hot ? 170 : 560) + 1.4)) * (hot ? .007 : .002); fans2.material.color.copy(fans.material.color);
      }
      if (g) { const h = g.inning + ':' + g.half; if (h !== half) { half = h; for (const p of prints) if (p.a > 0) { p.a = 0; alpha(p, 0); } pMesh.visible = false; } }      // 換局整地
      if (typeof E !== 'undefined' && E && E.F) for (const f of Object.values(E.F).concat(E.runners || [])) {
        const r = f && f.rig; if (!r || !r.root || !r.root.visible) continue;
        const q = r.root.position; let s = who.get(r); if (!s) { who.set(r, { x: q.x, z: q.z, side: 1 }); continue; }
        const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz);
        if (d > .75) { if (d < 2.5) stamp(q, Math.atan2(dx, dz), s.side = -s.side); s.x = q.x; s.z = q.z; }
      }
      for (const p of prints) if (p.a > 0) { p.a = Math.max(0, p.a - dt * (.006 - wet * .004)); if (fadeN % 15 === 0 || p.a === 0) alpha(p, p.a); } fadeN++;
    } catch (e) { if (!this._pl) { this._pl = 1; console.warn('[park-life]', e); } }
  };
  if (typeof window !== 'undefined') window.PARKLIFE = { onDirt, stamp, wet: v => (v === undefined ? wet : (wet = v)), count: () => prints.filter(p => p.a > 0).length };
})();
