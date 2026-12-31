# Session: aidb-config-import

**Date:** 2026-12-31T16:50:57.383Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

Linking a project to AIDB takes several manual commands that gps does not run: `/gps config --enable-aidb` only turns the link on. The user must also run `aidb init --repo` to add the Claude Code hooks, the MCP server and the repo database, and to import the past gps sessions. Then `aidb sync` adds the git history, and the files aidb wrote still have to be committed. gps should run the full setup from its config command, so that an existing repository and its earlier gps sessions end up in the database.

## Context & Constraints

- **Current behavior:** `config.js --enable-aidb` checks that `aidb` answers, writes `aidb.enabled: true` to `.work/gps-config.json` and, in spec mode, sends the living specs (`lib/aidb-specs.js`). It never runs `aidb init`, `aidb gps import` or `aidb sync`, and it writes no file outside `.work/`.
- **Pain point:** a new project gets the `AIDB:` lines but has no hooks, no MCP tools, no repo database and no history of its earlier sessions or commits until the user runs the aidb commands and commits the result by hand.
- **Dependencies:** aidb ≥ 0.4.0 (`init --repo` exists and runs `gps import`; spec sending keeps its own 0.5.0 message). All aidb calls stay in `lib/aidb.js` (`execFileSync`, argument array, `GPS_AIDB_BIN` override for tests). Decision 0002 (gps commits only its own `.work/` paths) gets a new exception; decision 0026 (gps commits `.work/aidb/events` and `.work/aidb/format`) stays. `commitFiles` in `lib/git.js` commits an exact file list.
- **Tech stack:** Node.js built-ins, CommonJS scripts on the `lib/cli.js` contract; tests with the aidb stub in throwaway repos.

## Success Metrics

- `config.js --enable-aidb` without `--step` changes nothing and prints the four steps (`link`, `init`, `sync`, `commit`), each marked done or pending, with the next step's command.
- `config.js --enable-aidb --step link` does what `--enable-aidb` does today (check aidb, set `aidb.enabled`, send specs in spec mode).
- `--step init` runs `aidb init --repo` and refuses outside a git repository or with aidb older than 0.4.0; `--step sync` runs `aidb sync`; a failed step names itself to retry and the reference stops there.
- `--step commit` shows the files, the number of imported events and aidb's count of entries naming a local folder, then commits as `chore(gps): set up AIDB` only the files `init` changed that had no changes before it ran; any other changed file is listed for the user.
- `references/config.md` makes the agent ask the user (host question rule) before each step, and the `init` question says that a repo database is public once pushed.
- Re-running the steps after setup is safe and adds nothing new; tests cover each step with the stub and a scratch `AIDB_PATH`, never the real database.

## Architecture & Approach

`/gps config --enable-aidb` becomes a stepwise setup, driven by the reference and run one step per script call:

1. **`link`**: the current behavior: `enableAidb` (aidb found, version ≥ 0.4.0), `aidb.enabled = true`, living specs sent in spec mode.
2. **`init`**: `aidb init --repo`, always a repo database. It writes `.claude/settings.json`, `.mcp.json`, the CLAUDE.md note, `.gitignore`, `.gitattributes` and `.work/aidb`, copies the per-user history, and imports the past gps sessions. Before the call, the script records which of the files `init` may touch already had changes, and saves that list under `.scratch/` so that `commit` can read it. Refused outside a git repository.
3. **`sync`**: `aidb sync` adds the git commits to the ignored `local.db`.
4. **`commit`**: shows what will be committed, then commits with `commitFiles` the files `init` changed that were clean before it ran, as `chore(gps): set up AIDB`. It lists the other changed files for the user to commit.

Without `--step`, the script prints the steps and which ones are already done: link done when `aidb.enabled` is true, init when `.work/aidb/format` exists and `.mcp.json` names aidb, commit when nothing aidb wrote is left uncommitted. `references/config.md` asks the user before each step and runs `--step <name>` on yes. The `init` question says that a repo database is public once pushed. The `commit` question comes after the summary. New aidb calls (`init --repo`, `sync`) are added to `lib/aidb.js`. Decision 0028 records the exception to 0002: gps commits the files of the AIDB setup.

## Assumptions & Trade-offs

- Always a repo database: no per-user option in gps. A user who wants a per-user database runs `aidb init` themselves and only `--step link`.
- `aidb init --repo` already runs `gps import`, so there is no separate import step. Running the steps again is safe because aidb copies only what is missing, and that is how a user gets the new hooks after upgrading aidb.
- gps commits files outside `.work/`, but only the ones aidb changed and that had no changes of the user's before `init` ran.
- `aidb init` connects Claude Code only. A Codex user gets the repo database and the `AIDB:` lines, and the hooks do nothing for them.
- Not done: undoing the setup (`aidb init --undo` stays manual), compacting, and purging events.

## Open Questions

None.

## Notes

The user asked for one command with a question before each step, a repo database every time, and gps committing the setup files. Tests must never touch the real AIDB database: they use the `GPS_AIDB_BIN` stub and a scratch `AIDB_PATH`. The live check goes in `docs/COMPATIBILITY.md` and is run in a disposable repo.
