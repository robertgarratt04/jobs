---
name: JOBS
description: One person's internship pipeline, set as boarding passes on a gate board.
colors:
  panel-ground: "#e6e8eb"
  panel-ground-night: "#0e1013"
  pass-stock: "#ffffff"
  pass-stock-night: "#171a1f"
  soft-fill: "#f1f2f4"
  soft-fill-night: "#1e2228"
  ink: "#121212"
  ink-night: "#ebebe8"
  steel: "#5b6169"
  steel-night: "#9da1a8"
  rule: "#d3d7dc"
  rule-night: "#2a2f37"
  rule-strong: "#aeb4bb"
  rule-strong-night: "#3d434d"
  gate-amber: "#ffb000"
  on-amber: "#121212"
  amber-text: "#7a5000"
  amber-text-night: "#ffc54d"
  cleared-green: "#1d6b3a"
  cleared-green-night: "#5ccb88"
  fault-red: "#b3261e"
  fault-red-night: "#ff7d71"
typography:
  display:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  display-compact:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.3
  lead:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body-compact:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  mono-small:
    fontFamily: "Martian Mono, ui-monospace, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
    fontVariation: "'wdth' 87.5"
  label:
    fontFamily: "Martian Mono, ui-monospace, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.06em"
    fontVariation: "'wdth' 87.5"
  gate:
    fontFamily: "Martian Mono, ui-monospace, Menlo, monospace"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.1
    fontVariation: "'wdth' 75"
  score:
    fontFamily: "Martian Mono, ui-monospace, Menlo, monospace"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "'tnum' 1"
    fontVariation: "'wdth' 87.5"
rounded:
  tag: "3px"
  control: "4px"
  ticket: "6px"
  pass: "8px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.pass-stock}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
    height: "38px"
  button-secondary:
    backgroundColor: "{colors.pass-stock}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
    height: "38px"
  button-small:
    rounded: "{rounded.control}"
    padding: "6px 12px"
    height: "34px"
  input:
    backgroundColor: "{colors.pass-stock}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  chip-needs-you:
    backgroundColor: "{colors.gate-amber}"
    textColor: "{colors.on-amber}"
    typography: "{typography.label}"
    rounded: "{rounded.tag}"
    padding: "4px 6px"
  nav-tab:
    textColor: "{colors.steel}"
    padding: "0 12px"
    height: "54px"
  nav-tab-active:
    textColor: "{colors.ink}"
  rail-ticket:
    backgroundColor: "{colors.pass-stock}"
    rounded: "{rounded.ticket}"
    padding: "11px 12px"
    width: "260px"
  pass:
    backgroundColor: "{colors.pass-stock}"
    rounded: "{rounded.pass}"
    padding: "14px 22px 18px"
  step-row:
    backgroundColor: "{colors.pass-stock}"
    padding: "14px 18px"
  gate-board:
    backgroundColor: "{colors.pass-stock}"
    rounded: "{rounded.pass}"
  gate-board-head:
    textColor: "{colors.steel}"
    typography: "{typography.mono-small}"
    padding: "12px 16px"
  board-detail-row:
    backgroundColor: "{colors.soft-fill}"
  fact-strip:
    backgroundColor: "{colors.rule}"
    rounded: "{rounded.control}"
  fact-cell:
    backgroundColor: "{colors.pass-stock}"
    padding: "8px 12px"
  doc-box:
    backgroundColor: "{colors.pass-stock}"
    rounded: "{rounded.pass}"
    padding: "18px 20px"
  doc-head-meta:
    textColor: "{colors.steel}"
    typography: "{typography.mono-small}"
  doc-note:
    textColor: "{colors.steel}"
    typography: "{typography.body-small}"
  photo-thumb:
    rounded: "{rounded.tag}"
    width: "64px"
    height: "80px"
  photo-placeholder:
    backgroundColor: "{colors.soft-fill}"
    rounded: "{rounded.tag}"
    width: "64px"
    height: "80px"
  file-button:
    backgroundColor: "{colors.pass-stock}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
---

# Design System: JOBS

## Overview

**Creative North Star: "Boarding Pass and Gate Board"**

