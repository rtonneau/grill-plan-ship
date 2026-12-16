# Session: refactor readme

**Date:** 2026-12-16T12:47:40.065Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

The README is 366 lines (about 5,800 words) and mixes first-contact information with reference detail. A potential user meets Jev, Codex checkouts and script contracts before a first success, and may leave.

## Context & Constraints

- **Current behavior:** Installation, quick start, commands, ship internals, settings, security and development notes all live in README.md. The quick start includes optional Jev setup.
- **Pain point:** Trying gps is not a zero-friction process; required tools (git, Node.js, gh) have no install commands.
- **Dependencies:** PRIVACY.md links to a README anchor; tests/skill.test.js needs README.md and 40+ words; plugin manifests link to the README; no SVG on main.
- **Tech stack:** Markdown docs, existing PNG diagrams.

## Success Metrics

- README is about 90 lines with one linear Claude Code quick start: install tools (winget on Windows), `gh auth login`, plugin install, `/gps init`, then start, plan, ship, with auto introduced after.
- No Jev in the README; it is documented in docs/CONFIGURATION.md.
- Every detail removed from the README is in a docs page, and every relative link and anchor resolves.

## Architecture & Approach

Seven docs pages: INSTALL, COMMANDS, WORKFLOW, SHIP, CONFIGURATION, SECURITY, DEVELOPMENT. The README keeps the banner, badges, a short pitch, the quick start, a short "how it works", everyday commands, a three-line safety summary and a documentation table. The workflow diagram moves to WORKFLOW.md.

## Assumptions & Trade-offs

Claude Code is the main path; Codex gets a short note with its two install commands. Text is moved, not rewritten, apart from links and headings. Diagrams are not redrawn (gps-workflow.png still says v4.2.2).

## Open Questions

None.

## Notes

Checked live in clean profiles on Windows: `claude plugin install grill-plan-ship --marketplace rtonneau/grill-plan-ship` works from the terminal. `codex plugin marketplace add rtonneau/grill-plan-ship` then `codex plugin add grill-plan-ship@grill-plan-ship` works at a normal profile path length, and failed with "Filename too long" at a very long one. A `--sparse .claude-plugin --sparse skills --sparse agents` install also works at the normal length; it was not run at the long one.
