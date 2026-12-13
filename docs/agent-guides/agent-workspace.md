# AI別独立作業コピー（Phase 3 pilot）
正本: [AGENT-WORKSPACE](../specs/agent-workspace/spec.json)。共通オフライン隔離QA #999 と補完。Claude権限候補 #947 と競合させない。

## 操作
管理者が許可した信頼済みPOSIX環境・Git・秘密を含まないソースと固定コミットを使用。既存の原本とは互いに親子でない専用の非共有書込ルートを用意し、次を実行する。PCでの実行は別途許可が必要。
```sh
python -B tools/spec-harness/agent_workspace.py --source /approved/source --root /approved/tasks --agent gpt --task example --commit FULL_APPROVED_SHA
```
agent は gpt / claude / gemini / codex、taskは小文字英数字とハイフン48文字以内、SHAは実40桁小文字16進。root直下の agent--task に独立Gitリポジトリと workspace/agent/task のローカルブランチを生成。既存先は拒否。失敗時は部分作業コピーを管理者確認まで残す。自動削除なし。元の未コミット・未追跡ファイル、remote、Git objects共有を引き継がない。固定SHAの浅いfetchのみ、外部通信を許可しない。symlink・submoduleは初期pilotの対象外。信頼済みホスト・ソース・Git設定が前提。新規コピーは必要な依存・LFS実体を含むとは限らない。

## 役割・境界
- GPT/Claude/Gemini/Codexは各自のコピーに限定して担当作業を実施する運用。実際のAIへの割当は別途受入。
- 別コピーはGit index・作業ファイル・ローカルブランチの干渉を減らす。OSの同一ユーザーからは互いにアクセス可能であり、アクセス禁止の強制ではない。
- 初期化時にGitの環境・グローバル/システム設定を分離するが、後からAIが実行するGitや他プロセスには適用されない。外部CLI・MCP・コネクタの書込権限は別の境界を設ける必要がある。
- pushやPRを自動実行しない。管理者が差分・仕様・証拠を照合し、既存のspec先行ブランチとPR経路で統合する。workspace/* はローカル専用でspec/*の代替ではない。公開範囲・正式素材承認は既存規定を維持する。
- 次段階でOSユーザー/コンテナ別権限、限定出力と通信、制作プロファイル、実AI接続を別仕様で検証する。未知のコードや秘密を含むsourceは今回対象外。

## 検証
python -B -m unittest discover -s tools/spec-harness -p test_agent_workspace.py -v
実Gitの合成fixtureで4コピー・固定SHA・元の未コミット変更非転送・remoteなし・objects非共有・重複拒否・不正パス・symlink拒否を検査。既存ハーネスCIでも実施する。CI成功を実AI/Windows/OSアクセス制御の証明としない。main・ゲーム・素材・既存CI/権限を変更しない。
