# Ticket 01: stepwise-enable-aidb

**Status:** ✅ Done

## Local Test Result

`node tests/config.test.js && node tests/lib/aidb.test.js`: both pass. `npm test`: 172/173 at first; the failure was `skill.test.js` asking for `tests/lib/aidb-setup.test.js`. After adding it, `aidb-setup.test.js`, `skill.test.js` and `e2e.test.js` pass. Log: `.scratch/tests/2026-12-31__aidb-config-import/01-npm-test.log`.

## Review Notes

Inline, base 941b619aebbbae5038431f7c4830ab7e76ec2c65; the only change before it was the session record. Ticket review `risk`: the ticket was done inline and its automated Verification Step passed, so no reviewer was spawned. Checked against the criteria:
- The overview writes nothing and runs no aidb (tested). It shows `link`/`init`/`sync`/`commit` and a `Next:` line, and `--json` has `aidb.setup`.
- `--step link` is the old `--enable-aidb`, plus the ≥ 0.4.0 check in `enableAidb`.
- `--step init` refuses outside git and with an old aidb, saves `.scratch/aidb-setup.json` (dirtyBefore and synced), runs `init --repo` and relays its output. A second init keeps the first list.
- `--step sync`: a failure names the step to retry.
- `--step` without `--enable-aidb` and an unknown step exit 2. `--enable-aidb` with `--rescan` or `--enable-jev` also exits 2 (new: it now returns early).

Beyond Files to Touch: new `lib/aidb-setup.js`, because the steps need git, project-config and aidb-specs and `lib/aidb.js` must stay a leaf; `lib/git.js` now exports `repositoryRoot`; `tests/e2e.test.js` uses `--step link`; new `tests/lib/aidb-setup.test.js`. Setup commands run with `spawnSync` and a 300 s limit, so aidb's stderr is relayed too. The `commit` step is in STEPS and shows in the overview, but running it is refused until ticket 02.

## Blockers / Challenges

The stub's `--version` now prints `aidb 0.5.0-stub` (it was 0.0.0, which the version check refuses). `AIDB_STUB_FAIL` can name one command, so `--version` still answers while `sync` fails.

## Commits

- 9562eec feat: stepwise /gps config --enable-aidb with link, init and sync steps (ticket 01)

## Time Spent

7m (ticket-start.js to ticket-complete.js)
