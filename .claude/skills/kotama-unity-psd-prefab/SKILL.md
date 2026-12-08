---
name: kotama-unity-psd-prefab
description: PSDまたはPSBからUnity uGUI候補Prefabを制作する手動入口。Editor接続、画面QA、原本保持を前提とする。
disable-model-invocation: true
---

# Unity UI 制作
ユーザーが本スキルと作業範囲を明示した場合だけ起動する。
1. 最新AGENTS、[手順](../../../docs/agent-guides/unity-psd-prefab.md)、対象spec、既存自律ループ・権限規定を読む。
2. 入力・原本SHA・プロジェクト・固定版・許可済み操作と保存先を確認。Unity未接続なら blocked とし、計画だけ返す。インストールやevalを勝手に行わない。
3. 合成画像とレイヤーを分析し、共通Prefab、アンカー、LayoutGroupを使う候補を組む。意味のある階層を設計し、対象外の変更は禁止。
4. 実Canvasを複数比率で撮影して原画/受入条件と照合する。既存自律ループの上限3試行・独立レビュー・停止条件を守る。実画像の代わりにモックを成功証拠にしない。
5. 合否、証拠参照、未確認、試行数、改善知見だけ返す。候補の承認や正式採用は行わない。
