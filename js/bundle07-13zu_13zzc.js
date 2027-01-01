/* ===== bundle07-13zu_13zzc.js ｜ v1.6.93 整合檔：依序合併 9 個原檔（載入順序不變）；每段以「>>> FILE」標出原檔名，搜尋即可定位 =====
   13zu-human-life.js
   13zv-out-walk-coast.js
   13zw-pro-visual.js
   13zx-motion-detail.js
   13zy-play-detail.js
   13zz-expression-detail.js
   13zza-pitcher-set.js
   13zzb-steal-defense.js
   13zzc-mobile-clean.js
*/
/* >>>>>>>>>> FILE: 13zu-human-life.js >>>>>>>>>> */
/* ===== 13zu-human-life.js ｜ 真人感層（v1.3.7）：個性＋情緒＋日常行為 =====
   純外觀、不改任何模擬狀態（座標、時序、判定）。亂數只用自己的 LCG（不碰 Math.random）；快轉（window.__ff）、區網對戰、練習都略過（cosmeticOK）；鏡頭 >46 的球員略過。
   架構：沿用 13zs 的做法——動作姿勢登錄進 NT_ACT（由 13zs 的 rigStep 包裝在原姿勢之後疊上去），所以蹲姿 IK、落地修正照常運作；本檔只負責「何時、由誰、做什麼」。
   A. 個性 HU.pers(rig)：每位球員由名字雜湊出固定個性（開朗／緊張／火爆／愛聊天／嚼口香糖／虔誠／老手），同一個人每場表現一致，不同人差很多。
   B. 表情微變化：待機時偶爾出現嚼口香糖、打哈欠、緊張、害羞、微笑、吹口哨…（依個性＋局面壓力＋心情值），只動臉不動身體，打者也適用。
   C. 待機動作（新）：檢查手套、深呼吸、緊張原地輕跳、打哈欠、指天、脫帽致意、投手投球前的儀式；跑者整理手套／敲頭盔／輕跳；捕手摸面罩；主審撥計數器／轉脖子。
   D. 互動：相鄰野手互相轉頭聊天→點頭→一起笑；一壘手和壘上跑者閒聊（牽制中的真實場景）。
   E. 事件反應：三振後投手握拳／指天／致意、出局後投手比手勢謝謝接殺的野手、失誤後當事人道歉或懊惱＋投手安慰、美技後投手比讚＋隊友拍手、被轟後內野手難以置信、保送後投手調整呼吸、安打上壘後跑者慶祝、壞球判定後捕手搖頭。
   開關：`HU.on=false` 全關；或 HU.face／idle／chat／react 分項關。測試：`HU.dbg`。 */
