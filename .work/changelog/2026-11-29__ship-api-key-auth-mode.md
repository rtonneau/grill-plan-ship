---
bump: minor
floor: minor
---
- Opt-in headless ship on Claude Code: `/gps ship --headless` (or `/gps auto --headless`) runs each ticket's implementer, and its reviewer when one is needed, as a separate `claude -p` process in auto permission mode. Without the opt-in, ship behaves and authenticates as before.
- `--auth api-key` (or `GPS_AUTH=api-key`; a typed flag wins) bills those runs to your Anthropic Console API credits. It needs `ANTHROPIC_API_KEY`. In the default `subscription` mode, the key is removed from the child so it cannot switch billing. Commands the child runs can read the key in `api-key` mode, so use a dedicated key with a spend limit.
- Each headless run prints its auth mode, and is stopped when the child reports another credential, permission mode or tool limits. gps redacts the key from what it prints and saves.
- New optional `ship.maxBudgetUsd` setting caps what one headless run may spend; there is no cap by default.
