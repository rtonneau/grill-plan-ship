# Ticket 05: finish-merge

**Status:** ✅ Done

## Local Test Result

Ran `node tests/finish.test.js && node tests/finish-recovery.test.js && node tests/github-flow.test.js && npm test` (output kept in .scratch/tests/2026-12-11__openspec-spec-driven/evidence/05-verification.txt):

- finish.test.js: all assertions passed; finish-recovery.test.js: all assertions passed; github-flow.test.js: passed.
- npm test: tests 170, pass 170, fail 0 (exit 0).
- tests/lib/spec.test.js (new planMerge, deltaCounts cases) passed on its own; mutating planMerge so it never recognizes an already-applied delta made it fail, then restored.
- check-skill-size.js --max 200: SKILL.md 81 lines.

Correction pass 1 (F1a, F3), output in .scratch/tests/2026-12-11__openspec-spec-driven/evidence/05-correction-verification.txt:
- Both new tests were red first: tests/lib/spec.test.js failed with `RENAMED TO "Z": a requirement with that name already exists`, tests/lib/spec-store.test.js failed with uncovered `[]` instead of `['auth/Valid']`.
- After the fixes: tests/lib/spec.test.js, tests/lib/spec-store.test.js, tests/spec.test.js pass; `node tests/finish.test.js && node tests/finish-recovery.test.js && node tests/github-flow.test.js && npm test` exit 0 (npm test: tests 170, pass 170, fail 0); check-skill-size.js --max 200: SKILL.md 81 lines.

