# 共通スペック駆動ハーネス v1 — pilot
状態: 段階導入。既存ルール、専門QA、制作エンジンの代替ではない。
## 標準工程
1. 最新development・AGENTS・必要な分野別資料・関連PRを確認する。
2. tools/spec-harness/spec.template.json を docs/specs/<task>/spec.json にコピーし、要求ID、理由、対象外、変更範囲、リスク、復旧、合格条件とテスト参照を記入。仕様を先にコミットし、そのSHAをPRに記録。重要な仕様変更は理由を記録して再承認。
3. python tools/spec-harness/harness.py validate --spec docs/specs/<task>/spec.json
4. 既存スキルだけを選び実装。検査は下表から必要なものを使う。テストの省略や合格条件の弱体化は禁止。
5. コミット後、python tools/spec-harness/harness.py scope --spec docs/specs/<task>/spec.json --base <base-sha>。PRではspec-harness CIが構造と差分範囲を検査。
6. テスト実行結果を要求ID単位で記録。証拠JSONは head (実際に検査したコミットSHA), spec_sha256 (仕様のSHA256), results (id, status, source) を持つ。statusは passed/failed/not_checked/blocked。sourceは実run URL、検査ログ等。検査後のコード変更は再検査。
7. python tools/spec-harness/harness.py verify --spec docs/specs/<task>/spec.json --evidence <external-evidence.json> 。この検査は証拠の形式と対応のみ。証拠の実在・真正性、専門品質、承認は別途レビュー。証拠は同一SHAを変えないようPRコメント、許可済み保管先等に保存する。
8. 既存の承認・正式保存・公開レビューの手順を継続。失敗は原因を分類し、修正後に該当検査を再実行。権限・安全問題は停止。再試行の上限は既存分野別設定を守る。
## 役割とスキル選択（v1は運用規約、実権限制御ではない）
| 役割 | 担当 | 制限 |
| --- | --- | --- |
| 設計 | 要求、計画、合格条件 | 重大仕様はユーザー承認 |
| 実装 | 既存機能を使う | 独立ブランチ、範囲外変更禁止 |
| 検証 | テスト、証拠、原因分析 | 未検査を合格扱いしない |
| 統合 | PR、承認、正式保存 | main・公開・素材採用は既存規定 |
| ユーザー | 最終判断 | 承認はAIが代行しない |
| 領域 | 既存機能・検査参照 |
| --- | --- |
| code / ui | docs/LIGHTWEIGHT_QA.md、[共通リント](lint.md)、既存Playwright、専門回帰QA |
| 3d | docs/agent-guides/3d.md、Blender共有入口、素材承認規定 |
| illustration / animation / audio | docs/agent-guides/tooling.md、各制作repoの最新機能カタログ、各専門検査 |
| docs / harness | 仕様構造、差分範囲、関連単体テスト |
チェックIDは harness-tests, changed-file-qa, browser-smoke, domain-qa, human-review。test_refはテストの実体を指す。任意shell実行の指定は受け付けない。既存QAは各自のCIで実行する（このCLIが代行実行するわけではない）。
## 共通検査プラン・実行コマンド
リポジトリルートで実行。Python 3.10+ とGitを使用。
- python tools/spec-harness/runner.py plan --spec docs/specs/<task>/spec.json
- python tools/spec-harness/runner.py run --spec docs/specs/<task>/spec.json --base <full-base-sha> --report <repo外のreport.json>
領域既定の検査と要求に指定された検査を合成し、重複なく順序化する。harness-testsとchanged-file-qaは固定コマンドのみ実行、1コマンド180秒上限。既存QAの必要環境（Pillow/Node等）は事前準備。Playwright・専門QA・人による承認は既存CI/担当へ委譲し未確認として残す。実行前にcleanな作業ツリーと追跡済み仕様を要求。チェックグループの進捗を原子的にJSONへ記録。終了コード0=選択グループ通過、1=失敗/ブロック、2=外部未確認あり。グループ通過は個別要求の合格を意味しない。再開は同じコマンドに --resume を追加。同一head・base・仕様SHA・検査計画のローカル合格のみ再利用し、失敗・中断・未検査は再実行。改変可能なローカル状態は便宜上の記録であり、最終CIや承認の代替不可。軽量QAの未検査項目はnot_checkedにする。
## 仕様先行の厳格モード・CI証拠
新規重要案件は spec/<task> ブランチを作り、最初のコミットを新しい docs/specs/<task>/spec.json だけにする。次のコミットから実装。PR CIは全development宛PRで走るが、既存案件は仕様なしでもLEGACYとして通過し、ハーネス単体テストは関連差分だけ実行する。spec/ では仕様なし・初回実装混在・仕様削除・範囲外を失敗にする。既存パイロットPRは旧方式のまま。仕様改訂は理由を記録し必要な承認を取る。ローカルでは scope --strict --base <sha> で同じ検査。
CIは実head、base、仕様SHA、run ID、実ステップoutcomeをJSON artifactに保存（7日間）。CIの公式run/ジョブを照合し、必要な永続記録はPRコメントや許可済み保存先へ。artifact自体は署名・改変耐性なし。人による承認・専門QA・各要求の合格とは区別。CI必須化は管理設定が必要で、ここでは変更しない。
AI別接続は [共通アダプター](spec-harness-adapters.md) を参照。
## 移行方針・未検証事項
既存PRは仕様未導入でも現行QAを継続。新規重要案件から1 PR 1 specで試す。既存ブランチはopt-in、spec/ブランチは厳格モード。単体テストとCI記録を追加。CIを必須ステータスにはまだ設定しない。仕様・テストの変更や虚偽証拠を完全防止できない。権限はread-only CI以外未変更。AI固有フック（共通Git hookを除く）・実サブエージェント起動・外部repo正式展開・証拠の署名と権限強制は次段階。ローカル再開とCI記録は導入。
## 再利用
Python標準ライブラリ＋Gitのみの tools/spec-harness/ を別repoへコピーし、CIのbase branch・仕様パス・領域別アダプターを合わせる。外部サービス・追加課金なし。移行先で別途テストすること。