Every offer is a boarding pass. Its facts sit in labeled segments separated by hairline rules, its five steps live on a perforated stub torn along a dashed line with punched notches, and anything that needs the user is lit gate-amber until they deal with it. The page around the passes is the terminal: a cool grey panel ground in daylight, the board's own slate night in dark mode, a plain top bar with the wordmark, four tabs carrying mono counts, and a connection line set like a departures readout.

The system is a working tool's, dense and quiet. Public Sans carries names, roles and prose at ordinary weights; Martian Mono, uppercase, tracked and narrowed, carries everything a gate agent would print: labels, codes, dates, scores, counts, states. Colour is almost absent: ink on stock, steel for secondary, one amber for attention, green for cleared, red only for faults and low scores. This world replaced the earlier white, black and signal-red Archivo "departures board" look; nothing from that look carries forward.

All four pages carry a signature composition. Apply is the pass: one offer at a time. Submitted is the gate board: every live application on one flat board, next follow-up first, with a due follow-up lit amber the way a gate lights a boarding call. Research is the inbox board: new offers on the same flat board, highest score first, each one shortlisted, skipped or opened for detail. Answers is the document boxes: your standing documents (answer sheet, targets, master CV, base letter, photo, desktop app) each in a box with a ruled head that states what is on file.

**Key Characteristics:**
- Boarding-pass anatomy: head row, labeled segments with 1px vertical rules, perforated stub.
- Document-box anatomy: grotesk title and a mono status line over a hairline rule, a steel note, an action foot.
- Board anatomy: one flat board, mono head over an ink rule, rows in a stated order (follow-up first on Submitted, highest score first on Research).
- Amber is a signal, not a brand colour: needs-you or just-changed only.
- Two voices: grotesk for what things are called, condensed mono for what a machine would stamp.
- Flat stock on a grey ground; the pass is the only lifted object.
- Small, firm corners (3-8px); dashed lines mean perforation, nothing else.
- Light and dark are both first-class and chosen by the viewer, never by the page.

## Colors

A near-monochrome terminal palette, cool greys around a single airport amber, with green and red held back for cleared and faulted states.

Every themed colour is a `light-dark()` custom property on `:root`; the frontmatter lists each light value and its `-night` partner. The page has no theme switch: the viewer sets `data-theme="light"`, `data-theme="dark"`, or nothing (system preference), and all three must read well.

### Primary
- **Gate Amber** (gate-amber): the needs-you and just-changed signal. Fills the step-state chip ("NEEDS YOU", "NEW"), stub marks ("1 ASK", "1 RED FLAG"), the ASK source tag, the DUE chip on the gate board, the "Unsaved changes" chip on an unsaved answer sheet, the busy dot, ASK and due follow-up field borders (2px), the ASK table-row wash (16% light, 6% night) and the due board-row wash (11% light, 6% night), the warning box border, and text selection. Identical in both themes. Always carries on-amber ink when filled.
- **Amber Text** (amber-text / amber-text-night): the readable amber for text on stock: deadlines within 7 days, mid scores (the middle band), the "due" note in a step summary.

### Secondary
- **Cleared Green** (cleared-green / cleared-green-night): done. Step-state "DONE" with its check, stub check marks, high scores, the met-requirement icon, the saved/ok box.

### Tertiary
- **Fault Red** (fault-red / fault-red-night): errors and low scores only. Low score numerals, missing requirements, destructive buttons.

### Neutral
- **Panel Ground** (panel-ground / -night): the page background, the terminal floor every pass sits on. Also fills the stub's punched notches so they read as holes.
- **Pass Stock** (pass-stock / -night): the paper of passes, steps, rail tickets, boxes, inputs, the top bar.
- **Soft Fill** (soft-fill / -night): hover wash on step rows, tab count backgrounds, output and busy wells.
- **Ink** (ink / -night): text, primary buttons, the active tab underline, focus rings, selected rail ticket, table header rule.
- **Steel** (steel / -night): secondary text, labels, inactive tabs, to-do stub marks, placeholders.
- **Rule** (rule / -night): hairline dividers, segment rules, card borders.
- **Rule Strong** (rule-strong / -night): control borders, the perforation dash, dashed empty-state borders.

### Named Rules
**The Gate Light Rule.** Amber means "the user has to act here" or "this just changed". It is never decoration, never a brand accent, never a hover. If nothing on the screen needs the user, no amber is visible.

**The Three Signals Rule.** Green is cleared, amber is attention, red is fault or a low score. A fourth signal colour does not exist.

