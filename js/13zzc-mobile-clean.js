'use strict';
/* v1.5.9 手機／平板整理：上方球員資訊卡預設只顯示精簡兩行（跟電腦版一樣乾淨），點一下卡片展開心情等詳細資訊、再點收起。純 UI。 */
(function () {
  try {
    document.addEventListener('click', function (e) {
      const k = e.target && e.target.closest && e.target.closest('#koInfo'); if (!k || !document.body.classList.contains('mob')) return;
      k.classList.toggle('xp');
    }, true);
  } catch (err) { console.warn('[mobile-clean]', err); }
})();
