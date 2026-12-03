# レビュー描画の自動化（未承認レビュー候補）

対象: 新規・改修の3D素材を **NOT_APPROVED のレビュー候補**として描画・保存・台帳登録する作業。正式採用・`assets/` 昇格・ゲーム統合は対象外で、従来どおり spec 先行と承認を経る。

## 制作者がやること（これだけ）
1. `development` から `review/<name>` ブランチを作る。spec.json・scope・lifecycle の確認は不要。
2. Blender スクリプトを `tools/` 以下に置く。出力は `os.environ['OUTPUT_DIR']` だけに書き、`manifest.json` に `"version": "V<n>"` と `"status": "NOT_APPROVED"` を入れる。版を変えるたびに番号を上げる。
3. ジョブ定義 `render-jobs/<name>.json` を置く:
   ```json
   {
     "script": "tools/floor6/gravel_sparse_v1.py",
     "output_dir": "render-output/floor6/gravel_sparse",
     "review_dir": "docs/3d/f6-gravel-sparse",
     "review": {"id": "f6-gravel-sparse", "floor": 6, "kind": "asset",
                "title": "第6層 花園 砂利 gravel_sparse", "design": "docs/3d/F6_NATURE_PROPS_PLAN.md"}
   }
   ```
4. 先に `development` 宛ての Draft PR を作ってから push する（PR番号が台帳に入る）。

push すると `Review render` ワークフローが自動で次を行う:
- ジョブ定義かスクリプトが変わったジョブだけを、共有 Blender 5.3 + ClamAV ゲートウェイで描画する。
- ClamAV 感染0、NOT_APPROVED、許可拡張子（png/jpg/glb/blend/json）、1ファイル20MB以下を確認する。
- `<review_dir>/<版>/` に保存して同じブランチへコミットする。既存の版は上書きしない。
- `docs/3d/scene-review-index.json` に登録する。source_sha は保存先の最終コミット。

制作者は `git pull` して画像を確認し、`kotama-3d-progress` へ掲載する（手作業のまま）。

## 注意
- ボットの push では PR の CI が再実行されない。次に自分が push した時点の CI を確認する。
- 描画に失敗したジョブは保存されず、run が失敗になる。Actions のログ（Step Summary の表）を見る。
- 手で登録する場合: `python3 -B tools/review/review_render.py register --job render-jobs/<name>.json --dir docs/3d/<dir>/<版> --version V<n> --pr <番号> --author Claude`（保存先をコミットしてから実行）。
- 複数スクリプト、外部素材のダウンロード、Node/Three.js 書き出しなど特殊な描画は、従来の個別 caller を使う（[3D制作ガイド](3d.md) の表を参照）。
- `main`・`development` への push では動かない。
