#!/usr/bin/env node

/**
 * session-texts.js [--json]
 *
 * The current session's design, spec changes, plan and tickets as text, each
 * none, draft or saved, with the draft's fingerprint and, when the draft waits
 * for the user's approval, the exact question and approve answer. For tools
 * that show a session; --json is a versioned contract (docs/SESSION-TEXTS.md).
 * The text mode is a summary. Read-only. No current session is not an error.
 */

const { main } = require('./lib/cli');
const { contractHeader } = require('./lib/plugin-version');
const { SESSION_TEXTS_SCHEMA, buildSessionTexts, renderSessionTexts } = require('./lib/session-texts');

main({
  usage: 'session-texts.js [--json]',
  run({ projectRoot }) {
    const texts = buildSessionTexts(projectRoot);
    return { text: renderSessionTexts(texts), data: { ...contractHeader(SESSION_TEXTS_SCHEMA), ...texts } };
  },
});
