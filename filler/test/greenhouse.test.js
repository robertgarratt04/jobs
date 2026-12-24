// Fixes from the live run on a trading firm (embedded Greenhouse form). The page is
// test/fixtures/greenhouse.html inside gh-embed.html (an iframe), built like the live form with
// invented data. One headless run fills it; the rules are also checked one by one.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decide, applyRules, numberIn, pickOption, employerName, SYNONYMS, NEEDS_YOU } from '../src/match.js';
import { education, schoolOf, quotedChoices, gpaChoice, gpaExplanation } from '../src/education.js';
import { queryOf, shownMatches, followUpOf, pickEmployer } from '../src/fillpage.js';
import { rangeOf, isRangeOptions } from '../src/ranges.js';
import { bank as base, jobAnswers, LOCATION_ROW, EDU } from './bank.js';
import { start, until } from './helpers.js';

const URL_ = 'https://careers.example.test/gh-embed';
const readJson = p => readFile(p, 'utf8').then(JSON.parse);

const EMPLOYER = { section: 'Experience', question: 'Most recent employer and title', answer: 'Lumen Data SRL, Analyst' };
// A yes/no row that matched a trading firm's "earliest … full-time role" menu.
const FULL_TIME = { section: 'Availability and pay', question: 'Full-time', answer: 'Yes' };
const bank = [...EDU, LOCATION_ROW, EMPLOYER, FULL_TIME, ...base.filter(r => r.question !== 'Highest education level')];
const job = { id: 't-gh', company: 'Example Co', role: 'Data Intern', location: 'Lyon, France', link: URL_, region: 'EU' };
const P = (over = {}) => ({ job: { ...job, ...(over.job || {}) }, bank, jobAnswers: over.jobAnswers || jobAnswers });

const ta = (label, extra = {}) => ({ kind: 'typeahead', type: 'text', label, ...extra });
const text = (label, extra = {}) => ({ kind: 'text', type: 'text', label, ...extra });
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const opts = ls => ['Select...', ...ls].map((l, i) => ({ label: l, value: i ? l : '', index: i }));
const edu = { section: 'education' };

test('answer extraction: the value, not its notes ("Turin, Italy, also for US roles (Paris for Paris-based roles)")', () => {
  assert.deepEqual(applyRules(LOCATION_ROW.answer, 'EU', { location: 'Lyon, France' }), { value: 'Turin, Italy' });
  assert.deepEqual(applyRules(LOCATION_ROW.answer, 'US', { location: 'New York, NY' }), { value: 'Turin, Italy' }, '"also for US roles" is not a US-only rule');
  assert.deepEqual(applyRules(LOCATION_ROW.answer, 'EU', { location: 'Paris, France' }), { value: 'Paris' });
  for (const l of ['Location (City)', 'Current location', 'Where are you based?'])
    assert.equal(decide(text(l), P()).value, 'Turin, Italy', l);
  assert.equal(decide(text('Current location'), P({ job: { location: 'Paris' } })).value, 'Paris');
});

test('education block: school, degree, discipline, start and end from the Education rows', () => {
  assert.equal(schoolOf(EDU[0].answer), 'University of Lyon');
  assert.deepEqual(quotedChoices(EDU[7].answer), { value: 'Engineering', alternatives: ['Other'] });
  const d = (f, p = P()) => decide(f, p, {});
  assert.equal(d(ta('School', edu)).value, 'University of Lyon');
  assert.equal(d(ta('Degree', edu)).value, "Master's");
  assert.deepEqual([d(ta('Discipline', edu)).value, d(ta('Discipline', edu)).alternatives], ['Engineering', ['Other']]);
  assert.equal(d({ kind: 'select', label: 'Start date month', options: opts(months), ...edu }).value, 'September');
  assert.equal(d(text('Start date year', { type: 'number', ...edu })).value, '2025');
  assert.equal(d(ta('End date month', edu)).value, 'July');
  assert.equal(d(text('End date year', { type: 'number', ...edu })).value, '2027');
  assert.equal(d(text('End date', { type: 'date', ...edu })).value, '2027-07-31');
  assert.equal(d(text('Start date', { placeholder: 'MM/YYYY', ...edu })).value, '09/2025');
  // A graduation date prepared for this job wins over the bank.
  const moved = P({ jobAnswers: [{ question: 'Expected graduation date', answer: 'December 2027', source: 'tailored CV' }] });
  assert.equal(d(ta('End date month', edu), moved).value, 'December');
  assert.equal(d(text('Graduation year', { type: 'number', ...edu }), moved).value, '2027');
  // High school only when the question says so.
  assert.equal(d(ta('High school name', edu)).value, 'Lycée Ampère');
  assert.equal(d(ta('School', edu)).value, 'University of Lyon');
  // Outside an education block "Start date" is the internship start.
  assert.equal(d(text('Start date')).value, '1 February 2027');
});

