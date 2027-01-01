/* v1.10.0 濕地燈光反光、黃昏暖光、雲影明暗。
   不重做雨絲／水花／漣漪／閃電（17-env、18-wxfx 已有）。燈光只在繪製當下調整、畫完還原。低畫質關閉 */
(function () {
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof sun === 'undefined') return;
  try { if (localStorage.getItem('cpbl_gfx') === 'low') return; } catch (e) { }
  function grain(t, n, len, alpha) {      // 只畫一次：在既有貼圖的不透明處加細紋（草葉／土粒）
    const c = t && t.image; if (!c || !c.getContext) return;
    const g = c.getContext('2d'); g.save(); g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,200,' + alpha + ')' : 'rgba(30,20,0,' + alpha + ')'; g.fillRect(Math.random() * c.width, Math.random() * c.height, 1, 1 + Math.random() * len); }
    g.restore(); t.needsUpdate = true;
  }
  try { grain(grassTex, 2600, 2.5, .13); grain(skinTex, skinTex.image.width * skinTex.image.height / 90, 1, .14); } catch (e) { console.warn('[grain]', e); }
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256;
  const x = cv.getContext('2d');
  for (let y = 0; y < 256; y += 3) {      // 斷續的橫紋＝被雨滴打散的倒影
    const k = Math.sin(y / 256 * Math.PI), w = 10 + 36 * k * (.55 + .45 * Math.random());
    const g = x.createLinearGradient(32 - w / 2, 0, 32 + w / 2, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,' + (k * (.4 + .6 * Math.random())) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(32 - w / 2, y, w, 2);
  }
  const tex = new THREE.CanvasTexture(cv), geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const mats = [0xfff1cf, 0xd6e8ff, 0xffd9a0].map(c => new THREE.MeshBasicMaterial({ map: tex, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const list = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(geo, mats[i % 3]); m.renderOrder = 1; root.add(m);
    list.push({ m, a: ((i * .618) % 1 - .5) * 1.5, d: 14 + ((i * .381) % 1) * 62, p: i * 1.7 });
  }
  let wet = 0, last = performance.now(), aim = null;
  const col = new THREE.Color(), gold = new THREE.Color(0xffb366), cool = new THREE.Color(0xcfdcff), warm = new THREE.Color(0xffe3b8);
  let keep = null, soil = null;
  const outdoor = () => typeof G !== 'undefined' && G && G.wxOn && G.wx && !G.wx.dome && !G.wx.off;
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function () {
    if (before) before.apply(this, arguments);
    try {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
      const out = outdoor(), rain = out ? (G.rain || 0) : 0, night = !!(typeof G !== 'undefined' && G && G.night);
      const target = Math.min(1, rain * 2.2);
      wet = out ? wet + (target - wet) * Math.min(1, dt * (target > wet ? .8 : .08)) : 0;      // 濕得快、乾得慢
      const cf = typeof E !== 'undefined' && E && E.F && E.F.CF;
      if (cf && aim === null && Math.hypot(cf.x, cf.z) > 30) {      // 開賽站位決定外野方向，之後固定
        aim = Math.atan2(cf.x, cf.z);
        for (const o of list) { const a = aim + o.a; o.m.position.set(Math.sin(a) * o.d, .06, Math.cos(a) * o.d); o.m.position.y = .13; o.m.rotation.y = a; }
      }
      root.visible = !(window.ATMOS && ATMOS.on) && wet > .03 && aim !== null;
      if (root.visible) {
        mats.forEach((m, i) => { m.opacity = wet * (night ? .7 : .24) * (.85 + .15 * Math.sin(now / 420 + i * 2)); });
        for (const o of list) o.m.scale.set(2.4 + .4 * Math.sin(now / 300 + o.p), 1, 7 + o.d * .16);
      }
      if (wet > .01) {      // 紅土吸水變深（內野紅土與投手丘一起）
        soil = [typeof skin !== 'undefined' && skin, typeof moundMesh !== 'undefined' && moundMesh].filter(Boolean).map(o => [o.material.color, o.material.color.clone()]);
        for (const [c] of soil) { c.multiplyScalar(1 - .26 * wet); c.b = Math.min(1, c.b * (1 + .05 * wet)); }
      }
      if (out) {
        keep = { c: sun.color.clone(), i: sun.intensity };
        if (night) sun.color.lerp(cool, .25);
        else {
          const dusk = Math.max(0, Math.min(1, ((G.inning || 1) - 4) / 4)) * (1 - wet);      // 日賽後段漸入黃昏
          const clear = 1 - Math.min(1, wet * 2 + rain * 4);      // 晴朗程度
          keep.h = typeof hemi !== 'undefined' ? hemi.intensity : null;
          if (keep.h !== null) hemi.intensity *= 1 - .16 * clear;
          sun.intensity *= 1 + .2 * clear; sun.color.lerp(warm, .22 * clear);
          sun.color.lerp(gold, dusk * .55);
          const cloud = Math.max(0, Math.sin(now / 9000) + Math.sin(now / 4100) * .5);
          sun.intensity *= 1 - cloud * .12;
        }
      }
    } catch (e) { if (!this._el) { this._el = 1; console.warn('[env-light]', e); } }
  };
  scene.onAfterRender = function () {
    if (keep) { sun.color.copy(keep.c); sun.intensity = keep.i; if (keep.h != null) hemi.intensity = keep.h; keep = null; }
    if (soil) { for (const [c, was] of soil) c.copy(was); soil = null; }
    if (after) after.apply(this, arguments);
  };
})();