New cases: finish.test.js (coverage refusal listing two scenarios with case-sensitive match and nothing changed; merge creating cart, changing auth with rename/modify/add, deleting legacy; finish commit holds .work/specs/*; INDEX counts; delta no longer applying after a living spec changed, then fixed through spec.js amend; bounded Small session without coverage check; deleting the last requirement of the only capability leaves .gitkeep; spec mode without a delta adds nothing). finish-recovery.test.js (spec_merged recorded then record commit fails: retry skips re-validation and merge; crash after the specs were written and before spec_merged: retry records the event and merges once; PR body lists +A ~M -R →N; non-spec PR body has no spec section).

## Review Notes

Parent: base 9fd033df836476fb2befa7e5a7763271247cbbde; working tree clean before implementation; delegated implementer. Coverage function deltaCoverage and session delta helpers live in lib/spec-store.js (tickets 02-03).

Implementer (parent accepts). Against the Acceptance Criteria:

1. Coverage refusal: checkFinishable (before commitRemainingChanges) uses deltaCoverage(sessionDir).uncovered; it throws listing `<capability>/<scenario>` with a hint naming spec.js amend. All tickets are Done by then, so "no ticket names it" equals "no Done ticket names it". Tested, nothing changed on refusal.
2. Re-validation: planMerge validates each delta against the living specs read from the checked-out branch; errors are listed as `<capability>: <problem>`. Tested by rewriting a living spec after the grill.
3. Merge: mergeSpecs writes (replaceFile) or deletes spec.md, keeps .work/specs/ tracked with a .gitkeep when it would be left empty, then recordEvent spec_merged (detail.capabilities). It runs after the PR/issue steps and before INDEX.md, so the timeline has the event and `.work/specs` (already in GPS_WORK_PATHS) goes in the chore(gps) finish commit.
4. Idempotence: a recorded spec_merged skips check and merge. When no event exists, lib/spec.js deltaApplied recognizes a delta whose result the living spec already shows (per capability, comparing requirement content; a missing file stands for a merge that removed everything), so a crash after writing records the event and writes nothing twice; a half-merged session only writes the capabilities still to do. A same-named requirement with other content is an error, not "already merged".
5. Bounded session: the coverage check is skipped when the plan was never started; the delta still re-validates and merges.
6. INDEX.md and the PR body get a "## Spec changes" section (`- <capability> +A ~M -R →N`) only when the session has a delta; the output gets a "📐 Spec merged" line and --json a `spec` array, both only with a delta.
7. Without .work/specs/ nothing is read or added: the pre-existing finish tests pass unchanged.

Changes beyond the listed files, needed by the change: docs/STATUS-JSON.md lists the new event `spec_merged` (tests/status-json-doc.test.js requires every recorded event to be documented); tests/lib/spec.test.js covers the new pure helpers. Reference finish.md gained one "Spec mode" paragraph (22 lines).
Parent review round 1: independent reviewer (opus, xhigh), base 9fd033d, frozen diff. REVIEWED with three P3 notes, no P0-P2, no verification gaps (saved evidence 170/170).
- F1a (accepted, actionable): lib/spec.js deltaApplied does not recognize an applied delta with RENAMED A->B plus ADDED A (requires !byName.has(from)); a crash after the write and before spec_merged leaves finish stuck on 'RENAMED TO B already exists'. Fix: recognize the rename when the re-added old name is itself in the delta's ADDED (as REMOVED+readd already does), with a test.
- F1b (rejected): a REMOVED-only delta naming an absent requirement counted as applied is correct when the base already removed it; grill validation refuses a typo at write time.
- F2 (rejected): deltaApplied export is used by tests/lib/spec.test.js; the 📐 line and --json spec array let the chained finish relay the merge; both small and tested.
- F3 (accepted, actionable; code from ticket 02 but this ticket's Notes require it): lib/spec-store.js deltaCoverage uses criteria.includes(key), so 'auth/Valid' is covered by a criterion naming 'auth/Valid login holds'. Required: a scenario is named only by an exact, trimmed, case-sensitive '<capability>/<scenario name>' reference; a longer scenario name never covers a shorter one. Plan.md asks criteria to write it in backticks, so match backtick spans whose trimmed content equals the key (and keep any existing plain-text form only if it cannot over-match). Add tests in tests/lib/spec-store.test.js (and keep finish/spec coverage tests passing).
Correction pass 1 of 1 (recovery allowance): fresh implementer fixes F1a and F3 only.
Correction results (implementer, parent accepts); F1b and F2 left as rejected:
- F1a fixed: lib/spec.js deltaApplied now accepts a RENAMED A->B whose old name A is back in the delta's ADDED (`readded.has(from) || !byName.has(from)`); the last check still compares the re-added A by content. Test in tests/lib/spec.test.js (rename plus ADDED of the old name: applies on the base, writes nothing once merged).
- F3 fixed: lib/spec-store.js deltaCoverage matches only backtick spans of the ticket's Acceptance Criteria whose trimmed content equals `<capability>/<scenario>` (namedSpans; case-sensitive, exact). Plain-text mentions no longer count, because a plain mention cannot tell `auth/Valid` from `auth/Valid login holds`; a longer name never covers a shorter one; the Notes section is not read. Shortcut noted in the code: a scenario name holding a backtick cannot be named, rename it with spec.js amend. New test block in tests/lib/spec-store.test.js (longer name, plain text, other case, padded span, a span-gap mention, Notes mention).
- Callers and fixtures that named scenarios in plain text now use backticks: tests/finish.test.js (CRITERIA; the refusal case also checks that a longer reference `auth/Lockout again` does not cover `auth/Lockout`), tests/finish-recovery.test.js (CRITERIA), tests/spec.test.js (coverage ticket). The two coverage hints (finish.js, spec.js) and references/plan.md say "in backticks, exact", so the agent that plans writes what the check reads.

Parent review round 2 (fresh reviewer, opus xhigh, base 9fd033d): F1a and F3 confirmed fixed, all seven criteria met; three P3 items: (1) tests/finish.test.js 'hint works' replace was a no-op after the backtick change; (2) deltaApplied exported but unused outside lib/spec.js (round-1 F2 rejection reason no longer held); (3) plan-checker brief did not say 'in backticks, exactly'. Parent fixed all three inline (a few lines; the correction allowance was used, so no new child): the replace now matches the backticked line and asserts it changed the ticket, the export is dropped, the brief and its dispatch-prompt assertion say 'in backticks, exactly'. Parent ran finish, dispatch-prompt, lib/spec, finish-recovery and github-flow tests (exit 0), npm test 170/170, size check OK.
Parent review round 3 (fresh reviewer, sonnet medium): REVIEWED, no findings, no gaps.
Accepted: all Acceptance Criteria met, verification credible, no unresolved actionable findings. Note: F3 tightens coverage to backticked exact references (plan.md, the plan-checker brief and the finish hint say so). Model: opus (requested heavy), effort xhigh.

## Blockers / Challenges

- The finish tests are slow on Windows (about 1 minute each); built the spec session once with copyFixture.
- On Windows, git autocrlf rewrites living specs as CRLF after a branch switch; the parsers already read CRLF, and the tests compare through git show with \r removed.
- Spec checks leave the finish journal and PR flow untouched; no blocker.
- Correction pass: none. Backtick-only naming is a behavior tightening: an old session whose tickets name scenarios in plain text now refuses at finish with the coverage hint (the hint says how to name them).

## Commits

- b4767ee feat: finish checks scenario coverage and merges the spec delta into the living specs (ticket 05)

## Time Spent

48m (ticket-start.js to ticket-complete.js)
