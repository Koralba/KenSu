audio/ ── 遊戲音效與配樂（v2.2.0）

sfx-data.js   104 個音效素材（js/54-sound.js 使用）
其餘 *.js     16 首配樂＋5 段短句（js/55-score.js 使用，用到才載入）
內容是 base64 的音檔，用 file:// 直接開 baseball.html 也能播放。

【來源與授權】全部可用於遊戲，包含商業用途
配樂：本專案原創旋律與編曲。樂器取樣為 MuseScore_General SoundFont
      （MIT 授權，部分取樣為 CC0／公有領域；S. Christian Collins、Frank Wen、Michael Cowgill 等）。
音效：以物理模擬合成，並混入下列 CC0（公有領域）錄音：
      Kenney.nl（impact、rpg-audio）、OpenGameArt CC0 作者群、Freesound／FSD50K 中標示 CC0 的片段、
      SFX Kit by Wyzowl（CC0）、media-cut-workbench-sounds-sfx（CC0）。
      觀眾歡呼為程式合成的人聲疊加，不含任何球場實況錄音。

v2.2.0：配樂重新編曲（進攻組 116 BPM、守備組 104 BPM）；球棒聲改為木頭聲，素材同樣是 CC0 錄音＋合成。

【重新產生】tools/audio-build/（Python＋numpy、scipy、mido、pyloudnorm、ffmpeg、fluidsynth）
