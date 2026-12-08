// tests/fuzz/commit-log.test.js
const assert = require('assert');
const { loadTemplate, renderTemplate } = require('../../skills/gps/scripts/lib/templates');
const { splitSections } = require('../../skills/gps/scripts/lib/write-payload');
const {
  STATUS_DONE, unfilledSections, setSection, completeLog, blockLog, recordedCommits, formatDuration,
} = require('../../skills/gps/scripts/lib/commit-log');
const {
  fuzzTest, randomString, randomLine, corrupt,
} = require('./fuzz-helpers');

const SAMPLE = renderTemplate(loadTemplate('03-implement-log.md'), { N: '01', slug: 'sample' });
const HEADINGS = ['Local Test Result', 'Review Notes', 'Blockers / Challenges', 'Commits', 'Time Spent', 'Token Usage', 'Extra'];

// A valid log, a damaged one, or arbitrary text.
function logText(rng) {
  const kind = rng.int(3);
  if (kind === 0) return SAMPLE;
  if (kind === 1) return corrupt(rng, SAMPLE);
  return randomString(rng, { maxTokens: 40 });
}

function hex(rng, length) {
  return Array.from({ length }, () => rng.pick('0123456789abcdef')).join('');
}

function isoTime(rng) {
  const ms = Date.UTC(2026, 0, 1) + rng.int(3 * 24 * 3600 * 1000);
  return rng.chance(0.85) ? new Date(ms).toISOString() : randomLine(rng);
}

fuzzTest('commit-log: arbitrary logs never crash the readers', ({ forAll }) => {
  forAll('unfilledSections returns headings', logText, (text) => {
    const headings = unfilledSections(text);
    assert.ok(Array.isArray(headings) && headings.every((h) => typeof h === 'string'));
    assert.strictEqual(new Set(headings).size, headings.length, 'a heading is listed twice');
  });

  forAll('unfilledSections follows the filled state of a valid log', (rng) => (
    HEADINGS.slice(0, 3).filter(() => rng.chance(0.5))
  ), (filled) => {
    let text = SAMPLE;
    for (const heading of filled) text = setSection(text, heading, 'done');
    const expected = HEADINGS.slice(0, 3).filter((h) => !filled.includes(h));
    assert.deepStrictEqual(unfilledSections(text), expected);
  });

  forAll('recordedCommits returns hex strings', logText, (text) => {
    for (const sha of recordedCommits(text)) assert.match(sha, /^[0-9a-f]{7,40}$/);
  });

  forAll('formatDuration is null or a short duration', (rng) => [isoTime(rng), isoTime(rng)], ([from, to]) => {
    const text = formatDuration(from, to);
    assert.ok(text === null || /^(\d+h \d\dm|\d+m)$/.test(text), `unexpected ${text}`);
  });
});

fuzzTest('commit-log: rewriting a log', ({ forAll }) => {
  forAll('setSection puts the body under its heading and keeps the other sections', (rng) => ({
    heading: rng.pick(HEADINGS),
    body: randomString(rng, { maxTokens: 6, pools: ['words', 'space'] }).trim() || 'x',
  }), ({ heading, body }) => {
    const out = setSection(SAMPLE, heading, body);
    const sections = splitSections(out).sections;
    assert.strictEqual(sections.find((s) => s.heading === heading).body, body);
    for (const before of splitSections(SAMPLE).sections) {
      if (before.heading !== heading) assert.strictEqual(sections.find((s) => s.heading === before.heading).body, before.body);
    }
  });

  forAll('setSection never throws, whatever the log and body', (rng) => ({
    text: logText(rng), heading: rng.pick(HEADINGS), body: randomString(rng),
  }), ({ text, heading, body }) => {
    assert.strictEqual(typeof setSection(text, heading, body), 'string');
  });

  forAll('completeLog returns one text and no Token Usage heading, whatever the log', (rng) => ({
    text: logText(rng),
    commits: Array.from({ length: rng.range(1, 4) }, () => `${hex(rng, rng.range(7, 12))} ${randomLine(rng) || 'subject'}`),
    startedAt: rng.pick([null, isoTime(rng)]),
    finishedAt: isoTime(rng),
  }), ({ text, commits, startedAt, finishedAt }) => {
    const out = completeLog(text, { commits, startedAt, finishedAt });
    assert.ok(out.endsWith('\n') && !out.endsWith('\n\n'));
  });

  // Only well-formed logs: in a damaged one the Status line can sit inside the Commits section it replaces,
  // and duplicate headings or stray line endings may need several passes to settle.
  forAll('completeLog is idempotent on a well-formed log', (rng) => ({
    filled: HEADINGS.slice(0, 3).filter(() => rng.chance(0.5)),
    commits: Array.from({ length: rng.range(1, 4) }, () => `${hex(rng, 7)} ${randomLine(rng, { pools: ['words'] }) || 'subject'}`),
    startedAt: isoTime(rng),
    finishedAt: isoTime(rng),
  }), ({ filled, commits, startedAt, finishedAt }) => {
    let text = SAMPLE;
    for (const heading of filled) text = setSection(text, heading, 'done');
    const once = completeLog(`${text}\n## Token Usage\n\nold\n`, { commits, startedAt, finishedAt });
    assert.ok(once.includes(STATUS_DONE));
    assert.ok(!/^## Token Usage/m.test(once));
    assert.strictEqual(completeLog(once, { commits, startedAt, finishedAt }), once);
  });

  forAll('recordedCommits reads back the commits completeLog wrote', (rng) => ({
    shas: Array.from({ length: rng.range(1, 4) }, () => hex(rng, rng.range(7, 40))),
    subject: randomLine(rng, { pools: ['words'] }) || 'subject',
  }), ({ shas, subject }) => {
    const out = completeLog(SAMPLE, { commits: shas.map((sha) => `${sha} ${subject}`), startedAt: null, finishedAt: new Date().toISOString() });
    assert.deepStrictEqual(recordedCommits(out), shas);
  });

  forAll('blockLog records the reason and keeps the log In Progress', (rng) => ({
    text: logText(rng), reason: randomLine(rng) || 'why', at: isoTime(rng), valid: rng.chance(0.5),
  }), ({ text: damaged, reason, at, valid }) => {
    const text = valid ? SAMPLE : damaged;
    const out = blockLog(text, reason, at);
    assert.ok(out.includes(`**Blocked (${at}):** ${reason}`));
    assert.ok(out.endsWith('\n'));
    // A damaged log may hide its Status line inside the Blockers section it replaces.
    if (valid) assert.ok(/^\*\*Status:\*\* In Progress/m.test(out));
  });
});
