/* ===== bundle04-13za_13zb.js ｜ v1.6.93 整合檔：依序合併 3 個原檔（載入順序不變）；每段以「>>> FILE」標出原檔名，搜尋即可定位 =====
   13za-wbc-data.js
   13za2-wbc-flags.js
   13zb-wbc.js
*/
/* >>>>>>>>>> FILE: 13za-wbc-data.js >>>>>>>>>> */
/* ===== 13za-wbc-data.js ｜ WBC 經典賽模式：2026 世界棒球經典賽 20 隊名單（分組、隊色、30 人名單）=====
   資料來源：維基百科「2026 World Baseball Classic rosters」＋ 各隊分組（A 組聖胡安、B 組休士頓、C 組東京、D 組邁阿密）。
   名單＝各國協會最終送審的 30 人（含因傷／保險遞補進來的球員，也保留原名單上後來被替換的球員）。
   能力值：打者／投手的成績不是官方累計，而是依「球員層級 q（1~10）＋類型」換算成與一般模式相同格式的成績（一律標 est:1），
   再交給 01-core-data.js 的 batProf／pitProf 換算成遊戲能力值；因此名氣越大、q 越高，能力越強。
   名字：日本／台灣用漢字，韓國用漢字（不確定的用羅馬拼音），其餘國家用「名字縮寫＋姓」（同名衝突時寫全名）。
   檔案內容：WBC_DATA = { TEAMS:[{id,pool,name,...,cp:{bat,bench,sp,rp}}], POOLS, PARK, byId, check() }
   載入順序：放在 13zh 與 14 之間（見 FILE_MAP.md）；全域作用域共用（不是 module）。 */
