---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Apply (index.html#apply)

Mode: Operate. The user works one shortlisted offer through five steps to Applied, in the desktop app window; phone use is checking and light edits.

Decisions:
- All steps start collapsed to a summary row with their one-click actions visible; content one click away.
- Submitted becomes the gate board in a later pass, after Apply is approved.
- The pass sequence number is derived from the offer's position in the tracker by date found (no new data field).
- Discovery answers were not given; job and usage facts come from PRODUCT.md.

## Direction contract

THESIS: Each offer is a boarding pass: its facts in labeled segments, its five steps on a perforated stub, and anything that needs the user lit amber until they deal with it. Refuses the job-tracker SaaS default of sidebar, soft cards, pastel pills and a stepper.

OWN-WORLD: Light grey panel ground with white pass stock (dark mode: slate panels, the gate board's own night), near-black ink, steel grey secondary, amber #ffb000 only for needs-you or just-changed, green for done, red only for errors and low scores. Plain grotesk (Public Sans) for headings and body; condensed monospace (Martian Mono) uppercase tracked for labels, codes, dates, scores, counts. 1px rules, dashed perforation with punched notches, 4-8px radii, drawn stroke icons.

STORY: The user opens Apply, reads from the pass which offer, its deadline, score and status, and from the stub which steps are done and what needs them; they work the open step, fill the ASK answer, copy the hand-off and mark the offer applied.

FIRST VIEWPORT: Standard top bar (wordmark, four tabs with mono counts, connection line). Left: offer rail, 260px, each offer with company, role, city, mono status and score. Right: the pass across the work area: head row (SEQ, source, Open posting), segments COMPANY / ROLE / CITY / DEADLINE (days left) / SCORE / STATUS select, perforated stub at right with CARD / CV / LETTER / FORM marks. Below: five step rows (number, name, mono state, one-line summary); done steps collapsed, the current one open. Primary action: the open step's primary button.

FORM: Boarding Pass and Gate Board (catalog challenger vernacular-ephemera-boarding-pass-and-gate-board); seed:0f58fd24063138d7.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

# Skills (index.html#skills)

Mode: Operate. The user checks what their master CV and answer sheet claim they can do, and logs a new course, certificate or project so the master CV (and with it every later tailored CV, letter and form answer) carries it. Nav tab between Research and Answers.

Decisions:
- Claude drafts the CV change; the user sees a before/after of every changed line and applies it. Nothing changes until they approve.
- A course or certificate raises the level on the skill line and gets its own entry in a "Courses and certifications" section (provider, month).
- When an answer-sheet line states the same skill or level, Claude proposes the edit alongside, approved together.

## Direction contract (Skills)

THESIS: A skills register read like the gate board: one stamped line per skill (name, level in mono, the course or project that backs it), grouped by the CV's own skill labels. Refuses a profile page of tag clouds, progress bars and star ratings.

OWN-WORLD: The JOBS system unchanged: panel ground, white boards with an ink rule under the head, 1px row rules, Martian Mono levels and dates, Public Sans names. Amber only on the "Needs you" proposal chip and the "New" mark on lines an update just changed.

STORY: The user opens Skills, sees every skill and its level at a glance, fills the log form (skill, level, course name, provider, month, facts), clicks Draft, reads the before/after, applies, and is told which tailored CVs predate the change.

FIRST VIEWPORT: Title and lead; left (wider) the register board; right the log form box, sticky on desktop. A pending proposal spans the full width above both with the diff table and Apply as the primary button.

FORM: Boarding Pass and Gate Board, inherited; seed: none (pinned) "create a 'skills' section before 'answers'" (the request) and "Keep visual changes inside that system" (CLAUDE.md, pinning the world).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

# Settings (index.html#settings)

Mode: Operate. The user sets, once and rarely after, how the tracker links to Claude chat, when follow-ups fall due, where the score bands sit, and where files go; then checks what works in this view and exports their data. Reached from a gear at the right end of the top bar, not a nav tab.

Decisions:
- Desktop app box stays on Answers as well (user's choice); Settings repeats its controls.
- New optional profile/main fields (user approved): projectId, artifactSlug, transcriptFile, followUpDays, scoreHi, scoreMid. The source constants stay as defaults.
- Saves per board, with an "Unsaved changes" chip; switches (auto-save, alerts) act at once, as on Answers.
- About you (added 2026-12-28, the user's request): the answer sheet's essential rows edited as fields, first on the page. Stored in the answer sheet itself, not new fields, so Claude, form answers and auto-fill read them unchanged. "Fill from master CV" copies what the CV already states into empty fields.

## Direction contract (Settings)

THESIS: A switchboard read like the gate board: each setting one ruled row, its name and what it changes on the left, its control and a stamped readout of the effect on the right. Refuses the settings-page default of a sidebar of categories and a wall of toggles.

OWN-WORLD: The JOBS system unchanged: boards with an ink rule under the head, 1px row rules, Martian Mono for values, states and ranges, Public Sans names. Amber only on the "Unsaved changes" chip. The score bands drawn as a stamped three-cell strip in the score colours.

STORY: The user clicks the gear, pastes their project address, sees "Opens claude.ai/project/…" stamped under it, saves; moves the strong band to 75 and watches the strip shift; checks This view says Storage and Claude live.

FIRST VIEWPORT: Title and lead; left (wider) Claude chat, Applications, Files boards; right This view and Your data.

FORM: Boarding Pass and Gate Board, inherited; seed: none (pinned) "create a settings page" (the request) and "Keep visual changes inside that system" (CLAUDE.md).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md.
