# Ticket 07: docs

**Model:** fast
**Effort:** low

**Acceptance Criteria:**
- [ ] `docs/decisions/0023-living-specs-in-work-dir.md` records: living specs in `.work/specs` in OpenSpec syntax, a gps script merges (no OpenSpec CLI), delta folded into the design gate, Standard/High-risk (Small only when it alters a requirement), coverage refusal at finish, optional traces; alternatives rejected (OpenSpec CLI, `openspec/` dir, separate gate, test mandate).
- [ ] README has a short "Spec-driven development" section: `/gps spec on`, baseline, what each phase does with the delta, and the OpenSpec mapping (resume = proposal, Architecture = design, tickets = tasks, finish + INDEX = archive; copying `.work/specs/` to `openspec/specs/` works).
- [ ] AGENTS.md decision list and `docs/ARCHITECTURE.md` mention 0023 and `spec.js`; `references/init.md` mentions `/gps spec on` in one line; `references/help.md` or help output covers `spec`.
- [ ] All reference and SKILL.md size checks pass.

**Files to Touch:**
- `docs/decisions/0023-living-specs-in-work-dir.md`
- `README.md`
- `AGENTS.md`
- `docs/ARCHITECTURE.md`
- `skills/gps/references/init.md`
- `skills/gps/references/help.md`

**Verification Step:**

Run:
```bash
node tests/check-skill-size.js --max 200 && node tests/skill.test.js && npm test
```

Expected:
All pass.

**Notes:**

Keep the README section short; no new diagram. The glossary terms and ADR 0003 in `.work/` already exist from the grill.
