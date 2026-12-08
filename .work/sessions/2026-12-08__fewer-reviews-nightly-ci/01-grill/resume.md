# Session: fewer-reviews-nightly-ci

**Date:** 2026-12-08T16:17:41.473Z
**Status:** Grill phase complete

## Problem Statement

Most projects that use gps already have tests and CI, yet a gps session spends an independent reviewer on almost every delegated ticket: the current trigger list (security, persisted state, migrations, public APIs, delivery, interacting components) fires on nearly every ticket in a repo like this one. Reviews cost time and tokens that passing automated checks already pay for. Separately, grill-plan-ship's own CI only runs the deterministic suite on push/PR; there is no nightly run and no fuzz testing of the scripts' parsers of untrusted text.

## Context & Constraints

- **Current behavior:** `ship.md` spawns a ticket reviewer for delegated work touching security, persisted state, migrations, public APIs, delivery, or several interacting components (decision 0016). `plan.md` runs a plan check for High-risk work or 4+ tickets. `finish.md` runs a branch review only with a typed `--review` (or `auto --review`). CI (`.github/workflows/test.yml`) runs the skill-size check and `npm test` on {windows, ubuntu} × Node {20, 22} on push to main and PRs. No scheduled workflow, no fuzz/property tests. Work size (Small/Standard/High-risk) is judged at start but recorded nowhere.
- **Pain point:** Too many reviews per session for well-tested projects; no way for a project to tune them; parser robustness is only covered by hand-written cases.
- **Dependencies:** Keep decisions 0013 (size sets the process, no stored size flag), 0016 (parent accepts; reviewer is evidence), 0019 (role agents). Config validation in `lib/project-config.js`; `config.js` shows settings; `ticket-queue.js`, `plan.js`, `auto-route.js` print what the agent acts on. Tests run via `tests/run.js` (node --test on every *.test.js). Node built-ins only.
- **Tech stack:** Node.js (CommonJS, built-ins only), node:test, GitHub Actions, gh/GITHUB_TOKEN in workflows.

## Success Metrics

- `.work/gps-config.json` accepts `review.ticket` (`risk`|`strict`|`off`, default `risk`), `review.plan` (`auto`|`always`|`off`, default `auto`), `review.branch` (`typed`|`risk`|`always`, default `typed`); invalid values are refused with a clear `❌`; `config.js` shows the effective values.
- `ticket-queue.js`, `plan.js` and the finish route print the effective policy line, and `ship.md`, `plan.md`, `finish.md`, `auto.md` act on that line; under `risk` a delegated ticket gets a reviewer only for security, migrations or public API, or when its Verification Step is not an automated command the parent saw pass. Typed flags and explicit user requirements still override.
- The resume template has a `**Size:** Small|Standard|High-risk` line; `review.branch: risk` and `review.plan: auto` read it; resumes without it fall back to the agent's judgment.
- Fuzz tests with a seeded PRNG cover the commit-log, changelog-fragment, session-config, semver and template/frontmatter readers; they run in `npm test` with a fixed seed and few iterations, honor `GPS_FUZZ_SEED`/`GPS_FUZZ_RUNS`, and print the seed.
- `.github/workflows/nightly.yml` runs the suite nightly (and on manual dispatch) with a fresh seed and many iterations; on failure it opens or comments on one `nightly-failure` issue with the seed and run link; the next green run comments and closes it.

## Architecture & Approach

1. **Review policy:** a `review` object in gps-config, validated in `lib/project-config.js` with a helper returning effective values (defaults applied). `config.js` displays it. `ticket-queue.js` prints `Ticket review: <value>`, `plan.js` prints `Plan check: <value>`, and the finish path (ticket-queue when all done, and `auto-route.js`) prints `Branch review: <value|requested>`. References replace their hard-coded triggers with rules keyed on the printed value. The resume template gains a `**Size:**` line (narrative, agent-filled). New decision `docs/decisions/0021` records the narrowed default and the setting, partly superseding 0016's trigger list.
2. **Fuzz tests:** `tests/fuzz/` helper with a small seeded PRNG (e.g. mulberry32) and generators (random strings, mutated valid fixtures, truncation, unicode, CRLF). Each fuzz file asserts: no throw except `GpsError`/`UsageError`; round-trip where a writer exists; invalid input refused. Defaults: fixed seed, small run count, so PR CI runs them; env overrides for nightly; seed always printed.
3. **Nightly:** `.github/workflows/nightly.yml` on `schedule` + `workflow_dispatch`, ubuntu + Node 22, random seed, large `GPS_FUZZ_RUNS`; a final step with `issues: write` uses `gh` to open/comment on the `nightly-failure` issue on failure and comment+close it on success.

## Assumptions & Trade-offs

- Assumes a passing automated Verification Step plus CI catches most regressions a reviewer would on non-risky tickets; risky categories keep their reviewer.
- Size stays narrative in the resume (agent-written), consistent with 0013's rejection of a stored size flag.
- Not doing: live LLM behavior runs, a wider OS/Node nightly matrix, `claude plugin validate` in CI, changes to the status JSON schema, a `config.js --set` writer (the review keys are edited by hand, like most settings).

## Open Questions

None.

## Notes

**Size:** Standard. Grill decisions: scope both halves; review setting per point (ticket/plan/branch) with defaults risk/auto/typed; evidence for skipping = automated Verification Step seen passing; fuzz = seeded parser fuzz, short on PR, long nightly; nightly failure opens/updates one issue and a green run closes it. Glossary terms added: Work size, Review policy, Fuzz seed.