## Typography

**Display Font:** Public Sans (with system-ui, sans-serif)
**Body Font:** Public Sans (with system-ui, sans-serif)
**Label/Mono Font:** Martian Mono (with ui-monospace, Menlo, monospace), loaded as a variable font with width 75-112.5%

**Character:** a plain, slightly civic grotesk for names and sentences, set against a stamped condensed monospace that makes every code, date and count look printed by the gate system.

### Hierarchy
- **Display** (700, 24px, 1.12): the company name in the pass's first segment.
- **Display Compact** (700, 21px, 1.12): the same company name at 600px and below.
- **Headline** (700, 26px, 1.15, -0.015em, balanced): page titles; 22px under 600px.
- **Title** (700, 16px, 1.3): section headings inside boxes; step names in rows use the same weight at body size.
- **Wordmark** (750, 17px, 1, -0.01em): "JOBS" in the top bar only.
- **Lead** (400, 17px, 1.5, max 75ch): the job card's fit line, the one sentence that says whether to apply.
- **Body** (400, 15px, 1.5): prose and field values. Lead paragraphs cap at 75ch, output wells at 80ch. Inputs set 16px so phones don't zoom.
- **Body Compact** (14px): the working UI size: button text (600), table cells, step summaries (steel), busy lines, warning and ok boxes, output wells, the toast.
- **Body Small** (13px): secondary detail: small buttons, `.small` notes, rail ticket role and city, bar-chart rows, inline row labels, the "Open posting" link; tables drop to 13px under 600px.
- **Mono Small** (Martian Mono, 12px, width 87.5%): step numbers (600), section heads inside step bodies (uppercase, 0.06em), the connection line (500), keyword chips (500).
- **Label** (Martian Mono 600, 10.5-11.5px, 0.06em, uppercase, width 87.5%): field labels, table headers, segment labels, stub marks, step states, rail ticket status, stacked-table labels on phones, the pass head row (11.5px, 0.04em, not uppercased).
- **Gate** (Martian Mono 700, 22px, 1.1, uppercase, width 75%): the deadline segment only ("11 DEC"), with its days-left line in 11px mono beneath.
- **Score** (Martian Mono 700, tabular, width 87.5%): 26px in the pass, 15px in lists and tables; coloured by band.

### Named Rules
**The Stamped Data Rule.** Anything a machine would print (labels, codes, dates, counts, scores, states, file names) is Martian Mono at width 87.5%. Names, roles and sentences are Public Sans. Never set prose in mono or labels in the grotesk.

**The Gate Size Rule.** Width 75% at 22px is reserved for the deadline on the pass. It is the one number on the page meant to be read from across the room. The gate board and the inbox board do not use it; their dates are Martian Mono at 14px.

## Layout

The shell is a sticky 56px top bar on pass stock with a 1px rule beneath, then a main column capped at 1440px with side gutters of max(3vw, 16px) and 24px top, 96px bottom padding.

Apply is a two-column split: a 260px offer rail (sticky at 76px) and the work area, 24px apart. The work area stacks the pass, then the step list, 16px apart. The pass is a grid of the main body plus a 236px stub; its segments run COMPANY and ROLE (wider), CITY, then DEADLINE, SCORE and STATUS at content width, each separated by a 1px left rule with 16px inner padding. Step rows are a five-track grid: number (28px), name and sub-line (150-250px), state (118px), summary (fluid), chevron (16px). Step bodies indent 60px so content aligns under the name.

Spacing rhythm runs on 6 / 8 / 12 / 16 / 24px, with 18-22px used for card interiors.

Submitted is a single full-width gate board above the collapsible full tracker. Each application is one condensed line (44px minimum, 6px 16px padding) on a grid with areas "d who lo s fs chev" (columns 118px, 1.6fr, 1fr, 104px, 60px, 16px; 14px gap); a click opens its details beneath. The full tracker uses the same rows (areas "d who lo sc s chev", columns 84px, 1.6fr, 1fr, 40px, 104px, 16px), one open at a time. At 860px and below a row becomes two lines: company and role over the date, with status, file marks or score and the chevron at right; location moves into the details.

