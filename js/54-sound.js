/* ===== 54-sound.js ｜ v2.1.0 音效引擎：真實錄音＋物理模擬素材，取代 08／16／25／27 的即時合成音 =====
   素材在 audio/sfx-data.js（base64，file:// 直接開也能用）。只換聲音，不改判定、物理、畫面回饋。
   聲音分三條線：場內（近、乾、起音銳利）→ 球場空間（看台殘響＋對面看台回音）→ 觀眾（床＋反應，會互相讓位）
   關閉：SOUND.on=false（回到舊音效）。試聽：SOUND.demo('sweet') */
(function () {
  'use strict';
  if (typeof SND === 'undefined' || !window.SFX_DATA) return;
  const S = window.SOUND = { on: true, buf: {}, ready: false, last: {}, log: [] }, D = window.SFX_DATA, R = Math.random, cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const touch = typeof IS_TOUCH !== 'undefined' && IS_TOUCH; let C = null, out = null, hall = null, slap = null, crowdBus = null, muteOld = 0;
  const live = () => S.on && C && SND.on && !window.__ff && C.state === 'running' && !SND.mute && SND.vol > 0;
  const vol = () => SND.mute ? 0 : 1.15 * Math.pow(SND.vol / 70, 1.5);

  /* ── 匯流排 ── */
  function init() {
    if (C || !SND.ctx) return; C = SND.ctx;
    out = C.createGain(); out.gain.value = vol(); const lim = C.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = .0015; lim.release.value = .09; const trim = C.createGain(); trim.gain.value = .8; out.connect(lim); lim.connect(trim); trim.connect(C.destination);      // 只擋峰值，不壓扁擊球的起音
    const len = C.sampleRate * 1.7 | 0, ir = C.createBuffer(2, len, C.sampleRate);      // 球場殘響：高頻先消失，加上三面看台的早期反射
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let a = 0, b = 0; for (let i = 0; i < len; i++) { const t = i / C.sampleRate, k = .55 * Math.exp(-t / .35) + .09; a += (R() * 2 - 1 - a) * k; b += (a - b) * .02; d[i] = (a - b) * Math.exp(-6.9 * t / 1.55) * Math.min(1, t / .008); }
      for (const [t, g] of [[.085, .9], [.17, .7], [.29, .55], [.41, .35]]) { const o = (t + c * .009 + R() * .004) * C.sampleRate | 0; let l = 0; for (let i = 0; i < 700; i++) { l += (R() * 2 - 1 - l) * .35; d[o + i] += l * g * Math.exp(-i / 160); } } }
    const cv = C.createConvolver(); cv.buffer = ir; hall = C.createGain(); const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 190; const wet = C.createGain(); wet.gain.value = .55; hall.connect(hp); hp.connect(cv); cv.connect(wet); wet.connect(out);
    slap = C.createGain(); const dl = C.createDelay(1), f = C.createBiquadFilter(), g = C.createGain(); dl.delayTime.value = .36; f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = .4; g.gain.value = .32; slap.connect(dl); dl.connect(f); f.connect(g); g.connect(out); g.connect(hall);      // 中外野看台彈回來的那一聲
    crowdBus = C.createGain(); crowdBus.connect(out);
    for (const k of ['crowdGain', 'amb']) try { SND[k] && SND[k].disconnect(); } catch (e) { } SND.amb = null;      // 舊的觀眾底噪不再出聲
    load();
  }
  async function load() {
    const first = Object.keys(D).sort((a, b) => (D[a].d.length - D[b].d.length));
    for (const k of first) { try { const s = atob(D[k].d), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); S.buf[k] = await new Promise((ok, no) => { const p = C.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.catch(no); }); D[k].d = ''; } catch (e) { console.warn('[sound]', k, e); } }
    S.ready = true;
  }
  { const a = sfxApplyVol; sfxApplyVol = function () { a(); if (out) out.gain.setTargetAtTime(vol(), C.currentTime, .05); }; }

  /* ── 播放：同一種聲音有多個版本，連續兩次不會一樣 ── */
  const SETS = {}; for (const k of Object.keys(D)) { const m = /^(.*?)(\d+)$/.exec(k); if (m) (SETS[m[1]] = SETS[m[1]] || []).push(k); }
  function pick(n) { const L = SETS[n]; if (!L) return n; let k; do k = L[R() * L.length | 0]; while (L.length > 1 && k === S.last[n]); S.last[n] = k; return k; }
  /** o: v 音量, r 速率, j 隨機音高幅度, hall 殘響量, slap 回音量, pan, at 延遲秒, lp 低通, crowd 走觀眾線 */
  function play(n, o) {
    if (!live()) return null; o = o || {}; const b = S.buf[pick(n)]; if (!b) return null; const t = C.currentTime + (o.at || 0), s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.playbackRate.value = (o.r || 1) * (1 + (R() * 2 - 1) * (o.j == null ? .025 : o.j)); g.gain.value = o.v == null ? 1 : o.v;
    let a = s; if (o.lp) { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; a.connect(f); a = f; } a.connect(g); let e = g; if (o.pan && C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = cl(o.pan, -.85, .85); g.connect(p); e = p; }
    e.connect(o.crowd ? crowdBus : out); for (const [k, d] of [['hall', hall], ['slap', slap]]) if (o[k]) { const q = C.createGain(); q.gain.value = o[k]; e.connect(q); q.connect(d); }
    s.start(t); if (S.log.length < 400) S.log.push([n, +(o.v == null ? 1 : o.v).toFixed(2), +C.currentTime.toFixed(2)]); return { s, g, t, end: t + b.duration / s.playbackRate.value };
  }
  const _v = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  function where(p) {      // 依鏡頭距離決定大小、悶度與殘響，依畫面左右決定方位
    try { const d = camera.position.distanceTo(p); _v.copy(p).project(camera); const k = cl(13 / Math.max(13, d), .2, 1); return { v: .25 + .75 * k, pan: _v.z < 1 ? _v.x * .55 : 0, lp: k > .8 ? 0 : 2600 + 9000 * k, hall: .15 + .5 * (1 - k) }; } catch (e) { return { v: 1, pan: 0, lp: 0, hall: .2 }; }
  }
  const at = (n, p, v, o) => { const w = where(p); return play(n, Object.assign({}, w, o, { v: w.v * v })); }, ball = () => ballMesh.position, plate = { x: 0, y: 1, z: 0 };

  /* ── 擊球 ── */
  function batKind(r) {
    if (r.broken) return 'broken'; if (r.bunt) return r.tip ? 'tip' : 'bunt'; if (r.tip) return 'tip';
    const q = cl(r.Q == null ? .5 : r.Q, 0, 1), bp = r.bp || 0, s = Math.abs(r.s || 0);
    if (q > .72 && !r.marginal && Math.abs(bp) < .34 && s < .5) return 'sweet';      // bp：正＝靠握把、負＝靠棒頭（04 檔）
    if (bp > .6) return 'handle'; if (bp < -.56) return 'end'; if (q < .3) return r.ang > 48 || r.ang < -8 ? 'top' : bp > 0 ? 'handle' : 'end';
    if (s > .55 || r.ang > 52 || r.ang < -14) return 'top'; return 'good';
  }
  function hit(r) {
    const k = batKind(r), ev = r.ev || 28, h = cl((ev - 20) / 30, 0, 1), P = { x: cl(r.px || 0, -1.6, 1.6), y: 1, z: 0 }, pan = P.x * .12; S.hit = { k, t: C.currentTime };
    duck(.45, k === 'sweet' ? .5 : .25);
    // v2.2.0 木棒聲：音高固定在木頭的範圍（±1.5%）、殘響和回音放輕，聽起來是「叩」一聲乾脆的木棒，不拖尾、不帶管子的共鳴
    if (k === 'tip') return play('tip', { v: .48, pan, j: .04, hall: .06 });
    if (k === 'bunt') return play('bunt', { v: .55 + .18 * h, pan, j: .03, hall: .08 });
    if (k === 'broken') { play('broken', { v: .92, pan, hall: .18, slap: .04 }); return; }
    if (k === 'sweet') { play('sweet', { v: .92 + .20 * h, r: 1.01 - .03 * h, pan, j: .015, hall: .12 + .14 * h, slap: .04 + .16 * h }); if (h > .55) play('good', { v: .26 * h, r: .92, pan, j: .01, lp: 1800 }); return; }      // 越強：越厚實，外野看台輕輕回一聲
    if (k === 'good') return play('good', { v: .74 + .22 * h, r: 1.02 - .03 * h, pan, j: .02, hall: .09 + .08 * h, slap: .02 + .07 * h });
    return play(k, { v: .62 + .18 * h, pan, j: .03, hall: .07 + .04 * h });
  }
  const quiet = (f, self, a) => { const o = SND.on; SND.on = false; try { return f.apply(self, a); } finally { SND.on = o; } };      // 舊函式仍要跑（裡面有畫面震動、定格），但不出聲
  const use = () => S.on && C && Object.keys(S.buf).length > 30;
  { const o = hitSfx; hitSfx = function (r) { if (!use()) return o.apply(this, arguments); quiet(o, this, arguments); if (!window.__ff && r) { muteOld = C.currentTime + .22; hit(r); } }; }
  for (const n of ['hitFeel', 'hitFeel2']) { const o = window[n]; if (typeof o === 'function') window[n] = function () { return use() ? quiet(o, this, arguments) : o.apply(this, arguments); }; }

  /* ── 舊程式直接呼叫的合成音：對應到新素材，其餘小聲音保留 ── */
  { const o = noiseBurst; noiseBurst = function (d, f, q, g, t, dest) {
      if (!use()) return o.apply(this, arguments); if (C.currentTime < muteOld) return;
      if (d >= 1.5 && f < 200) { S.thA = C.currentTime; return play(g > .5 ? 'thunder' : 'thunderF', { v: .5 + g * .5, j: .08 }); } if (S.thA && C.currentTime - S.thA < .1) return;      // 打雷
      if (d === .1 && f === 240) return play('batdrop', { v: .5, hall: .15 }); if (d === .06 && f === 380) return play('batdrop', { v: .28, hall: .1 });      // 摔棒／放下球棒
      if (d === .07 && f === 3200) { muteOld = C.currentTime + .1; return play('broken', { v: .6, r: 1.1, hall: .2 }); }
      if (d === .22 && f === 520 || d === .14 && f === 1100 && g < .2) return;      // 揮空已有完整的破風聲
      return o.apply(this, arguments); }; }
  for (const n of ['tone', 'ring']) { const o = window[n]; if (typeof o === 'function') window[n] = function () { if (use() && C.currentTime < muteOld) return; return o.apply(this, arguments); }; }

  /* ── 投球：出手（指尖搓線）→ 球飛近（縫線嘶聲，越快越尖）→ 進手套 ── */
  if (typeof releasePitch === 'function') { const o = releasePitch; releasePitch = function (pt) {
      if (!use()) return o.apply(this, arguments); const mine = typeof PT !== 'undefined' && PT === pt, r = quiet(o, this, arguments); if (!mine || window.__ff || !pt.kmh || !(pt.T > 0)) return r;
      const p = cl((pt.kmh - 108) / 46, 0, 1); play('rel', { v: .22 + .16 * p, r: .94 + .12 * p, hall: .2 }); const n = p > .66 ? 'flyF' : p > .3 ? 'flyM' : 'flyS', rt = cl(.5 / pt.T, .72, 1.35), s = play(n, { v: .20 + .26 * p, r: rt, j: 0, at: Math.max(0, pt.T - .5 / rt) }); S.fly = s; duck(.72, pt.T); return r; }; }
  const cutFly = () => { const f = S.fly; S.fly = null; if (f && C.currentTime < f.end) try { f.g.gain.cancelScheduledValues(C.currentTime); f.g.gain.setTargetAtTime(0, C.currentTime, .008); } catch (e) { } };
  function mitt(v) {
    if (!once('mitt', .09)) return;      // 同一球會被判定與接球各叫一次
    const pt = typeof PT !== 'undefined' ? PT : null, b = ball(), pitch = pt && pt.tm && pt.t >= pt.T - .02 && Math.abs(b.z) < 3; cutFly();
    if (pitch) { const p = cl((pt.kmh - 112) / 42, 0, 1), n = p > .66 ? 'mittF' : p > .28 ? 'mittM' : 'mittS'; return play(n, { v: (.70 + .34 * p) * Math.min(1, v + .2), r: 1.05 - .08 * p, j: .03, hall: .14 + .24 * p, slap: .12 * p }); }      // 快速球：清脆爆裂、全場聽得到；變化球：悶一點
    return v < .25 ? play('toss', { v: .35, lp: 2200 }) : v < .65 ? at('toss', b, .75, { j: .06 }) : at('glove', b, .85, { j: .06 });
  }

  /* ── 觀眾：同一時間只留最大的那一波，小反應會讓位；主場球迷比客隊熱情 ── */
  const LV = { cheerS: 1, cheerM: 2, cheerB: 3, cheerH: 4 }; let wave = null;
  const homeBat = () => typeof G !== 'undefined' && G.half === 1;
  function roar(n, v, at_) { const l = LV[n], t = C.currentTime; if (wave && t < wave.until + 4 && l <= wave.l) return; if (wave && t < wave.until) { try { wave.s.g.gain.setTargetAtTime(0, t, .25); } catch (e) { } } const s = play(n, { v, j: .03, crowd: 1, at: at_ }); if (s) wave = { l, s, until: t + (s.end - t) * .55 }; return s; }
  const once = (k, gap) => { const t = C.currentTime; if (S['_' + k] && t - S['_' + k] < gap) return false; S['_' + k] = t; return true; };
  function cheer(v) { roar(v < .8 ? 'cheerS' : v < 1.7 ? 'cheerM' : v < 2.4 ? 'cheerB' : 'cheerH', cl(.42 + .2 * v, .4, .95) * (homeBat() || v >= 2.4 ? 1 : .8)); }
  function duck(k, d) { if (!crowdBus) return; const t = C.currentTime, g = crowdBus.gain; g.cancelScheduledValues(t); g.setTargetAtTime(k, t, .03); g.setTargetAtTime(1, t + d, .18); }      // 擊球瞬間觀眾聲讓一下，球棒的聲音才乾淨
  S.react = function (k) { if (!use() || !live()) return; if (k === 'rise' && once('rise', 2)) { S.rise = play('rise', { v: .6, crowd: 1, j: .04 }); } else if (k === 'groan' && once('groan', 2.5)) play('groan', { v: .55, crowd: 1, j: .05 }); else if (k === 'gasp' && once('gasp', 1.5)) play('gasp', { v: .5, crowd: 1, j: .06 }); };

  { const o = window.flowSfx; window.flowSfx = function (n, v) {
      if (!use()) return o.apply(this, arguments); if (window.__ff) return; v = v || 1;
      switch (n) {
        case 'mitt': quiet(o, this, arguments); if (SND.on) mitt(v); return;
        case 'whiff': cutFlySoon(); play('whiff', { v: .75, hall: .12 }); return;
        case 'swing': play('swing', { v: .5 * v, j: .06 }); return;
        case 'throw': at('arm', ball(), .55 * v, { j: .08 }); return;
        case 'pick': at('toss', ball(), .6 * v, { j: .1 }); play('arm', { v: .2 * v }); return;
        case 'bounce': at(Math.hypot(ball().x, ball().z + 20) < 46 ? 'dirt' : 'grass', ball(), .55 * v, { j: .08 }); return;
        case 'wall': if (S.hit && S.hit.k === 'broken' && C.currentTime - S.hit.t < .5) return; if (typeof PL !== 'undefined' && PL && PL.sim && PL.sim.wallHit && Math.abs(PL.t - PL.sim.wallT) < .15) { at('wall', ball(), 1.25, { hall: .6, j: .05 }); S.react('gasp'); } else play('thud', { v: .7 * v, hall: .2 }); return;
        case 'strike': if (once('clap', 1.5) && R() < .7) play('clapS', { v: .28, crowd: 1 }); return;
        case 'ball': return;
        case 'out': if (v < .75) { play('thud', { v: .2, lp: 900 }); return; } if (once('clap', 1.5)) play('clapM', { v: homeBat() ? .26 : .42, crowd: 1 }); return;
        case 'outcall': return;
        case 'cheer': cheer(v); return;
        case 'hitfan': cheer(v >= 2 ? 2 : 1.4); return;
        case 'hrfan': roar('cheerH', .95); play('whis', { v: .4, crowd: 1, at: 1.2 }); return;
        case 'jingle': roar('cheerB', .8); play('clapM', { v: .5, crowd: 1, at: .6 }); return;
        case 'whistle': if (typeof G !== 'undefined' && G.mode !== 'play') ui('uiOk'); else if (once('whis', 4)) play('whis', { v: .16 * v, crowd: 1, j: .1 }); return;
        case 'boom': if (!once('boom', .28 + R() * .3)) return; play('boom', { v: .7 * v, j: .12, crowd: 1, pan: R() - .5 }); return;
        case 'crackle': if (!once('crk', .45 + R() * .5)) return; play('crackle', { v: .45 * v, j: .12, crowd: 1, pan: R() - .5 }); return;
        case 'hit': case 'meet': play('good', { v: .6 * v, hall: .2 }); return;
      } return o.apply(this, arguments); }; }
  function cutFlySoon() { S.fly = S.fly; }
  const over = (n, f) => { const o = window[n]; if (typeof o === 'function') window[n] = function () { if (!use()) return o.apply(this, arguments); if (!window.__ff && SND.on) return f.apply(this, arguments); }; };
  over('crowdRoar', v => cheer(v || 1)); over('crowdGroan', v => { if ((v || 1) >= .6) S.react('groan'); }); over('crowdGasp', v => S.react('gasp'));
  over('applause', (d, v) => { if (once('app', 1.2)) play(d > 2 || v > 1 ? 'clapM' : 'clapS', { v: cl(.3 + .18 * (v || 1), .2, .65), crowd: 1 }); });
  over('hitFanfare', n => cheer(n >= 2 ? 2 : 1.4)); over('hrFanfare', () => roar('cheerH', .95)); over('hornSeq', () => { }); over('cheerDrums', () => { });
  over('bounceSfx', b => { const k = cl((b.v || 8) / 24, .12, 1), dirt = typeof FIELD_K !== 'undefined' && Math.hypot(b.x, b.z + 14 * FIELD_K) < 24 * FIELD_K; at(dirt ? 'dirt' : 'grass', { x: b.x, y: .1, z: b.z, distanceTo: 0 }, .3 + .75 * k, { r: 1.12 - .2 * k, j: .06 }); });
  over('crowdAmbTick', () => { });
  over('solidThump', () => { }); over('solidKnock', () => { }); over('woodCrack', () => { });

  /* ── 高飛球：全場「喔～～」跟著球上升；被接殺時嘆氣 ── */
  if (typeof launchBall === 'function') { const o = launchBall; launchBall = function (r) { const x = o.apply(this, arguments); try { if (use() && !window.__ff && PL && !PL.foul && !r.bunt) { const pl = PL, far = (pl.dist || 0) / (typeof FIELD_K !== 'undefined' ? FIELD_K : 1); if (r.ang > 18 && far > 82) setTimeout(() => { if (PL === pl) S.react('rise'); }, 420); else if (r.ang < 18 && r.ang > 4 && r.ev > 38) setTimeout(() => { if (PL === pl) S.react('gasp'); }, 120); } } catch (e) { } return x; }; }
  if (typeof flowOnCatch === 'function') { const o = flowOnCatch; flowOnCatch = function (f, pl) { const x = o.apply(this, arguments); try { if (use() && pl && pl.kind === 'fb' && homeBat()) setTimeout(() => S.react('groan'), 180); } catch (e) { } return x; }; }

  /* ── 每 0.1 秒：環境底聲（人群、雨、風、蟲鳴）、滑壘、整齊拍手 ── */
  const loops = {}; function loop(n, v, tc) {
    let L = loops[n]; if (!L) { if (v < .004 || !S.buf[n] || !D[n].l) return; const s = C.createBufferSource(), g = C.createGain(); s.buffer = S.buf[n]; s.loop = true; s.loopStart = .12; s.loopEnd = .12 + D[n].l; g.gain.value = 0; s.connect(g); g.connect(n === 'bed' ? crowdBus : out); s.start(0, .12 + R() * (D[n].l - .2)); L = loops[n] = { s, g, v: 0 }; }
    if (Math.abs(L.v - v) > .003) { L.v = v; L.g.gain.cancelScheduledValues(C.currentTime); L.g.gain.setTargetAtTime(v, C.currentTime, tc || .8); } else if (v < .004) { const q = L; delete loops[n]; setTimeout(() => { try { q.s.stop(); q.g.disconnect(); } catch (e) { } }, 4000); }
  }
  let clapAt = 0;
  setInterval(() => {
    if (!C) { if (SND.ctx) init(); return; } if (!use() || document.hidden) return;
    try {
      const g = G, pl = g.mode === 'play', w = g.wxOn !== false && g.wx && !g.wx.off ? g.wx : null, dome = !!(w && w.dome), rain = w && !dome ? g.rain || 0 : 0, hype = typeof crowdCheer === 'function' ? crowdCheer.v || 0 : 0, title = g.mode === 'title'; if (window.__ff) { for (const n in loops) loop(n, 0, .1); return; }
      const on = (g.on || []).filter(Boolean).length, tense = pl && (on === 3 || (g.on && (g.on[1] || g.on[2]) && g.outs === 2) || (g.balls === 3 && g.strikes === 2)), hush = pl && (g.phase === 'windup' || g.phase === 'flight');
      loop('bed', pl ? cl(.13 + .05 * on + (tense ? .06 : 0) + .1 * Math.min(1.5, hype) - (hush ? .05 : 0), .08, .42) : title ? .05 : 0, hush ? .3 : .9);
      loop('rain', pl && rain > .03 ? .12 + .55 * rain : 0, 1.5); loop('wind', pl && w && !dome && (w.spd || 0) > 7 ? cl((w.spd - 6) * .035, 0, .3) : 0, 2); loop('cricket', (pl && g.night && !dome && rain < .05 && !tense) ? .022 : 0, 3);
      if (!pl) return; const t = C.currentTime;
      if (tense && g.phase === 'pre' && t > clapAt && !(wave && t < wave.until)) { clapAt = t + 1.818; play('rclap', { v: .36, crowd: 1, j: 0 }); }      // 關鍵時刻：全場整齊拍手
      if (typeof E !== 'undefined' && E.runners) for (const r of E.runners) { const a = r.rig && r.rig.anim, s = a && (a.name === 'slide' || a.name === 'hdive'); if (s && r._slS !== a) { r._slS = a; at('slide', r.rig.root.position, .8, { j: .08 }); } }
      if (typeof E !== 'undefined' && E.F) for (const k in E.F) { const f = E.F[k], a = f && f.rig && f.rig.anim; if (a && (a.name === 'dive' || a.name === 'slidecatch') && f._dvS !== a) { f._dvS = a; at('slide', f.rig.root.position, .55, { r: 1.15, lp: 2600 }); } }
    } catch (e) { if (!S.err) { S.err = e; console.warn('[sound]', e); } }
  }, 100);

  /* ── 介面：點按聲（比賽中的揮棒／投球按鈕不出聲） ── */
  function ui(n) { play(n, { v: .5, j: 0 }); } S.ui = ui;
  document.addEventListener('click', e => { if (!use()) return; const b = e.target.closest && e.target.closest('button,.pillb,.card,.trk,.tmB,[role=button]'); if (!b || b.disabled) return; if (typeof G !== 'undefined' && G.mode === 'play' && !b.closest('#audioPanel,#sub,#actMore,#result,#saveDlg,#careerDlg')) return; if (b.dataset.snd) return;
    const s = (b.id + ' ' + b.className + ' ' + b.textContent).slice(0, 80); ui(/close|✕|返回|取消|back/i.test(s) ? 'uiBack' : /\bgo\b|start|開始|確定|出賽|tmPlay/i.test(s) ? 'uiOk' : 'uiTap'); }, true);

  /* ── 設定面板：音效試聽 ── */
  const DEMO = { sweet: ['💥 甜蜜點', () => hit({ Q: .95, ev: 48, ang: 26 })], good: ['🏏 一般擊中', () => hit({ Q: .55, ev: 34, ang: 12 })], weak: ['🖐 打在握把', () => hit({ Q: .2, ev: 22, ang: 5, bp: .8 })], bunt: ['🤏 短打', () => hit({ bunt: 1, ev: 22 })], tip: ['⚡ 擦棒', () => hit({ tip: 1 })], broken: ['🪵 斷棒', () => hit({ broken: 1, ev: 26 })], mf: ['🧤 快速球進手套', () => play('mittF', { v: 1, hall: .36, slap: .12 })], ms: ['🧤 變化球進手套', () => play('mittS', { v: .8, hall: .16 })], whiff: ['💨 揮空', () => play('whiff', { v: .75, hall: .12 })], hr: ['📣 全場歡呼', () => roar('cheerB', .8)] };
  S.demo = k => { sndInit(); init(); if (DEMO[k]) DEMO[k][1](); }; S.hit_ = hit; S.batKind = batKind; S.play = play;
  const row = document.getElementById('sfxVol'), host = row && row.closest('.ap-r');
  if (host) { const d = document.createElement('div'); d.className = 'sfxDemo'; d.innerHTML = Object.keys(DEMO).map(k => `<button type="button" data-snd="${k}">${DEMO[k][0]}</button>`).join(''); host.after(d); d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { wave = null; S.demo(b.dataset.snd); b.blur(); } }); }
  if (SND.ctx) init();
})();
