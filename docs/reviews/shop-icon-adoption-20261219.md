# 商店アイコン15点の正式採用（2026-12-19）

- 承認：樹神 2026-12-19。対象は既存ゲームの `assets/ui/shop-*.webp` 15点であることを明示確認。別の生成候補・店主画像は対象外。
- 元土台：development `31f8f6ad04131aef610a2a9b0f7e06a3fb8d8d81`、`shop-shelf.js` の kindArt 10点、bladeArt 5点。既存の参照は変更不要。
- 現物の検査：15/15個のRGBA WebP（各256×256）をデコード、Git blob SHAを現行developmentと照合。全ファイル同一、総236010 bytes。新規生成・再エンコード・画像上書きなし。
- 制作者・出典：既存 [ASSETS_CREDITS.md](../../ASSETS_CREDITS.md) の Codex / OpenAI ImageGen の制作記録を継承。正式採用はゲーム素材としての決定であり、main公開の許可ではない。

| 正式採用パス | Git blob SHA | bytes |
|---|---|---:|
| `assets/ui/shop-armor.webp` | `bf2b86980404e9f601ca9ae06af640ffde6a973a` | 23338 |
| `assets/ui/shop-charm.webp` | `4634bc24300cb6616e07a4d498565048f6a43128` | 17808 |
| `assets/ui/shop-fire-blade.webp` | `5c490be99c85a74f8e14e193a5ac5c8ff0985a58` | 13152 |
| `assets/ui/shop-forest-blade.webp` | `d93f4b5b02cf8f59645730358915bfa298530501` | 10918 |
| `assets/ui/shop-katana.webp` | `be0f30ed73e4725f97f00d0c8f0bdfe33a8b55c6` | 9500 |
| `assets/ui/shop-knuckle.webp` | `f435542fb6eef2f356dd2a4f9b600ad99b73aea9` | 22230 |
| `assets/ui/shop-material.webp` | `423137ea0a7a0a8ce4ad45e02fe5a5a488496796` | 23662 |
| `assets/ui/shop-potion.webp` | `d19e0540379ca9fa52a0a14e1ae6743f1d599131` | 19016 |
| `assets/ui/shop-scimitar.webp` | `4b4a048a90d5da6ad63f50274f09a9db9a569549` | 12050 |
| `assets/ui/shop-scroll.webp` | `b35498c46112aed70014b1a3d162a86bb1281b23` | 19288 |
| `assets/ui/shop-shield.webp` | `3dbba2abcb73d6d05538c9bcdb426fa4a1a84391` | 20376 |
| `assets/ui/shop-short-sword.webp` | `fb968de1d76299ff1c1bbcbb3b4f9b1948b31b48` | 9342 |
| `assets/ui/shop-staff.webp` | `a6520b3abfedb710f8eea2d5db75e58ed2395e93` | 11694 |
| `assets/ui/shop-sword.webp` | `a9f197942b4a1ef5b9c02ffc22b3d50751c0a3f2` | 11922 |
| `assets/ui/shop-thunder-blade.webp` | `663bb3482076abffad179d125f88586777c077bf` | 11714 |

## 元データ保持

- `assets/ui/shop-kind-art-source.png` — `346bc22c8dbe3c93d1e3ea38c1b7ed7e2e5f3e12`。
- `assets/ui/shop-blade-art-source.png` — `b9d5f0c4550663cf937446e473395e63172cae3e`。
- 既存の商店商品、価格、購入・売却、セーブ、表示ロジック、画像読み込み失敗時のフォールバックを保持。
- #876由来の別の試用画像・店主の採否は変更しない。今回の正式採用の対象ではない。
- 今回はすでに配備済みの画像を正式採用として記録する変更。ゲームの見た目は改造しない。実画面上の商品画像の確認結果は配信QAと区別する。main・公開反映なし。
