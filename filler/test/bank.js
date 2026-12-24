// Test answer bank in the shape parseSheet() in index.html produces. Personal rows are invented;
// so are the Consents rows.
// An example Consents section (Item | Answer).
export const sampleConsents = [
  ['Privacy policy acknowledgements', 'Tick'],
  ['"Information is true and complete" attestations', 'Tick'],
  ['Essential-functions and assessment-integrity type attestations', 'Tick'],
  ['Keep my data and consider me for other roles', 'Accept'],
  ['Data-sharing scope (e.g. internationally / nationally / this opening only)', 'Internationally across the group'],
  ['Terms and Conditions of a recruiting site, when tied to account creation', 'I tick these myself while setting the password'],
  ['Marketing emails and newsletters', 'No'],
  ['Optional AI features, profiling, personalised recommendations', 'No'],
  ['Optional diversity or affinity-group interests', 'Leave blank'],
  ['Cookie banners', 'Decline optional cookies ("Reject all")'],
].map(([question, answer]) => ({ section: 'Consents', question, answer }));

export const bank = [
  { section: 'Personal details', question: 'First name', answer: 'Alex' },
  { section: 'Personal details', question: 'Last name', answer: 'Moreau' },
  // Notes in brackets, as people write them ("+33 … (French number, used everywhere for now)").
  { section: 'Personal details', question: 'Email', answer: 'alex.moreau@example.test (personal address)' },
  { section: 'Personal details', question: 'Phone number', answer: '+33 6 12 34 56 78 (French number, used everywhere for now)' },
  { section: 'Personal details', question: 'LinkedIn profile', answer: 'linkedin.com/in/alex-moreau-example (public profile)' },
  { section: 'Personal details', question: 'Country of residence', answer: 'France for EU roles, United States for US roles' },
  { section: 'Work authorization', question: 'Legally authorised to work in the EU', answer: 'Yes (French citizen)' },
  { section: 'Work authorization', question: 'Legally authorised to work in the US', answer: 'Yes' },
  { section: 'Work authorization', question: 'Needs visa or sponsorship, now or in the future', answer: 'No' },
  { section: 'Availability', question: 'Earliest start date', answer: '1 February 2027' },
  { section: 'Availability', question: 'Notice period', answer: 'Depends on exam dates; ask me' },
  { section: 'Education', question: 'Highest education level', answer: "Master's degree" },
  // A row whose answer is a rule.
  { section: 'Other', question: 'How did you hear about this role', answer: 'LinkedIn (job posting). If LinkedIn isn\'t listed: "Professional & Social network" or the nearest equivalent' },
  { section: 'Experience', question: 'Currently employed', answer: 'No' },
  { section: 'Other', question: 'Salary expectations', answer: 'Leave blank' },
  { section: 'Other', question: 'Have you previously worked for us?', answer: 'No' },
  { section: 'Self-identification (US only)', question: 'Gender', answer: 'Prefer not to say' },
  ...sampleConsents,
];

export const jobAnswers = [
  { question: 'Why Example Co?', answer: 'Invented answer about Example Co.', source: 'drafted' },
];

export const pack = (region = 'EU') => ({ job: { id: 't-1', company: 'Example Co', region }, bank, jobAnswers });

// A location row whose answer differs by city, and Education rows. Invented values.
export const LOCATION_ROW = { section: 'Identity and contact', question: 'Location (city) field / Current location', answer: 'Turin, Italy, also for US roles (Paris for Paris-based roles)' };
export const EDU = [
  { section: 'Education', question: 'Current degree', answer: 'MSc Data Science, Statistics track. University of Lyon (Université de Lyon), 2nd year in 2026/27' },
  { section: 'Education', question: 'MSc dates', answer: 'Sep 2025 to Jul 2027. Use 31 Jul 2027 when an exact date is required' },
  { section: 'Education', question: 'MSc average (from transcript, 8 exams, 48 ECTS)', answer: '26.40/30 credit-weighted (26.5 simple). Write "26.40/30 (Italian scale)"' },
  { section: 'Education', question: 'GPA on a 4.0 scale, only when a form insists', answer: '≈ 3.6/4.0 (MSc). Approximate conversion: no official equivalence exists. Write the grade alongside, e.g. "26.40/30 (approx. 3.6/4.0), MSc"' },
  { section: 'Education', question: 'Previous degree', answer: 'BSc Mathematics, University of Lyon, Sep 2022 to Jul 2025' },
  { section: 'Education', question: 'High school (only if asked)', answer: 'Lycée Ampère, Lyon, Sep 2017 to Jul 2022, Sciences' },
  { section: 'Education', question: 'Highest level (in progress)', answer: "Master's (non-MBA)" },
  { section: 'Education', question: 'Degree field if no exact match', answer: '"Engineering" when that\'s the only close option; otherwise "Other": Data Science (Applied Statistics)' },
];
