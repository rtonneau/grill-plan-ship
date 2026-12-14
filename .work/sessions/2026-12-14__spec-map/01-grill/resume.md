# Session: spec-map

**Date:** 2026-12-14T13:55:55.241Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

`/gps spec baseline [area]` expects the user to already know which areas to name. After `/gps spec on` the only hint is "describe the area already built". Nothing tells a user which parts of an existing codebase deserve a living spec, which already have one, and which have one that no longer covers the code.

## Context & Constraints

- **Current behavior:** `spec.js` lists capabilities with requirement and scenario counts, turns spec mode on, validates, checks coverage, baselines and amends. With no capability its list view ends with `Next: /gps spec baseline (describe the area already built), or /gps start <feature-name>.` The grill's spec-mode rule reads the living specs a request touches but says nothing about areas with no spec.
- **Pain point:** choosing baseline areas is guesswork, and incremental coverage never starts unless someone thinks of it.
- **Dependencies:**
  - Living specs record no files (`lib/spec.js`, `lib/spec-store.js`): a capability's coverage of the code can only be judged, not computed.
  - `assets/role-scout.md` asks for architecture improvements, so it cannot be dispatched for this. The user said scout may be removed from gps: the new work must not depend on scout code (`scout-merge.js`, `lib/scout-ingest.js`, `lib/seeds-store.js` exports, the scout role).
  - Decision 0019: a new role needs its `ROLES` entry, `assets/role-<role>.md` and `agents/gps-<role>.md`.
  - Creating `.work/specs/` is what turns spec mode on, so nothing may be written there while spec mode is off.
  - `baseline` refuses a capability that already has a living spec; an existing spec changes only through a session's spec delta.
- **Tech stack:** Node.js built-ins only, CommonJS; scripts through `main()` of `lib/cli.js`; git calls in `lib/git.js`.

## Success Metrics

- `spec.js map` (read-only) prints the signals: existing capabilities with their Purpose, per-directory tracked file count, test file count and git churn, names of pending seeds and Ideas. It works with spec mode on or off, and when no seeds file exists.
- `spec.js map --from <entries.json>` validates the rows (slug, status, strength, purpose, files, estimated requirement count), refuses a malformed payload with a list and writes nothing, and prints the ranked map with one ready-to-run command per row: `/gps spec baseline <area>` for `unspecced`, `/gps start <slug>` for `partial`, none for `specced`.
- With spec mode on, `--from` writes `.work/specs/MAP.md` stamped with the date and the commit it was computed at, and commits only that file; a re-run replaces it. With spec mode off it prints the map, says it was not saved, writes nothing and ends with `Next: /gps spec on`.
- `/gps spec` (list view) shows the saved map's date and the number of commits since, and points at `/gps spec map` instead of "describe the area already built".
- `dispatch-prompt.js --role spec-mapper --area "<area>" [--direction "<d>"]` builds the same brief on both hosts with the read-only `gps-spec-mapper` agent on Claude; the session-less area handling carries no scout naming and still serves the scout role.
- `references/spec.md` documents `/gps spec map [direction]` within the 40-line limit and tells baseline to start from `MAP.md` when it exists; `references/start.md` carries the nudge; `npm test`, `node tests/check-skill-size.js --max 200` and `claude plugin validate .` pass.

## Architecture & Approach

**Command:** `/gps spec map [direction]`, a subcommand of spec, not a scout flag: scout's output is seeds for sessions, and baselines are not sessions.

**Flow (in `references/spec.md`):**
1. `spec.js map`: relay nothing, read the signals.
2. Start from the existing living specs as first hints: check each against the code, then look for areas no spec covers, toward `[direction]`.
3. When the codebase is too large for one context, split it into areas and dispatch one read-only explorer each with `dispatch-prompt.js --role spec-mapper --area "<area>" [--direction "<direction>"] --host <claude|codex> --json`; merge and dedupe their candidates.
4. Write the rows to a temp JSON file, then `spec.js map --from <entries.json>`; relay its map.

**Row fields:** `slug` (capability, lowercase slug), `status` (`specced`, `partial`, `unspecced`), `strength` (`Strong`, `Worth exploring`, `Speculative`), `purpose` (one line), `files`, `requirements` (estimated count), and for a `partial` row what the spec does not describe.

**Status rules:** `specced` and `partial` need an existing living spec with that slug; `unspecced` needs none (the script checks this). `partial` is the agent's judgment that a living spec exists but the area holds behavior it does not describe. Uncovered behavior that is cohesive on its own becomes a new `unspecced` capability instead; otherwise the row stays `partial` and points at `/gps start <slug>`.

**Ranking signals** (why an area deserves a spec): public surface (CLI, API, file formats); churn in git log; existing tests; named in pending seeds or Ideas; security, persistence, migrations.

**Saved map:** `.work/specs/MAP.md`, a rendered table with the date and commit. It is a file, not a capability directory, so `readLivingSpecs` ignores it. Committed alone with `commitFiles`, like a baseline. Named in `docs/WORK-DIR.md`.

**Role `spec-mapper`:** `ROLES` entry (read-only, `noSession`), `assets/role-spec-mapper.md`, `agents/gps-spec-mapper.md` (tool limits only). The brief states the strength labels and the candidate fields itself. In `dispatch-prompt.js`, `scoutSubject` and the scout-named messages become generic for any session-less role.

**Seeds and Ideas signal:** a small reader in the spec code that lists seed slugs from `.work/sessions/.pending-seeds.json` and Idea names from `.work/idea/`, returning nothing when either is absent. No import from scout modules.

**Start nudge:** one line in the grill's spec-mode rule of `references/start.md`: when the request touches behavior no living spec covers, offer to baseline it first.

**Docs and registry:** SKILL.md command table (`/gps spec [on|map|baseline]`), `lib/commands.js` (`map` in the enum values), README, `docs/COMPATIBILITY.md` fixture line for the role, `docs/WORK-DIR.md`, decision 0024, AGENTS.md decision list, changelog fragment.

## Assumptions & Trade-offs

- The user chose a committed, dated `MAP.md` over recomputing each run or a local `.scratch/` draft: the exploration is paid once and shared across machines, at the cost of a file that goes stale. The date, the commit and the "commits since" line in `/gps spec` make the staleness visible.
- `partial` is a judgment and may vary between runs; no `Files:` field is added to living specs.
- The map is replaced on each run rather than merged; git holds its history.
- Agent's choices, the user may overrule: churn counts commits over the last 180 days; areas are directories up to two levels deep, excluding `.work/`.
- Not doing: a `Files:` hint in the spec format, any change to scout, a `/gps scout --specs` flag, a cheap unspecced-directories list in `/gps spec`.

## Open Questions

None.

## Notes

- Spec mode is off in this repository, so this session carries no spec delta.
- The glossary gained the term **Spec map** during the grill.
- Tests to extend: `tests/spec.test.js` (signals, `--from` validation, save and commit, spec mode off), `tests/dispatch-prompt.test.js` (spec-mapper on both hosts, generic messages), `tests/skill.test.js` (agents and `ROLES` in step).