Research is the inbox board, then a Skipped disclosure, then a tools row: the Search LinkedIn and Add an offer boxes in an auto-fit grid of up to two columns (each at least 420px or full width, 16px gap, 24px above). The inbox has three layouts. Above 1100px it is a table: rows pad 14px 8px, score column 84px, company at least 200px, actions shrink-wrapped. From 601px to 1100px each row is a labelled two-line grid with areas "sc co dl act" over "sc lo why why" (columns 76px, 1.3fr, 110-150px, auto; 18px column and 12px row gaps), the score spanning both lines. At 600px and below it becomes the stacked label-value list, with the action buttons wrapping left-aligned.

Answers is a two-column document grid (1.35fr and 1fr, 16px gap, top-aligned). Row one: the answer sheet beside targets and rules. Row two: the master CV spanning both columns. Row three: the base cover letter beside a stacked side column (16px gap) of the photo box and the desktop app box. At 1100px and below the grid is one column in the same order.

Responsive behaviour:
- **860px and below:** the split collapses to one column and the rail becomes a horizontal scroller of 230px tickets. The stub moves below the pass body, its perforation turning horizontal. Segments reflow to two columns with company and role spanning both. Step rows drop to number / name / state / chevron with the summary on its own line. Tabs scroll horizontally at 44px height.
- **860px and below:** gate board and tracker rows become two lines; their details drop to two columns.
- **1100px and below:** the inbox board does the same.
- **1100px and below:** the Answers document grid drops to one column.
- **860px and below:** the inbox detail row's two columns stack.
- **600px and below:** the top bar stops being sticky; tables with the stacking pattern become label-value lists, the label set as mono 10.5px uppercase in a 7rem column on the left (cells indent 7.5rem, the label pulls back -7.5rem), so the offset scales with text size.
- **Coarse pointers:** small buttons grow to 40px.

## Elevation & Depth

Flat stock on a grey ground. Depth comes from the ground/stock contrast and 1px rules, not shadows. The pass is the single lifted object, the one piece of paper on the desk; the toast is the other shadowed element because it floats over everything.

### Shadow Vocabulary
- **Pass lift** (`box-shadow: 0 1px 2px rgb(0 0 0/.04), 0 10px 28px -16px rgb(0 0 0/.18)`): the boarding pass only.
- **Toast float** (`box-shadow: 0 6px 24px -8px rgb(0 0 0/.35)`): the bottom-centre toast only.
- **Selection ring** (`box-shadow: 0 0 0 1px` ink): thickens the selected rail ticket's border to 2px without shifting layout. A border, not a shadow.

### Named Rules
**The One Pass Rule.** Only the pass casts a shadow. Step lists, rail tickets, the gate and inbox boards, boxes and tables stay flat on stock with hairline borders.

## Shapes

Small, firm corners: 3px for tags, counts, chips and the photo frame; 4px for buttons, inputs and inline boxes; 6px for rail tickets, the submit frame and the toast; 8px for the pass, step list, boxes and empty states. Nothing is pill-shaped; the only circles are the stub's punched notches and status dots.

Lines are 1px. The ink rule (1px ink) marks the selected thing or a table's header; the hairline rule separates everything else. Dashed lines mean perforation: the 1.5px dashed stub edge, with half-circle notches of panel ground punched top and bottom; and, by extension, the dashed border on empty and busy wells and the empty photo placeholder (things not yet issued). Icons are drawn strokes, 16px, 1.8 stroke, round caps and joins, in currentColor.

## Components

### Buttons
Firm and plain, like a kiosk key.
- **Shape:** 4px corners, 38px minimum height, 1px border.
- **Primary:** ink fill, stock text, Public Sans 600 14px. Hover blends 18% stock into the ink. One per step or action group.
- **Secondary:** stock fill, ink text, rule-strong border; hover turns the border ink.
- **Danger:** fault-red text with a 45% red border.
- **Small:** 34px high, 6px 12px padding, 13px text; 40px on touch.
- **Press / disabled:** press nudges down 1px; disabled drops to 45% opacity.
- **Focus:** 2px ink outline, 2px offset, everywhere.

### Chips
- **Needs-you chip:** amber fill, on-amber ink, label type at 10.5px, 700, 3px corners, 4px 6px padding. Used for step states that need the user, stub marks, ASK tags.
- **Value chips:** mono 12px on soft fill with a hairline border and 3px corners; used for keyword lists. Neutral, never amber.

