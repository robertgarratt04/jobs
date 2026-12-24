// Learning from the user: what they type into fields the tool left empty (answeredByUser in
// unanswered.json) and what they change in fields the tool filled (report.corrections). Both go into
// the answer sheet automatically: each carries `toSheet`, which says where the answer belongs, and the
// JOBS app applies it the next time it comes to the front. The run's own copy of the bank is updated
// at once, so later pages in the same run already use the new answer.
// Values arrive from the page as they type (an exposed binding, so nothing is lost when the window
// closes) and are also read back before each report write.
import { applyRules, stripNotes, REGION_SEG, ALSO_REGION, TERMS_REASON, codeOf, toInternational, parsePhone } from './match.js';
import { companyNames } from './groups.js';

// Runs in the page: the value the user sees in a collected field. null = nothing to record.
// Never passwords, one-time / verification codes or files.
export function valueOf(el) {
  if (!el || !el.getAttribute) return null;
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const type = (el.getAttribute('type') || '').toLowerCase();
  if (type === 'password' || type === 'file' || type === 'hidden') return null;
  const lab = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label');
  const hint = [el.name, el.id, el.getAttribute('autocomplete'), el.getAttribute('aria-label'), el.placeholder, lab && lab.textContent].join(' ');
  if (/one-time-code|\botp\b|one.?time|verification|passcode|password|security code|\bpin\b|captcha/i.test(hint)) return null;
  if (el.tagName === 'SELECT') {
    const o = el.options[el.selectedIndex];
    return !o || o.value === '' ? '' : clean(o.textContent);
  }
  if (type === 'radio') {
    const group = el.name ? [...document.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`)] : [el];
    const on = group.find(r => r.checked);
    if (!on) return '';
    const l = (on.id && document.querySelector(`label[for="${CSS.escape(on.id)}"]`)) || on.closest('label');
    return clean(l ? l.textContent : on.value);
  }
  if (type === 'checkbox') return el.checked ? 'ticked' : 'unticked';
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return String(el.value || '');
  const t = clean(el.innerText);                     // custom dropdown button
  // A multi-select's summary ("7 options selected") is not an answer.
  if (/^\d+\s+(options?|items?|values?|choices?)?\s*selected$|^\d+\s+(options?|items?)$/i.test(t)) return null;
  return !t || /^(select|choose|please|--|—)/i.test(t) ? '' : t;
}

const SENSITIVE_Q = /one.?time|verification|passcode|password|security code|\bpin\b|captcha/i;
const LONG = 300;
export const SECTION_ADDED = 'Added from applications';
const qKey = q => String(q || '').replace(/\*\*/g, '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const vKey = v => String(v ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
const isConsentRow = r => /consent/i.test(r?.section || '');
const WANT = { US: /^(us|u\.s\.|american|united states)$/i, EU: /^(eu|european|europe)$/i };
const regionSegs = a => [...String(a || '').replace(ALSO_REGION, '').matchAll(REGION_SEG)];   // "…, also for US roles" is no region rule
// A checkbox is learned as Yes / No, which the matcher reads back.
const asAnswer = v => v === 'ticked' ? 'Yes' : v === 'unticked' ? 'No' : v;

// A row whose rule means "the user decides each time" ("Depends on exam dates; ask me"): never
// overwritten by one form's answer. A missing region ("no answer for US roles") is not such a rule.
const decidesEachTime = (answer, region) => { const r = applyRules(answer, region); return !!r.rule && !/^no answer for /.test(r.rule); };

// The row's answer with the user's value in place. Region rules keep the other region:
// "France for EU roles, United States for US roles" + Italy (EU) → "Italy for EU roles, United States for US roles".
// Notes in brackets are dropped: they described the old value.
export function setAnswer(orig, region, v) {
  orig = String(orig ?? '').trim();
  const segs = regionSegs(orig);
  if (!segs.length) return v;
  const hit = segs.find(m => WANT[region].test(m[2]));
  if (!hit) return `${orig.replace(/[\s.,;]+$/, '')}, ${v} for ${region} roles`;
  const lead = (hit[1].match(/^\s*((and|or|but)\s+)?/i) || [''])[0];
  const seg = lead + v + ' for ' + hit[0].slice(hit[1].length).replace(/^\s+for\s+/i, '').replace(/\s*[([][^)\]]*[)\]]\s*$/, '');
  return orig.slice(0, hit.index) + seg + orig.slice(hit.index + hit[0].length);
}

// Where the user's answer goes in the answer sheet. null = nowhere (it isn't learned).
//   { job: true, question, answer }                 this job's answers only
//   { update: { section, question }, answer }       the bank row itself (same question, or the row the
//                                                   tool used as it stands, matched with confidence)
//   { add: question, answer }                       a new row in "Added from applications" for this exact question
export function placeAnswer(e, value, { region, bank, original = r => r.answer }) {
  if (e.noLearn) return null;
  const v = asAnswer(String(value).trim());
  if (!v) return null;
  if (e.jobSpecific || v.length > LONG) return { job: true, question: e.source === 'jobAnswer' && e.row ? e.row : e.question, answer: v };
  const rows = bank.filter(r => !isConsentRow(r));
  const exact = rows.find(r => qKey(r.question) === qKey(e.question));
  let target = exact || null;
  const used = e.rowObj && rows.includes(e.rowObj) ? e.rowObj : null;
  if (!target && used && e.status === 'filled' && e.toolValue != null) {
    const r = applyRules(original(used), region);
    if (r.value != null && (vKey(r.value) === vKey(e.toolValue) || vKey(stripNotes(r.value)) === vKey(e.toolValue))) target = used;
  }
  if (target) {
    if (decidesEachTime(original(target), region)) return null;
    return { update: { section: target.section, question: target.question }, answer: setAnswer(original(target), region, v) };
  }
  if (used && decidesEachTime(original(used), region)) return null;
  return { add: e.question, answer: used && regionSegs(original(used)).length ? `${v} for ${region} roles` : v };
}

export function newLearner(report, { pack = null, onChange = () => {} } = {}) {
  const byFrame = new Map();    // frame -> Map(fid -> entry)
  const region = pack?.job?.region === 'US' ? 'US' : 'EU';
  const names = companyNames(pack?.job?.company || '');
  const firstAnswer = new Map(); // bank / jobAnswers row -> its answer before this run changed it
  const original = r => firstAnswer.has(r) ? firstAnswer.get(r) : r.answer;
  const live = new Map();        // entry -> undo of its change to the run's bank
  const added = new Set();       // rows this run added (not in the sheet yet)

  // The run's own bank follows the user at once, so later pages use their answer.
  function applyLive(e, ts) {
    live.get(e)?.(); live.delete(e);
    if (!ts || !pack) return;
    const set = (r, answer) => { if (!firstAnswer.has(r)) firstAnswer.set(r, r.answer); const old = r.answer; r.answer = answer; live.set(e, () => { r.answer = old; }); };
    const push = (list, r) => { list.unshift(r); added.add(r); live.set(e, () => { const i = list.indexOf(r); if (i >= 0) list.splice(i, 1); added.delete(r); }); };
    if (ts.job) {
      const r = pack.jobAnswers.find(x => qKey(x.question) === qKey(ts.question));
      return r ? set(r, ts.answer) : push(pack.jobAnswers, { question: ts.question, answer: ts.answer, source: 'you' });
    }
    if (ts.update) {
      const r = pack.bank.find(x => x.section === ts.update.section && x.question === ts.update.question);
      if (r) return set(r, ts.answer);
    }
    const q = ts.add || ts.update.question;
    const r = pack.bank.find(x => x.section === SECTION_ADDED && qKey(x.question) === qKey(q));
    return r ? set(r, ts.answer) : push(pack.bank, { section: SECTION_ADDED, question: q, answer: ts.answer });
  }

  // Called by the page filler for every field it handled.
  const byKey = new Map();       // stable field key -> entry (a single-page app may re-render the field)
  function track(frame, f, out, page, item, key) {
    if (['file', 'uploadButton'].includes(f.kind) || SENSITIVE_Q.test(out.question)) return;
    const left = ['missing', 'optional'].includes(out.status);
    const filled = ['filled', 'check'].includes(out.status) && out.action;
    if (!left && !filled) return;
    // Consents, Terms, self-identification and the tool's own defaults are the user's call on each form.
    // A box of a group (a location, a role) is an option, not a question: never a row of its own.
    const noLearn = ['consent', 'selfid', 'marketing'].includes(out.category) || ['consents', 'rule'].includes(out.source)
      || out.reason === TERMS_REASON || (f.kind === 'checkbox' && f.groupSize > 1);
    const rowObj = !out.row || !pack ? null
      : out.source === 'jobAnswer' ? pack.jobAnswers.find(r => r.question === out.row)
      : pack.bank.find(r => r.question === out.row && !isConsentRow(r)) || null;
    const e = { question: out.question, page, frame, item: left ? item : null, toolValue: filled ? String(out.value ?? '') : null,
                kind: f.kind, source: out.source, row: out.row, rowObj, status: out.status,
                name: f.name && !/^(_r_|:r)/.test(f.name) ? f.name : '',
                // A dialling-code select is never learned on its own: it goes with the number next to it.
                noLearn: noLearn || out.typed === 'callingCode', typed: out.typed, national: !!out.national,
                touched: false, last: null,
                jobSpecific: item?.jobSpecific || out.source === 'jobAnswer' || isJobSpecific(out, names) };
    if (item && noLearn) item.learn = false;
    if (!byFrame.has(frame)) byFrame.set(frame, new Map());
    const m = byFrame.get(frame);
    for (const fid of f.kind === 'radio' ? f.options.map(o => o.fid) : [f.fid]) m.set(fid, e);
    if (key) byKey.set(key, e);
  }

  // The same field, re-rendered with a new element: the user's input on it still counts.
  function retrack(frame, f, key) {
    const e = byKey.get(key);
    if (!e) return;
    e.frame = frame;
    if (!byFrame.has(frame)) byFrame.set(frame, new Map());
    for (const fid of f.kind === 'radio' ? f.options.map(o => o.fid) : [f.fid]) byFrame.get(frame).set(fid, e);
  }

  const place = (e, v) => pack ? placeAnswer(e, v, { region, bank: pack.bank.filter(r => !added.has(r)), original }) : null;

  // Phone numbers: the dialling code the tool used and the one on the page now (the user may change the select).
  const entriesOf = frame => [...new Set(byFrame.get(frame)?.values() || [])];
  const codeEntry = e => entriesOf(e.frame).find(x => x.typed === 'callingCode') || null;
  const rowCode = e => (e.rowObj && parsePhone(original(e.rowObj))?.code) || (e.toolValue && parsePhone(e.toolValue)?.code) || null;
  const toolCode = e => (e.national && codeOf(codeEntry(e)?.toolValue || '')) || rowCode(e);
  const nowCode = e => (e.national && codeOf(codeEntry(e)?.last || codeEntry(e)?.toolValue || '')) || toolCode(e);
  const loose = x => String(x ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

  // Is the user's value the tool's value written another way (case, spacing, a phone number's format)?
  function sameAsTool(e, v) {
    if (e.typed === 'phone') {
      const a = toInternational(v, nowCode(e)), b = toInternational(e.toolValue, toolCode(e));
      if (a && b) return a === b;
    }
    return loose(v) === loose(e.toolValue);
  }
  // What the answer sheet should store: phone numbers always in full, with their code.
  const sheetValue = (e, v) => e.typed === 'phone' ? toInternational(v, nowCode(e)) || v : v;

  // Only fields the user touched (typed or picked in, see the page script) are ever learned or corrected:
  // a value the site reformatted on its own, at once or on blur, is never theirs.
  function record(e, value, user = false) {
    if (value === null || value === undefined) return false;
    if (user) e.touched = true;
    if (!e.touched) return false;
    const v = String(value).trim();
    e.last = v;
    if (e.typed === 'callingCode') {             // the number next to it is re-read with the new code
      let changed = false;
      for (const n of entriesOf(e.frame).filter(x => x.typed === 'phone' && x.national)) {
        n.touched = true;
        changed = record(n, n.last ?? n.toolValue ?? '') || changed;
      }
      return changed;
    }
    if (e.item) {                                 // a field the tool left empty
      const was = JSON.stringify([e.item.answeredByUser, e.item.toSheet, e.item.learn]);
      if (v && v !== 'unticked') {
        e.item.answeredByUser = v;
        if (v.length > LONG) { e.item.jobSpecific = true; e.jobSpecific = true; }
        const ts = place(e, v);
        if (ts) { e.item.toSheet = ts; delete e.item.learn; } else { delete e.item.toSheet; e.item.learn = false; }
        applyLive(e, ts);
      } else {
        delete e.item.answeredByUser; delete e.item.toSheet; applyLive(e, null);
        if (e.noLearn) e.item.learn = false; else delete e.item.learn;
      }
      return was !== JSON.stringify([e.item.answeredByUser, e.item.toSheet, e.item.learn]);
    }
    if (e.toolValue === null) return false;       // a field the tool filled: a correction
    const list = report.corrections || (report.corrections = []);
    const i = list.findIndex(c => c.question === e.question && c.page === e.page);
    if (sameAsTool(e, v)) { applyLive(e, null); if (i >= 0) { list.splice(i, 1); return true; } return false; }
    const ts = v ? (e.typed === 'phone' ? place({ ...e, toolValue: toInternational(e.toolValue, toolCode(e)) || e.toolValue }, sheetValue(e, v)) : place(e, v)) : null;
    if (i >= 0 && list[i].userValue === v && JSON.stringify(list[i].toSheet) === JSON.stringify(ts)) return false;
    const c = { question: e.question, toolValue: e.toolValue, userValue: v, page: e.page,
                ...(e.source ? { source: e.source } : {}), ...(e.row ? { row: e.row } : {}),
                ...(ts ? { toSheet: ts } : { learn: false }) };
    applyLive(e, ts);
    if (i >= 0) list[i] = c; else list.push(c);
    return true;
  }

  // From the page binding: the user typed or picked something (trusted events while the tool wasn't acting).
  function onInput(frame, { fid, name, value }) {
    // A field the site re-rendered before the tool saw it again: found by its (stable) name.
    const m = byFrame.get(frame);
    const e = fid ? m?.get(fid) : name ? [...(m?.values() || [])].find(x => x.name === name && x.kind !== 'radio') : null;
    if (e && record(e, value, true)) onChange();
  }

  // Read back the fields the user touched (the value a site shows after their edit). Untouched fields are
  // never read: whatever the site did to them is not the user's answer.
  async function sweep(page) {
    for (const frame of page.frames()) {
      const m = byFrame.get(frame);
      if (!m || frame.isDetached()) continue;
      const touched = [...m.entries()].filter(([, e]) => e.touched);
      if (!touched.length) continue;
      const vals = await frame.evaluate(`((valueOf, fids) => fids.map(fid => {
        const el = document.querySelector('[data-filler-id="' + fid + '"]'); return el ? valueOf(el) : null;
      }))(${valueOf}, ${JSON.stringify(touched.map(([fid]) => fid))})`).catch(() => null);
      if (!vals) continue;
      touched.forEach(([, e], i) => record(e, vals[i]));
    }
  }

  return { track, retrack, onInput, sweep };
}

// What the JOBS app needs to know about an unanswered question (see FILLER.md "Learning from the user").
// new: no bank row matched · choice: a row matched, no option fitted · rule: a row matched, its rule
// couldn't be applied (or the user decides) · jobOnly: free text about this company or role.
export function kindOf(out) {
  if (out.category === 'motivation') return 'jobOnly';
  if (out.kind) return out.kind;
  const r = String(out.reason || '');
  if (/not in bank|not in the answer sheet|no phone number in the bank/i.test(r)) return 'new';
  if (/no option|tick or not|doesn't match the answer sheet|no option for/i.test(r)) return 'choice';
  return 'rule';
}

const ROLEISH = /\b(this|the|our) (role|position|job|internship|opportunity|team|programme|program)\b/i;
const HEAR = /\b(hear|find out|learn|come across|discover)\b.*\babout\b|\bsource\b/i;
export function isJobSpecific(out, names = []) {
  if (out.category === 'motivation') return true;
  const q = String(out.question || '');
  if (names.some(n => n.length > 1 && new RegExp(`(^|[^\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu').test(q))) return true;
  return ROLEISH.test(q) && !HEAR.test(q) && /\b(why|what|how|describe|tell|interest|motivat|excite|attract|bring|contribute)\b/i.test(q);
}