'use strict';
const WBC_DATA = (function () {
  const clampN = (x, a, b) => Math.max(a, Math.min(b, x)), nzz = (n, k, a) => seededNoise(n + '#wbc' + k, a);
  /* 打者：H(姓名, 守位, 打, q, 類型)；類型 P 重砲／X 超級重砲／C 巧打／S 速度／G 守備型／預設均衡 */
  const FB = { C: 66, '1B': 54, '2B': 66, '3B': 64, SS: 70, LF: 60, CF: 68, RF: 62, DH: 48 }, AB = { C: 70, '1B': 54, '2B': 62, '3B': 70, SS: 70, LF: 60, CF: 66, RF: 72, DH: 50 };
  function H(n, p, h, q, t) { return { _s: [n, p, h, q, t] }; }      // 先只記規格，等 T() 知道所屬球隊的調整值再換算
  function mkB(n, p, h, q, t, A) {
    A = A || {}; q = clampN(q + (A.o || 0) + (PLAYER_Q[n] || 0), 1, 11);
    t = t || 'B'; let a = .202 + .0116 * q, iso = .088 + .0135 * q, ob = .046 + .0042 * q, k = 20.5 - .75 * q, bb = 5.2 + .42 * q, sb = Math.max(0, (q - 3) * .7), hrx = 0;
    if (t === 'P' || t === 'X') { a -= .014; iso += .072; ob += .012; k += 6.5; bb += 1.2; sb = Math.max(0, sb - 1.5); if (t === 'X') { iso += .055; ob += .03; hrx = 9; sb += 5; } }
    else if (t === 'C') { a += .012; iso -= .045; ob += .002; k -= 4.5; bb -= .4; }
    else if (t === 'S') { iso -= .03; sb = 6 + q * 2.6; k -= 1.5; }
    else if (t === 'G') { a -= .012; iso -= .022; k += 1; }
    else sb += 1.5;
    a = clampN(a + nzz(n, 'a', .009), .17, .36); iso = clampN(iso + nzz(n, 'i', .012), .05, .36); const o = clampN(a + ob + nzz(n, 'o', .008), a + .03, .5), s = a + iso;
    const hr = Math.round(clampN((iso - .07) * 135 + q * .25 + hrx + nzz(n, 'h', 2.5), 0, 48)); sb = Math.round(clampN(sb + nzz(n, 's', 2), 0, 42));
    const f = Math.round(clampN((FB[p] || 60) + (q - 5) * .8 + (A.f || 0) + (t === 'G' ? 10 : 0) - (t === 'P' || t === 'X' ? 4 : 0) + nzz(n, 'f', 5), 44, 90)), ar = Math.round(clampN((AB[p] || 60) + (A.f || 0) * .6 + (t === 'G' ? 5 : 0) + nzz(n, 'r', 5), 44, 84));
    return B(n, p, h, +a.toFixed(3), +o.toFixed(3), +s.toFixed(3), hr, sb, +clampN(k + nzz(n, 'k', 2), 6, 30).toFixed(1), +clampN(bb + nzz(n, 'b', 1), 3, 18).toFixed(1), f, ar, 1);
  }
  /* 投手：Pt(姓名, 投, 球速km/h, q, 球種)；先發／牛棚由放進 sp／rp 陣列決定，rp 最後一位＝終結者 */
  function Pt(n, h, v, q, ps) { return { n, h, v, q, ps: ps.split(',') }; }
  function mkP(r, role, A) {
    A = A || {}; const q = clampN(r.q + (A.p || 0) + (PLAYER_Q[r.n] || 0), 1, 11), era = clampN(5.7 - .37 * q + nzz(r.n, 'e', .25), 1.4, 6.5), k = clampN(9.5 + 1.85 * q + (role === 'CL' ? 2 : 0) + nzz(r.n, 'k', 1.2), 7, 33), bb = clampN(10.6 - .52 * q + nzz(r.n, 'b', .8), 3.5, 13);
    return P(r.n, role, r.h, r.v, +era.toFixed(2), +k.toFixed(1), +bb.toFixed(1), Math.round(clampN(360 / era, 60, 160)), role === 'SP' ? +(5.2 + .09 * q).toFixed(1) : role === 'CL' ? 1 : 1.1, r.ps, 1);
  }
  const T = (id, pool, name, en, c1, c2, cap, mgr, bat, bench, sp, rp) => ({ id: 'W_' + id, code: id, pool, name, en, c1, c2, cap, mgr, bat: bat.map(b => mkB(...b._s, ADJ[id])), bench: bench.map(b => mkB(...b._s, ADJ[id])), sp, rp });
  /* ===== 國家隊強度調整（v1.1.47）：依「WBSC 世界排名（2025-12-31）為底、WBC 2026 實際成績微調」重排各隊整體水準與風格 =====
     o＝全隊打者 q 加減、p＝全隊投手 q 加減、f＝全隊守備／肩力加減（只動數值，不動名單）。
     風格：日本＝投手＋守備為王；美國／委內瑞拉＝攻守俱強；多明尼加＝重砲強攻；中華台北＝投強打普；荷蘭／以色列／波多黎各／巴拿馬＝守備見長；
     墨西哥／加拿大／英國＝靠打線；捷克／巴西＝實力偏弱。（參考：WBC 2026 冠軍委內瑞拉、亞軍美國、季軍多明尼加、第四義大利。） */
  const ADJ = { JPN: { o: 0.5, p: -1, f: 5 }, USA: { o: 0, p: -0.5, f: 2 }, VEN: { o: 0.5, p: 2, f: 1 }, DOM: { o: 0.5, p: -1, f: -1 }, TWN: { o: -0.5, p: -0.5, f: 2.5 }, KOR: { o: 0, p: 0, f: 2 }, ITA: { o: 0.5, p: 1, f: 1 }, MEX: { o: 0.5, p: 0.5, f: -1 }, PUR: { o: 0.5, p: -0.5, f: 4 }, CAN: { o: 0.5, p: 0.5, f: -2 }, CUB: { o: 0.5, p: -1, f: 0 }, PAN: { o: 0, p: 0, f: 3 }, NED: { o: -0.5, p: 0, f: 5 }, AUS: { o: 0, p: 1, f: 1 }, COL: { o: 0, p: -0.5, f: -1 }, GBR: { o: 0, p: 0, f: -2.5 }, NIC: { o: 0, p: -0.5, f: -1 }, ISR: { o: -0.5, p: -1, f: 4 }, CZE: { o: 0, p: 2, f: -2 }, BRA: { o: 0, p: -1, f: -2.5 } };
  /* 個別球員微調（q 加減）：WBC 2026 大賽 MVP 等已知事實；其餘球員靠球隊整體調整 */
  const PLAYER_Q = { 'M. García': 1.5 };
  const RAW = [
    /* ---------------- A 組（聖胡安）---------------- */
    T('PUR', 'A', '波多黎各', 'Puerto Rico', '#c8102e', '#ffffff', '#1a3a8f', 'Yadier Molina',
      [H('C. Vázquez', 'C', 'R', 4, 'G'), H('E. Rivera', '1B', 'R', 5), H('D. Hernáiz', '2B', 'R', 4, 'G'), H('N. Arenado', '3B', 'R', 6, 'G'), H('E. Arroyo', 'SS', 'S', 5, 'S'), H('E. Rosario', 'LF', 'L', 5, 'P'), H('H. Ramos', 'CF', 'R', 7, 'P'), H('M. Lugo', 'RF', 'R', 4), H('W. Castro', 'DH', 'S', 6, 'S')],
      [H('M. Maldonado', 'C', 'R', 3, 'G'), H('MJ Melendez', 'RF', 'L', 5, 'P'), H('C. Cortes', 'LF', 'L', 5, 'P'), H('Bryan Torres', '2B', 'R', 3, 'S'), H('L. Vázquez', 'SS', 'R', 3)],
      [Pt('S. Lugo', 'R', 148, 7, 'CU,CH,SL'), Pt('Elmer Rodríguez', 'R', 152, 5, 'SL,CH,CU'), Pt('J. De León', 'R', 148, 4, 'SL,CH'), Pt('L. Quiñones', 'R', 149, 4, 'SL,CH,CU'), Pt('J. Morán', 'L', 148, 5, 'SL,CH')],
      [Pt('F. Cruz', 'R', 152, 6, 'FK,SL'), Pt('J. Espada', 'R', 156, 5, 'SL,CH'), Pt('R. Garcia', 'R', 148, 4, 'SL,CH'), Pt('J. López', 'R', 152, 5, 'SL,CH,SK'), Pt('R. Burgos', 'L', 147, 3, 'SL,CH'), Pt('Á. Reyes', 'R', 151, 4, 'SL,FK'), Pt('Y. Ríos', 'R', 150, 3, 'SL,CH'), Pt('Eduardo Rivera', 'L', 148, 3, 'SL,CH'), Pt('Gabriel Rodríguez', 'L', 147, 3, 'SL,CH'), Pt('R. Velez', 'R', 148, 3, 'SL,CH'), Pt('E. Díaz', 'R', 160, 9, 'SL,CH')]),
    T('CUB', 'A', '古巴', 'Cuba', '#1e3a8a', '#ffffff', '#c8102e', 'Germán Mesa',
      [H('O. Hernández', 'C', 'L', 4, 'C'), H('M. Núñez', '1B', 'R', 5, 'P'), H('Alexei Ramírez', '2B', 'R', 4, 'G'), H('Y. Moncada', '3B', 'S', 6), H('E. Arruebarrena', 'SS', 'R', 4, 'G'), H('A. Martínez', 'LF', 'L', 5, 'P'), H('Y. Guibert', 'CF', 'R', 5, 'C'), H('L. Moas', 'RF', 'R', 5, 'C'), H('A. Despaigne', 'DH', 'R', 7, 'P')],
      [H('A. Pérez', 'C', 'R', 4), H('Y. Yanqui', 'RF', 'R', 5, 'C'), H('R. Santos', 'LF', 'L', 5, 'S'), H('Y. Cappe', '2B', 'R', 4), H('A. Vargas', 'SS', 'R', 4, 'S'), H('Cristián Rodríguez', '3B', 'R', 3)],
      [Pt('Yariel Rodríguez', 'R', 154, 6, 'SL,FK,CH'), Pt('L. Moinelo', 'L', 154, 7, 'SL,CH,CU'), Pt('F. Álvarez', 'R', 150, 4, 'SL,CH'), Pt('D. Núñez', 'L', 148, 4, 'SL,CH'), Pt('A. Dueñas', 'R', 149, 4, 'SL,CH,CU')],
      [Pt('E. Chapman', 'R', 150, 4, 'SL,CH'), Pt('J. Cousín', 'R', 150, 4, 'SL,CH'), Pt('D. Larrondo', 'R', 151, 4, 'SL,CH'), Pt('Y. López', 'R', 150, 4, 'SL,CH'), Pt('Randy Martínez', 'L', 150, 4, 'SL,CH'), Pt('J. Robaina', 'L', 148, 4, 'SL,CH'), Pt('Osiel Rodríguez', 'R', 154, 4, 'SL,CH'), Pt('M. Romero', 'R', 150, 4, 'SL,CH'), Pt('P. Santos', 'R', 150, 3, 'SL,CH'), Pt('Raidel Martínez', 'R', 157, 7, 'SL,FK')]),
    T('CAN', 'A', '加拿大', 'Canada', '#d80621', '#ffffff', '#a50417', 'Ernie Whitt',
      [H('B. Naylor', 'C', 'L', 5), H('J. Naylor', '1B', 'L', 8), H('E. Julien', '2B', 'L', 6), H('A. Toro', '3B', 'S', 4), H('O. López', 'SS', 'R', 5, 'C'), H('O. Caissie', 'LF', 'L', 6, 'P'), H('D. Clarke', 'CF', 'R', 5, 'S'), H('T. O\'Neill', 'RF', 'R', 7, 'P'), H('L. Hicks', 'DH', 'L', 6, 'C')],
      [H('T. Black', '2B', 'L', 5), H('M. Davidson', '1B', 'R', 5, 'P'), H('J. Young', 'LF', 'L', 4), H('J. Robson', 'CF', 'L', 3, 'S'), H('Adam Hall', 'SS', 'R', 3, 'S')],
      [Pt('J. Taillon', 'R', 150, 6, 'SL,CU,CH'), Pt('M. Soroka', 'R', 149, 6, 'SL,CH,CU'), Pt('J. Paxton', 'L', 152, 6, 'CU,CT,CH'), Pt('C. Quantrill', 'R', 150, 5, 'SL,CH'), Pt('Logan S. Allen', 'L', 148, 4, 'SL,CH,CU')],
      [Pt('M. Ashman', 'L', 148, 3, 'SL,CH'), Pt('P. Aumont', 'R', 155, 3, 'SL,CU'), Pt('J. Balazovic', 'R', 150, 4, 'SL,CH'), Pt('E. Cerantola', 'L', 152, 3, 'SL,CH'), Pt('B. Dykxhoorn', 'R', 150, 4, 'SL,CH'), Pt('A. Jean', 'L', 150, 3, 'SL,CH'), Pt('A. Macko', 'L', 148, 3, 'CU,CH'), Pt('N. Skirrow', 'R', 148, 3, 'SL,CH'), Pt('M. Wilkinson', 'L', 148, 3, 'SL,CH'), Pt('R. Zastryzny', 'L', 148, 4, 'SL,CH'), Pt('I. Diaz', 'R', 157, 5, 'SL,FK')]),
    T('PAN', 'A', '巴拿馬', 'Panama', '#0b4ea2', '#ffffff', '#d21034', 'José Mayorga',
      [H('M. Amaya', 'C', 'R', 5), H('R. Tejada', '1B', 'R', 3), H('J. Caballero', '2B', 'R', 6, 'S'), H('J. Camargo', '3B', 'S', 4), H('E. Sosa', 'SS', 'R', 6, 'G'), H('A. Córdoba', 'LF', 'L', 3), H('E. Bradfield', 'CF', 'L', 4, 'S'), H('L. Castillo', 'RF', 'R', 3), H('L. Jiménez', 'DH', 'R', 4)],
      [H('L. Bernal', 'C', 'S', 3), H('C. Bethancourt', 'C', 'R', 3, 'G'), H('J. Araúz', '2B', 'S', 4), H('J. Ramos', 'RF', 'R', 3), H('J. Santos', 'LF', 'R', 3)],
      [Pt('Logan T. Allen', 'L', 148, 5, 'SL,CH,CU'), Pt('A. Jurado', 'R', 148, 5, 'SL,CH,SK'), Pt('H. Mejía', 'R', 150, 4, 'SL,CH'), Pt('J. Barría', 'R', 147, 4, 'SL,CH'), Pt('P. Espino', 'R', 146, 3, 'SL,CH')],
      [Pt('D. Agrazal', 'R', 146, 3, 'SL,CH'), Pt('M. Cienfuegos', 'L', 148, 3, 'SL,CH'), Pt('Jorge García', 'R', 152, 3, 'SL,CH'), Pt('M. Gómez', 'R', 150, 3, 'SL,CH'), Pt('James González', 'R', 152, 3, 'SL,CH'), Pt('Severino González', 'R', 150, 3, 'SL,CH'), Pt('J. Guerra', 'R', 150, 3, 'SL,CH'), Pt('K. Hernández', 'L', 147, 3, 'SL,CH'), Pt('A. Mendoza', 'R', 150, 3, 'SL,CH'), Pt('Erian Rodríguez', 'R', 152, 3, 'SL,CH'), Pt('A. Baldonado', 'L', 152, 5, 'SL,FK')]),
    T('COL', 'A', '哥倫比亞', 'Colombia', '#f2c200', '#ffffff', '#1b3c8f', 'José Mosquera',
      [H('D. Vellojín', 'C', 'S', 4), H('R. Rodríguez', '1B', 'R', 3, 'P'), H('D. Solano', '2B', 'R', 5, 'C'), H('G. Urshela', '3B', 'R', 5, 'G'), H('M. Arroyo', 'SS', 'R', 5), H('G. Campero', 'LF', 'R', 3), H('T. Polo', 'CF', 'S', 3, 'S'), H('H. Ramírez', 'RF', 'R', 6, 'C'), H('Jordan Díaz', 'DH', 'R', 5, 'P')],
      [H('C. Martínez', 'C', 'R', 3, 'G'), H('C. Arroyo', '2B', 'R', 3), H('B. Buelvas', 'CF', 'R', 3, 'S'), H('D. Frías', 'SS', 'R', 3), H('J. Marriaga', 'LF', 'R', 3)],
      [Pt('J. Quintana', 'L', 146, 6, 'CU,CH,SL'), Pt('J. Teherán', 'R', 146, 5, 'SL,CH,CU'), Pt('A. Bergner', 'R', 150, 4, 'SL,CH'), Pt('E. Alcalá', 'R', 148, 3, 'SL,CH'), Pt('L. Patiño', 'R', 152, 4, 'SL,CH')],
      [Pt('A. Almeida', 'L', 148, 3, 'SL,CH'), Pt('R. Gomez', 'L', 148, 3, 'SL,CH'), Pt('P. García', 'R', 148, 3, 'SL,CH'), Pt('Yapson Gómez', 'L', 148, 3, 'SL,CH'), Pt('D. Lorduy', 'R', 150, 3, 'SL,CH'), Pt('E. Martínez', 'R', 148, 3, 'SL,CH'), Pt('J. Romero', 'R', 152, 4, 'SL,CH'), Pt('E. Zabaleta', 'R', 148, 3, 'SL,CH'), Pt('G. Zuñiga', 'R', 150, 3, 'SL,CH'), Pt('D. Correa', 'R', 158, 6, 'SL,CH')]),
    /* ---------------- B 組（休士頓）---------------- */
    T('USA', 'B', '美國', 'United States', '#1b3f8b', '#ffffff', '#0a2352', 'Mark DeRosa',
      [H('C. Raleigh', 'C', 'S', 9, 'P'), H('B. Harper', '1B', 'L', 9, 'P'), H('B. Turang', '2B', 'L', 7, 'S'), H('G. Henderson', '3B', 'L', 9, 'P'), H('B. Witt Jr.', 'SS', 'R', 10, 'S'), H('R. Anthony', 'LF', 'L', 7), H('P. Crow-Armstrong', 'CF', 'L', 7, 'S'), H('A. Judge', 'RF', 'R', 10, 'X'), H('K. Schwarber', 'DH', 'L', 9, 'P')],
      [H('W. Smith', 'C', 'R', 8), H('A. Bregman', '3B', 'R', 8, 'C'), H('B. Buxton', 'CF', 'R', 7, 'S'), H('E. Clement', '2B', 'R', 5, 'C')],
      [Pt('P. Skenes', 'R', 160, 10, 'SL,CH,SK'), Pt('T. Skubal', 'L', 156, 10, 'CH,SL,CU'), Pt('L. Webb', 'R', 148, 8, 'SK,CH,SL'), Pt('C. Kershaw', 'L', 144, 7, 'SL,CU'), Pt('N. McLean', 'R', 154, 7, 'SK,CU,SL')],
      [Pt('M. Boyd', 'L', 149, 6, 'SL,CH'), Pt('G. Cleavinger', 'L', 154, 6, 'SL,CH'), Pt('J. Hoffman', 'R', 156, 7, 'SL,CU,CH'), Pt('C. Holmes', 'R', 154, 6, 'SK,SL'), Pt('G. Jax', 'R', 153, 6, 'SL,CH'), Pt('B. Keller', 'R', 154, 6, 'SL,CH'), Pt('G. Speier', 'L', 151, 5, 'SL,CH'), Pt('G. Whitlock', 'R', 152, 6, 'CH,SL'), Pt('M. Wacha', 'R', 148, 6, 'CH,CT,CU'), Pt('R. Yarbrough', 'L', 146, 4, 'CT,CH'), Pt('D. Bednar', 'R', 156, 7, 'SL,CU'), Pt('M. Miller', 'R', 165, 9, 'SL,CH')]),
    T('MEX', 'B', '墨西哥', 'Mexico', '#0a7a4b', '#ffffff', '#0a7a4b', 'Benji Gil',
      [H('A. Kirk', 'C', 'R', 7, 'C'), H('J. Aranda', '1B', 'L', 7), H('N. Gonzales', '2B', 'R', 5, 'C'), H('N. Alvarez Jr.', '3B', 'L', 5), H('J. Ortiz', 'SS', 'R', 6, 'G'), H('R. Arozarena', 'LF', 'R', 8, 'P'), H('J. Duran', 'CF', 'L', 8, 'S'), H('A. Osuna', 'RF', 'L', 6, 'P'), H('R. Tellez', 'DH', 'L', 5, 'P')],
      [H('A. Wilson', 'C', 'R', 4, 'G'), H('J. Meneses', '1B', 'R', 5, 'C'), H('A. Thomas', 'CF', 'L', 5, 'S'), H('M. Gil', '2B', 'R', 4), H('J. Ornelas', 'RF', 'R', 4), H('J. Serna', 'SS', 'R', 3)],
      [Pt('T. Walker', 'R', 150, 6, 'FK,SL,CU'), Pt('J. Assad', 'R', 148, 6, 'CT,CH,SL'), Pt('M. Barreda', 'R', 146, 3, 'SL,CH'), Pt('R. Ramírez', 'R', 148, 3, 'SL,CH'), Pt('L. Gastélum', 'R', 150, 3, 'SL,CH')],
      [Pt('A. Armenta', 'L', 150, 3, 'SL,CH'), Pt('B. Bernardino', 'L', 148, 4, 'SL,CH'), Pt('A. Carrillo', 'R', 152, 4, 'SL,CH'), Pt('J. Cruz', 'R', 150, 3, 'SL,CH'), Pt('D. Duarte', 'R', 154, 4, 'SL,CH'), Pt('R. García', 'L', 152, 5, 'SL,CH'), Pt('S. Natera Jr.', 'L', 148, 3, 'SL,CH'), Pt('G. Reyes', 'R', 150, 4, 'SL,CH'), Pt('V. Vodnik', 'R', 157, 5, 'SL,CH'), Pt('A. Muñoz', 'R', 162, 8, 'SL,FK')]),
    T('ITA', 'B', '義大利', 'Italy', '#1a6fc4', '#ffffff', '#0b3a75', 'Francisco Cervelli',
      [H('K. Teel', 'C', 'L', 6), H('V. Pasquantino', '1B', 'L', 7, 'C'), H('T. Saggese', '2B', 'R', 5), H('A. Fischer', '3B', 'R', 5, 'P'), H('B. Rocchio', 'SS', 'S', 5, 'G'), H('D. Canzone', 'LF', 'L', 6, 'C'), H('J. Marsee', 'CF', 'L', 5, 'S'), H('J. Caglianone', 'RF', 'L', 6, 'P'), H('Z. Dezenzo', 'DH', 'R', 5, 'P')],
      [H('M. Gasper', 'C', 'L', 4), H('J.J. D\'Orazio', 'C', 'R', 3), H('A. Annunziata', 'C', 'R', 3), H('J. Berti', '3B', 'R', 5, 'S'), H('M. Mastrobuoni', '2B', 'L', 5), H('S. Antonacci', '2B', 'L', 4), H('N. Morabito', 'RF', 'L', 4), H('D. Nori', 'LF', 'L', 4), H('R. Martini', 'SS', 'R', 3)],
      [Pt('A. Nola', 'R', 150, 8, 'CU,CH,SK'), Pt('M. Lorenzen', 'R', 152, 6, 'SL,CH,SK'), Pt('S. Aldegheri', 'L', 150, 5, 'SL,CH'), Pt('G. Graceffo', 'R', 150, 5, 'SL,CH,CU'), Pt('D. DeLucia', 'R', 150, 4, 'SL,CH')],
      [Pt('D. Altavilla', 'R', 156, 4, 'SL,CH'), Pt('M. Festa', 'R', 150, 4, 'SL,CH'), Pt('A. Jacob', 'R', 144, 5, 'SL,CH'), Pt('J. La Sorsa', 'L', 150, 4, 'SL,CH'), Pt('K. Nicolas', 'R', 156, 4, 'SL,CH'), Pt('A. Ottavino', 'R', 148, 5, 'SW,SK'), Pt('C. Scotti', 'R', 148, 3, 'SL,CH'), Pt('G. Quattrini', 'R', 148, 3, 'SL,CH'), Pt('G. Weissert', 'R', 154, 5, 'SL,CH'), Pt('R. Marinaccio', 'R', 150, 5, 'CH,SL')]),
    T('GBR', 'B', '英國', 'Great Britain', '#9c1c2c', '#ffffff', '#14275c', 'Brad Marcelino',
      [H('H. Ford', 'C', 'L', 6), H('N. Ward', '1B', 'L', 4, 'P'), H('J. Chisholm Jr.', '2B', 'L', 8, 'P'), H('N. Eaton', '3B', 'R', 4, 'S'), H('L. Fox', 'SS', 'S', 3, 'S'), H('M. Koperniak', 'LF', 'L', 4), H('K. Robinson', 'CF', 'R', 5, 'P'), H('T. Thompson', 'RF', 'R', 5, 'P'), H('J. Wylie', 'DH', 'R', 3)],
      [H('W. Cresswell', 'C', 'L', 3), H('I. Johnson', '3B', 'R', 3), H('I. Lewis Jr.', '2B', 'L', 3, 'S'), H('BJ Murray', 'SS', 'R', 3), H('W. Clark', '1B', 'R', 3)],
      [Pt('Tristan Beck', 'R', 148, 5, 'SL,CH,CU'), Pt('D. Covey', 'R', 148, 4, 'SL,CH'), Pt('V. Worley', 'R', 144, 4, 'SL,CH,CU'), Pt('M. Petersen', 'R', 148, 4, 'SL,CH'), Pt('Brendan Beck', 'R', 148, 4, 'SL,CH,CU')],
      [Pt('J. Anderson', 'R', 150, 3, 'SL,CH'), Pt('D. Benoit', 'R', 150, 3, 'SL,CH'), Pt('C. Fernander', 'R', 148, 3, 'SL,CH'), Pt('Gary Hill', 'R', 152, 3, 'SL,CH'), Pt('A. Knowles', 'R', 152, 3, 'SL,CH'), Pt('M. Langhorne', 'R', 150, 3, 'SL,CH'), Pt('R. Long', 'R', 150, 3, 'SL,CH'), Pt('J. Seppings', 'R', 150, 3, 'SL,CH'), Pt('G. Spraker', 'R', 150, 3, 'SL,CH'), Pt('N. Victor', 'R', 150, 3, 'SL,CH'), Pt('T. Viza', 'R', 148, 3, 'SL,CH'), Pt('N. Wells', 'L', 146, 3, 'SL,CH'), Pt('O. Wild', 'R', 150, 3, 'SL,CH'), Pt('A. Scrubb', 'R', 156, 4, 'SL,CH')]),
    T('BRA', 'B', '巴西', 'Brazil', '#f5d400', '#ffffff', '#0a8a3d', 'Daniel Matsumoto',
      [H('G. Gomes', 'C', 'R', 3), H('L. Rojo', '1B', 'R', 3), H('F. Mizukosi', '2B', 'R', 3), H('D. Bichette Jr.', '3B', 'R', 4, 'P'), H('V. Ito', 'SS', 'R', 3, 'G'), H('V. Mascai', 'LF', 'R', 3), H('G. Maciel', 'CF', 'R', 3, 'S'), H('O. Carvalho', 'RF', 'R', 2), H('L. Reginatto', 'DH', 'R', 3)],
      [H('G. do Carmo', 'C', 'R', 3), H('M. Silva', 'C', 'R', 2), H('F. Koragi', 'SS', 'R', 3), H('T. Nishiyama', '2B', 'R', 2), H('L. Ramirez', 'RF', 'L', 3)],
      [Pt('E. Pardinho', 'R', 152, 4, 'SL,CH,CU'), Pt('B. Takahashi', 'R', 150, 5, 'SL,FK,CU'), Pt('T. Vieira', 'R', 158, 4, 'SL,CH'), Pt('J. Contreras', 'R', 148, 3, 'SL,CH'), Pt('M. Gouvea', 'R', 144, 2, 'SL,CH')],
      [Pt('G. Barbosa', 'R', 150, 2, 'SL,CH'), Pt('T. da Silva', 'R', 148, 3, 'SL,CH'), Pt('C. de Araujo', 'R', 148, 2, 'SL,CH'), Pt('H. Kanabushi', 'L', 144, 2, 'SL,CH'), Pt('P. Lemos', 'R', 148, 2, 'SL,CH'), Pt('T. Lopez', 'R', 146, 2, 'SL,CH'), Pt('J. Marostica', 'R', 148, 2, 'SL,CH'), Pt('O. Nakaoshi', 'L', 144, 2, 'SL,CH'), Pt('P. Rienzo', 'R', 146, 2, 'SL,CH'), Pt('E. Sawayama', 'L', 146, 2, 'SL,CH'), Pt('H. Villarroel', 'L', 146, 3, 'SL,CH')]),
    /* ---------------- C 組（東京）---------------- */
    T('JPN', 'C', '日本', 'Japan', '#1f56c4', '#ffffff', '#10286e', 'Hirokazu Ibata',
      [H('坂本誠志郎', 'C', 'R', 5, 'G'), H('村上宗隆', '1B', 'L', 9, 'P'), H('牧秀悟', '2B', 'R', 7, 'P'), H('岡本和真', '3B', 'R', 8, 'P'), H('源田壯亮', 'SS', 'R', 6, 'G'), H('近藤健介', 'LF', 'L', 9, 'C'), H('周東佑京', 'CF', 'R', 6, 'S'), H('鈴木誠也', 'RF', 'R', 9, 'P'), H('大谷翔平', 'DH', 'L', 10, 'X')],
      [H('中村悠平', 'C', 'R', 5, 'G'), H('若月健矢', 'C', 'R', 4, 'G'), H('吉田正尚', 'LF', 'L', 8, 'C'), H('森下翔太', 'RF', 'R', 6, 'P'), H('佐藤輝明', '3B', 'L', 7, 'P'), H('小園海斗', 'SS', 'L', 6, 'C'), H('牧原大成', '2B', 'L', 5, 'C')],
      [Pt('山本由伸', 'R', 158, 10, 'FK,CU,CT'), Pt('菅野智之', 'R', 150, 7, 'SL,FK,CU'), Pt('菊池雄星', 'L', 155, 7, 'SL,CH,CU'), Pt('宮城大彌', 'L', 148, 8, 'CH,CU,SL'), Pt('高橋宏斗', 'R', 158, 8, 'FK,SL,CU')],
      [Pt('伊藤大海', 'R', 153, 7, 'FK,SL,CU'), Pt('金丸夢斗', 'L', 152, 6, 'SL,CH'), Pt('種市篤暉', 'R', 155, 7, 'FK,SL'), Pt('曾谷龍平', 'L', 150, 6, 'SL,CH'), Pt('北山亘基', 'R', 156, 6, 'FK,SL'), Pt('松本裕樹', 'R', 154, 6, 'SL,FK'), Pt('石井大智', 'R', 155, 6, 'SL,FK'), Pt('平良海馬', 'R', 160, 8, 'SL,FK'), Pt('大勢', 'R', 156, 8, 'FK,SL')]),
    T('AUS', 'C', '澳洲', 'Australia', '#0b7a53', '#ffffff', '#ffcd00', 'Dave Nilsson',
      [H('M. Edwards', 'C', 'R', 3), H('R. Wingrove', '1B', 'L', 4, 'P'), H('T. Bazzana', '2B', 'L', 6), H('C. Mead', '3B', 'R', 6), H('J. Dale', 'SS', 'R', 3, 'G'), H('A. Whitefield', 'LF', 'R', 4, 'S'), H('U. Bojarski', 'CF', 'R', 3, 'S'), H('T. Kennelly', 'RF', 'R', 3), H('L. Wade', 'DH', 'R', 3)],
      [H('R. Perkins', 'C', 'R', 3, 'G'), H('Alex Hall', 'C', 'R', 3), H('G. Callil', '2B', 'R', 3), H('R. Glendinning', 'SS', 'R', 3), H('C. Burke', 'LF', 'R', 3), H('M. Durrington', '3B', 'R', 4)],
      [Pt('Lachlan Wells', 'L', 146, 5, 'SL,CH,CU'), Pt('W. Saupold', 'R', 144, 3, 'SL,CH,CU'), Pt('J. Hendrickson', 'L', 146, 3, 'SL,CH'), Pt('T. Van Steensel', 'R', 144, 3, 'SL,CH'), Pt('Alex Wells', 'L', 144, 3, 'SL,CH')],
      [Pt('K. Hall', 'R', 148, 3, 'SL,CH'), Pt('K. Hampton', 'R', 148, 3, 'SL,CH'), Pt('S. Holland', 'R', 150, 3, 'SL,CH'), Pt('J. Kennedy', 'L', 146, 3, 'SL,CH'), Pt('C. MacDonald', 'R', 148, 3, 'SL,CH'), Pt('C. Morgan', 'L', 146, 3, 'SL,CH'), Pt('M. Neunborn', 'R', 150, 3, 'SL,CH'), Pt('J. O\'Loughlin', 'L', 146, 3, 'SL,CH'), Pt('B. Townsend', 'L', 148, 3, 'SL,CH'), Pt('C. Wynne', 'R', 152, 4, 'SL,CH')]),
    T('KOR', 'C', '韓國', 'Korea', '#c8102e', '#ffffff', '#0a1f5c', 'Ryu Ji-hyun',
      [H('朴東元', 'C', 'R', 5, 'G'), H('文保景', '1B', 'R', 6), H('金慧成', '2B', 'L', 6, 'S'), H('盧施煥', '3B', 'R', 6, 'P'), H('金到永', 'SS', 'L', 8, 'S'), H('安賢民', 'LF', 'R', 7, 'P'), H('李政厚', 'CF', 'L', 9, 'C'), H('具滋昱', 'RF', 'L', 6, 'C'), H('S. Whitcomb', 'DH', 'R', 6, 'P')],
      [H('金炯俊', 'C', 'R', 5, 'G'), H('金周元', 'SS', 'R', 6, 'S'), H('申旻宰', '2B', 'R', 5, 'C'), H('文賢彬', 'RF', 'L', 6, 'C'), H('朴海旻', 'LF', 'R', 5), H('J. Jones', 'CF', 'R', 5, 'S')],
      [Pt('柳賢振', 'L', 144, 7, 'CH,CU,CT'), Pt('D. Dunning', 'R', 150, 5, 'SL,CH,CU'), Pt('郭彬', 'R', 152, 6, 'SL,CU,CH'), Pt('孫周永', 'L', 148, 5, 'SL,CH,CU'), Pt('高永表', 'R', 146, 5, 'CH,CU,SL')],
      [Pt('蘇炯準', 'R', 150, 5, 'SL,CH,CU'), Pt('宋承基', 'L', 148, 5, 'SL,CH'), Pt('Yoo Young-chan', 'R', 150, 5, 'SL,CH'), Pt('金英奎', 'L', 148, 5, 'SL,CH'), Pt('盧景銀', 'R', 148, 4, 'SL,CH,CU'), Pt('Jeong Woo-joo', 'R', 155, 5, 'SL,CH'), Pt('Jo Byeong-hyeon', 'R', 152, 5, 'SL,FK'), Pt('金澤延', 'R', 154, 5, 'SL,CH'), Pt('高祐錫', 'R', 150, 6, 'SL,FK'), Pt('朴英賢', 'R', 156, 6, 'SL,FK')]),
    T('CZE', 'C', '捷克', 'Czechia', '#1c4e9d', '#ffffff', '#d7141a', 'Pavel Chadim',
      [H('M. Červenka', 'C', 'R', 2, 'G'), H('M. Chlup', '1B', 'R', 4), H('V. Menšík', '2B', 'R', 3), H('T. Vavra', '3B', 'L', 5), H('M. Červinka', 'SS', 'R', 3, 'G'), H('M. Krejčiřík', 'LF', 'R', 2), H('W. Escala', 'CF', 'R', 2, 'S'), H('M. Prejda', 'RF', 'L', 2), H('M. Mužík', 'DH', 'R', 3)],
      [H('M. Bubeník', 'C', 'R', 2), H('M. Zelenka', 'C', 'R', 2), H('R. Johnson', '1B', 'R', 2), H('J. Pospíšil', '3B', 'R', 2), H('M. Prokop', '2B', 'R', 2), H('M. Sindelka', 'LF', 'R', 2)],
      [Pt('D. Padyšák', 'R', 150, 4, 'SL,CH,CU'), Pt('O. Satoria', 'R', 142, 3, 'SL,CH'), Pt('J. Barto', 'L', 138, 2, 'SL,CH'), Pt('T. Duffek', 'L', 138, 2, 'CH,CU'), Pt('M. Schneider', 'R', 138, 2, 'SL,CH')],
      [Pt('F. Čapka', 'R', 144, 2, 'SL,CH'), Pt('L. Ercoli', 'L', 142, 2, 'SL,CH'), Pt('L. Hlouch', 'R', 146, 2, 'SL,CH'), Pt('F. Kollmann', 'R', 148, 2, 'SL,CH'), Pt('M. Kovala', 'L', 144, 2, 'SL,CH'), Pt('M. Minařík', 'R', 144, 2, 'SL,CH'), Pt('J. Novák', 'L', 138, 2, 'SL,CH'), Pt('T. Ondra', 'L', 140, 2, 'SL,CH'), Pt('O. Vank', 'R', 146, 2, 'SL,CH'), Pt('B. Večerka', 'R', 146, 2, 'SL,CH')]),
    T('TWN', 'C', '中華台北', 'Chinese Taipei', '#1f5fd0', '#ffffff', '#0b2a66', '曾豪駒',
      [H('林家正', 'C', 'R', 6, 'P'), H('吉力吉撈·鞏冠', '1B', 'R', 7, 'P'), H('張政禹', '2B', 'R', 6, 'S'), H('張育成', '3B', 'R', 7, 'P'), H('江坤宇', 'SS', 'R', 6, 'G'), H('林安可', 'LF', 'L', 7, 'P'), H('陳傑憲', 'CF', 'L', 9, 'C'), H('陳晨威', 'RF', 'R', 7, 'S'), H('林子偉', 'DH', 'R', 6, 'C')],
      [H('蔣少宏', 'C', 'R', 4, 'G'), H('吳念庭', '3B', 'R', 6, 'C'), H('鄭宗哲', 'SS', 'L', 5, 'S'), H('宋晟睿', 'RF', 'R', 5, 'C'), H('S. Fairchild', 'CF', 'R', 5)],
      [Pt('古林睿煬', 'R', 158, 8, 'SL,FK,CU'), Pt('徐若熙', 'R', 158, 8, 'SL,FK,CU'), Pt('林昱珉', 'L', 154, 8, 'SL,CH,CU'), Pt('林凱威', 'R', 152, 6, 'SL,FK,CH'), Pt('鄭浩均', 'R', 150, 6, 'SL,CH,CU')],
      [Pt('陳冠宇', 'L', 150, 6, 'SL,CH'), Pt('陳柏毓', 'R', 156, 6, 'SL,CH'), Pt('林維恩', 'L', 150, 5, 'SL,CH'), Pt('胡智爲', 'R', 150, 6, 'SL,FK'), Pt('林詩翔', 'R', 152, 6, 'SL,FK'), Pt('沙子宸', 'R', 150, 5, 'SL,CH'), Pt('曾峻岳', 'R', 152, 6, 'SL,CH'), Pt('張峻瑋', 'R', 152, 5, 'SL,FK'), Pt('莊陳仲敖', 'R', 156, 6, 'SL,CH'), Pt('孫易磊', 'R', 157, 7, 'SL,FK'), Pt('張奕', 'R', 151, 7, 'SL,FK')]),
    /* ---------------- D 組（邁阿密）---------------- */
    T('VEN', 'D', '委內瑞拉', 'Venezuela', '#7a1230', '#ffffff', '#7a1230', 'Omar López',
      [H('William Contreras', 'C', 'R', 8), H('Willson Contreras', '1B', 'R', 7, 'P'), H('L. Arráez', '2B', 'L', 9, 'C'), H('E. Suárez', '3B', 'R', 7, 'P'), H('M. García', 'SS', 'R', 7, 'C'), H('W. Abreu', 'LF', 'L', 7, 'P'), H('J. Chourio', 'CF', 'R', 8, 'S'), H('R. Acuña Jr.', 'RF', 'R', 9, 'X'), H('S. Pérez', 'DH', 'R', 8, 'P')],
      [H('G. Torres', '2B', 'R', 7), H('E. Tovar', 'SS', 'R', 6, 'G'), H('A. Giménez', '2B', 'L', 7, 'G'), H('J. Sanoja', 'CF', 'R', 4, 'S')],
      [Pt('R. Suárez', 'L', 149, 9, 'CH,SK,CU'), Pt('Eduardo Rodríguez', 'L', 148, 7, 'CT,CH,CU'), Pt('K. Montero', 'R', 153, 5, 'SL,CH'), Pt('A. Senzatela', 'R', 150, 5, 'SL,CH,CU'), Pt('J. Buttó', 'R', 150, 5, 'CH,SL')],
      [Pt('J. Álvarez', 'L', 150, 4, 'SL,CH'), Pt('L. Avila', 'R', 152, 4, 'SL,CH'), Pt('E. Bazardo', 'R', 150, 4, 'SL,CH'), Pt('E. De Jesús', 'L', 148, 3, 'SL,CH'), Pt('Jhonathan Díaz', 'L', 148, 4, 'SL,CH'), Pt('Yoendrys Gómez', 'R', 155, 4, 'SL,CH'), Pt('C. Guzmán', 'R', 152, 3, 'SL,CH'), Pt('A. Machado', 'R', 154, 5, 'SL,FK'), Pt('A. Molina', 'R', 154, 3, 'SL,CH'), Pt('R. Sánchez', 'L', 148, 3, 'SL,CH'), Pt('Christian Suárez', 'L', 148, 3, 'SL,CH'), Pt('Á. Zerpa', 'L', 152, 6, 'SL,CH'), Pt('D. Palencia', 'R', 164, 8, 'SL,CH')]),
    T('DOM', 'D', '多明尼加', 'Dominican Republic', '#1a3d8f', '#ffffff', '#c8102e', 'Albert Pujols',
      [H('A. Wells', 'C', 'L', 6, 'P'), H('V. Guerrero Jr.', '1B', 'R', 9, 'P'), H('K. Marte', '2B', 'S', 8), H('M. Machado', '3B', 'R', 8), H('G. Perdomo', 'SS', 'S', 8, 'C'), H('J. Soto', 'LF', 'L', 10, 'C'), H('J. Rodríguez', 'CF', 'R', 9, 'S'), H('F. Tatís Jr.', 'RF', 'R', 9, 'X'), H('J. Caminero', 'DH', 'R', 8, 'P')],
      [H('Agustín Ramírez', 'C', 'R', 6, 'P'), H('O. Cruz', 'CF', 'L', 7, 'P'), H('A. Rosario', 'SS', 'R', 5, 'S'), H('C. Santana', '1B', 'S', 5, 'P'), H('E. González', '3B', 'R', 4, 'G'), H('J. Lake', 'LF', 'R', 4)],
      [Pt('C. Sánchez', 'L', 150, 9, 'CH,SK,SL'), Pt('S. Alcántara', 'R', 157, 8, 'CH,SL,SK'), Pt('L. Severino', 'R', 157, 6, 'SL,CH,SK'), Pt('B. Bello', 'R', 153, 6, 'CH,SL,SK'), Pt('J. Mejía', 'R', 153, 4, 'SL,CH')],
      [Pt('A. Abreu', 'R', 156, 5, 'SL,FK'), Pt('E. Alvarado', 'R', 156, 5, 'SL,CH'), Pt('H. Brazobán', 'R', 154, 4, 'SL,CH'), Pt('S. Domínguez', 'R', 160, 6, 'SL,FK'), Pt('C. Estévez', 'R', 156, 6, 'SL,CH'), Pt('W. Peralta', 'L', 150, 5, 'CH,SL'), Pt('D. Santana', 'R', 154, 5, 'SL,CH'), Pt('G. Soto', 'L', 156, 5, 'SL,CH'), Pt('A. Uribe', 'R', 163, 7, 'SL,CH'), Pt('C. Doval', 'R', 162, 7, 'SL,CT')]),
    T('NED', 'D', '荷蘭', 'Netherlands', '#f36c21', '#ffffff', '#f36c21', 'Andruw Jones',
      [H('C. Tromp', 'C', 'R', 3, 'G'), H('S. Schoop', '1B', 'R', 3), H('O. Albies', '2B', 'S', 7), H('J. Profar', '3B', 'S', 4), H('X. Bogaerts', 'SS', 'R', 7, 'C'), H('D. Jones', 'LF', 'R', 4, 'S'), H('C. Rafaela', 'CF', 'R', 7, 'G'), H('D. Croes', 'RF', 'R', 3), H('D. Gregorius', 'DH', 'L', 5, 'G')],
      [H('H. Clementina', 'C', 'R', 4), H('R. Didder', 'CF', 'R', 3, 'S'), H('J. Josepha', 'RF', 'R', 3), H('D. Selassa', 'LF', 'R', 3)],
      [Pt('S. Martis', 'R', 146, 4, 'SL,CH,CU'), Pt('L. Huijer', 'R', 146, 4, 'SL,CH'), Pt('J.C. Sulbaran', 'R', 146, 4, 'SL,CH'), Pt('J. Estanista', 'R', 150, 4, 'SL,CH'), Pt('D. West', 'R', 148, 3, 'SL,CH')],
      [Pt('J. Cornelia', 'L', 150, 3, 'SL,CH'), Pt('W. Floranus', 'R', 148, 3, 'SL,CH'), Pt('A. Fransen', 'R', 150, 3, 'SL,CH'), Pt('Antwone Kelly', 'R', 150, 3, 'SL,CH'), Pt('Jaitoine Kelly', 'R', 148, 3, 'SL,CH'), Pt('Kevin Kelly', 'R', 148, 3, 'SL,CH'), Pt('E. Mendez', 'R', 146, 3, 'SL,CH'), Pt('R. Merite', 'L', 148, 3, 'SL,CH'), Pt('J. Morales', 'R', 146, 3, 'SL,CH'), Pt('S. Oduber', 'R', 150, 3, 'SL,CH'), Pt('D. Wilson', 'R', 152, 3, 'SL,CH'), Pt('K. Jansen', 'R', 150, 7, 'CT,SL')]),
    T('ISR', 'D', '以色列', 'Israel', '#1b5ab5', '#ffffff', '#1b5ab5', 'Brad Ausmus',
      [H('G. Stubbs', 'C', 'L', 4, 'G'), H('M. Mervis', '1B', 'L', 4, 'P'), H('N. Mendlinger', '2B', 'L', 4), H('J. Gelof', '3B', 'R', 4, 'P'), H('C. Carrigg', 'SS', 'S', 3, 'G'), H('Z. Levenson', 'LF', 'L', 3), H('H. Bader', 'CF', 'R', 7, 'G'), H('RJ Schreck', 'RF', 'L', 3), H('S. Horwitz', 'DH', 'L', 6, 'C')],
      [H('C.J. Stubbs', 'C', 'R', 3), H('C. Halter', 'RF', 'L', 3), H('A. Lowengart', 'LF', 'R', 3), H('B. Rosengard', '2B', 'R', 3)],
      [Pt('D. Kremer', 'R', 148, 6, 'CH,SL,CU'), Pt('R. Prager', 'L', 146, 4, 'SL,CH'), Pt('J. Fishman', 'L', 144, 3, 'SL,CH'), Pt('M. Lazar', 'R', 150, 4, 'SL,CH'), Pt('J. Mallitz', 'R', 150, 3, 'SL,CH')],
      [Pt('C. Beilenson', 'R', 150, 3, 'SL,CH'), Pt('M. Bowman', 'R', 148, 3, 'SL,CH'), Pt('H. Cohen', 'R', 150, 3, 'SL,CH'), Pt('D. Federman', 'R', 150, 3, 'SL,CH'), Pt('J. Geber', 'R', 150, 3, 'SL,CH'), Pt('T. Jacobson', 'R', 150, 3, 'SL,CH'), Pt('R. Kaminsky', 'L', 146, 3, 'SL,CH'), Pt('Z. Leban', 'R', 150, 3, 'SL,CH'), Pt('C. Lequerica', 'R', 150, 3, 'SL,CH'), Pt('B. Simon', 'R', 150, 3, 'SL,CH'), Pt('Z. Weiss', 'R', 150, 3, 'SL,CH'), Pt('T. Kahnle', 'R', 152, 5, 'CH,SL')]),
    T('NIC', 'D', '尼加拉瓜', 'Nicaragua', '#1a4ea0', '#ffffff', '#1a4ea0', 'Dusty Baker',
      [H('M. Novoa', 'C', 'R', 3, 'G'), H('J.S. Orozco', '1B', 'R', 3), H('J. Downs', '2B', 'R', 4), H('M. Vientos', '3B', 'R', 7, 'P'), H('F. Zamora', 'SS', 'R', 4, 'G'), H('C. Dawson', 'LF', 'L', 3), H('I. Munguia', 'CF', 'L', 4, 'S'), H('C. Sandoval', 'RF', 'R', 3), H('C. Cuthbert', 'DH', 'R', 5)],
      [H('R. Rivera', 'C', 'R', 3), H('B. Alegria', '2B', 'R', 3), H('B. Leyton', 'SS', 'R', 3), H('O. Mendoza', 'RF', 'R', 3), H('J. Montes', 'LF', 'R', 3), H('E. Rayo', '3B', 'R', 3), H('E. Trujillo', '1B', 'R', 3)],
      [Pt('Carlos Rodríguez', 'R', 154, 6, 'SL,CH,CU'), Pt('E. Ramírez', 'R', 146, 5, 'CT,CH,SL'), Pt('J.C. Ramírez', 'R', 146, 4, 'SL,CH'), Pt('D. Mejía', 'L', 146, 3, 'SL,CH'), Pt('Á. Obando', 'R', 148, 3, 'SL,CH')],
      [Pt('D. Bermudez', 'L', 146, 3, 'SL,CH'), Pt('K. Burton', 'R', 148, 3, 'SL,CH'), Pt('S. Cruz', 'R', 152, 3, 'SL,CH'), Pt('O. Gutierrez', 'R', 148, 3, 'SL,CH'), Pt('D. Hebbert', 'R', 150, 3, 'SL,CH'), Pt('R. Medrano', 'R', 148, 3, 'SL,CH'), Pt('Oscar Rayo', 'L', 148, 3, 'SL,CH'), Pt('C. Teller', 'L', 140, 3, 'SL,CH'), Pt('B. Torres', 'R', 150, 3, 'SL,CH')])
  ];
  const POOLS = { A: ['W_PUR', 'W_CUB', 'W_CAN', 'W_PAN', 'W_COL'], B: ['W_USA', 'W_MEX', 'W_ITA', 'W_GBR', 'W_BRA'], C: ['W_JPN', 'W_AUS', 'W_KOR', 'W_CZE', 'W_TWN'], D: ['W_VEN', 'W_DOM', 'W_NED', 'W_ISR', 'W_NIC'] };
  const PARK = { A: '澄清湖棒球場', B: '亞太主球場', C: '台北大巨蛋', D: '洲際棒球場', K: '台北大巨蛋' };      // 各組比賽用的球場（淘汰賽一律在巨蛋）
  const POOL_VENUE = { A: '聖胡安', B: '休士頓', C: '東京', D: '邁阿密' };
  /* 轉成遊戲用的 CPBL 格式：{bat,bench,sp,rp}；rp 最後一位是終結者（CL） */
  RAW.forEach(t => { const A = ADJ[t.code]; t.cp = { bat: t.bat, bench: t.bench, sp: t.sp.map(r => mkP(r, 'SP', A)), rp: t.rp.map((r, i) => mkP(r, i === t.rp.length - 1 ? 'CL' : 'RP', A)) }; });
  const byId = {}; RAW.forEach(t => { byId[t.id] = t; });
  /* 分組可變：POOLS 是共用的物件，setPools／randomPools 會「就地」改寫它並同步各隊的 pool 欄位（賽程、積分榜、樹狀圖都讀這裡）。
     OFFICIAL 是原本的官方分組，可一鍵還原。每組固定 5 隊、共 20 隊。 */
  const OFFICIAL = JSON.parse(JSON.stringify(POOLS));
  function validPools(m) { try { const all = [].concat(...['A', 'B', 'C', 'D'].map(g => m[g])); return ['A', 'B', 'C', 'D'].every(g => m[g].length === 5) && new Set(all).size === 20 && all.every(id => byId[id]); } catch (e) { return false; } }
  function setPools(m) { if (!validPools(m)) return false; for (const g in POOLS) POOLS[g] = m[g].slice(); for (const g in POOLS) POOLS[g].forEach(id => { byId[id].pool = g; }); return true; }
  function randomPools() { const ids = RAW.map(t => t.id); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } const m = {}; ['A', 'B', 'C', 'D'].forEach((g, i) => { m[g] = ids.slice(i * 5, i * 5 + 5); }); setPools(m); return m; }
  function check() {      // 資料自我檢查：回傳問題清單（空陣列＝沒問題）
    const bad = [], seenAll = new Map();
    if (RAW.length !== 20) bad.push('隊數不是 20：' + RAW.length);
    for (const g in POOLS) if (POOLS[g].length !== 5 || POOLS[g].some(id => !byId[id] || byId[id].pool !== g)) bad.push('分組有誤：' + g);
    RAW.forEach(t => {
      const pos = t.bat.map(b => b.p).sort().join(','), want = ['1B', '2B', '3B', 'C', 'CF', 'DH', 'LF', 'RF', 'SS'].join(',');
      if (pos !== want) bad.push(t.name + ' 先發守位不齊：' + pos);
      if (t.bat.length !== 9) bad.push(t.name + ' 先發不是 9 人');
      if (t.bench.length < 4) bad.push(t.name + ' 板凳太少');
      if (t.sp.length < 5 || t.rp.length < 8) bad.push(t.name + ' 投手群不足');
      const names = t.bat.concat(t.bench).map(b => b.n).concat(t.sp.map(p => p.n), t.rp.map(p => p.n)), seen = new Set();
      names.forEach(n => { if (seen.has(n)) bad.push(t.name + ' 同隊重名：' + n); seen.add(n); });
      t.bat.concat(t.bench).forEach(b => { if (!(b.a > .15 && b.o >= b.a && b.s >= b.a)) bad.push(t.name + ' 打者數值怪：' + b.n); });
      t.sp.concat(t.rp).forEach(p => p.ps.forEach(id => { if (!PITCHES[id]) bad.push(t.name + ' 球種不存在：' + p.n + ' ' + id); }));
      t.cp.sp.concat(t.cp.rp).forEach(p => p.ps.forEach(id => { if (!PITCHES[id]) bad.push(t.name + ' 球種不存在：' + p.n + ' ' + id); }));
    });
    RAW.forEach(t => t.bat.concat(t.bench).map(b => b.n).concat(t.sp.map(p => p.n), t.rp.map(p => p.n)).forEach(n => { if (!seenAll.has(n)) seenAll.set(n, []); seenAll.get(n).push(t.name); }));
    seenAll.forEach((v, n) => { if (v.length > 1) bad.push('跨隊同名：' + n + '（' + v.join('、') + '）'); });
    return bad;
  }
  return { TEAMS: RAW, POOLS, PARK, POOL_VENUE, byId, check, OFFICIAL, setPools, randomPools };
})();
;

