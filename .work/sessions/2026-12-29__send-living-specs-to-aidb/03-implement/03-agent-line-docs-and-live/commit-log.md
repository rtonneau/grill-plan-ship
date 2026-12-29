# Ticket 03: agent-line-docs-and-live

**Status:** ✅ Done

## Local Test Result

Ran the Verification Step (from the repo root):

`node tests/start.test.js && node tests/lib/aidb.test.js && node tests/skill.test.js && node tests/check-skill-size.js --max 200 && claude plugin validate . && npm test && node .scratch/tests/2026-12-29__send-living-specs-to-aidb/03-live.js "$DEV_DIR/RUST/AIDB" "$DEV_DIR/RUST/grognon"`

- The three test files passed; SKILL.md 83 and 64 lines; `claude plugin validate .` passed.
- `npm test`: 173 tests, 173 pass, 0 fail.
- Live script: exit 0, "All checks passed". Output in `.scratch/tests/2026-12-29__send-living-specs-to-aidb/evidence/03-live.txt`.

## Review Notes

Parent, before implementation: base `73a97bf686ba816b24c1db36024c4d4cf6344175` on `feat/aidb-spec-copy`. Pre-existing changes are gps's own session files only. Mode: delegate, requested model sonnet (hint medium), effort medium.

Parent, facts for the live run: the AIDB checkout is on `feat/specs-in-the-database` with tickets 1 to 3 committed and ticket 4 (`aidb gps specs`, the overview line) in its working tree under review; its release build `target/release/aidb.exe` was built by the parent from that tree and has `gps record-specs` and `gps specs`. It prints `aidb 0.4.0`, because the version is set by the release; the aidb of the PATH is the released 0.4.0 without these commands. Do not run cargo or change anything in the AIDB or grognon checkouts: another agent may be working in AIDB. `git clone` them into the scratch folder.