'use strict';
const HU = { on: true, rs: 20261112, far: 46, face: true, idle: true, chat: true, react: true, n: {}, gAt: -1, dt: .016, chatT: 7, balls: 0, outs: 0, _e: 0 };
function huRnd() { HU.rs = (Math.imul(HU.rs, 1664525) + 1013904223) >>> 0; return HU.rs / 4294967296; }
function huHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function huMul(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function huNow() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
function huOK() { try { return typeof cosmeticOK === 'function' ? cosmeticOK() : true; } catch (e) { return false; } }
function huErr(e) { if (!HU._e) { HU._e = 1; console.error('[hu]', e); } }
function huPers(r) {      /* 個性：由名字決定，終身不變 */
  if (r._hup) return r._hup; const nm = (r.pl && r.pl.name) || ('x' + Math.floor(huRnd() * 1e6)), g = huMul(huHash(nm));
  return (r._hup = { cheer: g(), nerv: g(), hot: g(), chat: g(), gum: g() < .38, faith: g() < .3, vet: g() < .35, hand: g() < .5 ? 1 : -1 });
}
function huRisp() { try { return !!(G.on && (G.on[1] || G.on[2])); } catch (e) { return false; } }
function huLev() {      /* 局面壓力 0～1：後段、分差小、得點圈有人、兩出局 */
  let v = 0; try { const d = Math.abs(G.score[0] - G.score[1]); if (G.inning >= G.innings - 2) v += .35; if (d <= 2) v += .3; if (huRisp()) v += .35; if (G.outs === 2) v += .1; } catch (e) { } return Math.min(1, v);
}
function huRole(r) { try { return ntRole(r, ntS(r)); } catch (e) { return null; } }
function huElig(r) {      /* 野手／捕手現在可以做小動作嗎（跟 13zk 同一套規則） */
  try { if (typeof hlEligible === 'function') return hlEligible(r); } catch (e) { } return !r.anim && r.run < .05 && !(typeof PL !== 'undefined' && PL) && G.phase === 'pre';
}
function huRunnerOK(r, u) { return u && u.state === 'on' && r.run < .05 && !r.anim && !(typeof PL !== 'undefined' && PL) && G.phase === 'pre' && !u.stall; }
function huYaw(r, a) {      /* 目標相對身體正前方的水平角（弧度，±π） */
  const o = a.opt || {}; let tx, tz; if (o.tgt && o.tgt.root) { tx = o.tgt.root.position.x; tz = o.tgt.root.position.z; } else if (o.tx != null) { tx = o.tx; tz = o.tz; } else return 0;
  const p = r.root.position; let y = Math.atan2(tx - p.x, tz - p.z) - r.root.rotation.y; while (y > Math.PI) y -= 6.2832; while (y < -Math.PI) y += 6.2832; return y;
}
const huK = (a, u) => { const o = a.opt || {}; let k = ntEnv(u); if (o.ab != null) k *= Math.max(0, 1 - o.ab / .3); return k; };
const huC = (v, m) => Math.max(-m, Math.min(m, v));
/* ---- 新臉 ---- */
if (typeof FACE !== 'undefined' && FACE.table) {
  Object.assign(FACE.table, {
    chew: { mC: .12, mW: .9, mO: .1, talk: .1, gz: 'fwd', spd: 8 },
    yawn: { lu: 1, ll: .3, bY: .3, bA: -.2, mC: -.1, mW: .85, mO: 1, mT: .5, mG: .5, gz: 'down', spd: 5 },
    nervous: { bY: .35, bA: -.6, mC: -.25, mW: .85, mO: .15, sw: .45, bl: .3, lu: .1, gz: 'fwd', spd: 8, talk: .05 },
    sheepish: { bY: .2, bA: -.5, mC: .3, mS: .55, mW: 1, bl: .8, lu: .25, gz: 'down', spd: 9 },
    relief: { lu: .65, bY: .1, bA: -.4, mC: .1, mO: .5, mR: 1, mW: .7, gz: 'up', spd: 8 },
    disbelief: { ew: .55, bY: .7, bA: -.35, mC: -.2, mO: .4, mW: .95, mR: .4, pu: .3, gz: 'fwd', spd: 12 },
    bored: { lu: .5, ll: .15, bY: -.1, bA: -.3, mC: -.1, mW: .85, gz: 'fwd' },
    chat: { mC: .2, mW: 1, mO: .28, talk: .2, bY: .15, gz: 'fwd', spd: 12 },
    listen: { mC: .25, mW: 1, bY: .2, bK: .3, gz: 'fwd' },
    whistle: { mR: 1, mO: .35, mW: .5, mC: .05, bY: .1, gz: 'up' },
    excited: { ew: .4, bY: .6, bA: .1, mC: .8, mW: 1.3, mO: .7, mT: 1, mG: .3, bl: .6, spd: 14 },
    determined: { lu: .35, ll: .2, bY: -.45, bA: .7, mC: -.1, mW: 1.1, mO: .1, mT: .8, pu: -.2, spd: 10 },
    pray: { lu: 1, ll: .2, bY: .2, bA: -.3, mC: .1, mW: .9, gz: 'up' }
  });
}
/* ---- 新動作姿勢（右手＝裸手；左手＝手套手）---- */
const HU_ACT = {
  hu_chat: { dur: 2.4, face: 'chat', pose(r, a, u) { const k = huK(a, u), y = huYaw(r, a), w = a.t; return { hy: huC(y, 1.1) * k + Math.sin(w * 2.3) * .06 * k, hx: .03 * k + Math.sin(w * 3.1) * .05 * k, by: huC(y * .5, .6) * k, arx: -.7 * k + Math.sin(w * 4.2) * .35 * k, are: .9 * k + Math.sin(w * 5.1) * .3 * k, arz: -.35 * k, alx: -.2 * k + Math.sin(w * 3) * .1 * k, ale: .3 * k }; } },
  hu_nod: { dur: 2.4, face: 'listen', pose(r, a, u) { const k = huK(a, u), y = huYaw(r, a), w = a.t; return { hy: huC(y, 1.1) * k, by: huC(y * .45, .5) * k, hx: .1 * k + Math.max(0, Math.sin(w * 4.4)) * .2 * k, alx: .05 * k, arx: .05 * k, ale: .2 * k, are: .2 * k }; } },
  hu_laugh: { dur: 1.5, face: 'laugh', pose(r, a, u) { const k = huK(a, u), y = huYaw(r, a), w = a.t; return { hx: -.25 * k + Math.sin(w * 14) * .05 * k, hy: huC(y * .5, .6) * k, bx: .08 * k + Math.sin(w * 14) * .05 * k, ale: 1.2 * k, are: 1.2 * k, alx: -.6 * k, arx: -.6 * k, y: Math.abs(Math.sin(w * 7)) * .015 * k }; } },
  hu_point: { dur: 1.5, face: 'smile', pose(r, a, u) { const k = huK(a, u), y = huYaw(r, a); return { hy: huC(y * .8, 1) * k, by: huC(y * .55, .7) * k, arx: -1.5 * k, arz: -.1 * k, are: .08 * k, alx: .05 * k, bx: -.02 * k }; } },
  hu_thumbs: { dur: 1.5, face: 'grin', pose(r, a, u) { const k = huK(a, u), y = huYaw(r, a), w = a.t; return { hy: huC(y * .7, 1) * k, by: huC(y * .5, .6) * k, arx: -1.25 * k, are: .75 * k, arz: -.15 * k, hx: -.05 * k, y: Math.abs(Math.sin(w * 6)) * .012 * k }; } },
  hu_glovecheck: { dur: 2.0, face: 'focus', pose(r, a, u) { const k = huK(a, u), w = a.t; return { ale: 1.35 * k, alx: -1.15 * k, alz: -.15 * k, arx: -.9 * k + Math.sin(w * 7) * .12 * k, are: 1.1 * k, arz: .1 * k, hx: .38 * k, bx: .07 * k }; } },
  hu_breath: { dur: 2.6, face: 'relief', pose(r, a, u) {
    const ab = a.opt && a.opt.ab != null ? Math.max(0, 1 - a.opt.ab / .3) : 1, c01 = v => Math.max(0, Math.min(1, v)), inh = sstep(c01(u / .42)), exh = sstep(c01((u - .42) / .4)), fade = 1 - sstep(c01((u - .86) / .14)), w1 = inh * (1 - exh) * ab, w2 = exh * fade * ab;
    return { hx: -.38 * w1 + .3 * w2, bx: .14 * w2, alz: .22 * w1, arz: -.22 * w1, ale: .1 * w2, are: .1 * w2, y: .03 * w1 - .03 * w2 };
  } },
  hu_bounce: { dur: 1.9, face: 'nervous', pose(r, a, u) { const k = huK(a, u), w = a.t, b = Math.abs(Math.sin(w * 9)); return { y: b * .05 * k, lke: .25 * b * k, rke: .25 * b * k, alx: -.35 * k, arx: -.35 * k, ale: .6 * k, are: .6 * k, alz: .15 * k, arz: -.15 * k, bz: Math.sin(w * 4.5) * .03 * k }; } },
  hu_yawn: { dur: 2.2, face: 'yawn', pose(r, a, u) { const k = huK(a, u); return { hx: -.45 * k, arx: -1.6 * k, are: 2.1 * k, arz: -.15 * k, bx: -.1 * k, alx: -.3 * k, ale: .2 * k, y: .02 * k }; } },
  hu_sky: { dur: 1.7, face: 'pray', pose(r, a, u) { const k = huK(a, u); return { arx: -2.95 * k, arz: -.15 * k, hx: -.55 * k, y: .03 * k, alx: .05 * k }; } },
  hu_tipcap: { dur: 1.5, face: 'smile', pose(r, a, u) { const k = huK(a, u); return { arx: -2.35 * k, are: 2.0 * k, arz: -.45 * k, hx: .28 * k, bx: .1 * k, hz: .1 * k }; } },
  hu_sorry: { dur: 1.8, face: 'sheepish', pose(r, a, u) { const k = huK(a, u), y = huYaw(r, a), w = a.t; return { arx: -1.8 * k, are: 1.4 * k, arz: -.3 * k + Math.sin(w * 6) * .08 * k, hx: .3 * k, hy: huC(y * .6, .8) * k, bx: .16 * k }; } },
  hu_disbelief: { dur: 1.9, face: 'disbelief', pose(r, a, u) { const k = huK(a, u), w = a.t; return { alz: .85 * k, arz: -.85 * k, ale: .7 * k, are: .7 * k, alx: -.4 * k, arx: -.4 * k, hy: Math.sin(w * 6) * .3 * k, hx: -.1 * k, bx: -.05 * k }; } },
  hu_rglove: { dur: 1.8, face: 'focus', pose(r, a, u) { const k = huK(a, u), tug = Math.max(0, Math.sin(a.t * 7)) * k; return { ale: 1.5 * k, are: 1.5 * k, alx: -.9 * k - .08 * tug, arx: -.9 * k - .08 * tug, alz: .2 * k, arz: -.2 * k, hx: .3 * k, bx: .06 * k }; } },
  hu_helmet: { dur: 1.6, face: 'focus', pose(r, a, u) { const k = huK(a, u), tap = Math.abs(Math.sin(a.t * 7)) * .12 * k; return { arx: -2.4 * k - tap, are: 2.1 * k, arz: -.5 * k, hx: .15 * k }; } },
  hu_clicker: { dur: 1.7, face: 'focus', pose(r, a, u) { const k = huK(a, u); return { arx: -.95 * k, are: 1.5 * k + Math.max(0, Math.sin(a.t * 9)) * .12 * k, hx: .35 * k, bx: .05 * k }; } },
  hu_cmask: { dur: 1.5, face: 'focus', pose(r, a, u) { const k = huK(a, u); return { bx: .35, alx: -1.1, llx: -.9, lrx: -.9, y: -.45, sq: 1, arx: -.4 - 1.7 * k, are: 1.9 * k, arz: -.3 * k, hx: .1 * k }; } },
  hu_cshake: { dur: 1.3, face: 'worry', pose(r, a, u) { const k = huK(a, u); return { bx: .35, alx: -1.1 - .15 * k, arx: -.4, llx: -.9, lrx: -.9, y: -.45, sq: 1, hy: Math.sin(a.t * 7) * .3 * k, hx: .1 * k }; } }
};
for (const k in HU_ACT) { NT_ACT[k] = HU_ACT[k]; if (typeof FX_ANIM !== 'undefined') FX_ANIM[k] = HU_ACT[k].face; }
/* ---- 開始一個動作（也可以用遊戲原有的動作名，例如 fistpump／hips） ---- */
function huStart(r, name, opt) {
  if (!r || !r.root) return false; const d = NT_ACT[name]; const o = Object.assign({ hlv: 1, hu: 1, hand: huPers(r).hand }, opt || {}), dur = o.dur || (d && d.dur) || 1.2, ro = huRole(r);
  r.run = 0; r.anim = { name, t: 0, dur, opt: o }; r.t = 0; if (ro && ro.k === 'F' && ro.pos === 'C') r._cRun = true;
  const face = o.face === false ? null : (o.face || (d && d.face)); if (face && typeof FACE !== 'undefined' && FACE.emote) FACE.emote(r, face, dur + .2);
  HU.n[name] = (HU.n[name] || 0) + 1; return true;
}
function huEnd(r) { r.anim = null; }
function huGuard(r, dt) {      /* 進行中的動作：球打進場內／要起跑立刻放掉；不是投球前的階段就在 0.3 秒內淡出（事件反應 any＝不管階段） */
  const a = r.anim, o = a.opt;
  if (G.over || G.mode !== 'play' || r.run > .05 || (!o.keep && typeof PL !== 'undefined' && PL)) { huEnd(r); return; }
  if (!o.any) { const ph = G.phase; if (ph !== 'pre' && ph !== 'windup') { o.ab = (o.ab || 0) + dt; if (o.ab > .3) huEnd(r); } }
}
/* ---- 稍後做（條件還沒好就每 0.5 秒再試，最多等 wait 秒；fn 回傳 'retry' 表示現在不行） ---- */
function huWhen(fn, delay, wait) { let t = 0; const step = () => { try { if (!huOK()) return; if (fn() === 'retry' && t < (wait || 5)) { t += .5; after(.5, step); } } catch (e) { huErr(e); } }; after(delay, step); }
/* ---- 個性化的選動作 ---- */
function huWPick(list) { let s = 0; for (const x of list) s += x[1]; if (s <= 0) return null; let q = huRnd() * s; for (const x of list) { q -= x[1]; if (q <= 0) return x[0]; } return list[list.length - 1][0]; }
function huPickField(r, p, lev) {
  return huWPick([['hu_glovecheck', 1], ['hu_breath', .2 + 1.4 * p.nerv * lev], ['hu_bounce', .1 + 1.2 * p.nerv * lev], ['hu_yawn', lev < .35 ? .8 * (1 - p.nerv) : 0], ['hu_sky', p.faith && lev > .4 ? .6 : 0]]);
}
function huPickRunner(r, p, lev) { return huWPick([['hu_helmet', 1], ['hu_rglove', 1], ['hu_bounce', .2 + 1.2 * p.nerv * lev], ['hu_sky', p.faith ? .35 : 0]]); }
/* ---- 每個人每幀：表情微變化＋待機動作 ---- */
function huFaceMicro(r, h, p, ro, dt) {
  const f = r.fx; if (!f || !f.near || f.em || r.anim || r.run > .05) return; h.fe -= dt; if (h.fe > 0) return;
  h.fe = 7 + huRnd() * 14; if (!huOK() || (typeof PL !== 'undefined' && PL) || (G.phase !== 'pre' && G.phase !== 'change')) return;
  const lev = huLev(), pl = r.pl, m = pl && pl.mood != null ? pl.mood : 55, bat = ro.k === 'B', pit = ro.k === 'F' && ro.pos === 'P', free = !bat && !pit && !(ro.k === 'F' && ro.pos === 'C');
  const x = huWPick([['chew', p.gum ? 1.6 : 0], ['nervous', p.nerv * lev * 1.2], ['smile', free ? p.cheer * (m > 50 ? 1 : .3) : 0], ['smirk', free ? p.cheer * .4 * (m > 60 ? 1 : 0) : 0], ['sheepish', free && m < 45 ? p.cheer * .5 : 0], ['sigh', m < 40 ? .8 : 0], ['yawn', free && lev < .3 ? .5 * (1 - p.nerv) : 0], ['bored', free && lev < .3 ? .3 : 0], ['determined', lev > .5 ? .6 : 0], ['whistle', free ? p.cheer * .2 : 0]]);
  if (!x) return; const dur = x === 'chew' ? 5 + huRnd() * 5 : 1.2 + huRnd() * 1.1; FACE.emote(r, x, dur); HU.n['f_' + x] = (HU.n['f_' + x] || 0) + 1;
}
function huTick(r, dt) {
  const ro = huRole(r); if (!ro) return; const h = r._hu || (r._hu = { nx: 8 + huRnd() * 20, fe: 2 + huRnd() * 8 }), p = huPers(r);
  if (HU.face && typeof FACE !== 'undefined' && FACE.on) huFaceMicro(r, h, p, ro, dt);
  if (!HU.idle || ro.k === 'B') return; h.nx -= dt; if (h.nx > 0) return;
  if (!huOK()) { h.nx = 2 + huRnd() * 4; return; }
  const lev = huLev(); let name = null, o = null;
  if (ro.k === 'F' && ro.pos === 'P') { h.nx = 30; return; }      /* 投手的儀式在 prepAction 掛接 */
  if (ro.k === 'F' && ro.pos === 'C') { if (!huElig(r)) { h.nx = 1 + huRnd() * 3; return; } name = (typeof erCatcherPick === 'function' ? erCatcherPick() : 'hu_cmask'); }      // v1.6.59：捕手小動作多幾種（13zzs）
  else if (ro.k === 'F') { if (!huElig(r)) { h.nx = 1 + huRnd() * 3; return; } name = huPickField(r, p, lev); }
  else if (ro.k === 'R') { if (!huRunnerOK(r, ro.u)) { h.nx = 1 + huRnd() * 3; return; } name = huPickRunner(r, p, lev); }
  else if (ro.k === 'U') { if (r.anim || G.phase !== 'pre' || (typeof PL !== 'undefined' && PL)) { h.nx = 2 + huRnd() * 3; return; } name = huRnd() < .6 ? 'hu_clicker' : 'nat_roll'; }
  if (name) huStart(r, name, o);
  if (ro.k === 'F' && ro.pos === 'C') { h.nx = 8 + huRnd() * 12; return; }      // v1.6.59：捕手小動作較頻繁
  h.nx = (14 + huRnd() * 26) * (1.35 - .6 * p.cheer * .5 - .3 * p.nerv);
}
/* ---- 兩人聊天（相鄰內野手、一壘手＋壘上跑者） ---- */
function huChat() {
  if (!HU.chat || !huOK() || G.phase !== 'pre' || (typeof PL !== 'undefined' && PL) || (typeof E !== 'undefined' && E.coach)) return false;
  const pairs = [], F = E.F || {}, cand = (a, b, w) => { const x = F[a], y = F[b]; if (x && y && x.rig && y.rig && huElig(x.rig) && huElig(y.rig)) pairs.push([x.rig, y.rig, w * (.4 + huPers(x.rig).chat + huPers(y.rig).chat)]); };
  const on1 = G.on && G.on[0], f1 = F['1B'];
  if (on1 && on1.rig && f1 && f1.rig && huRunnerOK(on1.rig, on1) && huElig(f1.rig) && Math.hypot(f1.rig.root.position.x - on1.rig.root.position.x, f1.rig.root.position.z - on1.rig.root.position.z) < 5) pairs.push([f1.rig, on1.rig, 2.2 * (.4 + huPers(f1.rig).chat + huPers(on1.rig).chat)]);
  cand('2B', 'SS', 1); cand('SS', '3B', 1); cand('1B', '2B', .7);
  const pr = huWPick(pairs.map(x => [x, x[2]])); if (!pr) return false;
  const A = pr[0], B = pr[1], dur = 2.2 + huRnd() * 1.2, laugh = huRnd() < .5;
  huStart(A, 'hu_chat', { tgt: B, dur });
  after(.4, () => { if (huOK() && !B.anim && !(typeof PL !== 'undefined' && PL)) huStart(B, 'hu_nod', { tgt: A, dur: dur - .3 }); });
  after(dur + .1, () => {
    if (!huOK() || G.phase !== 'pre' || (typeof PL !== 'undefined' && PL)) return;
    if (laugh) { if (!A.anim) huStart(A, 'hu_laugh', { tgt: B }); if (!B.anim) huStart(B, 'hu_laugh', { tgt: A, dur: 1.2 }); }
    else if (!B.anim) { huStart(B, 'hu_chat', { tgt: A, dur: 1.3 }); }
  });
  HU.n.chat = (HU.n.chat || 0) + 1; return true;
}
/* ---- 每幀全域：壞球、聊天排程 ---- */
function huGlobal(dt) {
  const n = huNow(); if (Math.abs(n - HU.gAt) < 3) return; HU.gAt = n; HU.dt = Math.min(dt, .1);
  if (typeof G === 'undefined' || G.mode !== 'play') return;
  if (G.balls > HU.balls) huOnBall(); HU.balls = G.balls;
  if (G.phase === 'pre' && HU.chat) { HU.chatT -= HU.dt; if (HU.chatT <= 0) { HU.chatT = 9 + huRnd() * 16; try { huChat(); } catch (e) { huErr(e); } } }
}
function huOnBall() {      /* 壞球判定：火爆的捕手偶爾搖頭 */
  if (!HU.react || !huOK()) return; const C = E.F && E.F.C; if (!C || !C.rig) return; const p = huPers(C.rig); if (huRnd() >= .08 + .3 * p.hot) return;
  huWhen(() => { if (!E.F || E.F.C !== C) return; if (!huElig(C.rig)) return 'retry'; huStart(C.rig, 'hu_cshake'); }, .5, 3);
}
/* ---- 事件反應 ---- */
function huAfter(r, name, opt, delay, wait) { huWhen(() => { if (!r || !r.root) return; if (typeof PL !== 'undefined' && PL) return 'retry'; if (r.anim && !(r.anim.name === 'crouch' && r.anim.opt && r.anim.opt.hold)) return 'retry'; if (r.run > .05) return 'retry'; huStart(r, name, Object.assign({ any: true }, opt || {})); }, delay, wait || 4); }
function huPitcherK(P) {
  if (!P || !P.rig || E.F.P !== P || G.outs >= 3) return; const p = huPers(P.rig), pp = curPitcher(), m = moodOf(pp), x = huRnd();
  if (x < .24 + .3 * p.cheer * (m > 45 ? 1 : .4)) huAfter(P.rig, 'fistpump', { dur: 1.0, face: p.cheer > .5 ? 'joyshout' : 'angry' }, .9);
  else if (p.faith && x < .5) huAfter(P.rig, 'hu_sky', {}, .9);
  else if (p.vet && x < .62) huAfter(P.rig, 'hu_tipcap', {}, .9);
}
function huReact(kind, b) {
  if (!HU.on || !HU.react || !huOK() || !kind || !E.F) return;
  const P = E.F.P, third = G.outs >= 3, hr = kind === 'HR' || kind === 'H4', hit = kind[0] === 'H' && kind !== 'HBP' && !hr, bb = kind === 'BB' || kind === 'IBB';
  if (kind === 'K') huPitcherK(P);
  else if ((kind === 'out' || kind === 'FC' || kind === 'foulout') && !third && P && P.rig && typeof PL !== 'undefined' && PL && PL.holder && PL.holder.pos !== 'P' && huRnd() < .3 + .3 * huPers(P.rig).cheer) {
    const tgt = PL.holder.rig; huAfter(P.rig, 'hu_thumbs', { tgt }, 1.2);      /* 比手勢謝謝剛剛處理球的野手 */
  } else if (bb && P && P.rig) { const p = huPers(P.rig); if (huRnd() < .15 + .3 * (p.nerv + p.hot) / 2) huAfter(P.rig, huRnd() < .55 ? 'hu_breath' : 'hips', { face: huRnd() < .5 ? 'frustrated' : 'sigh' }, 1.0); }
  else if (hr) { for (const pos of ['1B', '2B', 'SS', '3B']) { const f = E.F[pos]; if (f && f.rig && huRnd() < .42) huAfter(f.rig, 'hu_disbelief', {}, 2.0 + huRnd() * .8, 5); } }
  else if (hit && b) {      /* 安打上壘：跑者慶祝（個性決定怎麼慶祝） */
    huWhen(() => {
      const u = G.on && G.on.find(x => x && x.pl === b); if (!u || !u.rig) return; if (!huRunnerOK(u.rig, u)) return 'retry'; const p = huPers(u.rig), x = huRnd();
      if (p.cheer > .5 && x < .55) huStart(u.rig, 'fistpump', { dur: 1.0, face: 'joyshout' });
      else if (p.faith && x < .75) huStart(u.rig, 'hu_sky');
      else if (x < .85) huStart(u.rig, 'hu_helmet');
      else huStart(u.rig, 'hu_rglove');
    }, .9 + huRnd() * .6, 4);
  }
}
function huOnError(f) {      /* 失誤：當事人道歉或懊惱，投手隨後比手勢安慰 */
  if (!HU.on || !HU.react || !huOK() || !f || !f.rig) return; const P = E.F.P, p = huPers(f.rig);
  if (p.hot > .6) huAfter(f.rig, huRnd() < .5 ? 'glovepound' : 'headdown', { face: 'frustrated' }, 1.4, 5);
  else huAfter(f.rig, 'hu_sorry', P && f !== P ? { tgt: P.rig } : {}, 1.4, 5);
  if (P && P.rig && f !== P && huRnd() < .5) huAfter(P.rig, 'hu_thumbs', { tgt: f.rig, face: 'smile' }, 3.2, 5);
}
function huOnGreat(f) {      /* 美技：當事人慶祝、投手比讚、鄰近隊友拍手 */
  if (!HU.on || !HU.react || !huOK() || !f || !f.rig) return; const P = E.F.P, p = huPers(f.rig);
  if (p.cheer > .5) huAfter(f.rig, 'fistpump', { dur: 1.0, face: 'joyshout' }, 1.7, 6); else if (p.vet) huAfter(f.rig, 'hu_tipcap', {}, 1.7, 6);
  if (P && P.rig && f !== P && huRnd() < .6) huAfter(P.rig, 'hu_point', { tgt: f.rig, face: 'grin' }, 2.3, 6);
  const near = []; for (const pos in E.F) { const q = E.F[pos]; if (q && q !== f && q !== P && q.rig && pos !== 'C') near.push([Math.hypot(q.x - f.x, q.z - f.z), q]); } near.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < Math.min(2, near.length); i++) if (huRnd() < .6) huAfter(near[i][1].rig, 'nat_clap', {}, 2.1 + huRnd() * .8, 6);
}
/* ---- 掛接 ---- */
{
  const _rs = rigStep;
  rigStep = function (r, dt) {
    if (HU.on && r && r.anim && r.anim.opt && r.anim.opt.hu) { try { huGuard(r, dt); } catch (e) { huErr(e); } }
    _rs(r, dt);
    if (!HU.on || window.__ff || !r || !r.legL || !r.torso || !r.root || r.root.visible === false) return;
    try {
      if (typeof G === 'undefined' || G.mode !== 'play' || G.over) return;
      if (typeof CAMC !== 'undefined' && CAMC.pos && CAMC.pos.distanceTo(r.root.position) > HU.far) return;
      huGlobal(dt); huTick(r, dt);
    } catch (e) { huErr(e); }
  };
  if (typeof abMood === 'function') { const _am = abMood; abMood = function (kind, b) { const rv = _am.apply(this, arguments); try { huReact(kind, b); } catch (e) { huErr(e); } return rv; }; }
  if (typeof flowOnError === 'function') { const _fe = flowOnError; flowOnError = function (f, how) { const rv = _fe.apply(this, arguments); try { if (how !== 'wp') huOnError(f); } catch (e) { huErr(e); } return rv; }; }
  if (typeof greatPlay === 'function') { const _gp = greatPlay; greatPlay = function (f, plan) { const rv = _gp.apply(this, arguments); try { huOnGreat(f); } catch (e) { huErr(e); } return rv; }; }
  if (typeof prepAction === 'function') {      /* 投手投球前的個性化小儀式：機率低、回報等待 ≤0.6 秒，不拉長投球間隔 */
    const _pa = prepAction;
    prepAction = function () {
      try {
        const P = typeof E !== 'undefined' && E.F && E.F.P;
        if (HU.on && HU.idle && huOK() && P && P.rig && !(typeof PL !== 'undefined' && PL) && G.phase === 'pre' && (!P.rig.anim || P.rig.anim.name === 'stretch')) {
          const p = huPers(P.rig), lev = huLev(), pp = curPitcher(), m = moodOf(pp);
          if (huRnd() < .06 + .1 * lev + (m < 45 ? .05 : 0)) {
            const name = huWPick([['hu_breath', 1 + 2 * p.nerv], ['hu_glovecheck', 1], ['hu_sky', p.faith && lev > .4 ? 1.2 : 0]]);
            if (name) { huStart(P.rig, name, { hand: pp.hand === 'R' ? 1 : -1 }); return Math.min(NT_ACT[name].dur, .6); }
          }
        }
      } catch (e) { huErr(e); }
      return _pa.apply(this, arguments);
    };
  }
}
HU.dbg = { start: huStart, act: HU_ACT, pers: huPers, chat: huChat, react: huReact, onError: huOnError, onGreat: huOnGreat, pitcherK: huPitcherK, elig: huElig };
;

