# ショップ陳列棚 UI 画像差し替え

商品棚・カテゴリ・店主・購入対象で構成するショップ画面。

- 店主 `shopkeeper-v1` は Codex が ImageGen で制作。原本は `assets/characters/shopkeeper.png`（1536×1024）。実行時は `shop-shelf.js` の `window.KotamaShopArt.merchant` に割り当てた `assets/characters/shopkeeper.webp`（672×630、約73 KiB）を表示する。開発版の仮割当。
- 商品棚の種類別イラストと一部の剣は Codex が ImageGen で制作。原本は `assets/ui/shop-kind-art-source.png` と `assets/ui/shop-blade-art-source.png`。実行時は各原本から切り出した `assets/ui/shop-*.webp` を表示する。開発版の仮割当。
- 商品画像や店主画像の読み込みに失敗した場合は、商品アイコンまたは「武具店の店主」を表示する。
- `window.KotamaShopArt.items` は既存商品IDをキーとする画像パス辞書（例: `potion`）。画像未設定時は既存アイコンを維持。
- `css/18-shop-shelf.css` の `--shop-bg-image`、`--shop-shelf-image`、`--shop-counter-image` に必要な承認済み背景画像を設定。現状は `none`。
- 元の購入、装備比較、解放条件、売却、所持数、ゴールド処理は `script.js` の既存ハンドラーを使う。チュートリアルでは既存レイアウトに戻す。
