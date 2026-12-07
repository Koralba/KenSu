/* ===== 13zx-motion-detail.js ｜ v1.4.9 動作細節：傳球／接球／併步／守備預備／揮棒／短打補上手肘與膝蓋 =====
   載入順序：13zw 之後、14 之前（包在 rigStep 最外層）。只在原姿勢算完後「加彎」關節：取原值與本檔值的較大者，
   不改位置、時間、判定。揮棒與短打只動膝蓋（手臂不動，雙手才不會離開球棒）；捕手依落點接球（opt.cg）不動。
   關閉：網址 ?motion=0。 */
'use strict';
(function () {
  if (typeof rigStep !== 'function' || /[?&]motion=0/.test(location.search)) return;
  const ss = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
  const key = (u, k) => { if (u <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (u <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * ss((u - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[k.length - 1][1]; };
  /* 每個動作回傳 [左肘, 右肘, 左膝, 右膝]（弧度）；null＝不處理該關節 */
  const D = {
    throw(u, h) {      // 引臂彎肘 → 出手伸直 → 收尾；跨步腳撐住、軸心腳蹬地
      const arm = key(u, [[0, .5], [.3, 1.7], [.45, 1.5], [.68, .12], [1, .4]]), off = key(u, [[0, .5], [.35, .3], [.65, 1.35], [1, .8]]),
        front = key(u, [[0, .15], [.4, .5], [.65, .32], [1, .15]]), back = key(u, [[0, .25], [.4, .35], [.75, .75], [1, .3]]);
      return h > 0 ? [off, arm, front, back] : [arm, off, back, front];
    },
    catch(u) { const e = key(u, [[0, .35], [.45, .25], [.7, .9], [1, .8]]), k = key(u, [[0, .1], [.5, .28], [1, .2]]); return [e, e * .8, k, k]; },      // 伸手迎球，接到後屈肘緩衝
    stretch(u) { const k = ss(u * 2.5); return [1.35 * k, 1.35 * k, .14 * k, .14 * k]; },      // 雙手併胸站定
    ready() { return [.45, .45, .42, .42]; },
    swing(u) { return [null, null, key(u, [[0, .22], [.3, .38], [.55, .16], [1, .2]]), key(u, [[0, .25], [.3, .4], [.55, .6], [1, .5]])]; },      // 蓄力下沉 → 前腳撐直、後腳折膝轉髖
    recover(u) { const k = 1 - ss(u); return [null, null, .2 * k, .5 * k]; },
    bunt() { return [null, null, .35, .35]; }
  };
  const _rs = rigStep;
  rigStep = function (r, dt) {
    _rs(r, dt);
    try {
      const a = r.anim; if (!a || r.run > .05 || (a.opt && a.opt.cg) || !D[a.name]) return;
      const u = Math.max(0, Math.min(1, a.t / a.dur));
      let h = (a.opt && a.opt.hand) || 1; const swap = r.side > 0;      // 右打者的前腳是 legR（左打者是 legL）
      const v = D[a.name](u, h);
      if (swap && (a.name === 'swing' || a.name === 'recover')) { const t = v[2]; v[2] = v[3]; v[3] = t; }
      const J = [r.armL._fa, r.armR._fa, r.legL._ka, r.legR._ka], cur = J.map((j, i) => j ? (i < 2 ? -j.rotation.x : j.rotation.x) : 0);
      const n = cur.map((c, i) => v[i] == null ? c : Math.max(c, v[i]));
      jointPose(r, { ale: n[0], are: n[1], lke: n[2], rke: n[3] });
    } catch (e) { if (!window.MOTION_ERR) { window.MOTION_ERR = e; console.error('[motion]', e); } }
  };
})();
