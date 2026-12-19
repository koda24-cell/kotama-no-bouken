# 正本仕様索引
新規重要仕様は docs/specs/<task>/spec.json に置き、必要なMarkdown補足とともに、ここまたは分野別索引から参照する。承認状態が不明な既存文書は「要照合」とし、自動的に承認済みにしない。
| 分野 | 参照先 | 状態 |
| --- | --- | --- |
| 段階的スキル読み込み | [PROGRESSIVE-SKILLS](specs/progressive-skills/spec.json) | 試験導入・機械可読正本 |
| コード品質 | [LINT-PILOT](specs/lint-pilot/spec.json) | 試験運用・実装検証 |
| コード品質（ESLint更新） | [LINT-ESLINT10](specs/lint-eslint10/spec.json) | 10.15.0へ更新・CI検証 |
| CI基盤（Actions Node 24） | [ACTIONS-NODE24](specs/actions-node24/spec.json) | 版更新・未実行WFは要確認 |
| 実行場所・待機削減 | [LOCAL-FIRST-EXECUTION](specs/local-first-execution/spec.json) | 試験導入・Claude実環境確認待ち |
| 共通ハーネス | [HARNESS-V1](specs/harness-v1/spec.json) | 試験運用・機械可読正本 |
| 読込計画 | [CONTEXT-PLAN](specs/context-plan/spec.json) | 試験導入・機械可読正本 |
| コンテキスト・フィードバック | [CONTEXT-FEEDBACK](specs/context-feedback/spec.json) | 試験導入・機械可読正本 |
| PERIHELION | [video](specs/perihelion-video/spec.json) | 試験導入・レビュー待ち |
| エージェントループ | [AGENT-LOOP-V1](specs/claude-agent-loop-v1/spec.json) | 試験導入候補・Claude実地未検証 |
| Claude MCP | [CLAUDE-MCP-PILOT](specs/claude-mcp-pilot/spec.json) | 試験導入候補・実接続未検証 |
| 自律ループ | [AUTONOMY-LOOP](specs/autonomy-loop/spec.json) | 試験導入・判定器と独立評価を実証、手動スキルの実起動は要確認 |
| 自律ループ再開 | [AUTONOMY-LOOP-RESUME](specs/autonomy-loop-resume/spec.json) | 試行上限をチェックポイントに固定 |
| 編集後フック | [CLAUDE-POST-EDIT](specs/claude-post-edit-hook/spec.json) | 試験導入・Claude本体からの自動発火は要確認 |
| 機能単位V字モデル | [FEATURE-CYCLE](specs/feature-cycle/spec.json) | 試験導入・vplan構造検査、手動スキルの実起動は要確認 |
| 設計レビュー・テスト仕様 | [DESIGN-REVIEW-TESTSPEC](specs/design-review-testspec/spec.json) | 試験導入・review_gate判定を確認、testspec-writerの実起動は要確認 |
| テスト生成・実行・隔離 | [TEST-LOOP-ISOLATION](specs/test-loop-isolation/spec.json) | 試験導入・Claude/Docker実地未確認 |
| SDD基盤 | [SDD-001](specs/sdd-001/SPEC.md) | 実装指示・PRレビュー待ち |
| 運用 | [仕様先行ガイド](agent-guides/spec-first.md) | PRレビュー待ち |
| 共通ゲーム設計 | [MASTER_SPEC](world-tree-recreation/MASTER_SPEC.md) | 要照合：旧5階層記述あり |
| 探索・フィールド | [FIELD_SPEC](field-and-story/FIELD_SPEC.md) | 要照合：実装時点の仕様 |
| 3Dフィールド | [FIELD_3D_SPEC](field-and-story/FIELD_3D_SPEC.md) | 要照合 |
| 第1階層 | [石材の陰影](specs/f1-canopy-light/spec.json) | 1・2F、V7素材維持 |
| 第1階層 | [開放天井と昼光](specs/f1-sky-integration/spec.json) | #958 第5稿の開放部と最新の樹冠・天窓を統合 |
| 迷宮 | [LABYRINTH_SPEC](field-and-story/LABYRINTH_SPEC.md) | 要照合 |
| PERIHELION | [inventory](specs/perihelion-inventory/spec.json) | 試験導入・レビュー待ち |
| PC・スマホ共通戦闘UI | [UNIFIED-MOBILE-BATTLE](specs/unified-mobile-battle/spec.json) | 実装候補・実ブラウザ確認待ち |
| 戦闘UI | [IMPLEMENTATION_SPEC](battle-visual-refresh/IMPLEMENTATION_SPEC.md) | 要照合 |
| SPダメージ演出のみ | [SP-DAMAGE-UI-ONLY](specs/sp-damage-ui-only/spec.json) | #971 の競合回復・検証候補 |
| シナリオ | [最新の参照ルール](agent-guides/story.md) | 確定・提案の区別は参照先 |
| 3D品質承認 | [ASSET_PROMOTION_POLICY](3d/ASSET_PROMOTION_POLICY.md) | 運用ルール・実行成否は別 |
| レビュー描画の自動化 | [REVIEW-RENDER-AUTOMATION](specs/review-render-automation/spec.json) | 試験導入。未承認候補のみ |
| ツール | [共有カタログ](3d/SHARED_TOOLING_CATALOG.md) | 実行検証状態は各項目 |
| 未解決事項 | [決定・未解決台帳](DECISIONS.md) | 随時更新 |
| 音楽・利用条件 | [SHOP-AUDIO-TERMS-20261219](specs/shop-audio-terms-20261219/spec.json) | 商店BGM試用・案A・出典照合中 |
| 音楽・キャッシュ版 | [SHOP-AUDIO-CACHE-20261219](specs/shop-audio-cache-20261219/spec.json) | 固定URL実配信の版ずれ修正 |
| 公開範囲 | [RELEASE-6F-BOUNDARY-20261219](specs/release-6f-boundary-20261219/spec.json) | 1〜6F通常プレイ・クリスタリア仮画像・公開は別判断 |

| 6F確認サイト互換性 | [PREVIEW-6F-COMPAT](specs/preview-6f-compat-20261219/spec.json) | V4差分と公開範囲の互換、#1053の既存改善維持 |

| 公開配布候補 | [PUBLIC-6F-BUNDLE](specs/public-6f-bundle/spec.json) | 1F〜6F素材限定の独立出力、新規配信なし |


| 第3層移行検査入口 | [F3-NORMAL-QA-ENTRY](specs/f3-normal-qa-entry/spec.json) | 保護プレビューの合成セーブ検査専用。通常入口・公開範囲は維持。 |

| 1〜6F戦闘バランス | [RELEASE6F-BALANCE-20261219](specs/release6f-balance-20261219/spec.json) | ヴェルディア仮素材、4〜6F通常敵調整候補、実機受け入れ要 |
| 音源取得・整理 | [AUDIO-SOURCE-CLEANUP-20261219](specs/audio-source-cleanup-20261219/spec.json) | 未使用SE1点・現存37点出典候補照合、原本保持 |
| 商店アイコン正式採用 | [SHOP-ICON-ADOPTION-20261219](specs/shop-icon-adoption-20261219/spec.json) | 既存15点固定・樹神承認・原本保持、別候補対象外 |
| 戦闘後レベルアップ掛け合い | [VICTORY-LEVELUP-EXCHANGES-20261219](specs/victory-levelup-exchanges-20261219/spec.json) | 15/16/34原文承認・性格ID接続と実環境検査待ち |
