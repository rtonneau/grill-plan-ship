# Session: session-texts

**Date:** 2027-01-02T10:31:51.305Z
**Status:** Grill phase complete
**Size:** High-risk (a new public contract that other tools build on)

## Problem Statement

A tool that drives gps wants to show a session's design and plan and let the user approve them (GitHub issue #81). `status.js --json` has no texts, the design exists only in the conversation while it waits for approval, and the approval question looks like any other question. Give tools the texts through a versioned read-only command, and write the draft before asking for approval.

## Context & Constraints

- **Current behavior:** the design is written to `.write-payload.md` only after approval. `references/plan.md` writes the plan draft to the payload only when the plan check runs. `write-apply.js` checks and saves in one step and then deletes the payload.
- **Pain point:** there is nothing to show while a design waits, and no way to recognise the approval question.
- **Dependencies:** `docs/STATUS-JSON.md` and schema 2 of `status.js --json` stay as they are. Readers ignore unknown fields; only breaking changes bump a schema version (decision 0018). Work size sets the gates (decision 0013). `resolveCurrentPointer` writes `.current-session` in one recovery case (ADR 0002), which a read-only command must not do. Small work keeps its flow without a gate.
- **Tech stack:** Node.js built-ins only, CommonJS, `lib/cli.js` contract, markdown references shared by Claude Code and Codex.

## Success Metrics

- A grill payload that waits for approval is given as a draft with `approval` set, and as saved after `write-apply.js`, with the same text.
- The fingerprint changes when the payload changes.
- A Standard plan draft has `approval: null`; a High-risk one has it set.
- A draft that cannot be saved shows its text, its problems, and `approval: null`.
- The command and `write-apply.js --check` change nothing on disk, in git or on GitHub.
- `write-apply.js --draft <fingerprint>` refuses a changed draft and writes nothing.
- `docs/SESSION-TEXTS.md` is tested against the output, and the question in `--check` equals the one in the JSON.
- `npm test`, the skill size check and `claude plugin validate .` pass.

## Architecture & Approach

**1. `session-texts.js [--json]`**, read-only, with its own `schemaVersion` starting at 1, documented in `docs/SESSION-TEXTS.md`. Fields:

- `schemaVersion`, `gpsVersion`, `sessionId`, `currentProblem` (null, or `{ code, message, hint }` as in `status.js`).
- `design`: `{ state, text }`, state one of `none`, `draft`, `saved`; text is null for `none`.
- `specChanges`: `{ state, capabilities }`, each capability `{ name, purpose, added, modified, removed, renamed }`; added and modified hold `{ name, text }` (text with its scenarios), removed `{ name, reason }`, renamed `{ from, to }`. From the draft while the design is a draft, else from the saved delta.
- `plan`: `{ state, text }`. `tickets`: `{ state, items }`, each item `{ num, slug, text }`.
- `draft`: null, or `{ target, fingerprint, problems }`, target `design` or `plan`. The fingerprint is a hash of the whole payload.
- `approval`: null, or `{ target, question, approve }`.

Rules:

- Draft texts are rendered by the code that saves them, so they equal the saved files. No payload separators or `gps:fill` markers in any text.
- The question is `Approve the design of <session-id>?` or `Approve the plan of <session-id>?`, the approve answer `Approve`, the other answer `Request changes`. One library function makes them for the JSON and for `--check`.
- The gate: a design except in Small work, and the plan of High-risk work. A size that cannot be read counts as gated.
- A draft that cannot be saved has its `problems` listed and `approval` null.
- No current session is exit 0 with every state `none`. The pointer repair is not written by this command.
- An older gps is recognised by the missing script file; the page says so.

**2. `write-apply.js`**

- `--check` runs every check of a save and writes nothing: no file, branch, event or issue. It prints the fingerprint and, at a gate, the question and both answers.
- `--draft <fingerprint>` refuses to save when the payload is not that draft. Without it the script works as before.

**3. References (`start`, `plan`, `write`, `auto`, `ship`)**

- The agent writes the draft, checks it, shows it, then asks the printed question alone in its form with the two exact answers.
- Approve saves exactly that draft. A design goes on with the plan step and stops before `/gps ship`. A High-risk plan is saved, then it stops.
- Any other answer, free text included, is a change request: change the payload, check, ask again.
- A plan draft is always written to the payload, also when the plan check is off.
- A plain message that clearly approves counts. The page gives tools a recommended text that names gps, the session and the fingerprint.
- A command that saves the waiting draft (`/gps plan`, `write`, `ship`, `auto`) approves it, a High-risk plan included. It never approves a plan that is not drafted yet.
- Under `/gps auto` an approval lets the run go on, into implementation; the page warns tools.
- A resumed grill with a waiting draft starts from that draft.

**4. Evidence:** decision 0029 with the reasons, and one live Claude run of the approval question in a disposable repo, recorded in `docs/COMPATIBILITY.md`; Codex is marked not tested.

**Failure and rollback:** all changes are additive. Older sessions and payloads keep working. Reverting leaves no state behind. A changed draft or a failed check writes nothing, and the payload stays.

## Assumptions & Trade-offs

- An own schema version costs a second number but keeps readers of one command safe from breaking changes in the other.
- The question names the session and not the fingerprint: it stays readable, and the fingerprint comparison and `--draft` catch a changed draft.
- A command typed while a draft waits is the user's approval, also for a High-risk plan. This relaxes the earlier rule of `references/auto.md` for a drafted plan only.
- The agent can still fail to follow the references; the scripts guard what is saved, not what is asked.
- Not doing: older sessions, approving from a script, a field for the "No spec change" reason, changes to the Small flow, and the release.

## Open Questions

None.

## Notes

The repository and the issue are public: do not name the tool that asked for this, or its content, in commits, docs, the issue or the pull request. The release is a separate step that needs the user's yes. New glossary terms: Draft, Draft fingerprint, Approval gate.
