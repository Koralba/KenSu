/* 57-action-ui.js ｜ v2.2.0 操作鍵圖示、ABS 提示與擊球小卡的位置（樣式在 css/41-action-ui.css） */
(function () {
  'use strict';
  const $i = id => document.getElementById(id), R = document.documentElement; if (!$i('hud') || typeof updateCamera !== 'function') return;
  /* ── 圖示：單色線面，和深色按鍵一致 ── */
  const G1 = '<defs><linearGradient id="auW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfd9ea"/></linearGradient></defs>';
  const seam = '<path d="M-6.300-6.800Q-2.300 0-6.300 6.800M6.300-6.800Q2.300 0 6.300 6.800" fill="none" stroke="#d2343a" stroke-width="1.5" stroke-linecap="round"/>';
  const ICON = {
    swing: `<svg viewBox="0 0 48 48">${G1}<g transform="rotate(-45 24 24)"><path d="M1.500 21.200h3v5.600h-3zM5 22.700l13-.7c5-1.900 9-2.700 14-2.700h8.200a4.700 4.700 0 0 1 0 9.400H32c-5 0-9-.8-14-2.700l-13-.7z" fill="url(#auW)"/><path d="M8 22.600v2.900M11 22.500v3.100M14 22.300v3.400" stroke="#5a6478" stroke-width="1.100"/></g><g transform="translate(13 13)"><circle r="7.200" fill="url(#auW)"/><g transform="scale(.72)">${seam}</g></g><path d="M30 41q6-1.500 9.500-5M33.500 45q5.500-1.500 9-5.500" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linecap="round" opacity=".9"/></svg>`,
    pitch: `<svg viewBox="0 0 48 48">${G1}<path d="M3 30.500q8-.5 13-3.500M6 38q8-.5 13.500-5M4 22.500q5 0 9-1.500" fill="none" stroke="var(--ac)" stroke-width="2.400" stroke-linecap="round" opacity=".9"/><g transform="translate(29 21) rotate(-22)"><circle r="14" fill="url(#auW)"/><g transform="scale(1.5)">${seam}</g></g></svg>`,
    stop: `<svg viewBox="0 0 48 48">${G1}<circle cx="24" cy="24" r="17" fill="none" stroke="var(--ac)" stroke-width="2.600"/><circle cx="24" cy="24" r="9.500" fill="none" stroke="#fff" stroke-width="2.200" opacity=".8"/><circle cx="24" cy="24" r="4" fill="#fff"/><path d="M24 2.500v7M24 38.500v7M2.500 24h7M38.500 24h7" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/></svg>`,
    great: `<svg viewBox="0 0 48 48">${G1}<path d="M10 30C7 21 9.500 10 15.500 9.200l2.200 8.100L19.200 6c3-1.500 5.300 0 5.300 2.300l.8 8.200 3-9c3-.8 4.500.7 3.800 3L30.600 19.500 35 13.500c2.300 0 3 2.300 2.300 3.800L33.600 27.800C32.800 36 27.600 40.600 20.800 40.600c-6 0-9.300-4.600-10.800-10.600z" fill="url(#auW)"/><circle cx="22.500" cy="30" r="5.200" fill="var(--ac)"/></svg>`
  };
  const put = k => { const b = $i('btnAct'), a = b && b.querySelector('.ai'); if (a && ICON[k]) a.innerHTML = ICON[k]; };
  if (typeof setActBtn === 'function') { const o = setActBtn; setActBtn = function (k) { const r = o.apply(this, arguments); put(k); return r; }; put(($i('btnAct') || { dataset: {} }).dataset.k || 'swing'); }

  /* ── ABS 提示：精簡文字 ── */
  const p = $i('absPanel'), go = $i('absGo'), rem = $i('absRem');
  if (typeof absPanelOn === 'function') { const o = absPanelOn; absPanelOn = function () { const r = o.apply(this, arguments); try { slim(); setTimeout(slim, 0); place(); } catch (e) { } return r; }; }
  function slim() {
    if (typeof MOB !== 'undefined' && (MOB || IS_TOUCH)) go.textContent = go.textContent.replace(/\s*\[[A-Z]\]$/, '');
    rem.textContent = rem.textContent.replace('・可改判', '').replace('維持原判・可向主審抗議', '維持原判');
    p.classList.toggle('abs-timed', !!(typeof EV !== 'undefined' && EV.abs));
  }
  /* ── 位置：好球帶底部空白處；擊球小卡貼在壘包圖下方 ── */
  function place() {
    const W = innerWidth, H = innerHeight;
    if (!p.classList.contains('hide')) {
      let x = W / 2, y = H * .70;
      if (CAMC.mode === 'bat' && typeof w2s === 'function') { const a = w2s(0, ZC - ZH, 0), k = ov.width / VW(); if (isFinite(a.x + a.y)) { x = a.x / k; y = a.y / k + 12; } }
      const h = p.offsetHeight || 38, w = p.offsetWidth || 200; y = Math.max(H * .3, Math.min(H - h - 10, y)); x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, x));
      R.style.setProperty('--abx', Math.round(x) + 'px'); R.style.setProperty('--aby', Math.round(y) + 'px');
    }
    const d = $i('koDia'); if (d) { const r = d.getBoundingClientRect(); if (r.width > 10) { R.style.setProperty('--scx', Math.round(Math.max(6, r.left)) + 'px'); R.style.setProperty('--scy', Math.round(r.bottom + 8) + 'px'); } }
  }
  let n = 0; const uc = updateCamera; updateCamera = function () { const r = uc.apply(this, arguments); if (++n % 10 === 0 && G.mode === 'play' && !window.__ff) try { place(); } catch (e) { } return r; };
  addEventListener('resize', () => setTimeout(place, 120));
})();
