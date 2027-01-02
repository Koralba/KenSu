/* ===== bundle08-13zze_13zzzzzzzzzzzzzzz.js ｜ v1.6.93 整合檔：依序合併 34 個原檔（載入順序不變）；每段以「>>> FILE」標出原檔名，搜尋即可定位 =====
   13zze-realism.js
   13zzf-injury-real.js
   13zzg-care-scene.js
   13zzh-pain-motion.js
   13zzi-brawl-real.js
   13zzj-beanball.js
   13zzk-motion-detail.js
   13zzl-runner-lead.js
   13zzm-rules.js
   13zzn-vx-menu.js
   13zzo-bugfix.js
   13zzp-futuristic-btn.js
   13zzq-menu-polish.js
   13zzr-backdrop.js
   13zzs-entrance-routine.js
   13zzt-fielding-poise.js
   13zzu-collision-injury.js
   13zzv-run-slide-detail.js
   13zzw-glove-work.js
   13zzx-ui-polish.js
   13zzy-field-life.js
   13zzz-reactions.js
   13zzzz-face-detail.js
   13zzzzz-broadcast-flow.js
   13zzzzzz-ondeck.js
   13zzzzzzz-abs-react.js
   13zzzzzzzz-score-walk.js
   13zzzzzzzzz-misjudge.js
   13zzzzzzzzzz-action-fine.js
   13zzzzzzzzzzz-run-fine.js
   13zzzzzzzzzzzz-variety.js
   13zzzzzzzzzzzzz-fine3.js
   13zzzzzzzzzzzzzz-fine4.js
   13zzzzzzzzzzzzzzz-fine5.js
*/
/* >>>>>>>>>> FILE: 13zze-realism.js >>>>>>>>>> */
'use strict';
/* v1.6.41 臨場感補強：①關鍵時刻壓力（影響投手控球，心態穩／控球好的投手受影響小）②手機／平板 HUD 依螢幕縮放 ③壓力提示標籤。
   關掉壓力：localStorage cpbl2027.press=0。純加成、失敗時完全退回原行為。 */
(function () {
  try {
    if (typeof G === 'undefined' || typeof ctlSigma !== 'function') return;
    let on = true; try { on = localStorage.getItem('cpbl2027.press') !== '0'; } catch (e) { }
    const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
    /* 0~1：局數越後、分差越小、得點圈有人、兩出局、滿球數 → 越高 */
    function leverage() {
      try {
        const last = Math.max(G.innings || 9, 3), late = clampN((G.inning - (last - 3)) / 3, 0, 1);
        const d = Math.abs((G.score[0] || 0) - (G.score[1] || 0)), close = d <= 1 ? 1 : d <= 2 ? .6 : d <= 3 ? .25 : 0;
        const risp = (G.on[1] || G.on[2]) ? 1 : 0, full = G.on[0] && G.on[1] && G.on[2] ? 1 : 0;
        let v = late * (.18 + .42 * close) + risp * .2 + full * .12 + (G.outs === 2 ? .08 : 0) + (G.balls === 3 ? .1 : 0);
        return clampN(v, 0, 1);
      } catch (e) { return 0; }
    }
    window.leverageNow = leverage;
    const _cs = ctlSigma;
    ctlSigma = function (p, type, lv) {
      const sg = _cs.apply(this, arguments);
      if (!on || !p || typeof sg !== 'number' || !isFinite(sg) || G.mode !== 'play') return sg;
      const lev = leverage(); if (lev < .15) return sg;
      const calm = clampN(((typeof moodOf === 'function' ? moodOf(p) : 55) - 30) / 60, 0, 1) * .55 + clampN((p.ctl || 50) / 100, 0, 1) * .45;
      let k = 1 + lev * (1 - calm) * .22;
      if (G.balls >= 2 && G.strikes === 0) k *= 1.03;      // 球數落後：容易急著找好球帶
      if (G.strikes === 2 && G.balls === 0) k *= .97;      // 兩好球領先：節奏較穩
      return sg * k;
    };
    /* 壓力標籤 */
    const vx = document.getElementById('vx');
    if (vx) { const c = document.createElement('div'); c.id = 'vxPress'; c.textContent = '🔥 關鍵時刻'; vx.appendChild(c);
      setInterval(function () { c.classList.toggle('on', on && G.mode === 'play' && leverage() >= .55); }, 400); }
    /* HUD 縮放：依螢幕短邊（手機約 .6、平板約 .85、電腦 1） */
    function fit() { const m = Math.min(innerWidth, innerHeight); document.documentElement.style.setProperty('--vs', clampN(m / 700, .56, 1).toFixed(3)); }
    fit(); addEventListener('resize', fit); addEventListener('orientationchange', function () { setTimeout(fit, 250); });
  } catch (err) { console.warn('[realism]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzf-injury-real.js >>>>>>>>>> */
'use strict';
/* v1.6.42 受傷寫實層：依傷勢輕重改寫具體傷情（流血／骨裂／昏沉）、倒地後地上血跡、倒地掙扎（打滾／抽動）、傷退過場血色演出、全隊士氣連動。
   純外觀＋士氣小幅連動；不改傷病機率與換人流程。關閉：localStorage cpbl2027.gore=0（血跡與血色全關，仍保留掙扎動作與士氣）。 */
(function () {
  try {
    if (typeof processInjuries !== 'function' || typeof injCutscene !== 'function' || typeof scene === 'undefined') return;
    let gore = true; try { gore = localStorage.getItem('cpbl2027.gore') !== '0'; } catch (e) { }
    const pk = a => a[Math.floor(Math.random() * a.length)], ok = () => !window.__ff;
    const SEV = [
      ['擦傷', ['膝蓋與手肘磨破一大片皮，血絲滲出球衣', '手背被球棒擦出一道口子，血順著指縫滴下']],
      ['撕裂傷', ['額頭被撞出裂口，鮮血沿著臉頰流下，領口染紅', '嘴唇被撞破，滿嘴是血，吐出一口血水', '手指被球砸開一道深口，血從手套縫隙噴出']],
      ['骨折疑慮', ['鼻樑被撞歪，鼻血止不住，滴滿球衣前襟', '小腿傳來清脆的聲響，痛得嘶吼、整個人蜷縮', '肩膀脫臼，手臂不自然垂下，冷汗直流、臉色慘白']]
    ];
    const sevOf = e => { const w = String(e.why || ''); let s = /撞牆|牆|相撞|肩膀|脫臼|骨|站不起來|劇痛/.test(w) ? 2 : /扭傷|拉傷|挫傷|腳踝|手肘/.test(w) ? 1 : 0; if (e.type === 'bat' || e.type === 'run') s = Math.max(s, 1); return Math.min(2, s + (Math.random() < .25 ? 1 : 0)); };
    function posOf(e) { try { if (e.type === 'pitch') { const P = E.F.P; return P && { x: P.x, z: P.z, rig: P.rig }; } if (e.pos && E.F[e.pos]) { const f = E.F[e.pos]; return { x: f.x, z: f.z, rig: f.rig }; } if (e.r) return { x: e.r.x, z: e.r.z, rig: e.r.rig }; } catch (er) { } return null; }
    /* 地上血跡 */
    function bloodPool(x, z, sev) {
      if (!gore || !ok() || x == null) return; const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x8a0f12, transparent: true, opacity: .8, depthWrite: false });
      const n = 4 + sev * 3; for (let i = 0; i < n; i++) { const r = (i ? .08 + Math.random() * .16 : .34 + sev * .16), m = new THREE.Mesh(new THREE.CircleGeometry(r, 14), mat); m.rotation.x = -Math.PI / 2; m.position.set(i ? (Math.random() - .5) * (.9 + sev * .5) : 0, .03 + i * .0008, i ? (Math.random() - .5) * (.9 + sev * .5) : 0); g.add(m); }
      g.position.set(x, 0, z); g.scale.setScalar(.2); scene.add(g); let t = 0; const grow = setInterval(() => { t += .05; g.scale.setScalar(Math.min(1, .2 + t * 1.1)); if (t > .75) clearInterval(grow); }, 50);
      setTimeout(() => { scene.remove(g); g.children.forEach(m => m.geometry.dispose()); mat.dispose(); }, 15000);
    }
    /* 倒地掙扎：輕傷抽動、重傷打滾，結束還原 */
    let wr = null;
    function writhe(rig, sev, sec) {
      if (!ok() || !rig || !rig.root) return; const r = rig.root, y0 = r.rotation.y, z0 = r.rotation.z; let t = 0; if (wr) clearInterval(wr.id);
      wr = { id: setInterval(() => { t += .05; const a = Math.min(1, t * 2), s = .12 + sev * .14; r.rotation.y = y0 + Math.sin(t * (4 + sev * 2)) * s * a; r.rotation.z = z0 + Math.sin(t * 7.3) * s * .35 * a; if (t >= sec) { clearInterval(wr.id); r.rotation.y = y0; r.rotation.z = z0; wr = null; } }, 50) };
    }
    /* 傷退過場血色 */
    const css = document.createElement('style'); css.textContent = '#injOv .blv{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,#0000 38%,#7a0008cc 100%);opacity:0;animation:blv 2.6s ease-out forwards}@keyframes blv{0%{opacity:0}18%{opacity:1}100%{opacity:.55}}#injOv .bld{position:absolute;top:-8%;width:7px;height:34px;border-radius:50% 50% 60% 60%;background:linear-gradient(#b3121a,#6a0007);pointer-events:none;opacity:.9;animation:bld 2.4s ease-in forwards}@keyframes bld{to{transform:translateY(130vh)}}#injOv #injS{display:inline-block;margin:6px 0 0;padding:2px 12px;border-radius:999px;background:#a0121a;font:900 13px "Noto Sans TC",sans-serif;letter-spacing:2px}';
    document.head.appendChild(css);
    function bloodFx(sev, label) {
      const o = document.getElementById('injOv'); if (!o) return; o.querySelectorAll('.blv,.bld,#injS').forEach(n => n.remove());
      let s = document.getElementById('injS'); const d = document.getElementById('injD'); if (d) { s = document.createElement('div'); s.id = 'injS'; s.textContent = '傷勢：' + label; d.after(s); }
      if (!gore) return; const v = document.createElement('div'); v.className = 'blv'; o.appendChild(v);
      for (let i = 0; i < 4 + sev * 4; i++) { const b = document.createElement('i'); b.className = 'bld'; b.style.left = (6 + Math.random() * 88) + '%'; b.style.animationDelay = (Math.random() * 1.2) + 's'; b.style.height = (22 + Math.random() * 40) + 'px'; o.appendChild(b); }
    }
    const _pi = processInjuries;
    processInjuries = function (next) {
      try {
        const e = G.injQ && G.injQ[0]; if (e && !e._real) {
          e._real = 1; const sev = sevOf(e), grp = SEV[sev]; e._sev = sev; e._lab = grp[0]; e.why = e.why + '；' + pk(grp[1]);
          const ps = posOf(e); if (ps) { bloodPool(ps.x, ps.z, sev); writhe(ps.rig, sev, 3); try { window.careScene && window.careScene({ rig: ps.rig, name: e.pl && e.pl.name, kind: 'field', side: e.side, sev: .3 + sev * .3, part: sev > 1 ? 'head' : '' }); } catch (er) { } }
          /* 士氣連動：傷退球員那隊全隊低落，對手略受影響（球場上的「氣氛」）*/
          const mine = G.teams[e.side]; if (mine) { const all = [].concat(mine.lineup || [], mine.pitchers || []); all.forEach(p => { if (p && p.mood != null && p !== e.pl) p.mood = Math.max(5, p.mood - (3 + sev * 3)); }); }
          try { crowdCheer(0); } catch (er) { }
        }
      } catch (er) { console.warn('[injury-real]', er); }
      return _pi.apply(this, arguments);
    };
    const _ic = injCutscene;
    injCutscene = function (title, detail, sec) {
      const e = G.injQ && G.injQ.length ? null : null; const r = _ic.apply(this, arguments);
      try { const sev = /骨|斷|脫臼|撞歪|血止不住/.test(detail) ? 2 : /血|裂|口子/.test(detail) ? 1 : 0; bloodFx(sev, SEV[sev][0]); } catch (er) { }
      return r;
    };
  } catch (err) { console.warn('[injury-real]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzg-care-scene.js >>>>>>>>>> */
'use strict';
/* v1.6.1 重寫：人物實體碰撞（CROWD）＋反應姿勢（bw_*）＋傷後關懷場景。
   關懷場景：訓練員跪地處理、隊友各有不同反應（不重複抽選）、各站各的位置，不與傷者或彼此重疊。
   純外觀（臨時人物，不動比賽中球員座標與判定）；快轉／區網對戰略過。關閉：localStorage cpbl2027.care=0 */
(function () {
  try {
    if (typeof makeChibi !== 'function' || typeof rigStep !== 'function') return;
    const rnd = (a, b) => a + Math.random() * (b - a), pk = a => a[Math.floor(Math.random() * a.length)], cl = (v, a, b) => v < a ? a : v > b ? b : v;

    /* ---------- 實體碰撞 ----------
       每個人是一串圓：腳下→身體中段→頭（依頭的實際位置，所以彎腰、倒地也算得到）。
       w＝可被推動的比重（0＝固定不動）。直接改 x／z。 */
    const hv = new THREE.Vector3();
    function parts(a) {
      let hx = a.x, hz = a.z;
      if (a.rig && a.rig.head) { a.rig.root.updateMatrixWorld(true); a.rig.head.getWorldPosition(hv); hx = hv.x + a.x - a.rig.root.position.x; hz = hv.z + a.z - a.rig.root.position.z; }
      const dx = hx - a.x, dz = hz - a.z;
      return Math.hypot(dx, dz) < .45 ? [[0, 0]] : [[0, 0], [dx * .5, dz * .5], [dx, dz]];
    }
    function solve(list, iters) {
      const P = list.map(parts);
      for (let it = 0; it < (iters || 4); it++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], W = a.w + b.w; if (!W) continue;
        for (const p of P[i]) for (const q of P[j]) {
          let dx = b.x + q[0] - a.x - p[0], dz = b.z + q[1] - a.z - p[1], d = Math.hypot(dx, dz); const need = (a.r || .6) + (b.r || .6);
          if (d >= need) continue; if (d < .001) { const g = (i * 2.4 + j) % 6.283; dx = Math.cos(g); dz = Math.sin(g); d = 1; }
          const push = (need - Math.hypot(b.x + q[0] - a.x - p[0], b.z + q[1] - a.z - p[1])) / d;
          a.x -= dx * push * a.w / W; a.z -= dz * push * a.w / W; b.x += dx * push * b.w / W; b.z += dz * push * b.w / W;
        }
      }
    }

    /* ---------- 反應姿勢 ----------
       alz 正／arz 負＝手臂往外張；alx／arx 負＝往前舉；ale／are＝手肘彎曲。 */
    const S_ = Math.sin;
    const POSE = {
      bw_point: t => ({ arx: -1.55 - .12 * S_(t * 7), are: .1, arz: -.1, alx: -.3, ale: .9, bx: .16, hx: .04, lke: .15, llx: -.25, lrx: .15 }),
      bw_what: t => ({ alz: .85, arz: -.85, alx: -.65 - .15 * S_(t * 5), arx: -.65 - .15 * S_(t * 5), ale: .85, are: .85, bx: .03, hx: -.08, hy: .18 * S_(t * 3.1) }),
      bw_yell: t => ({ alx: .45, arx: .45, alz: .35, arz: -.35, ale: .35, are: .35, bx: .3 + .05 * S_(t * 9), hx: -.22, llx: -.3, lrx: .2, lke: .25 }),
      bw_fist: t => ({ arx: -2.3 - .3 * S_(t * 9), are: 1.3, arz: -.3, alx: .1, ale: .5, bx: .08, hx: -.05 }),
      bw_hold: t => ({ alx: -1.45, arx: -1.45, alz: -.35, arz: .35, ale: .8 + .1 * S_(t * 6), are: .8 - .1 * S_(t * 6), bx: -.06 + .07 * S_(t * 4), llx: -.35, lrx: .3, lke: .35, rke: .25, y: -.05 }),
      bw_struggle: t => ({ alx: -.9 + .8 * S_(t * 9), arx: -.9 - .8 * S_(t * 9), alz: .45, arz: -.45, ale: 1.0, are: 1.0, by: .35 * S_(t * 6.3), bx: .22, lke: .3 + .25 * S_(t * 8), hx: -.1 }),
      bw_push: t => { const k = Math.max(0, S_(t * 6)); return { alx: -1.35 - .25 * k, arx: -1.35 - .25 * k, alz: -.1, arz: .1, ale: 1.3 - 1.15 * k, are: 1.3 - 1.15 * k, bx: .12 + .2 * k, llx: -.45, lrx: .35, lke: .3 }; },
      bw_stop: t => ({ alz: 1.15 + .08 * S_(t * 4), arz: -1.15 - .08 * S_(t * 4), alx: -.55, arx: -.55, ale: .25, are: .25, bx: -.03, hy: .45 * S_(t * 1.9), y: -.02 }),
      bw_calm: t => ({ alx: -1.05 + .22 * S_(t * 5), arx: -1.05 + .22 * S_(t * 5), alz: .2, arz: -.2, ale: .55, are: .55, bx: .08, hx: .05 }),
      bw_cross: t => ({ alx: -.85, arx: -.95, alz: -.75, arz: .75, ale: 1.6, are: 1.5, bx: -.04, hx: -.03, hy: .2 * S_(t * .9) }),
      bw_hips: t => ({ alz: .6, arz: -.6, alx: .3, arx: .3, ale: 1.45, are: 1.45, bx: .02, hy: .25 * S_(t * 1.3) }),
      bw_headshake: t => ({ alx: .05, arx: .05, alz: .1, arz: -.1, bx: .1, hx: .3, hy: .4 * S_(t * 4.5) }),
      bw_headhold: t => ({ alx: -2.35, arx: -2.35, alz: .55, arz: -.55, ale: 2.05, are: 2.05, bx: .03, hx: .08 + .05 * S_(t * 3) }),
      bw_worry: t => ({ alx: -.65, arx: -.65, ale: .25, are: .25, bx: .55, hx: -.2, llx: -.45, lrx: -.45, lke: .75, rke: .75, y: -.13 + .006 * S_(t * 3) }),
      bw_wave: t => ({ arx: -2.55, arz: -.7 + .4 * S_(t * 8), are: .4, alx: -.15, ale: .3, bx: -.03, hx: -.08 }),
      bw_clap: t => { const k = .5 + .5 * S_(t * 11); return { alx: -1.25, arx: -1.25, alz: -.55 + .4 * k, arz: .55 - .4 * k, ale: .75, are: .75, bx: .03 }; },
      bw_pat: t => ({ arx: -1.25 - .14 * S_(t * 6), are: .45, arz: -.1, alx: -.15, ale: .3, bx: .3, hx: .05, lke: .3, rke: .3, y: -.06 }),
      bw_stagger: t => ({ bx: -.35, alx: -.7 + .7 * S_(t * 11), arx: -.7 - .7 * S_(t * 11), alz: .9, arz: -.9, ale: .4, are: .4, llx: -.45, lrx: .2, lke: .4 }),
      bw_ground: t => ({ y: -.42, sq: 1, bx: -.28, alx: .75, arx: .75, alz: .35, arz: -.35, llx: -1.35, lrx: -1.2, lke: .55, rke: .9, hx: .08, hy: .3 * S_(t * 2) })
    };
    const rs = rigStep;
    rigStep = function (r, dt) {
      const a = r.anim, f = a && POSE[a.name];
      if (!f) return rs.apply(this, arguments);
      r.t += dt; a.t += dt; const p = f(a.t + (r.root.id % 13) * .37);
      p.y = p.y || 0; setRigPose(r, p);
    };
    const pose = (rig, name) => { if (!rig.anim || rig.anim.name !== name) { rig.run = 0; rig.anim = { name, t: 0, dur: 1e9, opt: { hold: true } }; } };
    window.CROWD = { solve, pose, POSE };

    if (typeof hbpEvent !== 'function') return;
    let on = true; try { on = localStorage.getItem('cpbl2027.care') !== '0'; } catch (e) { }
    let S = null, last = 0;
    function mk(side, o) { const st = teamStyle(side), rig = makeChibi(Object.assign({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, helmet: false }, o || {})); scene.add(rig.root); return rig; }
    function actor(rig, x, z, role, o) { rig.root.position.set(x, 0, z); return Object.assign({ rig, x, z, tx: x, tz: z, role, arr: false, w: 1, r: .6, delay: rnd(0, .25), sp: rnd(7, 9) }, o); }
    function puff(from, to) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 6), new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: .85, depthWrite: false })); scene.add(m);
      const t0 = performance.now(), d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }; S.fx.push(function (kill) { const k = kill === true ? 1 : (performance.now() - t0) / 520; if (k >= 1) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); return true; } m.position.set(from.x + d.x * k, from.y + d.y * k, from.z + d.z * k); m.scale.setScalar(1 + k * 2); m.material.opacity = .85 * (1 - k); return false; });
    }
    function end() { if (!S) return; S.list.forEach(a => scene.remove(a.rig.root)); if (S.patch && S.patch.parent) S.patch.parent.remove(S.patch); S.fx.forEach(f => { try { f(true); } catch (e) { } }); S = null; }
    /* 隊友反應：[姿勢列表（輪流）、表情、離傷者距離] */
    const REACT = {
      angry: [['bw_point', 'bw_yell', 'bw_what'], 'angry', 3.6], restrain: [['bw_stop', 'bw_calm'], 'worry', 3.6],
      worry: [['bw_worry'], 'worry', 2.3], headhold: [['bw_headhold', 'bw_headshake'], 'worry', 2.9], hips: [['bw_hips', 'bw_headshake'], 'worry', 3.1],
      pace: [['bw_hips'], 'worry', 3.0], wave: [['bw_wave', 'bw_hips'], 'shout', 3.4], quiet: [['bw_headshake', 'bw_cross'], 'sad', 3.3]
    };
    window.careScene = function (v) {
      if (!on || !v || !v.rig || !v.rig.root || !cosmeticOK()) return; end();
      const side = v.side, sx = v.sx != null ? v.sx : (v.kind === 'bat' ? (G.half === 1 ? 1 : -1) : (G.half === 1 ? -1 : 1)), sev = cl(v.sev == null ? .5 : v.sev, 0, 1), hostile = !!v.hbp, vp = v.rig.root.position;
      const list = [], tr = actor(mk(side, { jersey: '#fafafa', pants: '#1f2d4a' }), sx * 11, vp.z - 2, 'trainer', { sp: 10 }); list.push(tr);
      const n = sev > .75 ? 3 : sev > .4 ? 2 : 1;
      let pool = ['worry', 'headhold', 'hips', 'pace', 'wave', 'quiet'].sort(() => Math.random() - .5);
      if (hostile && Math.random() < .3 + .5 * sev) pool = n > 1 ? ['angry', 'restrain', ...pool] : ['angry', ...pool];
      /* 站位角度（以傷者為中心、朝本隊那一側的扇形），每人一格，不會擠在一起 */
      const base = Math.atan2(sx, -.25), slots = [-1.45, .15, 1.45, -.7, .9].sort(() => Math.random() - .5);
      for (let i = 0; i < n; i++) {
        const kind = pool[i], R = REACT[kind], g = base + slots[i] + rnd(-.12, .12), d = R[2] + rnd(-.2, .4);
        list.push(actor(mk(side), sx * (12 + i * 1.7), vp.z - 3 + i * 2.2, 'mate', { kind, ox: Math.sin(g) * d, oz: Math.cos(g) * d, delay: kind === 'restrain' ? .55 : rnd(.05, 1.0), sp: kind === 'angry' ? 9.5 : kind === 'quiet' ? rnd(4, 5) : rnd(6, 9), swap: rnd(.8, 2), gi: 0, home: { x: sx * (12 + i * 1.7), z: vp.z - 3 + i * 2.2 } }));
      }
      if (sev > .45) list.push(actor(mk(side), sx * 14, vp.z - 6, 'mgr', { ox: sx * 2.4, oz: 3.0, delay: rnd(.6, 1.2), sp: 5, home: { x: sx * 14, z: vp.z - 6 } }));
      if (v.kind === 'bat' && E.F.P) list.push(actor(mk(1 - side), E.F.P.x - sx * 1.5, E.F.P.z - .5, 'consoler', { delay: rnd(.7, 1.3), sp: 3.2, home: { x: E.F.P.x - sx * 6, z: E.F.P.z + 1 } }));
      tr.ox = -sx * 1.25; tr.oz = .55; tr.home = { x: sx * 12, z: vp.z - 2 };
      S = { v, side, sx, sev, list, tr, st: 'in', t: 0, fx: [], spray: 0, said: 0, patch: null };
      say(pk(['<em>訓練員衝上場，隊友們也跟了出來！</em>', '<em>全場倒抽一口氣，板凳區的人全站了起來！</em>', '<em>教練團緊張地走上場查看。</em>']));
    };
    window.careActive = () => S ? { st: S.st, t: +S.t.toFixed(2), n: S.list.length, who: S.list.map(a => ({ role: a.role, kind: a.kind || '', x: +a.x.toFixed(2), z: +a.z.toFixed(2) })) } : null;
    window.__careStep = dt => step(dt);
    function mv(a, dt, sp) {      // 走向目標；到了回傳 true
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
      if (d > (a.arr ? .45 : .2)) { const k = Math.min(d, sp * dt); a.x += dx / d * k; a.z += dz / d * k; a.rig.anim = null; a.rig.run = sp > 6 ? 1.5 : .7; faceRig(a.rig, a.x + dx, a.z + dz); return false; }
      a.rig.run = 0; return true;
    }
    function step(dt) {
      if (!S) return; if (G.over || G.mode !== 'play') { end(); return; }
      S.t += dt; S.fx = S.fx.filter(f => !f());
      const v = S.v, vp = v.rig.root.position, vic = { rig: v.rig, x: vp.x, z: vp.z, w: 0, r: .62 };
      const standing = v.kind === 'bat' && !(v.rig.anim && v.rig.anim.name === 'hbpPain');
      if (standing && (S.st === 'in' || S.st === 'tend')) { S.st = 'help'; S.t = 0; say('<em>訓練員陪著他慢慢站起來…</em>'); }
      const mate = S.list.find(a => a.role === 'mate' && a.kind !== 'angry');
      for (const a of S.list) {
        if (S.st === 'leave') { a.tx = a.home.x; a.tz = a.home.z; if (mv(a, dt, a.role === 'mgr' ? 3.5 : 5)) faceRig(a.rig, vp.x, vp.z); continue; }
        if (S.st === 'help' && (a.role === 'trainer' || a === mate)) { a.tx = vp.x + (a === mate ? S.sx : -S.sx) * 1.3; a.tz = vp.z - .15; if (mv(a, dt, 6)) { pose(a.rig, a.role === 'trainer' ? 'bw_pat' : 'bw_calm'); faceRig(a.rig, vp.x, vp.z); } continue; }
        if (S.st === 'help') { if (S.t > .4 + a.delay) { if (a.rig.run === 0) { pose(a.rig, a.kind === 'angry' ? 'bw_cross' : 'bw_clap'); faceRig(a.rig, vp.x, vp.z); } } continue; }
        if (S.t < a.delay && S.st === 'in') continue;
        if (a.role === 'consoler') { a.tx = E.F.P.x - S.sx * .4; a.tz = E.F.P.z - 1.4; }
        else {
          a.tx = vp.x + a.ox; a.tz = vp.z + a.oz;
          if (a.kind === 'pace') { const w = Math.sin((S.t + a.delay) * 1.5) * 1.1; a.tx += Math.abs(a.oz) > Math.abs(a.ox) ? w : 0; a.tz += Math.abs(a.oz) > Math.abs(a.ox) ? 0 : w; }
        }
        if (!mv(a, dt, a.sp)) continue;
        a.arr = true;
        const look = () => faceRig(a.rig, vp.x, vp.z);
        if (a.role === 'trainer') { look(); if (!a.rig.anim) a.rig.anim = { name: 'kneel', t: 0, dur: 1e9, opt: { hold: true } }; }
        else if (a.role === 'consoler') { look(); pose(a.rig, S.sev > .6 ? 'bw_worry' : 'bw_headshake'); }
        else if (a.role === 'mgr') { look(); pose(a.rig, S.v.hbp && S.sev > .6 ? (Math.sin(S.t * 1.7) > 0 ? 'bw_what' : 'bw_hips') : 'bw_hips'); }
        else {
          const R = REACT[a.kind];
          a.swap -= dt; if (a.swap <= 0) { a.swap = rnd(1.1, 2.2); a.gi++; }
          pose(a.rig, R[0][a.gi % R[0].length]);
          if (!a.fe) { a.fe = 1; faceEmote(a.rig, R[1], 4); }
          if (a.kind === 'angry' || a.kind === 'wave') faceRig(a.rig, a.kind === 'angry' ? 0 : S.sx * 14, a.kind === 'angry' ? MOUND.z : vp.z);
          else if (a.kind === 'restrain') { const g = S.list.find(q => q.kind === 'angry'); if (g) faceRig(a.rig, g.x, g.z); else look(); }
          else if (a.kind === 'quiet') faceRig(a.rig, a.x * 2 - vp.x, a.z * 2 - vp.z);
          else look();
        }
      }
      /* 實體碰撞：傷者、捕手、主審固定，其餘互相推開 */
      const solid = [vic]; for (const r of [E.F && E.F.C && E.F.C.rig, E.ump && (E.ump.rig || E.ump)]) if (r && r.root && r.root.visible) solid.push({ rig: r, x: r.root.position.x, z: r.root.position.z, w: 0, r: .6 });
      solve(solid.concat(S.list), 6);
      for (const a of S.list) { a.rig.root.position.set(a.x, typeof moundY === 'function' ? moundY(a.x, a.z) : 0, a.z); try { rigStep(a.rig, dt); } catch (e) { a.rig.anim = null; } }
      if (S.st === 'in') {
        if (S.tr.arr || S.t > 3.2) { S.st = 'tend'; S.t = 0; }
      } else if (S.st === 'tend') {
        S.spray -= dt; if (S.spray <= 0 && S.t < 1.5 && S.tr.arr) { S.spray = .3; puff({ x: S.tr.x, y: .7, z: S.tr.z }, { x: vp.x, y: .8, z: vp.z }); if (!S.said) { S.said = 1; say(`<em>訓練員跪在${v.name || '球員'}身邊檢視傷勢，噴上冷凍噴劑…</em>`); } }
        if (S.t > .9 && !S.patch && (v.part === 'head' || S.sev > .75) && v.rig.head) { S.patch = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .04), new THREE.MeshLambertMaterial({ color: 0xf6f6f2 })); S.patch.position.set(.14, .12, .49); v.rig.head.add(S.patch); }
        if (S.t > 2.2 + S.sev * 1.6) { S.st = v.kind === 'bat' ? 'help' : 'leave'; S.t = 0; if (S.st === 'help') say('<em>訓練員與隊友扶著他慢慢站起來…</em>'); }
      } else if (S.st === 'help') { if (S.t > 2.8) { S.st = 'leave'; S.t = 0; } }
      else if (S.t > 3) end();
    }
    (function loop(ts) { const dt = cl((ts - last) / 1000, 0, .05); last = ts; if (S && dt > 0) { try { step(dt); } catch (e) { console.warn('[care]', e); end(); } } requestAnimationFrame(loop); })(0);
    /* 觸身球接入 */
    const _hbp = hbpEvent;
    hbpEvent = function (pt) {
      const r = _hbp.apply(this, arguments);
      try { const b = E.bat, an = b && b.rig && b.rig.anim; if (an && an.name === 'hbpPain' && cosmeticOK()) { const o = an.opt || {}; window.careScene({ rig: b.rig, name: b.pl && b.pl.name, name_: 1, kind: 'bat', side: G.half, sev: o.sev, part: o.part, hbp: true }); const P = E.F.P; if (P && P.rig) faceEmote(P.rig, 'worry', 2.4); } } catch (e) { console.warn('[care]', e); }
      return r;
    };
  } catch (err) { console.warn('[care-scene]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzh-pain-motion.js >>>>>>>>>> */
'use strict';
/* v1.6.44 觸身球痛苦反應加強：在原 hbpPain 姿勢上疊加（不取代）呼吸起伏、咳喘、身體顫抖、踉蹌搖晃、單腳跳（手腳受傷）、
   膝蓋發軟、頭部左右甩、倒地後另一隻手搥地。強度隨傷勢 sev。關閉：localStorage cpbl2027.pain=0 */
(function () {
  try {
    if (typeof hbpPainPose !== 'function' || typeof setRigPose !== 'function') return;
    let on = true; try { on = localStorage.getItem('cpbl2027.pain') !== '0'; } catch (e) { }
    const A = (p, k, v) => { p[k] = (p[k] || 0) + v; };
    function extra(r, p, a) {
      const o = a.opt || {}, t = a.t, sev = Math.max(0, Math.min(1, o.sev == null ? .5 : o.sev)), part = String(o.part || ''), li = o.li >= 0 ? 1 : -1;
      const leg = /leg|knee|foot|thigh|shin|ankle|腿|膝|腳/i.test(part), hand = /hand|arm|wrist|elbow|finger|手|臂|肘/i.test(part), head = /head|face|neck|頭|臉|頸/i.test(part);
      const ramp = Math.min(1, t * 2.5), k = (.5 + sev) * ramp;
      A(p, 'bx', Math.sin(t * 3.2) * .035 * k + Math.pow(Math.max(0, Math.sin(t * 4.8)), 6) * .1 * k);      // 喘息＋咳
      A(p, 'alz', Math.sin(t * 23) * .035 * sev * ramp); A(p, 'arz', -Math.sin(t * 23 + 1) * .035 * sev * ramp);      // 顫抖
      if (head) { A(p, 'hx', Math.sin(t * 3.1) * .12 * k); A(p, 'bz', Math.sin(t * 2.2) * .07 * k); }      // 頭暈：甩頭、搖晃
      if (leg && t > .35 && t < 2.6) { A(p, 'y', Math.abs(Math.sin(t * 6.5)) * .1 * (1 - t / 2.8)); const g = li > 0 ? 'lrx' : 'llx'; A(p, g, -Math.sin(t * 6.5) * .25 * (1 - t / 2.8)); }      // 單腳跳、甩腿
      if (hand && t > .3) { A(p, li > 0 ? 'ale' : 'are', Math.sin(t * 14) * .22 * Math.max(0, 1 - t / 2.4)); A(p, 'by', Math.sin(t * 5) * .05); }      // 甩手、扭身
      if (sev > .55) { A(p, 'bz', Math.sin(t * 2.4) * .08 * sev); A(p, 'llx', Math.sin(t * 3.4) * .13 * sev); A(p, 'lrx', -Math.sin(t * 3.4) * .13 * sev); A(p, 'lke', Math.max(0, Math.sin(t * 2.7)) * .22 * sev); A(p, 'rke', Math.max(0, -Math.sin(t * 2.7)) * .22 * sev); }      // 踉蹌、膝蓋發軟
      if (sev > .7 && t > 1.2) { const s = Math.pow(Math.max(0, Math.sin(t * 4.6)), 2) * .55; A(p, li > 0 ? 'arx' : 'alx', -s); A(p, li > 0 ? 'are' : 'ale', s * .6); }      // 另一隻手搥地
    }
    const _hp = hbpPainPose;
    hbpPainPose = function (r, a) {
      if (!on) return _hp.apply(this, arguments);
      const _s = setRigPose; setRigPose = function (rr, pose) { try { extra(rr, pose, a); } catch (e) { } return _s.apply(this, arguments); };
      try { return _hp.apply(this, arguments); } finally { setRigPose = _s; }
    };
  } catch (err) { console.warn('[pain-motion]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzi-brawl-real.js >>>>>>>>>> */
'use strict';
/* v1.6.1 重寫：板凳清空衝突的編排（只改演出，不改勝負／驅逐／傷退結算）。
   每個人是獨立個體：隨機的個性（衝的、拉人的、勸架的、叫囂的、觀望的、慢半拍的、查看打者的）、各自的站位、出發時間、跑速、動作節奏與表情；
   用 CROWD.solve 做實體碰撞，任何兩人都不會疊在一起（含倒地的人與被觸身的打者）。
   隨衝突升溫（stage 0～3）：對峙叫囂→推擠→有人被推得踉蹌跌坐→第二處也倒、主審教練介入。關閉：localStorage cpbl2027.brawl=0 */
(function () {
  try {
    if (typeof startBrawl !== 'function' || typeof updateBrawl !== 'function' || typeof rigStep !== 'function' || !window.CROWD) return;
    let on = true; try { on = localStorage.getItem('cpbl2027.brawl') !== '0'; } catch (e) { }
    const rnd = (a, b) => a + Math.random() * (b - a), pk = a => a[Math.floor(Math.random() * a.length)];
    const say_ = h => { try { say(h); } catch (e) { } };
    const emo = (rig, n) => { try { faceEmote(rig, n, 5); } catch (e) { } };
    /* 角色：g＝輪流做的動作、f＝表情、amp＝前後湧動幅度 */
    const ROLE = {
      batter: { g: ['bw_point', 'bw_yell', 'bw_what'], f: 'angry', amp: .35 }, pitcher: { g: ['bw_what', 'bw_yell', 'bw_point'], f: 'angry', amp: .2 },
      holder: { g: ['bw_hold'], f: 'worry', amp: .1 }, hot: { g: ['bw_yell', 'bw_point', 'bw_fist', 'bw_push'], f: 'angry', amp: .5 }, grab: { g: ['bw_hold'], f: 'worry', amp: .1 },
      peace: { g: ['bw_stop', 'bw_calm', 'bw_stop'], f: 'worry', amp: .15 }, shout: { g: ['bw_yell', 'bw_what', 'bw_fist', 'bw_point', 'bw_wave'], f: 'shout', amp: .3 },
      watch: { g: ['bw_cross', 'bw_hips', 'bw_headshake', 'bw_cross'], f: 'idle', amp: 0 }, late: { g: ['bw_hips', 'bw_what', 'bw_calm'], f: 'worry', amp: 0 },
      check: { g: ['bw_pat', 'bw_calm', 'bw_hips'], f: 'worry', amp: 0 }, coach: { g: ['bw_what', 'bw_calm', 'bw_point', 'bw_hips'], f: 'shout', amp: .2 }, ump: { g: ['bw_stop', 'bw_calm', 'bw_point'], f: 'focus', amp: .1 }
    };
    function actor(o) { const R = ROLE[o.role]; return Object.assign({ w: 1, r: .62, sp: rnd(6.5, 9.5), dly: rnd(0, .7), ph: rnd(0, 6.28), per: rnd(1.6, 3.2), gi: Math.floor(Math.random() * 6), swap: rnd(.5, 2), pose: null, arr: false, amp: R.amp }, o); }
    function mkUmp(x, z) { const rig = makeChibi({ jersey: '#1a1a22', pants: '#3a3a44', cap: '#111', helmet: false }); scene.add(rig.root); rig.root.position.set(x, 0, z); return { rig, side: -1, x, z, tx: x, tz: z, arr: true }; }
    function setup(B) {
      const bs = G.half, ps = 1 - G.half, mz = MOUND.z, C = { list: [], said: {}, clk: 0, falls: 0 };
      /* 打者側在本壘方向（+z），投手側在二壘方向（-z） */
      const sgn = s => s === bs ? 1 : -1;
      const add = o => { const a = actor(o); C.list.push(a); return a; };
      if (E.bat) add({ role: 'batter', side: bs, rig: E.bat.rig, hx: 0, hz: mz + .85, x: E.bat.rig.root.position.x, z: E.bat.rig.root.position.z, dly: 0, sp: 7.5, w: .5 });
      if (E.F.P) add({ role: 'pitcher', side: ps, rig: E.F.P.rig, fo: E.F.P, hx: 0, hz: mz - .85, dly: 0, sp: 3, w: .5 });
      const free = {};
      for (const pos of POS_LIST) { const f = E.F[pos]; if (!f || pos === 'P') continue; (free[ps] = free[ps] || []).push({ rig: f.rig, fo: f, pos }); }
      for (const side of [bs, ps]) free[side] = (free[side] || []).concat(B.extras.filter(e => e.side === side).map(e => ({ rig: e.rig, ex: e })));
      for (const side of [bs, ps]) {
        const s = sgn(side), pool = free[side].slice().sort(() => Math.random() - .5);
        const take = pref => { const i = pref ? pool.findIndex(pref) : 0; return pool.splice(Math.max(0, i), 1)[0]; };
        const put = (m, role, hx, hz, o) => m && add(Object.assign({ role, side, rig: m.rig, fo: m.fo, ex: m.ex, hx: hx + rnd(-.18, .18), hz: hz + rnd(-.12, .12) }, o));
        /* 從背後抱住自家主角（投手方＝捕手抱住打者：依原版劇情） */
        if (side === ps) put(take(m => m.pos === 'C'), 'holder', .15, mz + 2.15, { side: ps, dly: 0, sp: 8.5 });
        else put(take(), 'check', -1.9, mz + 1.5, { dly: rnd(.3, .8) });
        if (side === ps) put(take(m => m.pos === '1B'), 'holder', 0, mz - 2.1, { dly: rnd(.1, .4) });
        /* 兩組衝動的人，左右各一，各有人拉 */
        const hotX = [-2.5 - rnd(0, .5), 2.4 + rnd(0, .6)], grabbed = Math.random() < .5 ? 0 : 1;
        for (let k = 0; k < 2; k++) {
          const h = put(take(), 'hot', hotX[k], mz + s * .8, { sp: rnd(8.5, 11), dly: rnd(.1, .6), k });
          if (h && (k === grabbed || Math.random() < .5)) { const g = put(take(), 'grab', hotX[k], mz + s * 2.0, { sp: h.sp * .92, dly: h.dly + rnd(.15, .4) }); if (g) { g.tied = h; h.held = true; } }
        }
        const nPeace = Math.random() < .5 ? 2 : 1;
        for (let k = 0; k < nPeace; k++) put(take(), 'peace', (side === bs ? 1.35 : -1.35) * (k ? 3.1 : 1), mz + s * .05, { dly: rnd(.4, 1.1) });
        /* 第二排叫囂、外圈觀望、慢半拍 */
        const back = [[-4.6, 2.2], [-1.6, 3.6], [1.4, 3.4], [4.4, 2.5], [-6.2, 3.8], [3.2, 4.9], [-3.3, 5.2], [6.4, 3.2], [.2, 5.8]].sort(() => Math.random() - .5);
        let b = 0;
        while (pool.length) {
          const m = take(), slot = back[b % back.length], extra = Math.floor(b / back.length) * 1.5; b++;
          const d = Math.hypot(slot[0], slot[1]), role = d < 4.6 ? (Math.random() < .7 ? 'shout' : 'peace') : pk(['watch', 'watch', 'late', 'shout']);
          put(m, role, slot[0] * rnd(.92, 1.1) + extra, mz + s * (slot[1] + extra), role === 'late' ? { dly: rnd(1.4, 2.8), sp: rnd(3, 4.5) } : role === 'watch' ? { dly: rnd(.5, 1.6), sp: rnd(4.5, 7) } : { dly: rnd(.2, 1.1) });
        }
        const st = teamStyle(side), c = { rig: makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, helmet: false }), side, x: (side === bs ? -1 : 1) * 15, z: mz + s * 4, arr: true };      // 教練（臨時人物，隨 extras 一起移除）
        c.tx = c.x; c.tz = c.z; scene.add(c.rig.root); c.rig.root.position.set(c.x, 0, c.z); B.extras.push(c);
        add({ role: 'coach', side, rig: c.rig, ex: c, x: (side === bs ? -1 : 1) * 15, z: mz + s * 4, hx: (side === bs ? -5.6 : 5.6), hz: mz + s * 1.1, sp: rnd(4.5, 5.5), dly: rnd(.7, 1.3) });
      }
      [[1.35, 0], [-1.35, 0], [6.2, -.2]].forEach((q, i) => { const u = mkUmp(i < 2 ? q[0] * 2 : 10, mz + 8 + i); B.extras.push(u); add({ role: 'ump', side: -1, rig: u.rig, ex: u, x: u.x, z: u.z, hx: q[0], hz: mz + q[1], dly: .35 + i * .3, sp: rnd(8, 9.5), k: i }); });
      for (const a of C.list) { if (a.x == null) { a.x = a.rig.root.position.x; a.z = a.rig.root.position.z; } a.rig.anim = a.role === 'pitcher' ? a.rig.anim : null; }
      /* 先把目標位置彼此錯開，才不會有人一直往別人身上擠 */
      /* 外圍的人往外拉開（Q 版頭大，視角上需要更寬的間距）；抱人／拉人者貼近一點 */
      const WIDE = { shout: 1.45, watch: 1.5, late: 1.55, peace: 1.3, coach: 1.3, hot: 1.2, grab: 1.15, check: 1.5, ump: 1.15 };
      for (const a of C.list) { const k = WIDE[a.role] || 1; a.hx *= k; a.hz = mz + (a.hz - mz) * k; a.r = /holder|grab/.test(a.role) ? .56 : /batter|pitcher/.test(a.role) ? .62 : a.role === 'hot' ? .7 : .84; }
      const T = C.list.map(a => ({ a, x: a.hx, z: a.hz, w: a.role === 'batter' || a.role === 'pitcher' ? 0 : 1, r: a.r + .08 }));
      CROWD.solve(T, 40); for (const t of T) { t.a.hx = t.x; t.a.hz = t.z; }
      B._c = C;
      say_('<em>捕手第一個衝上去從背後抱住打者！主審與雙方教練也趕了過來！</em>');
    }
    function goal(a, C, t, st) {      // 本幀想去的位置
      const mz = MOUND.z, s = a.side === G.half ? 1 : -1;
      let x = a.hx, z = a.hz;
      if (a.down > 0) return [a.x, a.z];
      if (a.amp) { const w = Math.sin(t * 6.283 / a.per + a.ph) * a.amp * (.35 + st * .3); z += (z > mz ? -1 : 1) * w; x += Math.cos(t * 4.1 / a.per + a.ph) * a.amp * .35; }
      if (a.tied) { x = a.tied.x * 1.03; z = a.tied.z + s * 1.3; }
      if (a.role === 'peace' && st >= 2) { x *= .8; }
      if (a.role === 'watch' && st >= 3) { z -= (z > mz ? 1 : -1) * 1.0; }
      return [x, z];
    }
    function faceTo(a, C) {
      const mz = MOUND.z, find = f => { let best = null, bd = 1e9; for (const q of C.list) if (q !== a && f(q)) { const d = Math.hypot(q.x - a.x, q.z - a.z); if (d < bd) { bd = d; best = q; } } return best; };
      let q = null;
      if (a.role === 'batter') q = find(o => o.role === 'pitcher');
      else if (a.role === 'pitcher') q = find(o => o.role === 'batter');
      else if (a.role === 'check') q = find(o => o.role === 'batter');
      else if (a.role === 'grab' && a.tied) q = a.tied;
      else if (a.role === 'holder') q = find(o => o.role === (a.hz > mz ? 'batter' : 'pitcher'));
      else if (a.role === 'peace') q = find(o => o.side >= 0 && o.side !== a.side && /hot|batter|pitcher|shout/.test(o.role)) ;
      else if (a.role === 'coach') q = find(o => o.role === 'ump');
      else q = find(o => o.side >= 0 && o.side !== a.side);
      if (q) faceRig(a.rig, q.x, q.z); else faceRig(a.rig, 0, mz);
    }
    function shove(C, st) {      // 升溫：某個衝動的人被對面推得踉蹌、跌坐在地
      const c = C.list.filter(a => a.role === 'hot' && a.arr && !a.down && !a.stag); if (!c.length) return;
      const a = pk(c), s = a.side === G.half ? 1 : -1; a.stag = .75; a.down = 0; a.vz = s * 3.2; a.vx = rnd(-1, 1); a.willFall = st >= 2; C.falls++;
      if (a.tied) a.tied = null;
      try { flowSfx('mitt'); CAMC.shake = Math.max(CAMC.shake || 0, .3); } catch (e) { }
    }
    function choreo(B, dt) {
      const C = B._c; if (!C) return; C.clk += dt; const t = C.clk, st = B.stage || 0;
      if (t > 2 && !C.said.s0) { C.said.s0 = 1; if (st === 0) say_('雙方怒目對峙、互相叫囂，隊友們死命拉住衝動的人。'); }
      if (st >= 1 && !C.said.s1) { C.said.s1 = 1; say_('<em>推擠開始了！被拉住的人還在往前衝，場面緊繃！</em>'); }
      if (st >= 2 && !C.said.s2) { C.said.s2 = 1; shove(C, st); C.again = t + 1.1; say_('<em>有人被推倒在地！勸架的人趕緊擋在中間！</em>'); }
      if (st >= 3 && !C.said.s3) { C.said.s3 = 1; shove(C, st); C.again = t + .7; say_('<em>另一邊也推起來了！主審和教練鑽進人堆裡拉人！</em>'); }
      if (st >= 2 && C.again && t > C.again && C.falls < (st >= 3 ? 4 : 2)) { shove(C, st); C.again = t + rnd(.8, 1.6); }
      for (const a of C.list) {
        const rig = a.rig; a.blocked = 0;
        if (t < a.dly) { rig.run = 0; continue; }
        if (a.stag > 0) {      // 被推開：往後踉蹌
          a.stag -= dt; a.x += a.vx * dt; a.z += a.vz * dt; CROWD.pose(rig, 'bw_stagger');
          if (a.stag <= 0 && a.willFall) a.down = rnd(1.6, 2.6);
          continue;
        }
        if (a.down > 0) { a.down -= dt; CROWD.pose(rig, 'bw_ground'); continue; }
        const g = goal(a, C, t, st), dx = g[0] - a.x, dz = g[1] - a.z, d = Math.hypot(dx, dz);
        const tol = a.arr ? (a.amp ? .3 : .55) : .25;
        if (d > tol) {
          const far = d > 1.2, sp = far ? a.sp * (st >= 2 ? 1.15 : 1) : 1.6, k = Math.min(d, sp * dt);
          a.x += dx / d * k; a.z += dz / d * k;
          if (far) { rig.anim = null; rig.run = a.sp > 6 ? 1.7 : .7; faceRig(rig, g[0], g[1]); a.pose = null; continue; }
          rig.run = 0;
        } else { rig.run = 0; a.arr = true; }
        if (!a.arr && d > 1.2) continue;
        const R = ROLE[a.role];
        a.swap -= dt * (1 + st * .2); if (a.swap <= 0 || !a.pose) { a.swap = rnd(.9, 2.3); a.gi++; a.pose = R.g[a.gi % R.g.length]; if (a.pose === 'bw_push' && st < 1) a.pose = 'bw_yell'; if (Math.random() < .35) emo(rig, R.f); }
        let name = a.pose;
        if (a.role === 'batter' || a.role === 'pitcher' || a.role === 'hot') { if (a.held || C.list.some(o => o.role === 'holder' && Math.hypot(o.x - a.x, o.z - a.z) < 1.7)) name = Math.sin(t * 2.1 + a.ph) > .1 ? 'bw_struggle' : a.pose; }
        CROWD.pose(rig, name); faceTo(a, C);
      }
      const ur = E.ump && (E.ump.rig || E.ump), solid = ur && ur.root && ur.root.visible ? [{ rig: ur, x: ur.root.position.x, z: ur.root.position.z, w: 0, r: .6 }] : [];
      CROWD.solve(solid.concat(C.list), 6);
      for (const a of C.list) {
        const y = typeof moundY === 'function' ? moundY(a.x, a.z) : 0;
        a.rig.root.position.set(a.x, y, a.z);
        if (a.fo) { a.fo.x = a.x; a.fo.z = a.z; a.fo.tx = a.x; a.fo.tz = a.z; a.fo.cover = null; a.fo.hasBall = false; }
        if (a.ex) { a.ex.x = a.x; a.ex.z = a.z; }
      }
    }
    const _sb = startBrawl;
    startBrawl = function (pt, anger) { const r = _sb.apply(this, arguments); if (on) { try { if (EV.brawl && EV.brawl.kind === 'brawl') setup(EV.brawl); } catch (e) { console.warn('[brawl]', e); } } return r; };
    const _ub = updateBrawl;
    updateBrawl = function (dt) {
      const B = EV.brawl; if (!on || !B || B.kind !== 'brawl' || !B._c || B.st === 'done') return _ub.apply(this, arguments);
      const ex = B.extras; B.extras = [];      // 原版不再移動／擺姿勢臨時人物
      try { _ub.apply(this, arguments); } finally { B.extras = ex.concat(B.extras); }
      if (B.st === 'done') { for (const a of B._c.list) { if (a.rig.anim && /^bw_/.test(a.rig.anim.name)) a.rig.anim = null; a.rig.run = a.ex ? 1.5 : 0; } return; }
      try {
        choreo(B, dt);
        for (const a of B._c.list) if (a.ex) rigStep(a.rig, dt);      // 臨時人物主迴圈不會更新，這裡更新
      } catch (e) { console.warn('[brawl]', e); }
    };
  } catch (err) { console.warn('[brawl-real]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzj-beanball.js >>>>>>>>>> */
'use strict';
/* v1.6.46 戰術：故意觸身球（只限玩家投手、非連線對戰）。
   戰術選單「投手」區選一次＝下一球生效：球種改為該投手會的隨機一種，落點直接砸向打者身體（頭／肋骨／手臂／手腕／大腿／膝／腳，輕重隨機），
   一定構成觸身球；之後走原本的觸身球流程（痛苦動作、流血、訓練員、衝突、驅逐…）。主審有機會認定為「故意」：觸身球張力上升、更容易衝突，
   頭部或被認定故意時累計惡意次數，重複犯規會被直接驅逐。再選一次＝取消。 */
(function () {
  try {
    if (typeof makePitch !== 'function' || typeof hbpEvent !== 'function' || typeof openTacPanel !== 'function') return;
    const pk = a => a[Math.floor(Math.random() * a.length)];
    const PARTS = [['thigh', .2], ['torso', .2], ['arm', .15], ['foot', .09], ['hand', .09], ['knee', .13], ['head', .14]];
    const ZONE = { head: [1.72, 1.92], torso: [1.1, 1.45], arm: [1.25, 1.55], hand: [1.0, 1.2], thigh: [.75, .98], knee: [.45, .62], foot: [.3, .42] };
    const wpick = () => { let r = Math.random(), s = 0; for (const [k, w] of PARTS) { s += w; if (r < s) return k; } return 'thigh'; };
    function ok() { try { return G.human >= 0 && G.human === 1 - G.half && G.mode === 'play' && G.phase === 'pre' && !G.pm && !G.intWalk && !G.over && !(typeof vsOn === 'function' && vsOn()) && E.bat && !curBatter().isPitcherBat; } catch (e) { return false; } }      // 玩家是投手（含生涯模式捕手叫暗號）
    function chip() {
      let c = document.getElementById('beanChip');
      if (!c) { c = document.createElement('div'); c.id = 'beanChip'; c.style.cssText = 'position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:60;padding:5px 16px;border-radius:999px;background:linear-gradient(90deg,#8d1010,#d9421a);color:#fff;font:900 13px "Noto Sans TC",sans-serif;letter-spacing:1px;box-shadow:0 6px 18px #000a;pointer-events:none;display:none'; c.textContent = '🎯 故意觸身球待命：下一球直接砸向打者'; document.body.appendChild(c); }
      c.style.display = G.bean ? 'block' : 'none';
    }
    window.armBean = function () { if (G.bean) return true; if (!ok()) { say('故意觸身球：只能在投球前、單機比賽、打者不是投手時使用'); return false; } G.bean = { bat: curBatter() }; say('<em>戰術：故意觸身球！</em>下一球將是隨機球種、直接砸向打者身體的球…後果自負。'); toast('故意觸身球', '#fff', '#b81f1f'); chip(); return true; };
    window.toggleBean = function () {
      if (G.bean) { G.bean = null; say('取消戰術：<em>故意觸身球</em>'); chip(); return; }
      if (!ok()) { say('故意觸身球：只能在投球前、單機比賽、打者不是投手時使用'); return; }
      G.bean = { bat: curBatter() }; say('<em>戰術：故意觸身球！</em>下一球將是隨機球種、直接砸向打者身體的球…後果自負。'); toast('故意觸身球', '#fff', '#b81f1f'); chip();
    };
    const _mp = makePitch;
    makePitch = function (p, id, x, y, acc) {
      const B = G.bean;
      if (!B || p !== curPitcher() || !E.bat) return _mp.apply(this, arguments);
      G.bean = null; try { chip(); } catch (e) { }
      if (B.bat !== curBatter()) return _mp.apply(this, arguments);
      const part = wpick(), z = ZONE[part], bx = E.bat.x, rid = (p.pitches && p.pitches.length) ? pk(p.pitches).id : id;
      const fx = bx + (Math.random() - .5) * (part === 'head' ? .22 : .5), fy = z[0] + Math.random() * (z[1] - z[0]);
      const pt = _mp.call(this, p, rid, fx, fy, typeof acc === 'number' ? Math.max(acc, .55) : acc);
      pt.hitBatter = true; pt.hbpPart = part; pt.hbpHigh = part === 'head'; pt.bean = true; pt.fx = fx; pt.fy = fy;
      return pt;
    };
    const _he = hbpEvent;
    hbpEvent = function (pt) {
      try {
        if (pt && pt.bean) {
          const p = pt.p, T = G.teams[1 - G.half], head = pt.hbpPart === 'head';
          T.hbpTension += head ? 2 : 1;      // 故意的：對方更火大、衝突機率上升
          if (head || Math.random() < (.35 + (p.hbp ? .25 : 0))) { p.hbp = (p.hbp || 0) + 1; say('<em>主審認定這是故意觸身球！</em>'); try { toast('故意！', '#fff', '#c60'); } catch (e) { } }
          if (G.log) G.log.push('故意觸身球');
        }
      } catch (e) { console.warn('[bean]', e); }
      return _he.apply(this, arguments);
    };
    const _tp = openTacPanel;
    openTacPanel = function () {
      _tp.apply(this, arguments);
      try {
        const sub = document.getElementById('sub'); const items = [...sub.querySelectorAll('.pbtn')], ibb = items.find(d => d.textContent.indexOf('敬遠') === 0); if (!ibb) return;
        const d = document.createElement('div'); d.className = 'pbtn'; d.innerHTML = (G.bean ? '✔ ' : '') + '故意觸身球　<span>' + (G.bean ? '已待命：下一球直接砸向打者（再按一次＝取消）' : '下一球改成隨機球種、直接砸向打者身體，輕重隨機；可能引發衝突、驅逐，後果自負') + '</span>';
        if (G.bean) d.style.outline = '2px solid #ffd84a'; d.onclick = () => { window.toggleBean(); sub.classList.add('hide'); };
        ibb.after(d);
      } catch (e) { console.warn('[bean]', e); }
    };
  } catch (err) { console.warn('[beanball]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzk-motion-detail.js >>>>>>>>>> */
'use strict';
/* v1.6.48 肢體細節疊加層：在 setRigPose 之後加一層「次要動作」，不取代原本任何姿勢。只用方向明確／對稱的參數（手肘、膝、前傾、頭穩定、起伏、擺動）。
   跑動：依速度前傾、手肘擺臂彎曲、抬膝、上下起伏、軀幹與擺臂反向扭轉、頭部穩定、起步前傾／急停後仰。
   待機：呼吸、重心左右轉移、隨機左右張望、偶爾聳肩；守備待位：小幅彈跳、手套微動、球投出後前傾蓄勢；打者站姿：揮棒前小幅擺棒、屈膝律動。
   揮棒：低頭看球、收尾減速。投球：抬腿屈膝、手套手收胸、頭穩定盯捕手、收尾前衝＋後腿甩起。
   傳球：擺臂前手肘收、收尾前傾。接球：緩衝下沉。撿球／撲接／滑壘：屈膝壓低、手肘保護、抬頭。關閉：localStorage cpbl2027.motion=0 */
(function () {
  try {
    if (typeof setRigPose !== 'function') return;
    let on = true; try { on = localStorage.getItem('cpbl2027.motion') !== '0'; } catch (e) { }
    const cl = (v, a, b) => v < a ? a : v > b ? b : v, A = (p, k, v) => { p[k] = (p[k] || 0) + v; };
    const CAP = { ale: 1.85, are: 1.85, lke: 1.9, rke: 1.9 }, AC = (p, k, v) => { const c = p[k] || 0; p[k] = v > 0 ? Math.max(c, Math.min(CAP[k], c + v)) : c + v; };      // 手肘／膝蓋：原姿勢已經彎很多，只補到解剖上限內的餘量
    const SKIP = { hbpPain: 1, writhe: 1, down: 1, ko: 1, eject: 1, cel1: 1, cel2: 1, cel3: 1, cel4: 1, cel5: 1, cel6: 1, cel7: 1 };
    function polish(r, p) {
      if (!on || !r || !r.root || window.__ff) return;
      const a = r.anim, nm = a && a.name; if (nm && SKIP[nm]) return;
      const now = performance.now(), dt = cl((now - (r._tm0 || now)) / 1000, .004, .1); r._tm0 = now;
      const sd = r._sd == null ? (r._sd = Math.random() * 100) : r._sd, t = (r.t || 0) + sd;
      const rw = cl(r._rw || 0, 0, 1), run = r.run || 0, k = cl(run / 6, 0, 1), ph = r._ph || 0;
      const da = (run - (r._run0 == null ? run : r._run0)) / dt; r._run0 = run;
      const pr = a && a.dur && a.dur < 50 ? cl(a.t / a.dur, 0, 1) : null, at = a ? a.t || 0 : 0;
      const bx0 = p.bx || 0, by0 = p.by || 0, bz0 = p.bz || 0;
      /* ---- 眼神追球：球在場上時，野手／投手／捕手／主審／跑者的頭會轉向球（頭相對身體的偏轉，最多約 ±66°，平順跟隨）---- */
      try {
        const bm = typeof ballMesh !== 'undefined' ? ballMesh : null, live = bm && bm.visible && typeof G !== 'undefined' && G.mode === 'play' && !(nm && (nm === 'swing' || nm === 'slide' || nm === 'hdive' || nm === 'dive' || nm === 'throw' || nm === 'gthrow' || nm === 'bunt'));
        const isBat = typeof E !== 'undefined' && E.bat && E.bat.rig === r;
        let want = 0;
        if (live && !isBat) { const dx = bm.position.x - r.root.position.x, dz = bm.position.z - r.root.position.z; if (dx * dx + dz * dz > 4) { let d = Math.atan2(dx, dz) - r.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); want = cl(d, -1.15, 1.15); } }
        r._hyT = (r._hyT || 0) + (want - (r._hyT || 0)) * Math.min(1, dt * 9);
        if (Math.abs(r._hyT) > .01) A(p, 'hy', r._hyT * .85);
      } catch (e) { }
      /* ---- 跑動 ---- */
      if (rw > .02 && !nm) {
        const w = rw * (.35 + .65 * k);
        A(p, 'bx', .05 * w + cl(da * .004, -.07, .09) * rw);                                   // 前傾；起步更前傾、急停後仰
        A(p, 'by', Math.sin(ph) * .07 * w);                                                       // 軀幹與擺臂反向扭轉
        A(p, 'y', Math.abs(Math.sin(ph)) * .018 * w);                                             // 步伐起伏
        AC(p, 'ale', Math.max(0, Math.sin(ph)) * .2 * k * rw);               // 擺臂時手肘約 90°，前擺更彎
        AC(p, 'are', Math.max(0, -Math.sin(ph)) * .2 * k * rw);
        AC(p, 'lke', Math.max(0, Math.sin(ph + 1.6)) * .3 * k * rw); AC(p, 'rke', Math.max(0, -Math.sin(ph + 1.6)) * .3 * k * rw);      // 後蹬收小腿、抬膝
        A(p, 'hx', -bx0 * .3 * rw); A(p, 'hy', -by0 * .5 * rw);                                // 頭穩定，視線不跟著晃
        if (da < -18 && run < 2) A(p, 'y', -.02 * rw);                                          // 急停：重心下沉
      }
      /* ---- 壘上跑者離壘蓄勢：微前傾、屈膝、重心下沉、隨節奏輕晃 ---- */
      else if (!nm && typeof E !== 'undefined' && typeof G !== 'undefined' && (G.phase === 'pre' || G.phase === 'pitch') && E.runners && E.runners.some(q => q && q.rig === r)) {
        const lv = G.phase === 'pitch' ? 1 : .6; A(p, 'bx', .1 * lv); A(p, 'y', -.02 * lv + Math.sin(t * 4) * .008); AC(p, 'lke', .22 * lv); AC(p, 'rke', .22 * lv); AC(p, 'ale', .12); AC(p, 'are', .12); A(p, 'bz', Math.sin(t * 2) * .04);
      }
      /* ---- 待機（沒動作、沒在跑） ---- */
      else if (!nm && rw < .15) {
        A(p, 'bx', Math.sin(t * 1.7) * .012); A(p, 'bz', Math.sin(t * .5) * .02); A(p, 'y', Math.sin(t * 1.7) * .004);
        const gl = Math.sin(t * .23) > .55 ? Math.sin(t * .8) * .14 : 0; A(p, 'hy', gl); if (Math.sin(t * .17 + 2) > .93) A(p, 'hx', .08);            // 偶爾左右張望、低頭
        if (Math.sin(t * .09 + 1) > .97) { AC(p, 'ale', .12); AC(p, 'are', .12); }                                                                         // 偶爾聳肩動手
      }
      /* ---- 守備待位 ---- */
      else if (nm === 'ready') {
        A(p, 'y', Math.sin(t * 3.2) * .012); A(p, 'bz', Math.sin(t * 1.3) * .035); AC(p, 'ale', .1 + Math.sin(t * 2.1) * .06);
        AC(p, 'lke', .12 + Math.sin(t * 3.2) * .05); AC(p, 'rke', .12 - Math.sin(t * 3.2) * .05);
        if (typeof G !== 'undefined' && G.phase === 'pitch') { A(p, 'bx', .06); AC(p, 'lke', .1); AC(p, 'rke', .1); }      // 球投出：重心前壓準備動
      }
      /* ---- 打者：站姿與揮棒 ---- */
      else if (typeof E !== 'undefined' && E.bat && E.bat.rig === r && !nm && typeof G !== 'undefined' && (G.phase === 'pre' || G.phase === 'pitch')) {
        const lv = G.phase === 'pitch' ? 1.6 : 1;
        AC(p, 'are', Math.sin(t * 5.5) * .08 * lv); AC(p, 'ale', Math.sin(t * 5.5 + 1) * .08 * lv); A(p, 'bz', Math.sin(t * 2.3) * .03 * lv);
        AC(p, 'lke', .1 + Math.sin(t * 2.3) * .06 * lv); AC(p, 'rke', .1 - Math.sin(t * 2.3) * .06 * lv);
        if (G.phase === 'pitch') { A(p, 'by', -.05); A(p, 'hx', .03); }      // 投球出手：身體微向後蓄力、頭穩定盯球
      }
      else if (nm === 'swing') {
        const q = pr == null ? cl(at / .5, 0, 1) : pr;
        A(p, 'hx', q < .55 ? .1 : .04); A(p, 'hy', -(by0) * .35);                                      // 低頭看球到接觸點，之後才慢慢抬頭
        AC(p, 'rke', Math.sin(q * Math.PI) * .25); AC(p, 'lke', .08 * (1 - q));                          // 後腳蹬轉離地、前腳撐住
        if (q > .6) { AC(p, 'ale', .12 * (q - .6) / .4); AC(p, 'are', .12 * (q - .6) / .4); }            // 收尾雙手收到肩旁
      }
      /* ---- 投球 ---- */
      else if (nm === 'windup' || nm === 'stretch' || nm === 'pitch' || nm === 'legkick') {
        const q = pr == null ? cl(at / .9, 0, 1) : pr;
        A(p, 'hx', -bx0 * .5); A(p, 'hy', -by0 * .6);                                                      // 頭穩定、視線盯著捕手
        AC(p, 'ale', nm === 'pitch' ? .1 : .35 * Math.sin(Math.min(1, q * 2) * Math.PI / 2));            // 手套手收向胸前
        AC(p, 'lke', Math.sin(cl(q * 1.4, 0, 1) * Math.PI) * .35); AC(p, 'rke', Math.sin(cl(q * 1.4, 0, 1) * Math.PI) * .18);      // 抬腿屈膝
        if (nm === 'pitch' && q > .55) { A(p, 'bx', .12 * (q - .55) / .45); AC(p, 'rke', .5 * (q - .55) / .45); A(p, 'hx', .05 * (q - .55) / .45); }      // 收尾：身體前衝、後腳甩起
      }
      /* ---- 傳球／接球／撿球／撲接／滑壘 ---- */
      else if (nm === 'throw' || nm === 'gthrow') {
        const q = pr == null ? cl(at / .45, 0, 1) : pr;
        A(p, 'hy', -by0 * .5); AC(p, 'ale', .3 * (1 - q)); AC(p, 'lke', .12 * (1 - q)); if (q > .55) A(p, 'bx', .1 * (q - .55) / .45);      // 前手收、盯目標、收尾前傾
      }
      else if (nm === 'catch' || nm === 'pcatch') {
        const q = cl(at / .35, 0, 1); A(p, 'y', -Math.sin(q * Math.PI) * .04); AC(p, 'ale', Math.sin(q * Math.PI) * .3); AC(p, 'lke', Math.sin(q * Math.PI) * .15); AC(p, 'rke', Math.sin(q * Math.PI) * .15);      // 手套緩衝下沉
      }
      else if (nm === 'pickup') { AC(p, 'lke', .3); AC(p, 'rke', .3); A(p, 'bx', .08); AC(p, 'ale', .15); }
      else if (nm === 'dive' || nm === 'hdive') { A(p, 'hx', nm === 'hdive' ? -.02 : -.1); AC(p, 'ale', .12); AC(p, 'are', .12); AC(p, 'lke', .25); AC(p, 'rke', .35); }
      else if (nm === 'slide') { A(p, 'hx', -.22); AC(p, 'ale', .35); AC(p, 'are', .35); AC(p, 'lke', .15); AC(p, 'rke', .5 + Math.sin(at * 9) * .05); A(p, 'y', Math.sin(at * 14) * .006); }      // 抬頭看壘、手肘彎起保護、後腿彎曲、輕微顛簸
    }
    const _s = setRigPose;
    setRigPose = function (r, p) { if (!on || !p) return _s.apply(this, arguments); const q = Object.assign({}, p); try { polish(r, q); } catch (e) { return _s.apply(this, arguments); } return _s.call(this, r, q); };      // 複製後再疊加：原姿勢物件若被重複使用也不會累積
  } catch (err) { console.warn('[motion-detail]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzl-runner-lead.js >>>>>>>>>> */
'use strict';
/* v1.6.50 跑者離壘選擇＋電腦智慧離壘
   【玩家進攻】每位壘上跑者旁出現小標籤「↔ 離壘 標準」，點一下循環：標準 → 大幅 → 保守。大幅＝離壘 ×1.3（到下一壘更近、起跑更快，盜壘／安打推進有利），
   但被牽制出局機率明顯上升（離壘越遠、投手牽制能力越強越危險）；保守＝×0.7（幾乎不會被牽制，但推進吃虧、也較難盜壘）。每個跑者各自設定、跑到下一壘會保留。
   【電腦進攻】每球前依：跑者腳程與企圖心、局數／比分／出局數（落後追分、兩出局、後段close 的比賽更敢；大幅領先或三壘上更保守）、
   投手狀態（牽制能力、左投看一壘、剛連續牽制過、跑者已被牽制警戒、體力下降、心情浮躁、被看穿）決定 保守／標準／大幅／（快腿＋必須搶分時）極大離壘。
   你當投手時，電腦跑者大幅離壘會出現「離壘很大」提示，可以把握機會牽制。單機限定（連線對戰不啟用）。關閉：localStorage cpbl2027.lead=0 */
(function () {
  try {
    if (typeof prePitch !== 'function' || typeof pickoffSuccess !== 'function') return;
    let on = true; try { on = localStorage.getItem('cpbl2027.lead') !== '0'; } catch (e) { }
    const FACT = { '-1': .7, '0': 1, '1': 1.35, '2': 1.75, '3': 2.2 }, NAME = { '-1': '保守', '0': '標準', '1': '大', '2': '超大', '3': '極限' };
    const cl = (v, a, b) => v < a ? a : v > b ? b : v;
    const vs = () => { try { return typeof vsOn === 'function' && vsOn(); } catch (e) { return false; } };
    const humanBats = () => { try { return typeof mineBats === 'function' && mineBats() && G.human >= 0; } catch (e) { return false; } };
    /* 電腦離壘倍率（連續值 0.7～1.6）：有得分機會／逆轉局面／快腿都會拉遠，再依投手與場面逐球微調 */
    function aiFactor(r, i) {
      let L; try { L = lvl(); } catch (e) { L = { learn: 1 }; } if (L && L.learn === 0) return 1;
      const pl = r.pl, spd = pl.spd || 55, agg = pl.agg || 50, pp = curPitcher(), sd = ((((r.id || 1) * 37) % 100) / 100 - .5) * .12;
      const me = G.score[G.half] || 0, op = G.score[1 - G.half] || 0, diff = me - op, inn = G.inning, last = G.innings || 9, late = inn >= last - 2, mid = inn >= Math.ceil(last / 2);
      /* 進取分：越高越想離壘遠 */
      let up = (spd - 55) * .035 + (agg - 50) * .012 + sd;                                            // 腳程快、企圖心高
      if (i >= 1) up += i === 1 ? .38 : .12;                                                          // 得分圈：二壘一支安打就能回來；三壘靠暴投／捕逸
      if (i === 0 && G.outs < 2 && (G.on[1] || G.on[2]) === null) up += .05;
      if (diff <= 0 && diff >= -3 && mid) up += .22 + (late ? .2 : 0);                                // 落後追分
      if (diff >= -1 && diff <= 0 && late) up += .25;                                                 // 這個人回來就追平／超前
      if (diff === 1 && late && i >= 1) up += .1;                                                     // 領先一分：多拿一分就安全
      if (G.outs === 2) up += .28;                                                                    // 兩出局：一擊就全力跑
      else if (G.outs === 0 && i === 1 && diff < 0) up += .12;
      if (diff >= 4) up -= .55; else if (diff >= 2 && late) up -= .25;                                // 大幅領先：不冒險
      if (G.strikes === 2 && G.outs < 2) up -= .04; if (G.balls === 3) up += .05;                     // 逐球微調：兩好球要防三振後被牽制
      /* 風險：投手與守備 */
      let dn = 0; try { dn += pickAbility(i) * 1.0; } catch (e) { }
      if (pp.hand === 'L' && i === 0) dn += .35;                                                      // 左投面向一壘
      dn += (G.pickCount || 0) * .2 + (r.wary || 0) * .9; if (r.tellRead) dn += .5;
      if ((pp.fatigue || 0) > 60) dn -= .18; if ((pp.ctl || 60) < 45) dn -= .08; try { if (moodOf(pp) < 35) dn += .08; } catch (e) { }
      const C = E.F && E.F.C, arm = C && C.pl && (C.pl.arm != null ? C.pl.arm : C.pl.thr); if (arm != null) dn += arm < 45 ? -.15 : arm > 70 ? .15 : 0;
      let f = 1 + (up - dn) * .23;
      const chance = i >= 1 || (diff <= 0 && diff >= -2 && late) || spd >= 65;                         // 有得分機會／逆轉／快腿：至少比標準遠一點（除非投手很會牽制）
      if (chance && dn < .45) f = Math.max(f, 1.1 + Math.max(0, (spd - 65)) * .004);
      return cl(f, .7, 1.5);
    }
    function apply() {
      if (!on || G.mode !== 'play' || vs()) return;
      const hb = humanBats();
      for (let i = 0; i < 3; i++) {
        const r = G.on[i]; if (!r || r.state !== 'on' || !r.leadMax) continue;
        if (r._lmSet == null || Math.abs(r.leadMax - r._lmSet) > 1e-6) r._lm0 = r.leadMax;      // 原本的重算（換打者）→ 以新值當基準
        if (hb) { r.leadF = r.leadPref == null ? null : FACT[r.leadPref]; }
        else {
          const tg = aiFactor(r, i); r.leadF = r.leadF == null ? tg : r.leadF + cl(tg - r.leadF, -.09, .09);      // 逐球漸進調整，不會忽大忽小
          const np = r.leadF >= 1.4 ? 2 : r.leadF >= 1.17 ? 1 : r.leadF < .87 ? -1 : 0; r.leadPref = np;
          if (np >= 1 && !(typeof engBats === 'function' && engBats()) && r._ann !== np) { r._ann = np; try { say(`<em>${r.pl.name}</em>離壘拉得很大，準備搶下一個壘包！`); toast('離壘很大！', '#fff', '#c60'); } catch (e) { } }
          if (np < 1) r._ann = null;
        }
        r.leadMax = r._lm0 * (r.leadF == null ? 1 : r.leadF); r._lmSet = r.leadMax;
      }
    }
    const _pp = prePitch; prePitch = function () { const x = _pp.apply(this, arguments); try { apply(); } catch (e) { console.warn('[lead]', e); } return x; };
    const _apt = aiPickoffThink;      // 離得越遠，投手越常回頭牽制
    aiPickoffThink = function () {
      const out = _apt.apply(this, arguments); if (!on || out >= 0 || (G.pickCount || 0) >= 3 || lvl().learn === 0 || (curPitcher().fatigue || 0) > 80) return out;
      for (const i of [2, 1, 0]) { const r = G.on[i]; if (r && r.state === 'on' && r.leadF >= 1.7 && Math.random() < (r.leadF >= 2 ? .4 : .22)) return i; }
      return out;
    };
    const _ps = pickoffSuccess;
    pickoffSuccess = function (r) {
      const out = _ps.apply(this, arguments); if (!on || !r) return out;
      const f = r.leadF; if (f == null) return out;
      if (f >= 1.7) {      // v1.6.98：超大／極限離壘：回壘距離長，額外的被牽制風險
        if (out) return true; if ((r.leadAtPick != null ? r.leadAtPick : r.lead || 0) < 3) return false;
        let ab = 0; try { ab = pickAbility(r.from - 1); } catch (e) { }
        return Math.random() < cl((f >= 2 ? .2 : .06) + ab * .2 - ((r.pl.spd || 55) - 60) * .003, .08, .6);
      }
      if (f > 1.1) { if (out) return true; let ab = 0; try { ab = pickAbility(r.from - 1); } catch (e) { } const cpuRun = !(typeof mineBats === 'function' && mineBats()); return Math.random() < clamp0(((f - 1.15) * .18 + ab * .04 * Math.min(1, (f - 1) / .3) + Math.max(0, (r.leadAtPick != null ? r.leadAtPick : r.lead || 0) - 3.4) * .03) * (cpuRun ? .7 : 1), 0, .2); }      // 離壘越遠越容易被抓
      if (f < .9) return out && Math.random() < .45;      // 保守：多半能回壘
      return out;
    };
    const clamp0 = cl;
    /* ---- 玩家的離壘標籤 ---- */
    const els = [], _v = new THREE.Vector3();
    function css() { if (document.getElementById('ldCss')) return; const s = document.createElement('style'); s.id = 'ldCss'; s.textContent = '.ldChip{position:fixed;z-index:44;display:none;padding:5px 10px;border-radius:999px;font:800 12px/1 "Noto Sans TC",sans-serif;color:#fff;background:#2b3345e6;border:1px solid #ffffff44;box-shadow:0 4px 12px #0008;cursor:pointer;user-select:none;-webkit-user-select:none;white-space:nowrap;min-height:26px;touch-action:manipulation}.ldChip[data-p="1"],.ldChip[data-p="2"],.ldChip[data-p="3"]{background:linear-gradient(90deg,#b8420f,#e8791c);border-color:#ffd9a0}.ldChip[data-p="-1"]{background:#1f5f9aee;border-color:#9fd0ff}'; document.head.appendChild(s); }
    function mk(i) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ldChip'; b.onclick = e => { e.stopPropagation(); const r = G.on[i]; if (!r || r.state !== 'on') return; const p = r.leadPref == null ? 0 : r.leadPref; r.leadPref = p >= 3 ? -1 : p + 1; if (G.leadMode) G.leadMode = 0; apply(); try { say(`${r.pl.name}：<em>${NAME[r.leadPref]}離壘</em>${r.leadPref > 0 ? '（到下一壘更近，但更容易被牽制）' : r.leadPref < 0 ? '（不易被牽制，推進較吃虧）' : ''}`); } catch (er) { } }; document.body.appendChild(b); els[i] = b; return b; }
    function tick() {
      requestAnimationFrame(tick);
      try {
        css(); const cv = document.getElementById('gl'), ok = on && !vs() && G.mode === 'play' && !G.over && humanBats() && !G.intWalk && !G.walking && (G.phase === 'pre' || G.phase === 'windup') && cv;
        for (let i = 0; i < 3; i++) {
          const r = ok && G.on[i], b = els[i] || (r ? mk(i) : null); if (!b) continue;
          if (!r || r.state !== 'on') { b.style.display = 'none'; continue; }
          const rc = cv.getBoundingClientRect(), sp = r.rig.root.position; _v.set(sp.x, 2.3, sp.z).project(camera);      // v1.6.98：跟在跑者頭上 if (_v.z > 1) { b.style.display = 'none'; continue; }
          const x = rc.left + (_v.x * .5 + .5) * rc.width, y = rc.top + (-_v.y * .5 + .5) * rc.height, p = r.leadPref == null ? 0 : r.leadPref;
          b.style.display = 'block'; b.dataset.p = p; const t = NAME[p]; if (b.textContent !== t) b.textContent = t;
          const w = b.offsetWidth, h = b.offsetHeight; b.style.left = cl(x - w / 2, rc.left + 4, rc.right - w - 4) + 'px'; b.style.top = cl(y - h - 2, rc.top + 50, rc.bottom - 140) + 'px';
        }
      } catch (e) { }
    }
    window.__lead = { apply, aiFactor, hb: humanBats };
    tick();
  } catch (err) { console.warn('[runner-lead]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzm-rules.js >>>>>>>>>> */
'use strict';
/* v1.6.52 規則補強：內野高飛（Infield Fly）
   條件：一二壘有人（含滿壘）、少於兩出局、界內飛球（非平飛球、非短打）、內野手（含投手、捕手）能以一般守備動作接到。
   主審在球還在空中時宣告「內野高飛！打者出局」並做出手勢；打者視為出局，跑者可以選擇是否離壘（沿用原本的觸壘後進壘判斷）。
   遊戲裡野手接飛球不會漏接，所以這條規則的實質效果是「宣告＋打者不用跑」，不影響原本的傷病、盜壘等流程。關閉：localStorage cpbl2027.rules=0 */
(function () {
  try {
    if (typeof launchBall !== 'function') return;
    let on = true; try { on = localStorage.getItem('cpbl2027.rules') !== '0'; } catch (e) { }
    const IF = { P: 1, C: 1, '1B': 1, '2B': 1, SS: 1, '3B': 1 };
    function ifrCheck(pl, plan) {
      if (!on || !pl || !plan || G.outs >= 2 || !G.on[0] || !G.on[1]) return false;
      if (!pl.fair || pl.foul || pl.bunt || (pl.res && pl.res.bunt) || (pl.cl && pl.cl.hr)) return false;
      if (pl.kind !== 'pu' && pl.kind !== 'fb') return false;      // 平飛球（ld）、滾地球不算
      if (!plan || plan.kind !== 'catch' || !plan.f || !IF[plan.f.pos]) return false;      // 要是內野手一般守備能接到的球
      const d = pl.land ? pl.land.d : 99; return d < 38;
    }
    window.__ifrCheck = ifrCheck;
    const _lb = launchBall;
    launchBall = function () {
      const r = _lb.apply(this, arguments);
      try {
        if (typeof PL !== 'undefined' && PL && !PL.ifr && ifrCheck(PL, PL.plan)) {
          PL.ifr = true;
          const loaded = !!G.on[2];
          say(`<em>內野高飛！</em>${loaded ? '滿壘' : '一二壘有人'}，主審宣告<em>打者出局</em>，跑者可自行決定要不要離壘。`);
          try { toast('內野高飛！打者出局', '#fff', '#c33'); } catch (e) { }
          try { if (E.ump) E.ump.anim = { name: 'ump', t: 0, dur: 1.1, opt: {} }; } catch (e) { }
        }
      } catch (e) { console.warn('[rules]', e); }
      return r;
    };
  } catch (err) { console.warn('[rules]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzn-vx-menu.js >>>>>>>>>> */
'use strict';
/* v1.6.53 修正：影片風格 HUD 把「戰術／守備調整／代打代跑／換投／設定／存檔…」（#acts 裡的按鈕）和 ABS 挑戰面板（在被隱藏的 #leftCol 裡）整個藏起來，
   導致電腦版沒有地方可以選。這裡：①ABS 挑戰面板在需要時重新顯示（CSS）②上方列新增「☰ 戰術・設定」選單，列出 #acts／#actMore 裡目前可用的所有按鈕，
   點選＝觸發原按鈕（按鈕文字與開關狀態即時讀取）。ABS 挑戰另外在選單最上方也有捷徑。鍵盤：M 開關選單（C 挑戰、E 牽制等原快捷鍵不變）。 */
(function () {
  try {
    const top = document.getElementById('vxTop'); if (!top) return;
    const btn = document.createElement('button'); btn.type = 'button'; btn.setAttribute('data-a', 'menu'); btn.innerHTML = '☰ 戰術・設定<kbd>M</kbd>'; top.insertBefore(btn, top.firstChild);
    let menu = null;
    const SKIP = /返回主選單|存檔|讀取/;      // 這些放在最後面並標成次要，避免誤觸
    function items() {
      const out = [], seen = new Set();
      const abs = document.getElementById('absPanel'), go = document.getElementById('absGo');
      if (abs && go && !abs.classList.contains('hide')) out.push({ el: go, text: '🦅 ' + go.textContent.trim() + '　' + ((document.getElementById('absRem') || {}).textContent || ''), hot: true });
      const nodes = [].concat([...document.querySelectorAll('#acts > .abtn')], [...document.querySelectorAll('#actMore .abtn')]);
      for (const b of nodes) {
        if (seen.has(b) || b.id === 'btnMore') continue; seen.add(b);
        if (b.classList.contains('hide') || b.style.display === 'none') continue;
        const t = b.textContent.replace(/\s+/g, ' ').trim(); if (!t) continue;
        out.push({ el: b, text: t, dis: !!b.disabled, sec: SKIP.test(t) });
      }
      return out.sort((a, b) => (a.hot ? -1 : 0) - (b.hot ? -1 : 0) || (a.sec ? 1 : 0) - (b.sec ? 1 : 0));
    }
    function css() {
      if (document.getElementById('vxMenuCss')) return; const s = document.createElement('style'); s.id = 'vxMenuCss';
      s.textContent = '#vxMenu{position:fixed;z-index:75;top:calc(56px + env(safe-area-inset-top,0px));right:calc(10px + env(safe-area-inset-right,0px));width:min(340px,92vw);max-height:calc(100vh - 80px);overflow:auto;padding:8px;border-radius:14px;background:linear-gradient(180deg,#1a2438f2,#0a0f1af2);border:1px solid #ffffff30;box-shadow:0 14px 40px #000a;display:none;-webkit-overflow-scrolling:touch}'
        + '#vxMenu.on{display:block}#vxMenu h4{margin:4px 6px 6px;font:900 12px "Noto Sans TC",sans-serif;letter-spacing:2px;color:#ffcf4a}'
        + '#vxMenu button{display:block;width:100%;text-align:left;margin:0 0 5px;padding:11px 14px;min-height:44px;border-radius:10px;border:1px solid #ffffff26;background:#ffffff10;color:#fff;font:700 14px/1.3 "Noto Sans TC",sans-serif;cursor:pointer}'
        + '#vxMenu button:hover{background:#ffffff24}#vxMenu button:active{transform:scale(.98)}#vxMenu button[disabled]{opacity:.4;cursor:default}#vxMenu button.hot{background:linear-gradient(90deg,#0b5ea8,#1688d8);border-color:#8fd0ff}#vxMenu button.sec{opacity:.75;font-weight:600}';
      document.head.appendChild(s);
    }
    function close() { if (menu) menu.classList.remove('on'); }
    function open() {
      css(); if (!menu) { menu = document.createElement('div'); menu.id = 'vxMenu'; document.body.appendChild(menu); }
      menu.innerHTML = '<h4>戰術・設定</h4>'; const list = items();
      if (!list.length) { const p = document.createElement('div'); p.style.cssText = 'padding:10px;opacity:.7;font:13px "Noto Sans TC"'; p.textContent = '目前沒有可用的選項'; menu.appendChild(p); }
      for (const it of list) { const b = document.createElement('button'); b.type = 'button'; b.textContent = it.text; if (it.hot) b.className = 'hot'; else if (it.sec) b.className = 'sec'; if (it.dis) b.disabled = true; b.onclick = e => { e.stopPropagation(); close(); setTimeout(() => { try { it.el.click(); } catch (er) { console.warn('[vxmenu]', er); } }, 30); }; menu.appendChild(b); }
      menu.classList.add('on');
    }
    const toggle = () => (menu && menu.classList.contains('on')) ? close() : open();
    btn.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); toggle(); }, true);
    document.addEventListener('pointerdown', e => { if (menu && menu.classList.contains('on') && !e.target.closest('#vxMenu') && !e.target.closest('#vxTop')) close(); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); else if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') && typeof G !== 'undefined' && G.mode === 'play') { toggle(); } });
    setInterval(() => { if (typeof G !== 'undefined' && G.mode !== 'play') close(); }, 800);
  } catch (err) { console.warn('[vx-menu]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzo-bugfix.js >>>>>>>>>> */
'use strict';
/* v1.6.55 修正集
   ① 觸殺：持球野手站在壘包旁（或本壘）等跑者時，原判定要「跑者還沒進入踩壘範圍（離壘包中心 1.05m）」才能觸殺，但手套只碰得到 0.85m，
      所以守備員守在壘上、球早到，跑者照樣安全進壘或得分。現在：持球野手在那個壘包 1.5m（本壘 2.0m）內、跑者尚未踩到壘、手套可及範圍（滑壘 2.0m／一般 1.6m）內 → 觸殺（封殺由原邏輯處理）。
   ② 跑者剛踩到壘、持球野手馬上碰到他（非強迫進壘）：原本直接安全；現在是 close play，可進 ABS 判決（防守方可挑戰、有機率被誤判）。
   ③ 底部實況字幕：手機版限制 2 行、溢出被截；改成自動縮字到完整顯示（最多 3 行）。
   ④ 頂部更新提示列：不再跑馬燈（靜態置中、可換行），避免整條一直跳動。
   ⑤ 比賽中所有 HUD 關閉 backdrop-filter（疊在 WebGL 畫面上會閃爍），改用較實的底色。
   關閉①②：localStorage cpbl2027.tagfix=0 */
(function () {
  try {
    let on = true; try { on = localStorage.getItem('cpbl2027.tagfix') !== '0'; } catch (e) { }
    /* ---- ①② 觸殺 ---- */
    if (typeof tagCheck === 'function' && typeof forcedNow === 'function') {
      const P = { x: 0, z: 0 }, _tc = tagCheck;
      function extra() {
        if (!on || typeof PL === 'undefined' || !PL || G.over || G.outs >= 3) return;
        const f = PL.holder; if (!f || !f.hasBall || PL.pick || (PL.foul && !PL.foulOut)) return;
        for (const r of E.runners.slice()) {
          if (r.state === 'run') {
            if (r.ruledSafe || r.reviewed || r.pre > 0 || forcedNow(r)) continue;
            const b = r.dir > 0 ? r.to : r.from; if (b == null || b < 0) continue;
            const bs = baseSpot(b), dF = dist2(f.x, f.z, bs.x, bs.z); if (dF > (b >= 4 ? 2.0 : 1.5)) continue;
            const untouched = r.dir > 0 ? r.s < runnerThr(r) : r.s > runnerBackThr(); if (!untouched) continue;
            runnerXZ(r, P); if (dist2(f.x, f.z, P.x, P.z) > (r.sliding ? 2.0 : 1.6)) continue;
            if (!r.bat) r.isForce = false; tagAnim(f, r, 'tag'); tagCall(f, r, 'tag');
            say(`${POS_FULL[f.pos]}${f.pl.name}守在壘上，球先到，<em>${r.pl.name}</em>被觸殺！`); toast('觸殺！', '#fff', '#e22'); break;
          } else if (r.state === 'on' && !r._sc && !r.reviewed && r.arrT != null) {      // ② 剛踩到壘就被持球野手碰到：close play
            const dt = (G.rclk || 0) - (r.arrT2 != null ? r.arrT2 : r.arrT); if (dt < 0 || dt > .35) continue;
            runnerXZ(r, P); if (dist2(f.x, f.z, P.x, P.z) > .95) continue;
            r._sc = true; if (typeof tagReview === 'function') tagReview(f, r, 'tag', -dt, false); break;
          }
        }
      }
      tagCheck = function () { const x = _tc.apply(this, arguments); try { extra(); } catch (e) { console.warn('[tagfix]', e); } return x; };
    }
    /* ---- ③ 字幕自動縮字 ---- */
    const tx = document.getElementById('capTx');
    if (tx) {
      const st = document.createElement('style'); st.textContent = 'body #caption{height:auto!important;min-height:var(--cap,54px);max-height:38vh;align-items:flex-end;padding-bottom:6px}body #caption .tx,body.mob #caption .tx{max-height:none!important;overflow:visible!important;display:block!important;-webkit-line-clamp:unset!important;line-height:1.3;word-break:break-all}'
        + '#updBar{height:auto!important;min-height:22px;text-align:center}#updBar .tk{animation:none!important;padding:3px 10px!important;white-space:normal!important;display:block!important;transform:none!important;font-size:12px;line-height:1.35}'
        + 'body.playing #hud,body.playing #hud *,body.playing #absPanel,body.playing #absPanel *,body.playing .stb,body.playing #sub,body.playing #acts *,body.playing #rp,body.playing #pmeter,body.playing #hitInfo,body.playing #warmBox,body.playing #windBox{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'
        + 'body.playing #caption .tx{background:rgba(6,10,20,.78)}body.playing .pbox,body.playing #bso{background-color:#0b1424}';
      document.head.appendChild(st);
      let busy = false; const fit = () => { if (busy) return; busy = true; try { tx.style.fontSize = ''; const base = parseFloat(getComputedStyle(tx).fontSize) || 14, cap = document.getElementById('caption'), lim = Math.max(40, innerHeight * .3); let fs = base, n = 0; while (n++ < 8 && fs > 10 && tx.offsetHeight > lim) { fs -= 1; tx.style.fontSize = fs + 'px'; } } finally { busy = false; } };
      new MutationObserver(fit).observe(tx, { childList: true, characterData: true, subtree: true });
    }
  } catch (err) { console.warn('[bugfix]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzp-futuristic-btn.js >>>>>>>>>> */
'use strict';
/* v1.6.56 揮棒／投球／按停／美技 主鈕的科技感線稿圖示（取代原本的立體木棒／棒球／手套），配合 css/21-futuristic-buttons.css */
(function () {
  try {
    if (typeof setActBtn !== 'function') return;
    const S = (inner) => `<svg data-fb="1" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    const ICON = {
      swing: S('<path d="M8 22 A28 28 0 0 1 34 6" stroke="currentColor" stroke-width="2.2" stroke-dasharray="2 4" opacity=".75"/><path d="M5 34 A32 32 0 0 1 14 14" stroke="currentColor" stroke-width="2" stroke-dasharray="2 5" opacity=".5"/><path d="M12 54 L32 34" stroke="#fff" stroke-width="4.5"/><path d="M28 38 L46 20 Q52 14 56 18 Q60 22 54 28 L36 46 Z" fill="#ffffff22" stroke="#fff" stroke-width="2.2"/><path d="M40 28 L46 34" stroke="currentColor" stroke-width="2"/><circle cx="52" cy="48" r="5" stroke="currentColor" stroke-width="2.2"/><path d="M52 40 v4 M52 52 v4 M44 48 h4 M56 48 h4" stroke="currentColor" stroke-width="1.8"/>'),
      pitch: S('<path d="M2 24 H16 M0 32 H12 M4 40 H16" stroke="currentColor" stroke-width="3" opacity=".85"/><circle cx="37" cy="32" r="15" fill="#ffffff18" stroke="#fff" stroke-width="2.4"/><path d="M28 22 Q35 32 28 42" stroke="currentColor" stroke-width="2.4"/><path d="M46 22 Q39 32 46 42" stroke="currentColor" stroke-width="2.4"/><path d="M52 10 h8 v8 M60 46 v8 h-8" stroke="currentColor" stroke-width="2.2" opacity=".9"/>'),
      stop: S('<rect x="17" y="15" width="11" height="34" rx="3" fill="currentColor" stroke="#fff" stroke-width="1.6"/><rect x="36" y="15" width="11" height="34" rx="3" fill="currentColor" stroke="#fff" stroke-width="1.6"/><path d="M8 10 h8 M48 54 h8" stroke="currentColor" stroke-width="2.2"/>'),
      great: S('<path d="M32 6 L39 24 L58 26 L43 38 L48 57 L32 47 L16 57 L21 38 L6 26 L25 24 Z" fill="currentColor" fill-opacity=".35" stroke="#fff" stroke-width="2.4"/><circle cx="32" cy="32" r="5" stroke="#fff" stroke-width="2"/>')
    };
    const _s = setActBtn;
    setActBtn = function (k) {
      _s.apply(this, arguments);
      try { const b = document.getElementById('btnAct'), ai = b && b.querySelector('.ai'); if (ai && (ai.dataset.fk !== k || !ai.querySelector('svg[data-fb]'))) { ai.dataset.fk = k; ai.innerHTML = ICON[k] || ICON.pitch; ai.style.color = 'var(--c1)'; } } catch (e) { }
    };
  } catch (err) { console.warn('[fbtn]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzq-menu-polish.js >>>>>>>>>> */
'use strict';
/* v1.6.57 主畫面互動：①滑鼠移動時卡片跟著 3D 傾斜 ②電腦版顯示並支援數字快捷鍵（1 一般　2 生涯　3 WBC　4 網路對戰　5 設定） */
(function () {
  try {
    const title = document.getElementById('title'); if (!title) return;
    const fine = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
    const btns = ['tmNormal', 'tmCareer', 'tmWbc', 'tmVersus', 'tmSettings'].map(id => document.getElementById(id));
    if (fine) {
      btns.forEach((b, i) => {
        if (!b) return; const k = document.createElement('kbd'); k.textContent = String(i + 1); b.appendChild(k);
        b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; b.style.setProperty('--ry', (x * 9).toFixed(1) + 'deg'); b.style.setProperty('--rx', (4 - y * 9).toFixed(1) + 'deg'); });
        b.addEventListener('pointerleave', () => { b.style.removeProperty('--ry'); b.style.removeProperty('--rx'); });
      });
      document.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-5]$/.test(e.key) || typeof G === 'undefined' || G.mode !== 'title') return;
        if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
        if (document.querySelector('#menu:not(.hide),#careerDlg:not(.hide),#saveDlg:not(.hide),#wbcDlg:not(.hide),#settingsDlg:not(.hide)')) return;
        const b = btns[+e.key - 1]; if (b) { e.preventDefault(); b.click(); }
      });
    }
  } catch (err) { console.warn('[menu-polish]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzr-backdrop.js >>>>>>>>>> */
'use strict';
/* v1.6.58 動態背景與 HUD 細節：①選單背景加入漂浮光點，並把雙方球隊顏色寫成 --hc／--ac 讓背景光暈跟著換 ②主畫面加入探照燈光束 ③計分／局數數字變動時跳動一下（MutationObserver）。 */
(function () {
  try {
    /* 選單 */
    const menu = document.getElementById('menu');
    if (menu) {
      const fx = document.createElement('div'); fx.id = 'mnFx';
      for (let i = 0; i < 22; i++) { const d = document.createElement('i'); d.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;--s:${(2 + Math.random() * 4).toFixed(1)}px;--d:${(9 + Math.random() * 9).toFixed(1)}s;--w:${(-Math.random() * 14).toFixed(1)}s;--x:${(-40 + Math.random() * 80).toFixed(0)}px`; fx.appendChild(d); }
      menu.insertBefore(fx, menu.firstChild);
      const vs = document.getElementById('menuVs');
      const hex = c => { c = (c || '').trim(); return /^#[0-9a-f]{6}$/i.test(c) ? c + '66' : null; };
      const sync = () => { try { const v = vs.querySelectorAll('.vsd'); if (v.length < 2) return; const a = hex(v[0].style.getPropertyValue('--c1')), b = hex(v[1].style.getPropertyValue('--c1')); if (a) menu.style.setProperty('--hc', a); if (b) menu.style.setProperty('--ac', b); } catch (e) { } };
      if (vs) { new MutationObserver(sync).observe(vs, { childList: true, subtree: true, attributes: true }); sync(); }
    }
    /* 主畫面 */
    const title = document.getElementById('title');
    if (title) { const w = document.createElement('div'); w.id = 'ttBeams'; w.innerHTML = '<b></b><b></b><u></u>'; title.insertBefore(w, title.firstChild); }
    /* HUD 數字變動跳動 */
    const bso = document.getElementById('bso');
    if (bso) {
      const last = new WeakMap();
      new MutationObserver(ms => { for (const m of ms) { const el = m.target.nodeType === 3 ? m.target.parentElement : m.target; if (!el || el === bso || !el.closest || !el.closest('#bso')) continue; const t = (el.textContent || '').trim(); if (!/^\d{1,2}$/.test(t)) continue; const old = last.get(el); last.set(el, t); if (old != null && old !== t) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 800); } } }).observe(bso, { subtree: true, characterData: true, childList: true });
    }
  } catch (err) { console.warn('[backdrop]', err); }
})();
;

/* >>>>>>>>>> FILE: 13zzs-entrance-routine.js >>>>>>>>>> */
/* ===== 13zzs-entrance-routine.js ｜ v1.6.59：下一棒走上場＋打擊前例行動作＋捕手蹲姿變化 =====
   純外觀層：不改任何判定／球數／跑者／比分；亂數只用自己的 LCG（不碰 Math.random）；快轉（window.__ff）、區網對戰一律略過（維持原本「打者直接站在打擊區」）。
   A. 下一棒登場（v1.6.64 起：不再等出局者走完）：
      ・出局者一開始走下場，下一棒就馬上從自己休息區那一側走上來（起點 ER.startX），繞過主審／捕手後方，先走到「打擊區後方的等候點」預備（面向投手、做個準備動作）；
      ・等出局者離開打擊區超過 3.4 公尺才走進打擊區（出局者早已走遠／沒有出局者就直接連貫走進去，不停頓），簡短準備後才開球；
      ・走路時球棒拿在手上；走路期間鏡頭（打擊視角）會跟拍，快到本壘就慢慢回到原本的打擊視角（只動 CAMC 目標，模式維持 bat）。
      ・投球循環等他走完＋做完準備動作才開始（包住 prePitch）；有保險（watchdog）：任何意外都會直接把打者放回打擊區。
   B. 打者例行動作（bt_routine）：整理打擊手套（球棒夾腋下）、點本壘板、碰頭盔帽簷、用球棒指向投手、轉肩頸放鬆、後腳刨土、試揮。
      走上場後一定做 1～2 個；每球之間偶爾（約 18%）再做一個短的（電腦投手會等他做完）。球一出手／玩家揮棒就立刻中斷、平順回到預備姿勢。
      球棒用「手的世界座標」貼在手上，任何姿勢都不會飄離手。個性來自 13zu 的 huPers（緊張的人更愛整理手套／帽簷）。
   C. 捕手蹲姿變化：依局面（壘上有人→蹲高準備傳球、三壘有人少於兩出局→雙膝外開擋球、兩好球無人→蹲低）＋個人習慣＋每球微小的重心偏移；
      投球動作開始就淡出回標準蹲姿（接球姿勢的解算不受影響）。另有捕手小動作 ct_pound（拳頭敲手套）／ct_mitt（整理手套）／ct_stand（起身環顧），由 13zu 的待機計時挑選。
   開關：`ER.on=false` 全關；localStorage cpbl2027.entrance=0 也可關；`ER.cat=false` 只關捕手變化；`ER.camOn=false` 不跟拍。 */
'use strict';
const ER = { on: true, cat: true, camOn: true, rs: 20270611, speed: 4.4, startX: 11.5, camMaxX: 11, st: null, ctx: null, pend: null, wd: 0, camHeld: false, std: null, cw: 0, cd: {}, cq: 0, _e: 0, n: {} };
try { if (localStorage.getItem('cpbl2027.entrance') === '0') ER.on = false; } catch (e) { }
function erRnd() { ER.rs = (Math.imul(ER.rs, 1664525) + 1013904223) >>> 0; return ER.rs / 4294967296; }
function erErr(e) { if (!ER._e) { ER._e = 1; console.error('[er]', e); } }
const erOK = () => { try { return ER.on && typeof cosmeticOK === 'function' && cosmeticOK() && G.mode === 'play'; } catch (e) { return false; } };
const erSm = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const erL = (P, k, v, w) => { P[k] = (P[k] || 0) + (v - (P[k] || 0)) * w; };
function erPers(r) { try { return huPers(r); } catch (e) { return { cheer: .5, nerv: .5, vet: false, gum: false }; } }
function erWk() { return typeof WK !== 'undefined' && WK.list ? WK.list : []; }

/* ---------------- 球棒貼手 ---------------- */
const _eq = new THREE.Quaternion(), _ea = new THREE.Vector3(), _eb = new THREE.Vector3(), _ed = new THREE.Vector3(), _ek = new THREE.Vector3(), _ee = new THREE.Vector3();
function erAttach(r, right, dirRoot, grip, out) {      // dirRoot：人物座標系（z＝面向、x＝左手側）中球棒由握把指向棒頭的方向
  r.root.updateMatrixWorld(true);
  const arm = right ? r.armR : r.armL, fa = arm._fa || arm;
  _ea.set(0, -.27, 0); fa.localToWorld(_ea);
  r.root.getWorldQuaternion(_eq); _ed.copy(dirRoot).normalize().applyQuaternion(_eq);
  _eb.copy(_ea).addScaledVector(_ed, -(grip == null ? .12 : grip));
  _ek.copy(_eb); r.body.worldToLocal(_ek);
  _ee.copy(_eb).add(_ed); r.body.worldToLocal(_ee); _ee.sub(_ek).normalize();
  out.px = _ek.x; out.py = _ek.y; out.pz = _ek.z; out.th = Math.atan2(-_ee.z, _ee.x); out.tl = Math.asin(Math.max(-1, Math.min(1, _ee.y)));
}
function erDirTL(dx, dy, dz) { const n = Math.hypot(dx, dy, dz) || 1; dx /= n; dy /= n; dz /= n; return [Math.atan2(-dz, dx), Math.asin(dy)]; }
function erBatSet(r, P, T, w) {      // 把球棒從預備姿勢的位置，平順換到目標位置（w＝0～1）
  const o = { px: P.px || 0, py: P.py || 0, pz: P.pz || 0, th: P.th || 0, tl: P.tl || 0 };
  if (T && w > 0) {
    o.px += (T.px - o.px) * w; o.py += (T.py - o.py) * w; o.pz += (T.pz - o.pz) * w;
    let d = T.th - o.th; d = Math.atan2(Math.sin(d), Math.cos(d)); o.th += d * w; o.tl += (T.tl - o.tl) * w;
  }
  r.bat.position.set(o.px, o.py, o.pz); r.bat.rotation.set(0, o.th, 0); r.batTilt.rotation.set(0, 0, o.tl);
}

/* ---------------- B. 打者例行動作 ---------------- */
const _eT = { px: 0, py: 0, pz: 0, th: 0, tl: 0 };
function erPS(r) { return r.side > 0 ? 1 : -1; }      // 人物座標系裡「投手方向」的 x 符號（左打者身體鏡像）
const ER_STEPS = {
  glove: { dur: 1.7, face: 'focus', fn(r, P, k, ts) {      // 球棒夾腋下，雙手互拉打擊手套的魔鬼氈
    erL(P, 'alx', -1.0, k); erL(P, 'arx', -1.0 + Math.sin(ts * 9) * .12, k); erL(P, 'ale', 1.4, k); erL(P, 'are', 1.4 + Math.max(0, Math.sin(ts * 9)) * .15, k);
    erL(P, 'alz', -.3, k); erL(P, 'arz', .3, k); erL(P, 'bx', .12, k); erL(P, 'hx', .36, k); erL(P, 'by', 0, k);
    const t = erDirTL(-.15, -.22, -.96); _eT.px = .32; _eT.py = .98; _eT.pz = .0; _eT.th = t[0]; _eT.tl = t[1]; return _eT;
  } },
  tap: { dur: 1.6, face: 'focus', fn(r, P, k, ts) {      // 單手握棒，棒頭點兩下本壘板外緣
    const tp = Math.abs(Math.sin(ts * 5.2)) * .16;
    erL(P, 'arx', -.75, k); erL(P, 'are', .5, k); erL(P, 'arz', .1, k); erL(P, 'alx', -.2, k); erL(P, 'ale', .25, k); erL(P, 'alz', -.1, k);
    erL(P, 'bx', .14, k); erL(P, 'hx', .32, k); erL(P, 'by', 0, k);
    erAttach(r, true, _ed.set(0, -.5 + tp, .85), .12, _eT); return _eT;
  } },
  dig: { dur: 1.5, face: 'focus', fn(r, P, k, ts) {      // 後腳在土裡刨出站位，低頭看腳下
    const sc = Math.abs(Math.sin(ts * 5)) * k, lk = r.side > 0 ? 'llx' : 'lrx', ke = r.side > 0 ? 'lke' : 'rke';
    P[lk] = (P[lk] || 0) - .55 * sc; P[ke] = (P[ke] || 0) + .25 * k + .3 * sc; erL(P, 'hx', .34, k); erL(P, 'bx', .16, k); return null;
  } },
  helmet: { dur: 1.35, face: 'focus', fn(r, P, k, ts) {      // 左手拿棒，右手碰頭盔帽簷
    const tap = Math.abs(Math.sin(ts * 7)) * .1;
    erL(P, 'arx', -1.85 - tap, k); erL(P, 'are', 1.55, k); erL(P, 'arz', -.3, k); erL(P, 'alx', -.2, k); erL(P, 'ale', .25, k); erL(P, 'alz', -.05, k);
    erL(P, 'hx', .12, k); erL(P, 'bx', .1, k); erL(P, 'by', 0, k);
    erAttach(r, false, _ed.set(0, -.6, .8), .12, _eT); return _eT;
  } },
  point: { dur: 1.4, face: 'determined', fn(r, P, k, ts) {      // 球棒指向投手（量距離／下戰帖）
    const ps = erPS(r), w = Math.sin(ts * 3) * .05;
    erL(P, 'alx', 0, k); erL(P, 'alz', 1.45, k); erL(P, 'ale', .1, k); erL(P, 'arx', .1, k); erL(P, 'are', .3, k); erL(P, 'arz', -.12, k);
    erL(P, 'bx', .04, k); erL(P, 'hx', -.04, k); erL(P, 'hy', .45 * ps * 0, k); erL(P, 'by', 0, k);
    erAttach(r, false, _ed.set(ps, .1 + w, .0), .12, _eT); return _eT;
  } },
  shoulders: { dur: 1.7, face: 'sigh', fn(r, P, k, ts) {      // 轉肩、轉脖子放鬆，球棒隨手垂著
    const s = Math.sin(ts * 3.4);
    erL(P, 'by', .5 * s, k); erL(P, 'bz', .05 * s, k); erL(P, 'hz', .16 * s, k); erL(P, 'hx', -.1 * Math.abs(s) + .06, k);
    erL(P, 'arx', -.3, k); erL(P, 'are', .4, k); erL(P, 'arz', -.12, k); erL(P, 'alx', -.15 + s * .3, k); erL(P, 'ale', .3, k); erL(P, 'alz', -.1, k);
    erAttach(r, true, _ed.set(0, -.7, .6), .12, _eT); return _eT;
  } },
  swing: { dur: 1.7, native: true, face: 'determined' }      // 試揮：用原本的揮棒動畫
};
if (typeof FX_ANIM !== 'undefined') FX_ANIM.bt_routine = 'focus';
function erPickStep(r, entry, second) {
  const p = erPers(r), W = second
    ? [['tap', .5 + (p.vet ? .5 : 0)], ['dig', .8], ['point', .15 + p.cheer * .45], ['swing', entry ? .6 : .2]]
    : [['glove', .55 + p.nerv * .6], ['helmet', .4 + p.nerv * .4], ['shoulders', .25 + p.cheer * .4]];
  let s = 0; for (const x of W) s += x[1]; let q = erRnd() * s; for (const x of W) { q -= x[1]; if (q <= 0) return x[0]; } return W[0][0];
}
function erStartRoutine(r, names, opt) {
  if (!r || !r.bat) return false;
  const a = { name: 'bt_routine', t: 0, dur: 1e9, opt: { hold: true, er: 1 } };
  r.run = 0; r.anim = a; r._er = { a, steps: names.slice(), i: 0, ts: 0, started: false, nat: false, ak: 1, abort: false, onDone: opt && opt.onDone, entry: !!(opt && opt.entry), react: !!(opt && opt.react) };
  ER.n[names.join('+')] = (ER.n[names.join('+')] || 0) + 1; return true;
}
function erEndRoutine(r, bt) {
  r._er = null; const done = bt && bt.onDone;
  try { if (E.bat && E.bat.rig === r) batterStance(); else if (r.anim && r.anim.name === 'bt_routine') r.anim = null; } catch (e) { erErr(e); }
  if (done) { try { done(); } catch (e) { erErr(e); } }
}
function erRoutineTick(r, dt) {
  const bt = r._er; if (!bt) return;
  if (!bt.nat && r.anim !== bt.a) { r._er = null; return; }      // 被別的動作（揮棒等）取代：直接放手
  if (!erOK() || !E.bat || E.bat.rig !== r) { erEndRoutine(r, null); return; }
  if (!bt.abort && !(bt.entry ? (G.phase === 'change' || G.phase === 'pre' || (bt.react && (G.phase === 'result' || G.phase === 'inplay'))) : G.phase === 'pre')) bt.abort = true;      // v1.6.68：react＝打者對球的結果的反應（13zzz），可以在 result 階段播      // 球出手了：快速淡出
  if (!bt.abort && !bt.entry && (PT || G.callBunt || G.sneak || (typeof PL !== 'undefined' && PL))) bt.abort = true;
  if (bt.abort) { bt.ak -= dt * 5; if (bt.ak <= 0) { erEndRoutine(r, bt); return; } }
  const name = bt.steps[bt.i], S = ER_STEPS[name];
  if (!S) { bt.i++; if (bt.i >= bt.steps.length) erEndRoutine(r, bt); return; }
  if (!bt.started) { bt.started = true; bt.ts = 0; try { if (typeof FACE !== 'undefined' && FACE.emote) FACE.emote(r, S.face || 'focus', S.dur + .3); } catch (e) { } if (S.native) { r.anim = { name: 'swing', t: 0, dur: .7, opt: {} }; bt.nat = true; try { flowSfx('swing', .35); } catch (e) { } } }
  bt.ts += dt;
  if (bt.nat) {      // 試揮進行中：等揮棒＋收棒結束（回到 stance）
    const n = r.anim && r.anim.name;
    if (n === 'stance' || bt.ts > 2.6) { bt.nat = false; bt.i++; bt.started = false; if (bt.i >= bt.steps.length) { erEndRoutine(r, bt); return; } r.anim = bt.a; }
    return;
  }
  if (bt.ts >= S.dur) { bt.i++; bt.started = false; if (bt.i >= bt.steps.length) erEndRoutine(r, bt); return; }
  const k = erSm(bt.ts / .22) * (1 - erSm((bt.ts - (S.dur - .22)) / .22)) * (bt.abort ? Math.max(0, bt.ak) : 1);
  const P = bsParams(r, 'stance', r.t), T = S.fn(r, P, k, bt.ts);
  setRigPose(r, P);
  erBatSet(r, P, T, T ? erSm(Math.min(1, k * 1.4)) : 0);
}

/* ---------------- A. 下一棒登場 ---------------- */
function erSide() { return G.half === 0 ? -1 : 1; }      // 攻擊方休息區那一側（與 13zv 的 wkTarget 一致：上半＝客隊＝三壘側 x<0）
function erHide(b) {
  const r = b.rig, sx = erSide(), sxx = (typeof WK !== 'undefined' ? WK.sideX : 15), sz = (typeof WK !== 'undefined' ? WK.sideZ : 7);
  b._erPend = true; r.root.position.set(sx * sxx, 0, sz); r.root.visible = false;
}
function erReveal(b) {      // 立刻把打者放回打擊區（保險／快轉／略過）
  try {
    const r = b.rig; b._erPend = false; r.root.visible = true; r.root.position.set(b.x, 0, b.z); r.root.rotation.y = b.side > 0 ? Math.PI / 2 : -Math.PI / 2; r.run = 0; r.ready = true;
    if (r.bat) r.bat.visible = true; r._er = null;
    if (E.bat === b) batterStance();
  } catch (e) { erErr(e); }
  if (ER.st && ER.st.b === b) ER.st = null;
  erCamRelease(); erFlush(b);
}
function erFlush(b) { const p = ER.pend; ER.pend = null; if (p && E.bat === b && !G.over && G.mode === 'play') { try { prePitch(p.first); } catch (e) { erErr(e); } } }
function erWaitSpot(b) { return [b.x + Math.sign(b.x || 1) * 1.5, 3.4]; }      // v1.6.64：打擊區後方（自己這一側外緣）的等候點
function erPath(b) {      // 旁邊 → 繞過主審／捕手後方 → 打擊區後方的等候點（先在那裡預備，等出局者離開才進打擊區）
  const sx = erSide(), X = ER.startX, Z = (typeof WK !== 'undefined' ? WK.sideZ : 7), W = erWaitSpot(b), same = Math.sign(b.x) === sx;      // 起點在休息區方向、剛好在鏡頭跟拍範圍外緣（比出局者消失的位置更近一點，減少趕路時間）
  if (same) return [[sx * X, Z], [sx * 7.5, 5.4], W];
  return [[sx * X, Z], [sx * 6, 7.3], [-sx * 4.6, 7.3], W];
}
function erClear(b) {      // 出局者（走下場的人）已經離開打擊區夠遠了嗎
  for (const w of erWk()) { const q = w.rig.root.position; if (Math.hypot(q.x - b.x, q.z - b.z) < 3.4) return false; }
  return true;
}
function erBegin() {
  const b = E.bat; if (!b || !b._erPend) return false;
  if (!erOK() || window.__ff) { erReveal(b); return false; }
  if (b._erAdopt) {      // v1.6.71：接手待打者（13zzzzzz）：不重設位置，從他目前的狀態接續（等候點待命或還在走過去）
    const ad = b._erAdopt, rig = b.rig; b._erAdopt = null; rig.root.visible = true; rig._er = null;
    ER.st = { b, rig, ph: ad.ph === 'hold' ? 'hold' : 'walk', stage: 1, t: 0, path: ad.path, seg: ad.ph === 'hold' ? ad.path.length - 1 : Math.max(1, ad.seg), pers: erPers(rig), turn: 0, holdT: 0, holdDone: false };
    if (ad.ph === 'hold') batterStance(); else rig.anim = null; return true;
  }
  const path = erPath(b), rig = b.rig, f = path[1];
  rig.root.visible = true; rig.root.position.set(path[0][0], 0, path[0][1]); rig.root.rotation.y = Math.atan2(f[0] - path[0][0], f[1] - path[0][1]);
  ER.st = { b, rig, ph: 'walk', stage: 1, t: 0, path, seg: 1, pers: erPers(rig), turn: 0, holdT: 0, holdDone: false };      // 不再等出局者走完：馬上從旁邊出發
  return true;
}
function erBeginStage2(st) { st.stage = 2; st.path = [[st.b.x, st.b.z]]; st.seg = 0; st.ph = 'walk'; st.rig.anim = null; }
function erFaceTo(rig, yaw, dt, k) { let d = yaw - rig.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); rig.root.rotation.y += d * Math.min(1, dt * k); return Math.abs(d); }
function erStep(dt) {
  const b = E.bat;
  if (b && b._erPend && !ER.st) {      // watchdog：沒人啟動登場就別讓打者一直隱形
    if (!erOK()) erReveal(b); else { ER.wd += dt; if ((G.phase !== 'change' && G.phase !== 'pre' ? ER.wd > .2 : false) || ER.wd > 45) erReveal(b); }
  } else ER.wd = 0;
  const st = ER.st;
  if (st) {
    if (!erOK() || st.b !== E.bat || !st.rig.root.parent || st.t > 45) { const bb = st.b; ER.st = null; if (E.bat === bb) erReveal(bb); else { erCamRelease(); ER.pend = null; } }
    else {
      const rig = st.rig, p = rig.root.position; st.t += dt;
      const yawS = b.side > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (st.ph === 'walk') {
        const tg = st.path[st.seg], dx = tg[0] - p.x, dz = tg[1] - p.z, d = Math.hypot(dx, dz), last = st.seg === st.path.length - 1, fin = last && st.stage === 2;
        const sp = ER.speed * (fin ? Math.max(.45, Math.min(1, d / 1.6)) : 1), stp = Math.min(d, sp * dt);
        if (d > .001) { p.x += dx / d * stp; p.z += dz / d * stp; erFaceTo(rig, Math.atan2(dx, dz), dt, 9); }
        rig.run = fin ? .5 + .3 * Math.min(1, d / 1.6) : .85; rig.anim = null;
        if (d <= .06) {
          if (!last) st.seg++;
          else if (st.stage === 1) { if (erClear(b)) erBeginStage2(st); else { st.ph = 'hold'; st.holdT = 0; rig.run = 0; batterStance(); } }      // 到等候點：出局者還沒走遠就先在這裡預備
          else { st.ph = 'turn'; p.set(b.x, 0, b.z); rig.run = 0; batterStance(); }
        }
      } else if (st.ph === 'hold') {      // 在打擊區後方就定位：面向投手、做個準備動作，等出局者離開
        rig.run = 0; if (!rig.anim) batterStance(); erFaceTo(rig, yawS, dt, 10); st.holdT += dt;
        if (!rig._er && !st.holdDone && st.holdT > .25) { st.holdDone = true; erStartRoutine(rig, [erPickStep(rig, true, false)], { entry: true }); }
        if (erClear(b) || st.holdT > 9) { if (rig._er) rig._er.abort = true; else erBeginStage2(st); }
      } else if (st.ph === 'turn') {
        rig.run = 0; if (!rig.anim) batterStance();
        if (erFaceTo(rig, yawS, dt, 10) < .05 || st.turn > .6) {
          rig.root.rotation.y = yawS; st.ph = 'prep';
          const n = st.holdDone ? (erRnd() < .55 ? [erPickStep(rig, true, true)] : []) : [erPickStep(rig, true, false)];      // 已經在後方做過準備動作就簡短一點
          if (!st.holdDone && erRnd() < .6) n.push(erPickStep(rig, true, true));
          if (n.length) erStartRoutine(rig, n, { entry: true, onDone: () => erFinish(st) }); else erFinish(st);
        }
        st.turn += dt;
      }
    }
  }
  erCamStep(dt);
}
function erFinish(st) {
  const b = st.b; if (ER.st === st) ER.st = null; b._erPend = false; erCamRelease();
  try { if (E.bat === b) batterStance(); } catch (e) { erErr(e); }
  erFlush(b);
}
/* 走路的姿勢：左手自然擺動，右手提著球棒（rigStep 的跑姿算完後，只改手臂與球棒） */
function erWalkPose(r) {
  const s = Math.sin(r._ph || 0), m = r.body.scale.x < 0 ? -1 : 1;
  r.armL.rotation.set(-.1 - .38 * s * m, 0, .06); if (r.armL._fa) r.armL._fa.rotation.x = -.3;
  r.armR.rotation.set(-.12, 0, -.16); if (r.armR._fa) r.armR._fa.rotation.x = -.35;
  r.body.rotation.set(.06, 0, 0); r.head.rotation.set(.05, 0, 0);
  erAttach(r, true, _ed.set(.12, -.5, -.85), .12, _eT); erBatSet(r, _eT, null, 0); if (r.bat) r.bat.visible = true;
}

/* ---- 鏡頭：走路時跟拍，靠近本壘就回到原本的打擊視角 ---- */
const _ecP = new THREE.Vector3(), _ecL = new THREE.Vector3();
function erCamRelease() { if (ER.camHeld) { ER.camHeld = false; try { setCamBat(); } catch (e) { } } }
function erCamStep(dt) {
  let f = null;
  try {
    if (ER.camOn && erOK() && CAMC.mode === 'bat' && G.phase === 'change') {
      const st = ER.st;
      if (st && st.ph === 'walk') f = st.rig.root.position;
      else if (erWk().length) { let bd = 1e9; for (const w of erWk()) { const q = w.rig.root.position, d = Math.hypot(q.x, q.z); if (d < bd) { bd = d; f = q; } } }
    }
  } catch (e) { f = null; }
  if (f && Math.abs(f.x) < ER.camMaxX && f.z > -10) {
    if (!ER.camHeld) { try { setCamBat(); } catch (e) { } ER.std = { p: CAMC.tpos.clone(), l: CAMC.tlook.clone(), f: CAMC.tfov }; ER.camHeld = true; }
    const ax = Math.abs(f.x), k = erSm((ax - 2.5) / 6);
    _ecP.set(f.x * .55, 4.4 + Math.min(3, ax * .1), 11.4 + Math.min(6, ax * .3)); _ecL.set(f.x, 1.2, f.z);
    CAMC.tpos.copy(ER.std.p).lerp(_ecP, k); CAMC.tlook.copy(ER.std.l).lerp(_ecL, k); CAMC.tfov = ER.std.f + (44 * (VP.fk || 1) - ER.std.f) * k; CAMC.k = 2.8; CAMC.kl = 0;
  } else if (ER.camHeld) erCamRelease();
}

/* ---------------- C. 捕手蹲姿變化 ---------------- */
function erCatTarget() {
  const o = G.on || [], r1 = !!o[0], r2 = !!o[1], r3 = !!o[2], t = {};
  const h = (() => { let x = 2166136261; const nm = (E.F.C && E.F.C.pl && E.F.C.pl.name) || 'c'; for (let i = 0; i < nm.length; i++) x = Math.imul(x ^ nm.charCodeAt(i), 16777619); return (x >>> 0) % 3; })();
  if (r3 && G.outs < 2) { t.y = -.04; t.bx = .1; t.llz = -.3; t.lrz = .3; t.arx = -.45; t.alx = -.12; }      // 擋球姿勢：雙膝外開、手套壓低
  else if (r1 || r2 || r3) { t.y = .17; t.bx = -.12; t.llx = .3; t.lrx = .12; t.arx = .5; t.arz = .25; }      // 準備傳球：蹲高、一腳在後、投球手藏在身後
  else if (G.strikes === 2) { t.y = -.07; t.bx = .06; t.alx = -.12; }      // 兩好球：蹲低、手套前送
  if (h === 1) { t.bz = (t.bz || 0) + .05; t.hz = .06; } else if (h === 2) { t.y = (t.y || 0) + .03; t.llz = (t.llz || 0) - .06; t.lrz = (t.lrz || 0) + .06; }
  t.bz = (t.bz || 0) + ER.cq;
  return t;
}
function erCatStyle(r, p) {
  const q = Object.assign({}, p), w = ER.cw; if (w < .01) return p;
  for (const k in ER.cd) q[k] = (q[k] || 0) + ER.cd[k] * w;
  return q;
}
function erCatUpdate(r, dt) {
  const tg = (G.phase === 'pre' || G.phase === 'change') && !(typeof PL !== 'undefined' && PL) ? 1 : 0;
  ER.cw += (tg - ER.cw) * (1 - Math.exp(-dt * (tg ? 3 : 7))); if (ER.cw < .003 && !tg) ER.cw = 0;
  const t = erCatTarget(), a = 1 - Math.exp(-dt * 4), keys = new Set([...Object.keys(ER.cd), ...Object.keys(t)]);
  for (const k of keys) { const v = (ER.cd[k] || 0) + ((t[k] || 0) - (ER.cd[k] || 0)) * a; ER.cd[k] = Math.abs(v) < 1e-4 && !t[k] ? 0 : v; }
}
{
  const _srp = setRigPose;
  setRigPose = function (r, p) { if (ER.cin && r === ER.cin && p && p.sq) { try { p = erCatStyle(r, p); } catch (e) { erErr(e); } } return _srp.call(this, r, p); };
}
/* 捕手小動作（由 13zu 的待機計時呼叫 erCatcherPick 挑選） */
function erCatcherPick() { const x = erRnd(); return x < .4 ? 'ct_pound' : x < .7 ? 'ct_mitt' : x < .85 ? 'ct_stand' : 'hu_cmask'; }
if (typeof NT_ACT !== 'undefined') {
  const base = { bx: .35, alx: -1.1, arx: -.4, llx: -.9, lrx: -.9, y: -.45, sq: 1 };
  Object.assign(NT_ACT, {
    ct_pound: { dur: 1.5, face: 'determined', pose(r, a, u) { const k = ntEnv(u), pn = Math.abs(Math.sin(a.t * 9)) * .22 * k; return Object.assign({}, base, { alx: -1.1 - .1 * k, ale: .9 * k, arx: -.4 - (.55 - pn) * k, are: 1.15 * k, arz: .3 * k, hx: .15 * k }); } },
    ct_mitt: { dur: 1.7, face: 'focus', pose(r, a, u) { const k = ntEnv(u), tug = Math.max(0, Math.sin(a.t * 7)) * .12 * k; return Object.assign({}, base, { alx: -1.1 - .6 * k, ale: 1.35 * k, arx: -.4 - (.7 + tug) * k, are: 1.35 * k, arz: .25 * k, hx: .38 * k }); } },
    ct_stand: { dur: 2.0, face: 'idle', pose(r, a, u) { const k = ntEnv(u); return Object.assign({}, base, { y: -.45 + .22 * k, bx: .35 - .2 * k, arx: -.4 + .15 * k, hy: Math.sin(a.t * 2.2) * .7 * k, hx: -.05 * k }); } }
  });
  if (typeof FX_ANIM !== 'undefined') { FX_ANIM.ct_pound = 'determined'; FX_ANIM.ct_mitt = 'focus'; FX_ANIM.ct_stand = 'idle'; }
}

/* ---------------- 包住既有函式 ---------------- */
{
  const _sb = setupBatter;
  setupBatter = function () {
    const res = _sb.apply(this, arguments);
    try { if (ER.ctx && erOK() && !window.__ff && E.bat && E.bat.rig) erHide(E.bat); } catch (e) { erErr(e); }
    return res;
  };
  const _rb = rebuildField;
  rebuildField = function () {
    ER.st = null; ER.pend = null; ER.camHeld = false; ER.ctx = 'rb';
    try { return _rb.apply(this, arguments); } finally { ER.ctx = null; }
  };
  const _nb = nextBatter;
  nextBatter = function () {
    ER.ctx = 'nb'; let res;
    try { res = _nb.apply(this, arguments); } finally { ER.ctx = null; }
    try { if (E.bat && E.bat._erPend && !ER.st) erBegin(); } catch (e) { erErr(e); }
    return res;
  };
  const _pp = prePitch;
  prePitch = function (first) {
    try { if (E.bat && E.bat._erPend && !ER.st) erBegin(); } catch (e) { erErr(e); }
    if (ER.st && ER.st.b === E.bat) { ER.pend = { first: !!first }; return; }      // 還在走上場／做例行動作：等他做完再開始這一球
    const res = _pp.apply(this, arguments);
    try { erAfterPre(first); } catch (e) { erErr(e); }
    return res;
  };
  const _ur = updateRunners;
  updateRunners = function (dt) { const res = _ur.apply(this, arguments); try { erStep(dt); } catch (e) { erErr(e); ER.st = null; } return res; };
  const _rs = rigStep;
  rigStep = function (r, dt) {
    let cat = false;
    try { const C = E.F && E.F.C; if (ER.cat && C && C.rig === r && erOK() && r.anim && (r.anim.name === 'crouch' || r.anim.name === 'sign')) { cat = true; erCatUpdate(r, dt); ER.cin = r; } } catch (e) { erErr(e); }
    try { _rs(r, dt); } finally { ER.cin = null; }
    try {
      if (r._er) erRoutineTick(r, dt);
      else if (ER.st && ER.st.rig === r && ER.st.ph === 'walk') erWalkPose(r);
    } catch (e) { erErr(e); }
  };
}
/* 每球之間偶爾做一個短的例行動作（prePitch 跑完、進入 pre 後呼叫） */
function erAfterPre(first) {
  const b = E.bat; if (!b || !b.rig || G.phase !== 'pre' || !erOK() || window.__ff) return;
  try { if (E.F.C) ER.cq = (erRnd() - .5) * .16; } catch (e) { }
  const r = b.rig; if (first || r._er || !r.anim || r.anim.name !== 'stance' || b._erPend) return;
  if (PT || G.callBunt || G.sneak || G.hitAndRun || G.intWalk || (G.runnerGo && G.runnerGo.length) || G.pending || G.absPend) return;
  if (erRnd() > (G.strikes === 2 ? .1 : .18)) return;
  const nm = erPickStep(r, false, erRnd() < .5), S = ER_STEPS[nm]; if (!S || S.native) return;
  if (erStartRoutine(r, [nm], {})) G.pitchDelay = (G.pitchDelay || 1) + S.dur + .15;
}
ER.test = function (name) { const r = E.bat && E.bat.rig; return r ? erStartRoutine(r, [name], {}) : false; };
;

/* >>>>>>>>>> FILE: 13zzt-fielding-poise.js >>>>>>>>>> */
/* ===== 13zzt-fielding-poise.js ｜ v1.6.60：接球／撿球的身體與頭部朝向、投手吹泡泡糖／吐口水、更多野手小動作 =====
   純外觀層：不改判定／球數／比分；亂數只用自己的 LCG；快轉（window.__ff）與區網對戰一律略過。
   A. 接球／撿球的朝向：
      ・播「接球（catch）」「撿球（pickup）」動作時，身體會轉向「球飛來的方向」（用球 0.3 秒前的位置；沒有就朝本壘），不再維持最後一步的跑動方向；
      ・頭會「看著球」：球在高處就抬頭、球在腳邊就低頭（頭的上下角度＝球相對眼睛的仰俯角，扣掉身體前傾量，所以彎腰撿球時頭不會被壓進胸口）；
        左右轉頭仍由 13zzk 負責。持球的人、投球／傳球／撲接／滑壘／揮棒等動作中不套用。
   B. 投手偶爾吹口香糖泡泡（pt_bubble：嘴前長出粉紅泡泡 → 啵地破掉、碎屑飛散＋小聲響）或往地上吐口水（pt_spit，不帶不滿旁白）。愛嚼口香糖的投手機率高很多。
      野手也會偶爾嚼泡泡糖、吐口水。投球一開始（球員離開 pre/windup 階段）泡泡會立刻破掉。
   C. 野手更多待機小動作：搧帽子（fd_fancap）、手遮額頭看天（fd_shade，外野手為主）、拉褲頭／整理腰帶（fd_pants）、轉脖子（fd_neck）、弓箭步拉腿（fd_lunge）。
      由 13zu 的待機計時挑選（包住 huPickField）。
   開關：`FP.on=false` 全關；localStorage cpbl2027.poise=0 也可關；`FP.look=false` 只關頭部上下追球；`FP.bub=false` 只關泡泡／口水。 */
'use strict';
const FP = { on: true, look: true, bub: true, rs: 20270612, bubs: [], parts: [], bh: [], t: 0, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.poise') === '0') FP.on = false; } catch (e) { }
function fpRnd() { FP.rs = (Math.imul(FP.rs, 1664525) + 1013904223) >>> 0; return FP.rs / 4294967296; }
function fpErr(e) { if (!FP._e) { FP._e = 1; console.error('[fp]', e); } }
const fpOK = () => { try { return FP.on && typeof cosmeticOK === 'function' && cosmeticOK(); } catch (e) { return false; } };
const fpC = (v, a, b) => v < a ? a : v > b ? b : v;
function fpFielderOf(r) { const F = (typeof E !== 'undefined' && E.F) || {}; for (const k in F) if (F[k] && F[k].rig === r) return F[k]; return null; }
function fpPers(r) { try { return huPers(r); } catch (e) { return { cheer: .5, nerv: .5, hot: .5, gum: false, vet: false }; } }

/* ---------------- A. 朝向與頭部 ---------------- */
function fpBallPrev(age) {      // 球 age 秒前的位置（記錄在 FP.bh）
  const tt = FP.t - age; let best = null;
  for (let i = FP.bh.length - 1; i >= 0; i--) { if (FP.bh[i].t <= tt) { best = FP.bh[i]; break; } }
  return best || FP.bh[0] || null;
}
function fpFaceDuring(f, dt) {      // true＝這幀由我處理朝向（接球／撿球動作中）
  const rig = f.rig, a = rig && rig.anim;
  if (!a || G.mode !== 'play' || typeof PL === 'undefined' || !PL || (f.v || 0) > 1.2) return false;
  if (a.name !== 'catch' && a.name !== 'pickup') return false;
  if (a.t > .45) return false;      // 動作前段才轉身；之後交回原本邏輯（傳球前自然轉向目標）
  let tx, tz; const bp = ballMesh.position;
  if (Math.hypot(bp.x - f.x, bp.z - f.z) > .6) { tx = bp.x; tz = bp.z; }
  else { const pv = fpBallPrev(.3); if (pv && Math.hypot(pv.x - f.x, pv.z - f.z) > .5) { tx = pv.x; tz = pv.z; } else { tx = 0; tz = 0; if (Math.hypot(f.x, f.z) < 3) return false; } }
  let dy = Math.atan2(tx - f.x, tz - f.z) - rig.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  rig.root.rotation.y += dy * Math.min(1, dt * 12); FP.n.turn = (FP.n.turn || 0) + 1; return true;
}
const FP_NOLOOK = new Set(['swing', 'slide', 'hdive', 'dive', 'throw', 'gthrow', 'longthrow', 'kneethrow', 'dpthrow', 'dpflip', 'bunt', 'pitch', 'pt_bubble', 'pt_spit', 'down', 'slidecatch', 'jumpcatch']);
function fpLookUpdate(r, dt) {
  let w = 0, th = 0;
  try {
    if (FP.look && fpOK() && typeof PL !== 'undefined' && PL && (PL.state === 'flight' || PL.state === 'loose') && ballMesh.visible && !(E.bat && E.bat.rig === r)) {
      const f = fpFielderOf(r);
      if (f && !f.hasBall && !(r.anim && FP_NOLOOK.has(r.anim.name))) {
        const bp = ballMesh.position, dh = Math.hypot(bp.x - r.root.position.x, bp.z - r.root.position.z), el = Math.atan2(bp.y - 1.55, Math.max(dh, .45));
        th = fpC(-el * .95, -.8, .7); w = 1;      // 仰角為正（球在上）→ 頭向後仰（hx 為負）
      }
    }
  } catch (e) { fpErr(e); }
  r._lkW = (r._lkW || 0) + (w - (r._lkW || 0)) * Math.min(1, dt * 6); r._lkT = (r._lkT || 0) + (th - (r._lkT || 0)) * Math.min(1, dt * 9);
}
{
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    if (r && r._lkW > .02 && p) { const q = Object.assign({}, p); q.hx = (q.hx || 0) + fpC(r._lkT - (q.bx || 0) * .7, -.8, .75) * r._lkW; p = q; }
    return _srp.call(this, r, p);
  };
}

/* ---------------- B. 泡泡糖／吐口水 ---------------- */
const _fpV = new THREE.Vector3();
function fpWorld(o) { try { o.updateWorldMatrix(true, false); o.getWorldPosition(_fpV); } catch (e) { _fpV.set(0, 1.4, 0); } return _fpV; }
function fpBubbleMake(r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff9ccb, transparent: true, opacity: .9 }));
  const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })); hl.scale.setScalar(.2); hl.position.set(-.38, .42, .66); m.add(hl);
  m.scale.setScalar(.001); r.head.add(m);
  const b = { r, m, R: 0, popped: false }; FP.bubs.push(b); FP.n.bubble = (FP.n.bubble || 0) + 1; return b;
}
function fpBubbleSet(b, R) { b.R = R; b.m.scale.setScalar(Math.max(.001, R)); b.m.position.set(0, -.27 - R * .12, .46 + R * .55); }
function fpPuff(x, y, z, n, col, spd, life) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.022 + fpRnd() * .015, 6, 5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9 })), a = fpRnd() * 6.283, e = (fpRnd() - .3) * 1.4;
    m.position.set(x, y, z); scene.add(m);
    FP.parts.push({ k: 'p', m, vx: Math.cos(a) * Math.cos(e) * spd, vy: Math.sin(e) * spd + .5, vz: Math.sin(a) * Math.cos(e) * spd, age: 0, life: life || .55 });
  }
  while (FP.parts.length > 60) { const o = FP.parts.shift(); scene.remove(o.m); try { o.m.geometry.dispose(); o.m.material.dispose(); } catch (e) { } }
}
function fpBubblePop(b, quiet) {
  if (b.popped) return; b.popped = true;
  try { if (b.R > .05 && !quiet) { const w = fpWorld(b.m); fpPuff(w.x, w.y, w.z, 8, 0xff9ccb, 1.6, .5); try { noiseBurst(.04, 3400, 1.8, .13, 'highpass'); } catch (e) { } } } catch (e) { fpErr(e); }
  try { b.r.head.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); } catch (e) { }
}
function fpSpitFx(r) {      // 往地上吐口水（不帶不滿旁白）：兩小顆白泡沫飛出去，落地攤平、慢慢消失
  try {
    const w = fpWorld(r.head), ry = r.root.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(i ? .026 : .038, 8, 6), new THREE.MeshBasicMaterial({ color: 0xf2f6ff, transparent: true, opacity: .92 }));
      m.position.set(w.x + fx * .42, w.y - .12, w.z + fz * .42); scene.add(m);
      FP.parts.push({ k: 's', m, vx: fx * (2 + i * .5) + (fpRnd() - .5) * .4, vy: 1 + fpRnd() * .5, vz: fz * (2 + i * .5) + (fpRnd() - .5) * .4, age: 0, life: 3.4, rest: 0 });
    }
    try { noiseBurst(.07, 2600, 1.6, .08, 'highpass'); } catch (e) { }
    FP.n.spit = (FP.n.spit || 0) + 1;
  } catch (e) { fpErr(e); }
}
function fpStep(dt) {
  FP.t += dt;
  try { if (typeof PL !== 'undefined' && PL && ballMesh.visible) { FP.bh.push({ t: FP.t, x: ballMesh.position.x, z: ballMesh.position.z }); while (FP.bh.length > 1 && FP.bh[0].t < FP.t - .9) FP.bh.shift(); } else if (FP.bh.length) FP.bh.length = 0; } catch (e) { }
  for (let i = FP.bubs.length - 1; i >= 0; i--) {      // 動作被打斷（投球開始、被別的動作蓋掉、快轉）→ 泡泡立刻破掉
    const b = FP.bubs[i], a = b.r.anim;
    if (b.popped || !b.r.root || !b.r.root.parent) { FP.bubs.splice(i, 1); if (!b.popped) fpBubblePop(b, true); continue; }
    if (!a || a.name !== 'pt_bubble' || !fpOK()) { fpBubblePop(b, !fpOK()); FP.bubs.splice(i, 1); }
  }
  for (let i = FP.parts.length - 1; i >= 0; i--) {
    const o = FP.parts[i], m = o.m; o.age += dt;
    if (o.age > o.life) { scene.remove(m); try { m.geometry.dispose(); m.material.dispose(); } catch (e) { } FP.parts.splice(i, 1); continue; }
    if (o.k === 's' && o.rest) { m.material.opacity = Math.max(0, .92 * Math.min(1, (o.life - o.age) / 1.0)); continue; }
    o.vy -= 9.8 * dt; m.position.x += o.vx * dt; m.position.y += o.vy * dt; m.position.z += o.vz * dt;
    if (o.k === 'p') m.material.opacity = Math.max(0, .9 * (1 - o.age / o.life));
    else if (m.position.y < .02) { m.position.y = .02; o.rest = 1; m.scale.set(2.6, .25, 2.6); }
  }
}
if (typeof NT_ACT !== 'undefined') {
  const hk = (typeof huK === 'function') ? huK : (a, u) => ntEnv(u);
  Object.assign(NT_ACT, {
    pt_bubble: { dur: 2.1, face: 'chew', pose(r, a, u) {
      const k = hk(a, u); if (!a._b) a._b = fpBubbleMake(r);
      const g = u < .12 ? 0 : fpC((u - .12) / .6, 0, 1), R = a._b.popped ? 0 : (.025 + .125 * g * g * (3 - 2 * g)) * (1 + .05 * Math.sin(a.t * 22) * g);
      if (!a._b.popped) { fpBubbleSet(a._b, R); if (u >= .8) fpBubblePop(a._b); }
      return { hx: -.12 * k * (1 - .5 * g), bx: -.02 * k, alx: .06 * k, arx: .06 * k };
    } },
    pt_spit: { dur: 1.3, face: 'focus', pose(r, a, u) {
      const c01 = v => fpC(v, 0, 1), s = x => x * x * (3 - 2 * x), k1 = s(c01(u / .35)), k2 = s(c01((u - .35) / .15)), e = 1 - s(c01((u - .8) / .2));
      if (u >= .5 && !a.fx) { a.fx = 1; fpSpitFx(r); }
      return { bx: (-.08 * k1 + .35 * k2) * e, hx: (-.35 * k1 + .95 * k2) * e, alx: .12 * e, arx: .12 * e };
    } },
    fd_fancap: { dur: 1.9, face: 'sigh', pose(r, a, u) { const k = hk(a, u), w = Math.sin(a.t * 10) * .22 * k; return { arx: -2.25 * k + w, are: 1.95 * k, arz: -.4 * k, hx: -.12 * k, bx: -.04 * k, alx: .1 * k }; } },
    fd_shade: { dur: 2.1, face: 'focus', pose(r, a, u) { const k = hk(a, u); return { arx: -2.05 * k, are: 2.15 * k, arz: -.2 * k, hx: -.3 * k, hy: Math.sin(a.t * 1.6) * .5 * k, bx: -.05 * k, alx: .08 * k }; } },
    fd_pants: { dur: 1.6, face: 'idle', pose(r, a, u) { const k = hk(a, u), t = Math.max(0, Math.sin(a.t * 8)) * .1 * k; return { bx: .16 * k, hx: .2 * k, alx: -.5 * k + t, arx: -.5 * k + t, ale: .8 * k, are: .8 * k, alz: .35 * k, arz: -.35 * k }; } },
    fd_neck: { dur: 2.0, face: 'sigh', pose(r, a, u) { const k = hk(a, u), w = a.t * 3.2; return { hz: Math.sin(w) * .3 * k, hx: (Math.cos(w) * .22 - .02) * k, hy: Math.sin(w * .5) * .2 * k, alx: -.12 * k, arx: -.12 * k, ale: .25 * k, are: .25 * k }; } },
    fd_lunge: { dur: 2.2, face: 'focus', pose(r, a, u) { const k = hk(a, u); return { y: -.3 * k, llx: -.95 * k, lrx: .5 * k, lke: .55 * k, rke: .05 * k, bx: .12 * k, alx: -.5 * k, arx: -.5 * k, ale: .5 * k, are: .5 * k, alz: .1 * k, arz: -.1 * k }; } }
  });
  if (typeof FX_ANIM !== 'undefined') { for (const k of ['pt_bubble', 'pt_spit', 'fd_fancap', 'fd_shade', 'fd_pants', 'fd_neck', 'fd_lunge']) FX_ANIM[k] = NT_ACT[k].face; }
}
function fpPickField(r, p, lev) {
  const f = fpFielderOf(r), of = f && (f.pos === 'LF' || f.pos === 'CF' || f.pos === 'RF');
  const W = [['fd_fancap', .7 + p.hot * .6], ['fd_shade', of ? 1.3 : .25], ['fd_pants', .8], ['fd_neck', .7 + p.nerv * .5], ['fd_lunge', .6 * (1 - p.nerv * .5)], ['pt_spit', FP.bub ? .5 + p.hot * .5 : 0], ['pt_bubble', FP.bub ? (p.gum ? 1.4 : .12) : 0]];
  let s = 0; for (const x of W) s += x[1]; let q = fpRnd() * s; for (const x of W) { q -= x[1]; if (q <= 0) return x[0]; } return null;
}

/* ---------------- 包住既有函式 ---------------- */
{
  const _ff = fieldFace;
  fieldFace = function (f, dt) { try { if (FP.on && fpOK() && fpFaceDuring(f, dt)) return; } catch (e) { fpErr(e); } return _ff.apply(this, arguments); };
  const _ur = updateRunners;
  updateRunners = function (dt) { const res = _ur.apply(this, arguments); try { fpStep(dt); } catch (e) { fpErr(e); } return res; };
  const _rs = rigStep;
  rigStep = function (r, dt) { try { fpLookUpdate(r, dt); } catch (e) { fpErr(e); } return _rs.apply(this, arguments); };
  if (typeof huPickField === 'function') {
    const _hp = huPickField;
    huPickField = function (r, p, lev) { try { if (FP.on && fpRnd() < .4) { const n = fpPickField(r, p, lev); if (n) return n; } } catch (e) { fpErr(e); } return _hp.apply(this, arguments); };
  }
  if (typeof prepAction === 'function') {      // 投手投球前：偶爾吹泡泡糖或吐口水（愛嚼口香糖的人機率高很多）
    const _pa = prepAction;
    prepAction = function () {
      try {
        const P = E.F && E.F.P;
        if (FP.on && FP.bub && fpOK() && typeof huOK === 'function' && huOK() && typeof huStart === 'function' && P && P.rig && !(typeof PL !== 'undefined' && PL) && G.phase === 'pre' && (!P.rig.anim || P.rig.anim.name === 'stretch') && !G.intWalk) {
          const p = fpPers(P.rig), x = fpRnd(), pb = p.gum ? .09 : .012, ps = .012 + .03 * p.hot;
          if (x < pb) { if (huStart(P.rig, 'pt_bubble', {})) { G.pitchDelay = (G.pitchDelay || 1) + 1.2; return 1.9; } }
          else if (x < pb + ps) { if (huStart(P.rig, 'pt_spit', {})) return 1.1; }
        }
      } catch (e) { fpErr(e); }
      return _pa.apply(this, arguments);
    };
  }
}
FP.test = function (name, pos) { const f = E.F[pos || 'P']; return f ? huStart(f.rig, name, {}) : false; };
;

/* >>>>>>>>>> FILE: 13zzu-collision-injury.js >>>>>>>>>> */
/* ===== 13zzu-collision-injury.js ｜ v1.6.61：激烈撞擊／倒地動畫、小傷留場、混戰倒地位置修正 =====
   A. 激烈撞擊：觸殺時（本壘最常見）跑者猛撞守備員 → 守備員被撞退一步並倒地（cl_fall）或踉蹌（cl_stagger），跑者也被撞倒在地、起身後才走下場（13zv 的 _cxLock）；
      壘包上滑壘被觸殺偶爾撞到野手的腿（絆倒）；外野追球撞全壘打牆會反彈、甩肩膀（cl_wall）；兩名野手相撞改成真的撞倒在地（06 呼叫 cxBump）。
      撞擊有煙塵／震動／音效；撞完有機率留下小傷痕跡（見 B）。位置位移用「基準位置＋偏移」，不會和各系統的位置更新打架。
   B. 小傷：球員「嘴角被撞破流血、臉頰／手臂瘀青、擦傷、腳踝扭到一拐一拐」但繼續留在場上。痕跡整場保留（rig 重建後自動補上），偶爾會抹嘴角血（fd_wipemouth）／揉肩膀（fd_rubshoulder）。
      受傷佇列閘門：processInjuries 每次先把「這次傷勢」以機率轉成小傷（輕傷約 60%、重傷約 30%、投手手臂傷 15%）——倒地片刻起身、擺手示意沒事，不退場。
      受傷退場本身的機率也下調：混戰（10）、野手相撞 9%→4.5%（06）。
   C. 混戰受傷倒地的位置：以前受傷的野手在「結算」時才倒在各自守備位置（還邊趴邊滑回去），現在被拉進兩個打鬥中心（跟編排一致）倒地流血，再由原本的受傷流程換人。
      混戰結束後，參與者（打者、投手、站在線上或補位的野手）依激烈程度有機會帶著小傷繼續比賽。
   開關：`CX.on=false` 全關；localStorage cpbl2027.collide=0 也可關；`CX.minor=false` 只關小傷閘門（受傷維持原機制）。 */
'use strict';
const CX = { on: true, minor: true, rs: 20270613, gid: 0, n: {}, glides: [], _e: 0, scan: 0 };
try { if (localStorage.getItem('cpbl2027.collide') === '0') CX.on = false; } catch (e) { }
function cxRnd() { CX.rs = (Math.imul(CX.rs, 1664525) + 1013904223) >>> 0; return CX.rs / 4294967296; }
function cxErr(e) { if (!CX._e) { CX._e = 1; console.error('[cx]', e); } }
const cxOK = () => { try { return CX.on && typeof cosmeticOK === 'function' && cosmeticOK(); } catch (e) { return false; } };
const cxSS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const cxC = (v, a, b) => v < a ? a : v > b ? b : v;
function cxPick(a) { return a[Math.floor(cxRnd() * a.length)]; }
function cxFielders() { const o = []; for (const k in E.F) if (E.F[k] && E.F[k].rig) o.push(E.F[k]); return o; }

/* ---------------- 動作（NT_ACT：由 13zs 的 rigStep 套用；放著不管就自己播完回到站姿） ---------------- */
if (typeof NT_ACT !== 'undefined') {
  const hk = (typeof huK === 'function') ? huK : (a, u) => ntEnv(u);
  Object.assign(NT_ACT, {
    cl_fall: { dur: 2.6, face: 'pain', pose(r, a, u) {      // 被撞：後仰、手亂揮 → 倒地 → 抱著痛處掙扎 → 慢慢爬起
      const k0 = cxSS(u / .1), lie = cxSS((u - .1) / .16) * (1 - cxSS((u - .72) / .2)), fl = Math.sin(a.t * 14) * (1 - lie) * k0, w = Math.sin(a.t * 6.5) * lie, up = cxSS((u - .66) / .12) * (1 - cxSS((u - .82) / .18));
      return { bx: -.55 * k0 * (1 - lie) + .18 * lie + .6 * up, bz: 1.3 * lie, y: -.1 * lie, alx: (-1.6 * k0 + fl * .6) * (1 - lie) - .5 * lie + w * .3, arx: (-1.4 * k0 - fl * .6) * (1 - lie) + .1 * lie, ale: .8 * k0, are: .8 * k0, llx: .3 * k0 + .5 * lie + w * .25, lrx: -.2 * lie - w * .25, lke: .9 * lie, rke: .6 * lie, hx: .25 * lie };
    } },
    cl_stagger: { dur: 1.3, face: 'pain', pose(r, a, u) {      // 被撞退好幾步、勉強站穩
      const k = cxSS(u / .15) * (1 - cxSS((u - .55) / .45)), w = Math.sin(a.t * 12) * k;
      return { bx: -.42 * k, alx: -1.2 * k + w * .5, arx: -1.0 * k - w * .5, ale: .7 * k, are: .7 * k, llx: -.5 * k, lrx: .35 * k, lke: .4 * k, hx: .1 * k, y: -.05 * k };
    } },
    cl_trip: { dur: 1.5, face: 'pain', pose(r, a, u) {      // 被滑壘的人掃到腳：向前踉蹌
      const k = cxSS(u / .18) * (1 - cxSS((u - .5) / .5)), w = Math.sin(a.t * 10) * k;
      return { bx: .75 * k, alx: -.6 * k + w * .4, arx: -.6 * k - w * .4, ale: .5 * k, are: .5 * k, llx: -.6 * k, lrx: .45 * k, lke: .6 * k, y: -.12 * k };
    } },
    cl_wall: { dur: 2.1, face: 'pain', pose(r, a, u) {      // 撞牆：彈回來、抱著肩膀甩一甩
      const hit = cxSS(u / .1) * (1 - cxSS((u - .1) / .12)), rub = cxSS((u - .2) / .15) * (1 - cxSS((u - .85) / .15)), w = Math.sin(a.t * 9) * rub;
      return { bx: -.45 * hit + .14 * rub, alx: -1.3 * hit + (-1.0 + w * .12) * rub, ale: .6 * hit + 1.7 * rub, alz: -.55 * rub, arx: -.9 * hit + .15 * rub, hx: .22 * rub, hy: -.3 * rub, lke: .35 * hit, rke: .35 * hit, llx: -.4 * hit, lrx: .3 * hit };
    } },
    fd_wipemouth: { dur: 1.5, face: 'pain', pose(r, a, u) { const k = hk(a, u), w = Math.sin(a.t * 9) * .12 * k; return { arx: -1.45 * k + w, are: 2.0 * k, arz: -.12 * k, hx: .14 * k, hz: .06 * k, bx: .06 * k, alx: .1 * k }; } },
    fd_rubshoulder: { dur: 1.7, face: 'pain', pose(r, a, u) { const k = hk(a, u), w = Math.sin(a.t * 8) * .1 * k; return { alx: -1.0 * k + w, ale: 1.7 * k, alz: -.55 * k, arx: .15 * k, hx: .2 * k, hy: -.3 * k, bx: .12 * k }; } }
  });
  if (typeof FX_ANIM !== 'undefined') for (const k of ['cl_fall', 'cl_stagger', 'cl_trip', 'cl_wall', 'fd_wipemouth', 'fd_rubshoulder']) FX_ANIM[k] = NT_ACT[k].face;
}

/* ---------------- 位置偏移（撞飛）：基準位置＋偏移，不與各系統的位置更新累加 ---------------- */
function cxOffset(rig, dx, dz, dur) { rig._cxo = { dx, dz, t: 0, dur, bx: rig.root.position.x, bz: rig.root.position.z, lx: NaN, lz: NaN }; }
function cxOffsetTick(r, dt) {
  const o = r._cxo; if (!o) return; const p = r.root.position;
  if (p.x !== o.lx || p.z !== o.lz) { o.bx = p.x; o.bz = p.z; }      // 系統這幀更新過位置：以新位置為基準
  o.t += dt; const u = o.t / o.dur, k = u < .22 ? cxSS(u / .22) : u < .78 ? 1 : 1 - cxSS((u - .78) / .22);
  p.x = o.bx + o.dx * k; p.z = o.bz + o.dz * k; o.lx = p.x; o.lz = p.z; if (u >= 1) r._cxo = null;
}

/* ---------------- B. 小傷痕跡 ---------------- */
const CXM = { red: new THREE.MeshBasicMaterial({ color: 0xb30c0c }), lip: new THREE.MeshBasicMaterial({ color: 0xc4605a }), bru: new THREE.MeshBasicMaterial({ color: 0x5a3470, transparent: true, opacity: .72, depthWrite: false }) };
function cxMark(rig, kind, li) {
  if (!rig || !rig.head || !rig.root) return; li = li || (cxRnd() < .5 ? 1 : -1); rig._cxm = rig._cxm || {}; if (rig._cxm[kind]) return;
  const g = new THREE.Group();
  if (kind === 'mouth') {      // 嘴角破皮流血：一點血、一道往下流的血痕、下唇微腫
    const d = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), CXM.red); d.scale.z = .35; d.position.set(li * .17, -.27, .455); g.add(d);
    const s = new THREE.Mesh(new THREE.BoxGeometry(.017, .12, .012), CXM.red); s.position.set(li * .17, -.345, .452); g.add(s);
    const lp = new THREE.Mesh(new THREE.SphereGeometry(.036, 8, 6), CXM.lip); lp.scale.set(1.4, .8, .35); lp.position.set(li * .1, -.285, .458); g.add(lp);
    rig.head.add(g);
  } else if (kind === 'cheek') {      // 臉頰瘀青
    const b = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), CXM.bru); b.scale.set(1, .8, .22); b.position.set(li * .24, -.04, .43); b.rotation.y = li * .5; g.add(b); rig.head.add(g);
  } else if (kind === 'arm') {      // 手臂瘀青＋擦破皮
    const node = li > 0 ? rig.armL : rig.armR; if (!node) return;
    const b = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), CXM.bru); b.scale.set(1, 1.4, .3); b.position.set(0, -.3, .14); g.add(b);
    for (let i = 0; i < 3; i++) { const sc = new THREE.Mesh(new THREE.BoxGeometry(.012, .09, .01), CXM.red); sc.position.set((i - 1) * .035, -.34, .165); sc.rotation.z = (i - 1) * .25; g.add(sc); }
    node.add(g);
  } else if (kind === 'knee') {      // 膝蓋擦傷
    const node = li > 0 ? rig.legL : rig.legR; if (!node) return;
    const b = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), CXM.red); b.scale.set(1, 1, .3); b.position.set(0, -.42, .13); g.add(b); node.add(g);
  } else return;
  rig._cxm[kind] = g; CX.n['mark_' + kind] = (CX.n['mark_' + kind] || 0) + 1;
}
function cxMinor(pl, kind, extra) {      // 記在球員身上（整場保留）；rig 之後重建也會補上
  if (!pl) return; const L = (pl._cxm && pl._cxm.g === CX.gid) ? pl._cxm : (pl._cxm = { g: CX.gid, marks: [], limp: 0 });
  if (!L.marks.some(m => m.k === kind)) L.marks.push({ k: kind, li: cxRnd() < .5 ? 1 : -1 });
  if (extra && extra.limp) L.limp = (G.inning || 1) * 2 + (G.half || 0) + 2;      // 一拐一拐到再過兩個半局
}
function cxApplyRig(rig, pl) {
  const L = pl && pl._cxm; if (!L || L.g !== CX.gid || !rig || !rig.root) return;
  for (const m of L.marks) if (!(rig._cxm && rig._cxm[m.k])) cxMark(rig, m.k, m.li);
  if (L.limp && L.limp > (G.inning || 1) * 2 + (G.half || 0)) { if ((rig.limp || 0) < .5) rig.limp = .55; } else if (L.limp) L.limp = 0;
}
function cxScanTick() {
  try {
    for (const f of cxFielders()) cxApplyRig(f.rig, f.pl);
    if (E.bat && E.bat.rig) cxApplyRig(E.bat.rig, E.bat.pl);
    for (const r of (E.runners || [])) if (r && r.rig && r.state !== 'out') cxApplyRig(r.rig, r.pl);
  } catch (e) { cxErr(e); }
}
function cxHasMinor(pl) { const L = pl && pl._cxm; return !!(L && L.g === CX.gid && L.marks.length); }

/* ---------------- A. 撞擊 ---------------- */
function cxDust(x, z, sz) { try { dirtPuff(x, z, sz || 1.4); } catch (e) { } }
function cxImpactFx(x, z, big) {
  cxDust(x, z, big ? 1.8 : 1.2); try { flowSfx('mitt'); if (big) flowSfx('out', .5); } catch (e) { }
  try { CAMC.shake = Math.max(CAMC.shake || 0, big ? .32 : .18); crowdCheer(big ? 1.0 : .5); } catch (e) { }
}
function cxStartAnim(rig, name, dur) { rig.run = 0; rig.anim = { name, t: 0, dur, opt: { cx: 1 } }; }
function cxAfterHit(pl, rig, who) {      // 撞完之後：有機率留下小傷痕跡（留場）；極小機率真的受傷（交給受傷閘門／換人流程）
  if (!pl || !CX.minor) return;
  const x = cxRnd();
  if (x < .5) { cxMinor(pl, cxPick(['mouth', 'mouth', 'cheek', 'arm', 'knee'])); if (cxRnd() < .35) cxMinor(pl, 'arm'); }
}
function cxTag(f, r, kind) {
  if (!cxOK() || kind !== 'tag' || !f || !r || !f.rig || !r.rig || f.pos === 'P' && false) return;
  const home = r.to >= 4, spd = r.pl ? r.pl.spd || 60 : 60, fp = f.rig.root.position, rp = r.rig.root.position;
  const p = home ? .3 + Math.max(0, spd - 60) * .006 : (r.sliding ? .1 : 0);
  if (cxRnd() > p) return;
  let dx = fp.x - rp.x, dz = fp.z - rp.z, d = Math.hypot(dx, dz); if (d < .05) { dx = 0; dz = -1; d = 1; } dx /= d; dz /= d;
  const hard = home && cxRnd() < .6;
  CX.n[home ? 'plate' : 'base'] = (CX.n[home ? 'plate' : 'base'] || 0) + 1;
  cxImpactFx(fp.x, fp.z, home);
  f.v = 0; f.tx = f.x; f.tz = f.z; f.wait = Math.max(f.wait || 0, hard ? 1.5 : .7);
  if (home) {
    cxStartAnim(f.rig, hard ? 'cl_fall' : 'cl_stagger', hard ? 2.6 : 1.3); cxOffset(f.rig, dx * (hard ? 1.2 : .7), dz * (hard ? 1.2 : .7), hard ? 2.6 : 1.3);
    try { say(`<em>${r.pl.name}猛力撞上${f.pl.name}！</em>${hard ? '捕手被撞倒在地，但球還牢牢握在手套裡！' : '捕手被撞得連退好幾步，仍然守住了本壘！'}`); } catch (e) { }
    after(.05, () => { try { if (r.state === 'out' && r.rig && r.rig.root.parent) { cxStartAnim(r.rig, 'cl_fall', 2.4); r.rig._cxLock = 2.5; cxOffset(r.rig, -dx * .5, -dz * .5, 2.4); } } catch (e) { cxErr(e); } });
    cxAfterHit(f.pl, f.rig, 'f'); if (cxRnd() < .55) cxAfterHit(r.pl, r.rig, 'r');
  } else {
    cxStartAnim(f.rig, 'cl_trip', 1.5); cxOffset(f.rig, dx * .5, dz * .5, 1.5);
    after(.05, () => { try { if (r.state === 'out' && r.rig && r.rig.root.parent) { r.rig._cxLock = .9; } } catch (e) { } });
    if (cxRnd() < .3) cxAfterHit(f.pl, f.rig, 'f');
  }
}
function cxBump(x, other) {      // 兩名野手相撞（06 呼叫）：互相彈開
  try {
    if (!cxOK() || !x || !other || !x.rig || !other.rig) return; const a = x.rig.root.position, b = other.rig.root.position;
    let dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; cxOffset(x.rig, dx * .9, dz * .9, 1.9);
    if (!cxBump._t || cxBump._t < G.clk - .3) { cxBump._t = G.clk; cxImpactFx(a.x, a.z, true); CX.n.bump = (CX.n.bump || 0) + 1; }
    if (cxRnd() < .35) cxAfterHit(x.pl, x.rig, 'f');
  } catch (e) { cxErr(e); }
}
function cxWall(f) {
  if (!cxOK() || !f || !f.rig || f.rig.anim && /^(cl_|dive|hdive)/.test(f.rig.anim.name) && f.rig.anim.t < .4) return;
  const p = f.rig.root.position, L = Math.hypot(p.x, p.z) || 1; cxStartAnim(f.rig, 'cl_wall', 2.1); cxOffset(f.rig, -p.x / L * .8, -p.z / L * .8, 2.1);
  cxImpactFx(p.x, p.z, false); CX.n.wall = (CX.n.wall || 0) + 1; f.v = 0; f.wait = Math.max(f.wait || 0, .9);
  try { say(`<em>${f.pl.name}整個人撞上外野牆！</em>`); } catch (e) { }
  if (cxRnd() < .5) cxMinor(f.pl, cxPick(['arm', 'arm', 'cheek']));
}

/* ---------------- 受傷佇列閘門：把一部分「受傷退場」轉成「小傷留場」 ---------------- */
function cxSevere(e) { return /骨|斷|脫臼|韌帶|昏|站不起來|劇痛|肋骨|眼眶|視線|肩膀|血止不住/.test(String(e.why || '')); }
function cxRigOf(e) {
  try {
    if (e.type === 'run' && e.r && e.r.rig) return e.r.rig;
    if (e.type === 'bat' && E.bat && E.bat.pl === e.pl) return E.bat.rig;
    if (e.type === 'pitch') return E.F.P && E.F.P.pl === e.pl ? E.F.P.rig : null;
    if (e.pos && E.F[e.pos] && E.F[e.pos].pl === e.pl) return E.F[e.pos].rig;
    for (const f of cxFielders()) if (f.pl === e.pl) return f.rig;
  } catch (er) { }
  return null;
}
function cxScreen() {
  if (!CX.minor || !G.injQ || !G.injQ.length || !cxOK()) return;
  for (let i = G.injQ.length - 1; i >= 0; i--) {
    const e = G.injQ[i]; if (e._cx) continue; e._cx = 1;
    const why = String(e.why || ''), sev = cxSevere(e), arm = e.type === 'pitch' && /手肘|肩膀|拉傷|大腿/.test(why);
    const p = arm ? .15 : sev ? .3 : .6; if (cxRnd() > p) continue;
    G.injQ.splice(i, 1); const pl = e.pl; if (!pl) continue; pl.out = false;
    const rig = cxRigOf(e), nm = pl.name; let msg;
    if (/腳|膝|腿|踝|跑壘|滑/.test(why)) { cxMinor(pl, 'knee', { limp: 1 }); msg = `${nm}${cxPick(['腳踝扭了一下', '膝蓋擦破皮', '小腿被撞了一記'])}，走路有點一拐一拐，但他堅持留在場上。`; }
    else if (/臉|頭|血|嘴|眼|唇|鼻/.test(why)) { cxMinor(pl, 'mouth'); msg = `${nm}嘴角被撞破流血，用手背抹了一下，向教練團比出沒問題的手勢，繼續留在場上。`; }
    else if (/手|指|腕|球棒|球砸/.test(why)) { cxMinor(pl, 'arm'); msg = `${nm}的手被撞得又紅又腫，甩了甩手、握拳確認還能用力，繼續比賽。`; }
    else { cxMinor(pl, cxPick(['arm', 'cheek'])); msg = `${nm}挨了結結實實的一下，揉著肩膀站起來，確認沒有大礙，繼續比賽。`; }
    if (rig) { rig.anim = null; rig.run = 0; try { rig.limp = rig.limp || 0; } catch (er) { } cxApplyRig(rig, pl); try { if (typeof huStart === 'function') huStart(rig, cxPick(['fd_wipemouth', 'fd_rubshoulder']), {}); } catch (er) { } }
    try { say(`<em>${msg}</em>`); crowdCheer(.8); } catch (er) { }
    CX.n.minorKept = (CX.n.minorKept || 0) + 1;
  }
}

/* ---------------- C. 混戰：倒地位置＋參與者小傷 ---------------- */
function cxBrawlCenter(f) {
  const mz = MOUND.z, A = { x: -2.2, z: mz + .4 }, Bc = { x: 1.7, z: mz + .5 }, da = Math.hypot(f.x - A.x, f.z - A.z), db = Math.hypot(f.x - Bc.x, f.z - Bc.z);
  return da <= db ? A : Bc;
}
function cxGlide(f, tx, tz, dur) { CX.glides.push({ f, tx, tz, t: 0, dur, x0: f.x, z0: f.z }); }
function cxGlideTick(dt) {
  for (let i = CX.glides.length - 1; i >= 0; i--) {
    const g = CX.glides[i], f = g.f; g.t += dt; const k = cxSS(g.t / g.dur);
    f.x = g.x0 + (g.tx - g.x0) * k; f.z = g.z0 + (g.tz - g.z0) * k; f.tx = f.x; f.tz = f.z; f.v = 0;
    if (f.rig) { f.rig.root.position.x = f.x; f.rig.root.position.z = f.z; }
    if (g.t >= g.dur || !f.pl || !f.pl.out) CX.glides.splice(i, 1);
  }
}
function cxBrawlHurtPlace(e) {      // 混戰裡受傷的野手：被拉進最近的打鬥中心倒地流血
  try {
    if (!(typeof EV !== 'undefined' && EV.brawl && EV.brawl.st === 'done') || e.type !== 'field' || !e.pos) return;
    const f = E.F[e.pos]; if (!f || !f.rig) return; const c = cxBrawlCenter(f), k = (CX.brawlK = (CX.brawlK || 0) + 1), a = k * 2.4 + cxRnd() * .5, r = .75 + (k % 2) * .35 + cxRnd() * .2;
    cxGlide(f, c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, .45); f.hasBall = false;
    try { if (typeof addBloodFace === 'function' && /臉|血|眼眶/.test(String(e.why))) addBloodFace(f.rig); } catch (er) { }
    try { faceRig(f.rig, c.x, c.z); } catch (er) { }
    CX.n.brawlPlaced = (CX.n.brawlPlaced || 0) + 1;
  } catch (er) { cxErr(er); }
}
function cxBrawlMarks(B, I) {      // 結算後：參與者依激烈程度帶小傷留場
  try {
    if (!CX.minor || !B || !(I > .25)) return;
    const part = [E.bat && E.bat.pl, E.F.P && E.F.P.pl].filter(Boolean);
    for (const k in E.F) { const f = E.F[k]; if (f && f.pl && f._bw && cxRnd() < .3 + I * .3) part.push(f.pl); }
    for (const pl of part) if (cxRnd() < .25 + I * .5) { cxMinor(pl, cxPick(['mouth', 'mouth', 'cheek', 'arm'])); if (cxRnd() < I * .5) cxMinor(pl, 'arm'); }
    CX.n.brawlMarks = (CX.n.brawlMarks || 0) + 1; cxScanTick();
  } catch (er) { cxErr(er); }
}

/* ---------------- 包住既有函式 ---------------- */
{
  const _ta = tagAnim;
  tagAnim = function (f, r, kind) { const res = _ta.apply(this, arguments); try { cxTag(f, r, kind); } catch (e) { cxErr(e); } return res; };
  const _mi = maybeInjureFielder;
  maybeInjureFielder = function (f) {
    try { if (cxOK() && f && f.pl && f.pos !== 'P' && PL && ((PL.sim && PL.sim.wallHit && Math.hypot(f.x, f.z) > 55 * FIELD_K) || (PL.plan && PL.plan.robHR)) && cxRnd() < .55) cxWall(f); } catch (e) { cxErr(e); }
    return _mi.apply(this, arguments);
  };
  const _pi = processInjuries;
  processInjuries = function (next) { try { cxScreen(); } catch (e) { cxErr(e); } return _pi.apply(this, arguments); };
  const _qi = queueInj;
  queueInj = function (e) { const r = _qi.apply(this, arguments); try { cxBrawlHurtPlace(e); } catch (er) { cxErr(er); } return r; };
  const _fb = finishBrawl;
  finishBrawl = function (pct) {
    const B = EV.brawl, I = B ? (B.humanSide ? pct : cxC(B.mash / 26, 0, 1)) : 0; const res = _fb.apply(this, arguments);
    try { cxBrawlMarks(B, I); } catch (e) { cxErr(e); } return res;
  };
  if (typeof newGame === 'function') { const _ng = newGame; newGame = function () { CX.gid++; CX.glides.length = 0; return _ng.apply(this, arguments); }; }
  const _ur = updateRunners;
  updateRunners = function (dt) {
    const res = _ur.apply(this, arguments);
    try { cxGlideTick(dt); CX.scan -= dt; if (CX.scan <= 0) { CX.scan = .6; cxScanTick(); } } catch (e) { cxErr(e); }
    return res;
  };
  const _rs = rigStep;
  rigStep = function (r, dt) { const res = _rs.apply(this, arguments); try { if (r._cxo) cxOffsetTick(r, dt); } catch (e) { cxErr(e); } return res; };
  if (typeof huPickField === 'function') {      // 帶小傷的野手：偶爾抹嘴角血／揉肩膀
    const _hp = huPickField;
    huPickField = function (r, p, lev) {
      try { const f = (() => { for (const k in E.F) if (E.F[k] && E.F[k].rig === r) return E.F[k]; return null; })(); if (f && cxHasMinor(f.pl) && cxRnd() < .45) { const L = f.pl._cxm.marks.map(m => m.k); return L.includes('mouth') ? 'fd_wipemouth' : 'fd_rubshoulder'; } } catch (e) { cxErr(e); }
      return _hp.apply(this, arguments);
    };
  }
}
CX.test = { fall(pos) { const f = E.F[pos || 'C']; cxStartAnim(f.rig, 'cl_fall', 2.6); cxOffset(f.rig, 0, -1.2, 2.6); }, mark(pos, kind) { const f = E.F[pos || 'P']; cxMark(f.rig, kind || 'mouth', 1); } };
;

/* >>>>>>>>>> FILE: 13zzv-run-slide-detail.js >>>>>>>>>> */
/* ===== 13zzv-run-slide-detail.js ｜ v1.6.62：滑壘變化、滑壘後拍塵土、轉彎傾斜、高飛球「我來接」呼叫 =====
   純外觀層：不改判定／跑壘邏輯。滑壘仍然叫 'slide'（05／13zn／13zo／13zzk 多處用動畫名稱判斷「正在滑壘」，所以不改名，只在姿勢輸出前加變化）。
   A. 滑壘變化（腳先滑壘 slide 的 opt.v）：
      ・hook 鉤形滑壘：身體側傾＋扭轉、單腳往外甩開、一手往壘包的方向伸出去（閃過觸殺的手套）；
      ・pop 彈起式滑壘：腳碰到壘就直接彈起站直、雙手握拳（不是慢慢蹲起來）；
      ・滑行中身後連續揚起一串塵土（不是只有起點一團）。
   B. 滑壘之後：安全站在壘包上、球已死，會低頭拍打褲腿／屁股的塵土（rn_dust），帶兩團小煙塵。要跑了就立刻中斷。
   C. 轉彎傾斜：全速跑動時依「身體轉向的速度」往轉彎內側傾斜（跑者過壘轉彎、野手追球轉向、走路的人都適用）；左打者的身體是鏡像，方向會反過來補償。
   D. 高飛球「我來接！」：被指定接殺的野手（外野手／內野手），高飛球一起飛就高舉空手、張嘴大喊，約 1.3 秒；跑動中也看得出來。
   關閉：`RS.on=false`；localStorage cpbl2027.runslide=0 也可關。快轉（window.__ff）與區網對戰一律略過。 */
'use strict';
const RS = { on: true, rs: 20270614, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.runslide') === '0') RS.on = false; } catch (e) { }
function rsRnd() { RS.rs = (Math.imul(RS.rs, 1664525) + 1013904223) >>> 0; return RS.rs / 4294967296; }
function rsErr(e) { if (!RS._e) { RS._e = 1; console.error('[rs]', e); } }
const rsOK = () => { try { return RS.on && typeof cosmeticOK === 'function' && cosmeticOK(); } catch (e) { return false; } };
const rsSS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const rsC = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------------- 動作：拍塵土 ---------------- */
if (typeof NT_ACT !== 'undefined') {
  NT_ACT.rn_dust = { dur: 1.6, face: 'sigh', pose(r, a, u) {
    const k = ntEnv(u), w = Math.sin(a.t * 12);
    if (!a._d1 && u > .12) { a._d1 = 1; rsPuff(r, .45); } if (!a._d2 && u > .55) { a._d2 = 1; rsPuff(r, .4); }
    return { bx: .42 * k, hx: .3 * k, y: -.1 * k, lke: .25 * k, rke: .25 * k, alx: (.15 + w * .45) * k, arx: (.15 - w * .45) * k, ale: .35 * k, are: .35 * k, alz: .1 * k, arz: -.1 * k };
  } };
  if (typeof FX_ANIM !== 'undefined') FX_ANIM.rn_dust = 'sigh';
}
function rsPuff(r, sz) { try { dirtPuff(r.root.position.x, r.root.position.z, sz); } catch (e) { } }

/* ---------------- A. 滑壘變化＋塵土串 ---------------- */
function rsSlideOf(r) { const a = r && r.anim; return a && a.name === 'slide' && a.opt && a.opt.v ? a : null; }
function rsSlideU(a) { return rsC(a.t / Math.max(.01, a.dur), 0, 1); }
{
  const _ss = startSlide;
  startSlide = function (r) {
    const res = _ss.apply(this, arguments);
    try {
      if (RS.on && rsOK() && r && r.rig && r.rig.anim && r.rig.anim.name === 'slide') {
        const x = rsRnd(), v = x < .36 ? 'hook' : x < .6 ? 'pop' : 0; r._rsSlid = 1; r._rsDust = 0;
        if (v) { r.rig.anim.opt.v = v; if (v === 'pop') r.rig.anim.dur = .95; else r.rig.anim.dur = 1.1; RS.n[v] = (RS.n[v] || 0) + 1; }
      }
    } catch (e) { rsErr(e); }
    return res;
  };
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    try {
      const a = r && r.anim;
      if (a && p) {
        if (a.name === 'slide' && a.opt && a.opt.v) {
          const u = rsSlideU(a), ld = (r.root.id & 1) ? 1 : -1, wS = rsSS(u / .14) * (1 - rsSS((u - .62) / .16)), q = Object.assign({}, p);
          if (a.opt.v === 'hook') {      // 鉤形：身體往一側倒並扭轉、外側腳甩開、一手往壘包方向伸
            q.bz = (q.bz || 0) + ld * .55 * wS; q.by = (q.by || 0) + ld * .45 * wS; q.llz = (q.llz || 0) + ld * .3 * wS; q.lrz = (q.lrz || 0) + ld * .2 * wS;
            q.alx = (q.alx || 0) + .5 * wS; q.alz = (q.alz || 0) + ld * .55 * wS; q.hy = (q.hy || 0) - ld * .3 * wS;
          } else {      // 彈起：腳一碰壘就站直、握拳
            const pp = rsSS((u - .5) / .16);
            q.y = (q.y || 0) + .55 * pp; q.bx = (q.bx || 0) * (1 - .9 * pp); q.lke = (q.lke || 0) * (1 - .8 * pp); q.rke = (q.rke || 0) * (1 - .8 * pp); q.llx = (q.llx || 0) * (1 - .9 * pp); q.lrx = (q.lrx || 0) * (1 - .9 * pp);
            q.alx = (q.alx || 0) + (-2.0 - (q.alx || 0)) * pp * .8; q.arx = (q.arx || 0) + (-1.8 - (q.arx || 0)) * pp * .8; q.ale = (q.ale || 0) + (1.2 - (q.ale || 0)) * pp * .6; q.are = (q.are || 0) + (1.2 - (q.are || 0)) * pp * .6;
          }
          p = q;
        }
      }
      if (r && r._call > 0 && p && (!a || a.name === 'ready')) {      // D：高舉空手呼叫
        const q = Object.assign({}, p), w = Math.sin(r._call * 14) * .12; q.arx = -3.0 + w; q.are = .12; q.arz = -.9; p = q;
      }
      if (r && r._ln && p && Math.abs(p.bz || 0) < .05 && r.run > .9) { const q = Object.assign({}, p); q.bz = (q.bz || 0) + r._ln; p = q; }      // C：轉彎傾斜
    } catch (e) { rsErr(e); }
    return _srp.call(this, r, p);
  };
}
function rsDustTrail(r, dt) {
  const a = rsSlideOf(r) || (r.anim && r.anim.name === 'slide' ? r.anim : null); if (!a) return;
  const u = rsSlideU(a); if (u < .1 || u > .62) return;
  r._rsDust = (r._rsDust || 0) - dt; if (r._rsDust > 0) return; r._rsDust = .09 + rsRnd() * .05; rsPuff(r, .5 + rsRnd() * .3); RS.n.trail = (RS.n.trail || 0) + 1;
}

/* ---------------- C. 轉彎傾斜 ---------------- */
function rsLeanTick(r, dt) {
  const y = r.root.rotation.y; let d = y - (r._rsYw === undefined ? y : r._rsYw); d = Math.atan2(Math.sin(d), Math.cos(d)); r._rsYw = y;
  const m = (r.body && r.body.scale.x < 0) ? -1 : 1, rate = dt > 0 ? d / dt : 0;
  const want = (r.run > .9 && !r.anim) ? rsC(-rate * .085, -.3, .3) * m : 0;
  r._ln = (r._ln || 0) + (want - (r._ln || 0)) * Math.min(1, dt * 9); if (Math.abs(r._ln) < .004 && !want) r._ln = 0;
}

/* ---------------- D. 我來接 ---------------- */
function rsCallTick() {
  try {
    if (!(typeof PL !== 'undefined' && PL) || PL.state !== 'flight' || PL._rsCall) return;
    const pl = PL.plan; if (!pl || !pl.air || pl.kind !== 'catch' || pl.robHR || !pl.f || !pl.f.rig || pl.f.pos === 'P' || pl.f.pos === 'C') return;
    PL._rsCall = 1; if (rsRnd() > .7) return;
    pl.f.rig._call = 1.3; RS.n.call = (RS.n.call || 0) + 1;
    try { if (typeof FACE !== 'undefined' && FACE.emote) FACE.emote(pl.f.rig, 'effort', 1.3); } catch (e) { }
  } catch (e) { rsErr(e); }
}

/* ---------------- B. 滑壘後拍塵土＋整體迴圈 ---------------- */
function rsAfterSlide() {
  for (const r of (E.runners || [])) {
    if (!r || !r.rig || !r._rsSlid) continue;
    if (r.state === 'out' || r.state === 'home' || !r.rig.root.parent) { r._rsSlid = 0; continue; }
    if (r.sliding || (r.rig.anim && r.rig.anim.name === 'slide')) continue;
    if (r.state === 'on' && !r.rig.anim && !r.rig.run && (G.phase === 'inplay-wait' || G.phase === 'change' || G.phase === 'pre')) {
      r._rsSlid = 0; if (rsRnd() < .7) { r.rig.anim = { name: 'rn_dust', t: 0, dur: 1.6, opt: {} }; RS.n.dust = (RS.n.dust || 0) + 1; }
    } else if (r.state === 'run') r._rsSlid = 0;
  }
  for (const r of (E.runners || [])) if (r && r.rig && r.rig.anim && r.rig.anim.name === 'rn_dust' && r.state === 'run') r.rig.anim = null;
}
{
  const _ur = updateRunners;
  updateRunners = function (dt) {
    const res = _ur.apply(this, arguments);
    try { if (rsOK()) { rsCallTick(); rsAfterSlide(); } } catch (e) { rsErr(e); }
    return res;
  };
  const _rs = rigStep;
  rigStep = function (r, dt) {
    try { if (RS.on && !window.__ff) { rsLeanTick(r, dt); if (r._call > 0) r._call = Math.max(0, r._call - dt); rsDustTrail(r, dt); } else { r._ln = 0; r._call = 0; } } catch (e) { rsErr(e); }
    return _rs.apply(this, arguments);
  };
}
;

/* >>>>>>>>>> FILE: 13zzw-glove-work.js >>>>>>>>>> */
/* ===== 13zzw-glove-work.js ｜ v1.6.63：深遠跳身傳球、徒手撈慢滾地球、捕手撲地擋球 =====
   純外觀層：傳球時間由 PL.thr.delay／dur 決定、接球判定由 plan 決定，這裡只換「動畫」，不改任何判定；亂數用自己的 LCG；快轉／區網對戰略過。
   A. 跳身傳球（jumpthrow）：游擊手／三壘手（偶爾二壘手）在深處接到球、要傳一壘（距離遠）時，起跳在空中把球傳出去（腿收起、身體扭轉、落地要緩衝）。
      雙殺轉傳（dp）與餵球（feed）仍用原本動作；倒地後單膝傳球也不受影響。
   B. 徒手撈球（bhscoop）：內野手／投手對「很慢的滾地球」（球速低）不戴手套那隻手去撈：向前衝刺、單手掃起、手套手往後伸展保持平衡。
   C. 捕手擋球：投到土裡的球（手套接點離地很低）——兩腿向外撐開、低頭、身體前壓把球擋在身前，並在落點揚起一小團塵土。（疊在原本的接球姿勢解算結果之上，不干擾手套位置的計算。）
   每種動作觸發時有一句轉播旁白（每一球最多一次）。關閉：`GW.on=false`；localStorage cpbl2027.glovework=0。 */
'use strict';
const GW = { on: true, rs: 20270615, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.glovework') === '0') GW.on = false; } catch (e) { }
function gwRnd() { GW.rs = (Math.imul(GW.rs, 1664525) + 1013904223) >>> 0; return GW.rs / 4294967296; }
function gwErr(e) { if (!GW._e) { GW._e = 1; console.error('[gw]', e); } }
const gwOK = () => { try { return GW.on && typeof cosmeticOK === 'function' && cosmeticOK(); } catch (e) { return false; } };
const gwSS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const gwC = (v, a, b) => v < a ? a : v > b ? b : v;
const gwL = (a, b, t) => a + (b - a) * t;
function gwSay(flag, html) { try { if (typeof PL !== 'undefined' && PL && !PL[flag]) { PL[flag] = 1; say(html); } } catch (e) { } }

/* ---------------- 動作 ---------------- */
if (typeof NT_ACT !== 'undefined') {
  Object.assign(NT_ACT, {
    jumpthrow: { dur: .56, face: 'effort', pose(r, a, u) {      // 起跳 → 空中揮臂出手 → 收腿落地緩衝
      const cock = gwSS(u / .26), rel = gwSS((u - .26) / .2), fol = gwSS((u - .46) / .3), air = Math.sin(Math.PI * gwC((u - .1) / .5, 0, 1)), rec = 1 - gwSS((u - .8) / .2), land = gwSS((u - .6) / .1) * (1 - gwSS((u - .78) / .2));
      const arm = u < .26 ? gwL(-.2, 1.6, cock) : u < .46 ? gwL(1.6, -1.9, rel) : gwL(-1.9, -.3, fol);
      return { bx: (.1 + .35 * rel * (1 - fol * .5)) * rec + .22 * land, by: (.85 * (1 - rel) - .5 * rel * (1 - fol)) * rec, y: .42 * air - .18 * land, hx: -.05 * rec, hy: -.25 * (1 - rel) * rec,
        alx: (-.9 * (1 - rel) + .1) * rec, ale: .5 * (1 - rel), alz: .7 * (1 - rel) * rec, arx: arm * rec, arz: -(1.4 * (1 - rel) + .5 * rel) * rec, are: (1.0 * (1 - rel) + .2 * rel) * rec,
        llx: -.6 * air * rec, lke: 1.1 * air + .5 * land, lrx: (.5 * air + .4 * fol) * rec, rke: (1.0 * air + .5 * fol) * rec + .5 * land };
    } },
    bhscoop: { dur: .34, face: 'focus', pose(r, a, u) {      // 徒手撈球：衝刺中壓低、右手貼地掃起、手套手往後撐住平衡、起身時球已在手上
      const k = Math.sin(Math.min(1, u * 1.1) * Math.PI), up = gwSS((u - .55) / .35);
      return { bx: (.95 * k + .1) * (1 - .0 * up), y: -.3 * k, lke: .9 * k, rke: .7 * k, llx: -.85 * k, lrx: .5 * k, hx: -.25 * k,
        arx: .2 - 1.35 * gwSS(u / .55) + .9 * up, are: .15 + .3 * k, arz: -.12 * k, alx: .5 * k, ale: .2 * k, alz: .65 * k };
    } }
  });
  if (typeof FX_ANIM !== 'undefined') { FX_ANIM.jumpthrow = 'effort'; FX_ANIM.bhscoop = 'focus'; }
}

/* ---------------- 包住 FMV 的動作挑選 ---------------- */
function gwBallSpeed() {      // 球最近 0.12 秒以上的平均水平速度（用 13zzt 記錄的球軌跡）
  try {
    const h = FP.bh; if (!h || h.length < 2) return 99; const last = h[h.length - 1];
    for (let i = h.length - 2; i >= 0; i--) if (last.t - h[i].t >= .1) return Math.hypot(last.x - h[i].x, last.z - h[i].z) / (last.t - h[i].t);
  } catch (e) { }
  return 99;
}
if (typeof FMV === 'object' && FMV) {
  if (typeof FMV.throwAnim === 'function') {
    const _ta = FMV.throwAnim;
    FMV.throwAnim = function (f, tx, tz, ctx) {
      const a = _ta.apply(this, arguments);
      try {
        if (GW.on && gwOK() && a && a.name === 'throw' && (f.pos === 'SS' || f.pos === '3B' || f.pos === '2B') && !(ctx && (ctx.dp || ctx.feed))) {
          const d = Math.hypot(f.x - tx, f.z - tz), p = f.pos === '2B' ? .22 : .45;
          if (d > 27 && (f.v || 0) > .5 + gwRnd() * 2 && gwRnd() < p) {
            GW.n.jump = (GW.n.jump || 0) + 1; gwSay('_gwJ', `<em>${POS_FULL[f.pos]}${f.pl.name}深處接到球，來不及站穩，直接跳起來在空中傳向一壘！</em>`);
            return { name: 'jumpthrow', t: 0, dur: .56, opt: { hand: 1 } };
          }
        }
      } catch (e) { gwErr(e); }
      return a;
    };
  }
  if (typeof FMV.fieldAnim === 'function') {
    const _fa = FMV.fieldAnim;
    FMV.fieldAnim = function (f, plan, ground) {
      const a = _fa.apply(this, arguments);
      try {
        if (!a && GW.on && gwOK() && ground && plan && !plan.dive && f && f.rig && f.pos !== 'C' && !(f.pos === 'LF' || f.pos === 'CF' || f.pos === 'RF') && gwBallSpeed() < 5.2 && gwRnd() < .65) {
          GW.n.bare = (GW.n.bare || 0) + 1; gwSay('_gwB', `<em>${POS_FULL[f.pos]}${f.pl.name}對慢速滾地球直接徒手撈起，一氣呵成！</em>`);
          return { name: 'bhscoop', t: 0, dur: .34, opt: { hold: false } };
        }
      } catch (e) { gwErr(e); }
      return a;
    };
  }
}

/* ---------------- C. 捕手擋球（接球姿勢解算完之後，再疊上去的調整） ---------------- */
function gwBlockTick(r, dt) {
  const C = E.F && E.F.C; if (!C || C.rig !== r || !gwOK()) return;
  const a = r.anim; if (!a || (a.name !== 'cset' && a.name !== 'catch') || !a.opt || !a.opt.cg) return;
  const cg = a.opt.cg, w = gwC((.36 - cg.y) / .2, 0, 1) * gwSS(a.t / .12); if (w <= .02) return;
  r.legL.rotation.z -= .42 * w; r.legR.rotation.z += .42 * w; r.head.rotation.x += .38 * w; r.body.rotation.x += .2 * w;
  if (!a._gwb && w > .35) {
    a._gwb = 1; GW.n.block = (GW.n.block || 0) + 1;
    try { dirtPuff(cg.x, cg.z, .6); } catch (e) { }
    if (gwRnd() < .5) gwSay('_gwK', `<em>球打在本壘板前的土裡——${POS_FULL.C}${C.pl.name}整個人撲下去，把球擋在身前！</em>`);
  }
}
{
  const _rs = rigStep;
  rigStep = function (r, dt) { const res = _rs.apply(this, arguments); try { gwBlockTick(r, dt); } catch (e) { gwErr(e); } return res; };
}
;

/* >>>>>>>>>> FILE: 13zzx-ui-polish.js >>>>>>>>>> */
/* ===== 13zzx-ui-polish.js ｜ v1.6.65：賽前編排畫面加強（守備陣型圖、守位著色、隊色強調） =====
   包住 renderLineup（編排畫面每次改動都會整個重畫），重畫完再做三件事：
   ① 把隊色（TEAMS[x].c1／c2）設成 --tc／--tc2 給 24-polish-v2.css 用；
   ② 每列打序加上 data-pos（守位）與 data-slot（棒次），讓 CSS 依守位（捕／內野／外野／DH）上色、第 4 棒金色；
   ③ 在「打擊順序・守備位置」前面插入一張守備陣型圖：9 個守位上各放一個名牌（守位代碼＋姓名＋棒次圓章），投手位顯示先發投手；
      改守位／換人後會跟著重畫，所以陣型圖永遠和下面的列表一致。只有「可編排的那隊」才畫（電腦隊顯示的是名單，不畫）。
   純顯示：不改任何編排資料與規則。出錯就略過（不影響原本畫面）。 */
'use strict';
const UP = { on: true, _e: 0 };
try { if (localStorage.getItem('cpbl2027.uipolish') === '0') UP.on = false; } catch (e) { }
const UP_XY = { C: [160, 226], P: [160, 152], '1B': [240, 152], '2B': [196, 100], SS: [124, 100], '3B': [80, 152], LF: [52, 62], CF: [160, 30], RF: [268, 62] };
function upEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function upFieldSvg(ed, pool, spName, col) {
  const byPos = {}, slot = {}; ed.order.forEach((n, i) => { const q = ed.pos[n]; if (q) { byPos[q] = n; slot[q] = i + 1; } });
  const chip = (code, x, y, name, sl, isSP) => {
    const miss = !name, nm = miss ? '— 空缺 —' : (name.length > 5 ? name.slice(0, 5) : name);
    return `<g class="chip" transform="translate(${x} ${y})"><rect x="-30" y="-17" width="60" height="34" rx="10" fill="rgba(7,20,32,.88)" stroke="${miss ? '#ff6b6b' : (isSP ? '#ffe14a' : col)}" stroke-width="${isSP ? 2 : 1.5}"${miss ? ' stroke-dasharray="4 3"' : ''}/><text y="-4" text-anchor="middle" font-size="9" font-weight="900" fill="${isSP ? '#ffe14a' : '#8fd8ff'}" letter-spacing="1">${code}</text><text y="10" text-anchor="middle" font-size="12" font-weight="900" fill="${miss ? '#ff9a9a' : '#fff'}">${upEsc(nm)}</text>${sl ? `<circle cx="27" cy="-15" r="9" fill="${col}" stroke="#fff" stroke-opacity=".7"/><text x="27" y="-11.5" text-anchor="middle" font-size="10.5" font-weight="900" fill="#10202e">${sl}</text>` : ''}</g>`;
  };
  let s = `<svg viewBox="0 0 320 262" role="img" aria-label="守備陣型"><defs><radialGradient id="upg" cx="50%" cy="88%" r="85%"><stop offset="0" stop-color="#2f8f4a"/><stop offset="1" stop-color="#14502b"/></radialGradient></defs>
  <path d="M160 226 L14 82 A206 206 0 0 1 306 82 Z" fill="url(#upg)" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
  <path d="M160 226 L240 150 L160 72 L80 150 Z" fill="#b5703c" fill-opacity=".85" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>
  <path d="M160 214 L228 150 L160 86 L92 150 Z" fill="#2f8f4a" fill-opacity=".9"/>
  <circle cx="160" cy="152" r="12" fill="#c98a52"/>
  <g fill="#fff"><rect x="236" y="146" width="9" height="9" transform="rotate(45 240.5 150.5)"/><rect x="155.5" y="67.5" width="9" height="9" transform="rotate(45 160 72)"/><rect x="75.5" y="146" width="9" height="9" transform="rotate(45 80 150.5)"/><path d="M160 232 l-7 -7 v-6 h14 v6 z"/></g>`;
  for (const code of ['LF', 'CF', 'RF', 'SS', '2B', '3B', '1B']) s += chip(code, UP_XY[code][0], UP_XY[code][1], byPos[code], slot[code], false);
  s += chip('P', UP_XY.P[0], UP_XY.P[1] + 24, spName, 0, true);
  s += chip('C', UP_XY.C[0], UP_XY.C[1] + 20, byPos.C, slot.C, false);
  if (byPos.DH || ed.order.some(n => ed.pos[n] === 'DH')) s += chip('DH', 40, 238, byPos.DH, slot.DH, false);
  return s + '</svg>';
}
function upPolish() {
  const el = document.getElementById('lineup'); if (!el) return; const card = el.querySelector('.lu-card'); if (!card) return;
  const X = window.LUX, ti = ED_TAB.v, ed = X ? X.ed : ED[ti], def = X ? TEAMS[X.team] : TEAMS[ti ? CFG.home : CFG.away]; if (!def) return;
  const c1 = def.c1 || '#f2c200'; card.style.setProperty('--tc', c1); card.style.setProperty('--tc2', def.c2 && def.c2 !== c1 ? def.c2 : '#fff3b0');
  el.querySelectorAll('.lr:not(.bn)').forEach((row, i) => { const ls = row.querySelector('select.ls'); if (ls) row.setAttribute('data-pos', ls.value); row.setAttribute('data-slot', i + 1); });
  if (!ed || !ed.order || !ed.pos || !el.querySelector('.lu-quick')) return;
  const secs = [...el.querySelectorAll('.lu-sec')], tgt = secs.find(e => /打擊順序/.test(e.textContent)); if (!tgt) return;
  const D = CPBL[def.id] || {}, sp = (D.sp || [])[ed.spIdx || 0] || (D.sp || [])[0] || {};
  const box = document.createElement('div'); box.className = 'lu-field'; box.innerHTML = upFieldSvg(ed, null, sp.n || '', c1) + '<div class="cap">守 備 陣 型</div>';
  tgt.parentNode.insertBefore(box, tgt);
}
if (typeof renderLineup === 'function') {
  const _rl = renderLineup;
  renderLineup = function () { const r = _rl.apply(this, arguments); try { if (UP.on) upPolish(); } catch (e) { if (!UP._e) { UP._e = 1; console.error('[up]', e); } } return r; };
}
;

/* >>>>>>>>>> FILE: 13zzy-field-life.js >>>>>>>>>> */
/* ===== 13zzy-field-life.js ｜ v1.6.66：壘指導員、主審小動作 =====
   純外觀層：不碰判定；亂數用自己的 LCG；快轉／區網對戰略過。
   A. 壘指導員（攻擊方的一壘／三壘教練，站在教練區）：每個半局依攻擊隊球衣重建。
      ・投球前：三壘教練打暗號（碰帽簷 → 摸腰帶 → 拍胸口，三個動作一組）；一壘教練偶爾拍手鼓勵、碰帽簷；
      ・投球一出手：雙手扶膝、盯著本壘（和野手一樣的備戰姿勢）；
      ・球打進場內：一壘教練在打者跑向一壘時拍手加油；跑者衝向本壘時三壘教練用力揮手臂（風車）催他快跑。
   B. 主審小動作（只在球與球之間，且投球一開始立刻中斷）：換新打者後彎腰用小刷子掃本壘板（揚起一小團灰）、偶爾掀面罩擦汗、偶爾低頭按計數器。
   關閉：`FL.on=false`；localStorage cpbl2027.fieldlife=0。 */
'use strict';
const FL = { on: true, rs: 20270616, coaches: [], key: -1, pseq: 0, lastPh: '', lastBat: null, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.fieldlife') === '0') FL.on = false; } catch (e) { }
function flRnd() { FL.rs = (Math.imul(FL.rs, 1664525) + 1013904223) >>> 0; return FL.rs / 4294967296; }
function flErr(e) { if (!FL._e) { FL._e = 1; console.error('[fl]', e); } }
const flOK = () => { try { return FL.on && typeof cosmeticOK === 'function' && cosmeticOK() && !window.__ff; } catch (e) { return false; } };
const flSS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

/* ---------------- 動作 ---------------- */
if (typeof NT_ACT !== 'undefined') {
  Object.assign(NT_ACT, {
    cc_sign3: { dur: 2.4, face: 'focus', pose(r, a, u) {      // 暗號：碰帽簷 → 摸腰帶 → 拍胸口
      const k = flSS(u / .1) * (1 - flSS((u - .92) / .08)), s1 = u < .33 ? 1 : 0, s2 = u >= .33 && u < .66 ? 1 : 0, s3 = u >= .66 ? 1 : 0, w = Math.sin(a.t * 14) * .05;
      return { arx: (s1 * -1.9 + s2 * -.45 + s3 * -1.0 + w) * k, are: (s1 * 1.5 + s2 * 1.3 + s3 * 1.75) * k, arz: (s1 * -.3 + s2 * -.1 + s3 * .35) * k, alx: -.3 * k, ale: .6 * k, bx: .06 * k, hx: .05 * k };
    } },
    cc_clap: { dur: 1.5, face: 'joyshout', pose(r, a, u) {      // 拍手鼓勵
      const k = flSS(u / .12) * (1 - flSS((u - .88) / .12)), c = (Math.sin(a.t * 24) + 1) / 2;
      return { alx: -1.25 * k, arx: -1.25 * k, ale: 1.15 * k, are: 1.15 * k, alz: (-.15 - .25 * c) * k, arz: (.15 + .25 * c) * k, bx: .05 * k, hx: -.05 * k };
    } },
    cc_windmill: { dur: 1.1, face: 'joyshout', pose(r, a, u) {      // 風車揮手臂：催跑者衝向本壘
      const k = flSS(u / .1) * (1 - flSS((u - .9) / .1));
      return { arx: -a.t * 11 * k, arz: -.35 * k, are: .15 * k, alx: -1.2 * k, ale: .2 * k, alz: .4 * k, bx: .12 * k, hx: -.1 * k, hy: -.3 * k };
    } },
    um_brush: { dur: 1.9, face: 'focus', pose(r, a, u) {      // 彎腰用刷子掃本壘板
      const k = flSS(u / .2) * (1 - flSS((u - .82) / .18)), sw = Math.sin(a.t * 12) * .35;
      if (!a._d && u > .35) { a._d = 1; try { dirtPuff(0, 0, .35); } catch (e) { } }
      return { bx: .95 * k, hx: .35 * k, y: -.12 * k, lke: .25 * k, rke: .25 * k, arx: (-.55 + sw) * k, are: .25 * k, arz: -.2 * k, alx: .1 * k };
    } },
    um_mask: { dur: 1.7, face: 'sigh', pose(r, a, u) {      // 掀面罩擦汗
      const k = flSS(u / .15) * (1 - flSS((u - .85) / .15)), w = Math.sin(a.t * 9) * .1 * k;
      return { arx: -2.0 * k + w, are: 1.7 * k, arz: -.35 * k, hx: -.1 * k, alx: .08 * k };
    } },
    um_count: { dur: 1.3, face: 'focus', pose(r, a, u) {      // 低頭按計數器
      const k = flSS(u / .15) * (1 - flSS((u - .85) / .15)), t = Math.max(0, Math.sin(a.t * 10)) * .1 * k;
      return { arx: -.95 * k - t, are: 1.9 * k, arz: .1 * k, alx: -.7 * k, ale: 1.3 * k, hx: .32 * k, bx: .05 * k };
    } }
  });
  if (typeof FX_ANIM !== 'undefined') for (const k of ['cc_sign3', 'cc_clap', 'cc_windmill', 'um_brush', 'um_mask', 'um_count']) FX_ANIM[k] = NT_ACT[k].face;
}

/* ---------------- A. 壘指導員 ---------------- */
function flClear() { for (const c of FL.coaches) { try { scene.remove(c.rig.root); if (typeof disposeRig === 'function') disposeRig(c.rig); } catch (e) { } } FL.coaches.length = 0; }
function flBuild() {
  flClear(); FL.key = (G.inning || 1) * 2 + (G.half || 0);
  const team = G.teams && G.teams[G.half]; if (!team || typeof makeChibi !== 'function') return;
  const st = teamStyle(G.half), H = Math.abs(BASES[1].x);
  for (const [sx, base] of [[1, 1], [-1, 3]]) {
    const rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, pl: coachPl(team) });
    const x = sx * (H + 3.6), z = -H + 3.4; rig.root.position.set(x, 0, z); scene.add(rig.root); try { faceRig(rig, 0, -3); } catch (e) { }
    FL.coaches.push({ rig, base, sx, x, z, next: 1.5 + flRnd() * 3, ready: false });
  }
}
function flAct(c, name, dur) { const r = c.rig; if (!r.anim || r.anim.name === 'handsknee') { r.anim = { name, t: 0, dur, opt: {} }; FL.n[name] = (FL.n[name] || 0) + 1; return true; } return false; }
function flCoachTick(dt) {
  const key = (G.inning || 1) * 2 + (G.half || 0); if (!FL.coaches.length || FL.key !== key) { if (G.mode === 'play' && E.F && E.F.P) flBuild(); }
  const ph = G.phase, runners = E.runners || [], home = runners.some(r => r && r.state === 'run' && r.to >= 4), toFirst = runners.some(r => r && r.state === 'run' && r.to === 1);
  for (const c of FL.coaches) {
    const r = c.rig; try { rigStep(r, dt); } catch (e) { flErr(e); }
    const a = r.anim, ready = ph === 'windup' || ph === 'flight';
    if (ready) { if (!a || a.name !== 'handsknee') r.anim = { name: 'handsknee', t: 0, dur: 1e9, opt: { hold: true } }; c.ready = true; continue; }
    if (c.ready) { c.ready = false; if (a && a.name === 'handsknee') r.anim = null; c.next = .8 + flRnd() * 2.5; }
    if (ph === 'inplay') {
      if (c.base === 3 && home) { if (!r.anim) flAct(c, 'cc_windmill', 1.1); }
      else if (c.base === 1 && toFirst) { if (!r.anim) flAct(c, 'cc_clap', 1.5); }
      continue;
    }
    if (ph === 'pre' && !r.anim) { c.next -= dt; if (c.next <= 0) { c.next = 3 + flRnd() * 5; if (c.base === 3) flAct(c, 'cc_sign3', 2.4); else flAct(c, flRnd() < .5 ? 'cc_clap' : 'cc_sign3', flRnd() < .5 ? 1.5 : 2.4); } }
  }
}

/* ---------------- B. 主審小動作 ---------------- */
function flUmpTick(dt) {
  const u = E.ump; if (!u || !u.root) return; const ph = G.phase;
  if (u.anim && /^um_/.test(u.anim.name) && ph !== 'pre' && ph !== 'change') u.anim = null;      // 球一出手就中斷
  if (ph === 'pre' && FL.lastPh !== 'pre') {
    FL.pseq++; const newBat = FL.lastBat !== E.bat; FL.lastBat = E.bat;
    if (!u.anim && !PT && flOK()) {
      const x = flRnd();
      if (newBat ? x < .55 : x < .1) { u.anim = { name: 'um_brush', t: 0, dur: 1.9, opt: {} }; FL.n.um_brush = (FL.n.um_brush || 0) + 1; }
      else if (!newBat && x < .17) { u.anim = { name: 'um_mask', t: 0, dur: 1.7, opt: {} }; FL.n.um_mask = (FL.n.um_mask || 0) + 1; }
      else if (!newBat && x < .24) { u.anim = { name: 'um_count', t: 0, dur: 1.3, opt: {} }; FL.n.um_count = (FL.n.um_count || 0) + 1; }
    }
  }
  FL.lastPh = ph;
}
{
  const _ur = updateRunners;
  updateRunners = function (dt) {
    const res = _ur.apply(this, arguments);
    try { if (flOK() && G.mode === 'play') { flCoachTick(dt); flUmpTick(dt); } else if (FL.coaches.length) flClear(); } catch (e) { flErr(e); }
    return res;
  };
}
;

/* >>>>>>>>>> FILE: 13zzz-reactions.js >>>>>>>>>> */
/* ===== 13zzz-reactions.js ｜ v1.6.68：球員反應 =====
   純外觀層：不改判定；亂數用自己的 LCG；快轉／區網對戰略過。包住既有的 pitchReact／launchBall／flowOnCatch／finishAB／hrCelebrate／onFielded。
   A. 打者對投球結果的反應（沿用 13zzs 的打者動作框架，球一投就中斷）：
      ・揮空（沒三振）：低頭搖頭、棒子垂在手上（miss）；
      ・好球不揮（沒三振）：回頭看主審、雙手一攤（stare）；
      ・界外球：被震麻了，甩手（sting）。
   B. 主審：界外球落地後雙手高舉打出界外手勢（um_foul）。
   C. 野手：精彩接殺（撲接／跳接／貼牆）且場上沒有跑者在跑 → 握拳慶祝；全壘打後野手叉腰／低頭看球飛出場外。
   D. 投手：野手接殺／處理出局後（不是三振），投手轉向那位野手比手勢致意。
   關閉：`RX.on=false`；localStorage cpbl2027.react=0。 */
'use strict';
const RX = { on: true, rs: 20270617, lastF: null, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.react') === '0') RX.on = false; } catch (e) { }
function rxRnd() { RX.rs = (Math.imul(RX.rs, 1664525) + 1013904223) >>> 0; return RX.rs / 4294967296; }
function rxErr(e) { if (!RX._e) { RX._e = 1; console.error('[rx]', e); } }
const rxOK = () => { try { return RX.on && typeof cosmeticOK === 'function' && cosmeticOK() && !window.__ff; } catch (e) { return false; } };
const rxSS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
function rxCount(k) { RX.n[k] = (RX.n[k] || 0) + 1; }

/* ---------------- 打者反應（擴充 13zzs 的 ER_STEPS） ---------------- */
if (typeof ER_STEPS !== 'undefined') {
  Object.assign(ER_STEPS, {
    miss: { dur: 1.1, face: 'sigh', fn(r, P, k, ts) {      // 揮空：低頭、左右搖頭，棒子垂在手上
      const s = Math.sin(ts * 9);
      erL(P, 'hx', .3, k); erL(P, 'hy', s * .5, k); erL(P, 'bx', .1, k); erL(P, 'arx', -.3, k); erL(P, 'are', .5, k); erL(P, 'arz', -.1, k); erL(P, 'alx', -.2, k); erL(P, 'ale', .3, k);
      erAttach(r, true, _ed.set(0, -.75, .55), .12, _eT); return _eT;
    } },
    sting: { dur: 1.3, face: 'pain', fn(r, P, k, ts) {      // 界外球震到手：左手拿棒、右手用力甩
      const w = Math.sin(ts * 17) * .5;
      erL(P, 'arx', -.65 + w, k); erL(P, 'are', .55, k); erL(P, 'arz', -.12, k); erL(P, 'alx', -.15, k); erL(P, 'ale', .25, k); erL(P, 'hx', .28, k); erL(P, 'bx', .12, k);
      erAttach(r, false, _ed.set(0, -.7, .6), .12, _eT); return _eT;
    } },
    stare: { dur: 1.2, face: 'focus', fn(r, P, k, ts) {      // 好球不揮：回頭看主審、雙手一攤
      erL(P, 'hy', -1.0, k); erL(P, 'hx', -.05, k); erL(P, 'bx', .04, k); erL(P, 'alx', -.45, k); erL(P, 'ale', .9, k); erL(P, 'alz', -.35, k); erL(P, 'arx', -.45, k); erL(P, 'are', .9, k); erL(P, 'arz', .1 + .25 * k, k);
      erAttach(r, true, _ed.set(0, -.8, .4), .12, _eT); return _eT;
    } }
  });
  if (typeof FX_ANIM !== 'undefined') FX_ANIM.bt_routine = 'focus';
}
function rxBatter(name, delay) {      // 稍等揮棒收尾動作結束再播（球出手了／玩家揮棒會自動中斷）
  const b = E.bat; if (!b || !b.rig || !ER_STEPS[name]) return; const pk = b, go = () => {
    try {
      if (E.bat !== pk || !rxOK() || pk.rig._er || pk._erPend) return; const a = pk.rig.anim;
      if (a && a.name !== 'stance') { if ((a.name === 'swing' || a.name === 'recover') && a.t < a.dur + .6) { after(.15, go); } return; }
      if (G.phase !== 'result' && G.phase !== 'pre' && !(name === 'sting' && G.phase === 'inplay' && PL && PL.foul)) return; erStartRoutine(pk.rig, [name], { entry: true, react: true }); rxCount(name);
    } catch (e) { rxErr(e); }
  };
  after(delay || .3, go);
}

/* ---------------- 主審：界外手勢 ---------------- */
if (typeof NT_ACT !== 'undefined') {
  NT_ACT.um_foul = { dur: 1.3, face: 'idle', pose(r, a, u) {
    const k = rxSS(u / .12) * (1 - rxSS((u - .8) / .2)), w = Math.sin(a.t * 10) * .06 * k;
    return { alx: -3.0 * k + w, arx: -3.0 * k - w, ale: .1 * k, are: .1 * k, alz: .95 * k, arz: -.95 * k, bx: -.05 * k };
  } };
  if (typeof FX_ANIM !== 'undefined') FX_ANIM.um_foul = 'idle';
}

/* ---------------- 包住既有函式 ---------------- */
{
  if (typeof pitchReact === 'function') {
    const _pr = pitchReact;
    pitchReact = function (kind, end) {
      const res = _pr.apply(this, arguments);
      try {
        if (rxOK() && end !== 'K' && end !== 'BB') {
          if (kind === 'swing' && rxRnd() < .5) rxBatter('miss', .45);
          else if (kind === 'strikeLook' && rxRnd() < .35) rxBatter('stare', .3);
        }
      } catch (e) { rxErr(e); }
      return res;
    };
  }
  if (typeof launchBall === 'function') {
    const _lb = launchBall;
    launchBall = function (res, pt) {
      const r = _lb.apply(this, arguments);
      try {
        const pl = (typeof PL !== 'undefined') ? PL : null;
        if (rxOK() && pl && pl.foul && !pl.hr) {
          if (rxRnd() < .35) rxBatter('sting', .6);
          after(1.1, () => { try { const U = E.ump; if (rxOK() && PL === pl && !pl.caught && U && !U.anim) { U.anim = { name: 'um_foul', t: 0, dur: 1.3, opt: {} }; rxCount('um_foul'); } } catch (e) { rxErr(e); } });
        }
      } catch (e) { rxErr(e); }
      return r;
    };
  }
  if (typeof onFielded === 'function') { const _of = onFielded; onFielded = function (f) { try { RX.lastF = f; } catch (e) { } return _of.apply(this, arguments); }; }
  if (typeof flowOnCatch === 'function') {
    const _fc = flowOnCatch;
    flowOnCatch = function (f, pl) {
      const r = _fc.apply(this, arguments);
      try {
        if (rxOK() && f && f.rig && pl && (pl.great || (pl.plan && (pl.plan.dive || pl.plan.wall))) && rxRnd() < .65) {
          after(.8, () => { try { if (rxOK() && !(E.runners || []).some(q => q && q.state === 'run') && f.rig.anim == null || (f.rig.anim && f.rig.anim.t >= f.rig.anim.dur)) { if (emote(f.rig, 'fistpump', 1.1, { hand: 1 }, true)) { faceEmote(f.rig, 'joyshout', 1.0); rxCount('gloveup'); } } } catch (e) { rxErr(e); } });
        }
      } catch (e) { rxErr(e); }
      return r;
    };
  }
  if (typeof hrCelebrate === 'function') {
    const _hc = hrCelebrate;
    hrCelebrate = function () {
      const r = _hc.apply(this, arguments);
      try {
        if (rxOK()) after(1.0, () => { try { for (const k in E.F) { const f = E.F[k]; if (!f || !f.rig || k === 'P' || k === 'C' || rxRnd() > .55) continue; if (emote(f.rig, rxRnd() < .35 ? 'headdown' : 'hips', 1.6, {}, true)) rxCount('hr_watch'); } } catch (e) { rxErr(e); } });
      } catch (e) { rxErr(e); }
      return r;
    };
  }
  if (typeof finishAB === 'function') {
    const _fa = finishAB;
    finishAB = function (kind) {
      const f = RX.lastF, outed = !!G.outFlag; const r = _fa.apply(this, arguments);
      try {
        if (rxOK() && f && f.pos !== 'P' && f.pos !== 'C' && f.rig && E.F.P && outed && kind !== 'K' && rxRnd() < .35) {
          after(.7, () => { try { const P = E.F.P; if (rxOK() && P && P.rig && emote(P.rig, 'point', 1.1, { hand: 1 }, true)) { faceRig(P.rig, f.x, f.z); rxCount('thanks'); } } catch (e) { rxErr(e); } });
        }
      } catch (e) { rxErr(e); }
      RX.lastF = null; return r;
    };
  }
}
;

/* >>>>>>>>>> FILE: 13zzzz-face-detail.js >>>>>>>>>> */
/* ===== 13zzzz-face-detail.js ｜ v1.6.69：臉部細節——補齊表情、情境性臉部變化、五官特徵 =====
   接在 13t 的表情系統上（FACE.table／f.base／FACE.emote），純外觀：不動判定；亂數用自己的 LCG；快轉／區網對戰略過。
   A. 補表情：前幾輪動作用到卻一直不存在的 determined／chew／ouch（以前都退回平常臉），另加 yawn（打哈欠）、pant（喘氣）、awe（驚嘆）、relief（鬆一口氣）、grit（咬牙使勁）、
      lipbite（緊張咬唇）、disgust（嫌棄）、skylook（瞇眼看天）、wince（縮臉）、embarrassed（害羞）、bored（無聊）。
   B. 情境性臉部變化（每位球員每幀依狀況微調「平常的臉」f.base）：
      ・天氣熱／投手球數多、疲勞高 → 流汗、臉紅、眼皮變重；
      ・衝刺一段時間 → 臉越來越紅、流汗；停下來會喘氣（pant）；
      ・白天看高飛球的野手 → 瞇眼（skylook）；
      ・愛嚼口香糖的球員 → 偶爾嘴巴嚼動（chew）。
   C. 五官特徵（依姓名固定，不會每場變）：雀斑、鬍渣、眼袋。貼在頭上；捕手／主審的透明視窗機制會一併處理（z>.1 的頭部零件會被隱藏）。
   D. 事件表情：全壘打後野手驚嘆（awe）、投手難過；界外擦棒時捕手縮臉（wince）。
   關閉：`FD.on=false`；localStorage cpbl2027.facedetail=0（只關 B～D，A 的表情表永遠補上）。 */
'use strict';
const FD = { on: true, feat: true, rs: 20270618, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.facedetail') === '0') FD.on = false; } catch (e) { }
function fdRnd() { FD.rs = (Math.imul(FD.rs, 1664525) + 1013904223) >>> 0; return FD.rs / 4294967296; }
function fdErr(e) { if (!FD._e) { FD._e = 1; console.error('[fd]', e); } }
const fdOK = () => { try { return FD.on && typeof cosmeticOK === 'function' && cosmeticOK() && !window.__ff; } catch (e) { return false; } };
const fdC = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------------- A. 補表情 ---------------- */
if (typeof FACE !== 'undefined' && FACE.table) {
  const add = {
    determined: { lu: .2, ll: .1, bY: -.4, bA: .55, mC: .05, mW: 1.05, pu: -.15, br: .4 },
    chew: { lu: .1, mC: .08, mW: .95, mO: .1, talk: .08, br: .7, spd: 10 },
    ouch: Object.assign({}, FACE.table.pain),
    yawn: { lu: .9, ll: .5, bY: .3, bA: -.2, mC: -.1, mW: .95, mO: 1, mR: .7, mT: .2, spd: 6 },
    pant: { lu: .25, ll: .15, bY: -.1, mC: -.05, mW: 1.1, mO: .6, mT: .3, mG: .25, talk: .12, sw: .5, bl: .55, spd: 8 },
    awe: { ew: .55, bY: .6, bA: -.2, mO: .5, mR: .8, mW: .6, mC: 0, pu: .3, gz: 'up', spd: 10 },
    relief: { lu: .65, ll: .2, bY: .15, bA: -.45, mC: .25, mO: .3, mR: .8, mW: .8, bl: .2, gz: 'down', spd: 7 },
    grit: { lu: .5, ll: .35, bY: -.5, bA: .75, mC: -.2, mW: 1.3, mO: .12, mT: 1, sw: .3, bl: .4, spd: 14 },
    lipbite: { lu: .1, bY: .3, bA: -.5, mC: -.12, mW: .55, mS: .4, sw: .15, gz: 'down', br: 1.4 },
    disgust: { lu: .3, ll: .3, bY: -.3, bA: .4, mC: -.6, mW: .95, mO: .15, mS: .75, gz: 'fwd' },
    skylook: { lu: .32, ll: .3, bY: -.3, bA: .35, mC: -.1, mW: 1.05, mO: .15, mT: .5, gz: 'up', br: .5 },
    wince: { lu: .8, ll: .4, bY: .1, bA: -.4, mC: -.35, mW: .95, mO: .25, mT: .6, spd: 20 },
    embarrassed: { lu: .2, bY: .2, bA: -.5, mC: .25, mW: .8, mS: .5, bl: 1, sw: .3, gz: 'down' },
    bored: { lu: .55, bY: -.15, bA: -.2, mC: -.1, mW: .9, gz: 'fwd', br: .8 }
  };
  for (const k in add) if (!FACE.table[k]) FACE.table[k] = add[k];
  if (typeof FX_ANIM !== 'undefined') { FX_ANIM.pt_bubble = 'chew'; }
}

/* ---------------- B. 情境性臉部變化 ---------------- */
function fdPlOf(r) {
  if (r._fdPl && r._fdT > 0) return r._fdPl;
  let pl = null; try { for (const k in E.F) if (E.F[k] && E.F[k].rig === r) { pl = E.F[k].pl; break; } if (!pl && E.bat && E.bat.rig === r) pl = E.bat.pl; if (!pl) for (const q of (E.runners || [])) if (q && q.rig === r) { pl = q.pl; break; } } catch (e) { }
  r._fdPl = pl; r._fdT = 1.5; return pl;
}
function fdMood(r, f, dt) {
  if (!f.b0) f.b0 = Object.assign({}, f.base);
  r._fdT = (r._fdT || 0) - dt; const pl = fdPlOf(r), hot = (typeof hotK === 'function') ? fdC(hotK(), 0, 1) : 0, dome = !!(G.wx && G.wx.dome);
  let sw = dome ? 0 : hot * .35, bl = hot * .12, lu = 0;
  if (pl && pl.kind !== 'bat' && pl.fatigue != null && E.F.P && E.F.P.rig === r) { const s = fdC(((pl.fatigue || 0) - 35) / 60, 0, 1), pc = fdC(((pl.pc || 0) - 70) / 60, 0, 1), m = Math.max(s, pc); sw += .6 * m; bl += .25 * m; lu += .18 * m; }
  if (r.run > .9 && !r.anim) r._fdRun = (r._fdRun || 0) + dt; else { if (r._fdRun > 2.4 && r.run < .05 && !r.anim && fdOK() && !f.em && fdRnd() < .75) { try { FACE.emote(r, 'pant', 2.2); FD.n.pant = (FD.n.pant || 0) + 1; } catch (e) { } r._fdRun = 0; } r._fdRun = Math.max(0, (r._fdRun || 0) - dt * .25); }
  const rr = fdC((r._fdRun || 0) / 6, 0, .5); sw += rr * .5; bl += rr;
  const k = 1 - Math.exp(-dt * 1.2); r._fdS = r._fdS || { sw: 0, bl: 0, lu: 0 };
  r._fdS.sw += (sw - r._fdS.sw) * k; r._fdS.bl += (bl - r._fdS.bl) * k; r._fdS.lu += (lu - r._fdS.lu) * k;
  f.base.sw = fdC((f.b0.sw || 0) + r._fdS.sw, 0, .9); f.base.bl = fdC((f.b0.bl || 0) + r._fdS.bl, 0, 1); f.base.lu = fdC((f.b0.lu || 0) + r._fdS.lu, 0, .6);
  /* 白天看高飛球 → 瞇眼；愛嚼口香糖 → 偶爾嚼 */
  if (fdOK() && !f.em) {
    if (r._lkW > .4 && r._lkT < -.4 && !G.night && !dome && (typeof rainK !== 'function' || rainK() < .3)) { FACE.emote(r, 'skylook', .4); FD.n.sky = (FD.n.sky || 0) + 1; }
    else if (!r.anim && r.run < .05) { r._fdChew = (r._fdChew == null ? 6 + fdRnd() * 14 : r._fdChew) - dt; if (r._fdChew <= 0) { r._fdChew = 14 + fdRnd() * 18; let g = false; try { g = !!(pl && huPers(r).gum); } catch (e) { } if (g) { FACE.emote(r, 'chew', 3); FD.n.chew = (FD.n.chew || 0) + 1; } } }
  }
}
if (typeof faceUpdate === 'function') {
  const _fu = faceUpdate;
  faceUpdate = function (r, dt) { try { const f = r && r.fx; if (FD.on && f && f.base && !window.__ff && f.root.visible) fdMood(r, f, Math.min(dt || .016, .1)); } catch (e) { fdErr(e); } return _fu.apply(this, arguments); };
}

/* ---------------- C. 五官特徵 ---------------- */
function fdHeadZ(R, x, y, off) { return Math.sqrt(Math.max(.01, R * R - x * x - y * y)) + off; }
function fdFeatures(rig, o) {
  const head = rig.head, f = rig.fx, vis = rig.vis || {}; if (!head || !f || rig._fdFeat || (vis.hx && vis.doll)) return; rig._fdFeat = 1;
  const nm = (o && o.pl && o.pl.name) || ('x' + rig.root.id), h = hashStr('feat:' + nm), pr = mkRng((h ^ 0x51ed270b) >>> 0), R = vis.beard === 2 ? .535 : .52;
  const freck = pr() < .26, stub = pr() < .24 && !vis.beard, bags = pr() < .3, vet = pr() < .3;
  const g = new THREE.Group(); g.name = 'fdFeat'; head.add(g);
  const mk = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.lookAt(x * 2, y * 2, z * 2); g.add(m); return m; };
  if (freck) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x8a5a3a, transparent: true, opacity: .6, depthWrite: false }); mat.polygonOffset = true; mat.polygonOffsetFactor = -3; mat.polygonOffsetUnits = -6;
    const geo = new THREE.CircleGeometry(.0125, 8);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = s * (.15 + pr() * .16), y = -.015 - pr() * .1; mk(geo, mat, x, y, fdHeadZ(R, x, y, .004)); }
  }
  if (stub) {      // 鬍渣：嘴巴到下巴一圈淡淡的深色
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a2018, transparent: true, opacity: .12, depthWrite: false }); mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4;
    const t0 = Math.acos(-.2 / R), t1 = Math.acos(-.46 / R), m = new THREE.Mesh(new THREE.SphereGeometry(R + .004, 28, 10, Math.PI / 2 - .8, 1.6, t0, t1 - t0), mat); g.add(m);
  }
  if (bags || vet) {      // 眼袋：眼睛下方一彎淡淡的暗影
    const mat = new THREE.MeshBasicMaterial({ color: 0x5a3a34, transparent: true, opacity: vet ? .34 : .24, depthWrite: false }); mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4;
    const geo = new THREE.SphereGeometry(1, 10, 6);
    for (const e of f.eyes) { const x = e.g.position.x, y = e.g.position.y - e.sy * 1.35, m = mk(geo, mat, x, y, fdHeadZ(R, x, y, .003)); m.scale.set(e.sx * 1.05, e.sy * .22, .01); }
  }
  FD.n.feat = (FD.n.feat || 0) + 1;
}
if (typeof makeChibi === 'function') {
  const _mc = makeChibi;
  makeChibi = function (o) { const rig = _mc.apply(this, arguments); try { if (FD.feat && rig && rig.fx) fdFeatures(rig, o); } catch (e) { fdErr(e); } return rig; };
}

/* ---------------- D. 事件表情 ---------------- */
if (typeof hrCelebrate === 'function') {
  const _hc = hrCelebrate;
  hrCelebrate = function () {
    const r = _hc.apply(this, arguments);
    try { if (fdOK()) after(.7, () => { try { for (const k in E.F) { const f = E.F[k]; if (!f || !f.rig) continue; FACE.emote(f.rig, k === 'P' ? 'sad' : (k === 'C' ? 'sigh' : 'awe'), k === 'P' ? 2.4 : 1.8); } FD.n.hr = (FD.n.hr || 0) + 1; } catch (e) { fdErr(e); } }); } catch (e) { fdErr(e); }
    return r;
  };
}
if (typeof launchBall === 'function') {
  const _lb = launchBall;
  launchBall = function (res, pt) {
    const r = _lb.apply(this, arguments);
    try { const pl = (typeof PL !== 'undefined') ? PL : null; if (fdOK() && pl && pl.foul && !pl.hr && E.F.C && fdRnd() < .3) { FACE.emote(E.F.C.rig, 'wince', .7); FD.n.wince = (FD.n.wince || 0) + 1; } } catch (e) { fdErr(e); }
    return r;
  };
}
FD.test = function (name, pos) { const f = E.F[pos || 'P']; return f ? FACE.emote(f.rig, name, 6, true) : false; };
;

/* >>>>>>>>>> FILE: 13zzzzz-broadcast-flow.js >>>>>>>>>> */
/* ===== 13zzzzz-broadcast-flow.js ｜ v1.6.70：播報節奏（佇列）＋攻守交換橫幅 =====
   A. 播報佇列：包住 say／colorSay（09 的底部「實況 LIVE」欄只有這兩個入口）。
      ・每則播報依字數保證「最短顯示時間」（約 1.3 秒＋每字 62 毫秒，限 1.7～4.4 秒；球評次要訊息 ×0.75）；
      ・時間還沒到就來的新播報先排隊，時間到依序接上；
      ・重要訊息（三振、全壘打、得分、出局、換投…）可以在目前那則是次要訊息、且已顯示 ≥ 1.1 秒時直接接替；
      ・排隊超過 3 則，丟掉最舊的次要訊息；次要訊息等太久（> 4 秒）就過期不播（避免播報和場上動作脫節）；
      ・快轉（window.__ff）、空字串（清除）一律直接處理，不排隊。
   B. 攻守交換橫幅：endHalf 之後在畫面中央顯示「X局上／下 結束」、雙方比分、接下來哪隊進攻／防守與先發投手，約 3.4 秒；
      下個半局（startHalf）延後到橫幅演完才開始（原本 2.2 秒後就換）。比賽結束（最後半局打完）不顯示。
   關閉：`BF.on=false`（播報佇列＋橫幅）；`BF.banner=false` 只關橫幅；localStorage cpbl2027.broadcast=0。 */
'use strict';
const BF = { on: true, banner: true, gap: 3.4, q: [], cur: null, until: 0, shownAt: 0, timer: null, t0: null, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.broadcast') === '0') BF.on = false; } catch (e) { }
function bfErr(e) { if (!BF._e) { BF._e = 1; console.error('[bf]', e); } }
const bfOK = () => { try { return BF.on && !window.__ff && G.mode === 'play'; } catch (e) { return false; } };
const bfNow = () => performance.now();

/* ---------------- A. 播報佇列 ---------------- */
const BF_HI = /全壘打|比賽結束|再見|三振|雙殺|換投|代打|攻守交換|得分|跑回|超前|逆轉|滿壘|完全比賽|無安打/;
const BF_MID = /安打|二壘打|三壘打|保送|出局|失誤|盜壘|觸身|犧牲|四壞|界外/;
function bfPrio(html, kind) { const t = String(html).replace(/<[^>]*>/g, ''); return BF_HI.test(t) ? 3 : BF_MID.test(t) ? 2 : (kind === 'color' ? 0 : 1); }
function bfMin(item) { const len = String(item.html).replace(/<[^>]*>/g, '').length, back = BF.q.length >= 3 ? .75 : 1; return Math.max(1900, Math.min(6500, Math.max(2600, 1900 + len * 85)) * (item.pr <= 1 && item.kind === 'color' ? .9 : 1) * back); }      // v1.6.88：最短停留 2.6～6.5 秒（原 1.7～4.4）；積壓 3 則以上才略縮，仍不低於 1.9 秒
function bfShow(item) {
  BF.cur = item; BF.shownAt = bfNow(); BF.until = BF.shownAt + bfMin(item);
  try { if (item.kind === 'color') { clearTimeout(capTimer); setCap(item.html); } else BF._say(item.html, item.ms ? Math.max(item.ms, bfMin(item) + 600) : item.ms); } catch (e) { bfErr(e); }
  BF.n.shown = (BF.n.shown || 0) + 1;
}
function bfSchedule() { clearTimeout(BF.timer); if (!BF.q.length) return; BF.timer = setTimeout(bfDrain, Math.max(30, BF.until - bfNow() + 20)); }
function bfDrain() {
  BF.timer = null; if (!BF.q.length) return; const now = bfNow(); if (now < BF.until) { bfSchedule(); return; }
  BF.q = BF.q.filter(it => !(it.pr <= 1 && now - it.at > 7000));      // 次要訊息等太久就過期
  if (!BF.q.length) return;
  let pick = 0; for (let i = 1; i < BF.q.length; i++) if (BF.q[i].pr > BF.q[pick].pr && BF.q.length > 2) pick = i;      // 積壓時優先播重要的
  const it = BF.q.splice(pick, 1)[0]; bfShow(it); bfSchedule();
}
function bfPush(item) {
  item.at = bfNow(); item.pr = bfPrio(item.html, item.kind); const now = item.at;
  if (!BF.cur || now >= BF.until) { BF.q.length = 0; bfShow(item); return; }
  if (item.pr >= 3 && BF.cur.pr <= 1 && now - BF.shownAt > 2300) { bfShow(item); BF.n.preempt = (BF.n.preempt || 0) + 1; bfSchedule(); return; }
  BF.q.push(item); BF.n.queued = (BF.n.queued || 0) + 1;
  while (BF.q.length > 4) { let k = 0; for (let i = 0; i < BF.q.length; i++) if (BF.q[i].pr < BF.q[k].pr) k = i; BF.q.splice(k, 1); BF.n.dropped = (BF.n.dropped || 0) + 1; }
  bfSchedule();
}
{
  BF._say = say; BF._color = colorSay;
  say = function (html, ms) {
    if (!BF.on || window.__ff || html === '' || html == null) { BF.q.length = 0; BF.cur = null; return BF._say.apply(this, arguments); }
    colorTok++; bfPush({ html, ms, kind: 'say' });
  };
  colorSay = function (html, delay) {
    if (!BF.on || window.__ff) return BF._color.apply(this, arguments);
    const my = colorTok; after(delay == null ? 1.7 : delay, () => { if (colorTok === my && !G.over && G.mode === 'play') bfPush({ html, kind: 'color' }); });
  };
}

/* ---------------- B. 攻守交換橫幅 ---------------- */
function bfEl() {
  let e = document.getElementById('hcBanner'); if (e) return e;
  e = document.createElement('div'); e.id = 'hcBanner'; document.body.appendChild(e); return e;
}
function bfBanner(ei, eh) {
  const e = bfEl(), T = G.teams, bat = T[G.half], def = T[1 - G.half], c = t => (t && t.c1) || '#888', tag = i => (i === G.homeIdx ? '主' : '客');
  let sp = ''; try { const p = def.pitchers[def.cur]; if (p) sp = `　投手 <b>${p.name}</b>`; } catch (er) { }
  e.style.setProperty('--hcdur', BF.gap + 's');
  e.innerHTML = `<div class="hc-card" style="--ca:${c(bat)};--cd:${c(def)}"><div class="hc-tag">CHANGE</div><div class="hc-title">攻守交換</div><div class="hc-end">${ei}局${eh ? '下' : '上'} 結束</div>
    <div class="hc-score"><div class="t" style="--c:${c(T[0])}">${T[0].name}<small>${tag(0)}</small></div><b>${G.score[0]}</b><i>:</i><b>${G.score[1]}</b><div class="t" style="--c:${c(T[1])}">${T[1].name}<small>${tag(1)}</small></div></div>
    <div class="hc-next"><div style="--c:${c(bat)}"><small>⚾ 接下來進攻 ・ ${G.inning}局${G.half ? '下' : '上'}</small><b>${bat.name}</b></div><div style="--c:${c(def)}"><small>🧤 防守</small><b>${def.name}</b>${sp ? `<span style="font-size:12px;opacity:.85">${sp}</span>` : ''}</div></div></div>`;
  e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); BF.n.banner = (BF.n.banner || 0) + 1;
  clearTimeout(bfBanner.t); bfBanner.t = setTimeout(() => e.classList.remove('on'), BF.gap * 1000 + 100);
}
{
  const _eh = endHalf;
  endHalf = function () {
    const phase0 = G.phase, over0 = G.over, ei = G.inning, eh = G.half; const r = _eh.apply(this, arguments);
    try { if (BF.on && BF.banner && !over0 && phase0 !== 'endhalf' && G.phase === 'endhalf' && !G.over && (G.inning !== ei || G.half !== eh) && bfOK()) { BF.t0 = G.clk; bfBanner(ei, eh); } } catch (e) { bfErr(e); }
    return r;
  };
  const _sh = startHalf;
  startHalf = function () {
    try { if (BF.t0 != null && BF.t0 > G.clk) BF.t0 = null; if (BF.t0 != null && bfOK() && !G.over) { const rem = BF.gap - (G.clk - BF.t0); if (rem > .05) { after(rem, startHalf); return; } } BF.t0 = null; } catch (e) { bfErr(e); }
    return _sh.apply(this, arguments);
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzz-ondeck.js >>>>>>>>>> */
/* ===== 13zzzzzz-ondeck.js ｜ v1.6.71：待打者（下一棒提前就位） =====
   問題：v1.6.64 的下一棒是在 nextBatter（前一棒要走下場的那一刻）才從休息區遠處出發。
   現在：每個打席第一球時，下一棒就先出現在休息區旁的待打圈（on-deck）熱身（轉肩／整理手套／點地／刨土／帽簷／指投手）；
        打席結果一確定（三振／保送的 pitchReact、界內球的 launchBall，非三出局）他就走到「打擊區後方的等候點」待命；等 nextBatter 換人時，setupBatter 新建的打者
        直接「接手」這個待打者的外觀與位置（不瞬移），13zzs 的登場流程（hold→等出局者離開→進打擊區→準備動作→開球）從那裡接續。
   無縫接手條件：同一名球員、同一打擊邊（左右開弓依投手而定）；否則丟掉待打者，走原本的登場流程。快轉／區網對戰不產生待打者。
   關閉：`OD.on=false`；localStorage cpbl2027.ondeck=0。 */
'use strict';
const OD = { on: true, rig: null, pl: null, side: 0, ph: 'warm', path: [], seg: 1, rt: null, nextRt: 2, key: '', rs: 20270619, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.ondeck') === '0') OD.on = false; } catch (e) { }
function odRnd() { OD.rs = (Math.imul(OD.rs, 1664525) + 1013904223) >>> 0; return OD.rs / 4294967296; }
function odErr(e) { if (!OD._e) { OD._e = 1; console.error('[od]', e); } }
const odOK = () => { try { return OD.on && ER.on && typeof cosmeticOK === 'function' && cosmeticOK() && G.mode === 'play' && !window.__ff; } catch (e) { return false; } };
function odClear() { if (OD.rig) { try { scene.remove(OD.rig.root); } catch (e) { } } OD.rig = null; OD.pl = null; OD.rt = null; }
function odSpawn() {
  const t = battingTeam(), lu = t.lineup; if (!lu || lu.length < 2 || !E.bat) return;
  const nx = lu[(G.bi[G.half] + 1) % lu.length]; if (!nx || nx === E.bat.pl) return;
  const ph = curPitcher(), st = teamStyle(G.half); let h = nx.hand; if (h === 'S') h = ph.hand === 'R' ? 'L' : 'R';
  const side = h === 'R' ? 1 : -1, rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, helmet: true, bat: true, pl: nx });
  rig.side = side; rig.body.scale.x = side > 0 ? 1 : -1; rig.ready = true; rig.anim = { name: 'stance', t: 0, dur: 1e9, opt: { hold: true } };
  const sx = erSide(), C = [sx * 8.5, 8.4], bx = -1.9 * side, W = erWaitSpot({ x: bx }), same = Math.sign(bx) === sx;
  rig.root.position.set(C[0], 0, C[1]); rig.root.rotation.y = Math.atan2(-C[0], -C[1]); scene.add(rig.root);
  OD.rig = rig; OD.pl = nx; OD.side = side; OD.ph = 'warm'; OD.seg = 1; OD.rt = null; OD.nextRt = 1.5 + odRnd() * 2;
  OD.path = same ? [C, [sx * 7.5, 5.4], W] : [C, [sx * 6, 7.3], [-sx * 4.6, 7.3], W]; OD.n.spawn = (OD.n.spawn || 0) + 1;
}
function odGo() { if (OD.rig && OD.ph === 'warm' && G.outs < 3 && odOK()) { OD.ph = 'approach'; OD.seg = 1; OD.rt = null; OD.n.go = (OD.n.go || 0) + 1; } }
function odStep(dt) {
  if (!odOK()) { if (OD.rig) odClear(); return; }
  const key = G.inning + ':' + G.half + ':' + G.bi[G.half];
  if (!OD.rig && OD.key !== key && G.phase === 'pre' && E.bat && !E.bat._erPend && !ER.st) { OD.key = key; try { odSpawn(); } catch (e) { odErr(e); } }
  const r = OD.rig; if (!r) return; if (!r.root.parent) { OD.rig = null; return; }
  const p = r.root.position;
  if (OD.ph === 'approach') {
    const tg = OD.path[OD.seg], dx = tg[0] - p.x, dz = tg[1] - p.z, d = Math.hypot(dx, dz), stp = Math.min(d, ER.speed * .9 * dt);
    if (d > .001) { p.x += dx / d * stp; p.z += dz / d * stp; erFaceTo(r, Math.atan2(dx, dz), dt, 9); }
    r.run = .8; r.anim = null; r.rt = null;
    if (d <= .06) { if (OD.seg < OD.path.length - 1) OD.seg++; else { OD.ph = 'hold'; r.run = 0; r.anim = { name: 'stance', t: 0, dur: 1e9, opt: { hold: true } }; } }
  } else {
    r.run = 0; if (!r.anim) r.anim = { name: 'stance', t: 0, dur: 1e9, opt: { hold: true } };
    erFaceTo(r, OD.ph === 'hold' ? (OD.side > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(-p.x, -p.z), dt, 8);
    if (!OD.rt) { OD.nextRt -= dt; if (OD.nextRt <= 0) { const L = ['shoulders', 'glove', 'tap', 'dig', 'helmet', 'point']; OD.rt = { name: L[Math.floor(odRnd() * L.length)], ts: 0 }; } }
  }
}
function odPose(r, dt) {      // 熱身動作（疊在預備姿勢上）
  if (OD.ph === 'approach') { erWalkPose(r); return; }
  const rt = OD.rt; if (!rt) return; const S = ER_STEPS[rt.name]; if (!S || S.native) { OD.rt = null; return; }
  rt.ts += dt; if (rt.ts >= S.dur) { OD.rt = null; OD.nextRt = 2 + odRnd() * 3.5; return; }
  const sm = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }, k = sm(rt.ts / .22) * (1 - sm((rt.ts - (S.dur - .22)) / .22));
  const P = bsParams(r, 'stance', r.t), T = S.fn(r, P, k, rt.ts); setRigPose(r, P); erBatSet(r, P, T, T ? sm(Math.min(1, k * 1.4)) : 0);
}
{
  const _sb = setupBatter;
  setupBatter = function () {      // 換打者：新建的打者直接接手待打者
    const res = _sb.apply(this, arguments);
    try {
      if (ER.ctx === 'nb' && OD.rig && E.bat && E.bat.rig) {
        const b = E.bat; if (OD.pl === b.pl && OD.side === b.side && OD.rig.root.parent) {
          try { disposeRig(b.rig); } catch (e) { } b.rig = OD.rig; b._erAdopt = { ph: OD.ph, path: OD.path, seg: OD.seg }; OD.n.adopt = (OD.n.adopt || 0) + 1; OD.rig = null; OD.pl = null; OD.rt = null;
        } else odClear();
      }
    } catch (e) { odErr(e); }
    return res;
  };
  const _rb = rebuildField; rebuildField = function () { try { odClear(); OD.key = ''; } catch (e) { } return _rb.apply(this, arguments); };
  if (typeof pitchReact === 'function') { const _pr = pitchReact; pitchReact = function (kind, end) { const r = _pr.apply(this, arguments); try { if (end === 'K' || end === 'BB') odGo(); } catch (e) { odErr(e); } return r; }; }      // 三振／保送：結果一確定就上前
  if (typeof launchBall === 'function') { const _lb = launchBall; launchBall = function () { const r = _lb.apply(this, arguments); try { if (typeof PL !== 'undefined' && PL && !PL.foul) odGo(); } catch (e) { odErr(e); } return r; }; }      // 球打進界內：打席結束
  const _fa = finishAB; finishAB = function () { const r = _fa.apply(this, arguments); try { odGo(); } catch (e) { odErr(e); } return r; };
  const _ur = updateRunners; updateRunners = function (dt) { const r = _ur.apply(this, arguments); try { odStep(dt); } catch (e) { odErr(e); } return r; };
  const _rs = rigStep; rigStep = function (r, dt) { const res = _rs.apply(this, arguments); try { if (OD.rig === r) odPose(r, dt); } catch (e) { odErr(e); } return res; };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzz-abs-react.js >>>>>>>>>> */
/* ===== 13zzzzzzz-abs-react.js ｜ v1.6.72：ABS 反應＋雨天踉蹌＋中央大字節奏 =====
   純外觀層：不改判定與跑壘。關閉：AR.on=false；localStorage cpbl2027.absreact=0 */
'use strict';
const AR = { on: true, cin: null, rs: 20270721, _e: 0 };
try { if (localStorage.getItem('cpbl2027.absreact') === '0') AR.on = false; } catch (e) { }
const arErr = e => { if (!AR._e) { AR._e = 1; console.error('[ar]', e); } };
const arRnd = () => { AR.rs = (Math.imul(AR.rs, 1664525) + 1013904223) >>> 0; return AR.rs / 4294967296; };
const arOK = () => { try { return AR.on && cosmeticOK() && !window.__ff; } catch (e) { return false; } };
/* 疊加姿勢：[目標值]；只在 rigStep 期間套用，避免污染捕手接球解算 */
const AR_POSE = {
  tap:    { arx: -2.35, are: 2.1, arz: -1.25, hx: .08 },                    // 點頭盔要求挑戰
  listen: { hy: .4, hx: .14, arx: -2.0, are: 2.0, arz: -1.3, bx: .04 },   // 主審按耳機聽取
  pump:   { arx: -1.3, are: 1.9, bx: .08 },                               // 握拳
  sag:    { hx: .42, bx: .16, alx: .06, arx: .06 },                       // 洩氣低頭
  relief: { hx: -.2, bx: -.07, alz: -.18, arz: .18 },                     // 鬆一口氣
  slip:   { bx: .3, alx: -1.2, arx: -.5, alz: .9, arz: -.9 }              // 雨天踉蹌
};
function arPose(r, kind, dur, delay) { if (r && r.root) r._ar = { kind, t: -(delay || 0), dur }; }
function arFace(r, name, sec) { if (r) faceEmote(r, name, sec); }
function arBat(step) { const r = E.bat && E.bat.rig; if (r && !r._er && typeof erStartRoutine === 'function' && ER_STEPS[step]) erStartRoutine(r, [step], { entry: true, react: true }); }
const arRigs = () => ({ bat: E.bat && E.bat.rig, P: E.F && E.F.P && E.F.P.rig, C: E.F && E.F.C && E.F.C.rig, U: E.ump });
{
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    try {
      const s = r && r === AR.cin && r._ar;
      if (s && s.t > 0 && p) {
        const w = Math.max(0, Math.min(1, s.t / .18, (s.dur - s.t) / .25)), q = Object.assign({}, p), T = AR_POSE[s.kind];
        for (const k in T) q[k] = (q[k] || 0) + (T[k] - (q[k] || 0)) * w;
        if (s.kind === 'slip') { const f = Math.sin(s.t * 22) * w; q.alx += f * .6; q.arx -= f * .6; q.bz = (q.bz || 0) + f * .14; }
        if (s.kind === 'pump') q.arx += Math.sin(s.t * 14) * .25 * w;
        p = q;
      }
    } catch (e) { arErr(e); }
    return _srp.call(this, r, p);
  };
  const _rs = rigStep;
  rigStep = function (r, dt) {
    try {
      if (r._ar) { r._ar.t += dt; if (r._ar.t >= r._ar.dur) r._ar = null; }
      r._slipCd = Math.max(0, (r._slipCd || 0) - dt);
      /* 雨天全速急轉彎：偶爾踉蹌一下（r._ln＝13zzv 的轉彎傾斜量） */
      if (!r._slipCd && r.run > .9 && Math.abs(r._ln || 0) > .08 && typeof rainK === 'function' && rainK() > .35 && arOK()) { r._slipCd = 6; if (arRnd() < .3) { arPose(r, 'slip', .75); arFace(r, 'pain', .8); } }
    } catch (e) { arErr(e); }
    const prev = AR.cin; AR.cin = r;
    try { return _rs.apply(this, arguments); } finally { AR.cin = prev; }
  };
  if (typeof showHawk === 'function') {
    const _sh = showHawk;
    showHawk = function (call, cb) {
      let team = 0, batSide = false, over = false;
      try {
        team = call.strike ? G.half : 1 - G.half; batSide = team === G.half; over = call.strike !== call.truth;
        if (arOK()) {
          const R = arRigs();
          if (batSide) arBat('helmet'); else arPose(R.C, 'tap', 1.2);
          arPose(R.U, 'listen', 12, .35); arFace(R.U, 'focus', 4);
          arFace(R.P, 'focus', 4); arFace(R.bat, 'focus', 4); arFace(R.C, 'focus', 4);
        }
      } catch (e) { arErr(e); }
      return _sh.call(this, call, function () {
        const res = cb && cb.apply(this, arguments);
        try {
          const R = arRigs(); if (R.U) R.U._ar = null;
          if (arOK()) {
            const good = over === batSide;      // 結果是否對打擊方有利（改判↔挑戰方得利）
            if (batSide && over) { const a = R.P && R.P.anim; if (a && a.name === 'cheer') a.t = a.dur; }      // 原流程固定讓投手歡呼：打者挑戰成功時取消
            if (good) {
              arPose(R.bat, 'relief', 1.6, .5); arFace(R.bat, 'smile', 2.2);
              arPose(R.P, 'sag', 1.7, .5); arFace(R.P, 'sigh', 2.2); arPose(R.C, 'sag', 1.3, .7);
            } else {
              arPose(R.P, 'pump', 1.4, .5); arFace(R.P, 'laugh', 1.8);
              if (batSide) { setTimeout(() => { try { if (arOK()) arBat('miss'); } catch (e) { arErr(e); } }, 900); arFace(R.bat, 'sigh', 2.2); }
              else { arPose(R.bat, 'relief', 1.3, .5); arFace(R.bat, 'smile', 1.8); }
            }
            if (!over) { if (!batSide) { arPose(R.C, 'sag', 1.6, .6); arFace(R.C, 'sigh', 2); arPose(R.P, 'sag', 1.6, .6); arFace(R.P, 'sigh', 2); } if (typeof crowdGroan === 'function') { crowdGroan(1.5); setTimeout(() => crowdGroan(1.1), 350); } }
          }
        } catch (e) { arErr(e); }
        return res;
      });
    };
  }
  /* 中央大字：兩則至少隔 0.8 秒；排隊中只保留最新一則 */
  if (typeof toast === 'function') {
    const _t = toast; let last = -1e9, timer = 0;
    toast = function () {
      const args = arguments, self = this, wait = last + 800 - performance.now();
      clearTimeout(timer);
      if (!AR.on || window.__ff || wait <= 0) { last = performance.now(); return _t.apply(self, args); }
      timer = setTimeout(() => { last = performance.now(); try { _t.apply(self, args); } catch (e) { arErr(e); } }, wait);
    };
  }
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzz-score-walk.js >>>>>>>>>> */
/* ===== 13zzzzzzzz-score-walk.js ｜ v1.6.73：得分跑者慶祝後走回休息區＋左打上場路線縮短 =====
   純外觀層。沿用 13zv 的走路系統（wkAdd）。關閉：SC.on=false；localStorage cpbl2027.scorewalk=0 */
'use strict';
const SC = { on: true, n: 0, _e: 0 };
try { if (localStorage.getItem('cpbl2027.scorewalk') === '0') SC.on = false; } catch (e) { }
const scErr = e => { if (!SC._e) { SC._e = 1; console.error('[sc]', e); } };
const scOK = () => { try { return SC.on && _wkOK(); } catch (e) { return false; } };
const scHr = r => /^cel/.test((r.rig.anim && r.rig.anim.name) || '');      // 全壘打有自己的慶祝
{
  const _score = scoreRunner;
  scoreRunner = function (r) {
    try { if (scOK() && r && r.rig && !scHr(r)) { r.fadeT = -8; r._sc = true; } } catch (e) { scErr(e); }      // 先不要淡出消失
    return _score.apply(this, arguments);
  };
  const _clean = cleanupRunners;
  cleanupRunners = function () {
    const keep = [];
    try {
      if (scOK()) for (const r of E.runners) {
        if (r.state !== 'home' || !r._sc || !r.rig || scHr(r)) continue;
        const w = wkAdd(r.rig, { bat: r.bat }); if (!w) continue;
        w.low = false; w.pause = r._jog > .4 ? 0 : .35; w.sp = 3.8; r.rig._wkd.low = false; keep.push(r.rig); SC.n++;
        if (typeof arPose === 'function' && !(r._jog > .4)) { arPose(r.rig, 'pump', .45); arFace(r.rig, 'joyshout', 1.6); }
      }
    } catch (e) { scErr(e); }
    const res = _clean.apply(this, arguments);
    for (const g of keep) if (g._wk && g.root.parent !== scene) scene.add(g.root);
    return res;
  };
  /* 跨側上場：原本繞到 z=7.3、x=±6／4.6；改成貼著主審後方約 1 公尺走 */
  if (typeof erPath === 'function') {
    const _path = erPath;
    erPath = function (b) {
      const p = _path.apply(this, arguments);
      try { if (SC.on && p.length === 4) { const sx = erSide(); p[1] = [sx * 3.2, 6.8]; p[2] = [-sx * 2.2, 6.7]; } } catch (e) { scErr(e); }
      return p;
    };
  }
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzz-misjudge.js >>>>>>>>>> */
/* ===== 13zzzzzzzzz-misjudge.js ｜ v1.6.74：誤判／失誤反應 =====
   純外觀層，沿用 13zzzzzzz 的姿勢疊加（r._ar）。關閉：MJ.on=false；localStorage cpbl2027.misjudge=0 */
'use strict';
const MJ = { on: true, n: { brake: 0, oops: 0, ump: 0 }, _e: 0 };
try { if (localStorage.getItem('cpbl2027.misjudge') === '0') MJ.on = false; } catch (e) { }
const mjErr = e => { if (!MJ._e) { MJ._e = 1; console.error('[mj]', e); } };
const mjOK = () => MJ.on && arOK();
const mjFielder = r => { for (const k in E.F) if (k !== 'C' && E.F[k] && E.F[k].rig === r) return true; return false; };
Object.assign(AR_POSE, {
  brake:    { bx: -.22, alx: -.7, arx: -.4, alz: .85, arz: -.85 },      // 追球途中急停回頭：後仰、雙手張開找平衡
  oops:     { hx: .3, bx: .1, arx: -2.5, are: 1.9, arz: -1.25 },         // 失誤後扶帽懊惱
  sheepish: { hx: .28, hy: -.3, arx: -2.1, are: 2.1, arz: -1.35 }         // 主審被改判：低頭摸後頸
});
{
  const _rs = rigStep;
  rigStep = function (r, dt) {
    try {
      const live = typeof PL !== 'undefined' && PL;
      if (r._oops && !live) { r._oops = false; if (mjOK()) { arPose(r, 'oops', 1.6, .3); arFace(r, 'frustrated', 2.2); MJ.n.oops++; } }
      r._mjCd = Math.max(0, (r._mjCd || 0) - dt);
      if (live && dt > 0 && r.root && mjFielder(r)) {      // 累積約 0.5 公尺的位移當作一步方向，和上一步反向＝判斷錯誤
        const p = r.root.position;
        if (r._mjPl !== PL) { r._mjPl = PL; r._mjX = p.x; r._mjZ = p.z; r._mjD = null; }
        const dx = p.x - r._mjX, dz = p.z - r._mjZ, d = Math.hypot(dx, dz);
        if (d > .5) {
          const u = [dx / d, dz / d];
          if (d < 3 && r._mjD && !r._mjCd && !r._ar && u[0] * r._mjD[0] + u[1] * r._mjD[1] < -.3 && PL.t < 5 && mjOK()) { r._mjCd = 5; arPose(r, 'brake', .55); arFace(r, 'surprise', .9); MJ.n.brake++; }
          r._mjD = u; r._mjX = p.x; r._mjZ = p.z;
        }
      }
    } catch (e) { mjErr(e); }
    return _rs.apply(this, arguments);
  };
  if (typeof dropBall === 'function') {
    const _drop = dropBall;
    dropBall = function (f, collide) {
      try { if (!collide && f && f.rig) f.rig._oops = true; } catch (e) { mjErr(e); }      // 相撞掉球另有倒地演出
      return _drop.apply(this, arguments);
    };
  }
  if (typeof showHawk === 'function') {
    const _sh = showHawk;
    showHawk = function (call, cb) {
      return _sh.call(this, call, function () {
        const res = cb && cb.apply(this, arguments);
        try { if (call.strike !== call.truth && E.ump && mjOK()) { arPose(E.ump, 'sheepish', 1.8, .6); arFace(E.ump, 'worry', 2.5); MJ.n.ump++; } } catch (e) { mjErr(e); }
        return res;
      });
    };
  }
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzz-action-fine.js >>>>>>>>>> */
/* ===== 13zzzzzzzzzz-action-fine.js ｜ v1.6.75：準備／跑壘／盜壘／達陣／觸身球周邊／守備成功 =====
   純外觀層：分段關鍵影格「疊加」在既有姿勢上，不改判定。關閉：AF.on=false；localStorage cpbl2027.actionfine=0
   關節方向：bx+＝前傾、y-＝降低、lke/rke+＝屈膝、llx/lrx-＝腿往前、alx/arx-＝手往前上舉 */
'use strict';
const AF = { on: true, cin: null, rs: 20270818, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.actionfine') === '0') AF.on = false; } catch (e) { }
const afErr = e => { if (!AF._e) { AF._e = 1; console.error('[af]', e); } };
const afRnd = () => { AF.rs = (Math.imul(AF.rs, 1664525) + 1013904223) >>> 0; return AF.rs / 4294967296; };
const afOK = () => AF.on && arOK();
const crouch = (k, lean) => ({ y: -.16 * k, bx: lean * k, lke: .55 * k, rke: .55 * k, llx: -.3 * k, lrx: -.3 * k });
/* 影格：[時間(秒), 姿勢差量]；相鄰影格平滑內插 */
const AF_KF = {      // 舉高的手要往外張（alz+／arz- 約 .9），否則會藏在大頭後面
  splitIF:  [[0, {}], [.14, { y: .09, lke: .25, rke: .25 }], [.3, Object.assign(crouch(1, .2), { alx: -.35, arx: -.35, alz: .18, arz: -.18 })], [.75, Object.assign(crouch(.8, .16), { alx: -.3, arx: -.3 })], [1.1, {}]],
  splitOF:  [[0, {}], [.18, { y: .06, lke: .15, rke: .15 }], [.38, crouch(.6, .12)], [.8, crouch(.45, .08)], [1.15, {}]],
  safeSteal:[[0, {}], [.25, { arx: -2.9, are: .15, arz: -.9 }], [.9, { arx: -2.9, are: .15, arz: -.9, hy: .3 }], [1.2, Object.assign({ alx: -1.1, arx: -1.1, ale: 1.3, are: 1.3, alz: -.25, arz: .25 }, {})], [1.38, { alx: -1.1, arx: -1.1, ale: 1.3, are: 1.3, alz: .1, arz: -.1 }], [1.56, { alx: -1.1, arx: -1.1, ale: 1.3, are: 1.3, alz: -.25, arz: .25 }], [2, {}]],
  safeHit:  [[0, {}], [.2, { bx: .18, hx: .2 }], [.55, { arx: -2.2, are: 1.1, arz: -.8, hy: -.4, bx: -.05 }], [.75, { arx: -2.5, are: .5, arz: -.9, hy: -.4 }], [.95, { arx: -2.2, are: 1.1, arz: -.8, hy: -.4 }], [1.5, {}]],
  tagShow:  [[0, {}], [.12, { bx: .1 }], [.34, { alx: -2.5, ale: .3, alz: .9, hx: -.12 }], [.95, { alx: -2.5, ale: .3, alz: .9, hx: -.12 }], [1.35, {}]],
  outsUp:   [[0, {}], [.25, { arx: -2.95, are: .1, arz: -.9, hy: .35 }], [.55, { arx: -2.95, are: .1, arz: -.9, hy: -.35 }], [1.05, { arx: -2.95, are: .1, arz: -.9 }], [1.4, {}]],
  deadBall: [[0, {}], [.18, { alx: -2.9, arx: -2.9, alz: .95, arz: -.95, bx: -.06 }], [.9, { alx: -2.9, arx: -2.9, alz: .95, arz: -.95 }], [1.3, {}]],
  apology:  [[0, {}], [.3, { arx: -2.4, are: 1.9, arz: -1.15 }], [.65, { arx: -1.9, are: 1.7, bx: .3, hx: .3 }], [1.35, { arx: -1.9, are: 1.7, bx: .3, hx: .3 }], [1.9, {}]],
  checkOn:  [[0, {}], [.4, { y: .1, lke: -.35, rke: -.35, bx: .1, hy: .25 }], [1.6, { y: .1, lke: -.35, rke: -.35, bx: .1, hy: .25, arx: -.5, are: .5 }], [2.2, {}]],
  wince:    [[0, {}], [.15, { bx: -.08, alx: -1.4, ale: 1.9, hy: -.2 }], [.8, { alx: -1.4, ale: 1.9, hx: .15 }], [1.3, {}]]
};
function afPlay(r, name, delay, face) {
  if (!r || !r.root || !AF_KF[name]) return; const kf = AF_KF[name];
  r._af = { kf, t: -(delay || 0), dur: kf[kf.length - 1][0] }; AF.n[name] = (AF.n[name] || 0) + 1; if (face) arFace(r, face, 1.6);
}
function afAdd(q, d, w) { for (const k in d) q[k] = (q[k] || 0) + d[k] * w; }
const afBusy = r => { const n = r.anim && r.anim.name; return !!n && !/^(ready|stance|cheer|idle|crouch)/.test(n); };      // 滑壘／傳接／受傷等動作中不疊
{
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    try {
      if (r && r === AF.cin && p && !afBusy(r) && !(r.run > .1)) {
        const s = r._af, lead = r._afLead > 0;
        if ((s && s.t > 0) || lead) {
          const q = Object.assign({}, p);
          if (lead) { const w = r._afLead, b = Math.sin(r._afT * 5.2), sw = Math.sin(r._afT * 2.6); afAdd(q, crouch(1, .26), w); afAdd(q, { y: b * .018, alx: -.3 + sw * .22, arx: -.3 - sw * .22, ale: .35, are: .35, alz: .2, arz: -.2 }, w); }      // 離壘：壓低重心、雙手擺盪
          if (s && s.t > 0) { let i = 1; while (i < s.kf.length - 1 && s.kf[i][0] < s.t) i++; const a = s.kf[i - 1], b = s.kf[i]; let u = Math.max(0, Math.min(1, (s.t - a[0]) / (b[0] - a[0] || 1))); u = u * u * (3 - 2 * u); afAdd(q, a[1], 1 - u); afAdd(q, b[1], u); }
          p = q;
        }
      }
    } catch (e) { afErr(e); }
    return _srp.call(this, r, p);
  };
  const _rs = rigStep;
  rigStep = function (r, dt) {
    try {
      if (r._af) { r._af.t += dt; if (r._af.t >= r._af.dur) r._af = null; }
      const lead = afOK() && (G.phase === 'pre' || G.phase === 'pitch') && !(r.run > .1) && E.runners.some(q => q.rig === r && q.state === 'on');
      r._afLead = Math.max(0, Math.min(1, (r._afLead || 0) + (lead ? dt * 2.5 : -dt * 4))); r._afT = (r._afT || 0) + dt;
    } catch (e) { afErr(e); }
    const prev = AF.cin; AF.cin = r;
    try { return _rs.apply(this, arguments); } finally { AF.cin = prev; }
  };
  const rigOf = k => E.F && E.F[k] && E.F[k].rig;
  if (typeof releasePitch === 'function') {      // 投球出手：野手分腿墊步（各人反應時間略有差異）
    const _rp = releasePitch;
    releasePitch = function (pt) {
      const res = _rp.apply(this, arguments);
      try { if (afOK() && !(pt && pt.ibb)) for (const k in E.F) if (k !== 'P' && k !== 'C') afPlay(rigOf(k), /^(LF|CF|RF)$/.test(k) ? 'splitOF' : 'splitIF', .08 + afRnd() * .14); } catch (e) { afErr(e); }
      return res;
    };
  }
  if (typeof runnerArrive === 'function') {
    const _ra = runnerArrive;
    runnerArrive = function (r) {
      const st = !!(r && r.stealer);
      const res = _ra.apply(this, arguments);
      try { if (afOK() && r.state === 'on' && r.from >= 1 && r.from <= 3) afPlay(r.rig, st ? 'safeSteal' : 'safeHit', st || r.sliding ? 1.1 : .35, st ? 'grin' : 'proud'); } catch (e) { afErr(e); }
      return res;
    };
  }
  if (typeof putOut === 'function') {      // 出局：離壘包最近的野手亮球，另一名內野手比出局數
    const _po = putOut;
    putOut = function (r, how) {
      const was = r && r.state, res = _po.apply(this, arguments);
      try {
        if (afOK() && was !== 'out' && r.state === 'out' && r.rig) {
          const p = r.rig.root.position, L = Object.keys(E.F).filter(k => rigOf(k)).map(k => [k, Math.hypot(rigOf(k).root.position.x - p.x, rigOf(k).root.position.z - p.z)]).sort((a, b) => a[1] - b[1]);
          if (L[0] && L[0][1] < 4) afPlay(rigOf(L[0][0]), 'tagShow', .45, 'determined');
          const o = ['SS', '2B', 'CF', '3B'].find(k => rigOf(k) && (!L[0] || L[0][0] !== k)); if (o && G.outs < 3) afPlay(rigOf(o), 'outsUp', 1.2);
        }
      } catch (e) { afErr(e); }
      return res;
    };
  }
  if (typeof hbpEvent === 'function') {
    const _hb = hbpEvent;
    hbpEvent = function (pt) {
      const res = _hb.apply(this, arguments);
      try {
        if (afOK()) {
          afPlay(E.ump, 'deadBall', .25); afPlay(rigOf('C'), 'checkOn', .7, 'worry'); afPlay(rigOf('P'), 'apology', 1.1, 'worry');
          for (const k of ['1B', '3B', 'SS']) afPlay(rigOf(k), 'wince', .15 + afRnd() * .25, 'surprise');
        }
      } catch (e) { afErr(e); }
      return res;
    };
  }
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzz-run-fine.js >>>>>>>>>> */
/* ===== 13zzzzzzzzzzz-run-fine.js ｜ v1.6.76：跑壘起跑／轉頭看球／進壘煞車、滑壘中抬頭 =====
   純外觀層：只疊加上身與頭部，不動腿部跑步循環、不改動畫名稱與判定。關閉：RF.on=false；localStorage cpbl2027.runfine=0 */
'use strict';
const RF = { on: true, cin: null, n: { start: 0, look: 0, brake: 0, slide: 0 }, _e: 0 };
try { if (localStorage.getItem('cpbl2027.runfine') === '0') RF.on = false; } catch (e) { }
const rfErr = e => { if (!RF._e) { RF._e = 1; console.error('[rf]', e); } };
const rfSS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
function rfBallYaw(r) {      // 球相對於身體正面的角度（背後超過約 120 度就不硬轉脖子）
  if (!ballMesh.visible) return 0; const p = r.root.position, b = ballMesh.position;
  let a = Math.atan2(b.x - p.x, b.z - p.z) - r.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) > 2.1 ? 0 : Math.max(-.9, Math.min(.9, a));
}
{
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    try {
      const s = r && r === RF.cin && r._rf;
      if (s && p) {
        const a = r.anim;
        if (a && a.name === 'slide') {      // 滑壘中盯著野手手套，接近壘包時收下巴
          const u = a.t / (a.dur || 1), w = rfSS(u / .15) * (1 - rfSS((u - .6) / .2)), q = Object.assign({}, p);
          q.hy = (q.hy || 0) + s.yaw * .7 * w; q.hx = (q.hx || 0) - .12 * w; p = q;
        } else if (r.run > .1) {
          const q = Object.assign({}, p);
          q.bx = (q.bx || 0) + .2 * s.go - .17 * s.brake; q.hx = (q.hx || 0) - .1 * s.go;      // 起跑壓低前傾；進壘前後仰收步
          q.hy = (q.hy || 0) + s.yaw * s.look; p = q;
        }
      }
    } catch (e) { rfErr(e); }
    return _srp.call(this, r, p);
  };
  const _rs = rigStep;
  rigStep = function (r, dt) {
    try {
      const R = RF.on && arOK() && dt > 0 ? E.runners.find(q => q.rig === r) : null;
      if (R) {
        const s = r._rf || (r._rf = { t: 0, go: 0, brake: 0, look: 0, yaw: 0, sl: false });
        const running = R.state === 'run' && r.run > .1, sliding = !!(r.anim && r.anim.name === 'slide');
        if (running && !s.t) RF.n.start++;
        s.t = running ? s.t + dt : 0;
        s.go = running ? 1 - rfSS((s.t - .25) / .6) : 0;
        const stop = running && !sliding && R.dir > 0 && R.to >= 2 && R.to <= 3 && R.to >= R.goal && R.s > .8;      // 本壘與一壘是衝過去的，不煞車
        if (stop && s.brake === 0) RF.n.brake++;
        s.brake = Math.max(0, Math.min(1, s.brake + (stop ? dt * 5 : -dt * 4)));
        const peek = running && R.s > .25 && R.s < .8 && (s.t % 1.5) > 1;
        if (peek && s.look === 0) RF.n.look++;
        s.look = Math.max(0, Math.min(1, s.look + (peek ? dt * 6 : -dt * 5)));
        if (sliding && !s.sl) RF.n.slide++; s.sl = sliding;
        const y = rfBallYaw(r); s.yaw += (y - s.yaw) * Math.min(1, dt * 8);
      } else if (r._rf) r._rf = null;
    } catch (e) { rfErr(e); }
    const prev = RF.cin; RF.cin = r;
    try { return _rs.apply(this, arguments); } finally { RF.cin = prev; }
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzz-variety.js >>>>>>>>>> */
/* ===== 13zzzzzzzzzzzz-variety.js ｜ v1.6.77：同一事件多種版本＋三振／保送的周邊反應 =====
   純外觀層，建立在 13zzzzzzzzzz 的 AF_KF 上。同一版本不連續出現。關閉：VR.on=false；localStorage cpbl2027.variety=0 */
'use strict';
const VR = { on: true, last: {}, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.variety') === '0') VR.on = false; } catch (e) { }
const vrErr = e => { if (!VR._e) { VR._e = 1; console.error('[vr]', e); } };
const vrHold = (t0, t1, end, o) => [[0, {}], [t0, o], [t1, o], [end, {}]];
Object.assign(AF_KF, {
  /* 盜壘成功：雙手指天／起身拍腿拍土 */
  safeSteal_point: vrHold(.3, 1.3, 1.8, { alx: -2.8, arx: -2.8, alz: .8, arz: -.8, hx: -.25 }),
  safeSteal_dust: [[0, {}], [.2, { bx: .35, hx: .15, alx: -.5, arx: -.5 }], [.34, { bx: .3, alx: -.2, arx: -.8 }], [.48, { bx: .3, alx: -.8, arx: -.2 }], [.62, { bx: .3, alx: -.2, arx: -.8 }], [.95, { alx: -1.0, ale: 1.6, bx: -.05 }], [1.4, {}]],
  /* 上壘：握拳下拉／指向隊友 */
  safeHit_pump: [[0, {}], [.25, { arx: -2.0, arz: -.9, are: 1.4, bx: -.08 }], [.42, { arx: -.7, are: 2.0, bx: .14, lke: .3, rke: .3, y: -.06 }], [.9, { arx: -.7, are: 2.0, bx: .1 }], [1.3, {}]],
  safeHit_point: vrHold(.3, 1.1, 1.5, { arx: -1.5, are: .05, arz: -.6, hy: -.35, bx: .05 }),
  /* 守備成功 */
  tagShow_slap: [[0, {}], [.2, { alx: -1.2, ale: 1.2, arx: -1.2, are: 1.2 }], [.32, { alx: -1.25, ale: 1.5, alz: -.2, arx: -1.25, are: 1.5, arz: .2 }], [.46, { alx: -1.2, ale: 1.2, arx: -1.2, are: 1.2 }], [.6, { alx: -1.25, ale: 1.5, alz: -.2, arx: -1.25, are: 1.5, arz: .2 }], [1.05, {}]],
  tagShow_nod: [[0, {}], [.2, { hx: .3, bx: .08, alx: -.8, ale: .9 }], [.38, { hx: -.1, alx: -.8, ale: .9 }], [.56, { hx: .26, alx: -.8, ale: .9 }], [1.0, {}]],
  outsUp_clap: [[0, {}], [.2, { alx: -1.3, arx: -1.3, ale: 1.1, are: 1.1, alz: .25, arz: -.25 }], [.34, { alx: -1.3, arx: -1.3, ale: 1.3, are: 1.3, alz: -.2, arz: .2 }], [.5, { alx: -1.3, arx: -1.3, ale: 1.1, are: 1.1, alz: .25, arz: -.25 }], [.64, { alx: -1.3, arx: -1.3, ale: 1.3, are: 1.3, alz: -.2, arz: .2 }], [1.1, {}]],
  /* 觸身球後投手 */
  apology_bow: vrHold(.45, 1.3, 1.9, { bx: .5, hx: .25, alx: .08, arx: .08 }),
  apology_hands: vrHold(.35, 1.3, 1.8, { arx: -1.5, arz: -.7, are: .5, alx: -1.5, alz: .7, ale: .5, bx: .1, hx: .15 }),
  /* 三振／保送周邊 */
  kFist: [[0, {}], [.2, { arx: -2.3, arz: -.9, are: 1.3 }], [.36, { arx: -.8, are: 2.0, bx: .16, y: -.08, lke: .35, rke: .35 }], [.85, { arx: -.8, are: 2.0, bx: .12 }], [1.25, {}]],
  kPoint: vrHold(.25, .9, 1.25, { arx: -1.55, are: .05, arz: -.35, bx: .08 }),
  walkSigh: [[0, {}], [.35, { hx: -.3, bx: -.08 }], [.7, { hx: .35, bx: .14, alx: .1, arx: .1 }], [1.5, { hx: .3, bx: .12 }], [1.9, {}]],
  checkOn_reach: vrHold(.45, 1.6, 2.2, { bx: .3, hx: .1, arx: -1.1, are: .2, lke: -.2, rke: -.2, y: .08 }),
  wince_head: vrHold(.18, .85, 1.3, { alx: -2.3, arx: -2.3, ale: 1.9, are: 1.9, alz: 1.2, arz: -1.2, bx: -.1 }),
  wince_turn: vrHold(.2, .8, 1.3, { hy: .7, hx: .2, bx: .06, lke: .25, rke: .25, y: -.05 }),
  kFist_both: vrHold(.25, .8, 1.3, { alx: -.9, arx: -.9, ale: 2.0, are: 2.0, alz: .5, arz: -.5, bx: -.14, hx: -.3 }),
  walkSigh_hips: vrHold(.4, 1.5, 2.0, { alz: .75, arz: -.75, ale: 1.8, are: 1.8, hx: .28 }),
  walkRosin: [[0, {}], [.3, { bx: .5, hx: .2, arx: -.7 }], [.65, { bx: .5, hx: .2, arx: -.95, are: .5 }], [1.0, { arx: -1.3, are: 1.6, hx: .2 }], [1.6, {}]]
});
{
  const SETS = VR.sets = { checkOn: ['', '_reach'], wince: ['', '_head', '_turn'], kFist: ['', '_both'], walkSigh: ['', '_hips'], safeSteal: ['', '_point', '_dust'], safeHit: ['', '_pump', '_point'], tagShow: ['', '_slap', '_nod'], outsUp: ['', '_clap'], apology: ['', '_bow', '_hands'] };
  const _play = afPlay;
  afPlay = function (r, name, delay, face) {
    try {
      if (VR.on && SETS[name]) {
        const L = SETS[name]; let i = Math.floor(afRnd() * L.length); if (i === VR.last[name]) i = (i + 1) % L.length;
        VR.last[name] = i; name += L[i]; VR.n[name] = (VR.n[name] || 0) + 1;
      }
    } catch (e) { vrErr(e); }
    return _play.call(this, r, name, delay, face);
  };
  if (typeof finishAB === 'function') {      // 三振：投手握拳／指向捕手；保送：投手嘆氣或抓止滑粉
    const _fa = finishAB;
    finishAB = function (kind) {
      const res = _fa.apply(this, arguments);
      try {
        const P = E.F && E.F.P && E.F.P.rig;
        if (VR.on && afOK() && P) {
          if (kind === 'K') afPlay(P, afRnd() < .5 ? 'kFist' : 'kPoint', 1.3, 'determined');
          else if (kind === 'BB') afPlay(P, afRnd() < .5 ? 'walkSigh' : 'walkRosin', .9, 'frustrated');
        }
      } catch (e) { vrErr(e); }
      return res;
    };
  }
}
/* 舊待機動作：手舉高時自動往外張，避免藏在大頭後面 */
for (const n of ['hu_sky', 'hu_tipcap', 'hu_helmet', 'fd_fancap', 'fd_shade']) {
  const d = typeof NT_ACT !== 'undefined' && NT_ACT[n]; if (!d) continue; const _pose = d.pose;
  d.pose = function () {
    const p = _pose.apply(this, arguments);
    try { if (VR.on && p) for (const [x, z, sg] of [['alx', 'alz', 1], ['arx', 'arz', -1]]) { const k = Math.max(0, Math.min(1, -(p[x] || 0) - 1.2)); if (k) p[z] = (p[z] || 0) * (1 - k) + sg * 1.15 * k; } } catch (e) { vrErr(e); }
    return p;
  };
}
/* v1.6.79：接殺也要有守備成功反應（原本只掛在 putOut）。壘上沒有跑者在跑時，接球者亮球、一名隊友比出局數 */
if (typeof flowOnCatch === 'function') {
  const _fc = flowOnCatch;
  flowOnCatch = function (f, pl) {
    const res = _fc.apply(this, arguments);
    try {
      if (VR.on && afOK() && f && f.rig && !E.runners.some(r => r.state === 'run')) {
        VR.n.catch = (VR.n.catch || 0) + 1;
        afPlay(f.rig, 'tagShow', .9, 'determined');
        const o = ['SS', '2B', 'CF', '3B'].find(k => E.F[k] && E.F[k].rig && E.F[k].rig !== f.rig); if (o && G.outs < 3) afPlay(E.F[o].rig, 'outsUp', 1.5);
      }
    } catch (e) { vrErr(e); }
    return res;
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzz-fine3.js >>>>>>>>>> */
/* ===== 13zzzzzzzzzzzzz-fine3.js ｜ v1.6.80：滑壘全身動作、觸身球打者本人的痛苦反應、接球／傳球動作細節 =====
   純外觀層：用「疊加」的方式改姿勢（包住 setRigPose），不改任何判定／動畫名稱／時間長度；亂數只用自己的 LCG；快轉（window.__ff）與區網對戰一律略過。
   A. 滑壘（slide 腳先／hdive 頭先）：起跳小跳、滑行中地面顛簸（身體上下抖、側晃）、護指手與撐地手各自動作、領先腳伸向壘包（腳尖微勾）、
      腳碰壘瞬間的衝擊（膝緩衝、身體後仰一震、塵土）、站起時撐地＋低頭看壘包；被觸殺出局：垂頭、手掌拍地；安全：表情放鬆。
      頭先撲壘：空中雙腿收踢、胸口著地彈跳、下巴抬起看壘、雙手手指抓壘、撐起來時手肘彎曲推地。
   B. 觸身球打者本人（hbpPain，依部位）：被打中瞬間的甩頭／身體被打歪／雙手甩開 → 依部位的專屬反應
      頭＝雙手護頭、拿開手看有沒有血、暈眩畫圈、膝蓋發軟；肋骨／腹＝彎腰吸氣屏息、另一手撐膝蓋、喘息節奏；
      手臂＝另一手抓住傷處、轉身背對、甩手忍痛、跺腳；手／手腕＝夾在胸前、用力甩、對著吹氣、左右腳輪流跳；
      大腿／膝／腳＝單腳跳、雙手按住傷處、身體往傷側傾斜、搥地。之後依傷勢與個性：回頭瞪投手（頭轉向投手）、握拳顫抖、輕傷揮手示意沒事。表情依時間換（驚訝→痛叫→瞪／嘆氣）。
   C. 野手接傳球：接球（catch／pickup／fbstretch／dpcatch／runcatch）＝手套依球高低與左右調整位置、接觸瞬間往回收卸力、膝蓋與身體吸收衝擊、頭跟著球進手套、
      空手蓋上手套、手套收到胸前準備傳球（換手）；撿球時頭壓低看球、手套貼地張開、兩手夾起；傳球（throw／longthrow／dpthrow／dpflip／kneethrow）＝
      手套手指向目標、抬膝跨步、上身扭轉蓄力、手肘彎曲抬肘（四分之三／側投／快傳三種）、出手瞬間彈出前臂、手套收胸、後腳跟上、收尾身體前壓。
   關閉：`F3.on=false`；單項 `F3.sl／F3.hb／F3.fd=false`；localStorage cpbl2027.fine3=0。計數 `F3.n`；錯誤只印一次 `[f3]`。 */
'use strict';
const F3 = { on: true, sl: true, hb: true, fd: true, rs: 20271221, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.fine3') === '0') F3.on = false; } catch (e) { }
const f3Err = e => { if (!F3._e) { F3._e = 1; console.error('[f3]', e); } };
const f3Rnd = () => { F3.rs = (Math.imul(F3.rs, 1664525) + 1013904223) >>> 0; return F3.rs / 4294967296; };
const f3OK = () => { try { return F3.on && typeof arOK === 'function' && arOK(); } catch (e) { return false; } };
const f3C = (v, a, b) => v < a ? a : v > b ? b : v;
const f3SS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
/* 梯形窗：a→b 淡入、b→c 全開、c→d 淡出 */
const f3W = (x, a, b, c, d) => f3SS((x - a) / Math.max(1e-6, b - a)) * (1 - f3SS((x - c) / Math.max(1e-6, d - c)));
const f3Bell = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2));
const f3N = (k, m) => { F3.n[k] = (F3.n[k] || 0) + 1; };
function f3Add(d, k, v) { d[k] = (d[k] || 0) + v; }
/* 往「絕對目標值」靠近 w（把手帶到指定位置用）：d[k] += (目標 - 現有姿勢)×w */
function f3Tgt(d, p, k, v, w) { d[k] = (d[k] || 0) + (v - (p[k] || 0)) * w; }
function f3Flip(d) { const o = f3FlipP(d); if ('by' in o) o.by = -o.by; if ('bz' in o) o.bz = -o.bz; return o; }
function f3FlipP(p) { return typeof flipP === 'function' ? flipP(p) : p; }
function f3RunnerOf(r) { try { return E.runners.find(q => q.rig === r) || null; } catch (e) { return null; } }
function f3Face(r, n, s) { try { if (typeof faceEmote === 'function') faceEmote(r, n, s); } catch (e) { } }
function f3Puff(x, z, k) { try { dirtPuff(x, z, k); } catch (e) { } }
function f3YawTo(r, x, z) {      // 目標相對於身體正面的角度（左打者身體鏡像，頭的轉向要反過來）
  const p = r.root.position; let a = Math.atan2(x - p.x, z - p.z) - r.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
  return f3C(a, -1.1, 1.1) * ((r.body && r.body.scale.x < 0) ? -1 : 1);
}

/* =====================================================================
   A. 滑壘
   ===================================================================== */
function f3Slide(r, a, p) {
  const u = f3C(a.t / Math.max(.05, a.dur), 0, 1), t = a.t, ld = (r.root.id & 1) ? 1 : -1, d = {};
  const s = a._f3 || (a._f3 = { ph: f3Rnd() * 6, k: .8 + f3Rnd() * .5, tense: f3Rnd() < .45 ? 1 : 0, imp: 0, mood: 0, ru: 0 });
  const w = f3W(u, 0, .14, .62, .78), imp = f3Bell(u, .6, .045), hop = Math.sin(Math.PI * f3C(u / .13, 0, 1)), up = f3W(u, .62, .8, .8, 1);
  const ext = f3W(u, .36, .56, .62, .72), br = f3W(u, .14, .3, .5, .62);
  f3Add(d, 'y', .1 * hop);                                                                            // 起跳：腳先離地一小下再貼地
  f3Add(d, 'llx', -.35 * hop); f3Add(d, 'lke', .5 * hop); f3Add(d, 'lrx', .2 * hop);                  // 空中收腿
  const bump = Math.sin(t * 23 + s.ph) * (.02 + .012 * s.k) * w * (1 - .45 * u);
  f3Add(d, 'bx', bump); f3Add(d, 'bz', Math.sin(t * 11 + s.ph) * .03 * w); f3Add(d, 'y', Math.abs(Math.sin(t * 19 + s.ph)) * .02 * w);      // 地面顛簸
  f3Add(d, 'alx', Math.sin(t * 8) * .09 * w - .12 * s.tense * w); f3Add(d, 'alz', .1 * w); f3Add(d, 'ale', (.18 + .3 * s.tense) * w);      // 護指手（舉高、手肘彎、微晃）
  f3Add(d, 'arx', Math.sin(t * 15 + 1) * .1 * w * (1 - br * .5)); f3Add(d, 'arz', -.2 * w); f3Add(d, 'are', (.15 + Math.max(0, Math.sin(t * 15 + 1)) * .15) * w);      // 撐地手（在後面拖著、抓土）
  f3Add(d, 'llx', -.17 * ext * s.k); f3Add(d, 'llz', -.05 * ext); f3Add(d, 'lke', .45 * imp);       // 領先腳伸向壘包；碰壘瞬間膝蓋緩衝
  f3Add(d, 'rke', Math.sin(t * 13 + s.ph) * .07 * w); f3Add(d, 'lrz', -.06 * w);                       // 後腳膝蓋細抖
  f3Add(d, 'bx', -.1 * imp); f3Add(d, 'y', .04 * imp); f3Add(d, 'hx', .1 * w + .12 * imp); f3Add(d, 'hz', Math.sin(t * 5.2 + s.ph) * .05 * w);      // 碰壘衝擊：身體後仰一震、下巴收
  f3Add(d, 'bx', .12 * up); f3Add(d, 'hx', .2 * up); f3Add(d, 'arx', -.35 * up); f3Add(d, 'are', .3 * up); f3Add(d, 'alx', -.4 * up);                // 站起：撐地、低頭看壘包
  const R = f3RunnerOf(r), out = !!(R && R.state === 'out' && u > .5);
  if (out) {      // 被觸殺：垂頭、手掌拍地
    const o = f3SS((u - .55) / .2); f3Add(d, 'bx', .2 * o); f3Add(d, 'hx', .32 * o); f3Add(d, 'arx', -.9 * Math.max(0, Math.sin(t * 8)) * o); f3Add(d, 'are', .4 * o);
    if (!s.mood && u > .68) { s.mood = 1; f3Face(r, 'frustrated', 1.6); f3N('slideOut'); }
  } else if (!s.mood && u > .72 && R && R.state !== 'out') { s.mood = 2; f3Face(r, f3Rnd() < .5 ? 'proud' : 'grin', 1.3); f3N('slideSafe'); }
  if (!s.imp && u > .56) { s.imp = 1; const q = r.root.position; f3Puff(q.x, q.z, 1.0); f3N('slideImpact'); }      // 腳碰壘：一團塵土
  return ld > 0 ? d : f3FlipP(d);
}
function f3Dive(r, a, p) {
  const u = f3C(a.t / Math.max(.05, a.dur), 0, 1), t = a.t, d = {}, s = a._f3 || (a._f3 = { ph: f3Rnd() * 6, claw: 0, mood: 0 });
  const w = f3W(u, 0, .16, .58, .76), air = Math.sin(Math.PI * f3C(u / .16, 0, 1)), up = f3W(u, .58, .76, .78, 1), land = f3Bell(u, .17, .04), grab = f3W(u, .36, .5, .6, .7);
  f3Add(d, 'y', .38 * air - .08 * land); f3Add(d, 'lke', .8 * air); f3Add(d, 'rke', .5 * air); f3Add(d, 'llx', -.35 * air); f3Add(d, 'lrx', .2 * air);      // 空中雙腿收踢
  f3Add(d, 'alx', -.2 * air); f3Add(d, 'arx', -.2 * air);                                                                                         // 雙臂拉長
  f3Add(d, 'bx', Math.sin(t * 17 + s.ph) * .035 * w); f3Add(d, 'y', Math.abs(Math.sin(t * 14 + s.ph)) * .025 * w);                                // 胸口著地彈跳
  f3Add(d, 'hx', -.2 * w * (.6 + .4 * Math.sin(t * 3 + s.ph))); f3Add(d, 'hy', Math.sin(t * 2.4 + s.ph) * .1 * w);                                 // 下巴抬起找壘包
  f3Add(d, 'arx', -.12 * w); f3Add(d, 'alx', .1 * w); f3Add(d, 'alz', .15 * w); f3Add(d, 'arz', -.15 * w);                                         // 雙手一前一後、手臂微張
  f3Add(d, 'lke', .35 * Math.sin(t * 9 + s.ph) * w); f3Add(d, 'rke', .3 * Math.sin(t * 9 + s.ph + 2) * w); f3Add(d, 'lrx', .25 * w);               // 雙腳在後拖、微擺
  f3Add(d, 'are', .35 * grab); f3Add(d, 'ale', .25 * grab); f3Add(d, 'arx', .2 * grab);                                                            // 手指抓住壘包（手肘一勾）
  f3Add(d, 'ale', .7 * up); f3Add(d, 'are', .7 * up); f3Add(d, 'bx', -.3 * up); f3Add(d, 'hx', .3 * up); f3Add(d, 'lke', .4 * up);                  // 手肘彎曲撐起、低頭
  const R = f3RunnerOf(r);
  if (R && R.state === 'out' && u > .55) { const o = f3SS((u - .55) / .2); f3Add(d, 'hx', .3 * o); f3Add(d, 'bx', .15 * o); if (!s.mood && u > .66) { s.mood = 1; f3Face(r, 'frustrated', 1.6); f3N('diveOut'); } }
  else if (!s.mood && u > .74) { s.mood = 2; f3Face(r, 'grin', 1.3); f3N('diveSafe'); }
  if (!s.land && u > .17) { s.land = 1; const q = r.root.position; f3Puff(q.x, q.z, 1.3); f3N('diveLand'); }
  return d;
}

/* =====================================================================
   B. 觸身球：打者本人的痛苦反應
   ===================================================================== */
function f3Pain(r, a, p) {
  const o = a.opt || {}, t = a.t, sev = f3C(o.sev == null ? .5 : o.sev, 0, 1), part = String(o.part || 'torso'), grp = (typeof HBP_GRP !== 'undefined' && HBP_GRP[part]) || 'torso';
  const li = o.li >= 0 ? 1 : -1, sg = r.side < 0 ? -1 : 1, d = {};
  const s = a._f3 || (a._f3 = { ph: f3Rnd() * 6, aggro: f3Rnd() < .35 + sev * .35 + (grp === 'head' ? .15 : 0), wave: f3Rnd() < .7, e0: 0, e1: 0, e2: 0, e3: 0 });
  const hA = li > 0 ? 'al' : 'ar', oA = li > 0 ? 'ar' : 'al', zs = li > 0 ? 1 : -1, k = .5 + sev, ramp = f3SS(t / .25);
  const hLeg = li > 0 ? 'll' : 'lr', hLk = li > 0 ? 'lke' : 'rke', oLeg = li > 0 ? 'lr' : 'll', oLk = li > 0 ? 'rke' : 'lke';
  /* 1 被打中的瞬間：頭被甩、身體被打歪、雙手甩開 */
  const rc = Math.exp(-t * 6) * Math.min(1, t / .05);
  f3Add(d, 'hx', -.35 * rc * (.4 + sev)); f3Add(d, 'hy', li * sg * .5 * rc * (.3 + sev)); f3Add(d, 'bz', -li * sg * .3 * rc * (.4 + sev));
  f3Add(d, hA + 'z', zs * .6 * rc * (.5 + sev)); f3Add(d, oA + 'z', -zs * .3 * rc);
  /* 2 喘息（吸氣短而急、吐氣拖長） */
  const ph = (t * (.9 + sev * .5)) % 1, br = ph < .45 ? f3SS(ph / .22) : 1 - f3SS((ph - .45) / .5);
  f3Add(d, 'bx', -.07 * br * k * ramp); f3Add(d, 'hx', -.05 * br * k * ramp); f3Add(d, 'alz', .08 * br * ramp); f3Add(d, 'arz', -.08 * br * ramp);
  /* 3 依部位的專屬反應 */
  if (grp === 'head') {
    const chk = f3W(t, .9, 1.2, 1.8, 2.15);      // 把手拿開看有沒有血
    f3Tgt(d, p, oA + 'x', -1.25, chk); f3Tgt(d, p, oA.replace('a', 'a') + 'e', 1.9, chk); f3Add(d, 'hx', .3 * chk);
    const dz = f3W(t, .5, 1, 3.2, 4.2) * (.4 + sev);      // 暈眩：身體畫圈、頭左右晃、膝蓋發軟
    f3Add(d, 'bz', Math.sin(t * 1.7 + s.ph) * .1 * dz); f3Add(d, 'bx', Math.cos(t * 1.7 + s.ph) * .07 * dz); f3Add(d, 'hy', Math.sin(t * 2.3) * .16 * dz);
    f3Add(d, 'lke', Math.max(0, Math.sin(t * 2.1)) * .25 * dz); f3Add(d, 'rke', Math.max(0, -Math.sin(t * 2.1)) * .25 * dz);
    f3Add(d, 'alx', Math.sin(t * 9) * .08 * f3W(t, .3, .5, 1, 1.4)); f3Add(d, 'arx', -Math.sin(t * 9) * .08 * f3W(t, .3, .5, 1, 1.4));      // 手在頭上亂按
  } else if (grp === 'torso') {
    const gs = f3W(t, .4, .7, 2.4, 3.2);
    f3Add(d, 'bx', .12 * gs + Math.sin(t * 6.5) * .06 * gs * sev); f3Add(d, 'hx', .12 * gs);      // 彎腰、抽氣
    const kn = f3W(t, .7, 1, 1.9, 2.3);      // 另一手撐住膝蓋
    f3Tgt(d, p, oA + 'x', -.25, kn); f3Tgt(d, p, 'a' + (li > 0 ? 'r' : 'l') + 'e', .25, kn);
    f3Add(d, hA + 'x', -.25 * gs); f3Add(d, hA + 'e', .3 * gs);                          // 傷側手壓住肋骨
    f3Add(d, 'llx', Math.sin(t * 3.4) * .1 * gs); f3Add(d, 'lrx', -Math.sin(t * 3.4) * .1 * gs);   // 腳下踉蹌調整
  } else if (grp === 'arm') {
    const gr = f3W(t, .35, .65, 3, 3.8);
    f3Tgt(d, p, oA + 'x', -.8, gr * .85); f3Tgt(d, p, oA + 'e', 1.5, gr * .85); f3Add(d, oA + 'z', (oA === 'al' ? -1 : 1) * .45 * gr);      // 另一手抓住傷處
    const sh = f3W(t, .3, .5, 1.4, 1.9); f3Add(d, hA + 'e', Math.sin(t * 16) * .22 * sh);                                                  // 傷側手臂顫抖
    f3Add(d, 'by', li * sg * .5 * f3W(t, .15, .5, 2.4, 3));                                                                                // 轉身背對投手
    const st = f3W(t, .5, .7, 1.5, 2); f3Add(d, 'y', Math.abs(Math.sin(t * 8)) * .07 * st); f3Add(d, 'llx', Math.sin(t * 8) * .3 * st); f3Add(d, 'lrx', -Math.sin(t * 8) * .3 * st);      // 跺腳忍痛
  } else if (grp === 'hand') {
    const tk = f3W(t, .2, .4, 3, 3.8), sh = f3W(t, .25, .4, 1.8, 2.6), bl = f3W(t, 1.7, 1.9, 2.5, 2.8);
    f3Tgt(d, p, hA + 'x', -1.0, tk * .7); f3Tgt(d, p, hA + 'e', 2.1, tk * .7);                                                            // 夾在胸前
    f3Add(d, hA + 'e', Math.sin(t * 22) * .35 * sh); f3Add(d, hA + 'x', Math.sin(t * 22 + 1) * .18 * sh);                                  // 用力甩
    f3Add(d, 'hx', .3 * bl * (.5 + .5 * Math.sin(t * 14)));                                                                                  // 低頭對著吹氣
    f3Add(d, 'y', Math.abs(Math.sin(t * 7)) * .09 * sh); f3Add(d, 'llx', Math.sin(t * 7) * .35 * sh); f3Add(d, 'lrx', -Math.sin(t * 7) * .35 * sh);      // 左右腳輪流跳
    f3Tgt(d, p, oA + 'x', -.85, f3W(t, 1.8, 2.1, 3.4, 4) * .6);                                                                              // 另一手按住手腕
  } else {      // thigh / knee / foot
    const hp = f3W(t, .25, .5, 2.6, 3.4), hop = f3W(t, .3, .5, 1.6, 2.4);
    f3Tgt(d, p, 'alx', -.5, hp * .7); f3Tgt(d, p, 'arx', -.5, hp * .7); f3Tgt(d, p, 'ale', 1.1, hp * .7); f3Tgt(d, p, 'are', 1.1, hp * .7);   // 雙手按住傷處
    f3Add(d, 'bz', li * sg * .12 * hp); f3Add(d, 'y', Math.abs(Math.sin(t * 6.5)) * .1 * hop); f3Add(d, hLeg + 'x', -.55 * hop); f3Add(d, hLk, .9 * hop);      // 單腳跳、傷腳離地
    if (sev > .45) { const pg = f3W(t, 1.4, 1.6, 3, 3.8); f3Add(d, oA + 'x', -.6 * Math.max(0, Math.sin(t * 7)) * pg); }                            // 搥地
  }
  /* 4 之後：回頭瞪投手／握拳顫抖／輕傷揮手示意沒事 */
  const gl = s.aggro ? f3W(t, 1.4, 1.8, 4, 4.6) : 0;
  if (gl > .01) { try { const P = E.F && E.F.P; if (P) f3Add(d, 'hy', f3YawTo(r, P.x, P.z) * .8 * gl); } catch (e) { } f3Add(d, 'alz', Math.sin(t * 28) * .03 * gl); f3Add(d, 'arz', Math.sin(t * 28 + 1) * .03 * gl); }
  if (sev < .5 && s.wave) { const wv = f3W(t, 2.4, 2.7, 6, 7); f3Tgt(d, p, oA + 'x', -2.4, wv * .6); f3Tgt(d, p, oA + 'e', .5, wv * .6); f3Add(d, oA + 'z', (oA === 'al' ? 1 : -1) * .3 * wv + Math.sin(t * 8) * .12 * wv); }
  /* 5 表情隨時間換：驚訝→痛叫→瞪／嘆氣 */
  if (!s.e0 && t > .02) { s.e0 = 1; f3Face(r, 'surprise', .28); f3N('painStart'); }
  if (!s.e1 && t > .3) { s.e1 = 1; f3Face(r, sev > .55 ? 'scream' : 'pain', sev > .55 ? .9 : .6); }
  if (!s.e2 && t > 1.5) { s.e2 = 1; if (s.aggro) { f3Face(r, 'angry', 2.2); f3N('painGlare'); } else if (grp === 'head' && sev > .4) f3Face(r, 'worry', 1.6); }
  if (!s.e3 && t > 2.6) { s.e3 = 1; if (!s.aggro && sev < .6) f3Face(r, 'sigh', 1.4); }
  return d;
}

/* =====================================================================
   C. 野手接球／撿球／傳球
   ===================================================================== */
const F3_THROW = { throw: 1, longthrow: 1, dpthrow: 1, dpflip: 1, kneethrow: 1 };
const F3_CATCH = { catch: 1, pickup: 1, fbstretch: 1, dpcatch: 1, runcatch: 1 };
function f3Throw(r, a, p) {
  const o = a.opt || {}, u = f3C(a.t / Math.max(.05, a.dur), 0, 1), nm = a.name, d = {};
  const s = a._f3 || (a._f3 = (() => {
    const x = f3Rnd(), f = (typeof fpFielderOf === 'function') ? fpFielderOf(r) : null, inf = !f || !/^(LF|CF|RF)$/.test(f.pos || '');
    return { v: nm !== 'throw' ? 'over' : (inf && x < .3) ? 'side' : x < .55 ? 'quick' : 'over', mv: 0 };
  })());
  const v = s.v, K = v === 'quick' ? .55 : 1, cock = f3SS(u / .3), rel = f3SS((u - .38) / .22), fol = f3SS((u - .6) / .3);
  const lift = f3SS(u / .18) * (1 - f3SS((u - .28) / .1)) * K, plant = f3SS((u - .28) / .1) * (1 - f3SS((u - .75) / .25));
  /* 手臂：手肘彎曲抬肘 → 出手瞬間彈出 → 收尾 */
  f3Add(d, 'are', 1.55 * cock * (1 - rel) + .5 * fol);
  f3Add(d, 'arz', -.25 * cock * (1 - rel));
  if (v === 'side') { f3Add(d, 'arz', -.85 * f3W(u, .15, .4, .6, .8)); f3Add(d, 'bz', .14 * f3W(u, .2, .4, .6, .85)); f3Add(d, 'bx', -.1 * cock); }
  /* 手套手：指向目標 → 出手時收到胸前 */
  f3Add(d, 'alx', -.65 * cock * (1 - rel) + .3 * rel); f3Add(d, 'alz', .3 * cock * (1 - f3SS((u - .45) / .2))); f3Add(d, 'ale', 1.5 * rel);
  /* 軀幹：蓄力扭轉 → 髖肩打開 → 前壓收尾 */
  f3Add(d, 'by', -.3 * cock * (1 - f3SS((u - .3) / .12)) + .3 * rel); f3Add(d, 'bx', -.12 * cock * (1 - rel) + .2 * rel + .08 * fol);
  /* 腿：抬膝跨步、前腳煞住、後腳蹬離再跟上 */
  f3Add(d, 'llx', -.55 * lift - .45 * plant * K); f3Add(d, 'lke', .9 * lift + .35 * plant); f3Add(d, 'y', -.09 * plant * K);
  f3Add(d, 'lrx', .35 * plant * (1 - rel) - .9 * fol * K); f3Add(d, 'rke', .8 * f3SS((u - .55) / .2) * (1 - fol * .3));
  f3Add(d, 'hx', -.06 * (1 - fol) + .12 * fol);                        // 頭穩住看目標、收尾時下巴收
  if (nm === 'longthrow') {      // 外野遠傳：墊步跳＋整個人後仰再大力前壓
    const hp = Math.sin(Math.PI * f3C((u - .08) / .22, 0, 1));
    f3Add(d, 'y', .22 * hp); f3Add(d, 'lke', .5 * hp); f3Add(d, 'rke', .6 * hp); f3Add(d, 'bx', -.2 * f3W(u, .2, .35, .42, .55) + .2 * rel); f3Add(d, 'arz', -.2 * cock * (1 - rel)); f3Add(d, 'by', -.15 * cock * (1 - rel) + .2 * rel);
    if (!s.mv && u > .32) { s.mv = 1; const q = r.root.position; f3Puff(q.x, q.z, .55); f3N('crowHop'); }
  } else if (nm === 'dpthrow') {      // 雙殺轉傳：重心後移、短促出手
    f3Add(d, 'are', -.35 * cock * (1 - rel)); f3Add(d, 'bx', -.1 * cock * (1 - rel)); f3Add(d, 'y', .08 * Math.sin(Math.PI * f3C(u / .5, 0, 1)));
  } else if (nm === 'kneethrow') {      // 單膝傳球：上身轉動、肩帶動手臂
    f3Add(d, 'by', .25 * rel); f3Add(d, 'bz', .1 * rel); f3Add(d, 'are', .2 * cock);
  } else if (nm === 'dpflip') {      // 餵球：手腕輕彈、下手
    f3Add(d, 'are', -1.2 * cock * (1 - rel) + .5 * rel * (1 - fol)); f3Add(d, 'arz', .25 * cock * (1 - rel)); f3Add(d, 'bx', -.05 * cock); f3Add(d, 'llx', .4 * lift);
  }
  if (!s.cnt) { s.cnt = 1; f3N('throw_' + v); }
  const h = o.hand < 0 ? -1 : 1; return h > 0 ? d : f3Flip(d);
}
function f3Catch(r, a, p) {
  const o = a.opt || {}, nm = a.name, u = f3C(a.t / Math.max(.05, a.dur), 0, 1), d = {};
  if (o.cg) return null;                      // 捕手有自己的解算（catcherPose）
  const s = a._f3 || (a._f3 = { dust: 0, pop: 0 });
  let by = 1.2, lx = 0, dist = 3; try {
    const bp = ballMesh.position, q = r.root.position, th = r.root.rotation.y, dx = bp.x - q.x, dz = bp.z - q.z;
    by = bp.y; lx = dx * Math.cos(th) - dz * Math.sin(th); dist = Math.hypot(dx, dz);
    if (!ballMesh.visible || dist > 4) { by = 1.2; lx = 0; }
  } catch (e) { }
  const low = f3C((1.0 - by) / .7, 0, 1), high = f3C((by - 1.7) / .8, 0, 1), side = f3C(-lx / 1.3, -1, 1);      // side>0＝球在手套側
  const take = f3W(u, .08, .35, .55, .6), con = f3Bell(u, .56, .08), cush = f3SS((u - .56) / .25), sec = f3SS((u - .6) / .3), ex = f3SS((u - .72) / .25);
  if (nm === 'pickup') {
    const dn = Math.sin(Math.PI * f3C(u, 0, 1)), rise = f3SS((u - .62) / .33);
    f3Add(d, 'hx', .3 * dn); f3Add(d, 'alx', .25 * dn);                                                    // 低頭看球、手套貼地張開
    f3Add(d, 'arx', -.45 * f3SS((u - .35) / .3)); f3Add(d, 'are', .6 * f3SS((u - .35) / .3));                // 空手跟上、兩手夾起
    f3Add(d, 'alx', .3 * rise); f3Add(d, 'ale', 1.4 * rise); f3Add(d, 'arx', -.4 * rise); f3Add(d, 'are', .7 * rise);   // 起身把球收到胸前
    f3Add(d, 'llx', Math.sin(u * 6.28) * .15); f3Add(d, 'lrx', -Math.sin(u * 6.28) * .15);                  // 腳步調整
    if (!s.dust && u > .38) { s.dust = 1; try { const bp = ballMesh.position; if (bp.y < .6) f3Puff(bp.x, bp.z, .35); } catch (e) { } f3N('pickup'); }
    return d;
  }
  /* 接球：手套的位置依球的高低、左右調整 */
  f3Add(d, 'alx', .9 * low * take - .25 * high * take);                       // 低球手套壓低朝前、高球更往上
  f3Add(d, 'bx', .28 * low * take - .05 * high * take); f3Add(d, 'y', -.05 * low * take + .05 * high * take); f3Add(d, 'lke', .3 * low * take);
  f3Add(d, 'alz', (side > 0 ? .5 : -.35) * Math.abs(side) * take); f3Add(d, 'by', -side * .22 * take);        // 手套側／反手側
  f3Add(d, 'hx', .2 * con + .1 * take * low); f3Add(d, 'hy', side * .2 * take);                              // 頭跟著球進手套
  /* 接觸瞬間：手套往回收卸力、膝蓋與身體吸收 */
  f3Add(d, 'alx', .5 * cush * (1 - ex * .4)); f3Add(d, 'ale', .7 * cush); f3Add(d, 'lke', .25 * cush); f3Add(d, 'rke', .25 * cush); f3Add(d, 'y', -.05 * cush);
  f3Add(d, 'bx', -.05 * con);
  /* 空手蓋上手套 → 手套收到胸前 */
  f3Add(d, 'arx', -1.2 * sec); f3Add(d, 'are', 1.3 * sec); f3Add(d, 'arz', .3 * sec);
  f3Add(d, 'alx', .5 * ex); f3Add(d, 'ale', .7 * ex); f3Add(d, 'arx', .3 * ex);
  if (nm === 'fbstretch') { f3Add(d, 'alx', .15 * cush); f3Add(d, 'hx', .1 * con); }
  else if (nm === 'dpcatch') { f3Add(d, 'llx', -.15 * f3W(u, .1, .3, .6, .9)); f3Add(d, 'bx', .1 * ex); }
  else if (nm === 'runcatch') { f3Add(d, 'alx', .3 * sec); f3Add(d, 'ale', .6 * sec); f3Add(d, 'hx', -.1 * take); }
  else { f3Add(d, 'llx', Math.sin(u * 6.28) * .12); f3Add(d, 'lrx', -Math.sin(u * 6.28) * .12); }                // 小碎步修正
  if (!s.pop && u > .56) { s.pop = 1; f3N('catch_' + nm); }
  return d;
}

/* =====================================================================
   掛入：包住 setRigPose（疊加姿勢）
   ===================================================================== */
{
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    try {
      const a = r && p && r.anim;
      if (a && F3.on && !window.__ff && f3OK()) {
        const nm = a.name; let d = null;
        if (nm === 'slide') { if (F3.sl) d = f3Slide(r, a, p); }
        else if (nm === 'hdive') { if (F3.sl) d = f3Dive(r, a, p); }
        else if (nm === 'hbpPain') { if (F3.hb) d = f3Pain(r, a, p); }
        else if (F3_THROW[nm]) { if (F3.fd) d = f3Throw(r, a, p); }
        else if (F3_CATCH[nm]) { if (F3.fd) d = f3Catch(r, a, p); }
        if (d) { const q = Object.assign({}, p); for (const k in d) q[k] = (q[k] || 0) + d[k]; p = q; }
      }
    } catch (e) { f3Err(e); }
    return _srp.call(this, r, p);
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzz-fine4.js >>>>>>>>>> */
/* ===== 13zzzzzzzzzzzzzz-fine4.js ｜ v1.6.81：主審判決手勢、打者揮棒腳步與視線、野手站姿微動作 =====
   純外觀層：疊加在既有姿勢上（包住 setRigPose），不改判定／動畫名稱／時間；亂數只用自己的 LCG；快轉與區網對戰略過。
   A. 主審（ump／point 動畫）：每次判決隨機一種——短促出拳（先收肘、再彈出、身體前壓、跨步）／大幅揮臂／停頓後指向；頭轉向投手或壘包、表情嚴肅；
      手臂彎肘蓄力、出手瞬間握拳定格，結束時放下前微抖一下。
   B. 打者揮棒（swing／recover）：只動腿與頭（球棒／上身座標不動，揮棒與擊球點同步不受影響）——前腳先跨出踩穩、後腳腳跟離地轉軸、膝蓋隨髖旋轉內扣、
      頭鎖在擊球點（球位置）、揮完頭才慢慢抬起、重心前移；揮空時前腳多踏一步。
   C. 野手預備站姿（ready／無動畫的站姿）：呼吸起伏、重心左右輪流微移、手套手輕輕開合、偶爾低頭看腳下／抬頭看打者、膝蓋微彎隨球數加深；每人相位不同。
   關閉：`F4.on=false`；單項 `F4.ump／F4.bat／F4.rdy=false`；localStorage cpbl2027.fine4=0。計數 `F4.n`；錯誤只印一次 `[f4]`。 */
'use strict';
const F4 = { on: true, ump: true, bat: true, rdy: true, rs: 20271222, n: {}, _e: 0 };
try { if (localStorage.getItem('cpbl2027.fine4') === '0') F4.on = false; } catch (e) { }
const f4Err = e => { if (!F4._e) { F4._e = 1; console.error('[f4]', e); } };
const f4Rnd = () => { F4.rs = (Math.imul(F4.rs, 1664525) + 1013904223) >>> 0; return F4.rs / 4294967296; };
const f4OK = () => { try { return F4.on && typeof arOK === 'function' && arOK(); } catch (e) { return false; } };
const f4C = (v, a, b) => v < a ? a : v > b ? b : v;
const f4SS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const f4W = (x, a, b, c, d) => f4SS((x - a) / Math.max(1e-6, b - a)) * (1 - f4SS((x - c) / Math.max(1e-6, d - c)));
const f4Add = (d, k, v) => { d[k] = (d[k] || 0) + v; };
const f4N = k => { F4.n[k] = (F4.n[k] || 0) + 1; };
function f4Face(r, n, s) { try { if (typeof faceEmote === 'function') faceEmote(r, n, s); } catch (e) { } }
function f4Yaw(r, x, z) { const p = r.root.position; let a = Math.atan2(x - p.x, z - p.z) - r.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); return f4C(a, -1.1, 1.1) * ((r.body && r.body.scale.x < 0) ? -1 : 1); }

/* A. 主審 */
function f4Ump(r, a, p) {
  const u = f4C(a.t / Math.max(.05, a.dur), 0, 1), t = a.t, d = {};
  const s = a._f4 || (a._f4 = { v: f4Rnd() < .4 ? 'punch' : f4Rnd() < .5 ? 'sweep' : 'hold', f: 0 });
  const cock = f4W(u, 0, .22, .3, .42), snap = f4SS((u - .3) / .12) * (1 - f4SS((u - .85) / .15));
  if (s.v === 'punch') {      // 短促出拳：收肘蓄力 → 彈出 → 身體前壓、跨步
    f4Add(d, 'are', 1.5 * cock - 1.2 * snap); f4Add(d, 'arz', -.35 * snap); f4Add(d, 'bx', .16 * snap); f4Add(d, 'by', -.3 * cock + .45 * snap); f4Add(d, 'llx', -.3 * snap); f4Add(d, 'y', -.04 * snap);
  } else if (s.v === 'sweep') {      // 大幅揮臂：手臂先往外拉開再掃過
    f4Add(d, 'arz', -.9 * f4W(u, .05, .3, .5, .75)); f4Add(d, 'bz', .08 * f4W(u, .1, .4, .6, .9)); f4Add(d, 'hy', -.25 * snap);
  } else {      // 停頓後指向：舉到定點再停一拍
    f4Add(d, 'are', .6 * f4W(u, .1, .35, .7, 1)); f4Add(d, 'bx', .05 * snap);
  }
  f4Add(d, 'arx', Math.sin(t * 26) * .03 * snap * (u > .6 ? 1 : 0));      // 定格後手臂微顫
  f4Add(d, 'alx', -.15 * snap); f4Add(d, 'ale', .5 * snap); f4Add(d, 'alz', .1 * snap);      // 另一手叉腰般彎起
  try { const P = E.F && E.F.P; if (P) f4Add(d, 'hy', f4Yaw(r, P.x, P.z) * .5 * f4W(u, .15, .35, .8, 1)); } catch (e) { }
  if (!s.f && u > .25) { s.f = 1; f4Face(r, 'shout', .8); f4N('ump_' + s.v); }
  return d;
}

/* B. 打者揮棒：只動腿與頭 */
function f4Bat(r, a, p) {
  const u = f4C(a.t / Math.max(.05, a.dur), 0, 1), d = {}, o = a.opt || {}, sw = a.name === 'swing', wh = !!o.whiff;
  const s = a._f4 || (a._f4 = { n: 0 });
  if (sw) {
    const step = f4W(u, .02, .2, .85, 1), pv = f4W(u, .2, .5, .9, 1), tr = f4SS((u - .15) / .3);
    f4Add(d, 'llx', -.18 * step); f4Add(d, 'lke', .15 * step - .1 * tr);                    // 前腳跨出踩穩（先蹲後撐直）
    f4Add(d, 'rke', .3 * pv); f4Add(d, 'lrx', .12 * pv); f4Add(d, 'lrz', -.1 * pv);         // 後腳腳跟離地、膝蓋內扣轉軸
    f4Add(d, 'y', -.025 * step + .02 * tr);                                                 // 重心先沉後提
    try { if (ballMesh.visible) { const yw = f4Yaw(r, ballMesh.position.x, ballMesh.position.z) * .45 * (1 - f4SS((u - .55) / .3)); f4Add(d, 'hy', yw); f4Add(d, 'hx', .08 * f4W(u, .1, .3, .7, 1)); } } catch (e) { }      // 頭鎖著球
    if (wh) { f4Add(d, 'llx', -.1 * f4SS((u - .6) / .3)); f4Add(d, 'y', -.02 * f4SS((u - .6) / .3)); }      // 揮空：前腳多踏、重心前衝
    if (!s.n) { s.n = 1; f4N('swing'); }
  } else {      // recover：揮完頭慢慢抬起、腳步調整
    const hd = 1 - f4SS(u / .8);
    f4Add(d, 'hx', .1 * hd); f4Add(d, 'llx', -.08 * (1 - f4SS(u))); f4Add(d, 'rke', .12 * (1 - f4SS(u / .7)));
    if (!s.n) { s.n = 1; f4N('recover'); }
  }
  return d;
}

/* C. 野手預備站姿（只在沒有動畫、站著不動、已就位時） */
function f4Ready(r, p) {
  if (!r.ready || r.anim || r.run > .05 || window.__ff) return null;
  let f = null; try { const F = E.F || {}; for (const k in F) if (F[k] && F[k].rig === r) { f = F[k]; break; } } catch (e) { }
  if (!f || f.pos === 'C' || f.pos === 'P' || (f.v || 0) > .3) return null;
  if (typeof G !== 'undefined' && G.phase !== 'pre' && G.phase !== 'pitch') return null;
  const t = r.t, id = (r.root.id % 7) * .9, d = {}, br = Math.sin(t * 1.9 + id), wsh = Math.sin(t * .55 + id), op = Math.max(0, Math.sin(t * .9 + id * 2));
  f4Add(d, 'y', -.012 * br); f4Add(d, 'bx', .015 * br);                                      // 呼吸
  f4Add(d, 'bz', wsh * .035); f4Add(d, 'llx', wsh * .05); f4Add(d, 'lrx', -wsh * .05);       // 重心左右輪流
  f4Add(d, 'ale', op * .25); f4Add(d, 'alx', -op * .12);                                     // 手套輕輕開合
  const lk = Math.sin(t * .23 + id * 3) > .82 ? 1 : 0; f4Add(d, 'hx', .22 * lk);             // 偶爾低頭看腳下
  try { f4Add(d, 'lke', .03 * f4C(G.strikes || 0, 0, 2) + .0); f4Add(d, 'rke', .03 * f4C(G.strikes || 0, 0, 2)); } catch (e) { }      // 兩好球時膝蓋再彎一點
  if (!r._f4r) { r._f4r = 1; f4N('ready'); }
  return d;
}

{
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    try {
      if (r && p && F4.on && !window.__ff && f4OK()) {
        const a = r.anim; let d = null;
        if (a) {
          const nm = a.name;
          if (F4.ump && (nm === 'ump' || nm === 'point') && E.ump && E.ump === r) d = f4Ump(r, a, p);
          else if (F4.bat && (nm === 'swing' || nm === 'recover') && E.bat && E.bat.rig === r) d = f4Bat(r, a, p);
        } else if (F4.rdy) d = f4Ready(r, p);
        if (d) { const q = Object.assign({}, p); for (const k in d) q[k] = (q[k] || 0) + d[k]; p = q; }
      }
    } catch (e) { f4Err(e); }
    return _srp.call(this, r, p);
  };
}
;

/* >>>>>>>>>> FILE: 13zzzzzzzzzzzzzzz-fine5.js >>>>>>>>>> */
/* ===== 13zzzzzzzzzzzzzzz-fine5.js ｜ v1.6.82：捕手回傳球、投手接回傳、跑者回壘、打者出棒起跑、壘指導教練、板凳區隊友 =====
   純外觀層：疊加姿勢（包住 setRigPose）＋少量新動作（NT_ACT）＋板凳臨時人物；不改判定／球數／比分／動畫名稱；亂數用自己的 LCG；快轉與區網對戰略過。
   A. 捕手回傳球（捕手的 throw／dpflip）：從蹲姿站起、短臂快送、跨步、送完身體前壓、頭看投手；投手接回傳（P 的 catch）：手套舉起接、拿到球後轉頭查壘上跑者、手套搓球。
   B. 跑者回壘（折返跑）：頭轉向球、身體往壘包傾斜、手臂大幅擺動；接近壘包時前撲伸手（俯身觸壘）、塵土。
   C. 打者擊球後起跑：丟棒瞬間手臂甩開、頭追著球看前幾步、身體前壓蹬出；保送時輕鬆小跑（放鬆擺臂）。
   D. 壘指導教練：跑者折返時比「停」（雙手張開掌心向前）、一壘教練拍手之外加手勢；三壘教練追加「進壘」大圈手與「趴下」手勢；
   E. 板凳區隊友（攻方 4 人，臨時人物）：靠欄杆、雙手夾在欄杆上、拍手、抱頭嘆氣、得分時全體跳起、二好球時抓著欄杆探身、被三振搖頭。
   關閉：`F5.on=false`；單項 `F5.cat／F5.run／F5.coach／F5.bench=false`；localStorage cpbl2027.fine5=0。計數 `F5.n`；錯誤只印一次 `[f5]`。 */
'use strict';
const F5 = { on: true, cat: true, run: true, coach: true, bench: false, rs: 20271223, n: {}, _e: 0, mates: [], key: -1, last: {} };
try { if (localStorage.getItem('cpbl2027.fine5') === '0') F5.on = false; } catch (e) { }
const f5Err = e => { if (!F5._e) { F5._e = 1; console.error('[f5]', e); } };
const f5Rnd = () => { F5.rs = (Math.imul(F5.rs, 1664525) + 1013904223) >>> 0; return F5.rs / 4294967296; };
const f5OK = () => { try { return F5.on && typeof arOK === 'function' && arOK(); } catch (e) { return false; } };
const f5C = (v, a, b) => v < a ? a : v > b ? b : v;
const f5SS = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const f5W = (x, a, b, c, d) => f5SS((x - a) / Math.max(1e-6, b - a)) * (1 - f5SS((x - c) / Math.max(1e-6, d - c)));
const f5Add = (d, k, v) => { d[k] = (d[k] || 0) + v; };
const f5N = k => { F5.n[k] = (F5.n[k] || 0) + 1; };
const f5Face = (r, n, s) => { try { if (typeof faceEmote === 'function') faceEmote(r, n, s); } catch (e) { } };
const f5Puff = (x, z, k) => { try { dirtPuff(x, z, k); } catch (e) { } };
function f5Fielder(r) { try { const F = E.F || {}; for (const k in F) if (F[k] && F[k].rig === r) return F[k]; } catch (e) { } return null; }
function f5Runner(r) { try { return (E.runners || []).find(q => q.rig === r) || null; } catch (e) { return null; } }
function f5Yaw(r, x, z) { const p = r.root.position; let a = Math.atan2(x - p.x, z - p.z) - r.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); return f5C(a, -1.2, 1.2) * ((r.body && r.body.scale.x < 0) ? -1 : 1); }
function f5BallYaw(r) { try { return ballMesh.visible ? f5Yaw(r, ballMesh.position.x, ballMesh.position.z) : 0; } catch (e) { return 0; } }

/* ---------------- A. 捕手回傳球／投手接回傳 ---------------- */
function f5Throw(r, a, p) {
  const f = f5Fielder(r); if (!f || f.pos !== 'C') return null;
  const u = f5C(a.t / Math.max(.05, a.dur), 0, 1), d = {};
  const rise = f5W(u, 0, .25, .6, 1), snap = f5SS((u - .35) / .15) * (1 - f5SS((u - .75) / .2));
  f5Add(d, 'y', .16 * rise); f5Add(d, 'bx', -.2 * rise + .2 * snap); f5Add(d, 'lke', -.2 * rise);                // 從蹲姿站起
  f5Add(d, 'are', -.5 * snap); f5Add(d, 'arz', .2 * snap); f5Add(d, 'llx', -.2 * f5W(u, .15, .35, .7, .95));     // 短臂快送、跨步
  try { const P = E.F && E.F.P; if (P) f5Add(d, 'hy', f5Yaw(r, P.x, P.z) * .6); } catch (e) { }
  if (!a._f5) { a._f5 = 1; f5N('catcherReturn'); }
  return d;
}
function f5PCatch(r, a, p) {
  const f = f5Fielder(r); if (!f || f.pos !== 'P') return null;
  const u = f5C(a.t / Math.max(.05, a.dur), 0, 1), d = {};
  const chk = f5W(u, .55, .8, 1, 1.01), rub = f5W(u, .6, .75, 1, 1.01);
  try { const R = (E.runners || []).find(q => q.state === 'on'); if (R) f5Add(d, 'hy', f5Yaw(r, R.rig.root.position.x, R.rig.root.position.z) * .7 * chk); } catch (e) { }   // 查壘上跑者
  f5Add(d, 'ale', .35 * Math.sin(a.t * 13) * rub); f5Add(d, 'arx', .15 * Math.sin(a.t * 13 + 1) * rub); f5Add(d, 'bx', -.05 * rub);   // 手套搓球
  if (!a._f5) { a._f5 = 1; f5N('pitcherRecv'); }
  return d;
}

/* ---------------- B/C. 跑者 ---------------- */
function f5Run(r, p) {
  if (!(r.run > .1)) return null; const R = f5Runner(r); if (!R || R.state !== 'run') return null;
  const s = r._f5 || (r._f5 = { t: 0, ret: 0, st: 0, near: 0 }), d = {};
  if (R.dir < 0) {      // 回壘
    const lean = f5C(s.ret, 0, 1), near = f5W(1 - R.s, .75, .9, 2, 3);
    const by = f5BallYaw(r); f5Add(d, 'hy', by * .8 * lean);                                  // 頭轉向球
    f5Add(d, 'bz', .08 * lean * Math.sin(r.t * 5)); f5Add(d, 'bx', .1 * lean);
    f5Add(d, 'alx', -.25 * lean); f5Add(d, 'arx', -.25 * lean);
    if (R.s < .18) { f5Add(d, 'bx', .3); f5Add(d, 'alx', -.9); f5Add(d, 'arx', -.9); f5Add(d, 'y', -.06); if (!s.dv) { s.dv = 1; f5Puff(r.root.position.x, r.root.position.z, .6); f5N('runBackLunge'); } }   // 前撲伸手觸壘
  } else if (R.from === 0 && s.st < .5) {      // 打者擊球後起跑
    const k = 1 - f5SS(s.st / .5);
    f5Add(d, 'arx', -.5 * k * Math.max(0, Math.sin(s.st * 14))); f5Add(d, 'alx', .3 * k);    // 丟棒後手臂甩開
    f5Add(d, 'bx', .12 * k); f5Add(d, 'hy', f5BallYaw(r) * .7 * k);                           // 身體前壓、眼睛追球
    if (!s.go) { s.go = 1; f5N('batterBreak'); }
  }
  return d;
}

/* ---------------- D. 教練新動作（NT_ACT）與觸發 ---------------- */
if (typeof NT_ACT !== 'undefined') {
  const env = u => f5W(u, 0, .18, .82, 1);
  Object.assign(NT_ACT, {
    f5_stop: { dur: 1.6, face: 'shout', pose(r, a, u) { const k = env(u), w = Math.sin(a.t * 9) * .05; return { alx: -1.7 * k, arx: -1.7 * k, ale: .25 * k, are: .25 * k, alz: .8 * k + w, arz: -.8 * k - w, bx: -.08 * k, hx: -.06 * k, llx: -.15 * k }; } },
    f5_go: { dur: 1.4, face: 'shout', pose(r, a, u) { const k = env(u), c = a.t * 13; return { arx: -2.2 * k + Math.sin(c) * .5 * k, are: .4 * k, arz: -.6 * k, alx: -.6 * k, ale: 1.2 * k, bx: .12 * k, llx: -.25 * k, y: -.02 * k }; } },
    f5_down: { dur: 1.5, face: 'shout', pose(r, a, u) { const k = env(u), s = Math.sin(a.t * 10) * .25; return { alx: -1.0 * k + s * k, arx: -1.0 * k - s * k, ale: .1 * k, are: .1 * k, bx: .25 * k, y: -.1 * k, lke: .3 * k, rke: .3 * k }; } },
    f5_rail: { dur: 2.6, face: 'focus', pose(r, a, u) { const k = env(u), b = Math.sin(a.t * 1.8) * .01; return { bx: .28 * k, alx: -.75 * k, arx: -.75 * k, ale: 1.4 * k, are: 1.4 * k, alz: .1 * k, arz: -.1 * k, y: -.03 * k + b, hx: -.08 * k }; } },
    f5_clapb: { dur: 1.8, face: 'grin', pose(r, a, u) { const k = env(u), c = Math.abs(Math.sin(a.t * 11)); return { alx: -1.15 * k, arx: -1.15 * k, ale: 1.5 * k, are: 1.5 * k, alz: (.55 - .5 * c) * k, arz: -(.55 - .5 * c) * k, bx: .06 * k, y: c * .03 * k }; } },
    f5_groan: { dur: 2.0, face: 'frustrated', pose(r, a, u) { const k = env(u), sh = Math.sin(a.t * 6) * .18; return { alx: -2.35 * k, arx: -2.35 * k, ale: 2.0 * k, are: 2.0 * k, alz: .6 * k, arz: -.6 * k, hy: sh * k, bx: -.05 * k, hx: .1 * k }; } },
    f5_jump: { dur: 1.7, face: 'joyshout', pose(r, a, u) { const k = env(u), j = Math.abs(Math.sin(a.t * 6.5)); return { y: j * .6 * k, lke: .8 * j * k, rke: .8 * j * k, alx: -2.9 * k, arx: -2.9 * k, alz: .35 * k, arz: -.35 * k, ale: .2 * k, are: .2 * k, bx: -.08 * k }; } },
    f5_shake: { dur: 1.6, face: 'sigh', pose(r, a, u) { const k = env(u); return { hy: Math.sin(a.t * 7) * .5 * k, hx: .18 * k, bx: .12 * k, alx: .1 * k, arx: .1 * k, ale: .3 * k, are: .3 * k }; } }
  });
  if (typeof FX_ANIM !== 'undefined') for (const k in NT_ACT) if (/^f5_/.test(k)) FX_ANIM[k] = NT_ACT[k].face;
}
function f5CoachTick(dt) {
  if (!F5.coach || typeof FL === 'undefined' || !FL.coaches || !FL.coaches.length) return;
  for (const R of (E.runners || [])) {
    if (!R || R.state !== 'run' || R.dir >= 0 || R.sliding) continue;
    const c = FL.coaches.find(q => q.base === R.from); if (!c || c.rig.anim) continue;
    if (!c._f5c || c._f5c <= 0) { c._f5c = 2.2; c.rig.anim = { name: 'f5_stop', t: 0, dur: 1.6, opt: {} }; f5N('coachStop'); }
  }
  for (const c of FL.coaches) if (c._f5c > 0) c._f5c -= dt;
  const g3 = FL.coaches.find(q => q.base === 3);
  if (g3 && !g3.rig.anim && G.phase === 'inplay' && (E.runners || []).some(q => q.state === 'run' && q.dir > 0 && q.to === 4 && q.s < .4) && f5Rnd() < .004) { g3.rig.anim = { name: 'f5_go', t: 0, dur: 1.4, opt: {} }; f5N('coachGo'); }
}

/* ---------------- E. 板凳區隊友 ---------------- */
function f5BenchClear() { for (const m of F5.mates) { try { scene.remove(m.rig.root); if (typeof disposeRig === 'function') disposeRig(m.rig); } catch (e) { } } F5.mates.length = 0; }
function f5BenchBuild() {
  f5BenchClear(); const side = G.half, team = G.teams && G.teams[side]; if (!team || typeof makeChibi !== 'function') return;
  const st = teamStyle(side), sx = side === 1 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const rig = makeChibi({ jersey: st.jersey, pants: st.pants, cap: st.cap, belt: st.belt, helmet: false });
    const x = sx * (17.5 + i * 1.6), z = -9.5 + (i % 2) * .9; rig.root.position.set(x, 0, z); scene.add(rig.root); try { faceRig(rig, sx * 3, -1); } catch (e) { }
    F5.mates.push({ rig, next: 1 + f5Rnd() * 3, mood: 0 });
  }
  F5.key = (G.inning || 1) * 2 + (G.half || 0); F5.last = { outs: G.outs, sc: (G.score && G.score[side]) || 0, run: 0 };
}
function f5Act(m, name, dur) { if (m.rig.anim) return false; m.rig.anim = { name, t: 0, dur, opt: {} }; f5N('bench_' + name); return true; }
function f5BenchTick(dt) {
  if (!F5.bench || G.mode !== 'play') { if (F5.mates.length) f5BenchClear(); return; }
  const key = (G.inning || 1) * 2 + (G.half || 0); if (!F5.mates.length || F5.key !== key) f5BenchBuild(); if (!F5.mates.length) return;
  const side = G.half, sc = (G.score && G.score[side]) || 0, L = F5.last, runN = (G.on || []).filter(Boolean).length;
  if (sc > L.sc) { L.sc = sc; F5.mates.forEach((m, i) => { m.rig.anim = null; f5Act(m, 'f5_jump', 1.7 + i * .1); }); }
  else if (G.outs > L.outs) { const k = G.strikes >= 3; L.outs = G.outs; F5.mates.forEach(m => { if (f5Rnd() < .7) { m.rig.anim = null; f5Act(m, k ? 'f5_shake' : 'f5_groan', 1.8); } }); }
  else if (runN > L.run) F5.mates.forEach(m => { if (f5Rnd() < .8) { m.rig.anim = null; f5Act(m, 'f5_clapb', 1.8); } });
  L.run = runN; if (G.outs < L.outs) L.outs = G.outs;
  const two = G.strikes >= 2;
  for (const m of F5.mates) {
    try { rigStep(m.rig, dt); } catch (e) { m.rig.anim = null; }
    if (m.rig.anim) continue; m.next -= dt;
    if (m.next <= 0) { m.next = (two ? 1.5 : 3) + f5Rnd() * 4; const x = f5Rnd(); f5Act(m, two ? 'f5_rail' : x < .45 ? 'f5_rail' : x < .75 ? 'f5_clapb' : 'handsknee', two ? 2.6 : 2.0); if (m.rig.anim && m.rig.anim.name === 'handsknee') m.rig.anim.dur = 1.6; }
  }
}

/* ---------------- 掛入 ---------------- */
{
  const _srp = setRigPose;
  setRigPose = function (r, p) {
    try {
      if (r && p && F5.on && !window.__ff && f5OK()) {
        const a = r.anim; let d = null;
        if (a) {
          if (F5.cat && (a.name === 'throw' || a.name === 'dpflip')) d = f5Throw(r, a, p);
          else if (F5.cat && a.name === 'catch') d = f5PCatch(r, a, p);
        } else if (F5.run) d = f5Run(r, p);
        if (d) { const q = Object.assign({}, p); for (const k in d) q[k] = (q[k] || 0) + d[k]; p = q; }
      }
    } catch (e) { f5Err(e); }
    return _srp.call(this, r, p);
  };
  const _rs = rigStep;
  rigStep = function (r, dt) {
    try {
      const s = r._f5;
      if (s && dt > 0) { const R = f5Runner(r); const run = R && R.state === 'run' && r.run > .1; s.t += dt; s.ret = R && run && R.dir < 0 ? Math.min(1, s.ret + dt * 5) : Math.max(0, s.ret - dt * 4); if (run && R.dir > 0 && R.from === 0) s.st += dt; else if (!run) { s.st = 0; s.dv = 0; s.go = 0; } if (!R || R.dir > 0) s.dv = 0; }
      else if (!s && r.run > .1 && F5.run && f5OK() && f5Runner(r)) r._f5 = { t: 0, ret: 0, st: 0, near: 0 };
    } catch (e) { f5Err(e); }
    return _rs.apply(this, arguments);
  };
  const _ur = updateRunners;
  updateRunners = function (dt) {
    const res = _ur.apply(this, arguments);
    try { if (f5OK()) { f5CoachTick(dt); f5BenchTick(dt); } else if (F5.mates.length) f5BenchClear(); } catch (e) { f5Err(e); }
    return res;
  };
}
;
