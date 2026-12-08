# Ticket 01: headless-auth-rules

**Acceptance Criteria:**
- [ ] The auth mode resolves as: `--auth` flag, else `GPS_AUTH`, else `subscription`; any other value from either source is a usage error naming the allowed values.
- [ ] Opt-in resolves headless as true with `--headless`, `--auth`, or `GPS_AUTH=api-key`; `GPS_AUTH=subscription` or unset alone does not.
- [ ] A typed `--inline` or `--delegate` wins over `GPS_AUTH=api-key` with a warning; with `--auth` or `--headless` it is a usage error.
- [ ] `api-key` without a non-empty ANTHROPIC_API_KEY fails with a message naming the variable and how to proceed.
- [ ] Both modes refuse ANTHROPIC_AUTH_TOKEN, CLAUDE_CODE_USE_BEDROCK, CLAUDE_CODE_USE_VERTEX and CLAUDE_CODE_USE_FOUNDRY when set, naming the variable and never its value.
- [ ] The child environment is a copy: `subscription` has no ANTHROPIC_API_KEY (any letter case on Windows), `api-key` has it plus CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1; neither has GPS_AUTH; the parent's environment is not modified.
- [ ] The expected `apiKeySource` is `none` for `subscription` and `ANTHROPIC_API_KEY` for `api-key`.
- [ ] Redaction replaces every occurrence of the key in a string, and no error message contains the key.

**Files to Touch:**
- `skills/gps/scripts/lib/headless-auth.js`
- `tests/lib/headless-auth.test.js`

**Verification Step:**

Run:
```bash
node tests/lib/headless-auth.test.js && npm test
```

Expected:
All tests pass.

**Notes:**

Pure functions taking an env object; no process spawning, no file reads. Never load `.env`. Throw UsageError / GpsError from lib/guard.js.
