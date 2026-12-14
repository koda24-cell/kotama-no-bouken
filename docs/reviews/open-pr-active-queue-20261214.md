# 開発中PR整理後の作業キュー（2026-12-14）

最新development: `f50e49011712f5ad8a355c0f1b2d976e8d4715ee`。現在のオープン239件・重複0。元の443件から204件を保管クローズ（前回53、今回151）、マージ0。クローズは完了・統合を意味しない。元ブランチ/固定SHA/PRを残す。現在も必要な機能・素材・研究を保持し、同時に全件を着手しない。既存レイアウト、セーブ、正式素材、main、配信を変更していない。

## 優先工程

1. #1032/#1016/#997: 最新baseで既存QA、専用ブラウザ検査。#1032旧baseのCI6件成功は現行版合格ではない。
2. #277/#279/#381: 承認済み素材の恒久保存・バイナリ/ハッシュ・容量確認。#279はworkflowのみ。#277はGLB/PNGがheadにあり現行baseにない。#381は差分に実ファイル名あり、バイナリ照合は未完了。
3. #877/#1003: 第3層V4と旧セーブの回帰検査。#1026/#1027/#1033: 最新の実ブラウザ確認。未承認素材は正式採用しない。
4. #947/#929/#999/#1004/#1005/#1007/#1009: 現行環境と検査/権限の照合。#781: CLIP実推論。
5. 素材は以下の分野でまとめて作業し、固有部品の元PRを維持。旧PRのアーカイブ資料はround2.jsonへ。

## 全件一覧

