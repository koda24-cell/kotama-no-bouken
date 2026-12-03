---
name: kotama-skill-run
description: 人間が起動と範囲を明示承認した既存スキルを必要資料と検証付きで実行する。
disable-model-invocation: true
---

1. AGENTS.md と docs/agent-guides/progressive-skills.md を確認。直近の人間の明示承認を照合する。承認が不足する場合は実行せず停止。
2. 対象repo/ref/SHA、操作、対象物、上限、費用、保存先、公開範囲、必要な専門資料と合格条件を確認する。必要な本文と詳細だけを読み込む。
3. 既存仕様・専門手順・権限内で実行する。新しい副作用や範囲変更は停止して人間判断に戻す。権限回避、追加課金、未承認採用は禁止。
4. 実行・検証・採用を分け、実run・ログ・成果物・同一SHAのQAを照合し、未確認や失敗を明示する。承認や完成の自己申告は禁止。

5. 承認された大量ログの検査は docs/agent-guides/subagent-qa.md に従い、独立した test-runner / log-investigator に必要なテスト仕様だけ渡す。短い報告・実証参照を照合し、ログ全文を親へ転送しない。利用不可なら既存QAで代替し明示する。
