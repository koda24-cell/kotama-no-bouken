# AI別・制作環境別アダプター（共通契約）
この資料は固有製品のフックが設定済みという意味ではない。共通CLI/Actionsが正本。AI固有設定は将来それを呼ぶ薄い接続にする。
| 環境 | 開始 | 実装後 | 制限 |
| --- | --- | --- | --- |
| GPT / Work | AGENTSと対象spec、最新SHAを読む | PR CIを確認、要求ごとの実証を記録 | ローカルCLIがなければGitHub上でPR CI。自分で合格・承認を偽装しない |
| Codex | リポジトリルートでvalidate、spec-only commit | scope --strict、runner run、PR CI | CLIが利用できる場合のみ。権限設定を勝手に変更しない |
| Claude | CLAUDE.mdからAGENTS、同じspecを参照 | 同じCLIまたはPR CI | Blender固有手順を維持 |
| Gemini | 最新共有資料とspec SHAを取得 | 同じCLIまたはPR CI | 既存のGemini連携、追加API費用禁止 |
| GitHub Actions | spec-gate | run ID・実ステップ・SHA | read-only、外部AI起動なし、公開/正式採用なし |
## 再利用テンプレート
tools/spec-harness/ の *.py と spec.template.json、guide、workflowを移植し、開発統合先を合わせる。新規spec/ブランチで新規仕様だけを先にcommitする。外部repoに tools/qa/check_changes.py がない場合、changed-file-qa は実行できずblockedになる。既存検査のアダプターを作るまで合格としない。各repoのAGENTS・機能カタログ・承認規定は残す。ポータブルGit履歴テストは隔離したfixture repoで実行する。実制作リポジトリ展開は個別PRで検証する。
