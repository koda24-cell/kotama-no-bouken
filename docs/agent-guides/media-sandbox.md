# 2D・音声サンドボックス基礎実証（Phase 4 pilot）
正本: [MEDIA-SANDBOX](../specs/media-sandbox/spec.json)。#999のPython隔離、#1005の制作入出力分離を参考にした、合成fixture限定の独立CI。既存制作リポジトリやワークフローは変更しない。

## プロファイル
- image: 合成16x16 RGB PPMをPNGへ変換。
- audio: 合成8000Hz/mono/16bit PCM WAVの振幅を1/2に変換。
- Python標準ライブラリのみ。既存#999で観測した公式Pythonベースdigestを固定。取得はホスト側のみ。
- 同じ制限でも別々のコンテナ・入力/出力を使用。非root、通信なし、readonly rootfs/入力/コード、権限昇格なし、capなし、CPU1、RAM512MiB、PID64、60秒上限、tmpfs32MiB、1ファイル64KiB。実行前後の原本SHAと候補を照合する。
- 出力はNOT_APPROVED Artifactのみ。合成fixtureの完全一致検査は一般画像/音声の品質・形式検査やClamAVの代替ではない。未知の外部素材・コード・実制作は許可しない。

## 実制作への展開
2d-animation-studioとmusic-ai-studioのdevelopmentのAGENTS.md確認済み。実アニメ制作では対象ブランチの最新機能カタログと制作ガイドを確認すること（今回は合成I/O試験のみ、機能カタログの正本パス未特定）。AniCraft/Muse、実音源/ACE-Step、ffmpeg等は今回接続しない。各制作repoへの展開前に仕様先行・既存専門QA・ライセンス・安全検査・人の承認を維持する。OS/AI権限や制作本番は別受入。
状態: 実行結果未確認の試験候補。
