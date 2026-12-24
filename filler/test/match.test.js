// Matching: question variants per bank row, decoys that must not match, rules, choices, categories.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, score, applyRules, pickOption, tokens, FILL, CHECK } from '../src/match.js';
import { pack } from './bank.js';

const text = (label, extra = {}) => ({ kind: 'text', type: 'text', label, ...extra });
const choice = (kind, label, options, extra = {}) => ({ kind, label, options: options.map((l, i) => ({ label: l, value: l, index: i, fid: 'r' + i })), ...extra });
const YN = ['Yes', 'No'];

test('variants of each bank row get the right answer', () => {
  const cases = [
    [text('First Name *'), 'Alex'],
    [text('Given name'), 'Alex'],
    [text('Surname'), 'Moreau'],
    [text('Family name'), 'Moreau'],
    [text('E-mail address'), 'alex.moreau@example.test'],
    [text('Mobile phone number'), '+33 6 12 34 56 78'],
    [text('LinkedIn URL'), 'linkedin.com/in/alex-moreau-example'],
    [text('', { name: 'last_name' }), 'Moreau'],
    [text('Contact', { autocomplete: 'given-name' }), 'Alex'],
    [text('Earliest start date', { type: 'date' }), '2027-02-01'],
    [text('When can you start?'), '1 February 2027'],
    [text('How did you hear about us?'), 'LinkedIn'],
    [choice('select', 'Do you require visa sponsorship?', ['Select…', 'Yes, I will require sponsorship', 'No, I will not require sponsorship']), 'No, I will not require sponsorship'],
    [choice('radio', 'Will you now or in the future need sponsorship for employment visa status?', YN), 'No'],
    [choice('radio', 'Are you legally authorised to work in the EU?', YN), 'Yes'],
    [choice('radio', 'Are you legally authorized to work in the European Union?', YN), 'Yes'],
    [choice('radio', 'Are you eligible to work in the United States?', YN), 'Yes'],
    [choice('select', 'Do you have the right to work in the EU?', ['', 'Yes', 'No']), 'Yes'],
    [choice('select', 'Country of residence', ['Belgium', 'France', 'Germany', 'United States']), 'France'],
    [choice('select', 'Highest degree', ["Bachelor's", "Master's", 'PhD']), "Master's"],
    [choice('radio', 'Have you previously worked for Example Co?', YN), 'No'],
  ];
  for (const [field, want] of cases) {
    const d = decide(field, pack('EU'));
    assert.ok(['filled', 'check'].includes(d.status), `${field.label || field.name}: ${d.status} ${d.reason || ''}`);
    assert.equal(d.value, want, field.label || field.name);
  }
});

test('region rules: US form gets the US answer', () => {
  const d = decide(choice('select', 'Country of residence', ['France', 'United States', 'United States Minor Outlying Islands']), pack('US'));
  assert.equal(d.value, 'United States');
});

test('negated questions flip yes/no', () => {
  const d = decide(choice('radio', 'Do you NOT require any work permit to work here?', YN), pack('EU'));
  assert.equal(d.value, 'Yes');
});

test('decoys do not match', () => {
  const decoys = [
    'Emergency contact phone', 'Referee email address', 'Middle name', 'Name of your previous manager',
    'City of birth', 'Mother\'s maiden name', 'Preferred name', 'GPA', 'Years of experience with SQL',
    'Website', 'Are you willing to relocate?',
  ];
  for (const label of decoys) {
    const d = decide(text(label, { required: true }), pack('EU'));
    assert.equal(d.status, 'missing', `${label} → ${d.value} (${d.score})`);
  }
  // EU authorisation is not US authorisation.
  assert.equal(score('Are you authorised to work in the US?', 'Legally authorised to work in the EU'), 0);
  assert.equal(score('Last name', 'First name'), 0);
});

test('thresholds: fill ≥ 0.85, check 0.70–0.85, below that missing', () => {
  assert.equal(FILL, 0.85); assert.equal(CHECK, 0.70);
  const d = decide(choice('radio', 'Will you now or in the future need sponsorship for employment visa status at our company?', YN), pack('EU'));
  assert.ok(d.score >= CHECK);
  assert.equal(d.status, d.score >= FILL ? 'filled' : 'check');
});

test('answer-sheet rules', () => {
  assert.deepEqual(applyRules('Italy for EU roles, United States for US roles', 'EU'), { value: 'Italy' });
  assert.deepEqual(applyRules('Italy for EU roles, United States for US roles', 'US'), { value: 'United States' });
  assert.deepEqual(applyRules('LinkedIn, only if asked', 'EU'), { value: 'LinkedIn' });
  assert.deepEqual(applyRules('Leave blank', 'EU'), { blank: true });
  assert.ok(applyRules('Depends on exam dates; ask me', 'EU').rule);
  assert.ok(applyRules('Italy for EU roles', 'US').rule);
  assert.equal(decide(text('Salary expectations'), pack('EU')).status, 'blank');
  const n = decide(text('Notice period'), pack('EU'));
  assert.equal(n.status, 'missing'); assert.match(n.reason, /rule/);
});

