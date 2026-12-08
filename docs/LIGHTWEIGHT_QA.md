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

## UI画像フィードバック（Unity記事からの現行ブラウザ版への応用）
正本: [UI-VISUAL-FEEDBACK](specs/ui-visual-feedback/spec.json)。PR #907の差分比較案を現行のスマホiframe・戦闘テストを保持して移植。既存PlaywrightとPillowのみ使用。
- 通常の操作QAは従来通り。明示的に環境変数 `QA_CAPTURE_DIR` に新規ディレクトリ（親は既存、repo外を推奨）を指定した場合だけ、PC 1920×1080・横スマホ 844×390のhome/formation/shop/training/settings/compendium/achievementsを実撮影。スマホはiframeだけでなく外側Page全体を撮る。撮影できない場合はcaptureErrorsに記録し、操作結果と分離する。実セーブを使わない既存fixtureを利用。
- 同じ版・状態・比率の基準画像と修正後画像を比較する。基準は修正前撮影または同じサイズ・状態・ファイル名に整えた承認済みデザイン。ファイル名は `1920x1080-home.png` など。原画は別保管、上書き禁止。基準がなければ未検査。RGB最大チャネル差20超の画素率・外接矩形は修正候補を絞るための補助で、フォント/アニメ/意図的変更を区別できない。欠損・破損・サイズ違いは未比較。画像を目視し、仕様・実操作・人の承認を別に確認。
- bash例: `QA_CAPTURE_DIR=/tmp/ui-before node tools/qa/button-smoke.mjs`。PowerShellでは `$env:QA_CAPTURE_DIR = 'C:/temp/ui-before'` を設定し、同じnodeコマンドを実行。修正後は別の新規ディレクトリを指定。比較: `python tools/qa/ui_visual_compare.py --before /tmp/ui-before --after /tmp/ui-after`。必要に応じ `--require-complete`（欠損等のみ終了2、差分は不合格にしない）。実画像は許可済みの保管先にのみ保存する。
- 同じ軽量QAジョブの自己検査と、撮影コード変更時だけ実14画面の撮影・同一入力比較fixtureを実行。これは撮影経路の検査であり、修正前後の実画面差分検証ではない。画像はrunner一時領域、アップロードは従来のJSONのみ。CIの実結果確認後に検証済みとする。追加依存・新ジョブ・外部送信・自動修正なし。
- 既存自律ループへ実画像と差分報告を入力として渡し、許可済み範囲で最大3試行。戦闘・探索・回転・実端末・セーフエリアは別の専門QAを維持する。既存の#907参照切れ/triageの残項目はこのPRでは統合しない。

## 実ゲーム表示異常の検出・復元実証（2026-12-08）
[仕様](specs/ui-feedback-demonstration/spec.json)。撮影fixtureのPC・横スマホホームで、共通メニューの6つの子ボタンと各一意な画面IDを照合。編成ボタンの画面内矩形を取得し、正常・一時的なopacity 0・元style復元の3状態を同じ矩形で実撮影する。差分率1%以上、復元差分1%以下かつ異常差分より小さいことを検査。JSONのみ報告、画像はrunner一時領域。元ゲームファイルやユーザーセーブは変更しない。UnityのPrefab生成/PSD処理や独立AI修正の実証ではない。実CI検証済み: [run 47970701656](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/47970701656/job/147155748604)、PC差分8.8845%、横スマホ11.7054%、復元後ともに0%。14画面、45操作/戦闘項目、実行時エラー0。#980はdevelopment統合済み。

全開発分野での適用原則・対象別QAは [実成果フィードバック](agent-guides/evidence-feedback.md) を参照。
