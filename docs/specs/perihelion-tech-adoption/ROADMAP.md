# PERIHELION 技術導入ロードマップ（2026-12-13）
正本: [spec.json](spec.json)。状態: ユーザーの広範な導入依頼を受けた親計画。個別の重大設計、実装、実動作、素材採用は未承認/未検証。各後続PRは既存の仕様先行・検査・承認を維持する。

## 出典と差分
- 研究元固定版: https://github.com/ruminotai/perihelion/tree/2739eb7893b7b4b169a8995f67048f9619703cec
- [開発ガイド](https://github.com/ruminotai/perihelion/blob/2739eb7893b7b4b169a8995f67048f9619703cec/docs/development.md)、[LICENSE](https://github.com/ruminotai/perihelion/blob/2739eb7893b7b4b169a8995f67048f9619703cec/LICENSE)。オリジナルコードMIT (Copyright 2026 ruminotai)。外部素材、音声モデル、フォントは別条件。コードの実行・YouTube内容・Astraへの実指示は未確認。今回はコード/素材を取り込まない。技法を独自実装する。
- コタマ調査基準: development aacf7b922617d72bae23b6bc0fe03371801b2fbc。field/field-3d-view.js にThree.js r180、Bloom、出力パス、端末別描画予算、キャッシュ、既存カメラ補間あり。既存LOD方針・GLB監査・インスタンス試作・UI14画面QAの実証記録あり。全層実ゲームLOD/実GPU計測等は未確認。
- 関連未統合PR: #964 手続き地形/VFX、#897 造形ラボ、#901 画像→造形、#997 モバイルロード、#974 遠景カリング、#845 遮蔽、#907 QA、#999/#1004/#1005/#1007/#1009 隔離/権限、#1001 管理、#996 SAM 3D。後続作業開始時に最新差分/実行を照合、競合PRは統合状況に応じ再利用。無断マージしない。

## 実装単位と優先順
| 段階 | 作業・要求ID末尾 | 既存入口 / 研究元 | 次の実装候補・受入証拠 |
| --- | --- | --- | --- |
| P0 | 基準取得・依存/検証 (01,04,10) | docs/LIGHTWEIGHT_QA.md, docs/3d/GLOBAL_3D_LOD_PERFORMANCE_POLICY.md / src/qa.h, performance.inl, timings.h, soak.h, tools/dependencies.cmd | 現行の固定fixture、PC/横スマホ、同一解像度・画質・seed・カメラでbefore、CPU/GPU区別、p50/p95、draw calls、triangles、ロード時間、WebGLエラーと未対応項目を保存。既存CIを重くしない。GPU timer extension不可/disjoint時はnot_checked。 |
| P1a | 手続き造形 (02) | Blender5.3、既存3Dレシピ、#964/#897/#901 / src/mesh.h, variants.inl, finish.inl, fortress.inl, geology.inl, dockyards.inl | F5柱/城装飾またはF3遺跡の既存1素材。固定seed、輪郭/主部品→追加装飾→PBR→LOD候補。元形状保存、同光/視点3方向＋ゲーム視点PNG/GLB、容量・面数・材質、承認前NOT_APPROVED。 |
| P1b | 質感・描画/VFX (03) | field/field-3d-view.js、既存VFXカタログ / src/shaders.h, renderer.h, optics.h, volume.h, fields.h | F2水/F4溶岩/F5霧から1種ずつ、法線・反射・散乱/深度・Bloom・ノイズ・影・被写界深度の必要性を個別A/B。近景の美観と透明合成・低画質・WebGLフォールバック。 |
| P1c | 描画性能 (04) | 既存LOD/インスタンス・GLB監査、#997/#974/#845 / src/renderer.h, performance.inl | 同材質/同形状のセル内バッチ、距離・画面占有率LODとヒステリシス、可視範囲ロード、キャッシュ解放、透過負荷。元の衝突・視界・セーブを維持、GPU/CPU/構造指標を分けて前後比較。 |
| P2a | カメラ・補間 (05) | field/field-3d-view.js、f1-camera-clearance-v6.js / src/motion.h, motionTest.h, clearance.h, routing.inl | 視覚時刻/補間のみを分離、既存ターンや探索移動は変えない。異なる描画周期・壁/床/階段・旋回で不連続とめり込みを検査。 |
| P2b | フォト/図鑑 (06) | 既存Playwright撮影、Blender多方向 / src/photo.inl, photography.h, gallery.inl, tour.inl | 試験画面のみUIなし撮影、構図・対象・解像度、4Kは上限確認、PNG実decode、退出時カメラ/UI/セーブ状態不変。 |
| P2c | ゲームPV (07) | 現行Node/Playwright・FFmpeg環境 / src/cinema.h, reel.h, encore.h, tools/finishfilm.ps1 | 10秒/720pの無音fixture→音声同期→1080p→必要なら4K、カット表JSON・固定fps・連番欠落/重複・ffprobe・全decode・接触/画面崩れチェック。NVENC必須化せずCPU候補。実際のゲーム画面のみ、無断配信なし。 |
| P3a | リプレイ (08) | 既存戦闘/セーブ/隔離QA / src/replay.h, replayTest.h, take.inl | 記録版・seed・操作イベント・スナップショット・状態ハッシュ・上限付きバッファ。固定fixtureで再現、別カメラ、速度切替、終了後元状態不変。録画や実ユーザーデータは必須にしない。 |
| P3b | 音声制作 (09) | music-ai-studio（最新AGENTS/カタログ要確認） / tools/sa.py, assets.py, src/audio.h | 現行生成器対応のプロンプト/seed/尺/版・3候補、入力ハッシュキャッシュ、音量/クリップ/ループ/無音/権利・聴感QA。Stable Audio 3は無料実行・ライセンス・GPU条件を確認するまでモデル導入しない。 |
| P4 | 総合QA/運用 (10,11) | 既存ハーネス・Playwright・GLB監査・隔離 / src/test.h, qa.h, soak.h, coverTest.h, replayTest.h, tools/dependencies.cmd | 自動戦闘、画面遷移、多視点、VFX、カメラ遮蔽、リプレイ、描画負荷、長時間試験、動画、SHA256/依存固定・キャッシュの不足だけ補強。個別CI・証拠・再検査。 |

## 共通受入条件・役割
- GPT: 親仕様/造形・描画比較/QA計画/統合管理。Claude: 既存ゲームロジック・Three.jsの実装候補。Gemini: PV構成・演出・画像/動画の制作候補。Muse: 許可済み隔離ブラウザでの独立実動作確認候補（画像加工担当にはしない）。これは割当案であり実起動/接続は未実施。
- 各PRの最初に個別spec、既存コード/対象PR照合、実ベースライン。既存試行上限・隔離・素材承認・費用・公開方針を守る。実検査を省略せず、head/base/条件/実結果/証拠を記録。結果のない機能はnot_checked。画質の数値合格は美術承認ではない。
- すべて独立した試験・必要時opt-in・復旧経路を持たせる。既存engine/デザイン/ルールを移植元の宇宙戦闘仕様で上書きしない。追加課金なし。
- 現時点: 全項目は設計/調査・実装待ち（既存機能は別途実証記録あり）。本PRは親仕様・共有情報のみ。実ゲーム/PV/音源/GLB生成・性能実測なし。後続PRを独立して管理する。
