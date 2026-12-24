'use strict';
/* v1.5.98：擊球更扎實（只改回饋，不改判定與球的物理）。要還原：SOLID.on=false
   ①重低音與擊球同一瞬間 ②定格時球棒和打者跟著震 ③定格後揮棒先「吃住」球再甩出去 ④鏡頭改成單一方向的一記 */
const SOLID = { on: true, t: 0, len: 0, amp: 0, drag: 0, base: null };
const solidCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function solidThump(F, hard) {
  const C = SND.ctx; if (!C || !SND.on || window.__ff) return;
  const t = C.currentTime, k = .3 + F * .7;
  const hit = (f0, f1, dur, vol) => {
    const o = C.createOscillator(), g = C.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(SND.master); o.start(t); o.stop(t + dur + .02);
  };
  hit(165, 52, .11 + hard * .06, (.35 + hard * .25) * k);      // 胸口的「碰」
  hit(390, 190, .045, .22 * k);                                // 木頭實心
}
function solidRestore() {
  const b = SOLID.base; if (!b) return; SOLID.base = null;
  b.root.position.x = b.x; if (b.bat) b.bat.rotation.z = b.z;
}
batRecoil = function (res) {
  const el = $('gl'); if (!el || !el.animate || window.__ff || solidCalm()) return;
  const F = contactFeel(res), hard = clamp((res.ev - 20) / 32, 0, 1), k = (.2 + F * .8) * (.45 + hard * .55);
  const dx = -clamp((res.vx || 0) / 30, -1, 1) * 9 * k, dy = 11 * k;
  el.animate([{ transform: `translate(${dx}px,${dy}px) scale(${1 + .04 * k})` }, { transform: `translate(${-dx * .2}px,${-dy * .2}px) scale(${1 + .012 * k})`, offset: .45 }, { transform: 'none' }], { duration: 130 + hard * 70, easing: 'cubic-bezier(.2,.8,.3,1)' });
};
{ const feel = hitFeel2;
  hitFeel2 = function (res) {
    feel.apply(this, arguments);
    if (!SOLID.on || !res || res.bunt || res.tip || window.__ff) return;
    const F = contactFeel(res), hard = clamp((res.ev - 20) / 32, 0, 1);
    solidThump(F, hard);
    CAMC.shake = Math.min(CAMC.shake || 0, .04 + F * .07);      // 減少亂晃
    if (vsOn()) return;      // 連線對戰不動時間軸
    HS = clamp(.04 + F * .08 + hard * .045, .04, .165);      // 原本最長 0.34 秒，太久會像卡住
    solidRestore();
    SOLID.t = 0; SOLID.len = HS; SOLID.amp = solidCalm() ? 0 : .5 + (1 - F) * .8; SOLID.drag = .06 + F * .08;
  };
}
{ const st = step;
  step = function (dt) {
    const rg = E.bat && E.bat.rig;
    if (HS > 0 && SOLID.len > 0 && SOLID.amp && rg && rg.root) {
      if (!SOLID.base) { const bat = rg.batTilt; SOLID.base = { root: rg.root, x: rg.root.position.x, bat, z: bat ? bat.rotation.z : 0 }; }
      SOLID.t += dt;
      const b = SOLID.base, w = Math.cos(SOLID.t * 188) * SOLID.amp * Math.max(0, 1 - SOLID.t / SOLID.len);
      b.root.position.x = b.x + w * .022; if (b.bat) b.bat.rotation.z = b.z + w * .05;
    } else { solidRestore(); if (HS <= 0) SOLID.len = 0; }
    return st.apply(this, arguments);
  };
  const rs = rigStep;
  rigStep = function (r, dt) {
    if (SOLID.drag > 0 && E.bat && r === E.bat.rig) { SOLID.drag -= dt; return rs.call(this, r, dt * .45); }
    return rs.apply(this, arguments);
  };
}

