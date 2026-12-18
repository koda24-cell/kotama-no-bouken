# AI共同開発環境の実行検証

[仕様](../specs/ai-runtime-verification/spec.json) · [Actions実行一覧](https://github.com/koda24-cell/kotama-no-bouken/actions/workflows/ai-runtime-verification.yml)

## 作業の入口

| 規模 | 使う既存経路 |
| --- | --- |
| 軽量 | AGENTSの該当資料、構文、[差分リント](lint.md)と既存の必須QA。runnerの環境が不足する場合は[実行診断](lint.md)で記録し、既存CIで照合する。 |
| 標準 | [仕様ハーネス](spec-harness.md)で要求・差分・証拠を対応付ける。既存QAを使い、必要な観点だけ独立で評価する。 |
| 高度 | 承認を得て[feature-cycle](feature-cycle.md)から設計・4観点レビュー・V字計画へ進む。承認済み仕様からの独立テスト生成と実行が要る場合は[test-loop](test-loop-isolation.md)を使う。Tだけを差し戻し、I/E/Uは停止する。自律ループを再開するときは[チェックポイント](autonomy-loop.md)の上限と試行数を引き継ぐ。 |

指定済みの承認と必須QAは全規模に適用する。作業途中は対象テストとステージ差分を確認する。spec runnerはcleanな作業ツリーと追跡済み仕様が前提なので、仕様コミットと実装コミットの後に固定SHAで照合する。runnerの実行環境が不足した場合は原因と終了コードを記録し、同じSHAの既存CIの実行証拠を照合する。feature-cycle内で済ませた設計レビューは別スキルで再実行する必要がない。テスト生成と自律ループを併用する場合は同一の改善対象に一つの試行予算を持たせる。既存結果の再利用は固定head/base・仕様ハッシュ・検査バージョンを確認してから行う。Codex・Claude間の引き継ぎにはGit上の仕様、要求ID、チェックポイント、短い証拠参照を使う。

## 検査の証拠

- 開始時点のdevelopmentは `95b837e24dca2b485858f712309a61c427ec2b7f`。#952は統合済み。現行head `9f31a2c1ac47bef8b0c9e5c993682b0a0922f969` の [ハーネス](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/47075079486)・[差分QA](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/47074277206)・[リント](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/47074277298) は成功。Docker実行は別途記録する。
- #947は未マージ。候補head `f096f67b36072569f05aef15450397dce8903eb0`、当時base `b7cf46732303a4d798b39de072084f2a3d1cd4b5` の [ハーネス](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/47072915359)・[差分QA](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/47072915343)・[リント](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/47072915394) は成功。候補の設定と実装は固定SHAから評価する。#939/#945の証拠は旧候補の記録として扱う。
- #935のCloudセッションではClaudeによる自動発火が観測されず、新規CLIは認証で止まった。固定parserでの直接実行記録は[#947候補の受入ガイド](https://github.com/koda24-cell/kotama-no-bouken/blob/f096f67b36072569f05aef15450397dce8903eb0/docs/agent-guides/claude-permissions.md)を参照。
- 新しいActionsは対象ファイルを変更したdevelopment宛PRで一つのジョブを実行する。短いログと7日間の `ai-runtime-evidence` に実head/base・候補SHA・run ID・版・検査時間・結果・取得できたfixture PNGを保存する。実行ページのジョブ概要と成果物の `summary.md` には状態別の件数と各検査の結果・理由を表示する。blockedは実証の残件として扱う。失敗があれば、原因を特定して修正後のrunを照合する。

## 実行環境別の範囲

- Node 22とTypeScript 5.8.3のフック実行は、ClaudeのEdit/Write自動発火とは独立の検証。#947の設定契約とWebFetchゲートはClaude本体のdeny・ask・allow判定とは独立の検証。
- MCPの直接origin制御はダミーHTTPサーバーで確認する。Playwrightのorigin制御はリダイレクトや任意通信を閉じるOS境界として使えない。SRTが拒否するネットワークとホストloopback上のプレビューの組み合わせは別の検査結果を参照する。Ubuntuの名前空間やChromiumの起動が失敗した場合は実行ログに記録し、制限は維持する。
- GitHub MCPは既存の承認済み読取専用資格情報を確認できる環境でのみ検証する。GitHub CLI・Actionsと、CodexのGitHubコネクタは別接続。公式Claude ActionsはClaude契約のOAuth認証に対応する。今回、既存承認・資格情報・契約枠での起動を確認できないため、認証ジョブは含めない。[Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions)
- CodexでもAGENTSとGit上の仕様、Python/Nodeの共通検査、Actions証拠、チェックポイントを利用できる。ClaudeのHooksや許可設定、スキル、専門役は各ホストのネイティブ機能で受け入れる。CodexのCloudホスト権限やGitHubコネクタの稼働は、プロジェクトMCPやClaudeの権限を実証しない。
- 残る端末検査は、承認済みの新規Claudeセッションで設定・フック発火・deny/ask/allow・sandbox・MCP・スキル・専門役・独立テストとループを最小fixtureで確認すること。非対話の未承認停止と対話承認を個別に記録する。自宅PC固有の対象はWindows/PowerShell・WSL2、ローカルClaudeと対話承認、VS Code Dev Containerの起動。既存DockerラボのActions検査は別に読める。
