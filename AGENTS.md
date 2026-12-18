# AI collaboration — コタマのぼうけん

GPT / Claude / Gemini / Codex、チャット・Work・Actions共通。

## プロジェクト大原則 (MUST)
- **技術**: ゲームは既存の JavaScript / HTML / CSS / Three.js、制作・検査は既存の Python / Node.js / GitHub Actions / Docker と分野別指定環境を優先。新規Node依存はnpmを基本とし、別管理方式の既存案件は維持する。承認なく技術・依存版・基盤を置換しない。
- **安全**: APIキー、認証情報、個人情報をソース・ログ・成果物に露出させない。機密設定は実行環境の環境変数・Secretsで扱い、ブラウザ配信物へ埋め込まない。下記の公開・費用・権限規定を守る。
- **数値・互換性**: HP/SP・所持金（ゲーム内通貨）・個数等の離散値は原則整数。倍率・座標・補間は必要に応じ小数を使う。丸め・上下限・適用順は正本仕様と既存計算を優先し、未定義なら仕様化してから変更する。既存セーブとの互換性を保ち、無断で数値仕様を変えない。
- **実装・品質**: 共通機能と既存検査を再利用し、不要な重複・デバッグ出力を増やさない。PC/スマホ双方と既存機能の回帰を考慮し、機械的に検査可能な項目は既存リント・フック・テスト等を優先する。未導入・未検証の検査は強制済みと扱わない。
- **制作・共同開発**: 原画・元形状・世界観を保持し、性能と承認を考慮する。全AIが同じGit上の正本を参照し、重要な仕様と判断を保存する。詳細・証拠・承認は下記の既存規定に従う。

導入仕様: [PROJECT-PRINCIPLES](docs/specs/project-principles/spec.json)。個別仕様・既存承認を無断で上書きしない。

