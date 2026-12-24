# Auto-fill: build brief

Build a local tool that fills internship application forms on company careers sites (Workday, Greenhouse, Lever, SmartRecruiters, generic forms) from the user's answers, uploads their CV / cover letter / transcript into the right fields, and **stops before submitting**. The user reviews every page and clicks Submit themselves.

It lives in `~/Code/jobs/filler` and is launched by the **Auto-fill form** button in the JOBS app (`../index.html`, function `autoFill`). Read `../CLAUDE.md` first; nothing in `index.html` needs to change for this work.

## How it is launched (contract with the JOBS app: don't change)
1. The app saves the PDFs, then writes `application.json` into the company folder, e.g.
   `~/Documents/Job applications/ACME_CORP/application.json`.
2. It writes that file's absolute path, alone, into `~/Code/jobs/filler/.last-job`.
3. It runs `open ~/Code/jobs/filler/fill.command` (macOS opens Terminal and runs it).

So you must provide **`fill.command`** (executable: `chmod +x`): a bash script that `cd`s to its own folder and runs `node src/fill.js "$(cat .last-job)"`. It must also work run by hand with a path argument.

### application.json (version 1)
```json
{
  "version": 1,
  "exportedAt": "ISO date",
  "job": { "id": "li-123", "company": "Acme", "role": "Data Intern", "location": "Paris", "link": "https://… (posting, often LinkedIn)", "applyUrl": "https://… (company application page) or empty", "region": "EU" },
  "files": { "cv": "/abs/…/Alex_Moreau_CV_Acme.pdf", "coverLetter": "/abs/…pdf or null", "transcript": "/abs/…pdf or null" },
  "jobAnswers": [ { "question": "Why Acme?", "answer": "…", "source": "answer sheet|CV|drafted|you" } ],
  "bank": [ { "section": "Work authorization", "question": "Needs visa or sponsorship, now or in the future", "answer": "No" } ],
  "answerSheetMarkdown": "the full answer sheet",
  "outputs": { "unanswered": "/abs/…/unanswered.json", "report": "/abs/…/fill-report.json" }
}
```

`files.cv` is required: with no tailored CV (null, or the file isn't there) `fill.command` stops before opening the browser with "No tailored CV for <Company> yet. Make the CV (and letter) in JOBS first." JOBS disables its Auto-fill button with the same hint until the CV PDF is saved. Never fall back to the master CV.

- `jobAnswers` were prepared for this specific job and beat the bank when both match.
- `bank` is the answer sheet's tables split into rows. Many answers carry rules in words ("Italy for EU roles, United States for US roles", "only if asked", "Leave blank"). Apply `job.region` and those rules; when a rule can't be applied mechanically, leave the field and report it.

## Flow
1. Read the pack. **Start URL: `job.applyUrl` when it's set** (the company's own application page, so LinkedIn is skipped entirely); otherwise `job.link`. If the start URL is on linkedin.com, open it and **do nothing on LinkedIn pages**: wait for the user to click Apply and follow them to the company's site (watch for new pages/tabs via `context.on('page')`). If it's LinkedIn Easy Apply (stays on linkedin.com), print "Easy Apply is on LinkedIn: use Hand off to Claude" and stop. Never automate linkedin.com: it breaks LinkedIn's terms and risks the user's account.
2. Browser: Playwright, **headed**, a persistent profile at `filler/.profile` (git-ignored) so logins and cookies persist between runs. Don't use the user's everyday Chrome profile.
3. On each new page or step: wait for it to settle, detect the ATS, collect the fields, match, fill, upload, then highlight and report. Re-run automatically when the page or step changes (Workday and SPAs change steps without a navigation: watch for URL changes and DOM mutations, debounced).
4. Login, account creation, email or one-time codes, CAPTCHAs: detect them (password fields, `iframe[src*=captcha]`, hCaptcha, reCAPTCHA, Turnstile) and **pause**: print "Log in / solve this yourself, then press Enter here". Never type passwords, never touch CAPTCHAs, never try to get around bot detection.
5. The user moves between pages themselves (Next / Continue) unless auto-next is on (see "Navigation clicks"). The tool fills each page as it appears.
6. Hard stop: **never click** Submit, Send, Finish, "Review and submit", or anything that would send the application (the only "Apply" clicks allowed are the navigation clicks below), and never tick a Terms & Conditions box tied to account creation (the answer sheet says the user does that).
7. When the user closes the browser or presses Ctrl+C: write `fill-report.json` and `unanswered.json`, print a summary.

