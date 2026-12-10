# Implementation Plan

**Session:** lean-implementer-brief
**Date:** 2026-12-10T09:35:43.530Z
**Estimated effort:** 3 hours

## Strategy

Two tickets. First the text changes that reach every child: lean rules in the implementer brief, the P3 scope check in both reviewer briefs, decision 0022, the README credit and the audit-into-scout example. Then the one code change: `start.js` records a start commit and `/gps finish` lists the `shortcut:` comments the session added, with the typed and chained behavior in `finish.md`.

## Tickets Overview

- **Ticket 1:** Lean implementer rules, the P3 scope check for both reviewers, decision 0022, README credit and the scout `--from` audit example.
- **Ticket 2:** `start.js` records the start commit; `finish.js` collects session-added `shortcut:` comments into its output, JSON, INDEX.md and PR body; `finish.md` asks once on a typed finish and only lists them on a chained one.

## Sequencing Rationale

Ticket 1 defines the `shortcut: <the limit>, <when to upgrade>` form that ticket 2 collects, and is independent of any script. Ticket 2 builds on it and carries the only state change.

## Risks & Mitigation

- **Risk:** the P3 scope check reads as license for style nitpicks and burns the one correction pass → **Mitigation:** the line requires a concrete item (dependency, single-caller wrapper, unused option, duplicate of existing code) and the smaller form, and says it is a scope finding, not style; the parent still rejects with evidence.
- **Risk:** collection picks up `shortcut:` in docs or session state (this session's own briefs and resume mention it) → **Mitigation:** exclude `.work/`, and match only a comment marker directly before `shortcut:` (e.g. `//`, `#`, `/*`, `*`, `--`, `<!--`, `;`, `%`), not backtick-quoted mentions; a test covers a markdown mention that must not match.
- **Risk:** the new `.session-config.json` field breaks older sessions → **Mitigation:** an absent start commit means no collection on a branchless session; a regression test covers an older session.

## Assumptions

- Only planned sessions on GitHub projects have `config.git`; every other session uses the recorded start commit.
- `finish.js --json` is not part of the versioned status contract (docs/STATUS-JSON.md), so a new `shortcuts` field needs no schema bump.
- Ideas captured from shortcuts go to the Project backlog through the idea skill's capture steps; no new idea script.
