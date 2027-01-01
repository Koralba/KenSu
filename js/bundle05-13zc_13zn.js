/* ===== bundle05-13zc_13zn.js ｜ v1.6.93 整合檔：依序合併 9 個原檔（載入順序不變）；每段以「>>> FILE」標出原檔名，搜尋即可定位 =====
   13zc-wbc-ceremony.js
   13zd-scroll-guard.js
   13zi-weather-more.js
   13zj-cast-taiwan.js
   13zk-heat-life.js
   13zl-idle-life.js
   13zm-wx-gentle.js
   13zn-fielding-moves.js
   13zn-hd-render.js
*/
/* >>>>>>>>>> FILE: 13zc-wbc-ceremony.js >>>>>>>>>> */
/* ===== 13zc-wbc-ceremony.js ｜ WBC 經典賽：頒獎典禮（冠軍／亞軍／季軍上台領獎 → 全部獎項公布 → 合照 → 詢問是否回主畫面）=====
   入口：13zb-wbc.js 的 WBC 在大賽結束（S.done）後呼叫 WBC_CER.play({ S, D, onHome, onStay })。
   獎項：WBC_CER.compute(S, D) 依四強球隊（S.final）的名單與整屆賽程比分，產生「整屆累計成績」再選出各獎項
         （MVP、最佳投手、三振王、救援王、盜壘王、打點王、全壘打王、打擊王、金手套 9 守位、最佳九人＋先發＋救援、最佳總教練）。
         成績不是官方資料：模擬賽的個人成績由名單能力＋該隊整屆得失分隨機產生；玩家親自打的 3D 比賽，打者的真實 ab／h／hr／rbi 會
         由 WBC.afterEnd 記進 S.real，並併入該隊成績（所以你親手打出的全壘打會算數）。結果存在 S.awards，重看頒獎不會變。
   舞台：純 DOM／CSS／canvas（不動 3D 場景），每位球員是一個 SVG 小人，球衣＝隊色、帽子＝隊帽色；煙火與彩帶畫在 canvas。
   時間軸：季軍 → 亞軍 → 冠軍（全員依序上台、掛獎牌、煙火彩帶）→ 獎項逐一揭曉 → 冠軍合照（相機閃光）→「是否回到主畫面？」。右上角可略過。 */
'use strict';
const WBC_CER = (function () {
  const clampN = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = Math.random;
  const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / .7071; };
  const pois = l => { if (l <= 0) return 0; const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L && k < 200); return k - 1; };
  const binom = (n, p) => { let c = 0; for (let i = 0; i < n; i++) if (rnd() < p) c++; return c; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lastName = n => /[\u3400-\u9fff]/.test(n) ? n : String(n).trim().split(/\s+/).pop();
  const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  const MEDAL = [{ ico: '🥇', name: '冠軍', col: '#ffd34d', beam: '#ffe9a0' }, { ico: '🥈', name: '亞軍', col: '#d8e0ea', beam: '#cfe3ff' }, { ico: '🥉', name: '季軍', col: '#d08a4e', beam: '#ffc08a' }];

  /* ================= 一、整屆成績與獎項 ================= */
  function compute(S, D) {
    const inn = S.inn || 9, k9 = inn / 9, ids = S.final.slice(), bats = [], pits = [];
    ids.forEach(id => {
      const t = D.byId[id], gs = S.games.filter(g => g.done && (g.a === id || g.h === id)), n = gs.length;
      const real = S.real && S.real.team === id ? S.real : null, nReal = real ? real.n : 0, nSim = Math.max(0, n - nReal);
      const rs = gs.reduce((a, g) => a + (g.a === id ? g.sa : g.sh), 0), sc = clampN(rs / Math.max(1, n) / 4.5, .6, 1.5);
      t.bat.concat(t.bench).forEach((b, i) => {
        const starter = i < 9, w = starter ? 1 : .3, ab0 = Math.max(0, Math.round(nSim * 3.6 * k9 * w * (.9 + .2 * rnd())));
        const avg = clampN(b.a * (.88 + .12 * sc) + gauss() * .035, .12, .55), h0 = binom(ab0, avg);
        const hr0 = Math.min(h0, pois(ab0 * (b.hr / 520) * sc)), rbi0 = hr0 + pois(h0 * .25 * sc), sb0 = Math.min(8, pois(nSim * (b.sb / 150) * w));
        const r = real && real.bat[b.n] || { ab: 0, h: 0, hr: 0, rbi: 0 };
        bats.push({ n: b.n, id, p: b.p, f: b.f, ar: b.ar, st: starter, ab: ab0 + r.ab, h: h0 + r.h, hr: hr0 + r.hr, rbi: rbi0 + r.rbi, sb: sb0, real: r.ab > 0 });
      });
      const pm = {}, gp = p => pm[p.n] || (pm[p.n] = { n: p.n, id, r: p.r, bb9: p.bb, k9: p.k, ip: 0, er: 0, k: 0, bb: 0, w: 0, l: 0, sv: 0, g: 0 });
      t.cp.sp.concat(t.cp.rp).forEach(gp);
      gs.forEach((g, gi) => {
        const mineA = g.a === id, ra = mineA ? g.sh : g.sa, rf = mineA ? g.sa : g.sh, won = rf > ra, sp = t.cp.sp[gi % t.cp.sp.length], rps = t.cp.rp, cl = rps[rps.length - 1];
        let ip = Math.min(inn, Math.round(sp.ipg * k9 * (.75 + .5 * rnd()) * 3) / 3), raS = Math.min(ra, Math.round(ra * (ip / inn) * (.7 + .6 * rnd()))), left = inn - ip, raL = ra - raS;
        const add = (p, i2, r2) => { const o = gp(p); o.g++; o.ip += i2; o.er += Math.round(r2 * .92); o.k += Math.min(pois(i2 * p.k / 9), Math.ceil(i2 * 1.7)); o.bb += pois(i2 * p.bb / 9); return o; };
        const so = add(sp, ip, raS); const used = [so]; let saved = false;
        if (left > 0) {
          const save = won && rf - ra <= 3 && left >= 1 && rnd() < .85, ci = save ? Math.min(left, Math.max(1, k9)) : 0;
          if (ci > 0) { const rl = Math.max(0, left - ci), p1 = rps[Math.floor(rnd() * (rps.length - 1))], rr = Math.round(raL * rl / Math.max(1, left)); if (rl > 0) used.push(add(p1, rl, rr)); const co = add(cl, ci, raL - rr); co.sv++; saved = true; used.push(co); }
          else { const p1 = rps[Math.floor(rnd() * rps.length)]; used.push(add(p1, left, raL)); }
        }
        if (won) (ip >= inn * 5 / 9 ? so : (used.length > 1 ? used[1 + Math.floor(rnd() * (used.length - 1))] : so)).w++;
        else (ip >= inn * 5 / 9 ? so : used[used.length - 1]).l++;
      });
      Object.values(pm).forEach(o => { o.era = o.ip > 0 ? o.er * 9 / o.ip : 99; pits.push(o); });
    });
    const tcode = id => D.byId[id].code, who = (o, line) => ({ n: o.n, id: o.id, line });
    const avgOf = b => b.ab ? b.h / b.ab : 0, bScore = b => b.h + b.hr * 3 + b.rbi * 1.2 + b.sb * .5 - (b.ab - b.h) * .12;
    const pScore = p => p.w * 5 + p.sv * 3 + p.k * .5 + Math.max(0, 3.5 - p.era) * 3 + p.ip * .3;
    const fmt3 = v => (v >= 1 ? '1.000' : v.toFixed(3).replace(/^0/, ''));
    const bLine = b => `${b.ab} 打數 ${b.h} 安打　${fmt3(avgOf(b))}　${b.hr} 轟 ${b.rbi} 打點${b.sb ? ' ' + b.sb + ' 盜' : ''}`;
    const pLine = p => `${p.w}勝${p.l}敗${p.sv ? ' ' + p.sv + '救援' : ''}　防禦率 ${p.era.toFixed(2)}　${p.ip.toFixed(1)} 局 ${p.k} 三振`;
    const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] || 1, qAB = Math.max(4, med(bats.filter(b => b.st).map(b => b.ab)) * .7), qIP = Math.max(5 * k9, med(pits.filter(p => p.r === 'SP' && p.ip > 0).map(p => p.ip)) * .9);      // 投手獎資格：投球局數要達先發投手的中位數附近
    const top = (arr, f, tie) => arr.slice().sort((x, y) => f(y) - f(x) || (tie ? tie(y) - tie(x) : 0))[0];
    const aw = [], push = (key, ico, title, o, line, extra) => { if (o) aw.push(Object.assign({ key, ico, title, n: o.n, id: o.id, line }, extra || {})); };
    /* MVP：冠軍隊裡綜合貢獻最高者（加一點隨機，前幾名都有機會） */
    const champ = ids[0], mvpPool = bats.filter(b => b.id === champ && b.ab >= 3).map(b => ({ o: b, s: bScore(b) * (.92 + .16 * rnd()), bat: 1 })).concat(pits.filter(p => p.id === champ && p.ip >= 2).map(p => ({ o: p, s: pScore(p) * (.92 + .16 * rnd()), bat: 0 })));
    const mv = mvpPool.sort((x, y) => y.s - x.s)[0];
    const q = bats.filter(b => b.ab >= qAB), pq = pits.filter(p => p.r === 'SP' && p.ip >= qIP);      // 最佳投手只從先發投手選（後援表現歸「最佳救援投手」）
    const bp = top(pq, p => -p.era, p => p.k), ks = top(pits, p => p.k), sv = top(pits.filter(p => p.sv > 0), p => p.sv, p => -p.era);
    const sb = top(bats.filter(b => b.sb > 0), b => b.sb, b => b.h), rb = top(bats, b => b.rbi, b => b.hr), hrk = top(bats.filter(b => b.hr > 0), b => b.hr, b => b.rbi), ba = top(q, avgOf, b => b.h);
    const main = [];
    if (bp) main.push(['bp', '🔥', '最佳投手獎', bp, pLine(bp)]);
    if (ks) main.push(['ks', '⚡', '三振王', ks, `${ks.k} 次三振　${ks.ip.toFixed(1)} 局`]);
    if (sv) main.push(['sv', '🧯', '最佳救援投手', sv, `${sv.sv} 次救援成功　防禦率 ${sv.era.toFixed(2)}`]);
    if (sb) main.push(['sb', '💨', '盜壘王', sb, `${sb.sb} 次盜壘成功`]);
    if (rb) main.push(['rbi', '🎯', '打點王', rb, `${rb.rbi} 分打點　${rb.hr} 轟`]);
    if (hrk) main.push(['hr', '💣', '全壘打王', hrk, `${hrk.hr} 支全壘打　${bLine(hrk)}`]);
    if (ba) main.push(['ba', '🏏', '打擊王', ba, bLine(ba)]);
    main.forEach(m => push(m[0], m[1], m[2], m[3], m[4]));
    /* 金手套：每個守位（含投手）一位 */
    const POS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'], gold = [];
    POS.forEach(pos => {
      if (pos === 'P') { const o = top(pits.filter(p => p.r === 'SP' && p.ip > 0), p => -(p.bb9 + p.era * .8) + gauss() * .8); if (o) gold.push({ pos, n: o.n, id: o.id }); return; }
      const o = top(bats.filter(b => b.p === pos && (b.st || b.ab >= 2)), b => b.f + (pos === 'LF' || pos === 'CF' || pos === 'RF' ? b.ar * .3 : 0) + (b.st ? 4 : 0) + gauss() * 3);
      if (o) gold.push({ pos, n: o.n, id: o.id });
    });
    /* 最佳九人：各守位（含 DH）打擊貢獻最高者＋最佳先發＋最佳後援 */
    const nine = [];
    ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'].forEach(pos => { const o = top(bats.filter(b => b.p === pos && b.ab >= 3), bScore); if (o) nine.push({ pos, n: o.n, id: o.id, line: `${fmt3(avgOf(o))} ${o.hr}轟 ${o.rbi}打` }); });
    const nsp = top(pits.filter(p => p.r === 'SP' && p.ip >= 3), pScore), nrp = top(pits.filter(p => p.r !== 'SP' && p.ip >= 1), pScore);
    if (nsp) nine.push({ pos: 'SP', n: nsp.n, id: nsp.id, line: `${nsp.w}勝 防${nsp.era.toFixed(2)}` });
    if (nrp) nine.push({ pos: 'RP', n: nrp.n, id: nrp.id, line: `${nrp.sv}救 防${nrp.era.toFixed(2)}` });
    const ct = D.byId[champ], res = {
      v: 1, champ, ids,
      mvp: mv ? { ico: '🏅', title: '最有價值球員 MVP', n: mv.o.n, id: champ, line: mv.bat ? bLine(mv.o) : pLine(mv.o), real: !!mv.o.real } : null,
      main: aw, gold, nine, coach: { ico: '🧢', title: '最佳總教練', n: ct.mgr, id: champ, line: `帶領 ${ct.name} 登上世界之巔` }
    };
    return res;
  }

  /* ================= 二、煙火／彩帶（canvas） ================= */
  function mkFx(cv, calm) {
    const ctx = cv && cv.getContext && cv.getContext('2d'); if (!ctx) return { burst() { }, rocket() { }, volley() { }, confetti() { }, stop() { } };
    let W = 0, H = 0, P = [], C = [], raf = 0, last = 0, alive = true; const dpr = Math.min(2, window.devicePixelRatio || 1);
    const fit = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }; fit(); addEventListener('resize', fit);
    const mulN = calm ? .45 : 1;
    function burst(x, y, cols, kind, n) {
      n = Math.round((n || 70) * mulN); kind = kind || 'peony'; const sp0 = 120 + rnd() * 110, c2 = cols[Math.floor(rnd() * cols.length)];
      for (let i = 0; i < n; i++) {
        let vx, vy, sp = sp0 * (kind === 'ring' ? 1 : .35 + rnd() * .75), a = i / n * 6.2832 + rnd() * .1;
        if (kind === 'heart') { const t = a; vx = 16 * Math.pow(Math.sin(t), 3) * 7.5; vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 7.5; }
        else if (kind === 'star') { const r = (i % 2 ? .5 : 1) * sp0 * 1.05; vx = Math.cos(a) * r; vy = Math.sin(a) * r; }
        else { vx = Math.cos(a) * sp; vy = Math.sin(a) * sp; }
        P.push({ x, y, vx, vy, age: 0, life: (kind === 'willow' ? 2.4 : 1.2) + rnd() * .7, col: rnd() < .22 ? '#ffffff' : (i % 5 === 0 ? c2 : cols[i % cols.length]), g: kind === 'willow' ? 70 : 90, d: kind === 'willow' ? 1.3 : 1.7, s: 1.6 + rnd() * 1.6 });
      }
    }
    function rocket(x, ty, cols, kind) { P.push({ rk: 1, x, y: H + 10, vx: (rnd() - .5) * 30, vy: -(H - ty) * 1.25 - 120, ty, age: 0, life: 3, cols, kind, col: '#ffd9a0', g: 0, d: .2, s: 2.2 }); }
    function volley(cols, n, dur, kinds) { kinds = kinds || ['peony', 'ring', 'heart', 'star', 'willow']; n = Math.round(n * (calm ? .6 : 1)); for (let i = 0; i < n; i++) setTimeout(() => { if (alive) rocket(W * (.08 + rnd() * .84), H * (.1 + rnd() * .42), cols, kinds[Math.floor(rnd() * kinds.length)]); }, i * dur / n * 1000 + rnd() * 160); }
    function confetti(n, cols) { n = Math.round(n * mulN); for (let i = 0; i < n; i++) C.push({ x: rnd() * W, y: -20 - rnd() * H * .5, vx: (rnd() - .5) * 60, vy: 60 + rnd() * 90, rot: rnd() * 6, vr: (rnd() - .5) * 9, w: 5 + rnd() * 6, h: 3 + rnd() * 5, col: cols[Math.floor(rnd() * cols.length)], sw: rnd() * 6 }); }
    function tick(ts) {
      if (!alive) return; const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts;
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.age += dt; const k = Math.exp(-dt * p.d); p.vx *= k; p.vy = p.vy * k + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.rk) { ctx.fillStyle = p.col; ctx.fillRect(p.x - 1, p.y, 2.4, 9); if (p.y <= p.ty || p.age > p.life) { burst(p.x, p.y, p.cols, p.kind, 80); P.splice(i, 1); } continue; }
        const u = p.age / p.life; if (u >= 1) { P.splice(i, 1); continue; } ctx.globalAlpha = (1 - u * u) * (.7 + .3 * Math.sin(p.age * 40 + i)); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1 - u * .4), 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      for (let i = C.length - 1; i >= 0; i--) { const c = C[i]; c.y += c.vy * dt; c.x += (c.vx + Math.sin(c.rot + c.sw) * 40) * dt; c.rot += c.vr * dt; if (c.y > H + 20) { C.splice(i, 1); continue; } ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.scale(1, Math.cos(c.rot * 1.7)); ctx.fillStyle = c.col; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); ctx.restore(); }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return { burst, rocket, volley, confetti, stop() { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', fit); }, _count: () => P.length + C.length };
  }

  /* ================= 三、球員小人（SVG） ================= */
  const SKIN = ['#f6d9bd', '#efc9a2', '#d9a77a', '#b57d52', '#8a5a37'];
  function figure(t, name, no, opt) {
    opt = opt || {}; const cjk = /[\u3400-\u9fff]/.test(name), h = hash(name), skin = opt.coach ? SKIN[h % 3] : (cjk ? SKIN[h % 2] : SKIN[h % 5]), jersey = opt.coach ? '#1b2234' : t.c1, trim = opt.coach ? t.c1 : t.c2;
    const lt = c => /^#(f|e|d)/i.test(c) && c.toLowerCase() !== '#d80621' && c.toLowerCase() !== '#d21034', numCol = lt(jersey) ? '#14213d' : '#fff';
    return `<svg viewBox="0 0 40 66" aria-hidden="true"><ellipse cx="20" cy="63.4" rx="11" ry="2.3" fill="#0007"/>
<g class="lg l"><rect x="12.6" y="44" width="6.2" height="16" rx="3" fill="${opt.coach ? '#222a3c' : trim === '#ffffff' ? '#f3f3f3' : trim}"/><rect x="11.6" y="58" width="8.2" height="4.6" rx="2.2" fill="#1a1a1a"/></g>
<g class="lg r"><rect x="21.2" y="44" width="6.2" height="16" rx="3" fill="${opt.coach ? '#222a3c' : trim === '#ffffff' ? '#f3f3f3' : trim}"/><rect x="20.2" y="58" width="8.2" height="4.6" rx="2.2" fill="#1a1a1a"/></g>
<g class="am l"><rect x="3.6" y="24" width="6.4" height="18" rx="3.2" fill="${jersey}"/><circle cx="6.8" cy="43.4" r="3.3" fill="${skin}"/></g>
<g class="am r"><rect x="30" y="24" width="6.4" height="18" rx="3.2" fill="${jersey}"/><circle cx="33.2" cy="43.4" r="3.3" fill="${skin}"/></g>
<rect x="9" y="22" width="22" height="26" rx="8" fill="${jersey}"/><rect x="9" y="42.5" width="22" height="3" fill="${trim}" opacity=".9"/>
${opt.coach ? `<path d="M17.5 22 L20 31 L22.5 22Z" fill="#fff"/><path d="M19 24 L21 24 L21.6 34 L20 36 L18.4 34Z" fill="${t.c1}"/>` : `<text x="20" y="38" font-size="${no > 9 ? 11 : 13}" font-weight="900" text-anchor="middle" fill="${numCol}" stroke="#0007" stroke-width=".35" font-family="Orbitron,sans-serif">${no}</text>`}
<circle cx="20" cy="14.5" r="10" fill="${skin}"/>
<path d="M9.4 13.5 Q9.8 2 20 2 Q30.2 2 30.6 13.5 Z" fill="${opt.coach ? '#222a3c' : t.cap}"/><path d="M8 12.6 Q20 10.2 32 12.6 L34 14.4 Q20 12.8 6.2 14.4Z" fill="${opt.coach ? '#222a3c' : t.cap}"/>
<circle cx="16.4" cy="17" r="1.25" fill="#222"/><circle cx="23.6" cy="17" r="1.25" fill="#222"/><path d="M16.8 20.8 Q20 23.6 23.2 20.8" stroke="#7a3d2b" fill="none" stroke-width="1.2" stroke-linecap="round"/></svg>`;
  }
  function roster(t) {      // 全隊：總教練＋30 名球員（先發野手、板凳、先發投手、後援投手）
    const L = t.bat.concat(t.bench).map(b => b.n).concat(t.sp.map(p => p.n), t.rp.map(p => p.n)); return { coach: t.mgr, players: L };
  }

  /* ================= 四、典禮本體 ================= */
  let root = null, fx = null, dead = true, timers = [];
  const SPEED = () => (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? .35 : 1);
  function sfx(k) {
    try {
      if (k === 'fan') hornSeq(CHARGE, .85); else if (k === 'fan2') { hornSeq([[67, 0, .25], [72, .27, .25], [76, .54, .25], [79, .81, .3], [84, 1.15, 1.1]], .9); cheerDrums(14, 110, .9); }
      else if (k === 'cheer') { flowSfx('cheer', 2.4); crowdRoar(1.6); } else if (k === 'big') { flowSfx('cheer', 3); crowdRoar(2.4); cheerDrums(10, 120, 1); }
      else if (k === 'pop') { tone(180, .22, .5, 'sine', .4); noiseBurst(.12, 2600, .8, .35, 'highpass'); } else if (k === 'shutter') { noiseBurst(.03, 3000, 1, .5, 'highpass'); setTimeout(() => noiseBurst(.04, 2000, 1, .45, 'highpass'), 70); }
    } catch (e) { }
  }
  function play(o) {
    stop(); const S = o.S, D = o.D, sp = SPEED(), calm = sp < 1; dead = false;
    const aw = S.awards || (S.awards = compute(S, D)); if (o.save) o.save();
    root = document.createElement('div'); root.id = 'wbcCer'; root.className = 'cer'; if (calm) root.classList.add('calm');
    root.innerHTML = `<div class="cer-bg"></div><i class="cer-beam b1"></i><i class="cer-beam b2"></i><i class="cer-beam b3"></i>
<div class="cer-crowd">${Array.from({ length: 46 }, () => `<i style="left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 70).toFixed(1)}%;animation-delay:${(rnd() * 3).toFixed(2)}s"></i>`).join('')}</div>
<canvas class="cer-fx"></canvas><div class="cer-hd"></div><div class="cer-stage"><div class="cer-troupe"></div><div class="cer-pod"><div class="p p2" data-r="1"><b>2</b><em></em></div><div class="p p1" data-r="0"><b>1</b><em></em></div><div class="p p3" data-r="2"><b>3</b><em></em></div></div></div>
<div class="cer-aw"></div><div class="cer-flash"></div><div class="cer-frame"></div><button class="cer-skip" type="button">⏭ 略過</button><div class="cer-end"></div>`;
    document.body.appendChild(root); const q = s => root.querySelector(s), hd = q('.cer-hd'), troupe = q('.cer-troupe'), awEl = q('.cer-aw'), stage = q('.cer-stage'), endEl = q('.cer-end'), flash = q('.cer-flash');
    fx = mkFx(q('.cer-fx'), calm); const STOP = { stop: 1 };
    const wait = ms => new Promise((res, rej) => { const id = setTimeout(() => dead ? rej(STOP) : res(), ms * sp); timers.push(id); });
    const T = id => D.byId[id], cols = t => [t.c1, t.c2 === '#ffffff' ? '#ffffff' : t.c2, t.cap, '#ffd34d'];
    const chip = id => wbcChip(T(id));
    const setBeam = c => root.style.setProperty('--beam', c), perRow = () => innerWidth < 560 ? 8 : innerWidth < 900 ? 10 : 11;
    const hdr = (ico, txt, sub, c1, c2) => { hd.innerHTML = `<div class="cer-rib" style="--c1:${c1};--c2:${c2}"><b>${ico} ${txt}</b>${sub ? `<small>${sub}</small>` : ''}</div>`; };
    function buildTroupe(id, medal) {      // 全隊人員排成三排＋總教練（依序從左右兩側走上台）
      const t = T(id), r = roster(t), per = perRow(), all = r.players.map((n, i) => ({ n, no: i + 1 })), rows = []; const rc = Math.ceil((all.length + 1) / per);
      for (let i = 0; i < rc; i++) rows.push([]);
      all.forEach((p, i) => rows[i % rc].push(p)); rows[rc - 1].splice(Math.max(1, Math.floor(rows[rc - 1].length * .25)), 0, { n: r.coach, no: 0, coach: 1 });
      let k = 0, h = '';
      rows.forEach((row, ri) => { h += `<div class="cer-row r${ri}">` + row.map((p, ci) => { const side = (ci + ri) % 2 ? 1 : -1, d = (k++ * .1 * (calm ? .4 : 1)).toFixed(2); return `<div class="cf${p.coach ? ' coach' : ''}" style="--fx:${side * 60}vw;--d:${d}s;--j:${(rnd() * .5).toFixed(2)}s">${figure(t, p.n, p.no, { coach: p.coach })}<i class="med">${medal.ico}</i><span class="nm">${esc(p.coach ? '教練 ' + lastName(p.n) : lastName(p.n))}</span></div>`; }).join('') + `</div>`; });
      troupe.className = 'cer-troupe'; troupe.innerHTML = h; return k;
    }
    async function medalTeam(r) {
      const id = S.final[r], t = T(id), m = MEDAL[r], mine = id === S.my; setBeam(m.beam);
      hdr(m.ico, `${m.name}　${esc(t.name)}`, `${esc(t.en)}${mine ? '　★ 你的球隊' : ''}`, t.c1, t.cap === '#ffffff' ? '#444' : t.cap);
      root.querySelectorAll('.cer-pod .p').forEach(p => p.classList.remove('on')); const pod = q(`.cer-pod .p[data-r="${r}"]`); pod.classList.add('on'); pod.querySelector('em').innerHTML = chip(id);
      sfx(r === 0 ? 'fan2' : 'fan'); const n = buildTroupe(id, m); await wait(500);
      troupe.classList.add('walk'); await wait(n * 100 * (calm ? .4 : 1) + 1500); troupe.classList.remove('walk'); troupe.classList.add('set', 'cheer', 'medal');
      sfx('pop'); fx.volley(cols(t).concat(m.col), r === 0 ? 14 : 8, r === 0 ? 4.2 : 3, null); fx.confetti(r === 0 ? 160 : 90, cols(t).concat(['#ffffff', m.col])); sfx(r === 0 ? 'big' : 'cheer');
      if (r === 0) { stage.classList.add('trophy'); } await wait(r === 0 ? 5200 : 3600);
      if (r !== 0) { troupe.classList.add('leave'); await wait(1100); troupe.innerHTML = ''; troupe.className = 'cer-troupe'; }
    }
    function card(a, big) { return `<div class="cer-awc${big ? ' big' : ''}"><div class="ic">${a.ico}</div><div class="tt">${esc(a.title)}</div><div class="nm">${esc(a.n)}</div><div class="tm">${chip(a.id)} ${esc(T(a.id).name)}</div><div class="ln">${esc(a.line || '')}</div>${a.real ? '<div class="rl">★ 你親手打出的成績</div>' : ''}</div>`; }
    async function awardsPhase() {
      stage.classList.add('away'); root.classList.add('awards'); setBeam('#fff1b0'); hdr('🏆', '大賽獎項', `2026 WORLD BASEBALL CLASSIC`, '#7a5400', '#e6b422'); awEl.classList.add('on');
      for (const a of aw.main) { awEl.innerHTML = card(a); sfx('pop'); fx.burst(innerWidth * (.3 + rnd() * .4), innerHeight * .3, ['#ffd34d', '#fff', T(a.id).c1], 'peony', 60); await wait(2500); }
      const grid = (title, ico, list, f) => `<div class="cer-grid"><h3>${ico} ${title}</h3><div class="g">${list.map((x, i) => `<div class="gi" style="animation-delay:${(i * .22 * (calm ? .4 : 1)).toFixed(2)}s"><small>${esc(x.pos)}</small><b>${esc(lastName(x.n))}</b><span>${chip(x.id)}</span>${x.line ? `<em>${esc(x.line)}</em>` : ''}</div>`).join('')}</div></div>`;
      awEl.innerHTML = grid('金手套獎', '🧤', aw.gold); sfx('cheer'); fx.volley(['#ffd34d', '#fff', '#8fe3ff'], 5, 2.2, ['ring', 'star']); await wait(aw.gold.length * 220 * (calm ? .4 : 1) + 3200);
      awEl.innerHTML = grid('最佳九人（All-WBC Team）', '⭐', aw.nine); sfx('cheer'); fx.volley(['#ffd34d', '#fff', '#ff7de9'], 5, 2.2, ['peony', 'heart']); await wait(aw.nine.length * 220 * (calm ? .4 : 1) + 3200);
      awEl.innerHTML = card(aw.coach); sfx('pop'); fx.burst(innerWidth * .5, innerHeight * .3, ['#ffd34d', '#fff'], 'ring', 70); await wait(2600);
      if (aw.mvp) { awEl.innerHTML = `<div class="cer-mvp"><div class="sp"></div>${card(aw.mvp, 1)}</div>`; sfx('fan2'); setTimeout(() => { if (!dead) sfx('big'); }, 900 * sp); fx.volley(['#ffd34d', '#fff', '#ff8a4d', '#8fe3ff'], 18, 5, null); fx.confetti(180, ['#ffd34d', '#fff', '#ff5a5a', '#5ab0ff']); await wait(6200); }
      awEl.classList.remove('on'); awEl.innerHTML = '';
    }
    async function photo(quick) {      // 冠軍全員合照：相機閃光、定格相框
      root.classList.remove('awards'); const id = S.final[0], t = T(id); stage.classList.remove('away'); stage.classList.add('photo', 'trophy'); setBeam('#ffe9a0');
      root.querySelectorAll('.cer-pod .p').forEach(p => p.classList.remove('on')); q('.cer-pod .p1').classList.add('on'); q('.cer-pod .p1 em').innerHTML = chip(id);
      hdr('📸', `${esc(t.name)}　冠軍合照`, '2026 WORLD BASEBALL CLASSIC', t.c1, t.cap === '#ffffff' ? '#444' : t.cap);
      const n = buildTroupe(id, MEDAL[0]); troupe.classList.add('set', 'cheer', 'medal'); troupe.querySelectorAll('.cf').forEach(f => { f.style.setProperty('--d', '0s'); f.style.animation = 'none'; f.style.opacity = 1; }); void n;
      if (!quick) { await wait(900); for (let i = 0; i < 3; i++) { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); sfx('shutter'); await wait(650); } troupe.classList.remove('cheer'); troupe.classList.add('pose'); }
      q('.cer-frame').innerHTML = `<div class="fr"><b>${chip(id)} ${esc(t.name)}</b><span>2026 WORLD BASEBALL CLASSIC　CHAMPIONS</span></div>`; root.classList.add('framed');
      fx.volley(cols(t).concat('#ffd34d'), 10, 3, null); fx.confetti(120, cols(t).concat('#ffffff')); sfx('big'); await wait(quick ? 200 : 3800);
    }
    function finale() {
      if (!root) return; const pos = S.final.indexOf(S.my), c = T(S.final[0]); q('.cer-skip').style.display = 'none';
      const my = pos === 0 ? `🏆 你帶領 ${esc(T(S.my).name)} 奪下冠軍！` : pos > 0 ? `你的球隊 ${esc(T(S.my).name)} 榮獲${MEDAL[pos] ? MEDAL[pos].name : '殿軍'}。` : `你的球隊 ${esc(T(S.my).name)} 這次止步於${S.games.some(g => g.k === 'QF' && (g.a === S.my || g.h === S.my)) ? '八強' : '預賽'}。`;
      endEl.innerHTML = `<div class="cer-endc"><div class="ti">🎉 頒獎典禮圓滿結束</div><p>${esc(c.name)} 奪下 2026 世界棒球經典賽冠軍！<br>${my}</p><p class="qq">是否回到主畫面？</p><div class="acts"><button class="go" data-c="home" type="button">🏠 返回主畫面</button><button data-c="stay" type="button">📋 留在經典賽（賽果／得獎名單）</button><button data-c="again" type="button">🔁 重看頒獎典禮</button></div></div>`; endEl.classList.add('on');
    }
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('cer-skip')) { skipTo(); return; }
      const c = b.dataset.c; if (!c) return;
      if (c === 'home') { close(); o.onHome && o.onHome(); } else if (c === 'stay') { close(); o.onStay && o.onStay(); } else if (c === 'again') { close(); play(o); }
    });
    let skipping = false; function skipTo() { if (skipping) return; skipping = true; dead = true; timers.forEach(clearTimeout); timers = []; setTimeout(() => { if (!root) return; dead = false; awEl.classList.remove('on'); awEl.innerHTML = ''; fx.volley(['#ffd34d', '#fff'], 6, 2, null); photo(true).then(finale).catch(() => { }); }, 30); }
    (async () => {
      try {
        setBeam('#9cc7ff'); hdr('🏟', '頒獎典禮', '2026 WORLD BASEBALL CLASSIC', '#123a78', '#2f7cff'); sfx('fan'); sfx('cheer'); fx.volley(['#9cc7ff', '#fff', '#ffd34d'], 5, 2.4, null); await wait(2600);
        await medalTeam(2); await medalTeam(1); await medalTeam(0); await awardsPhase(); await photo(false); finale();
      } catch (e) { if (e !== STOP) console.error(e); }
    })();
  }
  function close() { dead = true; timers.forEach(clearTimeout); timers = []; try { fx && fx.stop(); } catch (e) { } fx = null; if (root && root.parentNode) root.parentNode.removeChild(root); root = null; }
  function stop() { close(); }
  function listHTML(aw, D) {      // 賽後「得獎名單」（賽果頁用）
    if (!aw) return ''; const chip = id => wbcChip(D.byId[id]);
    const one = a => `<div class="wa"><span class="i">${a.ico}</span><span class="t">${esc(a.title)}</span><span class="n">${chip(a.id)} <b>${esc(a.n)}</b></span><span class="l">${esc(a.line || '')}</span></div>`;
    const grid = (t, l) => `<div class="wa g"><span class="t">${t}</span><span class="gl">${l.map(x => `<em>${esc(x.pos)} <b>${esc(x.n)}</b> ${chip(x.id)}</em>`).join('')}</span></div>`;
    return `<h4>🏅 大賽獎項</h4><div class="wb-aw">${aw.mvp ? one(aw.mvp) : ''}${aw.main.map(one).join('')}${one(aw.coach)}${grid('🧤 金手套獎', aw.gold)}${grid('⭐ 最佳九人', aw.nine)}</div>`;
  }
  return { compute, play, close, listHTML, _figure: figure, _roster: roster, _mkFx: mkFx, MEDAL };
})();
;