/* >>>>>>>>>> FILE: 13zv-out-walk-coast.js >>>>>>>>>> */
/* ===== 13zv-out-walk-coast.js ｜ v1.5.4：出局後走下場＋轉場前不凍結 =====
   純外觀，不改任何模擬狀態（出局判定、跑者、球的結果都不動）。亂數只用 Math.random 選「失落／默默」兩種心情與速度，不影響模擬。
   A. 出局的球員不再瞬間消失：
      ・跑者／打者被判出局（putOut）→ 立刻原地轉身，往最近的休息區方向「垂頭喪氣」走開（失落：頭低低、手垂著、偶爾搖頭；
        默默：頭微低、安靜走），走到界外後才消失；三出局攻守交換時也繼續走（endHalf 不再把他們一起藏起來），下一個半局開始才清掉。
      ・三振／界外飛球接殺的打者（原本換下一棒時直接被丟掉）→ 換打者時把他接手：放下球棒（輕輕丟下）後走開。
      ・實作方式：包住 putOut／cleanupRunners／disposeRig／setupBatter／finishAB／endHalf／rebuildField／updateRunners／rigStep，
        不改原函式；快轉（window.__ff）時完全略過，維持原本行為。
   B. 黑幕轉場前不再「時間停止」（給 06 的 skipDeadBall／updatePlay、11 的 flowOnPlayEnd 呼叫）：
      ・死球逾時轉場（skipDeadBall）：球若在手上，跟著持球野手一起走；球若在空中，繼續飛完傳球（落在接球者手上）。
      ・界外球撿太久轉場（slowFetch）：球繼續沿原本的滾動軌跡滾動，追球的野手繼續追、追到就撿起來，一直到黑幕全黑（snapToReady）才收掉。
   開關：`WK.on=false` 關 A；`COAST.on=false` 關 B。載入位置：13zu 之後、14 之前。 */
