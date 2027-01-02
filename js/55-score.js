/* ===== 55-score.js ｜ v2.2.0 情境配樂：兩組「同速度、同和聲」的套曲，對齊拍子交叉淡化 =====
   進攻組 bat1 bat2 bat3 chance rally clutch（116 BPM、F 大調）／守備組 field night rain pinch（104 BPM）。
   同組換曲＝新曲從「同一個小節同一拍」淡入、舊曲淡出（約 2 秒），聽起來是編制慢慢變厚或變薄，不是換歌；
   跨組只在攻守交換時發生，舊曲先收乾淨、再讓新曲淡進來。
   防止忽大忽小：情勢要持續一小段時間才換、換了至少維持一陣子；終局緊張一旦開始就維持到半局結束；各曲響度只差 2 dB 內。
   安打／得分／全壘打／三振／換局短句疊在配樂上面（配樂只稍微退後），不再硬切。
   音檔在 audio/*.js（用到才載入）；玩家可在設定改成固定播一首（localStorage cpbl_score）。產生方式見 tools/audio-build/songs22.py。 */
(function () {
  'use strict';
  if (typeof BGM === 'undefined' || typeof SND === 'undefined') return;
  const INFO = {
    title: ['🏟', '開幕之光', '主畫面・圓號與弦樂'], menu: ['📋', '球探筆記', '賽前編成・放鬆律動'], career: ['🌱', '一步一步', '生涯模式・鋼琴與弦樂'], wbc: ['🌏', '世界殿堂', '經典賽・法國號與合唱'],
    bat1: ['🎵', '晴天球場', '進攻 1・口哨與木吉他'], bat2: ['🎷', '街頭小樂隊', '進攻 2・單簧管與烏克麗麗'], bat3: ['🎺', '一起唱', '進攻 3・柔音號與弦樂'], chance: ['🔥', '得點圈', '我方得點圈有人'],
    field: ['🧢', '守備時間', '日場守備・木吉他與馬林巴'], night: ['🌙', '夜場燈下', '夜場守備・柔音號與薩克斯風'], rain: ['🌧', '雨中對峙', '雨天・鋼琴與大提琴'], pinch: ['🚨', '滿壘危機', '守備危機・低弦脈動與圓號'],
    clutch: ['⚔️', '終局決戰', '最後一局且比分接近'], rally: ['🚀', '逆轉時刻', '追平或逆轉後'], victory: ['🏆', '冠軍之夜', '獲勝・頒獎'], defeat: ['🌇', '明日再戰', '落敗']
  };
  const LOOPS = Object.keys(INFO), ST = ['st_hit', 'st_run', 'st_hr', 'st_k', 'st_chg'], touch = typeof IS_TOUCH !== 'undefined' && IS_TOUCH, KEEP = touch ? 5 : 10;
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
  const GRP = { bat1: 'O', bat2: 'O', bat3: 'O', chance: 'O', rally: 'O', clutch: 'O', field: 'D', night: 'D', rain: 'D', pinch: 'D' }, TENSE = { chance: 1, pinch: 1, rally: 2, clutch: 3 };
  let game = '', lead = 0, trail = 0, rallyTill = 0, clutchHalf = '', halfAt = 0, halfK = '';
  function mine() { const g = G; if (g.human >= 0) return g.half === g.human; return g.half === 1; }      // 觀戰時以主場球隊的立場配樂
  const ahead = () => { const s = G.score, me = G.human >= 0 ? G.human : 1; return s[me] - s[1 - me]; };
  function choose(t) {
    const g = G; if (M.scene === 'victory') return 'victory';
    if (g.mode === 'play' || (g.mode === 'over' && g.over)) {
      if (g.over) return ahead() < 0 && g.human >= 0 ? 'defeat' : 'victory'; if (CAMC.mode === 'venue') return M.scene ? 'wbc' : 'title';
      const sc = g.score, tag = g.teams && g.teams[0], d = Math.sign(ahead()), hk = g.inning + '.' + g.half; if (game !== tag) { game = tag; lead = trail = 0; rallyTill = 0; clutchHalf = ''; } if (d !== lead) { if (trail < 0 && d >= 0) rallyTill = t + 36; lead = d; } if (d) trail = d; if (hk !== halfK) { halfK = hk; halfAt = t; }
      const on = g.on || [], n = on.filter(Boolean).length, risp = on[1] || on[2], inn = g.innings || 9, last = g.inning >= inn, close = Math.abs(sc[0] - sc[1]) <= 2, w = g.wxOn !== false && g.wx && !g.wx.off && !g.wx.dome, rain = w ? g.rain || 0 : 0, m = mine();
      if (last && close && (risp || (n && g.outs === 2))) clutchHalf = hk; if (clutchHalf === hk) return 'clutch';      // 終局決戰：一旦開始就維持到這個半局結束
      if (m) { if (t < rallyTill) return 'rally'; if (risp) return 'chance'; return ['bat1', 'bat2', 'bat3'][(g.inning - 1 + Math.floor((t - halfAt) / 132)) % 3]; }      // 一個半局一首；拖很久（2 分多鐘）才換成同組的另一段旋律
      if (n === 3 || (risp && g.outs === 2) || (on[1] && on[2])) return 'pinch'; if (rain > .05) return 'rain'; return g.night ? 'night' : 'field';
    }
    if (M.scene && M.scene !== 'wbcGame' || vis('wbcDlg')) return 'wbc'; if (vis('csDlg') || vis('careerStudio') || vis('careerDlg') || document.querySelector('.cstory:not(.hide),#stDlg:not(.hide)')) return 'career';
    if (g.mode === 'menu' || vis('menu') || vis('lineup')) return 'menu'; return 'title';
  }
  const NEXT = { title: ['menu'], menu: ['bat1', 'field', 'night'], bat1: ['chance', 'bat2', 'rally'], bat2: ['chance', 'bat3', 'rally'], bat3: ['chance', 'bat1', 'rally'], field: ['pinch', 'bat1'], night: ['pinch', 'bat1'], rain: ['pinch'], chance: ['rally', 'clutch'], pinch: ['clutch', 'field'], clutch: ['victory'] };

  /* ── 播放與換曲 ── */
  const curve = up => { const n = 33, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.sin(Math.PI / 2 * (up ? i : n - 1 - i) / (n - 1)); return a; }, UP = curve(1), DN = curve(0);      // 等功率交叉淡化：中間不會凹下去或鼓起來
  const ramp = (p, c, t, d) => { try { p.cancelScheduledValues(t); p.setValueCurveAtTime(c, t, d); } catch (e) { p.setValueAtTime(c[0], t); p.linearRampToValueAtTime(c[c.length - 1], t + d); } };
  function start(k, t, d, off) { const b = M.buf[k], i = MUSIC_DATA[k], s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + i.len; g.gain.value = 0; ramp(g.gain, UP, t, d); s.connect(g); g.connect(duckG); s.start(t, off || 0); now = { k, s, g, t0: t - (off || 0), at: t, len: i.len, bar: 240 / i.bpm, in: t + d }; M.cur = k; used[k] = performance.now(); if (M.log.length < 300) M.log.push([k, +t.toFixed(1)]); label(); (NEXT[k] || []).forEach((n, j) => setTimeout(() => need(n), 1500 + j * 1800)); }
  function stop(t, d) { const o = now; now = null; M.cur = null; if (!o) return; const v = Math.min(1, Math.max(0, (t - o.at) / Math.max(.01, o.in - o.at))), c = DN.map(x => x * Math.sin(Math.PI / 2 * v)); ramp(o.g.gain, c, t, d); try { o.s.stop(t + d + .05); } catch (e) { } o.s.onended = () => o.g.disconnect(); }
  const quant = t => { if (!now) return t + .05; const u = now.bar / 2; return now.t0 + Math.ceil((t + .06 - now.t0) / u) * u; };      // 半小節為單位起跑
  /** 情勢要「站得住」多久才換曲（秒） */
  function settle(a, b) {
    if (!a) return 0; if (b === 'victory' || b === 'defeat') return .6; const ga = GRP[a], gb = GRP[b]; if (!ga || !gb) return .25; if (ga !== gb) return .9;
    const ta = TENSE[a] || 0, tb = TENSE[b] || 0; return tb > ta ? 1.4 : tb < ta ? 6 : 1;      // 變緊張：確認一下就跟上；緩和：多等幾秒，避免來回切換
  }
  function tick() {
    if (!C) { if (SND.ctx) init(); return; } if (C.state !== 'running') return; const t = C.currentTime, off = BGM.mute || BGM.vol <= 0 || window.__ff;
    if (off) { if (now) stop(t, .5); return; } if (typeof G === 'undefined' || !G) return; events(t);
    let w; try { w = M.pref !== 'auto' ? M.pref : choose(t); } catch (e) { if (!M.err) { M.err = e; console.warn('[score]', e); } return; }
    if (w !== M.want) { M.want = w; wantAt = t; } need(w);
    if (now && now.k === w) return; if (!M.buf[w]) return; const a = now && now.k, same = a && GRP[a] && GRP[a] === GRP[w], auto = M.pref === 'auto';
    if (now && auto) {
      if (t - wantAt < settle(a, w)) return; if (t < now.in + .5) return;
      if (same && (TENSE[w] || 0) < (TENSE[a] || 0) && t - now.at < 15) return; if (same && !TENSE[w] && !TENSE[a] && t - now.at < 30) return;      // 換了就至少維持一陣子
      if (G.mode === 'play' && !G.over && !same && (G.phase === 'flight' || G.phase === 'inplay')) return;
    }
    if (same) { const x = quant(t); if (x - t > .35) return; const d = (TENSE[w] || 0) > (TENSE[a] || 0) ? 1.7 : 2.8, o = ((x - now.t0) % now.len + now.len) % now.len; stop(x, d); start(w, x, d, o); return; }      // 同組：同一個位置接上去
    if (now) { const d = auto ? 1.5 : .5; gapTill = t + d * .8; stop(t, d); return; }      // 不同組：先把舊曲收乾淨
    if (t < gapTill) return; start(w, t + .05, auto ? 1.6 : .4, 0);
  }

  /* ── 短句：疊在配樂上，配樂只退後一點 ── */
  let aft = false, gapTill = 0, hits = 0, runs = '', half = '', ks = 0, lastSt = -99;
  function sting(k, big) { if (!C || BGM.mute || BGM.vol <= 0 || M.pref !== 'auto' || window.__ff) return; const b = M.buf[k]; if (!b) { need(k); return; } const t = C.currentTime + .04; if (!big && t - lastSt < 5) return; lastSt = t; const s = C.createBufferSource(), g = C.createGain(), L = MUSIC_DATA[k].len; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(big ? .95 : .82, t + .03); s.buffer = b; s.connect(g); g.connect(stB); s.start(t); if (M.sting && M.sting.end > t) try { M.sting.g.gain.setTargetAtTime(0, t, .12); } catch (e) { } M.sting = { k, g, end: t + L }; if (M.log.length < 300) M.log.push([k, +t.toFixed(1)]);
    duckG.gain.cancelScheduledValues(t); duckG.gain.setTargetAtTime(big ? .16 : .48, t, big ? .22 : .10); duckG.gain.setTargetAtTime(1, t + L * (big ? .80 : .55), .7); }
  if (typeof showHrBanner === 'function') { const o = showHrBanner; showHrBanner = function () { if (PL) PL._hrUp = 1; return o.apply(this, arguments); }; }      // 確定飛出去才響號角，不在擊球瞬間爆雷
  function events(t) {      // 從分數、安打數、半局、三振數的變化判斷，不必改比賽流程
    const g = G; if (g.mode !== 'play' || !g.score) { runs = ''; return; } const r = g.score.join(), h = (g.hits || [0, 0]).join(), hf = g.inning + '.' + g.half, m = mine(); let k = 0; try { for (const tm of g.teams) for (const p of tm.pitchers || []) k += p.kA || 0; } catch (e) { }
    if (!runs) { runs = r; hits = h; half = hf; ks = k; ST.forEach((x, i) => setTimeout(() => need(x), 800 + i * 500)); return; }
    const hr = PL && PL.plan && PL.plan.kind === 'hr' && PL.hrN;
    if (hr) aft = true; else if (g.phase === 'flight') aft = false; if (aft && !hr) { runs = r; hits = h; half = hf; ks = k; return; }      // 全壘打之後到下一球之前：得分、安打不再重複響
    if (hr && PL._hrUp && !PL._stS) { PL._stS = 1; if (m) sting('st_hr', true); } else if (r !== runs && !hr && m && !g.over) sting('st_run'); else if (h !== hits && !hr && m) sting('st_hit'); else if (k > ks && !m && k - ks === 1) sting('st_k'); else if (hf !== half && !g.over) sting('st_chg');
    runs = r; hits = h; half = hf; ks = k;
  }
  let dk = 1, lc = 20000; setInterval(() => {      // 投球到進壘：配樂只退後一點點（約 2 dB）、慢慢回來，不會每一球都一上一下；挑戰／暫停時稍微變悶
    if (!C || !duckG) return; const g = G, t = C.currentTime, p = g.mode === 'play' && !g.over; const k = p ? (g.phase === 'flight' || g.phase === 'inplay' ? .80 : .90) : 1, f = p && (g.phase === 'abs' || g.freeze) ? 2600 : 20000;
    if (k !== dk) { dk = k; stageG.gain.setTargetAtTime(k, t, k < .85 ? .28 : 1.1); } if (f !== lc) { lc = f; lpf.frequency.setTargetAtTime(f, t, .6); }
  }, 60);
  let stageG = { gain: { setTargetAtTime() { } } }; const _init = init; init = function () { const had = C; _init(); if (!had && C) { stageG = C.createGain(); duckG.disconnect(); duckG.connect(stageG); stageG.connect(lpf); } };
  setInterval(() => { try { tick(); } catch (e) { if (!M.err2) { M.err2 = e; console.warn('[score]', e); } } }, 90); M.choose = () => choose(C ? C.currentTime : 0); M.play_ = sting; M.state = () => ({ now: now && { k: now.k, t0: now.t0, at: now.at, g: now.g.gain.value }, duck: duckG && duckG.gain.value, stage: stageG.gain.value });

  /* ── 設定面板：自動／指定一首 ── */
  const list = document.getElementById('audioTracks'), nowEl = document.getElementById('audioNow');
  function set(p) { M.pref = p; try { localStorage.setItem('cpbl_score', p); } catch (e) { } gapTill = 0; label(); }
  function label() { if (!list || !list.firstChild) return; for (const b of list.children) { b.classList.toggle('on', b.dataset.k === M.pref); b.classList.toggle('playing', b.dataset.k === M.cur); } const i = INFO[M.cur]; if (nowEl) nowEl.textContent = i ? `♪ 正在播放：${i[1]}（${i[2]}）` : '♪ 尚未播放'; }
  if (list) {
    list.textContent = ''; for (const k of ['auto', ...LOOPS]) { const i = k === 'auto' ? ['🎼', '情境自動切換', '依場景、攻守、壘況、比分、天氣換曲'] : INFO[k], b = document.createElement('button'); b.type = 'button'; b.className = 'trk'; b.dataset.k = k; b.innerHTML = `<span class="ti">${i[0]}</span><span class="tn"><b>${i[1]}</b><i>${i[2]}</i></span>${k === 'auto' ? '<em class="hot">推薦</em>' : ''}`; list.appendChild(b); }
    list.addEventListener('click', e => { const b = e.target.closest('.trk'); if (!b) return; sndInit(); init(); if (BGM.mute || BGM.vol === 0) { const m = document.getElementById('audioMute'); if (m) m.click(); } set(b.dataset.k); b.blur(); });
    const p = document.getElementById('audioPanel'); if (p) { new MutationObserver(label).observe(p, { attributes: true, attributeFilter: ['class'] }); p.addEventListener('click', () => setTimeout(label, 0)); p.addEventListener('input', () => setTimeout(label, 0)); } label();
  }
  if (SND.ctx) init();
})();
