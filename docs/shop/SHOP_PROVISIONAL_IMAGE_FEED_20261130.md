# ショップ画像の仮割当（2026-11-30）

制作元: [Illustration AI Studio](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio)
確認サイト: https://koda24-cell.github.io/koda24-cell-illustration-ai-studio/shop.html
データ: https://koda24-cell.github.io/koda24-cell-illustration-ai-studio/shop-assignments.json

## 動作
- ゲームのショップ表示時に、スタジオが発行する軽量JSONの公開・正常完了・切り抜き済み候補を仮表示する。
- アイテムID（例: `shop:item:sword` → `sword`）を照合し、完成済みv番号の小さい候補を優先する。サイトには別案をすべて残す。
- 読込エラー、PNG欠落、GitHub Pagesが非公開になった場合は、既存のゲームアイコンをそのまま使用する。
- 正式な `assets/` 内への画像移動、`approvals/approvals.yaml` の変更、購入/売却ロジック・アイテム能力・セーブデータ変更は行わない。
- 画像は公開確認サイトを参照するため、実画像のローカル固定保存・販売素材化とは別である。

## 確認と正式採用
- 本機能はユーザーが指定した **暫定表示** であり、画像の品質や正式採用を保証しない。
- 制作側の`studio-runs`に画像が保存され、公開条件が満たされてサイトが更新された場合のみ仮画像に加わる。
- 本採用時には画像内容・PNG透過・権利・品質を確認し、ユーザー承認後に正式素材として恒久保存する。
- 仮割当を停止するには `index.html` の `shop-preview-art.js` 読込みを削除すれば、従来アイコン表示に戻る。
