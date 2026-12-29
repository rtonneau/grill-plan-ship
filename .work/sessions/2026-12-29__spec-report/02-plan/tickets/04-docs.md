# Ticket 04: docs

**Model:** fast
**Effort:** low

**Acceptance Criteria:**
- [ ] `references/spec.md` documents `/gps spec report` and trace gaps in a few lines, its heading reads `/gps spec [on|map|baseline|report]`, and it stays at or under 40 lines.
- [ ] `SKILL.md` command table shows `/gps spec [on|map|baseline|report]`; `lib/commands.js` lists `report` among the `spec` values and `tests/lib/commands.test.js` asserts it, so `help.js --json` includes it.
- [ ] `docs/COMMANDS.md` (its spec line and a description of `/gps spec report`); `docs/WORK-DIR.md` names `.work/specs/REPORT.html` and `.work/specs/TRACE-GAPS.md`.
- [ ] `docs/decisions/0025-spec-report-is-committed-and-rebuilt-on-demand.md` records the decision (committed generated page, rebuilt only by `/gps spec report`, trace gaps as a gps convention with warnings) with alternatives rejected; AGENTS.md lists it among decisions worth knowing.
- [ ] Docs and tests checks pass.

**Files to Touch:**
- `skills/gps/references/spec.md`
- `skills/gps/SKILL.md`
- `skills/gps/scripts/lib/commands.js`
- `tests/lib/commands.test.js`
- `docs/COMMANDS.md`
- `docs/WORK-DIR.md`
- `docs/decisions/0025-spec-report-is-committed-and-rebuilt-on-demand.md`
- `AGENTS.md`

**Verification Step:**

Run:
```bash
node tests/check-skill-size.js --max 200 && npm test
```

Expected:
Size check passes and all tests pass.

**Notes:**

Alternatives rejected for 0025: regenerate at every spec commit (churns a large file), `.scratch/` only (lost across machines, not reviewed), a separate `spec.js history` command, a fixed reason vocabulary, failing validation on stale gaps. Follow the repo's prose rules: fewest words that change behavior.
