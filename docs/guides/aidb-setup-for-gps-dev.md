# Set up AIDB for grill-plan-ship development

This links the grill-plan-ship repository to [AIDB](https://github.com/rtonneau/AIDB) with a repo database. Claude Code sessions here then start with the AIDB overview, and the `aidb` tools are loaded. Each gps step is stored in AIDB and committed with gps's `chore(gps)` commits.

Walked through on 2026-12-30 · Windows 11, Git Bash, aidb 0.5.0, gps plugin 4.4.0.

## Before you start

- Install `aidb` 0.5.0 or newer and put it on the PATH. Check it with `aidb --version`. Steps work with 0.4.0, but storing living specs needs 0.5.0.
- Install the gps plugin, 4.4.0 or newer, which has the AIDB link (`claude plugin list`).
- Start on `main` with a clean tree.
- Choose where the memory lives:
  - **Per-user database** (`aidb init`): stays private on this machine.
  - **Repo database** (`aidb init --repo`): event files in `.work/aidb/events/` are committed. This repo is public, so once you push, everyone can read them. This guide uses the repo database.

## Steps

### 1. Create a branch

```bash
git switch -c chore/aidb-setup
```

**✅ You should see:** `Switched to a new branch 'chore/aidb-setup'`
**⚠️ If not:** if the branch already exists, run `git switch chore/aidb-setup`.

### 2. Connect AIDB to Claude Code, with a repo database

```bash
aidb init --repo
```

This creates `.claude/settings.json` (hooks) and `.mcp.json` (the `aidb` server). It adds an aidb block to `.claude/CLAUDE.md`, adds `.work/aidb/local.db*` to `.gitignore`, and adds `.work/aidb/events/*.jsonl -text -filter` to `.gitattributes`. It also writes `.work/aidb/format` and imports the gps sessions from `.work/sessions` into `.work/aidb/events/`.

Before you commit, review what was imported, because it becomes public on push. Look for local paths, for example:

```bash
grep -o -i -E '.{30}([A-Z]:(\\\\|/)|\\\\Users|/Users/|/home/).{50}' .work/aidb/events/*.jsonl
```

**✅ You should see:** `Imported from .work/sessions: gps steps: …, decisions from designs: …`, and the grep finds nothing except public GitHub URLs.
**⚠️ If not:** if a private text got in, remove it with `aidb purge <id> --yes` before the first commit.

### 3. Turn on the gps link

In Claude Code, run `/gps config --enable-aidb` and answer yes to the `link` step only (step 2 already did `init`). It runs `config.js --enable-aidb --step link`.

**✅ You should see:** `✅ aidb.enabled = true (aidb found: aidb 0.5.0)`
**⚠️ If not:** if it refuses because `aidb` is not installed, put `aidb` on the PATH of the shell that starts the agent.

With a repo database you don't need `aidb gps import`: step 2 already imported the sessions. With a per-user database, run it once now.

### 4. Restart Claude Code and approve the server

Start a new Claude Code session in the repository. When Claude Code asks about the project MCP server **aidb**, approve it.

**✅ You should see:** the session starts with the overview (`# github.com/rtonneau/grill-plan-ship`, the number of events, the decisions in force), and `/mcp` lists **aidb**.
**⚠️ If not:** if the server was declined earlier, enable **aidb** in `/mcp`.

### 5. Commit, push and open a PR

```bash
git add .claude/CLAUDE.md .claude/settings.json .mcp.json .gitattributes .gitignore .work/gps-config.json .work/aidb
git commit -m "chore: link grill-plan-ship to AIDB with a repo database"
git push -u origin chore/aidb-setup
gh pr create --base main
```

Anything recorded with `aidb record` after the commit goes into a new event file, so commit that file too.

**✅ You should see:** a clean `git status` and the PR link.
**⚠️ If not:** if the push is rejected, check `gh auth status` and your SSH key.

## Check that it works

```bash
aidb path              # → <repo>\.work\aidb\local.db  (the repo database)
aidb overview          # → events from the imported gps sessions
aidb recall aidb       # → the gps AIDB-link decisions
```

## Notes

- Once pushed, everything recorded in AIDB from this repo is public. Put text that must not be saved between `<private>` and `</private>`.
- The hooks and `.mcp.json` call `aidb` by name, so a checkout without `aidb` on the PATH gets hook errors at session start.
- After you install a newer aidb, run `aidb init` again to get its new hooks. On Windows, close Claude Code sessions first.
- To leave the repo database: remove `.work/aidb` from git, remove its `.gitignore` and `.gitattributes` lines, and commit. `aidb init --undo` only disconnects Claude Code.
- To turn the gps link off, set `aidb.enabled` to `false` in `.work/gps-config.json`.
- The first run: [PR #77](https://github.com/rtonneau/grill-plan-ship/pull/77).

## Sources

- AIDB README: `${DEV_DIR}/RUST/AIDB/README.md` ("Connect it to Claude Code", "Keep the memory in the repository")
- `aidb --help`, `aidb init --help`, `aidb gps --help` (aidb 0.5.0)
- [docs/CONFIGURATION.md § AIDB](../CONFIGURATION.md#aidb-optional), [docs/SECURITY.md § AIDB](../SECURITY.md#aidb)
- [Decision 0026](../decisions/0026-gps-commits-aidb-event-files.md), [Decision 0027](../decisions/0027-spec-files-are-the-original-aidb-holds-a-copy.md)
