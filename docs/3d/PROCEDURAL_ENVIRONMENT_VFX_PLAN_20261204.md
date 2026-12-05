# 自然造形・環境VFX 共通制作計画（2026-12-04）
状態: 設計・登録のみ。今回の新規サンプルの実装、実レンダー、Web実測、素材承認は未実施。正本 [spec.json](../specs/procedural-environment-vfx/spec.json)。
## 目的と既存基盤
ユーザー提示の7枚を技法参考とし、独自の再利用可能な制作レシピにする。スクリーンショットに写らないノードは不明。第三者画像の転載・アドオンの複製はしない。
- Blender 5.3.0 + ClamAV の既存共有ゲートウェイ、review-render の出力契約、GLB監査を再利用する。新しいDocker環境を作らない。
- [PR #897](https://github.com/koda24-cell/kotama-no-bouken/pull/897) は未マージ。記録上 GN、変位、normal bake、GLB再読込の実績あり。実装前に最新headと出力を再確認。
- [PR #351](https://github.com/koda24-cell/kotama-no-bouken/pull/351) の岩壁変位、[#507](https://github.com/koda24-cell/kotama-no-bouken/pull/507) の結晶、[#528](https://github.com/koda24-cell/kotama-no-bouken/pull/528) の非破壊腐食追加、[VFXカタログ](VFX_TOOL_CATALOG.md) の霧プリセットを再利用候補とする。各PRは未マージでありそのまま依存しない。
## 共通インターフェース案
1つの宣言的JSONレシピを入口とし、kind、seed、quality、size、params、任意の許可済みsourceを受ける。kindごとに数値範囲・単位・出力予算を検査。任意Pythonやshellの文字列を受け付けない。入力原本は読取専用。既存のレシピ入口を確認してから接続し、重複実装を避ける。
試作は公開可能な自作形状を使い、NOT_APPROVED、GLB（対応時）、Blend、3方向PNG、VFXの複数時刻PNG、manifestをOUTPUT_DIRへ。未対応表現はGLBで同等と主張しない。個々の実行は既存無料標準runner・既存スキャンを利用。再利用時は必要なkindだけ起動する。
## terrain
参考2/3枚目の基本シルエット。Noise + Gradient + Mappingで高さ場を作り、Voronoiや座標ワープで尖峰と尾根を形成。山の数、高さ、傾斜、尖り、seed、解像度を調整。真上・正面・側面・斜めPNG。滑らかな山と鋭い岩山の同一条件比較。微細凹凸をメッシュ全体へ過剰適用しない。
## rock_relief
参考2/3枚目の岩肌。大中小スケールを分離し、Voronoi distance-to-edge等と方向性ノイズで亀裂・侵食・地層を追加。原本を保持、複製に適用。微細部分はnormal/roughness等のベイク候補。高品質原本と軽量GLBのシルエット差、再読込、三角形数を比較。PR #897 のベイク試験を優先再利用。
## edge_blend
参考1枚目（Unreal DitherTemporalAA）。Three.jsのalphaHashは類似の確率的マスクでありTAAと同一ではない。現行Three.js版の対応を確認。まず地面上の硬いマスク、ディザ、滑らかなブレンドの比較、静止と移動中のちらつき、深度と重なりを確認。雪・苔・草・灰のマスクを色/法線などと整合させる。スマホでは単一地面材質内ブレンドや固定マスクも比較。
## magic
参考4枚目。UV sphereの上下選別と内外シェル、Set Position、Scene Time、Noise、Map Rangeで発光膜の動きを独自に作る。色/時間/強度/速度/形状を調整。ループには周期座標を用い、開始・終了と途中を撮影。GNやShaderの手続きアニメはGLBに自動保存されない。ゲーム用は独立したThree.js shaderまたは透過PNG flipbook等。既存VFXと重複させない。
## fog
参考5枚目。Noise Texture→ColorRamp→Volume Scatterを局所体積に適用し、密度の空間差、光、遮蔽を比較。ゲームは既存VFXカタログの多層ノイズ霧・スプライトを優先し、色/濃度/流速/粒子予算を共有。高負荷レイマーチは独立試験で必要性が判明した場合のみ。
## surface_growth
参考6枚目のFrosty Ice Toolsは見本。配布条件未確認のため購入・取得・コードコピーしない。標準GNのDistribute Points on Faces、法線/高さ/マスク、Instance on Points、Realize Instances等で独自の追加造形を作る。氷塊、霜、下向きつららを別グループ。既存モデルの元メッシュは変更せず、付着率、サイズ、重力方向、seedで調整。将来、結晶/苔/キノコへ転用。
## optical
参考7枚目。Glass BSDFとPrincipled Volumeの組み合わせを参考に、Blenderではガラス/体積吸収・散乱の比較。画像だけから全材質設定は確定しない。WebではMeshPhysicalMaterialのtransmission/thickness/attenuationColor/attenuationDistance/iorと対応glTF拡張を検証。厚みの異なる閉じた形状、背景の見え方、色、反射を比較。BlenderのVolume ScatterがそのままGLBへ移植できるとは主張しない。軽量版は不透明色や簡易透過を比較。
## runtime
ゲーム本体から隔離した比較ページ。PC・スマホ相当viewportでJSエラー、FPS、draw calls、三角形、視点移動、遮蔽、ループ、品質差を記録。実端末未確認なら明記。GLB監査は構造統計でありFPS実測ではない。既存採用素材を上書きしない。
## approval
試作はレビュー版として保存、SHA256・Blender版・seed・入力・実行ID・PNG・GLB検証結果を記録。美術確認と人の承認後のみ正式昇格。未検証コードを自動マージしない。
## 技術資料
- Blender標準: [Geometry Nodes](https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/), [Shader Nodes](https://docs.blender.org/manual/en/latest/render/shader_nodes/), [Baking](https://docs.blender.org/manual/en/latest/render/cycles/baking.html)
- Three.js: [Material](https://threejs.org/docs/#api/en/materials/Material), [MeshPhysicalMaterial](https://threejs.org/docs/#api/en/materials/MeshPhysicalMaterial), [ShaderMaterial](https://threejs.org/docs/#api/en/materials/ShaderMaterial)
- 参考画像はユーザー提示、第三者素材の再配布権未確認。独自実装のみ。追加課金なし。
