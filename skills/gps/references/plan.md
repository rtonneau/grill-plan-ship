# /gps plan

**When:** the grill design is approved, or its draft waits for approval: typing this approves it.

1. `write-prepare.js`. If the grill phase is pending, finish `references/write.md` steps 2–3 now (only for a waiting draft or a design settled in this conversation; otherwise say the grill must be finished first). Relay write-apply's `✅` line.
2. `plan.js`. An `AIDB:` line: run what it names before drafting, and keep the tickets within the decisions in force (or say which one a ticket changes).
3. Draft the tickets from the resume `plan.js` names, with the fields `write-prepare.js`'s ticket block prints: Acceptance Criteria, Files to Touch, a Verification Step command with its expected output, Notes. In spec mode a criterion names each delta scenario it covers as `<capability>/<scenario>` in backticks, exactly. A ticket is one reviewable change that leaves the checks passing, ordered so each builds on committed work. Group by behavior: one ticket per file is too fine, and a one-ticket plan is fine. When the user names a planning skill, draft with it.
4. **Hints** (optional; no line means `inherit`, the session's own): pipe every drafted ticket (one `--- ticket: NN-<slug> ---` block each) into `jev-hints.js` once. It contacts TypeSafe only with saved `jev.enabled` and `jev.consent`; a key alone never authorizes transmission. Do not enable it as part of planning. For a ticket it judged (`used: true`): write `**Model:** <family>`, `**Model (Jev):** <raw> (confidence <n>)`, `**Effort:** <level>` from its line. Otherwise set a hint only when it should differ from the session:
   - Model: `fast` for small, clear, mechanical work; `medium` for ordinary multi-step work; `heavy` for cross-file design or tricky debugging.
   - Effort: `low` when the change is spelled out; `medium` ordinary; `high` subtle or several files to keep consistent; `xhigh` when a mistake would be costly.
5. **Draft:** write the drafted plan to the payload path `write-prepare.js` prints and run `write-apply.js --check` until it passes (neither saves it).
6. **Plan check** (the `Plan check:` line `plan.js` printed: `auto` = High-risk per the resume's `**Size:**` (judge it when the resume has none) or 4 or more tickets; `always`; `off` = skip): `dispatch-prompt.js --role plan-checker --host <claude|codex> --json` and spawn its `call` following `notes` and `lifecycle`. Assess its findings yourself and revise the payload for those you accept, then `write-apply.js --check` again; one plan check per plan. Unavailable spawning: check the draft yourself against the same brief and say so.
7. Show the ticket list. When the last `--check` printed a `Question:` (High-risk work), get the *Approval* of `references/write.md`. Otherwise the design approval covers it: stop with `Next: /gps ship`, which saves and implements them; adjust the payload if the user replies with changes. Stop and ask only if planning changed the approved scope.

**Example:** `/gps plan`
