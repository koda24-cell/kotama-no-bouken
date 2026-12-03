# 制作者による直接保存・公開レビュー

以下の直接保存・制作者自身による掲載規定が優先。旧自動収集記述は制作者の責任を免除しない。

## MUST — 作業開始前の必須確認・制作者の直接保存（2026-11-30 ユーザー指示）

全AI（GPT / Claude / Gemini / Codex）、全チャット・Work・Actions経由の作業に適用する。以下の MUST / MUST NOT は任意の推奨事項ではない。既存の安全・公開範囲・承認規定を維持する。

1. **MUST — 作業開始前に最新の `development` と対象リポジトリの `AGENTS.md` を冒頭から末尾まで全文確認する。** 必須の参照資料と対象ブランチ・PR・既存の実装・運用も確認する。取得結果の省略・切断がある場合は範囲を分けて残りを読み、全文確認が完了するまで変更・制作・転送を開始してはならない。前回の会話や要約だけで代用してはならない。
2. **MUST — 制作者自身が、原本を持つ制作セッション・実行環境から、制作コード・実データ・確認画像・台帳を許可されたGitHub保存先へ直接保存する。** 制作途中も検査済みの区切りごとにコミットし、保存先・ブランチ・コミットSHA・欠損有無を実際に確認する。未公開素材は非公開の許可済み保存先に限る。保存と正式採用は別であり、承認規定を維持する。
3. **MUST — 引き継ぎはGitHub上の保存済み実データと固定コミットを基準とする。** Claude制作物はClaudeが直接保存し、GPTは保存済みデータの確認・品質検証・必要なゲーム統合を担当する。GPTやGemini等が制作した場合も同じ制作者責任を適用する。各AIの実際のツール能力の範囲で行う。
4. **MUST NOT — 通常の制作フローで別AIや別チャットに原本の再転送を肩代わりさせたり、ユーザーにZIPのダウンロード・再添付を繰り返させたりしてはならない。** 原本の消失・権限不足などで直接保存できない場合に限り、原因と安全な復旧経路を確認し、必要最小限の例外対応を行う。保存済みファイルは保持し、原本未取得のファイルを捏造しない。
5. **MUST — 保存先や実行権限を制作前に確認し、保存未完了のまま完了報告しない。** 既存の仕組みを優先し、不要な転送・新規システム構築・重複処理を避ける。確認不能な工程は未確認と明記する。

