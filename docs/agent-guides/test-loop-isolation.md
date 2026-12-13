# テスト生成・実行・T/I/E差し戻しと隔離環境（pilot）
正本: [TEST-LOOP-ISOLATION](../specs/test-loop-isolation/spec.json)。既存 [feature-cycle](feature-cycle.md)、[subagent-qa](subagent-qa.md)、[autonomy-loop](autonomy-loop.md) の補助。書籍の工程を既存環境に合わせる。単純な修正に分業を強制しない。

## 1. 承認済み仕様と実行手段ごとのバッチ
要件・基本設計・詳細設計と vplan の要求ID/ケースIDを固定する。必要なら統合済み #948 の testspec-writer を利用（実機登録確認後のみ）。仕様は親が保存・承認を得る。
- UT: 関数の入力、期待値、境界・異常。必要な依存をモック。実行手段は既存の Python unittest/pytest または既存JS検査。
- IT: 複数コンポーネントの接続、入力から出力までの手順と異常系。検査対象の境界自体をモックしない。外部サービスは本番に触れず承認済みのテスト接続または契約準拠のテストダブルを使用。
- ST: 要求IDと利用者の操作・画面/通知/結果を対応。内部API、セレクタの知識を要求しない。PC・スマホを含む実ブラウザまたは人による受入。セキュリティ・性能は既存専用QAへ。manualは自動化対象外で別途未確認を残す。
既存vplanの level + 実行手段でグループ分けし、実行手段、対象ケース、コマンド、証拠保存先を親が確定。1グループずつ、既存runner/CI/Playwrightを再利用し、新規フレームワークや依存を勝手に導入しない。

## 2. 生成と実行を分ける
人が対象と範囲を承認した場合のみ /test-loop または同等の明示指示で実施。test-to-code は読取専用で対象テスト差分を提案、親が確認して保存。生成者に実行権限を渡さない。既存 test-runner は承認済みコマンドを実行するが修正しない。Bashの内部操作を完全に禁止できるわけではない。既存権限・フック・CIを保持し、#947/#950 の結果を別途照合。生成役は実コードの関数・実画面のDOM/role/labelを根拠にする。画面確認は既存の承認済み Playwright MCP/ブラウザ経路で親が観測し、生成役には必要部分だけ渡す。MCPが実際に動かなければ推測で生成せず保留。
セレクタは role、label、安定したtest IDを優先、CSSは根拠がある場合のみ。固定sleepを避け auto-wait/明示的な条件待ちを使う。テストは状態を独立させ、意図した結果をassertする。失敗をtry/catchで握りつぶさず、期待値/skipを勝手に変更しない。承認済み一時領域に失敗証拠（画面、trace等）を保存。公開サイト・実セーブ・機密を使わない。Pythonは既存配置/runner優先、再現可能なfixture・固定乱数等を使う。新しい規約スキルを手段ごとに大量に作らない。

## 3. 失敗の扱い
| 分類 | 根拠 | 次工程 |
|---|---|---|
| T | テストの記述・準備・セレクタの誤りを仕様/実証で特定 | 対象テストだけ生成役へ戻す |
| I | 実装が承認済み仕様と不一致の疑い | 自動テスト修正停止、親/人へ報告 |
| E | 環境・依存・接続・テストデータの障害 | 自動修正停止、親/人へ報告 |
| U | 証拠不足、分類不能、混合原因 | 停止し追加調査を依頼 |
I/E/U が1件でもあればTと混在しても停止。Tだけ最大3試行（初回含む、既存の厳しい上限優先）。同じ仮説を反復しない。再開時は既存 checkpoint の累積試行数を確認し（既存 `goal_decision.py --checkpoint` で attempt を記録済み試行+1に拘束）、欠損なら停止。環境問題で別手段に変える場合は承認範囲と期待値を再確認。合格はレビュー候補。製品修正は別の承認済み工程、仕様変更は正本改訂を先行。分類は観測事実と根拠を付け、AIの推測を確定扱いしない。

