/* 手機：點球員卡展開／收合，5 秒後自動收合；點擊不傳到球場（避免誤揮棒） */
(function () { const k = document.getElementById('koInfo'); if (!k) return; let t = 0;
  k.addEventListener('pointerdown', e => { if (!document.body.classList.contains('mob')) return; e.stopPropagation(); clearTimeout(t); if (k.classList.toggle('kx')) t = setTimeout(() => k.classList.remove('kx'), 5000); }); })();
