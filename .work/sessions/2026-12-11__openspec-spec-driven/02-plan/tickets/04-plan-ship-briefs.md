# Ticket 04: plan-ship-briefs

**Model:** medium
**Effort:** high

**Acceptance Criteria:**
- [ ] The ticket path is labelled `Ticket:`, not `Spec:`, in `role-context.md` and `ticket-start.js` output, and finish's INDEX ticket link text says `ticket`, not `spec` (agreed in the grill: a ticket is not a spec); tests assert the new labels.
- [ ] In spec mode with a session delta, every role brief (implementer, reviewer, branch-reviewer, plan-checker) lists the delta files and the touched capabilities' living spec paths; without a delta the briefs are unchanged.
- [ ] Implementer brief: implement so the scenarios its criteria name hold, do not break other requirements of the listed living specs, optionally name the scenario in new tests (`scenario: <capability>/<name>`), and report a spec mismatch instead of silently diverging.
- [ ] Reviewer and branch-reviewer briefs: check the diff against the named scenarios and the listed requirements; a violated requirement or unmet scenario is a P1 finding.
- [ ] Plan-checker brief: report any delta scenario no ticket's Acceptance Criteria name.
- [ ] `references/plan.md` says criteria name the scenarios they cover as `<capability>/<scenario>`; `references/ship.md` says a spec mismatch is fixed with `spec.js amend` (wording is the agent's, a change to agreed behavior is one user question); both stay ≤ 40 lines.
- [ ] Tests (dispatch-prompt, lib/role-brief, role-flow) cover the spec-mode file lines and the unchanged non-spec prompt.

**Files to Touch:**
- `skills/gps/assets/role-context.md`
- `skills/gps/assets/role-session-context.md`
- `skills/gps/assets/role-implementer.md`
- `skills/gps/assets/role-reviewer.md`
- `skills/gps/assets/role-branch-reviewer.md`
- `skills/gps/assets/role-plan-checker.md`
- `skills/gps/scripts/lib/role-brief.js`
- `skills/gps/scripts/ticket-start.js`
- `skills/gps/scripts/finish.js`
- `skills/gps/references/plan.md`
- `skills/gps/references/ship.md`
- `tests/dispatch-prompt.test.js`
- `tests/lib/role-brief.test.js`
- `tests/role-flow.test.js`
- `tests/ticket-start.test.js`
- `tests/finish.test.js`

**Verification Step:**

Run:
```bash
node tests/dispatch-prompt.test.js && node tests/lib/role-brief.test.js && node tests/role-flow.test.js && node tests/ticket-start.test.js && node tests/finish.test.js && node tests/skill.test.js && npm test
```

Expected:
All pass; reference size checks pass.

**Notes:**

Briefs are shared by Claude and Codex (decision 0016) and the headless path (headless-run.js builds the same text via role-brief.js), so add the lines through role-brief.js vars, not host-specific code. Keep each brief addition to a line or two (decision 0022 spirit).
