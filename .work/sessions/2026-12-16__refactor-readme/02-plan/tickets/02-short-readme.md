# Ticket 02: short-readme

**Acceptance Criteria:**
- [ ] README is about 90 lines with the approved sections and a linear Claude Code quick start: tools, gh login, plugin, init, then start, plan, ship, with auto after
- [ ] README does not mention Jev or the workflow diagram
- [ ] PRIVACY.md and AGENTS.md point at the new pages
- [ ] npm test passes and relative links and anchors resolve

**Files to Touch:**
- `README.md`
- `PRIVACY.md`
- `AGENTS.md`

**Verification Step:**

Run:
```bash
node .scratch/tests/2026-12-16__refactor-readme/links.js && npm test
```

Expected:
`0 broken` and every test file passes

**Notes:**

Codex gets a short note with its two install commands.
