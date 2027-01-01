# Ticket 02: purge-compact-scenario

**Status:** ✅ Done

## Local Test Result

`node tests/live/multi-dev-aidb.js --scenario 4`: exit 1, 2 scenario 4 findings (below). The default run (all four scenarios) also exits 1 for those two findings only: no new conflict and no aidb read or count failure. `npm test`: 174 tests, 174 pass.

Output kept in `.scratch/tests/2027-01-01__multi-dev-aidb-merge-conflicts/evidence/` (`02-full-run.txt`, `02-npm-test.log`). Scenario 4 of the full run:

```text
Scenario 4: purge on two branches, compact in two clones (link on only, against AIDB's README)
  4a purge, neighbouring lines:
    README: a content conflict in .work/aidb/events/j0vkzggj.jsonl
    git: CONFLICT (content): Merge conflict in .work/aidb/events/j0vkzggj.jsonl
    matches the README: yes
    aidb refuses to read the conflicted file and names the line: ok (Error: <run>\s4-1\m\.work\aidb\events\j0vkzggj.jsonl, line 1, is not an event)
    both purged texts are gone from the merged files: ok
    gps's next chore(gps) commit takes the events: ok
    aidb after the merge: ok [12 events = 3 in files + 9 commits; 0 duplicate line(s)]
  4a purge, a line between them:
    README: a content conflict in .work/aidb/events/zdq7738n.jsonl
    git: merged without a conflict
    matches the README: NO
    both purged texts are gone from the merged files: ok
    gps's next chore(gps) commit takes the events: ok
    aidb after the merge: ok [12 events = 3 in files + 9 commits; 0 duplicate line(s)]
  4b compact, most events in one file (5 + 1):
    README: a rename conflict
    git: CONFLICT (rename/rename): .work/aidb/events/ecxbl9q3.jsonl renamed to .work/aidb/events/bh1cexgm.jsonl in HEAD and to .work/aidb/events/q4ovc3w2.jsonl in origin/main.
    matches the README: yes
    both compacted files are kept: ok (2 event file(s), 6 duplicate line(s))
    gps's next chore(gps) commit takes the events: ok
    aidb after the merge: ok [15 events = 6 in files + 9 commits; 6 duplicate line(s)]
  4b compact, files of the same size (1 + 1 + 1):
    README: a rename conflict
    git: merged without a conflict
    matches the README: NO
    both compacted files are kept: ok (2 event file(s), 3 duplicate line(s))
    gps's next chore(gps) commit takes the events: ok
    aidb after the merge: ok [13 events = 3 in files + 10 commits; 3 duplicate line(s)]

❌ 0 new conflict(s), 0 aidb read/count failure(s), 2 scenario 4 finding(s).
```

## Review Notes

Base commit: 9a7554275e4aba982c7c86f8450c560ef85638d1.

- 4a: conflict, aidb refusal naming the line, resolution by the `[purged]` lines, read and gps commit checked. It matches the README when the two purged events are on neighbouring lines. With an untouched line between them git merges without a conflict (finding; the merged file is correct, both texts stay purged).
- 4b: rename/rename, both files kept, events count once, gps commit succeeds. It matches the README when one old file holds most events (5 + 1). With files of the same size (1 + 1 + 1) git detects no rename and merges without a conflict (finding; both compacted files are there and events count once).
- Both findings are the README promising a conflict that git does not always raise; no data loss, read failure or failed commit was seen.
- Scenario 4 is link-on only; `--scenario 4` runs it alone and the default includes it.
- Every aidb call goes through `aidbRun` with a scratch `AIDB_PATH`; purge and compact run only in the throwaway clones, after `assertOwnAidb`.

## Blockers / Challenges

None. The first run reported a failed gps commit in every case: the check stopped after the grill step, which makes no `chore(gps)` commit. It now runs through the plan step, which does.

## Commits

- bc66aff test: purge and compact scenario in the multi-developer AIDB check (ticket 02)

## Time Spent

8m (ticket-start.js to ticket-complete.js)
