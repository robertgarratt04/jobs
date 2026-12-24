import { isRangeOptions, rangeOf, topOf } from './ranges.js';

// Questions inside an education block ("School", "Degree", "Discipline", "Start date", "End date") and
// GPA fields, answered from the answer sheet's Education rows. Outside an education block "Start date"
// is the internship start and "Degree" is matched like any other question.
// Pure functions: education() returns { value, alternatives?, row } | { missing: reason } | null.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const MONTH_YEAR = new RegExp(`\\b${MON}\\s+(\\d{4})\\b`, 'gi');
const monthIndex = s => MONTHS.findIndex(m => m.slice(0, 3).toLowerCase() === String(s).slice(0, 3).toLowerCase());
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const dropBrackets = s => clean(String(s || '').replace(/\s*(\([^()]*\)|\[[^\[\]]*\])/g, ' '));

// Month and year pairs in a text, in order: "Sep 2025 to Jul 2027" → [{ m: 8, y: 2025 }, { m: 6, y: 2027 }].
export function monthYears(s) {
  return [...String(s || '').matchAll(MONTH_YEAR)].map(x => ({ m: monthIndex(x[1]), y: Number(x[2]) })).filter(d => d.m >= 0);
}

const EDU_CONTEXT = /educat|academic|\bschool|universit|college|\bdegree|qualification|\bstudies\b/i;
export const inEducation = field => EDU_CONTEXT.test([field.section, field.autoPath, field.eduHint].filter(Boolean).join(' '));

// Which question of the block a field asks. part: 'month' | 'year' | null for dates.
// High school only when the question itself says so (never from a section heading or nearby text).
export const HIGH_SCHOOL = /high ?school|secondary school|\blyc[ée]e\b|\bliceo\b/i;
// "Options may not cover all global grading systems… explain your GPA": free text about the grade.
const GPA_EXPLAIN = /grading system|explain|clarif|context|not (be )?listed|isn'?t listed|different (system|scale)|other (grading|scale)|describe|comment|convert/i;
function slotOf(field, label) {
  const l = label.toLowerCase(), id = [field.name, field.id, field.automationId, field.autoPath].join(' ').toLowerCase();
  const part = /\bmonth\b|month/.test(l + ' ' + id) || isMonthOptions(field.options) ? 'month' : /\byear\b|year/.test(l + ' ' + id) || field.type === 'number' ? 'year' : null;
  const gpaish = /\b(gpa|grade point|average grade|cumulative grade|overall grade|final grade|grade average|grading)\b/.test(l) || /\bgpa\b/.test(id);
  if (gpaish && GPA_EXPLAIN.test(l) && ['text', 'textarea'].includes(field.kind)) return { slot: 'gpaExplain' };
  if (/\b(gpa|grade point|average grade|cumulative grade|overall grade|final grade|grade average)\b/.test(l) || /\bgpa\b/.test(id)) return { slot: /scale|out of/.test(l) ? 'gpaScale' : 'gpa' };
  if (/\bscale\b/.test(l) && /gpa|grade/.test(l + ' ' + (field.section || ''))) return { slot: 'gpaScale' };
  // A date question: the label or the field says so ("Start date", "From", "End year", a month menu).
  const dateish = /\b(date|month|year|from|to|until|when|period|attended|graduat\w*)\b/.test(l) || /month|year|date|attended/.test(id)
    || ['date', 'month', 'number'].includes(field.type) || part === 'month';
  if (dateish) {
    if (/\b(start|from|began|begin|first year attended|enrol+ment|entry)\b/.test(l) || /startdate|start-?(month|year|date)|firstyearattended|start_date|\bfrom\b/.test(id)) return { slot: 'start', part };
    if (/\b(end|to|until|finish|completion|graduat\w*|last year attended|expected)\b/.test(l) || /enddate|end-?(month|year|date)|lastyearattended|end_date|graduation|\bto\b/.test(id)) return { slot: 'end', part };
  }
  if (/\b(discipline|major|field of study|study field|degree field|subject|area of study|specialization|specialisation|concentration|programme|program of study)\b/.test(l) || /discipline|fieldofstudy|field_of_study|major/.test(id)) return { slot: 'field' };
  if (/\b(degree|qualification|level of (education|study)|degree type|type of degree)\b/.test(l) || /\bdegree\b|degree/.test(id)) return { slot: 'degree' };
  if (/\b(school|universit\w*|institution|college|establishment|academy|school name)\b/.test(l) || /school|university|institution/.test(id)) return { slot: 'school' };
  return null;
}

export const isMonthOptions = options => {
  const ls = (options || []).map(o => String(o.label || '').trim().toLowerCase()).filter(Boolean);
  return ls.filter(l => monthIndex(l) >= 0 && /^[a-z]{3,9}\.?$/.test(l)).length >= 12;
};

