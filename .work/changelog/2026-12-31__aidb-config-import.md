---
bump: minor
floor: minor
---
- `/gps config --enable-aidb` now sets AIDB up step by step, asking before each step: `link` turns `aidb.enabled` on; `init` runs `aidb init --repo` (Claude Code hooks, `.mcp.json`, a CLAUDE.md note, and a repo database holding the per-user history and the past gps sessions); `sync` adds the git commits; `commit` commits the setup as `chore(gps): set up AIDB` (decision 0028). On its own, `--enable-aidb` now only shows the steps and which are done; it no longer turns the link on.
- The `commit` step leaves out any file that had your changes before `init` ran and names it, and anything you had staged stays out of the commit. Run the overview first to see what it will commit.
- The AIDB setup needs aidb 0.4.0 or newer; `link` and `init` refuse an older one. `init` works in git repositories only.
- To send the living specs to AIDB again, run `/gps config --enable-aidb --step link`.
