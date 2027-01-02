// skills/gps/scripts/lib/work-size.js
//
// The work size as the agent writes it on the resume's "**Size:**" line: one
// of three words, then nothing, a space or punctuation ("Small (one file)").

const SIZE_RE = /^(small|standard|high-risk)(?=$|[\s.,;:(\u2013\u2014])/i;
const SIZES = { small: 'Small', standard: 'Standard', 'high-risk': 'High-risk' };

// { size: 'Small' | 'Standard' | 'High-risk', note: what follows the word }, or
// null when the text does not start with one of the three.
function parseWorkSize(text) {
  const value = String(text || '').trim();
  const word = value.match(SIZE_RE);
  return word ? { size: SIZES[word[1].toLowerCase()], note: value.slice(word[1].length) } : null;
}

module.exports = { parseWorkSize };
