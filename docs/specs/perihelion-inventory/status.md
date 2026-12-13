# PERIHELION 導入状況 2026-12-13

親計画 #1017、調査基準 development aacf7b922617d72bae23b6bc0fe03371801b2fbc。
[研究元](https://github.com/ruminotai/perihelion/tree/2739eb7893b7b4b169a8995f67048f9619703cec) の tools/dependencies.cmd、src/performance.inl、src/cinema.h、tools/finishfilm.ps1 を参照。コード・素材転用なし。
全行とも今回の変更は未承認・未統合。既存は development の参照箇所、未着手は今回の実装範囲外であり他リポジトリでの機能不存在を意味しない。試験は下記とPR本文を参照。記載がない試験・画像は未取得。

|番号・機能|状態|対象または参照|PR・結果と残課題|
|---|---|---|---|
|01 高密度造形|部分実装|tools/b4-props/build_basalt_wall_panel.py|既存。#897 #964 と照合し固定seed比較が必要|
|02 装飾|部分実装|field/b4-temple-decor.js|既存。元形状の保持と再現試験が必要|
|03 曲線・面取り・材質|未着手|tools/b4-props/|Blender 5.3多視点比較未実施|
|04 散乱・反射・陰影|部分実装|field/field-3d-view.js|既存。光源別比較なし|
|05 シェーダー|部分実装|field/b4-vfx.js|既存。水面等の比較なし|
|06 霧・発光・粒子|部分実装|field/b5-vfx-presets.js|既存。被写界深度未確認|
|07 LOD|部分実装|tools/3d-performance/lod_policy.mjs|既存単体試験。全層適用未確認|
|08 インスタンス|部分実装|field/b4-rocks.js|既存。前後負荷未比較|
|09 カリング|部分実装|field/field-3d-view.js|既存。#974 #997 未統合|
|10 解放|部分実装|field/field-3d-view.js|既存texCache。長期増加未確認|
|11 動作補間|部分実装|field/field-3d-view.js|既存updateCamera。FPS別試験なし|
|12 遮蔽|部分実装|field/f1-camera-clearance-v6.js|既存。#845・階段未検証|
|13 フォトモード|未着手|—|UI退避・復帰なし|
|14 4K出力|部分実装|tools/qa/capture_pv.mjs|#1021 2160p指定可、実出力未検証|
|15 多視点|部分実装|tools/3d-performance/impostor_views.mjs|既存単体試験。実画像の比較なし|
|16 PV生成|部分実装|tools/qa/capture_pv.mjs|#1021 実画面720p、戦闘・探索未対応|
|17 カット|部分実装|tools/qa/pv.json|#1021 3画面確認。3Dカメラ未対応|
|18 同期|部分実装|tools/qa/capture_pv.mjs|#1021 試験音のみ。楽曲・SE重畳未検証|
|19 記録|未着手|tools/battle-sim/env.js|既存seed試験はリプレイ対象外|
|20 スロー・別視点|未着手|—|隔離再生未実装|
|21 生成条件|未着手|music-ai-studio|別repoとの照合が必要|
|22 候補比較|未着手|music-ai-studio|モデル条件確認前。導入・課金なし|
|23 音量・品質|未着手|music-ai-studio|生成音源未検査|
|24 性能|部分実装|tools/qa/frame_probe.mjs|#1020 ホーム計測。GPU時間未測定|
|25 連続試験|部分実装|tools/qa/frame_probe.mjs|#1020 各60秒。長時間未検証|
|26 戦闘・遷移|部分実装|tools/battle-sim/tests.js、tools/qa/button-smoke.mjs|既存試験合格。実戦通し未確認|
|27 動画等破損|部分実装|tools/qa/verify_video.py|#1019 動画検査合格。画像・アニメ総合未確認|
|28 固定キャッシュ|部分実装|tools/security/cache_archive.sh|#1018 疑似取得合格。イメージ全体未検証|
|29 SHA256|部分実装|tools/security/verify_inventory.py|本PR。5形式合格。自動復元連携未実施|

## 再現と証拠

ブランチは spec/perihelion- に #1018 cache、#1019 video、#1020 frames、#1021 pv、本PR inventory を連結。各ブランチの spec.json とPR本文に試験手順・固定SHAを記録。未統合のため他PRのファイルは個別に取得する。

- tools/3d-performance/audit_glb.py で assets/**/*.glb 395件合格。LOD・多視点の既存Nodeテスト計8件合格。造形品質への判定なし。
- 戦闘43件合格。既存button-smokeのChromiumパスのみローカル指定し1920×1080・844×390で合格。22画像を一覧確認。field-hudはHUD用で背景描画の根拠には使わない。
- ホーム60秒はPC 59.20、横画面エミュレーション56.32 RAF/s。両者p50 16.7ms、p95 16.8ms。PV併走、性能向上は判定不可。
- PV初回の人物表示遅れを修正。再撮影後0/96/168フレームをデコードして確認。240枚、24fps、720p。試験音は別の1080p試験。未公開の試験映像・画像は公開repoへ添付せず、再生成手順とハッシュを共有。
- 復元試験は既存inventory_scan.pyでGLB・PNG・MP3・ZIP・試験MP4を台帳化し、verify_inventory.py ROOT CSVで5件一致。信頼済み台帳と静止した作業フォルダを使用。台帳にない追加ファイルは検査対象外。ClamAV、隔離、素材承認は別工程。