/* v1.5.99：木頭「叩」聲。三個木質共鳴＋極短敲擊瞬態＋一次很輕的球場回音 */
function knockSamples(sr, F) {
  const n = sr * .22 | 0, d = new Float32Array(n), modes = [[640, .034, 1], [1090, .022, .7], [1880, .011, .38], [285, .042, .55]];
  let seed = 7, peak = 1e-6;
  for (let i = 0; i < n; i++) {
    const t = i / sr; seed = (seed * 16807) % 2147483647;
    let x = (seed / 1073741824 - 1) * 1.3 * Math.exp(-t / .0012);      // 「喀」的起音
    for (const [f, tau, a] of modes) x += Math.sin(6.2832 * f * (t + .0004 * Math.exp(-t / .004))) * a * Math.exp(-t / (tau * (.6 + F * .5)));
    d[i] = Math.tanh(x * 1.25) * Math.min(1, i / 8) * Math.min(1, (n - i) / 500); peak = Math.max(peak, Math.abs(d[i]));
  }
  for (let i = 0; i < n; i++) d[i] /= peak;
  return d;
}
function solidKnock(F) {
  const C = SND.ctx; if (!C || !SND.on || window.__ff || F < .25) return;
  const d = knockSamples(C.sampleRate, F), b = C.createBuffer(1, d.length, C.sampleRate); b.getChannelData(0).set(d);
  const vol = Math.min(1.1, sfxGainVal() * 1.2) * (.45 + F * .5);
  for (const [delay, v, cut] of [[0, 1, 12000], [.095, .13, 1800]]) {
    const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = vol * v;
    s.connect(f); f.connect(g); g.connect(C.destination); s.start(C.currentTime + delay);
  }
}
{ const th = solidThump; solidThump = function (F, hard) { th(F, hard); solidKnock(F); }; }

/* 背景音樂：母帶等化、立體合唱、樂器泛音層、力度與時間的細微起伏。曲目與旋律不變 */
{ const chain = bgmChain;
  bgmChain = function (o) {
    const r = chain(o), C = BGM.ctx;
    const eq = (type, f, gain, q) => { const n = C.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; if (q) n.Q.value = q; return n; };
    const low = eq('lowshelf', 110, 2), mud = eq('peaking', 340, -2.5, .9), air = eq('highshelf', 6500, 3), trim = C.createGain();
    trim.gain.value = .9; r.out.disconnect(); r.out.connect(low); low.connect(mud); mud.connect(air); air.connect(trim); trim.connect(BGM.bus);
    if (C.createStereoPanner) for (const [base, rate, pan] of [[.014, .23, -.75], [.021, .31, .75]]) {      // 只加寬樂器，鼓維持在中間
      const dl = C.createDelay(.1), lfo = C.createOscillator(), depth = C.createGain(), hp = eq('highpass', 420, 0), p = C.createStereoPanner(), g = C.createGain();
      dl.delayTime.value = base; lfo.frequency.value = rate; depth.gain.value = .0022; lfo.connect(depth); depth.connect(dl.delayTime); lfo.start();
      p.pan.value = pan; g.gain.value = .22; r.inst.connect(hp); hp.connect(dl); dl.connect(p); p.connect(g); g.connect(r.out);
    }
    return r;
  };
}
function bgmShine(freq, t, dur, vol) {      // 柔和的泛音光澤
  const C = BGM.ctx; if (!BGM.ch) return;
  const o = C.createOscillator(), g = C.createGain(); o.frequency.value = freq;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(BGM.ch.inst); o.start(t); o.stop(t + dur + .02);
}
{ const hz = m => 440 * Math.pow(2, (m - 69) / 12), vel = v => v * (.9 + Math.random() * .16), late = t => t + Math.random() * .006;
  const rh = bgmRhodes; bgmRhodes = function (m, t, d, v) { t = late(t); v = vel(v); rh(m, t, d, v); bgmShine(hz(m) * 2.003, t, Math.min(d, .9), v * .025); };
  const be = bgmBell; bgmBell = function (m, t, d, v) { be(m, late(t), d, vel(v)); };
  const pl = bgmPluck; bgmPluck = function (m, t, d, v) { t = late(t); v = vel(v); pl(m, t, d, v); bgmShine(hz(m) * 2, t, .25, v * .02); };
  const ba = bgmBass; bgmBass = function (m, t, d, v) { ba(m, t, d, v); bgmShine(hz(m), t, Math.min(d, .5), v * .06); };
  const hh = bgmHat; bgmHat = function (t, v, open) { hh(late(t), v * (.7 + Math.random() * .5), open); };
}