## Navigation clicks (company sites only)
The tool may click to *reach* the form, never to send it.

**Apply → form.** Allowed only when ALL of these hold, otherwise ask the user to click:
- the page is not on linkedin.com (LinkedIn stays manual: one click by the user);
- the tool hasn't filled or uploaded anything on this site in this run yet (once it has, Apply-clicking is off for the rest of the run);
- the page looks like a job posting, not a form: no visible application inputs (text/email/tel/file/select) beyond a site search box;
- the element is an `<a href>` or a button **outside any `<form>`** that contains inputs;
- its accessible name matches a start-applying label: /^(apply( now| for this (job|position|role))?|start (your )?application|postuler( maintenant)?|candidati( ora)?|candidatura|inscribirse|solicitar|bewerben|jetzt bewerben)$/i (trimmed, case-insensitive); never "Submit application", "Send application", "Apply with LinkedIn / Indeed / Google / SEEK", "Quick apply", "Easy Apply".
- If several candidates match, prefer the most prominent one in the main content (not header/footer/cookie layers); if still ambiguous, don't click and say so.
- Log every navigation click in the terminal (`→ clicked "Apply now" on jobs.example.com`) and in the report.
- After the click: follow new tabs/pages as usual; account creation and login still pause for the user.

**Next / Continue between steps (auto-next): OFF by default.** Turned on by `filler/config.json` `{ "autoNext": true }` or `--auto-next`. When on, click Next / Continue / Save and continue / Suivant / Avanti / Weiter only if, on the current step: every required field is filled, nothing is amber or red, every needed upload is confirmed, and the button doesn't match the never-click list. Stop (and say why) on anything else, and **always stop on a review / summary / "Review and submit" page**. Never auto-next past a page with consents, attestations or self-identification questions: the user reviews those.

**Remember the company link.** When the user (or the tool) gets from a LinkedIn page to a company application page, record that URL so the next run starts there. The JOBS app reads it back automatically, so the format is part of the contract:
- `fill-report.json` must have, at its **top level**, `"jobId"` (= `job.id` from the pack) and `"discoveredApplyUrl"` (the first company-site page that has application fields, or the page reached right after leaving LinkedIn; never a linkedin.com URL).
- Write/update `fill-report.json` **as soon as** the URL is discovered, not only when the run ends, so the app can pick it up while the run is still going.
- Also print it: "Company application page: … (JOBS will save it as the Application link)".

## Collecting fields
For every visible input, select, textarea, radio group, checkbox and custom dropdown, record: the label text (`<label for>`, wrapping label, `aria-label`, `aria-labelledby`, `fieldset > legend` for groups, nearest preceding question text), `name`, `id`, `autocomplete`, `placeholder`, `required`, and the options for choices (including custom listbox options once opened). Skip fields that already have a value unless it came from the site's CV parser and contradicts the bank (e.g. surname parsed as "Marie Moreau": the bank says First "Alex", Last "Moreau").

