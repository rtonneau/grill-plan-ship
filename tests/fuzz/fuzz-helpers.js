// tests/fuzz/fuzz-helpers.js
//
// Seeded property testing with Node built-ins only. A fuzz file calls
// fuzzTest(name, body); body gets { forAll, rng, seed, runs }. forAll draws
// `runs` inputs from a generator and checks a property on each.
//
//   GPS_FUZZ_SEED  integer (any other text is hashed); default DEFAULT_SEED
//   GPS_FUZZ_RUNS  inputs per property; default DEFAULT_RUNS
//
// Every fuzz test reports its seed and run count through t.diagnostic, and a
// failure message holds the seed, the run index and the failing input, so a
// failing case replays with the same GPS_FUZZ_SEED.

const assert = require('assert');
const test = require('node:test');
const util = require('util');
const { GpsError } = require('../../skills/gps/scripts/lib/guard');

const DEFAULT_SEED = 20260101;
const DEFAULT_RUNS = 200;

function hashString(text) {
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function readSeed(env = process.env) {
  const raw = env.GPS_FUZZ_SEED;
  if (raw === undefined || raw === '') return DEFAULT_SEED;
  return /^-?\d+$/.test(raw.trim()) ? Number(raw.trim()) >>> 0 : hashString(raw);
}

function readRuns(env = process.env) {
  const raw = env.GPS_FUZZ_RUNS;
  if (raw === undefined || raw === '') return DEFAULT_RUNS;
  const runs = Number(raw);
  if (!Number.isInteger(runs) || runs < 1) throw new Error(`GPS_FUZZ_RUNS must be a positive integer, got "${raw}"`);
  return runs;
}

// mulberry32: a small seedable PRNG returning floats in [0, 1).
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Rng {
  constructor(seed) {
    this.next = mulberry32(seed);
  }

  // Integer in [0, n).
  int(n) {
    return Math.floor(this.next() * n);
  }

  // Integer in [lo, hi].
  range(lo, hi) {
    return lo + this.int(hi - lo + 1);
  }

  chance(p = 0.5) {
    return this.next() < p;
  }

  pick(list) {
    return list[this.int(list.length)];
  }
}

// --- generators --------------------------------------------------------

const WORDS = ['alpha', 'beta', 'x', 'Fix', 'feat', 'a-b', 'v1', '0', '42', 'Z', 'tick_et', 'e.g.', 'foo/bar'];
const PUNCTUATION = [
  '#', '##', '### ', '## ', '- ', '* ', '  - ', '> ', '`', '```', '````', '~~~', '---', '***', '|', '**', '_', '[', ']',
  '(', ')', '<!--', '-->', '<!-- gps:fill ', '{{', '}}', '{{ x }}', '{{x}}', '\\', ':', '**Model:** ', '**Status:** ',
  '--- ticket: ', ' ---', '\t', '  ',
];
const UNICODE = [
  'é', 'ß', 'İ', '日本語', '🙂', '👩‍💻', '\u0301', '\u200b', '\ufeff', '\u2028', '\u2029', '\u0085', '\u202e', '\u0000',
  '\ud800', '\udfff', '\u00a0', '\u3000',
];
const LINE_ENDINGS = ['\n', '\r\n', '\n', '\r', '\n\n', '\r\n\r\n'];

// Random text: tokens of words, markdown punctuation, unicode and line
// endings (CRLF included). `pools` limits which kinds appear.
function randomString(rng, { maxTokens = 12, pools = ['words', 'punctuation', 'unicode', 'eol'] } = {}) {
  const sources = {
    words: WORDS, punctuation: PUNCTUATION, unicode: UNICODE, eol: LINE_ENDINGS, space: [' ', '  '],
  };
  const tokens = [];
  const count = rng.int(maxTokens + 1);
  for (let i = 0; i < count; i++) tokens.push(rng.pick(sources[rng.pick(pools)]));
  return tokens.join(rng.chance(0.5) ? ' ' : '');
}

// One printable line of text without line breaks or edge whitespace.
function randomLine(rng, options = {}) {
  return randomString(rng, { maxTokens: 6, pools: ['words', 'punctuation', 'unicode'], ...options })
    .replace(/[\r\n\u2028\u2029\u0085]+/g, ' ')
    .trim();
}

// Text with `{`, `}` removed, safe to concatenate around "{{ key }}" slots.
const stripBraces = (text) => text.replace(/[{}]/g, '');

function truncate(rng, text) {
  return text.slice(0, rng.int(text.length + 1));
}

const MUTATIONS = [
  (rng, s) => { // delete a range
    const from = rng.int(s.length + 1);
    return s.slice(0, from) + s.slice(from + rng.int(8));
  },
  (rng, s) => { // insert a token
    const at = rng.int(s.length + 1);
    return s.slice(0, at) + randomString(rng, { maxTokens: 3 }) + s.slice(at);
  },
  (rng, s) => { // duplicate a range
    const from = rng.int(s.length + 1);
    const to = Math.min(s.length, from + rng.int(40));
    return s.slice(0, to) + s.slice(from, to) + s.slice(to);
  },
  (rng, s) => { // replace one character
    if (s.length === 0) return s;
    const at = rng.int(s.length);
    return s.slice(0, at) + rng.pick(PUNCTUATION.concat(UNICODE)) + s.slice(at + 1);
  },
  (_rng, s) => s.replace(/\r?\n/g, '\r\n'), // CRLF everywhere
  (rng, s) => { // swap two lines
    const lines = s.split('\n');
    if (lines.length < 2) return s;
    const a = rng.int(lines.length);
    const b = rng.int(lines.length);
    [lines[a], lines[b]] = [lines[b], lines[a]];
    return lines.join('\n');
  },
  (_rng, s) => `\ufeff${s}`, // BOM
];

// A valid sample with 1-3 random edits.
function mutate(rng, text) {
  let out = text;
  const count = rng.range(1, 3);
  for (let i = 0; i < count; i++) out = rng.pick(MUTATIONS)(rng, out);
  return out;
}

// A valid sample cut short or edited: the typical shape of a bad file.
function corrupt(rng, text) {
  return rng.chance(0.35) ? truncate(rng, text) : mutate(rng, text);
}

// --- properties --------------------------------------------------------

// Calls fn; a GpsError (UsageError included) becomes { error }, anything else
// is a bug in the code under test and propagates.
function gpsOutcome(fn) {
  try {
    return { value: fn(), error: null };
  } catch (err) {
    if (err instanceof GpsError) return { value: undefined, error: err };
    throw err;
  }
}

function describeInput(input) {
  return util.inspect(input, { depth: 6, maxStringLength: 600, maxArrayLength: 30, breakLength: Infinity });
}

function fuzzFailure(label, seed, run, input, cause) {
  const message = cause instanceof Error ? cause.message : String(cause);
  const failure = new assert.AssertionError({
    message: `fuzz "${label}" failed (GPS_FUZZ_SEED=${seed}, run ${run}).\n  input: ${describeInput(input)}\n  ${message}`,
    stackStartFn: fuzzFailure,
  });
  failure.cause = cause;
  return failure;
}

// A fuzz test: reports seed and runs through t.diagnostic, then runs body
// with { forAll, rng, seed, runs }. forAll(label, generate, property) draws
// `runs` inputs; each property gets its own stream, derived from the seed and
// the label, so adding a property never changes the others' inputs.
function fuzzTest(name, body, env = process.env) {
  const seed = readSeed(env);
  const runs = readRuns(env);
  test(name, (t) => {
    t.diagnostic(`fuzz "${name}": seed ${seed}, ${runs} runs (set GPS_FUZZ_SEED and GPS_FUZZ_RUNS to change)`);
    const forAll = (label, generate, property, { runs: count = runs } = {}) => {
      const rng = new Rng((seed ^ hashString(`${name}/${label}`)) >>> 0);
      for (let run = 1; run <= count; run++) {
        const input = generate(rng, run);
        try {
          property(input, rng);
        } catch (err) {
          throw fuzzFailure(`${name}/${label}`, seed, run, input, err);
        }
      }
    };
    return body({ forAll, rng: new Rng(seed ^ hashString(name)), seed, runs, t });
  });
}

// Properties that write a file per input draw half the runs: disk access dominates their cost.
const fileRuns = (runs) => ({ runs: Math.max(25, Math.ceil(runs / 2)) });

module.exports = {
  DEFAULT_SEED, DEFAULT_RUNS, readSeed, readRuns, mulberry32, Rng, randomString, randomLine, stripBraces, truncate, mutate,
  corrupt, gpsOutcome, fuzzTest, hashString, fileRuns,
};
