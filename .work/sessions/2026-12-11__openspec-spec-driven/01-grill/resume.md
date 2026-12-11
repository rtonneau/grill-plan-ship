# Session: openspec-spec-driven

**Date:** 2026-12-11T10:50:01.014Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

gps turns a request into code through grill, plan, ship and finish, but nothing records how the project is supposed to behave once a session is over: the resume and tickets describe one change, then are archived. gps should support spec-driven development in the style of OpenSpec (Fission-AI): a living spec that the grill reads, each session proposes a spec delta before code, the code is planned, implemented and verified against the delta's scenarios, and the delta is merged into the living spec at delivery. It must stay light for the user and add little time to a feature's flow.

## Context & Constraints

- **Current behavior:** the grill reads the glossary and ADRs (`domain-doc.js where`), saves a resume; `/gps plan` drafts tickets with Acceptance Criteria; `/gps ship` implements and reviews per ticket; `/gps finish` writes INDEX.md, commits `.work/`, opens the PR. No living description of behavior exists; Small work skips the grill (decision 0013).
- **Pain point:** behavior agreed in a grill lives only in an archived session; later sessions, implementers and reviewers cannot check a change against what the project already promises, and nothing verifies at delivery that the agreed behavior was built.
- **Dependencies:** keep the size-sets-the-process model (0013) and its single design gate; scripts own exact steps and use Node built-ins only; `.work/` commits through `commitWorkDir` and `GPS_WORK_PATHS` (0002, docs/WORK-DIR.md); shared role briefs for Claude and Codex (0016, 0022); `status.js --json` contract (0018: adding fields does not bump schemaVersion); references ≤ 40 lines, SKILL.md < 100 lines; each new script needs its `allowed-tools` line.
- **Tech stack:** Node.js CommonJS scripts on `lib/cli.js`, Markdown references and assets, `node:test`-style tests in `tests/` run by `npm test`.

## Success Metrics

- With no `.work/specs/` directory, every command behaves exactly as today (existing test suite passes unchanged).
- `/gps spec on` creates `.work/specs/`; `/gps spec` lists capabilities with requirement and scenario counts and traced/untraced scenarios; `/gps spec baseline [area]` drafts living specs from code, asks one approval from a summary, and commits them in a `chore(gps)` commit.
- `spec.js` validates OpenSpec syntax (requirement has SHALL/MUST and ≥ 1 scenario with WHEN and THEN; unique requirement names per capability; a new capability has a Purpose) and merges ADDED, MODIFIED, REMOVED and RENAMED requirements by name, refusing a MODIFIED/REMOVED/RENAMED target that does not exist or an ADDED name that already exists; covered by unit tests including a fuzz/round-trip case.
- In spec mode, a Standard/High-risk grill saves a spec delta (or an explicit "No spec change" with a reason) through `write-apply`, which refuses a malformed delta without writing anything.
- The plan checker flags a delta scenario no ticket's Acceptance Criteria name; implementer and reviewers receive the delta and the touched capabilities' current living specs; the reviewers check the diff against the named scenarios.
- A delta can be amended during ship through `spec.js` (recorded with `recordEvent`); the references say wording fixes are the agent's and a change to agreed behavior is one user question.
- `finish.js` refuses while a delta scenario is named by no Done ticket (planned sessions), re-validates the delta against the current base, merges it into `.work/specs/` on the session branch and commits it with the session's `.work/` commit.
- Small work in spec mode writes a tiny MODIFIED/REMOVED delta only when it alters an existing requirement, merged at its finish.
- `/gps status` (text and additive `--json` field) shows the session's delta counts per capability.
- Docs updated: `docs/decisions/0023`, `docs/WORK-DIR.md` (`.work/specs/`), `docs/STATUS-JSON.md`, README section with the OpenSpec mapping, router table row, help.

## Architecture & Approach

