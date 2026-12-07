'use strict';
/* v1.5.9 手機／平板整理：上方球員資訊卡預設只顯示精簡兩行（跟電腦版一樣乾淨），點一下卡片展開心情等詳細資訊、再點收起。純 UI。 */
(function () {
  try {
    document.addEventListener('click', function (e) {
      const k = e.target && e.target.closest && e.target.closest('#koInfo'); if (!k || !document.body.classList.contains('mob')) return;
      k.classList.toggle('xp');
    }, true);
  } catch (err) { console.warn('[mobile-clean]', err); }
  /* v1.5.11 ABS 挑戰小視窗：貼在「被判定的角色」旁邊（進攻方＝打者、防守方＝投手），不再固定在畫面上方中央。
     每 80ms 把角色頭頂投影到畫面座標；放不下時夾在畫面內。關掉：網址加 ?abspos=0 */
  try {
    if (/[?&]abspos=0/.test(location.search)) return;
    let on = false;
    setInterval(function () {
      const p = document.getElementById('absPanel'); if (!p) return;
      if (p.classList.contains('hide') || typeof w2s !== 'function' || typeof camera === 'undefined' || typeof ov === 'undefined') { if (on) { on = false; ['left', 'top', 'right', 'bottom', 'transform'].forEach(k => p.style.removeProperty(k)); } return; }
      let team = (typeof EV !== 'undefined' && EV.abs && EV.abs.team != null) ? EV.abs.team : (G.absPend && G.absPend.team != null ? G.absPend.team : (G.protPend && G.protPend.team != null ? G.protPend.team : null));
      if (team == null) return;
      const rig = team === G.half ? (E.bat && E.bat.rig) : (E.F && E.F.P && E.F.P.rig); if (!rig || !rig.head) return;
      const hp = new THREE.Vector3(); rig.head.getWorldPosition(hp);
      const a = w2s(hp.x, hp.y, hp.z), r = ov.getBoundingClientRect ? ov.getBoundingClientRect() : { left: 0, top: 0, width: ov.width, height: ov.height };
      const k = r.width / ov.width, W = innerWidth, H = innerHeight, pw = p.offsetWidth || 160, ph = p.offsetHeight || 40;
      let x = r.left + a.x * k, y = r.top + a.y * k - ph * .5 - 6;
      const left = team === G.half ? x - pw - 34 : x + 34;      // 打者在畫面右側 → 視窗放左邊；投手 → 放右邊
      const L = Math.max(6, Math.min(W - pw - 6, left)), T = Math.max(6, Math.min(H - ph - 6, y));
      on = true; const set = (n, v) => p.style.setProperty(n, v, 'important');
      set('left', L + 'px'); set('top', T + 'px'); set('right', 'auto'); set('bottom', 'auto'); set('transform', 'none');
    }, 80);
  } catch (err) { console.warn('[abs-pos]', err); }
})();
