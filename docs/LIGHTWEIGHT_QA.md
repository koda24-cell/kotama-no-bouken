# 共通軽量QA — GPT / Codex / Claude / Gemini (2026-12-02)

対象は機械的な3検査のみ。AIによる設計・美術・難しい原因究明を置き換えない。既存の shop-shelf-ui-check / shared-party-hud-check / browser-image-lifetime / candidate-asset-safety-audit / f1-v7-normal は変更せず、追加検査を省略する理由にしない。

- Python: PR差分の追加・変更ファイル。画像はPillow verifyと全フレームdecode（上限あり）、ZIPは展開せずCRC、GLBはヘッダー/チャンク長/JSON。SHA256は識別用で既知の正解ハッシュとの照合ではない。未対応形式（MP3、Blend等）・サイズ/フレーム上限は not_checked。削除は差分検査の対象外。ウイルス検査・GLBの完全な妥当性・参照欠損検査の代替ではない。失敗はCI失敗。
- Actions: 変更されたJS/MJS/CJSはNode構文検査、Pythonは実行せずcompile、JSON/GLTFはparse。CSS/HTMLの厳密な構文検査は対象外。
- Playwright: 既存 browser-image-lifetime の実績あるfixtureを再利用。PCクリックと横スマホタップで拠点ナビ（編成・ショップ・強化・設定）、図鑑・実績、メニュー開閉、保存/読込ダイアログ開閉を検査。実セーブ/購入・戦闘・縦画面回転・各ボタン網羅は未対応。ゲーム変更なし。ブラウザのエラーを報告。アセットのみのPRはブラウザを原則省略、既存の専門QAは維持。
- 標準公開runner、read-only、1 job、15分上限、PR単位concurrency、AI/API・Secrets・再起動ループなし。配信なし。新規PRだけでなく関連パス変更時に実行。手動実行は直前コミットとの差分のみ（default branch登録の制約あり）。
- AIは一度結果JSONを取得し、失敗箇所を優先調査する。実行中の過剰ポーリング禁止。合格でも美術品質・承認・全機能の保証にはしない。未検査を合格扱いしない。

## ローカル
既存Python 3.12/Node 22環境:
```sh
python -m pip install Pillow==13.0.0
python tools/qa/check_changes.py --self-test
python tools/qa/check_changes.py --base <base-commit>
npm install --no-save --package-lock=false playwright@1.51.1
npx playwright install chromium
# 別プロセスで python -m http.server 8000 --bind 127.0.0.1
node tools/qa/button-smoke.mjs
```
結果: qa-output/changes.json, qa-output/buttons.json。CIでは7日間artifact保存。公開不可の素材・認証情報・画面画像を出力に含めない。導入時点では実CI成功を確認するまで未検証。

## 高効果の追加QA（2026-12-02）
- 既存の配信用 build_runtime_bundle.scan を変更せず再利用。base/head の静的参照欠損の組を比較し、新規・解消・既存件数を references.json に記録。配信・コピー・公開はしない。ヒューリスティックのため新規欠損候補はレビュー扱い（自動的に不合格にしない）。動的生成パスや画像の意味上の誤割当は未保証。
- 既存のPC/横スマホの実操作テストで7画面ずつ撮影。baseは一時worktreeから同じテストを行い、RGB差分20超の画素率と外接矩形を visual-delta.json に保存。撮影欠損は未検査、差分は意図的な変更も含む。スクリーンショットはrunner内のみ、アップロードしない。美的品質と不具合の最終判断はAI/人間。
- triage.json: 構造化結果とstepの状態から原因候補（メモリ、通信、欠損、構文、破損、タイムアウト、操作、unknown）を分類。失敗したstepの生ログは必要時だけ参照。ログ全体をアップロードしない。依存インストール等の未分類失敗はjob/step状態を確認。原因の断定や自動修復はしない。
- 同じ軽量QAの1ジョブを再利用。base checkoutは対象変更時のみ、画像比較は既存browser対象時のみ。15分上限と既存権限を維持。比較用の追加処理時間は実測が必要。
- 既存QAの初回成功: https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46831896057 (PC/スマホ各22操作)。本拡張は初回CI成功まで未検証。
