/* 53-batting.js ｜ v2.0.0 打擊深度：讀球（猜直球／變化球／慢球，猜中擊球更紮實、猜錯較難打好）、揮棒分析卡（初速／仰角／方向／時機／棒上擊球點）、本打席進壘點紀錄。
   只在單機、玩家打擊時作用；區網對戰與自動模擬不啟用，電腦的判定完全不變。關閉讀球：READ.on=false */
(function () {
  'use strict';
  if (typeof resolveSwing !== 'function' || typeof drawOverlay !== 'function') return;
  const RD = window.READ = { on: true, pick: '', hit: 0, log: [], bat: null }, $id = i => document.getElementById(i), hud = $id('hud'); if (!hud) return;
  const solo = () => G.mode === 'play' && !window.__ff && !(typeof vsOn === 'function' && vsOn()), mine = () => solo() && mineBats() && MYH() >= 0;
  const SLOW = { CU: 1, SC: 1, KC: 1, PC: 1, CH: 1, CC: 1, PB: 1, FK: 1, FS: 1, KN: 1, SV: 1, SR: 1, LS: 1 }, FAST = { ST: 1, TS: 1, CT: 1, SK: 1, SH: 1 }, kind = id => FAST[id] ? 'f' : SLOW[id] ? 's' : 'b';
  const NAME = { f: '直球系', b: '滑球系', s: '慢速／下墜' };

  /* ── 讀球列 ── */
  const bar = document.createElement('div'); bar.id = 'rdBar'; bar.className = 'off'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', '讀球'); bar.innerHTML = '<span>讀球</span><button type="button" data-g="">隨球應變</button><button type="button" data-g="f">直球系</button><button type="button" data-g="b">滑球系</button><button type="button" data-g="s">慢速／下墜</button>'; hud.appendChild(bar);
  const sync = () => [...bar.querySelectorAll('button')].forEach(b => b.classList.toggle('on', b.dataset.g === RD.pick)); const pick = g => { RD.pick = g; sync(); }; sync();
  bar.addEventListener('pointerdown', e => e.stopPropagation()); bar.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) { pick(b.dataset.g); b.blur(); } });
  document.addEventListener('keydown', e => { if (!RD.on || e.repeat || !/^[1-4]$/.test(e.key) || !mine() || (G.phase !== 'pre' && G.phase !== 'windup') || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return; pick(['', 'f', 'b', 's'][+e.key - 1]); });
  const _rs = resolveSwing; resolveSwing = function (pt, sw, b) {
    if (!RD.on || !RD.pick || !sw || !sw.human || sw.bunt || G.easy || !mine()) return _rs.apply(this, arguments);
    const ok = kind(pt.id) === RD.pick, c = b.con, e = b.eye, p = b.pow; RD.hit = ok ? 1 : -1; b.con = Math.max(20, Math.min(105, c + (ok ? 13 : -9))); b.eye = Math.max(20, Math.min(105, e + (ok ? 12 : -8))); b.pow = Math.min(105, p + (ok ? 4 : 0));
    try { return _rs.apply(this, arguments); } finally { b.con = c; b.eye = e; b.pow = p; }
  };

  /* ── 揮棒分析卡 ── */
  const card = document.createElement('div'); card.id = 'swCard'; card.className = 'off'; card.setAttribute('aria-live', 'polite'); hud.appendChild(card); let hideT = 0, resT = '';
  function batDraw(cv, bp, v, col) {
    const d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth || 200, H = cv.clientHeight || 42; cv.width = W * d; cv.height = H * d; const g = cv.getContext('2d'); g.scale(d, d); const m = H / 2, x = u => 8 + u * (W - 16), R = u => u < .03 ? 5 : u < .34 ? 2.6 + .8 * u : 2.9 + 6.2 * Math.pow(Math.min(1, (u - .34) / .42), .85);
    g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60; g.lineTo(x(u), m - R(u)); } g.arc(x(1) - 1, m, R(1), -Math.PI / 2, Math.PI / 2); for (let i = 60; i >= 0; i--) { const u = i / 60; g.lineTo(x(u), m + R(u)); } g.closePath(); const q = g.createLinearGradient(0, m - 10, 0, m + 10); q.addColorStop(0, '#f6d6a0'); q.addColorStop(.45, '#d39a55'); q.addColorStop(1, '#7c4e22'); g.fillStyle = q; g.fill(); g.fillStyle = 'rgba(20,22,30,.85)'; g.fillRect(x(.04), m - 3.2, x(.30) - x(.04), 6.4);
    g.fillStyle = 'rgba(90,255,160,.38)'; g.fillRect(x(.68), m - 10, x(.87) - x(.68), 20); const u = Math.max(.14, Math.min(.99, .775 - bp * .24)), y = m - Math.max(-1, Math.min(1, v)) * 9; g.shadowColor = col; g.shadowBlur = 10; g.beginPath(); g.arc(x(u), y, 6.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.shadowBlur = 0; g.lineWidth = 2.5; g.strokeStyle = col; g.stroke();
  }
  function show(title, sub, col, cells, tm, bat) {
    const rd = RD.hit ? `<small style="color:${RD.hit > 0 ? '#5df0a4' : '#ff9a8e'}">${RD.hit > 0 ? '讀球猜中' : '讀球猜錯'}</small>` : `<small>${sub}</small>`;
    card.innerHTML = `<h4><span style="color:${col}">${title}</span>${rd}</h4>` + (cells ? `<div class="g">${cells.map(c => `<div>${c[0]}<b>${c[1]}<i>${c[2]}</i></b></div>`).join('')}</div>` : '') + (tm === null ? '' : `<div class="tl"><u style="left:${(50 + Math.max(-1, Math.min(1, tm)) * 47).toFixed(1)}%"></u></div><div class="tx"><span>早</span><span>時機</span><span>晚</span></div>`) + (bat ? '<canvas></canvas>' : '');
    card.classList.remove('off'); { const e = $id('hitInfo'); if (e) e.classList.add('hide'); } if (bat) batDraw(card.querySelector('canvas'), bat[0], bat[1], col); clearTimeout(hideT); hideT = setTimeout(() => card.classList.add('off'), 3800);
  }
  const _hs = handleSwing; handleSwing = function (pt) {
    RD.hit = 0; let res = null; const me = mine(), r0 = resolveSwing; if (me) resolveSwing = function () { return (res = r0.apply(this, arguments)); };
    try { return _hs.apply(this, arguments); } finally {
      if (me) { resolveSwing = r0; try { if (res && !(pt.sw && pt.sw.bunt)) { const tm = res.kind === 'whiff' ? (res.Wd ? res.dtE / (res.Wd * 1.7) : null) : (res.sR || 0) * .8;
        if (res.kind === 'whiff') show('揮空', PITCHES[pt.id] ? PITCHES[pt.id].jp : '', '#ff8d80', null, tm, null);
        else { const q = res.Q, t = q > .85 ? '完美擊球' : q > .65 ? '紮實' : q > .4 ? '普通' : q > .2 ? '偏軟' : '擦到'; const th = res.th || 0; show(t, PITCHES[pt.id] ? PITCHES[pt.id].jp : '', q > .85 ? '#5df0a4' : q > .65 ? '#ffe27a' : q > .4 ? '#ffc07a' : '#ff9a8e', [['初速', Math.round(res.ev * FIELD_KB * 3.6), 'km/h'], ['仰角', Math.round(res.ang), '°'], ['方向', Math.abs(th) < 6 ? '中' : (th < 0 ? '左' : '右') + Math.round(Math.abs(th)), Math.abs(th) < 6 ? '' : '°']], tm, [res.bp || 0, res.v || 0]); document.body.classList.add('swc'); } } } catch (e) { console.warn('[swing card]', e); } }
    }
  };
  const _hi = showHitInfo; showHitInfo = function () { const r = _hi.apply(this, arguments); if (mine() && !card.classList.contains('off')) { const e = $id('hitInfo'); if (e) e.classList.add('hide'); } return r; };      // 自己打擊時用新的分析卡，不重複顯示

  /* ── 本打席進壘點 ── */
  const _rp = releasePitch; releasePitch = function (pt) { const r = _rp.apply(this, arguments); if (solo() && PT === pt) { const b = curBatter(); if (RD.bat !== b) { RD.bat = b; RD.log = []; } RD.log.push(pt); if (RD.log.length > 9) RD.log.shift(); G.lastKmh = pt.kmh; } return r; };
  const _do = drawOverlay; drawOverlay = function () {
    _do.apply(this, arguments); if (!solo() || CAMC.mode !== 'bat' || G.phase !== 'pre' || MYH() < 0 || RD.bat !== curBatter()) return; const c = octx, k = ov.width / VW(); c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    RD.log.forEach((p, i) => { if (!(p.done || p !== PT) || !isFinite(p.fx + p.fy)) return; const a = w2s(p.fx, p.fy, 0), r = (MOB ? 6.5 : 8) * k, last = i === RD.log.length - 1; c.globalAlpha = last ? .92 : .58; c.beginPath(); c.arc(a.x, a.y, r, 0, TAU); c.fillStyle = PITCHES[p.id] ? PITCHES[p.id].col : '#fff'; c.fill(); c.lineWidth = 1.4 * k; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke(); c.fillStyle = '#0b1426'; c.font = `800 ${(MOB ? 8 : 10) * k}px -apple-system,"Noto Sans TC",sans-serif`; c.fillText(i + 1, a.x, a.y + .5 * k); }); c.restore();
  };
  let n = 0; const _uc = updateCamera; updateCamera = function () { const r = _uc.apply(this, arguments); if (++n % 12 === 0) { const on = RD.on && !G.easy && mine() && !G.callBunt && (G.phase === 'pre' || G.phase === 'windup') && CAMC.mode === 'bat' && !G.intWalk && !G.over; if (bar.classList.contains('off') === on) bar.classList.toggle('off', !on); } return r; };
})();

