// Learning from the user (FILLER.md): kind, answeredByUser, jobSpecific, corrections.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { kindOf, isJobSpecific } from '../src/learn.js';
import { bank, jobAnswers } from './bank.js';
import { start, until } from './helpers.js';

const URL_ = 'https://careers.example.test/learn';
const readJson = p => readFile(p, 'utf8').then(JSON.parse);

test('kind and jobSpecific', () => {
  assert.equal(kindOf({ category: 'general', reason: 'not in bank' }), 'new');
  assert.equal(kindOf({ category: 'general', reason: 'optional, not in bank: left empty' }), 'new');
  assert.equal(kindOf({ category: 'general', reason: 'no option matches "No"' }), 'choice');
  assert.equal(kindOf({ category: 'general', reason: 'answer sheet rule: "Depends; ask me"' }), 'rule');
  assert.equal(kindOf({ category: 'motivation', reason: "not in this job's prepared answers" }), 'jobOnly');
  assert.equal(kindOf({ category: 'consent', reason: 'x', kind: 'rule' }), 'rule');
  const names = ['Louis Vuitton', 'LVMH', 'Dior'];
  assert.equal(isJobSpecific({ question: 'Why Louis Vuitton?' }, names), true);
  assert.equal(isJobSpecific({ question: 'What do you know about LVMH?' }, names), true);
  assert.equal(isJobSpecific({ question: 'What interests you about this role?' }, names), true);
  assert.equal(isJobSpecific({ question: 'How did you hear about this role?' }, names), false);
  assert.equal(isJobSpecific({ question: 'Years of experience with Excel' }, names), false);
});

test('the user answers two of the fields the tool left, then closes the page: unanswered.json learns them', async () => {
  const t = await start(URL_, { fill: true, pack: { bank, jobAnswers,
    job: { id: 't-1', company: 'Example Co', role: 'Data Intern', location: 'Lyon', link: URL_, region: 'EU' } } });
  try {
    await until(() => t.ready.length >= 1, 15000, 'page filled');
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.inputValue('#fn'), 'Alex');
    assert.equal(await page.getAttribute('#office', 'data-filler-status'), 'missing');
    assert.equal(await page.getAttribute('#nat', 'data-filler-status'), 'optional');

    // The user: a select, a text box, a custom dropdown; and they correct a field the tool filled.
    await page.locator('#office').press('M');                 // type-ahead: a real, trusted pick
    await page.fill('#excel', '3 years');
    await page.click('#filler-panel button');           // the user hides the panel (it can cover the list in a small window)
    await page.click('#sm'); await page.click('#sm-list li:nth-child(2)');
    await page.fill('#fn', 'Alexandre');

    // Written during the run, not only at the end.
    await until(async () => (await readJson(t.pack.outputs.unanswered).catch(() => [])).some(u => u.answeredByUser === 'Milan'), 8000, 'mid-run write');

    await page.close();                         // the DOM is gone: nothing may be lost
    await t.ctl.stop('browser closed');

    const un = await readJson(t.pack.outputs.unanswered);
    const by = Object.fromEntries(un.map(u => [u.question, u]));
    assert.deepEqual(Object.keys(by).sort(), ['Earliest start month', 'Preferred office location', 'Second nationality',
      'What interests you about this role?', 'Years of experience with Excel'].sort());
    assert.equal(by['Preferred office location'].answeredByUser, 'Milan', 'select: the option label');
    assert.equal(by['Years of experience with Excel'].answeredByUser, '3 years');
    assert.equal(by['Earliest start month'].answeredByUser, 'October', 'custom dropdown');
    for (const q of ['Preferred office location', 'Years of experience with Excel', 'Second nationality'])
      assert.equal(by[q].kind, 'new', q);
    assert.equal(by['Earliest start month'].kind, 'choice', 'a bank row matched, no option fitted');
    assert.equal(by['What interests you about this role?'].kind, 'jobOnly');
    assert.equal(by['What interests you about this role?'].jobSpecific, true);
    // Left empty by the user: only the question.
    assert.equal(by['Second nationality'].answeredByUser, undefined);
    assert.equal(by['What interests you about this role?'].answeredByUser, undefined);
    assert.ok(!un.some(u => u.question === 'First name'));
    for (const q of ['Preferred office location', 'Years of experience with Excel', 'Second nationality'])
      assert.ok(!by[q].jobSpecific, q);

    // Where each answer goes in the answer sheet: new rows for questions the sheet doesn't have.
    assert.deepEqual(by['Preferred office location'].toSheet, { add: 'Preferred office location', answer: 'Milan' });
    assert.deepEqual(by['Years of experience with Excel'].toSheet, { add: 'Years of experience with Excel', answer: '3 years' });
    // A row matched ("Earliest start date") but this is a different question: a new row, the date row untouched.
    assert.deepEqual(by['Earliest start month'].toSheet, { add: 'Earliest start month', answer: 'October' });
    assert.equal(by['Second nationality'].toSheet, undefined);

    // The correction is in the report (old value kept for review) and updates the row itself.
    const rep = await readJson(t.pack.outputs.report);
    assert.deepEqual(rep.corrections, [{ question: 'First name', toolValue: 'Alex', userValue: 'Alexandre', page: URL_,
      source: 'bank', row: 'First name', toSheet: { update: { section: 'Personal details', question: 'First name' }, answer: 'Alexandre' } }]);
    assert.equal(rep.endedBy, 'browser closed');
  } finally { await t.ctl.stop('test'); }
});

