---
bump: minor
floor: minor
---
- **Spec report page.** `/gps spec report` builds `.work/specs/REPORT.html`, a single page you open from disk. It shows every capability as a tile (requirements, traced scenarios, how it grew), a chart of the specs' history from git with each step linked to its session or PR, and how stale the spec map is. Click a capability to read its requirements and scenarios, see the test that traces each one, and filter them. The page is committed and rebuilt only when you run the command.
- **Trace gaps.** List scenarios that no test can trace on purpose in `.work/specs/TRACE-GAPS.md` (`- <capability>/<scenario> — <reason> — <evidence>`). `/gps spec` and the report count them apart from untraced scenarios, and `spec.js validate` warns when an entry names no scenario or one that a test traces now.
