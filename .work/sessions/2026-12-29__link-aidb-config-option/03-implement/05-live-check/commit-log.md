# Ticket 05: live-check

**Status:** ✅ Done

## Local Test Result

`cargo install --path D:\DEV\RUST\AIDB --locked` -> `Installed package aidb v0.4.0`; `aidb --version` -> `aidb 0.4.0` (in `D:\DEV\RUST\.cargo\bin`).

`node .scratch/tests/2026-12-29__link-aidb-config-option/05-live.js D:/DEV/AICODE/grill-plan-ship` -> `05-live: all checks passed`. Output in `evidence/05-live.txt`, the script in `evidence/05-live.js`. Each case is a throwaway git repository under the scratch dir, with `AIDB_PATH` on a scratch database:

- **A, per-user database:** `config.js --enable-aidb` -> `aidb.enabled = true (aidb found: aidb 0.4.0)`; `start.js` printed the `AIDB:` line; a session of 7 history events stored 7 steps and the decision `gps: Live link`; `aidb recall Live link` showed the decision first; `aidb gps import` -> `gps steps: 0, decisions from designs: 0, amended decisions: 0`.
- **B, repo database (`aidb init --repo`):** `git status --porcelain` empty after finish and after the import; `git log -- .work/aidb/events` shows 3 event files, added by `chore(gps): plan`, `chore(gps): ticket 01-one done` and `chore(gps): finish`; overview: 9 events (7 steps, the decision, and the initial commit that `init --repo` synced), no unfinished session; import -> 0 new.
- **C, `aidb` off the PATH:** `config.js` -> `aidb.enabled = true (aidb not found: not on the PATH)`; `--enable-aidb` in a fresh project -> exit 1; the session finished, each of the five commands that records an event printed the warning once.

`npm test` with `aidb` now on the PATH -> 172 pass, 0 fail (137 s).

## Review Notes

- **Base (parent):** aae77f454c13555ee81f20fac5cab8047b02006d on `feat/aidb-link`. Pre-existing changes: only gps session state under the session directory. Mode: inline (the ticket installs a program and opens a pull request in another repository).
- All six criteria met. No difference between the stub and the real `aidb` was found, so no script or test changed in this ticket.
- `docs/COMPATIBILITY.md` has the dated "AIDB link" section: six Live rows, one Fixture row, two NOT TESTED rows (an agent following the `AIDB:` line and the `allowed-tools` entry at run time; Linux, macOS, Codex).
- AIDB: `docs/gps.md` gets "Turn it on in gps" in https://github.com/rtonneau/AIDB/pull/4 (branch `docs/gps-link`), to merge after this change is released.
- Not fixed, AIDB side, seen in its source by the plan checker and not run here: `aidb gps import` appears to refuse a whole session whose `**Size:**` is not one of its three words, while gps now leaves such a size out of the step it sends.

## Blockers / Challenges

None

## Commits

- b1cc97d docs: Live validation of the AIDB link with aidb 0.4.0 in COMPATIBILITY (ticket 05)

## Time Spent

5m (ticket-start.js to ticket-complete.js)