### Cards / Containers
- **Corner Style:** 8px.
- **Background:** pass stock on panel ground.
- **Shadow Strategy:** flat, except the pass (see Elevation & Depth).
- **Border:** 1px rule; ink when highlighted.
- **Internal Padding:** 18px 20px.
- **Signal boxes:** the warning box is a 1px amber border with a 13% amber wash (6% at night); the ok box a 45% green border with an 8% green wash. Both 4px corners.

### Inputs / Fields
- **Style:** stock fill, 1px rule-strong border, 4px corners, Public Sans 16px, 8px 10px padding. Selects carry a drawn chevron. Labels sit above in mono label type.
- **Focus:** border turns ink with the 2px ink outline flush.
- **ASK:** a field Claude could not answer gets a 2px amber border and its table row an amber wash, until the user fills it.

### Navigation
Four tabs in the top bar, Public Sans 600, steel at rest, ink on hover. The active tab is ink with a 2px ink underline that sits on the bar's bottom rule. Each tab carries a mono count tag (soft fill, 3px corners), inverted to ink fill when active. The connection line sits right-aligned in mono 12px steel. Under 860px the tabs scroll horizontally.

The **settings gear** closes the bar at the far right, after the connection line and the install button: a drawn 20px stroke gear in a 44px-wide slot, steel at rest, ink on hover (where it turns 45°), and ink with the same 2px underline when Settings is open. It is a destination, not a tab, so it carries no count. Under 860px it moves up beside the wordmark; there the active state is a soft fill with 4px corners instead of the underline.

### Boarding Pass (signature)
The offer's facts as a pass. A mono head row (sequence number, source, "Open posting" link) over a 1px rule; then labeled segments with 1px vertical rules: company in display type, role and city in 16px 600, the deadline in gate type (amber text within 7 days) with days-left beneath, the score numeral, the status select. The primary actions sit under the segments, with Delete at the far right: a fault-red filled small button (white text in daylight, near-black on the lighter night red) with a 14px bin icon, so it is easy to find; hover darkens the red toward ink. Clicking it swaps the action row for an inline confirmation on the pass: a red-tinted box (red 6% fill, 45% red rule) that names the offer and what goes with it, a red-filled "Delete offer" and a "Keep it" that takes focus; Escape cancels. At right, the stub: a 1.5px dashed perforation with punched notches, a "Progress n/5 done" head, and one mono line per step with its mark (green check, amber chip, "Working", or a dash).

### Gate Board (signature)
The Submitted page's departures board: every applied, interviewing, offered or rejected application on one flat board, sorted by follow-up date (no date last).
- **Container:** pass stock, 1px rule border, 8px corners, no shadow. A mono head row (12px, 500, steel) reads "N applications" at left and "Next follow-up first" at right, over a 1px ink rule.
- **Row (closed):** one line: follow-up date (Martian Mono 13px, "No follow-up" in steel), company (600) with the role in steel 14px on the same line, location in steel, the status as a mono 11px uppercase state (steel; green for Assessment, Interview and Offer, red for Rejected), and two mono file marks "CV" "CL" (ink when on file, rule grey when missing), then the chevron. Rows are separated by 1px rules; hover and open rows take the soft fill.
- **Row (open):** the details sit below a 1px rule, aligned with the company column, in a four-column grid of mono-labelled fields (14px row, 18px column gaps): follow-up, applied, status, posting; files and location; notes full width; then interview prep. Open rows are remembered across re-renders.
- **Inline inputs:** follow-up date, applied date, status select and notes edit in place on hairline (rule) borders with transparent fill; hover strengthens the border. Date fields are Martian Mono 500 14px at width 87.5%; notes are 13px, two lines tall, growing with content.
- **Files:** in the details, two mono 12px lines, the CV file name then "Cover letter": ink with a 14px green check when present, steel with a dash when missing; file names truncate with an ellipsis.
- **Due row:** an applied row whose follow-up is today or earlier gets the amber row wash (11% light, 6% night), a DUE chip before an amber-text bold date, and a 2px amber follow-up field in its details.
- **Closed row:** a rejected row's company drops to 500 in steel.
- **Full tracker:** the same row for every offer, newest found first, with the score before the status; details are read-only facts plus the status select. Opening one closes the other.

