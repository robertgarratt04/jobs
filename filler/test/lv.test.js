// Fixes from the live run on Louis Vuitton. The page is test/fixtures/lv-apply.html, rebuilt
// from that run's report (structure only). One headless run fills it; each test checks one fix.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { decide, stripNotes, parsePhone, pickCallingCode, isCallingCodeSelect, extractEmail, extractUrl, heads, applyRules, pickAnswer } from '../src/match.js';
import { bank, jobAnswers } from './bank.js';
import { start, until } from './helpers.js';

const URL_ = 'https://careers.example.test/lv-apply';
const LV = { job: { id: 't-lv', company: 'Louis Vuitton', region: 'US' }, bank, jobAnswers };
const opts = labels => labels.map((l, i) => ({ label: l, value: l, index: i, fid: 'o' + i }));
const readJson = p => readFile(p, 'utf8').then(JSON.parse);

let t, page, fields, unanswered, files, rep, startedAt;
const v = id => page.inputValue(`[id="${id}"]`);
const st = id => page.getAttribute(`[id="${id}"]`, 'data-filler-status');

before(async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'filler-lv-'));
  files = { cv: path.join(dir, 'Alex_Moreau_CV_LV.pdf'), coverLetter: path.join(dir, 'Alex_Moreau_Cover_Letter_LV.pdf'), transcript: null };
  for (const f of [files.cv, files.coverLetter]) await writeFile(f, '%PDF-1.4 invented test file\n');
  startedAt = Date.now();
  t = await start(URL_, { fill: true, pack: { bank, jobAnswers, files, job: { id: 't-lv', company: 'Louis Vuitton', role: 'Supply Chain Intern', location: 'New York', link: URL_, region: 'US' } } });
  await until(() => t.ready.length === 1, 15000, 'LV page filled');
  page = t.ctl.context.pages()[0];
  rep = await readJson(t.pack.outputs.report);
  fields = Object.fromEntries(rep.pages[0].fields.map(f => [f.id, f]));
  unanswered = await readJson(t.pack.outputs.unanswered);
});
after(async () => { await t?.ctl.stop('test'); });

// 1. Answers carry notes; use the field type.
test('LV phone: dialling-code select gets France (+33), the box gets the national number', async () => {
  assert.equal(await v('country-code_phone__mobile__4'), 'France (+33)');
  assert.equal(await v('phone-number_phone__mobile__4'), '612345678', 'no note, no +33: the select carries the code');
  assert.equal(fields['country-code_phone__mobile__4'].status, 'filled');
  assert.equal(fields['phone-number_phone__mobile__4'].status, 'filled');
});

test('LV email: just the address, without the note', async () => {
  assert.equal(await v('e-mail_address_3'), 'alex.moreau@example.test');
});

test('notes, phone numbers, emails and URLs', () => {
  assert.equal(stripNotes('+33 7 00 00 00 00 (French number, used everywhere for now)'), '+33 7 00 00 00 00');
  assert.equal(stripNotes('1 Feb 2027 (February 2027) [confirmed]'), '1 Feb 2027');
  assert.equal(stripNotes('(only a note)'), '(only a note)', 'nothing left: keep it');
  const p = parsePhone('+33 6 12 34 56 78 (French number)');
  assert.deepEqual([p.code, p.national, p.international, p.country], ['33', '612345678', '+33 6 12 34 56 78', 'France']);
  assert.equal(parsePhone('0033 6 12 34 56 78').code, '33');
  assert.equal(parsePhone('06 12 34 56 78'), null, 'no country code: not guessed');
  // +1 is shared: the number's own country decides.
  const nanp = opts(['Canada (+1)', 'Puerto Rico (+1)', 'United States (+1)', 'Antigua (+1 268)']);
  assert.equal(pickCallingCode(parsePhone('+1 212 555 0100'), nanp).label, 'United States (+1)');
  assert.equal(pickCallingCode(parsePhone('+1 268 464 1234'), nanp).label, 'Antigua (+1 268)');
  assert.equal(isCallingCodeSelect({ kind: 'select', label: 'Country', options: opts(['Belgium', 'France', 'Germany', 'Italy', 'Spain']) }), false);
  assert.equal(extractEmail('alex@example.test (personal, check daily)'), 'alex@example.test');
  assert.equal(extractUrl('https://www.linkedin.com/in/someone (public)'), 'https://www.linkedin.com/in/someone');
  assert.equal(extractUrl('linkedin.com/in/someone, updated weekly'), 'linkedin.com/in/someone');
  // Without a code select, a tel box gets the international number; with one, the national number.
  const tel = { kind: 'text', type: 'tel', label: 'Mobile' };
  assert.equal(decide(tel, LV).value, '+33 6 12 34 56 78');
  assert.equal(decide(tel, LV, { callingCodeSelect: true }).value, '612345678');
  assert.equal(decide({ kind: 'text', type: 'url', label: 'LinkedIn profile URL' }, LV).value, 'linkedin.com/in/alex-moreau-example');
});

