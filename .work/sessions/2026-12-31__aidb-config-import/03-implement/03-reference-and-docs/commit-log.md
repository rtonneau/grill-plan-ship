# Ticket 03: reference-and-docs

**Status:** ✅ Done

## Local Test Result

`npm test`: 174 pass, 0 fail (log `.scratch/tests/2026-12-31__aidb-config-import/03-npm-test.log`). `node tests/check-skill-size.js --max 200`: SKILL.md 83 lines. `claude plugin validate .`: passed. Live run of the four steps with aidb 0.5.0 and a scratch `AIDB_PATH`, recorded in docs/COMPATIBILITY.md.

## Review Notes

Inline, base fe1a6768aa67933b5ae4d70b62a8aae47150b228. Ticket review `risk`: the work is docs and a reference, and the automated checks passed, so no reviewer was spawned.
- `references/config.md` (18 lines): the overview, then a question before each pending step. The init question says the history is public once pushed. Commit shows the overview's preview before asking. A no or a ❌ stops.
- CONFIGURATION, COMMANDS, WORK-DIR (`.scratch/aidb-setup.json` and the exception), SECURITY (the repo database is public and committed by the setup) and the gps-dev AIDB guide now describe the steps. The SKILL.md config row names `--enable-aidb`.
- The spec-send warning now says `--enable-aidb --step link`; the finish and start tests were updated to match.
- COMPATIBILITY records the live run.

Changelog fragment not written here: `/gps finish` writes it (changelog-prepare/apply), and a fragment written by hand would clash with that one. The live run also led to one wording fix in the overview's commit preview.

## Blockers / Challenges

None.

## Commits

- b7d00aa docs: the AIDB setup steps in the config reference and docs, with a live check (ticket 03)

## Time Spent

4m (ticket-start.js to ticket-complete.js)