// The answer sheet's rows for the current degree. Matching is by the row's words, not its exact text.
const rowsIn = pack => [...(pack.bank || [])].filter(r => !/consent/i.test(r.section || ''));
const findRow = (pack, re, not) => rowsIn(pack).find(r => re.test(r.question) && !(not && not.test(r.question)));
const degreeRow = pack => findRow(pack, /\bcurrent degree\b|\bdegree \(current\)|\bcurrent (studies|programme|program)\b/i);
const datesRow = pack => findRow(pack, /\b(msc|master'?s?|current degree|degree)\b.*\bdates\b|\bdates of (study|the degree)\b/i, /high school|previous|bsc|bachelor/i);
const levelRow = pack => findRow(pack, /\bhighest (level|degree|education)/i);
const fieldRow = pack => findRow(pack, /\b(degree field|field of study|discipline|major)\b/i);
const highSchoolRow = pack => findRow(pack, /\bhigh ?school\b|secondary school/i);

// "University of Lyon (Université de Lyon), 2nd year in 2026/27" from "MSc …. University of Lyon (…), 2nd year…".
const SCHOOL_WORDS = /\b(universit\w*|college|school|institute|institut\w*|polytechnic|politecnico|academy|[ée]cole|hochschule|sapienza)\b/i;
export function schoolOf(answer) {
  const parts = dropBrackets(answer).split(/\.\s+|;\s*|,\s+/).map(clean).filter(Boolean);
  return parts.find(p => SCHOOL_WORDS.test(p) && !/^(msc|bsc|ma|ba|mba|phd|master|bachelor)\b/i.test(p)) || null;
}

// '"Engineering" when that's the only close option; otherwise "Other": …' → Engineering, then Other.
export function quotedChoices(answer) {
  const q = [...String(answer || '').matchAll(/["“]([^"”]{1,60})["”]/g)].map(m => m[1].trim());
  return q.length ? { value: q[0], alternatives: q.slice(1) } : { value: dropBrackets(answer) };
}

// A graduation date prepared for this job beats the answer sheet: "Expected graduation date: December 2027".
function graduationOverride(pack) {
  const r = (pack.jobAnswers || []).find(x => /graduat/i.test(x.question || '') && monthYears(x.answer).length);
  return r ? { d: monthYears(r.answer).pop(), row: r.question, source: 'jobAnswer' } : null;
}

// A date in the form the field wants. day: 'first' | 'last' for full dates.
const pad = n => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export function dateFor(field, d, part, day = 'first') {
  if (part === 'year') return String(d.y);
  if (part === 'month') return field.kind === 'text' || field.kind === 'textarea' ? pad(d.m + 1) : MONTHS[d.m];
  if (field.type === 'date') return `${d.y}-${pad(d.m + 1)}-${pad(day === 'last' ? lastDay(d.y, d.m) : 1)}`;
  if (field.type === 'month') return `${d.y}-${pad(d.m + 1)}`;
  const ph = String(field.placeholder || '');
  if (/mm\s*\/\s*yyyy/i.test(ph)) return `${pad(d.m + 1)}/${d.y}`;
  if (/yyyy\s*-\s*mm/i.test(ph)) return `${d.y}-${pad(d.m + 1)}`;
  if (/dd\s*\/\s*mm\s*\/\s*yyyy/i.test(ph)) return `${pad(day === 'last' ? lastDay(d.y, d.m) : 1)}/${pad(d.m + 1)}/${d.y}`;
  if (/mm\s*\/\s*dd\s*\/\s*yyyy/i.test(ph)) return `${pad(d.m + 1)}/${pad(day === 'last' ? lastDay(d.y, d.m) : 1)}/${d.y}`;
  return `${MONTHS[d.m]} ${d.y}`;
}

// GPA: the grade on the scale the form offers. Rows give pairs "26.40/30", "3.6/4.0".
export function gpaPairs(pack) {
  const out = new Map();
  for (const r of rowsIn(pack).filter(r => /\b(average|gpa|grade point)\b/i.test(r.question) && !/bsc|bachelor|high school/i.test(r.question)))
    for (const m of String(r.answer).matchAll(/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/g)) {
      const v = m[1].replace(',', '.'), s = Number(m[2].replace(',', '.'));
      if (!out.has(s)) out.set(s, { value: v, scale: m[2].replace(',', '.'), row: r.question });
    }
  return out;
}
const numOf = s => { const m = String(s || '').replace(/(\d),(\d{3})\b/g, '$1$2').match(/\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(',', '.')) : NaN; };
// gpaScale (from the page): null (no scale field), 'free' (a box to type the scale in) or the scale field's option labels.
export function gpaChoice(pack, gpaScale) {
  const pairs = gpaPairs(pack);
  if (!pairs.size) return null;
  const local = [...pairs.keys()].find(s => s > 5), us = pairs.get(4) ? 4 : [...pairs.keys()].find(s => s <= 5);
  const offered = s => gpaScale === 'free' || (Array.isArray(gpaScale) && gpaScale.some(l => Math.abs(topOf(l) - s) < 1e-9));
  if (local != null && gpaScale && offered(local)) return pairs.get(local);
  if (us != null) return pairs.get(us);
  return pairs.get(local);
}

/**
 * field: a collected field (label, kind, type, options, section, autoPath…); ctx.gpaScale from the page.
 * Returns null when this isn't an education question, else { value, alternatives?, row, source? } or { missing }.
 */
// "University of Lyon grades on a 30-point scale: my MSc average is 26.40/30, about 3.6/4.0", from the rows.
export function gpaExplanation(pack) {
  const pairs = gpaPairs(pack);
  const local = [...pairs.keys()].find(s => s > 5), us = pairs.get(4) ? 4 : [...pairs.keys()].find(s => s <= 5);
  if (local == null) return null;
  const L = pairs.get(local), r = degreeRow(pack);
  const school = r && schoolOf(r.answer);
  const short = school ? (school.match(/^([A-Z][\p{L}'’.-]+) University\b/u)?.[1] || school) : 'My university';
  const deg = (r?.answer.match(/^\s*(MSc|MA|MBA|MEng|MPhil|BSc|BA|BEng|PhD|LLM|Master|Bachelor)\b/i) || [])[1] || 'degree';
  return `${short} grades on a ${L.scale}-point scale: my ${deg} average is ${L.value}/${L.scale}` + (us != null ? `, about ${pairs.get(us).value}/${pairs.get(us).scale}` : '');
}

export function education(field, pack, ctx, label, { motivation = false } = {}) {
  const s = slotOf(field, label);
  if (!s) return null;
  if (motivation && s.slot !== 'gpaExplain') return null;
  if (s.slot === 'gpaExplain') {
    const v = gpaExplanation(pack);
    return v ? { value: v, row: gpaPairs(pack).values().next().value.row } : { missing: 'no GPA rows in the answer sheet' };
  }
  if (s.slot === 'gpa' || s.slot === 'gpaScale') {
    // Range options ("< 3.0", "3.5–4.0") show the scale themselves: up to 4 or 5 is the US scale.
    const ranges = isRangeOptions(field.options) ? Math.max(...field.options.map(o => rangeOf(o.label)?.hi).filter(x => isFinite(x))) : null;
    const g = gpaChoice(pack, ranges != null && s.slot === 'gpa' ? [String(ranges)] : ctx.gpaScale);
    if (!g) return { missing: 'no GPA row in the answer sheet' };
    if (s.slot === 'gpaScale') return { value: g.scale, row: g.row, numeric: true };
    // No scale field on the page and room for text: the grade with its scale.
    const text = !ctx.gpaScale && ['text', 'textarea'].includes(field.kind) && field.type !== 'number';
    return { value: text ? `${g.value}/${g.scale}` : g.value, row: g.row, numeric: !text };
  }
  const hs = HIGH_SCHOOL.test(label);
  if (!hs && !inEducation(field)) return null;
  if (hs) {
    const r = highSchoolRow(pack);
    if (!r) return { missing: 'no high-school row in the answer sheet' };
    // "Where did you attend high school?" in a text box: the school and its town; in a menu, the school.
    const parts = dropBrackets(r.answer).split(/,\s+/);
    if (s.slot === 'school') return ['text', 'textarea'].includes(field.kind) && parts[1] && !/\d/.test(parts[1])
      ? { value: `${parts[0]}, ${parts[1]}`, alternatives: [parts[0]], row: r.question } : { value: parts[0], row: r.question };
    const d = monthYears(r.answer);
    if ((s.slot === 'start' || s.slot === 'end') && d.length >= 2) {
      const x = s.slot === 'start' ? d[0] : d[d.length - 1];
      return { value: dateFor(field, x, s.part, s.slot === 'end' ? 'last' : 'first'), row: r.question, numeric: s.part === 'year' };
    }
    return { missing: 'high-school question the answer sheet does not cover' };
  }
  switch (s.slot) {
    case 'school': {
      const r = degreeRow(pack), v = r && schoolOf(r.answer);
      return v ? { value: v, row: r.question } : { missing: 'no university in the answer sheet' };
    }
    case 'degree': {
      const r = levelRow(pack);
      return r ? { value: dropBrackets(r.answer) || r.answer, alternatives: [r.answer], row: r.question } : { missing: 'no "Highest level" row in the answer sheet' };
    }
    case 'field': {
      const r = fieldRow(pack);
      return r ? { ...quotedChoices(r.answer), row: r.question } : { missing: 'no degree-field row in the answer sheet' };
    }
    case 'start': case 'end': {
      const r = datesRow(pack), d = r ? monthYears(r.answer) : [];
      let x = s.slot === 'start' ? d[0] : d.length > 1 ? d[1] : null, row = r?.question, source;
      if (s.slot === 'end') { const g = graduationOverride(pack); if (g) ({ d: x, row, source } = g); }
      if (!x) return { missing: `no ${s.slot} date for the current degree in the answer sheet` };
      return { value: dateFor(field, x, s.part, s.slot === 'end' ? 'last' : 'first'), row, numeric: s.part === 'year', ...(source ? { source } : {}) };
    }
  }
  return null;
}
