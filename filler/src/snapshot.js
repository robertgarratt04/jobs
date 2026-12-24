// --snapshot: saves the structure of the current form page (labels, names, ids, types, options) to
// test/fixtures/ so real ATS forms can become test fixtures. Never values: no typed or pre-filled
// data, no checked/selected state, no hidden inputs, no token-like fields, no query string.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectFields } from './collect.js';

export const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'test', 'fixtures');

const TOKENISH = /csrf|xsrf|token|nonce|authenticity|captcha|recaptcha|session|secret|signature|^__|state$|^utf8$/i;
const scrub = s => String(s || '')
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
  .replace(/\+?\d[\d\s().-]{6,}\d/g, '[number]')
  .slice(0, 300);

export async function takeSnapshot(page) {
  const u = new URL(page.url());
  const fields = (await collectFields(page))
    .filter(f => !TOKENISH.test(f.name) && !TOKENISH.test(f.id))
    .map(f => {
      const s = {
        kind: f.kind, tag: f.tag, type: f.type || undefined,
        label: scrub(f.label) || undefined, question: scrub(f.question) || undefined,
        name: f.name || undefined, id: f.id || undefined, autocomplete: f.autocomplete || undefined,
        placeholder: scrub(f.placeholder) || undefined, required: f.required || undefined,
        automationId: f.automationId || undefined, accept: f.accept || undefined,
        maxLength: f.maxLength || undefined, multiple: f.multiple || undefined,
        frame: f.frame === page.mainFrame() ? undefined : new URL(f.frame.url()).origin,
      };
      if (f.options) s.options = f.options.map(o => scrub(o.label));
      // Placeholder options ("Select…", "Country/Region Code") have an empty value: keep that, or the
      // generated fixture would look already answered.
      if (f.kind === 'select') { const p = f.options.flatMap((o, i) => o.value === '' ? [i] : []); if (p.length) s.placeholders = p; }
      return s;
    });
  return { url: u.origin + u.pathname, title: scrub(await page.title().catch(() => '')), takenAt: new Date().toISOString(), fields };
}

// A static HTML page with the same fields, to use as a test fixture.
export function snapshotHtml(snap) {
  const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const at = (k, v) => v ? ` ${k}="${e(v)}"` : '';
  const common = f => at('name', f.name) + at('autocomplete', f.autocomplete) + at('placeholder', f.placeholder) + at('data-automation-id', f.automationId) + (f.required ? ' required' : '');
  let n = 0;
  const body = snap.fields.map(f => {
    const id = f.id || `snap-${++n}`;
    switch (f.kind) {
      case 'select': return `<p><label for="${e(id)}">${e(f.label)}</label>\n<select id="${e(id)}"${common(f)}>${(f.options || []).map((o, i) => `<option${(f.placeholders || []).includes(i) ? ' value=""' : ''}>${e(o)}</option>`).join('')}</select></p>`;
      case 'radio': return `<fieldset><legend>${e(f.label)}</legend>${(f.options || []).map((o, i) => `<label><input type="radio"${at('name', f.name || id)} value="${e(o)}"${i === 0 && f.required ? ' required' : ''}> ${e(o)}</label>`).join(' ')}</fieldset>`;
      case 'checkbox': return `<p><label><input type="checkbox" id="${e(id)}"${common(f)}> ${e(f.label)}</label></p>`;
      case 'textarea': return `<p><label for="${e(id)}">${e(f.label)}</label>\n<textarea id="${e(id)}"${common(f)}${at('maxlength', f.maxLength)}></textarea></p>`;
      case 'combobox': return `<p><span id="${e(id)}-l">${e(f.label)}</span>\n<button type="button" role="combobox" id="${e(id)}" aria-labelledby="${e(id)}-l" aria-controls="${e(id)}-list" aria-expanded="false">Select…</button>\n<ul role="listbox" id="${e(id)}-list" hidden>${(f.options || []).map(o => `<li role="option">${e(o)}</li>`).join('')}</ul></p>`;
      case 'uploadButton': return `<p><span>${e(f.label)}</span> <button type="button" id="${e(id)}">Upload file</button></p>`;
      case 'file': return `<p><label for="${e(id)}">${e(f.label)}</label>\n<input type="file" id="${e(id)}"${common(f)}${at('accept', f.accept)}></p>`;
      default: return `<p><label for="${e(id)}">${e(f.label)}</label>\n<input type="${e(f.type || 'text')}" id="${e(id)}"${common(f)}${f.maxLength ? ` maxlength="${f.maxLength}"` : ''}${f.kind === 'typeahead' ? ' role="combobox" aria-autocomplete="list"' : ''}></p>`;
    }
  }).join('\n');
  return `<!doctype html>\n<!-- Snapshot of ${e(snap.url)} taken ${e(snap.takenAt)}: structure only, no values. -->\n<title>${e(snap.title)}</title>\n<form onsubmit="window.__submitted = true; return false">\n${body}\n<button type="submit">Submit</button>\n</form>\n`;
}

export async function writeSnapshot(page, dir = FIXTURES) {
  const snap = await takeSnapshot(page);
  const host = new URL(snap.url).hostname.replace(/[^a-z0-9.-]/gi, '');
  const stamp = snap.takenAt.replace(/[-:]/g, '').replace(/\..*$/, '').replace('T', '-');
  const base = path.join(dir, `snapshot-${host}-${stamp}`);
  await writeFile(base + '.json', JSON.stringify(snap, null, 2) + '\n');
  await writeFile(base + '.html', snapshotHtml(snap));
  return { snap, json: base + '.json', html: base + '.html' };
}
