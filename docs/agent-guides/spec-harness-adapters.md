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

## 共通Gitコミット前検査（任意導入）
既存のpre-commit hookを上書きせず、管理者がその既存hookから次を呼ぶ。
```sh
python -B tools/spec-harness/pre_commit.py --base development || exit $?
```
Gitが提供するindexを読み、未ステージの仕様で偽の合格を出さない。新規spec/ブランチは初回specのみ、以後は累積差分を検査。旧ブランチでは何もしない。hookはローカルの補助で無効化可能。CIの検査は別であり、設定済み・全AIで動作済みとは主張しない。導入時は既存hookと競合しないことを確認する。

## AI共通の工程確認
新規spec/案件の実装後は task_lifecycle.py --base development を実行し、PRのci_status.py で公式CIを照合する。GitHubコネクタだけのAIは同じPR/headと実run/job/stepを参照し、情報不足を明記。stageに従い未確認の工程だけ進める。自動承認・自動マージはしない。

## 設計原則と共通実行契約
[再現性・拡張性・安全性](harness-quality-principles.md) を必読とする。各AIは検査を独自に組み直すのではなく登録済み部品と共通runnerを使う。版・実行条件の変更は再開結果の再利用前に検査し、外部専門検査と承認を別状態のまま保つ。

## 作業開始時の読込計画（任意）
CLI利用可能なClaude/Codex等は、仕様先行コミット後に [context_plan.pyの手順](context-feedback.md) を利用して、固定SHAの必読資料と分野別資料を選ぶ。CLIがないAIは同じガイドと対象specから手動選択し、固定SHAを記録。チェックポイントはcontext_record.pyで検査する。AI固有フックや外部送信は設定していない。

再開時は同じ読込計画に --checkpoint を追加し、停止・レビュー・再試行候補を確認する。元記録と最新指示の照合は省略しない。

証拠駆動の検索・計算・制作検証は [agent-loop.md](agent-loop.md) の既存エージェントとスキルを再利用する。読込計画は開始・再開を支援し、ループを二重起動しない。
