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

## Claude / PowerShell とCIのすり合わせ（2026-12-03）
正本: [LINT-RUNTIME-ALIGNMENT](../specs/lint-runtime-alignment/spec.json)。#948の設計レビューと接続する。既存の正常なClaude設定、PowerShell手順、代替検査、#945の権限/フック統合候補を先に棚卸しし、無断で置換しない。PowerShellはシェルでありリントエンジンではない。過去の誘導の具体的なエラー、版、コマンド、代替機能はClaude側の実記録で確認する。不明は不明と記録。
- 共通正式リント: Node 22（22.13以上の22系）、Python 3.12、Git、ESLint 10.15.0、Ruff 0.14.8、actionlint 1.7.7。Goは既存actionlintバイナリを使うなら不要。フック: Nodeによる構文検査、マーカー付きデバッグ掃除のみTypeScript 5.8.3。TypeScriptはESLintの代わりではない。バージョン違いは必ずしも非互換とは限らないがCIと同等と判定しない。
- 新規の読取診断: `python -B tools/lint/runtime_probe.py`。既存の信頼済み依存パスが分かる場合だけ `--deps <既存ESLint依存ディレクトリ> --actionlint <既存actionlint実行ファイル>` を追加。PowerShellでもBashでも同じPython CLIを使う。実際のパスは引用符で囲む。ユーザーに毎回コマンド入力を求めない。出力は版、可否と未検査のみ（終了0=fixtureを実行できる版候補、2=不足/異なる環境）。実エンジンのロード・機能・Claudeフック起動・互換性保証ではない。依存導入・設定変更・ネットアクセスなし。既存のインストール権限を拡張しない。
- ready_for_fixture なら既存 lint_changed.py --self-test を上記の既存パスで実行し、正常/異常ケース・代表指摘の短い出力を確認。差分検査は固定head/base、cleanな作業ツリー、repo外のreportを使う。異常fixtureの修正後に再検査し、同一版・同じ規則で正常化を確認。未導入・版違い・実行拒否はblocked/not_checkedと報告し、利用可能な既存の構文検査等は軽量検査として区別する。正式リントは既存Actions quality-lint.yml の対象PR実runとhead/baseを照合する。CIがスキップ・失敗・古い版なら合格としない。依存不足だからと検査規則を変更・無効化しない。
- Claude実地受入: (1) claude、Node、Python、shell、既存リント/フックの版と実際のエラー原因を確認（認証情報・絶対個人パスを公開しない）、(2) 承認済み範囲でprobeと既存fixture、正常→異常検出→修正後正常、(3) Edit/Writeのフック実発火を既存の claude-hooks.md に従い確認（Bash/PowerShellでの直接編集は対象外）、(4) 直接実行できないときにActions結果を自力取得し、ユーザーのPowerShell操作なしで既存経路を利用できるか確認、(5) 読取権限とask/denyを維持。ユーザーPCの操作、依存インストール、権限変更は既存承認がある場合のみ。費用の不明な実行は止める。結果は使用版、実行経路、合否件数、証拠SHA/run、残課題だけ。既存CI成功をClaude実機成功としない。
- #948 のCI（旧head 34ff16efc4aee7f2d249bb142c1e85ef5b345753）で正式リント run 47067224536、軽量QA 47067224648、仕様ハーネス 47067224585 は成功。最新baseへの統合時は再照合する。