## ハーネス強化: 工程・実CI照合（2026-12-03）
新規spec/ブランチの履歴は task_lifecycle.py で各コミット当時の仕様に照合する。最終差分だけでは見えない一時的範囲逸脱、後付け範囲拡張、仕様改訂と実装の混在も失敗にする。仕様改訂は新しい revision_reason を記録した仕様のみのコミットにする。ID/domain固定、最終差分も現行仕様に収める。線形履歴（最大200コミット）を使い、merge commitは拒否する。必要なら履歴を破壊せず新規ブランチで再検証。旧ブランチには強制しない。
```sh
python -B tools/spec-harness/task_lifecycle.py --base development
python -B tools/spec-harness/ci_status.py --repo koda24-cell/kotama-no-bouken --pr 123
``
後者はPR番号を実際の番号に置換。PR差分から1件の仕様を選び、head固定で取得した仕様のSHA256・要求ID・全検査計画を自動記録し、公式RESTのrun/job/stepと現在のhead/baseを比較。--checks は調査用の部分検査であり、全体合格判定に使えない。公開repoは認証なしでも利用可能（レート制限あり）。必要な場合は既存の読み取り権限付きGH_TOKEN/GITHUB_TOKENを環境で渡す。新規トークン作成不要、値は出力しない。検査が成功してもPR関連情報が空の場合head_verified_only（PR・baseの確認が不足）。別PR・古いSHA・別workflow・失敗・skip・再実行前のjob・通信異常は合格にしない。専門検査と人間承認は保留。0=選択CIグループの照合成功、2=未確認等、1=取得不能。全要求の合格・マージ権限を意味しない。CI上の検査スクリプト自体が信頼できるかはレビュー・必須チェック設定が別途必要。
CIは統合後、strict履歴検査にbase側の既存スクリプトを使用する（導入PRのみ候補版）。workflowや管理設定変更を防止する強制権限ではない。最新の履歴検査結果をPRログに保存。

軽量QAはPRの実checkout済みmerge commitの第2親がイベントheadと一致することを確認し、第1親を比較元として構文・差分・ブラウザ検査範囲を統一する。並行マージでイベントbaseと実baseが異なる場合はログに記録。手動実行は従来通り第1親。検査の省略・無効化はしない。PR #907の別変更が統合される場合はこの比較元処理を保持する。

CI照合はPRのbase SHAだけでなく統合先ブランチの現在のrefも取得し、並行マージにより異なれば base_changed_recheck（再検証必要）として扱う。取得前後でrefが変わった場合も停止する。古いイベントbaseと新しい統合先の検査を混同しない。
