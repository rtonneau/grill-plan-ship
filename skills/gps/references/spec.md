# /gps spec [on|baseline]

**When:** the project keeps living specs (what the system SHALL do, in OpenSpec syntax) under `.work/specs/`, or you want it to. Spec mode is on once that folder exists; sessions then carry a spec delta, and finish merges it.

- `/gps spec`: `spec.js`, relay it (capabilities, scenario counts, traced or untraced). `spec.js validate` checks the files, `validate --session` the session's delta too, `spec.js coverage` which tickets name each delta scenario.
- `/gps spec on`: `spec.js on`, relay it.
- `/gps spec baseline [area]`: describe code that already exists, without changing it.
  1. Explore the area read-only. Draft one capability per cohesive behavior: `--- spec: <capability> ---` (lowercase slug), then `# <Title>`, `## Purpose`, `## Requirements`, each `### Requirement: <name>` with SHALL or MUST and `#### Scenario: <name>` with `- WHEN` and `- THEN` bullets. Living-spec syntax, never ADDED/MODIFIED sections. Describe what the code does, not what it should.
  2. Write the blocks to `.scratch/spec-baseline.md`.
  3. Show a one-screen summary (capabilities, requirement names, scenario counts) and ask once, using the host question rule, whether to write them.
  4. On yes: `spec.js baseline --from .scratch/spec-baseline.md`. It validates, refuses a capability that already has a living spec, writes `.work/specs/<capability>/spec.md` and commits only those files. If it lists errors, fix the payload and run it again.
- A capability that already has a living spec changes only through a session's spec delta, never through baseline. `spec.js amend <capability> --from <file>` replaces (or adds) the session's delta for it (delta syntax, one capability, no marker line) before the session finishes.

A scenario is traced when a tracked file (usually a test) contains `scenario: <capability>/<scenario name>`.

**Examples:** `/gps spec` · `/gps spec on` · `/gps spec baseline the export module`
