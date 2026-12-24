// Matching a form field to an answer: the job's prepared answers first, then the answer-sheet bank.
// Pure functions, no browser: decide() returns a plan the page filler carries out.
import * as fuzz from 'fuzzball';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { companyNames } from './groups.js';
import { education, isMonthOptions, monthYears, MONTHS, HIGH_SCHOOL } from './education.js';
import { isRangeOptions, pickRange, topOf } from './ranges.js';
import { adapterHint } from './adapters/index.js';

export const FILL = 0.85, CHECK = 0.70, OPTION = 0.8;

const PHRASES = [
  // "How did you find out about this job?" = "How did you hear about us?"
  [/\b((how|where) )?did you (first )?(hear|find out|learn|come across|discover)( about| of)?( (this|the|our|that))?( (job|role|position|opening|vacancy|vacancies|offer|internship|opportunity|posting|advert|ad|company|us|ourco))?\b|\b(where|how) did you (see|find) (this|the|our) (job|role|position|opening|vacancy|offer|internship|posting|advert|ad)\b|\b(referral |recruitment |application )?source\b/g, ' hearabout '],
  // "the company", "for us": the company the form belongs to (its own name is replaced by ourName()).
  [/\b(the|this|our|your future) (company|organi[sz]ation|firm|employer)\b/g, ' ourco '],
  [/\b(for|with|by|at|join|joined|joining|contact|contacted) us\b/g, '$1 ourco '],
  [/\b(?:employed|worked|working|work|been) (?:by|for|at|with|in)(?=\s+ourco\b)|\bemployed\b|\bemployee of\b/g, ' employed '],
  // "Current location", "Where are you based?", "City": the answer sheet's "Location (city) field".
  [/\b(current |home )?location( city)?\b|\bwhere (are|do) you (currently )?(based|located|live|living)\b|\bcity( of residence)?\b/g, ' city '],
  [/\b(currently|current|presently|at the moment|right now)\b/g, ' current '],
  [/\b(previously|formerly|former|previous|in the past|past|ever|before|prior)\b/g, ' previous '],
  [/\b(e ?mail( address)?)\b/g, ' email '],
  [/\b(first|given|fore) ?names?\b|\bforename\b/g, ' firstname '],
  [/\b(last|family|sur) ?names?\b|\bsurname\b/g, ' lastname '],
  [/\bmiddle ?names?\b/g, ' middlename '],
  [/\b(mobile|cell|tele)?phone( number)?\b|\bmobile( number)?\b|\btelephone\b/g, ' phone '],
  [/\b(zip|postal|post) ?code\b|\bzip\b/g, ' postcode '],
  [/\blinked ?in( profile| url| page)?\b/g, ' linkedin '],
  [/\bvisa sponsorship\b|\bwork (permit|visa|authori[sz]ation)\b|\bimmigration( sponsorship)?\b|\bvisa\b|\bsponsor(ship|ed)?\b/g, ' sponsorship '],
  [/\b(legally )?(authori[sz]ed|eligible|entitled|permitted|allowed) to work\b|\bright to work\b/g, ' authorised work '],
  [/\bauthori[sz]ed\b/g, ' authorised '],
  [/\b(require[sd]?|requiring|needs?|needed|need of)\b/g, ' need '],
  [/\b(earliest )?(possible )?start(ing)? date\b|\bearliest start\b|\bavailability( date)?\b|\bavailable (to start|from)\b|\bwhen can you start\b/g, ' startdate '],
  [/\b(expected )?graduation( date)?\b|\bgraduate (date|in)\b/g, ' graduation '],
  [/\b(highest )?(level of )?education( level)?\b|\b(highest )?degree( level)?\b|\bqualifications?\b/g, ' education '],
  [/\b(salary|compensation|pay|remuneration)( expectations?| requirements?)?\b/g, ' salary '],
  [/\bunited states( of america)?\b|\bu s( a)?\b|\busa\b|\bamerica\b/g, ' us '],
  [/\beuropean union\b|\beea\b|\beurope\b/g, ' eu '],
  [/\bunited kingdom\b|\bgreat britain\b/g, ' uk '],
  [/\b(citizenship|nationality)\b/g, ' citizenship '],
  [/\b(street )?address( line 1)?\b/g, ' address '],
  [/\btown\b/g, ' city '],
];
const STOP = new Set(('a an the and or of to in on for with your you yours do does did are is am be been being will would ' +
  'please enter provide what which who whom whose state indicate select choose our this that any have has had ' +
  'now future at as by from my i me if can could should may there here it its about such employment position role job ' +
  'status legally ever still also kindly type list ie eg etc not never dont don t no yes field fields').split(' '));
// Words that change who/what a field is about: a mismatch on these means a different question.
const QUALIFIER_WORDS = ('emergency referee reference references previous former manager supervisor parent guardian spouse partner secondary alternate alternative other school university recruiter referrer referral birth employer preferred');
const EXCLUSIVE = [['eu', 'us', 'uk', 'canada', 'switzerland'], ['firstname', 'lastname', 'middlename'], ['email', 'phone'], ['current', 'previous']];

