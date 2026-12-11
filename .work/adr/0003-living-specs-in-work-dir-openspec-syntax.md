# Living specs live in .work/specs in OpenSpec syntax, merged by a gps script

_ADR 0003, recorded 2026-12-11 (session 2026-12-11__openspec-spec-driven)._

<!-- Format adapted from mattpocock-skills' domain-modeling (ADR-FORMAT.md): https://github.com/mattpocock/skills.git -->

gps adopts spec-driven development from OpenSpec (Fission-AI) but keeps the living specs in `.work/specs/<capability>/spec.md`, written in OpenSpec's Markdown syntax (`### Requirement:` with SHALL/MUST, `#### Scenario:` with WHEN/THEN, deltas under `## ADDED / MODIFIED / REMOVED Requirements`), and merges a session's spec delta with a gps script built on Node built-ins. The OpenSpec CLI was rejected as a dependency: it needs Node ≥ 22.20 on every machine, expects an `openspec/` tree at the repo root, and would put an exact step outside gps's scripts; using its syntax keeps the files familiar and portable to OpenSpec later. Spec mode is on exactly when `.work/specs/` exists.
