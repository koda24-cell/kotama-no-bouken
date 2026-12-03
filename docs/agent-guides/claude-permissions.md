# 自律実行の共通権限 — MUST（実機受入待ち）
正本: [仕様](../specs/claude-permissions-must/spec.json)、実行設定: [settings.json](../../.claude/settings.json)。

- deny > ask > allow。通常のプロジェクト内編集は acceptEdits、明示した日常検査・Git状態確認・公式ドキュメント・限定GitHub読取は自動許可。未知の操作は確認。非対話で承認が必要なら停止し未実施と報告。bypass/autoモードやsandbox回避は禁止。
- .env（例示ファイルも含む）、secrets、鍵ファイル、認証ファイルは読み書き禁止。秘密はAI作業環境に置かない。既存GitHub Secretsは承認済みの必要なジョブだけに渡す。ログ・PR・画像・外部サービスに転送しない。
- 権限、MCP、workflow、ガード、開発規則を変更する場合は人間レビュー。直接mainへの反映・強制push・破壊操作は禁止。push・依存導入等は確認。既存の限定実行経路を使う。GitHub側のブランチ保護・トークン権限は別層であり未変更。
- WebFetchは列挙済みHTTPSドメインを許可、それ以外はPreToolUseで確認。非HTTPS、ユーザー情報入りURL、非標準ポートは禁止。WebSearch、curl/wget、gh、ブラウザ、MCPは別経路。ドメインリストは全通信の強制境界ではない。未知のMCPは承認を求め、GitHubはPR #934の読取専用構成・限定トークンを確認してから指定ツールのみ使用。Playwrightは隔離ブラウザで承認。全MCP自動承認は禁止。
- sandboxは**対応環境（Linux/macOS/WSL2）では常に有効**、allowUnsandboxedCommands=false（sandbox外での再試行禁止）、Bash一括許可なし。共有設定は failIfUnavailable=false のため、非対応のネイティブWindows/WSL1でも起動し、その場合はBashが隔離なしで動く（deny/ask・機密パス拒否は有効）。Anthropicホストのクラウド環境はもともと起動可能。**自宅PCなど厳格にしたい端末は**、repoルートの `.claude/settings.local.json`（git管理外）に `{"sandbox": {"failIfUnavailable": true}}` を置く（優先順位 project local > shared project）。ローカルで秘密を扱う作業はWSL2で行う。Dockerソケットを開放しない。
- Read/EditとBashの文字列照合だけでは任意コード経由の操作を完全に防げない。Hooks・ローカルMCPはBash sandbox外。信頼済みコードのみ、別ユーザー/コンテナ・最小権限・秘密なし環境を使用。リポジトリ設定は改変不能ではなく管理設定による固定・GitHub側保護は別受入。別AI/Work/Actionsにはこの設定は自動適用されない。
 
## 統合・受入
PR #935 の PostToolUse Edit/Write を保持し、settings.jsonの hooks.PreToolUse と hooks.PostToolUse を併存させる。PR #934のHTTP読取MCPは維持し、Playwrightの直接npx起動は本PRの隔離ランチャーへ置換（#934とのadd/add競合時は本PRの隔離版を採用）。両PRは未統合のため実際の統合差分を確認。
1. Python 3.10+で `python3 -B tools/spec-harness/test_claude_permissions.py`、既存spec-harness CIを実行。静的契約は実Claudeの権限判定を証明しない。
2. `claude --version`、`claude doctor`、`/permissions`、`/sandbox` で設定とhookの認識を確認。認識されなければ停止。実秘密でなく使い捨てのダミー.env/secretsを人間が用意。
3. 通常の編集・git status・単体テスト、ダミーへのRead/Edit/Write/Grep/Bash直接・間接アクセス拒否、重複allowに対するdeny/ask優先、sandbox外再試行拒否を確認。実破壊・push・公開は行わず、権限表示または使い捨てローカルrepoで確認。
4. 許可・未知の無害なURL、MCP読取/未許可操作、既存PostToolUse、Windows/WSL2を確認。追加課金禁止。実秘密を持つプロセスやMCPを使用しない。許可不足を安易に広げない。
5. 合否件数、確認が発生した操作、未確認、改善点、実際のバージョンを簡潔に報告。実機受入前は正式運用済みとしない。
公式: https://code.claude.com/docs/en/permissions / https://code.claude.com/docs/en/sandboxing / https://code.claude.com/docs/en/settings-reference

