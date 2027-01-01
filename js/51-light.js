/* 51-light.js ｜ v2.0.0 光影總成：夜間冷白燈塔光、鏡頭補光（只打亮直立的人，不影響地面）、真實球場反射、依日夜天氣的最終平衡。
   用原本亮度永遠為 0 的 flood2 當補光，flood1／flood3 關閉（少算兩盞燈，比原版省）。只做畫面。關閉：LIGHT2.on=false */
(function () {
  'use strict';
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof applyLighting !== 'function') return;
  const T = THREE, L2 = window.LIGHT2 = { on: true, fill: 0 }, tc = new T.Color(), c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  flood1.visible = flood3.visible = false;
  const base = applyLighting; applyLighting = function () {
    const r = base.apply(this, arguments); if (!L2.on) return r;
    try {
      const g = typeof G !== 'undefined' ? G : {}, nt = !!g.night, dome = !!(g.wx && g.wx.dome), rn = g.wxOn !== false && !dome ? c01((g.rain || 0) * 1.5) : 0, cl = g.wxOn !== false && !dome ? c01(((g.cloud || 0) - .35) / .6) : 0, dusk = window.ATMOS && ATMOS.dusk || 0;
      if (dome) { hemi.color.setHex(0xf3f6ff); hemi.groundColor.setHex(0x8b8478); hemi.intensity *= .90; sun.color.setHex(0xffffff); L2.fill = .28; }
      else if (nt) { hemi.color.lerp(tc.setHex(0xdde7ff), .75); hemi.groundColor.lerp(tc.setHex(0x6d6657), .6); hemi.intensity *= .82; sun.color.lerp(tc.setHex(0xeff4ff), .8); sun.intensity *= 1.22; L2.fill = .26; }
      else { hemi.intensity *= .98; sun.intensity *= 1.02; L2.fill = .28 + .06 * cl; if (dusk > .01) { hemi.color.lerp(tc.setHex(0xc9b4d6), dusk * .35); sun.color.lerp(tc.setHex(0xff9c52), dusk * .35); hemi.intensity *= 1 - .18 * dusk; } }
      L2.fill *= 1 - rn * .15; flood2.color.copy(hemi.color).lerp(tc.copy(sun.color), .35); flood2.intensity = L2.fill;
    } catch (e) { if (!L2.err) { L2.err = e; console.warn('[light2]', e); } } return r;
  };
  /* 真實反射：在本壘上方拍一張 6 面低解析環境，頭盔／球棒／鞋面反射看台、燈塔與天空；日夜、天氣或球場改變時才重拍 */
  let cube = null, cubeRT = null, key = '', wait = 0, sweep = 0; const SZ = (typeof IS_TOUCH !== 'undefined' && IS_TOUCH) ? 64 : 128;
  function shoot() {
    if (!cube) { cubeRT = new T.WebGLCubeRenderTarget(SZ, { format: T.RGBAFormat, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); cube = new T.CubeCamera(.4, 620, cubeRT); scene.add(cube); }
    cube.position.set(0, 2.2, -4); const hid = []; for (const o of scene.children) if (o.visible && (o.isGroup || o.isSprite || o.isPoints) && o.name !== 'stadium' && o.children.length < 12 && o.position.y < 3) { hid.push(o); o.visible = false; }
    const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; try { cube.update(renderer, scene); } finally { for (const o of hid) o.visible = true; renderer.shadowMap.autoUpdate = sh; } L2.env = cubeRT.texture; sweep = 0;
  }
  function assign() { if (!L2.env) return; scene.traverse(o => { const ms = o.material; if (!ms) return; for (const m of Array.isArray(ms) ? ms : [ms]) if (m.envMap && m.envMap !== L2.env && m.envMap.isCubeTexture) { m.envMap = L2.env; m.needsUpdate = true; } }); }
  const _v = new T.Vector3(); let last = 0;
  const uc = updateCamera; updateCamera = function () {
    const r = uc.apply(this, arguments); if (window.__ff || !L2.on) return r;
    try {
      _v.set(0, 0, 1).applyQuaternion(camera.quaternion); _v.y = Math.max(.10, Math.min(.42, _v.y * .6 + .16)); flood2.position.copy(_v).multiplyScalar(60).add(flood2.target.position);      // 補光永遠從鏡頭方向、低角度打過來
      if (typeof HDR !== 'undefined' && HDR.groundSun) { HDR.groundSun.value.copy(HDR.dir || sun.position); HDR.groundK.value = (typeof G !== 'undefined' && G.night) ? .25 : Math.min(1.2, sun.intensity); }
      const now = performance.now(), g = typeof G !== 'undefined' ? G : {}; if (typeof GFX !== 'undefined' && GFX.level !== 'low' && now - last > 900) { last = now; const k = [g.night, g.mode === 'play' && g.wx ? g.wx.venue : '', Math.round((g.rain || 0) * 4), Math.round((g.cloud || 0) * 3), g.inning > 5].join(); if (k !== key) { key = k; wait = 2; } else if (wait > 0 && --wait === 0) shoot(); if (L2.env && ++sweep % 2 === 1) assign(); }
    } catch (e) { if (!L2.err) { L2.err = e; console.warn('[light2]', e); } } return r;
  };
  try { applyLighting(); } catch (e) { }
})();