'use strict';
const WK = { on: true, list: [], sideX: 15, sideZ: 7 };      // sideX／sideZ：休息區方向的目標點（左右各一，x 取正負）。v1.6.59：26→15（走完全程的時間縮短；下一棒要等這些人完整走到旁邊才會登場，見 13zzs）
const COAST = { on: true, co: null };
const _vsNow = () => { try { return typeof vsOn === 'function' && vsOn(); } catch (e) { return false; } };      // 區網對戰：兩台要逐步一致，這個純外觀層直接略過（維持原本行為）
const _wkOK = () => WK.on && !window.__ff && !_vsNow() && G && G.mode === 'play';

/* ---------------- A. 出局球員走下場 ---------------- */
function wkTarget(x, z) {      // 最近的一側休息區；站在正中間（二壘附近、本壘）就依攻擊方決定（上半＝客隊走三壘側）
  const sx = Math.abs(x) > 4 ? Math.sign(x) : (G.half === 0 ? -1 : 1);
  return { x: sx * WK.sideX, z: WK.sideZ };
}
function wkAdd(rig, opt) {
  if (!rig || !rig.root || rig._wk || !_wkOK()) return null;
  const px = rig.root.position.x, pz = rig.root.position.z, tg = wkTarget(px, pz), low = Math.random() < .55;      // 55% 失落、45% 默默走開
  const w = { rig, tx: tg.x, tz: tg.z, t: 0, low, pause: low ? .6 : .3, sp: low ? 2.7 + Math.random() * .3 : 3.4 + Math.random() * .4, life: 18, bat: !!(opt && opt.bat) };
  rig._wk = w; rig._wkd = { k: 0, low, t0: 0 }; rig.anim = null; rig.run = 0; rig.ready = false; rig.sliding = false;
  rig.root.visible = true; rig.root.rotation.x = 0; rig.root.rotation.z = 0;
  if (rig.bat && rig.bat.visible) { try { if (typeof KFX !== 'undefined' && KFX.toss) KFX.toss(rig, 'drop'); } catch (e) { } rig.bat.visible = false; }      // 球棒輕輕放下（沒有特效就直接收起來）
  if (rig.root.parent !== scene) scene.add(rig.root);
  WK.list.push(w); return w;
}
function wkRemove(w) { try { scene.remove(w.rig.root); } catch (e) { } w.rig._wk = null; w.rig._wkd = null; const i = WK.list.indexOf(w); if (i >= 0) WK.list.splice(i, 1); }
function wkClear() { for (const w of WK.list.slice()) wkRemove(w); WK.list.length = 0; }
const WK_R = 1.15;      // v1.5.4：走下場的人與其他球員至少保持的距離（公尺），避免和下一位打者／跑者／野手疊在一起
function wkOthers(rig) {
  const L = [];
  if (E.bat && E.bat.rig && E.bat.rig !== rig) L.push(E.bat.rig);
  for (const q of E.runners) if (q.rig && q.rig !== rig && q.state !== 'out' && q.state !== 'home') L.push(q.rig);
  for (const k in E.F) { const f = E.F[k]; if (f && f.rig && f.rig !== rig) L.push(f.rig); }
  for (const w of WK.list) if (w.rig !== rig) L.push(w.rig);
  return L;
}
function wkSeparate(w, dt) {      // 回傳 true＝正和別人重疊
  const rig = w.rig, p = rig.root.position; let hit = false;
  for (const o of wkOthers(rig)) {
    if (!o.root || !o.root.visible) continue; const q = o.root.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
    if (d < WK_R) { hit = true; const ux = d > .01 ? dx / d : (w.tx > p.x ? 1 : -1), uz = d > .01 ? dz / d : 0, push = (WK_R - d) * Math.min(1, dt * 7); p.x += ux * push; p.z += uz * push; }
  }
  return hit;
}
function wkStep(dt) {
  for (const w of WK.list.slice()) {
    const rig = w.rig, p = rig.root.position;
    if (!rig.root.parent) { w.rig._wk = null; w.rig._wkd = null; const i = WK.list.indexOf(w); if (i >= 0) WK.list.splice(i, 1); continue; }
    if (rig._cxLock > 0) { rig._cxLock -= dt; rig.run = 0; rigStep(rig, dt); continue; }      // v1.6.61：被撞倒的跑者先倒在地上（13zzu），起身後才開始走
    w.t += dt; const dx = w.tx - p.x, dz = w.tz - p.z, d = Math.hypot(dx, dz);
    if (d < .9 || w.t > w.life) { wkRemove(w); continue; }      // 走到界外／休息區入口：消失
    rig.anim = null; rig.ready = false;
    if (wkSeparate(w, dt) && w.t < w.pause) w.pause = w.t;      // 和下一位球員重疊時不再呆站，立刻走開
    const dd = rig._wkd; dd.k = Math.min(1, dd.k + dt * 2.2);      // 垂頭的幅度慢慢加上去（不是瞬間低頭）
    if (w.t < w.pause) { rig.run = 0; faceRigSmooth(rig, dx, dz, dt, 3); }      // 先呆站一下（失落／發愣），再起步
    else {
      const ramp = Math.min(1, (w.t - w.pause) * 1.1 + .25), sp = w.sp * ramp, st = Math.min(d, sp * dt);
      p.x += dx / d * st; p.z += dz / d * st; p.y = (typeof moundY === 'function') ? moundY(p.x, p.z) : 0;
      rig.run = w.low ? .62 : .8; faceRigSmooth(rig, dx, dz, dt, 7);
    }
    if (!(E.runners.some(q => q.rig === rig) || (E.bat && E.bat.rig === rig))) rigStep(rig, dt);      // 已不在跑者／打者名單裡的人，主迴圈不會幫他更新動作，這裡自己更新
  }
}
function faceRigSmooth(rig, dx, dz, dt, k) {
  let dy = Math.atan2(dx, dz) - rig.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); rig.root.rotation.y += dy * Math.min(1, dt * k);
}
function wkDroop(r) {      // rigStep 之後疊上去：低頭、肩膀垂下、手臂下垂；失落版還會搖頭
  const d = r._wkd, w = r._wk; if (!d || !w) return;
  const k = d.k, low = d.low, sh = low && w.t < w.pause + 1.6 ? Math.sin(w.t * 5.5) * .32 * Math.max(0, 1 - w.t / (w.pause + 1.6)) : 0;
  r.head.rotation.x += (low ? .55 : .24) * k; r.head.rotation.y += sh;
  r.body.rotation.x += (low ? .13 : .05) * k;
  if (low) { r.armL.rotation.x *= (1 - .6 * k); r.armR.rotation.x *= (1 - .6 * k); r.armL.rotation.x += .08 * k; r.armR.rotation.x += .08 * k; r.armL.rotation.z -= .12 * k; r.armR.rotation.z += .12 * k; }
  else { r.armL.rotation.x *= (1 - .3 * k); r.armR.rotation.x *= (1 - .3 * k); }
}

/* --- 包住既有函式（不改原檔邏輯） --- */
{
  const _putOut = putOut;
  putOut = function (r, how) {
    const was = r && r.state, res = _putOut.apply(this, arguments);
    try { if (r && r.rig && was !== 'out' && was !== 'home' && r.state === 'out' && wkAdd(r.rig, { bat: r.bat })) { r.fadeT = -1e9; r._wkRig = true; } } catch (e) { console.error(e); }      // 原本「倒地 → 1.8 秒後隱藏」改成立刻走開
    return res;
  };
  const _cleanup = cleanupRunners;
  cleanupRunners = function () {      // 打席結束時原本會把出局的跑者從場景拿掉：走路中的人留在場景上
    const keep = E.runners.filter(r => r.state === 'out' && r._wkRig && r.rig._wk);
    const res = _cleanup.apply(this, arguments);
    for (const r of keep) if (r.rig._wk && r.rig.root.parent !== scene) scene.add(r.rig.root);
    return res;
  };
  const _dispose = disposeRig;
  disposeRig = function (r) { if (r && r._wk) return; return _dispose.apply(this, arguments); };      // 走路中的人不被一般清理流程移除
  const _setupBatter = setupBatter;
  setupBatter = function () { try { if (E.bat && E.bat._out && E.bat.rig) wkAdd(E.bat.rig, { bat: true }); } catch (e) { console.error(e); } return _setupBatter.apply(this, arguments); };      // 三振／界外接殺的打者：換下一棒時接手
  const _finishAB = finishAB;
  finishAB = function (kind) { try { if ((kind === 'K' || kind === 'foulout') && E.bat) E.bat._out = true; } catch (e) { } return _finishAB.apply(this, arguments); };
  const _endHalf = endHalf;
  endHalf = function () {
    const res = _endHalf.apply(this, arguments);
    try { if (G.phase === 'endhalf') { if (E.bat && E.bat._out && E.bat.rig) { wkAdd(E.bat.rig, { bat: true }); E.bat._out = false; } for (const w of WK.list) w.rig.root.visible = true; } } catch (e) { console.error(e); }      // 三出局：不要把剛出局的人一起藏起來，讓他們走完
    return res;
  };
  const _rebuild = rebuildField;
  rebuildField = function () { try { wkClear(); } catch (e) { } return _rebuild.apply(this, arguments); };      // 新半局／新比賽開始：清掉所有走路中的人
  const _ur = updateRunners;
  updateRunners = function (dt) { const res = _ur.apply(this, arguments); if (WK.list.length) { try { wkStep(dt); } catch (e) { console.error(e); WK.list.length = 0; } } return res; };
  const _rs = rigStep;
  rigStep = function (r, dt) { _rs(r, dt); if (r._wkd) { try { wkDroop(r); } catch (e) { } } };
}

