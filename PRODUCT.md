# Product

## Platform
A single self-contained HTML page (`index.html`) published as a Claude artifact. It can be installed as a desktop app from the Claude desktop app, which runs the same page in its own window.

## Users
One person per copy: a student or job seeker applying for internships or jobs. Each user publishes their own copy with their own data.

## Purpose
JOBS takes an offer from "found" to "applied", then tracks it until it is closed. Claude does the heavy writing (scoring, job cards, tailored CVs, cover letters, form answers, interview prep), always from the user's own master CV and answer sheet.

Success means more strong, well-tailored applications with less effort, and no follow-up or deadline forgotten.

## Pages
- **Submitted:** live applications, interviews, follow-ups due.
- **Apply:** one offer worked through step by step: job card, tailored CV, cover letter, form answers, mark applied.
- **Skills:** what the master CV claims, and a log for new courses, certificates and projects.
- **Answers:** answer sheet, targets and rules, master CV, photo, base cover letter, desktop settings.
- **Research:** new offers, scored out of 100, shortlisted or skipped.

## Principles
1. **Getting the application out comes first.** Everything else supports the Apply page.
2. **Accurate over polished.** Outputs come only from the user's real CV and answers. Gaps are shown (ASK, "missing", red flags), never invented.
3. **What needs action is obvious.** Due follow-ups, deadlines, unsaved changes and red flags are easy to spot on desktop and phone.
4. **The user sends it.** The auto-fill tool never submits a form, and nothing acts on LinkedIn.

## Constraints
- Data lives in the artifact's own database (`jobs/<id>`, `profile/main`). The page needs the capabilities `db`, `sample`, `downloads` and `desktop`, which exist only inside Claude.
- The photo appears on EU CVs only.
- `CLAUDE.md` lists what must not change when editing the page.

## Roadmap
- **Starter training:** a guided first run that builds the master CV, skills, targets and answer sheet with the user.
