---
bump: minor
floor: minor
---
- With the AIDB link on and spec mode on, gps sends the living specs (`.work/specs/`) to AIDB in full: when a session starts, when `/gps finish` merges a delta, at `/gps spec baseline` and at `/gps config --enable-aidb`. The spec files stay the original and AIDB holds a copy (decision 0027). Storing specs needs aidb 0.5.0 or newer; steps still work with 0.4.0.
- `/gps config --enable-aidb` sends the specs again, also when the link is already on: use it for a project that already has specs or after a failed send.
- In spec mode the grill's `AIDB:` line also tells the agent to run `aidb recall --path .work/specs/<capability>` for a capability the request touches, to see the sessions and decisions behind it.
- A failed send never blocks a command: gps prints one warning and carries on.
- With an AIDB repo database, gps's commits also take `.work/aidb/format`, which AIDB raises when it first stores a requirement, next to the event files (decision 0026, amended).