// 2. Matching on the question, variants, the company's group.
test('LV: "employed by LVMH or any of its Maisons?" is about the company, answered No, not flipped by "does not apply"', async () => {
  assert.equal(await v('custom_question_3416_6'), 'No');
  assert.equal(fields['custom_question_3416_6'].status, 'filled');
});

test('LV: "How did you find out about this job?" matches the hear-about row; no LinkedIn option, so Job board in amber', async () => {
  assert.equal(await v('custom_question_1531_9'), 'Job board');
  assert.equal(fields['custom_question_1531_9'].status, 'check');
  assert.equal(await st('custom_question_1531_9'), 'check');
  assert.match(fields['custom_question_1531_9'].reason, /nearest/);
});

test('first sentence or clause, hear-about variants, group and brand family', () => {
  assert.deepEqual(heads('Are you employed by X? (This does not apply to contractors.) Please note, we may call.'),
    ['Are you employed by X? (This does not apply to contractors.) Please note, we may call.', 'Are you employed by X?']);
  assert.equal(heads('Phone: include the country code').at(-1), 'Phone');
  const YN = ['Yes', 'No'];
  const sel = (label, o = YN) => ({ kind: 'select', label, options: opts(['Select', ...o]), required: true });
  for (const verb of ['find out about', 'hear about', 'learn about'])
    for (const what of ['job', 'role', 'position', 'opening', 'vacancy'])
      assert.equal(decide({ kind: 'text', label: `How did you ${verb} this ${what}?`, required: true }, LV).value, 'LinkedIn', `${verb} ${what}`);
  // A long explanation after the question doesn't drown the match.
  const long = decide(sel('Are you currently employed by LVMH or any of its Maisons? (This does not apply if you are a contractor, consultant, or former employee.) Please note, if you answer "Yes" and your profile matches the requirements for the position, we may contact your HR department.'), LV);
  assert.equal(long.value, 'No'); assert.equal(long.status, 'filled');
  // Group and brand family count as the company; another group doesn't.
  assert.equal(decide(sel('Are you currently employed by Dior?'), LV).value, 'No');
  assert.equal(decide(sel('Have you previously worked for Dior?'), LV).value, 'No');
  assert.equal(decide(sel('Have you previously worked for Gucci?'), LV).status, 'missing', 'another group is not the company');
  assert.equal(decide(sel('Have you previously worked for LVMH?'), LV).value, 'No');
  // "Currently" and "previously" are different questions.
  assert.equal(decide(sel('Have you ever worked for any LVMH Maison?'), { ...LV, bank: [{ section: 'X', question: 'Currently employed', answer: 'Yes' }] }).status, 'missing');
  // A rule with fallbacks: the option list decides.
  const r = applyRules(bank.find(b => /hear about/.test(b.question)).answer, 'EU');
  assert.deepEqual(r, { value: 'LinkedIn', alternatives: ['Professional & Social network'], nearest: true });
  assert.equal(pickAnswer(r, opts(['Professional & Social network', 'Other'])).option.label, 'Professional & Social network');
  assert.equal(pickAnswer(r, opts(['Job board', 'Job site', 'Other'])), null, 'two job-board options: no guess');
});

