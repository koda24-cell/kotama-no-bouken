# 未クローズPR全件仕分け（2026-12-14）

対象: koda24-cell/kotama-no-bouken / development `f50e49011712f5ad8a355c0f1b2d976e8d4715ee`。GitHub Search API 9ページ、443件・番号重複0。Draft 400、通常43。これはタイトル、Draft状態、previewラベルと一部のPR本文/mergeable情報を用いた一次トリアージ。全件のCI、差分、承認、後継への実統合は未確認。分類はマージ承認・クローズ判断ではない。既存のPC/スマホUI、セーブ、素材を維持。main/developmentの変更、既存PRラベル変更・マージ・クローズはしない。

## 次の処理別（排他的）

|次の処理|件数|
|---|---:|
|A 後継・既存仕様照合（整理候補）|19|
|B 承認記録・恒久保存を照合|4|
|C 優先個別レビュー・再検証|10|
|D 試遊ラベル付き・現行配信照合|10|
|E 素材シリーズ比較・旧版候補|87|
|F 通常PR・差分/CI/承認レビュー|37|
|G 文書・検証記録・実験の保全|33|
|H 3D品質・素材承認待ち候補|131|
|I その他Draft・必要性/実装確認|112|

## 優先順位と注意

1. 承認済み素材の恒久保存確認（#277 #279 #381、#312は承認部分と未承認部分を分離）。
2. 実害のある修正（#1032 #1016 #997）と最新開発候補（#877 #1003 #1026 #1027 #1033）の再検証。セーブ移行は独立fixture。レイアウトの再設計は禁止。
3. 明示後継・旧版照合（#939/#945→#947、#1012/#1013→#1014、#976と現行スマホ仕様）。後継にすべて含まれる証明前に閉じない。
4. 素材試作系列は版比較、固有差分・GLB/PNG/証拠・承認状態を保持。未承認素材は正式採用しない。
5. 通常PR43件もCI/実差分/最新baseを確認。Draftは完成扱いしない。全体CIの不要な再起動なし。

## 分野別全件（番号・タイトル・状態・次の処理）

