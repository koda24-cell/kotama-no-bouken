# コタマ制作定点観測 2026-12-14

取得2026-12-14T08:50:01+09:00。development固定SHA d368e032d9fc9c392293ac4fd56bb6187ee7f26b。最新関連PR/Actions/AGENTS/3D引継ぎ/昇格規約を読み、素材収集と発信は独立して実施。

|区間|development到達コミット|PR作成（全base）|PRマージ（全base）|
|---|---:|---:|---:|
|12/13 08:00–12/14 08:00JST|8|11|2|
|前回12/7 08:16:21–12/14 08:00JST|96|53|26|

未マージ在庫440、前回414から+26。作成数やマージ数との単純な差ではない。commits APIは固定SHAとUTC since/until、日次8/比較区間96件の1ページ(<100)で終端確認。PRはsearch/issuesでcreated/merged条件、全base。未マージ在庫は取得時点。詳細/証拠はprogress.json。

最古の確認済みゲームファイルroot commit [bd9edb22](https://github.com/koda24-cell/kotama-no-bouken/commit/bd9edb22d43bab9555bb867b37208dd3453fa1e9)は11/5 21:17:24JST、parent0。そこから38.48日。構想開始/ローカル制作開始/GitHub本格開始は未特定。日数を本格開発期間と断定しない。

PR1025・1023のF1採光/空/石壁床変更は統合履歴を確認。PR1015は読み込み改善の統合記録、今回性能差の測定なし。PR1022の29項目は部分実装/未着手を含み完成29件ではない。PR1020はホーム参考測定と迷宮標本不足の失敗を分ける。前回の鉱石V3などは古い証拠として画像台帳に保持し、最新headの合格へ流用しない。

[PR1022](https://github.com/koda24-cell/kotama-no-bouken/pull/1022)関連の既存安全監査[run49105262518](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/49105262518)は定義28210更新、ClamAV1.5.4、6728files/感染0、非0exitで失敗するステップ成功をログで確認。scan-exit.txt自体と全skip表は未取得。台帳6873件とscan6728件を混同しない。Artifact16673020919/7logsはAPIとuploadログを確認、ZIP内容は未取得。制限100M/300M等あり全ファイル保証ではない。今日の収集URLとは別範囲。

実装済み全機能/階層、モデル候補/実レンダー/承認/正式保存の総数、修正反復総数は未集計。新規実物取得/実描画/画像加工/正式採用/公開0。3試作記事の不足画像を優先し9セットの存在/要撮影/権利要確認をimage-register.jsonに保持。公開前の5テーマ/X2案はeditorial.md、正本は本GitHub記録、Notionに参照索引。画像がない状態で生成画像を実証としない。

## 収集先

3Dは独立共有3d-asset-studioのcollection-staging（PR43）、SE/BGMはmusic-ai-studio（PR14）。最終移管未実施。固定ID/相対パス/利用条件/SHA継承を移管台帳に保持。ゲーム側に外部原素材や未承認GLBを追加しない。

## 実行と検証

Web公式ページ・GitHub/Notion連携で調査。変更JSON parse/固定ID一意性/URL/相対パス/今回本体0を検証し、保存後固定commitから読戻す。ローカル制作runner/テスト/Blender/ClamAVは未実行、実装機能を変更しない。Actionsの既存監査と今回の素材検査は区別。スクリプト欠落等の失敗はsecurity.jsonに記録。保存結果/PRリンクはPR説明と最終報告。
