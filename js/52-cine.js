/* 52-cine.js ｜ v2.0.0 轉播級鏡頭：低機位打擊視角、投打過程的微推近、手持呼吸感、各鏡位自動景深、主畫面電影運鏡。
   打擊視角可在設定切換（localStorage cpbl_batcam：pro 轉播／classic 經典）。只動鏡頭，不影響判定（準心本來就以鏡頭反投影計算）。 */
(function () {
  'use strict';
  if (typeof THREE === 'undefined' || typeof CAMC === 'undefined' || typeof updateCamera !== 'function') return;
  const T = THREE, CI = window.CINE = { on: true, cam: 'pro', push: 0, title: 0 }, calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches, c01 = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, x) => { const t = c01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  try { if (localStorage.getItem('cpbl_batcam') === 'classic') CI.cam = 'classic'; } catch (e) { }
  const PRO = { real: { p: [0, 3.15, 8.5], l: [0, 1.36, -10], f: 35.8 }, cute: { p: [0, 3.55, 9.0], l: [0, 1.36, -10], f: 38.5 } };
  const look = () => window.PLAYERLOOK && PLAYERLOOK.get() === 'real' ? 'real' : 'cute';
  const _scb = setCamBat; setCamBat = function (snap) {
    const r = _scb.apply(this, arguments); if (CI.cam !== 'pro' || (typeof VX !== 'undefined' && VX.on)) return r;
    const k = PRO[look()], asp = camera.aspect || 1.78; CAMC.tpos.set(...k.p); CAMC.tlook.set(...k.l); CAMC.tfov = (look() === 'real' && typeof MOB !== 'undefined' && MOB ? 34 : k.f) * (VP.fk || 1); if (asp < 1.2) { CAMC.tpos.z += 1.2; CAMC.tpos.y += .4; } CAMC.k = 4; if (snap) camSnap(); return r;
  };
  CI.set = v => { CI.cam = v === 'classic' ? 'classic' : 'pro'; try { localStorage.setItem('cpbl_batcam', CI.cam); } catch (e) { } if (CAMC.mode === 'bat') setCamBat(); };

  /* ── 主畫面運鏡：夜間球場，六個鏡頭輪播 ── */
  const SH = [
    { a: [9, 1.5, 3.5], b: [6.2, 1.7, 1.2], la: [0, 2.0, -15], lb: [0, 2.1, -15], f: 30, d: 11, dof: 1 },
    { a: [-20, 8, 15], b: [-12, 11, 20], la: [8, 8, -60], lb: [0, 9, -70], f: 48, d: 12 },
    { a: [2.6, 1.55, -9.6], b: [1.3, 1.75, -10.2], la: [0, 2.05, -15], lb: [0, 2.15, -15], f: 30, d: 9, dof: 1 },
    { a: [0, 24, -112], b: [0, 15, -96], la: [0, 2, -12], lb: [0, 4, 0], f: 50, d: 12 },
    { a: [-3.6, 1.1, -19.5], b: [-1.5, 2.9, -21.5], la: [0, 1.9, -6], lb: [0, 1.7, 0], f: 40, d: 11, dof: 1 }
  ];
  let st = 0, si = 0, fade = null; const V = (o, a, b, u) => o.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
  function titleCam(dt) {
    const s = SH[si]; st += dt; const u = c01(st / s.d), e = u * u * (3 - 2 * u) * .35 + u * .65; V(CAMC.pos, s.a, s.b, e); V(CAMC.look, s.la, s.lb, e); CAMC.tpos.copy(CAMC.pos); CAMC.tlook.copy(CAMC.look); CAMC.fov = CAMC.tfov = s.f * (VP.fk || 1);
    const asp = camera.aspect || 1.78; camera.position.copy(CAMC.pos); camera.fov = CAMC.fov; camera.lookAt(CAMC.look); const wide = asp > 1.15; { const H = 1000, W = Math.round(H * asp); camera.setViewOffset(W, H, wide ? Math.round(-W * .17) : 0, wide ? 0 : 150, W, H); } CI.off = 1; camera.updateProjectionMatrix();      // 主角放在畫面右側（直式放上方），左側留給選單
    if (typeof POST !== 'undefined' && POST.lens) { if (s.dof) POST.lens({ focus: CAMC.pos.distanceTo(CAMC.look), range: 5, max: 15, near: .5, k: 1, ca: .004 }); else POST.lens(null); }
    if (!fade) { fade = document.createElement('div'); fade.style.cssText = 'position:absolute;inset:0;background:#04070f;pointer-events:none;opacity:0;z-index:0'; const t = document.getElementById('title'); if (t) t.insertBefore(fade, t.firstChild); }
    fade.style.opacity = Math.max(1 - st / .7, 1 - (s.d - st) / .5, 0).toFixed(3); if (st >= s.d) { st = 0; si = (si + 1) % SH.length; }
  }
  /* 主畫面固定為夜間比賽氣氛 */
  const BG = new T.Color(0x060a16); let pitchT = 2.5, bdT = 0;
  function titleScene(dt) {      // 夜空、霧色、球員模型與投手動作
    try { updateNight(dt); } catch (e) { } scene.background = BG; scene.fog.color.setHex(0x0a1122); scene.fog.near = 220; scene.fog.far = 640; try { if ((bdT -= dt) < 0) { bdT = 1; koDrawBoard(); } } catch (e) { }
    const P = typeof E !== 'undefined' && E && E.F && E.F.P; if (P && P.rig && (pitchT -= dt) < 0) { pitchT = 6.5; try { rigPlay(P.rig, 'pitch', 1.25, { hand: 1 }); } catch (e) { } }
  }
  let nightSet = false; function titleMood() { const g = G, m = g.mode === 'title' || g.mode === 'menu'; if (m && !g.night) { g.night = true; g.wxOn = false; nightSet = true; try { applyLighting(); } catch (e) { } } }

  /* ── 景深與手持感 ── */
  const _p = new T.Vector3(), _q = new T.Vector3(); let tm = 0, rel = 0, lastMode = '', hit = 0;
  /* 全壘打飛行鏡頭：拉到球的斜上方往下看，球後面看得到外野與看台（原本仰角過大，整段只拍到天空） */
  if (typeof camHRFly === 'function') { const o = camHRFly; camHRFly = function (dt, f) { o(dt, f); if (!CI.on || CI.cam === 'classic') return; const C = CAMC, r = Math.hypot(f.x, f.z) || 1, wr = wallRadius(Math.atan2(f.x, -f.z) * 57.2958), by = c01((r - wr + 8) / 22), k = c01((C.hf || 0) / .9) * (1 - by);
    C.tpos.y += (Math.max(C.tpos.y, f.y * .9 + 9) - C.tpos.y) * k; C.tpos.x -= f.x / r * 7 * k; C.tpos.z -= f.z / r * 7 * k; C.tlook.y += (Math.max(1, f.y - 3.2) - C.tlook.y) * k; C.tfov += (44 * (VP.fk || 1) - C.tfov) * k * .8; }; }
  /* 低機位打擊視角：主審／捕手就在鏡頭前，原本的網點淡化會在畫面上留下大片雜點 → 擋到鏡頭的人直接不畫，換鏡頭時恢復 */
  if (typeof updateGhostRigs === 'function') { const o = updateGhostRigs; updateGhostRigs = function () { o.apply(this, arguments); try { for (const r of [E.ump, E.F && E.F.C && E.F.C.rig]) { if (!r || !r.root) continue; const p = r.root.position, h = CI.on && CI.cam === 'pro' && !window.__ff && ghostWanted(r) && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < CI.near; if (h) { r.root.visible = false; r._ciH = 1; } else if (r._ciH) { r.root.visible = true; r._ciH = 0; } } } catch (e) { } }; CI.near = 9; }
  const _uc = updateCamera; updateCamera = function (dt, focus) {
    if (CI.off) { camera.clearViewOffset(); CI.off = 0; } const r = _uc.apply(this, arguments); if (window.__ff || !CI.on) return r;
    try {
      tm += dt; const g = G, mode = CAMC.mode; if (mode === 'title') { titleMood(); titleCam(dt); titleScene(dt); lastMode = mode; return r; } if (lastMode === 'title') { st = 0; if (fade) fade.style.opacity = 0; } const cut = lastMode !== mode; lastMode = mode;
      if (mode === 'bat') {
        const fl = g.phase === 'flight' && PT && !PT.done, wu = g.phase === 'windup'; CI.push += ((fl ? 1 : wu ? .45 : 0) - CI.push) * Math.min(1, dt * (fl ? 5 : 1.6));      // 抬腿時慢慢推近、出手後再緊一點：專注感
        if (!calm) { camera.fov *= 1 - .030 * CI.push; const a = .011 * (1 - .7 * CI.push); camera.position.x += Math.sin(tm * .83) * a + Math.sin(tm * 1.91) * a * .5; camera.position.y += Math.sin(tm * 1.13 + 1) * a * .8; camera.lookAt(CAMC.look); camera.updateProjectionMatrix(); }
      } else CI.push = 0;
      if (typeof POST !== 'undefined' && POST.lens) {
        if (mode === 'bat') POST.lens({ focus: 24, range: 110, max: 3.6, near: 0, k: .6 });
        else { const d = CAMC.pos.distanceTo(CAMC.look), tight = Math.tan(camera.fov * Math.PI / 360) * d; if (tight < 5.5 && d < 34) POST.lens({ focus: d, range: 2.5 + d * .30, max: 15, near: .45, k: 1, ca: .003, snap: cut }); else if (mode === 'venue') POST.lens({ focus: 70, range: 60, max: 7, near: 0, k: .6 }); else POST.lens(null); }
      }
    } catch (e) { if (!CI.err) { CI.err = e; console.warn('[cine]', e); } } return r;
  };
  /* 主畫面在 14 檔 boot() 就先擺好球員，那時外觀引擎還沒載入 → 這裡用完整外觀重擺一次，順便每次開啟換不同的兩隊 */
  setTimeout(() => { try { if (G.mode !== 'title') return; const n = Math.min(6, TEAMS.length), a = (Date.now() / 1000 | 0) % n, b = (a + 1 + ((Date.now() / 7000 | 0) % (n - 1))) % n; G.teams = [buildTeam(TEAMS[a]), buildTeam(TEAMS[b])]; rebuildField(); resetFormation(true); } catch (e) { console.warn('[title rigs]', e); } }, 0);
  /* 寫實版：擊球特效改成克制的版本（小火花＋木屑），不再有漫畫式星芒與圓環 */
  const isReal = () => look() === 'real'; if (typeof spawnBurst === 'function') { const f = spawnBurst; spawnBurst = function (x, y, z, s, c) { return f.call(this, x, y, z, isReal() ? (s || 1) * .34 : s, c); }; } if (typeof spawnRing === 'function') { const f = spawnRing; spawnRing = function (x, y, z, s, c) { if (isReal()) return; return f.apply(this, arguments); }; } if (typeof hitImpactFx === 'function') { const f = hitImpactFx; hitImpactFx = function (res, x, y, hard, F, sweet) { if (isReal()) return f.call(this, res, x, y, hard * .25, F * .35, false); return f.apply(this, arguments); }; }
  /* 設定面板：打擊視角 */
  const seg = document.getElementById('camSeg'); function sync() { if (seg) [...seg.children].forEach(b => b.classList.toggle('on', b.dataset.c === CI.cam)); } if (seg) seg.addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) { CI.set(b.dataset.c); sync(); b.blur(); } }); sync();
})();
