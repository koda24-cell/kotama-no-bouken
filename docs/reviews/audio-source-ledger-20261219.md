# 音源取得経路・未使用SE整理（2026-12-19 樹神承認）

基準 development `3a67b68257acce169f886c613611778553fc76ab`。既存の[音量・試聴測定](audio-acceptance-20261219.md)を保持。現在使用・割当中の音源は20 BGM、17 SE。音源の配置・音量・再生・クレジット導線変更なし。

## 未使用SE

- `assets/se/レトロアクション.mp3` のみ現行ツリーから除外。元blob `9c375fcf8f790da828ece0196ce59a7b9d0fecfd` (6,270 bytes)、元コミット `3a67b68257acce169f886c613611778553fc76ab` に保持。ローカル取得物も同一blobを確認。タグ：レトロアクション1／DOVA-SYNDROME／稿屋 隆。
- HTML/JS/MJS/JSON/CSSの実行時ファイル159/159を検索して当該ファイル名、拡張子無し、URI表現の参照0。動的な参照の関連コードも確認。復元は旧blobを新規コミットで戻す。過去コミット、過去配信、他音源は削除しない。

## 正規取得経路

DOVA-SYNDROMEは2026-09-15にOpenTracksへ名称変更。公式[アカウント案内](https://opentracks.com/help/articles/account/)では登録・課金不要で個別の検索・試聴・DLが可能。旧URLを同一IDの公式曲ページに照合し、作者・題名・バージョンを確認して個別に取得、ローカルでSHA-256・音声時間・必要なら波形比較。配布終了・不一致は作者／元入手記録確認まで保留。Sunny day shoppingで実際に登録・支払なしの個別取得を完了。残りの取得物のハッシュ照合は未実施。

[公式ゲーム利用案内](https://opentracks.com/help/articles/game_trpg/)、[現行ライセンス](https://opentracks.com/help/articles/license/)。案Aはゲーム組込時の条件に対応するが、素材単体の再配布を許すものではない。公開Gitへの音源原本格納については公開判断前に別途確認・解消が必要（履歴削除・権限拡大は禁止）。本編使用曲のみサウンドテスト可。既存規約と3か所のクレジットを保持。取得元未確認の音源を同名という理由だけで差し替えない。

## 全現存音源の記録（37点）

公式取得経路18件（うち1件実体一致、17件候補）。公式ページが見つかっても他曲の実体同一性・提供元条件は未確定。残り19件は元の制作資料・購入/ダウンロード記録を確認する。制作由来・作者を推測で確定しない。

| ファイル | Git blob SHA-1 | 出典候補 | 証拠状態 |
| --- | --- | --- | --- |
| `assets/music/Final Battle Arc.mp3` | `6dedfde139e44f45f3486eac99d2d5ce01e89cf1` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/music/Final Battle Overture.mp3` | `8cecac51ed331c1b5441110e1a75e74c724a9a3e` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/music/March_for__delightful_future.mp3` | `15530f9b84b7fb443c91dcb332031529ddb239b1` | 松浦洋介（埋込artist一致） / [公式取得候補](https://opentracks.com/bgm/detail/17112) | タグ＋公式題名・取得物一致未検査 |
| `assets/music/exploration/floor1/instrumental-fantasy-dungeon-exploration_bgm_20261123-225115.mp3` | `7ff77adff6899b2b8705a44def186c0ca3d4db7a` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/music/exploration/floor5/dark-instrumental-jrpg-exploration-bgm_20261123-230609.mp3` | `5cec6b137ce4e012dbf06c2841eefa9b4b85cdc9` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/music/ストーリー/古き剣.mp3` | `54c4752fdba839b3f5e1f26f85275de10796cb8e` | のる / [公式取得候補](https://opentracks.com/bgm/detail/23147) | 公式題名・取得物一致未検査 |
| `assets/music/ストーリー/沈黙の聖堂.mp3` | `5decfc11fdaf1044f8ca31ed358ae047c6285b0c` | のる / [公式取得候補](https://opentracks.com/bgm/detail/23475) | 公式題名・取得物一致未検査 |
| `assets/music/仕分け雨/Digilune.mp3` | `ed3baf20702b716073d499b5ff7cc08027712769` | shimtone / [公式取得候補](https://opentracks.com/bgm/detail/22884) | 公式題名・取得物一致未検査 |
| `assets/music/仕分け雨/Sunny_day_shopping.mp3` | `dd190d883df50c484a285b4a11b23324d864e0ed` | Yuli (Yuli Audio Craft) / [公式取得候補](https://opentracks.com/bgm/detail/22156) | 公式ダウンロード実体一致（下記証拠） |
| `assets/music/仕分け雨/あやしいお店.mp3` | `990e17d18413f67aa3d77ebd50e49ccd5482d21f` | Make a field Music / [公式取得候補](https://opentracks.com/bgm/detail/23169) | 公式題名・取得物一致未検査 |
| `assets/music/仕分け雨/夜闇に、風に紛れて.mp3` | `c26382cc564faca938f830023aa503805b345d6a` | 蒲鉾さちこ / [公式取得候補](https://opentracks.com/bgm/detail/17734) | 埋込題名・作曲者・再生時間一致・取得物一致未検査 |
| `assets/music/戦闘/Deckrail.mp3` | `1c94e36b9afa861806df0a28874f114ba4171ca2` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/music/戦闘/Derringer.mp3` | `3933ac67556b4cfd2b03776d10ab13e3d60e0abf` | 公式曲ページにて確認 / [公式取得候補](https://opentracks.com/bgm/detail/23971) | 公式題名・取得物一致未検査 |
| `assets/music/戦闘/Do_not_go_against_me.mp3` | `2efc1de1a138e5374053d8a69b2994404b3c1c50` | yourai / [公式取得候補](https://opentracks.com/bgm/detail/4435) | 公式題名・2016タグ・取得物一致未検査 |
| `assets/music/戦闘/Leathers_Motorcycle.mp3` | `d16860e3458b85e3133e041cf6f25c35094b9be8` | shimtone / [公式取得候補](https://opentracks.com/bgm/detail/22953) | 公式題名・取得物一致未検査 |
| `assets/music/戦闘/Lower_Sanctum.mp3` | `f77745a9678eb2a6e42b32ade38b109fa0950c49` | 公式曲ページにて確認 / [公式取得候補](https://opentracks.com/bgm/detail/22763) | 公式題名・取得物一致未検査 |
| `assets/music/戦闘/Sakura_Mellows.mp3` | `c569a3a681142c7d6385af21715d9eb657ec6d09` | 公式曲ページにて確認 / [公式取得候補](https://opentracks.com/bgm/detail/23258) | 公式題名・取得物一致未検査 |
| `assets/music/戦闘/Soldiers.mp3` | `8f312010a74e6fe3f866b5632559fb37ec339674` | shimtone / [公式取得候補](https://opentracks.com/bgm/detail/23032) | 公式題名・取得物一致未検査 |
| `assets/music/戦闘/Swirling_Black.mp3` | `8ca09c9fd80e68967ca3bc2e2c46be4695096810` | 公式曲ページにて確認 / [公式取得候補](https://opentracks.com/bgm/detail/23774) | 公式題名・取得物一致未検査 |
| `assets/music/戦闘/Zero_Defects.mp3` | `e2e81b548ebc996bbbe1bec361fd77adbf7478d2` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/bukikyouka/決定ボタンを押す10.mp3` | `846fff0abbd75981a91ed5406ac6a2eadf0b7604` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/haiboku/おやすみ.mp3` | `7605eb23d8625fa1db308f19e0469e683d666a96` | ilodolly (Merry bad ending) / [公式取得候補](https://opentracks.com/se/detail/384) | タグ＋公式題名・取得物一致未検査 |
| `assets/se/home/決定ボタンを押す33.mp3` | `9f84959d4695c646885af8c6a3a5c120a46f65c4` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/senntou/ダメージ.mp3` | `ac8689f8b47fb2d0f7baec804a4b0c1f0e92c619` | 稿屋 隆 / [公式取得候補](https://opentracks.com/se/detail/224) | タグ：ダメージ1／DOVA・取得物一致未検査 |
| `assets/se/senntou/打撃音_3.mp3` | `e31fd8418986c7bcf8419088a1d281f78e729261` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/senntou/斬撃音.mp3` | `a80ad73a78199d47cf255a0b0d1dca757a16de99` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/senntou/決定ボタンを押す15.mp3` | `6a2cf82838c59a8f3fb6735672c32a04927946ef` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/shop/決定ボタンを押す14.mp3` | `121db7c84937ed7d30fcd5829e56de54867c0a4d` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/syouri/アイテムを入手2.mp3` | `b7bb77b267cbb404d0f3a29bb58b12ee52bd75c2` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/tekikoudou/16bitアタック.mp3` | `82f2c9c9d5bcf93327ae2529ce41ad9cc7155e67` | 稿屋 隆 / [公式取得候補](https://opentracks.com/se/detail/325) | タグ：16bitアタック1／DOVA・取得物一致未検査 |
| `assets/se/tekikoudou/スライムの攻撃.mp3` | `673d69e03088f671354904474f337cf5746745c0` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/tekikoudou/ドラゴンが火を吐く.mp3` | `cef4e0e8d8f9fc1afda82edaba57a192e768973c` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/tekikoudou/ドラゴンの鳴き声1.mp3` | `2b3341ff97268c6c7c6bde8ed15718444d2d016c` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/tekikoudou/ドラゴンの鳴き声2.mp3` | `72fd5a1228a9280f0c4f8c1f2d1b4de781944ebc` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/unionskill/キラーン！.mp3` | `a1c1dc0c89fb8b8fd8e63277f1a9904ce6297386` | 稿屋 隆 / [公式取得候補](https://opentracks.com/se/detail/1078) | タグ：キラーン！1／DOVA・取得物一致未検査 |
| `assets/se/unionskill/居合抜き1.mp3` | `fd3136a1fc678fda2adeb92ab8d69a716cb5630c` | 未特定 | 現物保持・入手記録確認待ち |
| `assets/se/unionskill/聖魔法.mp3` | `889b7af97a8d3e0528139f7b776cfdbfd49a5fbb` | 未特定 | 現物保持・入手記録確認待ち |

## 正規取得実証：Sunny day shopping

- 公式曲ページ https://opentracks.com/bgm/detail/22156 → [公式ダウンロードページ](https://opentracks.com/bgm/detail/22156/download) → トラック1、非ループ。登録なし・追加費用なしでMP3を正常取得。
- 公式取得物・現行リポジトリ音源の双方：1,998,424 bytes / 124.865306秒 / SHA-256 `c2b356b4a6334135fb4ea2f43ba3f802883bb7236a009b2e4025c30090b06cf8` 完全一致。Git blob `dd190d883df50c484a285b4a11b23324d864e0ed`。再取得物は検証に使用、既存原本の再登録・上書きなし。
- 実体の由来を裏付けられたが、ゲーム組込以外の素材単体公開を許可する根拠ではない。

## 継続検査

公開前に取得元から正規取得してファイル同一性・規約を確定させる。実物一致未確認の楽曲、原本単体配布問題は公開保留項目。保護プレビューで既存BGM・SE・試聴・保存の回帰確認を行う。削除は上記1点に限定する。
