# Ticket 01: live-check-script

**Status:** ✅ Done

## Local Test Result

Verification Step: `node tests/live/multi-dev-aidb.js --scenario 1 && npm test`. Live exit 0, then npm test exit 0 (174 tests, 174 pass, 0 fail). The live script does not appear in the npm test output: `tests/run.js` only collects `*.test.js`. Evidence is in `.scratch/tests/2027-01-01__multi-dev-aidb-merge-conflicts/evidence/` (`scenario-1.txt`, `npm-test.txt`, `scenario-2-3.json`).

Scenario 1 report as printed (aidb 0.5.0, node v22.14.0, run dir `.scratch/tests/2027-01-01__multi-dev-aidb-merge-conflicts/multi-dev-aidb-20270101T052829`):

```
Scenario 1: two clones, parallel sessions merged into main one after the other
  Link off: files more than one merged branch brought to main: .work/GLOSSARY.md
  Link on: files more than one merged branch brought to main: .work/GLOSSARY.md
  merge --no-ff:
    link off: .work/GLOSSARY.md (content, B (feat/b-feature), union)
    link on: .work/GLOSSARY.md (content, B (feat/b-feature), union)
    new with the link on: none
    aidb after A merged: ok [19 events = 10 in files + 9 commits; 0 duplicate line(s)]
    aidb after B merged: ok [34 events = 20 in files + 14 commits; 0 duplicate line(s)]
  merge --squash + commit:
    link off: .work/GLOSSARY.md (content, B (feat/b-feature), union)
    link on: .work/GLOSSARY.md (content, B (feat/b-feature), union)
    new with the link on: none
    aidb after A merged: ok [15 events = 10 in files + 5 commits; 0 duplicate line(s)]
    aidb after B merged: ok [26 events = 20 in files + 6 commits; 0 duplicate line(s)]
  rebase, then fast-forward:
    link off: .work/GLOSSARY.md (content, B (feat/b-feature), union)
    link on: .work/GLOSSARY.md (content, B (feat/b-feature), union)
    new with the link on: none
    aidb after A merged: ok [18 events = 10 in files + 8 commits; 0 duplicate line(s)]
    aidb after B merged: ok [32 events = 20 in files + 12 commits; 0 duplicate line(s)]

✅ No new conflict with the link on, and aidb read and counted every merge.
```

Scenario 1 in short: in every merge mode, with the link off and on, the only conflict is `.work/GLOSSARY.md`, a content conflict when B lands. It comes from the two glossary terms added on purpose. No conflict is new with the link on. Each developer's branch adds 3 new event files of its own, and no event file was left uncommitted after finish.

Also run (not part of the Verification Step): `node tests/live/multi-dev-aidb.js --scenario 2,3 --json`, exit 0, `ok: true`. In scenario 2 (merge --no-ff), `.work/GLOSSARY.md` conflicts with the link off and with it on, and nothing is new; aidb reads ok after both merges (19 = 10 + 9, then 35 = 21 + 14). In scenario 3, nothing conflicts with the link off or on: B's rebase onto main and both merges are clean. aidb reads ok (19 = 10 + 9, then 35 = 21 + 14).

Checked failure paths: with PATH=/usr/bin (no aidb), the script prints "❌ aidb is not on the PATH. Install aidb 0.5.0 or newer yourself (this script installs nothing), then re-run." and exits 2. `--scenario 5` prints a usage error and exits 2. The older-than-0.5.0 path was not run: that would need a fake aidb on PATH, which the safety rule rules out.

## Review Notes

Base commit: 764d9a2eead97617bcd58627d37c81bb7a779b78 (tree clean at start).

