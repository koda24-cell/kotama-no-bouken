---
name: test-loop
description: 承認済みテスト仕様から生成役と独立実行役を分け、T/I/Eで差し戻す手動テスト工程。
disable-model-invocation: true
---

AGENTS.md、docs/agent-guides/test-loop-isolation.md と既存feature-cycleを参照。人間の明示承認範囲のみ。テスト仕様、固定head/base/spec/plan、対象ケース、実行手段、許可コマンド、ログ保存先、累積試行上限を確定。
手段ごとに1組ずつ、test-to-codeの差分案を親が保存・レビューし、独立test-runnerが既存テストを実行。テストID・結果・T/I/E/U・観測事実・証拠を短く返す。判定器でTのみ差し戻し、最大3試行（より厳しい既存上限優先）。I/E/U・未確認・証拠不足・承認/権限/安全/費用の障害は停止。製品コードや期待値を勝手に変更しない。
実行後のheadに紐づく証拠を保存し、再開時は既存チェックポイントの累積試行を維持。全合格はレビュー候補であり採用ではない。
