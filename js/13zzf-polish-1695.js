'use strict';
/* v1.6.95：擊球回饋、ABS 視窗移到球員頭上、休息區移到本壘後方兩側 */
function woodCrack(res) {      // 木棒聲分層：甜蜜點＝清脆「喀」＋木頭共鳴＋低頻；吃棒＝悶、帶手麻嗡聲；擦棒＝細短
  if (!SND.ctx) return; const F = contactFeel(res), hard = clamp((res.ev - 20) / 32, 0, 1), j = .96 + Math.random() * .08;
  if (res.tip) { noiseBurst(.025, 4200 * j, 3, .12, 'highpass'); return; }
  if (F > .55) { noiseBurst(.018, 3400 * j, .9, .18 + hard * .2, 'highpass'); tone((1180 + hard * 260) * j, .07, .09 + F * .08, 'triangle', 820); tone(2350 * j, .035, .05 * F, 'sine'); tone(150, .12, .1 + hard * .14, 'sine', 62); }
  else { noiseBurst(.06, 520 * j, 2.5, .16, 'bandpass'); tone(290 * j, .09, .1, 'triangle', 170); if (F < .3) tone(96, .2, .05, 'sawtooth', 84); }
}
function batRecoil(res) {      // 有方向性的鏡頭後座：往球飛出方向頂一下再阻尼回彈
  const el = $('gl'); if (!el || !el.animate || window.__ff) return;
  const F = contactFeel(res), hard = clamp((res.ev - 20) / 32, 0, 1), k = (.25 + F * .75) * (.4 + hard * .6);
  const dx = -clamp((res.vx || 0) / 30, -1, 1) * 7 * k, dy = 9 * k, s = 1 + .028 * k;
  const at = (m, z) => ({ transform: `translate(${dx * m}px,${dy * m}px) scale(${z})` });
  el.animate([at(0, 1), at(1, s), at(-.45, 1 + (s - 1) * .6), at(.2, 1 + (s - 1) * .3), at(0, 1)], { duration: 180 + hard * 120, easing: 'ease-out' });
}
{ const _h = hitFeel2;
  hitFeel2 = function (res) {
    _h.apply(this, arguments);
    if (!res || res.bunt) return;
    try { woodCrack(res); if (!res.tip) { batRecoil(res); CAMC.shake = Math.min(CAMC.shake || 0, .1 + contactFeel(res) * .2); } } catch (e) { console.error('[polish]', e); }
  };
}
{ const V = new THREE.Vector3(); let team = 0, raf = 0, cur = null, org = null;
  const place = () => {
    raf = 0; const p = $('absPanel'); if (!p || p.classList.contains('hide')) { cur = org = null; return; }
    const put = (k, v) => p.style.setProperty(k, v, 'important');
    if (!org) { [['position','fixed'],['left','0px'],['top','0px'],['right','auto'],['bottom','auto'],['transition','none'],['animation','none'],['margin','0'],['transform','none']].forEach(a => put(a[0], a[1])); const g = p.getBoundingClientRect(); org = { x: g.left, y: g.top }; }
    const C = E.F && E.F.C;
    if (team === G.half && E.bat) V.set(E.bat.x, 2.25, E.bat.z || 0); else if (C) V.set(C.x, 1.75, C.z); else V.set(0, 2, .8);      // 固定頭頂高度，不跟著身體動作晃
    V.project(camera);
    const r = $('gl').parentElement.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    const x = clamp(r.left + (V.x + 1) / 2 * r.width - w / 2, r.left + 4, r.right - w - 4), y = clamp(r.top + (1 - V.y) / 2 * r.height - h - 8, r.top + 4, r.bottom - h - 4);
    if (!cur || Math.hypot(x - cur.x, y - cur.y) > 10) cur = { x: Math.round(x), y: Math.round(y) };      // 小幅晃動不移動
    put('transform', `translate(${cur.x - org.x}px,${cur.y - org.y}px)`);
    raf = requestAnimationFrame(place);
  };
  const _a = absPanelOn;
  absPanelOn = function (t) { team = t; return _a.apply(this, arguments); };      // v1.16.17：不再跟著頭頂移動，固定位置見 css/30
}
{ F7.DX = 18; F7.DZ = 11;      // v1.6.0：休息區建物已移除；座標保留給 f7Home 相容用
  f7Home = function (i, sx) { const lx = -.45 + (i % 2) * .5, lz = -2.4 + i * 1.6, k = Math.SQRT1_2; return { x: sx * (F7.DX + (lx - lz) * k), z: F7.DZ + (lx + lz) * k }; };
}
