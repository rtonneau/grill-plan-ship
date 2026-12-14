# Implementation Plan

**Session:** spec-map
**Date:** 2026-12-14T14:11:26.507Z

## Strategy

Build the deterministic parts first, then the role, then the instructions that use both. `spec.js map` gains its read-only signals view, then the `--from` path that validates rows, saves the dated `.work/specs/MAP.md` and shows its age in the list view. The `spec-mapper` role follows, with the session-less area handling made generic so it does not depend on scout. The references, the start nudge and the docs come last, once every command they name exists.

## Tickets Overview

- **Ticket 1:** `spec.js map` prints the signals (existing capabilities, per-directory files, tests and churn, seed and Idea names), read-only.
- **Ticket 2:** `spec.js map --from <entries.json>` validates the rows, prints the ranked map with next commands, and in spec mode saves and commits the dated `.work/specs/MAP.md`; the list view shows the map's age.
- **Ticket 3:** the `spec-mapper` role (ROLES entry, brief, agent definition) and generic session-less area dispatch, independent of scout.
- **Ticket 4:** `/gps spec map` in the reference, the start nudge, the command table and registry, README, decision 0024.

## Sequencing Rationale

Ticket 2 extends the subcommand ticket 1 creates and reuses its capability reading. Ticket 3 is independent of 1 and 2 but must land before ticket 4, whose reference names `--role spec-mapper` and `spec.js map --from`; `tests/skill.test.js` checks the references against the scripts and roles that exist.

## Risks & Mitigation

- **Risk:** renaming the scout-named area handling breaks `/gps scout` dispatch. → **Mitigation:** the existing scout assertions in `tests/dispatch-prompt.test.js` stay and must pass unchanged, apart from the wording of generic error messages.
- **Risk:** writing `MAP.md` turns spec mode on by creating `.work/specs/`. → **Mitigation:** `--from` writes nothing when spec mode is off; a test asserts the folder is absent afterwards.
- **Risk:** `MAP.md` is read as a capability. → **Mitigation:** a test lists specs with a saved map and asserts the capability count is unchanged.
- **Risk:** `references/spec.md` grows past 40 lines. → **Mitigation:** the map steps are written as short lines; `tests/skill.test.js` and `check-skill-size.js` run in ticket 4.

## Assumptions

- Churn counts commits over the last 180 days; areas are directories up to two levels deep, excluding `.work/`.
- Idea names are the `*.md` files directly in `.work/idea/` whose frontmatter `status` is neither `promoted` nor `dropped` (`global/` ignored); seed slugs are the keys of the object in `.work/sessions/.pending-seeds.json`. Both are optional.
- The changelog fragment is written by `/gps finish` (`changelog-prepare.js`), not by a ticket.
- Spec mode is off in this repository: no ticket names a delta scenario.
