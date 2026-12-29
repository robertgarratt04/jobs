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

<!-- impeccable:design-map -->
Name: JOBS
Colors: primary: amber-text #7a5000; secondary: cleared-green #1d6b3a; tertiary: fault-red #b3261e; neutral: panel-ground #e6e8eb; primary: amber-text-night #ffc54d; primary: gate-amber #ffb000 (+16 more in the sidecar)
Fonts: Public Sans (display, display-compact, headline, title, lead, body, body-compact, body-small); Martian Mono (mono-small, label, gate, score)
Spacing: xs 6px, sm 8px, md 12px, lg 16px, xl 24px
Radius: tag 3px, control 4px, ticket 6px, pass 8px
North Star: "Boarding Pass and Gate Board"
Rules:
- The Gate Light Rule. Amber means "the user has to act here" or "this just changed".
- The Three Signals Rule. Green is cleared, amber is attention, red is fault or a low score.
- The Stamped Data Rule. Anything a machine would print (labels, codes, dates, counts, scores, states, file names) is Martian Mono at width 87.5%.
- The Gate Size Rule. Width 75% at 22px is reserved for the deadline on the pass.
- The One Pass Rule. Only the pass casts a shadow.
Elevation:
- Pass lift: 0 1px 2px rgb(0 0 0/.04), 0 10px 28px -16px rgb(0 0 0/.18)
- Toast float: 0 6px 24px -8px rgb(0 0 0/.35)
- Selection ring: 0 0 0 1px
Don't:
- Don't use amber for hover, decoration, brand emphasis or anything that does not need the user.
- Don't introduce an app-navigation sidebar, soft shadowed cards, pastel status pills, or a horizontal stepper; the offer rail is a list of flat tickets, and progress lives on the stub and in step rows.
- Don't shadow anything except the pass and the toast.
- Don't use dashed lines except for perforation and not-yet-issued wells.
- Don't bring back the previous white, black and signal-red Archivo look.
- Don't restyle the CV preview or let it inherit theme colours.
- Don't use Gate type (width 75%) for anything but the pass deadline.
Do:
- Do keep every themed colour as a `light-dark()` custom property on `:root`, and check light, dark and unset themes.
- Do reserve gate-amber (#ffb000) for needs-you and just-changed, with on-amber ink on any amber fill.
- Do set labels, codes, dates, counts, scores and states in Martian Mono at width 87.5%, uppercase and tracked 0.06em where they label something.
- Do separate facts with 1px rules and labeled segments, the way a pass does.
- Do keep corners between 3px and 8px, matched to the object's size.
- (+2 more)
Full: .impeccable/design-full.md (read a section when you need its detail)
