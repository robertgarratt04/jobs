// Workday (*.myworkdayjobs.com): data-automation-id on the control and its wrappers (autoPath).
const IDS = {
  legalNameSection_firstName: 'First name', legalNameSection_lastName: 'Last name', legalNameSection_middleName: 'Middle name',
  email: 'Email', 'phone-number': 'Phone number', addressSection_addressLine1: 'Address', addressSection_city: 'Location (city) field',
  addressSection_postalCode: 'Postcode', linkedinQuestion: 'LinkedIn', countryDropdown: 'Country of residence',
  sourcePrompt: 'How did you hear about this role', sourceDropdown: 'How did you hear about this role',
  previousWorker: 'Have you previously worked for us?',
};
export function workday(f) {
  const a = f.automationId || '', path = f.autoPath || '';
  if (IDS[a]) return { label: IDS[a] };
  for (const [k, v] of Object.entries(IDS)) if (new RegExp(`(^|\\s)(formField-)?${k}(\\s|$)`).test(path)) return { label: v };
  if (/education/i.test(path)) {
    const parts = [];
    if (/startDate|firstYearAttended/i.test(path)) parts.push('Start');
    if (/endDate|lastYearAttended/i.test(path)) parts.push('End');
    if (/dateSectionMonth/.test(a)) parts.push('month');
    if (/dateSectionYear/.test(a)) parts.push('year');
    if (/\bschool/i.test(path)) parts.push('School');
    if (/\bdegree/i.test(path)) parts.push('Degree');
    if (/fieldOfStudy/i.test(path)) parts.push('Field of study');
    if (/\bgpa\b|gradeAverage/i.test(path)) parts.push('GPA');
    return { section: 'Education', ...(parts.length ? { label: parts.join(' ') + (parts.some(p => /month|year/.test(p)) ? '' : '') } : {}) };
  }
  return null;
}
