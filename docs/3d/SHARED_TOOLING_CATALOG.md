# 共通制作ツール：軽量入口

作業前に本ページと [共有ポリシー](TOOLING_AUTO_SHARE_POLICY.md) を確認し、目的に関係する資料だけ取得する。

| 目的 | 参照先 |
|---|---|
| Blender・Docker・再開 | [現行入口](BLENDER_SHARED_EXECUTION_ENTRYPOINT.md) |
| 3D最適化 | [共通Actions](GLOBAL_3D_OPTIMIZATION_ACTIONS_HANDOFF.md) |
| VFX | [VFXカタログ](VFX_TOOL_CATALOG.md) |
| テクスチャ | [素材カタログ](SHARED_TEXTURE_ASSET_CATALOG.md) |
| 2D・アニメ・音楽・AI連携等 | 更新台帳と検索で該当記録を選ぶ |

- [最新の追加・訂正](SHARED_TOOLING_UPDATES.md)：新規登録先。既存項目の訂正もここに出典を付けて追記。
- [旧台帳の索引](SHARED_TOOLING_INDEX_20261202.md)：タイトル・原文行へのリンク。
- [旧台帳原本](SHARED_TOOLING_HISTORY_20261202.md)：2026-12-02時点の原文を変更せず保存。全文常時読込不要。

検索（Python標準ライブラリ、ネット接続・API課金なし）:

```sh
python tools/search_tooling.py Blender ClamAV
python tools/search_tooling.py MIDI --limit 3 --details
```

CLIが使えない場合は索引・更新台帳から候補を選び、GitHubの該当行を取得。検索結果は証拠の所在であり、導入・ライセンス・動作・美術承認を保証しない。過去のRawGitHack等の撤回済み手順を使用しない。最新の対象repo/PR/runと訂正を確認する。新規機能は既存項目の重複を検索してから登録する。
