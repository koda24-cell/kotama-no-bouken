# Design-to-shape V1/V2 — 2026-12-02
目的: ポリゴン数ではなく設計意図の再現性を改善する。PR #899の既存ハイポリ試験やゲームモデルは変更しない。
## 実装と実測
- PR #901。design.json に3D中心線、7変数の断面制御点、幅・厚み・ねじれ・曲面・葉の切れ込み、部品IDと配置を記述。既存 kotama-build-v1/mm へ7部品の断面リングを変換。
- [run 46785906087](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46785906087) success、Artifact 15559571381、ZIP CRCと13ファイルのSHA256照合、実レンダー目視済。入力PNG mask/depthは独立した自作数式の既知解（AI推論ではない）。実メッシュからBVHレイ測定、192px輪郭IoU=1.0、平均深度誤差0.4375mm、P95 1.6765mm、最大7.1177mm、2輪郭（穴含む）、SVG出力896辺。7部品＋紋章8メッシュ、122308三角形、GLB 2091920 bytes。葉1点を幅-13%/ねじれ+12度変更、他6点不変。各指定断面幅の最大誤差0.0000473mm。
- 目視で紋章の側壁と輪郭にピクセル階段、葉の根元が独立した状態、側面レンダーに別試験片が映り込む問題を確認。IoUは美術品質の承認ではない。
- [run 46786617243](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46786617243) success、Artifact 15559851741。既存 design-engine/build_blueprint.py の実loft 1点で座標誤差約0.000030mm、7部品分の互換JSON出力。別試験片を撮影時に非表示化。既存エンジン全機能・7点全部の再構築は未検証。
- V2はBlender5.3、ClamAV感染0、既存モデル変更なし、NOT_APPROVED。保存Actionは .github/workflows/design-to-shape-preserve.yml。美術品質確認・進捗サイト登録・統合は別。
## 画像由来の推論・調査
- Depth Anything V2 Small（Apache-2.0、公式 https://github.com/DepthAnything/Depth-Anything-V2 ）。公式Transformers safetensors https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf revision 32d03942121d29edb49de4e2cc15831558af3f36、SHA256 3152477ce0d8d6978d76b995120de97cb5b928701fd0f817769f59e249a16b70。CPU、torch 2.7.1+cpu、transformers 4.53.3。モデル・依存物の検査、外部コード読み込み禁止、ネットワークなしの実推論、正解深度との差、既知maskから閉じた立体浮彫りへの実変換を独立Action [run 46787024734](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46787024734) で試験。実行結果は要確認。推論は相対深度であり、実測寸法・裏面を確定できない。任意背景のセグメンテーションは未検証。
- TripoSR https://github.com/VAST-AI-Research/TripoSR MIT（公式コード/重みの記載）、単画像から全体形状を生成する候補。CPU負荷と見えない面の不確実性を別途検証する。未導入。Depth Anythingだけで全周立体再構築済みとは言わない。
- 既存 design-engine の設計図、比較、自由形状、曲線機能を利用し、画像から部品・断面を完全自動推定すること、Work/GPT画像生成との自動受渡しは未実装。生成した設計JSONを人/AIが修正して再制作できる形を優先。追加課金なし。外部アドオン4種は前回PR #897で基本試験済だが、この試験では未使用。

