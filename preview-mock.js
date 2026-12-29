/* PREVIEW ONLY. Mock of window.claude.use for designing index.html outside Claude.
   Every job, CV line, answer and letter below is invented sample content, not anyone's real record.
   Built into preview.html by make-preview.sh. Never paste this into index.html.

   URL switches (combine with &):
     ?desktop    act as the installed desktop app (fs, dock badge, notifications)
     ?noclaude   sample unavailable (generate buttons disabled)
     ?empty      no jobs at all (empty states)
     ?new        a first-time user: no jobs and no profile
     ?slow       Claude calls take ~6s instead of ~2s (to inspect busy states)
*/
(() => {
  const Q = new URLSearchParams(location.search);
  const z = n => String(n).padStart(2, '0');
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
  const wait = (ms, signal) => new Promise((res, rej) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); rej({ code: 'cancelled' }); });
  });
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- placeholder CV photo (drawn, JPEG so pdfmake accepts it) ---------- */
  function photo() {
    const c = document.createElement('canvas'); c.width = 300; c.height = 375; const g = c.getContext('2d');
    g.fillStyle = '#c9ced6'; g.fillRect(0, 0, 300, 375);
    g.fillStyle = '#8a929e'; g.beginPath(); g.arc(150, 150, 70, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(150, 375, 130, 140, 0, 0, Math.PI * 2); g.fill();
    return c.toDataURL('image/jpeg', .85);
  }

  /* ---------- profile ---------- */
  const masterCV = {
    name: 'Alex Rinaldi',
    contact: ['Milan, Italy', '+39 345 000 0000', 'alex.rinaldi@example.com', 'linkedin.com/in/alexrinaldi-example'],
    tagline: 'MSc Management student focused on **data-driven strategy and operations**. Italian citizen, available for internships from February 2027.',
    sections: [
      { title: 'Education', entries: [
        { title: 'MSc in Management, Business Analytics track', where: 'Milan', dates: 'Sep 2025 – Jul 2027', sub: 'Expected graduation July 2027 · GPA 28.6/30', bullets: ['Coursework: Operations Analytics, Corporate Strategy, Machine Learning for Business, Pricing'] },
        { title: 'BSc in Economics and Management', where: 'Rome', dates: 'Sep 2022 – Jul 2025', sub: 'Final grade 108/110', bullets: ['Thesis: demand forecasting for perishable goods in small restaurant chains'] }
      ] },
      { title: 'Experience', entries: [
        { title: 'Business Analyst Intern, **Helix Systems**', where: 'Rome', dates: 'Jun 2025 – Sep 2025', sub: 'Programme Management Office', bullets: ['Built a Power BI dashboard tracking **40+ supplier milestones**, adopted by the weekly PMO review', 'Automated a monthly cost-variance report in Python, cutting preparation time from **2 days to 3 hours**', 'Mapped the change-request process across 3 teams and proposed a simplified flow'] },
        { title: 'Operations Assistant (part-time), **Rosso Bistro**', where: 'Rome', dates: 'Oct 2023 – May 2025', sub: 'Family-run restaurant group, 4 locations', bullets: ['Introduced a shared inventory sheet that reduced weekly food waste by **about 15%**', 'Analysed till data to reschedule staff shifts around peak hours'] }
      ] },
      { title: 'Projects', entries: [
        { title: 'Pricing case competition, finalist', where: 'Milan', dates: 'Mar 2026', bullets: ['Led a team of 4 on a subscription pricing case for a mobility start-up; placed 2nd of 31 teams'] }
      ] },
      { title: 'Skills and interests', lines: [
        { label: 'Analytics', text: 'Python (pandas), SQL, Power BI, Excel (beginner), basic Tableau' },
        { label: 'Languages', text: 'Italian (native), English (C1), Spanish (B1)' },
        { label: 'Interests', text: 'Road cycling, cooking, urban transport policy' }
      ] }
    ]
  };

  const profile = {
    cv: masterCV,
    photo: '',
    filesFolder: '',
    targets: `Alex Rinaldi, MSc Management (Business Analytics), graduates July 2027. Available for a 6-month internship from February 2027.
Citizenship: Italian (EU). No visa needed in the EU; needs sponsorship in the US.
Targets: data, business, strategy, operations and product analytics internships. Preferred cities: Milan, Madrid, Paris, New York. Remote OK.
Avoid: roles requiring fluent French or German, unpaid roles, undergraduate-only programmes.
Writing rules: plain, specific, no clichés, British spelling for EU roles, American spelling for US roles.`,
    answerSheet: `# Answer sheet

## Personal details
| Question | Answer |
|---|---|
| First name | Alex |
| Last name | Rinaldi |
| LinkedIn | linkedin.com/in/alexrinaldi-example |

## Work authorization
| Question | Answer |
|---|---|
| Legally authorised to work in the EU | Yes (Italian citizen) |
| Legally authorised to work in the US | No |
| Needs visa or sponsorship, now or in the future | No in the EU, yes in the US |

## Availability
| Question | Answer |
|---|---|
| Earliest start date | 2 February 2027 |
| Internship length | Up to 6 months |
| Graduation date | July 2027 |

## Skills
| Question | Answer |
|---|---|
| Excel proficiency | Beginner |
| Spanish level | B1 |

## Demographics and consent
| Question | Answer |
|---|---|
| Gender | Prefer not to say |
| Data processing consent | I consent |

## Added from applications
| Question | Answer | First asked by |
|---|---|---|
| Have you previously worked for us? | No | Northwind Analytics, ${day(-20)} |`,
    baseLetter: '',
    updatedAt: Date.now()
  };

  /* ---------- jobs ---------- */
  const letter = `Dear Hiring Team,

Lumen's move from scooters into shared e-cargo bikes for small businesses is the kind of operations problem I want to spend my internship on: every new vehicle type changes where the fleet should sit, when it should be charged and what a profitable street looks like.

At Helix Systems I worked in the programme management office, where I built a Power BI dashboard that tracked more than 40 supplier milestones and became part of the weekly review. I also automated a monthly cost-variance report in Python, cutting its preparation from two days to three hours. Both taught me that operations teams adopt analysis when it answers the question they already ask every Monday, not a new one.

Before that, I spent two years helping run Rosso Bistro, a family restaurant group with four locations. I set up a shared inventory sheet that reduced weekly food waste by about 15%, and used till data to move staff shifts around real peak hours. It was a small business, but it was my first experience of turning messy daily data into a decision someone acts on the same afternoon.

Your Strategy & Operations team sits exactly between those two worlds: city-level data on one side, decisions about vans, chargers and people on the other. I would bring solid Python and SQL, a habit of building tools people keep using, and native Italian for working with city partners across Milan.

I am available from February 2027 for six months, and as an Italian citizen I need no sponsorship to work in Italy. I would welcome the chance to discuss how I could support the e-cargo rollout.

Kind regards,
Alex Rinaldi`;

  const tailoredCV = (() => {
    const cv = clone(masterCV);
    cv.tagline = 'MSc Management student focused on **operations analytics and fleet-style planning problems**. Italian citizen, available from February 2027 for six months.';
    cv.sections[1].entries[0].bullets = [
      'Automated a monthly cost-variance report in Python, cutting preparation time from **2 days to 3 hours**',
      'Built a Power BI dashboard tracking **40+ supplier milestones**, adopted by the weekly PMO review',
      'Mapped the change-request process across 3 teams and proposed a simplified flow'
    ];
    cv.sections[3].lines[2].text = 'Urban transport policy, road cycling, cooking';
    return cv;
  })();

  const jobs = Q.has('empty') || Q.has('new') ? {} : {
    'j-northwind': {
      company: 'Northwind Analytics', role: 'Data Analyst Intern', location: 'New York, NY', link: 'https://www.example.com/jobs/northwind-data-intern',
      source: 'LinkedIn', deadline: '', dateFound: day(-24), score: 82, status: 'Applied', why: 'Strong SQL/Python match and NYC location; brand is mid-tier.',
      notes: 'Applied through their portal. Recruiter: Dana (no email yet).', coverLetter: 'Y', cvVersion: 'Alex_Rinaldi_CV_Northwind_Analytics.pdf',
      appliedDate: day(-13), followUp: day(-3), posting: 'Northwind Analytics is hiring a Data Analyst Intern for spring 2027…'
    },
    'j-castellan': {
      company: 'Castellan Partners', role: 'Strategy Intern', location: 'Madrid, Spain', link: 'https://www.example.com/careers/castellan-strategy',
      source: 'Company site', deadline: '', dateFound: day(-15), score: 76, status: 'Applied', why: 'Good strategy fit; Spanish B1 may be tested.',
      notes: '', coverLetter: 'Y', cvVersion: 'Alex_Rinaldi_CV_Castellan_Partners.pdf', appliedDate: day(-4), followUp: day(6),
      posting: 'Castellan Partners is a boutique strategy consultancy…'
    },
    'j-orbita': {
      company: 'Orbita Foods', role: 'Supply Chain Analytics Intern', location: 'Rome, Italy', link: 'https://www.example.com/jobs/orbita-scm',
      source: 'Referral', deadline: '', dateFound: day(-35), score: 88, status: 'Interview', why: 'Supply chain + food retail experience lines up closely.',
      notes: 'First round done. Case interview next, date TBC.', coverLetter: 'Y', cvVersion: 'Alex_Rinaldi_CV_Orbita_Foods.pdf',
      appliedDate: day(-26), followUp: day(2), posting: 'Orbita Foods is looking for a Supply Chain Analytics Intern…',
      prep: `LIKELY QUESTIONS
1. Walk me through how you would forecast demand for a new product with no sales history.
2. How did you decide which supplier milestones mattered most at Helix Systems?
3. Tell me about a time your analysis changed a decision.
4. Estimate the weekly fresh-produce waste for a 40-store chain.

STAR STORIES
Food waste at Rosso Bistro. Situation: four restaurants ordering separately. Task: cut waste without stock-outs. Action: shared inventory sheet and weekly review. Result: about 15% less waste.

WEAK SPOTS
No direct ERP experience: point to the Power BI and Python reporting work and say you learn tools quickly.

QUESTIONS TO ASK
What does a successful first three months look like for this intern?`
    },
    'j-velaris': {
      company: 'Velaris Bank', role: 'Business Analyst Intern', location: 'Milan, Italy', link: '', source: 'LinkedIn', deadline: '',
      dateFound: day(-50), score: 69, status: 'Rejected', why: '', notes: 'Rejected after online test.', coverLetter: 'N',
      cvVersion: 'Alex_Rinaldi_CV_Velaris_Bank.pdf', appliedDate: day(-41), followUp: '', posting: ''
    },
    'j-lumen': {
      company: 'Lumen Mobility', role: 'Strategy & Operations Intern', location: 'Milan, Italy', link: 'https://www.example.com/jobs/lumen-strategy-ops',
      source: 'LinkedIn', deadline: day(9), dateFound: day(-6), score: 87, status: 'Tailored',
      why: 'Operations analytics in mobility, Milan, paid, Feb start fits.', notes: 'Recruiter replied on LinkedIn, said to apply via portal.',
      facts: { pay: '€1,100/month', duration: '6 months', start: 'January or February 2027', language: 'English, Italian a plus' },
      breakdown: { skills: 35, role: 18, brand: 11, feasibility: 14, pay: 9 },
      posting: `Lumen Mobility – Strategy & Operations Intern (Milan, 6 months)
We are rolling out shared e-cargo bikes for small businesses across Milan. You will support the Strategy & Operations team on fleet placement, charging schedules and unit economics.
What you'll do: build dashboards on fleet utilisation; analyse ride and charging data in SQL/Python; support city-partner meetings; help model the profitability of new zones.
What we look for: Master's student in business, engineering or economics; strong Excel and SQL; Python a plus; experience with operational data; Italian a plus; available from January 2027.`,
      card: {
        snapshot: { what: 'Milan-based micromobility operator running shared e-scooters and, from 2026, e-cargo bikes for small businesses.', size: 'About 250 employees across Italy and Spain.', news: ['Raised a Series B in 2025 to fund the e-cargo rollout', 'Won the Milan municipal micromobility tender renewal'], note: 'From Claude\'s general knowledge, not a live search: check recent news before an interview.' },
        summary: ['Analyse fleet utilisation and charging data to place vehicles better', 'Build and maintain operational dashboards for the S&O team', 'Model unit economics for new city zones and support partner meetings'],
        requirements: [
          { req: "Master's student in business, engineering or economics", level: 'meet', evidence: 'MSc in Management, Business Analytics track, graduating Jul 2027.' },
          { req: 'Strong Excel and SQL', level: 'meet', evidence: 'Skills: Excel (advanced), SQL.' },
          { req: 'Python', level: 'meet', evidence: 'Helix Systems: automated cost-variance report in Python.' },
          { req: 'Experience with operational data', level: 'partial', evidence: 'Rosso Bistro inventory and till data; no fleet or mobility data.' },
          { req: 'Available from January 2027', level: 'missing', evidence: 'Available from February 2027 only.' }
        ],
        keywords: ['fleet utilisation', 'SQL', 'Python', 'dashboards', 'unit economics', 'operations', 'micromobility', 'charging', 'Excel', 'stakeholder management'],
        redFlags: ['Start date listed as January 2027; you are available from February 2027'],
        deadline: day(9), fit: 84, recommendation: 'apply with caveats', reason: 'Excellent skills and location fit; confirm a February start is acceptable.'
      },
      cvT: tailoredCV,
      cvChangelog: ['Rewrote tagline around operations analytics and planning', 'Put the Python automation bullet first at Helix Systems (matches "analyse data in SQL/Python")', 'Moved urban transport policy to the front of interests'],
      cvGaps: [{ requirement: 'Fleet or mobility data experience', framing: 'Not covered. Frame Rosso Bistro inventory and shift data as small-scale operational planning.' }],
      cvCheck: { ok: true, issues: [] },
      cvVersion: 'Alex_Rinaldi_CV_Lumen_Mobility.pdf',
      letter, coverLetter: 'Y',
      formFields: `Are you legally authorised to work in Italy?
Earliest start date
Expected monthly stipend (EUR)
Why do you want to join Lumen Mobility? (max 600 characters)
LinkedIn profile URL
I consent to Lumen processing my personal data for recruitment purposes`,
      qa: [
        { field: 'Are you legally authorised to work in Italy?', answer: 'Yes, Italian citizen. No sponsorship needed.', source: 'answer sheet', note: '' },
        { field: 'Earliest start date', answer: '2 February 2027', source: 'answer sheet', note: 'Posting asks for January; this is your real date.' },
        { field: 'Expected monthly stipend (EUR)', answer: '', source: 'ASK', note: 'Not in your answer sheet. The posting lists €1,100/month.' },
        { field: 'Why do you want to join Lumen Mobility? (max 600 characters)', answer: 'Lumen\'s e-cargo rollout turns fleet placement and charging into daily operational decisions. At Helix Systems I built reporting the PMO used every week, and at Rosso Bistro I used inventory and till data to cut waste by about 15%. I want to bring that habit of building tools people keep using to a team where the data changes what happens on the street.', source: 'drafted', note: '412 characters' },
        { field: 'LinkedIn profile URL', answer: 'linkedin.com/in/alexrinaldi-example', source: 'CV', note: '' },
        { field: 'I consent to Lumen processing my personal data for recruitment purposes', answer: 'I consent', source: 'answer sheet', note: '' }
      ],
      appliedDate: '', followUp: ''
    },
    'j-hartwell': {
      company: 'Hartwell & Co.', role: 'Product Analytics Intern', location: 'Paris, France', link: 'https://www.example.com/jobs/hartwell-product',
      source: 'LinkedIn', deadline: day(16), dateFound: day(-3), score: 74, status: 'Shortlisted', why: 'Product analytics fit; French "appreciated" not required.',
      notes: '', coverLetter: 'N', cvVersion: '', appliedDate: '', followUp: '',
      posting: 'Hartwell & Co. is a consumer marketplace. As Product Analytics Intern you will define metrics for new features, run A/B test analyses in SQL and Python, and present findings to product managers. Master\'s students only. English required; French appreciated.'
    },
    'j-sablewood': {
      company: 'Sablewood Capital', role: 'Business Operations Intern', location: 'New York, NY', link: 'https://www.example.com/jobs/sablewood-bizops',
      source: 'LinkedIn', deadline: day(21), dateFound: day(-1), score: 81, status: 'Found', why: 'BizOps analytics in NYC, paid, Feb start fits; brand strong.',
      notes: '', coverLetter: 'N', cvVersion: '', appliedDate: '', followUp: '',
      facts: { pay: '$32/hour', duration: '6 months', start: 'February 2027', language: 'English' },
      breakdown: { skills: 32, role: 17, brand: 13, feasibility: 13, pay: 6 },
      posting: 'Sablewood Capital\'s Business Operations team is looking for a 6-month intern starting February 2027 to build reporting in SQL and Excel, support quarterly planning and improve internal processes.'
    },
    'j-brightmere': {
      company: 'Brightmere Retail', role: 'Commercial Strategy Intern', location: 'Lyon, France', link: 'https://www.example.com/jobs/brightmere',
      source: 'Company site', deadline: day(5), dateFound: day(-2), score: 52, status: 'Found', why: 'Good role, but fluent French is required and pay is low.',
      notes: '', coverLetter: 'N', cvVersion: '', appliedDate: '', followUp: '',
      facts: { pay: '€650/month', duration: '6 months', start: 'March 2027', language: 'French (fluent) required' },
      breakdown: { skills: 28, role: 14, brand: 6, feasibility: 2, pay: 2 },
      posting: 'Brightmere Retail recherche un(e) stagiaire Stratégie Commerciale… French fluency required.'
    },
    'j-greystone': {
      company: 'Greystone Logistics', role: 'Operations Intern', location: 'Rotterdam, Netherlands', link: '', source: 'LinkedIn', deadline: '',
      dateFound: day(-9), score: 48, status: 'Skipped', why: 'Undergraduate-only programme.', notes: '', coverLetter: 'N', cvVersion: '', appliedDate: '', followUp: '', posting: ''
    }
  };

  /* ---------- db ---------- */
  let isNew = Q.has('new');
  const jobListeners = [], profileListeners = [];
  const snapDoc = (id, data) => ({ id, exists: !!data, data: () => clone(data) });
  function emitJobs(changes) {
    const snap = { metadata: { fromCache: false }, docChanges: () => changes };
    for (const cb of jobListeners) cb(snap);
  }
  function emitProfile() {
    const snap = { ...snapDoc('main', isNew ? null : profile), metadata: { fromCache: false } };
    for (const cb of profileListeners) cb(snap);
  }
  const db = {
    collection(name) {
      return { onSnapshot(cb) {
        if (name !== 'jobs') return () => {};
        jobListeners.push(cb);
        setTimeout(() => cb({ metadata: { fromCache: false }, docChanges: () => Object.entries(jobs).map(([id, d]) => ({ type: 'added', doc: snapDoc(id, d) })) }), 250);
        return () => {};
      } };
    },
    doc(path) {
      return {
        set(data) {
          const [col, id] = path.split('/');
          if (col === 'jobs') {
            const type = jobs[id] ? 'modified' : 'added';
            jobs[id] = clone(data);
            setTimeout(() => emitJobs([{ type, doc: snapDoc(id, jobs[id]) }]), 0);
          } else if (path === 'profile/main') {
            isNew = false;
            Object.keys(profile).forEach(k => delete profile[k]); Object.assign(profile, clone(data));
          }
          console.info('[mock db] set', path);
          return Promise.resolve();
        },
        delete() {
          const [col, id] = path.split('/');
          if (col === 'jobs' && jobs[id]) { delete jobs[id]; setTimeout(() => emitJobs([{ type: 'removed', doc: snapDoc(id, null) }]), 0); }
          console.info('[mock db] delete', path);
          return Promise.resolve();
        },
        onSnapshot(cb) {
          if (path === 'profile/main') { profileListeners.push(cb); setTimeout(emitProfile, 300); }
          return () => {};
        }
      };
    }
  };

  /* ---------- sample (canned Claude) ---------- */
  const SPEED = Q.has('slow') ? 6000 : 2000;
  async function stream(full, opts) {
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      await wait(SPEED / steps, opts?.signal);
      opts?.onText?.({ text: full.slice(0, Math.round(full.length * i / steps)) });
    }
  }
  function canned(prompt) {
    const id = Object.keys(jobs).find(k => prompt.includes('| ' + jobs[k].role + ' |')) || 'j-lumen';
    const j = jobs[id] || {};
    if (/score it for the applicant/.test(prompt)) return { company: j.company || 'Example Co', role: j.role || 'Analyst Intern', location: j.location || 'Milan, Italy', deadline: '', facts: { pay: '€900/month', duration: '6 months', start: 'February 2027', language: 'English' }, breakdown: { skills: 30, role: 15, brand: 9, feasibility: 13, pay: 6 }, score: 73, why: 'Solid analytics match; brand and pay are average.' };
    if (/one-page job card/.test(prompt)) return clone(jobs['j-lumen'].card);
    if (/tailor the applicant's CV/.test(prompt)) return { cv: clone(tailoredCV), changelog: ['Rewrote tagline for this role', 'Reordered Helix Systems bullets'], gaps: [{ requirement: 'Domain experience', framing: 'Not covered.' }] };
    if (/strict fact checker/.test(prompt)) return { ok: true, issues: [] };
    if (/write the applicant's cover letter/.test(prompt)) return letter;
    if (/answer each field/.test(prompt)) return clone(jobs['j-lumen'].qa);
    if (/interview prep/.test(prompt)) return jobs['j-orbita'].prep;
    if (/update the applicant's master CV with this new item/.test(prompt)) {
      const cv = clone(profile.cv), sk = cv.sections.find(s => s.lines);
      sk.lines[0].text = sk.lines[0].text.replace(/Excel \([^)]*\)/, 'Excel (advanced)');
      cv.sections.splice(cv.sections.indexOf(sk), 0, { title: 'Courses and certifications', entries: [
        { title: 'Excel Skills for Business: Advanced', where: 'Coursera', dates: 'Nov 2026', bullets: ['Power Query, dynamic arrays and financial modelling; final grade 96%'] }
      ] });
      return { cv, sheet: [{ before: '- Excel proficiency: beginner', after: '- Excel proficiency: advanced (Excel Skills for Business: Advanced, Coursera, Nov 2026)' }], summary: 'Excel raised to advanced; Coursera course added', notes: [] };
    }
    return { ok: true };
  }
  const sample = async (prompt, opts) => { const t = String(canned(prompt)); await stream(t, opts); return { text: t }; };
  sample.json = async (prompt, opts) => { const r = canned(prompt); await stream(JSON.stringify(r), opts); return r; };

  /* ---------- downloads (a real browser download, fine outside the artifact frame) ---------- */
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data], { type: 'text/plain' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  };

  /* ---------- desktop ---------- */
  // The auto-fill tool counts as built (fill.command), so "Auto-fill form" runs its whole flow;
  // launching it only logs: the preview never starts anything.
  const files = new Set(['~/Documents/Job applications', '~/Code/jobs/filler/fill.command']);
  let notif = 'default';
  const desktop = Q.has('desktop') ? {
    fs: {
      exists: async p => files.has(p),
      mkdir: async p => { files.add(p); },
      readdir: async base => [...files].filter(p => p.startsWith(base + '/') && !p.slice(base.length + 1).includes('/')).map(p => ({ name: p.slice(base.length + 1), isDirectory: true })),
      writeFile: async p => { files.add(p); console.info('[mock desktop] wrote', p); },
      readFile: async p => { throw Object.assign(new Error('ENOENT: no such file, ' + p), { code: 'ENOENT' }); }
    },
    os: { homedir: async () => '/Users/preview', platform: async () => 'darwin' },
    childProcess: { exec: async cmd => { console.info('[mock desktop] would run', cmd); return { code: 0, stdout: '', stderr: '' }; } },
    app: { dock: { setBadge: async b => console.info('[mock desktop] badge', JSON.stringify(b)), setIcon: async () => {} } },
    permissions: {
      state: async k => k === 'full-access' ? 'granted' : notif,   // the installed app has file access
      request: async () => { notif = 'granted'; return { notifications: notif }; },
      manage: async () => {}
    },
    notification: { show: async ({ body }) => console.info('[mock desktop] notification:', body) },
    shell: { showItemInFolder: async p => console.info('[mock desktop] reveal', p) }
  } : {
    install: { state: async () => 'available', request: async () => 'installed' }
  };

  window.claude = {
    use: async cap => {
      if (cap === 'db') return db;
      if (cap === 'sample') return Q.has('noclaude') ? null : sample;
      if (cap === 'downloads') return downloads;
      if (cap === 'desktop') return desktop;
      return null;
    }
  };
  profile.photo = photo();
  console.info('[preview] Mock claude.use active. All data is invented sample content.');
})();