## 全作業の必須ルール (MUST)
- 開始前に最新の `development`、このファイル全文、対象ブランチ・PR・既存実装を確認。下表の該当資料とユーザー指定の必読資料を読む。取得が切断された場合は残りを確認してから変更する。無関係な資料の一括読み込みは不要。
- 既存機能・素材・戦闘・セーブ・階層表示を保持。独立ブランチから `development` 宛PR。明示承認なしに `main` を変更しない。
- 制作者自身が原本のある環境から、コード・実データ・確認画像・台帳を許可済みGitHub保存先へ直接保存。事前に権限と保存先を確認し、検査済み区切りごとにコミット。固定SHA・欠損有無を確認し、別AIやユーザーのZIP再転送に依存しない。例外は原因・復旧経路を明示。
- 未公開素材・認証情報・未公開ログを公開しない。追加課金・PC実行・公開範囲変更は勝手に行わない。外部素材の権利・安全性を確認。
- 保存・公開レビュー・ゲーム正式採用は別。未承認素材を正式採用しない。制作者自身が許可済み成果を確認サイトに登録し、保存先・元PR・掲載PR・状態を報告する。
- AI自身の許可済み環境で実行できる検査・撮影は先行し、外部処理の長時間待機を通常工程にしない。[実行場所・待機削減](docs/agent-guides/local-first-execution.md)。必須CI・専門QA・承認は維持。
- **全開発・制作で実成果→比較→必要な修正→再検査を適用する。** [分野別実成果フィードバック](docs/agent-guides/evidence-feedback.md) から変更に適した既存検査だけ選び、基準・実結果・未確認を記録する。不要な全件検査や無人AI起動はしない。
- 実行・画像・動作の確認をコードの存在で代用しない。必要な検査は既存のPython / Actions / ブラウザテストを優先し、未実施・失敗・制約を明示。書込エラー時は実際のGitHub状態を確認してから再試行。
- ゲーム確認は認証付きCloudflareプレビュー、公開制作進捗は独立サイト。RawGitHack禁止。プレビュー配信は明示依頼時のみ。
- **検証対象の鮮度確認（MUST）**: 最新developmentの完全SHAと実checkout／認証付き実配信の対象SHAを開始前・終了時に照合し、記録する。古いプレビュー、不明な配信、検証中の対象更新では最新状態の合否を出さない。PR候補の検査は最新base・候補headを明示し、正式配信の確認と区別する。[詳細](docs/agent-guides/preview.md#検証対象の鮮度確認)

## 自律実行の権限（試験導入・MUST）
Claude Codeでは[共通権限](docs/agent-guides/claude-permissions.md)に従い、deny > ask > allow、厳格sandbox、既存フックを併用する。機密の読取・転送、権限の自己緩和、隔離回避は禁止。実環境の設定有効性を確認できない場合は機密・重要操作を行わず、未確認の境界は強制済みと扱わない。秘密なし環境で受入する。

## 作業別の参照先
該当する行だけ読む。複数分野にまたがる場合は必要な行を組み合わせる。詳細資料内の歴史的な指示より、この入口と最新の明示ユーザー指示を優先。

| 作業 | 必読資料 |
|---|---|
| 3D造形・レンダリング・最適化・3D統合 | [3D制作ガイド](docs/agent-guides/3d.md) 冒頭の「目的別に読む資料」表で該当行だけ |
| 未承認レビュー候補の描画・保存・台帳登録 | [レビュー描画の自動化](docs/agent-guides/review-render.md) |
| アサシン頭部造形 | 上記＋[専用研究ガイド](docs/agent-guides/assassin.md) |
| シナリオ・世界観・イベント・タイトル | [シナリオ](docs/agent-guides/story.md) |
| 新ツール・2D・3D・アニメ・音楽・VFX | [ツール共有](docs/agent-guides/tooling.md)。2Dアニメは制作前に対象repoの機能カタログを確認し、必要な機能だけ使用 |
| 3D・イラスト・UI等の成果保存／進捗サイト登録 | [保存・公開レビュー](docs/agent-guides/publication.md) |
| 非公開試遊・配信・公開範囲 | [配信・公開範囲](docs/agent-guides/preview.md) |
| field.js・3Dビュー・index.html・マップ・素材・配信選別 | [表示回帰防止](docs/agent-guides/regression.md) |
| Gemini共同開発 | [Gemini連携](docs/agent-guides/gemini.md) |
| コード品質・リント | [共通リント](docs/agent-guides/lint.md) |
| GitHub書込・PR障害 | [復旧記録](docs/agent-guides/github-recovery.md) |

## スペック駆動ハーネス（試験導入）
新規重要案件は `spec/<task>` ブランチで仕様のみ先にコミットし、[共通ハーネス](docs/agent-guides/spec-harness.md) の仕様・要求ID・差分範囲・検証証拠を使用。既存QA・承認規定を維持。既存PRの一括移行はしない。
未承認のレビュー候補（素材・描画の試作）は対象外: `review/<name>` ブランチで spec.json・scope・lifecycle は不要。制作コードと `render-jobs/<name>.json` を push すれば描画・保存・台帳登録は自動（[docs/agent-guides/review-render.md](docs/agent-guides/review-render.md)）。正式採用・ゲーム統合・共通基盤の変更は spec 先行を維持。

正式仕様索引・判断台帳・分野別の仕様運用は [仕様先行開発](docs/agent-guides/spec-first.md) と [正本索引](docs/SPEC_INDEX.md)。新規重要案件の機械可読正本は spec.json、Markdownは必要時のみ。

## 自然言語・コンテキスト・ReAct（試験導入）
新規重要案件は [共通運用ガイド](docs/agent-guides/context-feedback.md) に従い、必要な情報だけを取得し、自然言語の評価を要求・改善候補へ整理する。実結果から上限付きで再判断し、既存QA・承認を維持。任意のチェックポイントで再開を支援する。

## 証拠駆動エージェントループ（試験導入）
外部最新情報・計算・制作検証が必要な作業は [共通ループ](docs/agent-guides/agent-loop.md) に従い、実ツール結果から次の行動を再判断する。既存QA・権限・承認を保持し、未確認を成功扱いしない。

## 自律ループ・フック（試験導入）
完了条件まで生成→独立評価→差し戻しを繰り返す作業は [統合自律ループ](docs/agent-guides/autonomy-loop.md)（手動スキル `/autonomy-loop`、判定 `goal_decision.py`、再開時は `--checkpoint` 必須、既定最大3試行）に従う。評価役に修正権限を与えず、合格は人の承認ではない。編集後の自動検査は [編集後フック](docs/agent-guides/claude-hooks.md)。フック・権限はお願いではなく強制の層だが、Bash経由の編集等は捕捉しないため既存CIを省略しない。

## スキル索引（手動起動・試験導入）
| スキル | いつ使う／何をする | リスク |
|---|---|---|
| autonomy-loop | 上限付き生成・独立評価・差し戻し（[共通ループ](docs/agent-guides/autonomy-loop.md)） | 承認・停止条件を保持 |
| kotama-skill-plan | 候補選定・必要資料と実行計画の提示 | 読取のみ |
| kotama-skill-run | 人間が起動・範囲を承認した既存手順の実行・検証 | 副作用は個別承認範囲内 |
| autonomy-loop | 完了条件まで生成→独立評価→差し戻し（[手順](docs/agent-guides/autonomy-loop.md)） | 試行上限・承認待ちで停止 |
| kotama-feature-cycle | 重要機能を仕様→V字テスト計画→独立レビューまで統括（[手順](docs/agent-guides/feature-cycle.md)） | 既存承認・CIを置換しない |
| kotama-design-review | 新規の重要設計の段階承認・4観点レビュー判定・テスト仕様（[手順](docs/agent-guides/design-review-testspec.md)）。機能単位は feature-cycle を優先し二重実行しない | 承認前に製品コードを書かない |
| kotama-unity-psd-prefab | Unity用PSD/PSB→uGUI候補の制作（[手順・正本](docs/agent-guides/unity-psd-prefab.md)） | 手動起動、Editor未検証、eval個別承認 |
| test-loop | 承認済みテストの生成・独立実行・T/I/E差し戻し（[手順](docs/agent-guides/test-loop-isolation.md)） | Tのみ上限付き、他は停止 |
本文は起動時のみ `.claude/skills/<name>/SKILL.md` を読む。詳細は [段階的スキル運用](docs/agent-guides/progressive-skills.md)。AIは起動を提案できるが人間の明示指示なしに起動しない。必読資料の確認は省略せず、既存承認・QAを維持する。

## サブエージェント（試験導入）
大量ログ・レビュー・素材/ブラウザQA・調査・仕様照合・文脈整理は [専門エージェント索引](docs/agent-guides/subagent-catalog.md) から必要な役割のみ選択。人間が起動判断・副作用承認。必要な仕様だけ渡し、短い結果と証拠参照だけ返す。[共通契約](docs/agent-guides/subagent-qa.md)。

## 維持方法
AGENTS.mdには全作業に必要なルールと短い参照表のみ置く。案件固有の履歴・長い手順・実行IDは分野別資料へ追加し、古い規定は失効と明記。資料を追加する際は重複と矛盾を確認する。歴史資料は必要時のみ参照する。
