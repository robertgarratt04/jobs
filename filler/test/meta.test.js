// Fixes from the live run on Meta (metacareers.com). The page is test/fixtures/meta.html,
// built like the live form (structure only, invented data). One headless run fills it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decide, tokens, isCallingCodeSelect, pickCallingCode, parsePhone, classify } from '../src/match.js';
import { bank as base, jobAnswers } from './bank.js';
import { start, until, sleep } from './helpers.js';

const URL_ = 'https://careers.example.test/meta';
const readJson = p => readFile(p, 'utf8').then(JSON.parse);
const bank = [
  ...base,
  { section: 'Personal details', question: 'Location (city) field', answer: 'Lyon for EU roles, New York for US roles' },
  { section: 'Self-identification (US only)', question: 'Race', answer: 'White' },
  { section: 'Self-identification (US only)', question: 'Veteran status', answer: 'Not a protected veteran' },
  // Rows an earlier run learned from single boxes (as on the live sheet): options, not questions.
  { section: 'Added from applications', question: 'New York, NY', answer: 'Yes' },
  { section: 'Added from applications', question: 'People managerPeople managers focus on developing their team and driving impact and collaboration.', answer: 'Yes' },
];
const job = { id: 't-meta', company: 'Meta', role: 'Data Engineer Intern', location: 'United States', link: URL_, region: 'US' };
const META = { job, bank, jobAnswers };

let t, page, rep, log;
const byLabel = l => rep.pages.flatMap(p => p.fields).filter(f => f.label === l);
before(async () => {
  t = await start(URL_, { fill: true, pack: { bank, jobAnswers, job } });
  await until(() => t.ready.length >= 1, 20000, 'Meta page filled');
  page = t.ctl.context.pages()[0];
  rep = await readJson(t.pack.outputs.report);
  log = t.logs.join('\n');
});
after(async () => { await t?.ctl.stop('test'); });

