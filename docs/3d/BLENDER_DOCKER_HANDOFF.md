# Blender Docker — 現行制作入口

新規3D制作はBlender 5.3.0＋ClamAVの固定Docker環境を標準とする。旧4/5ジョブは実QAまで保持。PC実行は明示指示時のみ。

1. 最新development、対象PR/ブランチ、[共通実行入口](BLENDER_SHARED_EXECUTION_ENTRYPOINT.md)、[3Dガイド](../agent-guides/3d.md)を確認する。
2. 対象スクリプトに対応する実証済みワークフローを選択。共通 `.github/workflows/shared-blender53-render.yml` はdevelopmentに存在するが、対象の実行・入力互換性・最新runを確認して使用。手動起動が使えない場合は対象パスに限定したpush callerを使用する。main変更は禁止。
3. 既存形状を保持し追加造形。外部入力は取得直後・解凍前、展開後・取込前に検査し、出力も検査。正面・側面・斜め等の実PNGとGLB、manifest、SHA256、runを確認する。
4. 検査済み区切りごとに制作者自身が許可済みGitへ原本・確認画像を保存。Artifactsのみは恒久保存ではない。未承認はNOT_APPROVED。[素材承認](ASSET_PROMOTION_POLICY.md)に従う。
5. Blenderを操作できない環境では承認済みGLB/PNG/manifestをThree.jsで確認し、再造形は実行可能な担当へ返す。

[5.3移行実証](BLENDER_53_UPGRADE_EVALUATION_20261119.md) ／ [2026-11-12 B4旧手順・原本](BLENDER_DOCKER_HANDOFF_HISTORY_20261202.md)（歴史資料。旧latestイメージや旧PRを現在の既定手順にしない）。
