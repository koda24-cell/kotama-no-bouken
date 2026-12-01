# 第5層玉座 Workあり/なし比較 — 2026-12-01

対象は実ゲームがロードする floor5_abyss_throne_refined_v2.glb（development固定コミット ffe8b950197f81c478b9d2faeb7a582f5d936e7c）。原本SHA256 e2e6d47ad250055fca87e4460b50396211dc9ba7bcdb0e6dec225bc9ddae5f35。モジュール全体604メッシュのうち玉座名を持つ27メッシュのみ分離したレビュー。ゲーム側のGLB・コード不変。
 
- [PR #896](https://github.com/koda24-cell/kotama-no-bouken/pull/896)
- [成功run 46627344670](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46627344670)
- [比較PNGと台帳の一時Artifact 15477605773](https://github.com/koda24-cell/kotama-no-bouken/actions/runs/46627344670/artifacts/15477605773)
- Blender 5.3.0、ClamAV入力/出力感染0、構造監査成功。ZIP CRCと6PNGのSHA256照合・実画像目視成功。
- 原本27メッシュ356三角形、Aは固定の背もたれ装飾8メッシュを追加して35メッシュ1220三角形。原本頂点、面、変換のsignature一致。全6方向PNGは同一カメラ・照明・640px。
- 原本には離れた4つのランセット部品、単調な背もたれが見える。これは分離レビューでの観察であり、ゲーム全体での表示不具合は未確認。Aの追加は控えめで、美術品質向上は未承認。
- Bは別のPRイベントで原本の3視点だけを評価させる。[イベント用PR #35](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/pull/35)。タスク起動 in_progress を確認。Bの改善案・制作・比較は未完了。Work直接MCP実行、実AI評価結果未確認。Codexは今回対象外。
- 既存の公開PRイベント実証タスクは今回のPR #35限定・実画像取得必須・読取専用に変更済み。
- 新規GLB/Blendの公開は行わない。未承認候補はゲームに統合しない。実PNGは現在Artifactsとチャットの比較表で確認可能、恒久Git保存・独立進捗サイト登録は未完了。後続のBと併せて、保存先の公開範囲に従い処理する。追加課金API未使用。
