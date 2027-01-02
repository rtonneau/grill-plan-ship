// tests/fuzz/write-payload.test.js
const assert = require('assert');
const { loadTemplate, renderTemplate } = require('../../skills/gps/scripts/lib/templates');
const {
  splitSections, parsePayload, expectedHeadings, expectedFields, validatePayload, validateSpecPayload, renderPhaseFile, buildSkeleton, renderTicket,
} = require('../../skills/gps/scripts/lib/write-payload');
const {
  fuzzTest, randomString, randomLine, corrupt, gpsOutcome,
} = require('./fuzz-helpers');

const UNFILLED_RE = /<!--\s*gps:fill\b|\{\{[^}]+\}\}/;
const isUnfilled = (text) => UNFILLED_RE.test(text);
const render = (file) => renderTemplate(loadTemplate(file), { 'feature-name': 'f', timestamp: 't' });
const PHASE_TEXT = { grill: render('01-grill-resume.md'), plan: render('02-plan.md') };
const TICKET_TEMPLATE = loadTemplate('02-ticket.md');

const FILLED_BODY = ['Plain text.', '- a bullet', '**Model:** fast', '**Model:** huge', '**Effort:** max', '**Effort:** low', '**Model:**'];
const SLUGS = ['add-parser', 'x', 'a.b', 'fix_it', 'Bad Slug', '', '[slug]', 'a--b'];

// A payload for `phase`: the real headings, some bodies filled, some missing or empty, tickets with odd model lines.
function payload(rng, phase) {
  const parts = [];
  if (rng.chance(0.7)) parts.push(`**Branch:** ${randomLine(rng, { pools: ['words'] })}`);
  for (const heading of expectedHeadings(PHASE_TEXT[phase])) {
    if (rng.chance(0.1)) continue;
    const body = rng.chance(0.1) ? '' : rng.chance(0.15) ? '<!-- gps:fill hint -->' : `${rng.pick(FILLED_BODY)}\n${randomLine(rng)}`;
    parts.push(`## ${rng.chance(0.05) ? 'Unknown' : heading}\n\n${body}`);
  }
  for (let i = rng.int(4); i > 0; i--) {
    const name = `${String(rng.int(100)).padStart(2, '0')}-${rng.pick(SLUGS)}`;
    const lines = [rng.pick(FILLED_BODY), rng.pick(FILLED_BODY), randomLine(rng)];
    if (rng.chance(0.2)) lines.push(rng.pick(['```', '~~~']));
    parts.push(`--- ticket: ${name} ---\n\n${lines.join('\n')}`);
  }
  return parts.join('\n\n');
}

function payloadText(rng) {
  const kind = rng.int(3);
  if (kind === 0) return payload(rng, rng.pick(['grill', 'plan']));
  if (kind === 1) return corrupt(rng, payload(rng, 'plan'));
  return randomString(rng, { maxTokens: 40 });
}

fuzzTest('write-payload: parsing', ({ forAll }) => {
  forAll('splitSections never throws', (rng) => randomString(rng, { maxTokens: 40 }), (text) => {
    const { preamble, sections } = splitSections(text);
    assert.strictEqual(typeof preamble, 'string');
    for (const s of sections) assert.ok(typeof s.heading === 'string' && s.body === s.body.trim());
  });

  forAll('parsePayload never throws and reports problems as errors', payloadText, (text) => {
    const parsed = parsePayload(text);
    assert.ok(Array.isArray(parsed.sections) && Array.isArray(parsed.tickets) && Array.isArray(parsed.errors));
    assert.ok(parsed.errors.every((e) => typeof e === 'string'));
    for (const t of parsed.tickets) assert.strictEqual(t.fileName, `${t.name}.md`);
  });

  forAll('spec blocks parse and validate without throwing', (rng) => `${payloadText(rng)}\n--- spec: ${rng.pick(['auth', 'Bad Name', ''])} ---\n${randomString(rng, { maxTokens: 30 })}`, (text) => {
    const parsed = parsePayload(text, { specs: true });
    assert.strictEqual(parsePayload(text).specs.length, 0); // blocks only count in spec mode
    const errors = validateSpecPayload(parsed, { living: [], isUnfilled });
    assert.ok(errors.every((e) => typeof e === 'string' && e.length > 0));
  });

  forAll('parsePayload reads back what a payload is built from', (rng) => ({
    sections: Array.from({ length: rng.int(5) }, (_, i) => ({
      heading: `Section ${i} ${randomLine(rng, { pools: ['words'] })}`.trim(),
      body: Array.from({ length: rng.range(1, 3) }, () => `x ${randomLine(rng, { pools: ['words', 'unicode'] })}`.trim()).join('\n'),
    })),
    tickets: Array.from({ length: rng.int(4) }, (_, i) => ({
      name: `${String(i + 1).padStart(2, '0')}-${rng.pick(['add-parser', 'fix-it', 'x'])}`,
      body: `x ${randomLine(rng, { pools: ['words'] })}`.trim(),
    })),
    eol: rng.pick(['\n', '\r\n']),
  }), ({ sections, tickets, eol }) => {
    const text = [
      ...sections.map((s) => `## ${s.heading}\n\n${s.body}`),
      ...tickets.map((t) => `--- ticket: ${t.name} ---\n\n${t.body}`),
    ].join('\n\n').replace(/\n/g, eol);
    const parsed = parsePayload(text);
    assert.deepStrictEqual(parsed.errors, []);
    assert.deepStrictEqual(parsed.sections, sections);
    assert.deepStrictEqual(parsed.tickets.map(({ name, body }) => ({ name, body })), tickets);
  });
});