## 2026-12-02 複数方向再構築・部品独立化の実証
- Depth Anything V2 Small: run [46787024734](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46787024734) 完了成功、CPUモデル読込推論1.06秒、独立背景mask IoU 0.9886847、正解との相対深度相関0.85859。既知maskで54464tris/GLB/Blend/3PNG、推定深度→メッシュ誤差1.0024mm。絶対深度の精度ではない。
- 複数方向 run [46791849208](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46791849208) 成功、Artifact 15561953039。正面/側面/上面/斜めの校正済み色分け画像から境界抽出、周期3次B-spline→Bezier SVG、連続符号付き距離場→marching tetrahedraで3部品独立再構築。元3D頂点は入力画像生成にのみ使用、再構築には画像とカメラ情報のみ。前段run 46791206300から独立改良。輪郭平滑化IoU 0.97448–0.98754、生成177112tris、未使用方向IoU 0.88047–0.94706。3部品のうち1部品編集、他2部品署名不変。ZIP CRCと35ファイルSHA一致、8レンダーを目視。前段runは56736tris（15924+19328+21484）で未使用方向IoU 0.89339–0.95311、密度増加は一致度改善を保証しない。最新は表面に筋が残る。一般画像の意味的セグメンテーション、隠れた凹部・裏側の正確な復元は未検証。ClamAV感染0。
- Work: 実画像3方向から数値設計を受け取る限定JSONアダプター tools/work-shape/build.py と push workflow を実装済み。[依頼PR #39](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/pull/39)。現時点でWorkの新規実行・work-plan.json・Blender出力なし。以前のWork成功例を今回の成功と混同しない。未実行原因は確定していない。
- 恒久保存: .github/workflows/multiview-shape-preserve.yml（SHA照合、既存GLB監査）。実行結果を要確認。進捗サイト掲載・development統合は未実施。

## 深度・輪郭統合 A/B
- 保存再試行 run 46796928794 success、前回49ファイルは docs/3d/design-to-shape-review/20261202-multiview-v1/MANIFEST.json に保持済み。
- tools/multiview-depth/fuse.py: 既存の3部品を正解画像作成時にのみ利用。7校正方向の輪郭と first-hit metric depth (m) から、輪郭のみ/深度制約付きの同条件2候補を生成。1方向は未使用評価専用。背景・不連続深度は除外し、輪郭/深度の誤差、三角形数、同照明実レンダーで比較。深度データ自体は計測済み正解であり、AI多視点深度推論の成功を意味しない。
- run [46797597833](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46797597833) 起動、実測結果待ち。ゲームモデルは変更しない。
- Work PR #39: 依頼後もイベント実行記録更新なし、work-plan.jsonなし。起動原因未確定。Workの成功を待たずBlender試験は独立実行。

- 深度統合 run 46797597833 success、artifact 15564950985。104出力、103ファイルSHA256/ZIP CRC確認済み、ClamAV感染0。未使用視点の深度MAE(mm): crown 9.322→2.853, wing_r 10.562→4.044, lower_l 12.135→1.775（共通画素のみ）、IoU 0.9445→0.8632, 0.9385→0.8697, 0.8764→0.9080。175124→153012tris。実レンダーで筋状段差の軽減、中央葉の先端や縁の痩せ、右葉の細かな筋を確認。深度統合は効果ありだが全形状の改善は未達。AI多視点深度推定への接続未実施。輪郭保持・不確実領域を弱める処理が次の課題。
- 進捗サイト PR https://github.com/koda24-cell/kotama-3d-progress/pull/36 に前回6PNGを既存intakeへ登録候補として保存。公開状態は未確認。

## 通常RGB参考画像による部品認識・深度統合実験
- SAM (facebook/sam-vit-base, Apache-2.0, https://huggingface.co/facebook/sam-vit-base) revision bdccba0edd5be41d39e2d1ab417fc9c536508544, weights SHA256 892c410e496344e527255ccdcb2cb7244a609acb5389c7c4fdba1288f861c579。既存Depth Anything V2 Small とCPU併用。公式Safetensors固定版・隔離・ClamAVを使用。実行結果未確認。
- tools/rgb-shape/infer.py / build.py と .github/workflows/rgb-shape.yml を実装。既存の陰影付き通常RGBレンダー2枚（3部品を離して配置、正投影カメラ既知）だけを入力。正解マスク・元GLB・正解深度は読まない。背景差分の連結成分からbox候補→SAM推論→材質色で対応付け→相対深度推論→Bezier輪郭→2視点visual hull→内側に最大35mmの保守的深度制約。輪郭のみとの同条件A/B、個別3メッシュ、3方向レンダー、Blend/GLBを出力する試験。絶対寸法・任意画像の意味的部品認識・隠れた形状・実際の外部写真での汎用性は未検証。Workの新規実行も未確認。
- 前回の深度融合成果物104点は run 46798380289 successで恒久保存済み。今回の結果は別版として保存する。外部画像収集はしていないためPinterest参照は未使用。

- RGB-only run 46809697422 success、artifact 15571405164。SAM全6マスク・CPU深度推論・3部品×2方式の実生成、6PNG/2GLB/2Blend、ClamAV感染0。ZIP CRC、報告書記載32ファイルSHA256照合済み。入力マスクとのIoU平均A約97.31%、B約97.18%、281300→268212tris。実画像で正面/斜め輪郭は近いが、未使用側面に長い押し出し形状が残り、深度併用の見た目改善は小さい。2視点の奥行き拘束不足。SAMの予測IoU出力は1超もあり実測精度とは扱わない。Bの2部品の斜め深度係数は0、全視点で深度が有効だったとは言わない。元立体との真の精度は未評価。保存workflow rgb-shape-preserve.yml 起動。次は側面/背面の通常画像を加える。Work・重なり認識未検証。
