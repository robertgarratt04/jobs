# JOBS: application manager

An internship and job application manager. One self-contained page, `index.html`, published as a Claude artifact (also installable as a desktop app from the Claude desktop app). See `README.md` for setup.

Keep visual changes inside the design system: `DESIGN.md` is its summary, `.impeccable/design-full.md` the full version with every component (product context in `PRODUCT.md`). Never commit real personal data: examples, tests and the preview use invented people only.

## Hard constraints (breaking these breaks the app)
- Keep it ONE file: inline CSS and JS. Only these external hosts load: fonts.googleapis.com / fonts.gstatic.com (fonts), cdnjs.cloudflare.com, cdn.jsdelivr.net, unpkg.com (scripts). No other network requests, no remote images (use inline SVG or data: URIs).
- When publishing, declare `db` with the rule `{"path": "", "read": "admin", "write": "admin"}`: the database holds a CV and form answers. Don't name a route `#settings`: claude.ai reserves it (the Settings page is `#setup`).
- Keep `<script type="application/json" id="claude-artifacts-manifest">` and every `claude.use("db" | "sample" | "downloads" | "desktop")` call as they are. These are platform capabilities and only exist when the page runs inside Claude.
- Don't rename or remove: `data-act`, `data-job`, `data-f`, `data-qa`, `data-draft`, `data-key`, `data-path` attributes; element ids used in JS (`main`, `nav`, `conn`, `install`, `toast`, `q`, `tbl`, and the generated ids like `po-<id>`, `bz-<key>`, `fb-<key>`); the `#submitted`, `#apply`, `#apply-<id>`, `#research`, `#skills`, `#answers`, `#setup` hash routes; the `gear` id.
- Don't change the data model (`jobs/<id>`, `profile/main` fields) or the prompts sent to Claude.
- Values from data are always escaped with `esc()` or set with textContent. Keep it that way in any new markup.
- `alert`, `confirm`, `prompt`, `window.print` and `<a download>` don't work in the artifact frame. Build dialogs in the page.
- The page sets no theme switch: the viewer sets `data-theme="light" | "dark"` (or nothing) on `<html>`. All three must read well; keep the `light-dark()` colour variables.
- Must work from a 360px phone width up to a wide desktop window.
- The `.cvp` block is the CV preview and mirrors the real CV layout (black on white, Helvetica/Georgia). Leave its look alone.

## Testing locally
Opened directly in a browser, the page shows "Open this page in Claude to load your applications": the capabilities don't exist outside Claude. To check the design with real-looking content, open `preview.html`: a copy of index.html with an inline mock of `window.claude.use` (fake db/sample/downloads/desktop, invented sample data). The mock lives in `preview-mock.js`; run `./make-preview.sh` after every change to index.html to rebuild `preview.html`. Never put the mock in index.html. URL switches: `?desktop` (installed desktop app), `?noclaude`, `?empty`, `?slow` (slower Claude calls); combine with a hash route, e.g. `preview.html?desktop#answers`.

## Structure of index.html
- `<style>`: all CSS. Colour tokens are `light-dark()` custom properties on `:root`, then the shell and controls, then one block per page: Apply (offer rail, the pass, steps), `Submitted: the gate board`, `Research: the inbox board`, `Skills: the register`, `Answers: your standing documents`, `Settings: the switchboard` (also the top-bar gear). `.cvp` = CV preview.
- Rendering: `vSubmitted` (+ `fullTable`, `prepBlock`), `vApply` (+ `stepsOf` for each step's state, `jobPipeline`, `passBlock` for the pass and its progress stub, `stepWrap` for the collapsible step rows, `stepPosting`, `stepCard`, `stepCV`, `stepLetter`, `stepForm`), `vSkills` (+ `registerBoard`, `evidenceBoard`, `logBoard`, `skForm`, `skPropBox`, `skDoneBox`), `vAnswers` (+ `docHead`, `desktopBox`), `vResearch` (+ `offerDetail`), `vSettings` (+ `viewBoard`, `dataBoard`, `setMarks` for live readouts, `setSave`). They return HTML strings; `render()` swaps them into `#main`.
- Shared helpers: `IC` (inline SVG icons), `seqOf` (pass sequence number by date found), `daysTo`, `markFresh` (marks a step "New" after a Claude run). Step open/closed choices live in `ui.steps`, just-changed steps in `ui.fresh`.
- Claude calls: `doScore`, `doCard`, `doCV`, `doCheck`, `doLetter`, `doQA`, `doPrep`, `doSkill` (Skills page: drafts an updated master CV plus answer-sheet line edits from one logged course, certificate or project).
- Skills page: the register is parsed from the master CV's skill lines (`skillInventory`, `parseItem`) and skill/level lines of the answer sheet (`sheetSkills`). A draft lives in `ui.skProp` until the user applies it (`skApply`, shown as a `cvDiff` before/after); applying writes `profile.cv`, the answer sheet, and a record in `profile.skillLog` (added for this page). Actions: `skgo`, `skdraft`, `skredo`, `skapply`, `skdrop`, `skclear`, `skok`.
- Settings page (`#setup`, the gear at the right of the top bar): `SETTINGS` maps each field to its `profile/main` key and its default (the constants under "your settings"); read values with `setting()`, `followDays()`, `bands()`, `filesBase()`. Fields added for it: `projectId`, `artifactSlug`, `transcriptFile`, `followUpDays`, `scoreHi`, `scoreMid` (it also edits `filesFolder`, `fillerFolder`, `autoSave`). Actions: `setsave`, `setundo`, `install`. The Desktop app box stays on Answers too.
- Settings, About you (`meBoard`): the answer sheet's essential rows (personal details, education, work authorization, availability) as fields. Not new profile fields: `ME` lists each question with the aliases it matches in any section, and `meSave` writes through `sheetPut` (updates the row where it is, or adds it to its section, made above "Added from applications" if missing). `meFromCV` offers values from the master CV for empty fields. Refuses to save while the answer sheet has unsaved edits on Answers. Actions: `mesave`, `meundo`, `mecv`.
- PDFs: `cvDoc`, `letterDoc` (pdfmake 0.2.18 from jsDelivr), `savePdf`.
- Desktop app: `setupDesktop`, `drawIcon`, `notifyDue`, `companyDir`.

## Other files
- `DESIGN.md`: the design system's summary (palette, type, spacing, rules, do's and don'ts). `.impeccable/design-full.md`: the full design system, including every component; edit component detail there. `.impeccable/design.json` is the machine-readable copy; keep all three in step with the CSS. `.impeccable/surfaces/` and `.impeccable/reference/` hold the page briefs and reference images.
- `PRODUCT.md`: who the app is for and what it must do.
- `preview-mock.js`, `make-preview.sh`, `preview.html`: the local preview (see Testing locally).

## Auto-fill tool (`filler/`)
- `filler/FILLER.md` is the build brief for the local form-filling tool. Build and change it there.
- The contract between the app and the tool is the `application.json` written by `exportPack()` in index.html, `filler/.last-job`, and `filler/fill.command`. Change both sides together, or neither.
- index.html actions added for it: `autofill`, `savefill`, `autosave` (plus `profile.fillerFolder`, `profile.autoSave`). Keep these like the other `data-act` values.
