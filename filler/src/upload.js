// File uploads: which file a field wants, attaching it (file input, file-picker button, drop zone),
// and checking the site took it.
import path from 'node:path';
import { locate } from './collect.js';
import { asActing, safeClick } from './guard.js';
import { deviceMenuItem, declineParsing, isSuccessFactors } from './adapters/successfactors.js';

const WANTS = [
  ['cv', /\b(resume|résumé|cv|curriculum( vitae)?|lebenslauf|curriculum)\b/i],
  ['coverLetter', /cover ?letter|motivation(al)? letter|letter of motivation|lettre de motivation|anschreiben|lettera (di )?(motivazione|presentazione)|carta de (presentaci[oó]n|motivaci[oó]n)/i],
  ['transcript', /transcript|grades|grade report|academic record|records of study|relev[ée] de notes|notenspiegel|certificato (degli )?esami/i],
];
const ADDITIONAL = /additional ?(documents?|files?|attachments?|information)|other ?(relevant )?(documents?|files?|attachments?)|supporting documents?|^attachments?$|^documents?$|further documents?/i;
const NAMES = { cv: 'CV', coverLetter: 'cover letter', transcript: 'transcript' };

function want(text) {
  for (const [k, re] of WANTS) if (re.test(text)) return k;
  return null;
}

// Label first, then name/id, then the text around the field. 'additional' when it's a catch-all.
export function fileKind(f) {
  const label = String(f.label || '');
  const ids = [f.name, f.id].join(' ').replace(/[_\-[\].]+/g, ' ');
  return want(label) || (ADDITIONAL.test(label.trim()) ? 'additional' : null)
    || want(ids) || (ADDITIONAL.test(ids.trim()) ? 'additional' : null)
    || want(f.context || '') || null;
}

const takesPdf = accept => !accept || /pdf|\*\/\*|application\/\*/i.test(accept);

/**
 * Plan for one upload field: { status, action?: 'upload', file?, key?, reason, question, category: 'file', source: 'file' }.
 * fields: everything on the page (to know whether there is a dedicated cover-letter field).
 */
export function planUpload(f, fields, files) {
  const question = f.label || f.context || f.name || f.id || 'File upload';
  const base = { question, category: 'file', source: 'file' };
  const unknown = reason => f.required ? { ...base, status: 'missing', reason } : { ...base, status: 'optional', reason: `optional, ${reason}: left empty` };
  if (f.hasValue) return { ...base, status: 'skipped', reason: 'a file is already attached' };
  const shown = String(f.attachedName || '').trim();
  let key = fileKind(f);
  if (key === 'additional') {
    // Answer sheet: "Additional documents" takes the cover letter when the page has no cover-letter field.
    const dedicated = fields.some(o => o !== f && ['file', 'uploadButton'].includes(o.kind) && fileKind(o) === 'coverLetter');
    if (dedicated) return unknown('additional documents, and the cover letter has its own field');
    key = 'coverLetter';
  }
  if (!key) return unknown("can't tell which file it wants");
  const file = files?.[key];
  if (!file) return unknown(`no ${NAMES[key]} in the pack`);
  if (!takesPdf(f.accept)) return { ...base, status: 'missing', key, reason: `takes ${f.accept}, not PDF: attach the ${NAMES[key]} yourself` };
  // The site already holds a file here: the same name is left as it is; another one (an older CV) is replaced.
  if (shown && shown.toLowerCase() === path.basename(file).toLowerCase())
    return { ...base, status: 'skipped', key, value: shown, reason: `${shown} is already uploaded` };
  return { ...base, status: 'filled', action: 'upload', key, file, value: path.basename(file), ...(shown ? { replaces: shown } : {}) };
}

// In the frame: how often the file name shows (visible text, not our panel), whether anything is busy,
// and whether a visible native input holds the file.
function stateInFrame({ fid, name }) {
  const el = document.querySelector(`[data-filler-id="${fid}"]`);
  const vis = b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const busy = [...document.querySelectorAll('[aria-busy=true], [role=progressbar], .spinner, .loading, .uploading')]
    .some(b => vis(b) && !b.closest('#filler-panel'));
  const panel = document.getElementById('filler-panel')?.innerText || '';
  const count = t => t.split(name).length - 1;
  const shown = count(document.body.innerText || '') - count(panel);
  const native = !!(el && el.tagName === 'INPUT' && el.files?.length && el.files[0].name === name && vis(el));
  return { shown, busy, native };
}