### Inbox Board (signature)
The Research page's incoming offers: every Found offer on one flat board, sorted by score, highest first.
- **Container:** the gate board's container and mono head over a 1px ink rule. The head carries the title "Inbox (N)" as a 16px 700 grotesk heading (ink) at left, "Highest score first" in mono, and, when more than one offer is unscored, a small "Score all N unscored" button. An empty inbox shows one centred steel line in the board.
- **Columns:** SCORE, COMPANY (bold name and posting link, role beneath in steel 13px), LOCATION, DEADLINE, WHY, and the actions.
- **Score:** the score numeral at 15px, coloured by band, followed by a steel "/100" in mono 11px.
- **Deadline:** Martian Mono 600 14px uppercase, amber text within 7 days, with the days-left line in mono 11px steel beneath.
- **Why:** steel 14px, capped at 52ch in the table layout.
- **Actions:** small buttons, Shortlist (primary, ink) then Skip then More / Less. More carries `aria-expanded`.
- **Detail row:** the opened row spans the board on soft fill. Inside, a two-column split (at least 260px and 1.5fr, 28px gap): left, a "Score breakdown" of five bars with mono values ("32/40"), then the offer's facts (pay, duration, start, language) as a segmented strip, cells on stock separated by 1px rule gaps inside a 4px-cornered rule border, mono 10.5px labels over 600 14px values, then a Score / Re-score button; right, "Offer details" fields, posting text and notes. Section heads in the detail are mono 11px uppercase steel.
- **Skipped:** a disclosure, "Skipped (N)", opening its own flat board with a Company / Role / Reason / action table; the reason in small steel, the action a small "Back to inbox" button, right-aligned.

### Offer Rail Ticket
A 6px-cornered stock ticket per offer: company bold, role and city beneath, mono uppercase status and score at the right. Hover darkens the border; the selected ticket gets a 2px ink border.

### Step Row
A collapsible row in a single bordered list: mono number (01-05), name with a sub-line (mono when it is a file name), mono state, steel summary, rotating chevron (0.2s, cubic-bezier(.2,.8,.2,1)). All five steps start collapsed, and every closed row has one fixed height (68px), whatever its summary says: the summary is one line and truncates with an ellipsis. The step's one-click actions sit in the row before the chevron, with short labels (Revise stays inside, since it needs typed instructions); a step's main action is ink-filled until that step is done (black in daylight, near-white at night). A button in the row acts without opening the step. The body starts 16px below the row, so the row's hover fill never touches the first control; the row's focus ring is drawn inside it (offset -2px). Opening slides the step down and closing slides it back up, with the shared slide below. Opened, the row keeps its height (its buttons hidden, since the body carries the full set) and the body grows below. When the step list is 760px wide or less, the row becomes three lines at a fixed 132px: name and state, summary, actions. State reads green check plus "DONE", ink with an amber dot when busy, an amber chip when it needs the user or is new. Hover washes the row in soft fill. Section headings inside a step body are mono label type.


