---
bump: patch
floor: patch
---
- A live check, `node tests/live/multi-dev-aidb.js`, shows that the AIDB link adds no merge conflicts when several developers run gps sessions in parallel (two clones, worktrees, a rebase, and merges by merge commit, squash or rebase). The result is in `docs/COMPATIBILITY.md`.
