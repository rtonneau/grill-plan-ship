# Ticket 03: spec-mapper-role

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `ROLES` has `spec-mapper` (agent `gps-spec-mapper`, read-only, `noSession`, task `spec_map`); `agents/gps-spec-mapper.md` exists with the same tool limits as the other read-only agents and a body that only points at the brief.
- [ ] `assets/role-spec-mapper.md` asks for capability candidates of one area: `slug`, `status`, `strength`, `purpose`, `files`, `requirements`, and `gap` for `partial`; it lists the living specs to compare against, the ranking signals, the read-only rule, and one closing line among `MAPPED — <count> candidates`, `MAPPED — no candidates`, `BLOCKED — <cause, and what you inspected>`.
- [ ] `dispatch-prompt.js --role spec-mapper --area "<area>" [--direction "<d>"]` builds the same prompt on both hosts, with `subagent_type` `grill-plan-ship:gps-spec-mapper` on Claude and one task name per area on Codex; without `--area` it is a usage error.
- [ ] The session-less area handling carries no scout naming: the subject helper, the context template (`role-scout-context.md` renamed) and the error messages speak of roles that take an area; `--role scout` still builds the brief it builds today.
- [ ] `docs/COMPATIBILITY.md` counts six roles in its fixture line and lists the spec mapper among the roles not tested live.

**Files to Touch:**
- `skills/gps/scripts/lib/host-dispatch.js`
- `skills/gps/scripts/dispatch-prompt.js`
- `skills/gps/scripts/lib/role-brief.js`
- `skills/gps/assets/role-spec-mapper.md`
- `skills/gps/assets/role-scout-context.md`
- `agents/gps-spec-mapper.md`
- `docs/COMPATIBILITY.md`
- `tests/dispatch-prompt.test.js`
- `tests/lib/host-dispatch.test.js`
- `tests/lib/role-brief.test.js`
- `tests/skill.test.js`

**Verification Step:**

Run:
```bash
node tests/dispatch-prompt.test.js && node tests/lib/host-dispatch.test.js && node tests/lib/role-brief.test.js && node tests/skill.test.js && claude plugin validate .
```

Expected:
Every test file exits 0 with no assertion error, and the manifest validates.

**Notes:**

Scout may be removed from gps later: nothing of the new role may import or name scout code, and deleting the scout role should then need no change to the spec mapper. The brief states the strength labels itself. The default direction text for a role with no `--direction` must fit both roles or come from the role. Keep the scout brief and its tests as they are, except for the generic wording of shared error messages: the two `/only used by the scout role/` assertions in `tests/dispatch-prompt.test.js` are the ones expected to change.
