# 共通サンドボックス（pilot / 未実地受入）

正本: [COMMON-SANDBOX](../specs/common-sandbox/spec.json)。既存 [隔離テスト](test-loop-isolation.md)、[共通ハーネス](spec-harness.md) と併用。Gitブランチは変更分離であり、実行隔離ではない。#947 の Claude 権限・フック候補と重複変更しない。

## Phase 1: 任意のオフライン実行入口
信頼済み Linux ホストのローカル Docker デーモンと、承認済みの既存 test-lab イメージの完全なローカル image ID を使用。ユーザー承認済み環境でのみビルド・取得し、追加課金、PC実行、自動pull、遠隔daemonへの切替は行わない。イメージの出所・依存・digestを事前に確認し、秘密の混入やVOLUME宣言のないものを使う。イメージID固定は出所の真正性を証明しない。

```sh
python -B tools/spec-harness/sandbox_runner.py probe --image-id sha256:APPROVED_FULL_IMAGE_ID
python -B tools/spec-harness/sandbox_runner.py test-loop --image-id sha256:APPROVED_FULL_IMAGE_ID --commit APPROVED_FULL_COMMIT_SHA
```
値は実際の64桁/40桁の小文字16進数に置換。イメージは既存 .devcontainer/test-lab/Dockerfile を利用。probe は合成canaryのみ、test-loop は固定コミットから承認済み4ファイルだけを一時領域へコピー。実セーブ・元画像・リポジトリ全体・.git・ホスト認証情報・Docker socketを渡さない。両プロファイルは固定Pythonコマンド。任意引数/シェル/マウント/通信許可への拡張は別仕様で審査。

| 境界 | 設定 |
| --- | --- |
| ファイル | 一時入力のみreadonly、root filesystem readonly、tmpfs 64MiB |
| 通信・権限 | network none、UID/GID 10001、cap-drop ALL、no-new-privileges |
| リソース | 1 CPU、512MiB RAM、swap追加なし、64 PID、120秒既定/180秒上限 |
| 実行終了 | 固定名ではなく実行毎のランダム名、finallyで強制削除を試行 |
| 証拠 | profile/image/commit/container名と終了コード、実行ログ（機密禁止） |

Dockerデーモン側の処理やホスト障害まで停止できる保証はない。cleanup未確認は失敗として記録し、報告されたcontainer名を管理者が確認する。Linuxの信頼済みローカルdaemon限定。Windows/WSL・Docker Desktop・リモート環境は受入未実施。DockerはVM相当の完全隔離ではなく、悪意のあるコード、デーモン管理者、カーネル脆弱性、イメージ内の秘密、ディスク・ログ上限などの全リスクを解決しない。未知の第三者コードはこのpilotで許可しない。

## 検証
- Python単体テスト: python -B -m unittest discover -s tools/spec-harness -p test_sandbox_runner.py
- 実Docker: probeで非root、capなし、no-new-privileges、loopbackのみ、readonly入力、tmpfs書込、秘密envとsocketなしを観測。ホスト側でも container inspect の HostConfig とmountを照合する（実行中に別の管理者端末から）。CPU・RAM・PID・timeout・正常/失敗時cleanupを実測。test-loopの9テストを固定SHAで再実行。
- Dockerがない、image未承認、検証失敗はblocked/not_checked。単体テストだけで実隔離の合格を宣言しない。通常QA、承認、PRを維持。

## 段階展開（未実装）
1. コード開発: AI別の使い捨てclone/worktree、編集範囲・テスト分離、実行から独立したPR作成権限。
2. 3D: Blender 5.3既存環境を保持、原本readonly、限定出力、容量・時間別プロファイル、GLB/PNG実QAと承認。
3. 2D/アニメ: 機能カタログ確認、元絵readonly、AniCraft/Museの候補のみ、出力検査。
4. 音楽/SE: 元音源保持、限定出力、権利・形式・ループ検査。
5. 新技術研究: 信頼できない依存は別のより強い境界を設計。依存取得とオフライン実行、保存・公開を分離。
6. ブラウザ: テスト用セーブとデータ、認証付き既存プレビュー、PC/スマホ検査。
7. 各AIの実OS権限・通信制限を実証後に統合。各repoで別途仕様・受入を行う。MCP/コネクタの書込はDockerを通らないので別の権限境界を必要とする。

このpilotでは実Docker、AI別OS隔離、制作処理、通信許可リスト、全repo展開、CI必須化は未検証または未実装。main・ゲーム・素材・既存フック/権限・CI設定を変更しない。

## Phase 2: GitHub標準Linuxランナーでの実地検証候補
専用 `.github/workflows/common-sandbox-qa.yml` は同一repoの `spec/common-sandbox-*` PR の関連変更のみ対象。contents:read、checkout認証情報を保持しない、8分上限、ubuntu-24.04標準ランナー。今回の実地検証指示に基づき、ホスト側で公式Pythonベースを取得しdigestをログに記録、そのdigestから既存ラボイメージをネットワークなしで構築する。タグのdigestは初回解決時点の値であり、事前固定の真正性検証ではない。隔離ランナー自身はpull禁止のまま。実地検査は synthetic canary と固定SHAの既存4ファイルのみを対象とし、実秘密・外部素材・本番データは使用しない。HostConfigと実cgroup、正常・非ゼロ・timeout時の削除を確認する。実際のrun結果でのみ合格判定する。通常CIを変更しない。未知の外部コードを実行する環境としては未承認。
