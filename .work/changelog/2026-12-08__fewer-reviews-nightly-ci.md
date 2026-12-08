---
bump: minor
floor: minor
---
- New `review` settings in `.work/gps-config.json` set how much independent review a session runs: `review.ticket` (`risk`, `strict`, `off`), `review.plan` (`auto`, `always`, `off`) and `review.branch` (`typed`, `risk`, `always`). `/gps config` shows them, and `/gps ship`, `/gps plan` and `/gps auto` print the value in effect.
- Fewer ticket reviews by default: a delegated ticket gets an independent reviewer only when it touches security, migrations or a public API, or when no automated check was seen passing. Set `review.ticket: strict` to keep the previous behavior.
- The grill resume now records the session's size (`**Size:** Small, Standard or High-risk`), so later commands can tell High-risk work apart.
- Fixed: a version with more digits than a safe integer was accepted and then written back wrong; a changelog fragment reason containing a Unicode line separator was silently dropped.
