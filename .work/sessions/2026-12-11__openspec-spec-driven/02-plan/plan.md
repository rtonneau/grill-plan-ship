# Implementation Plan

**Session:** openspec-spec-driven
**Date:** 2026-12-11T12:46:28.643Z
**Estimated effort:** 2 days

## Strategy

Build bottom-up: a pure `lib/spec.js` (parse, validate, merge OpenSpec-syntax specs and deltas) first, then the `spec.js` script and `/gps spec` command on top of it, then wire the delta into each phase in flow order: grill save (write-apply) and amend, plan/ship briefs and references, finish (coverage + merge), status. Docs and the decision record close it. Every ticket keeps the suite green, and spec mode stays inert unless `.work/specs/` exists, so each step is shippable on its own.

## Tickets Overview

- **Ticket 1:** `lib/spec.js`: parse/validate living specs and spec deltas in OpenSpec syntax and merge ADDED/MODIFIED/REMOVED/RENAMED by requirement name, with unit and fuzz tests.
- **Ticket 2:** `spec.js` script and `/gps spec [on|baseline [area]]` command: list (counts + scenario traces), on, validate, baseline write+commit; `.work/specs` joins `GPS_WORK_PATHS`.
- **Ticket 3:** Spec delta in the grill: `--- spec: <capability> ---` blocks or "No spec change" in the grill payload, validated and saved by write-apply; `spec.js amend`; start/write references read the living specs.
- **Ticket 4:** Plan and ship: briefs and references carry the delta and touched living specs; criteria name scenarios; plan checker and reviewers check scenario coverage; amend rule in ship.
- **Ticket 5:** Finish: coverage check (refuse uncovered scenarios), re-validate, idempotent merge into `.work/specs/`, INDEX.md and PR body mention the spec change; Small work's tiny delta merges too.
- **Ticket 6:** Status: text line and additive `spec` field in `status.js --json`, documented in `docs/STATUS-JSON.md`.
- **Ticket 7:** Docs: decision 0023, README section with the OpenSpec mapping, ARCHITECTURE and help touch-ups, `/gps init` one-line mention.

## Sequencing Rationale

Ticket 1 is the core every other ticket calls. Ticket 2 needs it and creates the command and `.work/specs` path so later tickets have a spec mode to test against. Ticket 3 produces session deltas, which ticket 4 (briefs) and ticket 5 (finish) consume. Ticket 6 only reads deltas and can follow 3, but placing it after finish keeps the status line's counts aligned with the final delta storage. Docs last, once names and flags are settled.

## Risks & Mitigation

- **Risk:** Parsing Markdown by hand mis-handles fenced code, trailing spaces or CRLF and corrupts a living spec on merge. → **Mitigation:** reuse `fenceTracker`/`toLines`, round-trip fuzz test (parse → render → parse is stable), merge writes with an atomic replace and refuses rather than guesses.
- **Risk:** finish re-run after a partial merge applies the delta twice (ADDED already exists). → **Mitigation:** record a `spec_merged` event after writing and skip the merge when it is present; covered by a finish-recovery test.
- **Risk:** references grow past the 40-line limit (ship.md is at 38). → **Mitigation:** keep additions to one or two lines per reference, move detail into `references/spec.md` and the role briefs; run `node tests/check-skill-size.js --max 200` and the reference length test.
- **Risk:** Non-spec projects change behavior. → **Mitigation:** every new path is gated on `.work/specs/` existing; the existing suite must pass unchanged, plus an explicit test that a project without it gets no spec prompts, fields or refusals.

## Assumptions

- OpenSpec syntax as read on 2026-12-11 (2.x docs): `### Requirement:`, `#### Scenario:`, WHEN/THEN bullets, delta sections ADDED/MODIFIED/REMOVED/RENAMED; RENAMED written as `- FROM: \`### Requirement: Old\`` / `- TO: \`### Requirement: New\`` lines.
- A scenario is referenced as `<capability>/<scenario name>` in Acceptance Criteria and in optional test traces (`scenario: <capability>/<scenario name>`).
- The unrelated uncommitted `Estimated effort` change in the tree is committed or set aside by the user before ship.
