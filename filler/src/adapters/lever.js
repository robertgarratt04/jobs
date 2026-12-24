// Lever (jobs.lever.co): fixed field names; custom questions are cards[…][fieldN] (labels from the page).
const NAMES = {
  name: 'Full name', email: 'Email', phone: 'Phone number', org: 'Current company', location: 'Location (city) field',
  'urls[LinkedIn]': 'LinkedIn', 'urls[Linkedin]': 'LinkedIn', 'urls[GitHub]': 'GitHub', 'urls[Github]': 'GitHub',
  'urls[Portfolio]': 'Website', 'urls[Other]': 'Website', 'urls[Twitter]': 'Twitter',
};
export function lever(f) {
  const n = f.name || '';
  if (NAMES[n]) return { label: NAMES[n], fullName: n === 'name' };
  if (/^eeo\[(gender|race|veteran|disability)/.test(n)) return { selfid: true };
  return null;
}
