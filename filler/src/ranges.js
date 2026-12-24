// Options that are numeric ranges ("< 3.0", "3.0–3.49", "3.5 - 4.0", "3.7+", "Less than 2 years") are
// picked by the number they contain, never by their text.
const N = '(\\d+(?:\\.\\d+)?)';
const UNIT = '(?:\\s*[a-z%/.]+(?:\\s+[a-z]+)?)?';      // "years", "GPA", "%"
const RANGE_FORMS = [
  [new RegExp(`^(?:<|less than|under|below|fewer than)\\s*${N}${UNIT}$`), m => ({ lo: -Infinity, hi: +m[1], hiOpen: true })],
  [new RegExp(`^(?:≤|<=|up to|at most|no more than)\\s*${N}${UNIT}$`), m => ({ lo: -Infinity, hi: +m[1] })],
  [new RegExp(`^(?:>|more than|over|above|greater than)\\s*${N}${UNIT}$`), m => ({ lo: +m[1], hi: Infinity, loOpen: true })],
  [new RegExp(`^(?:≥|>=|at least|minimum)\\s*${N}${UNIT}$`), m => ({ lo: +m[1], hi: Infinity })],
  [new RegExp(`^${N}${UNIT}\\s*(?:\\+|or (?:more|higher|above|greater|over)|and (?:above|up|over|higher))${UNIT}$`), m => ({ lo: +m[1], hi: Infinity })],
  [new RegExp(`^${N}${UNIT}\\s*(?:-|to)\\s*${N}${UNIT}$`), m => ({ lo: +m[1], hi: +m[2] })],
];
export function rangeOf(label) {
  const s = String(label || '').toLowerCase().replace(/[–—−]/g, '-').replace(/(\d),(\d{3})\b/g, '$1$2').replace(/\s+/g, ' ').trim();
  for (const [re, f] of RANGE_FORMS) { const m = s.match(re); if (m) return f(m); }
  return null;
}
const contains = (r, n) => (r.loOpen ? n > r.lo : n >= r.lo) && (r.hiOpen ? n < r.hi : n <= r.hi + 1e-9);
// Two or more ranges, and ranges are most of the options ("Other", "Prefer not to say" may sit alongside).
export function isRangeOptions(options) {
  const ls = (options || []).map(o => o.label);
  const rs = ls.filter(l => rangeOf(l));
  return rs.length >= 2 && rs.length / ls.length >= 0.6;
}
// The range that holds the number in `answer`; when several do, the narrowest. null when none does.
export function pickRange(answer, options) {
  const m = String(answer ?? '').replace(/(\d),(\d{3})\b/g, '$1$2').match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  const hits = (options || []).map(o => ({ o, r: rangeOf(o.label) })).filter(x => x.r && contains(x.r, n));
  if (!hits.length) return null;
  hits.sort((a, b) => (a.r.hi - a.r.lo) - (b.r.hi - b.r.lo));
  return { option: hits[0].o, score: 1 };
}
// The top of a range or the number in a label ("0.0 - 4.0" → 4, "30" → 30).
export const topOf = label => { const r = rangeOf(label); if (r && isFinite(r.hi)) return r.hi; const m = String(label || '').match(/\d+(?:\.\d+)?/); return m ? Number(m[0]) : NaN; };