// 3. Agree/disagree consents and a broad scope answer.
test('LV: optional group data-sharing consent gets "I agree", in amber; the privacy one is plain green', async () => {
  assert.equal(await v('dps_dps_14'), 'I agree');
  assert.equal(fields['dps_dps_14'].status, 'check');
  assert.equal(await st('dps_dps_14'), 'check');
  assert.equal(await v('dps_dps_13'), 'I agree');
  assert.equal(fields['dps_dps_13'].status, 'filled');
});

test('broad scope means agree only for sharing within the group', () => {
  const ad = l => ({ kind: 'select', label: l, options: opts(['Select', 'I agree', "I don't agree"]) });
  const yes = decide(ad('You consent to your personal data being transferred to other companies within the group, including outside the EU.'), LV);
  assert.equal(yes.value, 'I agree'); assert.equal(yes.status, 'check');
  assert.equal(decide(ad('You consent to your data being shared with partner companies.'), LV).status, 'missing');
  const narrow = { ...LV, bank: bank.map(b => /Data-sharing/.test(b.question) ? { ...b, answer: 'This opening only' } : b) };
  assert.equal(decide(ad('You consent to your personal data being transferred to other companies within the group.'), narrow).status, 'missing');
});

// 4. Optional fields not in the bank: empty and grey.
test('LV: optional "Additional link" left empty and grey; nothing on the page needs the user', async () => {
  assert.equal(await v('custom_question_949_5'), '');
  assert.equal(await st('custom_question_949_5'), 'optional');
  assert.equal(fields['custom_question_949_5'].status, 'optional');
  assert.match(await page.innerText('#filler-panel'), /0 need you · 1 optional left empty/);
  const u = unanswered.find(x => x.question === 'Additional link');
  assert.equal(u.optional, true);
  assert.equal(unanswered.filter(x => !x.optional).length, 0);
  assert.match(t.logs.join('\n'), /– Additional link → optional, not in bank: left empty/);
  assert.equal(await page.evaluate(() => window.__submitted || false), false);
});

test('required fields not in the bank stay red', () => {
  assert.equal(decide({ kind: 'text', label: 'Additional link', required: true }, LV).status, 'missing');
  assert.equal(decide({ kind: 'text', label: 'Additional link' }, LV).status, 'optional');
});

// 5. Uploads (second live run): generic "upload file" inputs, a Material-icon button per zone.
test('LV uploads: Resume gets the CV, "Other attachments" the cover letter, through the inputs; buttons never clicked', async () => {
  const name = id => page.evaluate(i => document.getElementById(i).files[0]?.name || null, id);
  assert.equal(await name('upload_attached_resume_11'), 'Alex_Moreau_CV_LV.pdf');
  assert.equal(await name('upload_otherattachment_12'), 'Alex_Moreau_Cover_Letter_LV.pdf', 'answer-sheet rule: no cover-letter field on the page');
  assert.equal(fields['upload_attached_resume_11'].status, 'filled');
  assert.equal(fields['upload_otherattachment_12'].status, 'filled');
  assert.equal(fields['upload_attached_resume_11'].label, 'Resume', 'section heading, not "upload file"');
  assert.equal(fields['upload_otherattachment_12'].label, 'Other attachments');
  // A zone's button and its input are one field; nothing was clicked (the transparent input would take the click).
  assert.ok(!rep.pages[0].fields.some(f => f.kind === 'uploadButton'), 'no separate button fields');
  assert.deepEqual(await page.evaluate(() => window.__clicks), []);
  assert.ok(!JSON.stringify(rep).includes('note_add'), 'icon text stripped');
  assert.ok(Date.now() - startedAt < 25000, 'no 30-second click wait');
  assert.match(t.logs.join('\n'), /📎 Other attachments → Alex_Moreau_Cover_Letter_LV\.pdf/);
  // Both zones outlined green (the input itself is transparent).
  assert.equal(await page.$$eval('.dropzone', z => z.map(x => x.getAttribute('data-filler-status')).join(',')), 'filled,filled');
});
