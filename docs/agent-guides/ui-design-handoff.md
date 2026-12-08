# UI設計・実装の受け渡し（Figma / PSD / Unity）

参考: https://developers.wonderpla.net/entry/2026/08/26/110022
正本: [UI-DESIGN-HANDOFF](../specs/ui-design-handoff/spec.json)

## 目的・境界
現行ブラウザ版の実画面をV0として固定し、改善案V1以降と分離する。Figmaは編集可能な設計原本、Gitは実装・承認済み仕様・検証記録の正本。画像生成による現行画面の代用は禁止。ゲームのHTML/CSS/JS・素材・配信・セーブはこの導入では変更しない。

## 実測データ取得（手動、既存ローカルfixture）
既存の軽量QAのPlaywright/ChromiumとローカルHTTPサーバを利用する。準備は [LIGHTWEIGHT_QA](../LIGHTWEIGHT_QA.md) に従う。出力先は存在しない新規ディレクトリを指定し、公開Git・Actions artifacts・外部サービスに自動送信しない。
```sh
node tools/qa/ui-design-handoff.mjs --self-test
QA_UI_HANDOFF=1 QA_CAPTURE_DIR=/tmp/kotama-v0-ui node tools/qa/button-smoke.mjs
QA_UI_HANDOFF=1 QA_BATTLE_CAPTURE_DIR=/tmp/kotama-v0-battle node tools/qa/test-unified-mobile-battle.mjs
```
PowerShellでは各環境変数を $env:QA_UI_HANDOFF = '1' 等で設定し、対応する node コマンドを実行。終了後に環境変数を解除する。通常QAでは未設定のまま。ローカルfixtureのみ、個人セーブ・認証付き実サイトからの自動抽出を行わない。画像と同名の .structure.json を並べて保存。失敗、上限到達、不足は未確認とする。

## 構造データ・共通部品
- 親子関係、DOMタグ・ID・class・role、表示矩形、許可リスト内のcomputed style、image/canvas/text/control/container分類を採取する。入力値・テキスト本文・画像URL・任意属性・CSS URLは収集しない。画像・文字の実物は別途許可済みソースまたは撮影から確認する。
- DOMの矩形はゲームframe内のCSS px。PCでは外側viewportと一致。横スマホiframeは外側のiframe矩形を別途記録する。枠なし・回転なしの場合、外側座標は x=iframe.x+local.x*(iframe.width/inner.width)、yも同様。余白・border・回転・clip・transformは実画面から確認し、単純な1:1変換を仮定しない。幅高さも同じ倍率。3D/Canvas・画像・疑似要素・背景・フォントの完全な変換は保証しない。
- 命名は Screen / Section / Component / Element の意味を持つ階層。例: Battle / PartyHUD / Member / HP。共通ボタン、HP/SP、装飾枠などは既存部品を優先して対応を記録。V0で既存配置・装飾を勝手に変えず、V1で必要な部品だけ改善。
- Figma編集用に読み込む際、スクショを比較基準とし、現行画像素材・文字・配色を取得できない部分は未再現と表示。全体スクショの貼り付けだけでは編集可能UI完成としない。Figmaへの転送・権限・プラン制限は個別確認。
- PSD/PSBの原本・合成PNG・レイヤーの意味を同じ契約で扱う。Unityでは既存 [Unity制作パイロット](unity-psd-prefab.md) のPrefab/アンカー/LayoutGroup/実Editor検査を再利用。PSD抽出・実Editor・自動変換は別工程で未実証。

## 比較・修正・知見蓄積
V0基準のコミットSHA、画面、状態、サイズ、撮影PNGのハッシュを記録。候補画像を同一条件・同一ファイル名で書き出し、既存 `tools/qa/ui_visual_compare.py --before <baseline> --after <candidate> --require-complete` を再利用。差分率は診断用。実際の操作・表示・画像を目視し、はみ出し、階層、文字、タップ対象、左右safe area、HP/SP、地図を照合。既存自律ループの上限（最大3試行）で許可範囲のみ修正。原因と修正前後の証拠を既存PR/仕様/本手順に追記し、全AIが共有する。正式採用はユーザー承認。実ブラウザやFigma/Unityが未接続なら未確認として停止する。

## 今回の状態
構造取得ヘルパーと既存fixtureのopt-in経路を追加。Figma実画面変換、PSD/PSB抽出、Unity操作、自動修正の完全連携は未検証。公開配信・依存追加・料金変更なし。