test('field types: numbers only in number boxes, month names in month menus, GPA by the scale offered', () => {
  assert.equal(numberIn('Sep 2025', { label: 'Start year' }), '2025');
  assert.equal(numberIn('26.40/30'), '26.40');
  assert.equal(gpaChoice(P(), ['4.0', '5.0', '30']).value, '26.40');
  assert.equal(gpaChoice(P(), ['4.0', '5.0', '10']).value, '3.6');
  assert.equal(gpaChoice(P(), null).value, '3.6');
  const ctx30 = { gpaScale: ['4.0', '30'] }, ctx4 = { gpaScale: ['4.0', '5.0'] };
  assert.equal(decide(text('GPA', edu), P(), ctx30).value, '26.40');
  assert.equal(decide({ kind: 'select', label: 'GPA scale', options: opts(['4.0', '5.0', '30']), ...edu }, P(), ctx30).value, '30');
  assert.equal(decide(text('GPA', edu), P(), ctx4).value, '3.6');
  assert.equal(decide({ kind: 'select', label: 'GPA scale', options: opts(['4.0', '5.0']), ...edu }, P(), ctx4).value, '4.0');
  assert.equal(decide(text('GPA', { type: 'number' }), P(), {}).value, '3.6', 'no scale field, number box: the 4.0 grade');
  assert.equal(decide(text('GPA'), P(), {}).value, '3.6/4.0', 'no scale field, text box: the grade with its scale');
  assert.equal(education(text('Cumulative GPA'), P(), { gpaScale: 'free' }, 'Cumulative GPA').value, '26.40', 'a scale box to type in: the local grade');
});

test('question types: no Yes/No to a question that is not yes/no; "When did you first hear" is left for the user', () => {
  const when = decide(text('When did you first hear about Example Co?', { required: true }), P());
  assert.equal(when.status, 'missing');
  assert.match(when.reason, /asks when/);
  const cur = decide(text('Currently employed', { required: true }), P());
  assert.equal(cur.status, 'missing', 'a text box gets no bare "No"');
  assert.equal(decide({ kind: 'select', label: 'Currently employed', options: opts(['Student', 'Full-time', 'Part-time']), required: true }, P()).status, 'missing');
  assert.equal(decide({ kind: 'select', label: 'Are you currently employed?', options: opts(['Yes', 'No']) }, P()).value, 'No');
  assert.equal(decide({ kind: 'select', label: 'Currently employed', options: opts(['Yes', 'No']) }, P()).value, 'No', 'yes/no options');
});

test('searchable dropdowns type a short query', () => {
  assert.equal(queryOf('University of Lyon'), 'Lyon');
  assert.equal(queryOf("Master's (non-MBA)"), 'Master');
  assert.equal(queryOf('Turin, Italy'), 'Turin');
  assert.equal(queryOf('September'), 'September');
});

let t, frame, rep, fields;
const one = label => { const x = fields.filter(f => f.label === label); assert.equal(x.length, 1, `${label}: ${x.length} entries`); return x[0]; };
const shown = id => frame.evaluate(id => { const sh = document.getElementById(id).closest('.select-shell'); return [sh.querySelector('.select__single-value')?.textContent || '', document.getElementById(id).value]; }, id);
before(async () => {
  t = await start(URL_, { fill: true, pack: { bank, jobAnswers, job } });
  await until(() => t.ready.length >= 1, 30000, 'Greenhouse form filled');
  await until(async () => { try { rep = await readJson(t.pack.outputs.report); return rep.pages.flatMap(p => p.fields).length > 10; } catch { return false; } }, 30000, 'report');
  fields = rep.pages.flatMap(p => p.fields);
  frame = t.ctl.context.pages()[0].frames().find(f => /\/greenhouse$/.test(f.url()));
});
after(async () => { await t?.ctl.stop('test'); });

