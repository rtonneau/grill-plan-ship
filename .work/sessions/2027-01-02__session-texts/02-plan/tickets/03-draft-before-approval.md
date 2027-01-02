# Ticket 03: draft-before-approval

**Model:** heavy
**Model (Jev):** opus-5.5 (confidence 0.32)
**Effort:** high

**Acceptance Criteria:**
- [ ] `references/start.md`: when the grill is done and the work is not Small, the agent writes the payload, runs `write-apply.js --check` until it passes, shows the design, and asks the printed question alone in one form with exactly the two printed answers, with nothing added to their labels.
- [ ] On Approve the agent runs `write-apply.js --draft <fingerprint>`, goes on with the plan step and stops before `/gps ship`. Any other answer, free text included, is a change request: change the payload, check, show what changed, ask again.
- [ ] `references/plan.md` always writes the plan draft to the payload and checks it, also when the plan check is off. A High-risk plan is asked for in the same way, saved on Approve, and then the agent stops with `Next: /gps ship`. Other plans stop with the draft unsaved, as now.
- [ ] A clear plain message approves when no question is open; a fingerprint in it is passed to `--draft`, and if it no longer matches the agent shows the new draft and asks again.
- [ ] A command that saves the waiting draft approves it: `/gps plan`, `write` and `auto` for a design; `write`, `ship` and `auto` for a plan, High-risk included. `references/auto.md` still asks for a High-risk plan drafted during the run, and goes on after Approve.
- [ ] What the scripts print agrees: `write-prepare.js`, `start.js` and the hints of `plan.js` name the order write, `--check`, show, ask at a gate, save, and no longer tell the agent to run `write-apply.js` right after writing or call an unapproved draft approved.
- [ ] A resumed grill with a waiting draft starts from that draft instead of saying that the conversation was not saved. Small work still saves without a question.
- [ ] `tests/skill.test.js` keeps these rules. Every reference stays at 40 lines or fewer and `SKILL.md` under 100.
- [ ] Decision 0029 records the contract, the draft-first order, the own schema version, the save guard and that a typed command approves, with the rejected alternatives. `AGENTS.md`, `docs/WORKFLOW.md` and `docs/COMMANDS.md` say the same as the references.

**Files to Touch:**
- `skills/gps/SKILL.md`
- `skills/gps/references/start.md`
- `skills/gps/references/plan.md`
- `skills/gps/references/write.md`
- `skills/gps/references/ship.md`
- `skills/gps/references/auto.md`
- `skills/gps/scripts/write-prepare.js`
- `skills/gps/scripts/start.js`
- `skills/gps/scripts/plan.js`
- `docs/decisions/0029-draft-before-approval.md`
- `docs/WORKFLOW.md`
- `docs/COMMANDS.md`
- `AGENTS.md`
- `.work/GLOSSARY.md`
- `tests/skill.test.js`
- `tests/write-prepare.test.js`
- `tests/start.test.js`
- `tests/plan.test.js`

**Verification Step:**

Run:
```bash
node tests/skill.test.js && node tests/write-prepare.test.js && node tests/start.test.js && node tests/plan.test.js && node tests/check-skill-size.js --max 200 && claude plugin validate . && npm test
```

Expected:
Each test file prints "all assertions passed", every SKILL.md is within the limit, the manifest validates and the full suite passes.

**Notes:**

Put the shared steps (write, check, show, ask, save) once in `references/write.md` and let the others point at it. State only what changes the agent's behavior. No Claude-only tool name in a reference: say "host question rule". The router's rule "recommended answer first" must not add text to the two labels. The glossary terms Draft, Draft fingerprint and Approval gate are already in the working tree; commit them here.