/* >>>>>>>>>> FILE: 13zd-scroll-guard.js >>>>>>>>>> */
'use strict';
/* iOS 橡皮筋回彈防護：手指按下時，若捲動容器剛好在最頂／最底，先位移 1px，
   讓往上／往下的拖曳都被容器自己吸收，不會連動整頁回彈、也不會讓 ✕ 被彈到看不見。 */
(function () {
  const ok = el => { const o = getComputedStyle(el).overflowY; return (o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1; };
  document.addEventListener('touchstart', e => {
    let el = e.target; if (el && el.nodeType !== 1) el = el.parentElement;
    if (el && el.closest && el.closest('input[type=range],canvas')) return;
    while (el && el !== document.body && el !== document.documentElement) {
      if (ok(el)) {
        const max = el.scrollHeight - el.clientHeight;
        if (el.scrollTop <= 0) el.scrollTop = 1; else if (el.scrollTop >= max) el.scrollTop = max - 1;
        return;
      }
      el = el.parentElement;
    }
  }, { passive: true, capture: true });
})();
;

/* >>>>>>>>>> FILE: 13zi-weather-more.js >>>>>>>>>> */
/* ===== 13zi-weather-more.js ｜ 天氣擴充：微風吹落葉／颳風／陽光普照／赤熱炎日 ＋ 夜間天象：星光／月光／極光／流星 =====
   載入順序：在 13zc 之後、14 之前（會包裝 updateNight / applyLighting，所以必須晚於 12、13r、13s）。

   【白天／全天候（新增 3 種天氣情境，另強化 1 種）】
     breeze  微風吹落葉   風速 1.1~3.6 m/s，畫面飄落葉片（受風向左右吹）
     gale    颳風         風速 5.2~9.6 m/s，強陣風、風線、沙塵、狂舞的落葉；風向穩定，飛球明顯受風影響
     scorch  赤熱炎日     氣溫 37~40°C，白熱日光、橘色暈染、熱浪波紋；投手體力消耗更快（hotK=1.8）
     sunny   陽光普照     （原本的晴天）加強日光束、金色光塵、暖色暈光，HUD 顯示「陽光普照」
   以上情境的資料（機率／風／氣溫／轉換）寫在 12-systems.js 的 WX_SCEN / TW_SC / TW_LBL / WX_NEXT 等表格裡。

   【夜間天象（只在夜間比賽、天空夠晴朗時看得到；純視覺，不影響比賽數值）】
     starry  星光燦爛  數千顆閃爍的星＋銀河
     moon    月光皎潔  放大的月亮＋月暈＋冷銀色月光（場地略帶冷色）
     aurora  極光      綠／藍／紫色的極光光幕，緩緩飄動
     meteor  流星雨    不定時劃過夜空的流星（其他天象也偶爾會有單顆流星）
   天象會在比賽中每 3~5 分鐘重新抽一次（需天空晴朗），可於菜單「進階設定」指定。

   【注意】這個檔案「不可使用 Math.random」：區網對戰會把 Math.random 換成同步亂數，視覺特效若吃掉亂數會讓兩邊不同步。
   一律使用下面私有的 wxfR()。 */
'use strict';

/* ---------------- 私有亂數（不碰 Math.random） ---------------- */
const wxfR = (() => { let s = (Date.now() ^ 0x2545F491) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
const wxfRg = (a, b) => a + (b - a) * wxfR();
function wxfWeighted(tb) { let tot = 0; for (const x of tb) tot += x[1]; let r = wxfR() * tot; for (const x of tb) { if ((r -= x[1]) < 0) return x[0]; } return tb[0][0]; }
const wxfVs = () => { try { return typeof vsOn === 'function' && vsOn(); } catch (e) { return false; } };

const WXF = { t: 0, last: 0, leaves: [], streaks: [], motes: [], leafK: 0, leafT: 0, gale: 0, sun: 0, sc: 0 };
const NSKY_LBL = { starry: ['星光燦爛', '✨'], moon: ['月光皎潔', '🌕'], aurora: ['極光閃耀', '🌌'], meteor: ['流星雨', '🌠'] };
const NSKY_MSG = {
  starry: '✨ 雲散天開，夜空繁星點點、銀河隱約可見，星光灑滿球場！',
  moon: '🌕 明月高掛，皎潔的月光與球場燈光交織在一起。',
  aurora: '🌌 天邊竟然出現綠紫色的極光！全場觀眾都抬頭驚呼！',
  meteor: '🌠 流星雨開始了！夜空中一道道流星劃過，快許願！'
};
const NSKY = { kind: 'none', next: 200, t: 0, mt: 8, sayT: 0, s: { starry: 0, moon: 0, aurora: 0, meteor: 0 }, built: false, met: [], dense: [], milky: null, halo: null, aur: [] };

/* ---------------- 天氣情境的選項（菜單、URL 參數共用） ---------------- */
const WXF_SCENS = [['', '隨機（預設）'], ['sunny', '☀️ 陽光普照'], ['breeze', '🍃 微風吹落葉'], ['gale', '💨 颳風'], ['scorch', '🔥 赤熱炎日'], ['calm', '晴朗微風'], ['overcast', '陰天'], ['drizzle', '毛毛雨'], ['heavy', '大雨'], ['storm', '暴雨'], ['plum', '梅雨'], ['thunder', '午後雷陣雨'], ['typhoon', '颱風外圍環流'], ['hot', '悶熱高溫'], ['haze', '空氣霾害'], ['monsoon', '東北季風']];
const WXF_SKIES = [['', '隨機（預設）'], ['starry', '✨ 星光'], ['moon', '🌕 月光'], ['aurora', '🌌 極光'], ['meteor', '🌠 流星'], ['none', '無特殊天象']];

/* ---------------- 狀態判斷 ---------------- */
const wxfOn = () => typeof wxIn === 'function' && wxIn();
const wxfNoNightSkin = () => (typeof KO !== 'undefined' && KO && KO.on && !(typeof CLAY !== 'undefined' && CLAY && CLAY.on));      // 純甲子園外觀沒有夜空
const nightSkyOn = () => !!G.night && G.wxOn !== false && !!G.wx && !G.wx.dome && !G.wx.off && !wxfNoNightSkin();
function wxfClear() { const cl = cloudK(), hz = hazeK(); return (1 - clamp(cl * 1.5, 0, 1)) * (1 - hz * .6) * (1 - clamp(rainK() * 4, 0, 1)); }
function nightSkyLabel() { if (!nightSkyOn() || NSKY.kind === 'none') return null; return wxfClear() > .45 ? NSKY_LBL[NSKY.kind] : null; }
function wxfWantNight() { try { if (wxfVs()) return false; return !!(CFG && CFG.nsky && CFG.nsky !== 'none'); } catch (e) { return false; } }
function wxfSay(msg, toastTxt, col) { try { if (G.mode === 'play' && !G.over) { say(msg); if (toastTxt) toast(toastTxt, '#fff', col || '#38c'); } } catch (e) { } }

/* ---------------- 開賽初始化／強制指定（由 12-systems.js 的 initWeather 結尾呼叫） ---------------- */
function wxfApplyScen(sc) {      // 強制指定天氣情境（菜單／URL／console：wxfApplyScen('gale')）
  if (!G.wx || G.wx.dome || G.wx.off || !(sc === 'sunny' || sc === 'calm' || sc === 'overcast' || sc === 'drizzle' || sc === 'heavy' || sc === 'storm' || TW_SC[sc])) return false;
  const T = TW_SC[sc], PK = PARKS[G.wx.venue] || { dt: 0, wind: 1 };
  G.wxScen = sc; G.cloudBase = cloudFor(sc); G.cloud = G.cloudBase; G.windBoost = scenBoost(sc); G.scT = 900 + wxfR() * 300;
  if (T) { G.rain = G.rainT = T.rain ? T.rain() : 0; G.windBase = clamp(T.wind() * (PK.wind || 1), T.windRange[0], T.windRange[1]); G.windBoost = T.boost; }
  else { G.rain = G.rainT = sc === 'drizzle' ? .1 : sc === 'heavy' ? .58 : sc === 'storm' ? .92 : 0; G.windBase = sc === 'storm' ? 6 : sc === 'heavy' ? 3.5 : sc === 'drizzle' ? 2 : wxfRg(.2, .9); }
  G.windMean = G.windMeanT = G.windBase; G.haze = sc === 'haze' ? .9 : 0; G.heat = (sc === 'hot' || sc === 'scorch') ? 1 : sc === 'sunny' ? .3 : 0;
  G.wx.temp = twTemp(true, false, PK, sc); G.wx.tempT = null; G.wx.spd = G.windMean; G.wxLv = wxLevel(G.rain)[0];
  try { applyLighting(); updateWindHud(); } catch (e) { }
  return true;
}
function wxfPickSky(excl) {      // 依目前天氣調整各天象機率：晴朗無雲星星最亮；霾害／風大時月亮與星光較收斂；極光只在天空清澈時偶爾現身
  const sc = G.wxScen, M = { sunny: { starry: 1.4, meteor: 1.2, aurora: 1.3 }, calm: { moon: 1.2, starry: 1.1 }, haze: { starry: .45, meteor: .4, aurora: .15, moon: 1.3, none: 1.5 }, hot: { starry: .8, aurora: .5 }, monsoon: { aurora: 1.4, moon: .8, none: 1.3 }, gale: { starry: 1.2, moon: .9 }, breeze: { starry: 1.1 } }[sc] || {};
  const tb = [['starry', 26], ['moon', 24], ['meteor', 14], ['aurora', 9], ['none', 22]].filter(x => x[0] !== excl).map(x => [x[0], x[1] * (M[x[0]] ?? 1)]);
  return wxfWeighted(tb);
}
function nightSkyInit() {
  let param = null, pk = null; try { const q = new URLSearchParams(location.search); param = q.get('wx'); pk = q.get('sky'); } catch (e) { }
  const sc = (!wxfVs() && ((CFG && CFG.wxSc) || param)) || '';      // 區網對戰不套用強制天氣（雙方必須一致）
  if (sc) wxfApplyScen(sc);
  else if (G.night && G.wxScen === 'scorch') { G.wxScen = 'hot'; G.cloudBase = cloudFor('hot'); }      // 夜間不會有「赤熱炎日」→ 改成悶熱
  NSKY.kind = 'none'; NSKY.next = wxfRg(170, 300); NSKY.mt = wxfRg(6, 20); NSKY.sayT = 0;
  for (const k in NSKY.s) NSKY.s[k] = 0;
  if (!nightSkyOn()) return;
  const want = (CFG && CFG.nsky) || pk || '';
  NSKY.kind = want && (want === 'none' || NSKY_LBL[want]) ? want : wxfPick0();
  if (want) NSKY.next = 900;      // 指定天象：整場維持
  const cl = wxfClear(); if (NSKY.kind !== 'none') NSKY.s[NSKY.kind] = cl;
}
function wxfPick0() { return wxfRainy() ? 'none' : wxfPickSky(null); }
function wxfRainy() { return G.rain > .1 || (G.cloudBase || 0) > .7; }

/* ---------------- 3D 夜空物件（第一次進入夜間時才建立） ---------------- */
function wxfStarLayer(n, size, bright) {
  const pos = [], col = [], pal = [[.82, .9, 1], [1, .94, .84], [.72, .82, 1], [1, 1, 1]];
  for (let i = 0; i < n; i++) {
    const a = wxfR() * TAU, e = Math.asin(.04 + .96 * wxfR()), r = 468, p = pal[Math.floor(wxfR() * pal.length)], k = bright * (.55 + .45 * wxfR());
    pos.push(r * Math.cos(e) * Math.sin(a), r * Math.sin(e), -r * Math.cos(e) * Math.cos(a)); col.push(p[0] * k, p[1] * k, p[2] * k);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.visible = false; scene.add(p); return p;
}
function wxfMilkyTex() {
  return canvasTex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(120,140,200,0)'); gr.addColorStop(.32, 'rgba(150,165,215,.14)'); gr.addColorStop(.5, 'rgba(218,218,245,.30)'); gr.addColorStop(.68, 'rgba(150,165,215,.14)'); gr.addColorStop(1, 'rgba(120,140,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { const x = wxfR() * w, y = h * (.5 + (wxfR() - .5) * .34), r = 30 + wxfR() * 70, rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, i % 3 ? 'rgba(200,190,255,.11)' : 'rgba(255,214,190,.08)'); rg.addColorStop(1, 'rgba(200,190,255,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.globalCompositeOperation = 'destination-out';      // 暗塵帶
    for (let i = 0; i < 14; i++) { const x = wxfR() * w, y = h * (.5 + (wxfR() - .5) * .2), rx = 40 + wxfR() * 90, ry = 5 + wxfR() * 10; g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x, y, rx, ry, (wxfR() - .5) * .4, 0, TAU); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 2600; i++) { const x = wxfR() * w, y = h * (.5 + (wxfR() + wxfR() + wxfR() - 1.5) * .3), s = wxfR() < .08 ? 2 : 1; g.fillStyle = `rgba(255,255,255,${(.25 + .6 * wxfR()).toFixed(2)})`; g.fillRect(x, y, s, s); }
    g.globalCompositeOperation = 'destination-in';      // 左右兩端淡出
    const eg = g.createLinearGradient(0, 0, w, 0); eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(.18, 'rgba(0,0,0,1)'); eg.addColorStop(.82, 'rgba(0,0,0,1)'); eg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = eg; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  });
}
const WXF_AUR_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const WXF_AUR_FS = [
  'uniform float uT; uniform float uA; uniform float uS; varying vec2 vUv;',
  'float nz(float x){ return sin(x) + .5*sin(x*2.31+1.7) + .25*sin(x*4.7+.3); }',
  'void main(){',
  '  float x = vUv.x, y = vUv.y;',
  '  float base = .20 + nz(x*7.0 + uT*.22 + uS)*.045 + nz(x*19.0 - uT*.35 + uS*2.0)*.014;',
  '  float h = y - base;',
  '  float bright = smoothstep(0.0, .035, h) * exp(-max(h, 0.0)*3.6);',
  '  float rays = .5 + .5*sin(x*150.0 + nz(x*6.0 + uT*.3 + uS)*3.0 + uT*.9);',
  '  rays = mix(1.0, rays, .35 + .65*smoothstep(.02, .45, h));',
  '  float env = smoothstep(0.0, .16, x) * smoothstep(1.0, .84, x);',
  '  float pulse = .62 + .38*sin(uT*.55 + x*5.0 + uS);',
  '  vec3 col = mix(vec3(.18, 1.0, .52), vec3(.25, .62, 1.0), smoothstep(.10, .38, h));',
  '  col = mix(col, vec3(.72, .28, .95), smoothstep(.34, .72, h));',
  '  float a = bright * rays * env * pulse * uA;',
  '  gl_FragColor = vec4(col * 1.5, clamp(a, 0.0, 1.0));',
  '}'].join('\n');
function wxfBuild() {
  if (NSKY.built) return; NSKY.built = true;
  NSKY.dense = [wxfStarLayer(1500, 2.6, .9), wxfStarLayer(260, 4.6, 1)];
  const mk = new THREE.Mesh(new THREE.PlaneGeometry(760, 190), new THREE.MeshBasicMaterial({ map: wxfMilkyTex(), transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  mk.position.set(-90, 250, -340); mk.lookAt(0, 0, 0); mk.rotateZ(.5); mk.visible = false; scene.add(mk); NSKY.milky = mk;
  const hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: radTex, color: 0xaecaff, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  hl.position.copy(moon.position); hl.scale.set(300, 300, 1); hl.visible = false; scene.add(hl); NSKY.halo = hl;
  [[455, 2.3, 190, 1.7], [440, 1.9, 175, 5.3]].forEach(([r, span, y, seed], i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 260, 96, 1, true, Math.PI - span / 2 + (i ? .25 : 0), span),
      new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 0 }, uS: { value: seed } }, vertexShader: WXF_AUR_VS, fragmentShader: WXF_AUR_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    m.position.y = y; m.visible = false; scene.add(m); NSKY.aur.push(m);
  });
  const tt = canvasTex(256, 32, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.6, 'rgba(200,225,255,.35)'); gr.addColorStop(.95, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w * .95, h * .12); g.quadraticCurveTo(w, h / 2, w * .95, h * .88); g.closePath(); g.fill();
    const hg = g.createRadialGradient(w * .94, h / 2, 0, w * .94, h / 2, h * .6); hg.addColorStop(0, 'rgba(255,255,255,1)'); hg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hg; g.fillRect(w * .7, 0, w * .3, h);
  });
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tt, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.visible = false; scene.add(m); NSKY.met.push({ mesh: m, v: new THREE.Vector3(), on: false, age: 0, life: 1, str: 1 });
  }
}
function wxfHideNight() {
  if (!NSKY.built) return;
  NSKY.dense.forEach(p => p.visible = false); NSKY.milky.visible = false; NSKY.halo.visible = false; NSKY.aur.forEach(m => m.visible = false); NSKY.met.forEach(m => { m.on = false; m.mesh.visible = false; });
  try { moon.scale.set(88, 88, 1); } catch (e) { }
}
function wxfMeteor(str) {
  const m = NSKY.met.find(x => !x.on); if (!m) return;
  const az = wxfRg(-70, 70) * Math.PI / 180, el = wxfRg(15, 52) * Math.PI / 180, r = 440, o = m.mesh;
  o.position.set(r * Math.cos(el) * Math.sin(az), r * Math.sin(el), -r * Math.cos(el) * Math.cos(az));
  o.quaternion.set(0, 0, 0, 1); o.lookAt(0, 0, 0);      // 讓貼圖面向原點（鏡頭附近）
  o.rotateZ(wxfR() < .5 ? -wxfRg(.15, .85) : Math.PI + wxfRg(.15, .85));      // 往右下或左下劃過
  o.scale.set(wxfRg(80, 170), wxfRg(3, 5.2), 1);
  m.v.set(1, 0, 0).applyQuaternion(o.quaternion).multiplyScalar(wxfRg(150, 270));
  m.age = 0; m.life = wxfRg(.8, 1.4); m.on = true; m.str = str; o.visible = true; o.material.opacity = 0;
}
function wxfRoll(announce) {
  const old = NSKY.kind, nx = wxfPickSky(old); if (nx === old) return; NSKY.kind = nx;
  if (announce && nx !== 'none') wxfSay(NSKY_MSG[nx], NSKY_LBL[nx][1] + ' ' + NSKY_LBL[nx][0], nx === 'aurora' ? '#2a8' : '#36a');
}

/* ---------------- 每幀更新（掛在 updateNight 後面；夜間才做事） ---------------- */
function wxfNightTick(dt) {
  dt = Math.min(dt || 0, .1);
  if (!nightSkyOn()) { if (NSKY.built) wxfHideNight(); return; }
  wxfBuild(); NSKY.t += dt; const t = NSKY.t, clear = wxfClear();
  if (clear > .62 && NSKY.wasClear === false && NSKY.kind === 'none' && NSKY.next > 20 && NSKY.next < 800) NSKY.next = wxfRg(6, 14);      // 雨停雲散：不用等 3～5 分鐘，很快就換上夜空天象
  NSKY.wasClear = clear > .45;
  NSKY.next -= dt; if (NSKY.next <= 0) { NSKY.next = wxfRg(170, 300); if (clear > .55) wxfRoll(true); }
  for (const k in NSKY.s) NSKY.s[k] += clamp((k === NSKY.kind ? clear : 0) - NSKY.s[k], -dt * .12, dt * .12);      // 約 8 秒淡入／淡出
  const S = NSKY.s;
  const dn = clamp(S.starry * .95 + S.meteor * .6 + S.aurora * .5 + S.moon * .12, 0, 1);
  NSKY.dense.forEach((p, i) => { p.material.opacity = dn * (.72 + .28 * Math.sin(t * (1.9 + i * .8) + i * 2)); p.visible = dn > .01; });
  const mo = clamp(S.starry * .9 + S.meteor * .5 + S.aurora * .3, 0, 1); NSKY.milky.material.opacity = mo; NSKY.milky.visible = mo > .01;
  if (moon.visible) { moon.scale.set(88 + 62 * S.moon, 88 + 62 * S.moon, 1); NSKY.halo.material.opacity = S.moon * (.42 + .06 * Math.sin(t * .7)); NSKY.halo.scale.set(300 + 170 * S.moon, 300 + 170 * S.moon, 1); NSKY.halo.visible = S.moon > .01; } else NSKY.halo.visible = false;
  NSKY.aur.forEach((m, i) => { m.material.uniforms.uT.value = t + i * 11; m.material.uniforms.uA.value = S.aurora * (i ? .6 : .95); m.visible = S.aurora > .01; });
  const gap = { meteor: [.7, 2.4], starry: [12, 30], aurora: [25, 50], moon: [45, 90], none: [50, 110] }[NSKY.kind];
  NSKY.mt -= dt; if (NSKY.mt <= 0) {
    NSKY.mt = wxfRg(gap[0], gap[1]);
    if (clear > .5) {
      wxfMeteor(clear); if (NSKY.kind === 'meteor' && wxfR() < .35) wxfMeteor(clear);
      if (NSKY.kind !== 'meteor' && t - NSKY.sayT > 45 && wxfR() < .4) { NSKY.sayT = t; wxfSay(typeof wxMeteorLine === 'function' ? wxMeteorLine() : '🌠 一顆流星劃過夜空…'); }
    }
  }
  for (const m of NSKY.met) { if (!m.on) continue; m.age += dt; m.mesh.position.addScaledVector(m.v, dt); const u = m.age / m.life; if (u >= 1) { m.on = false; m.mesh.visible = false; continue; } m.mesh.material.opacity = Math.pow(Math.sin(Math.PI * u), .7) * m.str; }
}
{ const _un = updateNight; updateNight = function (dt) { const r = _un.apply(this, arguments); try { wxfNightTick(dt); } catch (e) { console.error(e); } return r; }; }
{ const _al = applyLighting; const _col = new THREE.Color();      // 月光：場地偏冷銀；極光：淡綠；赤熱炎日：日照更強偏暖
  applyLighting = function () {
    const r = _al.apply(this, arguments);
    try {
      if (nightSkyOn()) { const ms = NSKY.s.moon, as = NSKY.s.aurora; if (ms > .01) { hemi.intensity += .06 * ms; hemi.color.lerp(_col.set(0xbfd2ff), .25 * ms); } if (as > .01) hemi.color.lerp(_col.set(0x7fffc0), .08 * as); }
      else if (wxfOn() && !G.night && WXF.sc > .01) { sun.intensity += .12 * WXF.sc; sun.color.lerp(_col.set(0xffe0a8), .5 * WXF.sc); hemi.intensity += .04 * WXF.sc; }
    } catch (e) { }
    return r;
  };
}

