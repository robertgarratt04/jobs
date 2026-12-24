// Collects the visible form fields of a page (all frames) with their labels, names, options and state.
// Each element gets data-filler-id so the filler can find it again. Fields the tool already handled
// carry data-filler-status and are skipped on later passes.

// Runs inside a frame. Must be self-contained.
function collectInFrame() {
  const seq = () => 'f' + (window.__fillerSeq = (window.__fillerSeq || 0) + 1);
  const idOf = el => el.getAttribute('data-filler-id') || (el.setAttribute('data-filler-id', seq()), el.getAttribute('data-filler-id'));
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const shown = el => {
    if (!el || !el.isConnected) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const labelEl = el => (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label');
  // Custom checkboxes/radios hide the input and show the label instead.
  const visible = el => shown(el) || (/^(checkbox|radio|file)$/.test(el.type) && shown(labelEl(el)));
  // Icons are not words: Material Icons / Symbols ligatures ("note_add"), icon fonts, aria-hidden, SVG.
  const ICON = '.material-icons, .material-icons-outlined, .material-icons-round, .material-icons-sharp, .material-icons-two-tone, [class*="material-symbols"], [class*="icon" i], i[class*="fa-"], svg, [aria-hidden=true]';
  const LIGATURE = /(^|\s)[a-z]+(?:_[a-z0-9]+)+(?=\s|$)/g;
  const dropIcons = c => c.querySelectorAll(ICON).forEach(n => {
    const t = n.textContent.trim();
    if (n.matches('svg, [aria-hidden=true]') || (!n.children.length && t.length <= 30 && !/\s/.test(t))) n.remove();
  });
  const textWithout = (node, self) => {
    if (!node) return '';
    const c = node.cloneNode(true);
    c.querySelectorAll('input, select, textarea, option, button, script, style, [role=listbox], [role=option], [role=combobox]').forEach(n => n.remove());
    dropIcons(c);
    // Join text pieces with spaces: "<b>Individual contributor</b><p>Individual contributors…" stays two words apart.
    const parts = [], w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) parts.push(n.nodeValue);
    return clean(parts.join(' ').replace(LIGATURE, ' '));
  };
  const ownText = el => { const c = el.cloneNode(true); dropIcons(c); return clean(c.textContent.replace(LIGATURE, ' ')); };
  const byIds = (ids, self) => ids.split(/\s+/).filter(i => i && i !== self.id)
    .map(i => document.getElementById(i)).filter(n => n && n !== self && !n.contains(self) && !self.contains(n))
    .map(n => textWithout(n)).filter(Boolean).join(' ');
  // Instruction text ("Please list…", a help line under a label) is never a field's label: a question
  // ends with ? : or *, or sits in a label-like element; instructions are sentences, help or notes.
  const LABELISH = 'label, legend, h1, h2, h3, h4, h5, h6, [role=heading], [id$="-label" i], [id$="_label" i], [class*="label" i], [class*="question" i], [class*="title" i]';
  const HELPISH = '[class*="help" i], [class*="description" i], [class*="instruction" i], [class*="hint" i], [class*="note" i], [class*="caption" i], small';
  const isInstruction = (p, t) => {
    if (/[?:*✱]\s*$/.test(t)) return false;
    if (p.matches(HELPISH)) return true;
    if (p.matches(LABELISH)) return false;
    return t.length > 120 || t.split(/[.!]\s+(?=[A-Z])/).length > 1 || /^(please|note|kindly|tip|you (may|can|should|must)|we (will|review|use))\b/i.test(t);
  };
  const questionNear = el => {          // nearest preceding label-like text, walking up a few levels
    let n = el;
    for (let d = 0; d < 5 && n && n !== document.body; d++) {
      for (let p = n.previousElementSibling; p; p = p.previousElementSibling) {
        if (p.matches('script, style, input, select, textarea, button')) continue;
        if (p.querySelector('input, select, textarea, [role=combobox]')) break;   // that's another field
        const t = textWithout(p);
        if (t && t.length < 400 && !isInstruction(p, t)) return t;
      }
      n = n.parentElement;
    }
    return '';
  };
  const labelOf = el => {
    const l = labelEl(el);
    const lt = l && textWithout(l);
    if (lt) return lt;
    const lb = el.getAttribute('aria-labelledby'); if (lb) { const t = byIds(lb, el); if (t) return t; }
    const al = el.getAttribute('aria-label'); if (al) return clean(al.replace(LIGATURE, ' '));
    return questionNear(el);
  };
  // A group's own label first (aria-labelledby / aria-label, then the text just before it), the
  // fieldset legend only when the fieldset holds nothing but this group: "Gender, race and ethnicity"
  // is a section, its groups are "Gender" and "Race".
  const groupQuestion = (els) => {
    const rg = els[0].closest('[role=radiogroup], [role=group]');
    if (rg && els.every(e => rg.contains(e))) {
      // The group's label may sit inside the group itself.
      const lb = rg.getAttribute('aria-labelledby');
      if (lb) { const t = lb.split(/\s+/).map(i => document.getElementById(i)).filter(n => n && !n.querySelector('input')).map(n => textWithout(n)).filter(Boolean).join(' '); if (t) return t; }
      if (rg.getAttribute('aria-label')) return clean(rg.getAttribute('aria-label'));
    }
    const fs = els[0].closest('fieldset');
    const legend = fs && els.every(e => fs.contains(e)) && fs.querySelector(':scope > legend');
    const others = fs ? [...fs.querySelectorAll('input[type=radio], input[type=checkbox], select, input:not([type]), input[type=text], textarea')].filter(x => !els.includes(x)).length : 0;
    if (legend && !others) { const t = textWithout(legend); if (t) return t; }
    let anc = els[0].parentElement;
    while (anc && !els.every(e => anc.contains(e))) anc = anc.parentElement;
    if (anc && anc.tagName === 'FIELDSET' && legend && others) anc = null;   // the section: look just before the group instead
    const legendText = legend ? textWithout(legend) : '';
    const near = anc && anc !== fs ? questionNear(anc) : '';
    if (near && near !== legendText) return near;
    // Inside a shared fieldset: the text right before the first option (not the legend).
    if (fs) { const t = questionNear(els[0].closest('label') || els[0]); if (t && t !== legendText) return t; }
    return legendText;
  };
  // Uploads: a hidden file input inside a visible drop zone counts; so does the text around it.
  const OUTER = /^(FORM|BODY|HTML|MAIN)$/;
  const zoneOf = el => { let n = el.parentElement; for (let d = 0; d < 3 && n && !OUTER.test(n.tagName); d++, n = n.parentElement) if (shown(n)) return n; return null; };
  const contextOf = el => { const z = zoneOf(el); return z ? textWithout(z).slice(0, 300) : ''; };
  // "Upload file", "Browse", "Drop a file here" say nothing about which file: use the section's heading.
  const GENERIC = /^(upload|upload (a |your )?(file|document)s?|browse( files?)?|choose (a |your )?files?|select (a |your )?files?|add (a )?files?|attach( a)? files?|drop (a |your )?files? here|drag (and|&) drop.*|click (here )?to upload.*|or|files?)$/i;
  const HEAD = 'h1, h2, h3, h4, h5, h6, legend, [role=heading], [class*="title" i], [class*="heading" i], [class*="header" i]';
  const headingFor = el => {
    for (let n = el, d = 0; n && n !== document.body && d < 8; n = n.parentElement, d++) {
      if (n.tagName === 'FIELDSET') { const lg = n.querySelector(':scope > legend'); const t = lg && textWithout(lg); if (t) return t; }
      for (let p = n.previousElementSibling; p; p = p.previousElementSibling) {
        if (p.matches(HEAD)) { const t = textWithout(p); if (t && t.length < 120) return t; }
        if (p.querySelector('input[type=file]')) break;            // another upload's block
        const hs = p.querySelectorAll(HEAD);
        for (let i = hs.length - 1; i >= 0; i--) { const t = textWithout(hs[i]); if (t && t.length < 120) return t; }
      }
    }
    return '';
  };
  const generic = t => GENERIC.test(String(t).replace(/[*:]/g, '').trim());
  // The nearest preceding text that isn't a generic upload phrase ("Resume / CV *" above "Drag and drop…").
  const textNear = el => {
    let n = el;
    for (let d = 0; d < 5 && n && n !== document.body; d++) {
      for (let p = n.previousElementSibling; p; p = p.previousElementSibling) {
        if (p.matches('script, style, input, select, textarea, button')) continue;
        if (p.querySelector('input, select, textarea, [role=combobox]')) break;
        const t = textWithout(p);
        if (t && t.length < 120 && !generic(t)) return t;
      }
      n = n.parentElement;
    }
    return '';
  };
  // A file the site already holds, shown next to the field ("Download CV_Acme.pdf · Uploaded: Nov 30").
  const FILE_NAME = /[\w().,'\- ]{1,120}?\.(pdf|docx?|odt|rtf|txt)\b/i;
  const attachedIn = el => {
    for (let n = el.parentElement, d = 0; n && n !== document.body && d < 5; n = n.parentElement, d++) {
      if (n.querySelectorAll('input[type=file]').length > 1) break;      // another upload's block
      const m = clean(n.innerText || '').match(FILE_NAME);
      if (m) return m[0].replace(/^(download|view|open|uploaded:?)\s+/i, '').trim().split(/\s+(?=\S+\.(pdf|docx?|odt|rtf|txt)\b)/i).pop();
    }
    return '';
  };
  const fileLabel = (el, ...more) => {
    const own = [labelOf(el), ...more].map(clean).find(t => t && !generic(t));
    return own || textNear(el) || headingFor(el) || clean(labelOf(el));
  };
  // The file input an upload button belongs to: the one input in the nearest block that has one, or
  // the input whose id is the button's without "btn" (upload_btn_cv ↔ upload_cv).
  const idKey = s => String(s || '').toLowerCase().replace(/btn|button/g, '').replace(/[^a-z0-9]/g, '');
  const pairedInput = btn => {
    const k = idKey(btn.id), ctl = btn.getAttribute('aria-controls') || btn.getAttribute('for');
    if (ctl) { const i = document.getElementById(ctl); if (i && i.type === 'file') return i; }
    if (k) { const i = [...document.querySelectorAll('input[type=file]')].find(x => x.id && idKey(x.id) === k); if (i) return i; }
    for (let n = btn.parentElement, d = 0; d < 6 && n && !OUTER.test(n.tagName); d++, n = n.parentElement) {
      const ins = n.querySelectorAll('input[type=file]');
      if (ins.length === 1) return ins[0];
      if (ins.length > 1) return null;
    }
    return null;
  };
  const CODE_LABEL = /^(code|country code|country\/region code|country|country\/region|dial(l)?ing code|calling code|prefix|indicatif)\s*\*?$/i;
  const isPhoneInput = x => x && x.tagName === 'INPUT' && (x.type === 'tel' || /phone|mobile|\btel/i.test([x.name, x.id, x.autocomplete, x.getAttribute('aria-label'), labelOf(x)].join(' ')));
  // Right next to a phone box: a small block holding the two (not a whole step that also has a phone).
  const CONTROLS = 'input:not([type=hidden]), select, textarea, button[aria-haspopup], [role=combobox]';
  const nextToPhone = el => {
    for (let n = el.parentElement, d = 0; d < 3 && n && !OUTER.test(n.tagName); d++, n = n.parentElement) {
      const ins = [...n.querySelectorAll('input')].filter(x => x !== el && isPhoneInput(x));
      if (ins.length) return n.querySelectorAll(CONTROLS).length <= 4;
    }
    return false;
  };
  const UPLOAD_BTN = /\b(upload|attach|browse|select (a |your )?files?|choose (a |your )?files?|add (a )?files?|t[ée]l[ée]charger|joindre|parcourir|carica|allega|hochladen|durchsuchen|subir|adjuntar)\b/i;
  const CLOUD = /dropbox|google ?drive|one ?drive|icloud|\bbox\b|linked ?in|indeed|seek|profile|paste|type (it|manually)|enter manually/i;
  // A site search box, not a form field. A searchable dropdown (role=combobox, Workday's prompt input)
  // often says "Search" too: it is a field.
  const isSearch = el => {
    if (el.getAttribute('data-uxi-widget-type') === 'selectinput' || el.getAttribute('role') === 'combobox') return false;
    return el.type === 'search' || !!el.closest('[role=search]') ||
      /^(q|query|search|keywords?|s)$/i.test(el.name || '') || /search/i.test([el.id, el.placeholder, el.getAttribute('aria-label')].join(' '));
  };
  const COOKIE_LAYER = '#onetrust-consent-sdk, #CybotCookiebotDialog, #didomi-host, #usercentrics-root, [id*="cookie" i], [class*="cookie" i]';
  const skip = el => el.closest('#filler-panel') || el.closest(COOKIE_LAYER) || el.hasAttribute('data-filler-status') || el.disabled || el.readOnly;
  const required = (el, label) => !!(el.required || el.getAttribute('aria-required') === 'true' || /[*✱]\s*$/.test(label || ''));
  // The block a field sits in ("Education", "Experience"): a heading before it, or a block whose
  // class/id names it (Greenhouse "education--container", Workday "educationSection").
  const BLOCK = /educat|school|academic|experience|employment|work-history|workexperience/i;
  const sectionOf = el => {
    for (let n = el.parentElement, d = 0; n && n !== document.body && d < 10; n = n.parentElement, d++) {
      const k = [n.id, typeof n.className === 'string' ? n.className : '', n.getAttribute('data-automation-id')].join(' ');
      if (BLOCK.test(k)) return (k.match(BLOCK) || [''])[0];
    }
    return headingFor(el);
  };
  const autoPathOf = el => { const a = []; for (let n = el, d = 0; n && n !== document.body && d < 8; n = n.parentElement, d++) { const x = n.getAttribute('data-automation-id'); if (x) a.push(x); } return a.join(' '); };
  // react-select and similar keep an invisible required input next to the real control, for validation:
  // not a field of its own.
  const shadowInput = el => el.getAttribute('aria-hidden') === 'true' || (el.tabIndex === -1 && (getComputedStyle(el).opacity === '0' || getComputedStyle(el).pointerEvents === 'none'));
  // The value a searchable dropdown shows once chosen (react-select, Workday pills).
  const chosenText = el => {
    for (let n = el.parentElement, d = 0; n && d < 5 && !OUTER.test(n.tagName); n = n.parentElement, d++) {
      const v = n.querySelector('[class*="single-value" i], [class*="singleValue"], [class*="multi-value__label" i], [data-automation-id=selectedItem], [data-automation-id=promptSelectionLabel]');
      if (v) return clean(v.textContent);
    }
    return '';
  };
  const base = (el, kind, label, extra = {}) => ({
    fid: idOf(el), kind, tag: el.tagName.toLowerCase(), type: (el.getAttribute('type') || '').toLowerCase(),
    label, name: el.getAttribute('name') || '', id: el.id || '', autocomplete: el.getAttribute('autocomplete') || '',
    placeholder: el.getAttribute('placeholder') || '', required: required(el, label),
    automationId: el.getAttribute('data-automation-id') || '', autoPath: autoPathOf(el), section: sectionOf(el),
    inputmode: el.getAttribute('inputmode') || '', ...extra,
  });

  const out = [];
  const collectedFiles = new Set();
  const radios = new Map();
  const checkboxes = [];
  for (const el of document.querySelectorAll('input, select, textarea')) {
    const type = (el.type || '').toLowerCase();
    if (['hidden', 'password', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
    if (skip(el) || (type !== 'file' && !visible(el))) continue;
    if (!/^(file|checkbox|radio)$/.test(type) && shadowInput(el)) continue;
    if (el.tagName === 'INPUT' && type === 'file') {
      // A hidden input whose visible <label for> is the button ("Replace" on Amazon) counts too.
      const lab = el.id ? [...document.querySelectorAll(`label[for="${CSS.escape(el.id)}"]`)].find(shown) : null;
      if (!visible(el) && !zoneOf(el) && !lab) continue;
      collectedFiles.add(el);
      const attachedName = attachedIn(el);
      out.push(base(el, 'file', fileLabel(el, lab ? clean(lab.innerText) : ''), { accept: el.getAttribute('accept') || '', hasValue: el.files && el.files.length > 0, attachedName,
        context: clean(contextOf(el) + ' ' + headingFor(el) + ' ' + (lab ? lab.innerText : '')).slice(0, 300) }));
      continue;
    }
    if (type === 'radio') {
      const key = el.name || 'noname:' + idOf(el.closest('fieldset, [role=radiogroup]') || el.parentElement);
      if (!radios.has(key)) radios.set(key, []);
      radios.get(key).push(el);
      continue;
    }
    if (type === 'checkbox') { checkboxes.push(el); continue; }
    if (el.tagName !== 'SELECT' && isSearch(el)) continue;
    const label = labelOf(el) || clean(el.placeholder);
    if (el.tagName === 'SELECT') {
      const options = [...el.options].map((o, i) => ({ label: clean(o.textContent), value: o.value, index: i }));
      const sel = el.options[el.selectedIndex];
      const empty = !sel || sel.value === '' || /^(select|choose|please|--|—|-)/i.test(clean(sel.textContent));
      out.push(base(el, 'select', label, { options, hasValue: !empty, multiple: el.multiple, phonePair: CODE_LABEL.test(label) && nextToPhone(el) }));
      continue;
    }
    if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-autocomplete') === 'list' || el.getAttribute('data-uxi-widget-type') === 'selectinput') {
      const shownValue = chosenText(el);
      out.push(base(el, 'typeahead', label, { hasValue: !!el.value || !!shownValue, shownValue }));
      continue;
    }
    out.push(base(el, el.tagName === 'TEXTAREA' ? 'textarea' : 'text', label, {
      hasValue: !!el.value, value: el.value, maxLength: el.maxLength > 0 ? el.maxLength : null,
    }));
  }
  for (const [, els] of radios) {
    const q = groupQuestion(els);
    const f = base(els[0], 'radio', q, {
      options: els.map(r => ({ label: labelOf(r) || r.value, value: r.value, fid: idOf(r) })),
      hasValue: els.some(r => r.checked),
      required: els.some(r => r.required || r.getAttribute('aria-required') === 'true') || /\*\s*$/.test(q),
    });
    out.push(f);
  }
  // Checkbox groups: same name, or several boxes in one block (locations, roles, skills). Each box is an
  // option of the group's question, not a question of its own.
  const boxGroup = el => {
    if (el.name) { const g = checkboxes.filter(c => c.name === el.name); if (g.length > 1) return g; }
    for (let n = el.parentElement, d = 0; d < 4 && n && !OUTER.test(n.tagName); d++, n = n.parentElement) {
      const g = checkboxes.filter(c => n.contains(c));
      if (g.length > 1) return g;
    }
    return [el];
  };
  for (const el of checkboxes) {
    const group = boxGroup(el);
    const extra = group.length > 1 ? { question: groupQuestion(group), groupSize: group.length, groupOptions: group.map(c => labelOf(c)) } : { question: '' };
    out.push(base(el, 'checkbox', labelOf(el), { ...extra, checked: el.checked, hasValue: false }));
  }
  // Custom dropdowns: a button-like element that opens a listbox (not a native control).
  for (const el of document.querySelectorAll('[role=combobox]:not(input):not(select), button[aria-haspopup=listbox], [aria-haspopup=listbox]:not(input)')) {
    if (skip(el) || !shown(el) || el.closest('select')) continue;
    if (el.querySelector('input')) continue;   // a wrapper around a typeahead input, handled above
    const shownText = clean(el.innerText);
    const empty = !shownText || /^(select|choose|please|--|—)/i.test(shownText);
    const label = labelOf(el);
    const lbId = el.getAttribute('aria-controls') || el.getAttribute('aria-owns') || '';
    const list = lbId && document.getElementById(lbId);
    const options = list ? [...list.querySelectorAll('[role=option]')].map(o => ({ label: clean(o.innerText || o.textContent) })) : [];
    out.push(base(el, 'combobox', label, { options, hasValue: !empty, listbox: lbId, phonePair: CODE_LABEL.test(label) && nextToPhone(el) }));
  }
  // File-picker buttons with no file input of their own (the site creates one on click).
  for (const el of document.querySelectorAll('button, [role=button], a')) {
    if (skip(el) || !shown(el) || el.closest('[role=listbox]')) continue;
    // An icon with no text (SuccessFactors' + on "Upload a CV") is named by aria-labelledby.
    const lby = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => document.getElementById(id)?.textContent || '').join(' ');
    const t = clean([ownText(el), el.getAttribute('aria-label'), el.title, lby].filter(Boolean).join(' ').replace(LIGATURE, ' ').replace(/\bopens? a (dialog(ue)?|new (tab|window))\b/gi, ''));
    if (!UPLOAD_BTN.test(t) || CLOUD.test(t) || t.length > 80) continue;
    // A drop zone's button and its input are one field: the input is used (no click needed).
    const inp = pairedInput(el);
    if (inp) {
      if (collectedFiles.has(inp) || skip(inp)) continue;
      collectedFiles.add(inp);
      out.push(base(inp, 'file', fileLabel(inp, textNear(el), t), { accept: inp.getAttribute('accept') || '', hasValue: inp.files && inp.files.length > 0,
        context: clean([contextOf(el), headingFor(el), t].join(' ')).slice(0, 300) }));
      continue;
    }
    // A tile whose button now shows a file name ("CV_Acme.pdf"): already attached.
    const attached = /\.(pdf|docx?|odt|rtf|txt|png|jpe?g)\s*$/i.test(clean(el.innerText || ''));
    const DLG = /\s*\bopens? a (dialog(ue)?|new (tab|window))\b\s*/gi;
    out.push(base(el, 'uploadButton', clean(fileLabel(el, textNear(el), t).replace(DLG, ' ')), { context: clean([contextOf(el), headingFor(el), t].join(' ')).slice(0, 300), hasValue: attached }));
  }
  // Page order (follow-up questions look at the question just before them).
  const order = new Map(); let i = 0;
  const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_ELEMENT);
  for (let n = w.currentNode; n; n = w.nextNode()) order.set(n, i++);
  for (const f of out) f.pos = order.get(document.querySelector(`[data-filler-id="${f.fid}"]`)) ?? 0;
  return out;
}

const CAPTCHA_FRAME = /captcha|challenges\.cloudflare\.com|turnstile|arkoselabs/i;

// Returns [{ frame, ...field }] for every frame of the page.
export async function collectFields(page) {
  const all = [];
  for (const frame of page.frames()) {
    if (CAPTCHA_FRAME.test(frame.url())) continue;
    const r = await frame.evaluate(collectInFrame).catch(() => []);
    for (const f of r) all.push({ frame, ...f });
  }
  return all;
}

export function locate(field, fid = field.fid) {
  return field.frame.locator(`[data-filler-id="${fid}"]`);
}
