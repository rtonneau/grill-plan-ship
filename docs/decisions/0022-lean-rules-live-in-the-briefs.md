# 0022: Lean implementation rules live in the shared briefs

## Context

The implementer brief said only to implement the ticket so every Acceptance Criterion holds and to stay in scope. Nothing asked it to reuse existing code, avoid new abstractions or dependencies, or keep the diff small. The reviewers checked regressions and acceptance coverage and were told to skip "speculative or style-only findings", so code beyond the ticket's need passed both. A delegated or headless child is a fresh agent: a skill loaded in the parent's session, such as [ponytail](https://github.com/DietrichGebert/ponytail), never reaches it.

## Decision

- **The implementer brief carries the rules.** A "Smallest complete change" block, adapted from ponytail (MIT): the ladder (skip what no criterion asks for, reuse the codebase, then the standard library or platform, then an installed dependency, then the minimum code), no unrequested abstraction or option, one small test for new non-trivial logic, the `shortcut: <the limit>, <when to upgrade>` comment, and a never-cut list. Both hosts read the same words (0016).
- **Acceptance Criteria win.** Ponytail asks to fix every caller and test; gps narrows it to what the change breaks. Anything else the implementer notices is reported, not fixed, so the ticket's scope holds.
- **Bloat is an actionable P3 scope finding.** The ticket and branch reviewers report code no criterion needs (a new dependency, a single-caller wrapper, an unused option, a duplicate of existing code), naming the item and the smaller form. It is a scope finding, so the rule against style-only findings stands; the parent may reject it with evidence.

## Alternatives rejected

- **Rely on a session skill:** it reaches inline work only, and only on the host that loaded it.
- **An advisory, non-blocking note:** bloat would still pass, since nothing would act on it.
- **Adopt the rest of ponytail:** its status band, board, review and audit duplicate gps's cost reporting and `/gps finish --review`; its "question the request" mode is the grill's job; its closing "what I skipped" line is covered by the READY/BLOCKED report.

## Consequences

A P3 scope finding can use up a ticket's one correction pass. The reviewer must name a concrete item, which keeps the check from turning into taste. Shortcut comments now have one form, which `/gps finish` can collect.
