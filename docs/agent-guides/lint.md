# 共通リント v1 — 段階導入
状態: pilot。旧baseのPR #914で実CI成功（fixture 7/7、変更3/3、警告0、run 47018856313）。PR #916で再検証4 workflow成功（lint run 47021839592、spec run 47021839745、軽量QA run 47021839779、spec-first run 47021839603）。その後の並行統合 #917 後の再検証も4 workflow成功（run 47022387746等）。公式PR関連情報のbaseが古いため最新base上で再構築して再検証する。正本: [仕様](../specs/lint-pilot/spec.json)。既存の [軽量QA](../LIGHTWEIGHT_QA.md)・スペック駆動・専門QAを置換しない。
## ルール
- ESLint 9.39.1: 重複引数/キー、到達不能、finally制御、組み込み非関数呼び出し、不正正規表現、typeof比較。JSのclassic/module混在に対応するため .js はmodule解析失敗時にscriptを試す。 .mjs/.cjsは固定。共有グローバルの台帳未整備なのでno-undefは次段階。自動書き換えなし。
- Ruff 0.14.8: F821/F822/F823/F601/F602/E722（未定義名・重複辞書キー・裸except）。既存Blender等の例外は調査して個別判断。既存設定に依存しない。
- actionlint 1.7.7: workflow構造・式・依存関係等。shellcheck/pyflakesは初期段階では無効。外部アクションの実動作を保証しない。
- Git merge-baseから追加/変更/型変更のJS/Python/workflowを全ファイル単位で検査。改名は削除＋追加。削除は対象外。既存変更の指摘はadvisory（ログとJSON）、新規ファイルの指摘はfailed。ツール障害・対象の異常・タイムアウトはblockedとして失敗。既存の構文検査は別途維持。差分行だけの厳格化は次段階。
- PR単位1 job、read-only、10分上限、関連パスで実行、AI/API・Secrets・追加課金・生成ジョブなし。新規ファイルのlint合格はCIで判定するが、必須ステータス設定は未変更。
- 正常/異常fixtureを実ツールで検査してから差分検査。結果JSONはhead/base、パス、規則ID、行/列、判定を記録。ソース行・秘密・画像は添付しない。7日間artifactを証拠として使用。未検査を合格にしない。
- GPT/Claude/Gemini/Codexは同一チェックを使い、ルールを黙って無効化しない。既存advisoryは関係箇所のみ修正し、無関係な大量整形禁止。例外は根拠と期限を仕様またはPRに残す。
## 実行
CI: .github/workflows/quality-lint.yml。手動ではNode22、Python3.12、Go、Gitを準備し、CIと同じ固定バージョンをrepo外に導入。次をrepoルートで実行:
```sh
python -B tools/lint/lint_changed.py --deps /path/to/lint-deps --actionlint /path/to/actionlint --self-test
python -B tools/lint/lint_changed.py --deps /path/to/lint-deps --actionlint /path/to/actionlint --base FULL_BASE_SHA --report /tmp/quality-lint.json
```
## 次段階の移行条件
1. 本pilotの正常/異常fixtureと実PRの成功・診断結果を確認。実行時間、誤検出、旧コード警告量を記録。
2. 既存変更の新規指摘を差分行または基準台帳で判別して段階的に失敗扱い。ブラウザ共有グローバルの正本を整備してno-undefを導入。CSS/HTML/設定/プロジェクト専用ルールは必要性を確認して別仕様・PR。安全な自動修正は別工程で差分をレビュー。
3. 3D・2Dアニメ・音楽・参考画像/イラスト・素材サイトへ展開。各repoのAGENTS・カタログ・既存CI・言語を確認し、必要なツールだけ選ぶ。まず報告モード、fixtureと実PR確認後に新規コード厳格化。無関係なrepoや生成素材を一括検査しない。
4. 実測で効果を確認後、必要なら管理者が必須ステータス化。全既存ファイルの一括修正はしない。依存更新は独立PRで検証。
