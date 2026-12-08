# Ticket 04: seeded-fuzz-tests

**Status:** ✅ Done

## Local Test Result

- `npm test`: 163 tests pass (the 7 new fuzz files included; the fuzz files add about 1.3 s at the default 200 runs).
- `GPS_FUZZ_SEED=12345 GPS_FUZZ_RUNS=2000 node --test tests/fuzz/semver.test.js`: 4 pass, 0 fail; each test prints `fuzz "<name>": seed 12345, 2000 runs` as a diagnostic (saved in .scratch/tests/2026-12-08__fewer-reviews-nightly-ci/evidence/ticket-04-semver-seed12345.txt).
- Extra: all fuzz files re-run at 2000 to 5000 runs with seeds 1 to 13, 22, 33, 44, 55 with no failure (after the two fixes below).

## Review Notes

Parent: base 8f6ddbff94bb53896abd488571e5cd755ebca5df; pre-existing changes: only this session's .work/ files (gps-owned). Recovery count 0.

- AC1: `tests/fuzz/fuzz-helpers.js` has mulberry32, an Rng, string generators (unicode, CRLF, markdown punctuation, lone surrogates), mutate/truncate/corrupt, `gpsOutcome` (only GpsError/UsageError are tolerated) and `fuzzTest`/`forAll`. Seed from GPS_FUZZ_SEED (default 20260101; non-numeric text is hashed), runs from GPS_FUZZ_RUNS (default 200). Every fuzzTest calls `t.diagnostic` with seed and runs; a failure message holds the label, seed, run index and the input. Each property has its own stream (seed xor hash of its label).
- AC2: new files in tests/fuzz: semver, changelog-fragments, commit-log, ticket-model, write-payload, templates, config-readers (project gps-config.json via readConfig and the settings readers; session config via resolveSession, listUnfinishedSessions, resolveCurrentPointer). Properties are the ones the ticket names. File-backed properties draw half the runs (min 25).
- AC3, bugs found and fixed with regression cases: (1) `parseVersion` accepted digit runs past 2^53 (or Infinity) that no longer format back to the same text; it now returns null (tests/lib/semver.test.js). (2) `parseFragment` dropped a fragment reason holding U+2028/U+2029 because `.` does not match them; the front matter regex now excludes only a line feed (tests/lib/changelog-fragments.test.js).
- Property limits chosen after reading the code, not bugs: completeLog is checked for idempotence only on well-formed logs (damaged logs, stray CRs or a Status line inside the Commits section settle over several passes); completeLog with an empty commit list adds a blank line per pass, unreachable from ticket-complete.js, so the generator always gives at least one commit.
- AC4: tests/run.js already finds *.test.js recursively; unchanged. Runtime grows by about 1.3 s.
- Unverified: Node 20 and 22 (only Node 25.6.1 is installed here); t.diagnostic exists there but the default-reporter display was not seen.

Parent review round 1: independent reviewer (opus, high), base 8f6ddbff94bb53896abd488571e5cd755ebca5df, stable diff (lib fixes in semver.js and changelog-fragments.js touch delivery). Findings: P3 changelog-fragments.test.js:94 listFragments hard-coded runs 50 (ignores GPS_FUZZ_RUNS) - accepted; P3 commit-log.test.js:40 dead rng.subset ternary - accepted. Gaps: Node 20/22 diagnostic display unverified (CI matrix will run it); full npm test not re-run by reviewer.

Correction pass 1 (recovery count 1, parent inline): fileRuns moved to fuzz-helpers.js and used by config-readers and changelog-fragments; dead ternary dropped. Parent re-ran npm test 163/163 pass and fuzz files at seed 4242 / 300 runs 15/15 pass.

Re-review round 2: independent reviewer (sonnet, medium), same base, stable diff: no findings. Accepted: all Acceptance Criteria met; the two lib bugs found by fuzzing are fixed with regression cases. Node 20/22 check left to PR CI.

## Blockers / Challenges

None blocking. Authoring note: the tool I wrote files with turned Unicode escapes for U+2028/U+2029 into raw characters, which broke regex literals; the fuzz files now hold only escape sequences (checked by a node script) and the specific regression cases build those characters with String.fromCharCode.

## Commits

- 0c02c4e test: seeded fuzz tests for the parsers; fix two parser bugs they found (ticket 04)

## Time Spent

19m (ticket-start.js to ticket-complete.js)