- **Living specs:** `.work/specs/<capability>/spec.md` in OpenSpec syntax (`# <Capability>`, `## Purpose`, `## Requirements`, `### Requirement: <name>` with SHALL/MUST text, `#### Scenario: <name>` with `- WHEN` / `- THEN` (optional GIVEN/AND) bullets). Spec mode is on exactly when `.work/specs/` exists. `.work/specs/` joins `GPS_WORK_PATHS`.
- **Spec delta:** per session, one file per touched capability in the session directory (e.g. `01-grill/spec/<capability>.md`) with `## ADDED Requirements`, `## MODIFIED Requirements` (full replacement), `## REMOVED Requirements` (name + reason), `## RENAMED Requirements` (FROM/TO), and `## Purpose` for a new capability. The grill payload carries it in a separated block (like the ticket separator) parsed by `write-apply`; "No spec change: <reason>" is the explicit empty form.
- **`spec.js`** (one script, subcommands; parsing/merging in a `lib/spec.js` helper): `list` (capabilities, counts, scenario traces found by searching tracked files for `scenario: <capability>/<name>`), `on`, `validate` (living specs and/or a session delta), `amend` (replace the session delta from a payload, validated, recorded), `merge` (used by finish), `coverage` (delta scenarios vs Done tickets' Acceptance Criteria), `baseline` commit step. Throws `GpsError` with a hint; `--json` for each.
- **Grill:** `domain-doc.js where` (or the start reference) also lists the living specs; the grill reads the capabilities the request touches, asks only what they leave open, and shows the drafted delta in the one design approval. Bug reports (`--issue`): the expected result becomes an ADDED scenario when no requirement covers it; none when the spec already covers it.
- **Plan:** ticket Acceptance Criteria name the scenarios they cover (`<capability>/<scenario>`); plan-checker brief adds a scenario-coverage check.
- **Ship:** role-session-context (or the dispatch prompt) passes the delta path and the touched capabilities' living spec paths; implementer brief: "Read the ticket", respect current requirements, name the scenario in new tests (optional trace); reviewer and branch-reviewer briefs: check the diff against named scenarios and existing requirements. Spec mismatch found in ship → parent amends via `spec.js amend`; behavior change → one user question.
- **Finish:** `finish.js` runs coverage (refuse with list, planned sessions only), re-validates the delta against the current living specs, merges, and includes `.work/specs/` in the session's `.work/` commit before push/PR.
- **Status:** `status.js` text line `spec: +A ~M -R →N (<capabilities>)` and an additive `spec` field in `--json`.
- **Command:** `/gps spec [on|baseline [area]]` → `references/spec.md`; router table row; `/gps init` mentions `/gps spec on` in one line. Baseline: agent explores the area (read-only), drafts specs, shows a one-screen summary, asks once, writes through `spec.js` and commits in a `chore(gps)` commit outside any session.

## Assumptions & Trade-offs

- Not using the OpenSpec CLI or skills, no `openspec/` directory, no proposal/design/tasks files: the resume, its Architecture section, the tickets, and finish + INDEX.md play those roles; the same syntax keeps `.work/specs/` portable to `openspec/specs/` by copy.
- No separate spec approval gate; no scenario-to-test mandate (traces are optional and reported); no `/gps spec off` (delete `.work/specs/`); no detection of drift from commits made outside gps (re-run `/gps spec baseline <area>`).
- Two parallel sessions modifying the same requirement conflict in git at PR merge; resolved like any conflict. Finish re-validates against the current base to catch a moved target.
- Requirement identity is its exact name, as in OpenSpec.
- Small work stays Small; its tiny delta is not coverage-checked (no tickets) and rides its single commit.

## Open Questions

None.

## Notes

- Recorded: ADR 0003 in `.work/adr/` (living specs in `.work/specs` in OpenSpec syntax, merged by a gps script); glossary terms Living spec, Capability, Spec delta, Requirement, Scenario, Spec baseline, Scenario trace.
- OpenSpec reference read 2026-12-11 (docs for 2.x): delta sections ADDED/MODIFIED/REMOVED/RENAMED, matching by exact header text, ≥ 1 scenario per requirement, CLI needs Node ≥ 22.20.
- Unrelated uncommitted changes were in the tree at start (`Estimated effort` removal in `skills/gps/assets/02-plan.md`, `tests/write-apply.test.js`, `tests/write-prepare.test.js`); left untouched.
- Once shipped, this repo can dogfood it with `/gps spec on` and a baseline of gps's own behavior.
