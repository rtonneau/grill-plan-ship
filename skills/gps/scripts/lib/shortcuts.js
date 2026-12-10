// skills/gps/scripts/lib/shortcuts.js
//
// The `shortcut:` comments a session added: a comment marker directly before
// `shortcut:` in a line added since the session began. /gps finish lists them
// so each can become an Idea. Pure reads; never throws.

const { mergeBase, addedLinesSince } = require('./git');

// A comment marker, optional blanks, then `shortcut:` and the text.
const SHORTCUT_RE = /(?:\/\/|\/\*|<!--|--|#|\*|;|%)[ \t]*shortcut:[ \t]*(.*)$/;

// True when an odd count of one quote kind precedes `index`: the marker sits inside a string literal.
const insideString = (before) => ['\'', '"', '`'].some((q) => before.split(q).length % 2 === 0);

// The text after `shortcut:`, without a closing `*/` or `-->`; null when the line has none.
function shortcutText(line) {
  const match = SHORTCUT_RE.exec(line);
  if (!match || insideString(line.slice(0, match.index))) return null;
  return match[1].replace(/\s*(?:\*\/|-->)\s*$/, '').trim();
}

// The diff base: the merge-base with the base branch for a branch session,
// else the commit recorded at start; null when neither exists.
function shortcutBase(projectRoot, config) {
  if (config.git) return config.git.base_branch ? mergeBase(projectRoot, config.git.base_branch) : null;
  return typeof config.start_commit === 'string' && config.start_commit ? config.start_commit : null;
}

// [{ file, line, text }] in diff order; [] with no base.
function collectShortcuts(projectRoot, config) {
  const base = shortcutBase(projectRoot, config);
  if (!base) return [];
  const found = [];
  for (const added of addedLinesSince(projectRoot, base)) {
    if (added.file.startsWith('.work/')) continue;
    const text = shortcutText(added.text);
    if (text !== null) found.push({ file: added.file, line: added.line, text });
  }
  return found;
}

const describeShortcut = (s) => `${s.file}:${s.line} — ${s.text}`;

module.exports = { collectShortcuts, shortcutText, describeShortcut };
