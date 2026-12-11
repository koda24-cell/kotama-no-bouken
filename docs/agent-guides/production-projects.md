# 制作管理統合: GitHub Projects pilot
2026-12-11。GitHub Projectsを閲覧・作業整理の層とし、Issue/PR/仕様・素材・既存承認を正本のまま維持する。Backlog・追加課金・公開サイトへの作業台帳の掲載は不要。
## 初回セットアップ（人間または許可済みCLI）
1. https://github.com/users/koda24-cell/projects で既存ボードを確認。なければ New project → Board、名前「コタマ制作管理」、非公開。新規作成は既存ボードとの重複がないことを確認してから。CLIなら `gh project list --owner koda24-cell --format json` と `gh project create --owner koda24-cell --title "コタマ制作管理" --format json`。
2. `gh auth status` で既存認証を確認。Projects権限不足の場合だけユーザーが `gh auth refresh -s project` を承認する。認証情報は共有・記録しない。PC利用は既存許可に従う。
3. リポジトリルートで読み取りのみ: `python tools/production-projects/sync.py --repo koda24-cell/kotama-no-bouken`。追加repoは --repo を繰り返す。出力はローカルまたは許可された非公開保管先に限定。各repoのopen PR/Issueは種別ごとに最大1000件を取得し、上限到達時は停止。Projectも1000件未満で完全取得でき、追加後の総数が1000件未満である場合のみ登録する。2026-12-11のRESTページ取得では本体425 PR、関連4 repo合計41 PR、本体6 open Issueを観測。全件は作業中という意味ではない。大量登録前にdry-run結果を確認する。直近20件のActionsは参照用で、実行中AIの証明ではない。
4. ボード番号を確認し、上記コマンド末尾へ `--project 1`（1は例）を追加して登録候補を確認。実際に登録する場合のみ `--apply` を追加。既存Issue/PRやProjectのStatusは変更しない。複数同期の同時実行は避ける。障害時は既存項目を確認して再試行。
5. 本体repoはProjectsの標準Auto-addを設定可能（GitHub Freeの上限1）。新規/更新Issue・PRの設定条件を確認する。残りのrepoは手動同期。自動でDoneにする、Issueを閉じる等のworkflowは承認の代替にならないため使わない。
## 推奨ボード
Status: 未着手 / 作業中 / 検証待ち / 承認待ち / 統合待ち / 配信確認待ち / 完了 / 保留。AI担当は明示された担当だけ設定（GPT / Claude / Gemini / Codex / 人間 / 未特定）。優先度・分野・関連仕様・証拠URLも任意で設定する。既存Statusがある場合は勝手に変更しない。
- PR draft = draftというGitHub事実だけ。作業中とは断定しない。
- CI reported_success = GitHubが報告した全取得チェック成功のみ。仕様・実機QA・人間承認とは別。
- developmentへのマージとmain/配信は別。実配信のバージョンと動作確認が揃うまで配信完了にはしない。
- 既存PRに対応するIssueがある場合は新規Issueを作らずリンクで関連付ける。PRやIssueはURL単位で追加（意味上の重複は人間確認）。
- AIの担当・引継ぎ・着手/停止は実際の記録をIssue/PRへ残す。ファイル変更競合・承認・配信判定の自動化は今回対象外。
## 検証
`python -m unittest discover -s tools/production-projects -p "test_*.py"`。CLIの実認証、非公開Project表示、実登録・再実行、標準Auto-addは未実施。今回の接続にはProjects書込操作がなく、gh CLIを用いる実環境での試験が残る。既存QAは省略しない。
参照: https://cli.github.com/manual/gh_project ・ https://docs.github.com/ja/issues/planning-and-tracking-with-projects/learning-about-projects/quickstart-for-projects
