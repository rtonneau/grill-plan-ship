# 0024: The spec map is saved and dated

## Context

`/gps spec baseline [area]` needs the user to know which areas lack a living spec. `/gps spec map` explores the code to rank them. Living specs record no files, so how much of the code a spec covers can only be judged.

## Decision

- **A committed, dated `.work/specs/MAP.md`.** `spec.js map --from` writes it with the date and commit it was computed at, in spec mode only, and replaces it on each run. Git holds its history. `/gps spec` shows its date and the commits since.
- **`partial` is a judgment.** The agent decides that a living spec leaves behavior out; living specs get no `Files:` field. Cohesive uncovered behavior becomes a new `unspecced` capability, otherwise the row stays `partial` and points at `/gps start`.
- **The spec mapper is independent of scout.** It has its own role (`spec-mapper`, read-only) and brief, and reads seeds and Ideas without importing scout code, so scout can be removed without touching the map.

## Alternatives rejected

- **Recompute on each run:** pays the exploration again and cannot be shared across machines.
- **A local `.scratch/` draft:** lost on another machine, not reviewed with the PR.
- **Reuse the scout role:** it asks for architecture improvements, not capabilities.
- **A `Files:` field in living specs:** drifts from the code and adds a format to maintain.

## Consequences

The map goes stale between runs; its date and the commits-since line make that visible. A `partial` verdict may differ between runs.
