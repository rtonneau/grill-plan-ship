# Ticket 01: detail-pages

**Acceptance Criteria:**
- [ ] docs/INSTALL.md, COMMANDS.md, WORKFLOW.md, SHIP.md, CONFIGURATION.md, SECURITY.md and DEVELOPMENT.md exist and hold the README's detail
- [ ] INSTALL.md covers Windows (winget), macOS, Linux, Codex from GitHub, updating and troubleshooting
- [ ] Jev setup is documented in CONFIGURATION.md
- [ ] Relative links and anchors resolve

**Files to Touch:**
- `docs/INSTALL.md`
- `docs/COMMANDS.md`
- `docs/WORKFLOW.md`
- `docs/SHIP.md`
- `docs/CONFIGURATION.md`
- `docs/SECURITY.md`
- `docs/DEVELOPMENT.md`

**Verification Step:**

Run:
```bash
node .scratch/tests/2026-12-16__refactor-readme/links.js
```

Expected:
`0 broken`

**Notes:**

Move text as is; change only links, headings and lead-in lines.
