# Ticket 04: docs-and-evidence

**Acceptance Criteria:**
- [ ] docs/decisions/0020 records the headless mode, the auth checks, why `--bare` is not used and why auth is not stored in config.
- [ ] README documents the flags, GPS_AUTH, the auth table, the spend cap, auto mode, Claude-only scope, that the parent session is billed as before and sees an exported key, and what commands run by the child can read.
- [ ] README's "What gps runs, writes and sends" and PRIVACY.md cover the headless `claude -p` process, the key handling and the saved stream log.
- [ ] docs/COMPATIBILITY.md records the live results with their labels; a successful API-billed run is marked NOT TESTED unless the user ran one.
- [ ] `.env.example` documents ANTHROPIC_API_KEY and GPS_AUTH with empty values and says gps does not load `.env`; `.env` stays ignored.

**Files to Touch:**
- `docs/decisions/0020-headless-ship-auth.md`
- `README.md`
- `PRIVACY.md`
- `docs/COMPATIBILITY.md`
- `AGENTS.md`
- `.env.example`

**Verification Step:**

Run:
```bash
npm test && claude plugin validate .
```

Expected:
All tests pass; manifest validation passes.

**Notes:**

Add 0020 to the decisions line in AGENTS.md. No CHANGELOG edit: the fragment is written at finish (decision 0003).