test('Greenhouse: searchable dropdowns are opened, searched, picked and checked', async () => {
  assert.deepEqual(await shown('candidate-location'), ['Turin, Piedmont, Italy', ''], 'async list after typing "Turin"');
  assert.deepEqual(await shown('question_1'), ['LinkedIn', '']);
  assert.deepEqual(await shown('question_3'), ['Yes', '']);
  assert.equal(one('Location (City)').status, 'filled');
  // No option for the answer: nothing chosen, nothing typed left behind, the options reported.
  assert.deepEqual(await shown('question_4'), ['', '']);
  const c = one('Country of residence');
  assert.equal(c.status, 'missing');
  assert.deepEqual(c.options, ['Germany', 'Spain', 'Italy']);
  assert.doesNotMatch(t.logs.join('\n'), /not handled yet/);
});

test('Greenhouse: the education block and GPA', async () => {
  assert.deepEqual(await shown('school--0'), ['University of Lyon', '']);
  assert.deepEqual(await shown('degree--0'), ["Master's Degree", '']);
  assert.deepEqual(await shown('discipline--0'), ['Engineering', '']);
  assert.deepEqual(await shown('start-month--0'), ['September', '']);
  assert.deepEqual(await shown('end-month--0'), ['July', '']);
  assert.equal(await frame.inputValue('#start-year--0'), '2025');
  assert.equal(await frame.inputValue('#end-year--0'), '2027');
  // a trading firm's GPA questions: ranges, the scale question, the explain box.
  assert.equal(await frame.inputValue('#question_20'), '3.5–4.0');
  assert.deepEqual(await shown('question_21'), ['0.0 - 4.0', '']);
  assert.equal(await frame.inputValue('#question_22'), 'University of Lyon grades on a 30-point scale: my MSc average is 26.40/30, about 3.6/4.0');
});

test('Greenhouse: each field once, no instruction text as a field, "When did you first hear" left, nothing submitted', async () => {
  for (const l of ['First Name', 'Location (City)', 'How did you hear about this job?', 'School', 'Degree', 'Start date month', 'End date year'])
    one(l);
  assert.ok(!fields.some(f => /Please (complete|list)|Fields marked|We review/.test(f.label)), 'instruction text is not a field');
  assert.ok(!fields.some(f => f.kind === 'text' && /How did you hear|School|Degree/.test(f.label)), 'no hidden required input counted');
  assert.equal(await frame.inputValue('#question_2'), '');
  const w = rep.unanswered.find(u => /When did you first hear/.test(u.question));
  assert.ok(w, 'listed for the user');
  assert.equal(await frame.inputValue('#first_name'), 'Alex');
  assert.equal(await frame.evaluate(() => !!window.__submitted), false);
});

// --- Second trading-firm run -----------------------------------------------------------------
const O = ls => ls.map((l, i) => ({ label: l, value: l, index: i }));

test('range options are picked by the number, never as text', () => {
  assert.deepEqual(rangeOf('3.0–3.49'), { lo: 3, hi: 3.49 });
  assert.equal(rangeOf('< 3.0').hi, 3);
  assert.equal(rangeOf('3.7+').lo, 3.7);
  assert.equal(isRangeOptions(O(['4.0', '5.0', '30'])), false, 'single numbers are not ranges');
  assert.equal(pickOption('3.7', O(['< 3.0', '3.0–3.49', '3.5–4.0'])).option.label, '3.5–4.0');
  assert.equal(pickOption('3.7', O(['< 3.0', '3.0 - 3.69', '3.7+'])).option.label, '3.7+');
  assert.equal(pickOption('3.6/4.0', O(['Below 3.0', '3.0 to 3.49', '3.5 or higher'])).option.label, '3.5 or higher');
  assert.equal(pickOption('2.5', O(['3.0–3.49', '3.5–4.0'])), null, 'no range holds it');
  assert.equal(pickOption('3.49 average', O(['< 3.0', '3.0–3.49', '3.5–4.0'])).option.label, '3.0–3.49');
  assert.equal(decide({ kind: 'select', label: 'What is your GPA?', options: O(['Select...', '< 3.0', '3.0–3.49', '3.5–4.0']) }, P(), {}).value, '3.5–4.0');
  assert.equal(decide({ kind: 'select', label: 'What scale is your GPA on?', options: O(['0.0 - 4.0', '0.0 - 5.0', '0.0 - 10.0', 'Other']) }, P(), {}).value, '0.0 - 4.0');
});

