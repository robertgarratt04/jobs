// SAP SuccessFactors (career*.successfactors.eu / .com): attachment tiles ("Upload a CV", "Attach a
// Cover Letter") whose + button opens a source menu (device, LinkedIn, cloud drives), and an offer to
// parse the résumé into the form after the CV is attached. Parsing overwrites what was filled, so it is
// always declined. The menu and the dialog are handled the same way on any site that has them.
import { safeClick } from '../guard.js';

export const isSuccessFactors = url => /successfactors\.(eu|com)|sapsf\.(eu|com)/i.test(String(url || ''));

// "Upload from my device", "From computer", "Browse", "Upload file": never LinkedIn or a cloud drive.
export const DEVICE_ITEM = /\b(device|computer|desktop|local (drive|files?|disk))\b|^\s*(browse|upload( a)? files?|choose( a)? files?|select( a)? files?)\s*$/i;
const CLOUD = /dropbox|google|drive|one ?drive|icloud|linked ?in|indeed|seek|profile/i;
const MENU_ITEMS = '[role=menuitem], [role=menu] button, [role=menu] a, [role=menu] li, [role=listbox] [role=option], [role=dialog] button, [role=dialog] a, [role=dialog] li';

// The visible "from device" item of a menu the click just opened, or null.
export async function deviceMenuItem(frame) {
  const items = frame.locator(MENU_ITEMS);
  for (let i = 0, n = await items.count().catch(() => 0); i < n; i++) {
    const it = items.nth(i);
    if (!(await it.isVisible().catch(() => false))) continue;
    const t = ((await it.innerText().catch(() => '')) + ' ' + ((await it.getAttribute('aria-label').catch(() => '')) || '')).replace(/\s+/g, ' ').trim();
    if (DEVICE_ITEM.test(t) && !CLOUD.test(t)) return it;
  }
  return null;
}

// "Would you like us to parse your résumé to fill in your profile?" and its answers.
export const PARSE_DIALOG = /\bpars(e|ing)\b|auto.?fill|autofill|\bextract|\bpopulate|pre.?fill|use (the )?(information|data|details) (from|in) (your|the|this) (r[ée]sum[ée]|cv)|import .*(r[ée]sum[ée]|cv)/i;
export const DECLINE = /^\s*(no|no,? thanks|no thank you|don'?t parse|do not parse|skip( parsing)?|cancel|not now|later|fill (it |in )?(manually|myself)|continue without( parsing)?|keep (my|the) (data|information|entries))\b/i;
const DIALOGS = '[role=dialog], [role=alertdialog], dialog[open], .modal.show, .modal[style*="block"]';

// Wait up to `ms` for a parse offer in any frame and decline it. Returns
// { declined: true, button } | { declined: false, reason } | null (no offer seen).
export async function declineParsing(page, ms = 2500) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    for (const frame of page.frames()) {
      const ds = frame.locator(DIALOGS);
      for (let i = 0, n = await ds.count().catch(() => 0); i < n; i++) {
        const d = ds.nth(i);
        if (!(await d.isVisible().catch(() => false))) continue;
        if (!PARSE_DIALOG.test(await d.innerText().catch(() => ''))) continue;
        const bs = d.locator('button, [role=button], a');
        for (let k = 0, m = await bs.count().catch(() => 0); k < m; k++) {
          const b = bs.nth(k), t = (await b.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
          if (DECLINE.test(t)) { await safeClick(b, { timeout: 3000 }); return { declined: true, button: t }; }
        }
        return { declined: false, reason: 'the site offers to parse the CV and has no button to say no: decline it yourself' };
      }
    }
    await new Promise(r => setTimeout(r, 150));
  }
  return null;
}
