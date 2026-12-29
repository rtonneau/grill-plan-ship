# /gps spec [on|map|baseline|report]

**When:** the project keeps living specs (what the system SHALL do, in OpenSpec syntax) under `.work/specs/`, or you want it to. Spec mode is on once that folder exists; sessions then carry a spec delta, and finish merges it.

- `/gps spec`: `spec.js`, relay it (capabilities, scenario counts: traced, trace gap or untraced). `spec.js validate` checks the files, `validate --session` the session's delta too, `spec.js coverage` which tickets name each delta scenario.
- `/gps spec on`: `spec.js on`, relay it.
- `/gps spec report`: `spec.js report`, relay it. It writes and commits `.work/specs/REPORT.html`, a page of the living specs, their traces, history and map age, only when run; give the user its path.
- `/gps spec map [direction]`: find which areas deserve a living spec. Write nothing in the code.
  1. `spec.js map` prints signals (capabilities, file, test and churn counts per directory, pending seeds and Ideas). They are your input; do not relay them.
  2. Start from the living specs, checking each against the code, then look for uncovered areas, toward the direction. For a codebase too large for one context, split it into areas and run `dispatch-prompt.js --role spec-mapper --area "<area>" [--direction "<d>"] --host <claude|codex> --json` per area, spawn each call following `notes` and `lifecycle`, wait for every final result, then merge and dedupe.
  3. Write `{ "direction": <text or null>, "rows": [...] }` to `.scratch/spec-map.json`. Row: `slug`, `status` (`specced`, `partial`, `unspecced`), `strength` (`Strong`, `Worth exploring`, `Speculative`), `purpose`, `files`, `requirements` (estimated count), and `gap` for `partial`.
  4. Status: behavior no spec covers that is cohesive on its own is a new `unspecced` capability; otherwise the area is `partial` under the existing slug.
  5. `spec.js map --from .scratch/spec-map.json`, relay its map. In spec mode it saves and commits `.work/specs/MAP.md`.
- `/gps spec baseline [area]`: describe code that already exists, without changing it.
  1. Start from `.work/specs/MAP.md` when it exists, and still check the code. Explore the area read-only. Draft one capability per cohesive behavior: `--- spec: <capability> ---` (lowercase slug), then `# <Title>`, `## Purpose`, `## Requirements`, each `### Requirement: <name>` with SHALL or MUST and `#### Scenario: <name>` with `- WHEN` and `- THEN` bullets. Living-spec syntax, never ADDED/MODIFIED sections. Describe what the code does, not what it should.
  2. Write the blocks to `.scratch/spec-baseline.md`.
  3. Show a one-screen summary (capabilities, requirement names, scenario counts) and ask once, using the host question rule, whether to write them.
  4. On yes: `spec.js baseline --from .scratch/spec-baseline.md`. It validates, refuses a capability that already has a living spec, writes `.work/specs/<capability>/spec.md` and commits only those files. With the AIDB link on it also sends the living specs to AIDB; with a repo database the commit also holds AIDB's event files and format file. If it lists errors, fix the payload and run it again.
- A capability that already has a living spec changes only through a session's spec delta, never through baseline. `spec.js amend <capability> --from <file>` replaces (or adds) the session's delta for it (delta syntax, one capability, no marker line) before the session finishes.

A scenario is traced when a tracked file (usually a test) contains `scenario: <capability>/<scenario name>`. One no test can trace on purpose goes in `.work/specs/TRACE-GAPS.md` as `- <capability>/<scenario> — <reason> — <evidence>` (reason: one lowercase word); `validate` warns on stale entries.

**Examples:** `/gps spec` · `/gps spec on` · `/gps spec map` · `/gps spec baseline the export module`
