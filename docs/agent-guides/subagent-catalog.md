# 専門サブエージェント索引（必要時のみ）
Claude Codeの定義は .claude/agents/<name>.md。GPT / Gemini / Codex / Work は同じ役割と [入出力契約](subagent-qa.md) を使う。実ネイティブ接続の有無は区別する。各定義の本文を一括ロードしない。

| ID | 担当・選択条件 | モデル | ツール |
|---|---|---|---|
| test-runner | 承認済み既存テスト実行・集計 | Haiku | Bash, Read, Grep |
| log-investigator | 失敗原因の読取調査 | Sonnet | Read, Grep, Glob |
| code-reviewer | 承認済み差分の不具合・回帰・安全性をレビューする。 | sonnet | Read, Grep, Glob |
| asset-validator | 承認済み素材の破損・形式・容量を既存QAで確認する。 | haiku | Bash, Read, Grep |
| browser-tester | 承認済みのPlaywright検査結果と画面操作を確認する。 | sonnet | Bash, Read, Grep |
| research-agent | 承認済みの公開情報を調査し、根拠付き要約を返す。 | sonnet | Read, Grep, Glob, WebSearch, WebFetch |
| context-manager | 承認済み作業の重複情報を整理し、再開用要約を提案する。 | haiku | Read, Grep, Glob |
| spec-validator | 承認済み仕様と変更範囲・検証証拠の整合性を確認する。 | sonnet | Bash, Read, Grep |

## 選択・連携
- 人間が明示した作業範囲から必要な役割を選ぶ。全員起動しない。起動判断は人間。事前承認済みの範囲のみ親から委譲可能。提案や資料取得だけを実行承認にしない。
- 基本は1役。test-runnerで原因が特定できない時だけlog-investigator。コード修正後のレビュー→必要な既存テスト、素材QA→人間の美術承認、UI→既存ブラウザQA、仕様改訂→spec-validator。別工程・追加ジョブは承認範囲を確認してから。
- context-managerは工程切替や重複で判断が難しくなる時のみ。常時巡回・自動記憶更新はしない。research-agentは大量の公開外部情報を調査する時のみ。単純な検索や短いテストは親または既存機械QAで十分。
- 親は仕様と範囲、合格条件、証拠参照のみ渡す。研究/要約の非Git資料では対象版・日時・出典を記録し、SHA不適用を明示。テストでは固定head/base/spec SHAを維持する。子の結果は短い要約で照合し、重大な未確認を残す。
- 役割の重複起動・無制限連鎖・子から孫の起動は禁止。修正・実装・統合は親の担当。機械検査は既存CLI/CIを優先し、AIの判断だけで成功扱いしない。正式採用・追加課金・公開・権限変更は人間判断。
- 本体の権限設定、既存CI、既存素材、ゲームは変更しない。サブエージェント定義はClaude Codeのプロジェクト用設定。自動委譲を技術的に完全禁止するものではなく、Bash内部の操作も完全隔離できない。ネイティブ動作・消費量の検証は別途必要。

## 設定検査
既存の harness-tests が tools/spec-harness/test_subagent_definitions.py を実行する。定義の名前、メタデータ、ツールとモデル・権限モード・上限・手動スキル設定を固定契約に照合する。限定されたフロントマターの書式検査であって、一般YAMLパーサーや実行権限の証明ではない。新しい役割は仕様改訂と検査契約の更新を先行する。

## 既存の証拠駆動ループとの役割整理
既存developmentの3定義は削除しない。いずれも人間の起動判断・許可・短い返却契約を適用する。
| 既存ID | 選択条件 |
|---|---|
| evidence-researcher | 事実・矛盾・一次資料の検証。research-agentと重複起動しない。 |
| quality-reviewer | 仕様・実テスト・画像証拠の独立レビュー。コードのみはcode-reviewer、要求と証拠の照合はspec-validator。 |
| production-planner | 既存機能・制作経路の選定。実行は親へ戻す。 |
既存3定義は互換維持。新規8定義の設定検査対象とは区別する。evidence-loopを含む3手動スキルを設定検査する。
