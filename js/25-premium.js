/* 25-premium.js ｜ v1.5.84 質感升級：解析度、電影感光影、打擊／接球回饋、音效分層、配樂空間感。
   只包裝既有函式，不改物理、亂數與規則；移除 baseball.html 的載入行即可還原。 */
(function () {
  'use strict';
  const low = () => typeof GFX !== 'undefined' && GFX.level === 'low';

  /* ── 畫質：高畫質提高超取樣與貼圖清晰度（卡頓時原有 adaptQuality 仍會自動降載） ── */
  try {
    const H = GFX.T.high;
    H.flD = Math.max(H.flD, 1.8); H.capD = Math.max(H.capD, 2.5); H.capT = Math.max(H.capT, 2.25); H.aniso = 16;
    resize();
  } catch (e) { console.warn('[premium gfx]', e); }

  /* ── 電影感暗角＋暖色頂光（不攔截觸控） ── */
  const cv = document.getElementById('ov');
  const layer = css => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;pointer-events:none;' + css; if (cv) cv.after(d); return d; };
  if (!low()) layer('background:radial-gradient(ellipse at 50% 46%,transparent 66%,rgba(4,10,24,.10) 100%),linear-gradient(180deg,rgba(255,214,150,.05),transparent 30%)');
  const flash = layer('opacity:0;mix-blend-mode:screen;background:radial-gradient(circle at 50% 68%,rgba(255,248,220,.95),rgba(255,190,80,.25) 24%,transparent 55%)');

  /* ── 鏡頭衝擊與震動回饋 ── */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function punch(k, ms) {
    if (calm) return;
    const a = 7 * k, s = 1 + .028 * k;
    const kf = [{ transform: 'none' }, { transform: `scale(${s}) translate(${a}px,${-a * .6}px)`, offset: .12 }, { transform: `scale(${1 + .018 * k}) translate(${-a * .7}px,${a * .4}px)`, offset: .3 }, { transform: `scale(${1 + .008 * k}) translate(${a * .3}px,0)`, offset: .55 }, { transform: 'none' }];
    for (const el of [document.getElementById('ov'), typeof renderer !== 'undefined' && renderer.domElement]) if (el && el.animate) el.animate(kf, { duration: ms, easing: 'ease-out' });
  }
  const buzz = p => { try { if (!SND.mute && navigator.vibrate) navigator.vibrate(p); } catch (e) { } };

  /* ── 擊球：原音之上疊「瞬態脆響＋低頻重量＋看台回聲」 ── */
  if (typeof hitSfx === 'function') {
    const base = hitSfx;
    hitSfx = function (res) {
      base.apply(this, arguments);
      try {
        if (window.__ff) return;
        if (!res || res.bunt || res.tip) { buzz(10); return; }
        const q = Math.max(0, Math.min(1, res.Q == null ? .5 : res.Q)), h = Math.max(0, Math.min(1, ((res.ev || 25) - 20) / 32)), k = q * .5 + h * .5;
        punch(.3 + k, 180 + 200 * k); buzz(k > .7 ? [45, 25, 30] : 22);
        if (k > .55 && !calm) flash.animate([{ opacity: (k - .4) * .9 }, { opacity: 0 }], { duration: 240, easing: 'ease-out' });
      } catch (e) { console.warn('[premium hit]', e); }
    };
  }

  /* ── 投球進手套：皮革「啪」＋掌心悶響＋輕微鏡頭頓挫 ── */
  if (typeof window.flowSfx === 'function') {
    const base = window.flowSfx;
    window.flowSfx = function (n) {
      base.apply(this, arguments);
      try {
        if (n !== 'mitt' || window.__ff) return;
        punch(.22, 150); buzz(14);
      } catch (e) { console.warn('[premium mitt]', e); }
    };
  }

  /* ── 配樂母帶：高頻空氣感＋立體聲寬度＋球場廳堂殘響（跟著原音量／靜音） ── */
  const timer = setInterval(() => {
    if (window.SCORE) { clearInterval(timer); return; }      // v2.1.0：配樂已是混好的音檔（55-score.js）
    if (typeof BGM === 'undefined' || !BGM.bus) return;
    clearInterval(timer);
    try {
      const C = BGM.ctx, chain = (...n) => { n.reduce((a, b) => (a.connect(b), b), BGM.bus).connect(C.destination); };
      const gain = v => { const g = C.createGain(); g.gain.value = v; return g; };
      const filt = (type, f) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; return b; };
      chain(filt('highpass', 6000), gain(.3));
      const len = Math.floor(C.sampleRate * 1.8), ir = C.createBuffer(2, len, C.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
      const cvb = C.createConvolver(); cvb.buffer = ir;
      chain(filt('highpass', 250), cvb, gain(.14));
      if (C.createStereoPanner) for (const [t, p] of [[.011, -.8], [.019, .8]]) { const d = C.createDelay(.1), pan = C.createStereoPanner(); d.delayTime.value = t; pan.pan.value = p; chain(filt('highpass', 300), d, pan, gain(.16)); }
    } catch (e) { console.warn('[premium bgm]', e); }
  }, 500);
})();
