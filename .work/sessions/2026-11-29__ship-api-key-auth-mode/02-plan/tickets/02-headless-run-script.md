# Ticket 02: headless-run-script

**Acceptance Criteria:**
- [ ] `headless-run.js <N> --role implementer|reviewer [--base <sha>] [--auth <mode>] [--model] [--effort] [--max-budget-usd <n>] [--timeout <minutes>]` builds the same brief as dispatch-prompt.js (shared code, not a copy) and sends it to `claude -p` on stdin, with `--output-format stream-json --verbose`, `--permission-mode auto`, `--plugin-dir <this plugin>`, the role's agent, and the mapped model and effort when not inherit.
- [ ] It prints the auth mode to stderr before launch, and repeats it in the final report with the reported apiKeySource, estimated cost, permission denials (tool names) and the child's final line; `--json` carries the same data.
- [ ] `--max-budget-usd` is passed only when set by flag or `ship.maxBudgetUsd` (flag wins); an invalid flag or config value is refused. config.js shows the configured value.
- [ ] A child whose reported apiKeySource differs from the expected one is killed and the run fails; so is a run with no init message.
- [ ] Non-zero exit, error result (invalid key, budget exceeded), timeout, or a missing final READY/REVIEWED/BLOCKED line exits 1 with the cost when known; nothing retries or switches auth mode.
- [ ] The key never appears in arguments, stdout, stderr, `--json` output or any saved file, including when the child echoes it; the saved stream log lives under the session scratch dir.
- [ ] The claude executable resolves on Windows for both a native `claude.exe` and the npm shim, without a shell; GPS_CLAUDE_BIN overrides it (a `.js` path runs with node).
- [ ] A permission-mode other than auto reported by the child fails the run.
- [ ] SKILL.md pre-approves headless-run.js.
- [ ] Live: with the normal login, a real headless implementer or reviewer run in a disposable repository succeeds with apiKeySource `none` and the role's tool limits enforced; a fake api key fails with no success. Results are recorded in the commit log.
- [ ] Live: whether CLAUDE_CODE_SUBPROCESS_ENV_SCRUB hides credential variables from the child's shell commands is tested (with a proxy variable if needed, labeled as such) and recorded.

**Files to Touch:**
- `skills/gps/scripts/headless-run.js`
- `skills/gps/scripts/lib/role-brief.js`
- `skills/gps/scripts/lib/claude-cli.js`
- `skills/gps/scripts/dispatch-prompt.js`
- `skills/gps/scripts/lib/project-config.js`
- `skills/gps/scripts/config.js`
- `skills/gps/SKILL.md`
- `skills/gps/references/ship.md`
- `tests/headless-run.test.js`
- `tests/lib/role-brief.test.js`
- `tests/lib/claude-cli.test.js`
- `tests/lib/project-config.test.js`
- `tests/config.test.js`

**Verification Step:**

Run:
```bash
npm test && node tests/check-skill-size.js --max 200
```

Expected:
All tests pass; skill size check passes.

**Notes:**

Use mainAsync. tests/skill.test.js requires each script to be named in a reference and pre-approved, so ship.md gets a minimal mention here; ticket 3 writes the workflow. Tests use a stub claude via GPS_CLAUDE_BIN. If `--agent` replaces the default system prompt harmfully or does not enforce disallowedTools, pass the limits from the agent file with `--disallowedTools` and say so.