## Matching (in this order)
1. **ATS adapters** (deterministic, by stable attributes):
   - Workday: `data-automation-id` (e.g. `legalNameSection_firstName`, `email`, `phone-number`, `countryDropdown`, `file-upload-input-ref`, `previousWorker`…).
   - Greenhouse: `#first_name`, `#last_name`, `#email`, `#phone`, `#resume`, `#cover_letter`, `job_application[answers_attributes]…` for custom questions (label from the question block).
   - Lever: `name="name"`, `email`, `phone`, `org`, `urls[LinkedIn]`, `resume`, `cards[…]` custom questions.
   - SmartRecruiters and others: add adapters as they come up; keep each adapter in its own file.
   - Standard `autocomplete` tokens (`given-name`, `family-name`, `email`, `tel`, `street-address`, `postal-code`, `country`…) count as adapter matches on any site.
2. **Question bank**: normalise label and question (lowercase, strip punctuation, collapse whitespace, expand common variants: "visa"/"sponsorship"/"work permit", "authorized"/"authorised"/"legally allowed", "start date"/"earliest start"/"availability"). Score with token-set fuzzy matching (`fuzzball` or similar). Optionally add a small local embedding model later; start without one.
3. **Thresholds**: score ≥ 0.85, fill. 0.70–0.85, fill but mark amber ("check this"). Below 0.70, don't fill: add to `unanswered.json`.
4. **Choices**: map the answer to the closest option (e.g. answer "No" → option "No, I will not now or in the future require sponsorship"). Yes/No questions: understand negation in the question ("Do you NOT require…"). If no option scores ≥ 0.8, leave it and report it.
5. Sensitive and voluntary questions: US self-identification only when `region` is US (answers in the bank); on EU forms leave them blank. Optional diversity questions: blank. Marketing / newsletter / profiling opt-ins: untick or "No". Cookie banners: "Reject all" / decline optional.
6. Free-text motivation questions ("Why us?", "Tell us about…"): only from `jobAnswers`; otherwise leave them and add them to `unanswered.json`. Never generate text.

## File uploads ("when asked")
Decide which file a field wants from its label, `name`, `id`, `accept` and surrounding text:
- Resume / CV / Lebenslauf / curriculum → `files.cv`
- Cover letter / motivation letter / lettre de motivation → `files.coverLetter`
- Transcript / grades / academic record → `files.transcript`
- "Additional documents" / "Other relevant file" / "Attachments" with no dedicated cover-letter field elsewhere on the page → `files.coverLetter` (answer sheet rule)
- If the needed file is `null`, skip and report it.

