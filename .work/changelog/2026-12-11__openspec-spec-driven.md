---
bump: minor
floor: minor
---
- Spec-driven development (opt-in): `/gps spec on` keeps living specs in `.work/specs/` in OpenSpec syntax, and `/gps spec baseline` describes existing code as capabilities with requirements and WHEN/THEN scenarios.
- In spec mode the grill drafts a spec delta (ADDED, MODIFIED, REMOVED, RENAMED requirements) with the design; `spec.js amend` changes it during the session.
- Ticket criteria name the delta scenarios they cover as `<capability>/<scenario>` in backticks; `/gps finish` refuses while a scenario is named by no ticket, then merges the delta into the living specs and lists the changes in INDEX.md and the PR.
- Implementer and reviewer briefs list the session's spec delta and the living specs it touches; reviewers treat a violated requirement as a P1 finding.
- `/gps status` shows the session's spec delta, and `status.js --json` gains an additive `spec` field.
- Briefs and `ticket-start.js` label the ticket path `Ticket:` instead of `Spec:`.
