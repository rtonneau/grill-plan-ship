# Implementation Plan

**Session:** fewer-reviews-nightly-ci
**Date:** 2026-12-08T16:28:13.738Z
**Estimated effort:** 1 day

## Strategy

Build the review policy bottom-up: first the validated config and its defaults, then the scripts that print the effective policy (plus the resume's Size line), then the references and decision that make the agent act on those lines. The test half is independent: a seeded fuzz harness with parser fuzz tests that run in `npm test`, then the nightly workflow that drives them with a fresh seed and reports through one issue.

## Tickets Overview

- **Ticket 1:** `review` object in gps-config: validation, effective defaults, shown by `config.js`.
- **Ticket 2:** Scripts print the effective policy (`ticket-queue.js`, `plan.js`, `auto-route.js`) and the resume template gains a required `**Size:**` field.
- **Ticket 3:** References (`ship.md`, `plan.md`, `finish.md`, `auto.md`, `start.md`, `config.md`), decision 0021, README/docs updated to the printed policy.
- **Ticket 4:** Seeded fuzz harness and parser fuzz tests, run by `npm test` with a fixed seed.
- **Ticket 5:** Nightly workflow with fresh seed, long runs, and a self-closing `nightly-failure` issue.

## Sequencing Rationale

Ticket 2 reads the helper from ticket 1; ticket 3 documents the lines ticket 2 prints. Ticket 5 needs the env knobs from ticket 4. Tickets 4–5 do not depend on 1–3 but come after so the PR's suite already includes the new config tests when fuzzing is added.

## Risks & Mitigation

- **Risk:** Narrowing the ticket-review default lets a bug through that a reviewer would have caught → **Mitigation:** risky categories and tickets without a passing automated check keep their reviewer; `review.ticket: strict` restores today's rule; the decision records it.
- **Risk:** A required `**Size:**` field breaks existing sessions or tests that write grill payloads → **Mitigation:** only the template changes, so existing resume files are untouched; update test helpers that build grill payloads; regression test that an old resume without Size still plans and finishes.
- **Risk:** Fuzz tests are flaky or slow in PR CI → **Mitigation:** fixed default seed and small run count; the seed is printed; heavy runs only nightly.
- **Risk:** The nightly issue step spams issues → **Mitigation:** find the open issue by label and comment on it; open only when none is open.

## Assumptions

- `GITHUB_TOKEN` with `issues: write` is enough for the nightly issue step; the `nightly-failure` label is created by the workflow if missing.
- Node built-ins only: the PRNG and generators are hand-written.
- The review keys are edited by hand in gps-config.json, like the other settings.