### Slide (motion)
Everything that opens and closes moves the same way: steps, Submitted and full-tracker rows, the full tracker itself, Skipped, the disclosures inside steps and on Answers, and Research's More detail. The element's height eases between its closed and open heights while its content fades: opening 280ms on cubic-bezier(.16,1,.3,1), closing 200ms on cubic-bezier(.4,0,.2,1). A second click mid-slide reverses from where it is. In an exclusive group (the full tracker's rows) the row that closes slides shut too. A step's row buttons fade with it: out over 160ms as it opens, back in over 200ms while it closes (not after). Controls that replace others in place, the delete confirmation and the pass actions it swaps with, fade in over 220ms with a 3px drop. Reduced motion keeps the instant toggle.
### Document Box (signature)
The Answers page's standing documents. Each is a box (stock, 1px rule, 8px corners, 18px 20px padding) built the same way:
- **Head:** the title as a 16px 700 grotesk heading at left and, at right on the same baseline, a mono 12px 500 steel status line computed from the data: "Markdown · 23 lines", "78 words", "JSON · 4 sections · 5 entries", "Empty", "On file" / "None", "Installed" / "Not installed". A 1px rule beneath, 10px below the head and 12px above the content. On narrow widths the status line wraps under the title.
- **Note:** one steel 13px description line, capped at 75ch.
- **Body:** the document itself, usually a mono code textarea (answer sheet, targets, master CV JSON) or a plain textarea (base letter).
- **Foot:** an action row (8px gaps, 12px above): the primary Save button, then any secondary actions or state.
- **Primary document:** the answer sheet, the one the user edits most, carries the ink border (highlighted box).
- **Unsaved changes:** when the answer sheet differs from what is saved, an amber "Unsaved changes" chip sits in the foot beside Save. This is Gate Light: it needs the user.
- **Disclosures:** the master CV's "Edit master CV data" and "Preview master CV" disclosures sit between 1px hairline rules, 4px vertical padding.
- **Photo:** a 64×80px thumbnail with 3px corners and a 1px rule border beside the upload field. With no photo, the same 64×80 frame is a dashed rule-strong, soft-fill placeholder. The Remove button is the danger variant.
- **File input:** the browser's file button is styled as a small secondary button (600 13px, rule-strong border, 4px corners, 6px 12px, ink border on hover).

### Settings Rows (the switchboard)
The Settings page (behind the gear) is gate boards whose lines are settings. Each row is a two-column grid (1fr : 1.15fr, 28px gap, 14px 16px padding, 1px rule between rows): at left the setting's name (Public Sans 600) and one steel 13px line saying what it changes; at right the control and, under it, a mono 11.5px steel readout of the effect with the value in ink ("Opens claude.ai/project/…", "Applied today: follow up 3 Jan"). Readouts update as the user types. States are stamped mono 11px uppercase: green for On, Live, Installed; steel for Off and Desktop app only; red only when storage is off. Each editable board ends in a foot with the primary Save button (disabled until something changed), Discard and the amber "Unsaved changes" chip; switches act at once. Errors show as a red 13px line under the field with a red field border. The score bands are a stamped three-cell strip (Low, Possible, Strong over their ranges) with a 3px top rule in red, amber-text and green, cell widths in proportion to the ranges. Under 600px each row stacks. The first board, About you, is a form rather than rows: the answer sheet's essential questions grouped under their answer-sheet section names (Public Sans 700 14px headings, a 1px rule between groups), two-column mono-labelled fields (one column under 600px), with an amber "N missing" chip in the head while any is empty, and Save to answer sheet, Discard and Fill from master CV in the foot. Two columns over 1100px, as on Answers: Claude chat, Applications, Files and Desktop app at left; This view and Your data at right.

### CV Preview (exception)
The CV preview mirrors the printed CV: black on white, Helvetica Neue body at 10.2pt, Georgia uppercase section heads over a 1.3pt black rule. It is deliberately outside this system. It takes no tokens, does not respond to the theme, and must not be restyled. Inside a document box or a step body it scrolls horizontally within its own sheet (overflow-x auto) rather than widening the page on narrow screens. Its pure black (#000) appears nowhere else in the page.

### Known Exceptions
- **CV preview black:** #000 is used only inside the CV preview, as part of the printed-CV mirror above. It is not an ink token.

## Do's and Don'ts

### Do:
- **Do** keep every themed colour as a `light-dark()` custom property on `:root`, and check light, dark and unset themes.
- **Do** reserve gate-amber (#ffb000) for needs-you and just-changed, with on-amber ink on any amber fill.
- **Do** set labels, codes, dates, counts, scores and states in Martian Mono at width 87.5%, uppercase and tracked 0.06em where they label something.
- **Do** separate facts with 1px rules and labeled segments, the way a pass does.
- **Do** keep corners between 3px and 8px, matched to the object's size.
- **Do** draw icons as 16px strokes at 1.8 width in currentColor, inline SVG.
- **Do** collapse finished work to a one-line summary and keep the open step's primary button the single ink-filled action.

### Don't:
- **Don't** use amber for hover, decoration, brand emphasis or anything that does not need the user.
- **Don't** introduce an app-navigation sidebar, soft shadowed cards, pastel status pills, or a horizontal stepper; the offer rail is a list of flat tickets, and progress lives on the stub and in step rows.
- **Don't** shadow anything except the pass and the toast.
- **Don't** use dashed lines except for perforation and not-yet-issued wells.
- **Don't** bring back the previous white, black and signal-red Archivo look.
- **Don't** restyle the CV preview or let it inherit theme colours.
- **Don't** use Gate type (width 75%) for anything but the pass deadline.
