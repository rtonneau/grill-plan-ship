---
bump: minor
floor: minor
---
- AIDB link (opt-in): `/gps config --enable-aidb` sets `aidb.enabled`, and gps then stores every step of a session in [AIDB](https://github.com/rtonneau/AIDB), a local project memory, through `aidb gps record`. The saved grill also gives its size, its design and the names of the requirements it changes, so the design becomes a decision that `aidb recall` finds.
- With the link on, `/gps start` tells the agent to look up past decisions with `aidb recall` before it asks grill questions; the skill pre-approves that one read-only command.
- With the link on and an AIDB repo database, gps's `chore(gps)` commits also take the event files in `.work/aidb/events/`, so the tree stays clean and the memory travels with the session branch (decision 0026).
- A missing, failing or slow `aidb` never blocks a command: gps prints one warning that names `aidb gps import` as the catch-up and carries on. With the link off, no `aidb` process is started.
- `/gps config` shows `aidb.enabled` and, with the link on, whether `aidb` is found.
