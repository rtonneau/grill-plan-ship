# Session: multi-dev-aidb-merge-conflicts

**Date:** 2027-01-01T04:25:56.389Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

Check, with live evidence, that a project driven by several developers with gps and the AIDB link on (repo database from `aidb init --repo`) gets no merge conflicts that it would not get with the link off. This session measures and reports: it fixes nothing.

## Context & Constraints

- **Current behavior:** AIDB writes events to `.work/aidb/events/<random id>.jsonl` and starts a new file after each commit; its README says branches only add files, so merge, rebase and squash never conflict, except after `purge` and `compact`. gps commits `.work/aidb/events` and `.work/aidb/format` in its `chore(gps)` commits with the link on (decision 0026). Without AIDB, gps's shared files (glossary, ADR numbers, living specs, `gps-config.json`) can already conflict between parallel sessions, accepted by decision 0017; changelog fragments and the session pointer are designed not to.
- **Pain point:** nobody has run two developers' parallel gps sessions with the link on and merged them, so the "no new conflicts" claim has no live evidence.
- **Dependencies:** aidb 0.5.0 on PATH (released; never install an unreleased aidb on PATH), always with a scratch `AIDB_PATH`; the gps scripts of this checkout; git worktrees (decision 0017).
- **Tech stack:** Node.js built-ins, git, aidb CLI.

## Success Metrics

- `tests/live/multi-dev-aidb.js` runs by hand, builds everything under `.scratch/`, never touches the real AIDB database, and is skipped by `npm test` and CI (not a `*.test.js` file).
- Each scenario runs with the link off (baseline) and on, and the script prints per scenario and merge mode which paths conflicted in each run and which conflicts are new.
- After each merge with the link on, aidb reads the files without error, `recall` finds both developers' decisions, and each event counts once.
- `docs/COMPATIBILITY.md` has a live entry with the versions, scenarios, result and limits; every new conflict found is an AIDB `problem` and is listed in INDEX.md.

## Architecture & Approach

- **New conflict:** a git conflict (content, add/add, rename, modify/delete) present with the link on and absent in the same scenario with it off; or, after a merge, aidb refusing to read its files, or losing or duplicating events.
- **Driver:** a Node script drives the gps scripts (start, write, plan, tickets, finish) in each clone, and `aidb record` calls stand in for the agent's MCP records. Local bare remote, two clones, one extra worktree.
- **Scenarios:** (1) two clones, parallel sessions merged into main one after the other, with merge commit, squash and rebase-then-fast-forward (a local emulation of GitHub's three buttons); (2) one developer, two parallel sessions with `--worktree`; (3) pull main mid-session, rebase, keep recording; (4) purge on two branches and compact in two clones: outcome matches AIDB's README, and gps's commits still work after.
- **Output:** a live entry in `docs/COMPATIBILITY.md`; AIDB `problem` records and the INDEX.md list for findings.

## Assumptions & Trade-offs

- GitHub's merges are emulated with local git; GitHub runs the same merge machinery, but this is not GitHub evidence.
- The agent's judgment is not exercised: the script stands in for it.
- Not in scope: conflicts gps has without AIDB (glossary, ADR numbering, specs), which are only measured as the baseline; fixes of any finding; filing issues.

## Open Questions

None.

## Notes

**Spec:** No spec change: this adds a manual check and changes no behavior.