### 現在のゲーム・不具合・回帰検証（53件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#24](https://github.com/koda24-cell/kotama-no-bouken/pull/24)|[GPT] スキル強化の確認ダイアログ・効果プレビュー|Draft|`2fe6bfc2a60ed23a3c3b223eaa005db1b46257b5`|
|[#34](https://github.com/koda24-cell/kotama-no-bouken/pull/34)|[GPT] 仲間所持・控え管理と控え経験値システムの実装|Draft|`ef383ffcc70fbb43a89e47aea6350d556a046bfe`|
|[#35](https://github.com/koda24-cell/kotama-no-bouken/pull/35)|[GPT] 管理者パネルのプレイヤー編集・戦闘データ操作機能|Draft|`3ae37c6d8184133cd56da5c51d745fa96cb03095`|
|[#37](https://github.com/koda24-cell/kotama-no-bouken/pull/37)|[claude] 職業変更システムの骨組み（Issue #28）|通常|`5fe19cfbcf8183132acdd1588561e832f4934aa9`|
|[#38](https://github.com/koda24-cell/kotama-no-bouken/pull/38)|[claude] 迷宮サブイベント・探索コンテンツの追加（第1〜第5階層）|通常|`168a9eeecd30c8a0c15eea0f6044a891bd2b0fb9`|
|[#42](https://github.com/koda24-cell/kotama-no-bouken/pull/42)|[claude] 職業変更後の職業依存処理・戦闘特性の整合（Issue #39）|通常|`905b280b549158829c42505b1164fd160a2a1147`|
|[#43](https://github.com/koda24-cell/kotama-no-bouken/pull/43)|[GPT] 管理者パネルの戦闘データ編集機能|Draft|`da4e412b9e6d5c9a03adf8e352cd87238505c7e9`|
|[#44](https://github.com/koda24-cell/kotama-no-bouken/pull/44)|[claude] アイテム図鑑（武器・防具・アクセサリー・消耗品・素材・製作レシピ）|通常|`7926c1d07130da07b12ba7d9534bf0f90ce07577`|
|[#45](https://github.com/koda24-cell/kotama-no-bouken/pull/45)|[claude] 迷宮の仕掛け・謎解きギミックの追加（第1〜第5階層）|通常|`4fdbfd5bc3281bea285f0fc3b7e7c353fa9242b8`|
|[#48](https://github.com/koda24-cell/kotama-no-bouken/pull/48)|[GPT] EO風ゲーム機能・開発者テスト環境の追加|Draft|`de766902112439a0da72d2070ab0f3d813faa4b3`|
|[#49](https://github.com/koda24-cell/kotama-no-bouken/pull/49)|[GPT] 世界樹風バランス・探索・素材売却の追加|Draft|`239750c39aa3f46b14d4a917782c01d813eb162c`|
|[#50](https://github.com/koda24-cell/kotama-no-bouken/pull/50)|[GPT] LUC能力値を回避計算へ統合（第1段階）|Draft|`376cc09249ec36672241360cbfbc2f729423210e`|
|[#51](https://github.com/koda24-cell/kotama-no-bouken/pull/51)|[GPT] VIT能力値を状態異常耐性へ統合|Draft|`dcd103b4c27267b7b1a875dcb766352f6edd6f4f`|
|[#52](https://github.com/koda24-cell/kotama-no-bouken/pull/52)|[GPT] LUC能力値を状態異常付与率へ統合|Draft|`78aa10a3499ad8f243563508e287bf175fbcd7a3`|
|[#53](https://github.com/koda24-cell/kotama-no-bouken/pull/53)|[GPT] AGI能力値を行動順へ正しく反映|Draft|`690c52e7bd0878f771c6483eacba3c0bfc1d3c52`|
|[#54](https://github.com/koda24-cell/kotama-no-bouken/pull/54)|[GPT] 攻撃系ユニオンの回避時ゲージ消費を調整|Draft|`c2d0be383f61ffbc6ae2ee12d86275f659dac6a3`|
|[#56](https://github.com/koda24-cell/kotama-no-bouken/pull/56)|[GPT] FOE専用素材と討伐装備の製作を追加|Draft|`1f70f41d0e3bf9a0ad2186f882d05941d62bc4e0`|
|[#94](https://github.com/koda24-cell/kotama-no-bouken/pull/94)|[claude] 宝箱・採集の状態管理／採集種別（採取・伐採・採掘）／セーブ形式11（Claude B）|Draft|`ef595b214bf548f47d7aab27dcb7df26f561ed44`|
|[#95](https://github.com/koda24-cell/kotama-no-bouken/pull/95)|[claude] 迷宮のグリッド移動・扉/隠し通路・ターン制FOE AI（世界樹再現A）|Draft|`7a029d0d8538299409ccaf88d04a8dd643e87f9d`|
|[#97](https://github.com/koda24-cell/kotama-no-bouken/pull/97)|[claude] 戦闘バランス C1 設計表と、睡眠・混乱・封じ・状態異常耐性の仕組み（C2）|Draft|`38a5df8f89a8f16416a17498800377bdc6387955`|
|[#129](https://github.com/koda24-cell/kotama-no-bouken/pull/129)|balance: 第1階層の通常敵HPを序盤向けに調整|Draft|`ca2d904faba95148d4c74e3f41803a43671ac8e9`|
|[#132](https://github.com/koda24-cell/kotama-no-bouken/pull/132)|第2階層を通常プレイでも3D固定表示に変更|通常|`793b87e3c6e6c68390c2bebbb65e8483a79fda6e`|
|[#136](https://github.com/koda24-cell/kotama-no-bouken/pull/136)|アップロード済みGIF 6種を戦闘演出へ統合|Draft|`dc291acdc587304b18555b37a8750732c5e29bdb`|
|[#146](https://github.com/koda24-cell/kotama-no-bouken/pull/146)|スキル一括習得とコンパクトなツリーレイアウト|通常|`6755273b69eff77f7d13615272b89f624333c7d4`|
|[#438](https://github.com/koda24-cell/kotama-no-bouken/pull/438)|story: 第1層1F〜3Fの全イベント再構成・地点通過シーン・地図試験・共同ボス戦|Draft|`91341700d53c115752ed3682fc08c1d6d6109329`|
|[#442](https://github.com/koda24-cell/kotama-no-bouken/pull/442)|story: 第2層4F〜6Fの『欲望と死』ストーリー・サブクエスト全面再構成|Draft|`4bf136fab03f605a52aeec96dbfcc984a3ebdabd`|
|[#833](https://github.com/koda24-cell/kotama-no-bouken/pull/833)|スマホのメモリ解放・遅延読み込みとPC/スマホの旋回負荷改善|Draft|`fc1eee8b71615e187556a3ae54c9f98acd83b60e`|
|[#837](https://github.com/koda24-cell/kotama-no-bouken/pull/837)|火トカゲの表示名をサラマンダーに変更|Draft|`ff50a9e25b1668a7b89567ce4ebbd5a0d5e590dc`|
|[#840](https://github.com/koda24-cell/kotama-no-bouken/pull/840)|Lighten ten recent enemy illustrations with pixel-identical WebP|通常|`e99a53cb1571f5bb5b32839c7949d8006f91df2f`|
|[#841](https://github.com/koda24-cell/kotama-no-bouken/pull/841)|Optimize the two latest enemy illustration uploads|通常|`edcab0e440a79f96ff26d6bd8638b8f16f347d1a`|
|[#843](https://github.com/koda24-cell/kotama-no-bouken/pull/843)|Optimize game display images without removing originals|Draft|`cb0e90b1d10192db0084f72c62586d46e85cd54d`|
|[#845](https://github.com/koda24-cell/kotama-no-bouken/pull/845)|Extend optional FOE wall occlusion trial to strata 2–6|通常|`529c288d117472c41f0d0ec89450849caf276a63`|
|[#847](https://github.com/koda24-cell/kotama-no-bouken/pull/847)|第一層1F：新人三課題・通行証・冒険者の日常イベント|Draft|`dd5df5584f021d9a8bff509dbbdc5377d75a6d4e`|
|[#877](https://github.com/koda24-cell/kotama-no-bouken/pull/877)|第3層V4の制作データ引き継ぎと回帰確認|Draft|`2850c61ca43ceebba366692b9392fa4883ca7a91`|
|[#909](https://github.com/koda24-cell/kotama-no-bouken/pull/909)|PWA常時全画面化・拠点の外周余白削減|Draft|`f03abed4b9792957a7badd587003794294ed00ff`|
|[#910](https://github.com/koda24-cell/kotama-no-bouken/pull/910)|[gpt] スマホの全画面・編成・探索・戦闘UIを修正|Draft|`c15ac085782d3d061a68c5ecf9178d487cfaef4c`|
|[#958](https://github.com/koda24-cell/kotama-no-bouken/pull/958)|第1層 V8: 青空・木漏れ日・自然とのつながり（試験表示）|Draft|`8df0be5771e28d7311b3730c56ce351d15d9dec3`|
|[#962](https://github.com/koda24-cell/kotama-no-bouken/pull/962)|スマホ全画面：左右に黒い安全余白を確保|通常|`1427ae473e0c02c696598549b391047d8531e785`|
|[#967](https://github.com/koda24-cell/kotama-no-bouken/pull/967)|戦闘の敵編成：前衛・後衛の奥行きと接地感を改善|通常|`a6918c27ba75ec56e75f17a2d21d6421a7c9d10e`|
|[#969](https://github.com/koda24-cell/kotama-no-bouken/pull/969)|魔術師サンダー：提供GIFを共通戦闘演出へ追加|通常|`fb1e75d6aa453b08026a66a908b3b1ed6cdfd303`|
|[#970](https://github.com/koda24-cell/kotama-no-bouken/pull/970)|[GPT] SP攻撃の連続ダメージ・属性連鎖・追撃演出（試験導入）|Draft|`9d23bf5618528ba901c768f1967a7287cc0663ff`|
|[#971](https://github.com/koda24-cell/kotama-no-bouken/pull/971)|[GPT] SPダメージ演出のみ：太い斜体・黒縁・連続数値・HIT表示|通常|`2ac604c98f3a1ed0812a277dfed345e8970e98f8`|
|[#972](https://github.com/koda24-cell/kotama-no-bouken/pull/972)|F2 frost V1: 第2階層の天井・水面・花・小物の強化（試験表示）|Draft|`6f648af953b1e740bed1a4795262390affa6fbc1`|
|[#973](https://github.com/koda24-cell/kotama-no-bouken/pull/973)|探索メニュー（インベントリ）をホームの鋼色デザインにそろえる|Draft|`a9d3f798ff62df1058c132eee05ecdd331f52a8d`|
|[#974](https://github.com/koda24-cell/kotama-no-bouken/pull/974)|表示設定の追加・マップ内会話の立ち絵・読み込みゲージの細分化・全層の遠景カリング|Draft|`b7058fef14a07b0e151e35c7b64cf122ef1bf9c8`|
|[#977](https://github.com/koda24-cell/kotama-no-bouken/pull/977)|試遊配信の第1・2層標準表示、キャッシュ更新、溶岩ゴーレムGIF再生復旧|Draft|`ad205f3b661e46106e4867adb19bbb35f72d2e62`|
|[#997](https://github.com/koda24-cell/kotama-no-bouken/pull/997)|スマホの3D迷宮初回読み込みの負荷を抑える|Draft|`1603657f40ff78cab43e32ca22dbfcdfc0be492d`|
|[#1003](https://github.com/koda24-cell/kotama-no-bouken/pull/1003)|第3階層V4：既探索セーブの明示移行・復元候補|Draft|`8d4fccc1116388f442462c89fe3e9871075718e0`|
|[#1016](https://github.com/koda24-cell/kotama-no-bouken/pull/1016)|fix: Muse画像軽量化後のホーム背景回帰検査を復旧|Draft|`a39deaa108312496804fb109ebb85491086de49d`|
|[#1026](https://github.com/koda24-cell/kotama-no-bouken/pull/1026)|第1階層の壁際を自然にする立体シダ・垂れ葉・石片・先細りの根|Draft|`8782cac7fb2a613b10914bbb8d5bea9ffadf8b58`|
|[#1027](https://github.com/koda24-cell/kotama-no-bouken/pull/1027)|第2階層「凍てつく水源」4Fの氷晶アーチ新造と4〜6Fの浅瀬・岩肌の改善|Draft|`a168819c81c3a09c8816b27e59918b9d268f0643`|
|[#1032](https://github.com/koda24-cell/kotama-no-bouken/pull/1032)|Fix verified numeric labels from Muse QA without layout changes|Draft|`05e4e32436d1a21f8ebff886a82e5c0fc2c6c489`|
|[#1033](https://github.com/koda24-cell/kotama-no-bouken/pull/1033)|会話刷新：20人格・編成別の自然な導入・初回操作改善|Draft|`8ffac0801b23b749e930d31241eb6469dccfad7b`|

### 素材｜B5魔王城・玉座・甲冑（25件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#122](https://github.com/koda24-cell/kotama-no-bouken/pull/122)|[GPT] 5層・奈落の星界／魔王の玉座アセット|Draft|`42ec802536f449a26a5a02194a2e1f4de3597051`|
|[#160](https://github.com/koda24-cell/kotama-no-bouken/pull/160)|第5階層：奈落の星界に星環の壁面装飾を追加|通常|`b9dda193a9047c16502ce6df5e1ad2c108ff6ead`|
|[#165](https://github.com/koda24-cell/kotama-no-bouken/pull/165)|第5階層：星界天井の層状岩盤と亀裂表現|通常|`d193e62ec6677eebcc438d4f70b382eede97ab09`|
|[#168](https://github.com/koda24-cell/kotama-no-bouken/pull/168)|第5階層：星界の床に層状岩盤と亀裂の凹凸を追加|通常|`a2b20c50d482f9def80435a2e6d26659812ade26`|
|[#171](https://github.com/koda24-cell/kotama-no-bouken/pull/171)|第5階層：壁際高所に浮遊する古代星片を追加|通常|`de6024d05f829d454d3271402f20f32a328adcfd`|
|[#173](https://github.com/koda24-cell/kotama-no-bouken/pull/173)|第5階層：天井に星座状の発光鉱脈を追加|Draft|`4aaabc687866d850d9fac2be26b2d8ede955cc82`|
|[#193](https://github.com/koda24-cell/kotama-no-bouken/pull/193)|第5階層：奈落の深度を示す断裂光環の遠景素材|Draft|`3c1f2753c3a2a265aff09f62a6c61c005c097cfd`|
|[#210](https://github.com/koda24-cell/kotama-no-bouken/pull/210)|第5階層：倒壊した溝彫り石柱を参考画像に合わせて再造形|Draft|`6c1de8eb6f47c004c684ce3614e05c7b3fbc0d56`|
|[#211](https://github.com/koda24-cell/kotama-no-bouken/pull/211)|B5魔王の間：地面から支える崩壊した玉座階段の造形第1案|Draft|`51bc9cf308c0e973fba749082a8f1fbed85ed591`|
|[#212](https://github.com/koda24-cell/kotama-no-bouken/pull/212)|B5: 魔王の背後に古代の門を追加（祭壇案を廃止）|Draft|`8afd9a53d3604a5edf3b1e2cdbf72f92172796ef`|
|[#215](https://github.com/koda24-cell/kotama-no-bouken/pull/215)|第5階層：壁越しの表示を遮断し、戦争遺跡・大聖堂の描画品質を改善|通常|`e3351232f5291472b2feb74295dfea098f26b7cd`|
|[#216](https://github.com/koda24-cell/kotama-no-bouken/pull/216)|B5: 魔王の間・最奥の巨大ゴシックステンドグラス|Draft|`e25a1154bfbe3f35945b09a6a6d7769a750f20d9`|
|[#217](https://github.com/koda24-cell/kotama-no-bouken/pull/217)|B5: curled wrought-iron Gothic chandelier for Demon King's hall|Draft|`ab991dee923b30ba11565638747fbff1f1c81a09`|
|[#247](https://github.com/koda24-cell/kotama-no-bouken/pull/247)|B5: ruined hooded stone guardian statue|Draft|`4b92d7ee0da284099f5acc36756f2574da3a3da4`|
|[#272](https://github.com/koda24-cell/kotama-no-bouken/pull/272)|B5: continuous crossing masonry ribs and automatic five-model render|Draft|`ae8129852c7ad37d1d05536da0f5937b719a75c6`|
|[#275](https://github.com/koda24-cell/kotama-no-bouken/pull/275)|B5: ruined Gothic chandelier standalone 3D model and Docker render|Draft|`4bc6669e54bd0a077b2401aafce630ae187efd52`|
|[#325](https://github.com/koda24-cell/kotama-no-bouken/pull/325)|B5: stylized Gothic vault scatter props V2 with CC0 license audit|Draft|`94a784ba0952f538b35c6b56b252241acc225dcd`|
|[#339](https://github.com/koda24-cell/kotama-no-bouken/pull/339)|B5: 禍々しい侵食岩・赤紫の発光亀裂（Blender試作）|Draft|`24962c78b873b930aece0dd58805f6c07b833e80`|
|[#354](https://github.com/koda24-cell/kotama-no-bouken/pull/354)|B5: reusable fog VFX catalog and animated distant window background prototype|Draft|`5993af774718d397718944afea77f4643e0634ad`|
|[#373](https://github.com/koda24-cell/kotama-no-bouken/pull/373)|feat(b5): V13岩盤に独立した黒紫色の流動瘴気VFXを重ねる|Draft|`004675a4f935bbafd2aba4516e6c7ab0acd65d86`|
|[#414](https://github.com/koda24-cell/kotama-no-bouken/pull/414)|B5: 照明・敷石・遠景V5統合で暗さを解消（Claude）[Draft]|Draft|`de425eeeab84a77f5d28bd0ca61e21c2b39d7f36`|
|[#528](https://github.com/koda24-cell/kotama-no-bouken/pull/528)|B5: organic corruption overlay prototype with Blender QA and ClamAV|Draft|`dd78931c91dbb264a7f208a061bb8aa755b9c299`|
|[#621](https://github.com/koda24-cell/kotama-no-bouken/pull/621)|[Draft] 5F world-locked 360° skyline and sky dome prototype|Draft|`abfe9009b01b3857bde50eaf095e4274a8f915f1`|
|[#687](https://github.com/koda24-cell/kotama-no-bouken/pull/687)|B5: five-part actual GLB torso armor assembly and Blender 5.3 six-view QA|Draft|`cd3ac178a45286d3372b31b4a7f8ac5b46995b30`|
|[#725](https://github.com/koda24-cell/kotama-no-bouken/pull/725)|B5 armor V5: layered gothic pauldrons, preserved six metal sources|Draft|`1a63355bebb9a5586368b1b3d4d97d071264d57b`|

### 正式保存・承認確認（16件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#124](https://github.com/koda24-cell/kotama-no-bouken/pull/124)|Organize B4 dragonfire models and textures with Claude handoff|Draft|`4a233f9340c05aebb980e2fa5ed26036e2eede95`|
|[#254](https://github.com/koda24-cell/kotama-no-bouken/pull/254)|B5 ゴシック門の追加造形・Docker実レンダリング比較|Draft|`6a5e3af6875b55617ff5fe56779526766b9586c0`|
|[#255](https://github.com/koda24-cell/kotama-no-bouken/pull/255)|B5: 5種類のゴシック天井素材を並列GLB生成・Blender 3方向撮影|Draft|`643466de8550c44f4a092a6ae4977abcd1a8d0c5`|
|[#276](https://github.com/koda24-cell/kotama-no-bouken/pull/276)|B4: archive lava rockwall V2 GLB and 3 review PNGs (unapproved candidate)|Draft|`73ea874130e7e726a3d4b62f107de0bcd73aced1`|
|[#277](https://github.com/koda24-cell/kotama-no-bouken/pull/277)|B5 承認済みゴシック門 GLB・3方向PNGを正式素材フォルダへ保存|Draft|`40bae259c93a7159643a47c1f0be1a437b126fe3`|
|[#279](https://github.com/koda24-cell/kotama-no-bouken/pull/279)|B5: promote five user-approved Gothic vault GLBs and 15 Blender PNGs|Draft|`e8aa9cdc8e22d908baf629dbc3c38a6cf0e61a69`|
|[#312](https://github.com/koda24-cell/kotama-no-bouken/pull/312)|Stage 5: approved Gothic gate handoff and standalone pillar/rubble companion assets|Draft|`1e6d905ebe5605b2ac76d83bd0e0fa42c632d4cd`|
|[#379](https://github.com/koda24-cell/kotama-no-bouken/pull/379)|B4 V33: remove second magma stream, tighten right pair|Draft|`269d70add9d39ac0f25c16abfa86b2fa74de096f`|
|[#381](https://github.com/koda24-cell/kotama-no-bouken/pull/381)|B4 approved V33 magma wall: permanent GLB, PNG and Claude handoff|Draft|`e705ed2cad3aec80cc8e0de389d680c8a8c15e8e`|
|[#385](https://github.com/koda24-cell/kotama-no-bouken/pull/385)|敵立ち絵6枚を保存し、戦闘・図鑑の画像に紐づけ|通常|`d5bd39a7931a18cdfcccc728e74aaf5923d3846c`|
|[#409](https://github.com/koda24-cell/kotama-no-bouken/pull/409)|F2 花3種（霜鈴草・氷水芭蕉・氷晶花）Claudeチーム試作 [未承認]|Draft|`9034aa45931898c15e5562d4f3caae33077657dc`|
|[#412](https://github.com/koda24-cell/kotama-no-bouken/pull/412)|3Dキャラクターモデル比較研究・ライセンス台帳とメッシュ解析ツール|Draft|`22e9c3f8c24ef7df141c86b0cf6d7b46ca291638`|
|[#424](https://github.com/koda24-cell/kotama-no-bouken/pull/424)|B5: seven-head weathered knight statue V14 Blender review (NOT APPROVED)|Draft|`b177f656903bb7431239e8726ecc4c1638d9fb2a`|
|[#842](https://github.com/koda24-cell/kotama-no-bouken/pull/842)|ゴブリンシャーマン・アーチャーの専用イラストを割り当て|通常|`a4addec188fa67bd66955b2127fd2b6d3c5a4da5`|
|[#893](https://github.com/koda24-cell/kotama-no-bouken/pull/893)|リーパー立ち絵をイラスト131.3.pngに変更|通常|`9cad21ca300f743d4179e853e3c8e55c2a8e340b`|
|[#1014](https://github.com/koda24-cell/kotama-no-bouken/pull/1014)|[muse] ハイランダー立ち絵を槍キャラに差し替え（クリーン版・3ファイル）|Draft|`8b7bcb7df6221b7210b2314edef661cd921dc5a7`|

### 素材｜B3遺跡都市・廃ビル・クレーン（25件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#162](https://github.com/koda24-cell/kotama-no-bouken/pull/162)|第3階層：霧の森風の3D表示を遺跡都市の石畳・廃柱へ転換|Draft|`77ace5e05c8f67871682c5302c051f9b01bb179f`|
|[#190](https://github.com/koda24-cell/kotama-no-bouken/pull/190)|第3階層：遺跡都市3D素材12種・神殿と塔の配置|Draft|`f8b4ef40ee45f658d33fe903f67673c4ad241ccf`|
|[#256](https://github.com/koda24-cell/kotama-no-bouken/pull/256)|[Floor 3] Ruined building prototype and production plan|Draft|`72b4bbc2536e2bed3e1abd99ee8e553563b816df`|
|[#270](https://github.com/koda24-cell/kotama-no-bouken/pull/270)|WIP: Floor 3 industrial lattice crane 3D asset|Draft|`6f04af253c1f927da9d44a2c76cc8a4d474b174b`|
|[#316](https://github.com/koda24-cell/kotama-no-bouken/pull/316)|[Floor3] Modular heavy crane hook and Blender render pipeline|Draft|`0224c6fda55e19d9fc580c436fe40676a53a9fe4`|
|[#337](https://github.com/koda24-cell/kotama-no-bouken/pull/337)|feat(floor3): crane companion assets — reel, counterweight and fallen truss|Draft|`b2418ff597a50ce1ad28a8d5b60dd89c41955f3f`|
|[#344](https://github.com/koda24-cell/kotama-no-bouken/pull/344)|feat(floor3): Blender-native procedural rust, wear and damage V3 comparison|Draft|`74f4b1453a7e82fe0dbe29d736b091f7d6e193a6`|
|[#376](https://github.com/koda24-cell/kotama-no-bouken/pull/376)|3F: modular ruined stair, ramp and landing connectors|Draft|`971ae951fb43e1ae1d8aacecd71c64ef33f4e273`|
|[#417](https://github.com/koda24-cell/kotama-no-bouken/pull/417)|B3: 空の白飛び・床の白線・平たい壁を改善（Claude）[Draft]|Draft|`e09d6cdbc9c78fbce92ca21798a5b1efdfa4960b`|
|[#440](https://github.com/koda24-cell/kotama-no-bouken/pull/440)|3F: 崩壊スロープ V7 — 支持梁・実亀裂・欠けを改良（制作中）|Draft|`b3aae6eafb3b2a092733d73c085031a61907188c`|
|[#449](https://github.com/koda24-cell/kotama-no-bouken/pull/449)|3F: 参考画像の苔むした折り返し階段を大型GLBとして再構築（制作中）|Draft|`761bdddb3f83a25b91d07b0e766d9e00453314c3`|
|[#469](https://github.com/koda24-cell/kotama-no-bouken/pull/469)|F3: 参考画像を基にした苔むした二段折り返し階段 3D V1|Draft|`8446ea7008c89812ebeeae603f65e0673df88fb8`|
|[#482](https://github.com/koda24-cell/kotama-no-bouken/pull/482)|3F 廃ビル跡地 V2 — 既存PR #256を保持して外壁破断・窓枠・鉄筋を強化|Draft|`d9be3991fa5f4e7c84d3999b216fd98b538e982c`|
|[#486](https://github.com/koda24-cell/kotama-no-bouken/pull/486)|3F 廃墟壁・1階モジュールV1 — 高さ4.6m、1パーツずつ制作|Draft|`8c6f139a30f60b3a6fd14b9c131e065c95acba33`|
|[#497](https://github.com/koda24-cell/kotama-no-bouken/pull/497)|feat(floor3): ruined city building additive three-pass Blender render study|Draft|`800b1d5c391c580b752fd79fa7b321277b2b173e`|
|[#504](https://github.com/koda24-cell/kotama-no-bouken/pull/504)|feat(floor3): wall 01 isolated concrete surface three-iteration render|Draft|`84181e8b0291cedd05671df1405a12b95be18fa3`|
|[#536](https://github.com/koda24-cell/kotama-no-bouken/pull/536)|feat(floor3): standalone exposed rebar 01 Blender three-iteration review|Draft|`70268c0dea652d204b3a51a2653cd5bae2b5147a`|
|[#540](https://github.com/koda24-cell/kotama-no-bouken/pull/540)|feat(floor3): isolated steel window mullion 01 V1-V3 Blender renders|Draft|`b6d6a203bcbacb3fcdc7a7530583f3a373bdebbe`|
|[#551](https://github.com/koda24-cell/kotama-no-bouken/pull/551)|feat(floor3): isolated window horizontal bar 01 V1-V3 and texture QA|Draft|`84576cbfd2a554acc69b683a4ffc1b634367d283`|
|[#559](https://github.com/koda24-cell/kotama-no-bouken/pull/559)|feat(floor3): isolated steel window corner joiner 01 V1–V3 render study|Draft|`2d8d2ff884638056bc30d6a4eabb236781c562d6`|
|[#565](https://github.com/koda24-cell/kotama-no-bouken/pull/565)|feat(floor3): standalone broken window glass 01 Blender three-pass render|Draft|`85eb143b082e2f330ef1965599816c736c84df8f`|
|[#637](https://github.com/koda24-cell/kotama-no-bouken/pull/637)|feat(floor3): independent ruined steel glazing retainer clip01|Draft|`e8706182eaa72067787fdcd4bc15bb98b3781429`|
|[#640](https://github.com/koda24-cell/kotama-no-bouken/pull/640)|feat(floor3): independent weathered glazing putty strip 01|Draft|`4c97a314a84ec03125228bf40c38cdd8e1f482cb`|
|[#642](https://github.com/koda24-cell/kotama-no-bouken/pull/642)|feat(floor3): isolated weathered concrete rubble fragment 01|Draft|`258b4dca2a1118229d7da4022959ef5fb28dd64f`|
|[#690](https://github.com/koda24-cell/kotama-no-bouken/pull/690)|feat(floor3): fractured reinforced-concrete beam V01 (Blender 5.3 preview)|Draft|`aadff8a7eed593d9dfc0113d1cd163bc68854f80`|

### 素材｜B4火山・鉱山（18件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#164](https://github.com/koda24-cell/kotama-no-bouken/pull/164)|第4階層：壁沿いに玄武岩の柱状節理を追加|通常|`190bbcc3ca39900ed0e44996fac202fc1533c57d`|
|[#167](https://github.com/koda24-cell/kotama-no-bouken/pull/167)|第4階層：溶岩と岩盤の境界に冷却玄武岩と赤熱ラインを追加|通常|`9e1031a261ffa2f810970d4c79515c60e7ea4731`|
|[#172](https://github.com/koda24-cell/kotama-no-bouken/pull/172)|第4階層：火山洞窟の天井に層状岩盤と断層の起伏を追加|通常|`1d046466b7c1ee4c616557a3bafa2b1541ab3b0a`|
|[#174](https://github.com/koda24-cell/kotama-no-bouken/pull/174)|第4階層：溶岩の局所照明と揺らぎを追加|Draft|`dcfcfa57442d346c91316a583aac1f986dd52d78`|
|[#178](https://github.com/koda24-cell/kotama-no-bouken/pull/178)|第4階層：溶岩面に冷却岩盤の浮島ディテールを追加|Draft|`bb13663721529b861c9a9003e6d7282ff9a889b3`|
|[#265](https://github.com/koda24-cell/kotama-no-bouken/pull/265)|B4: standalone abandoned mine hoist V1 with Docker Blender GLB render|Draft|`383308c5aadb14596d8a5e7d584634bec6e995de`|
|[#273](https://github.com/koda24-cell/kotama-no-bouken/pull/273)|B4 V11: rail fracture lips, timber splinters and end anchors|Draft|`f67cf9946819ebf6fc8f705a254e9114d92251c3`|
|[#332](https://github.com/koda24-cell/kotama-no-bouken/pull/332)|Stage 4: import Poly Haven CC0 scanned rock face reference|Draft|`cd91663ea1a3cfbfc9f92fa31cba561ed7619501`|
|[#368](https://github.com/koda24-cell/kotama-no-bouken/pull/368)|B4 V28: strengthen surrounding rocks using existing CC0 rock scan|Draft|`af1fb0dd11256d5d5cfe791f428a65911680f862`|
|[#415](https://github.com/koda24-cell/kotama-no-bouken/pull/415)|B4: 黒い壁・箱型の窪み・溶岩の岸辺を改善（Claude）[Draft]|Draft|`0d6353c8529005ebdc2aca83bb84fa2c182a18e0`|
|[#431](https://github.com/koda24-cell/kotama-no-bouken/pull/431)|WIP: B4 cart V29–V30 Blender material and axle detail iteration|Draft|`50ef60d1f52a5e13f11999ebc73e4af700535940`|
|[#450](https://github.com/koda24-cell/kotama-no-bouken/pull/450)|B4 灼熱洞窟：マグマ河川・岸・床接続タイルの制作設計|Draft|`5279a58de9f34236fd0267832ab992f36eda90cc`|
|[#454](https://github.com/koda24-cell/kotama-no-bouken/pull/454)|B4 溶岩単体5種 — 蛇行・合流・溜まり・滝・冷却地帯 GLB/Blender試作|Draft|`42282ceeee1a2ddaf31eeeaf2d0439cfc8f5e9bb`|
|[#458](https://github.com/koda24-cell/kotama-no-bouken/pull/458)|B4 岩肌リアリティ V10 — 玄武岩の破断層・埋没岩・崖の地層追加|Draft|`069fafb0f460820a96696a90b7b6116fed6a9b34`|
|[#475](https://github.com/koda24-cell/kotama-no-bouken/pull/475)|B4 溶岩V17：人工的な粒状の縁を一体化した冷却岩肌へ変更|Draft|`d998ae814e643a85668faccbd7452ac756479d5e`|
|[#480](https://github.com/koda24-cell/kotama-no-bouken/pull/480)|第4層 廃坑レール・枕木 V1：設計と実レンダー準備|Draft|`10700cbda10c9df2cefb9cf381fb7968b67aa831`|
|[#483](https://github.com/koda24-cell/kotama-no-bouken/pull/483)|第4層 火山石碑 V1 — 玄武岩・古代文字・亀裂発光 Blender実レンダー|Draft|`f465d307f6562108acb85521df53207e92ce322a`|
|[#505](https://github.com/koda24-cell/kotama-no-bouken/pull/505)|[B4] Prototype viscous lava shader with cooling crust and glowing cracks|Draft|`7eceaf51d44a869dd9f16bd994e421d0d6eba3e6`|

### 素材｜B2水源・水車・植物（32件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#166](https://github.com/koda24-cell/kotama-no-bouken/pull/166)|B2洞窟壁面に多面体の氷結岩塊を追加|通常|`753f16dde2ee5e293dc799cca5e0daccd26d01b0`|
|[#170](https://github.com/koda24-cell/kotama-no-bouken/pull/170)|B2天井と壁の境界に氷結岩庇を追加|通常|`5cec7060cda07e20778b75baa7bd7b555d0aec71`|
|[#175](https://github.com/koda24-cell/kotama-no-bouken/pull/175)|B2洞窟の壁面に埋め込み型の氷脈を追加|通常|`c4e5af1da037a92d5ef7dfb980a49ae044f80520`|
|[#176](https://github.com/koda24-cell/kotama-no-bouken/pull/176)|[B2] 水辺の発光菌群を追加して氷洞窟の植生を強化|通常|`815cf7255df5a7d71bcadf3d09b87023780a2f09`|
|[#184](https://github.com/koda24-cell/kotama-no-bouken/pull/184)|B2: keep atrium fish motion bounded during long exploration|Draft|`935c2f0192b0fad471b69d7ba77e17aa2babf560`|
|[#185](https://github.com/koda24-cell/kotama-no-bouken/pull/185)|B2: soften artificial atrium opening with irregular rock rim|Draft|`0c2c033bc525652c8e0eff34f32e061f5e2e6670`|
|[#186](https://github.com/koda24-cell/kotama-no-bouken/pull/186)|B2: add stratified rock shelves to tall cavern walls|Draft|`ae80084f6ad5f5e1b2d912141919102477177631`|
|[#187](https://github.com/koda24-cell/kotama-no-bouken/pull/187)|B2: natural rock arches on upper atrium walls|Draft|`5fbcf8556a89a1ef43d2dc9595147bb8093de98f`|
|[#401](https://github.com/koda24-cell/kotama-no-bouken/pull/401)|fix(b2): 崩れた石造アーチV1 Blender 5対応・3方向レンダリング再検証|Draft|`086ebad604158f1b09c942d374aa71fbb3ab6763`|
|[#408](https://github.com/koda24-cell/kotama-no-bouken/pull/408)|fix(b2): 水車・洞窟Pass 8のBlender実レンダリング復旧|Draft|`2e6f016c6c259fc7d7502245e8fa6198a183018b`|
|[#451](https://github.com/koda24-cell/kotama-no-bouken/pull/451)|feat(b2): 湿潤シダV01と安全なランダム配置の独立アセット制作|Draft|`046a7eb15c6bcc98ac4ffb661cbd5e4d88ec74cf`|
|[#485](https://github.com/koda24-cell/kotama-no-bouken/pull/485)|B2: frozen waterwheel core and individual bucket geometry quality plan|Draft|`47d6e9f1c1536263128b037e4c2f3db8c53a4a4c`|
|[#498](https://github.com/koda24-cell/kotama-no-bouken/pull/498)|B2 waterwheel V07: resume approved-provenance Blender checkpoint and refine CC0 PBR|Draft|`8c0a73d32fb710bf6de4df0837ebadd58cee06b3`|
|[#503](https://github.com/koda24-cell/kotama-no-bouken/pull/503)|B2: individual weathered waterwheel rim segment (Blender first pass)|Draft|`6d4e3a679fa9438719b9a0058b6800552ac8b038`|
|[#517](https://github.com/koda24-cell/kotama-no-bouken/pull/517)|feat(f2): ClamAV検査付き水底PBR・Blender水面3方向レンダリング試験|Draft|`458f1614ca0ce60a767d8024d49d061d0dc92055`|
|[#524](https://github.com/koda24-cell/kotama-no-bouken/pull/524)|B2: single aged oak waterwheel spoke V01 Blender review|Draft|`5b85704b580cb694ad7d4fdb5297e49624da895d`|
|[#531](https://github.com/koda24-cell/kotama-no-bouken/pull/531)|B2: one wooden waterwheel hub with real spoke mortises (V01)|Draft|`0495c5cf0f3fbffea1371e00d81aad1cbee576af`|
|[#561](https://github.com/koda24-cell/kotama-no-bouken/pull/561)|B2: independent weathered iron axle ferrule V01 4-view Blender|Draft|`3874b50d6454a5ac03fdaca22574b45b24a0c226`|
|[#568](https://github.com/koda24-cell/kotama-no-bouken/pull/568)|B2: one aged timber lower axle bearing with real concave U-seat V01|Draft|`ba6c3ce825618cae7b959170c67b611f4f0da50a`|
|[#580](https://github.com/koda24-cell/kotama-no-bouken/pull/580)|B2: one wooden upper axle bearing cap V01 with concave shaft seat|Draft|`adceaa68d893e545eeb129e398e3e013351b3a86`|
|[#596](https://github.com/koda24-cell/kotama-no-bouken/pull/596)|B2: one antique forged square-head bearing bolt V01 Blender + PBR|Draft|`0714fbc5db1c1ae7c3b554e1bc37f47971ecfcf4`|
|[#623](https://github.com/koda24-cell/kotama-no-bouken/pull/623)|B2: one old forged hex nut V01 with actual bore and rust PBR|Draft|`56faf667f51c6e8b55543087640583d363982516`|
|[#625](https://github.com/koda24-cell/kotama-no-bouken/pull/625)|B2: one aged forged bearing washer V01 Blender 5.3 4-view|Draft|`3f643a4bfc33e0ca09c31914c54ac5cc51b41255`|
|[#628](https://github.com/koda24-cell/kotama-no-bouken/pull/628)|B2: single hand-hewn oak waterwheel shaft V01 — Blender 5.3|Draft|`f908f1dcc65d3784ea99f7ab19468c9dceccf503`|
|[#630](https://github.com/koda24-cell/kotama-no-bouken/pull/630)|B2 waterwheel: design one forged bearing retention strap V01|Draft|`e1e8430a216c5e650ee06dbd0045b718fc0b9bd3`|
|[#646](https://github.com/koda24-cell/kotama-no-bouken/pull/646)|B2 waterwheel: one old oak support post V01 Blender 5.3 review|Draft|`d6441986059f3491e33ab6de9e4014f01c488f1c`|
|[#650](https://github.com/koda24-cell/kotama-no-bouken/pull/650)|B2 waterwheel: one weathered stone support footing V01 Blender QA|Draft|`4c2b1e1d8c13e8c00b21d13217a4c925a044a950`|
|[#674](https://github.com/koda24-cell/kotama-no-bouken/pull/674)|B2 waterwheel: single weathered diagonal oak brace V01 review|Draft|`34be9d33329ab9bb42a3357f8a2f765b4d055f37`|
|[#675](https://github.com/koda24-cell/kotama-no-bouken/pull/675)|B2 waterwheel: handmade oak drawbore peg V01 review|Draft|`b6d1efefbe40edeed0e311a040e39e57ac25e007`|
|[#680](https://github.com/koda24-cell/kotama-no-bouken/pull/680)|B2 waterwheel: real GLB non-destructive frame assembly fit check V01|Draft|`efa6d613cbc991ec61ba5adaafde728108a47521`|
|[#683](https://github.com/koda24-cell/kotama-no-bouken/pull/683)|B2 waterwheel: single lower oak crossbeam V01 with Blender 5.3 QA|Draft|`790673fd7d7f8c2cf7b813697a0ba5ce35932161`|
|[#685](https://github.com/koda24-cell/kotama-no-bouken/pull/685)|B2 waterwheel: four original GLB frame assembly and six-view QA|Draft|`ef62a353a00f5424a35af35e75ea9ddbdb0b8a7a`|

### 素材｜B6花園（9件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#302](https://github.com/koda24-cell/kotama-no-bouken/pull/302)|[Floor 6] Broken gravestone Blender GLB + 3-view render|Draft|`fc53d8470e33ef77c93f972a4c9ad7229df6a96e`|
|[#306](https://github.com/koda24-cell/kotama-no-bouken/pull/306)|F6 white flower ground tile — 5000 polygon Blender prototype|Draft|`f9e178634624d9701ce7560e698b96371fba484d`|
|[#329](https://github.com/koda24-cell/kotama-no-bouken/pull/329)|WIP: Floor 6 quality-first garden grass V4 Blender renders|Draft|`01bc6853c41bf055182f7f2579ee8a9c110c80ad`|
|[#346](https://github.com/koda24-cell/kotama-no-bouken/pull/346)|WIP: Floor 6 wind-animated modular meadow floor|Draft|`db93a34a633f5da605ffe8e605fb34a495980291`|
|[#501](https://github.com/koda24-cell/kotama-no-bouken/pull/501)|F6: CC0葉素材の自動取得・Blender適用・V19/V20の4方向比較|Draft|`da2a5eae8d392f35a3a295b02c64ade79b05ad7e`|
|[#533](https://github.com/koda24-cell/kotama-no-bouken/pull/533)|feat(f6): 草原V7を保持して曲面の草660枚を追加するV9 Blender試作|Draft|`abc410804bf3118adb2df5df0f3bd275bda71bbe`|
|[#599](https://github.com/koda24-cell/kotama-no-bouken/pull/599)|試験: 第6層成木V29 葉束透過PNG＋CC0樹皮で葉群を再構成|Draft|`017fab4bba953d4a882d69d7bbb815f5eee7ad9a`|
|[#656](https://github.com/koda24-cell/kotama-no-bouken/pull/656)|F6成木V09: 重複した枝分かれ141ノードを整理した実GLBレビュー|Draft|`bddd2e502f8539e470a6a0bca047e1782e4ba5e7`|
|[#956](https://github.com/koda24-cell/kotama-no-bouken/pull/956)|F6 花園: 砂利 gravel_sparse（新方式・NOT_APPROVED）|Draft|`91bc47841bc2bedaecfbbf615eefc1a9ffb574e5`|

### 素材｜キャラクター・2D制作（5件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#314](https://github.com/koda24-cell/kotama-no-bouken/pull/314)|Draft: Low-poly full-body from latest Pinterest front/side reference|Draft|`a281be04fde4a76291ee3fa0733fd096683771fc`|
|[#335](https://github.com/koda24-cell/kotama-no-bouken/pull/335)|Import CC0 VRoid Shibu girl base for silhouette study|Draft|`8ffc955c2af42e491e1d57e11ed5cbbf763374f5`|
|[#691](https://github.com/koda24-cell/kotama-no-bouken/pull/691)|Draft: V19 Assassin original head proportions correction, Blender 5.3 ten-view review|Draft|`3f4794e9727c7971e7ae64e9fb97eab7f7a0781c`|
|[#891](https://github.com/koda24-cell/kotama-no-bouken/pull/891)|魔術師 V2：二重輪郭回避・独立可動領域の2候補|Draft|`1731ee55e0c7107e83b03db77a2de5224aa41299`|
|[#892](https://github.com/koda24-cell/kotama-no-bouken/pull/892)|魔術師：VectorCraft 属性別魔法陣・VFX 3候補|Draft|`426fda147b3d7a45bf10ce2203efc97f993cd83e`|

### 現行AI開発基盤・制作環境（44件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#326](https://github.com/koda24-cell/kotama-no-bouken/pull/326)|[3D] Require shared CC0/Pinterest reference guide from AGENTS.md|通常|`f33237984e569777305b2c22d50385de1deeba22`|
|[#328](https://github.com/koda24-cell/kotama-no-bouken/pull/328)|キャラ制作の共通参照・CC0素体・アニメーション枠を追加|通常|`3774be95196c661d2607a2cd2e65500fd007bf69`|
|[#410](https://github.com/koda24-cell/kotama-no-bouken/pull/410)|docs: Claudeチームの花プロップ生成手法をカタログ登録|通常|`a457bc87a7df92960fd85683346fb8888cff489a`|
|[#508](https://github.com/koda24-cell/kotama-no-bouken/pull/508)|Prototype: opt-in CC0 ore asset intake with SHA manifest|Draft|`8723e62fbef312940d3a4f9891f2e65793c15e95`|
|[#509](https://github.com/koda24-cell/kotama-no-bouken/pull/509)|Shared Blender render run indexing for all floor workflows|Draft|`519d06f3d70756d377e0cf8959907adca4b91ac2`|
|[#510](https://github.com/koda24-cell/kotama-no-bouken/pull/510)|Security: inventory all repo assets and perform read-only ClamAV scan|Draft|`23c3b56cf500673e3930cccb1f3fff2b5fe83f1d`|
|[#514](https://github.com/koda24-cell/kotama-no-bouken/pull/514)|Add free ClamAV safety scanning for external assets|Draft|`6969759fe265f313324f0c011af4a5c093c64294`|
|[#605](https://github.com/koda24-cell/kotama-no-bouken/pull/605)|feat: ChatGPT sidebar GitHub Actions status Chrome extension (prototype)|Draft|`a27d69241bcf2b59b07067c0fc0fe13852c8d7b7`|
|[#655](https://github.com/koda24-cell/kotama-no-bouken/pull/655)|共通Blender 5.3実レンダリング成功記録と既存制作ジョブ互換性監査|通常|`87bfa150e92138dceb9e0e5d8da2fb51b0b52cb1`|
|[#681](https://github.com/koda24-cell/kotama-no-bouken/pull/681)|feat(3d): reusable PNG-only render preview links for ChatGPT|Draft|`37adf28a587fce5686349fcca749625b3f23d5fa`|
|[#717](https://github.com/koda24-cell/kotama-no-bouken/pull/717)|Notion画像をGitHub Actionsで取得・検証する基盤（試験）|Draft|`0e1aedf04ff8ea6ce6ac5e8026c95506a086ad82`|
|[#724](https://github.com/koda24-cell/kotama-no-bouken/pull/724)|feat(3d): reusable artifact-only QA recovery without Blender rerender|Draft|`22d0451452dac04f8694a9f004617bc3a8cb8eb4`|
|[#770](https://github.com/koda24-cell/kotama-no-bouken/pull/770)|Add shared gallery manifest export helper|Draft|`e481393fce3ba9a2c442a65ae64e08e9af2f494b`|
|[#781](https://github.com/koda24-cell/kotama-no-bouken/pull/781)|Offline CLIP validation on current development|通常|`7a46030afc4972c37d4bf6e62239852f8f58cfef`|
|[#783](https://github.com/koda24-cell/kotama-no-bouken/pull/783)|Five-view visual QA and repair fixture|Draft|`46647444975f046505c5fa5254c1d451f71f8ace`|
|[#863](https://github.com/koda24-cell/kotama-no-bouken/pull/863)|非公開移行の事前検証と旧ゲームURL台帳を追加|Draft|`a7e3848f965fda2462db1a440e94358697884750`|
|[#898](https://github.com/koda24-cell/kotama-no-bouken/pull/898)|Prepare private Gemini code import mirror|Draft|`1521a9b810316a3a2a74661eff640574bf8a47de`|
|[#900](https://github.com/koda24-cell/kotama-no-bouken/pull/900)|Gemini: reusable independent layer animation bridge|Draft|`8ad13da856b9b58407602614cd6af008ea3c8a0a`|
|[#901](https://github.com/koda24-cell/kotama-no-bouken/pull/901)|Design-to-shape: controlled image relief and independent curved sculpt parts|Draft|`7acc879191397a2a28302eb8979711a142f7a5d8`|
|[#906](https://github.com/koda24-cell/kotama-no-bouken/pull/906)|docs: 共通ツール台帳の軽量化・検索・現行Blender手順|Draft|`bb4e8533ea8bfee0979f30838710e207d3910333`|
|[#907](https://github.com/koda24-cell/kotama-no-bouken/pull/907)|共通QA強化：参照切れ差分・UI画像比較・エラー分類|Draft|`83f6fccb7093d5bb504ce5380b3e07aae3ca5ab7`|
|[#929](https://github.com/koda24-cell/kotama-no-bouken/pull/929)|[gpt] 専門サブエージェント最終受入 — 8役・実機正負テスト・競合解消|Draft|`dfaaf7b05d050303d6114ed8f813eb8efbc9e76a`|
|[#934](https://github.com/koda24-cell/kotama-no-bouken/pull/934)|feat(harness): Claude Code MCP 共通接続の試験導入|Draft|`ce4c3f6148bb6881f7e380dc25b24e94c0e3bf27`|
|[#947](https://github.com/koda24-cell/kotama-no-bouken/pull/947)|[spec] Claude権限・フック統合 — 構文修正・最新自律ループ統合後の再検査|Draft|`f096f67b36072569f05aef15450397dce8903eb0`|
|[#951](https://github.com/koda24-cell/kotama-no-bouken/pull/951)|[spec] 独立テスト生成・T/I/E差し戻しとオフライン隔離ラボ|Draft|`b8b3a70d4689eda7e576f9da8b4582d7a1edd7cb`|
|[#953](https://github.com/koda24-cell/kotama-no-bouken/pull/953)|[spec] AI共同開発環境の実行検査をActionsで検証|Draft|`539466a53060e511fcfe920979ad99d03321c798`|
|[#957](https://github.com/koda24-cell/kotama-no-bouken/pull/957)|[spec] イラスト生成とArtCraft編集のActions入口を整備|Draft|`91be50c9797e1db2ad8af998fb6ca0bfc802780a`|
|[#960](https://github.com/koda24-cell/kotama-no-bouken/pull/960)|spec: コタマ向け画像投影・Grease Pencil実証|Draft|`74627ef896e118551a607984a5119eec6e1b647b`|
|[#964](https://github.com/koda24-cell/kotama-no-bouken/pull/964)|Spec: reusable procedural environment and VFX recipes (7 techniques)|Draft|`6654e11f9dfecfd1c5e9168bebeda4ca7714f4ef`|
|[#985](https://github.com/koda24-cell/kotama-no-bouken/pull/985)|feat: 現行UIの構造取得とFigma・PSD・Unity設計連携基盤|通常|`b9b189603420ca58d7a7d7a3873e6f94ee129423`|
|[#996](https://github.com/koda24-cell/kotama-no-bouken/pull/996)|[Draft] SAM 3D Objects CPU実験: Q4/Q8・Blender後処理|Draft|`1f9c64ae9eb0d1b51e85f5d75cff5f3d2b198e40`|
|[#999](https://github.com/koda24-cell/kotama-no-bouken/pull/999)|[spec] 共通サンドボックス Phase 1–2（隔離QA・実地検証）|Draft|`77fd55f77558bb6e3f4f98fd1c050ce4b54f97ad`|
|[#1001](https://github.com/koda24-cell/kotama-no-bouken/pull/1001)|[Draft] 制作管理統合: GitHub Projects 横断同期 pilot|Draft|`518c80dd65ddbc9ed5910f9a6d7a6ba8b4b0f82c`|
|[#1004](https://github.com/koda24-cell/kotama-no-bouken/pull/1004)|[spec] Phase 3 AI別独立Git作業コピー（pilot）|Draft|`c8d58a693192d183a1fef18cb1319be642e0908d`|
|[#1005](https://github.com/koda24-cell/kotama-no-bouken/pull/1005)|[spec] Phase 4 Blender 5.3隔離レンダリング実証|Draft|`3b7614dcd61d797a710612aeb9fe53b1e39d5f23`|
|[#1006](https://github.com/koda24-cell/kotama-no-bouken/pull/1006)|docs: サンドボックス実証結果の共有台帳登録|通常|`0eecde2af315f9186fe69bc9b25402b0248e17ea`|
|[#1007](https://github.com/koda24-cell/kotama-no-bouken/pull/1007)|[spec] Phase 4 2D・音声隔離入出力の基礎実証|Draft|`b84904085a7922a35ae567cb3e482e321000d89f`|
|[#1009](https://github.com/koda24-cell/kotama-no-bouken/pull/1009)|[spec] 共通AIアクセス制御基盤（判定器pilot・検査未完）|Draft|`250c1c6ad74ca8f2484736d338546473612a982a`|
|[#1017](https://github.com/koda24-cell/kotama-no-bouken/pull/1017)|[spec] PERIHELION技術の横断導入計画（造形・描画・PV・QA）|Draft|`c5645e11956948947c93ff847ffea6a746d3aa89`|
|[#1018](https://github.com/koda24-cell/kotama-no-bouken/pull/1018)|[PERIHELION] 28 Blender 5.3 アーカイブの検証付き再利用|Draft|`28a51143d2038252103c87fff24683ec4fe2e241`|
|[#1019](https://github.com/koda24-cell/kotama-no-bouken/pull/1019)|[PERIHELION] 27 固定FPS動画の時刻・枚数・デコード検査|Draft|`c724189a5a6df0b62756b212c3796b8e77f7248d`|
|[#1020](https://github.com/koda24-cell/kotama-no-bouken/pull/1020)|[PERIHELION] 24・25 Playwright描画間隔・メモリ・エラー計測|Draft|`7bdfc3376b87ccb92bd639618824433ab9760981`|
|[#1021](https://github.com/koda24-cell/kotama-no-bouken/pull/1021)|[PERIHELION] 16–18 実ゲームの固定フレーム収録とCPU動画化|Draft|`1c6806cc1728c5e6c47560220c675ba20e3bbb91`|
|[#1022](https://github.com/koda24-cell/kotama-no-bouken/pull/1022)|[PERIHELION] 29 保存済み成果物のSHA256再照合・全29項目の台帳|Draft|`7992af40b4812166ca6b703784a75a9fcffbb9c6`|

### 素材｜共通3D素材・描画技術（6件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#330](https://github.com/koda24-cell/kotama-no-bouken/pull/330)|Add CC0 Kenney rock and cliff GLB reference library|Draft|`03d2c2e563470a1a849966fc02bc913fb4986577`|
|[#333](https://github.com/koda24-cell/kotama-no-bouken/pull/333)|[3D] Stage CC0 rock model reference and Blender rock-tool workflow|Draft|`f1d462e36c5fbad0941c92f389692a1cfdd42898`|
|[#500](https://github.com/koda24-cell/kotama-no-bouken/pull/500)|feat(3d): 第2層の水V2・第6層V7実GLBの風アニメ・WebGL自動QA|Draft|`f830c45d788b1d31227a1c02fa8e6777fa7b33e8`|
|[#507](https://github.com/koda24-cell/kotama-no-bouken/pull/507)|Prototype: procedural ore deposits with Blender 4-view QA|Draft|`7295ca5dcef652fad6dad37785160ca91c8883db`|
|[#519](https://github.com/koda24-cell/kotama-no-bouken/pull/519)|V10 結晶PBR比較レンダリング（未承認）|Draft|`a3884db1d6ef5e66a80dc243b0c97bab1e86d34e`|
|[#966](https://github.com/koda24-cell/kotama-no-bouken/pull/966)|Review: procedural ore trio V1 (F4/F2/F5)|Draft|`7a5b3140626152353510cc1d3dc779ef65e3c3b2`|

### 素材｜B1樹海（2件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#382](https://github.com/koda24-cell/kotama-no-bouken/pull/382)|第1層後半：古樹に呑まれた遺跡門 V1 形状確認|Draft|`b5c1033bb727d03dd44f94fd8391fc3c86d30fb1`|
|[#669](https://github.com/koda24-cell/kotama-no-bouken/pull/669)|F1: Blender 5.3 moss stone lantern four-view render|Draft|`7ec5a937465263af55766ba0e2d10e32677a46c9`|

### 通常PRまたはレビュー中・個別確認（4件）

|PR|内容|状態|固定head|
|---|---|---|---|
|[#464](https://github.com/koda24-cell/kotama-no-bouken/pull/464)|docs: record Karanyi Brigade FX GitHub Actions preparation|通常|`01656065914ff6ea3986560f85f1e0f083d022cc`|
|[#644](https://github.com/koda24-cell/kotama-no-bouken/pull/644)|docs: Surface Blend採用方針と安全なBlender 5.3検証計画|通常|`59f625c7a5f12910a8abdd38f228b1014dc6c565`|
|[#648](https://github.com/koda24-cell/kotama-no-bouken/pull/648)|docs: 3dnchu技術記事20件の分析と全階層への優先適用方針|通常|`b87576014300b70ef215be1cf1a6b02430c56e2f`|
|[#819](https://github.com/koda24-cell/kotama-no-bouken/pull/819)|魔王魂BGM5曲の出典メモ|通常|`f2a96a9ba75beea4a49258959cc280f03a3ac8ea`|

## 追加照合による4件の整理

- #33: 現行script.jsに5人上限・5枠・上限検査を確認。旧レイアウトを採用しない。
- #55: 現行renderShopSellに素材売却、確認、個数指定、GOLD加算、保存を確認。旧価格/画面には戻さない。
- #780: #781が明示clean follow-up。旧版を保管。
- #820: 旧導入候補資料。ArtCraft実証 #957、FontForge等は元PRの資料から必要時に再開。

## 未検証・保留理由

全件のコード差分・CI・実ブラウザ・素材承認は未確認。#819は出典JSONのみ、現行developmentの同フォルダに対象5曲が見つからずマージしない。#410/#464/#1006は現行共有カタログとの差分・競合がある。#644は固有の採用計画で保留。既存PRの一括マージは実行しない。アーカイブ対象147件は全て閉じた状態、残り239件は上記の分類で維持。
