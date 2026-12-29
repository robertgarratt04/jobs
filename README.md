# JOBS (beta)

An internship and job application manager that runs inside [Claude](https://claude.ai). It scores offers against your profile, writes a tailored CV and cover letter for each one, prepares your form answers, and keeps track of follow-ups.

Everything Claude writes comes from your own master CV and answer sheet. When something isn't there, it is marked ASK instead of being invented.

## What's in it
- **`index.html`**: the app, published as a Claude artifact. Your data stays in that artifact's own database.
- **`filler/`**: an optional tool for macOS that fills application forms in a browser on your computer. It never submits a form, never acts on LinkedIn, and pauses for logins and CAPTCHAs.

## Try the demo
Open `preview.html` in a browser. It uses an invented applicant and canned replies, so no account is needed. Add `?new` to the address to see it as a first-time user, or `?desktop` to imitate the desktop app.

## Set it up
You need a Claude account that can publish artifacts.

1. Clone this repo.
2. Optional: in `index.html`, find "your settings" to change the defaults a new tracker starts with. Everything there can also be changed later in the app.
3. Ask Claude to publish `index.html` as an artifact with the capabilities `db`, `sample`, `downloads` and `desktop`, and with database rules that let only you read and write (see [Keep your data private](#keep-your-data-private)). Opened on its own, the page can't store anything.
4. Open the artifact and click the gear at the top right (**Settings**). Paste the artifact's address as "This tracker's artifact", so Claude in chat can find your tracker, and optionally your claude.ai project's address. Folders, transcript, follow-up delay and score bands are there too.
5. Go to **Answers** and fill in your targets, master CV and answer sheet.

### Keep your data private
The tracker's database holds your CV, contact details and form answers. A new artifact is private, but by default any signed-in person you share it with can read the shared data in its database. So:

- Ask Claude to declare `db` with this rule, which limits reading and writing to you and anyone you make an editor:

  ```json
  {"db": {"rules": [{"path": "", "read": "admin", "write": "admin"}]}}
  ```

- Don't share your own tracker, even with the rule. To show someone the app, send them this repo or `preview.html`.

### Auto-fill (optional, macOS)
Needs Node 20 or newer and JOBS installed as a desktop app.

1. In **Settings** (or on **Answers**), set the auto-fill script folder to your `filler` folder.
2. Make a tailored CV for an offer, then click **Auto-fill form**. The first run installs Playwright and its browser.
3. Check every field and submit the form yourself.

The browser profile in `filler/.profile` can hold your site logins, and the reports hold your answers. Git ignores both. Never upload them or share this folder as a zip after using the tool.

## Limits
- Beta: forms vary a lot, so always review what was filled in.
- Setup is manual for now. A guided first run is planned.
- Follow the terms of the sites you use.

## Develop
- Run `./make-preview.sh` after changing `index.html` to rebuild the demo.
- Run the auto-fill tests with `cd filler && npm install && npx playwright install chromium && npm test`.
- Read `CLAUDE.md` before changing the page.

JOBS is an independent project. It isn't made or endorsed by Anthropic, LinkedIn or any company named in the code.

## License
MIT