/* ---------------- B. 黑幕轉場前，球與野手繼續動 ---------------- */
const _co = {};
COAST.skipStart = function (pl) {      // 06 的 skipDeadBall 呼叫（在清掉 thr／state 之前）：記下球現在的狀態
  if (!COAST.on || window.__ff || _vsNow()) return;
  pl.coast = { st: pl.state, th: pl.thr, holder: pl.holder, loose: pl.loose, nb: pl.looseF };
};
COAST.skipStep = function (pl, dt) {      // 06 的 updatePlay：PL.skipped 之後每幀呼叫（球繼續走、持球野手繼續帶球）
  const c = pl && pl.coast; if (!c || !COAST.on) return;
  if (c.st === 'thrown' && c.th) {
    const th = c.th; th.delay -= dt;
    if (th.delay > 0) { setBall({ x: th.x0, y: 1.5, z: th.z0 }, true); return; }
    th.t += dt; const u = clamp(th.t / th.dur, 0, 1), x = lerp(th.x0, th.x1, u), z = lerp(th.z0, th.z1, u), dd = dist2(th.x0, th.z0, th.x1, th.z1);
    const y = (th.roll || th.hop) ? BALL_R + Math.sin(u * Math.PI) * Math.min(1, dd * .02) + (1 - u) * .6 : lerp(1.6, 1.1, u) + Math.sin(u * Math.PI) * Math.min(3, dd * .07);
    setBall({ x, y, z }, true, '#fff');
    if (u >= 1) { if (th.to) { c.st = 'held'; c.holder = th.to; } else { c.st = 'rest'; c.rx = th.x1; c.rz = th.z1; } }
  } else if (c.st === 'held' && c.holder) { const f = c.holder; setBall({ x: f.x, y: 1.25, z: f.z + .2 }, true); }
  else if (c.st === 'loose' && c.loose) {
    const L = c.loose; setBall({ x: L.x, y: BALL_R, z: L.z }, true);
    if (c.nb && dist2(c.nb.x, c.nb.z, L.x, L.z) < 1.0) { c.st = 'held'; c.holder = c.nb; try { c.nb.rig.anim = { name: 'pickup', t: 0, dur: .2, opt: {} }; } catch (e) { } }
  } else if (c.st === 'rest') setBall({ x: c.rx, y: BALL_R, z: c.rz }, true);
};
COAST.coInit = function (pl) {      // 挑撿球的野手：原本就在追的那位；野手原本判斷「撿太久不追了」的話，就由離球最近的人小跑步過去（畫面不要全員站著不動）
  if (pl.coF !== undefined) return;
  let f = (pl.fchase && pl.ff) ? pl.ff : null;
  if (!f) { try { const last = pl.sim.S[pl.sim.S.length - 1]; f = nearestFielderTo(last.x, last.z, null) || null; } catch (e) { f = null; } }
  pl.coF = f && !(f.pl && f.pl.out) ? f : null;
};
COAST.foulStep = function (pl, dt) {      // 界外球撿太久（slowFetch）：球照原軌跡繼續滾、追球野手繼續追到撿起來。PL 還在（dead）和 clearPlay 之後都用這個
  if (!COAST.on || window.__ff || _vsNow() || !pl || !pl.sim || pl.lostBall) return;
  const sim = pl.sim; if (pl.coT == null) pl.coT = pl.t || 0;
  pl.coT += dt; const tt = Math.min(pl.coT, sim.tEnd); sampleAt(sim.S, tt, _co);
  COAST.coInit(pl);
  const f = pl.coF;
  if (!pl.coHeld) setBall(_co, true);
  if (f && !pl.coHeld) {
    const aq = sampleAt(sim.S, Math.min(tt + .6, sim.tEnd), {});
    f.wait = 0; f.hold = 0; f.chaser = true; f.tx = lerp(_co.x, aq.x, .35); f.tz = lerp(_co.z, aq.z, .35); f.sp = Math.max(f.sp || 0, fspeed(f) * 1.25);
    if (dist2(f.x, f.z, _co.x, _co.z) < 1.3 && _co.y < 1.6) {
      pl.coHeld = true; f.chaser = false; f.tx = f.x; f.tz = f.z; f.hasBall = true; f.hold = .25;
      try { f.rig.anim = { name: 'pickup', t: 0, dur: .25, opt: {} }; flowSfx('mitt', .6); } catch (e) { }
    }
  }
  if (pl.coHeld && f) setBall({ x: f.x, y: 1.25, z: f.z + .2 }, true);
};
COAST.foulStart = function (pl, v) {      // 11 的 flowOnPlayEnd：clearPlay 之後呼叫（clearPlay 會把野手的 chaser／v 歸零，這裡接回去），之後由 updatePlay 外掛每幀 step
  if (!COAST.on || window.__ff || _vsNow() || !pl || !pl.sim || pl.lostBall) return;
  COAST.co = pl; COAST.coInit(pl); if (pl.coF && !pl.coHeld) { pl.coF.chaser = true; pl.coF.v = v || 0; }
};
{
  const _snap = snapToReady;
  snapToReady = function () { COAST.co = null; return _snap.apply(this, arguments); };      // 黑幕全黑、全員就定位：收掉
  const _up = updatePlay;
  updatePlay = function (dt) {
    if (COAST.co) {      // clearPlay 之後（PL 已空）繼續滾球／撿球
      if (PL || G.over || G.mode !== 'play' || (COAST.co.coT || 0) > 14) COAST.co = null; else { try { COAST.foulStep(COAST.co, dt); } catch (e) { COAST.co = null; console.error(e); } }
    }
    if (PL && PL.foul && PL.slowFetch && PL.state === 'dead' && !PL.skipped && !PL.lostBall) { try { COAST.foulStep(PL, dt); } catch (e) { console.error(e); } }      // slowFetch 到 endPlay 之間的 0.2～0.4 秒也不凍結
    return _up.apply(this, arguments);
  };
}
;

/* >>>>>>>>>> FILE: 13zw-pro-visual.js >>>>>>>>>> */
/* ===== 13zw-pro-visual.js ｜ v1.4.7 畫質升級：細顆粒棕紅土／棋盤割草紋／暖色長影日光／弧形帽簷／頭身比／手套帽子背號臉部／斜切大字橫幅 =====
   載入順序：13zv 之後、14 之前（覆寫 13s 的繪圖函式，並包裝 applyLighting／makeChibi）。
   只改外觀：不使用 Math.random（不影響比賽亂數）、不改任何判定、能力值、存檔。
   關閉：網址加 ?pro=0，或 console 執行 localStorage.cpbl_pro='0' 後重新整理。 */
