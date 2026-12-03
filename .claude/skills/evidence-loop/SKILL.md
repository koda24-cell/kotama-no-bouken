---
name: evidence-loop
description: 外部最新情報・計算・制作・検証が必要な複数段階の作業で、実ツール結果を確認し再判断する。
disable-model-invocation: true
---
Read AGENTS.md and docs/agent-guides/agent-loop.md. Confirm explicit human activation and scope; consult the specialist catalog and avoid overlapping agents. Follow the existing spec-harness for important implementation.
1. Identify required facts, acceptance criteria and missing inputs.
2. Select only available permitted tools. Use real web sources, clocks, calculations and run logs as appropriate. Delegate to evidence-researcher, quality-reviewer or production-planner only if valuable.
3. Observe actual results, compare to acceptance criteria and choose the next action. Correct or retry within the existing budget; stop on safety, permission, billing or approval blockers.
4. Record concise factual evidence and unresolved items, not private reasoning. Use the existing spec-harness for persistent production evidence. Never claim a tool ran without evidence. Do not weaken QA or self-approve assets.
