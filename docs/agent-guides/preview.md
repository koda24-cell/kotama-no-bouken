# プレビュー配信・公開範囲

RawGitHackの過去推奨は撤回済み。下記の公開URL統一規定が優先。

## 「確認サイトを更新して」＝非公開開発版の更新手順（2026-11-27、GPT・Claude・Codex 共通）
- 確認サイト（非公開開発版）: https://kotama-private-probe-20261127.pages.dev （パスワード認証。中身の一覧は `/preview-info.html`）。raw.githack に代わる動作確認URL。パスワードは GitHub Secret `PREVIEW_PASSWORD` にのみ存在し、チャット・ログ・リポジトリに書かない。
- 中身は **development ＋ 選択した open PR**。選択は `tools/cloudflare-preview/preview-sources.json`（既定 `mode: label` → ラベル `preview` 付き PR。`all` で development 宛の全 open 非draft PR、`none` で development のみ）。競合する PR は自動で除外され、run の Summary と `/preview-info.html` に表示される。development・main には何もマージしない。
- ユーザーに「確認サイトを更新して」と言われたら: (1) 指示された PR に `preview` ラベルを付ける（指示がなければ現状維持）、(2) 削除なし版のワークフローと最新developmentを含む実行コミットを用意し、`tools/cloudflare-preview/refresh-stamp.txt` に現在時刻と `Development: <完全SHA>` を記録して `preview/refresh` を更新する（既存refの履歴を保持。対象SHAが最新でなければ停止）、(3) workflow `Cloudflare private dev preview` の run を確認（gate-before / deploy / gate-after がすべて success）、(4) 含めた PR・除外した PR・run URL を報告。run 未確認で「更新した」と言わない。
- **手動更新専用（2026-11-28 ユーザー方針）**: development や main への push・PR マージで確認サイトを更新しない。明示的な「確認サイトを更新して」の依頼時のみ `preview/refresh` の refresh-stamp を変更して配信。緊急停止は変数 `KOTAMA_GAME_PREVIEW_ENABLED` を `true` 以外に。通常の開発・素材制作 Actions は変更しない。
- 配信ファイルは `tools/cloudflare-preview/build_runtime_bundle.py` が runtime の参照から選別する。新しい素材が表示されない場合は run の Artifact `bundle-report` の `missing_references` を確認し、選別ツールを直す（日本語・空白入りファイル名も対象）。
- 未公開の試遊（現在: 第3層V4）は公開リポジトリに置かず、非公開 `koda24-cell/3d-asset-studio` のブランチ `kotama-private/f3-v4-fix5-20261201`（原本は `kotama-private/f3-v4-20261130` で不変）の `kotama/f3-v4/`（MANIFEST.json で SHA256 照合）から、配信時だけ `PRIVATE_ASSETS_READ_TOKEN`（Contents: Read-only、期限 2026-12-30）で取り込む（`tools/cloudflare-preview/private_overlay.py`）。通常ゲーム・V3 は変えず、V4 は `/preview/f3-ruins-v4-playtest.html`（通常セーブ非接触）。公開ログ・bundle-report にはファイル名を出さない。取込失敗時は V4 なしで配信し Summary に SKIPPED と出る。
- 詳細: `docs/CLOUDFLARE_ACCESS_SETUP.md`。


## 削除しない手動更新（2026-12-18）
- refresh stamp に `Development: <40桁の最新SHA>` を必須記入。起動時に最新developmentと一致しなければ停止。従来のpreviewラベル選択を維持し、実配信のbase SHA・候補SHAを区別する。
- 既存プロジェクト・既存認証Worker・既存Secrets・手動トリガーのみ使用。旧配信の自動整理はしない。配信前に全IDを取得し、100件保持上限を考慮して既存100件以上なら停止。配信後は既存全IDの保持・新しい固定URLの対象SHAとrun IDを検証。
- 認証/配信検査失敗時は、このrunの配信であることを確認して固定URLのみ戻す。新旧とも削除しない。認証失敗が発生したら新規配信URLの安全を調査し、追加配信を止める。
- 旧ワークフローが残るブランチからのrefreshは不可。削除なし版のワークフローを含むことをpush前に確認する。Cloudflareサービス自身の保持規定・無料枠は別途維持する。
- 対象：`.github/workflows/cloudflare-dev-preview-deploy.yml`、`tools/cloudflare-preview/retention_guard.py`。手動整理・削除は本手順の対象外。

## 非公開化と無料制作環境の分離（2026-11-28）
- 移行前に [PRIVATE_GAME_AND_PUBLIC_TOOLING_MIGRATION.md](../PRIVATE_GAME_AND_PUBLIC_TOOLING_MIGRATION.md) を確認する。ゲーム本体・未公開素材は非公開側、公開側は公開可能な汎用ツールと許可済み素材のみ。private caller は public reusable workflow でも private 枠を消費する。
- 非公開のコード・入力・出力・ログ・鍵を公開Actionsや公開進捗サイトへ流さない。既存 private 制作repoを一括公開しない。公式サイト・進捗サイト・素材復旧・無料枠の移行条件を確認するまで visibility は変更しない。追加課金・main変更・PC実行を勝手に行わない。
- 確認サイトはユーザーが更新を希望したときだけ更新（#861）。今の制作環境を維持しながら段階的に分離する。


## 公開進捗サイトのURL統一（2026-11-30 ユーザー指示・優先）
- RawGitHackはゲーム・進捗サイトのいずれでも使用・案内しない。以前の固定コミットraw.githack URL推奨規定を撤回する。
- 独立制作進捗サイト `koda24-cell/kotama-3d-progress` は一般公開可。GitHub Pagesを使用し、公開確認後は `https://koda24-cell.github.io/kotama-3d-progress/` を案内する。未設定時は未公開と明記する。
- ゲーム本体の確認は既存の認証付きCloudflareプレビューのみ。ゲームの公開範囲・リポジトリvisibility・手動配信ルールは変更しない。進捗サイトには公開許可済み資料のみ掲載する。

## 検証対象の鮮度確認
- 最新状態の判定前に GitHub の development ref の完全40桁SHAと確認時刻を取得する。ローカル・CIでは実checkout SHAを確認。PRは最新base・候補head・実merge checkoutを区別し、旧baseの結果で現行統合を承認しない。
- 認証済みの実ブラウザで固定URLの /preview-info.html を新規コンテキスト（またはキャッシュ無効化）で取得し、表示のdevelopment短縮SHAをGitHubの完全SHAと一意に照合する。時刻・含まれたPR・除外PRを記録し、必要なPRのheadと対象素材のハッシュも照合する。PR番号だけではheadの一致を証明できない。
- 最新の成功配信runの deploy、gate-before、gate-after、実ソースの Preview source: development 行を照合。refreshブランチのrun headやWranglerのcommit-hashは実配信のdevelopment SHAとは限らない。run成功だけでは現在の固定URLを証明しない。
- 実配信baseが最新developmentと一致しない、対象PR/headが不明、認証不可、古いキャッシュ、配信中、必要素材の不一致なら現行プレビューの合否は blocked/not_checked。旧版は明示した比較・再現専用。古いURLや過去スクショで現行合否を出さない。
- 検証終了時にdevelopmentと実配信の識別情報を再確認。途中更新時は該当結果を旧SHAの証拠として残し、最新判定は再検査する。報告に検証時刻、完全SHA、実配信base、PR/head、run URL、確認範囲、未確認を含める。
- 既存の手動配信ルールを維持する。更新が必要でも無断でrefreshをpushしない。明示的な配信依頼時のみ既存手順で最新配信し、認証・実ソース確認後に検査する。秘密値を記録しない。