test('a long free-text answer the user writes themselves is kept with the job', async () => {
  const t = await start(URL_, { fill: true, pack: { bank, jobAnswers,
    job: { id: 't-1', company: 'Example Co', role: 'Data Intern', location: 'Lyon', link: URL_, region: 'EU' } } });
  try {
    await until(() => t.ready.length >= 1, 15000, 'page filled');
    const page = t.ctl.context.pages()[0];
    await page.fill('#nat', 'x'.repeat(320));
    await t.ctl.stop('ctrl-c');
    const un = await readJson(t.pack.outputs.unanswered);
    const nat = un.find(u => u.question === 'Second nationality');
    assert.equal(nat.answeredByUser.length, 320);
    assert.equal(nat.jobSpecific, true);
  } finally { await t.ctl.stop('test'); }
});

test('corrections and answers stick: the next page of the same run uses them; Terms and "ask me" rows are never learned', async () => {
  const t = await start(URL_, { fill: true, pack: { bank: structuredClone(bank), jobAnswers: structuredClone(jobAnswers),
    job: { id: 't-1', company: 'Example Co', role: 'Data Intern', location: 'Lyon', link: URL_, region: 'EU' } } });
  try {
    await until(() => t.ready.length >= 1, 15000, 'page 1 filled');
    const page = t.ctl.context.pages()[0];
    await page.fill('#fn', 'Alexandre');                       // a correction
    await page.fill('#excel', '3 years');                      // a new question
    await page.click('#filler-panel button');
    await page.click('#sm'); await page.click('#sm-list li:nth-child(2)');   // a row matched, no option fitted
    await until(async () => (await readJson(t.pack.outputs.report).catch(() => ({}))).corrections?.length === 1, 8000, 'correction saved');
    await until(async () => (await readJson(t.pack.outputs.unanswered).catch(() => [])).filter(u => u.toSheet).length === 2, 8000, 'answers saved');

    // The run's own bank already has them.
    const row = q => t.pack.bank.find(r => r.question === q);
    assert.equal(row('First name').answer, 'Alexandre', 'updated in place');
    assert.equal(row('Years of experience with Excel').section, 'Added from applications');
    assert.equal(row('Earliest start month').answer, 'October');
    assert.equal(row('Earliest start date').answer, '1 February 2027', 'the matched row is untouched');

    // Page 2 of the same run: filled from what the user just taught it.
    await page.goto('https://careers.example.test/learn-next');
    await until(() => t.ready.length >= 2, 15000, 'page 2 filled');
    assert.equal(await page.inputValue('#fn2'), 'Alexandre');
    assert.equal(await page.inputValue('#excel2'), '3 years');
    assert.equal(await page.$eval('#start2', s => s.options[s.selectedIndex].textContent), 'October');

    // "Notice period" says "ask me" and Terms are always the user's: answering them teaches nothing.
    assert.equal(await page.getAttribute('#notice', 'data-filler-status'), 'missing');
    assert.equal(await page.isChecked('#terms'), false);
    await page.fill('#notice', '2 weeks');
    await page.check('#terms');
    await t.ctl.stop('ctrl-c');

    const un = await readJson(t.pack.outputs.unanswered);
    const notice = un.find(u => u.question === 'Notice period'), terms = un.find(u => /Terms and Conditions/.test(u.question));
    assert.equal(notice.answeredByUser, '2 weeks');
    assert.equal(notice.toSheet, undefined);
    assert.equal(notice.learn, false);
    assert.equal(terms.learn, false);
    assert.equal(terms.toSheet, undefined);
    assert.equal(row('Notice period').answer, 'Depends on exam dates; ask me');
    assert.ok(!t.pack.bank.some(r => /terms/i.test(r.question) && r.section === 'Added from applications'));
  } finally { await t.ctl.stop('test'); }
});