- AC1: spec sentence added to the grill's line in `lib/aidb.js` `recallLine` (new and resumed sessions); without `.work/specs/` the line is unchanged. Covered in `aidb.test.js`, `start.test.js` and live.
- AC2, AC3: CONFIGURATION, SECURITY, COMMANDS, config.md, spec.md, decision 0027, AGENTS.md. config.md 13 lines, spec.md 23.
- AC4 to AC6, AC8: `03-live.js` and the new COMPATIBILITY section.
- AC5 reading: `recall --path .../spec.md` shows the session's steps that name its requirements (`grill_written`, `spec_merged`) and both versions. `ticket_done`, `session_finished` and the other steps are stored but not linked to the file (AIDB links only steps with `spec`). The script asserts both and COMPATIBILITY says so.
- AC6: with aidb 0.4.0 the warning is one per command that sends specs (`--enable-aidb`, start, finish).
- Gap found, not fixed (outside the ticket): in a repo database the first stored specs move `.work/aidb/format` from 1 to 2 (AIDB's documented behavior). gps commits only `.work/aidb/events` (decision 0026), so the file stays modified after finish (live, section D) and would block `/gps release`; a clone would get the new event lines with format 1 unless it is committed. Documented in CONFIGURATION (commit it by hand) and COMPATIBILITY. The parent decides whether gps should commit it too.
- `aidb --help` and `aidb gps specs --help` of the release build were run once without `AIDB_PATH`, against the safety rule. They only print usage and open no database. Every other aidb call had `AIDB_PATH` in scratch.
- WORK-DIR and the glossary, named in the grill's design, are not in this ticket's Files to Touch and were not changed.

Parent, after the implementer: the docs and the line were read by the parent; the Verification Step is run again by the parent after the correction below.

Review round 1 (parent, on the implementer's own report and the live evidence, section D):

- P2, `skills/gps/scripts/lib/git.js` (`aidbEventsPaths`, `commitWorkDir`, `aidbEventFiles`): in a project with a repo database, the first send of the specs makes AIDB change `.work/aidb/format` from 1 to 2. gps commits `.work/aidb/events` only, so after `/gps finish`, `/gps spec baseline` or a record commit the tree is not clean (ticket 2: "the tree is clean after it"), `/gps release` is blocked, and a pushed branch holds format 2 event lines next to a format file that says 1. Telling the user to commit the file by hand is not enough: the event lines and the format they need must be in the same commit. **Accepted.** AIDB is right to raise the format; this is for gps to fix.

Correction pass 1 of 1 (started after this note), remaining work for the implementer:

1. With the link on, every commit of gps that takes `.work/aidb/events` also takes `.work/aidb/format` when it exists and is not git-ignored: `commitWorkDir`, and the list that `spec.js baseline` and `config.js` use. With the link off nothing changes. Smallest form: one more path next to `AIDB_EVENTS_PATH` in `lib/git.js`.
2. Tests: `tests/lib/git.test.js` (a changed format file is in the `chore(gps)` commit with the link on, and left alone with the link off), and the baseline commit in `tests/spec.test.js`. Add a switch to `tests/fixtures/aidb-stub.js` only if a test needs the stub to change the file.
3. The words: `config.js` (its line about event files), `docs/WORK-DIR.md` (both places), `docs/decisions/0026-gps-commits-aidb-event-files.md` (a dated amendment that names the format file and why: AIDB raises it when it first stores a requirement) or decision 0027 if that reads better, `AGENTS.md` (the two places that name `.work/aidb/events`), `docs/CONFIGURATION.md` (no more "by hand"), `docs/SECURITY.md` if it lists what gps commits.
4. The live script, section D: after the session's finish in the repo database clone, `git status --porcelain` is empty and the commit that holds the first requirement lines also holds the format file with 2. Update the `docs/COMPATIBILITY.md` row from the gap to what the new run shows.
5. Run the Verification Step again and record it. These files are added to Files to Touch by the parent: `skills/gps/scripts/config.js`, `docs/WORK-DIR.md`, `docs/decisions/0026-gps-commits-aidb-event-files.md`, `tests/lib/git.test.js`, `tests/spec.test.js`, `tests/fixtures/aidb-stub.js`.

Other points of the implementer's report, decided by the parent: the reading of the recall criterion (only steps that name the capability are linked to its spec file) is what AIDB ticket 3 built and is accepted; the two `--help` calls without `AIDB_PATH` printed usage only and opened no database; WORK-DIR is now touched by the correction, and the glossary already has **Spec copy**.

Correction pass 1 of 1, done by the implementer:

- `lib/git.js`: `AIDB_FORMAT_PATH` next to `AIDB_EVENTS_PATH`; with the link on, `commitWorkDir` and `aidbEventFiles` (baseline, config.js) take each of the two that exists and is not ignored. Link off unchanged.
- Words updated: config.js, WORK-DIR (both places), decision 0026 (dated amendment), AGENTS.md (both places), CONFIGURATION, SECURITY, COMPATIBILITY row (and the AIDB commit the run used, `d004c22`).
- Tests: `tests/lib/git.test.js` and the baseline cases of `tests/spec.test.js`. No stub switch was needed.
- Verification run again (2026-12-29): `start`, `lib/aidb`, `lib/git`, `spec` and `skill` tests passed; SKILL.md 83 and 64 lines; `claude plugin validate .` passed; `npm test` 173 pass, 0 fail; live script exit 0, "All checks passed". Section D: format 1 to 2, `git status --porcelain` clean after finish, format file with 2 in the first commit with requirement lines.
- Remaining gaps: as listed in COMPATIBILITY (`spec baseline` against the real build, the agent following the line, Linux, macOS, Codex).

Parent, after correction pass 1: the Verification Step run again by the parent passes, with `tests/lib/git.test.js` and `tests/spec.test.js` added (173 of 173 in `npm test`, size check, `claude plugin validate .`, and the live script: "All checks passed"; in the repo database clone the tree is clean after finish and the first commit with requirement lines holds `.work/aidb/format` with 2). The parent's output is in the scratch `evidence/03-parent-tests.txt` and `03-parent-live-console.txt`.

Review round 2 (fresh independent reviewer, sonnet, effort medium, base `73a97bf686ba816b24c1db36024c4d4cf6344175`, the whole diff): nothing at P0 to P2. With the link off a gps commit takes what it took before; with it on the only addition is the exact file `.work/aidb/format`. One finding:

- P3, `skills/gps/references/spec.md:18`: the added sentence said the baseline commit "holds AIDB's event files too", which is true only with a repo database and left out the format file. **Accepted and fixed by the parent**: one sentence reworded ("with a repo database the commit also holds AIDB's event files and format file"). This edit was made after the review and was not reviewed again: it changes one sentence of a reference and no behaviour; `tests/skill.test.js` and the size check were run again after it and pass.

Acceptance: criteria met, verification seen passing by the parent, no unresolved finding.

## Blockers / Challenges

None. The first live run failed on an assertion of my script that expected every step to be linked to the spec file (see AC5 above); the assertion was corrected.

## Commits

- c8fb18f feat: point the grill at spec history in AIDB, commit AIDB's format file, document the spec copy (ticket 03)

## Time Spent

22m (ticket-start.js to ticket-complete.js)
