# Ticket 03: references-and-decision

**Model:** medium
**Effort:** high

**Acceptance Criteria:**
- [ ] `ship.md` keys the independent ticket review on the printed `Ticket review:` line: `risk` = security, migrations, public API, or no automated Verification Step seen passing; `strict` = the previous list; `off` = none; typed or explicit user requirements still win. It stays ≤ the size limits the tests enforce.
- [ ] `plan.md` keys the plan check on `Plan check:` (`auto` = High-risk per the resume's Size, or 4+ tickets; `always`; `off`).
- [ ] `finish.md` and `auto.md` run the branch review when typed/requested, or when the `Branch review:` value is `always`, or `risk` with Size High-risk; with no `Branch review:` line printed this run (typed finish, small work), `finish.md` reads `review.branch` from `config.js`; resumes without Size fall back to judgment.
- [ ] `start.md`/`write.md` say the agent fills `**Size:**` with the size stated at start; `config.md` documents the `review` keys.
- [ ] `docs/decisions/0021-review-policy.md` records the narrowed default and the setting, noting it supersedes part of 0016's trigger list; 0016 gets a one-line "superseded in part" note; AGENTS.md decision list mentions 0021; README mentions the setting where config is described.
- [ ] `tests/skill.test.js` gains a case asserting that `ship.md` names `Ticket review:` with `risk`/`strict`/`off` and the risk categories, `plan.md` names `Plan check:` with `auto`/`always`/`off`, and `finish.md`/`auto.md` name `Branch review:` with `typed`/`risk`/`always`; it and the size check pass.

**Files to Touch:**
- `skills/gps/references/ship.md`
- `skills/gps/references/plan.md`
- `skills/gps/references/finish.md`
- `skills/gps/references/auto.md`
- `skills/gps/references/start.md`
- `skills/gps/references/write.md`
- `skills/gps/references/config.md`
- `docs/decisions/0021-review-policy.md`
- `docs/decisions/0016-shared-behavioral-roles.md`
- `AGENTS.md`
- `README.md`
- `tests/skill.test.js`

**Verification Step:**

Run:
```bash
node tests/skill.test.js && npm test && node tests/check-skill-size.js --max 200
```

Expected:
All tests pass; size check passes.

**Notes:**

State behavior in the fewest words (AGENTS.md rules for references); no Claude-only tool names. Keep the existing recovery/acceptance rules untouched.
