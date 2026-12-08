// tests/fuzz/ticket-model.test.js
const assert = require('assert');
const { splitSections } = require('../../skills/gps/scripts/lib/write-payload');
const {
  TICKET_MODELS, TICKET_EFFORTS, fenceTracker, readTicketModel, readTicketEffort, normalizeTicketModel, normalizeTicketEffort,
} = require('../../skills/gps/scripts/lib/ticket-model');
const {
  fuzzTest, randomString, randomLine, corrupt,
} = require('./fuzz-helpers');

const TICKET = [
  '# Ticket 01: sample', '', '**Model:** heavy', '**Effort:** high', '', '**Acceptance Criteria:**', '- [ ] works', '',
  '```bash', 'npm test', '```', '', '**Notes:**', 'Use `node` here.',
].join('\n');

function ticketText(rng) {
  const kind = rng.int(3);
  if (kind === 0) return TICKET;
  if (kind === 1) return corrupt(rng, TICKET);
  return randomString(rng, { maxTokens: 40 });
}

fuzzTest('ticket-model: arbitrary markdown never crashes the readers', ({ forAll }) => {
  forAll('normalize returns a known model and effort and a clean raw value', ticketText, (text) => {
    const m = normalizeTicketModel(text);
    const e = normalizeTicketEffort(text);
    assert.ok(TICKET_MODELS.includes(m.model));
    assert.ok(TICKET_EFFORTS.includes(e.effort));
    for (const raw of [m.raw, e.raw]) {
      assert.ok(raw === null || (typeof raw === 'string' && !/[\r\n]/.test(raw) && !/^[ \t]|[ \t]$/.test(raw)));
    }
    assert.strictEqual(readTicketModel(text), m.raw);
    assert.strictEqual(readTicketEffort(text), e.raw);
    if (m.raw !== null && TICKET_MODELS.includes(m.raw.toLowerCase())) assert.strictEqual(m.model, m.raw.toLowerCase());
    else assert.strictEqual(m.model, 'inherit');
  });

  forAll('splitSections returns trimmed bodies and string headings', ticketText, (text) => {
    const { preamble, sections } = splitSections(text);
    assert.strictEqual(typeof preamble, 'string');
    for (const { heading, body } of sections) {
      assert.strictEqual(typeof heading, 'string');
      assert.strictEqual(body, body.trim());
    }
  });

  forAll('fenceTracker survives any line sequence', ticketText, (text) => {
    const fence = fenceTracker();
    text.split('\n').forEach((line, i) => assert.strictEqual(typeof fence.inCode(line, i + 1), 'boolean'));
    assert.ok(fence.open === null || (typeof fence.open.length === 'number' && fence.open.length >= 3));
  });
});

fuzzTest('ticket-model: the line outside fences wins', ({ forAll }) => {
  const FENCES = ['```', '````', '~~~', '~~~~~'];
  const names = (list) => list.concat(list.map((x) => x.toUpperCase()), ['max', 'bogus', '']);

  forAll('a Model line after a closed fence decoy is the one read', (rng) => ({
    model: rng.pick(names(TICKET_MODELS)),
    effort: rng.pick(names(TICKET_EFFORTS)),
    fence: rng.pick(FENCES),
    decoy: rng.pick(['fast', 'medium', 'bogus']),
    eol: rng.pick(['\n', '\r\n']),
    pad: rng.pick(['', ' ', '\t']),
    note: randomLine(rng, { pools: ['words'] }),
  }), ({ model, effort, fence, decoy, eol, pad, note }) => {
    const lines = [
      '# Ticket 01: x', '', fence, `**Model:** ${decoy}`, `**Effort:** ${decoy}`, fence, '',
      `**Model:**${pad}${model}${pad}`, `**Effort:**${pad}${effort}${pad}`, '', note,
    ];
    const text = lines.join(eol);
    assert.strictEqual(readTicketModel(text), model);
    assert.strictEqual(readTicketEffort(text), effort);
    const normalized = normalizeTicketModel(text);
    assert.strictEqual(normalized.model, TICKET_MODELS.includes(model.toLowerCase()) ? model.toLowerCase() : 'inherit');
  });

  forAll('lines only inside a fence are ignored', (rng) => ({ fence: rng.pick(FENCES), decoy: rng.pick(TICKET_MODELS) }), ({ fence, decoy }) => {
    const text = `# T\n\n${fence}\n**Model:** ${decoy}\n**Effort:** low\n${fence}\n`;
    assert.deepStrictEqual(normalizeTicketModel(text), { model: 'inherit', raw: null });
    assert.deepStrictEqual(normalizeTicketEffort(text), { effort: 'inherit', raw: null });
  });
});