以下の既存規定も引き続き適用する。特に「制作者による成果物の直接保存・開発確認サイトへの反映」を省略してはならない。
## 全3D制作の進捗サイト共有（2026-11-24）
全AI・全チャット・全作業ブランチの3Dモデル、壁・天井・小部品、設計図を [独立進捗リポジトリ](https://github.com/koda24-cell/kotama-3d-progress) に集約する。作業前に同Repoの AGENTS.md を確認。未マージ・未承認も公開許可と安全検査を満たす場合は状態を明示して掲載する。各正常レンダリング・設計出力・途中チェックポイントごとに安定ID、版、run ID、元commit、日時、公開許可を添えて登録し、失敗時は前回正常画像を保持する。自動登録未対応の場合は制作者が手動登録し、権限・安全確認不足の場合に限り未登録の引継ぎを行い、実行未確認を完了と報告しない。正式素材承認は別。ゲーム本体に旧ギャラリー・公開台帳を再設置しない。
## Automated review saving and index registration (2026-12-03)
For NOT_APPROVED Blender review renders defined by `render-jobs/<name>.json`, saving to `docs/3d/<review_dir>/<version>/` and the `scene-review-index.json` entry are automatic; see [review-render.md](review-render.md). Posting to kotama-3d-progress is still done by the producer.

## Game/Three.js visual review publication (GPT / Claude / Codex, all floors)
- When a 3D change is produced directly in Three.js or the game (including individual objects, walls, floor, ceiling, layout, VFX and shaders), capture actual browser screenshots and commit them under `docs/3d/<review-directory>/`. Do not substitute source textures, reference photos, mockups or synthetic screenshots.
- After verifying public-review permission, source/licence, safe image files and actual rendering, append a review entry to `docs/3d/scene-review-index.json` in the same development PR (or a small follow-up). The catalog is a manifest; follow the later direct-publication rule and verify the actual site. Do not add screenshots that have not been checked. If unavailable, record missing images in the handoff and continue production.
- Copy the existing entry format. Use stable `id` per object or scene, unique `version`, floor 1–6, author, UTC `updated_at`, full immutable `source_sha` of the commit containing the actual images and linked files, PR number, `public_review: true`, `approval: "NOT_APPROVED"`, `kind: "scene"` or `"asset"`, and `images: [{path,label}]`. Optional `assets` (source links), `design`, `preview`. Paths must be repo-relative, images must be PNG/JPG/JPEG under docs/3d. Never use external URLs. Commit screenshots first, then use that commit SHA in the catalog; preserve previous version entries. Merge only to development, not main.
- This catalog is a publication manifest, not a second gallery. The site lives at koda24-cell/kotama-3d-progress. Browser screenshots and isolated Three.js asset views remain separate from Blender PNG/GLB and AI review statistics. Publication does not approve a model for formal game asset promotion. For unmerged branches, keep review evidence and note pending publication until development integration.


## 制作者による成果物の直接保存・開発確認サイトへの反映（2026-11-26 ユーザー指示・最優先）
**Claude は制作した成果物を自分で保存・掲載する担当者である。自動収集や GPT の後追い登録を待ってはならない。** GPT・Codex にも同じ原則を適用する。従来の自動収集待ち・自動台帳取得を前提とする記述より本節を優先する。

1. 第1〜6層、キャラクター、壁・床・天井・小物・装備・VFX・シェーダー・迷宮全景を含め、制作したものは規模を問わず、制作コード、編集可能な元データ（存在する形式のみ）、実際の確認画像、設計資料を作業ブランチのGitに保存する。Three.js制作物に存在しないGLB/Blendを捏造しない。
2. できた単体素材ごとに、可能なら正面・側面・斜め、ゲーム空間は代表地点を実際に描画・撮影する。制作途中でも検査済みの区切りごとに保存し、最終完成を待たない。画像未取得なら未取得と明示する。作品全景だけで個別素材の確認を済ませない。
3. 撮影画像の公開可否・出典・安全性を確認し、`docs/3d/<review-directory>/` にコミットする。既存の `docs/3d/scene-review-index.json` に安定ID、版、階層、担当、日時、元コミット、PR、画像パス、公開可否、承認状態を追記する。旧版を消さない。Artifactsのみの保存やチャット内の画像だけでは保存完了ではない。
4. **制作者自身が `koda24-cell/kotama-3d-progress` にアクセスし、同RepoのAGENTS.mdに従い、確認サイトへの掲載まで行う。** Three.js/ゲームの実画像は既存の `main/index.html` のゲーム内制作レビュー欄に元コミット固定の画像リンク・名称・版・出典・制作担当を追加する（第5層V6の既存掲載方式を参照）。必要に応じ同欄を階層・個別素材・版ごとに整理する。Blender画像は既存の検査済みPNG登録手順を使用する。画像リンクの到達性、PRのブラウザ検査、公開版への反映を確認する。自動巡回機能の実装を待つ必要はない。
5. 各作業報告に元コード/画像の保存先、元PR、進捗サイト掲載PRと状態を記す。書込権限や安全確認不足で掲載できない場合のみ、理由・画像の保存先・未掲載を明示して引き継ぐ。公開レビューはゲーム採用承認ではなく、未承認の正式素材昇格は禁止。ゲーム本体のmainは変更しない。


## イラスト制作の直接保存・確認サイト登録（2026-11-26）
- GPT・Claude・Codexはコタマ用の立ち絵、敵・ボス、背景、タイトル、UI、アニメーション・GIFを制作したら、公開可否を確認して元画像を適切な assets 配下へ保存し、制作担当自身が `koda24-cell/kotama-3d-progress` の `illustrations.json` に登録する。確認サイト `illustrations.html` で閲覧できるよう掲載PR・表示検証まで行う。自動収集を待たない。
- 固定コミット、安定ID、名称、分類、版、使用参照の有無、承認状況、担当、原本パスを記録する。同一絵のPNG/WebPはまとめ、別ポーズ・別版は別IDで保存し旧版を残す。確認できない権利や承認は未確認とする。非公開資料・Notion/Pinterestの参考画像は公開しない。ゲーム内への採用承認と閲覧用台帳登録は別。
- サイト側のAGENTS.mdの登録仕様を確認し、元PRと掲載PRを報告する。制作・保存・掲載の未実施は明記する。
