/* ===== 13zzd-video-style.js ｜ v1.6.40 「66.mp4 影片風格」：打擊視角／新 HUD／按鍵／打擊追蹤面板／跑壘按鍵／暴投追球鏡頭 =====
   參考影片（66.mp4）的玩法重點：
     ‧鏡頭：本壘後方偏高、廣角，打者在畫面左側，整個內野＋野手一眼看完；好球帶畫橘色框
     ‧HUD：左上計分條（隊伍／比分／局數／BSO／壘包）＋小雷達；上方橫幅＝情境提示；右上「鏡頭 V／暫停 Esc」；
           左下投打球員卡；右下按鍵說明；擊球後左側「球路追蹤」面板（偏離中心、球速、Timing ms、初速、角度）
     ‧按鍵：S 打擊（揮棒）、W 強打、F 擺棒短打、方向鍵移動瞄準；跑壘時 Q 推進、E 回壘、S 留壘、A 滑壘、M 喊話
     ‧事件橫幅：WILD PITCH／OUT／STRIKE… 大字提示；不死三振（見 11-game-flow.js dropped3Ok）後打者衝一壘、捕手追球傳殺
   只在電腦版（非 MOB）啟用；localStorage cpbl2027.vx=0 可整個關閉（回原本介面），畫面右上「版面」不另設。 */
