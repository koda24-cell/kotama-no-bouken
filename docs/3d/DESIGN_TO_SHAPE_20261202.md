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