/* >>>>>>>>>> FILE: 13za2-wbc-flags.js >>>>>>>>>> */
/* ===== 13za2-wbc-flags.js ｜ WBC 經典賽 20 隊「國旗圓形隊徽」=====
   仿照 WBC 官方各國圖示的做法：把各國國旗裁成圓形、外圈白框。全部是向量 SVG（viewBox 0 0 40 40），沒有外部圖檔、離線可用。
   使用方式：wbcFlag('JPN') → SVG 字串；wbcChip(隊伍物件) → 小徽章＋三碼縮寫（賽程、積分榜、頒獎台用）。
   中華台北（TWN）的圖示取自 01-core-data.js 的 TPE（Team Taiwan）圖示，兩邊永遠同一個。
   載入順序：放在 13za-wbc-data.js 之後、13zb-wbc.js 之前。 */
'use strict';
const WBC_FLAGS = (function () {
  const R = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const star = (cx, cy, r, f, n, inner) => { n = n || 5; const k = inner || (n === 5 ? .382 : .45), p = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * k : r; p.push((cx + rr * Math.cos(a)).toFixed(2) + ',' + (cy + rr * Math.sin(a)).toFixed(2)); } return `<polygon points="${p.join(' ')}" fill="${f}"/>`; };
  const tri = (pts, f) => `<polygon points="${pts}" fill="${f}"/>`;
  const stripesH = (cols, h) => cols.map((c, i) => R(0, i * h, 40, h + .05, c)).join('');
  const stripesV = (cols, w) => cols.map((c, i) => R(i * w, 0, w + .05, 40, c)).join('');
  const unionJack = (s) => `<g transform="${s}"><rect width="40" height="40" fill="#012169"/><path d="M0 0L40 40M40 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L40 40M40 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M20 0V40M0 20H40" stroke="#fff" stroke-width="12"/><path d="M20 0V40M0 20H40" stroke="#c8102e" stroke-width="7"/></g>`;
  const trig = (x, y, rot, pat) => `<g transform="translate(${x} ${y}) rotate(${rot})" fill="#111">${pat.map((solid, i) => { const yy = -2.6 + i * 2.6; return solid ? `<rect x="-3.6" y="${yy - .55}" width="7.2" height="1.1"/>` : `<rect x="-3.6" y="${yy - .55}" width="3.1" height="1.1"/><rect x=".5" y="${yy - .55}" width="3.1" height="1.1"/>`; }).join('')}</g>`;
  const F = {
    PUR: () => stripesH(['#ed0000', '#fff', '#ed0000', '#fff', '#ed0000'], 8) + tri('0,0 23,20 0,40', '#0050f0') + star(7.6, 20, 5.2, '#fff'),
    CUB: () => stripesH(['#002a8f', '#fff', '#002a8f', '#fff', '#002a8f'], 8) + tri('0,0 23,20 0,40', '#cf142b') + star(7.6, 20, 5.2, '#fff'),
    CAN: () => R(0, 0, 40, 40, '#d52b1e') + R(10, 0, 20, 40, '#fff') + `<path d="M20 7.5l2.1 4.6 2.6-1.2-.9 6 3.5-2.7.7 2.1 3-.9-.9 3.1 1.5 1.1-5.4 4.6.9 3.2-4.6-.9v6.6h-2v-6.6l-4.6.9.9-3.2-5.4-4.6 1.5-1.1-.9-3.1 3 .9.7-2.1 3.5 2.7-.9-6 2.6 1.2z" fill="#d52b1e"/>`,
    PAN: () => R(0, 0, 20, 20, '#fff') + R(20, 0, 20, 20, '#d21034') + R(0, 20, 20, 20, '#005293') + R(20, 20, 20, 20, '#fff') + star(10, 10, 6, '#005293') + star(30, 30, 6, '#d21034'),
    COL: () => R(0, 0, 40, 20, '#fcd116') + R(0, 20, 40, 10, '#003893') + R(0, 30, 40, 10, '#ce1126'),
    USA: () => { let s = ''; for (let i = 0; i < 13; i++) s += R(0, i * 40 / 13, 40, 40 / 13 + .05, i % 2 ? '#fff' : '#b22234'); s += R(0, 0, 21, 40 / 13 * 7, '#3c3b6e'); for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - (r & 1); c++) s += `<circle cx="${3.6 + c * 4.4 + (r & 1) * 2.2}" cy="${3.2 + r * 5}" r="1" fill="#fff"/>`; return s; },
    MEX: () => stripesV(['#006847', '#fff', '#ce1126'], 40 / 3) + `<circle cx="20" cy="20" r="5" fill="#8c5a2b" opacity=".9"/><path d="M14.6 23.6q5.4 4.2 10.8 0" stroke="#1d7a3a" stroke-width="1.6" fill="none"/><circle cx="20" cy="19" r="2" fill="#c98a3a"/>`,
    ITA: () => stripesV(['#009246', '#fff', '#ce2b37'], 40 / 3),
    GBR: () => unionJack(''),
    BRA: () => R(0, 0, 40, 40, '#009c3b') + tri('20,4.5 37,20 20,35.5 3,20', '#ffdf00') + `<circle cx="20" cy="20" r="8.2" fill="#002776"/><path d="M12.2 18.2q8.6-2.6 15.6 3" stroke="#fff" stroke-width="1.9" fill="none"/>`,
    JPN: () => R(0, 0, 40, 40, '#fff') + `<circle cx="20" cy="20" r="9" fill="#bc002d"/>`,
    AUS: () => R(0, 0, 40, 40, '#012169') + unionJack('scale(.5)') + star(10, 30, 5, '#fff', 7, .5) + star(30, 7, 2.6, '#fff') + star(35.5, 17, 2.6, '#fff') + star(25.5, 20.5, 2.6, '#fff') + star(30, 31, 2.6, '#fff') + star(32.5, 23.5, 1.5, '#fff'),
    KOR: () => R(0, 0, 40, 40, '#fff') + `<circle cx="20" cy="20" r="8" fill="#0047a0"/><path d="M12 20A8 8 0 0 1 28 20A4 4 0 0 1 20 20A4 4 0 0 0 12 20Z" fill="#cd2e3a"/>` + trig(8.2, 8.2, -45, [1, 1, 1]) + trig(31.8, 8.2, 45, [0, 1, 0]) + trig(8.2, 31.8, 45, [1, 0, 1]) + trig(31.8, 31.8, -45, [0, 0, 0]),
    CZE: () => R(0, 0, 40, 20, '#fff') + R(0, 20, 40, 20, '#d7141a') + tri('0,0 23,20 0,40', '#11457e'),
    VEN: () => R(0, 0, 40, 13.4, '#ffcc00') + R(0, 13.3, 40, 13.4, '#00247d') + R(0, 26.6, 40, 13.4, '#cf142b') + [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = Math.PI * (1.12 + i * .108); return `<circle cx="${(20 + 13.5 * Math.cos(a)).toFixed(2)}" cy="${(33 + 13 * Math.sin(a)).toFixed(2)}" r="1.15" fill="#fff"/>`; }).join(''),
    DOM: () => R(0, 0, 20, 20, '#002d62') + R(20, 0, 20, 20, '#ce1126') + R(0, 20, 20, 20, '#ce1126') + R(20, 20, 20, 20, '#002d62') + R(0, 17.2, 40, 5.6, '#fff') + R(17.2, 0, 5.6, 40, '#fff') + `<circle cx="20" cy="20" r="4.4" fill="#fff"/><circle cx="20" cy="20" r="3" fill="#1d7a3a"/><path d="M17.7 18.6h4.6v2.8l-2.3 1.6-2.3-1.6z" fill="#002d62"/><path d="M20 18.6v4.4M17.7 20.7h4.6" stroke="#ce1126" stroke-width=".8"/>`,
    NED: () => stripesH(['#ae1c28', '#fff', '#21468b'], 40 / 3),
    ISR: () => R(0, 0, 40, 40, '#fff') + R(0, 5.5, 40, 4.6, '#0038b8') + R(0, 29.9, 40, 4.6, '#0038b8') + `<g fill="none" stroke="#0038b8" stroke-width="1.7" stroke-linejoin="miter"><polygon points="20,12.2 27,24.2 13,24.2"/><polygon points="20,27.8 27,15.8 13,15.8"/></g>`,
    NIC: () => R(0, 0, 40, 40, '#0067c6') + R(0, 10, 40, 20, '#fff') + `<polygon points="20,13.6 27,26.2 13,26.2" fill="#f6e27a" stroke="#2a7d3a" stroke-width="1.2"/><circle cx="20" cy="22" r="2.2" fill="#e0a000"/><path d="M15.4 24.4q4.6-5 9.2 0" stroke="#0067c6" stroke-width=".9" fill="none"/>`
  };
  const wrap = body => `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="wbcfc"><circle cx="20" cy="20" r="18.4"/></clipPath></defs><g clip-path="url(#wbcfc)">${body}</g><circle cx="20" cy="20" r="18.4" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="20" cy="20" r="19.4" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".9"/></svg>`;
  function svgOf(code) {
    code = String(code || '').replace(/^W_/, '');
    if (code === 'TWN') { try { const t = TEAMS.find(x => x.id === 'TPE'); if (t && t.icon) return t.icon; } catch (e) { } }
    const f = F[code]; if (f) return wrap(f());
    return wrap(R(0, 0, 40, 40, '#445') + `<text x="20" y="25" font-size="12" font-weight="900" text-anchor="middle" fill="#fff">${code}</text>`);
  }
  return { svgOf, codes: Object.keys(F).concat(['TWN']) };
})();
function wbcFlag(code) { return WBC_FLAGS.svgOf(code); }
function wbcChip(t) { return `<span class="wb-chip" style="--c1:${t.c1};--c2:${t.cap}"><i class="wb-fl">${wbcFlag(t.code)}</i>${t.code}</span>`; }
;

