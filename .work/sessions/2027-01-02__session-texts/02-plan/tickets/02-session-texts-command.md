# Ticket 02: session-texts-command

**Model:** heavy
**Model (Jev):** opus-5.5 (confidence 0.57)
**Effort:** high

**Acceptance Criteria:**
- [ ] `session-texts.js --json` prints `schemaVersion` 1 (its own number, apart from the status schema), `gpsVersion`, `sessionId`, `currentProblem`, `design`, `specChanges`, `plan`, `tickets`, `draft` and `approval`, with the shapes of the saved design. Without `--json` it prints a short summary: the state of each, the fingerprint and the question.
- [ ] A grill payload that waits for approval is given as a `draft` with `approval` set. After `write-apply.js` it is `saved`, `draft` and `approval` are null, and `design.text` is exactly the same text. The same holds for a High-risk plan and its tickets. A Standard plan draft and a Small design have `approval` null.
- [ ] `specChanges` comes from the draft while the design is a draft, else from the session's saved delta: added and modified requirements with their text and scenarios, removed ones with the reason, renamed ones as from and to, and the purpose of a new capability. A design without a delta has the state of the design and no capabilities.
- [ ] For the same draft, `session-texts.js --json` and `write-apply.js --check --json` give the same fingerprint, question and approve answer, and `write-apply.js --draft` accepts that fingerprint.
- [ ] No text holds a separator that the payload uses as structure, or a `gps:fill` marker, also for an unfilled skeleton. A separator line that is content (in a code fence, or a spec line with spec mode off) stays, so that the text equals the saved one. A draft that cannot be saved has its texts, a filled `draft.problems` and `approval` null.
- [ ] A started session without a payload, and a started plan without one, give `none` with null texts and empty lists, not the template.
- [ ] No `.work` folder, no session, no pointer, and a missing or finished session all exit 0 with every state `none` and `currentProblem` set with the codes of `status.js`.
- [ ] An unreadable `.session-config.json` of the current session exits 1 with `❌`, and the page says so.
- [ ] The command changes nothing on disk or in git, and never calls `gh`. When the pointer is absent and one unfinished session owns the checked-out branch, it reports that session and leaves `.current-session` absent.
- [ ] `docs/SESSION-TEXTS.md` documents every field, state and target, the version rules, the fingerprint, how to compare it before approving, both ways to approve (the form, and a recommended message that names gps, the session and the fingerprint), the free text answer for changes, that an approval under `/gps auto` goes on into implementation, and that an older gps is recognised by the missing script file. A test checks the page against the output. `docs/STATUS-JSON.md` links to it.
- [ ] `SKILL.md` pre-approves the script, and `references/status.md` names it.

**Files to Touch:**
- `skills/gps/scripts/session-texts.js`
- `skills/gps/scripts/lib/session-texts.js`
- `skills/gps/scripts/lib/plugin-version.js`
- `skills/gps/SKILL.md`
- `skills/gps/references/status.md`
- `docs/SESSION-TEXTS.md`
- `docs/STATUS-JSON.md`
- `docs/DEVELOPMENT.md`
- `docs/ARCHITECTURE.md`
- `AGENTS.md`
- `tests/session-texts.test.js`
- `tests/session-texts-doc.test.js`
- `tests/lib/session-texts.test.js`
- `tests/lib/plugin-version.test.js`

**Verification Step:**

Run:
```bash
node tests/session-texts.test.js && node tests/session-texts-doc.test.js && node tests/lib/session-texts.test.js && node tests/lib/plugin-version.test.js && node tests/skill.test.js && npm test
```

Expected:
Each file prints "all assertions passed" and the full suite passes.

**Notes:**

`contractHeader()` must keep giving schema 2 to `status.js` and `help.js`. Use the no-write pointer option of ticket 1. Use `h.copyFixture` where cases share a start, since spawns are what makes the suite slow. For "changes nothing", compare a listing of every file with its content, `git status --porcelain` and the refs before and after. The doc test can follow `tests/status-json-doc.test.js`. Name no outside tool that asked for this.
