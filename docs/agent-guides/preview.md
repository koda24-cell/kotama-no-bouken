# プレビュー配信・公開範囲

RawGitHackの過去推奨は撤回済み。下記の公開URL統一規定が優先。

## 「確認サイトを更新して」＝非公開開発版の更新手順（2026-11-27、GPT・Claude・Codex 共通）
- 確認サイト（非公開開発版）: https://kotama-private-probe-20261127.pages.dev （パスワード認証。中身の一覧は `/preview-info.html`）。raw.githack に代わる動作確認URL。パスワードは GitHub Secret `PREVIEW_PASSWORD` にのみ存在し、チャット・ログ・リポジトリに書かない。
- 中身は **development ＋ 選択した open PR**。選択は `tools/cloudflare-preview/preview-sources.json`（既定 `mode: label` → ラベル `preview` 付き PR。`all` で development 宛の全 open 非draft PR、`none` で development のみ）。競合する PR は自動で除外され、run の Summary と `/preview-info.html` に表示される。development・main には何もマージしない。
- ユーザーに「確認サイトを更新して」と言われたら: (1) 指示された PR に `preview` ラベルを付ける（指示がなければ現状維持）、(2) development の最新コミットの上で `tools/cloudflare-preview/refresh-stamp.txt` に現在時刻を書いた1コミットを作り、`git push --force origin HEAD:refs/heads/preview/refresh`（同じSHAをそのまま push しても workflow は起動しないため。実行時は常に最新の development を使う。run 46015813140 で動作確認済み）、(3) workflow `Cloudflare private dev preview` の run を確認（gate-before / deploy / gate-after がすべて success）、(4) 含めた PR・除外した PR・run URL を報告。run 未確認で「更新した」と言わない。
- **手動更新専用（2026-11-28 ユーザー方針）**: development や main への push・PR マージで確認サイトを更新しない。明示的な「確認サイトを更新して」の依頼時のみ `preview/refresh` の refresh-stamp を変更して配信。緊急停止は変数 `KOTAMA_GAME_PREVIEW_ENABLED` を `true` 以外に。通常の開発・素材制作 Actions は変更しない。
- 配信ファイルは `tools/cloudflare-preview/build_runtime_bundle.py` が runtime の参照から選別する。新しい素材が表示されない場合は run の Artifact `bundle-report` の `missing_references` を確認し、選別ツールを直す（日本語・空白入りファイル名も対象）。
- 未公開の試遊（現在: 第3層V4）は公開リポジトリに置かず、非公開 `koda24-cell/3d-asset-studio` のブランチ `kotama-private/f3-v4-fix5-20261201`（原本は `kotama-private/f3-v4-20261130` で不変）の `kotama/f3-v4/`（MANIFEST.json で SHA256 照合）から、配信時だけ `PRIVATE_ASSETS_READ_TOKEN`（Contents: Read-only、期限 2026-12-30）で取り込む（`tools/cloudflare-preview/private_overlay.py`）。通常ゲーム・V3 は変えず、V4 は `/preview/f3-ruins-v4-playtest.html`（通常セーブ非接触）。公開ログ・bundle-report にはファイル名を出さない。取込失敗時は V4 なしで配信し Summary に SKIPPED と出る。
- 詳細: `docs/CLOUDFLARE_ACCESS_SETUP.md`。


## 非公開化と無料制作環境の分離（2026-11-28）
- 移行前に [PRIVATE_GAME_AND_PUBLIC_TOOLING_MIGRATION.md](../PRIVATE_GAME_AND_PUBLIC_TOOLING_MIGRATION.md) を確認する。ゲーム本体・未公開素材は非公開側、公開側は公開可能な汎用ツールと許可済み素材のみ。private caller は public reusable workflow でも private 枠を消費する。
- 非公開のコード・入力・出力・ログ・鍵を公開Actionsや公開進捗サイトへ流さない。既存 private 制作repoを一括公開しない。公式サイト・進捗サイト・素材復旧・無料枠の移行条件を確認するまで visibility は変更しない。追加課金・main変更・PC実行を勝手に行わない。
- 確認サイトはユーザーが更新を希望したときだけ更新（#861）。今の制作環境を維持しながら段階的に分離する。


## 公開進捗サイトのURL統一（2026-11-30 ユーザー指示・優先）
- RawGitHackはゲーム・進捗サイトのいずれでも使用・案内しない。以前の固定コミットraw.githack URL推奨規定を撤回する。
- 独立制作進捗サイト `koda24-cell/kotama-3d-progress` は一般公開可。GitHub Pagesを使用し、公開確認後は `https://koda24-cell.github.io/kotama-3d-progress/` を案内する。未設定時は未公開と明記する。
- ゲーム本体の確認は既存の認証付きCloudflareプレビューのみ。ゲームの公開範囲・リポジトリvisibility・手動配信ルールは変更しない。進捗サイトには公開許可済み資料のみ掲載する。