/* >>>>>>>>>> FILE: 13zb-wbc.js >>>>>>>>>> */
/* ===== 13zb-wbc.js ｜ WBC 經典賽模式：選國家隊 → 預賽（4 組各 5 隊單循環）→ 八強 → 四強 → 季軍賽／冠軍賽 =====
   入口：主畫面「WBC經典賽模式」按鈕（#tmWbc，在 baseball.html，位於生涯模式下方）→ WBC.open()
   資料：js/13za-wbc-data.js 的 WBC_DATA（2026 WBC 20 隊）。每隊在載入時註冊進 CPBL[id]；開賽時把我方／對手放進 TEAMS[8]／TEAMS[9]（隱藏隊伍，與生涯模式同一套做法）。
   玩家只操控自己國家隊的比賽（真實 3D 比賽），其他場次與「快速模擬」用球隊強度＋隨機（Poisson）算比分。
   結算：js/11-game-flow.js 的 endGame() 會呼叫 WBC.afterEnd(rs)（G.wbc 由 newGame(cfg.wbc) 帶入）；賽程進度存在 localStorage 'cpbl2027.wbc.v1'。
   和局：WBC 沒有和局 → 12 局後仍平手，用強度加權隨機決定勝負並補 1 分（標「突破僵局」）。 */
