# 魔術師 V2 — Gemini / GPT / Claude 制作引き継ぎ

状態: NOT_APPROVED。正式ゲーム素材・戦闘処理は変更しない。

## 確認済み
- 原画 assets/characters/イラスト131.png, SHA256 72951500683f06d83da90f2a4d4406c0bab9566c673633f93364e5397d4e279c。
- Gemini の実動作データ run 46387391387（既存データ再利用。今回新規API呼び出しなし）。
- PhotoCraft PR #890 / run 46449199306。5レイヤーの native/PSD/PSB 保存・再読み込み、可視画素差0。
- V2 PR #891 / run 46449801869、固定コミット 55cefe5c0612e061229641d4661d71d154d10af7。
- VectorCraft PR #892 / run 46451109777、固定コミット 426fda147b3d7a45bf10ce2203efc97f993cd83e。3属性、48フレーム・24fps、開始/終了透明。
- V2の透明欠け代理指標 A 29→0、B 109→52→0。顔保護画素変化0。振幅低下で両候補の動作が小さい。美術評価は未承認。

## 次の共同制作（Gemini への入力仕様）
実行前に無料利用枠/追加課金なしを実行者が確認する。未確認の場合は API 呼び出しを行わない。既存の秘密情報は出力・保存しない。
入力: 原画、V2の各 rig.json / layers.json / contact.png / quality.json、既存 Gemini 動作データ、data/characters.js の mage 定義。元絵に描かれている黄色の光と追加VFXは別扱い。

依頼: 7可視領域の実際の境界を分析し、顔を変えず詠唱と発動が明確になる動作案を設計する。隠れた部分は勝手に描画せず、必要箇所を候補マスクとして示す。
JSON のみ:
- schema_version: 1
- motions: chant/cast/recovery の区間を 0..47 の整数フレームで指定
- parts: 既存の部品名・親名、pivot [x,y] (595x663 内)、angle_deg (-15..15)、offset_px (各 -30..30)、delay_frames (0..12)
- keyframes: frame (0..47)、part、angle_deg、offset_px、scale (0.9..1.1)
- hidden_fill: 部品名・境界座標・必要性・保護領域
- review: 根拠と不確実性
- 0/47 は中立姿勢。親子循環・未定義名・NaN・重複・範囲外を拒否。任意コード、コマンド、外部URLは禁止。

GPT: JSON 検証後に可視パーツと必要な補完だけで再レンダリングし、顔保護・境界・透明穴・時間変化・実画像を再確認。数値だけで承認しない。
Claude: 承認後のゲーム統合担当。mage の fire/freeze/thunder のスキル処理を二重起動せず、表示のみ分離。終了/撤退/画面遷移/スキップ/画像失敗時の安全停止を確認する。実機モバイルの性能とメモリ測定は未実施。
