# Claude Code 編集後フック（pilot）
正本: [spec](../specs/claude-post-edit-hook/spec.json)。共通リント/CI・任意pre-commitを置き換えない。
- プロジェクトの .claude/settings.json が PostToolUse の Edit/Write 成功時に同期commandを起動。stdin JSONの tool_input.file_path だけを使用。Nodeの構文検査は .js/.mjs/.cjs のみ。外部、リンク、2 MiB超、非UTF-8、構文不正は変更せず通知。assets/vendor/dist/node_modules/minified等は対象外。全体走査、AI呼出、ダウンロードなし。
- 意図的に掃除対象とするデバッグ文は単独行の末尾に `// @debug` を付ける。例: `console.log("debug"); // @debug`。AST上で直下の単独文かつ引数がリテラルのみの場合に空文へ置換し、ASI・directive境界を保持。無印ログ、式の評価、文字列内、コメント内、条件直下は保持。マーカー付きでも安全性を判断できない文は残す。変更前後の構文確認、原子的置換、短い通知。
- Node 22推奨。マーカー付き掃除だけ固定TypeScript 5.8.3が必要。許可された環境で一度 `npm install --prefix tools/hooks --ignore-scripts --no-audit --no-fund --package-lock=false` を実行。未導入/版違いは変更せずexit 2。毎編集でインストールしない。構文検査は追加依存なし。
- 既存harness unittestから基本fixture実行。完全fixtureは `node tools/hooks/test-post-edit.cjs --parser`。依存未導入時のASTテストskipは未検証。
- Claude Code実機確認: 最新ブランチをcheckoutし、信頼済みプロジェクトの新セッションで /hooks を確認。通常Edit/Writeで一時JSにマーカー付きログ、無印ログ、副作用付きログを作り、直後に再読込。対象外、構文不正、依存なしの通知も確認し、一時JSを削除。実機の発火・OS別・権限設定は別途確認し、未確認は合格にしない。
- Bash/外部編集には発火しない。exit 2は編集を取り消さない。フックを無効化できる環境もある。強制ブランチ保護ではなく、既存PR検査は引き続き必要。PreToolUseでの危険コマンド禁止やStopフックは過剰制約を避けるため今回対象外。
- 復旧: 当PRのrevert、または該当PostToolUse設定のみ除去。既存設定・検査は維持。
