# 0026: gps commits AIDB's event files

_Recorded 2026-12-29. Amends [0002](0002-gps-commits-only-its-own-work-paths.md)._

## Context

With the AIDB link on (`aidb.enabled`), every recorded step is sent to `aidb gps record`. In a project with a repository database, AIDB writes an event file under `.work/aidb/events/` for each one. gps's own git checks ignore `.work/`, but `/gps release` requires a clean tree, so those files were left to the user after every step. The memory should also travel with the session branch.

## Decision

With the link on, `commitWorkDir` also stages and commits `.work/aidb/events` (`AIDB_EVENTS_PATH`) in the same `chore(gps)` commit as gps's own paths, when it exists and is not git-ignored. With the link off the commit is unchanged. Nothing else under `.work/aidb/` is staged. The path is not added to `GPS_WORK_PATHS`: gps does not own it and never writes there. [docs/WORK-DIR.md](../WORK-DIR.md) states the exception.

## Why

- **The user commits them** would keep 0002 intact, but every session would end with a dirty tree that blocks `/gps release`, and the events could stay behind when the branch is merged.
- **AIDB commits them** would need AIDB to make Git commits in the middle of gps's writes: a second writer to the branch, with its own rules for hooks and staged files, and a change to AIDB.

## Consequences

- gps commits files another tool wrote, only in this one folder and only with the link on. That includes the decisions and notes an agent recorded with `aidb` during the session, not only gps's steps.
- AIDB starts a new event file after each commit, so branches do not conflict.

## Amendment (2026-12-29): the format file

The same commits also take `.work/aidb/format` (`AIDB_FORMAT_PATH`) when it exists and is not git-ignored. AIDB raises its number when it first stores a requirement ([0027](0027-spec-files-are-the-original-aidb-holds-a-copy.md)), and event lines of the new format must be in the same commit as the number that says how to read them. Left to the user, it kept the tree dirty after finish, which blocks `/gps release`.
