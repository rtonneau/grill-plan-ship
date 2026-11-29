# 0020: Headless ship is opt-in, with a checked auth mode

## Context

Ship ran a ticket inline or through the host's native spawn, so ticket work was always authenticated and billed like the parent session. Billing ticket work to Anthropic API credits needs a child process whose environment gps controls. In `claude -p`, an `ANTHROPIC_API_KEY` in the environment is always used, so an ambient key can change who pays without anyone noticing; cloud provider switches and `ANTHROPIC_AUTH_TOKEN` outrank it ([Claude Code authentication](https://code.claude.com/docs/en/authentication)).

## Decision

- **Opt-in only.** `--headless`, `--auth <subscription|api-key>` or `GPS_AUTH=api-key` make a ship headless; a flag wins over the variable. A typed `--inline` or `--delegate` wins over `GPS_AUTH` with a warning. Without opt-in, ship is unchanged and never reads `ANTHROPIC_API_KEY`.
- **Auth is never configuration.** It comes from the typed command or the user's environment, so a committed file cannot change who is billed. Only the spend cap may be saved (`ship.maxBudgetUsd`, no default).
- **A script owns the credential** (`headless-run.js`). `subscription` removes the key from the child's environment; `api-key` requires it and is the only mode that hands it to the child. gps cannot undo what the user's shell exports: the parent session and the programs it starts, gps's own `git` calls included, inherit it. It is never an argument, never read from a file, and is redacted from everything the script prints or saves. gps does not load `.env`.
- **Checked, not assumed.** Overriding variables are refused before launch. The child's first message must report the expected `apiKeySource` (`none` or `ANTHROPIC_API_KEY`), permission mode `auto` and the role's tool limits, or the child is killed. So `subscription` also refuses a saved Console login or an `apiKeyHelper`.
- **No fallback.** A failed run never switches auth mode or falls back to a native spawn. Recovery and acceptance are those of 0016; the parent still owns Git and session state.
- **Same role, same limits.** The brief is the one `dispatch-prompt.js` builds, sent on stdin; the role runs with `--plugin-dir` and `--agent` (0019). Claude Code only; the ticket implementer and reviewer only.
- **Auto permission mode** (the user's choice): a headless child cannot ask, and auto mode needs no per-project allowlist.
- **The child's commands can read the key** (the user's choice). `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` hides it, but forces permission mode `default`, which rules out auto mode (`docs/COMPATIBILITY.md`). In `api-key` mode the key is already exported in the parent session's shell.

## Alternatives rejected

- **`--bare`:** it forces key authentication but also skips CLAUDE.md, hooks and plugins, so the child would not work under the project's conventions.
- **Scrub the key and use a tool allowlist:** hides the key, but each project would have to list every command a ticket runs, and a broad `Bash` rule gives up the per-action check auto mode makes.
- **`bypassPermissions`:** an unattended child holding a key could run anything.
- **Trusting the environment gps built:** a settings file can set a credential inside the child; only the child's own report shows what it uses.
- **Headless plan checker, branch reviewer and scout:** the request covers ship.

## Consequences

The source check runs on the child's first message, so one request may already be in flight when a child is killed. The reported cost is the CLI's estimate, also shown on subscription runs, and `--max-budget-usd` is enforced by the CLI against it. If gps is killed by force, its child may keep running. These checks rely on stream-json fields (`apiKeySource`, `permissionMode`, `tools`); a CLI that renames them makes headless runs fail, not pass.
