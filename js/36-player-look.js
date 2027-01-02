/* 36-player-look.js ｜ 球員風格：可愛版（原版）／寫實版，設定面板「🧢 球員風格」切換。
   v1.17.0 寫實版外觀整個換成 35-real-body.js 的雕塑人體（骨架蒙皮）；本檔負責「每幀姿勢」：讀原版骨架與動作進度 → 真人比例的關節位置。
   原骨架照常做判定（只是移到 layer 31 不畫）。網址 ?look=real／cute 可臨時指定；設定存在 localStorage cpbl_look2 */
(function () {
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof makeChibi !== 'function' || !window.REALBODY) return;
  const RB = window.REALBODY;
  let look = 'cute'; try { look = localStorage.getItem('cpbl_look2') || look; } catch (e) { }
  const q = /[?&]look=(real|cute)/.exec(location.search); if (q) look = q[1];
  const mk = makeChibi; makeChibi = function (o) { const r = mk.apply(this, arguments); r.root.userData.rig = r; r._o = o; return r; };
  const D2R = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), UP = V(0, 1, 0), live = new Map(), cache = {};
  const hex = m => '#' + (m && m.color ? m.color.getHexString() : 'ffffff'), hashS = s => { let n = 2166136261; for (const ch of String(s)) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0; return n; }, lumH = h => { const c = new THREE.Color(h); return .3 * c.r + .59 * c.g + .11 * c.b; };
  const skinTone = h => { const c = new THREE.Color(h), a = {}; c.getHSL(a); c.setHSL(a.h, a.s * (a.l > .45 ? .74 : .82), a.l * .985); return '#' + c.getHexString(); };      // 膚色降飽和，陽光下不會偏橘
  // 共用：實戰用球、球棒（木紋）
  const mkTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
  const seamTex = mkTex(512, 256, (g, w, h) => { g.fillStyle = '#f2eee3'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(120,100,70,.05)' : 'rgba(255,255,255,.12)'; g.fillRect((i * 97) % w, (i * 57) % h, 3, 3); } const y = u => h / 2 + h * .29 * Math.sin(u / w * Math.PI * 4); g.strokeStyle = 'rgba(120,30,30,.35)'; g.lineWidth = 2; g.beginPath(); for (let u = 0; u <= w; u += 4) g[u ? 'lineTo' : 'moveTo'](u, y(u)); g.stroke(); g.strokeStyle = '#b81f2b'; g.lineWidth = 4; g.lineCap = 'round'; for (let u = 4; u < w; u += 13) { const s = Math.cos(u / w * Math.PI * 4) > 0 ? 1 : -1; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(u, y(u)); g.lineTo(u + 6, y(u) + k * 13 - s * 2); g.stroke(); } } });
  const ballGeo = new THREE.SphereGeometry(.0375, 22, 16), ballMat = new THREE.MeshPhongMaterial({ map: seamTex, specular: 0x333333, shininess: 22 }); ballMat.userData.hdM = 1;
  const batGeo = new THREE.LatheGeometry([[0, 0], [.018, .0005], [.0245, .004], [.0255, .010], [.0235, .016], [.0155, .024], [.0128, .036], [.0125, .16], [.0130, .30], [.0155, .40], [.0205, .49], [.0270, .57], [.0318, .645], [.0332, .72], [.0332, .80], [.0318, .835], [.0270, .852], [.0180, .858], [.0120, .853], [0, .850]].map(q => new THREE.Vector2(q[0], q[1])), 22);
  const batTexs = {}, batTex = c => batTexs[c] || (batTexs[c] = mkTex(128, 512, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const x = (i * 37.7) % w; g.strokeStyle = i % 3 ? 'rgba(60,30,8,' + (.05 + (i % 5) * .025) + ')' : 'rgba(255,230,190,.09)'; g.lineWidth = .6 + (i % 4) * .5; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 7 * Math.sin(i), h * .3, x - 9 * Math.cos(i * 2), h * .65, x + 5 * Math.sin(i * 3), h); g.stroke(); }
    const Y = v => h * (1 - v); g.fillStyle = '#17171a'; g.fillRect(0, Y(.42), w, Y(.20) - Y(.42)); for (let y = Y(.42); y < Y(.20); y += 7) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, y, w, 1.4); } g.fillStyle = 'rgba(20,12,6,.72)'; g.fillRect(w * .18, Y(.70), w * .24, 26); g.fillStyle = 'rgba(245,225,180,.85)'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.fillText('CPBL', w * .30, Y(.70) + 18); }));
  const NOP = function () { };
  function build(r) {
    const o = r._o || {}, hide = [], shoes = [], vis = r.vis || {}, pl = o.pl || {};
    r.root.traverse(m => { if (!m.isMesh && !m.isSprite) return; if (m.geometry === GEO.shoe) shoes.push(m); let p = m, isBat = false; while (p && p !== r.root) { if (p === r.bat) isBat = true; p = p.parent; } if (!isBat && m.geometry !== shadowGeo) hide.push(m); });
    if (shoes.length < 2 || !r.armL || !r.legL) return null;
    const key = pl.name || o.num || 'x' + r.root.id, H = hashS('real:' + key), suit = !!pl.suit, team = suit || o.ump ? null : typeof ldTeam === 'function' ? ldTeam(o) : null, jersey = suit ? '#1a2030' : vis.outfit || !o.jersey ? hex(r.torso.material) : o.jersey, cap = o.cap || jersey, isUmp = !!o.ump || (!team && jersey === '#1a1a22');
    const far = (a, b) => Math.abs(lumH(a) - lumH(b)) > .16, trim = team ? (jersey === team.c1 ? (far(team.c2, jersey) ? team.c2 : team.cap) : far(team.c1, jersey) ? team.c1 : cap) : isUmp ? '#3a3a44' : far(cap, jersey) ? cap : lumH(jersey) > .5 ? '#2a2c36' : '#e8e6e0';
    const U = hashS('under:' + key), under = [null, '#ecebe6', '#1a1b20', cap, null][U % 5];
    const P = RB.make(r, { seed: H || 1, vis, skin: skinTone((vis && vis.skin) || '#d79e72'), jersey, pants: suit ? '#171c29' : o.pants || '#f2f2f2', trim, cap, belt: suit ? '#101014' : isUmp || !team ? '#1b1b20' : lumH(cap) < .55 ? cap : '#1b1b20', sock: isUmp || suit ? '#15151a' : lumH(cap) > .8 ? trim : cap, sock2: (U >> 4) % 3 === 0 ? '#f0efea' : '',
      shoe: suit || isUmp ? '#121216' : hex(shoes[0].material), glove: hex(r.glove && r.glove.material || { color: new THREE.Color('#8a5a2a') }), num: isUmp || suit ? '' : String(pl.num ?? pl.no ?? o.num ?? ''), name: isUmp || suit || pl.isCoach ? '' : String(pl.name || '').slice(0, 12), word: team && !o.catcher ? team.short : '', team: team ? Object.assign({ icon: (TEAMS.find(t => t.id === team.id) || {}).icon }, { id: team.id, short: team.short }) : null,
      suit, ump: isUmp, catcher: !!o.catcher, helmet: !!o.helmet, bare: !!o.bare || suit, high: !suit && !isUmp && H % 5 < 2, stripe: (H >> 5) % 4 !== 0 || !!team, under: suit ? null : o.catcher && !under ? '#1a1b20' : under, underOne: (U >> 6) % 3 === 0, band: vis.wristband ? 1 + (U >> 8) % 3 : 0, acc: typeof vis.accCol === 'string' ? vis.accCol : trim, gloves: o.bat || o.helmet ? [['#1b1c21', '#ecebe6'], ['#ecebe6', cap], [cap, '#ecebe6'], ['#1b1c21', cap]][(H >> 7) % 4] : null });
    const root = P.root, mk = (g, m, p) => { const e = new THREE.Mesh(g, m); e.castShadow = e.receiveShadow = true; e.userData.hdS = 1; (p || root).add(e); return e; };
    const keepM = new Set(shoes); if (r.glove) r.glove.traverse(m => keepM.add(m));
    for (const m of hide) { m.layers.set(31); if (!m.children.length && !keepM.has(m)) m.updateMatrixWorld = NOP; }      // 藏起來的原版零件不必逐幀重算矩陣（鞋、手套、球棒仍要，姿勢會讀它們）
    const blob = r.root.children.find(m => m.geometry === shadowGeo); if (blob && !blob.userData.rs) { blob.userData.rs = blob.scale.x; blob.scale.multiplyScalar(.62); }      // 腳下假影縮成真人大小
    const d = { P, root, gx: 0, gy: 0, tired: 0, faced: 0, acc: 0, turn: 0, head0: null, bp: 0, hipY: null, hipV: 0, head: P.head, hide, fc: { seed: P.F.seed }, belly: vis.belly || 0, aw: 1 + ((vis.aw || 1) - 1) * .85, lw: 1 + ((vis.lw || 1) - 1) * .8, w: 1 + ((vis.w || 1) - 1) * .62 + (vis.belly || 0) * .10, hy: null, cy: 0, lead: 0, s: {}, t: performance.now(), n: Math.random() * 30 | 0, fp: [0, 0], wb: [0, 0],
      arms: [{ src: r.armL }, { src: r.armR }], hand: P.hands.map(h => { const b = mk(ballGeo, ballMat, h.h); b.visible = false; return { h: h.h, ball: b, curl: .35, shut: .3 }; }), legs: [r.legL, r.legR].map((src, i) => ({ src, shoe: shoes.find(x => { let p = x; while (p && p !== src) p = p.parent; return p; }) || shoes[i] })) };
    if (vis.necklace && !isUmp && !suit) { const g = new THREE.TorusGeometry(1, .032, 5, 30), m = new THREE.MeshPhongMaterial({ color: 0xd8b350, specular: 0xfff2b0, shininess: 90 }); P.own.push(g, m); d.chain = mk(g, m); d.chain.scale.set(.070, .088, .05); }
    if (r.bat) { const m = new THREE.MeshPhongMaterial({ map: batTex(['#c89a5c', '#b47c42', '#2a211c', '#d4b07a'][(H >> 9) % 4]), specular: 0x6a5a48, shininess: 52 }); m.userData.hdM = 1; P.own.push(m); d.bat = mk(batGeo, m); r.bat.traverse(m => { if (m.isMesh && m.layers.mask === 1) { m.layers.set(31); d.hide.push(m); } }); }
    live.set(r, d); return d;
  }
  // 兩段式 IK
  function ik(a, t, l1, l2, pole) {
    const d = t.clone().sub(a); let L = d.length() || 1e-4; const n = d.divideScalar(L), k = Math.max(1, L / ((l1 + l2) * .995)); l1 *= k; l2 *= k;
    L = Math.max(L, Math.abs(l1 - l2) + 1e-3); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(); return a.clone().addScaledVector(n, x).addScaledVector(p, h);
  }
  const reach = (a, t, m) => { const v = t.clone().sub(a); return v.length() > m ? v.setLength(m).add(a) : t; };      // 超過臂長／腿長就收回，不拉長四肢
  // 寫實動作：依原版動作名稱與進度 u 做關鍵影格；座標 (投球手側, 高, 朝目標)
  const ease = x => x * x * (3 - 2 * x);
  /* v2.2.0 步態引擎：走／慢跑／衝刺三組關節角度（大腿、膝蓋，度）依速度混合。
     著地期：前腳掌固定在地上，髖部從上方通過（不滑步）；擺盪期：蹬地→腳跟收向臀部→抬膝→小腿前伸→下踩。
     步頻依真人範圍（走 1.9、慢跑 2.8、衝刺 4.6 步／秒），步幅＝速度÷步頻。sw：[擺盪進度, 大腿角, 膝角]；td／to：著地點、離地點（相對髖部，身高 1.9 m 座標） */
  const GAIT = [
    { sw: [[0, -22, 30], [.24, -6, 62], [.5, 17, 62], [.76, 29, 26], [1, 24, 4]], td: .36, to: -.40, arm: .34, el: .42, hip: .945, bob: -.016 },
    { sw: [[0, -21, 20], [.16, -14, 66], [.34, 8, 98], [.54, 31, 88], [.72, 41, 54], [.87, 34, 22], [1, 23, 12]], td: .26, to: -.42, arm: .66, el: 1.45, hip: .935, bob: .030 },
    { sw: [[0, -27, 20], [.12, -22, 76], [.27, 4, 120], [.42, 37, 126], [.57, 64, 100], [.70, 69, 68], [.84, 49, 30], [1, 29, 18]], td: .28, to: -.50, arm: 1.02, el: 1.62, hip: .935, bob: .036 }];
  const pkey = (K, u) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const a = K[i - 1], b = K[i], z = K[i - 2] || a, c = K[i + 1] || b, h = b[0] - a[0], t = Math.max(0, Math.min(1, (u - a[0]) / h)), t2 = t * t, t3 = t2 * t, o = [0, 0];
    for (let n = 1; n < 3; n++) { const m0 = (b[n] - z[n]) / (b[0] - z[0]) * h, m1 = (c[n] - a[n]) / (c[0] - a[0]) * h; o[n - 1] = (2 * t3 - 3 * t2 + 1) * a[n] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[n] + (t3 - t2) * m1; } return o; };
  const cadence = v => v < 1.6 ? 1.9 * Math.sqrt(Math.max(.1, v) / 1.6) : v < 4.5 ? 1.9 + (v - 1.6) * .33 : Math.min(4.9, 2.857 + (v - 4.5) * .30);
  /** 一隻腳在步伐週期 q（0～1，0＝著地）的位置：{z 腳踝前後, y 腳踝高, pt 腳尖下壓角, g 是否踩地} */
  function gaitLeg(g, q, amp, st0, hipY) {
    const mixK = f => f(g.a) + (f(g.b) - f(g.a)) * g.k, td = mixK(x => x.td) * amp, to = mixK(x => x.to) * amp, off = .78 - .22 * (1 - Math.min(1, amp)), J = hipY - .04;
    const ground = s => { const pt = s < .1 ? -.10 * (1 - s / .1) * Math.min(1, amp) : off * ease(Math.max(0, (s - .42) / .58)), ball = td + .125 + (to + .09 - td - .125) * s, cp = Math.cos(pt), sp = Math.sin(pt), fz = ball - .125 * cp, fy = Math.max(0, sp) * .125; return { z: fz + sp * .09, y: fy + cp * .09, pt, g: 1 }; };
    if (q < st0) return ground(q / st0);
    const w = (q - st0) / (1 - st0), A = pkey(g.a.sw, w), B = pkey(g.b.sw, w), th0 = A[0] + (B[0] - A[0]) * g.k, kn0 = A[1] + (B[1] - A[1]) * g.k, fk = (a, k) => { const t = a * amp * D2R, n = (a * amp - k * (.35 + .65 * amp)) * D2R; return [.455 * Math.sin(t) + .445 * Math.sin(n), J - .455 * Math.cos(t) - .445 * Math.cos(n), -n]; };
    const p = fk(th0, kn0), a0 = pkey(g.a.sw, 0), b0 = pkey(g.b.sw, 0), a1 = pkey(g.a.sw, 1), b1 = pkey(g.b.sw, 1), e0 = fk(a0[0] + (b0[0] - a0[0]) * g.k, a0[1] + (b0[1] - a0[1]) * g.k), e1 = fk(a1[0] + (b1[0] - a1[0]) * g.k, a1[1] + (b1[1] - a1[1]) * g.k), G0 = ground(1), G1 = ground(0), k0 = 1 - ease(Math.min(1, w / .3)), k1 = ease(Math.max(0, (w - .7) / .3));      // 頭尾對齊著地姿勢，離地與落地都連續
    const plant = .22 * (1 - ease(Math.min(1, w / .45))) - .14 * ease(Math.min(1, w / .5)), pr = p[2] + plant;
    return { z: p[0] + (G0.z - e0[0]) * k0 + (G1.z - e1[0]) * k1, y: Math.max(.10, p[1] + (G0.y - e0[1]) * k0 + (G1.y - e1[1]) * k1), pt: Math.max(-.28, Math.min(2.0, pr + (G0.pt - (e0[2] + .22)) * k0 + (G1.pt - (e1[2] - .14)) * k1)), g: 0 };
  }
  // 這些動作自己會安排雙腳，不套步態
  const OWNLEG = /dive|slide|fall|^down|hbp|writhe|jump|climb|leap|crouch|cset|kneel|tagsweep|fbstretch|swing|bunt|^ko|^cel|^cl_|^ct_|rosin|sit|trip|stumble|tumble|roll|hop|bounce|stance|recover|^bk_|handsknee|warp/i;
  // 動作進度：揮棒有 warp（按下→擊球固定在 0.5），必須用同一套換算，身體才會和球棒同步
  const prog = a => !a || !(a.dur > 0) ? 0 : a.warp ? (a.t < a.warp ? a.u0 + (.5 - a.u0) * a.t / a.warp : Math.min(1, .5 + .5 * (a.t - a.warp) / Math.max(.01, a.dur - a.warp))) : Math.min(1, a.t / a.dur);
  function key(K, u) { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const a = K[i - 1], b = K[i], z = K[i - 2] || a, c = K[i + 1] || b, h = b[0] - a[0] || 1, t = Math.max(0, Math.min(1, (u - a[0]) / h)), t2 = t * t, t3 = t2 * t;
    return a.map((v, n) => { const m0 = z === a ? 0 : (b[n] - z[n]) / (b[0] - z[0]) * h, m1 = c === b ? 0 : (c[n] - v) / (c[0] - a[0]) * h; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[n] + (t3 - t2) * m1; }); }
  // u, 側身量, 髖高, 髖前移, 前傾, 前腳x y z, 軸腳x y z, 投球手x y z, 手套x y z
  // v1.16.28：依投球力學調整——跨步約身高 75~80%、著地重心下沉、前導腳撐直、出手軀幹前傾、軸腳跟進
  // v1.16.31：依動作分析圖（抬膝併手→雙臂平舉著地→手肘與肩同高加速→前傾出手→軸腳後揚）
  const PITCH = [
    [0, 1, .985, 0, .04, -.02, 0, .17, .02, 0, -.17, .02, 1.22, .22, -.02, 1.24, .22],
    [.16, 1.08, .995, -.02, 0, -.02, .34, .14, .03, 0, -.1, .04, 1.38, .2, -.02, 1.38, .21],
    [.29, 1.15, .99, -.05, -.02, -.02, .88, .14, .03, 0, -.08, .08, 1.36, .15, 0, 1.36, .18],
    [.42, 1, .82, .34, 0, -.05, .22, .92, .05, 0, -.1, .3, 1.16, -.18, -.12, 1.34, .78],
    [.52, .85, .72, .62, .03, -.08, 0, 1.32, .05, 0, -.05, .24, 1.54, .02, -.16, 1.44, 1.2],
    [.58, .3, .74, .76, .18, -.08, 0, 1.32, .06, .04, .04, .5, 1.74, .46, -.2, 1.22, 1.02],
    [.63, 0, .77, .9, .62, -.08, 0, 1.32, .12, .2, .14, .3, 1.7, 1.38, -.18, 1.12, 1.02],
    [.78, -.3, .76, 1.02, .84, -.08, 0, 1.32, .24, .58, .66, -.36, .58, 1.46, -.3, .98, .9],
    [1, -.15, .86, 1.0, .34, -.1, 0, 1.32, .24, 0, 1.18, -.05, .85, 1.36, -.28, .95, 1.22]];
  const THROW = [      // v1.16.41：墊步→大跨步→手肘上提→出手前壓→軸腳跟進
    [0, .9, .9, 0, .08, -.06, .03, .28, .1, 0, -.16, .2, 1.3, .12, -.08, 1.3, .3],
    [.16, 1.05, .86, .08, .04, -.08, .2, .5, .08, .06, .06, .42, 1.42, -.22, -.14, 1.36, .55],
    [.32, .75, .78, .3, .08, -.1, 0, .98, .12, 0, -.14, .55, 1.7, -.2, -.18, 1.38, .85],
    [.5, 0, .8, .52, .42, -.1, 0, .98, .14, .08, -.06, .24, 1.66, .98, -.24, 1.12, .55],
    [.72, -.3, .77, .66, .66, -.1, 0, .98, .24, .3, .42, -.22, .82, 1.12, -.3, 1, .46],
    [1, -.2, .86, .74, .34, -.12, 0, .98, .22, 0, .78, -.1, .84, .96, -.26, 1.02, .5]];
  // v2.0.0 揮棒關鍵影格（打者座標：f 朝投手、s 朝本壘板、y 高；棒頭方位 θ：0＝朝本壘板、+90＝朝投手；φ 仰角；胸、髖轉角同 θ 定義）
  // 引棒→棒頭放平（lag）→髖先胸後→擊球點伸展→延伸過球→繞過前肩收棒
  const SWING = [
    [.22, -.24, .16, 1.40, -112, 52, -14, 0], [.34, -.22, .22, 1.28, -100, 22, -4, 32], [.42, -.06, .36, 1.10, -62, 2, 22, 60], [.50, .12, .44, .98, 6, -10, 50, 80],
    [.56, .30, .40, 1.06, 62, 0, 74, 87], [.64, .36, .12, 1.28, 125, 16, 96, 93], [.74, .20, -.10, 1.46, 185, 14, 112, 97], [.86, .10, -.14, 1.47, 222, -14, 116, 97], [1, .10, -.10, 1.32, 214, -6, 98, 90]];
  function swingAt(u, O, pp, K) {      // 回傳 { w 權重, pd, sd, f, s, y, dir, chest, hips }
    const pd = V(pp.x - O.x, 0, pp.z - O.z).normalize(), sd = V(-pd.z, 0, pd.x); if (sd.x * -Math.sign(O.x || 1) < 0) sd.multiplyScalar(-1);
    const k = key(K || SWING, Math.max(.22, u)), th = k[4] * D2R, ph = k[5] * D2R, c = Math.cos(ph), at = a => pd.clone().multiplyScalar(Math.sin(a * D2R)).addScaledVector(sd, Math.cos(a * D2R));
    return { w: ease(Math.max(0, Math.min(1, (u - .22) / .07))) * (1 - ease(Math.max(0, Math.min(1, (u - .93) / .07)))), pd, sd, k, dir: at(k[4]).multiplyScalar(c).add(V(0, Math.sin(ph), 0)).normalize(), chest: k[6] === undefined ? null : at(k[6]), hips: k[7] === undefined ? null : at(k[7]) };
  }
  function motion(c) {
    const { an, u, P, feet, lead, T, G0, sideOf } = c, out = {};
    const put = v => { out.hip = P(0, v[2], v[3]); out.lean = v[4]; out.turn = v[1]; feet[lead] = P(v[5], Math.max(0, v[6]), v[7]); feet[1 - lead] = P(v[8], Math.max(0, v[9]), v[10]); const tp = P(v[11], v[12], v[13]), gp = P(v[14], v[15], v[16]); out.h = i => (i === T ? tp : gp).clone(); out.pole = i => /pitch|windup/.test(an) && u > .44 && u < .68 ? P(i === T ? 1 : -1, i === T ? .25 : -.1, -.15).sub(P(0, 0, 0)) : i === T && v[12] > 1.35 ? P(1, .4, -.6).sub(P(0, 0, 0)) : null; };      // 著地～出手：手肘外展、與肩同高
    if (/pitch|windup/.test(an)) put(key(PITCH, u));
    else if (c.set) put(PITCH[0]);
    else if (/throw/.test(an)) put(key(THROW, u));
    else if (/pickup/.test(an)) { const k = Math.sin(Math.PI * Math.min(1, u * .9 + .1)); out.hip = P(0, .94 - .4 * k, 0); out.lean = .2 + .75 * k; feet[lead] = P(-.2, 0, .3); feet[1 - lead] = P(.24, 0, -.12); const low = P(-.06, .9 - .82 * k, .25 + .33 * k); const B = c.B && u < .65 && Math.hypot(c.B.x, c.B.z) < 1.1 ? c.B : null; if (B) low.lerp(B, ease(Math.min(1, u / .35))); out.h = i => low.clone().add(P(i === T ? .12 : 0, i === T ? .06 : 0, 0).sub(P(0, 0, 0))); }
    else if (c.ready || /catch/.test(an)) { const got = /catch/.test(an) ? ease(Math.max(0, Math.min(1, (u - .45) / .4))) : 0, low = c.ready ? 1 : .35; out.hip = P(0, .94 - .16 * low, -.03 * got); out.lean = .12 + .38 * low - .1 * got; feet[lead] = P(-.27, 0, .1); feet[1 - lead] = P(.27, 0, -.04);
      if (c.ready) out.h = i => P(i === T ? .16 : -.16, .62, .44);
      else if (G0) out.h = i => { const g = G0.clone().lerp(P(-.08, 1.2, .25), got); if (i === T) g.add(P(.14, -.03, -.02).sub(P(0, 0, 0))); return g; }; }
    return out;
  }
  // 寫實表情層：在原版表情上疊加情緒、眨眼、眼球微跳
  const MOOD = { pain: { lu: .7, bA: -.55, bY: -.2, mT: .8, mO: .35, mC: -.4 }, rage: { bA: .7, bY: -.4, mO: .5, mT: .8, mC: -.4, ew: .2 }, joy: { mC: .55, mO: .55, mT: .6, bY: .4 }, grit: { bA: .5, bY: -.35, lu: .2, mO: .32, mT: .75 }, catch: { bY: .2, mO: .14, ew: .15 }, laugh: { mC: .85, mO: .7, mT: .8, ll: .55, bY: .35 }, shout: { mO: .9, mT: .7, bY: .2, bA: .25, ew: .2 }, smirk: { mC: .4, mS: .8, bK: .6, lu: .12 }, relief: { lu: .6, mO: .25, mR: .5, bY: .35, bA: -.25, mC: .15 }, dismay: { bA: -.7, bY: .3, mC: -.45, mO: .15, lu: .2 }, gasp: { ew: .6, bY: .7, mO: .5, mR: .6 }, fume: { bA: .8, bY: -.35, mC: -.4, mT: .5, mO: .12, lu: .25 }, squint: { lu: .48, ll: .5, bY: -.3, bA: .2, mC: -.1, mO: .08, mT: .3 }, chat: { talk: .5, mC: .25, bY: .15 }, wince: { lu: .6, ll: .4, bA: -.35, mT: .7, mO: .2 }, focus: { lu: .22, ll: .2, bY: -.2, bA: .22, mC: -.06 }, run: { mO: .36, mT: .45, bA: .25, bY: -.15 } };
  const IDLE = [{}, {}, { mC: .22, ll: .15 }, { mC: -.12 }, { bY: .28 }, { lu: .18, ll: .25, bY: -.12 }, { talk: .16, mC: .08 }, { bA: -.25, mC: -.1 }, { mC: .3, ll: .25, bY: .1 }, { lu: .3, ll: .35, bA: .15 }, { mR: .5, mO: .12 }, { mS: .5, bK: .4 }, { bY: .35, ew: .15 }];
  function mood(d, fx, an, u, sprint, focus, now, dt) {
    const sd = d.fc.seed, t = now / 1000 + sd, amp = .62 + .26 * Math.abs(Math.sin(sd * 7.13));
    const T = MOOD[an] ? MOOD[an] : /pain|hbp|writhe/i.test(an) ? MOOD.pain : /sad/.test(an) ? { bA: -.5, mC: -.3, lu: .25 } : /rage|angry|bk_/i.test(an) ? MOOD.rage : /joy|cheer|fist/i.test(an) ? MOOD.joy : /swing|dive|slide/i.test(an) || (/pitch|throw/i.test(an) && u > .4 && u < .85) ? MOOD.grit : /catch|pickup/i.test(an) ? MOOD.catch : sprint ? MOOD.run : focus ? MOOD.focus : IDLE[Math.floor(Math.abs(Math.sin(Math.floor(t / 3.4) * 91.7 + sd)) * 997) % IDLE.length];
    const P = Object.assign({}, fx && fx.P), m = d.md || (d.md = {});
    for (const k of ['lu', 'll', 'ew', 'bY', 'bA', 'mO', 'mC', 'mT', 'mR', 'mS', 'bK', 'talk']) { m[k] = (m[k] || 0) + ((T[k] || 0) * amp - (m[k] || 0)) * Math.min(1, dt * (T === MOOD.pain || T === MOOD.grit ? 12 : 4.5)); P[k] = (P[k] || 0) + m[k]; }
    if (focus && !an && t % 5.5 < .7) { const e = Math.sin(Math.PI * (t % 5.5) / .7); P.mO += .16 * e; P.mR += .55 * e; }      // 出手／打擊前吐一口氣
    d.bk = (d.bk === undefined ? Math.random() * 3 : d.bk) - dt; if (d.bk < -.15) d.bk = Math.random() < .18 ? .12 : 1.6 + Math.random() * (focus ? 5 : 3.2);
    const blink = d.bk < 0 ? Math.sin(Math.PI * -d.bk / .15) : 0;
    return { P, base: (fx && fx.base) || {}, blink: Math.max(blink, (fx && fx.blink) || 0), gx: fx ? fx.gx : 0, gy: fx ? fx.gy : 0, tgy: fx ? fx.tgy : 0 };
  }
  function idleMood(d, now, bat) { const w = WX(); if (w.rain > .3 || (w.wind > 6 && Math.sin(now / 2100 + d.fc.seed) > 0)) return 'squint'; if (!bat && Math.sin(now / 3900 + d.fc.seed * 7) > .86) return 'chat'; return ''; }
  // 待機動作抽籤：天氣會影響（雨天抹臉、強風壓帽、大熱天擦汗、陽光刺眼時遮光）
  const WX = () => { const g = typeof G !== 'undefined' ? G : {}, out = g.wxOn && g.wx && !g.wx.dome && !g.wx.off; return { rain: out ? g.rain || 0 : 0, wind: out ? g.wx.spd || 0 : 0, hot: out && /hot|scorch/.test(g.wxScen || ''), sun: out && !g.night && (g.cloud || 0) < .35 }; };
  function idleKind(n) { const r = k => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, w = WX(); if (w.rain > .2 && r(1) < .5) return r(2) < .5 ? 6 : 0; if (w.wind > 5 && r(1) < .4) return 0; if (w.hot && r(1) < .45) return r(2) < .6 ? 6 : 12; if (w.sun && r(1) < .18) return 8; return Math.floor(r(3) * 13); }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  let nearN = 0, nearC = 0;      // 同時啟用立體五官的人數（上限約 4 人，避免中距離時過載）
  const FR = new THREE.Frustum(), BS = new THREE.Sphere(new THREE.Vector3(), 2.2);
  function pose(r, d) {
    d.root.visible = shown(r.root); if (!d.root.visible) { if (E._hb === r && typeof ballMesh !== 'undefined') { ballMesh.traverse(m => m.layers.set(0)); E._hb = null; } return; }
    if (++d.n % 30 === 0) r.root.traverse(m => { if ((m.isMesh || m.isSprite) && m.geometry !== shadowGeo && m.layers.mask === 1) { let p = m; while (p && p !== r.bat) p = p.parent; if (!p) { m.layers.set(31); d.hide.push(m); } } });
    const S = r.root.scale.y, O = r.root.position;
    d.root.position.copy(O); d.root.scale.setScalar(S);
    if (d.n > 40 && E._hb !== r) {      // 省效能：畫面外每 5 幀、很遠每 2 幀才重算姿勢（位置仍逐幀跟上）
      BS.center.set(O.x, O.y + S, O.z); const every = !FR.intersectsSphere(BS) ? 5 : d.P.lod === 2 ? 2 : 1; if (every > 1 && (d.n + r.root.id) % every) { d.root.updateMatrixWorld(true); return; }
    }
    const now = performance.now(), RP = typeof ABSCAM !== 'undefined' && ABSCAM.pose ? ABSCAM.pose(r) : null, rdt = RP ? RP.dt : Math.min(.25, (now - d.t) / 1000), dt = Math.min(.05, rdt); d.t = now;
    if (RP && RP.cut) { d.s = {}; d.last = null; d.hy = d.cy = null; d.hipY = null; d.hipV = 0; d.head0 = null; d.acc = d.turn = 0; d.tr = 0; } else if (!RP && d.rp) { d.s = {}; d.last = null; } d.rp = !!RP;      // 換鏡頭／回放結束：從乾淨的姿勢開始，不殘留上一個鏡頭的彈簧
    const w = (o, x, y, z) => o.localToWorld(V(x, y, z)).sub(O).divideScalar(S);
    const sm = (k, v, rate) => {      // v1.16.15：臨界阻尼彈簧（速度連續、有起步與收勢，不會一格就衝到新姿勢）
      const p = d.s[k]; if (!p || p.distanceTo(v) > 1.2) { d.s[k] = v.clone(); return v.clone(); }
      const fast = /swing|pitch|throw|catch|dive/i.test(r.anim ? r.anim.name : ''), om = (rate || 30) * (fast ? 2.2 : 1.25), ex = Math.exp(-om * dt), vel = p.vel || (p.vel = new THREE.Vector3());
      const x = p.clone().sub(v), tmp = vel.clone().addScaledVector(x, om).multiplyScalar(dt);
      vel.addScaledVector(tmp, -om).multiplyScalar(ex); p.copy(v).add(x.add(tmp).multiplyScalar(ex)); return p.clone(); };
    const b0 = w(r.body, 0, 0, 0), bf = w(r.body, 0, 0, 1).sub(b0).normalize(), bu = w(r.body, 0, 1, 0).sub(b0).normalize(), yaw = Math.atan2(bf.x, bf.z), upright = (bu.y > .3 && !/dive|slide|^down|hbpPain|writhe|fall|^ko/.test(r.anim ? r.anim.name : '') || /pickup|throw|pitch/.test(r.anim ? r.anim.name : '')) && !(r.anim && /slide/.test(r.anim.name));      // v1.16.43：彎腰（喊痛／低頭／扶膝）仍是站姿，不再翻倒
    if (d.hy === null) d.hy = d.cy = yaw;
    d.hy += wrap(yaw - d.hy) * Math.min(1, dt * 30); d.cy += wrap(yaw - d.cy) * Math.min(1, dt * 14);      // 髖先轉、肩後到
    const run = r.run > .1, hasBat = r.bat && shown(r.bat), breathe = Math.sin(d.bp + d.root.id) * (1 + d.tired * 2.2);
    const raw = d.legs.map(l => w(l.shoe, 0, 0, 0)), mid = raw[0].clone().add(raw[1]).multiplyScalar(.5);
    const feet = raw.map((f, i) => { const x = mid.x + (f.x - mid.x) * (run ? 1.1 : 1.7), z = mid.z + (f.z - mid.z) * (run ? 1.6 : 1.7); return sm('f' + i, V(x, Math.max(0, (f.y - .08) * 1.6), z)); });
    const mx = d.last ? r.root.position.x - d.last.x : 0, mz = d.last ? r.root.position.z - d.last.z : 0, v0 = d.v || 0;
    const moved = d.last ? Math.hypot(r.root.position.x - d.last.x, r.root.position.z - d.last.z) / S : 0; d.last = { x: r.root.position.x, z: r.root.position.z };
    if (RP) { if (RP.v != null) d.v = RP.v; } else if (rdt > .001 && moved < 2) d.v = (d.v || 0) + (moved / rdt - (d.v || 0)) * Math.min(1, rdt * 12);
    const aN = r.anim ? r.anim.name : '', aU = r.anim ? prog(r.anim) : 0, hasVel = (d.v || 0) > (d.loc ? .35 : .7);
    // 只要身體在移動、動作本身沒有安排雙腳，就一定踏步：拿著球棒走動、邊跑邊比手勢、傳完球繼續跑都算
    const loco = upright && hasVel && !OWNLEG.test(aN) && !(/pitch|windup/i.test(aN) && aU < .8) && !(/throw/i.test(aN) && (aU < .6 || d.v < 1.6)) && !(/pickup/i.test(aN) && (aU < .6 || d.v < 2)) && !(/catch|tag/i.test(aN) && d.v < 2.4) && !/feed|toss|scoop/i.test(aN);
    d.loc = loco; d.gw = Math.max(0, Math.min(1, (d.gw || 0) + (loco ? 1 : -1) * (RP && RP.cut ? 1 : dt * 7))); if (RP && loco) d.gw = 1;
    const gest = loco && !!aN && !/run/i.test(aN), sprint = loco && !gest, pace = Math.min(1, (d.v || 0) / 9); d.spr = loco;
    if (dt > .001) { const k = Math.min(1, dt * 7); d.acc += (Math.max(-25, Math.min(25, ((d.v || 0) - v0) / dt)) - d.acc) * k;      // 加速度與轉向
      let turnRate = 0; if (moved > .01 && moved < 2) { const h = Math.atan2(mx, mz); if (d.head0 !== null) turnRate = Math.max(-6, Math.min(6, wrap(h - d.head0) / dt)); d.head0 = h; } else d.head0 = null; d.turn += (turnRate - d.turn) * k; }
    d.tired = Math.max(0, Math.min(1, d.tired + (sprint && pace > .4 ? dt * .28 : -dt * .085))); d.bp += dt * (1.45 + d.tired * 6.5);      // 跑完會喘
    const step = Math.max(.35, d.v || 0) / cadence(d.v || 0);      // v2.2.0：步幅＝速度÷真人步頻
    { let back = 1; if (d.head0 !== null && loco && d.v > .5) back = Math.cos(wrap(d.head0 - d.hy)) < -.25 ? -1 : 1; d.ph = (d.ph || 0) + back * Math.min(moved, 1.6) * (Math.PI / step); if (RP && RP.ph != null) d.ph = RP.ph; }
    const F = V(Math.sin(d.hy), 0, Math.cos(d.hy)), Rt = V(F.z, 0, -F.x);
    const anchor = d.legs.map(l => w(l.src, 0, 0, 0)), sideOf = i => anchor[i].clone().sub(anchor[1 - i]).dot(Rt) > 0 ? 1 : -1;      // 左右以髖部掛點判斷，雙腳交叉時不互換
    if (!upright) d.legs.forEach((l, i) => { const v = raw[i].clone().sub(w(l.src, 0, 0, 0)).multiplyScalar(1.6).add(w(r.body, 0, .6, 0)); v.y = Math.max(.04, v.y); feet[i] = sm('f' + i, v); });
    { const hop = r.anim && /jump|cheer|cel\d|hop|bounce|joy|dive|slide|leap|climb/i.test(r.anim.name) || O.y > .5; d.gk = (d.gk === undefined ? 1 : d.gk) + ((upright && !sprint && !hop ? 1 : 0) - d.gk) * Math.min(1, dt * 12);
      if (upright && !sprint && d.gk > .01) { const lo = Math.min(feet[0].y, feet[1].y) * d.gk; if (lo > 0) { feet[0].y -= lo; feet[1].y -= lo; } } }      // 支撐腳踩實地面（原本沿用 Q 版腿長換算，會離地幾公分）
    let hip;
    if (upright) { const low = Math.min(feet[0].y, feet[1].y), sp = Math.hypot(feet[0].x - feet[1].x, feet[0].z - feet[1].z) / 2; hip = V(mid.x, Math.sqrt(Math.max(.4, 1.055 - sp * sp)) + low - (run ? 0 : .02) + breathe * .004, mid.z); }
    else { hip = w(r.body, 0, .6, 0); hip.y = Math.max(.16, hip.y); }
    if (sprint) hip.set(mid.x, .985, mid.z);
    if (!upright && r.anim && /^down|writhe|hbpPain|^ko|fall/.test(r.anim.name)) feet.forEach(f => { f.y = Math.min(f.y, Math.max(.06, hip.y * .9)); });      // v1.16.43：倒地時雙腿貼地屈曲，不再朝天
    if (r.anim && /slide/.test(r.anim.name)) { const dy = Math.max(0, Math.min(hip.y - .2, feet[0].y - .05, feet[1].y - .05)); hip.y -= dy; feet.forEach(f => f.y -= dy); }      // 滑壘貼地
    const still = upright && !run && !sprint && !hasBat && (d.v || 0) < .3 && !r.anim;
    if (still) hip.addScaledVector(Rt, Math.sin(now / 1900 + d.fc.seed) * .016);      // 待機重心左右轉移
    { const want = hip.y; hip = sm('hip', hip, 24);      // 重心用彈簧：落地、急停有自然的下沉回彈
      if (upright && d.hipY !== null && Math.abs(want - d.hipY) < .5) { d.hipV += ((want - d.hipY) * 380 - d.hipV * 27) * dt; d.hipY += d.hipV * dt; hip.y = d.hipY; } else { d.hipY = hip.y; d.hipV = 0; } }
    const lean = upright ? (loco ? .05 + .09 * pace : run ? .3 : .17 + (still ? d.tired * .09 : 0)) + Math.max(-.2, Math.min(.16, d.acc * .014)) : 0, bank = upright && d.head0 !== null && (d.v || 0) > 2 ? Math.max(-.16, Math.min(.16, d.turn * d.v * .006)) : 0, hd0 = d.head0 || 0,
      up = sm('up', upright ? V(Math.sin(d.cy) * lean + bu.x * .5 + Math.cos(hd0) * bank, 1, Math.cos(d.cy) * lean + bu.z * .5 - Math.sin(hd0) * bank).normalize() : bu, 20).normalize();
    const ballW = typeof ballMesh !== 'undefined' && ballMesh.visible ? ballMesh.position.clone().sub(O).divideScalar(S) : null;
    const an = r.anim ? r.anim.name : '', u = prog(r.anim);
    let cyA = d.cy, hyA = d.hy, M = null;
    if (an !== d.lastAn) { d.lastAn = an; d.tr = 1; } d.tr = Math.max(0, (d.tr || 0) - dt / .25); const soft = /swing|pitch|throw|catch/i.test(an) ? 1 - d.tr * .45 : 1 - d.tr * .7;
    const gp = r.glove && r.glove.visible && r.glove.parent, fd = E.F && Object.values(E.F).find(f => f.rig === r), phase = typeof G !== 'undefined' ? G.phase : '';
    const y0 = r.root.rotation.y, F0 = V(Math.sin(y0), 0, Math.cos(y0)), R0 = V(F0.z, 0, -F0.x);
    { const tot = typeof G !== 'undefined' && G.score ? G.score[0] + G.score[1] : 0, outs = typeof G !== 'undefined' ? G.outs || 0 : 0, scored = d.tot !== undefined && tot > d.tot, out = d.outs !== undefined && outs > d.outs;
      if (scored || out) d.react = { k: !!fd !== scored ? 'joy' : 'sad', big: scored && !r._scored, t: -Math.random() * .4, v: Math.floor(Math.random() * 3), x: Math.floor(Math.random() * 6) }; if (d.react && d.react.t > -.5 && !d.react.m) d.react.m = d.react.k === 'joy' ? ['joy', 'laugh', 'shout', 'smirk', 'laugh', 'relief'][d.react.x] : ['sad', 'dismay', 'gasp', 'fume', 'wince', 'dismay'][d.react.x];      // 每人反應時間與方式不同
      d.tot = tot; d.outs = outs;
      if (typeof G !== 'undefined' && E.F) {      // v1.16.37：依球數即時反應（投手握拳／懊惱、打者搖頭）
        const isP = E.F.P && E.F.P.rig === r, isB = E.bat && E.bat.rig === r;
        if (d.cs !== undefined && !d.react) { if (G.strikes > d.cs && (isP || isB)) d.react = { k: isP ? 'joy' : 'sad', big: false, v: isP ? 1 : 0, t: -.9 }; else if (isP && G.balls > d.cb && G.balls >= 2) d.react = { k: 'sad', big: false, v: G.balls >= 3 ? 2 : 1, t: -.7 }; }
        d.cs = G.strikes; d.cb = G.balls; } if (d.react && (d.react.t += dt) > (d.react.big ? 3.2 : 2)) d.react = null; }
    const re = d.react && d.react.t > 0 && !an ? d.react : null;
    const catching = upright && !hasBat && !sprint && !run && (/^(crouch|cset)$/.test(an) || (fd && E.F && fd === E.F.C && !an && (phase === 'pre' || phase === 'windup')));
    if (catching) {      // 捕手蹲捕：臀部下沉、雙膝外開、手套伸向前方當目標、空手收在身後
      const gs = gp && w(gp, 0, 0, 0).sub(w(r.body, 0, 0, 0)).dot(Rt) > 0 ? 1 : -1, P = (x, y, z) => R0.clone().multiplyScalar(x).addScaledVector(F0, z).add(V(0, y, 0)), near = ballW && ballW.distanceTo(P(0, .7, .45)) < .9 ? ballW : null;
      M = { hip: P(0, .46, -.14), lean: .42, splay: .85, h: i => (i ? 1 : -1) === gs ? (near || P(gs * .08, .7, .5)).clone() : P(-gs * .2, .42, -.22) };
      feet[0] = P(sideOf(0) * .27, 0, .02); feet[1] = P(sideOf(1) * .27, 0, .02); cyA = hyA = y0;
    } else if (gp && !hasBat && !sprint && upright) {
      const gs = gp === r.armL || gp === r.armR ? (w(gp, 0, 0, 0).sub(w(gp === r.armL ? r.armR : r.armL, 0, 0, 0)).dot(Rt) > 0 ? 1 : -1) : 1, sT = -gs, T = sT > 0 ? 1 : 0, P = (x, y, z) => R0.clone().multiplyScalar(sT * x).addScaledVector(F0, z).add(V(0, y, 0));
      const mound = fd && E.F.P === fd, set = mound && !an && (phase === 'pre' || phase === 'windup');
      const ready = fd && !mound && fd !== E.F.C && !an && !run && !fd.hasBall && phase === 'windup';
      M = motion({ an, u, P, feet, lead: sideOf(0) === gs ? 0 : 1, T, set, ready, B: ballW, G0: ballW && ballW.distanceTo(P(0, 1.1, .3)) < 1.3 ? ballW : null, sideOf });
      if (M.turn !== undefined) cyA = hyA = y0 + sT * 1.5708 * M.turn;
    } else if (hasBat && upright && !run && (d.v || 0) < .35 && E.F && E.F.P) {      // 打擊：屈膝重心、跨步、蹬轉後腳
      const pp = E.F.P.rig.root.position.clone().sub(O).divideScalar(S).setY(0).normalize(), sw = /swing/.test(an), li = feet[0].dot(pp) > feet[1].dot(pp) ? 0 : 1, st = sw ? Math.sin(Math.PI * Math.min(1, u / .5)) : 0, rot = sw ? ease(Math.max(0, Math.min(1, (u - .15) / .35))) : 0;
      feet[li].addScaledVector(pp, .14 + .12 * ease(Math.min(1, u * 3))); feet[li].y += st * .05; feet[1 - li].addScaledVector(pp, -.14); feet[1 - li].y += rot * .07; hip.y -= .01; hip.addScaledVector(pp, -.05 + .14 * rot);
    } else if (/slide/.test(an)) {      // 滑壘：前腿伸直、後腿屈膝收在下面、上身後仰、雙手抬起
      const v = key([[0, .9, .3, 0], [.16, .24, -1.1, 1], [.66, .22, -1.2, 1], [1, .9, .15, 0]], u), k = v[3], P = (x, y, z) => R0.clone().multiplyScalar(x).addScaledVector(F0, z).add(V(0, y, 0));
      M = { hip: P(0, v[1], 0), lean: v[2], turn: 0, h: i => P((i ? 1 : -1) * .42, .9 - .35 * (1 - k) + .15 * k, -.15) }; cyA = hyA = y0;
      feet[0] = P(.1, .05 * k, .15 + .75 * k); feet[1] = P(-.1 - .22 * k, .03 * k, -.1 + .4 * k);
    } else if (!upright && /dive/.test(an) && gp) {      // 撲接：手套臂全伸、另一手撐地緩衝
      const gi = w(gp, 0, 0, 0).sub(hip).dot(Rt) > 0 ? 1 : 0;
      feet.forEach((f, i) => { f.copy(hip).addScaledVector(up, -.93).addScaledVector(Rt, sideOf(i) * .13); f.y = Math.max(.05, Math.min(hip.y + .02, f.y) + (i ? .07 : 0)); d.s['f' + i] = f.clone(); });      // 撲接時雙腿自然拖在身後
      M = { h: i => spine(.5).addScaledVector(up, i === gi ? .62 : .28).add(V(0, i === gi ? .04 : -.25, 0)).addScaledVector(Rt, (i ? 1 : -1) * (i === gi ? .12 : .36)) };
    }
    if (!M && upright && !run && !sprint && !hasBat && !r.anim && gp && (d.v || 0) < .3) {
      const gi = w(gp, 0, 0, 0).sub(hip).dot(Rt) > 0 ? 1 : 0, gs = gi ? 1 : -1, t = now / 1000 + d.fc.seed * 3, q = (t % 7.5) / 2.2, e = q < 1 ? Math.min(1, Math.sin(Math.PI * q) * 1.8) : 0, kind = idleKind(Math.floor(t / 7.5) + (d.fc.seed * 97 | 0)), at = (x, y, z) => R0.clone().multiplyScalar(x).addScaledVector(F0, z).add(V(0, y, 0));
      if (d.tired > .55) { M = { hip: at(0, .84, -.1), lean: .7, h: i => V(mid.x, .56, mid.z).add(at((i ? 1 : -1) * .17, 0, .2)) }; }      // 累了：雙手撐膝喘氣
      else if (e > 0 && kind === 3) feet[1 - gi].addScaledVector(F0, e * (.12 + .1 * Math.sin(t * 9))).y += e * .03;      // 鞋尖撥土
      else if (e > 0) M = { h: (i, cur) => { const bare = i !== gi; let to = cur;
        if (kind === 0 && bare) to = hp.clone().addScaledVector(cf, .17).addScaledVector(cx, -gs * .05).addScaledVector(up, .08);      // 扶帽簷
        if (kind === 1) to = spine(.34).addScaledVector(cf, .27).addScaledVector(cx, bare ? gs * .03 - gs * .1 * Math.abs(Math.sin(t * 8)) : gs * .08);      // 拍手套
        if (kind === 2 && bare) to = cur.clone().addScaledVector(cf, Math.sin(t * 17) * .07).addScaledVector(cx, Math.cos(t * 13) * .04);      // 甩手放鬆
        if (kind === 4) to = spine(.12).addScaledVector(cx, (i ? 1 : -1) * .2);      // 扠腰
        if (kind === 6 && !(t * .5 % 1 < 0)) { if (bare) to = hp.clone().addScaledVector(cf, .135).addScaledVector(cx, -gs * (.02 + .07 * Math.sin(t * 5))).addScaledVector(up, .045); }      // 用前臂抹汗／抹雨水
        if (kind === 7) to = bare ? spine(.47).addScaledVector(cx, gs * .17).addScaledVector(cf, .12) : spine(.30).addScaledVector(cx, gs * .30).addScaledVector(cf, .06);      // 揉另一側肩膀
        if (kind === 8 && bare) to = hp.clone().addScaledVector(cf, .165).addScaledVector(cx, -gs * .045).addScaledVector(up, .055);      // 手放額前遮光張望
        if (kind === 9) to = spine(.40).addScaledVector(cf, .40).addScaledVector(cx, (i ? 1 : -1) * .035);      // 雙手往前伸展背部
        if (kind === 10 && bare) to = spine(.44).addScaledVector(cf, .36 + .05 * Math.sin(t * 6)).addScaledVector(cx, -gs * .28);      // 指向隊友打暗號
        if (kind === 11) to = bare ? spine(.20).addScaledVector(cf, .19).addScaledVector(cx, gs * .10) : spine(.17).addScaledVector(cf, .20).addScaledVector(cx, gs * (.10 + .01 * Math.sin(t * 14)));      // 整理手套皮繩
        if (kind === 12 && bare) to = spine(.40).addScaledVector(cf, .13 + .035 * Math.abs(Math.sin(t * 8))).addScaledVector(cx, -gs * .05);      // 拉球衣領口搧風
        if (kind === 5) to = spine(.72).addScaledVector(cx, (i ? 1 : -1) * .1).addScaledVector(cf, .06 + Math.sin(t * 3) * .03);      // 舉手伸展
        return cur.clone().lerp(to, e); } };
    }
    if (re && upright && !run && !sprint && !hasBat && (d.v || 0) < .3) {
      const env = Math.min(1, re.t * 4, ((re.big ? 3.2 : 2) - re.t) * 3);
      if (re.k === 'sad' && re.x === 3) { const q = Math.max(0, Math.sin(re.t * 5)) * env, kf = sideOf(0) > 0 ? 0 : 1; feet[kf].addScaledVector(F0, .26 * q).y += .10 * q; }      // 踢土
      M = { hip: re.k === 'sad' && re.x === 4 ? V(mid.x, 1.0 - .14 * env, mid.z).addScaledVector(F0, -.06 * env) : undefined, lean: .17 + (re.k === 'sad' && re.x === 4 ? .62 * env : 0), h: (i, cur) => { let to = cur; const k = i ? 1 : -1;
        if (re.k === 'joy') { if (re.big && re.v === 0) to = spine(.86).addScaledVector(cx, k * .24);      // 雙手高舉
          else if (re.x === 3) to = i ? spine(.60).addScaledVector(cf, .42).addScaledVector(cx, .12) : spine(.16).addScaledVector(cx, -.24);      // 指向立功的隊友
          else if (re.x === 4) to = spine(.30 - .10 * Math.abs(Math.sin(re.t * 6))).addScaledVector(cf, .20).addScaledVector(cx, k * .27);      // 雙拳下壓吶喊
          else if (re.x === 5) to = spine(.50).addScaledVector(cx, k * .52).addScaledVector(cf, .12);      // 張開雙臂
          else if (re.v === 2) to = spine(.4).addScaledVector(cf, .3).addScaledVector(cx, k * (.03 + .09 * Math.abs(Math.sin(re.t * 11))));      // 拍手
          else if (i) to = spine(.52 + .14 * Math.abs(Math.sin(re.t * 9))).addScaledVector(cf, .24).addScaledVector(cx, .2); }      // 握拳振臂
        else to = re.x === 4 ? V(mid.x, .58, mid.z).addScaledVector(F0, .20).addScaledVector(R0, k * .17) : re.x === 5 && i ? hp.clone().addScaledVector(cf, .15).addScaledVector(up, -.02) : re.v === 2 ? spine(.74).addScaledVector(cx, k * .13).addScaledVector(cf, .06) : re.v ? spine(.12).addScaledVector(cx, k * .2) : cur.clone().addScaledVector(cf, .05 + (re.x === 3 ? .10 * Math.abs(Math.sin(re.t * 9)) : 0));      // 抱頭／扠腰／垂手      // 扠腰或垂手
        return cur.clone().lerp(to, env); } };
    }
    if (M && M.hip) { hip = sm('mh', M.hip, 30 * soft); up.copy(sm('mu', V(F0.x * M.lean, 1, F0.z * M.lean).normalize(), 24).normalize()); feet.forEach((f, i) => d.s['f' + i] = f.clone()); d.hipY = hip.y; }
    const basis = (a, y) => { const f = upright || (M && M.hip) ? V(Math.sin(a), 0, Math.cos(a)) : bf.clone(), x = y.clone().cross(f).normalize(); return [x, x.clone().cross(y).normalize()]; };
    { // v1.16.16：投球／揮棒／守備／跑壘的發力層（髖先轉、肩後到；重心下沉與前移）
      const st = (a, b) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k); };
      let th = 0, tc = 0, cr = 0, ln = 0; d.pivot = null;      // 髖轉、肩轉、下沉、前傾
      if (/pitch|throw/i.test(an)) {
        const s = d.ti === 0 ? -1 : 1, P0 = /pitch/i.test(an), r0 = P0 ? .42 : .2, r1 = P0 ? .64 : .55, out = 1 - st(.82, 1);
        th = s * (.35 * st(0, r0 * .6) - .65 * st(r0, r1 - .08)) * out;
        tc = s * (.65 * st(0, r0 * .7) - 1.2 * st(r0 + .08, r1 + .06)) * out;
        cr = (P0 ? .06 : .04) * st(r0, r1) * out; ln = (.05 * -st(0, r0) + .14 * st(r0 + .06, r1 + .12)) * out;      // v1.16.25：原動作本身已前傾，收尾不再彎過頭
      } else if (/swing/i.test(an) && E.F && E.F.P) {
        const p = E.F.P.rig.root.position, dir = Math.sign(Math.sin(Math.atan2(p.x - O.x, p.z - O.z) - y0)) || 1, out = 1 - st(.85, 1);
        th = dir * (.6 * st(.24, .48)) * out;      // v1.16.32：髖先開、肩後到，擊球點＝0.5
        tc = dir * (-.3 * (1 - st(.3, .46)) + .9 * st(.36, .64)) * out;
        cr = .07 + .06 * st(.3, .5) * out; ln = .15 + .23 * st(.36, .56) * out;      // 擊球到延伸：上身壓向本壘
        // v1.16.29：蓄力後移→抬腳跨步→前腳著地→前腿撐直擋住、後腳跟轉起
        const pd = V(p.x - O.x, 0, p.z - O.z).normalize(), fi = feet[0].clone().sub(feet[1]).dot(pd) > 0 ? 0 : 1, drive = st(.3, .56) * out;
        hip.addScaledVector(pd, .15 * drive); hip.y += .05 * st(.42, .6) * out;      // 前腿撐直擋住
        feet[1 - fi].addScaledVector(pd, .10 * drive); feet[1 - fi].y = Math.min(feet[1 - fi].y, .03); d.pivot = { i: 1 - fi, k: st(.34, .52) * (1 - st(.88, 1)) };      // 後腳以腳尖為軸、腳跟轉起（腳尖不離地）
      } else if (hasBat && !d.carry && !sprint) { cr = .03; ln = .14; }
      else if (/pickup/i.test(an)) { const e = Math.sin(Math.PI * u); cr = .2 * e; ln = .4 * e; }
      else if (/catch/i.test(an)) { const e = Math.sin(Math.PI * Math.min(1, u * 1.3)); cr = .08 * e; ln = .12 * e; }
      else if (fd && E.F.P !== fd && fd !== E.F.C && !an && !run && !fd.hasBall && phase === 'windup') { cr = .13; ln = .24; }
      else if (sprint) {      // v1.16.29：起跑低身前傾、加速後逐漸挺起
        d.runT = (d.runT || 0) + dt; const e = Math.max(0, 1 - d.runT / .8) * Math.min(1, pace * 1.5); ln = .02 + .06 * pace + .34 * e; cr = .07 * e; }
      const q = 1 - Math.exp(-dt * 18), go = (k, v) => (d[k] = (d[k] || 0) + (v - (d[k] || 0)) * q);
      // v1.16.39 投球瞬間野手小跳步（split step），落地屈膝準備啟動
      const fldr = fd && E.F.P !== fd && fd !== E.F.C && !run && !an && typeof G !== 'undefined' && G.phase === 'flight' && !PL;
      d.ss = fldr ? (d.ss || 0) + dt : 0; if (d.ss > 0 && d.ss < .34) hip.y += .07 * Math.sin(Math.PI * d.ss / .34); else if (d.ss >= .34) { cr = .16; ln = .26; }
      if (!sprint) d.runT = 0;
      if (hasBat && !d.carry && E.F && E.F.P) {      // v1.16.30 打擊站姿：兩腳比肩寬、屈膝
        const p = E.F.P.rig.root.position, pd = V(p.x - O.x, 0, p.z - O.z).normalize(), fi = feet[0].clone().sub(feet[1]).dot(pd) > 0 ? 0 : 1;
        feet[fi].addScaledVector(pd, .09); feet[1 - fi].addScaledVector(pd, -.09); d.pdir = pd;
        // 投球飛行中就蓄力、抬前腳跨步（實戰揮棒是從中段開始播放）
        const sw = /swing/i.test(an), load = go('pLoad', sw || (typeof G !== 'undefined' && G.phase === 'flight' && !PL) ? 1 : 0);
        feet[fi].addScaledVector(pd, .2 * load); feet[fi].y += .12 * Math.sin(Math.PI * load) * (sw ? 0 : 1);
        { const dx = feet[0].x - feet[1].x, dz = feet[0].z - feet[1].z, L = Math.hypot(dx, dz), want = .70 + .26 * load; if (L > want) { const k = (1 - want / L) / 2; feet[0].x -= dx * k; feet[0].z -= dz * k; feet[1].x += dx * k; feet[1].z += dz * k; } }      // 站姿寬度約比肩寬多一點（原本跟著 Q 版比例放大，兩腳張太開）
        hip.addScaledVector(pd, -.07 * Math.sin(Math.PI * load) * (sw ? 0 : 1));
        if (!sw) { const a0 = w(r.armL, 0, 0, 0), a1 = w(r.armR, 0, 0, 0); d.top = a0.sub(a1).dot(pd) < 0 ? 0 : 1; }      // 後側手＝上方手
      }
      const onBase = !sprint && !an && E.runners && E.runners.find(x => x.rig === r && x.state === 'on' && x.lead > .6);      // 離壘預備：屈膝前傾
      if (onBase) { cr = .14; ln = .3; }
      d.onBase = !!onBase;
      { // 繞壘時身體向彎道內側傾
        const yaw = Math.atan2(F0.x, F0.z); let dy = d.py === undefined ? 0 : yaw - d.py; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.py = yaw;
        const want = sprint ? Math.max(-.3, Math.min(.3, dy / Math.max(.008, dt) * .09 * pace)) : 0; d.bank = (d.bank || 0) + (want - (d.bank || 0)) * (1 - Math.exp(-dt * 6));
        up.x += F0.z * d.bank; up.z -= F0.x * d.bank; }
            hyA += go('pTh', th); cyA += go('pTc', tc); hip.y = Math.max(.3, hip.y - go('pCr', cr));
      d.sw2 = null; if (an === 'swing' && hasBat && upright && E.F && E.F.P) { const q = d.sw2 = swingAt(u, O, E.F.P.rig.root.position); cyA += wrap(Math.atan2(q.chest.x, q.chest.z) - cyA) * q.w; hyA += wrap(Math.atan2(q.hips.x, q.hips.z) - hyA) * q.w; }
      up.addScaledVector(F0, go('pLn', ln)).normalize();
    }
    // v1.16.27：跑步重心起伏；站立時呼吸與重心左右轉移
    if (!loco && upright && !an) { if (d.seed === undefined) d.seed = Math.random() * 9; const tm = performance.now() / 1000 + d.seed * 5; hip.y += Math.sin(tm * 2.1) * .007; hip.x += Math.sin(tm * .63) * .022; }
    // v1.16.41 跳接：蹲蓄→蹬地騰空（收後腳）→落地緩衝
    { const j = r.anim && /jumpcatch/i.test(r.anim.name), v = j ? Math.min(1, Math.max(0, (u - .26) / .5)) : 0; d.lift = .5 * Math.sin(Math.PI * v);
      if (j) { hip.y += d.lift - .12 * Math.sin(Math.PI * Math.min(1, u / .26)) * (u < .26 ? 1 : 0); feet[0].y += d.lift * .95; feet[1].y += d.lift * 1.2; } }
    // v1.16.42 跪傳／觸殺／一壘伸展接球：寫實版專用下半身姿勢
    d.sp = null;
    { const m = r.anim && /kneethrow|tagsweep|fbstretch/i.exec(r.anim.name); if (m) {
      const k = m[0].toLowerCase(), e = ease(Math.min(1, u / .22)) * (1 - ease(Math.max(0, (u - .85) / .15))), R = V(F0.z, 0, -F0.x), g = 1 - (d.ti === undefined ? 1 : d.ti);
      const P0 = feet[0].clone().add(feet[1]).multiplyScalar(.5).setY(0), side = i => (i ? 1 : -1);
      const goal = i => k === 'kneethrow' ? P0.clone().addScaledVector(F0, i === g ? .42 : -.36).addScaledVector(R, side(i) * .16)
        : k === 'tagsweep' ? P0.clone().addScaledVector(F0, i === g ? .22 : -.08).addScaledVector(R, side(i) * .38)
        : P0.clone().addScaledVector(F0, i === g ? .98 : -.22).addScaledVector(R, side(i) * .1);
      for (let i = 0; i < 2; i++) feet[i].lerp(goal(i), e);
      hip.y += ((k === 'kneethrow' ? .48 : k === 'tagsweep' ? .6 : .58) - hip.y) * e; if (k === 'fbstretch') hip.addScaledVector(F0, .34 * e);
      up.addScaledVector(F0, (k === 'tagsweep' ? .5 : .28) * e).normalize(); d.sp = { k, e };
    } }
    // v1.16.44 低頭／扶膝／扠腰／跪地：雙腳踩地，幅度做足
    d.sd = null;
    { const m = r.anim && /^(headdown|handsknee|hips|kneel|rage)$/.exec(r.anim.name); if (m) {
      const k = m[1], e = ease(Math.min(1, u * 4)), drop = Math.max(0, Math.min(feet[0].y, feet[1].y) - .07);
      feet[0].y -= drop * e; feet[1].y -= drop * e; hip.y -= drop * e;
      if (k === 'handsknee') { hip.y += (.76 - hip.y) * e; up.addScaledVector(F0, .75 * e).normalize(); d.sd = e; }
      else if (k === 'kneel') { const P0 = feet[0].clone().add(feet[1]).multiplyScalar(.5).setY(0), R = V(F0.z, 0, -F0.x); feet[0].lerp(P0.clone().addScaledVector(F0, .30).addScaledVector(R, sideOf(0) * .12), e); feet[1].lerp(P0.clone().addScaledVector(F0, -.40).addScaledVector(R, sideOf(1) * .10).setY(.04), e); hip.x += (P0.x - hip.x) * e; hip.z += (P0.z - hip.z) * e; hip.y += (.52 - hip.y) * e; up.lerp(V(F0.x * .22, 1, F0.z * .22).normalize(), e * .7).normalize(); d.hipY = hip.y; }
      else if (k === 'headdown') up.addScaledVector(F0, .28 * e).normalize();
    } }
    // v1.16.45 三振懊惱：八種各自的身體、腳步與雙手（握棒時雙手仍跟著球棒）
    d.bk = null;
    { const m = r.anim && /^bk_([a-z]+)/.exec(r.anim.name); if (m) {
      const k = m[1], sm5 = (a, b) => ease(Math.min(1, Math.max(0, (u - a) / (b - a)))), e = sm5(0, .15) * (1 - sm5(.88, 1)), up5 = sm5(.1, .35), hit = sm5(.42, .54);
      const lean = v => up.addScaledVector(F0, v * e).normalize();
      if (k === 'slam') { lean(-.18 * up5 * (1 - hit) + .6 * hit); hip.y -= .14 * hit * e; }
      else if (k === 'snap') { lean(.4 * hit); feet[0].y += .34 * up5 * (1 - sm5(.6, .75)) * e; }
      else if (k === 'drop') { lean(.3 * up5); hip.y -= .05 * e; }
      else if (k === 'stomp') { feet[1].y += .3 * Math.max(0, Math.sin(u * Math.PI * 5)) * e; lean(.12); }
      else if (k === 'sigh') lean(-.2 * up5 * (1 - hit) + .22 * hit);
      else if (k === 'scream') { lean(-.28 * up5); hip.y -= .08 * e; feet[0].x -= .08 * e; feet[1].x += .08 * e; }
      else if (k === 'pound') lean(.14);
      d.bk = { k, e, up5, hit, u };
    } }
    if (!upright && r.anim && /^down|writhe|hbpPain|^ko|fall|^hdive/.test(r.anim.name) && O.y < .5) { const low = Math.min(hip.y, hip.y + up.y * .50, hip.y + up.y * .72 + .02) - .135; const flat = ease(Math.max(0, Math.min(1, (.62 - up.y) / .35))); d.lieY = (d.lieY || 0) + (Math.max(0, low) * flat - (d.lieY || 0)) * Math.min(1, dt * 14); hip.y -= d.lieY; feet.forEach(f => { f.y = Math.max(.045, Math.min(f.y - d.lieY, hip.y + .05)); }); } else d.lieY = 0;      // 倒地時軀幹貼著地面，不再浮空
    d.g = null;
    if (d.gw > 0 && upright) {      // v2.2.0 步態：髖部高度、雙腳、骨盆與肩膀的反向旋轉
      const v = d.v || 0, lv = Math.max(0, Math.min(2, v < 4 ? (v - 1.6) / 2.4 : 1 + (v - 4) / 4)), gi = Math.min(1, Math.floor(lv)), g = { a: GAIT[gi], b: GAIT[gi + 1], k: lv - gi }, mx2 = f => f(g.a) + (f(g.b) - f(g.a)) * g.k, amp = Math.min(1, .35 + .65 * Math.sqrt(v / 1.6)) * (1 - .22 * (r.limp || 0));
      const st0 = Math.max(.08, Math.min(.64, ((mx2(x => x.td) - mx2(x => x.to)) * amp + .035) / (2 * step))), q0 = ((d.ph / (Math.PI * 2)) % 1 + 1) % 1, base = mx2(x => x.hip) - .012 * (1 - amp), bob = -Math.cos(4 * Math.PI * (q0 - st0 / 2)) * mx2(x => x.bob) * amp, hy = base + bob - .05 * (d.pCr || 0) / .07 * (sprint ? 1 : 0);
      const rel = d.head0 !== null ? wrap(d.head0 - d.hy) : 0, side = Math.abs(Math.sin(rel)) > .82 && v < 5 ? 1 : 0; d.sideK = (d.sideK || 0) + (side - (d.sideK || 0)) * Math.min(1, dt * 9); const ax = Math.cos(rel) < -.25 ? wrap(d.head0 + Math.PI) : d.head0 === null ? d.hy : d.head0, yaw = d.hy + Math.max(-.7, Math.min(.7, wrap(ax - d.hy))) * (1 - d.sideK), D = V(Math.sin(yaw), 0, Math.cos(yaw)), X = V(D.z, 0, -D.x), M0 = V(Math.sin(d.head0 || 0), 0, Math.cos(d.head0 || 0));
      const L = [0, 1].map(i => { const q = (q0 + i * .5 + (i && r.limp ? .05 * r.limp : 0)) % 1, f = gaitLeg(g, q, amp, st0, hy), w = q < st0 ? 0 : (q - st0) / (1 - st0), sx = (i ? 1 : -1) * (.085 - .035 * pace), o = V(mid.x, 0, mid.z); let z = f.z, y = f.y, pt = f.pt;
        const A = o.clone().addScaledVector(D, z).addScaledVector(X, sx).setY(y);
        if (d.sideK > .01) { const S2 = o.clone().addScaledVector(X, (i ? 1 : -1) * .19).addScaledVector(M0, (q < st0 ? .2 * (1 - 2 * q / st0) : .2 * (2 * ease(w) - 1))).setY(.09 + (q < st0 ? 0 : .11 * Math.sin(Math.PI * w))); A.lerp(S2, d.sideK); pt *= 1 - d.sideK; }      // 側向滑步：腳不交叉
        return { A, pt, g: f.g, q }; });
      d.g = { L, yaw, g: d.gw, hy, arm: mx2(x => x.arm) * (.5 + .5 * amp), el: mx2(x => x.el), q0 };
      const e = ease(d.gw); hip.x += (mid.x - hip.x) * e; hip.z += (mid.z - hip.z) * e; hip.y += (hy - hip.y) * e; d.hipY = hip.y; d.hipV = 0;
    }
    const sq = d.g ? Math.cos(2 * Math.PI * (d.g.q0 - .2)) : 0, twist = d.g ? -sq * (.05 + .13 * pace) * d.g.g : 0;      // 肩膀與骨盆反向轉：同側手與對側腳一起向前
    // 脊椎有弧度：骨盆只跟一部分前傾，胸椎多彎一點（原本是一根直棍）
    const bendy = upright || (M && M.hip) ? .42 : 0, upP = UP.clone().multiplyScalar(bendy).addScaledVector(up, 1 - bendy).normalize(), upC = up.clone().multiplyScalar(1 + bendy).addScaledVector(UP, -bendy).normalize();
    const [cx, cf] = basis(cyA + twist, upC), [hx, hf] = basis(d.g ? hyA + wrap(d.g.yaw - hyA) * d.g.g * (1 - d.sideK) - twist * .7 : hyA, upP);
    const spine = h => h <= 0 ? hip.clone().addScaledVector(upP, h * .95) : hip.clone().addScaledVector(upP, .95 * (h - h * h / 1.26)).addScaledVector(upC, .95 * h * h / 1.26);
    // ── 組裝：脊椎弧度 → 頭頸 → 手臂 → 腿 → 交給 35-real-body 算骨架 ──
    const q = d.q || (d.q = { sh: [V(), V()], el: [V(), V()], wr: [V(), V()], hand: [new THREE.Quaternion(), new THREE.Quaternion()], hj: [V(), V()], kn: [V(), V()], an: [V(), V()], ft: [V(), V()], fyaw: [0, 0], fpit: [0, 0], toe: [0, 0], curl: [0, 0], split: [0, 0], gloved: [false, false], raise: [0, 0], hip: V(), waist: V(), chest: V(), neck: V(), upP: V(), upC: V() });
    const P = d.P, camP = camera.position, camD = camP.distanceTo(r.root.position), sz = 1.9 * S / (2 * Math.max(.3, camD) * Math.tan(camera.fov * Math.PI / 360)) * (camera.zoom || 1);      // 在畫面上佔的高度比例 → 決定細節層級
    { const k = P.lod, hi = k === 0 ? .17 : .21, lo = k === 2 ? .075 : .06; P.setLod(sz > hi ? 0 : sz > lo ? 1 : 2); }
    q.hx = hx; q.cx = cx; q.hip.copy(hip); q.upP.copy(upP); q.upC.copy(upC); q.waist.copy(spine(.163)); q.chest.copy(spine(.3526)); q.neck.copy(spine(.626)); q.w = d.w; q.aw = d.aw; q.lw = d.lw; q.belly = d.belly; q.breathe = breathe * .014; q.dt = dt;
    if (d.chain) { d.chain.position.copy(spine(.585)).addScaledVector(cf, .046); d.chain.quaternion.setFromRotationMatrix(M4.makeBasis(cx, upC, cf)).multiply(TILT); }
    // 頭：繞著頸椎頂端轉（不是繞著頭中心），仰頭、低頭才自然
    const hp = spine(.626).addScaledVector(upC, .1715).addScaledVector(cf, .030);
    let tgt = ballW; if (!tgt) { const other = o => o && o.rig && o.rig !== r ? o.rig.root.position.clone().sub(O).divideScalar(S).setY(1.5) : null; tgt = other(E.F.P) || other(E.bat) || hp.clone().add(cf); }
    const fAir = upright || (M && M.hip) ? V(cf.x, cf.y * .35, cf.z).normalize() : cf; { const y = upright ? V(0, 1, 0).lerp(upC, .45).normalize() : upC, x = y.clone().cross(fAir).normalize(); d.head.quaternion.setFromRotationMatrix(M4.makeBasis(x, y, x.clone().cross(y))); }      // 身體前傾時，頭會自己抬平看前方
    if (d.bk) { const b = d.bk; d.head.rotateX((b.k === 'scream' ? -.45 : b.k === 'sigh' ? -.5 * (1 - b.hit) + .35 * b.hit : b.k === 'drop' ? .5 : .2) * b.e); if (b.k === 'shake') d.head.rotateY(Math.sin(b.u * 24) * .45 * b.e); }
    if (r.anim && r.anim.name === 'headdown') d.head.rotateX(.5 * ease(Math.min(1, u * 4)));
    { // v1.16.20：頭部跟著球轉（有角度上限與緩動）
      let yw = 0, pc = 0;
      if (ballMesh.visible && E._hb !== r && !/pitch|windup/i.test(r.anim ? r.anim.name : '')) { const w = d.root.worldToLocal(ballMesh.position.clone()).sub(hp).applyQuaternion(d.head.quaternion.clone().invert()), h = Math.hypot(w.x, w.z); if (w.z > -.3 * h && w.lengthSq() > .5) { yw = Math.max(-1.05, Math.min(1.05, Math.atan2(w.x, w.z))); pc = Math.max(-.45, Math.min(.7, Math.atan2(w.y, h))); } }
      const q = 1 - Math.exp(-dt * 10); d.lookY = (d.lookY || 0) + (yw - (d.lookY || 0)) * q; d.lookP = (d.lookP || 0) + (pc - (d.lookP || 0)) * q; d.hasLook = (d.hasLook || 0) + ((yw || pc ? 1 : 0) - (d.hasLook || 0)) * q;
      d.head.quaternion.multiply(QT.setFromEuler(EU.set(-d.lookP, d.lookY, 0, 'YXZ'))); }
    { const k = 1 - d.hasLook, fw = V(0, 0, 1).applyQuaternion(d.head.quaternion), hy = Math.atan2(fw.x, fw.z), turn = Math.max(-1.25, Math.min(1.25, wrap(Math.atan2(tgt.x - hp.x, tgt.z - hp.z) - hy))) * k; d.hy2 = (d.hy2 || 0) + (turn - (d.hy2 || 0)) * Math.min(1, dt * 10); d.head.rotateY(d.hy2);
      const look = Math.max(-.3, Math.min(.55, Math.atan2(tgt.y - hp.y, Math.hypot(tgt.x - hp.x, tgt.z - hp.z) + .3))) * k; d.hx2 = (d.hx2 || 0) + (look - (d.hx2 || 0)) * Math.min(1, dt * 8); }      // 原本「看球」與「看目標」兩段會相加，頭轉過頭；改成互斥混合
    if (re && re.k === 'sad') { d.head.rotateX((re.v === 1 ? -.3 : .34) * Math.min(1, Math.max(0, re.t * 3))); d.head.rotateY(Math.sin(re.t * 6) * (re.v ? .06 : .16)); } else if (!an && !run && !ballW) d.head.rotateY(Math.pow(Math.sin(now / 2900 + d.fc.seed * 5), 7) * .5);
    d.head.rotateX(-d.hx2 + Math.sin(now / 1700 + d.fc.seed * 3) * .025); d.head.rotateZ(Math.sin(now / 2600 + d.fc.seed) * .03);
    { const a = QT.setFromRotationMatrix(M4.makeBasis(cx, upC, cf)), ang = a.angleTo(d.head.quaternion); if (ang > 1.3) d.head.quaternion.copy(a.slerp(d.head.quaternion, 1.3 / ang)); }      // 頸部活動上限約 75 度
    d.head.position.copy(spine(.626)).addScaledVector(upC, .1055).addScaledVector(cf, .012).add(V(0, .066, .018).applyQuaternion(d.head.quaternion)); q.head = d.head.quaternion;
    // 視線與表情（只有近拍才有立體五官）
    const fx = r.fx, toCam = V(camP.x, camP.y, camP.z).sub(O).divideScalar(S).sub(hp).normalize(), facing = V(0, 0, 1).applyQuaternion(d.head.quaternion).dot(toCam), near = P.lod === 0 && facing > -.15 && sz > (P.near ? .40 : .46) * (nearN > 3 ? 1.6 : 1); P.setNear(near); if (near) nearC++;
    if (near) { let gx = fx ? fx.gx * .7 : Math.sin(now / 1700 + d.fc.seed) * .25, gy = fx ? fx.gy * .7 : 0; { const v = tgt.clone().sub(hp).applyQuaternion(d.head.quaternion.clone().invert()); const down = fx && fx.tgy < -.7; if (!down && v.z > .1) { gx = Math.atan2(v.x, v.z) / .5; gy = Math.atan2(v.y, Math.hypot(v.x, v.z)) / .45; } }
      d.gx += (gx - d.gx) * Math.min(1, dt * 18); d.gy += (gy - d.gy) * Math.min(1, dt * 18); if (!(d.sac > now)) { d.sac = now + 500 + Math.random() * 1500; d.sx = (Math.random() - .5) * .22; d.sy = (Math.random() - .5) * .12; }
      P.F.anim(mood(d, fx, an || (re ? re.m || re.k : idleMood(d, now, hasBat)), u, sprint && pace > .35, hasBat || (fd && E.F.P === fd && (phase === 'pre' || phase === 'windup')), now, dt), dt, now, { gx: d.gx + d.sx, gy: d.gy + d.sy, pant: d.tired > .35 ? (d.tired - .35) * .3 * (.6 + .4 * Math.sin(now / 160)) : 0, sweat: d.tired > .5 ? d.tired : 0 }); }
    // 手臂
    const effort = !!(r.anim && /throw|pitch|swing|catch|dive|cheer|joy|rage/i.test(r.anim.name)), shY = .523 + breathe * .006 - (re && re.k === 'sad' ? .022 : 0) + (effort ? .012 : 0);
    const sh = [spine(shY).addScaledVector(cx, -.198 * d.w), spine(shY).addScaledVector(cx, .198 * d.w)];
    const src = d.arms.slice().sort((a, b) => w(a.src, 0, 0, 0).dot(cx) - w(b.src, 0, 0, 0).dot(cx));
    let grip = null, carryDir = null;
    // v1.16.37：只有站定打擊／揮棒／觸擊時雙手握棒；走進打擊區等其他時候單手提棒
    d.carry = !!hasBat && !/swing|bunt/i.test(r.anim ? r.anim.name : '') && (loco || r.run > .1 || /walk|enter|intro/i.test(r.anim ? r.anim.name : '') || (typeof G !== 'undefined' && !/pre|windup|flight|pickoff|abs|result/.test(G.phase)));
    if (hasBat) {
      const mesh = r.batTilt.children[0].children[0]; if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox, knob = w(mesh, 0, bb.min.y, 0), dir = w(mesh, 0, bb.max.y, 0).sub(knob).normalize();
      if (d.sw2 && d.sw2.w > 0) { const q = d.sw2, k = q.k.slice(); if (typeof PT !== 'undefined' && PT && PT.sw && window.ZONEFIT && E.bat && E.bat.rig === r) { const m = ZONEFIT.map(PT.sw.cx, PT.sw.cy), e = Math.max(0, 1 - Math.abs(u - .5) / .13), w3 = e * e * (3 - 2 * e); k[3] += Math.max(-.42, Math.min(.42, m.y - .96)) * w3; }      // v2.2.0：棒頭真的掃到打擊圈的高度
        const T0 = V(hip.x, 0, hip.z).addScaledVector(q.pd, k[1]).addScaledVector(q.sd, k[2]).add(V(0, k[3] + (hip.y - .93) * .7, 0)).addScaledVector(q.dir, -.12); knob.lerp(T0, q.w); dir.lerp(q.dir, q.w).normalize(); }
      if (!d.lead && E.F.P) { const p = E.F.P.rig.root.position.clone().sub(O).divideScalar(S); d.lead = sh[0].distanceTo(p) < sh[1].distanceTo(p) ? 1 : 2; }
      if (!r.anim) dir.applyAxisAngle(up, Math.sin(now / 410 + d.fc.seed) * .06).applyAxisAngle(cf, Math.sin(now / 270 + d.fc.seed) * .06);      // 打擊預備晃棒
      const g1 = knob.clone().addScaledVector(dir, .072), g2 = knob.clone().addScaledVector(dir, .166);
      [g1, g2].forEach((g, n) => { const s0 = sh[d.lead === 2 ? 1 - n : n], fix = reach(s0, g, .66).clone().sub(g); g1.add(fix); g2.add(fix); knob.add(fix); });      // 搆不到時整支棒往身體收，手不離棒
      if (r._er && r._er.steps[r._er.i] === 'glove') d.carry = true;      // 整理手套：可愛版把棒夾在腋下，寫實版改單手提棒，避免懸在手臂外側
      if (!d.carry && !/swing|bunt/i.test(r.anim ? r.anim.name : '') && Math.abs(g1.clone().sub(sh[0].clone().lerp(sh[1], .5)).dot(cx)) > .4) d.carry = true;      // 握點落在身體外側＝不是打擊姿勢
      d.bat.scale.y = r.batBroken ? .4 : 1; if (d.carry) carryDir = cf.clone().multiplyScalar(.6).addScaledVector(up, -.75).addScaledVector(cx, .12).normalize(); else d.bat.position.copy(knob), d.bat.quaternion.setFromUnitVectors(UP, dir); if (!d.carry) grip = { dir, t: d.lead === 2 ? [g2, g1] : [g1, g2] };
    }
    if (d.bat) d.bat.visible = !!hasBat;
    const an0 = r.anim ? r.anim.name : '', au0 = prog(r.anim);
    const fielder = E.F && Object.values(E.F).find(f => f.rig === r), mound = E.F && E.F.P && E.F.P.rig === r && typeof G !== 'undefined' && (G.phase === 'pre' || G.phase === 'windup');
    let holding = /pitch|windup/i.test(an0) ? au0 < .62 : !!((fielder && fielder.hasBall) || (mound && !/throw|pitch|windup/i.test(an0)));
    if (holding && ballW && !mound && ballW.distanceTo(spine(.3)) > 1.8) holding = false;      // 球已離手飛出
    if (!holding && fielder && ballW && typeof PL !== 'undefined' && PL && PL.state === 'thrown' && PL.thr && PL.thr.from === fielder && PL.thr.delay > 0) holding = true;      // 出手前：球在投擲手裡
    const inGlove = holding && !mound && !/throw|pitch|windup/i.test(an0);
    if (typeof ballMesh !== 'undefined') { if (holding) { ballMesh.traverse(m => m.layers.set(31)); E._hb = r; } else if (E._hb === r) { ballMesh.traverse(m => m.layers.set(0)); E._hb = null; } }
    const gvw = fielder && !grip && typeof GLV !== 'undefined' ? GLV.want(r) : null;
    src.forEach((a, i) => {
      const has = !!r.glove && r.glove.visible && r.glove.parent === a.src, H = d.hand[i], side = i ? 1 : -1;
      let t, run2 = null;
      if (grip) {
        t = grip.t[i];
        if (/swing/i.test(an0) && d.pdir) {      // 收棒時後側（上方）手放開向外延伸
                    const k = Math.min(1, Math.max(0, (au0 - .62) / .14)) * Math.min(1, Math.max(0, (1 - au0) / .08));
          if (i === d.top && k > 0) t = t.clone().lerp(sh[i].clone().addScaledVector(cx, i ? .34 : -.34).addScaledVector(F, .12).addScaledVector(up, .22), k);
        }
      }
      else {
        const s0 = w(a.src, 0, 0, 0), h0 = a.src._fa ? w(a.src._fa, 0, -.27, 0) : w(a.src, 0, -.52, 0);
        t = sh[i].clone().add(h0.sub(s0).multiplyScalar(1.25));
        if (has && ballW) { const g = w(r.glove, 0, 0, 0), k = Math.min(1, Math.max(0, (1.9 - g.distanceTo(ballW)) / .6)); if (k > 0) t.lerp(g, k); }      // 接近球時平滑伸向手套位置
        if (sprint && d.g) {      // 跑步擺臂：與同側腿相反；手肘維持約 90 度，前擺收到下巴前、後擺手到髖邊；走路時手臂放鬆
          const k = i ? 1 : -1, c = Math.cos(2 * Math.PI * ((d.g.q0 + i * .5) - .2)), fl = Math.min(1, d.g.el), a1 = -.06 + d.g.arm * c * (c > 0 ? .80 : .98), a2 = a1 + d.g.el + (c > 0 ? .42 * c : .10 * c) * fl, uA = UP.clone().lerp(up, .55).normalize(), fA = F.clone().addScaledVector(uA, -F.dot(uA)).normalize();
          const el = fA.clone().multiplyScalar(Math.sin(a1)).addScaledVector(uA, -Math.cos(a1)).addScaledVector(cx, k * (.26 + .12 * Math.max(0, -c) * pace)).setLength(.31).add(sh[i]);
          t = fA.clone().multiplyScalar(Math.sin(a2)).addScaledVector(uA, -Math.cos(a2)).addScaledVector(cx, -k * (.12 + .40 * Math.max(0, c)) * fl).setLength(.30).add(el); run2 = el; }
          else if (d.onBase) t = sh[i].clone().addScaledVector(cx, i ? .2 : -.2).addScaledVector(up, -.48).addScaledVector(F, .14);
        if (!sprint && !an0 && !holding && !hasBat && fielder && fielder !== E.F.C && typeof G !== 'undefined' && G.phase === 'pre') {      // 偶爾扶帽簷、拍手套
          if (d.seed === undefined) d.seed = Math.random() * 9;
          // v1.16.34：六種待機表現（扶帽、拍手套、叉腰、擦汗、指向隊友喊聲、舉臂伸展），每人節奏與順序不同
          const tm = performance.now() / 1000 + d.seed * 7, per = 7 + d.seed * .5, u = tm % per, e0 = u < 2 ? Math.min(1, Math.sin(Math.PI * u / 2) * 1.6) : 0;
          if (e0 > 0) {
            const kind = (Math.floor(tm / per) * 5 + Math.floor(d.seed * 3)) % 6, side = i ? 1 : -1;
            const at = (y, fw, x) => sh[i].clone().addScaledVector(up, y).addScaledVector(F, fw).addScaledVector(cx, x * side);
            let g = null;
            if (kind === 0 && !has) g = at(.3, .17, -.09);
            else if (kind === 1) g = sh[0].clone().lerp(sh[1], .5).addScaledVector(F, .32).addScaledVector(up, -.2 + .03 * Math.sin(u * 14));
            else if (kind === 2) g = at(-.47, .04, .03);
            else if (kind === 3 && !has) g = at(.22, .2, -.16 + .14 * Math.sin(u * 4));
            else if (kind === 4 && !has) g = at(.12 + .04 * Math.sin(u * 9), .5, .08);
            else if (kind === 5) g = at(.56, .06, -.04);
            if (g) t.lerp(g, e0);
          }
        }
        if (d.carry && i === 1) run2 = null, t = sh[1].clone().addScaledVector(F, d.g ? .05 * Math.cos(2 * Math.PI * (d.g.q0 + .3)) * d.g.g : 0).addScaledVector(up, -.52).addScaledVector(cf, .14).addScaledVector(cx, .07);
        if (d.lift) t.y += d.lift;
        if (d.bk && !grip) { const b = d.bk, sd = i ? 1 : -1, at = (y, fw, x) => sh[i].clone().addScaledVector(up, y).addScaledVector(F, fw).addScaledVector(cx, x * sd);
          const g = b.k === 'slam' ? at(.42, .1, -.05).lerp(at(-.55, .42, -.1), b.hit) : b.k === 'snap' ? at(-.1, .42, -.1).lerp(at(-.42, .3, .18), b.hit)
            : b.k === 'drop' ? at(-.6, .08, .02) : b.k === 'sigh' ? at(-.46, .03, .08) : b.k === 'scream' ? at(-.22, .22, .42) : b.k === 'shake' ? at(-.46, .05, .04)
            : b.k === 'pound' && i ? at(.24 + .12 * Math.abs(Math.sin(b.u * 22)), .14, -.14) : b.k === 'stomp' ? at(-.4, .12, .1) : null;
          if (g) t.lerp(g, b.e); }
        if (d.sd) t.lerp(feet[i === 0 ? 0 : 1].clone().lerp(hip, .5).addScaledVector(F, .2), d.sd);      // 雙手撐膝
        if (d.sp && has && d.sp.k !== 'kneethrow') t.lerp(d.sp.k === 'tagsweep' ? sh[i].clone().addScaledVector(F, .45).addScaledVector(up, -.52).addScaledVector(cx, (i ? 1 : -1) * (.3 - .6 * ease(Math.min(1, Math.max(0, (u - .3) / .4))))) : sh[i].clone().addScaledVector(F, .62).addScaledVector(up, -.04), d.sp.e);
        t.y = Math.max(.04, t.y); t = run2 && d.gw >= 1 ? (d.s['h' + i] = t.clone()) : reach(sh[i], sm('h' + i, M && M.h ? M.h(i, t) : t, 34 * soft), .615);
        if (gvw && (has || gvw.low)) {      // v1.19.0：手套真的伸到球的位置（接球前就先伸過去、接到後球一直在手套裡）；低球用雙手
          const g = V(gvw.x, gvw.y, gvw.z).sub(O).divideScalar(S), dv = g.clone().sub(sh[i]); if (!has) g.addScaledVector(cx, (i ? 1 : -1) * .09).add(V(0, .12, 0)); else g.addScaledVector(dv.normalize(), -.085); t = reach(sh[i], t.clone().lerp(g, gvw.w * (has ? 1 : .8)), .625); t.y = Math.max(.05, t.y); }
      }
      const pole = (M && M.pole && M.pole(i)) || cx.clone().multiplyScalar(i ? .8 : -.8).add(V(0, -1, 0)).addScaledVector(cf, -.35);
      let e = run2 || ik(sh[i], t, .31, .31, pole); const an = r.anim ? r.anim.name : '', au = prog(r.anim);
if (an0 === 'rosin' && !has && typeof rosinBag !== 'undefined') { const c = x => Math.max(0, Math.min(1, x)), w = c((au0 - .18) / .1) * (1 - c((au0 - .52) / .08)); if (w > 0) { const dab = au0 > .3 && au0 < .52 ? .5 + .5 * Math.cos(Math.PI * 6 * (au0 - .3) / .22) : .4, g = rosinBag.position.clone(); g.y += .1 + .14 * dab; t.lerp(g.sub(O).divideScalar(S), w); t = reach(sh[i], t, .617); } }
      H.h.position.copy(t); if (carryDir && i === 1) { d.bat.position.copy(t).addScaledVector(carryDir, -.07); d.bat.quaternion.setFromUnitVectors(UP, carryDir); }
      // v1.16.38：球棒一定要握在手上——兩手都碰不到握把（例如前置動作把棒夾在腋下）就收回手中
      let gripOn = grip; if (i === 0) d.h0 = t.clone();
      else if (grip && hasBat) {
        const k = d.bat.position, gap = h => { const u = Math.max(0, Math.min(.3, h.clone().sub(k).dot(grip.dir))); return h.distanceTo(k.clone().addScaledVector(grip.dir, u)); };
        if (Math.min(gap(d.h0), gap(t)) > .1) { const dn = cf.clone().multiplyScalar(.6).addScaledVector(up, -.75).addScaledVector(cx, .12).normalize(); d.bat.position.copy(t).addScaledVector(dn, -.07); d.bat.quaternion.setFromUnitVectors(UP, dn); }
      }
      if (grip && /swing/i.test(an0) && i === d.top && t.distanceTo(grip.t[i]) > .05) gripOn = null;      // 收棒放開的那隻手不再維持握棒手型
      const rsU = an0 === 'rosin' ? au0 : -1, rsG = rsU >= .12 && rsU < .88;
H.ball.visible = holding && (inGlove || rsG ? has : !has); if (!has) { d.throwHand = H.ball; d.ti = i; }
      if (has) H.ball.position.set(side * .018, -.118, .040); else H.ball.position.set(side * .004, -.118, .040);
      // 手腕：投、傳球時先後仰再下壓；平常微彎，不是跟前臂成一直線
      const pw = /pitch|windup/i.test(an) ? key([[0, 0], [.46, 0], [.56, -.75], [.62, .1], [.67, .75], [.8, .45], [1, .1]], au)[1] : /throw/i.test(an) ? key([[0, 0], [.3, -.3], [.44, -.7], [.5, .15], [.57, .7], [.75, .3], [1, .05]], au)[1] : 0;
      const wantB = gripOn || has ? 0 : !has && /pitch|windup|throw/i.test(an) ? pw : carryDir && i === 1 ? .1 : sprint ? .12 : .16 + .05 * Math.sin(now / 1500 + i + d.fc.seed); d.wb[i] += (wantB - d.wb[i]) * (1 - Math.exp(-dt * 30));
      { let y = e.clone().sub(t).normalize(), z, x;
        if (gripOn) { x = grip.dir.clone().multiplyScalar(side); y.addScaledVector(x, -y.dot(x)).normalize(); z = x.clone().cross(y); }      // 握棒：兩手拇指側朝棒頭、指節橫向包住握把
        else { z = has ? cf.clone().addScaledVector(cx, -side * .45) : cx.clone().multiplyScalar(-side).addScaledVector(cf, .15); if (!has && /pitch|windup|throw/i.test(an) && au > .35 && au < .8) z = F0.clone().multiplyScalar(1).addScaledVector(up, -.25);      // 掌心朝內、手套口朝前；出手時掌心朝目標
          z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-4) z.copy(cf).addScaledVector(y, -cf.dot(y)); z.normalize(); x = y.clone().cross(z); const b = d.wb[i]; if (Math.abs(b) > .01) { const c = Math.cos(b), n = Math.sin(b), y0 = y.clone(); y.multiplyScalar(c).addScaledVector(z, -n); z.multiplyScalar(c).addScaledVector(y0, n); } }
        const hq = q.hand[i], nq = QT.setFromRotationMatrix(M4.makeBasis(x, y, z)); if (d.n < 32 && !d.hqOn) hq.copy(nq); else hq.slerp(nq, 1 - Math.exp(-dt * (gripOn ? 60 : /pitch|throw|swing|catch/i.test(an) ? 42 : 18))); if (i) d.hqOn = true; H.h.quaternion.copy(hq); }
      if (gripOn) { const W = t.clone().sub(V(0, -.088, .029).applyQuaternion(H.h.quaternion)); W.copy(reach(sh[i], W, .617)); H.h.position.copy(W); e = ik(sh[i], W, .31, .31, pole); }
      e = run2 && d.gw >= 1 ? (d.s['e' + i] = e.clone()) : sm('e' + i, e, 40 * soft); q.sh[i].copy(sh[i]); q.el[i].copy(e); q.wr[i].copy(H.h.position);
      { const k = Math.max(-.2, e.clone().sub(sh[i]).normalize().y); q.raise[i] = Math.max(0, k); q.sh[i].addScaledVector(upC, .022 * Math.max(0, k + .2)).addScaledVector(cx, -side * .016 * Math.max(0, k)); }      // 手臂舉高時肩膀跟著上提
      const curl = gripOn || (carryDir && i === 1) ? 1.5 : H.ball.visible && !has ? .74 : /pitch|throw|windup/i.test(an) ? (au > .55 ? .12 : .8) : /slide|dive|shrug|surprise/i.test(an) ? .12 : /pain|hbp|writhe|rage|angry|fist|joy|cheer|bk_/i.test(an) ? 1.4 : sprint ? .85 : .36 + Math.sin(now / 1300 + i * 2 + d.fc.seed) * .08;
      H.curl += (curl - H.curl) * Math.min(1, dt * 14); q.curl[i] = has ? .35 : H.curl; q.gloved[i] = has; q.split[i] = H.ball.visible && !has ? 1.6 : 0;
if (!holding && r.glove && typeof ballMesh !== 'undefined' && ballMesh.visible) { const b = ballMesh.position, p = a.src._fa ? a.src._fa.localToWorld(V(0, -.33, .1)) : a.src.localToWorld(V(0, -.58, .1));
  const on = has ? b.distanceTo(r.glove.getWorldPosition(V())) < .3 || b.distanceTo(p) < .22 : b.distanceTo(p) < .12;
  if (on) { H.ball.visible = true; ballMesh.traverse(m => m.layers.set(31)); E._hb = r; } }
      const near = ballW ? Math.max(0, 1 - H.h.position.distanceTo(ballW) / .7) : 0, shut = H.ball.visible && has ? 1 : /catch|pickup|tag/i.test(an) ? (au > .45 ? 1 : .05) : near > .55 ? 1 : .28;      // 手套：迎球張開、接到後收攏
      H.shut += (shut - H.shut) * Math.min(1, dt * 20); P.glove(i, has, H.shut);
    });
    if (P.flap) { const s = (d.lead === 2 ? 1 : -1) * Math.abs(P.flap.scale.x); P.flap.scale.x = s; }
    // 腿：腳踝由鞋子的位置與角度決定，腳跟離地時腳尖仍踩在地上
    for (let i = 0; i < 2; i++) { const fi = sideOf(0) > 0 ? 1 - i : i, f = feet[fi], sd = i ? 1 : -1;
      const toe = upright ? Math.min(.85, Math.max(0, f.y - .02) * 2.1) * (sprint && Math.sin(d.ph + fi * Math.PI) > .35 ? -.35 : 1) : 0; if (d.pivot && d.pivot.i === fi) d.fp[fi] = Math.max(d.fp[fi], .95 * d.pivot.k); else d.fp[fi] += (toe - d.fp[fi]) * Math.min(1, dt * 22); const pt = d.fp[fi], yw = hyA + sd * (sprint ? .05 : .14), lift = pt > 0 ? Math.sin(pt) * .125 : 0;
      q.ft[i].set(f.x, Math.max(f.y, upright ? lift : 0), f.z); q.fyaw[i] = yw; q.fpit[i] = pt; q.toe[i] = pt > 0 && (f.y < .16 || (d.pivot && d.pivot.i === fi)) ? -pt * .8 : 0;
      const J = q.hj[i].copy(hip).addScaledVector(hx, sd * .088 * (.5 + .5 * d.w)).addScaledVector(upP, -.04), A = q.an[i].copy(q.ft[i]).add(V(Math.sin(yw) * Math.sin(pt) * .09, Math.cos(pt) * .09, Math.cos(yw) * Math.sin(pt) * .09)), L = J.distanceTo(A); if (L > .893) { const k = .893 / L, dx = (J.x - A.x) * (1 - k), dy = (J.y - A.y) * (1 - k), dz = (J.z - A.z) * (1 - k); A.x += dx; A.y += dy; A.z += dz; q.ft[i].x += dx; q.ft[i].y += dy; q.ft[i].z += dz; }
      if (d.g) {      // v2.2.0 步態的腳：直接給位置（不經彈簧，快跑時才不會慢半拍），與站姿之間用 gw 混合
        const gl = d.g.L[i], e = ease(d.g.g), gA = gl.A, gp2 = gl.pt, gy = d.g.yaw + sd * .05, c = Math.cos(gp2), n = Math.sin(gp2); A.lerp(gA, e); q.ft[i].lerp(V(gA.x - Math.sin(gy) * n * .09, gA.y - c * .09, gA.z - Math.cos(gy) * n * .09), e); q.fpit[i] += (gp2 - q.fpit[i]) * e; q.fyaw[i] += wrap(gy - q.fyaw[i]) * e; q.toe[i] += ((gl.g && gp2 > 0 ? -gp2 : gp2 > .3 && gA.y < .3 ? -gp2 * .35 : 0) - q.toe[i]) * e; d.fp[fi] = q.fpit[i] * (1 - e) + gp2 * e; 
        const L2 = J.distanceTo(A); if (L2 > .897) { const m = J.clone().sub(A).multiplyScalar(1 - .897 / L2); A.add(m); q.ft[i].add(m); }
        if (e > .98) { q.kn[i].copy(ik(J, A, .455, .445, V(Math.sin(d.g.yaw), 0, Math.cos(d.g.yaw)).addScaledVector(hx, sd * .06))); d.s['k' + fi] = q.kn[i].clone(); d.s['f' + fi] = f.clone(); continue; } }
      q.kn[i].copy(sm('k' + fi, ik(J, A, .455, .445, hf.clone().addScaledVector(hx, sd * ((M && M.splay) || .22))), 40)); if (!upright || q.kn[i].y < .05) q.kn[i].y = Math.max(.065, q.kn[i].y); }
    if (P.guard || d.dirtN === undefined || d.n % 40 === 0) { d.dirtN = 1; const D = typeof DIRT !== 'undefined' && r._o && r._o.pl && !r._o.ump ? DIRT.get(r._o.pl) : null; if (D && D.level) P.U.dirt.value.fromArray(D.level); }
    P.U.gh.value = r._gh ? r._gh.u.value : 0; P.skin(q);
    d.root.updateMatrixWorld(true);
  }
  const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - .75, 0, 0));
  function drop(r, d, restore) { if (E._hb === r && typeof ballMesh !== 'undefined') { ballMesh.traverse(m => m.layers.set(0)); E._hb = null; } d.P.dispose(); for (const m of d.hide) if (m.updateMatrixWorld === NOP) delete m.updateMatrixWorld; if (restore) { for (const m of d.hide) m.layers.set(0); const b = r.root.children.find(m => m.geometry === shadowGeo); if (b && b.userData.rs) { b.scale.multiplyScalar(1 / .62); b.userData.rs = 0; } } live.delete(r); }
  const seg = document.getElementById('lookSeg');
  const sw = document.createElement('button'); sw.id = 'lookSwitch'; sw.type = 'button'; sw.className = 'abtn'; sw.title = '切換球員外觀';
  sw.onclick = () => { set(look === 'real' ? 'cute' : 'real'); sw.blur(); }; (document.getElementById('actMore') || document.createElement('div')).appendChild(sw);      // v1.16.13：收進「☰ 更多」選單

  function sync() { if (sw) sw.textContent = look === 'real' ? '👤 球員風格：寫實版' : '🧸 球員風格：可愛版'; if (seg) [...seg.children].forEach(b => b.classList.toggle('on', b.dataset.l === look)); }
  function set(v) { look = v === 'real' ? 'real' : 'cute'; try { localStorage.setItem('cpbl_look2', look); } catch (e) { } if (look === 'cute') for (const [r, d] of live) drop(r, d, true); else { cuteRestore(); if (window.CUTEBODY) CUTEBODY.clear(); RB.load(); } sync(); }
  if (seg) seg.addEventListener('click', e => { const b = e.target.closest('button[data-l]'); if (b) { set(b.dataset.l); b.blur(); } });
  sync(); if (look === 'real') RB.load();
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function () { if (before) before.apply(this, arguments); tick(); };
  const PVM = new THREE.Matrix4(); let amb = 0;
  /* v1.17.0 可愛版減負：畫面上不到約 2 像素的零件（遠處球員的睫毛、鈕扣、鞋帶…）移到 layer 30 不畫，靠近時自動恢復；每 24 幀檢查一次 */
  const CV = new THREE.Vector3(); let cn = 0; const culled = new Set();
  function cuteLod() {
    if (++cn % 24) return; const k = 1 / Math.tan(camera.fov * Math.PI / 360) * (window.innerHeight || 720) * (camera.zoom || 1);
    for (const c of scene.children) { const r = c.userData.rig; if (!r) continue; const px = k * c.scale.y / Math.max(.5, camera.position.distanceTo(c.position));
      c.traverse(m => { if (!m.isMesh || m.isInstancedMesh || m.geometry === shadowGeo) return; const b = m.layers.mask; if (b !== 1 && b !== 1 << 30) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); let q = m._rs; if (q === undefined || cn % 240 === 0) { m.getWorldScale(CV); q = m._rs = m.geometry.boundingSphere.radius * Math.max(CV.x, CV.y, CV.z) / c.scale.y; } const d = q * px;
        if (b === 1 ? d < 1.9 : d > 2.3) { if (b === 1) { m.layers.set(30); culled.add(m); } else { m.layers.set(0); culled.delete(m); } } }); }
  }
  function cuteRestore() { for (const m of culled) if (m.layers.mask === 1 << 30) m.layers.set(0); culled.clear(); }
  function tick() {
    if (look === 'cute') { const CB = window.CUTEBODY; if (CB && CB.tick()) { if (culled.size) cuteRestore(); return; } try { cuteLod(); } catch (e) { } return; }
    if (look !== 'real' || typeof E === 'undefined' || !E || !E.F) return;
    if (!RB.ready) { RB.load(); return; }      // 模型資料還在下載：先用原版外觀，好了自動換
    let n = 0; for (const c of scene.children) { const r = c.userData.rig; if (r && !live.has(r) && !r._noReal) { if (++n > 3) break; try { if (!build(r)) r._noReal = true; } catch (e) { r._noReal = true; console.warn('[look]', e.stack); } } }      // 一幀最多建 3 位，避免進場卡頓
    FR.setFromProjectionMatrix(PVM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); if (++amb % 20 === 1) RB.ambient();
    nearN = nearC; nearC = 0; for (const [r, d] of live) { if (r.root.parent !== scene) drop(r, d, true); else try { pose(r, d); } catch (e) { console.warn('[look]', e.stack); drop(r, d, true); r._noReal = true; } }
  }
  // v1.16.14：寫實版比賽球縮小；出手瞬間球從寫實模型的投球手離開
  const bigGeo = ballMesh.geometry, smallGeo = new THREE.SphereGeometry(BALL_R * .42, 18, 12);
  let rel = null, off = null, t0 = 0; const _h = new THREE.Vector3();
  const oldMap = ballMesh.material.map;
  function ballFix() {
    const real = look === 'real', g = real ? smallGeo : bigGeo; if (ballMesh.geometry !== g) ballMesh.geometry = g;
    const mp = real ? seamTex : oldMap; if (ballMesh.material.map !== mp) { ballMesh.material.map = mp; ballMesh.material.needsUpdate = true; }
    const P = typeof E !== 'undefined' && E && E.F && E.F.P, d = real && P && live.get(P.rig);
    if (!d || PL || !d.throwHand) { rel = off = null; return; }
    if (E._hb === P.rig) { d.root.updateMatrixWorld(true); rel = d.throwHand.getWorldPosition(_h).clone(); off = null; return; }
    if (rel && G.phase === 'flight' && ballMesh.visible) { if (!off) { off = rel.clone().sub(ballMesh.position); t0 = performance.now(); if (off.length() > 2.5) off.set(0, 0, 0); }
      const k = 1 - (performance.now() - t0) / 200; if (k > 0) { ballMesh.position.addScaledVector(off, k); ballMesh.updateMatrixWorld(); } else rel = off = null; }
  }
  { const r0 = scene.onBeforeRender; scene.onBeforeRender = function () { r0.apply(this, arguments); try { ballFix(); } catch (e) { console.warn('[look-ball]', e); } }; }
  // 接殺後拿在手上的球不畫到貼地，避免看起來像落地
  { const up = updatePlay; updatePlay = function () { const r = up.apply(this, arguments); if (PL && PL.state === 'held' && PL.plan && PL.plan.air && ballMesh.position.y < .5) ballMesh.position.y = .5; return r; }; }
  window.PLAYERLOOK = { cadence, gaitLeg, GAIT, swingAt, WX, idleKind, live, tick, set, mood, prog, shown, batTex, seamTex, skinTone, get: () => look, count: () => live.size };
})();
