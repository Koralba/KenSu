/* ===== 55-score.js ｜ v2.1.0 情境配樂：16 首原創曲＋5 段短句，依場景與戰況自動切換 =====
   音檔在 audio/*.js（真實取樣樂器編曲、已混音），用到才載入；同時最多保留 KEEP 首在記憶體。
   切換規則：等目前這一小節走完才換（緊急時等下一拍），新曲從頭進、舊曲淡出 → 不會切在半句。
   安打／得分／全壘打／三振／換局有各自的短句，響起時配樂讓位。投球飛行中配樂自動壓低。
   玩家可在「設定」改成固定播一首（localStorage cpbl_score：auto 或曲名）。取代 30-adaptive-music.js 與 08 的合成曲。 */
(function () {
  'use strict';
  if (typeof BGM === 'undefined' || typeof SND === 'undefined') return;
  const INFO = {
    title: ['🏟', '開幕之光', '主畫面・交響搖滾'], menu: ['📋', '球探筆記', '賽前編成・放鬆律動'], career: ['🌱', '一步一步', '生涯模式・鋼琴與弦樂'], wbc: ['🌏', '世界殿堂', '經典賽・法國號與合唱'],
    bat1: ['🎺', '突擊進行曲', '進攻應援 1・外野小號隊'], bat2: ['⚡', '閃電號角', '進攻應援 2・小調快板'], bat3: ['🌊', '全員起立', '進攻應援 3・明亮大調'], chance: ['🔥', '得點圈', '我方得點圈有人'],
    field: ['🧢', '守備時間', '日場守備・木吉他與馬林巴'], night: ['🌙', '夜場燈下', '夜場守備・弱音小號與薩克斯風'], rain: ['🌧', '雨中對峙', '雨天・鋼琴與大提琴'], pinch: ['🚨', '滿壘危機', '守備危機・弦樂急奏'],
    clutch: ['⚔️', '終局決戰', '最後兩局且比分接近'], rally: ['🚀', '逆轉時刻', '追平或逆轉後'], victory: ['🏆', '冠軍之夜', '獲勝・頒獎'], defeat: ['🌇', '明日再戰', '落敗']
  };
  const LOOPS = Object.keys(INFO), ST = ['st_hit', 'st_run', 'st_hr', 'st_k', 'st_chg'], touch = typeof IS_TOUCH !== 'undefined' && IS_TOUCH, KEEP = touch ? 4 : 9;
  const M = window.SCORE = { cur: null, want: null, pref: 'auto', scene: null, log: [], buf: {} }; try { const p = localStorage.getItem('cpbl_score'); if (p && (p === 'auto' || INFO[p])) M.pref = p; } catch (e) { }
  let C = null, bus = null, duckG = null, lpf = null, stB = null, now = null, pend = null, wantAt = 0, sinceAt = 0; const clamp1 = (v, a, b) => v < a ? a : v > b ? b : v, loading = {}, used = {};
  const vol = () => BGM.mute ? 0 : 1.75 * Math.pow(BGM.vol / 100, 1.5);

  /* ── 載入：<script> 標籤（file:// 也能用）→ base64 → 解碼 ── */
  const script = k => loading[k] || (loading[k] = new Promise((ok, no) => { if (window.MUSIC_DATA && MUSIC_DATA[k]) return ok(); const s = document.createElement('script'); s.src = 'audio/' + k + '.js'; s.async = true; s.onload = () => { s.remove(); ok(); }; s.onerror = () => { delete loading[k]; s.remove(); no(new Error('缺少 audio/' + k + '.js')); }; document.head.appendChild(s); }));
  const dec = {}; function need(k) {
    used[k] = performance.now(); if (M.buf[k] || dec[k] || !C || (M.fail && M.fail[k] > performance.now())) return;
    dec[k] = script(k).then(() => { const s = atob(MUSIC_DATA[k].d), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Promise((ok, no) => { const p = C.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.catch(no); }); })
      .then(b => { M.buf[k] = b; const L = Object.keys(M.buf).filter(x => INFO[x] && x !== M.cur && x !== M.want).sort((a, c) => (used[a] || 0) - (used[c] || 0)); while (Object.keys(M.buf).filter(x => INFO[x]).length > KEEP && L.length) delete M.buf[L.shift()]; })
      .catch(e => { (M.fail = M.fail || {})[k] = performance.now() + 20000; console.warn('[score]', k, e.message || e); }).then(() => { delete dec[k]; });
  }

  function init() {
    if (C || !SND.ctx) return; C = SND.ctx; try { clearInterval(BGM.timer); BGM.timer = 0; bgmFileStop(); if (BGM.bus) { BGM.bus.disconnect(); } if (BGM.ch) BGM.ch.out.disconnect(); } catch (e) { }      // 舊合成曲整組拔掉，不再耗電
    bus = C.createGain(); bus.gain.value = 0; duckG = C.createGain(); lpf = C.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 20000; lpf.Q.value = .3; stB = C.createGain(); duckG.connect(lpf); lpf.connect(bus); stB.connect(bus); bus.connect(C.destination); bus.gain.setTargetAtTime(vol(), C.currentTime + .1, .6);
  }
  bgmTick = function () { }; bgmSelect = function (i) { BGM.track = i | 0; }; bgmInit = function (c) { BGM.ctx = c; }; bgmApplyVol = function () { if (bus) bus.gain.setTargetAtTime(vol(), C.currentTime, .06); };
  bgmScene = function (id) { M.scene = id; }; bgmSceneEnd = function () { M.scene = null; };

  /* ── 判斷現在該播哪一首 ── */
  const vis = id => { const e = document.getElementById(id); return !!e && !e.classList.contains('hide') && e.offsetWidth > 0; };
  let game = '', lead = 0, trail = 0, rallyTill = 0, batter = null, batN = -1, over0 = false;
  function mine() { const g = G; if (g.human >= 0) return g.half === g.human; return g.half === 1; }      // 觀戰時以主場球隊的立場配樂
  const ahead = () => { const s = G.score, me = G.human >= 0 ? G.human : 1; return s[me] - s[1 - me]; };
  function choose(t) {
    const g = G; if (M.scene === 'victory') return 'victory';
    if (g.mode === 'play' || (g.mode === 'over' && g.over)) {
      if (g.over) return ahead() < 0 && g.human >= 0 ? 'defeat' : 'victory'; if (CAMC.mode === 'venue') return M.scene ? 'wbc' : 'title';
      const sc = g.score, tag = g.teams && g.teams[0], d = Math.sign(ahead()); if (game !== tag) { game = tag; lead = trail = 0; rallyTill = 0; batN = -1; batter = null; } if (d !== lead) { if (trail < 0 && d >= 0) rallyTill = t + 45; lead = d; } if (d) trail = d;
      const on = g.on || [], n = on.filter(Boolean).length, risp = on[1] || on[2], inn = g.innings || 9, late = g.inning >= Math.max(2, inn - 1), close = Math.abs(sc[0] - sc[1]) <= 2, full = g.balls === 3 && g.strikes === 2, w = g.wxOn !== false && g.wx && !g.wx.off && !g.wx.dome, rain = w ? g.rain || 0 : 0, m = mine();
      const b = typeof curBatter === 'function' ? curBatter() : null; if (b && b !== batter) { batter = b; batN++; }
      if (m) { if (t < rallyTill) return 'rally'; if (late && close && g.inning >= inn && (risp || g.outs === 2)) return 'clutch'; if (risp) return 'chance'; return ['bat1', 'bat2', 'bat3'][(batN + g.inning) % 3]; }
      if (late && close && (n || g.inning >= inn)) return n ? 'clutch' : 'pinch'; if (n === 3 || (risp && (g.outs === 2 || full)) || (on[1] && on[2])) return 'pinch'; if (rain > .05) return 'rain'; return g.night ? 'night' : 'field';
    }
    if (M.scene && M.scene !== 'wbcGame' || vis('wbcDlg')) return 'wbc'; if (vis('csDlg') || vis('careerStudio') || vis('careerDlg') || document.querySelector('.cstory:not(.hide),#stDlg:not(.hide)')) return 'career';
    if (g.mode === 'menu' || vis('menu') || vis('lineup')) return 'menu'; return 'title';
  }
  const NEXT = { title: ['menu'], menu: ['bat1', 'field', 'night', 'bat2', 'bat3'], bat1: ['bat2', 'bat3', 'chance'], bat2: ['bat3', 'chance'], bat3: ['bat1', 'chance'], field: ['pinch', 'bat1'], night: ['pinch', 'bat1'], chance: ['rally'], pinch: ['clutch'], clutch: ['victory', 'rally'] };
  const HOT = { rally: 1, victory: 1, defeat: 1, clutch: 1, chance: 1, pinch: 1 };

  /* ── 播放與換曲 ── */
  function start(k, t, fadeIn) { const b = M.buf[k], i = MUSIC_DATA[k], s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + i.len; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (fadeIn || .012)); s.connect(g); g.connect(duckG); s.start(t, 0); now = { k, s, g, t0: t, bar: 240 / i.bpm }; M.cur = k; used[k] = performance.now(); if (M.log.length < 300) M.log.push([k, +t.toFixed(1)]); label(); (NEXT[k] || []).forEach((n, j) => setTimeout(() => need(n), 1500 + j * 1800)); }
  function stop(t, tc) { const o = now; now = null; M.cur = null; if (!o) return; o.g.gain.cancelScheduledValues(t); o.g.gain.setValueAtTime(1, t); o.g.gain.setTargetAtTime(0, t, tc); try { o.s.stop(t + tc * 7); } catch (e) { } o.s.onended = () => o.g.disconnect(); }
  const quant = (t, beat) => { if (!now) return t + .05; const u = beat ? now.bar / 4 : now.bar; let x = now.t0 + Math.ceil((t + .06 - now.t0) / u) * u; return x; };
  function tick() {
    if (!C) { if (SND.ctx) init(); return; } if (C.state !== 'running') return; const t = C.currentTime, off = BGM.mute || BGM.vol <= 0 || window.__ff;
    if (off) { if (now) stop(t, .2); return; } if (typeof G === 'undefined' || !G) return; events(t);
    let w; try { w = M.pref !== 'auto' ? M.pref : choose(t); } catch (e) { if (!M.err) { M.err = e; console.warn('[score]', e); } return; }
    if (w !== M.want) { M.want = w; wantAt = t; } need(w);
    if (now && now.k === w) return; if (!M.buf[w]) return; const hot = HOT[w] || M.pref !== 'auto';
    if (now && M.pref === 'auto' && G.mode === 'play' && !G.over) { if (t - wantAt < (hot ? .25 : 1)) return; if (!hot && t - now.t0 < 6) return; if (G.phase === 'flight' || G.phase === 'inplay') return; }      // 一球進行中不換歌，等這球有結果
    if (t < holdTill) return; const x = quant(t, hot || G.mode !== 'play'); if (x - t > .35) return;      // 快到小節線了才真正排進去，避免等待期間戰況又變
    if (now) stop(x, hot ? .07 : .16); start(w, x, now ? .012 : .05);
  }

  /* ── 短句與讓位 ── */
  let aft = false, holdTill = 0, hits = 0, runs = '', half = '', ks = 0;
  function sting(k, cut) { if (!C || BGM.mute || BGM.vol <= 0 || M.pref !== 'auto' || window.__ff) return; const b = M.buf[k]; if (!b) { need(k); return; } const t = C.currentTime + .03, s = C.createBufferSource(), g = C.createGain(), L = MUSIC_DATA[k].len; g.gain.value = .95; s.buffer = b; s.connect(g); g.connect(stB); s.start(t); if (M.sting && M.sting.end > t) try { M.sting.g.gain.setTargetAtTime(0, t, .04); } catch (e) { } M.sting = { k, g, end: t + L }; if (M.log.length < 300) M.log.push([k, +t.toFixed(1)]);
    duckG.gain.cancelScheduledValues(t); duckG.gain.setTargetAtTime(cut ? 0 : .10, t, .04); duckG.gain.setTargetAtTime(1, t + L * (cut ? .86 : .62), .25); if (cut) holdTill = t + L * .8; }
  if (typeof showHrBanner === 'function') { const o = showHrBanner; showHrBanner = function () { if (PL) PL._hrUp = 1; return o.apply(this, arguments); }; }      // 確定飛出去才響號角，不在擊球瞬間爆雷
  function events(t) {      // 從分數、安打數、半局、三振數的變化判斷，不必改比賽流程
    const g = G; if (g.mode !== 'play' || !g.score) { runs = ''; return; } const r = g.score.join(), h = (g.hits || [0, 0]).join(), hf = g.inning + '.' + g.half, m = mine(); let k = 0; try { for (const tm of g.teams) for (const p of tm.pitchers || []) k += p.kA || 0; } catch (e) { }
    if (!runs) { runs = r; hits = h; half = hf; ks = k; ST.forEach((x, i) => setTimeout(() => need(x), 800 + i * 500)); return; }
    const hr = PL && PL.plan && PL.plan.kind === 'hr' && PL.hrN;
    if (hr) aft = true; else if (g.phase === 'flight') aft = false; if (aft && !hr) { runs = r; hits = h; half = hf; ks = k; return; }      // 全壘打之後到下一球之前：得分、安打不再重複響
    if (hr && PL._hrUp && !PL._stS) { PL._stS = 1; if (m) sting('st_hr', true); } else if (r !== runs && !hr && m && !g.over) sting('st_run'); else if (h !== hits && !hr && m) sting('st_hit'); else if (k > ks && !m && k - ks === 1) sting('st_k'); else if (hf !== half && !g.over) sting('st_chg');
    runs = r; hits = h; half = hf; ks = k;
  }
  let dk = 1, lc = 20000; setInterval(() => {      // 投球到進壘：配樂退後，讓出手聲、手套聲、擊球聲乾淨；暫停／挑戰時像從隔壁傳來
    if (!C || !duckG) return; const g = G, t = C.currentTime, p = g.mode === 'play' && !g.over; const k = p ? (g.phase === 'flight' ? .55 : g.phase === 'windup' ? .74 : g.phase === 'inplay' ? .85 : 1) : 1, f = p && (g.phase === 'abs' || g.absPend || g.freeze) ? 900 : 20000;
    if (k !== dk) { dk = k; stageG.gain.setTargetAtTime(k, t, k < 1 ? .09 : .35); } if (f !== lc) { lc = f; lpf.frequency.setTargetAtTime(f, t, .25); }
  }, 60);
  let stageG = { gain: { setTargetAtTime() { } } }; const _init = init; init = function () { const had = C; _init(); if (!had && C) { stageG = C.createGain(); duckG.disconnect(); duckG.connect(stageG); stageG.connect(lpf); } };
  setInterval(() => { try { tick(); } catch (e) { if (!M.err2) { M.err2 = e; console.warn('[score]', e); } } }, 90); M.choose = () => choose(C ? C.currentTime : 0); M.play_ = sting;

  /* ── 設定面板：自動／指定一首 ── */
  const list = document.getElementById('audioTracks'), nowEl = document.getElementById('audioNow');
  function set(p) { M.pref = p; try { localStorage.setItem('cpbl_score', p); } catch (e) { } holdTill = 0; label(); }
  function label() { if (!list || !list.firstChild) return; for (const b of list.children) { b.classList.toggle('on', b.dataset.k === M.pref); b.classList.toggle('playing', b.dataset.k === M.cur); } const i = INFO[M.cur]; if (nowEl) nowEl.textContent = i ? `♪ 正在播放：${i[1]}（${i[2]}）` : '♪ 尚未播放'; }
  if (list) {
    list.textContent = ''; for (const k of ['auto', ...LOOPS]) { const i = k === 'auto' ? ['🎼', '情境自動切換', '依場景、攻守、壘況、比分、天氣換曲'] : INFO[k], b = document.createElement('button'); b.type = 'button'; b.className = 'trk'; b.dataset.k = k; b.innerHTML = `<span class="ti">${i[0]}</span><span class="tn"><b>${i[1]}</b><i>${i[2]}</i></span>${k === 'auto' ? '<em class="hot">推薦</em>' : ''}`; list.appendChild(b); }
    list.addEventListener('click', e => { const b = e.target.closest('.trk'); if (!b) return; sndInit(); init(); if (BGM.mute || BGM.vol === 0) { const m = document.getElementById('audioMute'); if (m) m.click(); } set(b.dataset.k); b.blur(); });
    const p = document.getElementById('audioPanel'); if (p) { new MutationObserver(label).observe(p, { attributes: true, attributeFilter: ['class'] }); p.addEventListener('click', () => setTimeout(label, 0)); p.addEventListener('input', () => setTimeout(label, 0)); } label();
  }
  if (SND.ctx) init();
})();
