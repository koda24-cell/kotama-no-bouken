# 制作進捗スナップショット 2026-11-30

確認:2026-11-30T08:45:16+09:00。development固定SHA `8629ffd20802aa3fd3d195b1a05d43c0d3a90b8c`。前回11/24から約6.01日、前日差分と6日差分は別集計。

|指標|今回|方法・限界|
|---|---:|---|
|11/29 08:00→11/30 08:00 JSTのdevelopmentコミット|2|マージを含む到達可能履歴|
|同期間のPR作成/マージ|3 / 2|全baseのPR、GitHub検索UTC換算|
|観測時の未マージPR|368|前回347から在庫+21、作成件数ではない|
|前回観測後のdevelopment履歴|576コミット|since11/24 08:26、100件×5+76件、6ページ。head比較APIは422で失敗|
|GitHub履歴起点からの経過|24.48日|11/5 21:17:24JSTの親0ゲームファイル追加コミット。構想/本格開発開始日は未確定|
|機能・完成階層・承認モデル・反復回数|未集計|自己申告を完成数に数えない|

## 確認できた変更

- [PR839](https://github.com/koda24-cell/kotama-no-bouken/pull/839)はショップUIをdevelopmentへマージ済み。ただし引継ぎ文書が店主・棚・商品画像未提供、実ブラウザ確認未実施と明記。UI完成・美術完成とは呼ばない。
- [PR866](https://github.com/koda24-cell/kotama-no-bouken/pull/866)ホーム刷新はopen。[run46244524667](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46244524667)とjob141288538827を確認し、verify.mjsの1366×768/844×390、文字はみ出し/ナビ/出発ボタンの検査、3ファイルArtifact出力まで追跡。PNGとreport本文は未取得、今回の目視評価0。未マージ・本人品質承認不明。
- 同PRの[安全監査run46244528012](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46244528012)は更新済みClamAV1.5.4/定義28196、6,527ファイル/感染0。scan_rc異常時失敗するコードとジョブ成功を照合。Artifact内scan-exit/全skip内訳は未取得、上限100MB等あり。完全安全・権利承認にはしない。
- developmentのAuto Review run46012557399は以前のstartup_failureから今回はsuccess。30件取得したjobsページは全体総数を示さないためモデル承認数へ換算しない。
- 868の設定文書統合は機密内容の転記をせず、必読化の事実のみ記録。867のURL運用変更はopen、本人のRawGitHack中止方針を優先して今回リンク発行・配信更新をしない。

起点の証拠:[root commit](https://github.com/koda24-cell/kotama-no-bouken/commit/bd9edb22d43bab9555bb867b37208dd3453fa1e9)。構想期間や制作開始日の証拠がないため、GitHub履歴より前の期間は空欄のまま。月曜につき日曜週報と偽らず、6日観測差分の制作日誌候補として扱う。

## 足りない証拠

3試作の原PNG・同条件比較・注釈、ショップ画像と実操作、ホーム画像/レポート本文の安全取得・目視、公開許可。Artif​​actsは一時保管、原本がGit保存されたか別途確認。新たなGLB/画像作成・ゲーム導入・公開投稿は0。詳細はimage-register.jsonとeditorial.md。