## 4. 機械判定（実行しない）
親は独立実行結果から、同じ固定head/base/spec SHA256/plan SHA256・累積attemptとケースごとの結果をrepo外の許可済み report JSON にまとめる。ケースは選択グループ全件、各id/status/category/evidence。status=passed/failed/not_checked/blocked。失敗のみcategory=T/I/E/U、それ以外null。evidenceは実run/ログ位置または未確認の理由（機密なし）。report のトップレベルは head, base, spec_sha256, plan_sha256, attempt, cases。
例（実値に置換、ケース指定は実グループ全件）:
```sh
python -B tools/spec-harness/test_loop_decision.py --spec SPEC --plan VPLAN --report REPORT --head HEAD --base BASE --case UT-EXAMPLE-001 --attempt 1
```
同じ --case を必要数指定。終了0=選択グループのみready_for_review、2=T差し戻し、1=停止/上限/不正。入力欠落・重複・別SHA・範囲外ケースを拒否する。判定器は入力分類の正しさ、実行証拠の真正性、headの実在、累積試行履歴や全グループ網羅を保証しない。親が既存CI・vplan・実証・checkpointで確認。ログ全文でなく件数、分類、ケースID、観測事実、差し戻し先、証拠を短く返す。

## 5. オフライン隔離ラボ（任意）
既存Windows/PowerShell、制作Blender Docker、Claude CLIを置換しない。 .devcontainer/test-lab は Python検査専用の非root・読み取り専用workspace・通信なしの設定。通常のClaude開発やNode/Playwright実行は既存環境で行う。Dockerイメージのタグは固定ダイジェストではないため、実利用時は信頼済み環境で出所とdigestを確認する。初回ビルドには承認済みイメージの取得が必要。自動ダウンロード、課金、権限変更をしない。
VS Code Dev Containersは初期サーバー導入等で通信が必要な場合があるためオフラインでの起動は未確認。ホスト認証・SSH agent転送、追加mount、Docker socket、秘密envを渡さない。エディタによる自動転送を確認できない場合は次の明示的なCLI方式を優先。ユーザーが許可した使い捨てcloneだけを対象にし、PCで自動実行しない。
```sh
docker build -t kotama-test-lab .devcontainer/test-lab
docker run --rm --network none --cap-drop ALL --security-opt no-new-privileges --read-only --tmpfs /tmp:rw,noexec,nosuid,size=64m --mount "type=bind,src=ABSOLUTE_DISPOSABLE_CLONE,dst=/workspace,readonly" kotama-test-lab python -B -m unittest discover -s tools/spec-harness -p test_test_loop_decision.py
```
srcは実際の絶対パスに置換。既存承認済み環境でビルド後のみ実行。通信が必要なClaude/MCPをこのラボへ接続しない。書籍のinit-firewall.sh相当の通信許可リストは、AI自身にNET_ADMINを渡す方法を採らず、既存#947のsandbox/通信制限を先に実証し、必要なら管理側の別境界として設計する。ホストのiptables変更、特権コンテナ、Docker socket mountはしない。オンライン開発用の出口制御は今回未実装。

## 6. 実地受入
- 既存CIの harness-tests と以下の固定fixtureで正常、T、I/E混在、上限、未確認、証拠不一致を検査。python -B -m unittest discover -s tools/spec-harness -p test_test_loop_decision.py
- Claudeで /test-loop の登録、生成役/実行役の別起動、独立ログ、Tのみ差し戻し、I/E停止、再開時上限維持を小さな既存fixtureで検証。親が実行記録を確認する。既存権限・フック・Playwrightは #947/#950 と重複実装しない。
- Dockerは明示承認済みの環境のみで、非root、mount書込拒否、通信境界、秘密・socketなし、fixture実行を確認。Docker/Claude実機・オンライン通信許可リストは未検証/未実装として記録。追加課金・main・ゲーム変更なし。

## 7. 共通サンドボックス入口（pilot）
固定プロファイル・ローカルイメージID・リソース制限・cleanupの追加候補は [共通サンドボックス](sandbox.md) を参照。既存の手動ラボやQAを置換せず、実Docker受入前は任意試験のみ。