(function () {
  'use strict';
  if (typeof G === 'undefined' || typeof $ !== 'function') return;
  const VX = { on: true, cam: 0, act: false, trk: null, trkT: 0, evT: 0, keysKey: '' };
  window.VX = VX;
  try { VX.on = localStorage.getItem('cpbl2027.vx') === '1'; } catch (e) { VX.on = false; }      // v1.6.54：預設改回原本的（手機）版面；localStorage cpbl2027.vx=1 可啟用影片風格介面
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const hud = $('hud'); if (!hud) return;
  const root = document.createElement('div'); root.id = 'vx';
  root.innerHTML =
    '<div id="vxScore"></div>' +
    '<div id="vxRadar"><canvas width="240" height="190"></canvas></div><div id="vxCamLb"></div>' +
    '<div id="vxCards"></div>' +
    '<div id="vxBanner" class="hide"><b class="tg"></b><span class="tx"></span></div>' +
    '<div id="vxTop"><button type="button" data-a="cam">鏡頭<kbd>V</kbd></button><button type="button" data-a="pause">暫停<kbd>Esc</kbd></button></div>' +
    '<div id="vxTrack" class="hide"></div>' +
    '<div id="vxKeys"></div>' +
    '<div id="vxRun" class="hide"></div>' +
    '<div id="vxEvt" class="hide"><div class="en"></div><div class="zh"></div></div>';
  hud.appendChild(root);
  const el = id => document.getElementById(id);

  /* ---------- 啟用判斷 ---------- */
  function active() { return VX.on && G.mode === 'play'; }
  function syncBody() { document.body.classList.toggle('vxm', !!MOB); document.body.classList.toggle('vx', VX.on && (G.mode === 'play')); }

  /* ---------- 計分條 ---------- */
  function dots(n, max, cls) { let h = ''; for (let i = 0; i < max; i++) h += '<i class="' + cls + (i < n ? ' on' : '') + '"></i>'; return h; }
  function baseSvg() {
    const on = [0, 1, 2].map(i => { try { return !!(G.on && G.on[i]) || E.runners.some(r => r.state === 'on' && r.from === i + 1); } catch (e) { return !!(G.on && G.on[i]); } });
    const sq = (x, y, f) => '<rect x="' + x + '" y="' + y + '" width="9" height="9" transform="rotate(45 ' + (x + 4.5) + ' ' + (y + 4.5) + ')" class="' + (f ? 'on' : '') + '"/>';
    return '<svg viewBox="0 0 40 34" class="bs">' + sq(15.5, 2, on[1]) + sq(27, 13, on[0]) + sq(4, 13, on[2]) + '</svg>';
  }
  function updScore() {
    const box = el('vxScore'); if (!box || !G.teams) return;
    let h = '<div class="tms">';
    for (let s = 0; s < 2; s++) {
      const tm = G.teams[s]; if (!tm) continue;
      h += '<div class="tr' + (G.half === s ? ' at' : '') + '"><i class="lg" style="background:' + (tm.c1 || '#888') + ';border-color:' + (tm.c2 || '#fff') + '"></i><span class="nm">' + tm.name + (MYH() === s ? '<em>我方</em>' : '') + '</span><b class="sc">' + (G.score ? G.score[s] : 0) + '</b></div>';
    }
    h += '</div><div class="inn"><b>' + G.inning + '</b><span>' + (G.half === 0 ? '▲' : '▼') + '</span></div>';
    h += '<div class="cnt"><div><u>B</u>' + dots(G.balls || 0, 3, 'b') + '</div><div><u>S</u>' + dots(G.strikes || 0, 2, 's') + '</div><div><u>O</u>' + dots(G.outs || 0, 2, 'o') + '</div></div>' + baseSvg();
    if (box._h !== h) { box.innerHTML = h; box._h = h; }
  }

  /* ---------- 小雷達（野手／跑者／球的位置）---------- */
  function updRadar() {
    const cv = el('vxRadar') && el('vxRadar').querySelector('canvas'); if (!cv) return; const c = cv.getContext('2d'), W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const sc = 1.15, cx = W / 2, hy = H - 14, X = x => cx + x * sc, Z = z => hy + z * sc;      // z 往場內是負值：本壘在下方
    c.save(); c.beginPath(); c.moveTo(X(0), Z(4)); c.lineTo(X(-92), Z(-92)); c.arc(X(0), Z(0), 130 * sc, -Math.PI * .75, -Math.PI * .25); c.closePath();
    c.fillStyle = 'rgba(40,120,60,.55)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.stroke(); c.restore();
    try {
      const b = [0, 1, 2, 3].map(i => baseSpot(i)); c.beginPath(); c.moveTo(X(b[0].x), Z(b[0].z)); for (let i = 1; i < 4; i++) c.lineTo(X(b[i].x), Z(b[i].z)); c.closePath();
      c.fillStyle = 'rgba(190,140,80,.65)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.stroke();
      for (let i = 0; i < 4; i++) { c.fillStyle = '#fff'; c.fillRect(X(b[i].x) - 3, Z(b[i].z) - 3, 6, 6); }
      const fielding = G.half === 0 ? 1 : 0, myDef = G.human >= 0 && G.human === fielding;
      for (const f of Object.values(E.F)) { if (!f) continue; c.beginPath(); c.arc(X(f.x), Z(f.z), 4.2, 0, 7); c.fillStyle = '#4aa8ff'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); }
      for (const r of E.runners) { if (!r.rig) continue; const p = r.rig.root.position; c.beginPath(); c.arc(X(p.x), Z(p.z), 4.4, 0, 7); c.fillStyle = '#ff5a3a'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); }
      if (E.bat && E.bat.rig) { const p = E.bat.rig.root.position; c.beginPath(); c.arc(X(p.x), Z(p.z), 3.6, 0, 7); c.fillStyle = '#ffb02e'; c.fill(); }
      if (ballMesh && ballMesh.visible) { const p = ballMesh.position; c.beginPath(); c.arc(X(p.x), Z(p.z), 3, 0, 7); c.fillStyle = '#fff27a'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke(); }
    } catch (e) { }
  }

  /* ---------- 左下球員卡（投手／打者）---------- */
  function avatar(col, cap) { return '<svg viewBox="0 0 40 40" class="av"><rect width="40" height="40" fill="' + col + '"/><circle cx="20" cy="22" r="10" fill="#f1c9a0"/><path d="M9.5 20 Q20 4 30.5 20 Z" fill="' + (cap || '#222') + '"/><rect x="8" y="19" width="24" height="3" rx="1.5" fill="' + (cap || '#222') + '"/><circle cx="16.5" cy="24" r="1.2" fill="#222"/><circle cx="23.5" cy="24" r="1.2" fill="#222"/><path d="M16.5 28.5 Q20 31 23.5 28.5" stroke="#a55" stroke-width="1.2" fill="none"/></svg>'; }
  function innStr(o) { o = o || 0; return Math.floor(o / 3) + '.' + (o % 3); }
  function updCards() {
    const box = el('vxCards'); if (!box || !G.teams) return; let h = '';
    try {
      const p = curPitcher(), b = curBatter(), ps = 1 - G.half, bs = G.half, tp = G.teams[ps] || {}, tb = G.teams[bs] || {};
      const tile = (n, v) => '<div class="tl"><span>' + n + '</span><b>' + v + '</b></div>';
      const pt = (p.pitches || []).slice(0, 3).map(q => { let v = ''; try { v = Math.round(pitchStf(p, q.id)); } catch (e) { } return tile(PITCHES[q.id] ? PITCHES[q.id].short : q.id, v); }).join('');
      const mood = q => { let m = 55; try { m = moodOf(q); } catch (e) { } return '<div class="vmo"><span class="f">' + moodFace(m) + '</span><span class="bar"><i style="width:' + Math.round(m) + '%;background:' + moodColor(m) + '"></i></span><span class="w">心情 ' + Math.round(m) + '・' + moodWord(m) + '</span></div>'; };
      const row = (n, v) => '<div class="sr"><span>' + n + '</span><b>' + v + '</b></div>';
      h += '<div class="cd p"><div class="hd">' + avatar(tp.c1 || '#c33', tp.cap || '#a22') + '<div class="nm"><b>' + p.name + '</b><em>' + ({ SP: 'SP', RP: 'RP', CL: 'CL' }[p.role] || 'P') + '</em></div></div><div class="tls">' + pt + '</div>' +
        '<div class="st">' + row('最快球速', Math.round(p.kmh) + '<small>km/h</small>') + row('體力', Math.round(clampN(100 - (p.fatigue || 0), 0, 100)) + '<small>/100</small>') + row('局數', innStr(p.outs)) + row('三振', Math.max(p.kx || 0, p.kA || 0)) + row('球數', p.pc || 0) + '</div>' + mood(p) + '</div>';
      h += '<div class="cd b"><div class="hd">' + avatar(tb.c1 || '#63c', tb.cap || '#222') + '<div class="nm"><b>' + b.name + '</b><em>' + (b.pos || '') + '</em></div></div><div class="tls">' + tile('打擊', Math.round(b.con || 0)) + tile('力量', Math.round(b.pow || 0)) + tile('速度', Math.round(b.spd || 0)) + '</div><div class="td">今日 ' + (b.st ? b.st.h + '-' + b.st.ab : '0-0') + (b.st && b.st.hr ? '　HR ' + b.st.hr : '') + '</div>' + mood(b) + '</div>';
    } catch (e) { }
    if (box._h !== h) { box.innerHTML = h; box._h = h; }
  }
  { const _upb = typeof updatePlayerBoxes === 'function' ? updatePlayerBoxes : null; }

  /* ---------- 上方橫幅：目前情境 ---------- */
  function ctxText() {
    let tg = (G.balls || 0) + '-' + (G.strikes || 0), tx = '';
    const runnersLive = !!(PL && !PL.done && mineBats() && MYH() >= 0 && E.runners.some(r => r.state === 'run' || r.state === 'on'));
    if (G.phase === 'inplay' && PL && PL.d3) { tg = 'K'; tx = '不死三振！打者全力衝向一壘，捕手追球傳殺'; }
    else if (runnersLive && PL && PL.kind !== 'hr') { tg = '跑壘'; tx = 'Q 推進　E 回壘　S 留壘　A 滑壘'; }
    else if (mineBats() && MYH() >= 0) { tx = (G.strikes >= 2 ? '兩好球・小心不死三振！' : '瞄準來球，球到本壘時揮棒') + '　S 打擊　W 強打　F 短打'; }
    else if (minePitches()) tx = '選球種 → 方向鍵／滑鼠瞄準 → 空白鍵投球（E 牽制）';
    else tx = '觀戰中';
    return { tg, tx };
  }
  function updBanner() {
    const b = el('vxBanner'); if (!b) return; if (!active() || G.over || (G.phase === 'change' && !PL)) { b.classList.add('hide'); return; }
    const o = ctxText(); b.querySelector('.tg').textContent = o.tg; b.querySelector('.tx').textContent = o.tx; b.classList.remove('hide');
  }

  /* ---------- 右下按鍵說明（可點）---------- */
  function keyRows() {
    const runnersLive = !!(PL && !PL.done && mineBats() && MYH() >= 0 && E.runners.some(r => r.state === 'run' || r.state === 'on') && PL.plan && PL.plan.kind !== 'hr');
    if (runnersLive) return [['Q', '推進', 'push'], ['E', '回壘', 'back'], ['S', '留壘', 'hold'], ['A', '滑壘', 'slide'], ['M', '喊話', 'shout']];
    if (mineBats() && MYH() >= 0) {
      const r = [['S', '打擊', 'swing'], ['W', '強打', 'power'], ['F', '擺棒短打', 'bunt'], ['↑↓←→', '瞄準', null], ['Space', '試揮／揮棒', 'swing']];
      if (G.on && G.on.some(x => x)) r.push(['Q', '盜壘', 'steal']);
      return r;
    }
    if (minePitches()) return [['1-5', '選球種', null], ['↑↓←→', '瞄準', null], ['Space', '投球', 'pitch'], ['E', '牽制', 'pick'], ['R', '止滑粉', 'rosin']];
    return [];
  }
  function updKeys() {
    const box = el('vxKeys'); if (!box) return; const rows = keyRows(), k = rows.map(r => r.join('|')).join(';') + '|' + (POW_PREF ? 1 : 0) + (G.callBunt ? 1 : 0);
    if (k === VX.keysKey) return; VX.keysKey = k;
    box.innerHTML = rows.map(r => '<div class="kr' + (r[2] ? ' ck' : '') + ((r[2] === 'power' && POW_PREF) || (r[2] === 'bunt' && G.callBunt) ? ' on' : '') + '"' + (r[2] ? ' data-a="' + r[2] + '"' : '') + '><kbd>' + r[0] + '</kbd><span>' + r[1] + '</span></div>').join('');
    box.classList.toggle('hide', !rows.length);
  }

  /* ---------- 跑壘按鍵列 ---------- */
  function runLive() { return !!(PL && !PL.done && !PL.foul && G.outs < 3 && mineBats() && MYH() >= 0 && PL.state !== 'dead' && PL.state !== 'hrdone' && PL.plan && PL.plan.kind !== 'hr' && E.runners.some(r => r.state === 'run' || r.state === 'on')); }
  function updRun() {
    const box = el('vxRun'); if (!box) return; const live = active() && runLive();
    box.classList.toggle('hide', !live); if (!live) { box._built = false; return; }
    if (!box._built) {
      box._built = true;
      box.innerHTML = [['shout', '喊話', 'M'], ['push', '推進', 'Q'], ['back', 'RETURN', 'E'], ['hold', '留壘', 'S'], ['slide', '滑壘', 'A']].map(a => '<button type="button" data-a="' + a[0] + '"><b>' + a[1] + '</b><kbd>' + a[2] + '</kbd></button>').join('');
    }
    let cp = false, cr = false, cm = false; try { cp = pushCands().length > 0; cr = retreatCands().length > 0; cm = E.runners.some(r => r.state === 'run' && r.dir > 0); } catch (e) { }
    const set = (a, can) => { const b = box.querySelector('[data-a="' + a + '"]'); if (b) b.classList.toggle('dis', !can); };
    set('push', cp); set('back', cr); set('hold', cm); set('slide', cm); set('shout', true);
  }
  function vxHold() {      // 留壘：已在跑的跑者只跑到「前面那一個壘包」就停（取消推進）
    let n = 0; for (const r of E.runners) if (r.state === 'run' && r.dir > 0 && r.to <= 4) { r.goal = r.to; r.pushN = 0; r.pushUntil = 0; r.pushQ = 0; n++; }
    if (n) { toast('留壘', '#fff', '#2a7ae8'); if (PL) PL.idleT = .28; } return n > 0;
  }
  function vxSlide() {      // 滑壘：到下一個壘包前一定滑壘
    let n = 0; for (const r of E.runners) if (r.state === 'run' && r.dir > 0 && r.to >= 1 && r.to <= 4) { r.forceSlide = r.to; n++; }
    if (n) toast('滑壘！', '#fff', '#e8892a'); return n > 0;
  }
  function vxShout() { try { crowdCheer(.8); flowSfx('cheer', .8); } catch (e) { } try { say('<em>「衝啊！」</em>休息區大聲替跑者加油！', 1800); } catch (e) { } return true; }

  /* ---------- 行動分派（按鍵與按鈕共用）---------- */
  function swingWith(power) {
    const keep = POW_PREF, sh = aim.shift; POW_PREF = !!power; aim.shift = false;
    try { humanAction(); } finally { POW_PREF = keep; aim.shift = sh; }
  }
  function doAct(a) {
    switch (a) {
      case 'cam': VX.cam = (VX.cam + 1) % CAM_PRESETS.length; applyBatCam(true); camToast(); break;
      case 'pause': { const btn = $('btnMore'); if (btn) btn.click(); break; }
      case 'push': doPush(); break;
      case 'back': doRetreat(); break;
      case 'hold': vxHold(); break;
      case 'slide': vxSlide(); break;
      case 'shout': vxShout(); break;
      case 'swing': swingWith(false); break;
      case 'power': if (G.phase === 'flight' && PT && !PT.sw) swingWith(true); else setPow(!POW_PREF); break;
      case 'bunt': if (mineBats()) { toggleBunt(); updateActs(); applyBatStance(); } break;
      case 'steal': if (mineBats()) toggleStealPanel(); break;
      case 'pitch': humanAction(); break;
      case 'pick': humanPickoff(); break;
      case 'rosin': humanRosin(); break;
    }
  }
  root.addEventListener('pointerdown', e => {
    const t = e.target.closest && e.target.closest('[data-a]'); if (!t || t.classList.contains('dis')) return; e.preventDefault(); e.stopPropagation(); doAct(t.dataset.a);
  });

  /* ---------- 鍵盤（capture：先於原本的處理）---------- */
  function batInput() { return mineBats() && MYH() >= 0 && !G.callBunt === !G.callBunt && (G.phase === 'pre' || G.phase === 'windup' || G.phase === 'flight'); }
  function moveAim(dx, dy, big) {
    if (!aim.has || (!aim.cx && !aim.cy)) { const q = w2s(aim.x, aim.y, 0), dp = ov.width / VW(); aim.cx = q.x / dp; aim.cy = q.y / dp; aim.has = true; }
    const st = big ? 34 : 16; aim.cx += dx * st; aim.cy += dy * st; aim.lm = null; updateAim();
  }
  window.addEventListener('keydown', e => {
    if (!active() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (typeof uiHold === 'function' && uiHold()) return;
    if (typeof QUIT_OPEN !== 'undefined' && QUIT_OPEN) return;
    if (G.freeze || EV.brawl || EV.abs || G.absPend || G.protPend || (PL && PL.ask)) return;
    const k = e.key, kl = k.length === 1 ? k.toLowerCase() : k;
    const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (kl === 'v') { if (!e.repeat) doAct('cam'); eat(); return; }
    if (k === 'Escape') { doAct('pause'); eat(); return; }
    const fmOn = (() => { try { return typeof FM !== 'undefined' && FM.padNeeded(); } catch (_) { return false; } })();
    const arrow = k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown';
    if (runLive()) {
      if (kl === 'q') { if (!e.repeat) doAct('push'); eat(); return; }
      if (kl === 'e') { if (!e.repeat) doAct('back'); eat(); return; }
      if (kl === 's') { if (!e.repeat) doAct('hold'); eat(); return; }
      if (kl === 'a') { if (!e.repeat) doAct('slide'); eat(); return; }
      if (kl === 'm') { if (!e.repeat) doAct('shout'); eat(); return; }
      return;
    }
    if (batInput()) {
      if (arrow && !fmOn) { moveAim(k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0, e.shiftKey); eat(); return; }
      if (kl === 's') { if (!e.repeat) doAct('swing'); eat(); return; }
      if (kl === 'w') { if (!e.repeat) doAct('power'); eat(); return; }
      if (kl === 'f') { if (!e.repeat) doAct('bunt'); eat(); return; }
    } else if (minePitches() && G.phase === 'pre' && arrow && !fmOn && !G.pm) { moveAim(k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0, e.shiftKey); eat(); }
  }, true);

  /* ---------- 事件橫幅（WILD PITCH／OUT…）---------- */
  const EVT_MAP = [[/不死三振/, 'DROPPED 3RD STRIKE', '#ff5a2a'], [/暴投|彈地球/, 'WILD PITCH', '#ff4a2a'], [/揮空三振|看三振|三振/, 'STRIKEOUT', '#ff3a3a'], [/界外接殺|接殺|出局|封殺|觸殺/, 'OUT', '#ff3a3a'], [/全壘打/, 'HOME RUN', '#ffb400'], [/三壘安打/, 'TRIPLE', '#ffb400'], [/二壘安打/, 'DOUBLE', '#ffb400'], [/安打/, 'HIT', '#ffb400'], [/四壞|保送/, 'WALK', '#3fd070'], [/觸身/, 'HIT BY PITCH', '#ff8a3a'], [/界外/, 'FOUL', '#ffd34d'], [/揮空/, 'SWING & MISS', '#ffd34d'], [/好球/, 'STRIKE', '#ffd34d'], [/壞球/, 'BALL', '#7fe08a'], [/回壘/, 'RETURN', '#5aa8ff'], [/推進/, 'ADVANCE', '#ffb400'], [/滑壘/, 'SLIDE', '#ffb400'], [/留壘/, 'STAY', '#5aa8ff'], [/失誤/, 'ERROR', '#ff5ad0'], [/精彩|美技|撲接|跳接/, 'GREAT PLAY', '#ffd34d'], [/攻守交換/, 'CHANGE', '#5aa8ff']];
  function evtShow(zh, sub) {
    if (!VX.on) return; const box = el('vxEvt'); if (!box) return; let en = '', col = '#ffffff';
    for (const m of EVT_MAP) if (m[0].test(zh)) { en = m[1]; col = m[2]; break; }
    if (!en) { en = ''; }
    const e1 = box.querySelector('.en'), z1 = box.querySelector('.zh'); e1.textContent = en || zh; e1.style.color = col; z1.textContent = en ? (sub || zh) : (sub || '');
    box.style.setProperty('--c', col); box.classList.remove('hide'); box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    clearTimeout(VX.evT); VX.evT = setTimeout(() => box.classList.add('hide'), 2600);
  }
  { const _toast = toast; toast = function (text, c1, c2) { _toast.apply(this, arguments); try { evtShow(String(text)); } catch (e) { } }; }
  if (typeof showOut === 'function') { const _so = showOut; showOut = function (reason) { const r = _so.apply(this, arguments); try { evtShow('出局', reason && reason !== '出局' ? reason : ''); } catch (e) { } return r; }; }

  /* ---------- 球路追蹤面板 ---------- */
  function zoneSvg(pt, sw) {
    const W = 120, H = 130, sx = x => 60 + x / (ZW + .6) * 46, sy = y => 70 - (y - ZC) / (ZH + .6) * 52;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="zn"><rect x="' + sx(-ZW) + '" y="' + sy(ZC + ZH) + '" width="' + (sx(ZW) - sx(-ZW)) + '" height="' + (sy(ZC - ZH) - sy(ZC + ZH)) + '" class="z"/>';
    for (let i = 1; i < 3; i++) { const gx = sx(-ZW) + (sx(ZW) - sx(-ZW)) * i / 3, gy = sy(ZC + ZH) + (sy(ZC - ZH) - sy(ZC + ZH)) * i / 3; s += '<line x1="' + gx + '" y1="' + sy(ZC + ZH) + '" x2="' + gx + '" y2="' + sy(ZC - ZH) + '" class="g"/><line x1="' + sx(-ZW) + '" y1="' + gy + '" x2="' + sx(ZW) + '" y2="' + gy + '" class="g"/>'; }
    if (sw && isFinite(sw.cx) && isFinite(sw.cy)) { const rr = clampN((sw.R || .3) * 46 / (ZW + .6), 5, 40); s += '<circle cx="' + sx(sw.cx) + '" cy="' + sy(sw.cy) + '" r="' + rr + '" class="sw"/>'; }
    if (pt && isFinite(pt.fx)) s += '<circle cx="' + clampN(sx(pt.fx), 6, W - 6) + '" cy="' + clampN(sy(pt.fy), 6, H - 6) + '" r="5.5" class="bl"/>';
    return s + '</svg>';
  }
  function trackShow(o) {      // o = { pt, sw, res, take }
    const box = el('vxTrack'); if (!box || !active()) return; const pt = o.pt, sw = o.sw, res = o.res; if (!pt) return;
    let head = '', off = '', tim = '', ev = '';
    if (sw && isFinite(sw.cx) && isFinite(pt.fx)) {
      const bq = (res && res.bq) || null; const bx = pt.fx, by = pt.fy, dx = bx - sw.cx, dy = by - sw.cy, d = Math.hypot(dx, dy) * ZCM;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '偏右' : '偏左') : (dy > 0 ? '偏上' : '偏下');
      off = d < 4 ? '正中心' : '偏離中心 ' + Math.round(d) + ' cm・' + dir;
    } else off = (outsideDist(pt.fx, pt.fy) <= 0 ? '好球帶內' : '好球帶外') + '・未揮棒';
    if (res) {
      if (res.kind === 'hit') { head = res.bunt ? '短打' : (res.Q > .85 ? '甜蜜點！' : res.Q > .65 ? '擊球紮實' : res.Q > .4 ? '擊中' : '擦到球'); ev = '<div class="rw"><span>初速</span><b>' + Math.round(res.ev * 3.6) + '</b> km/h</div><div class="rw"><span>角度</span><b>' + Math.round(res.ang) + '</b> °</div>'; }
      else head = '揮空';
      if (isFinite(res.dtE)) { const ms = Math.round((res.dtE || 0) * 1000); tim = '<div class="rw"><span>Timing</span><b class="' + (Math.abs(ms) < 25 ? 'ok' : ms < 0 ? 'er' : 'lt') + '">' + (ms > 0 ? '+' : '') + ms + '</b> ms ' + (Math.abs(ms) < 25 ? '剛好' : ms < 0 ? '偏早' : '偏晚') + '</div>'; }
    } else head = outsideDist(pt.fx, pt.fy) <= 0 ? '好球（未揮）' : '壞球（未揮）';
    box.innerHTML = '<div class="th">球路追蹤</div><div class="hd">' + head + '</div><div class="of">' + off + '</div>' + zoneSvg(pt, sw) +
      '<div class="rw"><span>' + (pt.spec ? pt.spec.jp : '球') + '</span><b>' + (pt.kmh ? pt.kmh.toFixed(1) : '--') + '</b> km/h</div>' + tim + ev;
    box.classList.remove('hide'); box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); root.classList.add('trk');
    clearTimeout(VX.trkT); VX.trkT = setTimeout(() => { box.classList.add('hide'); root.classList.remove('trk'); }, 4200);
  }
  if (typeof resolveSwing === 'function') {
    const _rs = resolveSwing;
    resolveSwing = function (pt, sw, b) { const r = _rs.apply(this, arguments); try { if (mineBats() && MYH() >= 0 && !sw.practice) trackShow({ pt, sw, res: r }); } catch (e) { } return r; };
  }
  if (typeof pitchResult === 'function') {
    const _pr = pitchResult;
    pitchResult = function (kind) { try { if ((kind === 'strikeLook' || kind === 'ball') && mineBats() && MYH() >= 0 && PT) trackShow({ pt: PT, take: true }); } catch (e) { } return _pr.apply(this, arguments); };
  }

  /* ---------- 好球帶橘框（疊在 3D 畫面上）---------- */
  if (typeof drawOverlay === 'function') {
    const _do = drawOverlay;
    drawOverlay = function () {
      _do.apply(this, arguments);
      try {
        if (!active() || !(mineBats() && MYH() >= 0 && (G.phase === 'pre' || G.phase === 'windup' || G.phase === 'flight')) || !E.bat) return;
        const a = w2s(-ZW, ZC + ZH, 0), b = w2s(ZW, ZC + ZH, 0), c = w2s(ZW, ZC - ZH, 0), d = w2s(-ZW, ZC - ZH, 0), dp = ov.width / VW() || 1;
        octx.save(); octx.lineJoin = 'round'; octx.strokeStyle = 'rgba(255,150,30,.95)'; octx.lineWidth = 2.4 * dp; octx.shadowColor = 'rgba(255,120,0,.7)'; octx.shadowBlur = 8 * dp;
        octx.beginPath(); octx.moveTo(a.x, a.y); octx.lineTo(b.x, b.y); octx.lineTo(c.x, c.y); octx.lineTo(d.x, d.y); octx.closePath(); octx.stroke();
        octx.shadowBlur = 0; octx.lineWidth = 1 * dp; octx.strokeStyle = 'rgba(255,190,90,.38)';
        for (let i = 1; i < 3; i++) { const t = i / 3; octx.beginPath(); octx.moveTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); octx.lineTo(d.x + (c.x - d.x) * t, d.y + (c.y - d.y) * t); octx.moveTo(a.x + (d.x - a.x) * t, a.y + (d.y - a.y) * t); octx.lineTo(b.x + (c.x - b.x) * t, b.y + (c.y - b.y) * t); octx.stroke(); }
        octx.restore();
      } catch (e) { }
    };
  }

  /* ---------- 鏡頭 ---------- */
  const CAM_PRESETS = [
    { n: '標準', pos: [0, 4.9, 9.9], look: [0, 0.6, -12], fov: 52 },
    { n: '高機位', pos: [0, 11, 19], look: [0, 0.5, -15], fov: 54 },
    { n: '打者背後', pos: [0, 4.6, 9.4], look: [0, 1.45, -9], fov: 42 }
  ];
  function applyBatCam(snap) {
    if (!(CAMC.mode === 'bat' || CAMC.mode === 'batfollow')) return; const P = CAM_PRESETS[VX.cam] || CAM_PRESETS[0];
    CAMC.mode = 'bat'; CAMC.tpos.set(P.pos[0], P.pos[1], P.pos[2]); CAMC.tlook.set(P.look[0], P.look[1], P.look[2]); CAMC.tfov = P.fov * (VP.fk || 1); CAMC.k = 4; if (snap) { CAMC.k = 7; }
  }
  function camToast() { try { say('鏡頭：<em>' + CAM_PRESETS[VX.cam].n + '</em>', 1500); } catch (e) { } }
  { const _scb = setCamBat; setCamBat = function (snap) { if (!active() && !VX.on) return _scb.apply(this, arguments); const P = CAM_PRESETS[VX.cam]; CAMC.mode = 'bat'; CAMC.tpos.set(P.pos[0], P.pos[1], P.pos[2]); CAMC.tlook.set(P.look[0], P.look[1], P.look[2]); CAMC.tfov = P.fov * (VP.fk || 1); CAMC.k = 4; if (snap) camSnap(); }; }

  /* 暴投／不死三振：鏡頭拉到捕手、球、跑者之間的中景追著看（影片的追球鏡頭）*/
  const WP = { tp: null, lk: null, fov: 50 };
  if (typeof camChase === 'function') {
    const _cc = camChase;
    camChase = function (dt, focus) {
      _cc.apply(this, arguments);
      try {
        if (!VX.on || !PL || PL.kind !== 'wp' || PL.done || window.__ff) { WP.tp = null; return; }
        const P = [[focus.x, focus.z]];
        for (const r of E.runners) if (r.state === 'run' && r.rig && r.bat) { const p = r.rig.root.position; P.push([p.x, p.z]); }
        if (PL.state === 'thrown' && PL.thr) { if (PL.thr.to) P.push([PL.thr.to.x, PL.thr.to.z]); else if (isFinite(PL.thr.x1)) P.push([PL.thr.x1, PL.thr.z1]); }
        const keep = DEFCAM.minD; DEFCAM.minD = 17; const fr = defFrame(P, focus.y); DEFCAM.minD = keep;
        const a = Math.min(1, dt * 4);
        if (!WP.tp) { WP.tp = fr.tpos.slice(); WP.lk = fr.look.slice(); WP.fov = fr.fov; } else { for (let i = 0; i < 3; i++) { WP.tp[i] += (fr.tpos[i] - WP.tp[i]) * a; WP.lk[i] += (fr.look[i] - WP.lk[i]) * a; } WP.fov += (fr.fov - WP.fov) * a; }
        CAMC.tpos.set(WP.tp[0], WP.tp[1] + 2, WP.tp[2]); CAMC.tlook.set(WP.lk[0], WP.lk[1], WP.lk[2]); CAMC.tfov = WP.fov * (VP.fk || 1); CAMC.k = 4; CAMC.kl = 6;
      } catch (e) { }
    };
  }

  if (typeof startBatteryPlay === 'function') {      // 暴投／不死三振：切到追球鏡頭（原本只有擊球才會離開打擊視角）
    const _sbp = startBatteryPlay;
    startBatteryPlay = function () { const r = _sbp.apply(this, arguments); try { if (VX.on && PL && PL.kind === 'wp' && !window.__ff) { CAMC.mode = 'play'; WP.tp = null; } } catch (e) { } return r; };
  }

  /* ---------- 面板點擊 ---------- */
  el('vxTop').addEventListener('pointerdown', e => { const t = e.target.closest('[data-a]'); if (!t) return; e.preventDefault(); e.stopPropagation(); doAct(t.dataset.a); });

  /* ---------- 主更新（10 次/秒）---------- */
  let _t = 0;
  setInterval(() => {
    try {
      syncBody(); if (!VX.on) return; if (G.mode !== 'play') return;
      if (CAMC.mode === 'bat' && !VX._camApplied) { VX._camApplied = true; applyBatCam(false); } else if (CAMC.mode !== 'bat') VX._camApplied = false;
      updScore(); updCards(); updBanner(); updKeys(); updRun(); { const lb = el('vxCamLb'); if (lb) lb.textContent = CAM_PRESETS[VX.cam].n; } if ((++_t & 1) === 0) updRadar();
    } catch (e) { }
  }, 100);
  VX.doAct = doAct; VX.trackShow = trackShow; VX.evtShow = evtShow; VX.CAM_PRESETS = CAM_PRESETS;
})();
