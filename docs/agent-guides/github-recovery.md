# GitHub障害時の復旧

## GitHub connector recovery (PR #794, 2026-11-26)
- Work on one feature at a time. After a write error, verify the actual remote commit/PR state before retrying; never report success without evidence.
- Observed: ordinary PR creation repeatedly returned `The tool failed internally` despite a valid one-commit diff and repository push permission. Draft PR creation followed by mark-ready succeeded. Use this fallback when normal creation fails; check for duplicate PRs first.
- Observed: normal merge returned `ReadTimeout`, then HTTP 405 `Merge already in progress`, although PR #794 remained open, clean and checks passed. After checking state and expected head SHA, squash merge succeeded (18b0008339ae0e5ea395187dacfdcd0137e4dc24). For an isolated feature, use squash as a fallback when checks and permissions allow; preserve required checks and branch policy. Do not repeatedly submit identical failing requests.
- Root cause and exact connector timeout remain unknown. Do not claim authentication failure or GitHub outage without evidence. Distinguish runtime testing from code integration; user performs game UI testing when requested. Keep main untouched.
