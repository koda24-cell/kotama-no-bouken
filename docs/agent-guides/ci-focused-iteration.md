# CI試行の分離（pilot）
問題: PR #1030はテストファイル1件の変更でも累積PR差分により35 workflow runsが再起動した。変更範囲判定を弱めて既存検査を飛ばすのではなく、試行と正式PRを分離する。

## 運用
- 最新の対象PR headから、明示的に専用枝 ci-focus/browser/<task> を作成する。専用枝にPRは開かない。pilot統合前は当workflowとplanner/fixtureが枝に存在することが必要。
- 専用枝でブラウザテストを修正しpushする。既存のpushトリガーに該当しないことを事前確認。専用workflowは同じ枝の古い専用runだけをキャンセルする。他のPR、制作・保存・配信runは停止しない。
- plannerは直前pushの差分を補助表示。既知のテストファイル1件の変更だけをfocused_browserとする。初回push/欠損/その他の差分はfull_pr_required。いずれも専用ブラウザ検査は実施し、合格範囲はブラウザのみ。判定結果で既存CIをスキップしない。
- 対象の修正だけを元PRに反映する。専用枝の他の差分やpilot導入ファイルを混ぜない。元PRにpushする前に現在head/baseを確認。最終PRの全既存検査は従来通り必要。試行結果は最終CIの代用不可。
- 正式統合前に既存spec-harness・quality lint・関連QA・承認を維持。新規の権限・Secrets・配信・追加課金なし。

## 測定と次段階
記録: 専用枝のpush SHA、比較元、run/job数、経過時間、結果、正式PRのhead/base、全CI結果。比較は同じ種類の修正で行う。失敗や未確認は明記。
今回の実測ベースライン: #1030 の単一テスト修正で35 workflow runs。専用枝では1 workflow（plannerとbrowserの2 jobs）を目標とする。既存push条件によって追加runが発生し得る。
今後の候補: 対象別の追加モード、純粋な読取テストの旧headキャンセル、依存関係に基づく選択、キャッシュ。デプロイ、制作、承認、チェックポイント保存を一律キャンセルしない。最終検査の削減・証拠の使い回し・新しい特権はこのpilotの範囲外。

## 第2段階: 共通ブラウザ検査と証拠
- 旧run 49197749456: planner checkout 59秒、browser checkout 48秒、Playwright環境構築23秒、npm 3秒、browser smoke 29秒。単一測定のため高速化の保証値にはしない。
- plannerのcheckout深度を2に限定。単一コミットの通常pushを対象とし、複数コミットや履歴不足では full_pr_required に倒す。ブラウザは試行として実行し、正式CIの代替にしない。
- 正式browser workflowをworkflow_callで共通利用。既存trigger、テスト、Node/Playwright版、14日間の既存画像/report保存を維持。起動確認を追加し、実行SHA・run・outcomeとadvisory区別のJSONを同じartifactに含める。生HTTPログ・秘密値はartifactに入れない。
- キャッシュ・他検査の展開は複数回の実測で必要性を確認した後、別PRで検討。既存の正式検査を削減しない。
