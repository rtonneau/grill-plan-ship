# 0028: gps commits the AIDB setup

_Recorded 2026-12-31. Amends [0002](0002-gps-commits-only-its-own-work-paths.md), next to [0026](0026-gps-commits-aidb-event-files.md)._

## Context

`/gps config --enable-aidb` sets AIDB up one step at a time: `link`, `init` (`aidb init --repo`), `sync` and `commit`, and the agent asks the user before each one. `aidb init --repo` writes files outside gps's `.work/` paths: `.claude/settings.json`, `.mcp.json`, the CLAUDE.md note, `.gitignore`, `.gitattributes`, and the repo database under `.work/aidb/`. It also fills the repo database with the project's history and its past gps sessions. The user wanted gps to commit the result instead of being left with a dirty tree.

## Decision

The `commit` step commits, as `chore(gps): set up AIDB`, the files that `init` changed, AIDB's event and format files, and `.work/gps-config.json`. It does so only after the user has seen the list and said yes. Before it calls aidb, the `init` step records in `.scratch/aidb-setup.json` which of the files it may touch already had changes. The commit leaves those files out and names them for the user. It commits through `commitFiles`, so anything the user had staged stays out.

## Why

- **The user commits them** would keep 0002 intact. But the setup would end with files to sort by hand, including event files that the next `chore(gps)` commit takes anyway (0026).
- **Commit every file init may touch** is simpler, but it would commit the user's own changes to CLAUDE.md or `.gitignore` under gps's name.

## Consequences

- gps commits files outside `.work/`, but only in this step, after the user's yes, and only files that had no changes of the user's before `init` ran.
- The imported history is public once the branch is pushed. The `init` and `commit` questions say so, and the user reviews the events before pushing.
