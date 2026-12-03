# 共通リント — 重要な品質の柱
正本: [仕様](../specs/lint-pilot/spec.json)。旧実装の実CI成功: run 47025014651（fixture 7/7、変更3/3、指摘0）。今回の短い報告への改善は検証待ち。
ESLint更新（[LINT-ESLINT10](../specs/lint-eslint10/spec.json)）: 9.39.1は2026-08-06にEOLのため10.15.0へ。規則は不変。ローカル10.1.0でfixtureと既存JS 227件（指摘0）を確認、10.15.0の実証はCIのfixture自己検査で行う。
## 大枠
1. 重大なコード・設定ミスだけを検出。ESLint 10.15.0（重複・到達不能・危険な制御等）、Ruff 0.14.8（F821/F822/F823/F601/F602/E722）、actionlint 1.7.7（workflow構造・式等、shellcheck/pyflakes無効）。共有グローバルno-undef・書式・CSS/HTMLの全面追加は必要性を確認してから。
2. 変更ファイルのみ。既存変更の指摘はadvisory、新規の指摘とツール障害は失敗。削除は対象外、改名は追加扱い。既存の構文・ブラウザ・素材・専門QAは維持。全体整形や自動書き換えは行わない。
3. AIには合否件数と最大10件の代表指摘だけを返す。blocked/failedを優先し、全診断は既存JSONに保存（7日間のCI artifact）。原因調査時だけ必要な詳細を読む。機密・ソース行・素材をログに含めない。
4. 固定版・read-only・PR単位1 job・10分上限。追加課金、強制ブランチ保護、mainや素材の変更なし。既存ハーネスの外部検査として利用し、無用なcheck IDや実行経路は増やさない。
## 実行・再利用
CI: .github/workflows/quality-lint.yml。ローカルはNode22/Python3.12/Go/Gitと同じ固定版をrepo外に準備。
```sh
python -B tools/lint/lint_changed.py --deps /path/to/lint-deps --actionlint /path/to/actionlint --self-test
python -B tools/lint/lint_changed.py --deps /path/to/lint-deps --actionlint /path/to/actionlint --base FULL_BASE_SHA --report /tmp/quality-lint.json
```
3D、2D、音楽、参照画像環境への移植候補は保存済み。実動作は移植先で確認する。非公開Actionsの無料枠・支出停止未確認時は自動起動しない。成果と問題を実測してから次の改善を選ぶ。規則を増やすこと自体を目的にしない。