test('explain-your-GPA free text gets the sentence; only the scale question gets the scale', () => {
  assert.equal(gpaExplanation(P()), 'University of Lyon grades on a 30-point scale: my MSc average is 26.40/30, about 3.6/4.0');
  const polito = { ...P(), bank: [{ section: 'Education', question: 'Current degree', answer: 'MSc Physics (Fisica), Computational track. Politecnico di Torino (Polytechnic University of Turin), 2nd year in 2026/27' }, ...EDU.slice(1)] };
  assert.equal(gpaExplanation(polito), 'Politecnico di Torino grades on a 30-point scale: my MSc average is 26.40/30, about 3.6/4.0');
  const ex = decide({ kind: 'textarea', label: 'Options may not cover all global grading systems. If your school uses a different system, please explain your GPA.' }, P(), {});
  assert.equal(ex.value, gpaExplanation(P()));
  assert.equal(decide({ kind: 'text', type: 'text', label: 'Please explain your grading system' }, P(), {}).value, gpaExplanation(P()));
});

test('labels: the high-school answer only on the high-school question', () => {
  assert.equal(decide(text('Where did you attend high school/secondary school?'), P()).value, 'Lycée Ampère, Lyon');
  for (const l of ['School', 'Name of your school', 'Where did you study?', 'Which university do you attend?'])
    assert.doesNotMatch(String(decide(text(l), P()).value ?? ''), /Lycée|Ampère/, l);
});

test('follow-ups: "If yes…" / "If other…" are recognised', () => {
  assert.deepEqual(followUpOf({ kind: 'text', label: 'If yes, please provide your dates of employment' }), { trigger: 'yes' });
  assert.deepEqual(followUpOf({ kind: 'textarea', label: 'If other, please specify' }), { trigger: 'other' });
  assert.deepEqual(followUpOf({ kind: 'text', label: 'Other (please specify)' }), { trigger: 'other' });
  assert.equal(followUpOf({ kind: 'text', label: 'If you have a portfolio, link it' }), null);
  assert.equal(followUpOf({ kind: 'select', label: 'If yes, which one?' }), null);
});

test('a shown value that is a distinctive part of the option counts as chosen', () => {
  const codes = ['United States +1', 'Canada +1', 'France +33', 'Italy +39'];
  assert.equal(shownMatches('+33', 'France +33', codes), true);
  assert.equal(shownMatches('France +33', 'France +33', codes), true);
  assert.equal(shownMatches('+1', 'United States +1', codes), false, '+1 is shared, not distinctive');
  assert.equal(shownMatches('Select', 'France +33', codes), false);
});

test('self-identification synonyms', () => {
  const pick = (a, ls) => pickOption(a, O(ls))?.option.label;
  assert.equal(pick('Male', ['Man', 'Woman', 'Non-binary']), 'Man');
  assert.equal(pick('Female', ['Man', 'Woman']), 'Woman');
  assert.equal(pick('Male', ['Male', 'Female']), 'Male');
  assert.equal(pick('Not a protected veteran', ['I am a veteran', 'I am not a veteran']), 'I am not a veteran');
  assert.equal(pick('Not a protected veteran', ['Yes', 'No']), 'No');
  assert.equal(pick('Decline', ['Man', 'Woman', "I don't wish to answer"]), "I don't wish to answer");
  assert.equal(pick('Prefer not to say', ['Yes', 'No', "I don't wish to answer"]), "I don't wish to answer");
  assert.ok(SYNONYMS.every(g => g.length >= 2));
});

