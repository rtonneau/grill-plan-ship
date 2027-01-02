# Implementation Plan

**Session:** session-texts
**Date:** 2027-01-02T10:54:56.421Z

## Strategy

Build from the inside out. First move the checks of `write-apply.js` into a library that only reads, and add `--check` and `--draft` on top of it, with the one function that makes the approval question. Then build the read-only command and its contract page on the same library. Then change the references so that the agent writes the draft first. Last, run the approval once on a live host. No blockers.

## Tickets Overview

- **Ticket 1:** `write-apply.js --check` and `--draft <fingerprint>`, on a read-only draft library that also decides the approval gate and its question.
- **Ticket 2:** `session-texts.js --json` with its own schema version, and `docs/SESSION-TEXTS.md` tested against the output.
- **Ticket 3:** the references write and check the draft before they ask; decision 0029 and the workflow docs.
- **Ticket 4:** one live Claude run of the approval question and of an approval by plain message, recorded in `docs/COMPATIBILITY.md`.

## Sequencing Rationale

Tickets 2 and 3 both need the draft library and the exact question of ticket 1. Ticket 3 documents behavior that tickets 1 and 2 must already give. Ticket 4 observes the finished flow. Each ticket leaves `npm test` passing.

## Risks & Mitigation

- **Risk:** moving the checks changes what `write-apply.js` accepts or the order of its writes → **Mitigation:** the existing `write-apply` and `github-flow` tests stay as they are and must pass.
- **Risk:** a command that should only read writes something (the `.current-session` repair, a branch, an issue) → **Mitigation:** tests compare the whole tree and the git refs before and after, and the stub `gh` must not be called.
- **Risk:** the agent asks with another wording, so a tool cannot find the form → **Mitigation:** `--check` prints the question and answers to copy; the references say to use them exactly; the live run checks the real question.
- **Risk:** a tool approves during `/gps auto` and starts an implementation by surprise → **Mitigation:** the contract page says it in its approval section.
- **Risk:** the contract is wrong after other tools use it → **Mitigation:** own schema version, and fields can be added without a bump.

## Assumptions

- The payload stays one file per session, so there is at most one draft at a time.
- The host's question tool returns the label of the chosen answer, or the free text.
- The live run uses a disposable repository without a GitHub remote.