fuzzTest('write-payload: validation and rendering', ({ forAll }) => {
  for (const phase of ['grill', 'plan']) {
    forAll(`validatePayload (${phase}) returns a list of messages`, payloadText, (text) => {
      const errors = validatePayload(parsePayload(text), {
        expectedHeadings: expectedHeadings(PHASE_TEXT[phase]),
        expectedFields: expectedFields(PHASE_TEXT[phase]),
        phase,
        isUnfilled,
      });
      assert.ok(Array.isArray(errors) && errors.every((e) => typeof e === 'string' && e.length > 0));
    });
  }

  forAll('validatePayload with no expectations still returns a list', payloadText, (text) => {
    const errors = validatePayload(parsePayload(text), { expectedHeadings: [], phase: 'plan', isUnfilled });
    assert.ok(Array.isArray(errors));
  });

  forAll('a payload with the expected headings, filled, validates for the grill phase', (rng) => (
    expectedHeadings(PHASE_TEXT.grill).map((heading) => `## ${heading}\n\nx ${randomLine(rng, { pools: ['words'] })}`).join('\n\n')
  ), (text) => {
    const fields = Object.fromEntries(expectedFields(PHASE_TEXT.grill).map((label) => [label, 'filled']));
    const parsed = { ...parsePayload(text), fields };
    assert.deepStrictEqual(validatePayload(parsed, {
      expectedHeadings: expectedHeadings(PHASE_TEXT.grill), expectedFields: expectedFields(PHASE_TEXT.grill), phase: 'grill', isUnfilled,
    }), []);
  });

  forAll('renderPhaseFile keeps the heading order and never throws', (rng) => ({
    phase: rng.pick(['grill', 'plan']),
    text: payloadText(rng),
  }), ({ phase, text }) => {
    const parsed = parsePayload(text);
    const out = renderPhaseFile(PHASE_TEXT[phase], parsed.sections, parsed.fields);
    assert.ok(out.endsWith('\n'));
    // An unclosed fence in a body (reported by parsePayload) would swallow the headings after it on a re-read.
    if (parsed.errors.length === 0) {
      const given = new Set(parsed.sections.map((s) => s.heading)); // a section the payload lacks is left out
      assert.deepStrictEqual(splitSections(out).sections.map((s) => s.heading), expectedHeadings(PHASE_TEXT[phase]).filter((x) => given.has(x)));
      assert.ok(!out.includes('\n\nundefined\n'));
    }
  });

  forAll('buildSkeleton and expectedFields read a corrupted phase file without crashing', (rng) => ({
    phase: rng.pick(['grill', 'plan']), text: corrupt(rng, PHASE_TEXT[rng.pick(['grill', 'plan'])]),
  }), ({ phase, text }) => {
    assert.strictEqual(typeof buildSkeleton(text, phase), 'string');
    assert.ok(Array.isArray(expectedFields(text)) && Array.isArray(expectedHeadings(text)));
  });

  forAll('renderTicket accepts every ticket name parsePayload accepts', payloadText, (text) => {
    const parsed = parsePayload(text);
    const bad = new Set(parsed.errors.map((e) => e.match(/^Invalid ticket name "(.*)": /)).filter(Boolean).map((m) => m[1]));
    for (const ticket of parsed.tickets) {
      if (bad.has(ticket.name)) continue;
      assert.ok(renderTicket(ticket).startsWith('# Ticket '));
    }
  });

  forAll('validatePayload reads the ticket template without crashing', () => TICKET_TEMPLATE, (body) => {
    const { error } = gpsOutcome(() => validatePayload({
      sections: [], fields: {}, errors: [], tickets: [{ name: '01-x', fileName: '01-x.md', body: body.trim() }],
    }, { expectedHeadings: [], phase: 'plan', isUnfilled }));
    assert.strictEqual(error, null);
  }, { runs: 1 });
});