How to attach:
- `<input type="file">` (even when hidden): `locator.setInputFiles(path)`.
- A tile with a + button that opens a source menu (SAP SuccessFactors "Upload a CV" / "Attach a Cover Letter"): choose "upload from device" (never LinkedIn or a cloud drive), set the file, check the name shows. If the site then offers to parse the résumé into the form, decline: parsing overwrites filled fields.
- Confirmation boxes ("Retype email", "Confirm email address") copy the field above them. Password boxes are never touched. A sign-up page that is also the application (SuccessFactors: CV tiles, email, password and the questions on one page) is filled first, uploads included, and then pauses with "Create your account / sign in yourself, then press Enter here"; the tool carries on with the pages after it.
- An icon-only upload button (SuccessFactors' +) is named by its aria-labelledby text. A tile whose button shows a file name is already attached.
- A hidden file input whose visible `<label for>` is the button (Amazon's "Replace" on the resume already on the account) is used. A file the site already shows with the same name as the tailored one is left; a different one (an older CV) is replaced, and the log says so.
- Every typed value is read back. A site reformat (case, spaces, dashes) is "check"; any other difference is cleared and retyped once, then red. One field is filled at most once per pass.
- Live snapshot: a page that talks about uploads ("Upload a CV", "Attach", "Resume") where no upload field was found is saved to `test/fixtures/live/<site>-<date>.html` (main page and HTML iframes; scripts and typed values removed; emails, phone numbers, every answer-sheet and job answer and the PDF file names masked), to become a test fixture by hand. `test/fixtures/live/` is git-ignored: raw snapshots are never committed. On by default from `fill.command`; `--no-live-snapshot` turns it off.
- A button that opens the system file picker ("Upload", "Attach", "Select files"): `const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button.click()]); await chooser.setFiles(path)`.
- Drop zones: they almost always wrap a hidden file input, so find and use that.
- Ignore "Use Dropbox / Google Drive / OneDrive / LinkedIn profile" buttons.
- Some sites ask for the CV twice (once to parse it, then in the form, e.g. BNP B.Welcome): upload it both times.
- After uploading, wait for the site's confirmation (file name shown, a spinner finishing) and verify it before moving on. Report the file name next to the field.

## Feedback to the user
- Highlight fields in the page: green outline = filled, amber = filled but check, red = needs the user. A small fixed panel in the page (injected, removable) lists what was filled and what's missing on this page.
- Terminal: one line per field: `✓ Email → alex@example.test`, `? Sponsorship → "No" (0.78, check)`, `✗ "Why Acme?" → not in bank`.
- `fill-report.json`: top-level `jobId` and `discoveredApplyUrl` (see "Remember the company link"), plus every field seen per page with label, value used, source (adapter/bank/jobAnswer/file), score and status.
- `unanswered.json`: a JSON array, one item per question the tool did not fill: `{ "question", "page", "options"?: [...], "required"?, "optional"?, "reason", "kind", "answeredByUser"?, "jobSpecific"? }`. The JOBS app reads it automatically (contract, see "Learning from the user").

## Learning from the user (the answer sheet trains itself)
The JOBS app imports `unanswered.json` and the report's `corrections` every time it comes to the front. It adds new questions to a "Waiting for your answer" section of the answer sheet, and puts every answer the user gave or corrected on a form where `toSheet` says, so the next run fills them. The tool's side:
- **`kind`** on every item: `"new"` (no bank row matched the question), `"choice"` (a bank row matched but no option fitted), `"rule"` (a bank row matched but its rule couldn't be applied mechanically), `"jobOnly"` (motivation / free-text about this company). The app only adds `"new"` questions to the waiting list, so classify carefully.
- **`answeredByUser`**: when a field the tool left empty (red or grey) ends up with a value **the user entered themselves**, record that value. Capture it when the step or page changes (before the DOM goes), on each report write, and at the end of the run (Ctrl+C or the browser closing: capture on every input/change event via an exposed function so nothing is lost when the window closes). For selects/radios record the option's visible label. Never record passwords, verification codes or file names.
- The user's **corrections** stick too: if they change a field the tool filled, it goes in the report under `corrections: [{ question, toolValue, userValue, page, source?, row?, toSheet | learn: false }]` (the old value stays there for review) and is learned like their other answers.
- **Only what the user touched counts.** A field becomes an answer or a correction only after the user typed or picked in it: trusted events while the tool isn't acting (guard.js `asActing`), typing (`input`) for text boxes, `change` for selects, boxes and radios, a click in a custom dropdown's list. A blur `change` and events a site dispatches don't count. A field they never touched is never a correction, whatever the site later did to it (reformatting at once or on blur, capitals). A touched value equal to the tool's apart from case, spacing or phone-number format is not a correction either.
- **Phone numbers** go to the sheet in full with their code: a corrected national number next to a dialling-code select becomes "+code number" (the select's code, as it is on the page).
- **`toSheet`** on every answered item and correction says where the answer goes. The JOBS app applies it the next time it comes to the front, once per answer:
  - `{ update: { section, question }, answer }`: that bank row's answer changes. Used when the form asks the sheet's question word for word, or when the tool used that row as it stands (the value it typed equals the row's answer) with a confident match (green, not amber). Region rules keep the other region: "France for EU roles, United States for US roles" corrected to Italy on an EU form becomes "Italy for EU roles, United States for US roles". Notes in brackets are dropped: they described the old value.
  - `{ add: question, answer }`: a new row in "Added from applications" for this exact question (an amber match, a different question, an option label). The matched row is left alone. Against a region rule the answer is stored as "… for EU roles" / "… for US roles".
  - `{ job: true, question, answer }`: this job's answers only (job-specific questions, the job's prepared answers, anything over 300 characters).
  - Ticks are learned as Yes / No.
- **Never learned** (`learn: false`, no `toSheet`): Terms boxes, consents, self-identification, marketing opt-ins, the tool's own defaults, and rows whose rule means the user decides each time ("Depends on exam dates; ask me"). A missing region ("no answer for US roles") is not such a rule.
- **Same run:** the run's own copy of the bank changes at once, so later pages already use the new answer. Undoing a change on the page undoes it there too.
- **`jobSpecific: true`** for questions about this company or role ("Why Louis Vuitton?", "What interests you about this role?") and for long free-text answers: the app keeps those with the job only.
- Write `unanswered.json` with these fields during the run (with each report write) as well as at the end.
- Tests (`test/learn.test.js`): a fixture where the tool leaves three fields; the test fills two of them as "the user" (one select, one text), then closes the page: `unanswered.json` must have `answeredByUser` and `toSheet` for those two, `kind: "new"` where no bank row matched, and nothing for the field the user left empty except the question. A second page in the same run (`learn-next.html`) must be filled from what the user answered and corrected on the first, while their answers to "Notice period" ("ask me") and a Terms box are not learned.

## Safety rules (non-negotiable)
- Never submit. Never click buttons matching /submit|apply|send|finish|complete/i, except the "Apply → form" navigation clicks allowed above (company sites, before anything is filled). On LinkedIn the user clicks everything themselves.
- Never type passwords, codes or anything into CAPTCHA widgets; never create accounts.
- Never act on linkedin.com.
- Don't write anywhere except the `outputs` paths and `filler/` itself.
- Log no answers to anywhere but the local report files (they contain personal data). `answeredByUser` values live only in `unanswered.json` next to the pack.

## Tech
- Node 20+, Playwright (`npm i playwright fuzzball`, `npx playwright install chromium`). Plain JS (ES modules) or TypeScript, your choice, but keep `fill.command` → one entry point.
- Structure: `src/fill.js` (flow), `src/collect.js`, `src/match.js`, `src/upload.js`, `src/adapters/{workday,greenhouse,lever,generic}.js`, `src/report.js`, `test/`.
- `.gitignore`: `.profile/`, `node_modules/`, `.last-job`, any report files.

## Testing
- `test/fixtures/`: local HTML pages imitating each ATS form (field ids and attributes as above), a custom dropdown, a hidden file input, a file-picker button and a drop zone, a multi-step form, a fake CAPTCHA iframe and a Submit button. Run the tool against them with a sample `application.json` (invented data, never the user's) and assert: every bank field filled, the right file in each upload, nothing clicked that submits, the CAPTCHA paused.
- `test/match.test.js`: question variants per bank row ("Do you require visa sponsorship?", "Will you now or in the future need sponsorship for employment visa status?", "Are you legally authorised to work in the EU?"…) with expected answers, and decoys that must NOT match.
- Only after the fixtures pass: a real dry run on one live posting with the user watching, stopping before Submit.

## Milestones
1. `fill.command` + reading the pack + browser with persistent profile + LinkedIn hand-over + login/CAPTCHA pause + never-submit guard.
2. Generic collector + bank matching + choices + highlights + reports.
3. File uploads (all three methods) + verification.
4. Adapters: Greenhouse, Lever, Workday (Workday is the hardest: custom dropdowns, multi-step).
5. Navigation clicks: Apply → form (on by default, rules above) and auto-next (off by default), with fixtures for: a posting page with "Apply now", a page with both "Apply now" and "Apply with LinkedIn", a form whose last button is "Apply", a multi-step form ending on a review page.
6. Live dry run, then fix what it found.

Commit after each milestone.
