# ツール・機能カタログ共有

## Shared tool/addon information: immediate registration (mandatory)
- Before any 3D, 2D, animation, music, texture or AI tool work, read `docs/3d/TOOLING_AUTO_SHARE_POLICY.md` and `docs/3d/SHARED_TOOLING_CATALOG.md` (and the applicable domain docs).
- When discovering or introducing a new tool, add-on, texture source, helper or technique, **record and share it immediately during the current task**; do not wait for model completion or visual approval. Information-only changes should be promptly merged to `development` through a reviewable PR if safe. Do not auto-merge unverified executable code, assets or game changes.
- After actual installation, execution, Blender render, licensing check or failure, append verification details, evidence URLs and status to the same catalog entry. Never claim unverified integration.
- This is an in-session workflow rule, not a claim that cross-chat background monitoring is already installed.

## Shared VFX reference and reuse
- Before implementing smoke, mist, fog, miasma or battle particles for any floor, read `docs/3d/VFX_TOOL_CATALOG.md` and `docs/3d/VFX_CC0_ASSET_LIBRARY_20261115.md`. Distinguish user-supplied visual references from redistributable CC0 assets. Reuse the shared VFX preset design rather than duplicating effects per floor.

2Dアニメーションは対象制作リポジトリの最新機能カタログを確認してから開始。目的・素材に合う既存機能を選び、未検証機能は明示する。不要なスキルや機能をロードしない。

## Illustration AI Studioでのイラスト制作

ゲームの立ち絵・背景・アイテム画像は、別リポジトリの標準CPUランナーで制作する。着手時にStudioのAGENTSと目的に合う機能だけを確認する。[Studio AGENTS](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/blob/main/AGENTS.md) · [機能カタログ](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/blob/main/docs/FEATURE_CATALOG.md)

| 用途 | 既存の入口 |
| --- | --- |
| プロンプトから新規生成 | 許可済みモデルIDを指定し、`backend: diffusers` と `op: txt2img` の制作YAMLを `job-validate` に通す。単発は `produce` の `job` にパスを指定。複数候補はStudioのルールに沿って1枚1ジョブに分け、同じpushでキューに登録する。[ジョブ書式](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/blob/main/docs/JOB_TEMPLATE.md) · [produce](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/actions/workflows/produce.yml) |
| 既存画像・ベクターを編集 | `jobs/artcraft/` の書式に沿ってPhotoCraft・VectorCraftを使う。[ArtCraftガイド](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/blob/main/docs/ARTCRAFT.md) · [ArtCraft CPU](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/actions/workflows/artcraft.yml) |
| 候補を確認 | Actionsでrun IDとジョブ状態を確認し、成果物のPNG・編集原本・設定・記録を照合する。Studioは `studio-runs` に保存し、公開条件を満たした候補を確認サイトに掲載する。正式採用にはユーザー承認が必要。[保存規定](https://github.com/koda24-cell/koda24-cell-illustration-ai-studio/blob/main/docs/STORAGE_RULES.md) · [確認サイト](https://koda24-cell.github.io/koda24-cell-illustration-ai-studio/) |

Studioが指定する許可済み素材とCPU枠を使う。モデル指定がない場合はモデルなしの自己診断・画像処理の範囲で進める。公開リポジトリなので、`publish: false` を指定する場合も、ジョブ、入力、出力には公開可能なものだけを使う。起動前に同一ジョブの実行中・待機中runを確認する。進行中の制作は既存の再開経路を使い、同じジョブを重複起動しない。

過去のCPU生成・編集の実行証拠と自己診断結果は[共有カタログ](../3d/SHARED_TOOLING_CATALOG.md#illustration-ai-studioのactions制作環境2026-12-03)を参照。
