/* 26-body-motion ｜ v1.5.85 身形與動作細節。只改畫面，不改判定。移除 baseball.html 載入行即可還原。 */
(function () {
  'use strict';
  if (typeof rigStep !== 'function') return;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const ss = (a, b, u) => { const t = cl((u - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const env = (a, b, c, d, u) => ss(a, b, u) * (1 - ss(c, d, u));   // 漸入→維持→漸出

  /* 身形：三角肌、前臂、臀、小腿肌群；頭身比略修正 */
  const G1 = new THREE.SphereGeometry(1, 16, 12);
  function lump(parent, src, x, y, z, sx, sy, sz) {
    if (!parent || !src) return;
    const m = new THREE.Mesh(G1, src.material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow; parent.add(m);
  }
  const first = o => o && o.children.find(c => c.isMesh);
  function sculpt(r) {
    r._sc = true;
    for (const a of [r.armL, r.armR]) { if (!a) continue; lump(a, first(a), 0, -.045, 0, .092, .12, .092); lump(a._fa, first(a._fa), 0, -.07, 0, .072, .11, .072); }
    for (const l of [r.legL, r.legR]) { if (!l) continue; lump(l, first(l), 0, -.04, -.025, .115, .14, .12); lump(l._ka, first(l._ka), 0, -.09, -.028, .08, .13, .082); }
    if (r.head) r.head.scale.multiplyScalar(.95);
  }

  const _rs = rigStep;
  rigStep = function (r, dt) {
    if (!r || !r.body) return _rs.apply(this, arguments);
    if (r._bm) for (let i = r._bm.length - 1; i >= 0; i--) { const [o, k, was, now] = r._bm[i]; if (o[k] === now) o[k] = was; }   // 別處改寫過就不動它            // 先還原上一幀的疊加，避免累積
    r._bm = [];
    const res = _rs.apply(this, arguments);
    try {
      if (!r._sc) sculpt(r);
      const add = (o, k, v) => { if (o && v) { const was = o[k]; o[k] += v; r._bm.push([o, k, was, o[k]]); } };
      const rot = (o, k, v) => o && add(o.rotation, k, v);
      const knee = (l, v) => l && rot(l._ka, 'x', v), elbow = (a, v) => a && rot(a._fa, 'x', -v);
      const a = r.anim, n = a ? a.name : '', u = a ? cl(a.t / (a.dur || 1), 0, 1) : 0;
      const both = v => { knee(r.legL, v); knee(r.legR, v); };
      if (n === 'pitch') {
        const h = (a.opt && a.opt.hand) || 1;
        const coil = env(.1, .3, .42, .6, u), drive = env(.36, .52, .56, .62, u), fin = env(.63, .74, .84, 1, u);
        rot(r.body, 'y', -h * .14 * coil); rot(r.head, 'y', h * .14 * coil);   // 髖肩分離蓄力，眼睛盯住捕手
        both(.18 * coil + .22 * drive);
        rot(r.body, 'x', .26 * fin); rot(r.head, 'x', -.2 * fin); both(.3 * fin);   // 出手後深收尾
        elbow(h > 0 ? r.armL : r.armR, .45 * env(.45, .6, .8, 1, u));
      } else if (n === 'swing') {
        const load = env(0, .14, .22, .4, u), hit = env(.2, .4, .65, .85, u), fin = env(.55, .75, .92, 1, u);
        both(.2 * load + .1 * fin); rot(r.head, 'x', .2 * hit); rot(r.body, 'x', .07 * load - .08 * fin);
      } else if (n === 'throw') {
        const f = env(.3, .5, .75, 1, u); rot(r.body, 'x', .24 * f); rot(r.head, 'x', -.18 * f); both(.26 * f);
      } else if (n === 'catch' || n === 'pcatch') {
        const g = env(0, .15, .3, .8, u); both(.14 * g); rot(r.body, 'x', .06 * g); elbow(r.armL, .18 * g); elbow(r.armR, .18 * g);
      } else if (n === 'cheer' || n === 'fistpump') {
        const e = env(0, .12, .8, 1, u), w = a.t * 9 + (r._seed || (r._seed = Math.random() * 6)), up = Math.max(0, Math.sin(w));
        add(r.body.position, 'y', .16 * up * e); both(.42 * Math.max(0, -Math.sin(w)) * e);
        rot(r.head, 'x', -.22 * e); elbow(r.armR, .5 * up * e); elbow(r.armL, .3 * up * e);
      } else if (r.run > .05) {
        const s = Math.sin(r._ph || 0), k = cl(r.run, 0, 1.2);
        knee(r.legL, .34 * k * Math.max(0, s)); knee(r.legR, .34 * k * Math.max(0, -s));
        rot(r.body, 'y', .07 * k * s); rot(r.head, 'y', -.07 * k * s); rot(r.body, 'x', .05 * k);
      } else if (!n) {
        const t = performance.now() / 1000 + (r._seed || (r._seed = Math.random() * 6));
        add(r.body.position, 'y', .008 * Math.sin(t * 2.1));                 // 呼吸與重心微移
        if (!r.bat) { rot(r.body, 'z', .016 * Math.sin(t * .7)); rot(r.head, 'y', .07 * Math.sin(t * .43)); }
      }
    } catch (e) { if (!r._be) { r._be = 1; console.warn('[body-motion]', e); } }
    return res;
  };
})();
