# Development

[← README](../README.md)

```
npm test                                  # every tests/**/*.test.js
node tests/check-skill-size.js --max 200  # the CI check: every SKILL.md at most 200 lines
GPS_FUZZ_SEED=<n> npm test               # replay a fuzz seed (add GPS_FUZZ_RUNS=<n> for more inputs)
node tests/live/multi-dev-aidb.js         # by hand: parallel sessions with the AIDB link on, merged three ways (needs aidb ≥ 0.5.0)
```

`tests/live/` holds checks run by hand against real tools, never by `npm test` or CI. `multi-dev-aidb.js` (`--scenario <1-4>`, `--json`, `--dir`) builds throwaway clones with a scratch `AIDB_PATH` and reports the merge conflicts the AIDB link adds; rerun it after an aidb or gps change and record the result in `docs/COMPATIBILITY.md`.

A nightly workflow (`.github/workflows/nightly.yml`) runs the suite daily with a fresh random fuzz seed and a large run count. On failure it opens or updates an issue labeled `nightly-failure` with the seed, the replay command and the run link; on success it closes that issue. Run it by hand with `workflow_dispatch`, optionally with a seed and run count.

Developer notes for working on the plugin itself are in [`AGENTS.md`](../AGENTS.md). The icon and the workflow diagram are PNGs rendered from editable sources kept on the [`design-sources`](https://github.com/rtonneau/grill-plan-ship/tree/design-sources) branch. Changes are listed in [CHANGELOG.md](../CHANGELOG.md).

## Layout

```
plugin.json               portable plugin manifest (Codex)
.claude-plugin/            plugin.json, marketplace.json
agents/                    one Claude plugin agent per gps role (tool limits only)
skills/gps/
├── SKILL.md               router: command table, script contract, shared rules
├── references/<cmd>.md    one short file per command (what Claude does, which script to run)
├── scripts/               one script per deterministic step
│   └── lib/               shared helpers (cli contract, session store, git, gh, phases, ...)
└── assets/                markdown templates
docs/ARCHITECTURE.md       the design and its component audit
docs/COMPATIBILITY.md      host capabilities and test evidence
docs/decisions/            why gps works the way it does (e.g. effort hints stop at xhigh)
docs/WORK-DIR.md           what other skills may do in .work/ (gps owns its sessions and config)
docs/STATUS-JSON.md        the versioned JSON outside tools read (status.js --json, help.js --json)
docs/SESSION-TEXTS.md      the versioned JSON with a session's design, plan and drafts (session-texts.js --json)
tests/                     one test per script (tests/lib/: one per lib), e2e and GitHub-flow tests; tests/live/: by-hand checks
```

## Script contract

Every script in `skills/gps/scripts/` follows the same rules (see `scripts/lib/cli.js`):

- **Arguments:** positionals, then long options (`--flag`, `--name <value>`, `--name=<value>`, repeatable `--file`). `--json` and `--help` work everywhere.
- **stdout:** text meant to be relayed to the user as is, or with `--json` one JSON object.
- **stderr:** `⚠️  ` warnings; on failure `❌ <what failed>` plus a hint line.
- **Exit codes:** `0` success, `1` failure (a precondition or validation failed; nothing changed unless the message says so), `2` usage error.

| Script | Purpose |
|---|---|
| `start.js` | create a session (`--issue` for a report) and consume a matching scout seed |
| `status.js` | the status report |
| `session-texts.js` | the current session's design, spec changes, plan and tickets as text, and the draft that waits for approval |
| `clean.js` | list, `--dry-run` or `--delete` sessions and seeds |
| `init.js` | check the project's setup, or `--apply [--unignore-work]` it and commit it |
| `config.js` | show or `--rescan [--apply]` the GitHub flag |
| `set-current.js` | switch the current session (only after the user confirms) |
| `write-prepare.js` | name the pending phase and print the payload skeleton to fill |
| `write-apply.js` | validate the payload and write resume.md or plan.md + tickets (creates the branch / files the issue on GitHub); `--check` only checks it and prints its fingerprint and the approval question, `--draft <fingerprint>` refuses a changed draft |
| `plan.js` | start the plan phase |
| `ticket-queue.js` | the tickets, their state, and model and effort hints; checks a headless opt-in before any ticket starts |
| `ticket-start.js` | prepare a ticket's workspace (next pending one by default); `--mode` records the ship mode |
| `dispatch-prompt.js` | shared role brief (implementer, reviewer, branch reviewer, plan checker, scout), fixed review base, and host spawn/result guidance |
| `headless-run.js` | run a ticket implementer or reviewer as `claude -p`, check its credential, permission mode and tool limits, and report |
| `ticket-complete.js` | commit the given files, mark the ticket Done, fill its log |
| `ticket-block.js` | record why a ticket can't be finished |
| `changelog-prepare.js` | `/gps finish` step 1: the session's commits, bump floor and payload path for its CHANGELOG entry |
| `changelog-apply.js` | write the session's fragment `.work/changelog/<session-id>.md` (bump, floor, bullets) |
| `finish.js` | close the session |
| `release.js` | `/gps release`: suggest a version, cut it (version files, commit, tag), `--push` it, or `--publish` (cut and push in one call) |
| `auto-route.js` | the steps `/gps auto` will run |
| `handoff.js` | write HANDOFF.md |
| `help.js` | `/gps help`: where you are, the workflow, every command (or one command's details) |
| `scout-merge.js` | archive a review and merge its candidates into the seeds |
| `domain-doc.js` | built-in grill: where the glossary and ADRs live (`where`), the glossary to add a term to, or the next numbered ADR |