test('employer search: the name only, its own option or nothing', () => {
  assert.equal(employerName('Rosso Bistro SRL, Business Consultant'), 'Rosso Bistro');
  assert.equal(employerName('Lumen Data S.r.l.'), 'Lumen Data');
  const d = decide(ta('Company name', { section: 'employment' }), P());
  assert.deepEqual([d.value, d.employer], ['Lumen Data SRL', 'Lumen Data']);
  assert.equal(pickEmployer('Rosso Bistro', ['Rosso Bistro S.r.l.', 'Rossi Bistrot', 'Other']).option.label, 'Rosso Bistro S.r.l.');
  assert.equal(pickEmployer('Rosso Bistro', ['Rosalind Bakery', 'Other']), null);
  // a trading firm's exact label: current OR most recent, so the employer row is used even though not employed now.
  const firm = decide(text('Please list your current or most recent employer.'), P());
  assert.deepEqual([firm.status, firm.value, firm.row], ['filled', 'Lumen Data SRL', 'Most recent employer and title']);
  const hrtTa = decide(ta('Please list your current or most recent employer.', { required: true }), P());
  assert.deepEqual([hrtTa.value, hrtTa.employer], ['Lumen Data SRL', 'Lumen Data'], 'searched by name only');
  // A current employer alone: left empty (the sheet says not currently employed).
  const cur = decide(text('Current employer'), P());
  assert.equal(cur.status, 'optional');
  assert.match(cur.reason, /not currently employed/);
  assert.equal(decide(text('Current employer', { required: true }), P()).status, 'missing');
  assert.notEqual(decide(text('Have you previously worked for Example Co?'), P()).row, 'Most recent employer and title');
});

test('Greenhouse (2nd run): code menu, high school, follow-ups, employer', async () => {
  assert.equal((await frame.innerText('#cc')).trim(), '+33');
  const cc = fields.find(f => f.label === 'Country code');
  assert.equal(cc.status, 'filled', 'shows "+33" for "France +33": ✓');
  assert.equal(await frame.inputValue('#phone'), '612345678');
  // The high-school question gets its own label, not the instruction or help text, and the answer.
  assert.equal(await frame.inputValue('#question_10'), 'Lycée Ampère, Lyon');
  one('Where did you attend high school/secondary school?');
  assert.ok(!fields.some(f => /Include the city|help us understand/.test(f.label)), 'no instruction text as a label');
  const hsElsewhere = await frame.evaluate(() => [...document.querySelectorAll('input[type=text], textarea')].filter(x => x.id !== 'question_10' && /Lycée|Ampère/.test(x.value)).map(x => x.id));
  assert.deepEqual(hsElsewhere, []);
  // "If yes…" after "No": empty.
  assert.deepEqual(await shown('question_11'), ['No', '']);
  assert.equal(await frame.inputValue('#question_12'), '');
  // Employer: searched by name, not listed, "Other" with the name in the box after it.
  assert.deepEqual(await shown('company-name--0'), ['Other', '']);
  assert.equal(await frame.inputValue('#company-other--0'), 'Lumen Data SRL');
  assert.ok(t.logs.some(l => /Company name → Other/.test(l)), t.logs.filter(l => /Company/.test(l)).join('\n'));
});

// --- trading-firm: a yes/no row on a menu that isn't yes/no -------------------------------------------------
const EARLIEST_Q = 'Based on your expected graduation date, when is the earliest you would be able to start a full-time role?';
const TERMS = ['Summer 2027', 'Fall 2027', 'Winter 2027/2028', 'Summer 2028'];

test('a menu whose options are not yes/no never takes a yes/no row: "needs you"', () => {
  for (const kind of ['select', 'radio']) {
    const d = decide({ kind, label: EARLIEST_Q, options: O(kind === 'select' ? ['Select...', ...TERMS] : TERMS), required: true }, P());
    assert.equal(d.row, 'Full-time', 'the yes/no row did match');
    assert.deepEqual([d.status, d.reason, d.action, d.kind], ['missing', NEEDS_YOU, undefined, 'new'], kind);
    assert.deepEqual(d.options, TERMS);
  }
  // Yes/No options still take it.
  assert.equal(decide({ kind: 'select', label: 'Are you looking for a full-time role?', options: O(['Yes', 'No']) }, P()).value, 'Yes');
});

test('Greenhouse: the trading-firm "earliest … full-time role" menu is left for the user, nothing typed', async () => {
  assert.deepEqual(await shown('question_30'), ['', '']);
  const f = one(EARLIEST_Q);
  assert.deepEqual([f.status, f.reason], ['missing', NEEDS_YOU]);
  assert.deepEqual(f.options, TERMS);
  assert.ok(rep.unanswered.some(u => u.question === EARLIEST_Q && u.reason === NEEDS_YOU));
  assert.ok(!t.logs.some(l => l.includes('earliest') && /→ (Yes|"Yes")/.test(l)));
});