test('a correction to a fuzzy (amber) match or a region rule never breaks the other rows', async () => {
  const { placeAnswer, setAnswer } = await import('../src/learn.js');
  const row = q => bank.find(r => r.question === q);
  const P = (e, v, region = 'EU') => placeAnswer({ status: 'filled', source: 'bank', ...e }, v, { region, bank });
  // Same value the tool took from the row, matched with confidence: the row itself changes, notes dropped.
  assert.deepEqual(P({ question: 'Mobile number', toolValue: '+33 6 12 34 56 78', rowObj: row('Phone number') }, '+39 333 123 4567'),
    { update: { section: 'Personal details', question: 'Phone number' }, answer: '+39 333 123 4567' });
  // Amber match: maybe the wrong row, so a new row for this exact question instead.
  assert.deepEqual(P({ question: 'Emergency contact phone', status: 'check', toolValue: '+33 6 12 34 56 78', rowObj: row('Phone number') }, '+33 1 00 00 00 00'),
    { add: 'Emergency contact phone', answer: '+33 1 00 00 00 00' });
  // Region rules: only this region's part changes.
  assert.deepEqual(P({ question: 'Country of residence', toolValue: 'France', rowObj: row('Country of residence') }, 'Italy'),
    { update: { section: 'Personal details', question: 'Country of residence' }, answer: 'Italy for EU roles, United States for US roles' });
  assert.equal(setAnswer('Italy for EU roles', 'US', 'United States'), 'Italy for EU roles, United States for US roles');
  // An option label for a different question: a new row; the sponsorship row stays "No".
  assert.deepEqual(P({ question: 'Do you require sponsorship?', toolValue: 'No, I will not', rowObj: row('Needs visa or sponsorship, now or in the future') }, 'Yes, I will'),
    { add: 'Do you require sponsorship?', answer: 'Yes, I will' });
  // Ticks are learned as Yes / No; this job's answers stay with the job.
  assert.deepEqual(P({ question: 'Willing to relocate', status: 'missing', toolValue: null }, 'ticked'), { add: 'Willing to relocate', answer: 'Yes' });
  assert.deepEqual(P({ question: 'Why Example Co?', source: 'jobAnswer', row: 'Why Example Co?', jobSpecific: true }, 'New text'),
    { job: true, question: 'Why Example Co?', answer: 'New text' });
  assert.equal(P({ question: 'I accept the Terms', noLearn: true }, 'ticked'), null);
});

// A site reformatting fields on its own is not the user correcting them. The user touches nothing here.
test('site reformatting (at once, on blur, capitals) is never a correction; the bank stays as it was', async () => {
  const url = 'https://careers.example.test/reformat';
  const t = await start(url, { fill: true, pack: { bank: structuredClone(bank), jobAnswers: structuredClone(jobAnswers),
    job: { id: 't-1', company: 'Example Co', role: 'Data Intern', location: 'Lyon', link: url, region: 'EU' } } });
  try {
    await until(() => t.ready.length >= 1, 15000, 'page filled');
    const page = t.ctl.context.pages()[0];
    await page.click('#h');                     // the user clicks the heading: the last field loses focus (trusted blur 'change')
    await until(async () => (await page.inputValue('#ph2')).startsWith('0'), 5000, 'blur reformat');
    // The site really did change all three.
    assert.equal(await page.inputValue('#em'), 'ALEX.MOREAU@EXAMPLE.TEST');
    assert.equal(await page.inputValue('#ph1'), '06 12 34 56 78');
    assert.equal(await page.inputValue('#ph2'), '06 12 34 56 78');
    await new Promise(r => setTimeout(r, 1000));    // past the save after any (wrong) change
    await t.ctl.stop('ctrl-c');                      // reads the page back once more
    const rep = await readJson(t.pack.outputs.report);
    assert.deepEqual(rep.corrections, [], 'no corrections');
    assert.deepEqual(t.pack.bank, bank, 'the run\'s bank is unchanged');
    assert.ok(!t.logs.some(l => /correct/i.test(l)));
  } finally { await t.ctl.stop('test'); }
});

test('the user corrects the national number next to a code select: the bank gets the full number with its code', async () => {
  const url = 'https://careers.example.test/lv-apply';
  const t = await start(url, { fill: true, pack: { bank: structuredClone(bank), jobAnswers: structuredClone(jobAnswers),
    job: { id: 't-lv', company: 'Louis Vuitton', role: 'Intern', location: 'New York', link: url, region: 'US' } } });
  try {
    await until(() => t.ready.length >= 1, 15000, 'page filled');
    const page = t.ctl.context.pages()[0];
    const ph = '[id="phone-number_phone__mobile__4"]';
    assert.equal(await page.inputValue(ph), '612345678');
    await page.fill(ph, '7 12 34 56 78');           // the user, as they'd type it
    const row = () => t.pack.bank.find(r => r.question === 'Phone number');
    await until(() => row().answer === '+33 7 12 34 56 78', 8000, 'bank updated');
    await t.ctl.stop('ctrl-c');
    const rep = await readJson(t.pack.outputs.report);
    assert.equal(rep.corrections.length, 1);
    assert.deepEqual(rep.corrections[0].toSheet, { update: { section: 'Personal details', question: 'Phone number' }, answer: '+33 7 12 34 56 78' });
    assert.equal(rep.corrections[0].userValue, '7 12 34 56 78', 'the report keeps what they typed');
    assert.equal(rep.corrections[0].toolValue, '612345678');
    // Nothing else on the page was theirs.
    for (const q of ['First name', 'Email', 'Country of residence']) assert.deepEqual(t.pack.bank.find(r => r.question === q), bank.find(r => r.question === q), q);
  } finally { await t.ctl.stop('test'); }
});