'use strict';
const WBC = (function () {
  const D = WBC_DATA, KEY = 'cpbl2027.wbc.v1', SLOT_MY = 8, SLOT_OP = 9, KEYS = ['P0', 'P1', 'P2', 'P3', 'P4', 'QF', 'SF', 'BR', 'FN'];
  const DAYN = { P0: '預賽 第1輪', P1: '預賽 第2輪', P2: '預賽 第3輪', P3: '預賽 第4輪', P4: '預賽 第5輪', QF: '八強賽', SF: '四強賽', BR: '季軍賽', FN: '冠軍賽' };
  const $$ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let S = null, sel = null, tab = 'sched', banner = '', opts = { inn: 9 }, showBrk = false, editMode = false, swapSel = null;
  D.TEAMS.forEach(t => { CPBL[t.id] = t.cp; });
  const T = id => D.byId[id], nm = id => T(id).name;
  /* ---------- 球隊強度：進攻＝先發 9 人打擊；防守＝投手（先發前 4＋牛棚前 6）為主、野手守備＋肩力為輔；全部換成 z 分數再轉 30~99 顯示值 ---------- */
  let ST = null;
  const STD = { off: [177.019, 17.344], pit: [63.661, 10.719], fld: [57.271, 6], sp: [64.334, 11.455], bp: [62.839, 10.481], d: 0.744 };      // [平均, 標準差]：off／pit／fld／sp／bp；d＝防守綜合分的標準差
  const styleOf = (o, d) => { const a = (o + d) / 2, g = o - d; return Math.abs(g) < 8 && a >= 74 && Math.min(o, d) >= 68 ? '攻守俱強' : g >= 8 ? '強攻型' : g <= -8 ? '防守型' : a < 50 ? '實力偏弱' : '攻守均衡'; };      // 俱強＝兩項都高且差距小；差距≥8 看偏哪邊；兩項都低＝實力偏弱；其餘＝均衡
  function strength() {
    if (ST) return ST; const raw = {}, pr = r => { const q = pitProf(r); return q.stf * .6 + q.ctl * .25 + q.vel * .15; };
    D.TEAMS.forEach(t => {
      const bq = t.cp.bat.map(r => batProf(r)), off = bq.map(ovrOf).reduce((a, b) => a + b, 0) / 9, fld = bq.reduce((a, q) => a + q.fld * .6 + q.arm * .4, 0) / 9;
      const sp = t.cp.sp.map(pr).sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0) / 4, bp = t.cp.rp.map(pr).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0) / 6;
      raw[t.id] = { off, sp, bp, fld, pit: sp * .55 + bp * .45 };
    });
    const ids = Object.keys(raw), zv = (k, v) => (v - STD[k][0]) / STD[k][1], disp = z => Math.round(Math.max(30, Math.min(99, 60 + 13 * z))); ST = {};
    ids.forEach(i => {      // 固定基準（以調整前 20 隊的平均／標準差定錨），所以調整某一隊不會連帶改變別隊的顯示值
      const r = raw[i], o = zv('off', r.off), d = (.75 * zv('pit', r.pit) + .25 * zv('fld', r.fld)) / STD.d, off = disp(o), def = disp(d);
      ST[i] = { zo: o, zp: d, zd: d, off, def, pit: disp(zv('pit', r.pit)), sp: disp(zv('sp', r.sp)), bp: disp(zv('bp', r.bp)), fld: disp(zv('fld', r.fld)), ovr: Math.round((off + def) / 2), style: styleOf(off, def), raw: r };
    });
    return ST;
  }
  const mu = (a, b) => 4.3 * Math.exp(.17 * strength()[a].zo - .17 * strength()[b].zd);
  const pois = l => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }, gam = () => { let s = 0; for (let i = 0; i < 5; i++) s -= Math.log(1 - Math.random()); return s / 5; };
  function simScore(a, h) {      // a=客隊 h=主隊 → {sa,sh,ex}
    const ma = mu(a, h), mh = mu(h, a); let sa = pois(ma * gam()), sh = pois(mh * gam()), ex = 0;
    while (sa === sh && ex < 10) { ex++; sa += pois(ma / 9 * 1.5 * gam()); sh += pois(mh / 9 * 1.5 * gam()); }
    if (sa === sh) { if (Math.random() < ma / (ma + mh)) sa++; else sh++; ex++; }
    return { sa, sh, ex };
  }
  /* ---------- 賽程 ---------- */
  function roundRobin(ids) { const l = ids.slice(); l.push(null); const n = l.length, rounds = []; for (let r = 0; r < n - 1; r++) { const m = []; for (let i = 0; i < n / 2; i++) { const a = l[i], b = l[n - 1 - i]; if (a && b) m.push(r % 2 ? { a: b, h: a } : { a, h: b }); } rounds.push(m); l.splice(1, 0, l.pop()); } return rounds; }
  function newState(my, inn) {
    const s = { v: 1, my, inn, k: 0, games: [], out: false, done: false, final: null, log: [], pools: JSON.parse(JSON.stringify(D.POOLS)) };      // pools：這一屆的分組（隨機或玩家調整後的），存檔一起保存
    for (const p in D.POOLS) roundRobin(D.POOLS[p]).forEach((m, r) => m.forEach((g, i) => s.games.push({ id: 'P' + p + r + i, k: 'P' + r, pool: p, a: g.a, h: g.h, done: false })));
    return s;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const loadRaw = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!(o && o.v === 1 && T(o.my))) return null; if (o.out && !o.done && o.games.some(g => !g.done && (g.a === o.my || g.h === o.my))) o.out = false; return o; } catch (e) { return null; } };      // 舊版 bug 存檔：還有我的比賽沒打卻 out=true → 修回 false
  const load = () => { const o = loadRaw(); if (o && o.pools) D.setPools(o.pools); return o; };      // 讀回進行中的大賽時，分組也一併還原
  const wipe = () => { try { localStorage.removeItem(KEY); } catch (e) { } };
  const dayGames = () => S.games.filter(g => g.k === KEYS[S.k]), myGame = () => dayGames().find(g => !g.done && (g.a === S.my || g.h === S.my));
  const win = g => g.sa > g.sh ? g.a : g.h, lose = g => g.sa > g.sh ? g.h : g.a;
  /* 預賽名次：勝場 → 同勝場者互相對戰勝場 → 得失分差 → 總得分 → 球隊強度 */
  function standings(pool) {
    const ids = D.POOLS[pool], rows = ids.map(id => ({ id, w: 0, l: 0, rs: 0, ra: 0 })), by = {}; rows.forEach(r => { by[r.id] = r; });
    const gs = S.games.filter(g => g.pool === pool && g.done);
    gs.forEach(g => { const A = by[g.a], H = by[g.h]; A.rs += g.sa; A.ra += g.sh; H.rs += g.sh; H.ra += g.sa; if (g.sa > g.sh) { A.w++; H.l++; } else { H.w++; A.l++; } });
    const h2h = (id, grp) => gs.filter(g => grp.includes(g.a) && grp.includes(g.h) && win(g) === id).length;
    rows.sort((x, y) => y.w - x.w);
    const out = []; for (let i = 0; i < rows.length;) { let j = i; while (j < rows.length && rows[j].w === rows[i].w) j++; const grp = rows.slice(i, j), ids2 = grp.map(r => r.id); grp.sort((x, y) => h2h(y.id, ids2) - h2h(x.id, ids2) || (y.rs - y.ra) - (x.rs - x.ra) || y.rs - x.rs || strength()[y.id].ovr - strength()[x.id].ovr); out.push(...grp); i = j; }
    return out;
  }
  const poolDone = p => S.games.filter(g => g.pool === p).every(g => g.done);
  function setRes(g, sa, sh, ex) { g.sa = sa; g.sh = sh; g.ex = ex || 0; g.done = true; }
  function mk(k, id, a, h) { S.games.push({ id, k, a, h, done: false }); }
  function enterStage() {      // 進入新階段時產生對戰表
    const k = KEYS[S.k];
    if (k === 'QF') {
      const q = {}; for (const p in D.POOLS) q[p] = standings(p).slice(0, 2).map(r => r.id);
      mk('QF', 'QF1', q.A[0], q.B[1]); mk('QF', 'QF2', q.C[0], q.D[1]); mk('QF', 'QF3', q.B[0], q.A[1]); mk('QF', 'QF4', q.D[0], q.C[1]);
      if (!S.games.some(g => g.k === 'QF' && (g.a === S.my || g.h === S.my))) S.out = true;
    } else if (k === 'SF') { const w = n => win(S.games.find(g => g.id === n)); mk('SF', 'SF1', w('QF1'), w('QF2')); mk('SF', 'SF2', w('QF3'), w('QF4')); }
    else if (k === 'BR') { const l = n => lose(S.games.find(g => g.id === n)); mk('BR', 'BR', l('SF1'), l('SF2')); }
    else if (k === 'FN') { const w = n => win(S.games.find(g => g.id === n)); mk('FN', 'FN', w('SF1'), w('SF2')); }
  }
  function advance() {      // 本日全部打完 → 進入下一階段
    while (!S.done && dayGames().every(g => g.done)) {
      const k = KEYS[S.k];
      if (k === 'SF') { S.games.filter(g => g.k === 'SF').forEach(g => { if (lose(g) === S.my) S.sfLoss = true; }); }
      if (k === 'QF') S.games.filter(g => g.k === 'QF').forEach(g => { if (lose(g) === S.my) S.out = true; });
      if (k === 'BR' && S.games.some(g => g.k === 'BR' && (g.a === S.my || g.h === S.my))) S.out = true;      // 只有我打了季軍賽才算止步；已晉級冠軍賽的隊伍不能被標成淘汰（原 bug：無條件 out=true）
      if (k === 'FN') { const f = S.games.find(g => g.id === 'FN'), b = S.games.find(g => g.id === 'BR'); S.final = [win(f), lose(f), win(b), lose(b)]; S.done = true; break; }
      S.k++; enterStage();
    }
    fixOut(); save();
  }
  function fixOut() { if (S.done) return; const left = S.games.some(g => !g.done && (g.a === S.my || g.h === S.my)); if (S.out && left) S.out = false; }      // 還有我的比賽沒打 → 不可能是淘汰
  function simDay() { dayGames().filter(g => !g.done && g.a !== S.my && g.h !== S.my).forEach(g => { const r = simScore(g.a, g.h); setRes(g, r.sa, r.sh, r.ex); }); advance(); }
  function simMine() { const g = myGame(); if (!g) return null; const r = simScore(g.a, g.h); setRes(g, r.sa, r.sh, r.ex); return g; }
  /* ---------- 開賽（真實 3D 比賽） ---------- */
  function badge(t) { return wbcFlag(t.code); }
  function defOf(t) { return Object.assign({}, TEAMS[0], { id: t.id, name: t.name, short: t.name, card: t.name, c1: t.c1, c2: t.c2, cap: t.cap, home: '', dome: false, hidden: true, icon: badge(t) }); }
  let CFG0 = null;
  function launch(g) {
    const meHome = g.h === S.my, me = T(S.my), op = T(meHome ? g.a : g.h);
    TEAMS[SLOT_MY] = defOf(me); TEAMS[SLOT_OP] = defOf(op);
    if (!CFG0) CFG0 = Object.assign({}, CFG);
    Object.assign(CFG, { H: meHome ? SLOT_MY : SLOT_OP, A: meHome ? SLOT_OP : SLOT_MY, ctl: meHome ? 0 : 1, ord: meHome ? 1 : 0, inn: S.inn, lv: 1, abs: 1, evt: 0, ace: 0, pn: 0, easy: 0, park: g.pool ? D.PARK[g.pool] : D.PARK.K, night: -1, wx: 1 });
    syncCfg(); hide(); $$('title').classList.add('hide'); $$('menu').classList.add('hide'); $$('lineup').classList.add('hide');
    try { sndInit(); bgmScene('wbcGame'); } catch (e) { }      // WBC 比賽專屬背景音樂
    newGame(Object.assign({}, CFG, { edit: [null, null], ace: 0, wbc: { gid: g.id } }));
  }
  function restoreCfg() { if (CFG0) { Object.assign(CFG, CFG0); CFG0 = null; } try { syncCfg(); } catch (e) { } }
  function afterEnd(rs) {      // 真實比賽打完（由 endGame 呼叫）
    const gid = G.wbc && G.wbc.gid, g = S && S.games.find(x => x.id === gid); if (!g || g.done) return;
    const sc = G.score.slice(), aId = G.teams[0].id; let sa = aId === g.a ? sc[0] : sc[1], sh = aId === g.a ? sc[1] : sc[0], ex = 0;
    if (G.forfeit >= 0) { const loserId = G.teams[G.forfeit].id; if (loserId === g.a) { sa = Math.min(sa, sh - 1 < 0 ? 0 : sh - 1); if (sa >= sh) sh = sa + 1; } else { if (sh >= sa) sa = sh + 1; } }
    if (sa === sh) { const ma = mu(g.a, g.h), mh = mu(g.h, g.a); if (Math.random() < ma / (ma + mh)) sa++; else sh++; ex = 1; }
    setRes(g, sa, sh, ex); const mine = win(g) === S.my; banner = `${DAYN[g.k]}：${nm(g.a)} ${g.sa} － ${g.sh} ${nm(g.h)}（${mine ? '勝' : '敗'}）${g.ex ? '　※突破僵局判定' : ''}`;
    try { recReal(g); } catch (e) { console.error(e); }
    restoreCfg(); simDay(); showBrk = true;
    const hb = $$('homeBtn'), ab = $$('againBtn'); if (ab) ab.style.display = 'none';
    if (hb) { hb.textContent = S.done ? '🏆 查看大賽結果' : '▶ 回到經典賽'; hb.onclick = () => { leaveGame(); open(true); }; }
    if (rs) { const n = document.createElement('div'); n.className = 'wb-resnote'; n.textContent = (S.out && !S.done ? '你的球隊已結束本屆旅程。' : S.done ? '大賽已經結束！' : '其餘場次已自動模擬完畢。'); rs.querySelector('.rbox') && rs.querySelector('.rbox').appendChild(n); }
  }
  function recReal(g) {      // 親自打的 3D 比賽：把我方打者的真實 ab／h／hr／rbi 記起來（頒獎的 MVP／全壘打王等會併入）
    const mt = G.teams.find(t => t.id === S.my); if (!mt || !mt.lineup) return; const R = S.real && S.real.team === S.my ? S.real : (S.real = { team: S.my, n: 0, bat: {} }); R.n++;
    mt.lineup.forEach(p => { if (!p || !p.st || p.isPitcherBat) return; const o = R.bat[p.name] || (R.bat[p.name] = { ab: 0, h: 0, hr: 0, rbi: 0 }); o.ab += p.st.ab | 0; o.h += p.st.h | 0; o.hr += p.st.hr | 0; o.rbi += p.st.rbi | 0; });
  }
  let leaving = false;
  function leaveGame() { G.wbc = null; leaving = true; try { quitToMenu(); } catch (e) { } leaving = false; $$('menu').classList.add('hide'); $$('result').classList.add('hide'); $$('hud').classList.add('hide'); G.mode = 'title'; try { CAMC.mode = 'title'; } catch (e) { } restoreCfg(); }
  /* ---------- 畫面 ---------- */
  const dlg = () => $$('wbcDlg'), hide = () => dlg().classList.add('hide'), show = () => dlg().classList.remove('hide');
  const stars = n => { const k = Math.max(1, Math.min(5, Math.round((n - 40) / 11))); return '★'.repeat(k) + '☆'.repeat(5 - k); };
  const chip = id => wbcChip(T(id));
  function selectHTML() {
    const sv = loadRaw(), st = strength(); let h = `<div class="wb-top"><button class="wb-btn ghost" data-a="back">← 主畫面</button><div class="wb-ttl"><b>WBC 經典賽</b><small>2026 WORLD BASEBALL CLASSIC　20 隊・4 組預賽・單淘汰</small></div><span></span></div>`;
    if (sv) h += `<div class="wb-resume"><span>偵測到進行中的大賽：<b>${esc(nm(sv.my))}</b>（${DAYN[KEYS[sv.k]] || '已結束'}）</span><button class="wb-btn go" data-a="resume">▶ 繼續大賽</button></div>`;
    h += `<div class="wb-tools"><button class="wb-btn" data-a="shuffle">🎲 重新隨機分組</button><button class="wb-btn" data-a="official">↺ 還原官方分組</button><button class="wb-btn${editMode ? ' go' : ''}" data-a="editpool">⇄ 調整分組：${editMode ? '開（點兩隊互換）' : '關'}</button></div>`;
    h += `<div class="wb-pools">`;
    for (const p in D.POOLS) h += `<div class="wb-pool"><h3>${p} 組<small>${D.POOL_VENUE[p]}</small></h3>${D.POOLS[p].map(id => `<button class="wb-team${sel === id ? ' on' : ''}${swapSel === id ? ' sw' : ''}" data-a="${editMode ? 'swap' : 'pick'}" data-id="${id}" style="--c1:${T(id).c1};--c2:${T(id).cap}"><i>${wbcFlag(T(id).code)}</i><b>${esc(T(id).name)}${sel === id && !editMode ? '<span class="wb-my">✔ 我的隊伍</span>' : ''}</b><em class="wb-mini" title="${st[id].style}"><u><s>攻</s><span><span class="f" style="width:${st[id].off}%"></span></span><strong>${st[id].off}</strong></u><u class="d"><s>守</s><span><span class="f" style="width:${st[id].def}%"></span></span><strong>${st[id].def}</strong></u></em></button>`).join('')}</div>`;
    h += `</div><div class="wb-detail">`;
    if (editMode) h += `<p class="wb-hint">調整分組：先點一支球隊，再點另一支球隊，兩隊就會互換組別（每組固定 5 隊）。調整完請關閉「調整分組」再選你的球隊。</p>`;
    else if (!sel) h += `<p class="wb-hint">分組每次進來都會重新隨機；可按「調整分組」自行對調。請選擇你要帶領的國家隊（每組取前兩名晉級八強）</p>`;
    else {
      const t = T(sel), s = st[sel], bats = t.cp.bat.concat(t.cp.bench).slice().sort((x, y) => ovrOf(batProf(y)) - ovrOf(batProf(x))).slice(0, 3).map(b => b.n), ps = t.cp.sp.slice().sort((x, y) => { const f = r => { const q = pitProf(r); return q.stf * .6 + q.ctl * .25 + q.vel * .15; }; return f(y) - f(x); }).slice(0, 2).map(p => p.n), cl = t.cp.rp[t.cp.rp.length - 1].n;
      const bar = (l, v, c) => `<div class="wb-bar${c ? ' ' + c : ''}"><span>${l}</span><div><i style="width:${v}%"></i></div><b>${v}</b></div>`;
      h += `<div class="wb-dh" style="--c1:${t.c1};--c2:${t.cap}"><div class="wb-big">${badge(t)}</div><div><h2>${esc(t.name)}<small>${esc(t.en)}　${t.pool} 組</small></h2><span class="wb-mytag">✔ 你選擇的隊伍</span><p>總教練：${esc(t.mgr)}　名單 ${t.cp.bat.length + t.cp.bench.length + t.cp.sp.length + t.cp.rp.length} 人</p></div></div><div class="wb-style" data-s="${s.style}"><b>${s.style}</b><span>${stars(s.ovr)}</span></div>${bar('綜合戰力', s.ovr)}${bar('⚔ 進攻', s.off, 'o')}${bar('🛡 防守', s.def, 'd')}<div class="wb-sub2">${bar('先發投手', s.sp)}${bar('牛棚', s.bp)}${bar('野手守備', s.fld)}</div><p class="wb-key">🔥 打線代表：${bats.map(esc).join('、')}<br>⚾ 先發王牌：${ps.map(esc).join('、')}　🧯 終結者：${esc(cl)}</p>`;
      h += `<div class="wb-opt">比賽局數：${[3, 5, 9].map(n => `<button class="wb-pill${opts.inn === n ? ' on' : ''}" data-a="inn" data-n="${n}">${n} 局</button>`).join('')}</div><button class="wb-btn go big" data-a="start">開始經典賽 ▶</button>`;
    }
    return h + `</div>`;
  }
  function gameRow(g, hl) {
    const mine = g.a === S.my || g.h === S.my; return `<div class="wb-g${mine ? ' me' : ''}${hl ? ' hl' : ''}">${chip(g.a)}<span class="n">${esc(nm(g.a))}</span><b class="s">${g.done ? g.sa : '–'}</b><i>:</i><b class="s">${g.done ? g.sh : '–'}</b><span class="n r">${esc(nm(g.h))}</span>${chip(g.h)}${g.ex ? '<em title="突破僵局">延</em>' : ''}</div>`;
  }
  function hubHTML() {
    const t = T(S.my); let h = `<div class="wb-top"><button class="wb-btn ghost" data-a="back">← 主畫面</button><div class="wb-ttl"><b>${esc(t.name)}　<small>${S.done ? '大賽結束' : DAYN[KEYS[S.k]]}</small></b><small>WBC 經典賽・${S.inn} 局制</small></div><button class="wb-btn ghost" data-a="reset">重選球隊</button></div>`;
    if (banner) h += `<div class="wb-banner">${esc(banner)}</div>`;
    if (S.done) return h + finalHTML();
    const mg = myGame(), k = KEYS[S.k];
    h += `<div class="wb-next">`;
    if (mg) { const meHome = mg.h === S.my, opId = meHome ? mg.a : mg.h; h += `<div class="wb-nh">${DAYN[k]}${mg.pool ? '　' + mg.pool + ' 組・' + D.POOL_VENUE[mg.pool] : '　台北大巨蛋'}</div><div class="wb-vs">${gameRow(mg, true)}</div><p class="wb-sub">對手戰力 ${stars(strength()[opId].ovr)}　${meHome ? '你是主場（後攻）' : '你是客場（先攻）'}</p><div class="wb-acts"><button class="wb-btn go" data-a="play">▶ 親自出戰</button><button class="wb-btn" data-a="simone">⚡ 模擬本場</button><button class="wb-btn" data-a="simnext">⏩ 模擬到我的下一場</button><button class="wb-btn" data-a="brk">📊 晉級樹狀圖</button></div>`; }
    else if (S.out) h += `<div class="wb-nh">${S.sfLoss ? '季軍賽已打完，你的賽程結束' : '你的球隊已止步於此'}</div><p class="wb-sub">可以繼續模擬，看看誰會捧起冠軍。</p><div class="wb-acts"><button class="wb-btn" data-a="simday">⏩ 模擬下一日</button><button class="wb-btn go" data-a="simend">⏭ 模擬到大賽結束</button></div>`;
    else h += `<div class="wb-nh">${DAYN[k]}・本隊輪空</div><p class="wb-sub">預賽每隊只打 4 場，今天休息。</p><div class="wb-acts"><button class="wb-btn go" data-a="simday">⏩ 進行下一日</button></div>`;
    h += `</div><div class="wb-tabs">${[['sched', '賽程'], ['stand', '積分榜'], ['ko', '晉級樹狀圖']].map(x => `<button class="${tab === x[0] ? 'on' : ''}" data-a="tab" data-t="${x[0]}">${x[1]}</button>`).join('')}</div><div class="wb-body">`;
    if (tab === 'sched') {
      const mine = S.games.filter(g => g.a === S.my || g.h === S.my); h += `<h4>我的賽程</h4>` + mine.map(g => `<div class="wb-row"><span class="d">${DAYN[g.k]}</span>${gameRow(g)}</div>`).join('') + `<h4>本日全部賽事</h4>` + (dayGames().map(g => gameRow(g)).join('') || '<p class="wb-sub">—</p>');
    } else if (tab === 'stand') {
      for (const p in D.POOLS) { const rows = standings(p), fin = poolDone(p); h += `<table class="wb-tb"><caption>${p} 組　<small>${D.POOL_VENUE[p]}</small></caption><tr><th></th><th>球隊</th><th>勝</th><th>敗</th><th>得</th><th>失</th><th>差</th></tr>${rows.map((r, i) => `<tr class="${r.id === S.my ? 'me' : ''}${fin && i < 2 ? ' up' : ''}"><td>${i + 1}</td><td>${chip(r.id)} ${esc(nm(r.id))}</td><td>${r.w}</td><td>${r.l}</td><td>${r.rs}</td><td>${r.ra}</td><td>${r.rs - r.ra > 0 ? '+' : ''}${r.rs - r.ra}</td></tr>`).join('')}</table>`; }
      h += `<p class="wb-sub">每組前兩名晉級八強。同勝場時依序比：相互對戰、得失分差、總得分。</p>`;
    } else {
      h += pathHTML() + `<div class="bk-scroll">${bracketHTML(false)}</div>`;
    }
    return h + `</div>`;
  }

  /* ---------- 晉級樹狀圖（每場打完自動跳出；勝者高亮、連線描繪、晉級隊伍飛入下一輪格子） ---------- */
  const SEEDS = { QF1: ['A1', 'B2'], QF2: ['C1', 'D2'], QF3: ['B1', 'A2'], QF4: ['D1', 'C2'] }, SRC = { SF1: [['W', 'QF1'], ['W', 'QF2']], SF2: [['W', 'QF3'], ['W', 'QF4']], BR: [['L', 'SF1'], ['L', 'SF2']], FN: [['W', 'SF1'], ['W', 'SF2']] };
  const GN = { QF1: '八強 ①', QF2: '八強 ②', QF3: '八強 ③', QF4: '八強 ④', SF1: '四強 ①', SF2: '四強 ②', BR: '季軍賽', FN: '冠軍賽' }, gById = id => S.games.find(g => g.id === id);
  function slot(gid, i) {      // 某場比賽第 i 側（0 客／1 主）是誰；未決定時回傳說明文字（預賽中顯示「暫定」）
    const g = gById(gid); if (g) return { id: i ? g.h : g.a };
    if (SEEDS[gid]) { const sd = SEEDS[gid][i], pl = sd[0], n = +sd[1], rows = standings(pl); return { id: S.games.some(x => x.pool === pl && x.done) ? rows[n - 1].id : null, proj: true, label: pl + ' 組第' + n + '名' }; }
    const a = SRC[gid][i], sg = gById(a[1]); if (sg && sg.done) return { id: a[0] === 'W' ? win(sg) : lose(sg) };
    return { id: null, label: (a[0] === 'W' ? '' : '敗者 ') + GN[a[1]] + (a[0] === 'W' ? ' 勝者' : '') };
  }
  function bracketHTML(anim) {
    const seen = new Set(S.seen || []), fresh = [], isNew = k => { if (!anim || seen.has(k)) return false; fresh.push(k); return true; }, myNext = myGame();
    const card = gid => {
      const g = gById(gid), fr = g && g.done && isNew('R:' + gid), cur = myNext && myNext.id === gid;
      const rows = [0, 1].map(i => {
        const sl = slot(gid, i); if (!sl.id) return `<div class="bk-t empty"><span>${esc(sl.label)}</span></div>`;
        const w = g && g.done && ((i === 0) === (g.sa > g.sh)), l = g && g.done && !w, land = !sl.proj && isNew('L:' + gid + ':' + i + ':' + sl.id);
        return `<div class="bk-t${w ? ' win' : ''}${l ? ' lose' : ''}${sl.id === S.my ? ' me' : ''}${sl.proj ? ' proj' : ''}${land ? ' land' : ''}">${chip(sl.id)}<span>${esc(nm(sl.id))}${sl.proj ? '<em>暫定</em>' : ''}</span><b>${g && g.done ? (i ? g.sh : g.sa) : ''}</b></div>`;
      }).join('');
      return `<div class="bk-m${fr ? ' fresh' : ''}${cur ? ' cur' : ''}" id="bk-${gid}"><small>${GN[gid]}${g && g.ex ? '　延' : ''}</small>${rows}</div>`;
    };
    const h = `<div class="bk"><div class="bk-col l1"><div class="bk-con"></div>${card('QF1')}${card('QF2')}</div><div class="bk-col l2">${card('SF1')}</div><div class="bk-col c"><div class="bk-tro">🏆</div>${card('FN')}<div class="bk-bz">${card('BR')}</div></div><div class="bk-col r2">${card('SF2')}</div><div class="bk-col r1"><div class="bk-con"></div>${card('QF3')}${card('QF4')}</div></div>`;
    if (anim && fresh.length) { S.seen = (S.seen || []).concat(fresh); save(); }
    return h;
  }
  function cands(gid) { const g = gById(gid); if (g && g.done) return [win(g)]; return [slot(gid, 0).id, slot(gid, 1).id].filter(Boolean); }
  function pathHTML() {      // 我的晉級之路：下一場對手＋若晉級後可能遇到的對手
    if (S.done) return ''; if (S.out) return `<div class="bk-path out">你的球隊已止步，可繼續觀看其他隊伍的晉級。</div>`;
    const k = KEYS[S.k], names = a => a.length ? a.map(id => esc(nm(id))).join('／') : '待定';
    if (k[0] === 'P') {
      const pl = T(S.my).pool, rows = standings(pl), pos = rows.findIndex(r => r.id === S.my) + 1, left = S.games.filter(g => !g.done && (g.a === S.my || g.h === S.my)), g = left[0];
      return `<div class="bk-path">預賽 ${pl} 組目前第 <b>${pos}</b> 名（前 2 名晉級八強）・還剩 ${left.length} 場${g ? '・下一場對手：<b>' + esc(nm(g.a === S.my ? g.h : g.a)) + '</b>' : ''}</div>`;
    }
    const mg = S.games.find(g => !g.done && (g.a === S.my || g.h === S.my)); if (!mg) return '';
    const nxt = { QF1: 'QF2', QF2: 'QF1', QF3: 'QF4', QF4: 'QF3' };
    let t = `<div class="bk-path">${GN[mg.id]}：對手 <b>${names([mg.a === S.my ? mg.h : mg.a])}</b>`;
    if (nxt[mg.id]) t += `<br>若晉級四強：對上 <b>${names(cands(nxt[mg.id]))}</b>（${GN[nxt[mg.id]]}勝者）`;
    if (mg.id[0] === 'Q' || mg.id === 'SF1' || mg.id === 'SF2') { const other = (mg.id === 'SF1' || mg.id === 'QF1' || mg.id === 'QF2') ? 'SF2' : 'SF1'; t += `<br>若進決賽：對上 <b>${names(cands(other))}</b>（${GN[other]}勝者）`; }
    return t + '</div>';
  }
  function poolsMini() {
    if (KEYS[S.k][0] !== 'P') return ''; let h = '<div class="bk-pools">';
    for (const p in D.POOLS) h += `<div><b>${p} 組</b>${standings(p).map((r, i) => `<div class="${i < 2 ? 'up' : ''}${r.id === S.my ? ' me' : ''}">${i + 1} ${chip(r.id)} <span>${esc(nm(r.id))}</span><em>${r.w}-${r.l}</em></div>`).join('')}</div>`;
    return h + '</div>';
  }
  function overlayHTML() {
    return `<div class="wb-ov"><div class="wb-ovi"><div class="wb-ovh"><b>🏟 晉級樹狀圖</b>${banner ? '<span>' + esc(banner) + '</span>' : ''}</div>${pathHTML()}<div class="bk-scroll">${bracketHTML(true)}</div>${poolsMini()}<div class="wb-acts"><button class="wb-btn go" data-a="brkclose">${S.done ? '🏆 查看大賽結果' : '繼續 ▶'}</button></div></div></div>`;
  }
  function finalHTML() {
    const f = S.final, lab = ['🥇 冠軍', '🥈 亞軍', '🥉 季軍', '殿軍'], pos = f.indexOf(S.my);
    return `<div class="wb-final"><div class="wb-trophy">🏆</div><h2>${esc(nm(f[0]))} 奪下冠軍！</h2><p class="wb-sub">${pos === 0 ? '恭喜！你帶領 ' + esc(nm(S.my)) + ' 登上世界之巔！' : pos > 0 ? esc(nm(S.my)) + ' 最終名列' + lab[pos] : esc(nm(S.my)) + ' 止步於' + (S.games.some(g => g.k === 'QF' && (g.a === S.my || g.h === S.my)) ? '八強' : '預賽')}</p><div class="wb-podium">${f.map((id, i) => `<div class="${id === S.my ? 'me' : ''}"><span>${lab[i]}</span>${chip(id)} <b>${esc(nm(id))}</b></div>`).join('')}</div><div class="wb-acts"><button class="wb-btn go" data-a="cer">🎖 觀看頒獎典禮</button><button class="wb-btn" data-a="again">再玩一次</button><button class="wb-btn" data-a="back">返回主畫面</button></div></div><div class="wb-body">${S.awards && typeof WBC_CER !== 'undefined' ? WBC_CER.listHTML(S.awards, D) : ''}${['QF', 'SF', 'BR', 'FN'].map(k => `<h4>${DAYN[k]}</h4>` + S.games.filter(g => g.k === k).map(g => gameRow(g)).join('')).join('')}</div>`;
  }
  function render() { dlg().innerHTML = `<div class="wb-wrap">${S ? hubHTML() : selectHTML()}</div>` + (S && showBrk ? overlayHTML() : ''); const w = dlg().firstChild; if (w) w.scrollTop = 0; }
  function open(keep) {      // keep=true：直接回到進行中的大賽畫面
    try { sndInit(); } catch (e) { } $$('title').classList.add('hide'); show(); try { bgmScene('wbcMenu'); } catch (e) { }      // WBC 選單專屬背景音樂
    if (!keep) { S = null; banner = ''; showBrk = false; editMode = false; swapSel = null; D.randomPools(); }      // 每次進入 WBC 都重新隨機分組
    if (keep && !S) S = load(); render();
  }
  function startCeremony() {      // 大賽結束 → 頒獎典禮（冠亞季軍全員上台）→ 結尾詢問是否回主畫面
    if (!S || !S.done || typeof WBC_CER === 'undefined') return false; S.cer = true; save(); try { bgmScene('victory'); } catch (e) { }      // 頒獎典禮改播「冠軍之夜」
    WBC_CER.play({ S, D, save, onHome: () => { toTitle(); }, onStay: () => { try { bgmScene('wbcMenu'); } catch (e) { } showBrk = false; render(); } }); return true;
  }
  function toTitle() { try { bgmSceneEnd(); } catch (e) { } hide(); $$('title').classList.remove('hide'); G.mode = 'title'; try { CAMC.mode = 'title'; } catch (e) { } }
  function act(a, el) {
    if (a === 'back') return toTitle();
    if (a === 'shuffle') { D.randomPools(); swapSel = null; return render(); }
    if (a === 'official') { D.setPools(D.OFFICIAL); swapSel = null; return render(); }
    if (a === 'editpool') { editMode = !editMode; swapSel = null; return render(); }
    if (a === 'swap') {
      const id = el.dataset.id; if (!swapSel) { swapSel = id; return render(); } if (swapSel === id) { swapSel = null; return render(); }
      const m = JSON.parse(JSON.stringify(D.POOLS)); let pa, ia, pb, ib; for (const g in m) { m[g].forEach((x, i) => { if (x === swapSel) { pa = g; ia = i; } if (x === id) { pb = g; ib = i; } }); }
      m[pa][ia] = id; m[pb][ib] = swapSel; D.setPools(m); swapSel = null; return render();
    }
    if (a === 'pick') { sel = el.dataset.id; return render(); }
    if (a === 'inn') { opts.inn = +el.dataset.n; return render(); }
    if (a === 'start') { if (!sel) return; showBrk = false; wipe(); S = newState(sel, opts.inn); banner = ''; save(); return render(); }
    if (a === 'resume') { S = load(); banner = ''; showBrk = false; return render(); }
    if (a === 'reset') { if (confirm('放棄目前進度、重新選擇球隊？')) { wipe(); S = null; sel = null; banner = ''; editMode = false; swapSel = null; D.randomPools(); render(); } return; }
    if (a === 'again') { showBrk = false; wipe(); S = null; sel = null; banner = ''; editMode = false; swapSel = null; D.randomPools(); return render(); }
    if (a === 'brk') { showBrk = true; return render(); }
    if (a === 'brkclose') { const first = S && S.done && !S.cer; showBrk = false; render(); if (first) startCeremony(); return; }
    if (a === 'cer') { showBrk = false; return startCeremony(); }
    if (a === 'tab') { tab = el.dataset.t; return render(); }
    if (a === 'play') { const g = myGame(); if (g) launch(g); return; }
    if (a === 'simone') { const g = simMine(); if (g) { banner = `${DAYN[g.k]}：${nm(g.a)} ${g.sa} － ${g.sh} ${nm(g.h)}（${win(g) === S.my ? '勝' : '敗'}）${g.ex ? '　※延長／突破僵局' : ''}`; simDay(); showBrk = true; } return render(); }
    if (a === 'simday') { simDay(); banner = ''; showBrk = true; return render(); }
    if (a === 'simnext') { simMine(); simDay(); banner = ''; let n = 0; while (!S.done && !S.out && !myGame() && n++ < 20) simDay(); showBrk = true; return render(); }
    if (a === 'simend') { let n = 0; while (!S.done && n++ < 20) simDay(); banner = ''; showBrk = true; return render(); }
  }
  /* ---------- 初始化：按鈕與事件 ---------- */
  function init() {
    const d = dlg(); if (!d) return; d.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el) act(el.dataset.a, el); });
    const b = $$('tmWbc'); if (b) b.onclick = () => open(false);
    const sv = $$('btnSave'); if (sv) { const old = sv.onclick; sv.onclick = function (e) { if (G && G.wbc) { try { toast('WBC 經典賽比賽中不能存檔（賽程進度會自動保存）'); } catch (_) { } return; } return old && old.call(this, e); }; }
  }
  init();
  try { const _q = quitToMenu; quitToMenu = function () { const r = _q.apply(this, arguments); if (!leaving) { try { bgmSceneEnd(); } catch (e) { } } return r; }; } catch (e) { }      // 比賽中途直接退出 → 換回玩家原本的曲子
  return { open, afterEnd, startCeremony, _t: { simMine, simScore, standings, roundRobin, newState, strength, enterStage, advance, simDay, setS: s => { S = s; }, getS: () => S, mu } };
})();
;
