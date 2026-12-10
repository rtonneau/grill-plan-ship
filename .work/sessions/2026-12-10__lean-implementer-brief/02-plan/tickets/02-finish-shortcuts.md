# Ticket 02: finish-shortcuts

**Model:** medium
**Effort:** high

**Acceptance Criteria:**
- [ ] `start.js` records the starting commit (HEAD's full SHA) in `.session-config.json` as `start_commit`; it is null or absent when the repo has no commit, and sessions created before this change still load.
- [ ] A helper collects the `shortcut:` comments added by the session: base = merge-base of HEAD with `git.base_branch` when the session has `config.git`, else `start_commit`; no base → no collection. It reads added lines of `git diff <base>` (git call in `lib/git.js`), excludes `.work/`, matches only a comment marker (`//`, `#`, `/*`, `*`, `--`, `<!--`, `;`, `%`) directly before `shortcut:`, and returns file, line number and text.
- [ ] `finish.js` reports them before switching back: a `🪢 Shortcuts (N):` block with `file:line — text` lines in its text, `shortcuts` in `--json` data, an INDEX.md "## Shortcuts" section, and a "## Shortcuts" section in the PR body; nothing is added when there are none. When there are some, the text ends with a `Next:` line suggesting `/idea capture`.
- [ ] `skills/gps/references/finish.md`: after `finish.js`, when it listed shortcuts, a typed finish asks once (host question rule): one Idea each, one Idea listing them all, or skip, and captures per the idea skill's `capture` reference in the Project backlog; a chained finish asks nothing and only relays the list. finish.md stays ≤ 40 lines.
- [ ] Tests: branch session (finish on a GitHub-flow session with a stub gh) lists an added `// shortcut:` line in output, INDEX.md and PR body; branchless session uses `start_commit`; a backtick-quoted `shortcut:` in a markdown file and a `.work/` mention are not listed; no shortcuts → no section; an older session without `start_commit` finishes with no collection and no error.

**Files to Touch:**
- `skills/gps/scripts/start.js`
- `skills/gps/scripts/lib/git.js`
- `skills/gps/scripts/lib/shortcuts.js`
- `skills/gps/scripts/finish.js`
- `skills/gps/references/finish.md`
- `tests/start.test.js`
- `tests/finish.test.js`
- `tests/github-flow.test.js`
- `tests/lib/shortcuts.test.js`

**Verification Step:**

Run:
```bash
npm test && node tests/check-skill-size.js --max 200
```

Expected:
All test files pass, including the new shortcut cases, and the size check reports no file over the limit.

**Notes:**

Scripts follow AGENTS.md: `main()` from `lib/cli.js`, git via `execFileSync` argument arrays in `lib/git.js`, `writeJsonAtomic` for config, no stdout writes. A new lib file needs its `tests/lib/<lib>.test.js`. Compute the list before `finish.js` switches back to the base branch (the diff needs the session branch at HEAD). Capture happens in the agent after `finish.js`, on the base branch, so the Idea commit does not land on the session branch. Drive test sessions through the scripts (`tests/helpers.js`); only the older-session case writes state by hand (delete `start_commit`).
