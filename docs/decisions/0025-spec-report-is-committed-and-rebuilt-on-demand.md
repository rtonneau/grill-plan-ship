# 0025: The spec report is committed and rebuilt on demand

## Context

Living specs (0023) and the spec map (0024) are files to read one by one; nothing shows a project's specs at a glance: what each capability requires, which test traces each scenario, how the specs grew, and whether the map is still current. Some projects also keep scenarios that no test can trace on purpose (lab hardware, a real window), which gps counted as plain untraced.

## Decision

- **`/gps spec report` builds `.work/specs/REPORT.html` and commits it alone.** One self-contained page (no network): capability tiles, the spec history read from git (first parent), the map's age, a detail view per capability, open sessions' deltas. `spec.js report --json` returns the same data; there is no separate history command.
- **Rebuilt only on demand.** Finish, baseline and map leave it alone. The page names the spec commit it was built at, never HEAD or a build time, so a run with nothing changed writes nothing and commits nothing.
- **The template is `skills/gps/assets/spec-report.html`**, the one HTML file among the markdown templates; the data is injected as JSON.
- **Trace gaps are a gps convention.** `.work/specs/TRACE-GAPS.md`, one `- <capability>/<scenario> — <reason> — <evidence>` line each, the reason one free lowercase word. `/gps spec` and the report count them apart from untraced scenarios; `spec.js validate` warns, never fails, on an entry that names no scenario or one that is traced now.

## Alternatives rejected

- **Rebuild at every spec commit:** churns a ~400 KB generated file in every finish.
- **Keep it in `.scratch/`:** lost on another machine and never reviewed with the PR.
- **A separate `spec.js history` command:** a second command for data only the report uses.
- **A fixed reason vocabulary:** projects already use their own words (`lab`, `window`).
- **Fail validation on a stale trace gap:** would block finish over a bookkeeping line.

## Consequences

The committed page goes stale between runs, like the map; its header shows the spec commit and the map's age. A repository that merges PRs shows each merge as one history entry, labeled with its PR.
