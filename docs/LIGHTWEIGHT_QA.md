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