'use strict';
(function () {
  try { if (/[?&]pro=0/.test(location.search) || localStorage.getItem('cpbl_pro') === '0') return; } catch (e) { }
  if (typeof CLAY === 'undefined' || !CLAY.on || typeof KO === 'undefined' || !KO.on || typeof scene === 'undefined') return;
  const PRO = window.PRO_VIS = { ver: '1.4.7' };
  const hiPC = !IS_TOUCH && GFX.level === 'high' && renderer.capabilities.maxTextureSize >= 4096;

  /* ---------- 1) 紅土：改棕黃紅土、斑塊大幅減淡、增加細顆粒 ---------- */
  Object.assign(CLC, { base: '#a9663c', packed: '#7a4a31', mound: '#98603d', packedLip: 'rgba(232,190,142,.5)' });
  const _mottle = clayMottle;
  clayMottle = function (g, N, seed, o) {
    return _mottle(g, N, seed, Object.assign({}, o, { dark: [104, 62, 36], light: [214, 158, 106], amp: (o.amp || .5) * .36 }));
  };
  const _skin = clayRedrawSkin;
  clayRedrawSkin = function () {
    CLAY.N = hiPC ? 3072 : 2048; skinTex.dispose(); _skin();
    const g = skinTex.image.getContext('2d'), N = skinTex.image.width;
    g.save(); g.globalCompositeOperation = 'source-atop';      // 只畫在土上
    claySpeckle(g, N, Math.round(N * N / 110), 913, ['#5c351f', '#7d4a2b', '#d29a6a', '#e6b98a'], .18, .42, 1, N / 1100);
    g.restore(); skinTex.needsUpdate = true;
  };
  const _track = clayBuildTrack;
  clayBuildTrack = function () { _track(); const t = track.material.map, g = t.image.getContext('2d'); g.save(); g.globalAlpha = .38; g.fillStyle = '#9c6a42'; g.fillRect(0, 0, t.image.width, t.image.height); g.restore(); t.needsUpdate = true; };

  /* ---------- 2) 草皮：深淺棋盤割草紋＋逐格草葉方向 ---------- */
  clayRedrawGrass = function () {
    const w = GFX.level === 'low' ? 512 : hiPC ? 2048 : 1024, c = grassTex.image, r = clayRand(7);
    grassTex.dispose(); c.width = c.height = w;
    const g = c.getContext('2d'), n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#3a6d2b' : '#4b8234'; g.fillRect(i * s, j * s, s, s); }
    _mottle(g, w, 601, { dark: [22, 66, 24], light: [138, 160, 78], amp: .26, c1: 3, c2: 10, c3: 44, w1: 1, w2: 1, w3: .8 });
    g.lineCap = 'round';
    const blades = Math.round(w * w / 34);
    for (let k = 0; k < blades; k++) {
      const x = r() * w, y = r() * w, odd = (Math.floor(x / s) + Math.floor(y / s)) % 2, L = (2 + r() * 5) * w / 1024;
      const a = (odd ? 0 : -Math.PI / 2) + (r() - .5) * .9;      // 相鄰兩格割草方向相差 90 度
      g.strokeStyle = r() < .5 ? 'rgba(18,58,20,.34)' : 'rgba(158,200,92,.24)'; g.lineWidth = (.6 + r() * .8) * w / 1024;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    }
    grassTex.needsUpdate = true;
  };
  koRedrawGrass = clayRedrawGrass; koRedrawSkin = clayRedrawSkin;
  function repaint() {
    clayRedrawGrass(); clayRedrawSkin(); clayBuildMound(); clayBuildTrack();
    if (clayHome) { const c = clayHome.tex.image; clayDrawHome(c.getContext('2d'), c.width); clayHome.tex.needsUpdate = true; }
  }
  try { repaint(); } catch (e) { console.error('[pro field]', e); }

  /* ---------- 3) 白天晴朗時：暖色主光、較低的太陽角度（影子拉長、立體感增加） ---------- */
  const _al = applyLighting;
  applyLighting = function () {
    const res = _al.apply(this, arguments);
    try {
      const title = typeof CAMC !== 'undefined' && CAMC.mode === 'title';
      if (!title && !G.night) {
        const dry = clamp(1 - (G.rain || 0) * 2, 0, 1) * clamp(1 - cloudK(), 0, 1);      // 陰雨、多雲時維持原本光線
        if (dry > .01) {
          sun.color.setHex(0xffe6bd); sun.intensity += .36 * dry; hemi.intensity += .06 * dry;
          hemi.color.setHex(0xe9f0ff); hemi.groundColor.setHex(0x9a8060);
          sun.position.set(-44, 80 - 20 * dry, 56);
          if (typeof HDR !== 'undefined' && HDR.hdLight) HDR.hdLight();
        }
      }
    } catch (e) { if (!PRO.err) { PRO.err = e; console.error('[pro light]', e); } }
    return res;
  };
  try { if (!(typeof CAMC !== 'undefined' && CAMC.mode === 'title')) applyLighting(); } catch (e) { }

  /* ---------- 4) 球員：帽簷由方塊改成圓弧下彎；頭略縮小，身形比例更接近球員 ---------- */
  try {
    const sh = new THREE.Shape();
    sh.moveTo(-.31, -.2); sh.bezierCurveTo(-.34, .1, -.2, .23, 0, .23); sh.bezierCurveTo(.2, .23, .34, .1, .31, -.2); sh.quadraticCurveTo(0, -.12, -.31, -.2);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: .028, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 3, curveSegments: 24 });
    bg.translate(0, 0, -.014); bg.rotateX(Math.PI / 2);      // 形狀的 +y 轉成 +z（帽簷往前）
    const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) - x * x * .75 + .025); }
    bg.computeVertexNormals(); bg.computeBoundingSphere();
    GEO.brim.dispose(); GEO.brim.copy(bg);
  } catch (e) { console.error('[pro brim]', e); }
  const _mk = makeChibi;
  makeChibi = function () {
    const r = _mk.apply(this, arguments);
    try { r.head.scale.multiplyScalar(.9); r.head.position.y -= .03; } catch (e) { }
    return r;
  };

  /* ---------- 5) 球員精緻化：真正的手套外形／帽頂鈕與車縫線／帽徽／高解析背號／衣服飾條／臉部補光 ---------- */
  try {      // 手套：球體改成扁平的掌心＋四指分瓣＋拇指（幾何物件不換，既有辨識照常）
    const p = GEO.glove.attributes.position, R = .2;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) / R, y = p.getY(i) / R, z = p.getZ(i) / R;
      const top = Math.max(0, y), groove = Math.pow(Math.abs(Math.sin((x + 1) * Math.PI * 2)), .35);
      y = y * 1.05 + top * top * (.34 * groove - .1);
      const thumb = Math.exp(-((x - .85) ** 2 + (y + .05) ** 2) / .12); x += thumb * .3; y += thumb * .22;
      z *= .5 - .08 * top; if (z > 0) z -= .2 * Math.max(0, 1 - (x * x + y * y));      // 掌心內凹
      p.setXYZ(i, x * R * 1.08, y * R, z * R);
    }
    GEO.glove.computeVertexNormals(); GEO.glove.boundingBox = null; GEO.glove.boundingSphere = null;
  } catch (e) { console.error('[pro glove]', e); }

  const texCache = {};
  const cached = (k, w, h, draw) => texCache[k] || (texCache[k] = canvasTex(w, h, draw));
  function numberTex(n, fg, ol) {
    return cached('n' + n + fg + ol, 256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.font = '900 ' + (String(n).length > 1 ? 168 : 196) + 'px "Orbitron","Arial Black",Impact,sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 26; g.strokeStyle = ol; g.strokeText(String(n), 128, 136, 240); g.fillStyle = fg; g.fillText(String(n), 128, 136, 240);
    });
  }
  const logoTex = col => cached('l' + col, 128, 128, (g) => {      // 原創帽徽：白底球縫線＋隊色外圈
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#fbfaf6'; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fill();
    g.lineWidth = 10; g.strokeStyle = col; g.stroke();
    g.lineWidth = 5; g.strokeStyle = '#c9302c';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(64 + s * 66, 64, 42, s > 0 ? Math.PI * .7 : -Math.PI * .3, s > 0 ? Math.PI * 1.3 : Math.PI * .3); g.stroke(); }
  });
  const BTN = new THREE.SphereGeometry(.045, 14, 10), SEAM = new THREE.TorusGeometry(.548, .006, 5, 40, Math.PI), PIPE = new THREE.TorusGeometry(.099, .012, 6, 24);
  const SEAM_H = new THREE.TorusGeometry(.563, .006, 5, 40, Math.PI), FNUM = new THREE.PlaneGeometry(.17, .17);
  const lit = new WeakSet();
  function faceFill(m) { if (!m || lit.has(m) || !m.emissive) return; lit.add(m); m.emissive.copy(m.color).multiplyScalar(.13); }

  function refine(r, o) {
    const head = r.head, body = r.body, jersey = o.jersey || '#888', cap = o.cap || jersey, dark = lumOf(jersey) > .62;
    const trim = lumOf(cap) > .75 ? '#c9ccd4' : '#f4f4f4';
    let capMesh = null;
    for (const c of head.children) {
      if (c.geometry === GEO.head || c.geometry === GEO.hand) faceFill(c.material);
      if (c.geometry === GEO.cap || c.geometry === GEO.helm) capMesh = c;
      if (c.geometry === GEO.cheek && c.material && c.material.opacity > .3) c.material.opacity = .26;
      if (c.geometry === LOGO_GEO) { c.material = new THREE.MeshLambertMaterial({ map: logoTex(cap), transparent: true }); c.scale.setScalar(1.18); c.position.set(0, .27, .525); c.rotation.x = -.42; }
    }
    if (r.fx && r.fx.cheeks) for (const c of r.fx.cheeks) c.op = Math.min(c.op, .26);      // v1.5.1：13t 每幀會用 op 覆寫腮紅透明度，這裡一併調低
    if (capMesh && capMesh.visible) {      // 帽頂鈕＋兩道車縫線（掛在帽子上，脫帽時一起消失）
      const rad = capMesh.geometry === GEO.helm ? .56 : .545, shade = mat('#' + new THREE.Color(cap).lerp(new THREE.Color(lumOf(cap) > .5 ? '#000000' : '#ffffff'), .22).getHexString());
      const btn = new THREE.Mesh(BTN, shade); btn.position.y = rad; btn.scale.y = .55; capMesh.add(btn);
      for (const a of [Math.PI / 4, -Math.PI / 4]) { const t = new THREE.Mesh(capMesh.geometry === GEO.helm ? SEAM_H : SEAM, shade); t.rotation.y = a; capMesh.add(t); }
    }
    if (o.ump || (o.pl && o.pl.suit)) return;
    for (const a of [r.armL, r.armR]) { const t = new THREE.Mesh(PIPE, mat(trim)); t.rotation.x = Math.PI / 2; t.position.y = -.2; a.add(t); }      // 袖口飾條
    if (o.catcher || !o.pl) return;
    let n = o.pl.num, back = body.children.find(c => c.geometry === NUM_GEO);
    if (n == null || n === '') n = 1 + hashStr('num:' + o.pl.name) % 69;      // 名單沒有背號：用姓名產生固定的示意背號（只畫在球衣上）
    const fg = dark ? (cap || '#222') : '#ffffff', ol = dark ? '#ffffff' : '#111111';
    const m = new THREE.MeshLambertMaterial({ map: numberTex(n, fg, ol), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const zf = .3 * r.vis.w * r.vis.d;
    if (!back) { back = new THREE.Mesh(NUM_GEO, m); body.add(back); } else back.material = m;
    back.position.set(0, .93, -(zf + .012)); back.rotation.y = Math.PI; back.scale.set(r.vis.w * 1.12, 1.08, 1);
    const fn = new THREE.Mesh(FNUM, m); fn.position.set(.14 * r.vis.w, .9, zf + .014); fn.rotation.y = .3; body.add(fn);
    r._nums = [back, fn].map(q => [q, Math.abs(q.scale.x)]);
  }
  const _mk2 = makeChibi;
  makeChibi = function (o) { const r = _mk2.apply(this, arguments); try { refine(r, o || {}); } catch (e) { if (!PRO.err) { PRO.err = e; console.error('[pro player]', e); } } return r; };

  /* ---------- 6) 大字橫幅：斜切色塊風格 ---------- */
  const css = document.createElement('style');
  css.textContent = `
  #outBanner .ob-t,#hrBanner .hb-t{display:inline-block;font-family:'Orbitron','Noto Sans TC',sans-serif;font-weight:900;font-style:italic;-webkit-text-stroke:0;
    padding:.12em .6em .16em;transform:skewX(-8deg);border-left:.14em solid #fff;box-shadow:0 .1em .3em #0007;text-shadow:0 .05em 0 #0005}
  #outBanner .ob-t{background:linear-gradient(180deg,#ef5350,#b71c1c);color:#fff;font-size:clamp(38px,8vw,92px)}
  #hrBanner .hb-t{background:linear-gradient(180deg,#5fd39a,#25885b);color:#fff;font-size:clamp(40px,8vw,104px)}
  #hrBanner.gs .hb-t{background:linear-gradient(180deg,#ffd54f,#e08600);color:#3a1600;font-size:clamp(34px,7vw,92px);-webkit-text-stroke:0}
  #outBanner .ob-s,#hrBanner .hb-s{display:table;margin:0 auto;padding:.25em 1.1em;background:#0b1410d9;transform:skewX(-8deg)}
  #outBanner .ob-s:empty,#hrBanner .hb-s:empty{display:none}
  body.mob #outBanner .ob-t{font-size:clamp(32px,8vw,56px)}body.mob #hrBanner .hb-t{font-size:clamp(30px,8vw,60px)}`;
  document.head.appendChild(css);
})();

/* ---------- v1.4.8 手機節奏：觸控裝置在球打進場內後，整個場面以 0.92 倍速進行 ----------
   跑者、野手、傳球、計時器一起放慢，彼此比例不變（出局／安打平衡不受影響），只是多一點反應時間。
   區網對戰（鎖步）與自動模擬快轉不套用。關閉：網址 ?pace=0。（獨立於 ?pro=0） */
(function () {
  'use strict';
  if (typeof step !== 'function' && typeof window.addEventListener !== 'function') return;
  if (/[?&]pace=0/.test(location.search)) return;
  addEventListener('DOMContentLoaded', () => {
    if (typeof step !== 'function' || !IS_TOUCH) return;
    const _step = step; window.PACE_PLAY = .92;
    step = function (dt) {
      const slow = G.mode === 'play' && G.phase === 'inplay' && !window.__ff && !(typeof vsOn === 'function' && vsOn());
      return _step(slow ? dt * window.PACE_PLAY : dt);
    };
  });
})();

/* v1.4.9 修正：左打者的身體是左右鏡像（body.scale.x<0），背號要再翻一次才不會變成反字 */
(function () {
  'use strict';
  if (typeof rigStep !== 'function') return;
  const _rs = rigStep;
  rigStep = function (r, dt) { _rs(r, dt); if (r._nums) { const s = r.body.scale.x < 0 ? -1 : 1; for (const [q, w] of r._nums) q.scale.x = w * s; } };
})();
;

/* >>>>>>>>>> FILE: 13zx-motion-detail.js >>>>>>>>>> */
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
;

/* >>>>>>>>>> FILE: 13zy-play-detail.js >>>>>>>>>> */
/* ===== 13zy-play-detail.js ｜ v1.5.0 打擊／跑壘／守備細節 =====
   載入順序：13zx 之後、14 之前（rigStep 最外層）。只改看得到的姿勢與塵土：不改位置判定、時間點、能力值。
   做法：每幀先把上一幀自己加的量還原，原本的姿勢算完後再疊加，所以不會累積。
   打擊：後腳轉踝蹬地、擊球區低頭盯球。
   跑壘：起跑前傾、急停後仰、轉彎時身體向內傾。（v1.5.2：移除揮棒與跑壘揚土）
   守備：擊球瞬間內外野手墊步（split step）、追到滾地球前壓低重心。
   關閉：網址 ?detail=0。 */
