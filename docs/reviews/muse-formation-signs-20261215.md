# #1032 重複整理 — KOTAMA-MUSE-20261215
元PR #1032 / head 05e4e32436d1a21f8ebff886a82e5c0fc2c6c489。先行候補 #1053 / head 3189d667f4d4eac2ed5c500107ebdd3db4356904 を正本に固定し、後続の比較用stacked PRとする。#1053が承認・統合されるまでこのPRも統合しない。最終的には最新developmentを対象に再検証・retargetする。
- #1032固有の編成6能力値の符号修正のみを移行。対象行は元PRの修正行と完全一致。
- #1053のformatSignedStatとrecipeEffectTextを再利用、各定義は1個。盾の表示「防御力 +10」を維持。既存計算式・装備・UI構造・セーブ変更なし。
- #1032のPlaywrightテストを移行、期待値を正本ラベルに変更し、編成レンダラーの負数fixtureを追加。
- 元specの意図は上記と元PRを参照。差分範囲: script.js, tools/qa/test-muse-numeric-display.mjs, 本文のみ。
- 構造照合は成功、専用Playwright・正式CIは未実行/未確認。#1053のGPU QAが合格した後に、両候補を統合した状態で再検証。