### UI・操作・スマホ・軽量化（37件、Draft 34）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#21](https://github.com/koda24-cell/kotama-no-bouken/pull/21)|[gpt] フィールド画面・歩行素材・演出の仕上げ|Draft|I その他Draft・必要性/実装確認|未精査|
|[#24](https://github.com/koda24-cell/kotama-no-bouken/pull/24)|[GPT] スキル強化の確認ダイアログ・効果プレビュー|Draft|I その他Draft・必要性/実装確認|未精査|
|[#47](https://github.com/koda24-cell/kotama-no-bouken/pull/47)|[GPT] 迷宮探索・戦闘画面を世界樹風に改善|Draft|I その他Draft・必要性/実装確認|未精査|
|[#57](https://github.com/koda24-cell/kotama-no-bouken/pull/57)|[GPT] 探索マップ欄の視認性とレイアウトを改善|Draft|I その他Draft・必要性/実装確認|未精査|
|[#58](https://github.com/koda24-cell/kotama-no-bouken/pull/58)|[GPT] 戦闘画面の5人隊列レイアウトを改善|Draft|I その他Draft・必要性/実装確認|未精査|
|[#65](https://github.com/koda24-cell/kotama-no-bouken/pull/65)|[GPT] 階層名と迷宮フロア見出しを強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#66](https://github.com/koda24-cell/kotama-no-bouken/pull/66)|[GPT] 探索マップに現在視界と踏破記録の差を追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#69](https://github.com/koda24-cell/kotama-no-bouken/pull/69)|[GPT] 探索HUDとマッピングパネルを冒険者仕様に調整|Draft|I その他Draft・必要性/実装確認|未精査|
|[#70](https://github.com/koda24-cell/kotama-no-bouken/pull/70)|[GPT] 探索中の危険度とFOE警戒表示を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#75](https://github.com/koda24-cell/kotama-no-bouken/pull/75)|[GPT] 迷宮オブジェクトの発見演出を追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#76](https://github.com/koda24-cell/kotama-no-bouken/pull/76)|[GPT] 全体マップに探索記録と座標情報を追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#79](https://github.com/koda24-cell/kotama-no-bouken/pull/79)|[GPT] 探索危険度の段階的な視覚フィードバックを強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#80](https://github.com/koda24-cell/kotama-no-bouken/pull/80)|[GPT] FOEとの距離を探索画面で分かりやすく表示|Draft|I その他Draft・必要性/実装確認|未精査|
|[#81](https://github.com/koda24-cell/kotama-no-bouken/pull/81)|[GPT] 探索オブジェクトの接近時フィードバックを強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#82](https://github.com/koda24-cell/kotama-no-bouken/pull/82)|[GPT] 階層・フロア表示を迷宮テーマに合わせて強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#83](https://github.com/koda24-cell/kotama-no-bouken/pull/83)|[GPT] ランダムエンカウント危険度に迷宮の警告演出を追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#91](https://github.com/koda24-cell/kotama-no-bouken/pull/91)|[GPT] 地図上のFOE巡回・追跡状態と探索情報を明確化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#102](https://github.com/koda24-cell/kotama-no-bouken/pull/102)|[GPT] 世界樹準拠UI全面再設計仕様書|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#103](https://github.com/koda24-cell/kotama-no-bouken/pull/103)|[claude] UI全面改修 Phase 0・1：現状調査と共通UI基盤|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#104](https://github.com/koda24-cell/kotama-no-bouken/pull/104)|[claude] UI全面改修 Phase 2：迷宮探索画面|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#105](https://github.com/koda24-cell/kotama-no-bouken/pull/105)|[claude] UI全面改修 Phase 4：ホーム・編成・ショップ・育成・設定・図鑑|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#106](https://github.com/koda24-cell/kotama-no-bouken/pull/106)|[claude] UI全面改修 Phase 3：戦闘画面|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#146](https://github.com/koda24-cell/kotama-no-bouken/pull/146)|スキル一括習得とコンパクトなツリーレイアウト|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#793](https://github.com/koda24-cell/kotama-no-bouken/pull/793)|Exploration UI and character selection improvements|Draft|I その他Draft・必要性/実装確認|未精査|
|[#827](https://github.com/koda24-cell/kotama-no-bouken/pull/827)|ホームのタイトルをスタート画面のロゴ画像に統一|Draft|I その他Draft・必要性/実装確認|未精査|
|[#833](https://github.com/koda24-cell/kotama-no-bouken/pull/833)|スマホのメモリ解放・遅延読み込みとPC/スマホの旋回負荷改善|Draft|I その他Draft・必要性/実装確認|未精査|
|[#843](https://github.com/koda24-cell/kotama-no-bouken/pull/843)|Optimize game display images without removing originals|Draft|I その他Draft・必要性/実装確認|未精査|
|[#864](https://github.com/koda24-cell/kotama-no-bouken/pull/864)|試作: ArtCraft UI 出発ボタンの任意切り替え|Draft|I その他Draft・必要性/実装確認|未精査|
|[#866](https://github.com/koda24-cell/kotama-no-bouken/pull/866)|ホーム画面刷新：ArtCraft製UI・カラー立ち絵・冒険者ギルド|Draft|I その他Draft・必要性/実装確認|未精査|
|[#909](https://github.com/koda24-cell/kotama-no-bouken/pull/909)|PWA常時全画面化・拠点の外周余白削減|Draft / preview|D 試遊ラベル付き・現行配信照合|未精査|
|[#910](https://github.com/koda24-cell/kotama-no-bouken/pull/910)|[gpt] スマホの全画面・編成・探索・戦闘UIを修正|Draft / preview|D 試遊ラベル付き・現行配信照合|未精査|
|[#962](https://github.com/koda24-cell/kotama-no-bouken/pull/962)|スマホ全画面：左右に黒い安全余白を確保|通常|A 後継・既存仕様照合（整理候補）|未精査|
|[#967](https://github.com/koda24-cell/kotama-no-bouken/pull/967)|戦闘の敵編成：前衛・後衛の奥行きと接地感を改善|通常 / preview|D 試遊ラベル付き・現行配信照合|未精査|
|[#973](https://github.com/koda24-cell/kotama-no-bouken/pull/973)|探索メニュー（インベントリ）をホームの鋼色デザインにそろえる|Draft / preview|D 試遊ラベル付き・現行配信照合|未精査|
|[#974](https://github.com/koda24-cell/kotama-no-bouken/pull/974)|表示設定の追加・マップ内会話の立ち絵・読み込みゲージの細分化・全層の遠景カリング|Draft / preview|D 試遊ラベル付き・現行配信照合|未精査|
|[#976](https://github.com/koda24-cell/kotama-no-bouken/pull/976)|スマホ戦闘をPC共通UIに統一・探索移動ボタンを無音化|Draft|A 後継・既存仕様照合（整理候補）|現行仕様は固定縮小撤回済み。PR本文は旧案、競合あり。|
|[#997](https://github.com/koda24-cell/kotama-no-bouken/pull/997)|スマホの3D迷宮初回読み込みの負荷を抑える|Draft|C 優先個別レビュー・再検証|未精査|

### 制作管理・仕様・記録・公式サイト（16件、Draft 13）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#31](https://github.com/koda24-cell/kotama-no-bouken/pull/31)|[GPT] ゲーム全体の完成ロードマップ初版|Draft|G 文書・検証記録・実験の保全|未精査|
|[#32](https://github.com/koda24-cell/kotama-no-bouken/pull/32)|[GPT] Claude A/B/C向け機能開発仕様書|Draft|G 文書・検証記録・実験の保全|未精査|
|[#101](https://github.com/koda24-cell/kotama-no-bouken/pull/101)|[claude] 世界樹の迷宮再現：差分分析と今後の修正計画（A/B/C＋統合版・74件）|Draft|G 文書・検証記録・実験の保全|未精査|
|[#108](https://github.com/koda24-cell/kotama-no-bouken/pull/108)|[Claude] 資料・データ整理 Phase 1：棚卸し・監査・整理計画|Draft|G 文書・検証記録・実験の保全|未精査|
|[#208](https://github.com/koda24-cell/kotama-no-bouken/pull/208)|公式サイト：コタマのぼうけん 紹介ページ新設|Draft|G 文書・検証記録・実験の保全|未精査|
|[#293](https://github.com/koda24-cell/kotama-no-bouken/pull/293)|docs: 階層別3D素材ライブラリ索引を追加|Draft|G 文書・検証記録・実験の保全|未精査|
|[#350](https://github.com/koda24-cell/kotama-no-bouken/pull/350)|Archive completed GitHub Desktop sync test in _trash|Draft|G 文書・検証記録・実験の保全|未精査|
|[#727](https://github.com/koda24-cell/kotama-no-bouken/pull/727)|制作日誌 2026-11-23：進捗定点観測・5記事候補と不足画像|Draft|G 文書・検証記録・実験の保全|未精査|
|[#745](https://github.com/koda24-cell/kotama-no-bouken/pull/745)|制作日誌 2026-11-24：前日差分・GitHub履歴起点・5記事候補|Draft|G 文書・検証記録・実験の保全|未精査|
|[#819](https://github.com/koda24-cell/kotama-no-bouken/pull/819)|魔王魂BGM5曲の出典メモ|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#820](https://github.com/koda24-cell/kotama-no-bouken/pull/820)|制作ツール追加候補：ArtCraft・FontForge|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#869](https://github.com/koda24-cell/kotama-no-bouken/pull/869)|制作日誌 11/30：2コミット・UI実証の区別・5記事候補と画像不足|Draft|G 文書・検証記録・実験の保全|未精査|
|[#975](https://github.com/koda24-cell/kotama-no-bouken/pull/975)|制作日誌12/7：201コミットの観測差分・鉱石V3証拠・5記事候補|Draft|G 文書・検証記録・実験の保全|未精査|
|[#1001](https://github.com/koda24-cell/kotama-no-bouken/pull/1001)|[Draft] 制作管理統合: GitHub Projects 横断同期 pilot|Draft|G 文書・検証記録・実験の保全|未精査|
|[#1006](https://github.com/koda24-cell/kotama-no-bouken/pull/1006)|docs: サンドボックス実証結果の共有台帳登録|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#1028](https://github.com/koda24-cell/kotama-no-bouken/pull/1028)|docs: 12/14素材調査・制作定点観測・公開前5テーマ|Draft|G 文書・検証記録・実験の保全|未精査|

### ゲーム機能・戦闘計算・セーブ（24件、Draft 19）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#33](https://github.com/koda24-cell/kotama-no-bouken/pull/33)|[GPT] 戦闘参加人数を最大5人に拡張|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#34](https://github.com/koda24-cell/kotama-no-bouken/pull/34)|[GPT] 仲間所持・控え管理と控え経験値システムの実装|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#35](https://github.com/koda24-cell/kotama-no-bouken/pull/35)|[GPT] 管理者パネルのプレイヤー編集・戦闘データ操作機能|Draft|I その他Draft・必要性/実装確認|未精査|
|[#37](https://github.com/koda24-cell/kotama-no-bouken/pull/37)|[claude] 職業変更システムの骨組み（Issue #28）|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#38](https://github.com/koda24-cell/kotama-no-bouken/pull/38)|[claude] 迷宮サブイベント・探索コンテンツの追加（第1〜第5階層）|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#42](https://github.com/koda24-cell/kotama-no-bouken/pull/42)|[claude] 職業変更後の職業依存処理・戦闘特性の整合（Issue #39）|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#43](https://github.com/koda24-cell/kotama-no-bouken/pull/43)|[GPT] 管理者パネルの戦闘データ編集機能|Draft|I その他Draft・必要性/実装確認|未精査|
|[#44](https://github.com/koda24-cell/kotama-no-bouken/pull/44)|[claude] アイテム図鑑（武器・防具・アクセサリー・消耗品・素材・製作レシピ）|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#45](https://github.com/koda24-cell/kotama-no-bouken/pull/45)|[claude] 迷宮の仕掛け・謎解きギミックの追加（第1〜第5階層）|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#48](https://github.com/koda24-cell/kotama-no-bouken/pull/48)|[GPT] EO風ゲーム機能・開発者テスト環境の追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#49](https://github.com/koda24-cell/kotama-no-bouken/pull/49)|[GPT] 世界樹風バランス・探索・素材売却の追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#50](https://github.com/koda24-cell/kotama-no-bouken/pull/50)|[GPT] LUC能力値を回避計算へ統合（第1段階）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#51](https://github.com/koda24-cell/kotama-no-bouken/pull/51)|[GPT] VIT能力値を状態異常耐性へ統合|Draft|I その他Draft・必要性/実装確認|未精査|
|[#52](https://github.com/koda24-cell/kotama-no-bouken/pull/52)|[GPT] LUC能力値を状態異常付与率へ統合|Draft|I その他Draft・必要性/実装確認|未精査|
|[#53](https://github.com/koda24-cell/kotama-no-bouken/pull/53)|[GPT] AGI能力値を行動順へ正しく反映|Draft|I その他Draft・必要性/実装確認|未精査|
|[#54](https://github.com/koda24-cell/kotama-no-bouken/pull/54)|[GPT] 攻撃系ユニオンの回避時ゲージ消費を調整|Draft|I その他Draft・必要性/実装確認|未精査|
|[#55](https://github.com/koda24-cell/kotama-no-bouken/pull/55)|[GPT] 素材売却機能を追加|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#56](https://github.com/koda24-cell/kotama-no-bouken/pull/56)|[GPT] FOE専用素材と討伐装備の製作を追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#94](https://github.com/koda24-cell/kotama-no-bouken/pull/94)|[claude] 宝箱・採集の状態管理／採集種別（採取・伐採・採掘）／セーブ形式11（Claude B）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#95](https://github.com/koda24-cell/kotama-no-bouken/pull/95)|[claude] 迷宮のグリッド移動・扉/隠し通路・ターン制FOE AI（世界樹再現A）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#97](https://github.com/koda24-cell/kotama-no-bouken/pull/97)|[claude] 戦闘バランス C1 設計表と、睡眠・混乱・封じ・状態異常耐性の仕組み（C2）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#129](https://github.com/koda24-cell/kotama-no-bouken/pull/129)|balance: 第1階層の通常敵HPを序盤向けに調整|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1003](https://github.com/koda24-cell/kotama-no-bouken/pull/1003)|第3階層V4：既探索セーブの明示移行・復元候補|Draft|C 優先個別レビュー・再検証|旧セーブ移行候補。競合あり、ブラウザ検査と明示承認。|
|[#1032](https://github.com/koda24-cell/kotama-no-bouken/pull/1032)|Fix verified numeric labels from Muse QA without layout changes|Draft|C 優先個別レビュー・再検証|数値表示修正。競合あり、専用ブラウザ検査。|

### 戦闘演出・2D・キャラクター素材（37件、Draft 28）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#59](https://github.com/koda24-cell/kotama-no-bouken/pull/59)|[GPT] 戦闘フィールドの奥行きと敵表示を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#60](https://github.com/koda24-cell/kotama-no-bouken/pull/60)|[GPT] 戦闘コマンドとログのアニメーションを強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#61](https://github.com/koda24-cell/kotama-no-bouken/pull/61)|[GPT] 敵と味方の行動アニメーションを強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#62](https://github.com/koda24-cell/kotama-no-bouken/pull/62)|[GPT] 斬撃・魔法・ダメージ表示のヒット演出を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#63](https://github.com/koda24-cell/kotama-no-bouken/pull/63)|[GPT] 敵撃破・ボス消滅アニメーションを強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#64](https://github.com/koda24-cell/kotama-no-bouken/pull/64)|[GPT] 状態異常の識別表示と戦闘演出を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#85](https://github.com/koda24-cell/kotama-no-bouken/pull/85)|[GPT] ボス戦の開幕演出と階層別の戦闘舞台を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#86](https://github.com/koda24-cell/kotama-no-bouken/pull/86)|[GPT] ボスの存在感・HPゲージ・危険予兆を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#87](https://github.com/koda24-cell/kotama-no-bouken/pull/87)|[GPT] 階層ごとの戦闘舞台と情報表示を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#88](https://github.com/koda24-cell/kotama-no-bouken/pull/88)|[GPT] 通常戦にも階層の空気感と戦術UIを反映|Draft|I その他Draft・必要性/実装確認|未精査|
|[#89](https://github.com/koda24-cell/kotama-no-bouken/pull/89)|[GPT] 敵種ごとの存在感とFOE戦の緊張感を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#90](https://github.com/koda24-cell/kotama-no-bouken/pull/90)|[GPT] 迷宮エンカウントとFOE遭遇のカットイン演出を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#110](https://github.com/koda24-cell/kotama-no-bouken/pull/110)|戦闘エフェクト強化：斬撃・雷撃・炎撃|Draft|I その他Draft・必要性/実装確認|未精査|
|[#136](https://github.com/koda24-cell/kotama-no-bouken/pull/136)|アップロード済みGIF 6種を戦闘演出へ統合|Draft|I その他Draft・必要性/実装確認|未精査|
|[#385](https://github.com/koda24-cell/kotama-no-bouken/pull/385)|敵立ち絵6枚を保存し、戦闘・図鑑の画像に紐づけ|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#464](https://github.com/koda24-cell/kotama-no-bouken/pull/464)|docs: record Karanyi Brigade FX GitHub Actions preparation|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#837](https://github.com/koda24-cell/kotama-no-bouken/pull/837)|火トカゲの表示名をサラマンダーに変更|Draft|I その他Draft・必要性/実装確認|未精査|
|[#840](https://github.com/koda24-cell/kotama-no-bouken/pull/840)|Lighten ten recent enemy illustrations with pixel-identical WebP|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#841](https://github.com/koda24-cell/kotama-no-bouken/pull/841)|Optimize the two latest enemy illustration uploads|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#842](https://github.com/koda24-cell/kotama-no-bouken/pull/842)|ゴブリンシャーマン・アーチャーの専用イラストを割り当て|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#881](https://github.com/koda24-cell/kotama-no-bouken/pull/881)|Gemini first 2D motion proof of concept: slime jump attack|Draft|I その他Draft・必要性/実装確認|未精査|
|[#882](https://github.com/koda24-cell/kotama-no-bouken/pull/882)|Gemini: original mage casting animation|Draft|I その他Draft・必要性/実装確認|未精査|
|[#885](https://github.com/koda24-cell/kotama-no-bouken/pull/885)|Gemini: context-aware animation code candidate proof of concept|Draft|I その他Draft・必要性/実装確認|未精査|
|[#886](https://github.com/koda24-cell/kotama-no-bouken/pull/886)|魔術師のパーツ別詠唱モーション試作|Draft|I その他Draft・必要性/実装確認|未精査|
|[#890](https://github.com/koda24-cell/kotama-no-bouken/pull/890)|魔術師：PhotoCraft ORA実データ往復検証|Draft|I その他Draft・必要性/実装確認|未精査|
|[#891](https://github.com/koda24-cell/kotama-no-bouken/pull/891)|魔術師 V2：二重輪郭回避・独立可動領域の2候補|Draft|I その他Draft・必要性/実装確認|未精査|
|[#892](https://github.com/koda24-cell/kotama-no-bouken/pull/892)|魔術師：VectorCraft 属性別魔法陣・VFX 3候補|Draft|I その他Draft・必要性/実装確認|未精査|
|[#893](https://github.com/koda24-cell/kotama-no-bouken/pull/893)|リーパー立ち絵をイラスト131.3.pngに変更|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#900](https://github.com/koda24-cell/kotama-no-bouken/pull/900)|Gemini: reusable independent layer animation bridge|Draft|I その他Draft・必要性/実装確認|未精査|
|[#957](https://github.com/koda24-cell/kotama-no-bouken/pull/957)|[spec] イラスト生成とArtCraft編集のActions入口を整備|Draft|I その他Draft・必要性/実装確認|未精査|
|[#969](https://github.com/koda24-cell/kotama-no-bouken/pull/969)|魔術師サンダー：提供GIFを共通戦闘演出へ追加|通常 / preview|D 試遊ラベル付き・現行配信照合|未精査|
|[#970](https://github.com/koda24-cell/kotama-no-bouken/pull/970)|[GPT] SP攻撃の連続ダメージ・属性連鎖・追撃演出（試験導入）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#971](https://github.com/koda24-cell/kotama-no-bouken/pull/971)|[GPT] SPダメージ演出のみ：太い斜体・黒縁・連続数値・HIT表示|通常 / preview|D 試遊ラベル付き・現行配信照合|未精査|
|[#1012](https://github.com/koda24-cell/kotama-no-bouken/pull/1012)|[muse] ハイランダー立ち絵を槍キャラに差し替え|Draft|A 後継・既存仕様照合（整理候補）|#1014がクリーン版。競合あり、差分照合。|
|[#1013](https://github.com/koda24-cell/kotama-no-bouken/pull/1013)|[muse] developmentをハイランダー作業ブランチへ同期|通常|A 後継・既存仕様照合（整理候補）|#1012用逆方向同期PR。競合あり、不要候補。|
|[#1014](https://github.com/koda24-cell/kotama-no-bouken/pull/1014)|[muse] ハイランダー立ち絵を槍キャラに差し替え（クリーン版・3ファイル）|Draft|C 優先個別レビュー・再検証|3ファイルのクリーン版候補。競合あり、原画/承認確認。|
|[#1016](https://github.com/koda24-cell/kotama-no-bouken/pull/1016)|fix: Muse画像軽量化後のホーム背景回帰検査を復旧|Draft|C 優先個別レビュー・再検証|画像変更後のQA復旧。競合あり、実画面確認。|

### 共通探索・3Dゲーム統合（11件、Draft 10）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#67](https://github.com/koda24-cell/kotama-no-bouken/pull/67)|[GPT] FOEの巡回・追跡演出を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#68](https://github.com/koda24-cell/kotama-no-bouken/pull/68)|[GPT] 迷宮フロアごとの環境演出を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#71](https://github.com/koda24-cell/kotama-no-bouken/pull/71)|[GPT] 迷宮タイルの地形表現を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#72](https://github.com/koda24-cell/kotama-no-bouken/pull/72)|[GPT] 迷宮オブジェクトの装飾表現を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#73](https://github.com/koda24-cell/kotama-no-bouken/pull/73)|[GPT] 迷宮の視界と暗闇の環境演出を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#74](https://github.com/koda24-cell/kotama-no-bouken/pull/74)|[GPT] 迷宮フロアごとの地形表現を差別化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#77](https://github.com/koda24-cell/kotama-no-bouken/pull/77)|[GPT] 迷宮探索の一歩ごとの移動演出を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#78](https://github.com/koda24-cell/kotama-no-bouken/pull/78)|[GPT] 階層ごとの迷宮環境・光の演出を強化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#84](https://github.com/koda24-cell/kotama-no-bouken/pull/84)|[GPT] ボスの門への接近演出を追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#845](https://github.com/koda24-cell/kotama-no-bouken/pull/845)|Extend optional FOE wall occlusion trial to strata 2–6|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#977](https://github.com/koda24-cell/kotama-no-bouken/pull/977)|試遊配信の第1・2層標準表示、キャッシュ更新、溶岩ゴーレムGIF再生復旧|Draft / preview|D 試遊ラベル付き・現行配信照合|試遊配信復旧。競合あり、現行配信仕様照合。|

### 第5層・魔王城3D（52件、Draft 47）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#122](https://github.com/koda24-cell/kotama-no-bouken/pull/122)|[GPT] 5層・奈落の星界／魔王の玉座アセット|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#160](https://github.com/koda24-cell/kotama-no-bouken/pull/160)|第5階層：奈落の星界に星環の壁面装飾を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#165](https://github.com/koda24-cell/kotama-no-bouken/pull/165)|第5階層：星界天井の層状岩盤と亀裂表現|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#168](https://github.com/koda24-cell/kotama-no-bouken/pull/168)|第5階層：星界の床に層状岩盤と亀裂の凹凸を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#171](https://github.com/koda24-cell/kotama-no-bouken/pull/171)|第5階層：壁際高所に浮遊する古代星片を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#173](https://github.com/koda24-cell/kotama-no-bouken/pull/173)|第5階層：天井に星座状の発光鉱脈を追加|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#177](https://github.com/koda24-cell/kotama-no-bouken/pull/177)|docs: 第5階層の奈落・星界表現と既存PRの統合監査|Draft|G 文書・検証記録・実験の保全|未精査|
|[#181](https://github.com/koda24-cell/kotama-no-bouken/pull/181)|docs(b5): 奈落の星界と魔王城のテーマ不整合を監査|Draft|G 文書・検証記録・実験の保全|未精査|
|[#193](https://github.com/koda24-cell/kotama-no-bouken/pull/193)|第5階層：奈落の深度を示す断裂光環の遠景素材|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#210](https://github.com/koda24-cell/kotama-no-bouken/pull/210)|第5階層：倒壊した溝彫り石柱を参考画像に合わせて再造形|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#211](https://github.com/koda24-cell/kotama-no-bouken/pull/211)|B5魔王の間：地面から支える崩壊した玉座階段の造形第1案|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#212](https://github.com/koda24-cell/kotama-no-bouken/pull/212)|B5: 魔王の背後に古代の門を追加（祭壇案を廃止）|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#215](https://github.com/koda24-cell/kotama-no-bouken/pull/215)|第5階層：壁越しの表示を遮断し、戦争遺跡・大聖堂の描画品質を改善|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#216](https://github.com/koda24-cell/kotama-no-bouken/pull/216)|B5: 魔王の間・最奥の巨大ゴシックステンドグラス|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#217](https://github.com/koda24-cell/kotama-no-bouken/pull/217)|B5: curled wrought-iron Gothic chandelier for Demon King's hall|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#247](https://github.com/koda24-cell/kotama-no-bouken/pull/247)|B5: ruined hooded stone guardian statue|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#254](https://github.com/koda24-cell/kotama-no-bouken/pull/254)|B5 ゴシック門の追加造形・Docker実レンダリング比較|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#255](https://github.com/koda24-cell/kotama-no-bouken/pull/255)|B5: 5種類のゴシック天井素材を並列GLB生成・Blender 3方向撮影|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#266](https://github.com/koda24-cell/kotama-no-bouken/pull/266)|B5 vault: curved web courses to reduce flat checkerboard roof|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#267](https://github.com/koda24-cell/kotama-no-bouken/pull/267)|B5: structural tapered masonry buttresses for Gothic support|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#272](https://github.com/koda24-cell/kotama-no-bouken/pull/272)|B5: continuous crossing masonry ribs and automatic five-model render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#275](https://github.com/koda24-cell/kotama-no-bouken/pull/275)|B5: ruined Gothic chandelier standalone 3D model and Docker render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#277](https://github.com/koda24-cell/kotama-no-bouken/pull/277)|B5 承認済みゴシック門 GLB・3方向PNGを正式素材フォルダへ保存|Draft|B 承認記録・恒久保存を照合|承認済み門。競合あり。既存恒久ファイルの差分・SHA照合。|
|[#279](https://github.com/koda24-cell/kotama-no-bouken/pull/279)|B5: promote five user-approved Gothic vault GLBs and 15 Blender PNGs|Draft|B 承認記録・恒久保存を照合|承認済み5天井。バイナリ保存済みか未確認、競合あり。|
|[#281](https://github.com/koda24-cell/kotama-no-bouken/pull/281)|B5 ゴシック門：落下した巨大板状石材の縮小と輪郭整理|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#312](https://github.com/koda24-cell/kotama-no-bouken/pull/312)|Stage 5: approved Gothic gate handoff and standalone pillar/rubble companion assets|Draft|B 承認記録・恒久保存を照合|承認済み門と未承認の周辺素材を分離、競合あり。|
|[#325](https://github.com/koda24-cell/kotama-no-bouken/pull/325)|B5: stylized Gothic vault scatter props V2 with CC0 license audit|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#331](https://github.com/koda24-cell/kotama-no-bouken/pull/331)|docs(3d): 第5階層・黒い瘴気VFXのCC0素材と制作リスト|Draft|G 文書・検証記録・実験の保全|未精査|
|[#339](https://github.com/koda24-cell/kotama-no-bouken/pull/339)|B5: 禍々しい侵食岩・赤紫の発光亀裂（Blender試作）|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#354](https://github.com/koda24-cell/kotama-no-bouken/pull/354)|B5: reusable fog VFX catalog and animated distant window background prototype|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#373](https://github.com/koda24-cell/kotama-no-bouken/pull/373)|feat(b5): V13岩盤に独立した黒紫色の流動瘴気VFXを重ねる|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#383](https://github.com/koda24-cell/kotama-no-bouken/pull/383)|feat(b5): 崩壊したゴシック玉座 V1（Blender GLB・3方向レンダ）|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#395](https://github.com/koda24-cell/kotama-no-bouken/pull/395)|feat(b5): ruined throne V2 plus bounded automatic Blender render QA loop|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#397](https://github.com/koda24-cell/kotama-no-bouken/pull/397)|B5 throne: verified cross-job Blender resume + opt-in vision-guided additive fixes|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#404](https://github.com/koda24-cell/kotama-no-bouken/pull/404)|B5玉座: Work以外の実行設定・画像AI事前検査・支持構造改善（未承認）|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#414](https://github.com/koda24-cell/kotama-no-bouken/pull/414)|B5: 照明・敷石・遠景V5統合で暗さを解消（Claude）[Draft]|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#424](https://github.com/koda24-cell/kotama-no-bouken/pull/424)|B5: seven-head weathered knight statue V14 Blender review (NOT APPROVED)|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#496](https://github.com/koda24-cell/kotama-no-bouken/pull/496)|docs(b5): 朽ちた騎士像サレット兜V3の造形設計図|Draft|G 文書・検証記録・実験の保全|未精査|
|[#528](https://github.com/koda24-cell/kotama-no-bouken/pull/528)|B5: organic corruption overlay prototype with Blender QA and ClamAV|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#621](https://github.com/koda24-cell/kotama-no-bouken/pull/621)|[Draft] 5F world-locked 360° skyline and sky dome prototype|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#627](https://github.com/koda24-cell/kotama-no-bouken/pull/627)|B5 knight: independent Gothic rear culet V1 (review only)|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#682](https://github.com/koda24-cell/kotama-no-bouken/pull/682)|B5: paired Gothic thigh tassets V1 — six-view Blender 5.3 review|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#686](https://github.com/koda24-cell/kotama-no-bouken/pull/686)|B5: fauld V2 + tassets V1 actual GLB assembly and six-view QA|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#687](https://github.com/koda24-cell/kotama-no-bouken/pull/687)|B5: five-part actual GLB torso armor assembly and Blender 5.3 six-view QA|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#713](https://github.com/koda24-cell/kotama-no-bouken/pull/713)|B5 knight: non-destructive torso seam underlays V2 + real six-angle Blender review|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#715](https://github.com/koda24-cell/kotama-no-bouken/pull/715)|B5 armor V3: forged lateral hip junction + real Blender six-view render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#718](https://github.com/koda24-cell/kotama-no-bouken/pull/718)|B5 knight: fit real Sallet V22 with torso armor; fullbody sentinel comparison|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#720](https://github.com/koda24-cell/kotama-no-bouken/pull/720)|B5 knight layout V2 — fix sallet facing and sentinel global scale in actual Blender render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#721](https://github.com/koda24-cell/kotama-no-bouken/pull/721)|B5 armor V3: unified global transformation of sallet V22 in full body layout|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#722](https://github.com/koda24-cell/kotama-no-bouken/pull/722)|B5 armor V4: review-only neck gorget and forged hip relief|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#725](https://github.com/koda24-cell/kotama-no-bouken/pull/725)|B5 armor V5: layered gothic pauldrons, preserved six metal sources|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#896](https://github.com/koda24-cell/kotama-no-bouken/pull/896)|B5 throne same-source Work A/B baseline (unapproved)|Draft|H 3D品質・素材承認待ち候補|未精査|

### 第4層・火山3D（73件、Draft 70）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#124](https://github.com/koda24-cell/kotama-no-bouken/pull/124)|Organize B4 dragonfire models and textures with Claude handoff|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#164](https://github.com/koda24-cell/kotama-no-bouken/pull/164)|第4階層：壁沿いに玄武岩の柱状節理を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#167](https://github.com/koda24-cell/kotama-no-bouken/pull/167)|第4階層：溶岩と岩盤の境界に冷却玄武岩と赤熱ラインを追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#172](https://github.com/koda24-cell/kotama-no-bouken/pull/172)|第4階層：火山洞窟の天井に層状岩盤と断層の起伏を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#174](https://github.com/koda24-cell/kotama-no-bouken/pull/174)|第4階層：溶岩の局所照明と揺らぎを追加|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#178](https://github.com/koda24-cell/kotama-no-bouken/pull/178)|第4階層：溶岩面に冷却岩盤の浮島ディテールを追加|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#179](https://github.com/koda24-cell/kotama-no-bouken/pull/179)|docs(B4): 溶岩城塞の景観目標と競合回避の実装計画|Draft|G 文書・検証記録・実験の保全|未精査|
|[#257](https://github.com/koda24-cell/kotama-no-bouken/pull/257)|B4: 廃坑レール3種の立体造形とDocker Blenderレンダリング|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#259](https://github.com/koda24-cell/kotama-no-bouken/pull/259)|B4 V4: 曲線レールの軌間と枕木造形改善|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#260](https://github.com/koda24-cell/kotama-no-bouken/pull/260)|B4 V5: 崩落レールの破断形状と枕木の損傷を追加|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#261](https://github.com/koda24-cell/kotama-no-bouken/pull/261)|B4 V6: 枕木の立体破断・鉄道継ぎ目金具と崩落散乱物|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#262](https://github.com/koda24-cell/kotama-no-bouken/pull/262)|B4 V7: rail-foot clamps and gauge braces (Docker Blender review)|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#263](https://github.com/koda24-cell/kotama-no-bouken/pull/263)|B4 V8: radial cart spokes and axle flange geometry|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#264](https://github.com/koda24-cell/kotama-no-bouken/pull/264)|B4 V9: strengthen minecart sideboard silhouette around ore|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#265](https://github.com/koda24-cell/kotama-no-bouken/pull/265)|B4: standalone abandoned mine hoist V1 with Docker Blender GLB render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#269](https://github.com/koda24-cell/kotama-no-bouken/pull/269)|B4 V10: tangent-aligned bolted rail fishplates and curved tie braces|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#271](https://github.com/koda24-cell/kotama-no-bouken/pull/271)|B4: volcanic rockwall and glowing fissures V1 (Docker render prototype)|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#273](https://github.com/koda24-cell/kotama-no-bouken/pull/273)|B4 V11: rail fracture lips, timber splinters and end anchors|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#274](https://github.com/koda24-cell/kotama-no-bouken/pull/274)|B4 volcanic rockwall V2: reference-driven basalt mass and lava cracks|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#276](https://github.com/koda24-cell/kotama-no-bouken/pull/276)|B4: archive lava rockwall V2 GLB and 3 review PNGs (unapproved candidate)|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#280](https://github.com/koda24-cell/kotama-no-bouken/pull/280)|B4 volcanic rockwall V3: irregular basalt and color Blender comparison|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#301](https://github.com/koda24-cell/kotama-no-bouken/pull/301)|B4 V4: rugged mother rock with dry and variable-width magma wall variants|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#307](https://github.com/koda24-cell/kotama-no-bouken/pull/307)|B4 V5: reference-sculpted lava rock wall with 5,000 control points|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#308](https://github.com/koda24-cell/kotama-no-bouken/pull/308)|B4 V6: Pinterest volcanic basalt geometry and brighter 3-view renders|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#311](https://github.com/koda24-cell/kotama-no-bouken/pull/311)|B4 V7: larger mother-rock masses and continuous magma fissures|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#315](https://github.com/koda24-cell/kotama-no-bouken/pull/315)|B4 V8: single solid rock wall with deep front relief and recessed magma|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#317](https://github.com/koda24-cell/kotama-no-bouken/pull/317)|B4 V8 camera-orbit diagnosis: render 8 angles without modifying geometry|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#318](https://github.com/koda24-cell/kotama-no-bouken/pull/318)|B4 V9: stronger front rock relief and wider continuous magma|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#319](https://github.com/koda24-cell/kotama-no-bouken/pull/319)|B4 V10: natural directional shadows for front-facing basalt rockwall|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#320](https://github.com/koda24-cell/kotama-no-bouken/pull/320)|B4 V11: larger irregular boulder masses, fewer fine surface ridges|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#321](https://github.com/koda24-cell/kotama-no-bouken/pull/321)|B4 V12: Pinterest-guided angular basalt boulder relief|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#322](https://github.com/koda24-cell/kotama-no-bouken/pull/322)|B4 V13: larger oblique rock faces and brighter readable lighting|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#332](https://github.com/koda24-cell/kotama-no-bouken/pull/332)|Stage 4: import Poly Haven CC0 scanned rock face reference|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#334](https://github.com/koda24-cell/kotama-no-bouken/pull/334)|B4 V14: compose V13 rockwall with scanned Poly Haven cliff and render|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#336](https://github.com/koda24-cell/kotama-no-bouken/pull/336)|B4 V15: irregular basalt wall silhouette and brighter 5-angle render|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#338](https://github.com/koda24-cell/kotama-no-bouken/pull/338)|B4 V16: expose scanned cliff and render diagnostic overlay|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#341](https://github.com/koda24-cell/kotama-no-bouken/pull/341)|B4 V17: fix buried scanned rock via front-surface alignment|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#342](https://github.com/koda24-cell/kotama-no-bouken/pull/342)|B4 V18: BOTW-inspired weathered rock strata|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#345](https://github.com/koda24-cell/kotama-no-bouken/pull/345)|B4 V19: irregular embedded basalt instead of square rock slabs|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#348](https://github.com/koda24-cell/kotama-no-bouken/pull/348)|B4 V20: replace scattered light boulders with integrated dark cliff strata|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#349](https://github.com/koda24-cell/kotama-no-bouken/pull/349)|B4 V21: sculpt continuous cliff surface instead of stacked rocks|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#351](https://github.com/koda24-cell/kotama-no-bouken/pull/351)|B4 V22: Blender built-in multiscale noise on continuous volcanic wall|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#352](https://github.com/koda24-cell/kotama-no-bouken/pull/352)|B4 V23: broad faceted basalt cliff with all-sided relief|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#355](https://github.com/koda24-cell/kotama-no-bouken/pull/355)|B4 V24: rock-only basalt cliff preview without lava|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#356](https://github.com/koda24-cell/kotama-no-bouken/pull/356)|B4 V25: rock-only basalt micro-relief and layered surface material|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#361](https://github.com/koda24-cell/kotama-no-bouken/pull/361)|B4 V25: fix basalt material render vertex normal|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#365](https://github.com/koda24-cell/kotama-no-bouken/pull/365)|B4 V26: dark fire-cave basalt, angular relief and texture research|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#367](https://github.com/koda24-cell/kotama-no-bouken/pull/367)|B4 V27: 5x rock coordinates, denser geometry, brighter volcanic shadows|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#368](https://github.com/koda24-cell/kotama-no-bouken/pull/368)|B4 V28: strengthen surrounding rocks using existing CC0 rock scan|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#372](https://github.com/koda24-cell/kotama-no-bouken/pull/372)|B4 V29: test ember, fissure and smoke VFX on rock|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#375](https://github.com/koda24-cell/kotama-no-bouken/pull/375)|B4 V30: flowing magma ribbons over rock wall|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#377](https://github.com/koda24-cell/kotama-no-bouken/pull/377)|B4 V31: surface-conforming magma channels|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#378](https://github.com/koda24-cell/kotama-no-bouken/pull/378)|B4 V32: magma streams widen toward the bottom|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#379](https://github.com/koda24-cell/kotama-no-bouken/pull/379)|B4 V33: remove second magma stream, tighten right pair|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#381](https://github.com/koda24-cell/kotama-no-bouken/pull/381)|B4 approved V33 magma wall: permanent GLB, PNG and Claude handoff|Draft|B 承認記録・恒久保存を照合|V33承認済み。恒久保存GLB/PNG検証、競合あり。|
|[#403](https://github.com/koda24-cell/kotama-no-bouken/pull/403)|B4: existing mine cart and V11 rails Blender baseline review|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#413](https://github.com/koda24-cell/kotama-no-bouken/pull/413)|B4 cart: two non-destructive quality iterations with real Blender reviews|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#415](https://github.com/koda24-cell/kotama-no-bouken/pull/415)|B4: 黒い壁・箱型の窪み・溶岩の岸辺を改善（Claude）[Draft]|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#419](https://github.com/koda24-cell/kotama-no-bouken/pull/419)|B4 鉱山トロッコ V18：長い荷台・正しい車輪ゲージ・PBR検証|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#420](https://github.com/koda24-cell/kotama-no-bouken/pull/420)|第4層トロッコ V19 — 経年劣化・板の欠け・車輪とレールの品質改善|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#423](https://github.com/koda24-cell/kotama-no-bouken/pull/423)|WIP: B4 practical mining cart V20/V21 — proportions, wheelbase, Cycles review|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#431](https://github.com/koda24-cell/kotama-no-bouken/pull/431)|WIP: B4 cart V29–V30 Blender material and axle detail iteration|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#450](https://github.com/koda24-cell/kotama-no-bouken/pull/450)|B4 灼熱洞窟：マグマ河川・岸・床接続タイルの制作設計|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#454](https://github.com/koda24-cell/kotama-no-bouken/pull/454)|B4 溶岩単体5種 — 蛇行・合流・溜まり・滝・冷却地帯 GLB/Blender試作|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#458](https://github.com/koda24-cell/kotama-no-bouken/pull/458)|B4 岩肌リアリティ V10 — 玄武岩の破断層・埋没岩・崖の地層追加|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#468](https://github.com/koda24-cell/kotama-no-bouken/pull/468)|B4 溶岩滝V13：ねじれ解消・岩壁沿いの落下流・発光VFX強化|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#470](https://github.com/koda24-cell/kotama-no-bouken/pull/470)|B4 溶岩V14：水面感解消・岩壁密着・厚い粘性溶岩と冷却殻|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#472](https://github.com/koda24-cell/kotama-no-bouken/pull/472)|B4 V14: マグマの水っぽさ・側面浮遊を修正（4方向レンダー確認待ち）|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#473](https://github.com/koda24-cell/kotama-no-bouken/pull/473)|B4 溶岩V15：岩壁支持体を追加し、滝の視認性と厚みを両立|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#474](https://github.com/koda24-cell/kotama-no-bouken/pull/474)|B4 溶岩V16：滝の岩段差・下流端の厚い冷却縁で直線感を修正|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#475](https://github.com/koda24-cell/kotama-no-bouken/pull/475)|B4 溶岩V17：人工的な粒状の縁を一体化した冷却岩肌へ変更|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#480](https://github.com/koda24-cell/kotama-no-bouken/pull/480)|第4層 廃坑レール・枕木 V1：設計と実レンダー準備|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#483](https://github.com/koda24-cell/kotama-no-bouken/pull/483)|第4層 火山石碑 V1 — 玄武岩・古代文字・亀裂発光 Blender実レンダー|Draft|H 3D品質・素材承認待ち候補|未精査|

### 第2層・水源3D（37件、Draft 32）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#132](https://github.com/koda24-cell/kotama-no-bouken/pull/132)|第2階層を通常プレイでも3D固定表示に変更|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#166](https://github.com/koda24-cell/kotama-no-bouken/pull/166)|B2洞窟壁面に多面体の氷結岩塊を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#170](https://github.com/koda24-cell/kotama-no-bouken/pull/170)|B2天井と壁の境界に氷結岩庇を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#175](https://github.com/koda24-cell/kotama-no-bouken/pull/175)|B2洞窟の壁面に埋め込み型の氷脈を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#176](https://github.com/koda24-cell/kotama-no-bouken/pull/176)|[B2] 水辺の発光菌群を追加して氷洞窟の植生を強化|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#184](https://github.com/koda24-cell/kotama-no-bouken/pull/184)|B2: keep atrium fish motion bounded during long exploration|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#185](https://github.com/koda24-cell/kotama-no-bouken/pull/185)|B2: soften artificial atrium opening with irregular rock rim|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#186](https://github.com/koda24-cell/kotama-no-bouken/pull/186)|B2: add stratified rock shelves to tall cavern walls|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#187](https://github.com/koda24-cell/kotama-no-bouken/pull/187)|B2: natural rock arches on upper atrium walls|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#401](https://github.com/koda24-cell/kotama-no-bouken/pull/401)|fix(b2): 崩れた石造アーチV1 Blender 5対応・3方向レンダリング再検証|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#408](https://github.com/koda24-cell/kotama-no-bouken/pull/408)|fix(b2): 水車・洞窟Pass 8のBlender実レンダリング復旧|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#409](https://github.com/koda24-cell/kotama-no-bouken/pull/409)|F2 花3種（霜鈴草・氷水芭蕉・氷晶花）Claudeチーム試作 [未承認]|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#451](https://github.com/koda24-cell/kotama-no-bouken/pull/451)|feat(b2): 湿潤シダV01と安全なランダム配置の独立アセット制作|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#485](https://github.com/koda24-cell/kotama-no-bouken/pull/485)|B2: frozen waterwheel core and individual bucket geometry quality plan|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#498](https://github.com/koda24-cell/kotama-no-bouken/pull/498)|B2 waterwheel V07: resume approved-provenance Blender checkpoint and refine CC0 PBR|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#499](https://github.com/koda24-cell/kotama-no-bouken/pull/499)|docs(b2): ブレワイ・原神・Unity研究を第2層水描画の段階導入計画へ整理|Draft|G 文書・検証記録・実験の保全|未精査|
|[#503](https://github.com/koda24-cell/kotama-no-bouken/pull/503)|B2: individual weathered waterwheel rim segment (Blender first pass)|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#524](https://github.com/koda24-cell/kotama-no-bouken/pull/524)|B2: single aged oak waterwheel spoke V01 Blender review|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#531](https://github.com/koda24-cell/kotama-no-bouken/pull/531)|B2: one wooden waterwheel hub with real spoke mortises (V01)|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#561](https://github.com/koda24-cell/kotama-no-bouken/pull/561)|B2: independent weathered iron axle ferrule V01 4-view Blender|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#568](https://github.com/koda24-cell/kotama-no-bouken/pull/568)|B2: one aged timber lower axle bearing with real concave U-seat V01|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#580](https://github.com/koda24-cell/kotama-no-bouken/pull/580)|B2: one wooden upper axle bearing cap V01 with concave shaft seat|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#596](https://github.com/koda24-cell/kotama-no-bouken/pull/596)|B2: one antique forged square-head bearing bolt V01 Blender + PBR|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#623](https://github.com/koda24-cell/kotama-no-bouken/pull/623)|B2: one old forged hex nut V01 with actual bore and rust PBR|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#625](https://github.com/koda24-cell/kotama-no-bouken/pull/625)|B2: one aged forged bearing washer V01 Blender 5.3 4-view|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#628](https://github.com/koda24-cell/kotama-no-bouken/pull/628)|B2: single hand-hewn oak waterwheel shaft V01 — Blender 5.3|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#629](https://github.com/koda24-cell/kotama-no-bouken/pull/629)|B2 waterwheel: temporary five-asset shaft/hub/bearing fit and BVH review|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#630](https://github.com/koda24-cell/kotama-no-bouken/pull/630)|B2 waterwheel: design one forged bearing retention strap V01|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#646](https://github.com/koda24-cell/kotama-no-bouken/pull/646)|B2 waterwheel: one old oak support post V01 Blender 5.3 review|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#650](https://github.com/koda24-cell/kotama-no-bouken/pull/650)|B2 waterwheel: one weathered stone support footing V01 Blender QA|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#674](https://github.com/koda24-cell/kotama-no-bouken/pull/674)|B2 waterwheel: single weathered diagonal oak brace V01 review|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#675](https://github.com/koda24-cell/kotama-no-bouken/pull/675)|B2 waterwheel: handmade oak drawbore peg V01 review|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#680](https://github.com/koda24-cell/kotama-no-bouken/pull/680)|B2 waterwheel: real GLB non-destructive frame assembly fit check V01|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#683](https://github.com/koda24-cell/kotama-no-bouken/pull/683)|B2 waterwheel: single lower oak crossbeam V01 with Blender 5.3 QA|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#685](https://github.com/koda24-cell/kotama-no-bouken/pull/685)|B2 waterwheel: four original GLB frame assembly and six-view QA|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#972](https://github.com/koda24-cell/kotama-no-bouken/pull/972)|F2 frost V1: 第2階層の天井・水面・花・小物の強化（試験表示）|Draft / preview|D 試遊ラベル付き・現行配信照合|試遊版F2 frost。競合あり、#1027との重複確認。|
|[#1027](https://github.com/koda24-cell/kotama-no-bouken/pull/1027)|第2階層「凍てつく水源」4Fの氷晶アーチ新造と4〜6Fの浅瀬・岩肌の改善|Draft|C 優先個別レビュー・再検証|第2層氷晶アーチ。mergeable=true、正式採用承認待ち。|

### 第3層・遺跡都市3D（27件、Draft 27）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#162](https://github.com/koda24-cell/kotama-no-bouken/pull/162)|第3階層：霧の森風の3D表示を遺跡都市の石畳・廃柱へ転換|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#169](https://github.com/koda24-cell/kotama-no-bouken/pull/169)|docs: 第3階層遺跡都市の造形監査と次期改善計画|Draft|G 文書・検証記録・実験の保全|未精査|
|[#190](https://github.com/koda24-cell/kotama-no-bouken/pull/190)|第3階層：遺跡都市3D素材12種・神殿と塔の配置|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#256](https://github.com/koda24-cell/kotama-no-bouken/pull/256)|[Floor 3] Ruined building prototype and production plan|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#270](https://github.com/koda24-cell/kotama-no-bouken/pull/270)|WIP: Floor 3 industrial lattice crane 3D asset|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#316](https://github.com/koda24-cell/kotama-no-bouken/pull/316)|[Floor3] Modular heavy crane hook and Blender render pipeline|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#337](https://github.com/koda24-cell/kotama-no-bouken/pull/337)|feat(floor3): crane companion assets — reel, counterweight and fallen truss|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#344](https://github.com/koda24-cell/kotama-no-bouken/pull/344)|feat(floor3): Blender-native procedural rust, wear and damage V3 comparison|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#376](https://github.com/koda24-cell/kotama-no-bouken/pull/376)|3F: modular ruined stair, ramp and landing connectors|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#417](https://github.com/koda24-cell/kotama-no-bouken/pull/417)|B3: 空の白飛び・床の白線・平たい壁を改善（Claude）[Draft]|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#440](https://github.com/koda24-cell/kotama-no-bouken/pull/440)|3F: 崩壊スロープ V7 — 支持梁・実亀裂・欠けを改良（制作中）|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#449](https://github.com/koda24-cell/kotama-no-bouken/pull/449)|3F: 参考画像の苔むした折り返し階段を大型GLBとして再構築（制作中）|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#469](https://github.com/koda24-cell/kotama-no-bouken/pull/469)|F3: 参考画像を基にした苔むした二段折り返し階段 3D V1|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#482](https://github.com/koda24-cell/kotama-no-bouken/pull/482)|3F 廃ビル跡地 V2 — 既存PR #256を保持して外壁破断・窓枠・鉄筋を強化|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#486](https://github.com/koda24-cell/kotama-no-bouken/pull/486)|3F 廃墟壁・1階モジュールV1 — 高さ4.6m、1パーツずつ制作|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#497](https://github.com/koda24-cell/kotama-no-bouken/pull/497)|feat(floor3): ruined city building additive three-pass Blender render study|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#504](https://github.com/koda24-cell/kotama-no-bouken/pull/504)|feat(floor3): wall 01 isolated concrete surface three-iteration render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#536](https://github.com/koda24-cell/kotama-no-bouken/pull/536)|feat(floor3): standalone exposed rebar 01 Blender three-iteration review|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#540](https://github.com/koda24-cell/kotama-no-bouken/pull/540)|feat(floor3): isolated steel window mullion 01 V1-V3 Blender renders|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#551](https://github.com/koda24-cell/kotama-no-bouken/pull/551)|feat(floor3): isolated window horizontal bar 01 V1-V3 and texture QA|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#559](https://github.com/koda24-cell/kotama-no-bouken/pull/559)|feat(floor3): isolated steel window corner joiner 01 V1–V3 render study|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#565](https://github.com/koda24-cell/kotama-no-bouken/pull/565)|feat(floor3): standalone broken window glass 01 Blender three-pass render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#637](https://github.com/koda24-cell/kotama-no-bouken/pull/637)|feat(floor3): independent ruined steel glazing retainer clip01|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#640](https://github.com/koda24-cell/kotama-no-bouken/pull/640)|feat(floor3): independent weathered glazing putty strip 01|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#642](https://github.com/koda24-cell/kotama-no-bouken/pull/642)|feat(floor3): isolated weathered concrete rubble fragment 01|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#690](https://github.com/koda24-cell/kotama-no-bouken/pull/690)|feat(floor3): fractured reinforced-concrete beam V01 (Blender 5.3 preview)|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#877](https://github.com/koda24-cell/kotama-no-bouken/pull/877)|第3層V4の制作データ引き継ぎと回帰確認|Draft|C 優先個別レビュー・再検証|未精査|

### 第6層・花園3D（18件、Draft 18）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#302](https://github.com/koda24-cell/kotama-no-bouken/pull/302)|[Floor 6] Broken gravestone Blender GLB + 3-view render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#306](https://github.com/koda24-cell/kotama-no-bouken/pull/306)|F6 white flower ground tile — 5000 polygon Blender prototype|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#329](https://github.com/koda24-cell/kotama-no-bouken/pull/329)|WIP: Floor 6 quality-first garden grass V4 Blender renders|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#346](https://github.com/koda24-cell/kotama-no-bouken/pull/346)|WIP: Floor 6 wind-animated modular meadow floor|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#437](https://github.com/koda24-cell/kotama-no-bouken/pull/437)|F6 花園：砂利 gravel_sparse V1（29個・4方向レンダー検証中）|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#452](https://github.com/koda24-cell/kotama-no-bouken/pull/452)|F6 花園：成木 tree_mature V1 3D制作・4方向Blenderレンダリング|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#501](https://github.com/koda24-cell/kotama-no-bouken/pull/501)|F6: CC0葉素材の自動取得・Blender適用・V19/V20の4方向比較|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#532](https://github.com/koda24-cell/kotama-no-bouken/pull/532)|feat(f6): 草原V7を保全したV8光・風・3×3タイル比較|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#533](https://github.com/koda24-cell/kotama-no-bouken/pull/533)|feat(f6): 草原V7を保持して曲面の草660枚を追加するV9 Blender試作|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#548](https://github.com/koda24-cell/kotama-no-bouken/pull/548)|試験: 第6層葉群の半球法線転写・頂点カラーAOを実Blendで比較|Draft|G 文書・検証記録・実験の保全|未精査|
|[#571](https://github.com/koda24-cell/kotama-no-bouken/pull/571)|試験: 第6層の葉裏面の陰影・弱い透過光A/B/C比較|Draft|G 文書・検証記録・実験の保全|未精査|
|[#585](https://github.com/koda24-cell/kotama-no-bouken/pull/585)|試験: 葉裏面B案のThree.js再現とGLB材質差分検証|Draft|G 文書・検証記録・実験の保全|未精査|
|[#593](https://github.com/koda24-cell/kotama-no-bouken/pull/593)|試験: 葉群6塊の法線と内側AOを実Blender比較|Draft|G 文書・検証記録・実験の保全|未精査|
|[#599](https://github.com/koda24-cell/kotama-no-bouken/pull/599)|試験: 第6層成木V29 葉束透過PNG＋CC0樹皮で葉群を再構成|Draft|G 文書・検証記録・実験の保全|未精査|
|[#631](https://github.com/koda24-cell/kotama-no-bouken/pull/631)|試作: 6種類の葉束透過PNG・樹皮画像をV25樹冠へ適用するBlenderスクリプト|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#651](https://github.com/koda24-cell/kotama-no-bouken/pull/651)|F6成木V08: 葉束の密度に強弱をつけた実GLB・3方向レンダリング記録|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#656](https://github.com/koda24-cell/kotama-no-bouken/pull/656)|F6成木V09: 重複した枝分かれ141ノードを整理した実GLBレビュー|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#956](https://github.com/koda24-cell/kotama-no-bouken/pull/956)|F6 花園: 砂利 gravel_sparse（新方式・NOT_APPROVED）|Draft|H 3D品質・素材承認待ち候補|未精査|

### 3Dキャラクター造形（29件、Draft 29）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#309](https://github.com/koda24-cell/kotama-no-bouken/pull/309)|Draft: Assassin head Blender 15k-point prototype and 3-view renders|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#310](https://github.com/koda24-cell/kotama-no-bouken/pull/310)|Draft: Rebuild assassin head from original character reference using new quad geometry|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#313](https://github.com/koda24-cell/kotama-no-bouken/pull/313)|Draft: Assassin bare head only, 2/3 vertex budget, Eevee solid|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#314](https://github.com/koda24-cell/kotama-no-bouken/pull/314)|Draft: Low-poly full-body from latest Pinterest front/side reference|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#513](https://github.com/koda24-cell/kotama-no-bouken/pull/513)|Draft: Assassin head six-view topology and silhouette review|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#526](https://github.com/koda24-cell/kotama-no-bouken/pull/526)|Draft: Assassin V18 Candidate A posterior quad patch and Blender 6-view QA|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#529](https://github.com/koda24-cell/kotama-no-bouken/pull/529)|Draft: V18 D anatomical occiput profile and neck opening|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#541](https://github.com/koda24-cell/kotama-no-bouken/pull/541)|Draft: V18 native Shibu Face+Body bilateral ear seam inspection|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#552](https://github.com/koda24-cell/kotama-no-bouken/pull/552)|Draft: real Shibu Face+Body ear local-normal A/B Blender validation|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#570](https://github.com/koda24-cell/kotama-no-bouken/pull/570)|Draft: from-scratch Assassin posterior cranial shell V1 with 7-view Blender QA|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#583](https://github.com/koda24-cell/kotama-no-bouken/pull/583)|Draft: original Assassin full-head V2 blockout with new face and neck for proportional review|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#588](https://github.com/koda24-cell/kotama-no-bouken/pull/588)|Draft: original Assassin full-head V3 improved cranial cross sections|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#595](https://github.com/koda24-cell/kotama-no-bouken/pull/595)|Draft: V4 original Assassin head PCHIP cross-sections and seven-view Blender QA|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#597](https://github.com/koda24-cell/kotama-no-bouken/pull/597)|Draft: V5 continuous original head/neck with full 7-view render QA|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#600](https://github.com/koda24-cell/kotama-no-bouken/pull/600)|Draft: Assassin original head V6 balanced jaw, occiput, compact neck|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#604](https://github.com/koda24-cell/kotama-no-bouken/pull/604)|Draft: original Assassin V7 jaw width and ear root refinement|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#614](https://github.com/koda24-cell/kotama-no-bouken/pull/614)|Draft: Assassin original head V8 orbital, cheek and nose sculpt with 7-view QA|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#615](https://github.com/koda24-cell/kotama-no-bouken/pull/615)|Draft: V9 original Assassin face — recover nasal shading after V8 failure|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#616](https://github.com/koda24-cell/kotama-no-bouken/pull/616)|Draft: V10 original Assassin facial planes and blended nasal bridge|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#617](https://github.com/koda24-cell/kotama-no-bouken/pull/617)|Draft: V11 original sculpted auricles replacing primitive egg ears|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#619](https://github.com/koda24-cell/kotama-no-bouken/pull/619)|Draft: V12 original orbital edge loop topology and matched 7-view renders|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#622](https://github.com/koda24-cell/kotama-no-bouken/pull/622)|Draft: V13 softer eye socket loops and asymmetric original auricles with Blender 5.3 scans|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#624](https://github.com/koda24-cell/kotama-no-bouken/pull/624)|Draft: V14 original nasal bridge-to-tip 440-quad face patch|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#626](https://github.com/koda24-cell/kotama-no-bouken/pull/626)|Draft: V15 original head-integrated C1 nose, avoiding V14 floating patch shadow|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#634](https://github.com/koda24-cell/kotama-no-bouken/pull/634)|Draft: V16 original Assassin head nasal contour with 10-view Blender 5.3 diagnostic renders|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#639](https://github.com/koda24-cell/kotama-no-bouken/pull/639)|Draft: V17 Assassin original nose A/B/C, 30-view Blender 5.3 QA renders|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#688](https://github.com/koda24-cell/kotama-no-bouken/pull/688)|Research: incorporate Pinterest/3D face references for fully original Assassin head|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#689](https://github.com/koda24-cell/kotama-no-bouken/pull/689)|Draft V18: original Assassin craniofacial anatomy blockout + Blender 5.3 10-view QA|Draft|E 素材シリーズ比較・旧版候補|未精査|
|[#691](https://github.com/koda24-cell/kotama-no-bouken/pull/691)|Draft: V19 Assassin original head proportions correction, Blender 5.3 ten-view review|Draft|E 素材シリーズ比較・旧版候補|未精査|

### セキュリティ・検証・AI開発基盤（56件、Draft 48）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#326](https://github.com/koda24-cell/kotama-no-bouken/pull/326)|[3D] Require shared CC0/Pinterest reference guide from AGENTS.md|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#327](https://github.com/koda24-cell/kotama-no-bouken/pull/327)|[3D] Verify CC0 download connectivity via GitHub Actions|Draft|I その他Draft・必要性/実装確認|未精査|
|[#393](https://github.com/koda24-cell/kotama-no-bouken/pull/393)|test(3d): Blender 5.3 + 公式MCPをGitHub Actionsで接続準備・検証|Draft|G 文書・検証記録・実験の保全|未精査|
|[#394](https://github.com/koda24-cell/kotama-no-bouken/pull/394)|Prototype: bounded Blender QA + non-destructive rock candidate renders|Draft|I その他Draft・必要性/実装確認|未精査|
|[#410](https://github.com/koda24-cell/kotama-no-bouken/pull/410)|docs: Claudeチームの花プロップ生成手法をカタログ登録|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#412](https://github.com/koda24-cell/kotama-no-bouken/pull/412)|3Dキャラクターモデル比較研究・ライセンス台帳とメッシュ解析ツール|Draft|I その他Draft・必要性/実装確認|未精査|
|[#508](https://github.com/koda24-cell/kotama-no-bouken/pull/508)|Prototype: opt-in CC0 ore asset intake with SHA manifest|Draft|I その他Draft・必要性/実装確認|未精査|
|[#509](https://github.com/koda24-cell/kotama-no-bouken/pull/509)|Shared Blender render run indexing for all floor workflows|Draft|I その他Draft・必要性/実装確認|未精査|
|[#510](https://github.com/koda24-cell/kotama-no-bouken/pull/510)|Security: inventory all repo assets and perform read-only ClamAV scan|Draft|I その他Draft・必要性/実装確認|未精査|
|[#514](https://github.com/koda24-cell/kotama-no-bouken/pull/514)|Add free ClamAV safety scanning for external assets|Draft|I その他Draft・必要性/実装確認|未精査|
|[#518](https://github.com/koda24-cell/kotama-no-bouken/pull/518)|docs: GuardHei描画技術ブログ調査とVFX検証候補の整理|Draft|G 文書・検証記録・実験の保全|未精査|
|[#605](https://github.com/koda24-cell/kotama-no-bouken/pull/605)|feat: ChatGPT sidebar GitHub Actions status Chrome extension (prototype)|Draft|I その他Draft・必要性/実装確認|未精査|
|[#633](https://github.com/koda24-cell/kotama-no-bouken/pull/633)|docs(catalog): Claude B4小物ベイク・ハーネスを共有カタログに登録|Draft|G 文書・検証記録・実験の保全|未精査|
|[#644](https://github.com/koda24-cell/kotama-no-bouken/pull/644)|docs: Surface Blend採用方針と安全なBlender 5.3検証計画|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#648](https://github.com/koda24-cell/kotama-no-bouken/pull/648)|docs: 3dnchu技術記事20件の分析と全階層への優先適用方針|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#655](https://github.com/koda24-cell/kotama-no-bouken/pull/655)|共通Blender 5.3実レンダリング成功記録と既存制作ジョブ互換性監査|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#659](https://github.com/koda24-cell/kotama-no-bouken/pull/659)|test: Blender 5.3 star model smoke render (not for game)|Draft|G 文書・検証記録・実験の保全|未精査|
|[#681](https://github.com/koda24-cell/kotama-no-bouken/pull/681)|feat(3d): reusable PNG-only render preview links for ChatGPT|Draft|I その他Draft・必要性/実装確認|未精査|
|[#702](https://github.com/koda24-cell/kotama-no-bouken/pull/702)|docs(catalog): local headless review + B4 procedural VFX|Draft|G 文書・検証記録・実験の保全|未精査|
|[#717](https://github.com/koda24-cell/kotama-no-bouken/pull/717)|Notion画像をGitHub Actionsで取得・検証する基盤（試験）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#723](https://github.com/koda24-cell/kotama-no-bouken/pull/723)|fix(3d): recover B5 V4 QA from saved artifact without rerender|Draft|I その他Draft・必要性/実装確認|未精査|
|[#724](https://github.com/koda24-cell/kotama-no-bouken/pull/724)|feat(3d): reusable artifact-only QA recovery without Blender rerender|Draft|I その他Draft・必要性/実装確認|未精査|
|[#770](https://github.com/koda24-cell/kotama-no-bouken/pull/770)|Add shared gallery manifest export helper|Draft|I その他Draft・必要性/実装確認|未精査|
|[#780](https://github.com/koda24-cell/kotama-no-bouken/pull/780)|Validate offline CLIP and Blender production integration|Draft|I その他Draft・必要性/実装確認|未精査|
|[#781](https://github.com/koda24-cell/kotama-no-bouken/pull/781)|Offline CLIP validation on current development|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#783](https://github.com/koda24-cell/kotama-no-bouken/pull/783)|Five-view visual QA and repair fixture|Draft|I その他Draft・必要性/実装確認|未精査|
|[#863](https://github.com/koda24-cell/kotama-no-bouken/pull/863)|非公開移行の事前検証と旧ゲームURL台帳を追加|Draft|I その他Draft・必要性/実装確認|未精査|
|[#867](https://github.com/koda24-cell/kotama-no-bouken/pull/867)|運用ルール: RawGitHack廃止・認証付き確認サイトへ統一|通常|A 後継・既存仕様照合（整理候補）|未精査|
|[#880](https://github.com/koda24-cell/kotama-no-bouken/pull/880)|Gemini API authentication smoke|Draft|I その他Draft・必要性/実装確認|未精査|
|[#898](https://github.com/koda24-cell/kotama-no-bouken/pull/898)|Prepare private Gemini code import mirror|Draft|I その他Draft・必要性/実装確認|未精査|
|[#906](https://github.com/koda24-cell/kotama-no-bouken/pull/906)|docs: 共通ツール台帳の軽量化・検索・現行Blender手順|Draft|G 文書・検証記録・実験の保全|未精査|
|[#907](https://github.com/koda24-cell/kotama-no-bouken/pull/907)|共通QA強化：参照切れ差分・UI画像比較・エラー分類|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#921](https://github.com/koda24-cell/kotama-no-bouken/pull/921)|段階的スキル・人間の起動判断・8種の専門サブエージェント（試験導入）|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#927](https://github.com/koda24-cell/kotama-no-bouken/pull/927)|段階的スキル・専門サブエージェントと証拠駆動ループの統合|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#929](https://github.com/koda24-cell/kotama-no-bouken/pull/929)|[gpt] 専門サブエージェント最終受入 — 8役・実機正負テスト・競合解消|Draft|A 後継・既存仕様照合（整理候補）|未精査|
|[#934](https://github.com/koda24-cell/kotama-no-bouken/pull/934)|feat(harness): Claude Code MCP 共通接続の試験導入|Draft|I その他Draft・必要性/実装確認|未精査|
|[#939](https://github.com/koda24-cell/kotama-no-bouken/pull/939)|[spec] 自律実行の権限管理をMUST化（Claude Code）|Draft|A 後継・既存仕様照合（整理候補）|#947が後継。差分照合後のみ整理。|
|[#945](https://github.com/koda24-cell/kotama-no-bouken/pull/945)|[spec] Claude権限・フック・MCP統合（#939後継）|Draft|A 後継・既存仕様照合（整理候補）|#947が後継。差分照合後のみ整理。|
|[#947](https://github.com/koda24-cell/kotama-no-bouken/pull/947)|[spec] Claude権限・フック統合 — 構文修正・最新自律ループ統合後の再検査|Draft|C 優先個別レビュー・再検証|#939/#945後継、競合あり。実Claude検証待ち。|
|[#951](https://github.com/koda24-cell/kotama-no-bouken/pull/951)|[spec] 独立テスト生成・T/I/E差し戻しとオフライン隔離ラボ|Draft|I その他Draft・必要性/実装確認|未精査|
|[#953](https://github.com/koda24-cell/kotama-no-bouken/pull/953)|[spec] AI共同開発環境の実行検査をActionsで検証|Draft|I その他Draft・必要性/実装確認|未精査|
|[#960](https://github.com/koda24-cell/kotama-no-bouken/pull/960)|spec: コタマ向け画像投影・Grease Pencil実証|Draft|I その他Draft・必要性/実装確認|未精査|
|[#964](https://github.com/koda24-cell/kotama-no-bouken/pull/964)|Spec: reusable procedural environment and VFX recipes (7 techniques)|Draft|I その他Draft・必要性/実装確認|未精査|
|[#985](https://github.com/koda24-cell/kotama-no-bouken/pull/985)|feat: 現行UIの構造取得とFigma・PSD・Unity設計連携基盤|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#996](https://github.com/koda24-cell/kotama-no-bouken/pull/996)|[Draft] SAM 3D Objects CPU実験: Q4/Q8・Blender後処理|Draft|I その他Draft・必要性/実装確認|未精査|
|[#999](https://github.com/koda24-cell/kotama-no-bouken/pull/999)|[spec] 共通サンドボックス Phase 1–2（隔離QA・実地検証）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1004](https://github.com/koda24-cell/kotama-no-bouken/pull/1004)|[spec] Phase 3 AI別独立Git作業コピー（pilot）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1005](https://github.com/koda24-cell/kotama-no-bouken/pull/1005)|[spec] Phase 4 Blender 5.3隔離レンダリング実証|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1007](https://github.com/koda24-cell/kotama-no-bouken/pull/1007)|[spec] Phase 4 2D・音声隔離入出力の基礎実証|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1009](https://github.com/koda24-cell/kotama-no-bouken/pull/1009)|[spec] 共通AIアクセス制御基盤（判定器pilot・検査未完）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1017](https://github.com/koda24-cell/kotama-no-bouken/pull/1017)|[spec] PERIHELION技術の横断導入計画（造形・描画・PV・QA）|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1018](https://github.com/koda24-cell/kotama-no-bouken/pull/1018)|[PERIHELION] 28 Blender 5.3 アーカイブの検証付き再利用|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1019](https://github.com/koda24-cell/kotama-no-bouken/pull/1019)|[PERIHELION] 27 固定FPS動画の時刻・枚数・デコード検査|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1020](https://github.com/koda24-cell/kotama-no-bouken/pull/1020)|[PERIHELION] 24・25 Playwright描画間隔・メモリ・エラー計測|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1021](https://github.com/koda24-cell/kotama-no-bouken/pull/1021)|[PERIHELION] 16–18 実ゲームの固定フレーム収録とCPU動画化|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1022](https://github.com/koda24-cell/kotama-no-bouken/pull/1022)|[PERIHELION] 29 保存済み成果物のSHA256再照合・全29項目の台帳|Draft|I その他Draft・必要性/実装確認|未精査|

### 3D共通素材・制作技法・検証（15件、Draft 14）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#328](https://github.com/koda24-cell/kotama-no-bouken/pull/328)|キャラ制作の共通参照・CC0素体・アニメーション枠を追加|通常|F 通常PR・差分/CI/承認レビュー|未精査|
|[#330](https://github.com/koda24-cell/kotama-no-bouken/pull/330)|Add CC0 Kenney rock and cliff GLB reference library|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#333](https://github.com/koda24-cell/kotama-no-bouken/pull/333)|[3D] Stage CC0 rock model reference and Blender rock-tool workflow|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#335](https://github.com/koda24-cell/kotama-no-bouken/pull/335)|Import CC0 VRoid Shibu girl base for silhouette study|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#343](https://github.com/koda24-cell/kotama-no-bouken/pull/343)|docs(3d): stylized game production research and Blender tool library|Draft|G 文書・検証記録・実験の保全|未精査|
|[#500](https://github.com/koda24-cell/kotama-no-bouken/pull/500)|feat(3d): 第2層の水V2・第6層V7実GLBの風アニメ・WebGL自動QA|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#505](https://github.com/koda24-cell/kotama-no-bouken/pull/505)|[B4] Prototype viscous lava shader with cooling crust and glowing cracks|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#507](https://github.com/koda24-cell/kotama-no-bouken/pull/507)|Prototype: procedural ore deposits with Blender 4-view QA|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#517](https://github.com/koda24-cell/kotama-no-bouken/pull/517)|feat(f2): ClamAV検査付き水底PBR・Blender水面3方向レンダリング試験|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#519](https://github.com/koda24-cell/kotama-no-bouken/pull/519)|V10 結晶PBR比較レンダリング（未承認）|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#719](https://github.com/koda24-cell/kotama-no-bouken/pull/719)|test(3d): Blender 5.3 volumetric fog/miasma 128-sample tiled QA|Draft|G 文書・検証記録・実験の保全|未精査|
|[#897](https://github.com/koda24-cell/kotama-no-bouken/pull/897)|3D shape lab: native sculpt, gothic geometry, PBR and baking verification|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#899](https://github.com/koda24-cell/kotama-no-bouken/pull/899)|High-poly Gothic carved backrest sculpture study|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#901](https://github.com/koda24-cell/kotama-no-bouken/pull/901)|Design-to-shape: controlled image relief and independent curved sculpt parts|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#966](https://github.com/koda24-cell/kotama-no-bouken/pull/966)|Review: procedural ore trio V1 (F4/F2/F5)|Draft|H 3D品質・素材承認待ち候補|未精査|

### 第1層・樹海3D（4件、Draft 4）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#382](https://github.com/koda24-cell/kotama-no-bouken/pull/382)|第1層後半：古樹に呑まれた遺跡門 V1 形状確認|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#669](https://github.com/koda24-cell/kotama-no-bouken/pull/669)|F1: Blender 5.3 moss stone lantern four-view render|Draft|H 3D品質・素材承認待ち候補|未精査|
|[#958](https://github.com/koda24-cell/kotama-no-bouken/pull/958)|第1層 V8: 青空・木漏れ日・自然とのつながり（試験表示）|Draft / preview|D 試遊ラベル付き・現行配信照合|試遊版V8。競合あり、現行第1層との差分確認。|
|[#1026](https://github.com/koda24-cell/kotama-no-bouken/pull/1026)|第1階層の壁際を自然にする立体シダ・垂れ葉・石片・先細りの根|Draft|C 優先個別レビュー・再検証|第1層壁際追加。競合あり、現行版との差分確認。|

### ストーリー・イベント（4件、Draft 4）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#438](https://github.com/koda24-cell/kotama-no-bouken/pull/438)|story: 第1層1F〜3Fの全イベント再構成・地点通過シーン・地図試験・共同ボス戦|Draft|I その他Draft・必要性/実装確認|未精査|
|[#442](https://github.com/koda24-cell/kotama-no-bouken/pull/442)|story: 第2層4F〜6Fの『欲望と死』ストーリー・サブクエスト全面再構成|Draft|I その他Draft・必要性/実装確認|未精査|
|[#847](https://github.com/koda24-cell/kotama-no-bouken/pull/847)|第一層1F：新人三課題・通行証・冒険者の日常イベント|Draft|I その他Draft・必要性/実装確認|未精査|
|[#1033](https://github.com/koda24-cell/kotama-no-bouken/pull/1033)|会話刷新：20人格・編成別の自然な導入・初回操作改善|Draft|C 優先個別レビュー・再検証|会話刷新。mergeable=true、実ブラウザ/旧セーブ確認。|

### 音声・BGM素材検証（3件、Draft 3）

|PR|タイトル|状態|次の処理|個別確認メモ|
|---|---|---|---|---|
|[#873](https://github.com/koda24-cell/kotama-no-bouken/pull/873)|Test only: public CC0 audio source acquisition and safety|Draft|I その他Draft・必要性/実装確認|未精査|
|[#875](https://github.com/koda24-cell/kotama-no-bouken/pull/875)|Test: recover CC0 nylon guitar with authenticated rate-limit-aware retrieval|Draft|I その他Draft・必要性/実装確認|未精査|
|[#878](https://github.com/koda24-cell/kotama-no-bouken/pull/878)|Test: expand public CC0 cello, harp and flute and large WAV transport|Draft|I その他Draft・必要性/実装確認|未精査|


## 2026-12-14 第1回整理実績（ユーザーによるマージ・クローズ判断委任後）

- 開始443、クローズ確認53、マージ0、終了時open 390。
- development開始/終了: f50e49011712f5ad8a355c0f1b2d976e8d4715ee / f50e49011712f5ad8a355c0f1b2d976e8d4715ee。main・配信・素材・既存ブランチを変更/削除していない。
- 後継/旧仕様整理8件: #939 #945 #921 #927 #976 #867 #1012 #1013。後継 #947 #929 #1014 を保持。固定縮小案を採用しない。
- B4溶岩岩壁旧試作27件: #271 #274 #280 #301 #307 #308 #311 #315 #318 #319 #320 #321 #322 #334 #336 #338 #341 #342 #345 #348 #349 #351 #352 #372 #375 #377 #378。#379 #381 を保持。岩のみのV24–28系列は別案として維持。
- アサシン独立頭部旧試作18件: #570 #583 #588 #595 #597 #600 #604 #614 #615 #616 #617 #619 #622 #624 #626 #634 #639 #689。#691 V19（NOT_APPROVED）を保持。
- 個々のPRに整理理由・固定headをコメント。旧版をマージ済みとみなさない。固有成果がすべて後継へ含まれること、Artifactsの完全性、ブランチ内の実バイナリの全件照合は未確認。必要時は旧PR/ブランチから再開。
- #1032 CI6/6成功は旧base 626b3a0 に対する結果。最新baseとの差分にCI/検査基盤の更新あり、最新baseの専用実ブラウザ検査は未確認。マージ保留。
- #277 は作業headにGLB/PNG実ファイルあり、現行developmentの同パスは404。#279 は変更1件（workflowのみ）、5種バイナリ未確認。#381 はPR差分上GLB/5PNG/manifest/文書あり、実ファイル照合未完了。いずれも正式保存確認・最新base検査を保留。
- 未処理は残390件。全件の精査完了ではない。


## 第2回整理実績

- 対象390件を [固定head分類台帳](open-pr-triage-20261214-round2.json) に保存。147件保管クローズ＋現行照合4件（#33 #55 #780 #820）。今回151件、累計204件。残239件。全クローズ対象の状態を確認。
- [現行の239件の作業キュー](open-pr-active-queue-20261214.md) に分野・固定head・優先工程を保存。未統合成果は元ブランチに保管、実装完了とは扱わない。マージ0、削除0、development f50e49011712f5ad8a355c0f1b2d976e8d4715ee のまま。main・配信不変。


## 第3回整理実績（2026-12-14）

- 開始239件 → 終了225件。旧PRのクローズ13件、旧PRのマージ1件（#644）、新規統合PR #1036作成・マージ。累計218件削減。main ef0e84a158f0db5ae37ff8020f7029238fd8d5a9 のまま、development 4adf7c702dd3988f8a4f6351fdbd65901a832c69。
- #644: Surface Blend検証計画のみ、差分は新規Markdown1件。実導入未検証。merge f5c6fa8fa9a6e0ca98d3d2fd257c1001ac75c5b1、ファイルblob確認。
- #1036: #410/#464/#1006の歴史的資料と#655のBlender実証記録を現行カタログに統合。spec-gate success、merge 4adf7c702dd3988f8a4f6351fdbd65901a832c69、両ファイルのblob一致を読み戻し確認。#410/#464/#655/#1006をクローズ。
- 現行機能照合: #24/#146 スキル確認と一括習得、#837 サラマンダー名称、#132 1〜5層3D標準と再試行。旧PRを保管クローズ。動作再検証ではない。
- 素材の整理: #485→#498、#680→#685（4部品）、#254→#277、#379→#381、#276は未承認旧V2として保管。#381のGLB15,093,524 bytesと5PNG、manifestサイズは一致。SHA256再計算、実レンダー再確認、現行baseの検証は未実施。#277/#279/#381正式保存候補は維持。
- #648は説明と異なり5本のworkflow・6本の実行スクリプト等を含むため文書扱いでマージしない。#842は現行画像参照と実PNG存在確認済みだが旧回帰テストの固有差分が残るためテスト回収待ち。#962は現行黒余白実装を保持し、ノッチ/回転テストの固有差分を検討。#1032の実ブラウザ未検証は保留。
- 未処理PRの全CI・差分・動作検査は未完了。ブランチ削除・素材削除・ゲームコード/レイアウト変更・配信なし。