// Confirmed: the name appears once more than before (a site may already show it, e.g. the CV asked
// twice), or a visible native input shows it; and no spinner is left.
async function confirmed(frame, fid, name, before, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await frame.evaluate(stateInFrame, { fid, name }).catch(() => null);
    if (s && !s.busy && (s.shown > before || s.native)) return true;
    await new Promise(r => setTimeout(r, 150));
  }
  return false;
}

// Attach plan.file to field f. Returns the plan with its final status.
export async function doUpload(f, plan, { confirmMs = 8000 } = {}) {
  const page = f.frame.page();
  const loc = locate(f);
  const name = path.basename(plan.file);
  const before = (await f.frame.evaluate(stateInFrame, { fid: f.fid, name }).catch(() => null))?.shown ?? 0;
  if (f.kind === 'file') {
    await asActing(page, () => loc.setInputFiles(plan.file));
  } else {
    // A button that opens the system file picker: catch the chooser instead. The wait is handled from
    // the start: a button that opens no picker, or a refused click, must never crash the run.
    let c = null, done = false;
    const chooser = page.waitForEvent('filechooser', { timeout: 5000 }).then(x => { c = x; }, () => {}).finally(() => { done = true; });
    const btn = (await loc.innerText().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 60) || 'Upload';
    // File inputs already on the page are tagged, so one the click adds (SuccessFactors' "Select a source"
    // callout) is seen at once instead of waiting out the picker.
    await f.frame.evaluate(() => document.querySelectorAll('input[type=file]').forEach(i => i.setAttribute('data-filler-pre', ''))).catch(() => {});
    // Last resort (no file input to use): click, and give up after 5 s rather than Playwright's 30.
    await safeClick(loc, { timeout: 5000 });       // a Refused click is reported by the page filler
    let added = null;
    while (!done && !c) {
      const n = f.frame.locator('input[type=file]:not([data-filler-pre]):not([data-filler-status])');
      if (await n.count().catch(() => 0) === 1) { added = n.first(); break; }
      await new Promise(r => setTimeout(r, 100));
    }
    if (added && !c) {
      await asActing(page, () => added.setInputFiles(plan.file));
      // The site may remove the callout (and the input) once it has the file: don't wait for it.
      await added.evaluate(el => el.setAttribute('data-filler-status', 'filled'), null, { timeout: 500 }).catch(() => {});
    } else await chooser;
    // A source menu with a "from device" item that opens the picker.
    if (!c && !added) {
      const item = await deviceMenuItem(f.frame);
      if (item) {
        const ch2 = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
        await safeClick(item, { timeout: 5000 });
        c = await ch2;
      }
    }
    if (c) await asActing(page, () => c.setFiles(plan.file));
    else if (!added) {
      // Many "Upload" buttons open a menu or reveal a drop zone instead: use the file input that appeared,
      // if there is exactly one the tool hasn't handled.
      const fresh = f.frame.locator('input[type=file]:not([data-filler-status])');
      const ok = [];
      for (let i = 0, n = await fresh.count().catch(() => 0); i < n; i++)
        if (await fresh.nth(i).evaluate(el => !el.disabled && !(el.files && el.files.length)).catch(() => false)) ok.push(fresh.nth(i));
      if (ok.length !== 1)
        return { ...plan, status: 'missing', action: null, value: undefined,
                 reason: `clicked "${btn}" but no file picker opened${ok.length > 1 ? ` (${ok.length} file fields appeared)` : ''}: attach the ${path.basename(plan.file)} yourself` };
      await asActing(page, () => ok[0].setInputFiles(plan.file));
      await ok[0].evaluate(el => el.setAttribute('data-filler-status', 'filled')).catch(() => {});
    }
  }
  // After the CV: a site that offers to parse it into the form is told no (parsing overwrites what was filled).
  const parse = plan.key === 'cv' ? await declineParsing(page, isSuccessFactors(page.url()) ? 4000 : 1500) : null;
  if (parse && !parse.declined) return { ...plan, status: 'missing', value: name, reason: parse.reason };
  const note = parse?.declined ? { parse: `declined parsing ("${parse.button}")` } : {};
  if (await confirmed(f.frame, f.fid, name, before, confirmMs)) return { ...plan, ...note, value: name };
  return { ...plan, ...note, status: 'check', value: name, reason: 'attached, but the site shows no confirmation yet: check' };
}
