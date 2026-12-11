# Blenderサンドボックス (Phase 4 pilot)
正本: [BLENDER-SANDBOX](../specs/blender-sandbox/spec.json)。Python隔離のPR #999 とAI別Gitコピー #1004 を補完する独立検証。既存の共有Blenderゲートウェイや制作ジョブを置換しない。

## 実行境界
既存のBlender 5.3.0 + ClamAV固定イメージ（共有ゲートウェイと同一digest）を使用する。GitHub標準Ubuntuランナー、contents/packages read、12分上限、同一repoの専用specブランチのみ。ホストでイメージを取得後、レジストリ認証を破棄。ClamAV定義更新専用コンテナは入力・出力・秘密なし。更新が失敗したら停止。入力と出力は別のオフラインスキャンで検査する。レンダリングコンテナには定義DB、Git checkout、socket、認証情報を渡さず、固定合成スクリプトと空の出力のみマウント。非root、network none、readonly rootfs、cap-drop ALL、no-new-privileges、CPU 2、RAM 3GiB（追加swapなし）、PID 256、tmpfs 512MiB、180秒のstart上限、1ファイル16MiB。ホスト側cleanupで対象コンテナ/DB volumeを削除する。

## 成果物と検証
合成fixtureをCPU Cyclesで正面・側面・斜め256pxに実描画、GLB出力。HostConfigとコンテナ内のuid/cap/通信/readonly/秘密の境界を検査。形式、PNG CRC/寸法、GLBのチャンクとメッシュ、4ファイルの厳密集合・サイズ・SHA256・画像の非重複を確認し、ClamAV合格後だけNOT_APPROVED artifactへ保存。目視品質や完全なGLTF仕様適合の保証ではない。実画像は取得してから確認する。正式素材・ゲーム統合なし。

## 制約
初期pilotは合成fixtureのみ。任意のBlenderスクリプト、未知のアドオン、外部ファイル、実制作の6時間ジョブは未対応。Dockerは完全なセキュリティ境界ではない。出力ディレクトリは厳密なディスクquotaを持たず、ファイル単位上限と事後検査であり、未知の悪意あるコードを許可しない。ClamAVは安全性の保証ではない。外部定義更新は信頼済みイメージの専用工程のみ。既存素材への展開は各ジョブを比較し、入力依存と出力互換性、実レンダリング、承認を個別に確認した後。PC・main・ゲーム・既存権限は変更しない。

状態: 実装候補、Actions実行結果・実PNG確認前は未検証。