'use strict';
(function () {
  if (typeof rigStep !== 'function' || /[?&]detail=0/.test(location.search)) return;
  const cl = (x, a, b) => x < a ? a : x > b ? b : x, ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
  const bump = (u, a, b) => u <= a || u >= b ? 0 : Math.sin(Math.PI * (u - a) / (b - a));
  const quiet = () => window.__ff || (typeof vsOn === 'function' && vsOn());
  function add(r, obj, k, d) { if (!d) return; const o = obj[k], v = o + d; obj[k] = v; r._pd.push([obj, k, o, v]); }
  function undo(r) { const L = r._pd; if (!L) { r._pd = []; return; } for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; if (Math.abs(q[0][q[1]] - q[3]) < 1e-9) q[0][q[1]] = q[2]; } L.length = 0; }
  function knees(r, l, rt) { const a = r.legL._ka, b = r.legR._ka; if (a && l) add(r, a.rotation, 'x', Math.max(0, l - a.rotation.x)); if (b && rt) add(r, b.rotation, 'x', Math.max(0, rt - b.rotation.x)); }
  const fielderOf = r => { if (typeof E === 'undefined' || !E.F) return null; for (const k in E.F) { const f = E.F[k]; if (f && f.rig === r) return f; } return null; };

  function batting(r, a) {
    const u = cl(a.t / a.dur, 0, 1), swing = a.name === 'swing';
    const turn = swing ? ss((u - .3) / .3) : 1 - ss((u - .55) / .45);      // 後腳腳尖轉向投手
    const back = r.side > 0 ? r.legL : r.legR;
    add(r, back.rotation, 'y', r.side * .75 * turn);
    if (swing) {
      add(r, r.head.rotation, 'x', .13 * bump(u, .25, .8));      // 低頭盯住擊球點
    }
  }
  function running(r, dt) {
    const p = r.root.position, m = r._m || (r._m = { x: p.x, z: p.z, v: 0, yaw: r.root.rotation.y, ac: 0, bank: 0, cd: 0 });
    const d = Math.hypot(p.x - m.x, p.z - m.z), moving = r.run > .05;
    let dy = r.root.rotation.y - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const v = d < 2 && dt > 0 ? d / dt : 0;      // d≥2＝換位置（瞬移），不算速度
    const pv = m.v; m.v += (v - m.v) * Math.min(1, dt * 9);
    const acc = dt > 0 ? cl((m.v - pv) / dt, -14, 14) : 0; m.ac += (acc - m.ac) * Math.min(1, dt * 7);
    const bank = moving && d < 2 && dt > 0 ? cl(-(dy / dt) * m.v * .012, -.2, .2) : 0; m.bank += (bank - m.bank) * Math.min(1, dt * 8);
    m.x = p.x; m.z = p.z; m.yaw = r.root.rotation.y; m.cd -= dt;
    const a = r.anim; if (a && a.name !== 'run') return;      // 滑壘／撲接／傳球中不疊加
    const lean = cl(m.ac * .016, -.16, .18) * (m.v > .5 || m.ac < -2 ? 1 : 0);
    if (Math.abs(lean) > .004) add(r, r.body.rotation, 'x', lean);
    if (Math.abs(m.bank) > .004) { add(r, r.body.rotation, 'z', m.bank); add(r, r.head.rotation, 'z', -m.bank * .7); }      // 身體傾、頭保持水平
  }
  function fielding(r, f, dt) {
    if (f.pos === 'P' || f.pos === 'C' || f.manual) { r._low = 0; return; }
    const live = typeof PL !== 'undefined' && PL && PL.state === 'flight' && PL.sim;
    if (live && r._split !== PL.id) { r._split = PL.id; r._splitT = PL.t < .3 ? 0 : 1; }
    const free = !r.anim;
    if (r._splitT < .3) {      // 墊步：小跳一下再屈膝落地
      r._splitT += dt; const u = cl(r._splitT / .3, 0, 1);
      if (free && r.run < .6) { add(r, r.root.position, 'y', .13 * bump(u, 0, .75)); const k = .55 * bump(u, .45, 1) + .2; knees(r, k, k); }
    }
    let low = 0;
    if (live && f.chaser && PL.ballPos && PL.ballPos.y < .9) low = ss((5 - Math.hypot(f.x - PL.ballPos.x, f.z - PL.ballPos.z)) / 3.5);
    r._low = (r._low || 0) + (low - (r._low || 0)) * Math.min(1, dt * 12);
    if (r._low > .02 && (free || r.anim.name === 'run')) {      // 追到球前壓低重心
      add(r, r.body.rotation, 'x', .34 * r._low); add(r, r.body.position, 'y', -.09 * r._low); add(r, r.head.rotation, 'x', -.18 * r._low);
      knees(r, .5 * r._low, .5 * r._low);
    }
  }
  const _rs = rigStep;
  rigStep = function (r, dt) {
    undo(r); _rs(r, dt);
    try {
      const a = r.anim;
      if (a && (a.name === 'swing' || a.name === 'recover') && r.bat) batting(r, a);
      running(r, dt);
      const f = fielderOf(r); if (f) fielding(r, f, dt);
    } catch (e) { if (!window.DETAIL_ERR) { window.DETAIL_ERR = e; console.error('[detail]', e); } }
  };
})();
;

/* >>>>>>>>>> FILE: 13zz-expression-detail.js >>>>>>>>>> */
/* ===== 13zz-expression-detail.js ｜ v1.5.1 表情與小動作（球數情境） =====
   載入順序：13zy 之後、14 之前。只補原本沒有的情境：球數壓力、判好壞球後的反應、界外球、投手疲勞。
   只用表情與頭／上身的小幅疊加，不動手臂與球棒；不改判定、時間點、能力值；用自己的亂數。
   關閉：網址 ?expr=0。快轉時不作用。 */
'use strict';
(function () {
  if (typeof rigStep !== 'function' || typeof FACE === 'undefined' || !FACE.table || /[?&]expr=0/.test(location.search)) return;
  Object.assign(FACE.table, {
    ez_bear: { lu: .3, ll: .25, bY: -.35, bA: .55, mC: -.15, mW: 1, mO: .08, mT: .7, pu: -.2, spd: 7 },            // 兩好球：咬牙護好球帶
    ez_sure: { lu: .2, ll: .2, bY: .15, bK: .5, mC: .35, mS: .6, spd: 7 },                                          // 球數領先：有把握
    ez_jam: { lu: .25, ll: .2, bY: -.3, bA: .35, mC: -.2, mW: .9, sw: .45, spd: 6 },                                // 投手危機
    ez_tired: { lu: .45, bY: .1, bA: -.55, mC: -.25, mW: .8, mO: .4, mR: .6, sw: .8, bl: .5, talk: .22, br: 1.4, spd: 6 },  // 喘氣
    ez_puff: { lu: .35, bY: .1, bA: -.2, mC: 0, mW: .55, mO: .35, mR: 1, bl: .2, gz: 'down', spd: 12 },            // 呼一口氣
    ez_grit: { lu: .7, ll: .45, bY: -.3, bA: .5, mC: -.3, mW: 1.2, mO: .25, mT: 1, spd: 14 },                       // 咬牙「可惜」
    ez_good: { bY: .3, mC: .6, mW: 1.05, ll: .25, lu: .1, spd: 10 }
  });
  let seed = 20261205;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const cl = (x, a, b) => x < a ? a : x > b ? b : x;
  const BUSY = /^(windup|pitch|swing|recover|bunt|throw|catch|pcatch)$/;
  const WAIT = /^(stance|crouch|stretch|sig|sign|cset|ready)$/;      // 這些是「等球」姿勢，可以有表情與小動作
  const HOLD = ['ez_bear', 'ez_sure', 'ez_jam', 'ez_tired'];
  const S = { pl: null, balls: 0, strikes: 0, swung: false, whiff: false, queue: [], n: {} };
  const free = r => !r.anim || WAIT.test(r.anim.name);
  const live = () => typeof PL !== 'undefined' && PL;

  function emote(r, name, dur) { if (FACE.emote(r, name, dur)) { r.fx.em.ez = 1; S.n[name] = (S.n[name] || 0) + 1; } }
  /* 持續表情：只在沒有別的表情、沒有動作時掛上；一有動作立刻交還 */
  function hold(r, name) {
    const f = r.fx, em = f.em; if (em && !(em.ez && HOLD.indexOf(em.name) >= 0)) return;
    if (!name) { if (em) f.em = null; return; }
    f.em = { name, t: .2, ez: 1 };
  }
  function react(who, kind, face, delay, dur) { S.queue.push({ who, kind, face, delay, dur, wait: 1.5 }); }
  const rigOf = who => typeof E === 'undefined' ? null : who === 'B' ? E.bat && E.bat.rig : E.F && E.F[who] && E.F[who].rig;

  /* 頭／上身的小動作 */
  function gesture(r, g, k, u) {
    const env = Math.sin(Math.PI * u);
    if (g.kind === 'nod') add(r, r.head.rotation, 'x', .2 * Math.max(0, Math.sin(u * Math.PI * 3)) * env);
    else if (g.kind === 'shake') add(r, r.head.rotation, 'y', .3 * Math.sin(u * Math.PI * 5) * env);
    else if (g.kind === 'tilt') { add(r, r.head.rotation, 'z', .2 * env * k); add(r, r.head.rotation, 'x', -.07 * env); }
    else if (g.kind === 'look') add(r, r.head.rotation, 'y', .75 * k * Math.min(1, env * 1.8));
    else if (g.kind === 'drop') add(r, r.head.rotation, 'x', .28 * Math.min(1, env * 1.6));
    else if (g.kind === 'puff') { add(r, r.head.rotation, 'x', -.14 * Math.sin(Math.PI * cl(u * 2, 0, 1)) + .16 * Math.sin(Math.PI * cl(u * 2 - 1, 0, 1))); add(r, r.torso.rotation, 'x', .07 * env); }
  }
  function add(r, obj, key, d) { const o = obj[key], v = o + d; obj[key] = v; r._ez.push([obj, key, o, v]); }
  function undo(r) { const L = r._ez; if (!L) { r._ez = []; return; } for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; if (Math.abs(q[0][q[1]] - q[3]) < 1e-9) q[0][q[1]] = q[2]; } L.length = 0; }

  /* 看球數變化，決定誰要有反應 */
  function watch(br) {
    const pl = E.bat.pl || br.pl || br, a = br.anim;
    if (a && (a.name === 'swing' || a.name === 'bunt')) { S.swung = true; if (a.opt && a.opt.whiff) S.whiff = true; }
    if (a && a.name === 'recover' && a.opt && a.opt.whiff) S.whiff = true;
    if (pl !== S.pl) { S.pl = pl; S.balls = G.balls; S.strikes = G.strikes; S.swung = S.whiff = false; S.queue.length = 0; return; }
    const ball = G.balls > S.balls && G.balls < 4, strike = G.strikes > S.strikes && G.strikes < 3;
    const foul = S.swung && !S.whiff && !live() && G.phase === 'pre';
    if (foul) {
      react('B', rnd() < .5 ? 'shake' : 'puff', 'ez_grit', .25, 1.0);
      if (rnd() < .5) react('P', 'puff', 'ez_puff', .5, 1.0);
    } else if (ball) {
      if (rnd() < .65) react('B', 'nod', 'ez_good', .45, .9);
      if (rnd() < (G.balls >= 3 ? .8 : .35)) react('P', rnd() < .5 ? 'shake' : 'puff', G.balls >= 3 ? 'ez_puff' : 'frustrated', .6, 1.0);
    } else if (strike && !S.swung) {
      const x = rnd(); react('B', x < .45 ? 'look' : x < .75 ? 'tilt' : 'puff', x < .75 ? 'disbelief' : 'ez_puff', .4, 1.2);
      if (rnd() < .6) react('P', 'nod', 'smirk', .55, .9);
      if (rnd() < .5) react('C', 'nod', 'ez_good', .5, .8);
    } else if (strike && S.whiff) {
      if (rnd() < .4) react('B', 'drop', 'ez_grit', 1.0, 1.0);
      if (rnd() < .45) react('P', 'nod', 'ez_sure', .6, .9);
    }
    if (ball || strike || foul) S.swung = S.whiff = false;
    S.balls = G.balls; S.strikes = G.strikes;
  }
  function pump(r, who, dt) {
    for (let i = S.queue.length - 1; i >= 0; i--) {
      const q = S.queue[i]; if (q.who !== who) continue;
      if (q.delay > 0) { q.delay -= dt; continue; }
      if (free(r) && !live() && r.run < .05) { r._ezg = { kind: q.kind, t: 0, dur: q.dur }; emote(r, q.face, q.dur + .25); S.queue.splice(i, 1); }
      else if ((q.wait -= dt) <= 0) S.queue.splice(i, 1);
    }
  }
  function mood(who) {
    if (G.phase !== 'pre' || live()) return null;
    const risp = !!(G.on && (G.on[1] || G.on[2]));
    if (who === 'B') return G.strikes === 2 ? 'ez_bear' : G.balls - G.strikes >= 2 ? 'ez_sure' : null;
    const p = typeof curPitcher === 'function' && curPitcher();
    if (p && p.fatigue >= 68) return 'ez_tired';
    return risp || G.balls === 3 ? 'ez_jam' : G.strikes === 2 && G.balls <= 1 ? 'ez_sure' : null;
  }

  const prev = rigStep;
  rigStep = function (r, dt) {
    if (r && r._ez) undo(r);
    prev(r, dt);
    if (window.__ff || !r || !r.fx || !r.head || !r.torso || typeof G === 'undefined' || G.mode !== 'play' || G.over || typeof E === 'undefined') return;
    try {
      const who = r === rigOf('B') ? 'B' : r === rigOf('P') ? 'P' : r === rigOf('C') ? 'C' : null;
      const busy = r.anim && BUSY.test(r.anim.name);
      if (busy && r.fx.em && r.fx.em.ez) r.fx.em = null;      // 投球、揮棒、接傳時交還原本表情
      if (who === 'B') watch(r);
      if (who) { pump(r, who, dt); if (who !== 'C') hold(r, !busy && free(r) && r.run < .05 ? mood(who) : null); }
      const g = r._ezg; if (!g) return;
      g.t += dt; if (g.t >= g.dur || busy || r.run > .05 || live()) { r._ezg = null; return; }
      if (!r._ez) r._ez = [];
      let k = 1;
      if (g.kind === 'look') { const C = rigOf('C'); if (C) { let y = Math.atan2(C.root.position.x - r.root.position.x, C.root.position.z - r.root.position.z) - r.root.rotation.y; y = Math.atan2(Math.sin(y), Math.cos(y)); k = y < 0 ? -1 : 1; } }
      gesture(r, g, k, g.t / g.dur);
    } catch (e) { if (!S.err) { S.err = 1; console.error('[expr]', e); } }
  };
  window.EXPR_DBG = S;
})();
;

