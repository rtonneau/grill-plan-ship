# Ticket 04: docs-and-evidence

**Status:** ✅ Done

## Local Test Result

npm test: 148/148 pass. claude plugin validate: passed. git check-ignore: .env ignored (.gitignore:2), .env.example not ignored.

## Review Notes

Base: 8ad1ac42fe8ffaeb6f42abe36113c58e23c04be4. Parent review (inline) of the docs against the code. Corrected one overclaim: a key exported in the user's shell is inherited by the parent session and by gps's own git and taskkill calls, not only by the claude child. Live rows come from the ticket 02 runs and probes. A successful run billed to a real API key, a whole agent-driven headless ship, Linux, macOS and Codex are labeled NOT TESTED. The live runs were made before ticket 03, which did not change headless-run.js.

## Blockers / Challenges

None.

## Commits

- 7283939 docs: headless ship, auth modes and live evidence (ticket 04)

## Time Spent

10m (ticket-start.js to ticket-complete.js)
