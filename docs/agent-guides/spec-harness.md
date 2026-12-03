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
| code / ui | docs/LIGHTWEIGHT_QA.md、既存Playwright、専門回帰QA |
| 3d | docs/agent-guides/3d.md、Blender共有入口、素材承認規定 |
| illustration / animation / audio | docs/agent-guides/tooling.md、各制作repoの最新機能カタログ、各専門検査 |
| docs / harness | 仕様構造、差分範囲、関連単体テスト |
チェックIDは harness-tests, changed-file-qa, browser-smoke, domain-qa, human-review。test_refはテストの実体を指す。任意shell実行の指定は受け付けない。既存QAは各自のCIで実行する（このCLIが代行実行するわけではない）。
## 共通検査プラン・実行コマンド
リポジトリルートで実行。Python 3.10+ とGitを使用。
- python tools/spec-harness/runner.py plan --spec docs/specs/<task>/spec.json
- python tools/spec-harness/runner.py run --spec docs/specs/<task>/spec.json --base <full-base-sha> --report <repo外のreport.json>
領域既定の検査と要求に指定された検査を合成し、重複なく順序化する。harness-testsとchanged-file-qaは固定コマンドのみ実行、1コマンド180秒上限。既存QAの必要環境（Pillow/Node等）は事前準備。Playwright・専門QA・人による承認は既存CI/担当へ委譲し未確認として残す。実行前にcleanな作業ツリーと追跡済み仕様を要求。チェックグループの進捗を原子的にJSONへ記録。終了コード0=選択グループ通過、1=失敗/ブロック、2=外部未確認あり。グループ通過は個別要求の合格を意味しない。再開は現段階では手動、報告JSONからの自動承認は不可。
## 移行方針・未検証事項
既存PRは仕様未導入でも現行QAを継続。新規重要案件から1 PR 1 specで試す。初版CIは opt-in 仕様の構造・差分範囲とハーネス単体テストを検査。仕様がないPRを拒否しない。CIを必須ステータスにはまだ設定しない。仕様・テストの変更や虚偽証拠を完全防止できない。権限はread-only CI以外未変更。AI固有フック、実サブエージェント起動、状態永続化、外部repo展開、信頼できる証拠の自動収集は次段階。
## 再利用
Python標準ライブラリ＋Gitのみの tools/spec-harness/ を別repoへコピーし、CIのbase branch・仕様パス・領域別アダプターを合わせる。外部サービス・追加課金なし。移行先で別途テストすること。
