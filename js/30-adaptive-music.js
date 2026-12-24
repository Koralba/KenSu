/* v1.7.1 情境組曲：全程同一首歌（C 大調／A 小調、同一條時間軸、同一個主題節奏）
   情境改變時：配器音量每個 16 分音符緩緩靠攏、速度每小節最多變 3 BPM、和聲走到樂句交界才換；沒有整首切換 */
(function () {
  if (typeof BGM === 'undefined' || typeof bgmTick !== 'function') return;
  //          速度  鼓  踩鈸  貝斯 銅管 琶音 弦樂 主旋律 明亮度  和弦（音階級數）
  const mk = (n, bpm, drum, hat, bass, brass, arp, pad, lead, cut, prog) => ({ n, bpm, v: { drum, hat, bass, brass, arp, pad, lead, cut }, prog });
  const A = [0, 4, 5, 3, 0, 4, 3, 4], B = [3, 2, 1, 0, 3, 2, 1, 4], T = [5, 5, 3, 4, 5, 5, 3, 2], H = [3, 4, 2, 5, 3, 4, 0, 0];
  const M = {
    day:   mk('晴天輕快', 122, .8, .7, .8, 0, .25, .5, 1, 3200, A),
    day2:  mk('午後律動', 118, .7, .8, .8, 0, .45, .5, .85, 3000, A),
    night: mk('夜間球場', 108, .5, .5, .7, 0, .5, .8, .8, 2300, B),
    rain:  mk('細雨', 96, .1, .35, .45, 0, 1, .9, .6, 1700, B),
    storm: mk('風雨交加', 118, .85, .5, 1, .35, .7, 1, .55, 2100, T),
    windy: mk('風起', 114, .5, .6, .7, 0, .8, .8, .75, 2600, B),
    clear: mk('雨過天晴', 112, .5, .5, .65, .2, .7, .9, 1, 3400, A),
    tense: mk('關鍵時刻', 132, .9, 1, 1, .15, .5, .65, .65, 2500, T),
    epic:  mk('逆轉時刻', 134, 1, .8, 1, 1, .35, 1, 1, 3800, H),
    win:   mk('勝利', 122, .85, .7, .85, .8, .3, .8, 1, 3600, A)
  };
  // 主題：每個數字＝相對和弦根音的音階級數（. 為延音／休止），因此換任何和聲都協和
  const THEME = ['0.2.4.2.', '4..2.0..', '2.4.7.4.', '4.2.....', '0.2.4.7.', '7..4.2..', '4.5.4.2.', '1...4...'];
  const SCALE = [0, 2, 4, 5, 7, 9, 11];
  const midi = d => 60 + 12 * Math.floor(d / 7) + SCALE[((d % 7) + 7) % 7];
  const near = (m, c) => { while (m - c > 6) m -= 12; while (c - m > 6) m += 12; return m; };      // 就近配置聲部，和弦銜接不跳動
  let on = true; try { on = localStorage.getItem('cpbl_bgm_auto') !== '0'; } catch (e) { }
  let cur = null, want = '', wantAt = 0, since = 0, epicUntil = 0, clearUntil = 0, wasRain = false, lead = 0, led = 0, game = '';
  let out = null, step = 0, next = 0, bpm = 120, prog = A, lastLead = 74, lift = 0;
  const now_ = {};
  const playing = () => on && typeof G !== 'undefined' && G && G.score && (G.mode === 'play' || (G.mode === 'over' && G.over));

  function mood(now) {
    if (G.over) return 'win';
    const d = Math.sign(G.score[1] - G.score[0]), tag = G.inning + ':' + G.score[0] + G.score[1];
    if (G.inning === 1 && G.score[0] + G.score[1] === 0 && game !== tag) { lead = led = epicUntil = clearUntil = 0; wasRain = false; }
    game = tag;
    if (d !== lead) {      // 曾落後的一方追平或超前
      if (led && d !== led) epicUntil = now + 40;
      lead = d; if (d) led = d;
    }
    const out = !G.wxOn || !G.wx || G.wx.dome || G.wx.off, rain = out ? 0 : (G.rain || 0);
    if (rain > .05) wasRain = true; else if (wasRain && rain < .02) { wasRain = false; clearUntil = now + 45; }
    if (now < epicUntil) return 'epic';
    const on3 = G.on || [], risp = on3[1] || on3[2], late = G.inning >= (G.innings || 9) - 1, close = Math.abs(G.score[0] - G.score[1]) <= 2;
    if ((late && close) || (on3[0] && on3[1] && on3[2]) || (risp && (G.outs === 2 || (G.balls === 3 && G.strikes === 2)))) return 'tense';
    if (rain > .35) return 'storm';
    if (rain > .05) return 'rain';
    if (!out && G.wx.spd > 8) return 'windy';
    if (now < clearUntil) return 'clear';
    return G.night ? 'night' : (G.inning % 2 ? 'day' : 'day2');
  }

  function tone(wave, m, t, dur, vol, att, cut, detune) {
    if (vol < .002) return;
    const C = BGM.ctx, o = C.createOscillator(), g = C.createGain(), f = C.createBiquadFilter();
    o.type = wave; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); o.detune.value = detune || 0; f.type = 'lowpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setTargetAtTime(0, t + Math.max(att, dur * .6), dur * .18);
    o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur * 1.6);
  }
  function hit(type, t, vol) {
    if (vol < .004) return;
    const C = BGM.ctx, g = C.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + (type === 'h' ? .05 : .17));
    g.connect(out);
    if (type === 'k') { const o = C.createOscillator(); o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(46, t + .13); o.connect(g); o.start(t); o.stop(t + .2); return; }
    const s = C.createBufferSource(), f = C.createBiquadFilter(); s.buffer = BGM.noise;
    f.type = type === 'h' ? 'highpass' : 'bandpass'; f.frequency.value = type === 'h' ? 7600 : 1700;
    s.connect(f); f.connect(g); s.start(t, Math.random() * .5); s.stop(t + .2);
  }
  function play(t) {
    const m = M[cur], i = step % 16, bar = Math.floor(step / 16);
    for (const k in m.v) now_[k] += (m.v[k] - now_[k]) * .035;      // 約兩小節走完大部分變化
    if (i === 0) {
      bpm += Math.max(-3, Math.min(3, m.bpm - bpm));
      if (prog !== m.prog && (bar % 4 === 0 || ((cur === 'epic' || cur === 'win') && bar % 2 === 0))) prog = m.prog;
    }
    const v = now_, r = prog[bar % 8], root = midi(r), d = 15 / bpm, third = midi(r + 2), fifth = midi(r + 4);
    const turning = prog !== m.prog && bar % 4 === 3;      // 換和聲前一小節：輕輕的過門
    if (i === 0) for (const n of [root, third, fifth]) { const p = near(n, 62); tone('triangle', p, t, d * 16, .04 * v.pad, d * 4, v.cut * .7, -5); tone('sawtooth', p, t, d * 16, .009 * v.pad, d * 6, v.cut * .45, 6); }
    if (i % 4 === 0 || (i % 2 === 0 && v.bass > .9)) tone('triangle', near(root, 43) + (i === 8 ? 7 : 0), t, d * (v.bass > .9 ? 1.8 : 3.2), .15 * v.bass, .012, 800);
    const ch = THEME[bar % 8][i / 2];
    if (i % 2 === 0 && ch !== '.') {
      let n = midi(r + +ch); n = near(n, Math.max(69, Math.min(79, lastLead))); lastLead = n;
      const len = THEME[bar % 8][i / 2 + 1] === '.' ? 4.5 : 2.4;
      tone('triangle', n, t, d * len, .085 * v.lead, .02, v.cut); tone('square', n, t, d * len, .012 * v.lead, .03, v.cut * .8, 7);
      if (v.brass > .05) for (const x of [n - 12, near(third, n - 7)]) tone('sawtooth', x, t, d * len, .024 * v.brass, .06, v.cut * .6);
    }
    if (i % 2 === 1) tone('sine', near([root, fifth, third, fifth][(i >> 1) % 4], 81), t, d * 2.2, .034 * v.arp, .008, 4000);
    if (i === 0 || i === 8 || (i === 10 && v.drum > .8)) hit('k', t, .3 * v.drum);
    if (i === 4 || i === 12) hit('s', t, .11 * v.drum);
    if (i % 2 === 0) hit('h', t, (i % 4 ? .05 : .028) * v.hat); else if (v.hat > .9) hit('h', t, .018 * v.hat);
    if (turning && i >= 8 && i % 2 === 0) hit('s', t, .012 * (i - 6));
    step++;
  }
  function begin(t) {
    out = BGM.ctx.createGain(); out.gain.value = 0; out.connect(BGM.bus); out.gain.setTargetAtTime(1, t, 1);
    step = 0; next = t + .15; bpm = M[cur].bpm; prog = M[cur].prog; Object.assign(now_, M[cur].v);
  }

  const old = bgmTick;
  bgmTick = function () {
    const C = BGM.ctx; if (!C || C.state !== 'running' || !BGM.bus) return;
    const t = C.currentTime, ch = BGM.ch;
    if (playing()) {
      if (ch && !ch._hush) { ch._hush = true; ch.out.gain.cancelScheduledValues(t); ch.out.gain.setTargetAtTime(0, t, 1); }
      const w = mood(t); if (w !== want) { want = w; wantAt = t; }
      const urgent = w === 'epic' || w === 'win';
      if (w !== cur && (!cur || (t - wantAt > (urgent ? .2 : 2.5) && (urgent || t - since > 10)))) { cur = w; since = t; label(); }
      if (!out) begin(t);
      if (next < t - .2) next = t + .05;
      while (next < t + .35) { if (!BGM.mute && BGM.vol > 0) play(next); else step++; next += 15 / bpm; }
    } else {
      if (ch && ch._hush) { ch._hush = false; ch.out.gain.cancelScheduledValues(t); ch.out.gain.setTargetAtTime(BGM_TRACKS[BGM.track].trim, t, 1); BGM.step = 0; BGM.t0 = t + .2; }
      if (out) { const o = out; out = null; o.gain.cancelScheduledValues(t); o.gain.setTargetAtTime(0, t, .7); setTimeout(() => o.disconnect(), 4000); cur = null; want = ''; label(); }
      old();
    }
  };
  if (BGM.timer) { clearInterval(BGM.timer); BGM.timer = setInterval(bgmTick, 100); }
  if (typeof window !== 'undefined') window.AMB = { mood: () => cur };

  let btn = null;
  function label() { if (btn) { btn.querySelector('i').textContent = !on ? '關閉中，使用下方選的曲目' : cur ? '現在：' + M[cur].n : '比賽中依戰況與天氣自動切換'; btn.querySelector('em').textContent = on ? '開' : '關'; } }
  const set = v => { on = v; try { localStorage.setItem('cpbl_bgm_auto', v ? '1' : '0'); } catch (e) { } label(); };
  const list = typeof document !== 'undefined' && document.getElementById('audioTracks');
  if (list) {
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'trk';
    btn.innerHTML = '<span class="ti">🎼</span><span class="tn"><b>情境配樂</b><i></i></span><em class="hot"></em>';
    btn.addEventListener('click', () => { set(!on); btn.blur(); });
    list.addEventListener('click', e => { const b = e.target.closest('.trk'); if (b && b !== btn) set(false); });
    list.prepend(btn); label();
  }
})();