/* ── 玻璃介面：透明度滑桿、主選單游標光澤、真折射（支援的瀏覽器） ── */
(function () {
  'use strict'; const R = document.documentElement; let v = 50; try { const s = localStorage.getItem('cpbl_glass'); if (s !== null && isFinite(+s)) v = Math.max(0, Math.min(100, +s)); } catch (e) { }
  const set = x => { v = x; R.style.setProperty('--gt', (.08 + x / 100 * .86).toFixed(3)); R.style.setProperty('--g-blur', (10 + x / 100 * 18).toFixed(1) + 'px'); }; set(v);
  const i = document.getElementById('glassVol'), n = document.getElementById('glassNum'); if (i) { i.value = v; if (n) n.textContent = v; i.addEventListener('input', () => { set(+i.value); if (n) n.textContent = i.value; try { localStorage.setItem('cpbl_glass', i.value); } catch (e) { } }); }
  const title = document.getElementById('title'); if (!title) return;
  title.addEventListener('pointermove', e => { for (const b of title.querySelectorAll('.tmb')) { const r = b.getBoundingClientRect(); b.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px'); b.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px'); } }, { passive: true });
  /* 真折射：Chromium 支援把 SVG 位移濾鏡放進 backdrop-filter。依按鈕實際尺寸畫一張「凸透鏡邊緣」位移圖，邊緣的背景會像厚玻璃一樣彎曲；其他瀏覽器維持一般毛玻璃 */
  const ok = /Chrome\//.test(navigator.userAgent) && !/Mobile|Android/.test(navigator.userAgent) && window.CSS && CSS.supports('backdrop-filter', 'url(#a)'); if (!ok) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('style', 'position:absolute;width:0;height:0'); svg.setAttribute('aria-hidden', 'true'); document.body.appendChild(svg); const done = new Map(); let id = 0;
  function lens(el, blur, pow) {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (w < 20 || h < 20) return; const k = w + 'x' + h; if (el._lz === k) return; el._lz = k; let f = done.get(k + blur);
    if (!f) { f = 'lz' + (++id); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), r = Math.min(h / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || h / 2), bz = Math.min(22, h * .36);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const px = x + .5 - w / 2, py = y + .5 - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r), ox = Math.max(qx, 0), oy = Math.max(qy, 0), L = Math.hypot(ox, oy), sd = Math.min(Math.max(qx, qy), 0) + L - r; let nx = 0, ny = 0; if (L > 0) { nx = ox / L * Math.sign(px); ny = oy / L * Math.sign(py); } else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py); const e = Math.max(0, 1 + sd / bz), a = e * e * e, o = (y * w + x) * 4; im.data[o] = 128 - nx * a * 127; im.data[o + 1] = 128 - ny * a * 127; im.data[o + 2] = 128; im.data[o + 3] = 255; }
      g.putImageData(im, 0, 0); svg.insertAdjacentHTML('beforeend', `<filter id="${f}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/><feDisplacementMap in="b" in2="m" scale="${pow}" xChannelSelector="R" yChannelSelector="G"/></filter>`); done.set(k + blur, f); }
    el.style.setProperty('backdrop-filter', `url(#${f}) saturate(1.7) brightness(1.08)`, 'important');
  }
  const run = () => { if (title.classList.contains('hide')) return; for (const b of title.querySelectorAll('.tmb:not(#tmNormal)')) lens(b, 3.2, 62); }; setTimeout(run, 1200); addEventListener('resize', () => setTimeout(run, 300));
})();