/* ---------------- 畫面特效（螢幕空間 2D，每幀從 drawOverlay 呼叫） ---------------- */
const LEAF_COL = [['#6fae3a', '#3f7d24'], ['#9bc24a', '#5d8a2a'], ['#d9b43c', '#a8801f'], ['#c9782c', '#8c4a17'], ['#8a5a2b', '#5a3715']];
function wxfNewLeaf(W, H, dpr, sn, anywhere) {
  const z = .55 + wxfR() * .85;
  return { x: anywhere ? wxfR() * W : (sn >= 0 ? -24 * dpr : W + 24 * dpr), y: wxfR() * H * .8 - H * .05, z, a: wxfR() * TAU, sp: wxfRg(-2.4, 2.4), fl: wxfR() * TAU, fs: wxfRg(2, 5), sw: wxfR() * TAU, ci: Math.floor(wxfR() * LEAF_COL.length), sz: wxfRg(9, 18) };
}
function wxfDrawLeaf(c, L, dpr, nt) {
  const s = L.sz * L.z * dpr, cc = LEAF_COL[L.ci];
  c.save(); c.translate(L.x, L.y); c.rotate(L.a); c.scale(1, Math.cos(L.fl) * .85 + (Math.cos(L.fl) < 0 ? -.15 : .15));      // 翻滾
  c.globalAlpha = (nt ? .72 : .9) * (L.z > 1.2 ? .75 : 1); c.fillStyle = cc[0];
  c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * .62, s, 0); c.quadraticCurveTo(0, s * .62, -s, 0); c.fill();
  c.strokeStyle = cc[1]; c.lineWidth = Math.max(.8, s * .09); c.beginPath(); c.moveTo(-s * 1.05, 0); c.lineTo(s * .85, 0); c.stroke();
  c.restore();
}
function wxfLeaves(c, W, H, dpr, dt, t, sc, ws, sn, cs, rn, nt) {
  let lt = 0;
  if (sc === 'breeze') lt = 1; else if (sc === 'gale') lt = 2.4; else if (ws > 2.2 && rn < .15 && sc !== 'hot' && sc !== 'scorch' && sc !== 'haze') lt = .3 * clamp((ws - 2) / 3, 0, 1.4);      // 其他天氣風夠大時偶爾也有幾片
  WXF.leafK += clamp(lt - WXF.leafK, -dt * .25, dt * .25);
  const A = WXF.leaves, tg = Math.round(WXF.leafK * 20), gk = sc === 'gale' ? 2.6 : 1, gust = G.wx.gust || 0;
  WXF.leafT -= dt; if (A.length < tg && WXF.leafT <= 0) { A.push(wxfNewLeaf(W, H, dpr, sn, A.length < 4)); WXF.leafT = wxfRg(.12, .3) / Math.max(.4, WXF.leafK); }
  for (let i = A.length - 1; i >= 0; i--) {
    const L = A[i], vx = (sn * ws * 34 + (sn >= 0 ? 1 : -1) * 16) * L.z * gk * dpr, vy = (24 + 20 * L.z) * dpr / (sc === 'gale' ? 2.2 : 1) - cs * ws * 10 * L.z * dpr - Math.max(0, gust) * 14 * dpr;
    L.x += (vx + Math.sin(t * L.fs + L.sw) * 22 * dpr * L.z) * dt; L.y += (vy + Math.cos(t * L.fs * .8 + L.sw) * 16 * dpr) * dt; L.a += L.sp * dt * (1 + ws * .15 * gk); L.fl += L.fs * dt * (1 + (gk - 1) * .6);
    if (L.x < -50 * dpr || L.x > W + 50 * dpr || L.y > H + 30 * dpr || L.y < -90 * dpr) { A.splice(i, 1); continue; }
    wxfDrawLeaf(c, L, dpr, nt);
  }
}
function wxfGale(c, W, H, dpr, dt, sn, ws, k) {      // 風線＋沙塵
  const A = WXF.streaks, n = Math.round(30 * k), gust = Math.max(0, G.wx.gust || 0), dx = sn >= 0 ? 1 : -1;
  while (A.length < n) A.push({ x: wxfR() * W, y: wxfR() * H, l: wxfRg(70, 240), v: wxfRg(.8, 1.6), a: wxfRg(.09, .24), w: wxfRg(1, 2.2) });
  if (A.length > n) A.length = n;
  c.save(); c.lineCap = 'round';
  for (const s of A) {
    s.x += dx * s.v * 1100 * dpr * dt * (.6 + ws / 10);
    if ((dx > 0 && s.x - s.l * dpr > W) || (dx < 0 && s.x + s.l * dpr < 0)) { s.x = dx > 0 ? -20 * dpr : W + 20 * dpr; s.y = wxfR() * H; s.l = wxfRg(70, 240); s.v = wxfRg(.8, 1.6); s.a = wxfRg(.09, .24); }
    c.strokeStyle = `rgba(255,255,255,${(s.a * k * (1 + Math.min(gust, 2) * .3)).toFixed(3)})`; c.lineWidth = s.w * dpr; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - dx * s.l * dpr, s.y + s.l * dpr * .04); c.stroke();
  }
  c.fillStyle = `rgba(196,170,120,${(.05 * k * (1 + gust * .15)).toFixed(3)})`; c.fillRect(0, H * .35, W, H * .65);
  c.restore();
}
function wxfSunshine(c, W, H, dpr, dt, t, k, sn, ws) {      // 陽光普照：金色暖光、斜射光束、飄浮光塵
  if (k < .02) return;
  c.save(); c.globalCompositeOperation = 'lighter';
  let g = c.createRadialGradient(W * .9, -H * .08, 0, W * .9, -H * .08, H * 1.25); g.addColorStop(0, `rgba(255,226,150,${(.12 * k).toFixed(3)})`); g.addColorStop(.5, `rgba(255,214,130,${(.04 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,210,120,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) {
    const x0 = W * (.42 + i * .12) + Math.sin(t * .25 + i * 1.7) * W * .02, wd = W * (.03 + .025 * ((i * .37) % 1)), dx = -W * .55, y1 = H * 1.1, a = k * (.045 + .03 * Math.sin(t * .5 + i * 2.3));
    const gr = c.createLinearGradient(x0, 0, x0 + dx, y1); gr.addColorStop(0, `rgba(255,236,190,${a.toFixed(3)})`); gr.addColorStop(.7, `rgba(255,236,190,${(a * .35).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,236,190,0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(x0 - wd * .4, 0); c.lineTo(x0 + wd * .4, 0); c.lineTo(x0 + dx + wd * 1.6, y1); c.lineTo(x0 + dx - wd * 1.6, y1); c.closePath(); c.fill();
  }
  const M = WXF.motes; while (M.length < 26) M.push({ x: wxfR() * W, y: wxfR() * H, r: wxfRg(1.2, 3.2), ph: wxfR() * TAU, v: wxfRg(.6, 1.4) });
  for (const m of M) {
    m.x += (sn * ws * 4 + 7 * m.v) * dpr * dt; m.y -= 9 * m.v * dpr * dt + Math.sin(t * .8 + m.ph) * .1; if (m.x > W + 10) m.x = -10; if (m.x < -10) m.x = W + 10; if (m.y < -10) { m.y = H + 10; m.x = wxfR() * W; }
    const a = .5 * k * (.5 + .5 * Math.sin(t * 1.4 + m.ph)); if (a < .02) continue; c.fillStyle = `rgba(255,240,200,${a.toFixed(3)})`; c.beginPath(); c.arc(m.x, m.y, m.r * dpr, 0, TAU); c.fill();
  }
  c.restore();
}
/* ---------- 熱流（v1.2.1）：細緻的暖色熱浪，取代原本會抖動的白色粗線 ----------
   預先畫好一塊細絲紋理（暖橘＋琥珀，非純白），畫面上切成 3px 細條，每條依高度與時間做很小的水平位移並緩慢上升，
   產生「空氣被烤得扭動」的折射感；位移是平滑的低頻正弦，不會一格一格跳動。 */
let _hsTile = null;
function heatShimmer(c, W, H, dpr, t, k) {
  if (!(k > .02)) return;
  if (!_hsTile || _hsTile.dpr !== dpr) {
    const cv = document.createElement('canvas'), S = Math.round(192 * dpr); cv.width = cv.height = S; const g = cv.getContext('2d'); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 520; i++) { const x = rnd() * S, y = rnd() * S, w = (1.2 + rnd() * 2.2) * dpr, h = (12 + rnd() * 30) * dpr, warm = rnd() < .35, a = .03 + rnd() * .06; g.fillStyle = warm ? `rgba(255,196,120,${a})` : `rgba(255,128,48,${a})`; for (const oy of [-S, 0, S]) { g.beginPath(); g.ellipse(x, y + oy, w, h, 0, 0, 6.2832); g.fill(); } }
    _hsTile = { cv, dpr, S, pat: null };
  }
  if (!_hsTile.pat) _hsTile.pat = c.createPattern(_hsTile.cv, 'repeat'); if (!_hsTile.pat) return;
  const y0 = H * .34, y1 = H * .84, sh = Math.max(2, Math.round(3 * dpr)), scroll = (t * 9 * dpr) % _hsTile.S;
  c.save(); c.fillStyle = _hsTile.pat;
  for (let y = y0; y < y1; y += sh) {
    const u = (y - y0) / (y1 - y0), env = Math.sin(Math.PI * u) * (.45 + .55 * u), amp = (1.1 + 2.4 * u) * dpr;      // 越靠近地面扭動越明顯
    const ox = Math.sin(y * .045 / dpr + t * .85) * amp + Math.sin(y * .013 / dpr - t * .5) * amp * 1.5;
    c.globalAlpha = clamp(k * env * 1.9, 0, 1); c.setTransform(1, 0, 0, 1, ox, -scroll); c.fillRect(-amp * 3, y + scroll, W + amp * 6, sh);
  }
  c.restore();
  const g2 = c.createLinearGradient(0, H * .5, 0, H * .86); g2.addColorStop(0, 'rgba(255,170,70,0)'); g2.addColorStop(.7, `rgba(255,160,60,${(.05 * k).toFixed(3)})`); g2.addColorStop(1, 'rgba(255,150,50,0)'); c.save(); c.fillStyle = g2; c.fillRect(0, H * .5, W, H * .36); c.restore();
  heatGlare(c, W, H, dpr, t, k);
}
/* ---------- 地面熱反光（v1.2.7）：被曬燙的地面微微泛光，幾片柔軟的暖白色反光斑緩慢飄動、明暗起伏（像柏油路上的蜃景），全部是柔邊、低亮度，沒有任何細線 ---------- */
function heatGlare(c, W, H, dpr, t, k) {
  if (!(k > .02)) return;
  c.save(); c.globalCompositeOperation = 'lighter';
  const gy0 = H * .46, gy1 = H, sh = c.createLinearGradient(0, gy0, 0, gy1);      // ① 整片地面的暖色泛光：越靠近鏡頭越亮，隨時間緩慢呼吸
  const br = .8 + .2 * Math.sin(t * .6); sh.addColorStop(0, 'rgba(255,225,165,0)'); sh.addColorStop(.35, `rgba(255,228,175,${(.035 * k * br).toFixed(3)})`); sh.addColorStop(1, 'rgba(255,215,150,0)');
  c.fillStyle = sh; c.fillRect(0, gy0, W, gy1 - gy0);
  for (let i = 0; i < 9; i++) {      // ② 反光斑（蜃景水光）：橫向拉長的柔邊橢圓，位置緩慢漂移、忽明忽暗
    const ph = i * 2.399, fx = (i * .113 + .07 + .03 * Math.sin(t * .17 + ph)) % 1, fy = .54 + (i % 4) * .085 + .012 * Math.sin(t * .5 + ph);
    const x = fx * W, y = fy * H, rw = (90 + (i % 3) * 55) * dpr, rh = (5 + (i % 3) * 2.5) * dpr, a = .085 * k * (.35 + .65 * (.5 + .5 * Math.sin(t * .9 + ph * 1.7))) * (.7 + .3 * (y / H));
    if (a < .004) continue;
    c.save(); c.translate(x + Math.sin(t * .7 + ph) * 6 * dpr, y); c.scale(1, rh / rw);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rw); g.addColorStop(0, `rgba(255,240,205,${a.toFixed(3)})`); g.addColorStop(.55, `rgba(255,222,165,${(a * .38).toFixed(3)})`); g.addColorStop(1, 'rgba(255,210,150,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rw, 0, 6.2832); c.fill(); c.restore();
  }
  c.restore();
}
function wxfScorch(c, W, H, dpr, t, k) {      // 赤熱炎日：白熱天空、橘色暈染、日光眩光、上升熱浪
  if (k < .02) return;
  c.save();
  let g = c.createLinearGradient(0, 0, 0, H * .62); g.addColorStop(0, `rgba(255,244,214,${(.26 * k * (.94 + .06 * Math.sin(t * .9))).toFixed(3)})`); g.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = `rgba(255,150,40,${(.07 * k).toFixed(3)})`; c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .4, W / 2, H * .5, Math.hypot(W, H) * .62); g.addColorStop(0, 'rgba(255,110,20,0)'); g.addColorStop(1, `rgba(255,100,20,${(.2 * k).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighter';
  g = c.createRadialGradient(W * .88, -H * .04, 0, W * .88, -H * .04, H * .75); g.addColorStop(0, `rgba(255,250,225,${(.5 * k * (.92 + .08 * Math.sin(t * 1.3))).toFixed(3)})`); g.addColorStop(.25, `rgba(255,222,150,${(.2 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over'; heatShimmer(c, W, H, dpr, t, k);
  c.restore();
}
let _wxfV = null;
function wxfNightFx(c, W, H, t) {      // 月暈、冷色月光、極光天光
  if (!nightSkyOn()) return; const ms = NSKY.s.moon, as = NSKY.s.aurora;
  if (ms > .02) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(150,180,255,${(.035 * ms).toFixed(3)})`; c.fillRect(0, 0, W, H);
    if (moon.visible) {
      _wxfV = _wxfV || new THREE.Vector3(); _wxfV.copy(moon.position).project(camera);
      if (_wxfV.z < 1 && _wxfV.z > -1) {
        const sx = (_wxfV.x * .5 + .5) * W, sy = (-_wxfV.y * .5 + .5) * H, R = Math.hypot(W, H);
        if (sx > -W * .5 && sx < W * 1.5 && sy > -H * .6 && sy < H * 1.2) {
          const g = c.createRadialGradient(sx, sy, 0, sx, sy, R * .42), a = ms * (.95 + .05 * Math.sin(t * .8)); g.addColorStop(0, `rgba(215,230,255,${(.3 * a).toFixed(3)})`); g.addColorStop(.12, `rgba(180,205,255,${(.13 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(160,190,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
          c.translate(sx, sy); for (let i = 0; i < 7; i++) { const ang = Math.PI * (.1 + .8 * ((i * .618 + .2) % 1)) + Math.sin(t * .4 + i * 2) * .03, len = R * (.4 + .3 * ((i * .41) % 1)), wd = R * .012; const gr = c.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len); gr.addColorStop(0, `rgba(190,215,255,${(.05 * a).toFixed(3)})`); gr.addColorStop(1, 'rgba(190,215,255,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(ang - wd / len) * len, Math.sin(ang - wd / len) * len); c.lineTo(Math.cos(ang + wd / len) * len, Math.sin(ang + wd / len) * len); c.closePath(); c.fill(); }
        }
      }
    }
    c.restore();
  }
  if (as > .02) { const g = c.createLinearGradient(0, 0, 0, H * .5); g.addColorStop(0, `rgba(70,255,170,${(.07 * as * (.8 + .2 * Math.sin(t * .6))).toFixed(3)})`); g.addColorStop(1, 'rgba(70,255,170,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore(); }
}
function drawWxFx(c, W, H) {
  const now = performance.now(), dt = clamp((now - (WXF.last || now)) / 1000, 0, .1); WXF.last = now; WXF.t += dt; const t = WXF.t;
  if (!wxfOn()) return;
  const dpr = W / VW(), sc = G.wxScen, cl = cloudK(), rn = rainK(), nt = !!G.night, ws = G.wx.spd || 0, wd = (G.wx.dir || 0) * Math.PI / 180, sn = Math.sin(wd), cs = Math.cos(wd);
  const sunT = (!nt && sc === 'sunny') ? (1 - cl) * (1 - clamp(rn * 3, 0, 1)) : 0; WXF.sun += clamp(sunT - WXF.sun, -dt * .15, dt * .15);
  const scT = (!nt && sc === 'scorch') ? (1 - clamp(rn * 3, 0, 1)) : 0; WXF.sc += clamp(scT - WXF.sc, -dt * .12, dt * .12);
  const gT = sc === 'gale' ? 1 : 0; WXF.gale += clamp(gT - WXF.gale, -dt * .3, dt * .3);
  try { wxfSunshine(c, W, H, dpr, dt, t, WXF.sun, sn, ws); } catch (e) { }
  try { wxfScorch(c, W, H, dpr, t, WXF.sc); } catch (e) { }
  try { wxfNightFx(c, W, H, t); } catch (e) { }
  try { if (WXF.gale > .02) wxfGale(c, W, H, dpr, dt, sn, ws, WXF.gale); else WXF.streaks.length = 0; } catch (e) { }
  try { wxfLeaves(c, W, H, dpr, dt, t, sc, ws, sn, cs, rn, nt); } catch (e) { }
}

/* ---------------- 菜單：進階設定裡的「天氣情境」「夜空天象」 ---------------- */
(function wxfMenu() {
  const fill = (id, list, key) => { const el = document.getElementById(id); if (!el) return; el.innerHTML = list.map(([v, n]) => `<option value="${v}">${n}</option>`).join(''); el.value = (CFG && CFG[key]) || ''; el.onchange = () => { CFG[key] = el.value; }; };
  try { fill('selWx', WXF_SCENS, 'wxSc'); fill('selSky', WXF_SKIES, 'nsky'); } catch (e) { console.error(e); }
})();
;

/* >>>>>>>>>> FILE: 13zj-cast-taiwan.js >>>>>>>>>> */
/* ===== 13zj-cast-taiwan.js ｜ 左下角主播／球評：台灣味趣味播報（台灣用語、梗、天氣與夜空天象連動） =====
   載入順序：在 13zi 之後、14 之前（會包裝 09 的 SAYX / COLOR，並覆寫 12 的 TW_MSG、13zi 的 NSKY_MSG）。

   做法：不動原本的播報邏輯。每次播報先照舊呼叫原函式（原本的亂數消耗完全不變），
        再依機率改用這裡的「台灣味」台詞；沒抽中或出錯就退回原句，所以不會壞掉。
   天氣連動：颳風／微風／赤熱炎日／陽光普照／悶熱／霾害／梅雨／雷雨／颱風／季風／各級雨勢，
            以及夜間的星光／月光／極光／流星，都有專屬台詞（大巨蛋則會有「冷氣開很大」的梗）。
   【注意】這個檔案「不可使用 Math.random」：區網對戰會把它換成同步亂數，視覺／文字不能吃掉亂數。一律用私有的 R()。 */
'use strict';
(function () {
  const R = (() => { let s = (Date.now() ^ 0x5bd1e995) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
  const chance = p => R() < p;
  const recent = [];
  function fresh(arr) {      // 從台詞池挑一句，避開最近講過的
    const pool = arr.filter(x => !recent.includes(x)); const a = pool.length ? pool : arr; const v = a[Math.floor(R() * a.length)];
    recent.push(v); if (recent.length > 40) recent.shift(); return v;
  }

  /* ---------------- 天氣／天象台詞 ---------------- */
  function wxState() {
    try {
      if (!G.wx || G.wxOn === false) return null;
      if (G.wx.dome) return 'dome';
      if (G.wx.off) return null;
      const sc = G.wxScen, rain = G.rain || 0;
      if (sc === 'thunder' || sc === 'plum' || sc === 'typhoon') return sc;      // 這幾種雨天情境有專屬台詞（不論雨量）
      if (rain >= .8) return 'storm'; if (rain >= .55) return 'heavy'; if (rain >= .3) return 'rain'; if (rain >= .06) return 'drizzle';
      return sc;
    } catch (e) { return null; }
  }
  const WXL = {
    dome: ['巨蛋裡冷氣開得很強，外面下什麼都跟我們無關，舒服啦', '大巨蛋就是爽，不怕風不怕雨，連蚊子都進不來', '室內球場，球迷穿短袖看球都不會冷，這就是小確幸'],
    sunny: ['今天太陽超大，防曬乳有擦的舉手！', '陽光普照，球場亮晶晶，簡直是棒球天氣的最佳代言人', '天氣好到讓人想請假來看球，這樣的好天氣不看球太可惜', '大太陽高掛，外野手戴著帽沿壓低，眼睛瞇成一條線'],
    scorch: ['赤熱炎日！地表溫度可以煎蛋了，各位要多補充水分', '熱浪在球場上翻滾，球員都快被烤成肉乾，投手體力掉超快', '這種天氣，球員流的汗比手搖飲的冰塊融得還快', '太陽毒辣辣，看台上的扇子和飲料今天銷量一定破表', '熱到連草皮都在冒煙，守備員要小心中暑，球迷也是！'],
    hot: ['悶熱到不行，連空氣都黏黏的，球員汗流浹背', '濕氣很重，感覺像整個人泡在蒸籠裡，投手手上都是汗', '這種悶熱天氣，冰涼的飲料一定賣翻'],
    breeze: ['微風輕輕吹，落葉在場邊打轉，好有秋天的氛圍', '涼涼的風吹過來，樹葉沙沙響，這種天氣打球最舒服', '幾片落葉隨風飄過球場，要是配上一杯熱奶茶就更完美了', '微風徐徐，旗子輕輕擺動，今天是很適合看球的好天氣'],
    gale: ['風超大！帽子要抓好，不然會被吹到外太空', '旗桿被吹得啪啪響，落葉和沙塵滿場亂飛，外野手要小心', '今天這風，高飛球根本是在玩「風箏」，守備員眼睛要睜大', '強風來襲！投手的球路也可能被吹歪，這下難預測了', '風吹得人站不穩，球迷的頭髮已經全部起飛了'],
    calm: ['今天天氣不錯，風也不大，球員應該很好發揮', '天氣穩穩的，球員可以專心打球，沒有天氣的藉口'],
    overcast: ['天空灰灰的，雲層有點厚，今天看球要帶件薄外套', '陰陰的天氣，沒有大太陽曬，其實滿舒服的', '雲層厚厚的，高飛球更不好判斷，外野手要注意囉'],
    drizzle: ['毛毛雨飄下來了，球員的帽沿開始滴水，球迷要不要撐傘？', '細細的雨絲，不大但黏黏的，場地開始有點濕', '毛毛雨就像手搖飲的少冰，不多但就是有感'],
    rain: ['雨一直下，場地變濕滑，傳球、接球都要多小心', '下雨了！球迷穿起雨衣，雨衣海浪在看台上很壯觀', '雨水打在球帽上，滴答滴答，投手手滑要小心'],
    heavy: ['大雨嘩啦嘩啦，球濕濕滑滑，投手握球好困難', '雨好大！球場已經水汪汪，外野手滑倒的風險很高', '這雨下得像天空破了個洞，主審隨時都可能考慮暫停'],
    storm: ['暴雨狂瀉！球場快變成游泳池，這場比賽能不能打完都是未知數', '雨大到看不清楚球，守備員只能憑感覺，全場都在祈禱雨小一點'],
    plum: ['梅雨鋒面滯留，空氣濕黏黏的，這種天氣衣服永遠曬不乾', '梅雨季的天氣，濕度爆表，連球棒都濕濕的', '又濕又黏的梅雨天，球員的手都是滑的，真的好難握球'],
    thunder: ['午後雷陣雨來勢洶洶，雲堆得好高，打雷了大家要小心', '轟隆隆！午後雷陣雨說來就來，比前任還不給人心理準備', '雷聲一響，全場都跟著抖一下，下一秒是不是就要傾盆大雨？'],
    typhoon: ['颱風外圍環流接近，風一陣一陣，球場旗桿快被吹彎了', '外圍環流的威力不容小覷，風雨交加，球員真的很拚', '颱風快來了，這場球會不會變成颱風假加班打？大家都很關注'],
    monsoon: ['東北季風又來報到，風濕濕冷冷的，外套記得穿好', '季風吹得又穩又涼，球員站在場上手都有點僵', '東北季風的味道，這就是台灣冬天的標準配備'],
    haze: ['空氣有點霾，遠方的高樓都模糊了，高飛球更難判斷', '今天空汙不太理想，有帶口罩的球迷很有先見之明', '霾霾的天空讓高飛球很難看，外野手要多瞇一下眼睛']
  };
  const SKYL = {
    starry: ['抬頭一看，滿天星星，今天的夜空美到不真實！', '銀河隱約可見，這種夜空在台灣真的不多見，看球還能看星星，賺到！', '星光點點，球場燈光和星星同台競技，浪漫指數破表', '夜空繁星閃爍，球迷拿手機拍星空的比拍球還多，這很合理'],
    moon: ['月亮又大又圓，簡直像掛在天上的大燈泡，超美的啦', '月光皎潔，球場燈光和月光交織在一起，氣氛直接拉滿', '今晚月色很美，球打得也很美，這種夜晚我可以一直看下去', '月亮高高掛，風有點涼，這種夜晚來看球根本是人生享受'],
    aurora: ['天邊竟然出現極光！台灣球場看極光，這是什麼神展開啊！', '綠色紫色的光幕在天上飄，全場觀眾都抬頭拍照，球員也偷瞄一下', '極光！這輩子能在球場看到極光，簡直可以吹一輩子', '極光和球場燈光一起閃，這個畫面今晚大概要洗版了'],
    meteor: ['流星劃過！快許願！希望我的球隊可以全勝！', '又一顆流星！這夜空今天太忙，球場也跟著浪漫起來', '流星雨正在上演，大家邊看球邊許願，願望清單都排滿了', '天上流星一道道，場上球一顆顆，今晚真是精彩的夜晚']
  };
  const NIGHTL = ['夜間比賽的燈光超有氣氛，球場像舞台一樣閃亮', '夜裡看球最對味，一邊吹涼風一邊吃宵夜，人生贏家', '燈塔全開，整個球場亮得像白天，球迷的聲音在夜裡特別響'];
  function skyKind() { try { return (G.night && typeof nightSkyLabel === 'function' && nightSkyLabel()) ? NSKY.kind : null; } catch (e) { return null; } }
  const RAINYS = ['drizzle', 'rain', 'heavy', 'storm', 'plum', 'thunder', 'typhoon'];
  const NRAINL = {
    drizzle: ['夜裡飄著毛毛雨，燈光下一絲絲雨線閃閃發亮，美是美，但球有點滑', '毛毛雨在燈塔下飛舞，像灑了一層金粉，好有氣氛'],
    rain: ['夜雨嘩啦嘩啦，燈光下的雨絲像銀線一樣，看台上雨衣一片，壯觀！', '晚上下雨，球場燈光把雨絲照得亮晶晶，球員的帽沿一直滴水'],
    heavy: ['夜裡大雨傾盆，燈光被雨打得一片朦朧，場上球員像在水簾洞裡打球', '大雨夜！球場積水反光，整個場地像鏡子一樣，守備要小心滑'],
    storm: ['夜間暴雨，天色黑漆漆、雨打在燈塔上轟轟響，這種天氣真的是極限挑戰', '暴雨夜！雨大到燈光都糊成一片，這場比賽能不能打完，大家都在祈禱'],
    plum: ['夜裡的梅雨細細密密，空氣又濕又涼，球員的手都是滑的', '梅雨夜，燈光下的雨絲慢慢飄，感覺全場都泡在濕氣裡'],
    thunder: ['夜間雷雨！閃電一亮整個球場亮如白晝，雷聲一響全場都跟著抖', '深夜雷陣雨，轟隆隆的雷聲搭配閃電，這氣氛比恐怖片還刺激', '夜裡打雷閃電，球迷抓緊雨衣，球員也偷看天空，今晚好驚險'],
    typhoon: ['夜裡颱風外圍環流來襲，風雨交加燈塔都在搖，大家小心安全', '颱風夜的球場，風大雨大，旗桿被吹得嗚嗚叫，球員真的很拚']
  };
  function weatherPool(c) {
    const L = [], st = wxState(); if (!st) return L;
    if (G.night && NRAINL[st]) L.push(...NRAINL[st], ...NRAINL[st]); else if (WXL[st]) L.push(...WXL[st]);
    if (G.night && st !== 'dome') { const sk = skyKind(); if (sk && SKYL[sk]) L.push(...SKYL[sk], ...SKYL[sk]); else if (['calm', 'sunny', 'breeze', 'gale'].includes(st)) L.push(...NIGHTL); }
    if (st === 'sunny' && G.night) L.length = 0, L.push(...(skyKind() ? SKYL[skyKind()] : NIGHTL));      // 夜裡的「晴」改講夜景，不講太陽
    if (st === 'dome' && G.night) L.push(...NIGHTL);
    return L;
  }
  const windy = () => { try { return !!(G.wx && !G.wx.dome && G.wx.spd >= 5); } catch (e) { return false; } };
  const hotDay = () => { try { return !!(G.wx && !G.wx.dome && (G.wxScen === 'scorch' || G.wxScen === 'hot')); } catch (e) { return false; } };

  /* ---------------- 主播台詞（每個事件一組；回傳字串陣列） ---------------- */
  const FUN = {
    pitchStart(c, p, n) {
      const b = c.b.name, pn = p.name, L = [
        `${c.strikes}好${c.balls}壞，${pn}把球捏在手上，氣氛超緊繃`, `來囉來囉！第${n}球，${pn}站在投手丘上超有架勢`, `${pn}深呼吸一口氣，${b}也站穩了，大家屏息以待`, `${b}眼神殺氣騰騰，今天的他有點不一樣喔`,
        `${pn}和${b}的對決開始，爆米花準備好了嗎？`, `${pn}看完暗號點點頭，這球交給他，穩啦`, `${c.strikes}好${c.balls}壞，連看台的啦啦隊都安靜了，這個對決太好看`, `這個對決比追劇還讓人停不下來！第${n}球來了`];
      if (c.full) L.push('滿count啦！心臟要夠大顆，這球真的是賭上全部！', '三壞兩好！連我手心都在冒汗，比等外送還煎熬');
      if (c.loaded) L.push(`滿壘！壓力大到${pn}想喊「我要回家」`, '壘上塞滿人，比尖峰時間的捷運還擠！');
      if (c.risp && c.late) L.push('得點圈有人，這種局面最考驗心臟，根本連續劇最高潮');
      if (c.strikes === 2) L.push(`兩好球了，${pn}準備送${b}回休息區喝茶！`, `${b}要縮短揮棒，不然下一球就要回去喝茶了`);
      if (c.balls === 3) L.push(`三壞球！${pn}再不投進去，教練的白頭髮又要多幾根`);
      if (c.tired) L.push(`${pn}汗如雨下，感覺球越來越重，牛棚的電話是不是要響了？`);
      if (c.last && c.close) L.push('最後關頭，每一球都是一生懸命，站著看的人請坐好！');
      return L;
    },
    strikeLook(c, pt, f) {
      const b = c.b.name, pn = c.p.name; f = f || '這球';
      const L = [`${f}！${b}看傻眼，好球！`, `主審手一舉：「好球！」${b}還在原地思考人生`, `這球壓在邊角，${b}連棒子都沒動，欸欸欸這樣不行啦！`, `好球！${c.strikes}好${c.balls}壞，${pn}今天控球超穩的`, `${b}站著賞景，賞完是好球，主審說謝謝再聯絡`, `角度刁鑽到連${b}都想說聲：讚啦`];
      if (c.strikes === 2) L.push(`兩好球在身，${b}現在壓力山大！`);
      return L;
    },
    strikeSwing(c, pt, f) {
      const b = c.b.name; f = f || '這球';
      const L = [`揮空啦！${f}，${b}這棒是在趕蚊子嗎？`, `咻～揮棒落空！${b}：「欸球呢？」`, `${b}被騙到了，棒子畫出一個漂亮的空氣圈`, `${f}，揮空！${c.strikes}好球，${b}尷尬地笑一下`, `空棒！風都被${b}揮出聲了，球卻不在那`, `${b}這棒揮得很帥，可惜球不領情，揮空啦`];
      if (c.strikes === 2) L.push(`揮空！${b}被逼到角落，快沒退路了！`);
      return L;
    },
    ball(c) {
      const b = c.b.name, pn = c.p.name;
      const L = [`壞球！${b}眼睛超亮，忍住沒揮，${c.balls}壞${c.strikes}好`, `這球偏了，${b}：「想騙我？沒那麼容易啦！」`, `${pn}這球失控，壞球！主審連頭都沒點`, `壞球～${b}選球像在選手搖飲甜度，微糖少冰一絲不苟`, `偏高偏低一點點，壞球！${c.balls}壞${c.strikes}好`];
      if (c.balls === 3) L.push(`三壞了！${pn}再丟壞球，教練的白頭髮要變多了`, `三壞球，${pn}不能再閃了，再閃就變保送啦！`);
      if (c.balls === 3 && c.strikes === 2) L.push('滿count啦！這球看你的了！');
      return L;
    },
    foul(c, high) {
      const b = c.b.name;
      return high ? ['高高的界外飛球，看台觀眾準備搶球啦！', '界外高飛球，球迷已經在比誰的手套大了', '打得好高！可惜是界外，看台那邊先撿到球的人賺到'] :
        [`界外！${b}死纏爛打，像極了追著你要報告的主管`, '界外！差那麼一點點，可惜到不行', `界外球，${b}還活著！繼續黏著投手不放`, `${b}這是在跟投手玩「你丟我就打」嗎？界外！`];
    },
    k(c, b, sw, f) {
      const pn = c.p.name, bn = b.name, end = c.outs + 1 >= 3; f = f || '這球';
      const L = sw ? [`三振！！${bn}被${pn}送回座位，請慢走！`, `揮空三振！${f}，${bn}原地蒸發！`, `K掉！${bn}被三振，${pn}笑得很開心`, `三振出局！${bn}回休息區的背影有點孤單…`] :
        [`看三振！${bn}傻在原地，主審：「好球，三振。」`, `站著不動就三振啦！${bn}今天的棒子是借來的嗎？`, `看著球進來完全沒反應，${bn}這下尷尬了…`, `看三振～！邊角被${pn}吃得死死的，漂亮！`];
      if (c.risp && !end) L.push(`危機解除！${pn}三振化解，這根本是救火隊！`);
      if (end) L.push(`三振終結這局！${pn}笑著走回休息區，爽啦！`);
      return L;
    },
    bb(c, b) {
      const pn = c.p.name, bn = b.name;
      const L = [`四壞球保送！${bn}好整以暇，慢慢走上一壘`, `保送！${pn}的控球像手搖飲的冰塊，突然就不見了`, `四壞球，${bn}選到保送，白吃一個壘包！`, `${bn}有夠有耐心，忍到最後選到保送，比排隊買爆款手搖飲還有毅力`];
      if (c.loaded) L.push(`滿壘還保送！押出一分，${pn}現在心裡一定在喊「不要啊」`);
      return L;
    },
    hbp(c, b) { const pn = c.p.name, bn = b.name; return [`觸身球！${bn}挨了一下，揉揉手臂乖乖上一壘`, `噢！打到了！${bn}痛到皺眉，但還是帥氣走向一壘`, `${pn}：「歹勢歹勢！不是故意的！」觸身球，${bn}上一壘`]; },
    contact(c, pl, area, kind) {
      const r = pl.res || {}, Q = r.Q || .5, b = c.b.name, L = [];
      if (Q > .85) L.push(`「叩！」超清脆！${kind}飛向${area}，這聲音超療癒`, `甜蜜點！${kind}往${area}狂奔，球在天上很忙`, `打得太漂亮了！${kind}直奔${area}！`);
      else if (Q > .6) L.push(`${b}一棒揮出，${kind}朝${area}去了！`, `${kind}往${area}飛，大家的眼睛都跟著球轉！`);
      else if (Q < .3) L.push(`勉強碰到，${kind}軟綿綿飄向${area}…`, `這球像沒吃飽，${kind}晃晃悠悠往${area}`);
      else L.push(`${b}擊出${kind}！方向${area}！`);
      if (r.broken) L.unshift(`斷棒啦！${b}的球棒當場投降，${kind}往${area}去`);
      if (pl.sim && pl.sim.hug) L.push(`球貼著邊線飛，界內還是界外？${area}方向，心臟快跳出來！`);
      if (pl.kind === 'fb' && windy()) L.push(`風這麼大，${kind}飄向${area}，守備員小心被風玩弄！`);
      if (pl.kind === 'fb' && hotDay()) L.push(`大熱天，${kind}飛向${area}，外野手汗流浹背追球中！`);
      return L;
    },
    hr(c, b, pl) {
      const bn = b.name, left = G.on.filter(Boolean).length + 1, n = Math.max(left, (pl && pl.hrN) || 0), bef = c.diff - (n - left), d = bef + n;
      const kind = n === 4 ? '滿貫全壘打' : n === 3 ? '三分砲' : n === 2 ? '兩分砲' : '陽春全壘打';
      const L = [`${bn}一棒送出${kind}！！球直接飛離地球表面！`, `bye bye～！${bn}的${kind}，球已經在去夜市的路上了！`, `太扯了吧！${kind}！球迷全部站起來尖叫，連屋頂都在顫抖！`, `沒在怕的！${bn}這棒超猛，${kind}直接送進看台！`, `全壘打啦！！${bn}今天是不是吃了雞排加珍奶？打得超有力！`, `${kind}～！這球一出去，比賽的劇本直接改寫！`, `轟～！${bn}把球打到外太空，守備員只能目送！`];
      if (n === 4) L.unshift(`滿貫砲！！四分入袋，${bn}一棒定江山，根本神之一手！`, `大滿貫啦～！看台瘋了、我也瘋了！`);
      if (bef < 0 && d > 0) L.unshift(`逆轉！！${bn}翻轉戰局，這劇本連編劇都不敢寫！`);
      else if (bef < 0 && d === 0) L.unshift(`追平啦！${bn}的${kind}把比分扳平，這下好看了！`);
      else if (bef === 0) L.unshift(`${bn}打破僵局，${kind}！全場嗨翻天！`);
      if (c.bot && c.last && bef <= 0 && d > 0) L.unshift(`再見全壘打！！${bn}一棒結束比賽，球迷嗨翻天！`);
      if (G.night) L.push(`${bn}這球直奔夜空，連星星都被嚇到！`);
      if (windy()) L.push(`在這種大風天還能打出去，${bn}的力量連風都擋不住！`);
      if (hotDay()) L.push(`這麼熱的天還能轟出去，${bn}的體力是鐵打的吧！`);
      return L;
    },
    hit(c, b, n, pl, area, nm) {
      const bn = b.name, st = b.st, L = [];
      if (n === 1) L.push(`${area}方向，${nm}！${bn}穩穩上壘，拿穩小確幸`, `落地了！${nm}，${bn}站上一壘，球迷嗨起來！`, `${bn}把球敲進${area}，這支安打超Q的！`, `${nm}！球跑到${area}，守備員只能追著球跑`);
      if (n === 2) L.push(`${area}！二壘安打！${bn}腳底生風，一路衝上二壘！`, `長打來了！${bn}跑得像在趕最後一班公車！`);
      if (n === 3) L.push(`三壘打！！${bn}像在趕最後一班捷運，一路狂奔衝上三壘！`, `${area}！球越滾越遠，${bn}拼了命衝三壘，太拚了吧！`);
      if (c.risp && c.outs < 2) L.push(`得點圈有人，${bn}這支安打超及時，根本及時雨！`);
      if (st && st.h >= 2) L.push(`${bn}今天第${st.h}支安打，手感熱到可以煎蛋了！`);
      if (c.late && c.close) L.push(`關鍵時刻的${nm}，這支安打超值錢！`);
      return L;
    },
    catchOut(c, f, pl) {
      const pos = POS_FULL[f.pos], nm = f.pl.name, deep = pl.dist > 75 * FIELD_K;
      const L = [`${pos}${nm}穩穩接殺！出局！超穩的啦！`, `接住了！${pos}把球收進手套，一人出局，乾淨俐落！`];
      if (pl.kind === 'fb' && deep) L.push(`這球飛超遠！${pos}退到牆邊硬是接住，帥啦！`);
      if (pl.kind === 'pu') L.push('內野小飛球，小菜一碟，接殺！');
      if (pl.kind === 'ld') L.push(`平飛球！${pos}反應神速，直接接殺！`);
      if (pl.foul) L.unshift(`界外也接得到？${pos}真的有夠拚！`);
      if (pl.kind === 'fb' && windy()) L.push(`風這麼大還能穩穩接住，${pos}根本裝了GPS！`);
      if (c.outs + 1 >= 3) L.push('三出局！攻守交換，去喝口水吧！');
      return L;
    },
    out(c, nm, how, force) {
      const L = force ? [`${nm}差一步！一壘封殺出局，剎那間的距離！`, `傳到一壘了！${nm}出局，只差那麼一點點，可惜啦！`, `${nm}拼命衝，但球比他更快，出局！`] : [`${nm}出局！被觸殺，只能默默走回休息區`, `${nm}被刺殺，這下只好摸摸鼻子回去了`];
      if (c.outs + 1 >= 3) L.push('三出局，攻守交換！休息一下喝口水！');
      return L;
    },
    score(c) {
      const h = G.half, a = G.score[h], o = G.score[1 - h], d = a - o, bef = d - 1, t = battingTeam().short;
      const L = [`得分！！${t}${a}比${o}，跑者一路衝回來，帥氣！`, `回來啦～！${a}比${o}，球迷的尖叫聲差點掀掉屋頂！`, `${a}比${o}，這分拿得超漂亮，加一分是一分！`];
      if (bef < 0 && d === 0) L.unshift(`追平啦！！${a}比${o}平手，比賽重新洗牌，這下精彩了！`);
      else if (bef < 0 && d > 0) L.unshift(`逆轉！！${t}反超，${a}比${o}，全場尖叫聲比媽祖遶境還熱鬧！`);
      else if (bef === 0) L.unshift(`${t}先馳得點！${a}比${o}，先拔頭籌！`);
      else if (d >= 4) L.push(`${t}一路擴大領先，${a}比${o}，對手快撐不住了！`);
      return L;
    },
    halfStart(c) {
      const L = [`${innTxt(c)}，${c.bt.short}進攻！${c.p.name}上投手丘，好戲開鑼！`, `${c.inn}局${c.bot ? '下' : '上'}半開始！大家坐好坐滿，不要眨眼！`];
      if (c.last) L.unshift(`最後一局！${diffTxt(c)}，心臟準備好了嗎？`);
      else if (c.late && c.close) L.unshift(`比賽到後半段了，${diffTxt(c)}，每一球都超關鍵！`);
      return L;
    },
    batter(c, b, idx) {
      const bn = b.name, st = b.st, L = [`第${idx}棒${bn}上場！目前${st.ab}打數${st.h}安打`, `輪到第${idx}棒${bn}，大家為他加油！`];
      if (c.loaded) L.unshift(`滿壘！第${idx}棒${bn}登場，壓力山大但也是英雄時刻！`);
      else if (c.risp && c.outs < 2) L.unshift(`${runnerTxt(c)}，${outsTxt(c)}，${bn}是進攻的好機會！`);
      if (c.hot) L.push(`${bn}手感火燙燙，投手要小心被燙到！`);
      if (c.cold) L.push(`${bn}最近有點低潮，今天要靠這個打席翻身！`);
      if (st.h >= 2) L.push(`${bn}今天已經${st.h}支安打，手感超好的啦！`);
      return L;
    },
    inningEnd(c) {
      const L = [`三出局，攻守交換！比數${G.score[0]}比${G.score[1]}，先喝口水休息一下`];
      if (c.n) L.unshift(`壘上${c.n}個跑者全留壘，${c.bt.short}無功而返，好可惜！`);
      return L;
    }
  };

  /* ---------------- 套到 SAYX（先呼叫原函式、再依機率換句；失敗就用原句） ---------------- */
  const P = { pitchStart: .4, strikeLook: .5, strikeSwing: .5, ball: .5, foul: .5, k: .65, bb: .55, hbp: .65, contact: .4, hr: .75, hit: .6, catchOut: .5, out: .5, score: .6, halfStart: .55, batter: .45, inningEnd: .55 };
  const WXP = { pitchStart: .3, halfStart: .55, batter: .2, inningEnd: .45, strikeLook: .1, ball: .1 };      // 這些時機會「換成」天氣／天象台詞（其餘事件以劇情為主）
  const tagged = t => castA(t);
  const wrap = (name, gen) => {
    const o = SAYX[name]; if (typeof o !== 'function') return;
    SAYX[name] = function () {
      const base = o.apply(this, arguments);      // 一定先照舊呼叫：原本的亂數消耗不變
      try {
        const c = cx();
        if (chance(WXP[name] || 0)) { const wp = weatherPool(c); if (wp.length) { const w = fresh(wp); return tagged(w); } }
        if (!chance(P[name] || .5)) return base;
        const L = gen(c, arguments); if (L && L.length) return tagged(fresh(L));
      } catch (e) { }
      return base;
    };
  };
  wrap('pitchStart', (c, a) => FUN.pitchStart(c, a[0], a[1]));
  wrap('strikeLook', (c, a) => FUN.strikeLook(c, a[0], pitchFlavor(a[0])));
  wrap('strikeSwing', (c, a) => FUN.strikeSwing(c, a[0], pitchFlavor(a[0], true)));
  wrap('ball', c => FUN.ball(c));
  wrap('foul', (c, a) => FUN.foul(c, a[0]));
  wrap('k', (c, a) => FUN.k(c, a[0], a[1], pitchFlavor(a[2])));
  wrap('bb', (c, a) => FUN.bb(c, a[0]));
  wrap('hbp', (c, a) => FUN.hbp(c, a[0]));
  wrap('contact', (c, a) => FUN.contact(c, a[0], areaWord(a[0].plan.x, a[0].plan.z), hitTypeWord(a[0].kind)));
  wrap('hr', (c, a) => FUN.hr(c, a[0], a[1]));
  wrap('hit', (c, a) => FUN.hit(c, a[0], a[1], a[2], areaWord(a[2].plan.x, a[2].plan.z), HIT_NAME[a[1]]));
  wrap('catchOut', (c, a) => FUN.catchOut(c, a[0], a[1]));
  wrap('out', (c, a) => FUN.out(c, a[0], a[1], a[2]));
  wrap('score', c => FUN.score(c));
  wrap('halfStart', c => FUN.halfStart(c));
  wrap('batter', (c, a) => FUN.batter(c, a[0], a[1]));
  wrap('inningEnd', c => FUN.inningEnd(c));

  /* ---------------- 球評（COLOR）：依「球種／球速、球數、壘上、出局、比數、局數、投打狀態、天氣、夜空」組合台詞 ---------------- */
  const ptId = pt => (pt && pt.id) || '', kmh = pt => Math.round((pt && pt.kmh) || 0);
  const PTS = {      // 依球種的專業＋趣味點評（揮空時用）
    ST: ['直球直接擦過球棒上緣，不是打者不努力，是球真的太快了', '直球威力十足，高度又抓得剛剛好，打者揮到天上去了', '直球尾勁很強，球像會自己浮起來一樣，打者的棒子總是慢半拍'],
    SL: ['滑球最後那一下橫向位移，打者的球棒只能追著球尾巴跑', '滑球從外角往外逃，打者揮棒的時候球已經不在那了', '滑球切得很漂亮，打者跟不上，只能對空氣說對不起'],
    CU: ['曲球的落差太大，打者重心整個被帶走，這就是「掉下來」的威力', '曲球慢慢飄、突然掉，打者像被點穴一樣動不了', '大曲球高高拋起再落下，打者等得太久，結果揮早了'],
    FK: ['指叉球最後一刻掉下去，打者以為是好球，結果球在地板上', '指叉球掉得很深，這招專門騙揮棒的人，百發百中'],
    CH: ['變速球讓打者的節奏全亂，身體先出去，手還沒到，這叫提早投降', '變速球慢慢飄進來，打者等到花都謝了，揮棒卻太早'],
    CT: ['卡特球最後切進內角，打者的球棒來不及縮，這球很陰險', '卡特球在最後一刻往內鑽，打者被擠得很難受'],
    SK: ['伸卡球往下沉，打者想把球打起來，結果打在棒子上緣，被壓制了'],
    TS: ['二縫線直球帶位移，打者以為是直球，結果球自己拐了一下'],
    SH: ['內曲球大幅往內切，打者被逼到只能縮手'],
    SV: ['滑曲球斜斜切進來，打者的視線被帶歪了'],
    KN: ['蝴蝶球飄忽不定，連捕手都要賭一把，打者揮空一點都不意外']
  };
  const PTL = {      // 看三振／好球時的球種點評
    ST: ['直球直接壓進好球帶，打者來不及反應，這種球沒辦法怪他'], CU: ['曲球一個大弧度掉進好球帶，打者只能乾瞪眼', '曲球從高高的地方掉下來，剛好壓在好球帶下緣，漂亮'],
    SL: ['滑球從外角劃進好球帶邊緣，打者以為會偏，結果主審說好球'], FK: ['指叉球掉進好球帶，打者一點都沒有出棒的意思，太傻眼'], CH: ['變速球慢吞吞飄進來，打者看得太久，結果是好球']
  };
  function speedLine(pt) { const k = kmh(pt); if (k >= 158) return ['這球速已經是國際等級的速度，打者要反應真的很難']; if (k >= 150) return ['球速超過150公里，打者的反應時間只剩零點幾秒，很難抓時機']; if (k && k <= 118 && ptId(pt) !== 'KN') return [`球速只有${k}公里，但打者就是揮不到，這就是變速的藝術`, '慢球最怕打者等得住，可是這位打者好像沒等住']; return []; }
  const place = pl => { try { return areaWord(pl.plan.x, pl.plan.z); } catch (e) { return ''; } };
  const hitKind = pl => { try { return hitTypeWord(pl.kind); } catch (e) { return ''; } };
  const nm = x => (x && x.name) || '打者';

  /* 局面通用點評（比數／局數／壘上／出局／球數／投打狀態） */
  function sitPool(c) {
    const L = [], b = c.b, p = c.p, lead = c.diff, T = c.bt.short, F = c.ft.short;
    if (c.tied && c.late) L.push('同分又進入後半段，一分就是勝負，每個決定都要很謹慎', '雙方平手到現在，誰先失誤誰就吃虧，這種比賽最耗心力');
    if (lead >= 4) L.push(`${T}領先${lead}分，這時候最怕鬆懈，翻盤都是從大意開始的`, `${F}落後${lead}分，要追不是不可能，要先把氣勢追回來`);
    else if (lead <= -4) L.push(`${T}落後${-lead}分，追分要一分一分來，千萬別一次想全拿`, `${F}領先${-lead}分，守備要穩，不要讓對手一波就追回來`);
    else if (lead === 1 && c.late) L.push(`${T}只領先一分，這種比數隨便一支安打都可能翻盤，投手壓力很大`);
    else if (lead === -1 && c.late) L.push(`${T}只落後一分，一支安打就有機會追平，打者不要想太多`);
    if (c.last && c.bot && lead < 0) L.push('最後一次進攻機會，能不能逆轉全看這一局，球迷的心都揪在一起');
    if (c.last && !c.bot && lead >= 0) L.push('最後一局，守備方要穩住，打者要知道球隊的狀況');
    if (c.loaded) L.push('滿壘最怕保送，一不小心就押出分數，投手必須敢投進好球帶', '滿壘的局面，守備要先想好球打到哪裡要傳哪裡，不能慌');
    else if (c.risp && c.outs === 2) L.push('兩出局得點圈有人，這是壓力最大的局面，打者要有「這球我來解決」的氣魄', '兩出局還有人在得點圈，投手只要拿下這個打者就化險為夷');
    else if (c.risp) L.push('得點圈有人，投手要特別小心別投到打者喜歡的位置');
    if (c.n >= 1 && c.outs === 0) L.push('無人出局壘上有人，送個短打或強攻都是選項，要看教練的戰術', '無人出局先上壘的跑者，這是擴大戰果的好機會');
    if (c.n >= 1 && c.outs === 1 && c.on[0]) L.push('一出局一壘有人，要小心雙殺打，打者最好把球打高一點');
    if (c.full) L.push('滿count的局面，投手跟打者都沒退路，這是勇氣的對決', '三壞兩好，投手要進好球帶，打者要等好球，這一球的心理戰超有看頭');
    else if (c.strikes === 2) L.push('兩好球之後，打者要縮短揮棒保護好球帶，投手則可以放手配球');
    else if (c.balls === 3) L.push('三壞球的時候，投手只能投進好球帶，打者可以用等待來取得優勢');
    if (c.tired) L.push(`${p.name}體力開始下滑，球的位置越來越高，牛棚該準備了`, `${p.name}汗流浹背，投球節奏越來越慢，教練團一定在觀察`);
    if (c.hot) L.push(`${nm(b)}今天手感很熱，這種打者投手要小心別給他喜歡的球`);
    if (c.cold) L.push(`${nm(b)}這陣子手感不太好，今天的打席要靠耐心找回自信`);
    if (b.st && b.st.h >= 2) L.push(`${nm(b)}今天已經${b.st.h}支安打了，投手再投直球就真的太天真`);
    if (b.st && b.st.ab >= 3 && b.st.h === 0) L.push(`${nm(b)}今天${b.st.ab}個打數都還沒安打，這個打席很想翻身`);
    return L;
  }

  /* 天氣／夜空觀察點評（球評角度：談對比賽的影響，不像主播只描述景色） */
  const CWX = {
    dome: ['大巨蛋不受風雨影響，球的飛行就是純粹的球技較量，沒有藉口', '室內球場沒有風，守備員看高飛球比較沒有負擔，失誤要自己負責'],
    sunny: ['大太陽下外野手看高飛球要靠帽沿和墨鏡，球被陽光吃掉的機率會增加', '陽光太強的時候，外野手追高飛球會瞇眼，起步有時候會慢一拍'],
    scorch: ['這種高溫，投手手上的汗會讓球變滑，擦汗的頻率要提高', '赤熱炎日，體力流失速度是平常的兩倍，後段投手的狀況要特別注意', '高溫天空氣稀薄，球會飛得比較遠，投手投高了就是被打出去'],
    hot: ['悶熱的天氣，投手的體力消耗特別快，控球容易越來越飄', '濕度太高，球員流的汗特別多，這種天氣補水真的很重要'],
    breeze: ['微風不大，但高飛球的落點還是會被微微帶偏，外野手要看球的轉向', '小風有時候最難判斷，球在空中偷偷偏一點，野手的起步就不一樣'],
    gale: ['風這麼大，高飛球落點很難判斷，外野手起步要保守一點，先退再追比較安全', '順風投手要把球壓低，逆風打者要把球打高，這就是風的學問', '這個風向，往外野的飛球會被風影響很大，今天高飛球都要特別小心'],
    calm: ['天氣穩定沒有風，球路和球的飛行軌跡都很單純，今天沒有藉口'],
    overcast: ['陰天光線均勻，外野手看球比較沒有負擔，但天空顏色跟球一樣，有時候也會看不清'],
    drizzle: ['毛毛雨雖然小，但球會開始有點濕，投手握球的觸感跟平常不一樣', '場地開始有點濕，滾地球的速度會稍微變慢，內野手要多注意'],
    rain: ['下雨天場地濕滑，內野手傳球要小心，滾地球速度變慢、路線也變怪', '雨天打者可以多打滾地球，因為野手傳球容易手滑出錯', '雨一直下，球的縫線變滑，投手變化球很難控制'],
    heavy: ['雨這麼大，球很濕很滑，投手投球一定很吃力，控球會受到很大影響', '大雨中球員視線很差，外野手的高飛球判斷更難，場地積水也要注意'],
    storm: ['暴雨這種天氣，球根本握不住，打者揮棒圈也縮小，說實在是比賽進行的極限', '雨量這麼大，隨時可能暫停比賽，雙方都要做好心理準備'],
    plum: ['梅雨季的濕氣很重，球棒和球都濕濕的，打擊的手感會跟平常不一樣', '梅雨天又濕又黏，球員的手容易滑，控球和守備都會受影響'],
    thunder: ['雷雨的天氣隨時可能暫停比賽，現在的每一球都有可能是最後一球再開打', '有打雷的狀況，球場的安全最重要，裁判團一定很關注雲層變化'],
    typhoon: ['颱風外圍環流風雨交加，球的飛行軌跡很難預測，投手和野手都要多一分小心', '風雨一陣一陣的，這種天氣打球很考驗臨場判斷，每個人都在拼'],
    monsoon: ['東北季風又濕又冷，球員的手容易僵，傳球和接球都要多留意', '季風吹得又穩又涼，投手手指容易冷，球路不好控制'],
    haze: ['空氣有霾，高飛球的視線被影響，外野手比較不容易看清楚球的落點', '空氣品質不好，球員吸太多容易累，長時間比賽的體力都會被影響']
  };
  const CNIGHT = {
    starry: ['夜空這麼乾淨，外野手看高飛球反而更不被干擾，守備要更準', '星星都出來了，天氣穩定，今天晚上球的飛行會很單純'],
    moon: ['月亮高掛，球場燈光加上月光，高飛球其實更好追', '有月光的夜晚，外野手的視野很不錯，守備方可以放膽追球'],
    aurora: ['極光雖然美，但外野手千萬別抬頭看，球來了要專心追', '這種夜空球員偷看一眼我完全理解，但要記得專心看球'],
    meteor: ['流星雨來了，球員們要專心，不要抬頭許願，球會砸到頭的', '有人看流星看到分心，這種情況最怕守備失誤']
  };
  const CNIGHTRAIN = ['夜間下雨，燈光下雨絲很漂亮，但球員視線更差，高飛球更不好判斷', '夜裡下雨路面反光，外野手追球更吃力，傳球時也要提防濕滑', '夜間雨天燈塔的光被雨絲打散，球的軌跡很難跟，守備的壓力更大', '夜裡下雨氣溫更低，投手的手容易冷，球路不好控制'];
  const CNIGHTTHUNDER = ['夜間雷雨，閃電一亮球場像白天一樣，球員要小心不要被閃光干擾', '雷聲跟閃電在夜裡特別震撼，裁判團一定緊盯雲層，隨時可能暫停'];
  function wxColorPool(c) {
    const st = wxState(), L = []; if (!st) return L;
    const rainy = ['drizzle', 'rain', 'heavy', 'storm', 'plum', 'thunder', 'typhoon'].includes(st);
    if (CWX[st]) L.push(...CWX[st]);
    if (G.night && st !== 'dome') {
      if (rainy) { L.push(...CNIGHTRAIN); if (st === 'thunder' || st === 'storm' || st === 'typhoon') L.push(...CNIGHTTHUNDER); }
      else { const sk = skyKind(); if (sk && CNIGHT[sk]) L.push(...CNIGHT[sk]); }
    }
    return L;
  }

  /* 各事件專屬點評 */
  const CF = {
    pitch(c, a) {
      const pt = a[0], kind = a[1], L = [], t = ptId(pt);
      if (kind === 'strikeSwing') { L.push(...(PTS[t] || []), ...(PTS[t] || []), '配球很有學問，前面先建立印象，後面再用變化球收尾，投手很會玩', '打者被唬得一愣一愣，這種球真的很難抓', '這球轉彎轉得太兇，眼睛追得上，手追不上'); L.push(...speedLine(pt)); if (c.strikes === 2) L.push('兩好球還揮空，打者的心理已經被投手壓著走了'); }
      if (kind === 'strikeLook') { L.push(...(PTL[t] || []), ...(PTL[t] || []), '邊角壓得剛剛好，打者要出棒真的很難，只能說投手太狠', '好球帶邊緣跳舞，主審手一舉誰也沒意見', '這球看起來好像偏，其實壓邊角壓得剛剛好，投手控球一流'); L.push(...speedLine(pt)); if (c.strikes === 2) L.push('兩好球還不出棒，這是賭一把，賭輸了就是三振'); }
      if (kind === 'ball') L.push('打者很沉得住氣，選球眼不是隨便看看就有的', '這球差一點點，打者的眼睛是尺嗎？', '壞球就是壞球，打者不理它就對了，這叫好球帶紀律', c.balls === 3 ? '球數對投手越來越不利，下一球要穩穩投進去' : '投手要穩住節奏，別被打者的選球牽著鼻子走', '投手想誘使打者揮棒，可惜打者沒上當');
      if (kind === 'foul') L.push('界外代表時機快對上了，下一球要小心囉', '打者一直在微調，下一球說不定就是安打', '這個界外球很可惜，如果再早一點點就是安打了', '打者看起來越來越習慣投手的球路，投手要想新招了');
      return L;
    },
    k(c, a) {
      const b = a[0], pt = a[1], sw = a[2], p = c.p, L = [`${p.name}今天狀況很好，球威穩，這種投手最難打`, '這就是壓制力，投手把打者研究得很透', '變化球和速球搭配得剛剛好，簡直像在點菜，打者想吃都吃不到', '這個三振乾淨俐落，沒有一點拖泥帶水，給投手拍手'];
      if (sw) L.push(...(PTS[ptId(pt)] || []));
      else L.push(`${nm(b)}站著吃三振很可惜，好球帶邊角還是要出棒保護`, '看三振最傷士氣，打者回休息區的路特別長', '被站著三振的打者，這個打席大概要回去反省一下');
      L.push(...speedLine(pt));
      if (c.risp) L.push('得點圈有人還能三振打者，這就是王牌的氣勢', '關鍵時刻拿下三振，這種投手教練最愛');
      if (c.outs + 1 >= 3) L.push('用三振結束這局，等於是把氣勢帶回自己的休息區');
      return L;
    },
    bb(c, a) {
      const b = a[0], p = c.p, L = [`${nm(b)}選球眼很好，有些球差一點點就沒揮，這就是紀律`, '有時候保送不是壞事，避開強打者也是策略', '這個保送其實有點可惜，投手要把心情調整回來'];
      if (c.loaded) L.push('滿壘還保送，這種壓力下很難再控制得很準，投手要趕快調整心態', '押出一分實在太可惜，這是投手最不想看到的結果');
      if (c.tired) L.push(`${p.name}體力已經下降，教練團該考慮換投手了`, `${p.name}控球越來越飄，保送接二連三，牛棚應該要熱身了`);
      if (c.n === 0) L.push('壘上無人就保送，等於免費送對手一個進攻機會，這是投手最大的錯誤');
      return L;
    },
    hit(c, a) {
      const b = a[0], n = a[1], pl = a[2], r = pl.res || {}, ar = place(pl), kd = hitKind(pl), L = [];
      if ((r.Q || 0) > .85) L.push(`這顆球打在甜蜜點，${nm(b)}完全抓準時機，沒有給投手任何機會`, `${nm(b)}這個打擊太紮實，球速、角度都剛好，我只能說漂亮`);
      if ((r.inside || 0) > .35) L.push(`內角球還能打成安打，${nm(b)}的手腕處理得非常好`); else if ((r.inside || 0) < -.35) L.push('外角球推向反方向，這種打法很聰明，也很有紀律');
      if (pl.badHop) L.push('這顆球彈起來的角度很怪，野手真的很倒楣', '球落地的反彈很不規則，這是運氣也是實力的一部分');
      if (ar) L.push(`球打向${ar}，這個方向守備位置站得有點空，被打中了`, `打者把球推向${ar}，方向感很好，這就是打擊的技術`);
      if (pl.kind === 'gb') L.push('滾地球剛好穿過野手之間，這個空檔抓得好準', '這球速度很快，野手只能乾瞪眼，要怪就怪球太刁');
      if (pl.kind === 'ld') L.push('平飛球速度太快，野手沒有反應空間，這是打者的功力');
      if (pl.kind === 'fb') L.push('高飛球落在野手之間的空檔，不一定要很用力，位置對就是安打');
      if (n >= 2) L.push(`${nm(b)}腳程很快，守備方只能看著他多推一個壘包`, '長打對投手最傷，一個失投就讓打者站上得點圈');
      if (c.risp) L.push('有跑者在得點圈，這支安打可能讓比賽出現關鍵變化', '得點圈的安打最值錢，這就是為什麼大家都愛這種打者');
      if (c.late && c.close) L.push('這種時間點的安打，意義比一般的安打大很多');
      if (b.st && b.st.h >= 2) L.push(`${nm(b)}今天第${b.st.h}支安打，投手應該已經在想怎麼對付他了`);
      if (c.hot) L.push(`${nm(b)}手感正熱，這支安打一點都不意外`);
      return L;
    },
    hr(c, a) {
      const b = a[0], pl = a[1], d = Math.round(pl.dist || 0), L = [`${nm(b)}的爆發力在球場上很少見，這一擊改變了整場比賽`, '這種打擊聲，一聽就知道是全壘打，甜蜜點的聲音不會騙人', '投手的球偏高了一點，被打者抓得死死的，這就是高飛球轟出去的結果'];
      if (d >= 120 * FIELD_K) L.push(`${d}公尺！這球已經飛離球場，應該要在外面撿球了`, '這種距離，不是靠力量就能打出來，要有完美的時機和角度');
      else if (d >= 100 * FIELD_K) L.push(`${d}公尺，這球的飛行軌跡很漂亮，根本沒有擔心過會不會出去`);
      else L.push(`${d}公尺，剛好過牆，這是靠技巧而不是靠蠻力的全壘打`);
      const n = G.on.filter(Boolean).length + 1; if (n >= 3) L.push('多分砲對士氣的影響非常大，對手投手現在心裡一定很難受');
      if (c.diff < 0 && c.diff + n > 0) L.push('這是逆轉的一擊，對球隊的士氣是最大的鼓舞，隊友在休息區一定都跳起來了');
      if (c.late && c.close) L.push('這種時間點的全壘打，可能就是整場比賽的決勝點');
      if (windy()) L.push('今天有風，但這球力量大到風都擋不住');
      if (hotDay()) L.push('高溫下空氣比較稀薄，球本來就會飛得比較遠，加上打者的力量，球當然飛出去');
      if (G.night) L.push('夜空下的全壘打特別好看，球在燈光裡飛，超有畫面', '夜間比賽的全壘打，球飛進黑夜裡的感覺真的不一樣');
      return L;
    },
    out(c, a) {
      const kind = a[0], f = a[1], pl = a[2], L = [], pos = f && POS_FULL[f.pos];
      if (kind === 'fly') L.push('外野手的判斷很準，起步很快，路線也很漂亮', '這種高飛球要先站好位置再等球落下，很標準的處理', '野手追球前先看風向，這是經驗的差別');
      if (kind === 'gb') L.push('內野手腳步很到位，傳球也穩，穩穩的啦', '雙殺的機會就在這種滾地球上，內野要保持專注', '滾地球處理得乾淨，連一個多餘的動作都沒有');
      if (pos) L.push(`${pos}今天的守備很穩，這種球處理得這麼自然就是功夫`);
      if (pl && pl.great) L.push('這是非常精彩的守備，絕對是今天的亮點', '這種守備是會被拿來回放的，太帥了');
      if (c.risp) L.push('得點圈有人的時候還能拿下出局數，守備方的心臟真的很大顆');
      if (c.outs + 1 >= 3) L.push('結束這局的守備，球隊的氣勢又回來了');
      if (windy() && kind === 'fly') L.push('這種風勢下還能判斷準確，外野手的功力不是蓋的');
      return L;
    },
    score(c) {
      const h = G.half, a = G.score[h], o = G.score[1 - h], d = a - o, L = [];
      if (d === 0) L.push('比賽重新回到同一個起跑線，接下來的每一球都很關鍵', '這分追得很重要，對士氣是很大的鼓舞', '同分了，接下來比賽的走向完全看誰先穩住');
      else if (d > 0) L.push('這分攻下來，把比賽的主導權抓在手上了', '拿到這分，球隊的心理負擔輕了很多，打者可以打得更放鬆', `${c.bt.short}現在掌握主導權，後面要的是穩定`);
      else L.push('雖然還落後，但這分讓大家看到了反攻的機會', '把分追回來，氣勢一下就不一樣，守備方要小心被反撲');
      if (c.late) L.push('這個時間點的得分格外重要，剩下的局數不多了');
      if (d >= 4) L.push('領先幅度拉大，對手要追的壓力越來越大');
      return L;
    },
    inning(c) {
      const L = ['投手狀況不錯，接下來關鍵是控球要穩', '比賽才剛開始，一切都還有可能', `${c.p.name}這局的投球內容會是關鍵，球速和控球都要觀察`];
      if (c.last && c.close) L.push('最後一局，每一個決策都會影響結果，教練席壓力非常大');
      if (c.late && c.diff >= 3) L.push('這個比數，領先的球隊只要穩住守備就能把勝利守住');
      if (c.tied) L.push('比數持平，這局誰先得分，對氣勢的影響很大');
      if (c.p.fatigue > 60) L.push(`${c.p.name}已經投了不少球，體力是一個要注意的地方`);
      return L;
    },
    batter(c, a) {
      const b = a[0], st = b.st || {}, L = [];
      if (c.hot) L.push(`${nm(b)}最近手感很熱，投手要小心別給他喜歡的球`);
      if (c.cold) L.push(`${nm(b)}這陣子狀況起伏，今天這打席要靠耐心找回節奏`);
      if (st.h >= 2) L.push(`${nm(b)}今天已經打出${st.h}支安打，感覺投手對他沒什麼辦法`);
      if (st.ab >= 3 && st.h === 0) L.push(`${nm(b)}前面幾個打席都沒打出安打，這打席要想辦法翻身`);
      L.push(`${nm(b)}上場，這個打席要看他能不能把握機會`, `${nm(b)}站進打擊區，這個時候投手和打者的心理戰要開始了`);
      return L;
    },
    hbp(c, a) { const b = a[0]; return [`觸身球很危險，投手要注意內角的控制，打者受傷就不好了`, `${nm(b)}被打到，雖然會痛，但上一壘也算是一種收穫`, '內角球失控造成觸身，投手要趕快調整，不然後面打者也會很緊張']; },
    inningEnd(c) { const L = [`攻守交換，${c.bt.short}回到休息區要檢討一下這局的打擊`, '這一局的攻守告一段落，雙方教練在休息區都要調整策略']; if (c.n) L.push(`壘上留了${c.n}個人，這是最可惜的結果，下局要把握機會`); if (c.tied) L.push('比數還是持平，每一個半局都是關鍵'); return L; }
  };
  const PC = { pitch: .75, k: .8, bb: .75, hit: .8, hr: .85, out: .7, score: .7, inning: .8 };
  const wrapC = (name) => {
    const o = COLOR[name]; if (typeof o !== 'function' || !CF[name]) return;
    COLOR[name] = function () {
      const base = o.apply(this, arguments);      // 先照舊呼叫（亂數消耗不變）
      try {
        if (!chance(PC[name] || .7)) return base;
        const c = cx(), L = CF[name](c, arguments).slice(), sp = sitPool(c), wp = wxColorPool(c);
        const pool = [...L, ...L];      // 事件專屬點評權重最高
        if (sp.length && chance(.55)) pool.push(...sp);
        if (wp.length && chance(.38)) pool.push(...wp, ...wp);      // 約三到四成會談天氣／夜空對比賽的影響
        if (pool.length) return castB(fresh(pool));
      } catch (e) { }
      return base;
    };
  };
  ['pitch', 'k', 'bb', 'hit', 'hr', 'out', 'score', 'inning'].forEach(wrapC);

  /* 原本沒有球評的時機（打者登場／觸身球／半局結束／投球前）：主播講完後再補一句球評 */
  const coloredAfter = (name, key, prob, delay) => {
    const o = SAYX[name]; if (typeof o !== 'function') return;
    SAYX[name] = function () {
      const base = o.apply(this, arguments);
      try {
        if (typeof G === 'undefined' || G.mode !== 'play' || G.over || !chance(prob)) return base;
        const c = cx(), L = CF[key](c, arguments).slice(), sp = sitPool(c), wp = wxColorPool(c), pool = [...L];
        if (sp.length) pool.push(...sp); if (wp.length && chance(.4)) pool.push(...wp);
        const line = castB(fresh(pool)), args = arguments;
        after(.05, () => { try { colorSay(line, delay); } catch (e) { } });      // 延後一瞬間才註冊，避免被接下來的主播 say() 清掉
      } catch (e) { }
      return base;
    };
  };
  coloredAfter('batter', 'batter', .3, 2.2);
  coloredAfter('hbp', 'hbp', .6, 1.8);
  coloredAfter('inningEnd', 'inningEnd', .4, 2.4);

  /* ---------------- 天氣情境轉換／夜空天象出現時的播報：改成台灣味版本（每次都抽不同說法） ---------------- */
  const WXTALK = {
    thick: { d: ['☁️ 雲層越來越厚，天色暗下來了，看起來要變天囉', '☁️ 烏雲罩頂，天空灰濛濛，球迷是不是該把雨衣拿出來了？'], n: ['☁️ 雲層變厚，星星月亮都躲起來了，今晚沒得看囉', '☁️ 雲跑出來搶鏡了，夜空瞬間黯淡，剛剛那片星海不見了'] },
    clear: { d: ['🌤 雲散了，太陽公公出來上班啦，天氣轉好！', '🌤 雲層散開，陽光灑下來，心情一下子好起來！'], n: ['🌌 雲散了，星星月亮出來打卡，天氣轉好！', '🌌 雲層散開，夜空重新亮起來，剛剛躲起來的星星都回來了'] },
    sunny: { d: ['☀️ 天空放晴，陽光灑滿球場，這就是標準的棒球天氣！', '☀️ 雨停了，太陽出來啦！球場一下子亮晶晶'], n: ['🌙 天空放晴，月光與燈光灑滿球場，氣氛超棒！', '🌙 天氣放晴，涼風徐徐，今晚的球場好舒服'] },
    rain: { d: ['🌦 烏雲壓境，雨點嘩啦嘩啦落下，場地開始濕滑了', '🌦 老天爺說下就下，雨來了！球員趕快把帽子壓低'], n: ['🌦 雨說來就來，夜裡的雨絲在燈光裡閃閃發亮，但場地開始濕了', '🌦 烏雲壓境，雨點落下，夜間球場瞬間變成雨中決戰'] },
    ease: { d: ['🌥 雨勢漸漸減弱，天空慢慢轉亮，老天爺手下留情了', '🌥 雨小了，天色轉亮，球迷終於可以鬆口氣'], n: ['🌥 雨漸漸變小，雲層慢慢散開，夜空要回來了', '🌥 雨勢減弱，夜裡的空氣特別清新，比賽快要回復原本的節奏'] }
  };
  WXTALK.thunderBig = { d: ['⚡ <em>轟隆！</em>一道巨大的閃電劃破天際，雷聲震耳欲聾，全場都嚇一跳！', '⚡ <em>轟～！</em>閃電打下來，雷聲大到球場都在震，球迷尖叫！'], n: ['⚡ <em>轟隆！</em>一道巨大的閃電把夜空劈亮，整個球場亮如白晝，雷聲震耳欲聾！', '⚡ <em>轟～！</em>夜裡閃電劈下來，燈塔都跟著抖，球迷嚇到一起尖叫！'] };
  WXTALK.thunderFar = { d: ['⚡ 遠方傳來陣陣雷聲…老天爺在敲鼓了', '⚡ 悶悶的雷聲從遠方滾過來，要變天了嗎？'], n: ['⚡ 夜空遠方悶雷滾滾，隱約有閃光，今晚不太平靜…', '⚡ 遠處傳來隆隆雷聲，夜裡聽起來特別有壓迫感'] };
  window.wxTalk = k => { try { const t = WXTALK[k]; if (!t) return null; return castA(fresh(t[G.night ? 'n' : 'd'])); } catch (e) { return null; } };

  const TWV = {
    plum: ['🌫 梅雨鋒面滯留，空氣濕黏黏，細雨綿綿下不停，衣服永遠曬不乾…', '🌫 又是梅雨季，濕度爆表，連球棒握起來都滑滑的！'],
    thunder: ['⛈ 午後雷陣雨來了！雲堆得好高，雷聲轟隆隆，比前任還不給人心理準備！', '⛈ 午後對流旺盛，雷雨說來就來，全場觀眾抬頭看天，大家小心！'],
    typhoon: ['🌀 颱風外圍環流接近，風雨一陣一陣越來越強，這場球打得像在颱風天出勤！', '🌀 外圍環流到了！風雨交加，球迷和球員都很拚，大家小心安全！'],
    hot: ['🥵 悶熱難耐，空氣黏黏的，球員汗如雨下（投手體力消耗加快）', '🥵 悶到不行！整個人像泡在蒸籠裡，投手手心全是汗（體力消耗加快）'],
    haze: ['😷 空氣霾霾的，遠方被蒙上一層灰，高飛球更難看清楚了', '😷 空氣品質轉差，口罩請戴好，外野手也瞇起眼睛努力追球'],
    monsoon: ['🌬 東北季風增強，風勢穩定又濕冷，偶爾還有細雨，這就是台灣的冬天', '🌬 東北季風報到！風涼涼濕濕的，球員的手都有點僵了'],
    breeze: ['🍃 微風輕拂，樹葉沙沙響，落葉隨風飄過球場，好有氣氛', '🍃 涼涼的微風吹過來，幾片落葉在場邊打轉，這種天氣打球最舒服'],
    gale: ['💨 風勢驟強！旗幟獵獵作響，落葉沙塵四處亂飛，高飛球很難控制！', '💨 強風來襲！帽子要抓好，不然會被吹到外太空，高飛球更難判斷！'],
    scorch: ['🔥 赤日炎炎，地表熱浪翻騰，球員汗如雨下（投手體力消耗大增、飛球因空氣稀薄飛得更遠）', '🔥 太陽毒辣辣，球場像個大烤盤，補水千萬別忘！（投手體力消耗大增、飛球飛得更遠）']
  };
  const TWVN = {
    plum: ['🌫 夜裡的梅雨鋒面滯留，細雨綿綿又濕又黏，燈光下全是雨絲…'],
    thunder: ['⛈ 夜間雷雨來了！天空突然閃光，雷聲轟隆隆，大家小心安全！', '⛈ 夜裡對流旺盛，雷陣雨說來就來，閃電把夜空劈亮，球迷抬頭驚呼！'],
    typhoon: ['🌀 颱風外圍環流在夜裡逼近，風雨交加燈塔都在搖，大家注意安全！'],
    gale: ['💨 夜裡風勢驟強！旗幟被吹得啪啪響，落葉沙塵在燈光下亂飛，高飛球更難判斷！'],
    haze: ['😷 夜裡的空氣霾霾的，燈光被一層薄霧罩住，高飛球更難看清']
  };
  try { for (const k in TWV) Object.defineProperty(TW_MSG, k, { get() { return castA(fresh(G.night && TWVN[k] ? TWVN[k] : TWV[k])); }, configurable: true, enumerable: true }); } catch (e) { }
  try { const _t = TW_LBL.thunder; Object.defineProperty(TW_LBL, 'thunder', { get() { return [G.night ? '夜間雷陣雨' : _t[0], _t[1]]; }, configurable: true, enumerable: true }); } catch (e) { }

  const NSV = {
    starry: ['✨ 雲散天開，夜空繁星點點、銀河隱約可見，星光灑滿球場，浪漫指數破表！', '✨ 抬頭一看，滿天星星！銀河都出來了，這夜空美到不真實！'],
    moon: ['🌕 明月高掛，皎潔月光和球場燈光交織在一起，氣氛直接拉滿！', '🌕 今晚月色很美，球打得也很美，這種夜晚根本是人生享受！'],
    aurora: ['🌌 天邊竟然出現綠紫色的極光！台灣球場看極光，這是什麼神展開！全場抬頭驚呼！', '🌌 極光！！全場觀眾都抬頭拍照，球員也偷瞄一下，這畫面要洗版了！'],
    meteor: ['🌠 流星雨開始了！夜空中一道道流星劃過，快許願，希望我的球隊全勝！', '🌠 流星雨來囉！邊看球邊許願，今晚的願望清單可以排滿了！']
  };
  try { for (const k in NSV) Object.defineProperty(NSKY_MSG, k, { get() { return castA(fresh(NSV[k])); }, configurable: true, enumerable: true }); } catch (e) { }

  /* ---------------- 單顆流星／彩虹等小插曲 ---------------- */
  window.wxMeteorLine = () => castA(fresh(['🌠 一顆流星劃過夜空…快許願！', '🌠 咻！天上有流星，我已經許願了，希望球隊連勝！', '🌠 流星一閃而過，球迷同時「哇」了一聲']));
})();
;

/* >>>>>>>>>> FILE: 13zk-heat-life.js >>>>>>>>>> */
/* ===== 13zk-heat-life.js ｜ 天氣對球員的影響：熱／冷／雨／風的表情與小動作（v1.2.7 熱、v1.2.8 加入冷／雨／風） =====
   ① 熱（悶熱／赤熱炎日）：臉紅、流汗、眼皮半垂、微張嘴喘氣；擦汗、拉帽簷搧風、雙手撐膝、叉腰嘆氣
   ② 冷（氣溫低：梅雨／東北季風／夜間）：鼻頭臉頰凍紅、眉頭微皺、牙齒打顫；呵手搓手、抱臂搓手臂、全身發抖
   ③ 雨：瞇眼、眉壓低、臉上滴水；用手抹臉、甩水
   ④ 風（強風／颳風／颱風外圍）：瞇眼擋風；壓住帽子、整理帽簷、抹眼睛
   表情是改「表情預設」，隨天氣強度連續變化，天氣回復自動還原；動作在球不在場內的空檔隨機出現（各人錯開），越嚴苛越頻繁。
   只動外觀：自己的亂數（不碰 Math.random，不影響區網對戰同步）；快轉略過；球在場內／打擊中不打斷任何動作。室內球場（dome）全部不啟動。
   v1.2.9：①呵手／搓手／發抖時手套暫時收起（露出手掌）；②呵手時嘴前吐出白霧（冷天白氣，13zl 的待機呼吸也用）；③小動作進行中球被打進場內、或野手要起跑，立刻放掉動作（不再用「抱臂姿勢」滑行）；
   ④投手投球前的天氣小動作：機率降到 ≤10%、回報的等待時間 ≤0.6 秒（不拉長投球間隔）。 */
'use strict';
const HLIFE = { on: true, rs: 20271107, orig: null, lastKey: '' };
function hlRnd() { HLIFE.rs = (Math.imul(HLIFE.rs, 1664525) + 1013904223) >>> 0; return HLIFE.rs / 4294967296; }
const HL_KEYS = ['idle', 'focus', 'alert', 'run', 'thinking', 'intense', 'effort', 'catchface', 'sigh'];
function hlWx() {      // 目前天氣對球員的「不舒服」強度（0~1）：熱、冷、雨、風
  const z = { hot: 0, cold: 0, wet: 0, wind: 0 };
  try {
    if (!HLIFE.on || typeof G === 'undefined' || G.mode !== 'play' || typeof wxIn !== 'function' || !wxIn()) return z;
    z.hot = clamp(typeof heatK === 'function' ? heatK() : 0, 0, 1);
    const tp = G.wx && typeof G.wx.temp === 'number' ? G.wx.temp : 26; z.cold = clamp((22 - tp) / 8, 0, 1);
    z.wet = clamp((typeof rainK === 'function' ? rainK() : 0) * 1.7, 0, 1);
    z.wind = clamp((((G.wx && G.wx.spd) || 0) - 3) / 5, 0, 1);
  } catch (e) { }
  return z;
}
function hlSyncFace(z) {      // 依天氣改寫「平常臉」的預設（臉紅、汗／水珠、瞇眼、皺眉、打顫）
  if (typeof FACE === 'undefined' || !FACE.table) return;
  const q = v => Math.round(v * 10) / 10, key = [q(z.hot), q(z.cold), q(z.wet), q(z.wind)].join(','); if (key === HLIFE.lastKey) return; HLIFE.lastKey = key;
  if (!HLIFE.orig) { HLIFE.orig = {}; for (const k of HL_KEYS) HLIFE.orig[k] = Object.assign({}, FACE.table[k] || {}); }
  const h = q(z.hot), c = q(z.cold), w = q(z.wet), n = q(z.wind), any = h + c + w + n > 0;
  for (const k of HL_KEYS) {
    const o = HLIFE.orig[k]; if (!any) { FACE.table[k] = Object.assign({}, o); continue; }
    FACE.table[k] = Object.assign({}, o, {
      bl: Math.max(o.bl || 0, .78 * h, .5 * c), sw: Math.max(o.sw || 0, .95 * h, .6 * w),
      lu: Math.max(o.lu || 0, Math.min(.55, .24 * h + .2 * c + .25 * w + .32 * n)), ll: Math.max(o.ll || 0, .25 * w + .3 * n + .1 * c),
      bY: (o.bY || 0) - .1 * h - .05 * c - .2 * w - .2 * n, bA: (o.bA || 0) - .35 * c + .2 * w + .15 * n,
      mO: Math.max(o.mO || 0, .16 * h + .1 * c), talk: Math.max(o.talk || 0, c > .4 ? .12 * c : 0)
    });
  }
}
if (typeof FACE !== 'undefined' && FACE.table) {      // 動作專屬的臉
  FACE.table.hl_cold = { lu: .4, ll: .15, bA: -.5, bY: .05, bl: .6, mO: .2, mC: -.3, talk: .2, gz: 'down' };
  FACE.table.hl_wind = { lu: .5, ll: .4, bY: -.3, bA: .3, mC: -.2, mW: .9 };
  Object.assign(FX_ANIM, { hl_blow: 'hl_cold', hl_rub: 'hl_cold', hl_shiver: 'hl_cold', hl_cap: 'hl_wind' });
}
function hlEligible(r) {      // 這個野手現在可以做小動作嗎
  if (!r) return false; if (G.over || G.mode !== 'play' || window.__ff) return false;
  if (typeof PL !== 'undefined' && PL) return false; if (G.phase !== 'pre') return false;
  if (r.run > .05 || (r.anim && !(r.anim.name === 'crouch' && r.anim.opt && r.anim.opt.hold))) return false;
  if (typeof E !== 'undefined' && E.bat && E.bat.rig === r) return false; return true;
}
function hlPick(z, isC) {      // 依「最嚴重的天氣」挑動作：[動作, 秒數, 表情]
  const m = Math.max(z.hot, z.cold, z.wet, z.wind), x = hlRnd();
  if (m === z.hot) return isC ? ['wipe', 1.1, 'wipe'] : x < .46 ? ['wipe', 1.1, 'wipe'] : x < .68 ? ['capadj', 1.0, 'sigh'] : x < .86 ? ['handsknee', 1.5, 'sigh'] : ['hips', 1.4, 'sigh'];
  if (m === z.cold) return isC ? ['hl_blow', 1.8, 'hl_cold'] : x < .36 ? ['hl_blow', 1.8, 'hl_cold'] : x < .7 ? ['hl_rub', 2.0, 'hl_cold'] : ['hl_shiver', 1.6, 'hl_cold'];
  if (m === z.wet) return isC ? ['wipe', 1.1, 'wipe'] : x < .5 ? ['wipe', 1.1, 'wipe'] : x < .8 ? ['armshake', 1.0, 'squint'] : ['capadj', 1.0, 'squint'];
  return isC ? ['capadj', 1.0, 'hl_wind'] : x < .5 ? ['hl_cap', 1.4, 'hl_wind'] : x < .78 ? ['capadj', 1.0, 'hl_wind'] : ['wipe', 1.1, 'hl_wind'];      // 風：壓帽子、整理帽簷、揉眼睛
}
function hlAct(r, pos, z) {
  const isC = pos === 'C', [name, dur, face] = hlPick(z, isC), hand = hlRnd() < .5 ? 1 : -1;
  if (isC) r._cRun = true;      // 捕手做完動作要蹲回去（moveFielder 看 _cRun）
  r.anim = { name, t: 0, dur, opt: { hand, hlv: 1 } }; r.t = 0;
  if (typeof FACE !== 'undefined' && FACE.emote) FACE.emote(r, face, dur + .3);
  return dur;
}
function hlTick(r, dt, z) {
  const m = Math.max(z.hot, z.cold, z.wet, z.wind); if (m < .25) return;
  let pos = null; if (typeof E !== 'undefined' && E.F) for (const k in E.F) if (E.F[k] && E.F[k].rig === r) { pos = k; break; } if (!pos || pos === 'P') return;
  if (r._hl == null) r._hl = 2 + hlRnd() * 8 / m;
  r._hl -= dt; if (r._hl > 0) return;
  if (!hlEligible(r)) { r._hl = .6 + hlRnd() * 3.4; return; }      /* 不能做時隨機再等一下（不然半局間的空檔過後全員同時開始） */
  hlAct(r, pos, z); r._hl = (7 + hlRnd() * 9) / m;      // 越嚴苛越頻繁（強度 1 約 7～16 秒一次）
}
const HL_BARE = { hl_blow: 1, hl_rub: 1, hl_shiver: 1 };
function hlWxC() {      // 天氣強度（每 0.1 秒才重算一次，九個人共用）
  const n = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!HLIFE.z || n - HLIFE.zAt > 100 || n < HLIFE.zAt) { HLIFE.z = hlWx(); HLIFE.zAt = n; } return HLIFE.z;
}
function hlGuard(r) {      /* 小動作（opt.hlv）進行中球被打進場內、或人要起跑：立刻放掉動作 */
  const a = r.anim; if (a && a.opt && a.opt.hlv && (r.run > .05 || (typeof PL !== 'undefined' && PL))) r.anim = null;
}
function hlGlove(r) {      /* 呵手／搓手／發抖：手套收起來露出手掌，動作結束還原 */
  if (!r.glove) return; const bare = !!(r.anim && HL_BARE[r.anim.name]);
  if (bare && !r._hlG) { r.glove.visible = false; r._hlG = 1; } else if (!bare && r._hlG) { r.glove.visible = true; r._hlG = 0; }
}
function hlPuffTex() {
  if (HLIFE.ptex) return HLIFE.ptex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.5, 'rgba(240,248,255,.5)'); gr.addColorStop(1, 'rgba(235,245,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return (HLIFE.ptex = t);
}
function hlPuff(r, dur) {      /* 嘴前吐出一團白霧（冷天白氣）：掛在頭上、半透明、往前飄散淡出 */
  if (!r || !r.head) return; let p = r._puff;
  if (!p) { p = r._puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: hlPuffTex(), transparent: true, depthWrite: false, opacity: 0 })); p.visible = false; r.head.add(p); }
  p.userData.t = p.userData.d = dur || 1.1; p.visible = true;
}
function hlPuffStep(r, dt) {
  const p = r._puff; if (!p || !(p.userData.t > 0)) return; p.userData.t -= dt;
  if (p.userData.t <= 0) { p.visible = false; return; }
  const q = 1 - p.userData.t / p.userData.d, s = .16 + .4 * q; p.position.set(0, -.3 + .1 * q, .62 + .5 * q); p.scale.set(s, s * .8, 1); p.material.opacity = .62 * Math.sin(Math.PI * Math.min(1, q * 1.15));
}
{
  const _rs = rigStep;
  rigStep = function (r, dt) {
    if (r && r.anim) hlGuard(r);
    _rs(r, dt); if (!r || !r.legL) return;
    hlGlove(r); if (r._puff) hlPuffStep(r, dt);
    if (!HLIFE.on || window.__ff) return;
    const z = hlWxC(); hlSyncFace(z); hlTick(r, dt, z);
    const a = r.anim; if (a && a.name === 'hl_blow' && a.dur < 1e8) {      /* 呵手：每次呼氣吐一團白霧 */
      const n = Math.floor((a.t * 5.2 - .3) / 6.2832); if (a._pn == null) a._pn = -1; if (n > a._pn && a.t / a.dur > .15) { a._pn = n; hlPuff(r, 1.2); }
    }
  };
  if (typeof prepAction === 'function') {      /* 投手：投球前的天氣小動作。v1.2.9：機率 ≤10%、回報等待 ≤0.6 秒，不拉長投球間隔 */
    const _pa = prepAction;
    prepAction = function () {
      const z = hlWx(), m = Math.max(z.hot, z.cold, z.wet, z.wind), P = typeof E !== 'undefined' && E.F && E.F.P;
      if (m > .3 && P && P.rig && !(typeof PL !== 'undefined' && PL) && G.phase === 'pre' && (!P.rig.anim || P.rig.anim.name === 'stretch') && hlRnd() < .1 * m) {
        const h = (curPitcher().hand === 'R') ? 1 : -1, [name, dur, face] = hlPick(z, false);
        P.rig.anim = { name, t: 0, dur, opt: { hand: h, hlv: 1 } }; if (typeof FACE !== 'undefined' && FACE.emote) FACE.emote(P.rig, face, dur + .3); return Math.min(dur, .6);
      }
      return _pa.apply(this, arguments);
    };
  }
}
;

/* >>>>>>>>>> FILE: 13zl-idle-life.js >>>>>>>>>> */
/* ===== 13zl-idle-life.js ｜ 細微待機動作（v1.2.9）：站著不動的球員也「活著」 =====
   做法：疊加層（additive）。包住 rigStep：原本的姿勢擺完之後，只在「這個人目前沒有任何動作」時，把胸口呼吸、重心左右換腳、頭慢慢轉、手臂輕晃
   以極小的幅度疊上去，再呼叫 groundRig 重新量腳底，不會懸空或陷地。天氣影響強度：
   熱＝喘氣（呼吸變快變大、頭微垂）；冷＝縮肩低頭、間歇微微打顫、偶爾呼出白氣；雨＝低頭瞇眼；風＝身體隨陣風微晃。
   另有「偶發小事件」（整理帽簷、敲手套、叉腰），每人 9～22 秒一次，只在球不在場內的空檔、只有野手。
   ── 紅線（驗收用）──
   · 打者：完全不動（只有 13t 的表情層）。       · 投手：只有兩次投球之間沒有任何動作時才呼吸，暗號／stretch／windup／pitch 一律不碰。
   · 捕手：只在 phase==='pre' 的蹲姿 hold 時做極小的呼吸與轉頭（手套與蹲姿高度不動）；cset／catch／sign／throw 不碰。
   · 球在場內（PL）、跑動中、有其他動作時：疊加層歸零（torso 縮放還原）；事件只在 phase==='pre' 且 PL 不存在時才會開始。
   · 亂數只用自己的 LCG（不碰 Math.random，不影響區網對戰同步）；快轉（window.__ff）整個略過；鏡頭太遠（>46）略過；室內球場不啟動天氣加成（強度為 0）。
   · 純外觀：不改任何模擬狀態（座標、時序、判定）。 */
'use strict';
const IDLE = { on: true, rs: 20271109, far: 46 };
function idRnd() { IDLE.rs = (Math.imul(IDLE.rs, 1664525) + 1013904223) >>> 0; return IDLE.rs / 4294967296; }
function idPos(r) {      /* 這個人在 E.F 的哪個守位（null＝不是野手：打者／跑者／裁判…） */
  if (typeof E === 'undefined' || !E.F) return null; const k = r._idk; if (k && E.F[k] && E.F[k].rig === r) return k;
  if (r._idNo > r.t) return null; for (const q in E.F) if (E.F[q] && E.F[q].rig === r) { r._idk = q; return q; }
  r._idk = null; r._idNo = r.t + 2; return null;
}
function idActive(r, pos) {
  if (!pos || r.run > .05 || (r.root && r.root.visible === false)) return false;
  if (typeof G === 'undefined' || G.mode !== 'play' || G.over) return false;
  if (typeof E !== 'undefined' && E.bat && E.bat.rig === r) return false;
  const a = r.anim;
  if (pos === 'C') { if (!(a && a.name === 'crouch' && a.opt && a.opt.hold)) return false; if (G.phase !== 'pre' || (typeof PL !== 'undefined' && PL)) return false; return true; }
  if (pos === 'P' && ((G.phase !== 'pre' && G.phase !== 'change') || (typeof PL !== 'undefined' && PL))) return false;      /* 投手：只有 pre（投球前空檔）與 change（換局）；windup／flight／result 一律不碰 */
  return !a;
}
function idState(r) {
  let s = r._id; if (s) return s;
  s = r._id = { p1: idRnd() * 6.283, p2: idRnd() * 6.283, p3: idRnd() * 6.283, k: 0, ev: 4 + idRnd() * 14, pf: 2 + idRnd() * 5, ts: null, on: false, gs: idRnd() < .5 ? 1 : -1 };
  return s;
}
function idRelease(r, s) {      /* 疊加層歸零：只有 torso 縮放是「絕對值」要還原，其餘每幀 setRigPose 會整組重設 */
  if (s.on) { if (s.ts && r.torso) r.torso.scale.copy(s.ts); s.on = false; } s.k = 0;
}
function idApply(r, s, dt, pos, z) {
  const t = r.t, k = s.k, hot = z.hot, cold = z.cold, wet = z.wet, wind = z.wind, isC = pos === 'C', b = r.body, h = r.head;
  if (!s.ts) s.ts = r.torso.scale.clone(); s.on = true;
  /* 胸口呼吸（熱＝喘：更快更大） */
  const w = 1.9 + 4.4 * hot, br = Math.sin(t * w + s.p1), ba = .012 + .024 * hot;
  r.torso.scale.set(s.ts.x * (1 + ba * br * k), s.ts.y, s.ts.z * (1 + ba * .8 * br * k));
  b.position.y += isC ? .0035 * (1 + br) * k : (.0045 + .006 * hot) * br * k - cold * .012 * k;      /* 捕手只往上（不會沉進地面，也就不用重新落地修正） */
  h.rotation.x += ((isC ? .008 : .014) + .02 * hot) * br * k + (cold * .06 + hot * .08 + wet * .06) * k;
  /* 頭慢慢轉（看左看右）、輕輕歪頭 */
  h.rotation.y += (Math.sin(t * .31 + s.p3) * (isC ? .06 : .1) + Math.sin(t * .83 + s.p1) * .03) * k;
  h.rotation.z += Math.sin(t * .23 + s.p2) * .025 * k;
  if (isC) { if (cold > .15) { const g = clamp(Math.sin(t * .9 + s.p2) * 2.2, 0, 1) * cold; b.rotation.z += Math.sin(t * 49 + s.p1) * .005 * g * k; } return; }      /* 捕手：到此為止（手套、蹲姿高度不動） */
  /* 重心左右換腳＋風的陣風微晃（腳不動，上半身晃） */
  const gust = wind * (.5 + .5 * Math.sin(t * 1.1 + s.p3)) * .03 * s.gs;
  b.rotation.z += (Math.sin(t * .37 + s.p2) * .014 + gust) * k; b.rotation.x += wind * .025 * k;
  /* 手臂輕晃（手套手與投擲手不同相位） */
  r.armL.rotation.x += Math.sin(t * .9 + s.p1) * .025 * k; r.armR.rotation.x += Math.sin(t * .9 + s.p1 + 1.7) * .025 * k;
  if (cold > .15) {      /* 冷：間歇微微打顫（約 8 Hz，一陣一陣） */
    const g = clamp(Math.sin(t * .9 + s.p2) * 2.2, 0, 1) * cold * k;
    b.rotation.z += Math.sin(t * 49 + s.p1) * .008 * g; h.rotation.z += Math.sin(t * 43 + s.p3) * .014 * g; r.armL.rotation.z += Math.sin(t * 47 + s.p2) * .012 * g; r.armR.rotation.z -= Math.sin(t * 47 + s.p2) * .012 * g;
  }
}
function idEvent(r, s, dt, pos, z) {      /* 偶發小事件：只有野手（不含投手／捕手），球不在場內、沒有其他動作時 */
  if (pos === 'P' || pos === 'C') return;
  s.ev -= dt; if (s.ev > 0) return;
  if (typeof hlEligible === 'function' ? !hlEligible(r) : r.anim) { s.ev = 1 + idRnd() * 4; return; }
  const x = idRnd(), hand = idRnd() < .5 ? 1 : -1, nm = x < .4 ? 'capadj' : x < .75 && r.glove ? 'glovepound' : 'hips', dur = nm === 'hips' ? 1.3 : 1.1;
  r.anim = { name: nm, t: 0, dur, opt: { hand, hlv: 1 } }; r.t = 0; s.ev = 9 + idRnd() * 13; idRelease(r, s);
}
function idTick(r, dt) {
  if (!r || !r.torso || !r.legL || !IDLE.on || window.__ff) return;
  const pos = idPos(r), s = r._id || (pos ? idState(r) : null); if (!s) return;
  if (!idActive(r, pos)) { idRelease(r, s); return; }
  if (typeof CAMC !== 'undefined' && CAMC.pos && CAMC.pos.distanceTo(r.root.position) > IDLE.far) { idRelease(r, s); return; }
  const z = typeof hlWxC === 'function' ? hlWxC() : { hot: 0, cold: 0, wet: 0, wind: 0 };
  s.k = Math.min(1, s.k + dt * 2.5);      /* 動作結束後 0.4 秒內慢慢加進來，不會突然彈一下 */
  idApply(r, s, dt, pos, z); if (pos !== 'C') groundRig(r);
  if (z.cold > .3 && pos !== 'C' && typeof hlPuff === 'function') { s.pf -= dt; if (s.pf <= 0) { s.pf = 3.5 + idRnd() * 3 / z.cold; if (r.fade == null || r.fade > .6) hlPuff(r, 1.2); } }      /* 冷天：偶爾呼出白氣 */
  idEvent(r, s, dt, pos, z);
}
{
  const _rs = rigStep;
  rigStep = function (r, dt) { _rs(r, dt); idTick(r, dt); };
}
;

/* >>>>>>>>>> FILE: 13zm-wx-gentle.js >>>>>>>>>> */
/* ===== 13zm-wx-gentle.js ｜ 天氣視覺減負＋地面草葉隨風（v1.2.11） =====
   載入順序：在 13zl 之後、14 之前（會覆蓋 13zi 的 wxfLeaves／wxfGale／wxfScorch／heatShimmer／heatGlare，所以必須晚於 13zi）。

   【為什麼改】過熱的熱浪、颳風的風線＋沙塵、天空飄落的葉片，都畫在「螢幕上」、正好蓋在球場中央，影響看球。
   【做法】
   ① 天氣機率：主軸是「好天氣（晴／多雲／陰）」與「小雨／毛毛雨」之間來回變化；悶熱、赤熱炎日、颳風、微風、霾害、大雨暴雨颱風等
      改成「輔助、機率性」出現（初始權重與轉換權重都調低；一旦出現，也比較快轉回好天氣）。
   ② 熱流：改成「只在畫面左右兩側、遠景一小條」的暖色熱浪，正中央（球與野手活動區）完全不畫；強度也大幅降低。
      赤熱炎日的白熱天空／橘色暈染／日光眩光同步減弱。
   ③ 颳風：風線只剩幾條極淡的細線、只在畫面最上方（天空／看台）；不再整片蓋沙塵色。
   ④ 飄落的葉片整個取消（也不放落葉、不放高草叢）。草皮維持原本短淺柔和的樣子，只讓它「隨風微微擺動」：
      · 風波：一層極薄、柔邊的明暗波紋貼在草皮上（不放任何會在畫面上變成小黑點的草叢／草葉），順風向緩緩掃過（像風吹過草坪）；無風幾乎看不到，微風淡淡的，強風／陣風明顯一點但仍很淡。
      · 風向、風速、陣風都直接用比賽的 G.wx（與飛球受的風一致：dir 0＝順風往外野吹）；內野紅土、牆外不畫。
   【注意】純外觀：不碰 Math.random（用 13zi 的私有亂數 wxfR，區網對戰不會不同步）；快轉（window.__ff）略過；室內球場／天氣關閉不顯示。
   關閉草皮擺動：GLIFE.on=false；想還原舊的天氣機率／特效：刪掉本檔的載入即可。 */
'use strict';

/* ---------------- ① 天氣機率：好天氣＋小雨為主，其餘輔助 ---------------- */
(function wxGentleOdds() {
  try {
    const W0 = { calm: 22, sunny: 26, overcast: 14, drizzle: 11, change: 8, heavy: 4, storm: 2, plum: 3.5, thunder: 3.5, typhoon: .8, hot: 3, haze: 2, monsoon: 2, breeze: 5, gale: 1.5, scorch: 1.5 };
    for (const e of WX_SCEN) if (W0[e[0]] != null) e[1] = W0[e[0]];      // 開賽時的天氣（還會再乘上球場／晝夜係數）
    const F = { hot: .45, scorch: .4, gale: .4, breeze: .8, haze: .6, heavy: .8, storm: .6, typhoon: .5, thunder: .7, monsoon: .7 };      // 中途轉換：轉入「輔助天氣」的機率打折
    const S = { hot: .5, scorch: .4, gale: .45, haze: .7 };      // 輔助天氣出現後，「繼續維持」的權重降低 → 比較快轉回好天氣
    for (const k in WX_NEXT) for (const e of WX_NEXT[k]) { if (e[0] !== k && F[e[0]] != null) e[1] *= F[e[0]]; if (e[0] === k && S[k] != null) e[1] *= S[k]; }
    WX_NEXT.sunny.push(['drizzle', 1.4]); WX_NEXT.calm.push(['drizzle', 1.2]);      // 好天氣 ⇄ 小雨：晴天也有機會飄起毛毛雨（雲層會先聚集，雨才跟著下）
    for (const e of WX_NEXT.overcast) if (e[0] === 'drizzle') e[1] *= 1.5;
    for (const e of WX_NEXT.drizzle) if (e[0] === 'sunny' || e[0] === 'calm') e[1] *= 1.4;      // 小雨之後也容易放晴
  } catch (e) { console.error('wxGentleOdds', e); }
})();

/* ---------------- ② 熱流：只畫兩側、遠景一小條，中央留白 ---------------- */
let _hsTile2 = null;
heatShimmer = function (c, W, H, dpr, t, k) {
  if (!(k > .02)) return; k = Math.min(1, k) * .5;
  if (!_hsTile2 || _hsTile2.dpr !== dpr) {
    const cv = document.createElement('canvas'), S = Math.round(160 * dpr); cv.width = cv.height = S; const g = cv.getContext('2d'); let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 360; i++) { const x = rnd() * S, y = rnd() * S, w = (1.4 + rnd() * 2.4) * dpr, h = (14 + rnd() * 30) * dpr, a = .035 + rnd() * .06; g.fillStyle = rnd() < .4 ? `rgba(255,205,135,${a})` : `rgba(255,150,70,${a})`; for (const oy of [-S, 0, S]) { g.beginPath(); g.ellipse(x, y + oy, w, h, 0, 0, 6.2832); g.fill(); } }
    _hsTile2 = { cv, dpr, S, pat: null };
  }
  if (!_hsTile2.pat) _hsTile2.pat = c.createPattern(_hsTile2.cv, 'repeat'); if (!_hsTile2.pat) return;
  const y0 = H * .4, y1 = H * .62, sh = Math.max(3, Math.round(4 * dpr)), scroll = (t * 8 * dpr) % _hsTile2.S, NC = 7, cw = W / NC;
  const ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  c.save(); c.fillStyle = _hsTile2.pat;
  for (let j = 0; j < NC; j++) {
    const m = ss(.3, .9, Math.abs((j + .5) / NC - .5) * 2); if (m < .02) continue;      // 中央 ~30% 寬度（球與守備區）完全不畫
    for (let y = y0; y < y1; y += sh) {
      const u = (y - y0) / (y1 - y0), env = Math.sin(Math.PI * u), amp = (.9 + 1.6 * u) * dpr, ox = Math.sin(y * .05 / dpr + t * .8) * amp + Math.sin(y * .015 / dpr - t * .45) * amp * 1.2;
      c.globalAlpha = clamp(k * env * m * 1.5, 0, .7); c.setTransform(1, 0, 0, 1, ox, -scroll); c.fillRect(j * cw - 1, y + scroll, cw + 2, sh);
    }
  }
  c.restore();
  heatGlare(c, W, H, dpr, t, k * 2);
};
heatGlare = function (c, W, H, dpr, t, k) {      // 地面熱反光：只留兩側的柔邊暖光，亮度很低
  if (!(k > .02)) return; k = Math.min(1, k);
  c.save(); c.globalCompositeOperation = 'lighter';
  const a0 = .028 * k * (.8 + .2 * Math.sin(t * .6)), gy0 = H * .5, gy1 = H * .92, vg = c.createLinearGradient(0, gy0, 0, gy1); vg.addColorStop(0, 'rgba(255,225,165,0)'); vg.addColorStop(.4, 'rgba(255,225,165,1)'); vg.addColorStop(1, 'rgba(255,215,150,0)');
  const hg = c.createLinearGradient(0, 0, W, 0); hg.addColorStop(0, `rgba(255,225,165,${a0.toFixed(3)})`); hg.addColorStop(.28, `rgba(255,225,165,${(a0 * .3).toFixed(3)})`); hg.addColorStop(.5, 'rgba(255,225,165,0)'); hg.addColorStop(.72, `rgba(255,225,165,${(a0 * .3).toFixed(3)})`); hg.addColorStop(1, `rgba(255,225,165,${a0.toFixed(3)})`);
  c.fillStyle = hg; c.fillRect(0, gy0, W, gy1 - gy0);
  for (let i = 0; i < 6; i++) {      // 蜃景反光斑：只放在左右兩側
    const ph = i * 2.399, side = i % 2 ? 1 : -1, fx = .5 + side * (.3 + (i % 3) * .07 + .02 * Math.sin(t * .17 + ph)), fy = .56 + (i % 3) * .09 + .01 * Math.sin(t * .5 + ph);
    const x = fx * W, y = fy * H, rw = (80 + (i % 3) * 40) * dpr, rh = (4 + (i % 3) * 2) * dpr, a = .05 * k * (.35 + .65 * (.5 + .5 * Math.sin(t * .9 + ph * 1.7)));
    if (a < .004) continue;
    c.save(); c.translate(x + Math.sin(t * .7 + ph) * 5 * dpr, y); c.scale(1, rh / rw);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rw); g.addColorStop(0, `rgba(255,240,205,${a.toFixed(3)})`); g.addColorStop(.55, `rgba(255,222,165,${(a * .35).toFixed(3)})`); g.addColorStop(1, 'rgba(255,210,150,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rw, 0, 6.2832); c.fill(); c.restore();
  }
  c.restore();
};
wxfScorch = function (c, W, H, dpr, t, k) {      // 赤熱炎日：保留「白熱、偏橘」的氣氛，但大幅減弱，不蓋球場
  if (k < .02) return;
  c.save();
  let g = c.createLinearGradient(0, 0, 0, H * .45); g.addColorStop(0, `rgba(255,244,214,${(.1 * k * (.94 + .06 * Math.sin(t * .9))).toFixed(3)})`); g.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = `rgba(255,150,40,${(.03 * k).toFixed(3)})`; c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .5, W / 2, H * .5, Math.hypot(W, H) * .62); g.addColorStop(0, 'rgba(255,110,20,0)'); g.addColorStop(1, `rgba(255,100,20,${(.08 * k).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighter';
  g = c.createRadialGradient(W * .9, -H * .04, 0, W * .9, -H * .04, H * .5); g.addColorStop(0, `rgba(255,250,225,${(.2 * k * (.92 + .08 * Math.sin(t * 1.3))).toFixed(3)})`); g.addColorStop(.3, `rgba(255,222,150,${(.07 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over'; heatShimmer(c, W, H, dpr, t, k);
  c.restore();
};

/* ---------------- ③ 颳風：幾條極淡的細線，只在畫面最上方 ---------------- */
wxfGale = function (c, W, H, dpr, dt, sn, ws, k) {
  const A = WXF.streaks, n = Math.round(7 * k), gust = Math.max(0, G.wx.gust || 0), dx = sn >= 0 ? 1 : -1, nw = () => ({ x: wxfR() * W, y: wxfR() * H * .26, l: wxfRg(60, 170), v: wxfRg(.8, 1.5), a: wxfRg(.04, .1), w: wxfRg(1, 1.6) });
  while (A.length < n) A.push(nw()); if (A.length > n) A.length = n;
  c.save(); c.lineCap = 'round';
  for (const s of A) {
    s.x += dx * s.v * 900 * dpr * dt * (.6 + ws / 10);
    if ((dx > 0 && s.x - s.l * dpr > W) || (dx < 0 && s.x + s.l * dpr < 0)) { Object.assign(s, nw()); s.x = dx > 0 ? -20 * dpr : W + 20 * dpr; }
    c.strokeStyle = `rgba(255,255,255,${(s.a * k * (1 + Math.min(gust, 2) * .25)).toFixed(3)})`; c.lineWidth = s.w * dpr; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - dx * s.l * dpr, s.y + s.l * dpr * .03); c.stroke();
  }
  c.restore();
};

/* v1.4.4 修正：草地上一條條明暗帶（深綠＝像天空陰影）沿風向不停滑動 → 那是這裡的「風波」明暗層（wa）。已關閉（wa 恆為 0）：草皮細節貼圖與草葉順風微擺仍保留，只是不再有會滑動的明暗條。 */
/* ---------------- ④ 草皮擺動：風波（貼地薄層）＋短草葉（3D） ---------------- */
wxfLeaves = function () { if (WXF.leaves.length) WXF.leaves.length = 0; };      // 舊的「天空飄落葉片」整個停用

const GLIFE = { on: true, ready: false, grp: null, wave: null, t: 0, last: 0, err: false };
function glDetailTex() {      // 細緻草葉貼圖（可無縫拼貼）：深／中／淺三色細葉筆觸＋少量柔邊色塊，平均亮度接近中性，疊上去不會讓草皮變暗或變亮
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); let sd = 20271109; const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
  const wrap = f => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) f(ox, oy); };
  for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S, R = 30 + r() * 60, c = r() < .5 ? '60,130,50' : '170,210,100'; wrap((ox, oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, R); gr.addColorStop(0, `rgba(${c},.10)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x + ox - R, y + oy - R, R * 2, R * 2); }); }
  g.lineCap = 'round';
  const cols = ['rgba(24,78,30,.42)', 'rgba(52,118,42,.32)', 'rgba(110,172,70,.30)', 'rgba(188,226,112,.34)', 'rgba(222,240,150,.22)'];
  for (let i = 0; i < 11000; i++) {
    const x = r() * S, y = r() * S, L = 4 + r() * 10, a = r() * TAU, bend = (r() - .5) * 3, k = r(); g.strokeStyle = cols[k < .22 ? 0 : k < .46 ? 1 : k < .7 ? 2 : k < .93 ? 3 : 4]; g.lineWidth = .7 + r() * .9;
    const cx = x + Math.cos(a) * L * .5 + Math.cos(a + 1.57) * bend, cy = y + Math.sin(a) * L * .5 + Math.sin(a + 1.57) * bend, ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    wrap((ox, oy) => { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(cx + ox, cy + oy, ex + ox, ey + oy); g.stroke(); });
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8); return t;
}
function glWaveMesh() {      // 草皮細節＋風波層：極座標網格貼在草皮上，邊界收在外野牆前約 7 單位並淡出；紅土／白線依內野貼圖遮罩掉
  const NA = 84, NR = 22, pos = [], edge = [], idx = [];
  for (let a = 0; a <= NA; a++) { const ph = -105 + 210 * a / NA, rad = ph * Math.PI / 180, Rm = wallRadius(ph) - 7; for (let r = 0; r <= NR; r++) { const R = 6 + (Rm - 6) * r / NR; pos.push(Math.sin(rad) * R, 0, -Math.cos(rad) * R); edge.push(Math.min(1, (NR - r) / 3, r / 2 + .15)); } }
  for (let a = 0; a < NA; a++) for (let r = 0; r < NR; r++) { const i = a * (NR + 1) + r, j = i + NR + 1; idx.push(i, j, i + 1, j, j + 1, i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: { uT: { value: 0 }, uDir: { value: new THREE.Vector2(0, -1) }, uAmp: { value: 0 }, uSpd: { value: 1 }, uSway: { value: 0 }, uLum: { value: 1 }, uDet: { value: .85 }, uTex: { value: glDetailTex() }, uSkin: { value: typeof skinTex !== 'undefined' ? skinTex : null }, uSk: { value: new THREE.Vector3(SK.x0, SK.z0, SK.S) } },
    vertexShader: 'attribute float aEdge; varying vec2 vW; varying float vE; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xz; vE = aEdge; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float uT; uniform vec2 uDir; uniform float uAmp; uniform float uSpd; uniform float uSway; uniform float uLum; uniform float uDet; uniform sampler2D uTex; uniform sampler2D uSkin; uniform vec3 uSk; varying vec2 vW; varying float vE;' +
      'void main(){' +
      ' vec2 suv = vec2((vW.x-uSk.x)/uSk.z, 1.0-(vW.y-uSk.y)/uSk.z); float mk = 1.0;' +      /* 內野貼圖遮罩：只在「草」的地方畫（紅土／白線不畫；貼圖透明處＝外野草） */
      ' if(suv.x>0.0 && suv.x<1.0 && suv.y>0.0 && suv.y<1.0){ vec4 sk = texture2D(uSkin, suv); mk = (1.0-sk.a) + sk.a*clamp((sk.g-sk.r)*7.0,0.0,1.0); }' +
      ' float s = dot(vW,uDir); float p = dot(vW,vec2(-uDir.y,uDir.x));' +
      ' float w1 = sin(s*0.21 - uT*uSpd + sin(p*0.05)*1.8); float w2 = sin(s*0.46 - uT*uSpd*1.35 + p*0.11 + 1.3); float w3 = sin(s*0.085 - uT*uSpd*0.7 + sin(p*0.03)*2.4);' +
      ' float w = w1*0.45 + w2*0.25 + w3*0.30;' +
      ' vec2 b1 = uDir * (sin(s*0.35 - uT*uSpd*1.6 + p*0.2)*0.5 + 0.5*w) * uSway; vec2 b2 = uDir * (sin(s*0.61 - uT*uSpd*2.1 + p*0.3 + 2.0)*0.5 + 0.5*w) * uSway * 0.7;' +      /* 草葉順風彎曲：貼圖座標沿風向來回位移 */
      ' vec4 t1 = texture2D(uTex, vW/6.0 + b1); vec4 t2 = texture2D(uTex, vW/2.3 + b2 + 0.37);' +
      ' float ta = clamp(t1.a*0.85 + t2.a*0.55, 0.0, 1.0) * uDet; vec3 tc = (t1.rgb*t1.a*0.85 + t2.rgb*t2.a*0.55) / max(t1.a*0.85 + t2.a*0.55, 0.001);' +
      ' float lt = smoothstep(-0.15,0.9,w), dk = smoothstep(0.1,0.95,-w); float wa = 0.0; vec3 wc = mix(vec3(0.08,0.26,0.09), vec3(1.0,0.98,0.72), lt/(lt+dk+0.0001));' +
      ' float aa = 1.0 - (1.0-ta)*(1.0-wa); vec3 col = (tc*ta*(1.0-wa) + wc*wa) / max(aa, 0.0001);' +
      ' float dist = length(vW); gl_FragColor = vec4(col*uLum, aa * mk * clamp(vE,0.0,1.0)); }'
  });
  const mesh = new THREE.Mesh(g, m); mesh.position.y = .024; mesh.renderOrder = 1; mesh.frustumCulled = false; return mesh;
}
function glInit() {
  if (GLIFE.ready) return true; if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof skinTex === 'undefined') return false;
  GLIFE.wave = glWaveMesh(); GLIFE.grp = new THREE.Group(); GLIFE.grp.add(GLIFE.wave); scene.add(GLIFE.grp); GLIFE.ready = true; return true;
}
function glUpdate(dt) {
  const w = G.wx, ws = Math.max(0, w.spd || 0), gust = Math.max(0, w.gust || 0), wd = (w.dir || 0) * Math.PI / 180, wx = Math.sin(wd), wz = -Math.cos(wd), t = GLIFE.t += dt, rn = typeof rainK === 'function' ? rainK() : 0;
  const U = GLIFE.wave.material.uniforms; U.uT.value = t; U.uDir.value.set(wx, wz); U.uSpd.value = .8 + ws * .38 + gust * .25;
  const k = clamp(dt * 1.5, 0, 1), tgt = clamp(.02 + ws * .036 + gust * .06, 0, .4) * (1 - rn * .4) * (G.night ? .7 : 1);      // 風波強度：無風幾乎看不到、強風明顯
  U.uAmp.value += (tgt - U.uAmp.value) * k; U.uSway.value += (clamp(ws * .0045 + gust * .006, 0, .06) - U.uSway.value) * k;      // 草葉彎曲幅度
  U.uLum.value += ((G.night ? .5 : 1) * (1 - clamp(typeof cloudK === 'function' ? cloudK() : 0, 0, 1) * .15) - U.uLum.value) * k;
}
function glFrame() {
  const now = performance.now(), dt = clamp((now - (GLIFE.last || now)) / 1000, 0, .1); GLIFE.last = now;
  if (window.__ff) return;
  const on = GLIFE.on && typeof G !== 'undefined' && G.mode === 'play' && typeof wxIn === 'function' && wxIn();
  if (!on) { if (GLIFE.grp) GLIFE.grp.visible = false; return; }
  if (!glInit()) return; GLIFE.grp.visible = true; glUpdate(dt);
}
{
  const _do = drawOverlay;
  drawOverlay = function () { _do.apply(this, arguments); try { glFrame(); } catch (e) { if (!GLIFE.err) { GLIFE.err = true; console.error('glFrame', e); } } };
}
;

/* >>>>>>>>>> FILE: 13zn-fielding-moves.js >>>>>>>>>> */
'use strict';
/* 13zn-fielding-moves.js ｜ v1.2.16 守備動作與守備結果強化
   以前所有「美技」都共用一個 'dive'（雙臂前伸＋身體前傾）姿勢，跳接、滑接、長距離接殺、雙殺轉傳、牽制觸殺都只是普通的 'catch'／'throw'。
   這個檔新增（並讓 06／05／11／07 的呼叫端改用）下面這些動作，全部是「包住 rigStep」的疊加動作，不改 03 的原 switch：
     dive        飛身撲接（重做）：蹲身蹬地 → 騰空平飛（手套伸出）→ 胸口落地滑行（揚塵）→ 單肘撐起亮球 → 跪起站起。
                 kind='fwd' 正面撲（雙手前伸）／'side' 側撲（順手套側＝正手；反手側＝手套橫過身體）。滑行距離隨衝刺速度而定，真的帶動野手位置。
     jumpcatch   跳接：蹲 → 蹬地 → 空中收膝、手套高舉、抬頭 → 落地緩衝；wall=true 貼牆跳接（身體後仰、一腳蹬牆、另一手撐牆，球越牆搶下全壘打）。
     slidecatch  滑接：腳先滑行、身體後仰、手套伸向前下方撈球，滑行塵土；之後彈起。
     runcatch    越肩接殺（長距離跑接）：保持跑步步伐、抬頭、手套高舉前伸，接球後減速、身體後仰煞車、慣性帶出一小段。
     dpcatch     雙殺中繼：踩壘包同時接球（腳拖壘）→ dpthrow 跳步閃過滑壘跑者＋側肩出手；dpflip 近距離反手／下手傳壘（餵球）。
     kneethrow   撲接／倒地後單膝跪地傳球；longthrow 外野遠傳（墊步 crow hop）。
     fbstretch   一壘手伸展接球（一腳踩壘、另一腳大步伸出、手套前伸）。
     tagsweep    掃壘觸殺（接球後手套貼地掃向跑者、身體前撲、單膝彎曲），牽制／盜壘／回壘觸殺共用。
     pkstep／pkspin  投手牽制動作：左投對一壘＝跨步快傳、右投＝轉身（旋轉）牽制。
   結果面：撲接／滑接後起身時間（落空者更久）、貼牆跳接撞牆停頓、越肩接殺的慣性（影響傳球與跑者回壘判斷）、雙殺轉傳遇到滑壘跑者較倉促。
   依賴：03 rigStep／setRigPose／poseMix／DIV_S／DIV_P／SLD_S／spawnBurst／powderPuff／faceRig，05 moundY，E／G／PL，13t FX_ANIM（表情）。
   載入位置：13zm 之後、14 之前。關閉：FMV.on=false（回到舊的單一動作）。 */
const FMV = (function () {
  const ss = x => sstep(clamp(x, 0, 1)), c01 = x => clamp(x, 0, 1), lerpN = (a, b, k) => a + (b - a) * k;
  const MY = { dive: 1, jumpcatch: 1, slidecatch: 1, runcatch: 1, dpcatch: 1, dpthrow: 1, dpflip: 1, kneethrow: 1, longthrow: 1, fbstretch: 1, tagsweep: 1, pkstep: 1, pkspin: 1 };
  const LYING = { dive: 1, slidecatch: 1, kneethrow: 1 };
  const F = { on: true, MY, LYING };
  try { Object.assign(FX_ANIM, { jumpcatch: 'effort', slidecatch: 'squint', runcatch: 'effort', dpcatch: 'intense', dpthrow: 'intense', dpflip: 'focus', kneethrow: 'effort', longthrow: 'effort', fbstretch: 'effort', tagsweep: 'intense', pkstep: 'intense', pkspin: 'intense' }); } catch (e) { }

  function owner(r) { for (const k in E.F) { const f = E.F[k]; if (f && f.rig === r) return f; } return null; }
  const quiet = () => { try { return !!window.__ff; } catch (e) { return false; } };
  function dust(x, z, size) { if (quiet()) return; try { dirtPuff(x, z, .9); } catch (e) { } }
  /* 滑行位移：把野手真的往 (vx,vz) 方向帶 total 公尺（只在 u0～u1 之間，ease-out）；受牆限制 */
  function skid(r, a, total, u0, u1, u, vx, vz) {
    const k = c01((u - u0) / Math.max(.01, u1 - u0)), e = 1 - (1 - k) * (1 - k), off = total * e, d = off - (a._off || 0);
    if (Math.abs(d) < 1e-5) return; a._off = off;
    const f = owner(r); if (!f) return;
    let nx = f.x + vx * d, nz = f.z + vz * d; const rad = Math.hypot(nx, nz), wr = wallRadius(Math.atan2(nx, -nz) * 180 / Math.PI) - 1.3; if (rad > wr) { nx *= wr / rad; nz *= wr / rad; }
    f.x = nx; f.z = nz; f.tx = nx; f.tz = nz; r.root.position.x = nx; r.root.position.z = nz;
  }
  /* 跑步姿勢（與 03 rigStep 的跑步循環同一組公式；野手不鏡像） */
  function runBase(r, spd) {
    const lm = r.limp || 0, sp = clamp(spd / 1.5, .45, 1.3), ph = r.t * (8.2 + spd) * (1 - lm * .38), kL = sp * (1 - lm * .69), fL = Math.sin(ph), fR = -fL;
    const thg = (f, k) => -.14 - .8 * k * f, kne = (c, k) => clamp(.78 + .66 * Math.cos(c + .45), .08, 1.5) * (.5 + .5 * k), bx = .2 + .1 * sp + lm * .1;
    return { sp, llx: thg(fL, kL), lrx: thg(fR, sp), lke: kne(ph, kL), rke: kne(ph + Math.PI, sp), alx: -.1 - .85 * sp * fL, arx: -.1 - .85 * sp * fR, ale: 1.3 + .3 * fL, are: 1.3 + .3 * fR, alz: .06, arz: -.06, bx, hx: -.5 * (bx - .08), by: -.12 * sp * fL, y: Math.abs(Math.cos(ph)) * (.07 * sp) };
  }
  const mix = (a, b, k) => { const o = {}; for (const key in a) o[key] = a[key]; for (const key in b) o[key] = lerpN(o[key] || 0, b[key], k); return o; };

  /* ================= 各動作的姿勢 ================= */
  // ---- 撲接 ----
  const D_LAUNCH = { bx: .78, y: -.3, hx: -.3, alx: -1.9, ale: .2, arx: -1.5, are: .2, llx: -.75, lke: 1.1, lrx: .5, rke: .6 };
  const D_AIR = { bx: 1.38, y: .5, hx: -.45, alx: -2.9, ale: .08, alz: .38, arx: -2.75, are: .1, arz: -.38, llx: .5, lke: .5, lrx: .8, rke: .95 };
  const D_HOLD = { bx: 1.0, y: -.42, hx: -.6, alx: -2.55, ale: .35, alz: .1, arx: -1.1, are: 1.0, arz: -.3, llx: .3, lke: .9, lrx: .2, rke: .6 };
  function diveSide(sd) {      // 側撲：身體整個側倒（頭端朝撲出方向）；sd=+1 正手（手套在撲出方向）、-1 反手
    const A = sd > 0 ? { bx: .3, bz: -1.3, y: .24, hx: -.35, hz: .2, alx: -.15, alz: 2.85, ale: .05, arx: -1.2, arz: -.9, are: .3, llx: .15, lke: .6, lrx: .5, rke: 1.0 }
      : { bx: .3, bz: 1.3, y: .24, hx: -.35, hz: -.2, alx: -2.8, alz: -.35, ale: .15, arx: -.4, arz: .7, are: .3, llx: .2, lke: .8, lrx: .3, rke: .8 };
    return A;
  }
  function poseDive(r, a, u, o) {
    const side = o.kind === 'side', sd = o.sd || 1;
    if (side && o.face != null && u < .5) { let dy = o.face - r.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.root.rotation.y += dy * Math.min(1, (a._dt || .016) * 16); }      // 側撲：先轉成面向球來的方向再倒下
    let wL = ss(u / .13) * (1 - ss((u - .13) / .09)), wA = ss((u - .09) / .1) * (1 - ss((u - .36) / .1)), wS = ss((u - .34) / .1) * (1 - ss((u - .8) / .1)), wP = ss((u - .78) / .12) * (1 - ss((u - .98) / .02));
    const tot = wL + wA + wS + wP; if (tot > 1) { wL /= tot; wA /= tot; wS /= tot; wP /= tot; }
    const wH = ss((u - .5) / .12) * (1 - ss((u - .82) / .1));
    const yk = c01(((o.y != null ? o.y : 1) - .1) / .9), air = side ? diveSide(sd) : mix(D_AIR, { y: .5 * (.3 + .7 * yk) }, 1);      // v1.4.4：球貼地（y≈0.2）時身體不要飛那麼高，手套才會落在球的高度（以前一律抬高 0.5 m，手套離地 0.8～1.2 m、球卻貼著地）
    const DS = mix(DIV_S, { hx: -.5, alz: .34, arz: -.34 }, 1); let slide = poseMix([[1 - wH, DS], [wH, D_HOLD]]);
    if (side) slide = poseMix([[1 - wH, mix(DS, { bz: -sd * .75, bx: .8, alx: sd > 0 ? -2.2 : -2.9, alz: sd > 0 ? 1.6 : -.3 }, 1)], [wH, mix(D_HOLD, { bz: -sd * .5 }, 1)]]);
    const pz = poseMix([[wL, o.kind === 'side' ? mix(D_LAUNCH, { bz: -sd * .35 }, 1) : D_LAUNCH], [wA, air], [wS, slide], [wP, DIV_P]]);
    setRigPose(r, pz);
    r.root.position.y = (typeof moundY === 'function') ? moundY(r.root.position.x, r.root.position.z) : 0;
    if (u >= .4 && !a._dust) { a._dust = 1; dust(r.root.position.x, r.root.position.z, .8 + c01((a._v0 || 0) / 8) * .6); }
    skid(r, a, o.skid != null ? o.skid : .45 + .1 * (a._v0 || 0), .38, .74, u, o.vx != null ? o.vx : Math.sin(r.root.rotation.y), o.vz != null ? o.vz : Math.cos(r.root.rotation.y));
  }
  // ---- 跳接 ----
  function poseJump(r, a, u, o) {
    const wall = !!o.wall, h = c01(((o.h || 2.4) - 2.0) / 1.8), crouch = ss(u / .16) * (1 - ss((u - .16) / .08));
    const air = ss((u - .14) / .1) * (1 - ss((u - .62) / .12)), land = ss((u - .6) / .1) * (1 - ss((u - .86) / .12)), arc = Math.sin(Math.PI * c01((u - .14) / .5));
    const C = { bx: .32, y: -.2, hx: -.1, alx: .5, arx: .5, llx: -.55, lke: .75, lrx: -.4, rke: .7 };
    const hw = c01(((o.h || 3) - 3) / 3), A = wall ? { bx: -.3, y: (.5 + .55 * h + 1.3 * hw) * arc, hx: -.5, alx: -2.9, ale: .04, alz: .45, arx: -1.6, are: .5, arz: -.6, llx: -1.0, lke: 1.0, lrx: -.15, rke: .5 }
      : { bx: -.14, y: (.42 + .5 * h) * arc, hx: -.5, alx: -2.75, ale: .05, alz: .55, arx: -2.0, are: .25, arz: -.75, llx: -.55, lke: .9, lrx: -.2, rke: 1.25 };
    const L = { bx: .38, y: -.22, hx: .1, alx: -.6, ale: .6, arx: -.5, are: .6, llx: -.7, lke: 1.0, lrx: -.55, rke: 1.0 };
    setRigPose(r, poseMix([[crouch, C], [air, A], [land, L]]));
    r.root.position.y = (typeof moundY === 'function') ? moundY(r.root.position.x, r.root.position.z) : 0;
    if (wall && u > .22 && u < .62) { r.body.rotation.x = Math.min(r.body.rotation.x, -.3); }
    if (u >= .62 && !a._lnd) { a._lnd = 1; if (wall) { dust(r.root.position.x, r.root.position.z, .5); try { CAMC.shake = Math.max(CAMC.shake || 0, .05); } catch (e) { } } }
  }
  // ---- 滑接 ----
  const SC_S = { bx: -.78, y: -.62, hx: -.35, alx: -1.45, ale: .1, alz: .2, arx: .75, are: .3, arz: -.5, llx: -.9, lke: .05, lrx: -.45, rke: 1.5, lrz: -.2 };
  function poseSlideCatch(r, a, u, o) {
    const sd = o.sd || 1, wI = ss(u / .12) * (1 - ss((u - .12) / .08)), wS = ss((u - .1) / .1) * (1 - ss((u - .66) / .14)), wP = ss((u - .62) / .16) * (1 - ss((u - .94) / .06)), wH = ss((u - .42) / .12) * (1 - ss((u - .7) / .12));
    const IN = { bx: .1, y: -.25, alx: -1.1, arx: .3, llx: -.6, lke: .5, lrx: .2, rke: .9 };
    const S = sd > 0 ? SC_S : flipP(SC_S), HLD = mix(S, { alx: -2.5, ale: .5, hx: -.1 }, 1);
    setRigPose(r, poseMix([[wI, IN], [wS * (1 - wH), S], [wS * wH, HLD], [wP, SLD_P]]));
    r.root.position.y = (typeof moundY === 'function') ? moundY(r.root.position.x, r.root.position.z) : 0;
    if (u >= .16 && !a._dust) { a._dust = 1; dust(r.root.position.x, r.root.position.z, 1.0); }
    skid(r, a, o.skid != null ? o.skid : 1.0 + .15 * (a._v0 || 0), .12, .66, u, Math.sin(r.root.rotation.y), Math.cos(r.root.rotation.y));
  }
  // ---- 越肩跑接 ----
  function poseRunCatch(r, a, u, o) {
    const v0 = a._v0 || 5, spd = clamp(.4 + v0 * .2, .55, 1.8) * (1 - .8 * ss((u - .55) / .4));
    const base = runBase(r, spd), wG = ss(u / .16) * (1 - ss((u - .66) / .2)), wH = ss(u / .2) * (1 - ss((u - .7) / .22)), brake = ss((u - .55) / .35);
    const p = mix(base, { alx: -2.7 + .06 * Math.sin(a.t * 14), ale: .15, alz: .12, bx: .08 - .2 * brake, hx: -.78, arz: -.3 }, wG); p.hx = lerpN(base.hx, -.78, wH); p.bx = lerpN(base.bx, .08, wG) - .22 * brake;
    if (u > .56) { p.alx = lerpN(p.alx, -1.0, ss((u - .62) / .2)); p.ale = lerpN(p.ale, .9, ss((u - .62) / .2)); }
    setRigPose(r, p);
    r.root.position.y = (typeof moundY === 'function') ? moundY(r.root.position.x, r.root.position.z) : 0;
    skid(r, a, o.skid != null ? o.skid : .5 + .13 * v0, .5, 1, u, Math.sin(r.root.rotation.y), Math.cos(r.root.rotation.y));
  }
  // ---- 雙殺：中繼接球／跳步轉傳／近距離下手傳壘 ----
  function poseDpCatch(r, a, u, o) {
    const k = ss(u / .35), lo = ss((u - .5) / .3);
    setRigPose(r, { bx: (.3 - .1 * lo) * k, y: -.12 * k, hx: .08 * k, alx: -1.35 * k + .2 * lo, ale: .2 * k, alz: .1 * k, arx: -.75 * k, are: .9 * k, llx: -.45 * k, lke: .3 * k, lrx: .22 * k, rke: .15 * k, by: -.15 * k });
  }
  function poseDpThrow(r, a, u, o) {
    const h = ss(u / .22) * (1 - ss((u - .5) / .25)), cock = ss(u / .3), rel = ss((u - .3) / .22), fol = ss((u - .52) / .3);
    const hop = Math.sin(Math.PI * c01((u - .06) / .5)), arm = u < .3 ? lerpN(-.2, 1.5, cock) : u < .52 ? lerpN(1.5, -1.75, rel) : lerpN(-1.75, -.3, fol);
    const rec = 1 - ss((u - .78) / .22);
    setRigPose(r, { bx: (.2 + .35 * rel * (1 - fol * .6)) * rec, by: (.7 * (1 - rel) - .45 * rel * (1 - fol)) * rec, y: .3 * hop * (1 - .3 * ss((u - .5) / .3)), hx: -.05 * rec, alx: -.8 * h * rec + .2, ale: .5 * h, alz: .6 * h, arx: arm * rec, arz: -(1.3 * (1 - rel) + .5 * rel) * rec, are: (.9 * (1 - rel) + .2 * rel) * rec, llx: -.5 * hop, lke: .9 * hop, lrx: .35 * hop + .3 * fol * rec, rke: .8 * hop + .4 * fol * rec });
  }
  function poseDpFlip(r, a, u, o) {
    const w = ss(u / .3), rel = ss((u - .3) / .22), fol = ss((u - .55) / .3), rec = 1 - ss((u - .8) / .2), arm = u < .3 ? lerpN(.15, .95, w) : u < .52 ? lerpN(.95, -1.35, rel) : lerpN(-1.35, -.2, fol);
    setRigPose(r, { bx: (.4 + .15 * rel) * rec, y: -.1 * rec, hx: .05, alx: -.8 * rec, ale: .5 * rec, arx: arm * rec, are: (.5 * (1 - rel) + .1 * rel) * rec, llx: -.5 * rel * rec, lke: .3 * rel * rec, lrx: .2 * rec, by: -.2 * rec });
  }
  // ---- 倒地後單膝傳球／外野遠傳 ----
  function poseKneeThrow(r, a, u, o) {
    const g = ss(u / .2), cock = ss(u / .35), rel = ss((u - .35) / .2), fol = ss((u - .55) / .25), rec = 1 - ss((u - .85) / .15), arm = u < .35 ? lerpN(.2, 1.5, cock) : u < .55 ? lerpN(1.5, -1.8, rel) : lerpN(-1.8, -.4, fol);
    setRigPose(r, { bx: (.5 + .2 * rel) * rec * g, by: (.5 * (1 - rel) - .4 * rel) * rec * g, y: -.3 * g * rec, hx: -.2 * g, alx: -1.0 * g * (1 - fol) * rec, ale: .4 * g, alz: .5 * g * (1 - rel), arx: arm * g * rec + .0, arz: -1.1 * (1 - rel) * g * rec, are: .8 * (1 - rel) * g, llx: -.9 * g * rec, lke: .9 * g * rec, lrx: .2 * g * rec, rke: 2.0 * g * rec });
  }
  function poseLongThrow(r, a, u, o) {
    const hop = Math.sin(Math.PI * c01((u - .06) / .34)), cock = ss((u - .12) / .26), rel = ss((u - .38) / .18), fol = ss((u - .56) / .3), rec = 1 - ss((u - .84) / .16), arm = u < .38 ? lerpN(-.4, 1.7, cock) : u < .56 ? lerpN(1.7, -2.3, rel) : lerpN(-2.3, -.5, fol);
    setRigPose(r, { bx: (-.18 * cock * (1 - rel) + .5 * rel * (1 - .4 * fol)) * rec, by: (.8 * cock * (1 - rel) - .5 * rel * (1 - fol)) * rec, y: .3 * hop, hx: -.1 * rec, alx: (-1.2 * cock * (1 - rel) - .2) * rec, ale: .3, alz: .5 * cock * (1 - rel), arx: arm * rec, arz: -.45 * (1 - rel) * rec, are: .4 * (1 - rel), llx: (-.6 * hop - .6 * cock * (1 - rel) * 0 + .35 * rel) * rec, lke: .9 * hop, lrx: (.2 + .6 * rel * (1 - fol)) * rec, rke: .5 * hop + .7 * fol * rec });
  }
  // ---- 一壘手伸展接球 ----
  function poseFbStretch(r, a, u, o) {
    const k = ss(u / .16) * (1 - ss((u - .62) / .3));
    setRigPose(r, { bx: .3 * k, y: -.28 * k, hx: -.12 * k, alx: -1.75 * k, ale: .1 * k, alz: .14 * k, arx: .6 * k, arz: -.5 * k, are: .3 * k, llx: -1.1 * k, lke: .06 * k, lrx: .45 * k, rke: .15 * k, llz: .1 * k, lrz: -.3 * k });
  }
  // ---- 掃壘觸殺 ----
  function poseTagSweep(r, a, u, o) {
    const sd = o.sd || 0, k = ss(u / .18) * (1 - ss((u - .62) / .3)), sw = Math.sin(Math.PI * c01((u - .1) / .5));
    setRigPose(r, { bx: (.55 + .12 * sw) * k, y: -.3 * k, hx: .05 * k, bz: -sd * .22 * k, alx: (-.55 + .35 * sw) * k, ale: .15 * k, alz: (.15 + sd * .4 * sw) * k, arx: -.25 * k, arz: -.5 * k, are: .8 * k, llx: -.8 * k, lke: .55 * k, lrx: .35 * k, rke: .75 * k });
  }
  // ---- 投手牽制 ----
  function posePkStep(r, a, u, o) {
    const h = o.hand || 1, cock = ss(u / .3), rel = ss((u - .3) / .16), fol = ss((u - .5) / .3), rec = 1 - ss((u - .82) / .18), st = ss((u - .05) / .3);
    const arm = u < .3 ? lerpN(-1.1, 1.5, cock) : u < .46 ? lerpN(1.5, -2.2, rel) : lerpN(-2.2, -.5, fol), pose = { bx: (.18 + .38 * rel * (1 - fol * .5)) * rec, by: -h * (.6 * cock * (1 - rel) - .45 * rel * (1 - fol)) * rec, hx: .05, y: -.05 * st * rec };
    const lead = (-.95 * st + .1 * fol) * rec;
    if (h > 0) { pose.arx = arm * rec; pose.arz = -.35 * (1 - rel); pose.alx = -1.2 * (1 - rel) * rec; pose.alz = .4; pose.llx = lead; pose.lke = .35 * st * rec; pose.lrx = .25 * rel * rec; }
    else { pose.alx = arm * rec; pose.alz = .35 * (1 - rel); pose.arx = -1.2 * (1 - rel) * rec; pose.arz = -.4; pose.lrx = lead; pose.rke = .35 * st * rec; pose.llx = .25 * rel * rec; }
    setRigPose(r, pose);
  }
  function posePkSpin(r, a, u, o) {
    const h = o.hand || 1, step = ss(u / .22), turn = ss((u - .06) / .3), cock = ss((u - .18) / .14), rel = ss((u - .32) / .14), fol = ss((u - .5) / .3), rec = 1 - ss((u - .82) / .18);
    const arm = u < .32 ? lerpN(-1.1, 1.5, cock) : u < .46 ? lerpN(1.5, -2.2, rel) : lerpN(-2.2, -.5, fol), pose = { by: -h * (-1.35 * turn + 1.8 * rel + -.45 * fol) * rec * -1, bx: (.1 + .4 * rel * (1 - fol * .5)) * rec, hx: .05, y: .06 * Math.sin(Math.PI * c01(u / .4)) * rec };
    const lead = (-.7 * step * (1 - rel) + .1 * fol) * rec;
    if (h > 0) { pose.arx = arm * rec; pose.arz = -.3 * (1 - rel); pose.alx = -1.0 * (1 - rel) * rec; pose.alz = .4; pose.llx = lead; pose.lke = .4 * step * (1 - rel) * rec; pose.lrx = .3 * rel * rec; }
    else { pose.alx = arm * rec; pose.alz = .3 * (1 - rel); pose.arx = -1.0 * (1 - rel) * rec; pose.arz = -.4; pose.lrx = lead; pose.rke = .4 * step * (1 - rel) * rec; pose.llx = .3 * rel * rec; }
    setRigPose(r, pose);
  }
  const POSE = { dive: poseDive, jumpcatch: poseJump, slidecatch: poseSlideCatch, runcatch: poseRunCatch, dpcatch: poseDpCatch, dpthrow: poseDpThrow, dpflip: poseDpFlip, kneethrow: poseKneeThrow, longthrow: poseLongThrow, fbstretch: poseFbStretch, tagsweep: poseTagSweep, pkstep: posePkStep, pkspin: posePkSpin };

  /* ================= v1.4.4 接球時機與球位置 ================= */
  /* 各動作「手套伸到定位、球剛好進手套」的時間點（占動作長度的比例）。以前 pre() 會提早最多 0.25 秒開始，球到的時候動作已過頭；現在動作的這一刻＝球到手套的這一刻。 */
  const PK = { dive: .32, slidecatch: .3, jumpcatch: .4, wall: .42, runcatch: .5 };
  const pkOf = a => a.name === 'jumpcatch' ? (a.opt && a.opt.wall ? PK.wall : PK.jumpcatch) : PK[a.name];
  const STICK = { dive: 1, slidecatch: 1, jumpcatch: 1, runcatch: 1 };
  const _gv = new THREE.Vector3(), _av = new THREE.Vector3(), _bv = new THREE.Vector3();
  const POCKET = .3;      // 球放在手套中心往手臂延伸方向 0.3 m（剛好露出手套前緣）
  function glovePocket(r, out) {
    r.root.updateMatrixWorld(true); r.glove.getWorldPosition(_gv); _av.set(0, -1, 0).transformDirection(r.armL.matrixWorld).normalize();
    return out.copy(_gv).addScaledVector(_av, POCKET * (r.glove.scale.x || 1) / 1.35);
  }
  /* 動作時間規劃：left＝球還有幾秒到手套；回傳 {t, rate}。時間夠＝從頭開始；不夠＝從頭開始但加速（最多 2.4 倍），仍不夠才跳過一小段。 */
  function plan0(pk, dur, left) {
    const need = pk * dur; if (left >= need) return { t: Math.max(0, need - left), rate: 1 };
    const rate = clamp(need / Math.max(.05, left), 1, 2.4); return { t: Math.max(0, need - left * rate), rate };
  }
  function stickBall(r, a, dt) {
    if (!STICK[a.name] || !PL || PL.state !== 'held' || !PL.holder || PL.holder.rig !== r || (a.opt && a.opt.miss)) return;
    const f = PL.holder; let s = f._stk; if (!s || s.pl !== PL) s = f._stk = { pl: PL, k: 0, from: ballMesh.position.clone() };
    glovePocket(r, _bv); if (s.dur === undefined) s.dur = .09 + .07 * c01(s.from.distanceTo(_bv) / 2.5); s.k = Math.min(1, s.k + dt / s.dur); const e = ss(s.k);      // 球離手套越遠（貼牆搶全壘打時球在牆頂上方）滑入的時間越長一點      // 球在 0.09 秒內滑進手套口袋，之後固定跟著手套（撲出去、滑行、撐起、落地都在手套裡）
    _bv.set(lerpN(s.from.x, _bv.x, e), lerpN(s.from.y, _bv.y, e), lerpN(s.from.z, _bv.z, e)); setBall(_bv, true);
  }
  /* 這個野手現在是不是在「專屬接球動作」中，而且動作還沒做到伸臂定位（06 先不判接到，最多多等 0.2 秒） */
  function ready(f, plan) {
    const a = f.rig && f.rig.anim; if (!F.on || !a || !STICK[a.name] || !a.opt || !a.opt.pre || a.opt.miss) return true;
    const pk = pkOf(a); if (!pk) return true;
    return a.t >= pk * a.dur - .04 || PL.t > plan.t + .6;
  }
  function gap(f) { const r = f.rig, b = ballMesh.position; glovePocket(r, _bv); return Math.hypot(b.x - _bv.x, b.z - _bv.z); }      // 手套口袋與球的水平距離
  /* 接球瞬間：把野手水平位移到「手套剛好在球上」（取代 06 原本把人往落點瞬移 90% 的作法）。回傳是否由這裡處理。 */
  function capture(f, plan) {
    const a = f.rig && f.rig.anim; if (!F.on || !a || !STICK[a.name] || !a.opt || !a.opt.pre || a.opt.miss) return false;
    const r = f.rig; glovePocket(r, _bv); const b = ballMesh.position; let dx = b.x - _bv.x, dz = b.z - _bv.z; const L = Math.hypot(dx, dz);
    if (L > 1.8) { dx *= 1.8 / L; dz *= 1.8 / L; }
    let nx = f.x + dx, nz = f.z + dz; const rad = Math.hypot(nx, nz), wr = wallRadius(Math.atan2(nx, -nz) * 180 / Math.PI) - 1.3; if (rad > wr) { nx *= wr / rad; nz *= wr / rad; }
    f.push = { x: nx - f.x, z: nz - f.z, t: .12 }; f.tx = nx; f.tz = nz; f._stk = { pl: PL, k: 0, from: b.clone() };      // v1.19.0：補步分散在 .12 秒內，不再一格就瞬移過去
    return true;
  }

  /* ================= rigStep 包裝 ================= */
  const _rs = rigStep;
  rigStep = function (r, dt) {
    const a = r.anim;
    if (!F.on || !a || !MY[a.name]) return _rs(r, dt);
    const o = a.opt || (a.opt = {});
    if (a.name === 'dive' && !o.v2) { o.v2 = 1; if (a.dur < 1.2) a.dur = 1.3; }
    if (a._v0 === undefined) { const f = owner(r); a._v0 = f ? (f.v || 0) : 0; }
    const dm = a._dm || (a._dm = { name: a.name, t: 0, dur: 1e9, opt: { hold: true } });      // 假動作：讓內層（原 switch／表情層／待機層）照常跑一遍，我們再把真正的姿勢蓋上去
    dm.t = a.t; r.anim = dm; _rs(r, dt); r.anim = a;
    let rate = (a.rate > 1 && a.pk && a.t < a.pk) ? a.rate : 1;
    if (a.pk && a.t >= a.pk && o.pre && !o.miss && PL && PL.state === 'flight' && PL.plan && PL.plan.f && PL.plan.f.rig === r && PL.t >= PL.plan.t - .02) rate = .2;      // v1.4.4b：手套已到定位、球還沒進來（野手比預定晚到）＝動作在伸臂定位處幾乎停住等球，不繼續往下做（不會等球時已落地／趴下）      // v1.4.4：球太快到、來不及從頭做動作時，把「起手到伸臂」那一段加速播完（不再直接從動作中段開始）
    a.t += dt * rate; a._dt = dt; const u = c01(a.t / a.dur);
    try { POSE[a.name](r, a, u, o); } catch (e) { if (!F._err) { F._err = 1; console.error('[fmv]', e); } }
    try { stickBall(r, a, dt); } catch (e) { if (!F._err2) { F._err2 = 1; console.error('[fmv]', e); } }      // v1.4.4：接到球後球黏在手套上（以前是固定放在身體中心 1.25 m，撲接趴地時球就懸在身上）
    if (u >= 1 && !o.hold) { r.anim = null; }
  };

  /* ================= 呼叫端用的選擇函式 ================= */
  const isOF = f => f.pos === 'LF' || f.pos === 'CF' || f.pos === 'RF';
  /* 這一球的守備動作種類：dive／side／jump／wall／slide／run／null（一般接球） */
  function kindOf(f, plan) {
    if (!plan) return null;
    if (plan.fmMove) return plan.fmMove === 'jump' ? 'jump' : plan.fmMove === 'wall' ? 'wall' : plan.fmMove === 'slide' ? 'slide' : 'dive';      // 玩家按下防守鍵指定的動作（見 13g FM.pressMove）
    const air = !!plan.air, y = plan.y || 0, dd = dist2(f.x, f.z, plan.x, plan.z);
    if (plan.robHR || plan.leap) return 'wall';
    if (air) {
      if (plan.dive || plan.superTry) return y < .9 ? 'slide' : y > 1.55 ? 'jump' : 'dive';      // v1.4.4：1.55 m 以上的高球，平飛的撲接手套只到 0.8～1 m 構不到（球要瞬間挪 1.7 m 才進手套）→ 改用跳接（手套高舉）
      // v1.3.10：球高超過「站著手套舉高就接得到」的高度，才用跳接（規劃階段已確認等球降下來也來不及，見 05 planFielding）
      const easy = typeof EASY_CATCH_Y === 'function' ? EASY_CATCH_Y(f) : (isOF(f) ? 2.0 : 1.9);
      if (y > easy && y <= 2.9 && !plan.dive) return 'jump';
      if (isOF(f) && Math.hypot(plan.x, plan.z) > 72 * FIELD_K && dd > 6) return 'run';      // 外野深遠飛球：全速跑動越肩接殺
      return null;
    }
    if (plan.dive) return Math.hypot(plan.x, plan.z) > 36 * FIELD_K ? 'slide' : 'dive';
    return null;
  }
  function diveGeom(f, plan) {      // 內野滾地球的撲接：球路與身體前進方向差很多＝側撲（面向球來向、往手套側／反手側撲）
    const dx = plan.x - f.x, dz = plan.z - f.z, d = Math.hypot(dx, dz) || 1, mx = dx / d, mz = dz / d;
    let hx = -f.x, hz = -f.z; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;      // 朝本壘
    const side = !isOF(f) && f.pos !== 'P' && !plan.air && Math.abs(mx * hx + mz * hz) < .62 && d > .5;
    if (!side) return { kind: 'fwd', vx: mx, vz: mz };
    const th = Math.atan2(hx, hz), lx = Math.cos(th), lz = -Math.sin(th), sd = (mx * lx + mz * lz) >= 0 ? 1 : -1;
    return { kind: 'side', sd, face: th, vx: mx, vz: mz };
  }
  /* 球飛行中預先開始的動作（plan.t 之前就要做，手套才會剛好在球到的瞬間伸到位）。回傳是否已啟動。 */
  function pre(plan) {
    if (!F.on || !plan || !plan.f) return false;
    const f = plan.f, r = f.rig; if (!r || f.fmvPre === plan) return false;
    const k = kindOf(f, plan); if (!k) return false;
    let left = plan.t - (PL ? PL.t : 0);
    { const dd = dist2(f.x, f.z, plan.x, plan.z), reachD = (k === 'dive' || k === 'slide') ? 2.2 : .9, tr = Math.max(0, dd - reachD) / Math.max(f.sp || 0, f.v || 0, 4);      // v1.4.4b：野手比預定落點晚到（球已過 plan.t、人還在跑）時，動作要配合「人實際到位」的時間才起手，不然手還沒到球、動作就先做完（跳接落地時才接到）
      if (tr > left) left = Math.min(tr, left + .6); }
    const mk = (name, dur, peak, opt) => { if (left > peak * dur + .02) return false; f.fmvPre = plan; opt.pre = 1; opt.hold = false; const w = plan0(peak, dur, left); r.anim = { name, t: w.t, dur, opt, rate: w.rate, pk: peak * dur }; return true; };      // v1.4.4：剛好在「手套到定位」前 peak×dur 秒才開始（以前提早 0.25 秒），來不及就加速
    if (k === 'dive') { const g = diveGeom(f, plan); const ok = mk('dive', 1.3, PK.dive, { kind: g.kind, sd: g.sd, vx: g.vx, vz: g.vz, y: plan.y, skid: .5 + .1 * (f.v || 0) }); if (ok && g.kind === 'side') r.anim.opt.face = g.face; return ok; }
    if (k === 'slide') return mk('slidecatch', 1.35, PK.slidecatch, { sd: 1 });
    if (k === 'jump') return mk('jumpcatch', 1.0, PK.jumpcatch, { h: plan.y || 2.4 });
    if (k === 'wall') return mk('jumpcatch', 1.1, PK.wall, { wall: true, h: plan.y || 3 });
    if (k === 'run') return mk('runcatch', 1.2, PK.runcatch, {});
    return false;
  }
  /* 野手接到／撿到球的當下要播的動作（若 pre() 已經啟動同一個動作就不要蓋掉） */
  function fieldAnim(f, plan, ground) {
    const cur = f.rig.anim; if (F.on && cur && MY[cur.name] && cur.opt && cur.opt.pre) return cur;
    if (!F.on) return null;
    const k = kindOf(f, plan);
    const LEAD = .2;      // v1.4.4：沒有預先開始動作時（球太近才規劃），也從「伸臂定位前 0.2 秒」起手，不再直接跳到伸臂的那一格
    const lead = (pk, dur) => Math.max(0, pk * dur - LEAD);
    if (k === 'dive' || (plan.dive && ground)) { const g = diveGeom(f, plan); return { name: 'dive', t: lead(PK.dive, 1.3), dur: 1.3, opt: { kind: g.kind, sd: g.sd, vx: g.vx, vz: g.vz, y: plan.y, pre: 1, skid: .3 } }; }
    if (k === 'slide') return { name: 'slidecatch', t: lead(PK.slidecatch, 1.35), dur: 1.35, opt: { sd: 1, pre: 1 } };
    if (k === 'jump') return { name: 'jumpcatch', t: lead(PK.jumpcatch, 1.0), dur: 1.0, opt: { h: plan.y || 2.4, pre: 1 } };
    if (k === 'wall') return { name: 'jumpcatch', t: lead(PK.wall, 1.1), dur: 1.1, opt: { wall: true, h: plan.y || 3, pre: 1 } };
    if (k === 'run') return { name: 'runcatch', t: lead(PK.runcatch, 1.2), dur: 1.2, opt: { pre: 1 } };
    return null;
  }
  /* 接到球之後的「整備」時間與慣性（回傳要加到 f.hold 的最小值）＝動作怎麼做、結果就怎麼算 */
  function holdAfter(f, plan, ground, base) {
    const cur = f.rig.anim, nm = cur && cur.name; let h = base || 0; f.catchMom = 0;
    if (nm === 'dive') h = Math.max(h, ground ? .58 : .7);            // 撲接：趴地要先撐起來（v1.4.4：滾地球 .42→.58，讓落地滑行做完才單膝傳，不在滑行中途硬切）
    else if (nm === 'slidecatch') h = Math.max(h, .6);                 // 滑接：彈起站穩
    else if (nm === 'jumpcatch') { h = Math.max(h, cur.opt && cur.opt.wall ? .62 : .32); if (cur.opt && cur.opt.wall) f.wallStun = .5; }      // 貼牆跳接：撞牆停頓；一般跳接：落地站穩
    else if (nm === 'runcatch') { h = Math.max(h, .12 + c01((f.v || 0) / 8) * .3); f.catchMom = c01((f.v || 0) / 8); }      // 越肩接殺：全速奔跑中接球，慣性還帶著人往前，要煞住、轉身才能傳
    return h;
  }
  function missDive(f, fd) {      // 沒接到的飛撲：趴地起身要久一點（球已經過去了，人還在地上）
    const g = diveGeom(f, fd); if (fd.leap) return { name: 'jumpcatch', t: .3, dur: 1.1, opt: { wall: !isOF(f) ? false : true, h: fd.y || 3 } };
    if (kindOf(f, fd) === 'slide') return { name: 'slidecatch', t: 0, dur: 1.35, opt: { sd: 1, miss: 1 } };
    return { name: 'dive', t: .1, dur: 1.3, opt: { kind: g.kind, sd: g.sd, vx: g.vx, vz: g.vz, miss: 1, skid: .5 } };
  }
  /* 傳球動作：依野手當下狀態挑（倒地＝單膝傳、雙殺轉傳＝跳步、近距離餵球＝下手、外野遠傳＝墊步、一般＝原本的 throw） */
  function throwAnim(f, tx, tz, ctx) {
    ctx = ctx || {}; const cur = f.rig.anim, d = dist2(f.x, f.z, tx, tz);
    if (!F.on) return { name: 'throw', t: 0, dur: .35, opt: { hand: 1 } };
    if (cur && LYING[cur.name] && cur.t < cur.dur * .98) { return { name: 'kneethrow', t: 0, dur: .55, opt: { hand: 1 } }; }
    if (ctx.dp && !isOF(f)) return { name: 'dpthrow', t: 0, dur: .5, opt: { hand: 1 } };
    if (ctx.feed && d < 13 && !isOF(f)) return { name: 'dpflip', t: 0, dur: .42, opt: { hand: 1 } };
    if (isOF(f) && d > 38 * FIELD_K) return { name: 'longthrow', t: 0, dur: .55, opt: { hand: 1 } };
    return { name: 'throw', t: 0, dur: .35, opt: { hand: 1 } };
  }
  /* 傳球被接到時，接球者的動作 */
  function receiveAnim(f, th) {
    const nm = th && th.b, cur = f.rig.anim; if (!F.on) return { name: 'catch', t: 0, dur: .3, opt: {} };
    const onBag = (() => { try { const bs = baseSpot(nm === 0 ? 4 : nm); return dist2(f.x, f.z, bs.x, bs.z) <= TAG_BASE_R + .3; } catch (e) { return false; } })();
    if (nm === 1 && f.pos === '1B' && onBag && !th.ret && !th.relay) return { name: 'fbstretch', t: 0, dur: .5, opt: {} };
    if (nm >= 2 && nm <= 3 && !isOF(f) && onBag && !th.ret && !th.relay && PL && PL.outsMade < 2 && E.runners.some(r => r.state === 'run' && r.dir > 0 && r.to === nm && forcedNow(r))) { f.fmvPivot = G.rclk || 0; return { name: 'dpcatch', t: 0, dur: .3, opt: {} }; }
    return { name: 'catch', t: 0, dur: .3, opt: {} };
  }
  /* 觸殺／封殺動作：f 是野手，r 是跑者（可省略），kind＝'tag'|'force'|'pick' */
  function tagAnim2(f, r, kind) {
    if (!F.on || !f.rig) return { name: 'catch', t: 0, dur: .4, opt: {} };
    const cur = f.rig.anim; if (cur && (cur.name === 'fbstretch' || cur.name === 'dpcatch') && kind === 'force') return cur;      // 封殺：維持踩壘接球的動作
    let sd = 0; if (r) { try { const p = runnerXZ(r, { x: 0, z: 0 }), th = f.rig.root.rotation.y; sd = ((p.x - f.x) * Math.cos(th) - (p.z - f.z) * Math.sin(th)) >= 0 ? 1 : -1; } catch (e) { } }
    if (kind === 'force') return { name: 'catch', t: 0, dur: .4, opt: {} };
    return { name: 'tagsweep', t: 0, dur: .55, opt: { sd } };
  }
  function pickoffThrow(P, hd, i) {      // 投手牽制出手：左投一壘＝跨步快傳；其餘＝轉身牽制
    if (!F.on) return { name: 'throw', t: 0, dur: .26, opt: { hand: hd } };
    return (hd < 0 && i === 0) ? { name: 'pkstep', t: 0, dur: .36, opt: { hand: hd } } : { name: 'pkspin', t: 0, dur: .4, opt: { hand: hd } };
  }
  /* 有跑者正在滑進 b 壘（轉傳雙殺時，樞紐野手要閃避）*/
  function slideAt(b) { try { return E.runners.some(q => (q.sliding || (q.rig && q.rig.anim && (q.rig.anim.name === 'slide' || q.rig.anim.name === 'hdive'))) && (q.to === b || q.from === b)); } catch (e) { return false; } }
  /* 玩家防守鍵：立刻開始動作。mode＝dive|jump|slide；tl＝距離球到手套剩幾秒（動作的「接球瞬間」會對到 tl 秒後）；opt.x／z＝目標點、opt.miss＝撲空／亂撲 */
  function startAnim(f, mode, tl, opt) {
    opt = opt || {}; const tx = opt.x != null ? opt.x : f.x + Math.sin(f.rig.root.rotation.y), tz = opt.z != null ? opt.z : f.z + Math.cos(f.rig.root.rotation.y);
    const g = diveGeom(f, { x: tx, z: tz, air: !!opt.air }), P = { dive: ['dive', 1.3, PK.dive], jump: ['jumpcatch', 1.0, PK.jumpcatch], wall: ['jumpcatch', 1.1, PK.wall], slide: ['slidecatch', 1.35, PK.slidecatch] }[mode] || ['dive', 1.3, .3];
    const o = { pre: 1, hold: false, miss: opt.miss ? 1 : 0 };
    if (mode === 'dive') { o.kind = g.kind; o.sd = g.sd; o.vx = g.vx; o.vz = g.vz; o.face = g.face; o.y = opt.y; o.skid = .5 + .1 * (f.v || 0); if (!opt.miss && g.kind === 'side') o.face = g.face; }
    else if (mode === 'jump') { o.h = opt.y || 2.4; }
    else if (mode === 'wall') { o.h = opt.y || 3.4; o.wall = true; }      // v1.3.10：玩家美技鍵在牆邊＝貼牆跳接（搶救全壘打）
    else { o.sd = 1; }
    if (opt.miss && mode === 'dive' && !opt.air && g.kind === 'fwd') { o.vx = Math.sin(f.rig.root.rotation.y); o.vz = Math.cos(f.rig.root.rotation.y); }
    const pkv = mode === 'dive' ? PK.dive : mode === 'jump' ? PK.jumpcatch : mode === 'wall' ? PK.wall : PK.slidecatch, w = plan0(pkv, P[1], Math.max(0, tl));      // v1.4.4：手動美技鍵也一樣——時間不夠就加速播前段
    return { name: P[0], t: w.t, dur: P[1], opt: o, rate: w.rate, pk: pkv * P[1] };
  }
  F.sticky = f => { const a = f && f.rig && f.rig.anim; return !!(a && STICK[a.name] && !(a.opt && a.opt.miss)); };      // 球目前由這裡固定在手套口袋（06 held 不再另外擺球）
  F.slideAt = slideAt; F.startAnim = startAnim; F.ready = ready; F.capture = capture; F.gap = gap; F.PK = PK;
  F.pre = pre; F.fieldAnim = fieldAnim; F.holdAfter = holdAfter; F.missDive = missDive; F.throwAnim = throwAnim; F.receiveAnim = receiveAnim; F.tagAnim = tagAnim2; F.pickoffThrow = pickoffThrow; F.kindOf = kindOf; F.poses = POSE; F.runBase = runBase;
  return F;
})();
;

/* >>>>>>>>>> FILE: 13zn-hd-render.js >>>>>>>>>> */
/* ===== 13zn-hd-render.js ｜ v1.3.0 高畫質渲染：即時陰影（隨天氣／日夜變化）／草皮與紅土微細節／角色布料與亮面材質／貼圖最大各向異性 =====
   載入順序：在 13zm 之後、14 之前（會包裝 applyLighting／makeChibi，必須晚於 12、13r、13s、13t2）。依賴 00-hd-core.js 的 HD。
   ── 陰影怎麼做 ──
   · 主光 sun（DirectionalLight）開 castShadow，陰影貼圖 4096（手機 2048），涵蓋本壘到外野中段（約 85 公尺半徑）。
   · 場地上的陰影畫在一片「只畫陰影」的透明地板（ShadowMaterial）上，所以不會被草皮細節層蓋掉，而且「陰影濃淡／顏色」可以逐幀依天氣調整：
       晴天＝濃而偏藍的影子；多雲＝淡；陰雨＝幾乎沒有；夜間＝靠燈塔泛光，影子變淺、偏暖黑。濃淡＝主光佔全部光量的比例（sun / (sun + 半球光 + 泛光)）。
   · 球員身上也接收陰影（帽簷在臉上的影子、手臂在身體上的影子），所以真的是「光源決定」的陰影，不是貼圖。
   ── 想關掉 ──  網址加 ?hd=0（或在 console 執行 localStorage.hd='0' 後重新整理）會關閉本檔的所有效果，回到 v1.2.12 畫面。 */
'use strict';
const HDR = (() => {
  const R = { on: true, gid: 0, rigs: [], sweeps: 0, T: {}, catcher: null };
  try { if (/[?&]hd=0/.test(location.search) || localStorage.getItem('hd') === '0') R.on = false; } catch (e) { }
  if (!R.on || typeof renderer === 'undefined' || typeof HD === 'undefined') { R.on = false; return R; }
  const LOW = !!IS_TOUCH, V = new THREE.Vector3(), tmpC = new THREE.Color();
  HD.maxAn = Math.min(16, (renderer.capabilities.getMaxAnisotropy && renderer.capabilities.getMaxAnisotropy()) || 8);
  const maxTex = renderer.capabilities.maxTextureSize || 4096;

  /* ================= 1) 即時陰影：主光 ================= */
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const SM = Math.min(maxTex, LOW ? 2048 : 4096), CEN = new V3(0, 0, -32 * FIELD_K), SR = 86 * FIELD_K;
  sun.castShadow = true; sun.shadow.mapSize.set(SM, SM);
  { const c = sun.shadow.camera; c.left = -SR; c.right = SR; c.top = SR; c.bottom = -SR; c.near = 20; c.far = 360 * FIELD_K; c.updateProjectionMatrix(); }
  sun.shadow.bias = -.00045; sun.shadow.normalBias = .03;
  scene.add(sun.target); sun.target.position.copy(CEN);
  function hdLight() {      // 主光方向微調（影子側向落在畫面上，不會全被球員自己擋住），並把主光「目標」移到場地中心，讓陰影貼圖解析度集中在比賽區域
    V.copy(sun.position);      // 呼叫時 sun.position 一定是 applyLighting 剛重設的「純方向」值（本函式只在它之後呼叫），所以不會重複疊加
    V.set(V.x * 1.22, Math.max(V.y, 30), V.z * .82).normalize(); (R.dir || (R.dir = new THREE.Vector3())).copy(V);      // v1.3.3：另存「朝向太陽的單位方向」，13zq 每幀依視野貼合陰影範圍時使用（sun.position 會被它每幀移動）
    V.multiplyScalar(120 * FIELD_K);
    sun.target.position.copy(CEN); sun.target.updateMatrixWorld(); sun.position.copy(V).add(CEN);
  }
  { const _al = applyLighting; applyLighting = function () { const r = _al.apply(this, arguments); try { hdLight(); } catch (e) { } return r; }; }
  try { hdLight(); } catch (e) { }

  /* ================= 2) 只畫陰影的場地地板 ================= */
  const catcherMat = new THREE.ShadowMaterial({ opacity: .4, color: 0x0b1a2e, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(126 * FIELD_K, 96), catcherMat);
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = .058; catcher.receiveShadow = true; catcher.renderOrder = 4; catcher.frustumCulled = false; scene.add(catcher); R.catcher = catcher;

  /* ================= 3) 草皮／紅土：世界座標微細節（顏色顆粒＋微凹凸，近處才出現，遠處淡出避免摩爾紋） ================= */
  R.T.grass = HD.noiseTex('grass', 512); R.T.dirt = HD.noiseTex('dirt', 512); R.T.macro = HD.noiseTex('macro', 256);
  /* v2.0.0 場地著色重寫
     草皮：世界座標割草紋（兩組 45 度滾壓條紋，明暗隨視線方向翻轉——真實草皮的條紋就是草葉倒向造成的反光差），多層草葉細節、逆光透光、低角度絨毛感、踩踏磨損
     紅土：三層顆粒＋耙痕＋乾濕斑＋小碎石，降低橘色飽和；高光只在下雨時出現 */
  const GLSL_BASE = `
    float hdD = length(vHdW - cameraPosition); float hdF = 1.0 - smoothstep(18.0, 62.0, hdD); float hdFm = 1.0 - smoothstep(60.0, 190.0, hdD);
    vec2 hdP = vHdW.xz; float hdh1 = 0.5, hdh2 = 0.5, hdmc = 0.5, hdm2 = 0.5;
    if (uHdQ > 0.25) { hdh1 = texture2D(uHdT, hdP * uHdP.x).r; hdh2 = texture2D(uHdT, hdP * uHdP.y + vec2(0.37, 0.61)).r; }
    hdmc = texture2D(uHdM, hdP * 0.021).r; hdm2 = texture2D(uHdM, hdP * 0.0065 + 0.31).r;`;
  const GLSL_GRASS = GLSL_BASE + `
    { vec2 vd = normalize(cameraPosition.xz - hdP + 0.0001), d1 = vec2(0.70711, 0.70711), d2 = vec2(-0.70711, 0.70711); float W = 4.6, aw = clamp(hdD * 0.0016, 0.03, 0.4);
      float a1 = dot(hdP, d1) / W, a2 = dot(hdP, d2) / W; float s1 = smoothstep(-aw, aw, abs(fract(a1 * 0.5) - 0.5) * 2.0 - 0.5) * 2.0 - 1.0, s2 = smoothstep(-aw, aw, abs(fract(a2 * 0.5) - 0.5) * 2.0 - 0.5) * 2.0 - 1.0;
      float sheen = s1 * dot(vd, d1) * 0.15 + s2 * dot(vd, d2) * 0.15 + s1 * s2 * 0.085; 
      vec3 g = mix(vec3(0.205, 0.318, 0.130), vec3(0.285, 0.392, 0.165), hdmc * 0.55 + hdm2 * 0.45); g *= 1.0 + sheen;
      float far = (hdmc - 0.5) * 0.24 + (hdm2 - 0.5) * 0.16; float det = (hdh1 - 0.5) * 0.95 * hdF + (hdh2 - 0.5) * 0.85 * hdFm; g *= 1.0 + far + det;
      float tip = smoothstep(0.62, 0.92, hdh1) * hdF; g += vec3(0.085, 0.095, 0.020) * tip; g = mix(g, vec3(0.34, 0.33, 0.14), 0.16 * smoothstep(0.64, 0.86, hdh2 * 0.5 + hdmc * 0.5) );
      vec3 V = normalize(cameraPosition - vHdW); float gz = pow(1.0 - max(V.y, 0.0), 3.0); g = mix(g, g * 1.10 + vec3(0.018, 0.026, 0.008), gz * 0.8);
      float bk = pow(max(dot(-V, normalize(uHdS)), 0.0), 3.0); g *= 1.0 + bk * 0.40 * uHdK;
      float lo = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = g * (0.90 + 0.20 * smoothstep(0.18, 0.55, lo)) * 1.10; }`;
  const GLSL_DIRT = GLSL_BASE + `
    { float gl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); vec3 c = mix(vec3(gl), diffuseColor.rgb, 0.70) * vec3(0.90, 0.855, 0.835); float chalk = smoothstep(0.58, 0.80, gl) * step(abs(diffuseColor.r - diffuseColor.b), 0.20);
      float hv = (hdh1 - 0.5) * 0.62 * hdF + (hdh2 - 0.5) * 0.55 * hdFm + (hdmc - 0.5) * 0.30; float ang = atan(hdP.x, hdP.y + 15.0), rr = length(hdP + vec2(0.0, 15.0));
      float rake = sin(rr * 9.0 + (hdmc - 0.5) * 9.0 + (hdh2 - 0.5) * 2.0) * smoothstep(14.0, 20.0, rr) * (1.0 - smoothstep(22.0, 60.0, hdD)); hv += rake * 0.030;
      float peb = smoothstep(0.80, 0.90, hdh1) * hdF; c *= 1.0 + hv * (1.0 - chalk * 0.55); c += vec3(0.11, 0.095, 0.08) * peb * (1.0 - chalk); c = mix(c, c * vec3(0.84, 0.80, 0.79), smoothstep(0.52, 0.72, hdm2 * 0.6 + hdmc * 0.4) * 0.65 * (1.0 - chalk));
      c = mix(c, c * (0.86 + 0.22 * hdh2), chalk); diffuseColor.rgb = c; }`;
  const GLSL_NRM = `
    if (uHdQ > 0.75 && hdF > 0.01) { float e = 1.0 / 512.0; float hx = texture2D(uHdT, hdP * uHdP.x + vec2(e, 0.0)).r - hdh1; float hz = texture2D(uHdT, hdP * uHdP.x + vec2(0.0, e)).r - hdh1;
      vec3 wp = vec3(-hx, 0.0, -hz) * uHdP.w * hdF; normal = normalize(normal + (viewMatrix * vec4(wp, 0.0)).xyz); }`;
  const HDSUN = { value: new THREE.Vector3(0, 1, 0) }, HDSK = { value: 1 }; R.groundSun = HDSUN; R.groundK = HDSK;
  function hdGround(mesh, kind) {
    const m = mesh && mesh.material; if (!m || !m.isMeshPhongMaterial || m.userData.hdG) return; m.userData.hdG = kind;
    const grass = kind === 'grass', P = grass ? new THREE.Vector4(.62, .17, .44, 5.5) : new THREE.Vector4(.62, .16, .38, 8.0), id = ++R.gid;
    m.specular.setHex(0x000000); m.shininess = 4;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uHdT = { value: grass ? R.T.grass : R.T.dirt }; sh.uniforms.uHdM = { value: R.T.macro }; sh.uniforms.uHdP = { value: P }; sh.uniforms.uHdQ = HD.gfxD; sh.uniforms.uHdS = HDSUN; sh.uniforms.uHdK = HDSK;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHdW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHdW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHdW; uniform sampler2D uHdT; uniform sampler2D uHdM; uniform vec4 uHdP; uniform float uHdQ, uHdK; uniform vec3 uHdS;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + (grass ? GLSL_GRASS : GLSL_DIRT)).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (LOW ? '' : GLSL_NRM));
    };
    m.customProgramCacheKey = () => 'hdg2' + id; m.needsUpdate = true;
  }
  hdGround(grass, 'grass'); hdGround(skin, 'dirt'); hdGround(moundMesh, 'dirt'); hdGround(track, 'dirt');
  moundMesh.receiveShadow = true; try { rosinBag.receiveShadow = true; rosinBag.castShadow = true; baseMeshes.forEach(b => { b.receiveShadow = true; b.castShadow = true; }); } catch (e) { }

  /* ================= 3b) 體型：更像真實球員（寬肩、收腰、前後較薄；頭縮小並加脖子；球衣袖口／內搭長袖／高筒球襪） ================= */
  { const g = GEO.torso, ps = g.attributes.position; for (let i = 0; i < ps.count; i++) { const y = ps.getY(i), t = Math.max(0, Math.min(1, (y + .31) / .62)), f = 1 + .1 * Math.pow(t, 1.5); ps.setX(i, ps.getX(i) * f); ps.setZ(i, ps.getZ(i) * f * .95); } ps.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
  const NECK = new THREE.CylinderGeometry(.115, .14, .3, 20), SHO = new THREE.SphereGeometry(.125, 18, 14), SOCK = new THREE.CylinderGeometry(.118, .108, .27, 20), HEM = new THREE.CylinderGeometry(.135, .13, .07, 20), CUFF = new THREE.CylinderGeometry(.098, .098, .05, 18);
  function shape(r, o) {
    const vis = r.vis, suit = !!(o && o.pl && o.pl.suit); if (r._shaped) return; r._shaped = 1;
    const hm = r.head.children[0] && r.head.children[0].material, jm = r.torso.material;
    r.head.scale.multiplyScalar(1.1);      // 實況野球魂風：大圓頭、短身體（不加脖子，頭直接坐在肩上）
    r.head.position.y -= .06;
    for (const a of [r.armL, r.armR]) { const sh = new THREE.Mesh(SHO, jm); sh.position.set(0, -.01, 0); a.add(sh); }
    if (suit) return;
    const key = (o && o.pl && o.pl.name) || 'x', H = hashStr('under:' + key), under = [null, '#f6f6f6', '#17181d', (o && o.cap) || null, null][H % 5];
    for (const a of [r.armL, r.armR]) {
      const fa = a._fa; if (!fa) continue;
      if (under) { const fm = fa.children.find(c => c.geometry === FARM_GEO); if (fm) { fm.material = mat(under); const cf = new THREE.Mesh(CUFF, jm); cf.position.y = -.01; fa.add(cf); } }
    }
    const sockC = (H >> 3) % 3 === 0 ? '#f4f4f4' : ((o && o.cap) || '#f4f4f4');
    for (const l of [r.legL, r.legR]) {
      const ka = l._ka; if (!ka) continue; const sm = ka.children.find(c => c.geometry === SHIN_GEO); if (!sm) continue;
      const sk = new THREE.Mesh(SOCK, mat(sockC)); sk.position.set(0, -.14, 0); ka.add(sk); sk.scale.set(1.02, 1, 1.02);
      const hm2 = new THREE.Mesh(HEM, l.children[0].material); hm2.position.set(0, -.02, 0); ka.add(hm2);
    }
  }
  /* ================= 4) 角色：布料織紋凹凸、頭盔／鞋／手套亮面、膚色柔光、陰影（投射＋接收） ================= */
    const skinSet = new Set((typeof SKINS_F !== 'undefined' ? SKINS_F : []).map(s => String(s).toLowerCase()));
  /* 環境反射貼圖（程序化天空盒：天藍／地平線亮／草地綠）：頭盔、球棒、球鞋、手套會反射天空；強度隨天氣光量與日夜變化 */
  const envTex = (() => {
    const mk = (top, mid, bot) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, top); gr.addColorStop(.5, mid); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; };
    const side = mk('#6aa6e8', '#e6f1ff', '#4c7a3a'), up = mk('#4f93e6', '#4f93e6', '#8cc0f2'), dn = mk('#4c7a3a', '#4c7a3a', '#3a5a2c');
    const t = new THREE.CubeTexture([side, side, up, dn, side, side]); t.needsUpdate = true; return t;
  })();
  const REFL = [];
  function refl(m, k) { m.envMap = envTex; m.combine = THREE.AddOperation; m.reflectivity = k; m.userData.rk = k; REFL.push(m); m.needsUpdate = true; }
  refl(HD.batMat, .22);
  const VAR = new Map(), hexOf = m => '#' + m.color.getHexString();
  function variant(m, kind) {      // 同色材質共用：helm 塑膠亮面／shoe 皮革／glove 皮革
    const key = kind + hexOf(m) + (m.transparent ? 't' : ''); let v = VAR.get(key); if (v) return v;
    v = m.clone(); v.userData.hdV = kind; v.bumpMap = null;
    if (kind === 'helm') { v.specular.setHex(0x3e3e3e); v.shininess = 64; refl(v, .3); } else if (kind === 'shoe') { v.specular.setHex(0x3c3c3c); v.shininess = 42; refl(v, .14); } else if (kind === 'glove') { v.specular.setHex(0x2a241c); v.shininess = 26; refl(v, .06); }
    VAR.set(key, v); return v;
  }
  /* 布料質感（無貼圖的球衣／褲子／帽子／袖子）：不規則細纖維顆粒（距離一遠自動淡出，不會閃爍或出現格紋）＋大尺度皺褶明暗＋邊緣柔光（布料絨毛感），柔光強度跟著天氣光量 */
  const HDU = { amb: { value: 1 } };
  const CLOTH_V = `float hdH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float hdVn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hdH(i), hdH(i + vec2(1.0, 0.0)), f.x), mix(hdH(i + vec2(0.0, 1.0)), hdH(i + vec2(1.0, 1.0)), f.x), f.y); }`;
  function clothHook(sh) {
    sh.uniforms.uHdAmb = HDU.amb; sh.uniforms.uHdQ = HD.gfxD;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vHdU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHdU = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHdU; uniform float uHdAmb; uniform float uHdQ;\n' + CLOTH_V)
      .replace('#include <map_fragment>', `#include <map_fragment>
      if (uHdQ > 0.25) { vec2 q = vHdU * 150.0; float fa = 1.0 - smoothstep(0.5, 1.6, fwidth(q.x) + fwidth(q.y));
        float grain = hdVn(q) * 0.65 + hdVn(q * 2.7 + 3.1) * 0.35, fold = hdVn(vHdU * vec2(5.0, 8.0) + 1.3) * 0.65 + hdVn(vHdU * vec2(13.0, 21.0)) * 0.35;
        diffuseColor.rgb *= 1.0 + (grain - 0.5) * 0.16 * fa + (fold - 0.5) * 0.22; }`)
      .replace('#include <envmap_fragment>', `#include <envmap_fragment>
      { float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.4); outgoingLight += (diffuseColor.rgb * 0.30 + 0.035) * rim * 0.55 * uHdAmb; }`);
  }
  function matPass(m) {      // 一般材質（沒有貼圖的純色）：布料凹凸；膚色：柔和亮面
    if (!m || m.userData.hdM || m.userData.hdSkin || !m.isMeshPhongMaterial) return; m.userData.hdM = 1;
    if (m.map || m.transparent || m.vertexColors) return;
    if (skinSet.has(hexOf(m))) { m.specular.setHex(0x1c1814); m.shininess = 20; return; }
    m.specular.setHex(0x1a1a1a); m.shininess = 16;
    if (m._ghp) { const gh = m.onBeforeCompile; m.onBeforeCompile = function (sh, rd) { clothHook.call(this, sh, rd); gh.call(this, sh, rd); }; m.customProgramCacheKey = () => 'ghole1|hdcloth'; }      // v1.5.83：保留捕手／主審的透明化，不能被布料效果蓋掉
    else { m.onBeforeCompile = clothHook; m.customProgramCacheKey = () => 'hdcloth'; }
    m.needsUpdate = true;
  }
  const _ws = new THREE.Vector3();
  function tagMesh(o) {
    if (o.userData.hdS) return; o.userData.hdS = 1; if (!o.isMesh || !o.geometry) return;
    const g = o.geometry, mt = o.material; if (!mt || Array.isArray(mt)) return;
    if (g === shadowGeo || (mt.map && mt.map === shadowTex)) { mt.opacity = .5; return; }      // 腳下原本的「圓形假影」：只留當接觸陰影（淡），真正的影子交給光源
    if (mt.isMeshBasicMaterial || mt.isSpriteMaterial) return;
    if (g === GEO.head || g === GEO.hand || g === GEO.cheek || (typeof EAR_GEO !== 'undefined' && g === EAR_GEO)) {      // 皮膚：不要布料紋，改柔和亮面
      if (!mt.userData.hdSkin) { mt.userData.hdSkin = 1; mt.userData.hdM = 1; if (!mt.map) { mt.specular.setHex(0x1c1814); mt.shininess = 20; } }
    } else if (g === GEO.helm) o.material = variant(mt, 'helm'); else if (g === GEO.shoe) o.material = variant(mt, 'shoe'); else if (g === GEO.glove) o.material = variant(mt, 'glove'); else matPass(mt);
    if (!g.boundingSphere) g.computeBoundingSphere(); o.getWorldScale(_ws);
    if (g.boundingSphere.radius * Math.max(_ws.x, _ws.y, _ws.z) < .075) return;      // 太小的零件（眼睛、鈕扣…）不投影，省效能
    o.castShadow = true; o.receiveShadow = true;
  }
  function tagRig(r) {
    if (!r) return; if (r.root) r.root.traverse(tagMesh);
    if (r._dropBat) { r._dropBat.castShadow = true; r._dropBat.receiveShadow = true; }
  }
  { const _mk = makeChibi; makeChibi = function () { const r = _mk.apply(this, arguments); try { shape(r, arguments[0]); } catch (e) { console.error('HD shape', e); } try { r._hdT = performance.now(); R.rigs.push(r); tagRig(r); } catch (e) { } return r; }; }
  try { ballMesh.castShadow = true; } catch (e) { }

  /* ================= 5) 貼圖各向異性：全場景貼圖用最大值（斜視角的草皮／紅土／看板更銳利） ================= */
  const TKEYS = ['map', 'bumpMap', 'alphaMap', 'emissiveMap', 'specularMap', 'normalMap'];
  function sharpen() {
    scene.traverse(o => { const ms = o.material; if (!ms) return; for (const m of (Array.isArray(ms) ? ms : [ms])) for (const k of TKEYS) { const t = m[k]; if (t && t.isTexture && t.anisotropy < HD.maxAn) { t.anisotropy = HD.maxAn; } } });
  }
  sharpen();

  /* ================= 6) 逐幀：陰影濃淡與顏色隨天氣／日夜變化；定期把新出現的零件補上陰影旗標 ================= */
  let lastSweep = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    try {
      const nt = !!(typeof G !== 'undefined' && G.night), sI = sun.intensity, hI = hemi.intensity, fl = flood1.intensity + flood2.intensity + flood3.intensity;
      const frac = sI / Math.max(.05, sI + hI * .9 + fl * .7);      // 主光佔全部光量的比例：越高，影子越濃越清楚
      let op = Math.min(.46, frac * .72);
      if (typeof G !== 'undefined') { const rn = (G.rain || 0), hz = (G.haze || 0); op *= (1 - Math.min(1, rn * 1.6) * .85) * (1 - hz * .35); }
      const k = (catcherMat.opacity += (op - catcherMat.opacity) * .12);      // 緩變：雲遮日時影子慢慢淡去，不會閃
      if (nt) catcherMat.color.setRGB(.025, .03, .05); else catcherMat.color.setRGB(.045, .085, .15);
      catcher.visible = k > .012; HDU.amb.value = Math.max(.3, Math.min(1.3, (.3 + sI * .55 + hI * .45) * (nt ? .8 : 1)));
      const rf = Math.max(.12, Math.min(1.1, (sI + hI * .5) / 1.1)) * (nt ? .55 : 1); for (const m of REFL) m.reflectivity = m.userData.rk * rf;
      const wet = (typeof G !== 'undefined' && G.rain) ? Math.min(1, G.rain * 1.8) : 0;      // 下雨：草地／紅土變濕，出現天空的反光
      for (const gm of [grass.material, skin.material, moundMesh.material]) { const v = .02 + wet * .32; gm.specular.setRGB(v, v, v * 1.05); gm.shininess = 6 + wet * 60; }
      if (now - lastSweep > 800) {
        lastSweep = now; R.sweeps++;
        for (let i = R.rigs.length - 1; i >= 0; i--) { const r = R.rigs[i]; if (!r.root.parent && now - r._hdT > 8000) { R.rigs.splice(i, 1); continue; } tagRig(r); }
        if (R.sweeps < 12 || R.sweeps % 15 === 0) sharpen();
      }
    } catch (e) { if (!R._err) { R._err = 1; console.error('HDR tick', e); } }
  }
  if (!LOW && !(HD.caps && HD.caps.post)) { try { renderer.domElement.style.filter = 'contrast(1.05) saturate(1.1)'; } catch (e) { } }      // v1.3.3：後製管線可用時，調色（對比／飽和）改在 13zq 的 shader 內做，不再用 CSS 濾鏡      // 輕微提高對比與飽和：畫面更鮮明
  requestAnimationFrame(tick);
  R.hdLight = hdLight; R.tagRig = tagRig; R.sharpen = sharpen;
  return R;
})();

/* ================= 7) 熱流改版：一陣一陣冒出的暖色熱煙（柔軟光團緩緩上升、擴散、淡出），不再有條紋／紋路 =================
   覆蓋 13zm 的 heatShimmer／heatGlare（呼叫端 12-systems／13zi 的 wxfScorch 都是執行時才查全域名稱，所以覆蓋有效）。
   每團熱煙有自己的週期與相位，再乘上一條很慢的「陣風」包絡，所以會成群湧出、再安靜一會兒，不是連續的整片波紋。 */
if (HDR.on) {
  const PUFF = []; { let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 12; i++) PUFF.push({ x: .06 + r() * .88, y: .42 + r() * .2, per: 4.5 + r() * 4, ph: r() * 20, w: 90 + r() * 90, drift: (r() - .5) * 30 }); }
  heatShimmer = function (c, W, H, dpr, t, k) {
    if (!(k > .02)) return; k = Math.min(1, k);
    const burst = Math.pow(Math.max(0, Math.sin(t * .32) * .6 + Math.sin(t * .13 + 1.7) * .5 + .35), 1.4);      // 緩慢的陣風包絡：有時成群、有時安靜
    c.save();
    for (const p of PUFF) {
      const u = ((t + p.ph) / p.per) % 1, env = Math.sin(Math.PI * u), a = .06 * k * env * env * (.25 + .75 * Math.min(1, burst * 1.3));
      if (a < .004) continue;
      const cx = p.x * W + p.drift * u * dpr, cy = (p.y - .05 * u) * H - u * 46 * dpr, rw = p.w * dpr * (.7 + .8 * u), rh = rw * .42;
      c.save(); c.translate(cx, cy); c.scale(1, rh / rw);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rw); g.addColorStop(0, `rgba(255,236,205,${a.toFixed(3)})`); g.addColorStop(.5, `rgba(255,214,160,${(a * .45).toFixed(3)})`); g.addColorStop(1, 'rgba(255,205,150,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rw, 0, 6.2832); c.fill(); c.restore();
    }
    c.restore();
  };
  heatGlare = function () { };      // 地面條狀反光一併移除
}
;