Checked against the Acceptance Criteria:
- Layout: each scenario and link mode gets its own folder `s<N>-<off|on>/` under `.scratch/tests/<current gps session>/multi-dev-aidb-<timestamp>/`, or under `--dir`. It holds `remote.git` (bare), clones `a` and `b`, scenario 2's single extra worktree `a-wt`, one merge clone `m-<mode>` per merge mode and one fresh check clone `chk-<mode>-<n>` per aidb check. The script checks `git rev-parse --show-toplevel` for every clone and worktree it makes. Before an aidb record or check, it checks that `aidb path` points inside that clone.
- AIDB_PATH: every aidb call the script makes, and every gps script it runs, gets a scratch AIDB_PATH (one per developer and per check, under the run's `aidb/`). A scratch fallback AIDB_PATH is also set for the whole process. GPS_*, GIT_*, AIDB_* and CLAUDE* of the caller's environment are dropped. git reads a scratch global config with no system config, so no signing, hooks or aliases of the user's apply. Identities are set per clone. The script checks `aidb --version` >= 0.5.0 and installs nothing. After the runs, the real per-user database (`%LOCALAPPDATA%/aidb/aidb.db`) still has its Dec 30 mtime, and this repo's `.work/aidb/events` holds the same files as before.
- Sessions: each session runs start, write-prepare/apply for the grill and the plan (through `tests/helpers.js`, which pulls in no `node:test`), ticket-start, ticket-complete with a code commit (`<ticket>.js`), a distinct glossary term, and finish. With the link on, two `aidb record decision` calls per session stand in for the agent. The link-on project ran `config.js --enable-aidb --step link|init|sync|commit` on main before the clones diverged. That setup runs `aidb init --repo` and sets `aidb.enabled`.
- Scenario 1 merges with `merge --no-ff`, `merge --squash` + commit, and rebase onto main then `merge --ff-only`. Scenario 2 runs session A in the clone's checkout and session A2 with `start.js --worktree --base main`. That is exactly the one extra worktree the first criterion names, and both sessions are merged. Scenario 3: A finishes and is merged, main is pushed; B fast-forwards its main, rebases the session branch (`rebase --autostash main`), records, completes the ticket, finishes and force-pushes, then B is merged.
- Report: for each scenario and merge mode, the conflicted paths of the link-off and link-on runs (status, which merge, resolution), the new ones, and the files that more than one merged branch brought to main. Conflicts are resolved by `git merge-file --union` of the index stages; for modify/delete the present side is kept. If that fails, the merge or rebase is aborted, and the run carries on.
- aidb check, on a fresh clone of main after each link-on merge:
  - every event line parses;
  - every event id at the merged branch tips is present;
  - `aidb sync` then `overview --json` succeed, and `events.count` equals the unique file event ids plus `git rev-list --count HEAD`. The formula was checked on a probe repo first;
  - each recorded decision is listed once in `decisionsInForce`, and `recall <token>` finds it exactly once.
- Exit codes: 0 with no new conflict and no aidb failure, 1 otherwise, 2 when the script cannot run. `--json` prints the whole result, which is also written to `result.json` in the run dir.
- npm test: `tests/live/multi-dev-aidb.js` is not a `*.test.js` file, so it does not run.

Changed after the first runs: "files more than one branch changed" used to be computed against `origin/main` after the merges. In scenario 3, where main is pushed, that listed nothing for A. It is now recorded before each merge, as the files the branch brings since its merge base with main.

Left for the parent or other tickets:
- Scenario 4 (purge/compact) is ticket 02.
- Scenarios 2 and 3 use only merge --no-ff; only scenario 1 runs the three modes.
- Limits: local git stands in for GitHub; merges are sequential, with no concurrent pushes.

## Blockers / Challenges

None. Findings:
- With a repo database, aidb 0.5.0 never created the per-user scratch databases, so the scratch `aidb/` folders stay empty.
- `overview` counts the commits from local.db as events. The count check therefore adds `rev-list --count HEAD` and reads from a fresh clone, so that earlier commits in a reused local.db cannot skew it.

## Commits

- 79fb1c1 test: live check of parallel gps sessions with the AIDB link on, merged three ways (ticket 01)

## Time Spent

14m (ticket-start.js to ticket-complete.js)
