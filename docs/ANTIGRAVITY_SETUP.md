# Google Antigravity 共同開発導入 (2026-12-01 JST)

## 利用経路と費用の境界
- 個人 Google AI 契約: 公式 Antigravity App / CLI / IDE を本人が公式 OAuth で使用。Plus/無料は週次枠。180円契約の正確なプラン・更新価格・残量は本人の Google One で要確認。
- CLI の headless モードは直接スクリプト・CI 用。第三者エージェント内へのラップ、アカウント回転、OAuth トークンや OS キーリングの持ち出し・共有は禁止。個人契約を API 無料枠へ転用しない。
- GitHub Actions: 既存の Gemini API を保持。公式 CLI の API key モードは modelProvider=gemini と GEMINI_API_KEY が必要で、月額枠ではなく API の条件に従う。Cloud ADC / 従量課金 / 有料契約変更は使用しない。無料モデル・料金確認が済まない推論は実行しない。
- 最初の Actions 検査は公開標準ランナーでインストールと version のみ、秘密なし、ゲーム入力なし、推論なし。未検証コードを本番へマージしない。

## Windows 本人操作
1. https://antigravity.google/download から公式 Windows App または CLI を選ぶ。CLI は https://antigravity.google/docs/getting-started?tab=cli の公式 PowerShell 手順。ダウンロードしたスクリプトを検査してから実行する。
2. 新しい PowerShell で agy --version、続いて agy。購入した Google アカウントで公式ブラウザ認証。パスワード・コードを他者に渡さない。従量課金は選ばず、データ収集設定を確認。
3. /usage で利用枠を確認。初回は空の作業フォルダで実行し、読み取り専用の短い試験から開始。PC操作は本人が行う。
4. 共同開発時は最新 development を取得し、独立 worktree / feature branch で AGENTS.md と関連資料を読む。plan モードから開始。外部送信の許可範囲、非公開素材、鍵、個人情報を守る。
5. 最初の制作課題は既存の魔術師2Dアニメーションの改善計画。髪/腕/衣装独立の動き・既存素材保全・検証方法を提案し、実装は別PR。元SHA、担当、差分、検証結果、NOT_APPROVED を記録。main・公開範囲・配信に触れない。

## 既存連携
docs/GEMINI_COLLABORATION.md と tools/gemini/context_index.py を維持。metadata-only index は外部AI送信なし。CLI の実機インストール・本人認証・CI 動作は未確認。新規制作システムの構築より既存ツール再利用を優先する。

## 公式資料
- https://antigravity.google/docs/plans
- https://antigravity.google/docs/install?tab=cli
- https://antigravity.google/docs/cli/headless/
- https://antigravity.google/docs/faq/
- https://one.google.com/intl/ja_jp/about/google-ai-plans/
