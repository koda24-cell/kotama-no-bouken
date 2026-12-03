# 自律実行の共通権限 — MUST（実機受入待ち）
正本: [仕様](../specs/claude-permissions-must/spec.json)、実行設定: [settings.json](../../.claude/settings.json)。

- deny > ask > allow。通常のプロジェクト内編集は acceptEdits、明示した日常検査・Git状態確認・公式ドキュメント・限定GitHub読取は自動許可。未知の操作は確認。非対話で承認が必要なら停止し未実施と報告。bypass/autoモードやsandbox回避は禁止。
- .env（例示ファイルも含む）、secrets、鍵ファイル、認証ファイルは読み書き禁止。秘密はAI作業環境に置かない。既存GitHub Secretsは承認済みの必要なジョブだけに渡す。ログ・PR・画像・外部サービスに転送しない。
- 権限、MCP、workflow、ガード、開発規則を変更する場合は人間レビュー。直接mainへの反映・強制push・破壊操作は禁止。push・依存導入等は確認。既存の限定実行経路を使う。GitHub側のブランチ保護・トークン権限は別層であり未変更。
- WebFetchは列挙済みHTTPSドメインを許可、それ以外はPreToolUseで確認。非HTTPS、ユーザー情報入りURL、非標準ポートは禁止。WebSearch、curl/wget、gh、ブラウザ、MCPは別経路。ドメインリストは全通信の強制境界ではない。未知のMCPは承認を求め、GitHubはPR #934の読取専用構成・限定トークンを確認してから指定ツールのみ使用。Playwrightは隔離ブラウザで承認。全MCP自動承認は禁止。
- Linux/macOS/WSL2の厳格sandbox必須。failIfUnavailableで隔離なし起動を拒否、allowUnsandboxedCommands=false、Bash一括許可なし。機密パス読取制限・既知秘密環境変数除去を併用。ネイティブWindowsは起動できないためWSL2または既存隔離環境へ。Dockerソケットを開放しない。
- Read/EditとBashの文字列照合だけでは任意コード経由の操作を完全に防げない。Hooks・ローカルMCPはBash sandbox外。信頼済みコードのみ、別ユーザー/コンテナ・最小権限・秘密なし環境を使用。リポジトリ設定は改変不能ではなく管理設定による固定・GitHub側保護は別受入。別AI/Work/Actionsにはこの設定は自動適用されない。
 
## 統合・受入
PR #935 の PostToolUse Edit/Write を保持し、settings.jsonの hooks.PreToolUse と hooks.PostToolUse を併存させる。PR #934の .mcp.json を維持。両PRは未統合のため実際の統合差分を確認。
1. Python 3.10+で `python3 -B tools/spec-harness/test_claude_permissions.py`、既存spec-harness CIを実行。静的契約は実Claudeの権限判定を証明しない。
2. `claude --version`、`claude doctor`、`/permissions`、`/sandbox` で設定とhookの認識を確認。認識されなければ停止。実秘密でなく使い捨てのダミー.env/secretsを人間が用意。
3. 通常の編集・git status・単体テスト、ダミーへのRead/Edit/Write/Grep/Bash直接・間接アクセス拒否、重複allowに対するdeny/ask優先、sandbox外再試行拒否を確認。実破壊・push・公開は行わず、権限表示または使い捨てローカルrepoで確認。
4. 許可・未知の無害なURL、MCP読取/未許可操作、既存PostToolUse、Windows/WSL2を確認。追加課金禁止。実秘密を持つプロセスやMCPを使用しない。許可不足を安易に広げない。
5. 合否件数、確認が発生した操作、未確認、改善点、実際のバージョンを簡潔に報告。実機受入前は正式運用済みとしない。
公式: https://code.claude.com/docs/en/permissions / https://code.claude.com/docs/en/sandboxing / https://code.claude.com/docs/en/settings-reference
