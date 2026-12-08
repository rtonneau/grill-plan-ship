# 0021: Independent review follows a configurable policy; the default is narrower

_Supersedes part of decision 0016: its trigger list for the independent ticket review. Everything else in 0016 stands._

## Context

0016 had the parent spawn a fresh reviewer whenever a delegated ticket touched security, persisted state, migrations, public APIs or delivery, or spanned components with interacting behavior. In gps's own work almost every ticket touches persisted state or delivery, so almost every ticket paid for a review, and the plan check and branch review added more. The cost was constant, whatever the ticket's risk or the strength of its automated checks.

## Decision

- **Three settings** in `.work/gps-config.json`, edited by hand and shown by `config.js`: `review.ticket` (`risk` | `strict` | `off`), `review.plan` (`auto` | `always` | `off`) and `review.branch` (`typed` | `risk` | `always`). Defaults: `risk`, `auto`, `typed`.
- **`risk` is the new ticket default.** An independent ticket review runs when the ticket changes security, migrations or public APIs, or when no automated Verification Step was seen passing. `strict` keeps 0016's full list; `off` never reviews.
- **Plan check `auto`** keeps today's trigger: High-risk work or four or more tickets. **Branch review `typed`** keeps today's: only on `--review`; `risk` adds High-risk work, `always` adds every planned session (small work has no session branch to review).
- **Scripts print the effective value** (`Ticket review:`, `Plan check:`, `Branch review:`), so the agent acts on a line, not on a config lookup. A typed or explicit user requirement for review always wins over the setting.
- **The grill resume records `**Size:**`** (Small, Standard or High-risk, the size stated at `/gps start`, decision 0013) so `risk` and `auto` have a durable input. A resume without it falls back to the agent's judgment.

## Alternatives rejected

- **Keep 0016's list as the default:** it made review near-universal, so it stopped being a signal.
- **Remove independent review:** the risky categories and unverified tickets are where a second reader pays off.
- **Parse the policy in a script and spawn:** spawning and acceptance stay the parent's judgment (0016).

## Consequences

A narrower default lets a bug through that a reviewer might have caught in a ticket the parent judged low-risk and whose check passed; `review.ticket: strict` restores the old behavior. The agent's reading of Size and of "seen passing" is judgment, so tests cover the printed lines and the references' wording, not the agent's decisions.