let QUALIFIERS;   // stemmed lazily: stem() is defined below
const NEG = /\b(not|never|don'?t|do not|doesn'?t|isn'?t|won'?t|aren'?t|no longer|without)\b/i;

export function plain(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\(required\)|\*|\bmandatory\b|\boptional\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// Canonical words from PHRASES are kept as they are; other words lose a common suffix.
const KEEP = new Set(PHRASES.flatMap(([, r]) => r.trim().split(/\s+/)));
const stem = w => {
  if (KEEP.has(w) || w.length <= 4) return w;
  const s = w.replace(/(ations|ation|ements|ement|ments|ment|ingly|ings|ing|ally|ions|ion|ies|ly|al|ed|es|e|s)$/, '');
  return s.length >= 3 ? s : w;
};

export function tokens(s) {
  let t = ' ' + plain(s) + ' ';
  for (const [re, rep] of PHRASES) t = t.replace(re, rep);
  return [...new Set(t.split(' ').filter(w => w && !STOP.has(w)).map(stem))];
}

export const isNegated = s => NEG.test(String(s || ''));

// 0..1: how well a field's question matches a bank/jobAnswer question.
export function score(field, row) {
  const a = Array.isArray(field) ? field : tokens(field), b = Array.isArray(row) ? row : tokens(row);
  if (!a.length || !b.length) return 0;
  const A = new Set(a), B = new Set(b);
  for (const g of EXCLUSIVE) {
    const ga = g.filter(x => A.has(x)), gb = g.filter(x => B.has(x));
    if (ga.length && gb.length && !ga.some(x => gb.includes(x))) return 0;
  }
  const ts = fuzz.token_set_ratio(a.join(' '), b.join(' '), { full_process: false }) / 100;
  const shared = a.filter(x => B.has(x)).length;
  const covA = shared / A.size, covB = shared / B.size;
  let s = ts * (0.4 + 0.35 * covA + 0.25 * covB);
  QUALIFIERS ??= new Set(QUALIFIER_WORDS.split(' ').map(stem));
  if ([...A, ...B].some(x => QUALIFIERS.has(x) && !(A.has(x) && B.has(x)))) s *= 0.6;
  return Math.round(s * 1000) / 1000;
}

function best(text, rows, q = r => r.question, company = '') {
  const ts = [...new Set(heads(text))].map(h => tokens(ourName(h, company))).filter(t => t.length);
  let top = null;
  for (const r of rows) {
    const rt = tokens(ourName(q(r), company));
    const s = Math.max(0, ...ts.map(t => score(t, rt)));
    if (!top || s > top.score) top = { row: r, score: s };
  }
  return top || { row: null, score: 0 };
}

// The question itself, without the explanation after it: "Are you employed by LVMH or any of its
// Maisons? (This does not apply if…) Please note…" → "Are you employed by LVMH or any of its Maisons?".
// Returns [full text, first sentence, first clause] (the last two only when they differ).
const BRACKETS = /\s*(\([^()]*\)|\[[^\[\]]*\])/g;
export function heads(text) {
  const full = String(text || '').replace(/\s+/g, ' ').trim();
  const bare = full.replace(BRACKETS, ' ').replace(/\s+/g, ' ').trim();
  const sentence = (bare.match(/^.*?[?!.](?=\s|$)/) || [bare])[0].trim();
  const clause = sentence.split(/\s*(?:[:;]|\s[–—-]\s)\s*/)[0].trim();
  return [full, sentence, clause].filter((h, i, a) => h && a.indexOf(h) === i);
}
export const questionOf = text => { const h = heads(text); return h[h.length > 1 ? 1 : 0] || ''; };

// "Have you worked for Acme before?" asks the same as the bank's "Have you worked for us before?".
// The company's group and brand family count too: LVMH and its Maisons for Louis Vuitton.
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'");
function ourName(s, company) {
  let t = fold(s);
  for (const n of companyNames(company)) t = t.replace(new RegExp(`(^|[^a-z0-9])${esc(fold(n))}(?=[^a-z0-9]|$)`, 'g'), '$1 ourco ');
  return t.replace(/\b(or |and )?(any of |one of )?(its|their|our|the|your) (maisons|houses|brands|subsidiaries|affiliates|affiliated companies|group companies|sister companies)\b/g, ' ');
}

// --- Answer-sheet rules written in words ---------------------------------------------------------
export const REGION_SEG = /([^,;]+?)\s+for\s+(eu|european|europe|us|u\.s\.|american|united states)\b[^,;]*/gi;
const RULE_WORDS = /\b(if|unless|depends|depending|except|otherwise|case by case|ask me|when asked|see (above|below))\b/i;

// Trailing notes in brackets are for the user, not the form: "+33 7… (French number, used everywhere for now)".
export function stripNotes(v) {
  let s = String(v ?? '').trim(), prev;
  do { prev = s; s = s.replace(/\s*(\([^()]*\)|\[[^\[\]]*\])\s*[.;,]?$/, '').trim(); } while (s !== prev && s);
  return s || String(v ?? '').trim();
}

// "LinkedIn (job posting). If LinkedIn isn't listed: "Professional & Social network" or the nearest equivalent"
// -> { value: 'LinkedIn', alternatives: ['Professional & Social network'], nearest: true }
const FALLBACK = /^(.*?)[.;,]?\s+if\b[^:]*?\b(?:isn'?t|is not|aren'?t|are not|not)\s+(?:listed|available|an option|offered|there)\b[^:]*?[:,]?\s*(.*)$/i;
function fallbacks(a) {
  const m = a.match(FALLBACK);
  if (!m || !m[1].trim()) return null;
  const rest = m[2].replace(/\.$/, '');
  const nearest = /\b(nearest|closest|similar|equivalent)\b/i.test(rest);
  const alternatives = rest.split(/\s*(?:,|\bor\b)\s*/i)
    .map(x => x.replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').trim())
    .filter(x => x && !/\b(nearest|closest|similar|equivalent)\b/i.test(x));
  return { value: stripNotes(m[1].trim()), alternatives, nearest };
}

// "(Paris for Paris-based roles)": a different answer for jobs in that city. → { value, city } | null
const CITY_NOTE = /\(\s*([^()]+?)\s+for\s+([A-Z][\w .'-]*?)-based (?:roles|jobs|positions)\s*\)/i;
// "Rome, Italy, also for US roles": the same answer whatever the region (not a region rule).
export const ALSO_REGION = /[,;]?\s*(?:and |which is )?also (?:for|on) (?:eu|european|europe|us|u\.s\.|american|united states|all|other) (?:roles|jobs|forms|positions)\b/gi;

// -> { value, alternatives?, nearest? } | { blank: true } | { rule: 'why' }
// opts.location: the job's location, for answers that differ by city ("(Paris for Paris-based roles)").
export function applyRules(answer, region, opts = {}) {
  let a = String(answer || '').trim();
  if (!a) return { blank: true };
  const city = a.match(CITY_NOTE);
  if (city) {
    if (opts.location && new RegExp(`\\b${esc(city[2].trim())}\\b`, 'i').test(opts.location)) return { value: stripNotes(city[1].trim()) };
    a = a.replace(CITY_NOTE, ' ').replace(/\s+/g, ' ').trim();
  }
  a = a.replace(ALSO_REGION, '').trim();
  const fb = fallbacks(a);
  if (fb && !RULE_WORDS.test(fb.value)) return fb;
  if (/^(leave( it)? (blank|empty)|blank|skip|n\/a|none|-|—)\.?$/i.test(a) || /^leave (blank|empty)\b/i.test(a)) return { blank: true };
  a = a.replace(/[,;]?\s*\(?\bonly (if|when) asked\b\)?\.?/gi, '').trim();
  const segs = [...a.matchAll(REGION_SEG)];
  if (segs.length) {
    const want = region === 'US' ? /^(us|u\.s\.|american|united states)$/i : /^(eu|european|europe)$/i;
    const hit = segs.find(m => want.test(m[2]));
    if (!hit) return { rule: `no answer for ${region} roles in "${answer}"` };
    a = hit[1].replace(/^\s*(and|or|but)\s+/i, '').trim();
  }
  if (RULE_WORDS.test(a)) return { rule: `answer sheet rule: "${answer}"` };
  return { value: stripNotes(a) };
}

// --- Typed values: phone, email, URL -------------------------------------------------------------
export function parsePhone(v) {
  const s = stripNotes(v);
  const p = /^\s*(\+|00)/.test(s) ? parsePhoneNumberFromString(s.replace(/^\s*00/, '+')) : null;
  if (!p) return null;
  let country = '';
  try { country = p.country ? new Intl.DisplayNames(['en'], { type: 'region' }).of(p.country) : ''; } catch {}
  return { international: p.formatInternational(), national: p.nationalNumber, code: p.countryCallingCode, country, region: p.country || '' };
}
// The same phone number written two ways ("06 12 34 56 78" and "+33 6 12 34 56 78")? code: the
// dialling code to read a number without one with (the code select's, or the original number's).
export function toInternational(v, code) {
  const s = stripNotes(v);
  const p = /^\s*(\+|00)/.test(s) ? parsePhoneNumberFromString(s.replace(/^\s*00/, '+'))
    : code ? parsePhoneNumberFromString(s, { defaultCallingCode: String(code).replace(/\D/g, '') }) : null;
  return p ? p.formatInternational() : null;
}
export function samePhone(a, b, code) {
  const x = toInternational(a, code), y = toInternational(b, code);
  return !!x && x === y;
}

export const extractEmail = v => (String(v || '').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [null])[0];
export const extractUrl = v => (String(v || '').match(/\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s"'<>)\]]*)?/i) || [''])[0].replace(/[.,;:!?]+$/, '') || null;

// A <select> of international dialling codes: "France (+33)", "+1 United States", …
const CODE_IN = /\(\s*\+\s?(\d{1,4}(?:[ -]\d{1,4})?)\s*\)|^\s*\+\s?(\d{1,4}(?:[ -]\d{1,4})?)\b|(?:^|\s)\+\s?(\d{1,4})\s*$/;
export const codeOf = label => { const m = String(label).match(CODE_IN); return m ? (m[1] || m[2] || m[3]).replace(/[ -]/g, ' ') : null; };
export function isCallingCodeSelect(field) {
  if (!['select', 'combobox'].includes(field.kind)) return false;
  if (field.phonePair) return true;       // "Code" / "Country code" / "Country" right next to a phone box
  const opts = (field.options || []).filter(o => !PLACEHOLDER.test(plain(o.label)));
  if (opts.length < 5) return /country.?code|dial(l)?ing.?code|calling.?code|phone.?code|indicatif|prefix/i.test([field.label, field.name, field.id].join(' '));
  return opts.filter(o => codeOf(o.label)).length / opts.length >= 0.6;
}
// The option for a parsed number: same code, and the number's country when several share it (+1, +44).
// North American numbers share +1: "Antigua (+1 268)" is +1 with area code 268. The longest code that fits wins.
export function pickCallingCode(phone, options) {
  const digits = phone.code + phone.national;
  const fits = (options || []).filter(o => !PLACEHOLDER.test(plain(o.label)))
    .map(o => ({ o, c: codeOf(o.label) })).filter(x => x.c && (x.c === phone.code || (x.c.startsWith(phone.code + ' ') && digits.startsWith(x.c.replace(/ /g, '')))));
  if (!fits.length) {
    // A "Country" menu next to the phone box may list names only: the number's country.
    const c = plain(phone.country);
    return c ? (options || []).find(o => !PLACEHOLDER.test(plain(o.label)) && !codeOf(o.label) && plain(o.label) === c) || null : null;
  }
  const longest = Math.max(...fits.map(x => x.c.length));
  const opts = fits.filter(x => x.c.length === longest).map(x => x.o);
  if (opts.length === 1) return opts[0];
  const c = plain(phone.country);
  return opts.find(o => plain(o.label.replace(CODE_IN, '')) === c) || opts.find(o => c && plain(o.label).includes(c)) || null;
}

// --- Choices -------------------------------------------------------------------------------------
const YES = /^(yes|y|oui|si|sì|ja|true|i do|i am|i have|i consent|i agree|agree|i accept|accept|accepted|tick|ticked|check|checked|opt in|x)\b/i;
const NO = /^(no|n|non|nein|false|i do not|i don ?'?t|i am not|i have not|don ?'?t|do not|disagree|i disagree|untick|unticked|leave unticked|never|decline|declined|i decline|reject|refuse|opt out)\b/i;
const PLACEHOLDER = /^(select|choose|please|--|—|-|\.\.\.)|^$/i;

export function yesNo(answer) {
  const a = plain(String(answer || '').replace(/\(.*?\)/g, ''));
  if (NO.test(a)) return 'no';
  if (YES.test(a)) return 'yes';
  return null;
}

// Self-identification menus word the same answer differently. Each group is one answer.
export const SYNONYMS = [
  ['male', 'man', 'cisgender man'],
  ['female', 'woman', 'cisgender woman'],
  ['not a protected veteran', 'i am not a protected veteran', 'i am not a veteran', 'not a veteran', 'no'],
  ['decline', 'decline to self identify', 'decline to answer', 'i don t wish to answer', 'i do not wish to answer', 'i prefer not to answer',
   'prefer not to say', 'prefer not to answer', 'i choose not to disclose', 'choose not to disclose'],
  ['no i do not have a disability', 'no i don t have a disability', 'i do not have a disability', 'no'],
];
function synonymOption(answer, opts) {
  const a = plain(String(answer).replace(/\(.*?\)/g, ''));
  const group = SYNONYMS.find(g => g[0] === a || (g.includes(a) && a !== 'no'));
  if (!group) return null;
  const hits = opts.filter(o => group.includes(plain(o.label)));
  return hits.length === 1 ? { option: hits[0], score: 1 } : null;
}

// Pick the option that best matches an answer. Returns { option, score } or null (with reason).
export function pickOption(answer, options, { invert = false } = {}) {
  const opts = (options || []).filter(o => !PLACEHOLDER.test(plain(o.label)));
  if (!opts.length) return null;
  // Ranges ("3.0–3.49", "3.7+"): the one holding the answer's number. Never matched as text.
  if (isRangeOptions(opts)) return invert ? null : pickRange(answer, opts);
  // A number ("3.7", "26.40/30") is never matched as text: only an option that is that number.
  const num = String(answer ?? '').match(/^[\s≈~]*(-?\d+(?:[.,]\d+)?)(?:\s*\/\s*\d+(?:[.,]\d+)?)?\s*$/);
  if (num) {
    const n = Number(num[1].replace(',', '.'));
    const hits = opts.filter(o => { const m = plain(o.label).match(/^(\d+(?: \d+)?)$/); return m && Number(m[1].replace(' ', '.')) === n; });
    return hits.length === 1 ? { option: hits[0], score: 1 } : null;
  }
  const syn = !invert && synonymOption(answer, opts);
  if (syn) return syn;
  let yn = yesNo(answer);
  if (yn && invert) yn = yn === 'yes' ? 'no' : 'yes';
  if (yn) {
    const hits = opts.filter(o => yesNo(o.label) === yn);
    if (hits.length) return { option: hits.sort((x, y) => x.label.length - y.label.length)[0], score: 1 };
  }
  if (invert) return null;      // a negated question needs a yes/no we could map
  const a = plain(String(answer).replace(/\(.*?\)/g, ''));
  let top = null, tie = false;
  for (const o of opts) {
    const p = plain(o.label);
    const s = (0.7 * fuzz.token_set_ratio(a, p, { full_process: false }) + 0.3 * fuzz.ratio(a, p, { full_process: false })) / 100;
    if (!top || s > top.score + 1e-9) { top = { option: o, score: s }; tie = false; }
    else if (Math.abs(s - top.score) < 1e-9) tie = true;
  }
  if (top && top.score >= OPTION && !tie) return top;
  // Fallback for wordy options ("Internationally across the group" → "International: all group companies"):
  // the one option sharing the most key words (averaged over the answer's and the option's words), if at least half.
  const at = tokens(answer);
  if (!at.length) return null;
  const cov = opts.map(o => {
    const ot = tokens(o.label), os = new Set(ot), shared = at.filter(x => os.has(x)).length;
    return ot.length ? (shared / at.length + shared / ot.length) / 2 : 0;
  });
  const max = Math.max(...cov);
  if (max >= 0.5 && cov.filter(c => c === max).length === 1) return { option: opts[cov.indexOf(max)], score: Math.round(max * 100) / 100 };
  return null;
}

// --- Field categories ----------------------------------------------------------------------------
// Consent concepts: the answer sheet's Consents rows name kinds of box ("Privacy policy acknowledgements",
// "...attestations"), not the forms' wording. A field is put in a concept by its label, then answered by
// the Consents row for that concept. Order matters: the first concept that fits wins.
const CONCEPTS = [
  { key: 'cookies', field: /\bcookies?\b/i, row: /cookie/i },
  { key: 'marketing', field: /newsletter|marketing|promotional|job alerts?|news and updates|keep me (informed|updated|posted)|receive (updates|news|emails|offers)|stay in touch/i, row: /marketing|newsletter/i },
  { key: 'ai', field: /\bAI\b|artificial intelligence|profiling|personali[sz]ed (job )?(recommendations|suggestions|experience)|job recommendations|recommend(ed)? (jobs|roles|positions)|automated (decision|processing|screening)|machine learning/, row: /\bAI\b|profiling|recommendation/ },
  { key: 'affinity', field: /diversity|affinity|employee resource|inclusion network|community group|women in /i, row: /diversity|affinity/i },
  { key: 'talentPool', field: /other (roles|positions|opportunities|vacancies|jobs|openings)|future (opportunities|roles|vacancies|openings|positions)|talent (pool|community|network|database)|keep (my|your) (data|profile|details|information|application|cv)|retain (my|your)|consider (me|you) for|similar (jobs|roles|positions)|contact me about (other|future)/i, row: /other roles|keep my data|talent/i },
  { key: 'dataSharing', field: /data.?sharing|sharing scope|(shar(e|ed|ing)|transferr?(ed|ing)?)\b.*\b(data|information|application|profile|cv|details)|\b(data|information|application|profile|cv|details)\b.*\b(shared|shar(e|ing)|transferr?ed)\b/i, row: /data.?sharing|sharing scope/i },
  { key: 'integrity', field: /essential (job )?functions|integrity|own work|without (any )?(external )?(assistance|help)|independently|(complete|take)\b.*\b(assessment|test)s?\b.*\b(myself|alone|own)/i, row: /essential|integrity/i },
  { key: 'truth', field: /\b(true|accurate|complete|correct|truthful)\b.*\b(information|statements?|answers?|details|application)\b|\b(information|statements?|answers?|details|application)\b.*\b(true|accurate|complete|correct|truthful)\b|falsif|misrepresent/i, row: /true|accurate|complete/i },
  { key: 'privacy', field: /privacy|data protection|gdpr|personal data|data processing|processing of (my|your)|candidate (privacy )?notice/i, row: /privacy/i },
];
export const conceptOf = text => CONCEPTS.find(c => c.key !== 'cookies' && c.field.test(text)) || null;
const SELF = /\b(himself|herself|myself|yourself|themselves|by hand|manually)\b/i;
const CONSENT = /consent|i agree|agree to|i accept|accept the|terms|conditions|privacy|acknowledge|attest|certify|declare|i confirm|confirm that|gdpr|data protection|personal data|truthful|accurate and complete/i;
const CONSENT_STRONG = /consent|privacy|terms|conditions|gdpr|data protection|personal data|attest|certify/i;
const SELFID = /gender|\bsex\b|race|racial|ethnic|hispanic|latin[oax]|veteran|disabilit|sexual orientation|transgender|pronoun|lgbt|religio|socio.?economic|first.generation|caste/i;
const SELFID_US = /gender|\bsex\b|race|racial|ethnic|hispanic|latin[oax]|veteran|disabilit/i;
const MOTIVATION = /\bwhy\b|tell us|describe|motivation|motivated|cover letter|about yourself|what (makes|interests|excites|attracts|draws)|explain|share (an|a|your)|give (an|a) example|in (\d+|a few) words/i;
export const TERMS = /terms\s*(and|&)\s*conditions|terms of (use|service)|\bT\s?&\s?Cs?\b|general (terms|conditions)|nutzungsbedingungen|\bAGB\b|conditions g[ée]n[ée]rales|\bCGU\b|termini e condizioni|condizioni (generali|d'uso)|t[ée]rminos y condiciones|t[ée]rminos de uso/i;
export const TERMS_REASON = 'Terms & Conditions / Terms of Use: you decide';
const ACCOUNT_TERMS = /terms|conditions|terms of (use|service)|user agreement/i;
const ACCOUNT = /\baccount\b|register|registration|sign.?up|create (a|your) (profile|login)|candidate profile/i;

// Consents are boxes that agree, acknowledge, consent, certify, attest…: the attestation and privacy
// concepts need that language ("create their own work" is a job description, not an attestation).
// Opt-ins (marketing, AI, talent pool, data sharing, affinity) are recognised by their own words.
const CONSENT_LANG = /\b(agree|agreement|acknowledge|consent|certify|privacy|terms|true and complete|attest|confirm|declare|accept|understand|authori[sz]e)\b|^\s*(i|we) (will|can|have read)\b/i;
const OPT_IN = new Set(['marketing', 'ai', 'talentPool', 'dataSharing', 'affinity']);
// Options of a role / location / skill / interest question are never consents.
const PREFERENCE = /\b(roles?|locations?|offices?|cit(y|ies)|skills?|interest(s|ed)?|areas? of (work|interest)|teams?|contributor|manager|level|seniority|departments?|work (type|style|arrangement))\b/i;
export const isConsentText = text => CONSENT_LANG.test(text);

export function classify(field, text) {
  const k = field.kind;
  if (k === 'file') return 'file';
  if (SELFID.test(text) && !/authori|sponsor|visa/i.test(text)) return 'selfid';
  const choice = ['checkbox', 'radio', 'select', 'combobox'].includes(k);
  if (k === 'checkbox' && field.groupSize > 1 && PREFERENCE.test(field.question || '')) return 'general';
  const concept = choice && conceptOf(text);
  if (concept && (OPT_IN.has(concept.key) || CONSENT_LANG.test(text))) return 'consent';
  if (k === 'checkbox' && CONSENT.test(text)) return 'consent';
  if (choice && CONSENT_STRONG.test(text)) return 'consent';
  if (k === 'textarea' || (k === 'text' && MOTIVATION.test(text) && text.length > 25)) return 'motivation';
  return 'general';
}

const AUTOCOMPLETE = {
  'given-name': 'First name', 'family-name': 'Last name', 'additional-name': 'Middle name', email: 'Email', tel: 'Phone',
  'tel-national': 'Phone', 'street-address': 'Address', 'address-line1': 'Address', 'postal-code': 'Postcode',
  'address-level2': 'City', country: 'Country', 'country-name': 'Country', url: 'Website', bday: 'Date of birth',
};

const humanize = s => String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-[\].]+/g, ' ').trim();
const IDENTITY = new Set(['firstname', 'lastname', 'email', 'phone']);

function toISODate(v) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  if (isNaN(d)) return null;
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const tickWord = a => yesNo(a);

/**
 * Plan for one field. Returns:
 * { status: filled|check|missing|blank|skipped, action?: fill|choose|check|uncheck, value?, option?, source?, score?,
 *   reason?, question, category, ticked? }
 * ctx: { region, account (page is about creating an account), callingCodeSelect (the page has a separate
 *        dialling-code select, so phone boxes get the national number) }
 */
export function decide(field, pack, ctx = {}) {
  const hint = adapterHint(field);
  if (hint?.section && !field.section) field = { ...field, section: hint.section };
  const region = pack.job?.region === 'US' ? 'US' : 'EU';
  const company = pack.job?.company || '';
  const label = String(field.label || '').replace(/\s*\*\s*$/, '').trim();
  const question = (field.kind === 'checkbox' && field.question ? field.question + ' — ' : '') + (label || field.placeholder || humanize(field.name || field.id));
  const text = question;
  const category = classify(field, text);
  const base = { question, category };
  const missing = (reason, extra = {}) => ({ ...base, status: 'missing', reason, ...extra });
  // Red is for required fields and decisions. An optional field nothing answers stays empty and grey.
  const unknown = (reason, extra = {}) => field.required ? missing(reason, extra)
    : { ...base, status: 'optional', reason: `optional, ${reason}: left empty`, ...extra };
  const bank = pack.bank || [], jobAnswers = pack.jobAnswers || [];
  const isConsentRow = r => /consent/i.test(r.section || '');

  if (category === 'file') return { ...base, status: 'skipped', reason: 'upload' };
  // Terms & Conditions / Terms of Use, of a site or an account, in any language: never ticked or
  // chosen, always red, whatever the answer sheet says. The user decides.
  if (['checkbox', 'radio', 'select', 'combobox'].includes(field.kind) && TERMS.test(text))
    return { ...base, category: 'consent', status: 'missing', reason: TERMS_REASON, kind: 'rule' };

  // Dialling-code select next to a phone box: the code of the bank's phone number.
  if (isCallingCodeSelect(field)) {
    if (field.hasValue) return { ...base, status: 'skipped', reason: 'already filled' };
    const m = best('Phone number', bank.filter(r => !isConsentRow(r)), undefined, company);
    if (!m.row || m.score < FILL) return unknown('no phone number in the bank', { options: optLabels(field) });
    const ph = parsePhone(m.row.answer);
    const got = { source: 'bank', score: m.score, row: m.row.question };
    if (!ph) return missing(`can't read "${stripNotes(m.row.answer)}" as an international phone number`, { ...got, options: optLabels(field) });
    if (field.kind === 'combobox') return { ...base, ...got, status: 'filled', action: 'choose', value: `${ph.country} (+${ph.code})`, callingCode: ph, typed: 'callingCode' };
    const o = pickCallingCode(ph, field.options);
    if (!o) return missing(`no option for +${ph.code} (${ph.country})`, { ...got, options: optLabels(field) });
    return { ...base, ...got, status: 'filled', action: 'choose', value: o.label, option: o, typed: 'callingCode' };
  }

  if (category === 'selfid' && !(region === 'US' && SELFID_US.test(text)))
    return { ...base, status: 'skipped', reason: region === 'US' ? 'optional diversity question: left blank' : 'voluntary question on an EU form: left blank' };

  if (category === 'consent') {
    const accountTerms = ACCOUNT_TERMS.test(text) && (ctx.account || ACCOUNT.test(text));
    if (accountTerms) return missing(TERMS_REASON, { kind: 'rule' });
    const rowsC = bank.filter(isConsentRow);
    const concept = conceptOf(text);
    let row = concept && rowsC.find(r => concept.row.test(r.question)), sc = 1;
    if (!row) {
      const m = best(label || text, rowsC, undefined, company);
      if (m.row && m.score >= FILL) { row = m.row; sc = m.score; }
    }
    if (!row) {
      // No row: the brief's defaults. Marketing opt-ins off; diversity/affinity interests blank.
      if (concept?.key === 'marketing') {
        if (field.kind === 'checkbox') return { ...base, status: 'filled', source: 'rule', value: 'unticked', action: field.checked ? 'uncheck' : null };
        const pick = pickOption('No', field.options);
        if (pick) return { ...base, status: 'filled', source: 'rule', value: pick.option.label, option: pick.option, action: 'choose' };
      }
      if (concept?.key === 'affinity') return { ...base, status: 'blank', reason: 'optional interest: left blank' };
      return missing("consent not in the answer sheet's Consents section");
    }
    const got = { source: 'consents', score: sc, row: row.question };
    if (SELF.test(row.answer)) return missing(`answer sheet: "${row.answer}"`, got);
    const r = applyRules(row.answer, region, { location: pack.job?.location });
    if (r.blank) return { ...base, ...got, status: 'blank', reason: 'answer sheet says leave blank' };
    if (r.rule) return missing(r.rule, got);
    if (field.kind === 'checkbox') {
      let w = yesNo(r.value);
      // A scope answer ("Internationally across the group") ticks a box that says the same thing.
      if (!w) {
        const at = tokens(r.value), lt = new Set(tokens(text));
        if (at.length && at.filter(x => lt.has(x)).length / at.length >= 2 / 3) w = 'yes';
      }
      if (w === 'yes') return { ...base, ...got, status: 'filled', value: 'ticked', action: field.checked ? null : 'check', ticked: true };
      if (w === 'no') return { ...base, ...got, status: 'filled', value: 'unticked', action: field.checked ? 'uncheck' : null };
      return missing(`the box doesn't match the answer sheet's "${r.value}"`, got);
    }
    if (field.kind === 'combobox') return { ...base, ...got, status: 'filled', action: 'choose', value: r.value };
    const pick = pickOption(r.value, field.options);
    // Only "I agree / I don't agree" to sharing within the group: a broad scope answer
    // ("Internationally across the group") covers it. Agree, but ask the user to check.
    if (!pick && concept?.key === 'dataSharing' && BROAD_SCOPE.test(r.value) && GROUP_WIDE.test(text)) {
      const yes = agreeOption(field.options);
      if (yes) return { ...base, ...got, status: 'check', value: yes.label, option: yes, action: 'choose', ticked: field.kind === 'radio',
                        reason: `only agree/disagree: "${r.value}" read as agree` };
    }
    if (!pick) return missing(`no option matches "${r.value}"`, { ...got, options: optLabels(field) });
    return { ...base, ...got, status: 'filled', value: pick.option.label, option: pick.option, action: 'choose', ticked: field.kind === 'radio' };
  }

  // Match: autocomplete token (adapter), this job's answers, then the bank (without consent rows).
  const rows = bank.filter(r => !isConsentRow(r));

  // A box in a group (locations, roles, skills) is an option of the group's question: ticked only when a
  // row answers that question and names this option. Never from a row named after the option itself.
  if (field.kind === 'checkbox' && field.groupSize > 1) {
    const gq = String(field.question || '').trim();
    const optName = label || field.placeholder || '';
    if (!gq) return unknown(`an option ("${optName}") of a question the page doesn't name: not ticked`);
    const j = best(gq, jobAnswers, undefined, company), b = best(gq, rows, undefined, company);
    const h = j.row && j.score >= CHECK && j.score >= b.score - 0.05 ? { row: j.row, score: j.score, source: 'jobAnswer' }
      : b.row && b.score >= CHECK ? { row: b.row, score: b.score, source: 'bank' } : null;
    if (!h) return unknown(`"${gq}" is not in bank`);
    const r = h.source === 'jobAnswer' ? { value: String(h.row.answer).trim() } : applyRules(h.row.answer, region, { location: pack.job?.location });
    const got = { source: h.source, score: h.score, row: h.row.question };
    if (r.blank) return { ...base, ...got, status: 'blank', reason: 'answer sheet says leave blank' };
    if (r.rule) return missing(r.rule, got);
    const opts = (field.groupOptions || []).map((l, i) => ({ label: l, i }));
    const named = plain(r.value).includes(plain(optName)) || pickOption(r.value, opts)?.option.label === optName;
    if (!named) return { ...base, ...got, status: 'blank', reason: `not named in the answer to "${h.row.question}"`, action: null };
    return { ...base, ...got, status: h.score >= FILL ? 'filled' : 'check', value: 'ticked', action: field.checked ? null : 'check', ticked: true };
  }

  let hit = null, pre = null;
  // Education block and GPA: the answer sheet's Education rows, by what the field asks.
  if (['general', 'motivation'].includes(category) && field.kind !== 'checkbox') {
    const e = education(field, pack, ctx, hint?.label && !label ? hint.label : label || hint?.label || '', { motivation: category === 'motivation' });
    if (e?.missing) return unknown(e.missing);
    if (e) pre = { value: e.value, alternatives: e.alternatives, numeric: e.numeric, sc: { source: e.source || 'bank', score: 1, row: e.row } };
  }
  // Employer questions ("Company name", "Most recent employer"): the company from the sheet's employer row.
  if (!pre && category === 'general' && isEmployerQuestion(label || hint?.label || '')) {
    const er = rows.find(r => /\b(most recent|current|latest|last) employer\b|\bemployer\b/i.test(r.question) && !/\b(previously|ever|before|non.?compete)\b/i.test(r.question));
    const cur = rows.find(r => /^currently employed$/i.test(String(r.question).trim()));
    // "Current employer" alone: nothing to give when not employed. "Current or most recent employer": the row.
    if (CURRENT_ONLY(label || hint?.label || '') && cur && yesNo(cur.answer) === 'no') return unknown('not currently employed (answer sheet)');
    if (!er) return unknown('no employer row in the answer sheet');
    const name = stripNotes(er.answer).split(/\s*,\s*/)[0];
    pre = { value: name, employer: employerName(name), sc: { source: 'bank', score: 1, row: er.question } };
  }
  // Lever's single "Full name" box: first and last name rows together.
  if (!pre && hint?.fullName) {
    const fn = best('First name', rows, undefined, company), ln = best('Last name', rows, undefined, company);
    if (fn.row && ln.row && fn.score >= FILL && ln.score >= FILL)
      pre = { value: `${stripNotes(fn.row.answer)} ${stripNotes(ln.row.answer)}`, sc: { source: 'adapter', score: 1, row: `${fn.row.question} + ${ln.row.question}` } };
  }
  const ac = hint?.label || AUTOCOMPLETE[(field.autocomplete || '').toLowerCase().split(/\s+/).pop()];
  if (!pre && ac && category !== 'motivation') {
    const m = best(ac, rows, undefined, company);
    if (m.row && m.score >= FILL) hit = { answer: m.row.answer, q: m.row.question, source: 'adapter', score: 1 };
  }
  if (pre) hit = { answer: pre.value, q: pre.sc.row, source: pre.sc.source, score: 1, pre };
  if (!hit) {
    const j = best(text, jobAnswers, undefined, company);
    if (category === 'motivation') {
      if (j.row && j.score >= CHECK) hit = { answer: j.row.answer, q: j.row.question, source: 'jobAnswer', score: j.score };
      else return unknown("not in this job's prepared answers");
    } else {
      const b = best(text, rows, undefined, company);
      if (j.row && j.score >= CHECK && j.score >= b.score - 0.05) hit = { answer: j.row.answer, q: j.row.question, source: 'jobAnswer', score: j.score };
      else if (b.row && b.score >= CHECK) hit = { answer: b.row.answer, q: b.row.question, source: 'bank', score: b.score };
    }
  }
  // The high-school row answers high-school questions only.
  if (hit && !hit.pre && HIGH_SCHOOL.test(hit.q) && !HIGH_SCHOOL.test(text)) hit = null;
  if (!hit) return unknown('not in bank', field.options?.length ? { options: optLabels(field) } : {});

  const r = hit.pre ? { value: hit.pre.value, alternatives: hit.pre.alternatives }
    : hit.source === 'jobAnswer' ? { value: String(hit.answer).trim() } : applyRules(hit.answer, region, { location: pack.job?.location });
  const sc = { source: hit.source, score: hit.score, row: hit.q };
  if (r.blank) return { ...base, ...sc, status: 'blank', reason: 'answer sheet says leave blank' };
  if (r.rule) return missing(r.rule, sc);
  const status = hit.score >= FILL ? 'filled' : 'check';
  // Negation in the question itself, not in its explanation ("This does not apply if…").
  const invert = !hit.pre && isNegated(questionOf(text)) !== isNegated(questionOf(hit.q));
  const typed = hit.pre ? null : valueType(field, hit.q);
  const q1 = questionOf(text);
  // "When did you first hear about us?" asks for a time: a source ("LinkedIn") doesn't answer it.
  if (/^\s*(when|what date|how long ago|since when)\b/i.test(q1) && !/\d|\b(now|immediately|today|asap|ago|week|month|year|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(r.value))
    return missing(`asks when; "${short(r.value)}" (from "${hit.q}") isn't a time`, { ...sc, kind: 'new' });
  // A menu whose options aren't yes/no never takes a yes/no row, whatever the question says
  // ("Based on your expected graduation date, when is the earliest…": terms, not Yes/No).
  if (yesNo(r.value) && MENUS.has(field.kind) && (field.options || []).length && !hasYesNoOptions(field.options))
    return missing(NEEDS_YOU, { ...sc, kind: 'new', options: optLabels(field) });
  // A text box gets Yes / No only for a yes/no question.
  if (yesNo(r.value) && ['text', 'textarea'].includes(field.kind) && !isYesNoQuestion(q1))
    return missing(`"${short(r.value)}" is a yes/no answer and this isn't a yes/no question`, { ...sc, kind: 'new' });

  if (field.hasValue) {
    const t = tokens(text);
    const want = typed ? typedValue(typed, r.value, field, ctx)?.value ?? r.value : r.value;
    if (field.kind === 'text' && t.some(x => IDENTITY.has(x)) && plain(field.value) !== plain(want))
      return { ...base, ...sc, status: 'check', action: 'fill', value: want, reason: "replaced the site's parsed value" };
    return { ...base, status: 'skipped', reason: 'already filled' };
  }

  switch (field.kind) {
    case 'text': case 'textarea': {
      if (invert && yesNo(r.value)) return missing('negated question: check the answer', sc);
      let v = r.value;
      let national = false;
      if (typed) {
        const tv = typedValue(typed, v, field, ctx);
        if (!tv) return missing(`can't find ${typed === 'url' ? 'a web address' : typed === 'email' ? 'an email address' : 'a phone number'} in "${v}"`, sc);
        v = tv.value; national = !!tv.national;
      }
      if (field.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) { v = toISODate(v); if (!v) return missing(`can't read "${r.value}" as a date`, sc); }
      // Number boxes take digits only: "Sep 2025" → 2025 for a year, "26.40/30" → 26.40.
      if (field.type === 'number' || field.inputmode === 'numeric' || field.inputmode === 'decimal') {
        const n = numberIn(v, field);
        if (n == null) return missing(`"${short(v)}" has no number for a number box`, sc);
        v = n;
      }
      if (field.maxLength && v.length > field.maxLength) return missing(`answer longer than the field allows (${field.maxLength})`, sc);
      return { ...base, ...sc, status, action: 'fill', value: v, ...(typed ? { typed, national } : {}) };
    }
    case 'select': case 'radio': {
      if (isMonthOptions(field.options)) {
        const m = monthOf(r.value), o = m == null ? null : field.options.find(x => plain(x.label).slice(0, 3) === MONTHS[m].slice(0, 3).toLowerCase());
        if (!o) return missing(`no month option for "${r.value}"`, { ...sc, options: optLabels(field) });
        return { ...base, ...sc, status, action: 'choose', value: o.label, option: o };
      }
      if (hit.pre?.numeric && !isRangeOptions((field.options || []).filter(x => !PLACEHOLDER.test(plain(x.label))))) {
        const want = Number(numberIn(r.value, field)), o = (field.options || []).find(x => !PLACEHOLDER.test(plain(x.label)) && Number(numberIn(x.label, field)) === want);
        if (o) return { ...base, ...sc, status, action: 'choose', value: o.label, option: o };
      }
      const p = pickAnswer(r, field.options, { invert });
      if (!p) return missing(`no option matches "${r.value}"`, { ...sc, options: optLabels(field) });
      if (p.nearest) return { ...base, ...sc, status: 'check', action: 'choose', value: p.option.label, option: p.option, reason: `nearest to "${r.value}"` };
      return { ...base, ...sc, status, action: 'choose', value: p.option.label, option: p.option };
    }
    case 'combobox': case 'typeahead':  // options are read when the filler opens it (and types, for a searchable one)
      return { ...base, ...sc, status, action: 'choose', value: r.value, alternatives: r.alternatives, nearest: r.nearest, invert, numeric: !!hit.pre?.numeric,
               ...(hit.pre?.employer ? { employer: hit.pre.employer } : {}) };
    case 'checkbox': {
      let w = yesNo(r.value);
      if (w && invert) w = w === 'yes' ? 'no' : 'yes';
      if (!w) return missing(`can't tell tick or not from "${r.value}"`, sc);
      if (w === 'yes') return { ...base, ...sc, status, value: 'ticked', action: field.checked ? null : 'check', ticked: true };
      return { ...base, ...sc, status, value: 'unticked', action: field.checked ? 'uncheck' : null };
    }
  }
  return missing('unsupported field');
}

// "Company name", "Current employer", "Most recent employer", "Organisation".
// …or a sentence naming one: "Please list your current or most recent employer." (not yes/no questions).
const EMPLOYER_SENTENCE = /\b(?:current|present|most recent|latest|last|previous)\b[\w\s\/,]{0,30}?\b(?:employer|company|organi[sz]ation)( name)?\b/i;
const isEmployerQuestion = l => EMPLOYER_Q.test(l) || (EMPLOYER_SENTENCE.test(l) && !isYesNoQuestion(questionOf(l)) && !/\b(hear|refer|relative|worked for|employed by)\b/i.test(l));
const CURRENT_ONLY = l => /\b(current|present)\b/i.test(l) && !/\b(most recent|latest|last|previous)\b/i.test(l);
const EMPLOYER_Q = /^\s*(?:(?:current|most recent|latest|last|previous|present)\s+)?(?:employer|company|company name|organi[sz]ation|organi[sz]ation name|employer name|firm)\s*[*✱:]?\s*$/i;
// The name to search for: no title, no legal form ("Rosso Bistro SRL" → "Rosso Bistro").
export const employerName = s => String(s || '').split(/\s*,\s*/)[0]
  .replace(/\s+(s\.?\s?r\.?\s?l\.?|s\.?\s?p\.?\s?a\.?|s\.?\s?a\.?\s?s\.?|s\.?\s?a\.?|ltd\.?|limited|inc\.?|llc|gmbh|ag|plc|corp\.?|co\.?|sarl|sas|bv|nv)$/i, '').trim();
const MENUS = new Set(['select', 'radio', 'combobox', 'typeahead']);
export const NEEDS_YOU = 'needs you';
const short = (v, n = 50) => { v = String(v ?? ''); return v.length > n ? v.slice(0, n - 1) + '…' : v; };
// A question that expects Yes or No: "Are you…?", "Do you…?", "Will you…?", "(Yes/No)".
const YN_Q = /^\s*(are|aren'?t|do|does|did|don'?t|have|has|had|will|would|can|could|is|was|were|should|shall|may|might|must)\b|\byes\s*\/\s*no\b|\(y\/n\)/i;
export const isYesNoQuestion = q => YN_Q.test(String(q || ''));
export const hasYesNoOptions = options => {
  const opts = (options || []).filter(o => !PLACEHOLDER.test(plain(o.label)));
  return opts.length > 0 && opts.length <= 4 && opts.some(o => yesNo(o.label) === 'yes') && opts.some(o => yesNo(o.label) === 'no');
};
// The number a number box (or a numeric option) means. A year field takes the year.
export function numberIn(v, field = {}) {
  const s = String(v ?? '').replace(/(\d),(\d{3})\b/g, '$1$2');
  if (/year/i.test([field.label, field.name, field.id].join(' '))) { const y = s.match(/\b(19|20)\d{2}\b/); if (y) return y[0]; }
  const m = s.match(/-?\d+(?:[.,]\d+)?/);
  return m ? m[0].replace(',', '.') : null;
}
const monthOf = v => { const d = monthYears(v); if (d.length) return d[0].m; const i = MONTHS.findIndex(m => new RegExp(`^${m.slice(0, 3)}`, 'i').test(String(v).trim())); return i >= 0 ? i : null; };

// Which typed value a text box wants: by its type/autocomplete first, then by what the bank row is.
function valueType(field, rowQ) {
  const ac = (field.autocomplete || '').toLowerCase().split(/\s+/).pop();
  if (field.type === 'tel' || /^tel/.test(ac)) return 'phone';
  if (field.type === 'email' || ac === 'email') return 'email';
  if (field.type === 'url' || ac === 'url') return 'url';
  const t = new Set([...tokens(rowQ), ...tokens(field.label || '')]);
  if (t.has('phone')) return 'phone';
  if (t.has('email')) return 'email';
  if (['linkedin', 'website', 'url', 'portfolio', 'github'].some(x => t.has(x))) return 'url';
  return null;
}
function typedValue(type, v, field, ctx) {
  if (type === 'email') { const e = extractEmail(v); return e && { value: e }; }
  if (type === 'url') { const u = extractUrl(v); return u && { value: u }; }
  const ph = parsePhone(v);
  if (!ph) return /\d{6}/.test(stripNotes(v).replace(/\D/g, '')) ? { value: stripNotes(v) } : null;
  const national = ctx.callingCodeSelect || /tel-national/.test(field.autocomplete || '');
  return { value: national ? ph.national : ph.international, national };
}

const BROAD_SCOPE = /\b(international(ly)?|worldwide|global(ly)?|across the group|group.?wide|all (group )?companies|everywhere)\b/i;
const GROUP_WIDE = /\bgroup\b|group companies|affiliat|subsidiar|\bmaisons\b|sister compan|other companies within/i;
function agreeOption(options) {
  const opts = (options || []).filter(o => !PLACEHOLDER.test(plain(o.label)));
  if (opts.length !== 2) return null;
  const yes = opts.filter(o => yesNo(o.label) === 'yes'), no = opts.filter(o => yesNo(o.label) === 'no');
  return yes.length === 1 && no.length === 1 ? yes[0] : null;
}

// The answer, then the answer sheet's fallbacks ("If LinkedIn isn't listed: …"), then, when the sheet
// allows "the nearest equivalent", a job-board option for a job-site answer. { option, nearest? } | null
const JOB_SITE = /linkedin|indeed|glassdoor|welcome to the jungle|monster|stepstone|handshake|job (posting|ad|advert)|online/i;
const JOB_BOARD_OPTION = /job ?(board|site|portal|platform|search|posting|ad|advert)s?|online job|career (site|website)s? \(external\)|internet job/i;
export function pickAnswer(r, options, { invert = false } = {}) {
  for (const v of [r.value, ...(r.alternatives || [])]) {
    const p = pickOption(v, options, { invert });
    if (p) return { option: p.option };
  }
  if (!r.nearest || invert) return null;
  if (![r.value, ...(r.alternatives || [])].some(v => JOB_SITE.test(v)) && !/job/i.test(r.value)) return null;
  const opts = (options || []).filter(o => !PLACEHOLDER.test(plain(o.label)) && JOB_BOARD_OPTION.test(o.label));
  return opts.length === 1 ? { option: opts[0], nearest: true } : null;
}

const optLabels = f => (f.options || []).map(o => o.label).filter(l => !PLACEHOLDER.test(plain(l)));
