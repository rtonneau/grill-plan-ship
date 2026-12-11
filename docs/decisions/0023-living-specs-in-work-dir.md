# 0023: Living specs live in `.work/specs`

## Context

gps records what was built (session files, ADRs) but not what the system is required to do. Teams that want spec-driven development reach for OpenSpec, whose CLI, `openspec/` directory and separate proposal gate would duplicate gps's grill, plan and finish.

## Decision

- **Living specs in `.work/specs/<capability>/spec.md`, in OpenSpec syntax** (`### Requirement:` with SHALL or MUST, `#### Scenario:` with WHEN and THEN). Spec mode is on once the folder exists (`/gps spec on`).
- **A gps script merges them.** `spec.js` validates, baselines, amends and covers; `finish` merges the session's delta into the living specs. No OpenSpec CLI is called. Copying `.work/specs/` to `openspec/specs/` works.
- **The delta is folded into the design gate.** The grill drafts the delta (`01-grill/spec/<capability>.md`) with the design the user already approves; there is no separate proposal step.
- **Sizes.** Standard and High-risk sessions carry a delta; a Small session only when it alters a requirement.
- **Coverage refusal at finish.** `finish` refuses while a delta scenario is named by no ticket's criteria (`<capability>/<scenario>` in backticks).
- **Traces are optional.** A tracked file containing `scenario: <capability>/<name>` marks a scenario traced; `/gps spec` reports it, nothing requires it.

## Alternatives rejected

- **Call the OpenSpec CLI:** a new dependency and a second state store beside `.work/`.
- **An `openspec/` directory:** splits project memory across two roots and escapes `GPS_WORK_PATHS` commits.
- **A separate spec gate:** a second approval for the same design.
- **A test mandate (every scenario needs a test):** blocks work on prose-only or manual scenarios; traces stay advisory.

## Consequences

Specs are committed with the session record and reviewed in the same PR. Coverage is checked by name, so a renamed scenario must be renamed in the tickets too.