test('Meta: no tick without a source; location and role boxes are options, never their own rows', async () => {
  for (const n of ['loc_mpk', 'loc_nyc', 'loc_sea', 'ic', 'pm'])
    assert.equal(await page.isChecked(`[name=${n}]`), false, n);
  assert.deepEqual(rep.ticked.filter(x => !x.row), [], 'every tick names its row');
  for (const x of rep.ticked) assert.ok(x.row && ['bank', 'jobAnswer', 'consents'].includes(x.source), JSON.stringify(x));
  // Every tick and choice in the terminal shows where it came from.
  for (const l of t.logs.filter(l => /^☑/.test(l))) assert.match(l, /← (sheet|job answer|Consents): "/, l);
  assert.match(log, /✓ Race → White ← sheet: "Race"/);
  const ny = rep.pages.flatMap(p => p.fields).find(f => /New York, NY/.test(f.label));
  assert.notEqual(ny.status, 'filled');
  assert.match(ny.reason, /Which locations are you applying for\?" is not in bank/);
});

test('Meta: "Individual contributor" is a role option, not an attestation', async () => {
  const ic = rep.pages.flatMap(p => p.fields).find(f => /Individual contributor/.test(f.label));
  assert.match(ic.label, /Individual contributor Individual contributors create/, 'a space between title and description');
  assert.notEqual(ic.source, 'consents');
  assert.ok(!rep.ticked.some(x => /contributor/i.test(x.label)));
  // Consent language is needed for the attestation/privacy rows.
  const box = label => ({ kind: 'checkbox', label });
  assert.equal(classify(box('Individual contributors create their own work and do not manage people.'), 'Individual contributors create their own work and do not manage people.'), 'general');
  assert.equal(decide(box('I certify that the information I have provided is true and complete.'), META).source, 'consents');
  assert.equal(decide({ kind: 'checkbox', label: 'Seattle, WA', groupSize: 3, question: 'What locations are you interested in?', groupOptions: ['Menlo Park, CA', 'Seattle, WA'] }, META).status, 'optional');
});

test('Meta: in "Gender, race and ethnicity" each group uses its own label', async () => {
  assert.equal(await page.isChecked('[name=gender][value=p]'), true, 'Gender row: Prefer not to say');
  assert.equal(await page.isChecked('[name=race][value=w]'), true, 'Race row: White');
  assert.equal(await page.isChecked('[name=vet][value=n]'), true);
  assert.equal(byLabel('Gender')[0]?.status, 'filled');
  assert.equal(byLabel('Race')[0]?.row, 'Race');
});

test('Meta: the "Code" menu next to the phone takes +33, the box the national number', async () => {
  assert.equal((await page.innerText('#code-list ~ *, [aria-controls=code-list]')).trim(), 'France +33');
  assert.equal(await page.inputValue('[name=phone]'), '612345678');
  const opts = ['United States +1', 'France +33'].map((l, i) => ({ label: l, value: l, index: i }));
  assert.equal(isCallingCodeSelect({ kind: 'combobox', label: 'Code', phonePair: true, options: opts }), true);
  // A "Country" menu with names only, next to the phone: the number's country.
  const names = ['Select', 'France', 'Italy'].map((l, i) => ({ label: l, value: l, index: i }));
  assert.equal(pickCallingCode(parsePhone('+33 6 12 34 56 78'), names).label, 'France');
});

test('Meta: "Current location" / "Where are you based" / "City" take the Location (city) row for the region', async () => {
  assert.equal(await page.inputValue('[name=current_location]'), 'New York');
  for (const q of ['Current location', 'Where are you based?', 'City'])
    assert.equal(decide({ kind: 'text', label: q, required: true }, META).value, 'New York', q);
  assert.equal(decide({ kind: 'text', label: 'Current location', required: true }, { ...META, job: { ...job, region: 'EU' } }).value, 'Lyon');
  assert.notDeepEqual(tokens('What locations are you interested in working from?'), tokens('City'));
});

test('Meta: a re-rendered step is not processed again; what the user enters is recorded', async () => {
  const acts = await page.evaluate(() => window.__acts.length);
  const tickedBefore = rep.ticked.length, linesBefore = t.logs.length;
  await page.evaluate(() => window.rerender(false));       // same step, new elements and ids
  await sleep(1500);
  assert.equal(await page.evaluate(() => window.__acts.length), acts, 'nothing acted on twice');
  assert.equal(t.logs.slice(linesBefore).filter(l => /^[✓☑?]/.test(l)).length, 0, 'no fills logged again');
  // The user picks the years (a real, trusted pick) on the re-rendered element; the step then grows a field.
  await page.locator('[name=years]').press('1');
  await page.evaluate(() => window.rerender(true));
  await until(() => t.logs.some(l => /GitHub/.test(l)), 10000, 'new field handled');
  await sleep(500);
  assert.equal(await page.evaluate(() => window.__acts.length), acts, 'still nothing acted on twice');
  assert.equal(await page.inputValue('[name=years]'), '1-3 years', 'the user\'s pick kept');
  await t.ctl.stop('test');
  const r = await readJson(t.pack.outputs.report);
  assert.equal(r.ticked.length, tickedBefore);
  const fields = r.pages.flatMap(p => p.fields);
  assert.equal(fields.filter(f => /years of professional/.test(f.label)).length, 1, 'one entry for the field');
  const un = await readJson(t.pack.outputs.unanswered);
  const years = un.find(u => /years of professional experience/.test(u.question));
  assert.equal(years.answeredByUser, '1-3 years');
  // Group boxes: one question with its options; never a row per option.
  assert.equal(un.filter(u => u.question === 'Which locations are you applying for?').length, 1);
  assert.ok(!un.some(u => /^(Menlo Park|New York|Seattle)/.test(u.question)));
  assert.ok(!un.some(u => /options? selected/.test(u.answeredByUser || '')));
});
