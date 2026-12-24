// LinkedIn: open the job, then do nothing there. The user clicks Apply; the tool follows them to the
// company's site. Easy Apply stays on linkedin.com, so the tool stops and points them to the hand-off.

export function isLinkedIn(url) {
  try { const h = new URL(url).hostname.toLowerCase(); return h === 'linkedin.com' || h.endsWith('.linkedin.com'); }
  catch { return false; }
}

// Easy Apply opens on linkedin.com at /jobs/view/<id>/apply/ (often with ?openSDUIApplyFlow=true).
export function isEasyApply(url) {
  if (!isLinkedIn(url)) return false;
  try {
    const u = new URL(url);
    return /\/apply\/?$/i.test(u.pathname) || u.searchParams.has('openSDUIApplyFlow') || /easy-?apply/i.test(u.pathname);
  } catch { return false; }
}

export const EASY_APPLY_MESSAGE = 'Easy Apply is on LinkedIn: use Hand off to Claude';
