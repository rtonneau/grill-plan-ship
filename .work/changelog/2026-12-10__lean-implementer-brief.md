---
bump: minor
floor: minor
---
- The implementer brief now asks for the smallest complete change: reuse existing code, standard library, then installed dependencies before writing new code; no unrequested abstractions, options or dependencies; Acceptance Criteria win over fixing everything nearby (adapted from ponytail, MIT).
- Ticket and branch reviewers now report code no Acceptance Criterion needs (a new dependency, a single-caller wrapper, an unused option, duplicated code) as a P3 scope finding.
- `/gps finish` lists the `shortcut: <limit>, <when to upgrade>` comments the session added, in its output, INDEX.md and the pull request; a typed finish offers to capture them as Ideas.
- `/gps scout --from` documents turning a saved audit (such as `/ponytail-audit` output) into seeds.