test('choices: closest option, no guess when nothing fits', () => {
  assert.equal(pickOption('No', [{ label: 'Yes, I will' }, { label: 'No, I will not now or in the future require sponsorship' }]).option.label, 'No, I will not now or in the future require sponsorship');
  assert.equal(pickOption('Italy', [{ label: 'Ireland' }, { label: 'Italy (+39)' }]).option.label, 'Italy (+39)');
  assert.equal(pickOption('No', [{ label: 'Norway' }, { label: 'Sweden' }]), null);
  assert.equal(pickOption('Master\'s degree', [{ label: 'Doctorate' }, { label: 'High school' }]), null);
  const d = decide(choice('select', 'Do you require visa sponsorship?', ['Maybe later', 'Unsure']), pack('EU'));
  assert.equal(d.status, 'missing'); assert.deepEqual(d.options, ['Maybe later', 'Unsure']);
});

test('motivation questions only from this job\'s answers; never generated', () => {
  const ok = decide({ kind: 'textarea', label: 'Why Example Co?' }, pack('EU'));
  assert.equal(ok.value, 'Invented answer about Example Co.'); assert.equal(ok.source, 'jobAnswer');
  const no = decide({ kind: 'textarea', label: 'Tell us about a challenge you overcame', required: true }, pack('EU'));
  assert.equal(no.status, 'missing'); assert.equal(no.value, undefined);
});

test('voluntary and diversity questions: blank on EU forms, from the bank on US forms', () => {
  const g = choice('select', 'Gender', ['Male', 'Female', 'Prefer not to say']);
  assert.equal(decide(g, pack('EU')).status, 'skipped');
  assert.equal(decide(g, pack('US')).value, 'Prefer not to say');
  assert.equal(decide(choice('select', 'Sexual orientation', ['Heterosexual', 'Prefer not to say']), pack('US')).status, 'skipped');
});

test('marketing opt-ins are unticked or answered No', () => {
  const cb = decide({ kind: 'checkbox', label: 'Send me job alerts and marketing emails', checked: true }, pack('EU'));
  assert.equal(cb.action, 'uncheck');
  const r = decide(choice('radio', 'Subscribe to our newsletter?', YN), pack('EU'));
  assert.equal(r.value, 'No');
  // A talent pool is not marketing: the sheet's "Keep my data and consider me for other roles" says Accept.
  assert.equal(decide(choice('radio', 'Join our talent community?', YN), pack('EU')).value, 'Yes');
});

test('consents: tick only what the Consents section says; never account terms', () => {
  const data = decide({ kind: 'checkbox', label: 'I consent to Example Co processing my personal data for recruitment purposes', checked: false }, pack('EU'));
  assert.equal(data.action, 'check'); assert.equal(data.ticked, true); assert.equal(data.source, 'consents');
  const notInSheet = decide({ kind: 'checkbox', label: 'I agree to share my profile with partner companies', checked: false }, pack('EU'));
  assert.equal(notInSheet.status, 'missing'); assert.equal(notInSheet.action, undefined);
  const terms = { kind: 'checkbox', label: 'I accept the Terms and Conditions', checked: false };
  assert.equal(decide(terms, pack('EU'), { account: true }).status, 'missing');
  assert.equal(decide({ ...terms, label: 'I accept the Terms and Conditions of my candidate account' }, pack('EU')).status, 'missing');
  // A consent row never answers an ordinary question, and ordinary rows never tick consents.
  assert.equal(decide(text('Processing of my personal data', { required: true }), pack('EU')).status, 'missing');
});

test('pre-filled fields: kept, except identity fields the CV parser got wrong', () => {
  assert.equal(decide(text('City', { hasValue: true, value: 'Paris', required: true }), pack('EU')).status, 'missing');   // not in bank anyway
  const c = decide(text('Country of residence', { hasValue: true, value: 'Belgium' }), pack('EU'));
  assert.equal(c.status, 'skipped');
  const ln = decide(text('Last name', { hasValue: true, value: 'Jordan Moreau' }), pack('EU'));
  assert.equal(ln.status, 'check'); assert.equal(ln.value, 'Moreau'); assert.match(ln.reason, /parsed/);
  assert.equal(decide(text('Last name', { hasValue: true, value: 'Moreau' }), pack('EU')).status, 'skipped');
});

test('normalisation expands variants', () => {
  assert.deepEqual(tokens('Do you require visa sponsorship?'), ['need', 'sponsorship']);
  assert.deepEqual(tokens('Are you legally authorized to work in the U.S.?'), ['authorised', 'work', 'us']);
});