## OS境界と独立MCP（MUST、実機受入待ち）
- 親プロセスのpermissionだけでなく、Bash子・孫にはOS sandboxを適用。credentials.filesのdenyも追加し、SSH、AWS、GitHub、GPG、クラウド認証等を明示拒否する。Linuxのglobは起動時に存在するパスに展開されるため、秘密を後から配置しない。専用の秘密なしアカウント/VM/コンテナを使う。
- ローカルstdio MCPはClaude内蔵Bash sandboxの対象外。必ず個別OS隔離を確認してから使用。本PRの .mcp.json は #934のGitHub HTTP読取を保持し、Playwrightを固定版SRT経由の起動に変更。HTTP MCPにはOSラッパーは適用されないため、専用の限定読取トークン、サーバー側権限、承認を維持。新しいstdio MCPを直接起動しない。
- ランチャーは信頼済みの外部インストール先から固定版CLIを解決し、引数固定、環境変数allowlist、明示ポリシー、ネットワーク全拒否、repo書込禁止、私有一時領域のみ書込。依存不足、異なる版、設定不正、SRTのエラーは停止し、隔離なしの再起動はしない。SRTの標準一時領域等の例外は実機で確認。実行元ディレクトリとポリシーは信頼できる固定コミットを使い、起動前に人がレビュー。hooksは別途Bash sandbox外なので信頼済みの固定コード・秘密なし環境のみ。
- SRT 0.0.83（公式releaseで確認）、Playwright MCP 0.0.86（#934の既存固定版）。Linux/WSL2では bubblewrap、socat、Node、Python が必要。依存の準備は人が承認した専用環境で行い、既存PCで自動インストールしない。
```sh
npm install --prefix "$HOME/.local/share/kotama-mcp" --save-exact @anthropic-ai/sandbox-runtime@0.0.83 @playwright/mcp@0.0.86
python3 -B tools/permissions/probe_srt.py
python3 -B tools/spec-harness/test_claude_permissions.py
```
- ブラウザバイナリは固定Playwright版の公式手順で事前に専用インストール先の browsers/ に準備。SRT内でダウンロードしない。ネットワーク既定拒否は従来のサイト閲覧を制限する。既存Actions/PlaywrightのQA経路は維持し、MCP側の接続先を増やす場合は別途承認・検証。Chromiumの起動に失敗してもnested sandboxやネットワークの弱体化、Dockerソケット開放は禁止。
- probe_srt.py は本物の秘密を使わず、通常ファイル読取、ダミー.env/secrets拒否、環境変数除去、書込拒否、ホストloopback拒否を親・子・孫で確認する。終了0のみ合格、2は依存/実行不能、他は失敗。プロキシ経由の外部通信拒否とMCP実際の接続は別途確認。probeは実Claudeセッションの保証ではない。実機受入時にClaudeのRead/BashとMCP両方を確認し、合否を記録する。
- 管理者が制御する設定（managed settings）や専用実行ユーザーにより境界を固定することが望ましい。repo設定だけで管理者権限の固定はできない。必要に応じ、Claude起動時の `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` を専用環境で検証し、HTTP MCPの認証と衝突しないことを確認。Hooksも含む全プロセス隔離は専用VM/コンテナで実施する。
参考: https://github.com/anthropics/sandbox-runtime/tree/v0.0.83 、https://code.claude.com/docs/en/sandboxing

## 2026-12-03 統合前の照合
PR #934 最新版の GitHub HTTP 読取専用エンドポイント `/mcp/readonly` を採用。Playwrightのローカル閲覧許可は #934 の直接起動設定を移植せず、SRTの全通信拒否を優先する。隔離されたブラウザから既存ローカルプレビューに接続できるとは限らないため、既存ActionsのブラウザQAを使用し、必要な通信例外は別途仕様・承認・検証を要する。
