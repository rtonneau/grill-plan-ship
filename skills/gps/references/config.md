# /gps config [--rescan|--enable-jev|--enable-aidb [--step <step>]]

**When:** checking the project's settings (`.work/gps-config.json`), or refreshing the GitHub flag after the project gained a github.com `origin` or a `gh auth login`. Detection otherwise runs once, when the file is created.

- `/gps config`: `config.js`, relay it.
- `/gps config --rescan`: `config.js --rescan`. If it reports a difference, show the old and new value, its reason and warnings, and ask using the host question rule whether to apply it. Only on yes: `config.js --rescan --apply`.
- `/gps config --enable-jev`: `config.js --enable-jev`. This explicitly authorizes sending complete drafted ticket names and bodies to TypeSafe (`https://api.typesafe.ai/v1/systemone`), using `TYPESAFE_API_KEY`. Explain that scope before asking when enablement was not explicitly requested. Key detection and rescans never grant consent; old auto-enabled configs need this one-time authorization. Disable by setting `jev.enabled` to false; revoke authorization with `jev.consent` false.
- `/gps config --enable-aidb`: sets AIDB up in four steps. Run `config.js --enable-aidb` (writes nothing) and relay it. Then, for each step it shows as pending, in order, ask the user (host question rule) and on yes run `config.js --enable-aidb --step <step>`; stop at a no or a `❌`, and run the overview again before the next question:
  - `link`: turns `aidb.enabled` on (aidb 0.4.0 or newer); in spec mode it also sends the living specs, so run it again to send them again.
  - `init`: `aidb init --repo`: Claude Code hooks, `.mcp.json`, a CLAUDE.md note and a repo database under `.work/aidb`, filled with the per-user history and the past gps sessions. Say that this history is public once pushed. Git repositories only.
  - `sync`: `aidb sync` adds the git commits (local only, never committed).
  - `commit`: first show the files, event count and left-out files from the overview, then ask; it commits them as `chore(gps): set up AIDB` (decision 0028).
  After an aidb upgrade, `init` again gets the new hooks. Disable by setting `aidb.enabled` to false.
- `review.ticket` (`risk`|`strict`|`off`), `review.plan` (`auto`|`always`|`off`) and `review.branch` (`typed`|`risk`|`always`) set how much independent review a session runs; edit them by hand. The scripts print the effective value (`Ticket review:`, `Plan check:`, `Branch review:`).

The flag applies to sessions whose plan is not saved yet; the others keep their mode. Codex users can pin a tier's model by hand in `delegation.codex.models`; otherwise the parent picks from its spawn tool.

**Examples:** `/gps config` · `/gps config --rescan`
