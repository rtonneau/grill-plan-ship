# Ticket 04: recall

**Model:** medium
**Effort:** low

**Acceptance Criteria:**
- [ ] With the link on, `start.js` prints one line on a new session, and on a resumed one that is still in the grill phase, that tells the agent to run `aidb recall <the request's main words>` (and `aidb recall --path <file>` for a file the request names) for past decisions before asking; with the link off the output is unchanged.
- [ ] `references/start.md` has one line in the Grill section saying to run what that line names and to read the decisions before asking; the file stays within 40 lines.
- [ ] `SKILL.md`'s `allowed-tools` has `Bash(aidb recall *)` after the script entries, and `tests/skill.test.js` allows exactly that one non-script entry.
- [ ] `start.js --json` data says whether the link is on.
- [ ] `docs/COMMANDS.md` or `docs/WORKFLOW.md` (whichever describes the grill) mentions the lookup in one sentence.
- [ ] Tests cover the line with the link on, its absence with the link off, and the skill checks.

**Files to Touch:**
- `skills/gps/scripts/start.js`
- `skills/gps/references/start.md`
- `skills/gps/SKILL.md`
- `docs/WORKFLOW.md`
- `tests/start.test.js`
- `tests/skill.test.js`

**Verification Step:**

Run:
```bash
node tests/start.test.js && node tests/skill.test.js && node tests/check-skill-size.js --max 200 && claude plugin validate . && npm test
```

Expected:
All pass, and the manifest validates with the new `allowed-tools` entry.

**Notes:**

`start.js` does not run `aidb recall` itself: choosing the words is judgment, so the agent runs it. The line must work for Codex too: a plain command, no Claude-only tool. If `status.js --json` or `help.js --json` would change, stop and say so: that contract is versioned (decision 0018) and is out of scope here.