/* >>>>>>>>>> FILE: 13zza-pitcher-set.js >>>>>>>>>> */
/* ===== 13zza-pitcher-set.js ｜ v1.5.2 投手投球前姿勢 =====
   載入順序：13zz 之後、14 之前（rigStep 最外層）。只改投手的姿勢與投球前待機節奏，不改投球時間點與判定。
   · 投球前不再每隔不到半秒換一個小動作：固定做好預備姿勢，偶爾（約 7～12 秒）才壓帽或點頭一次。
   · 壘上無人：正面站投手板，雙手合於胸前 → 舉手過頭 → 收回胸前接投球。
   · 壘上有人：側身固定式（手套側朝本壘、頭看捕手、雙手併胸靜止）。
   · 動作切換時做約 0.2 秒的銜接，不再瞬間跳姿勢。關閉：網址 ?pset=0 */
'use strict';
(function () {
  if (typeof rigStep !== 'function' || /[?&]pset=0/.test(location.search)) return;
  const cl = x => x < 0 ? 0 : x > 1 ? 1 : x, ss = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const runners = () => !!(G.on && G.on.some(x => x));
  const isPitcher = r => typeof E !== 'undefined' && E.F && E.F.P && E.F.P.rig === r;
  const SIDE = 1.3;
  /* lift：0＝雙手在胸前、1＝舉過頭；side：0＝正面、1＝側身 */
  function pose(r, h, lift, side) {
    const p = { alx: -1.05 - 1.85 * lift, arx: -1.05 - 1.85 * lift, alz: -.45 + 1.2 * lift, arz: .45 - 1.2 * lift, ale: 1.35 - .75 * lift, are: 1.35 - .75 * lift,
      bx: .1 - .16 * lift, by: -h * SIDE * side, hx: .12 - .14 * lift, hy: h * SIDE * .92 * side, llx: -.05, lrx: .05, lke: .12 + .08 * side, rke: .12 + .08 * side, y: -.025 * side };
    setRigPose(r, p);
  }
  const PARTS = ['body', 'head', 'armL', 'armR', 'legL', 'legR'];
  function joints(r) { const L = PARTS.map(k => r[k].rotation); for (const k of ['armL', 'armR']) if (r[k]._fa) L.push(r[k]._fa.rotation); for (const k of ['legL', 'legR']) if (r[k]._ka) L.push(r[k]._ka.rotation); return L; }

  if (typeof prepAction === 'function') {
    const _pa = prepAction; let next = 0;
    prepAction = function () {
      const P = typeof E !== 'undefined' && E.F && E.F.P;
      if (!P || !P.rig || (typeof PL !== 'undefined' && PL) || G.phase !== 'pre') return _pa.apply(this, arguments);
      const a = P.rig.anim, h = curPitcher().hand === 'R' ? 1 : -1;
      if (a && a.name !== 'stretch') return 0;
      faceRig(P.rig, 0, 4);
      next -= 1;
      if (a && next <= 0) { next = 3 + (Math.random() * 3 | 0); const nm = Math.random() < .5 ? 'capadj' : 'nod', d = nm === 'nod' ? .9 : 1.1; P.rig.anim = { name: nm, t: 0, dur: d, opt: { hand: h, n: 2 } }; return d; }
      if (!a) P.rig.anim = { name: 'stretch', t: 0, dur: .4, opt: { hand: h } };
      return 2.2;
    };
  }

  const prev = rigStep;
  rigStep = function (r, dt) {
    prev(r, dt);
    if (!r || !r.armL || typeof G === 'undefined' || G.mode !== 'play' || !isPitcher(r)) return;
    try {
      const a = r.anim, set = G.phase === 'pre' || G.phase === 'windup';
      if (a && set && (a.name === 'stretch' || a.name === 'sig')) {
        const h = a.opt.hand || 1, on = runners();
        if (a.name === 'stretch') pose(r, h, 0, on ? 1 : 0);
        else { const u = cl(a.t / a.dur); pose(r, h, on ? 0 : u < .45 ? ss(u / .45) : 1 - ss((u - .55) / .45), on ? 1 : 0); }
      }
      /* 銜接：動作名稱一換，從上一幀的角度在 .2 秒內過渡（出手段不介入） */
      const L = joints(r), name = a ? a.name : '', S = r._ps2 || (r._ps2 = { name, last: null, from: null, t: 1 });
      if (name !== S.name) { S.from = S.last; S.t = 0; S.name = name; }
      if (S.from && S.t < .2 && !r.run) {
        S.t += dt; const k = ss(S.t / .2);
        for (let i = 0; i < L.length && i < S.from.length; i++) for (let j = 0; j < 3; j++) { const ax = 'xyz'[j], f = S.from[i][j]; let d = L[i][ax] - f; d = Math.atan2(Math.sin(d), Math.cos(d)); L[i][ax] = f + d * k; }
      }
      S.last = L.map(q => [q.x, q.y, q.z]);
    } catch (e) { if (!rigStep._err) { rigStep._err = 1; console.error('[pset]', e); } }
  };
})();
;

/* >>>>>>>>>> FILE: 13zzb-steal-defense.js >>>>>>>>>> */
/* ===== 13zzb-steal-defense.js ｜ v1.5.3 盜壘防守：補位野手在跑者起跑時就衝向壘包 =====
   載入順序：13zza 之後、14 之前。真實盜壘：跑者一動，補位的中線內野手就跑到壘包旁等球，不是等捕手接到球才開始動。
   只改站位移動，不改判定。關閉：網址 ?stealdef=0 */
'use strict';
(function () {
  if (typeof tightenOnRunners !== 'function' || /[?&]stealdef=0/.test(location.search)) return;
  const prev = tightenOnRunners; let T = 0;
  tightenOnRunners = function (dt) {
    prev(dt);
    try {
      if (G.mode !== 'play' || G.over || window.__ff || (G.phase !== 'flight' && G.phase !== 'windup') || (typeof PL !== 'undefined' && PL)) return;
      T -= dt; if (T > 0) return; T = .15;
      for (const r of E.runners) {
        if (!r || r.bat || r.state !== 'run' || r.dir < 0 || r.to < 2 || r.to > 3) continue;
        const f = typeof pickFielderAt === 'function' && pickFielderAt(r.to); if (!f || f.hasBall || f.chaser || (f.pl && f.pl.out)) continue;
        const bs = baseSpot(r.to), tx = bs.x + (bs.x > 0 ? -.45 : bs.x < 0 ? .45 : (f.x >= 0 ? .6 : -.6)), tz = bs.z + (r.to === 2 ? 1.0 : .55);
        if (Math.hypot(f.tx - tx, f.tz - tz) < .15) continue;
        f.tx = tx; f.tz = tz; f.sp = Math.max(f.sp || 0, fspeed(f) * 1.25); f.wait = 0; f.hold = 0;
      }
    } catch (e) { if (!tightenOnRunners._err) { tightenOnRunners._err = 1; console.error('[stealdef]', e); } }
  };
})();
;

/* >>>>>>>>>> FILE: 13zzc-mobile-clean.js >>>>>>>>>> */
'use strict';
/* v1.5.9 手機／平板整理：上方球員資訊卡預設只顯示精簡兩行（跟電腦版一樣乾淨），點一下卡片展開心情等詳細資訊、再點收起。純 UI。 */
(function () {
  try {
    document.addEventListener('click', function (e) {
      const k = e.target && e.target.closest && e.target.closest('#koInfo'); if (!k || !document.body.classList.contains('mob')) return;
      k.classList.toggle('xp');
    }, true);
  } catch (err) { console.warn('[mobile-clean]', err); }
  /* v1.5.11 ABS 挑戰小視窗：貼在「被判定的角色」旁邊（進攻方＝打者、防守方＝投手），不再固定在畫面上方中央。
     每 80ms 把角色頭頂投影到畫面座標；放不下時夾在畫面內。關掉：網址加 ?abspos=0 */
  try {
    if (!/[?&]abspos=1/.test(location.search)) return;      // v1.16.17：預設固定在上方，不再貼著角色
    let on = false;
    setInterval(function () {
      const p = document.getElementById('absPanel'); if (!p) return;
      if (p.classList.contains('hide') || typeof w2s !== 'function' || typeof camera === 'undefined' || typeof ov === 'undefined') { if (on) { on = false; ['left', 'top', 'right', 'bottom', 'transform'].forEach(k => p.style.removeProperty(k)); } return; }
      let team = (typeof EV !== 'undefined' && EV.abs && EV.abs.team != null) ? EV.abs.team : (G.absPend && G.absPend.team != null ? G.absPend.team : (G.protPend && G.protPend.team != null ? G.protPend.team : null));
      if (team == null) return;
      const rig = team === G.half ? (E.bat && E.bat.rig) : (E.F && E.F.P && E.F.P.rig); if (!rig || !rig.head) return;
      const hp = new THREE.Vector3(); rig.head.getWorldPosition(hp);
      const a = w2s(hp.x, hp.y, hp.z), r = ov.getBoundingClientRect ? ov.getBoundingClientRect() : { left: 0, top: 0, width: ov.width, height: ov.height };
      const k = r.width / ov.width, W = innerWidth, H = innerHeight, pw = p.offsetWidth || 160, ph = p.offsetHeight || 40;
      let x = r.left + a.x * k, y = r.top + a.y * k - ph * .5 - 6;
      const left = team === G.half ? x - pw - 34 : x + 34;      // 打者在畫面右側 → 視窗放左邊；投手 → 放右邊
      const L = Math.max(6, Math.min(W - pw - 6, left)), T = Math.max(6, Math.min(H - ph - 6, y));
      on = true; const set = (n, v) => p.style.setProperty(n, v, 'important');
      set('left', L + 'px'); set('top', T + 'px'); set('right', 'auto'); set('bottom', 'auto'); set('transform', 'none');
    }, 80);
  } catch (err) { console.warn('[abs-pos]', err); }
})();
;
