#!/bin/bash
# Launched by the JOBS app's "Auto-fill form" button, or by hand:
#   ./fill.command /abs/path/to/application.json
#   ./fill.command --snapshot [application.json | https://company.example/apply]
cd "$(dirname "$0")" || exit 1

FLAGS=()
PACK=""
for a in "$@"; do
  case "$a" in
    --*) FLAGS+=("$a") ;;
    *) PACK="$a" ;;
  esac
done
if [ -z "$PACK" ] && [ -f .last-job ]; then PACK="$(cat .last-job)"; fi
if [ -z "$PACK" ]; then
  echo "No application.json given and no .last-job. Use Auto-fill form in JOBS, or pass the path."
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js isn't installed. Install Node 20 or newer (https://nodejs.org), then try again."
  exit 1
fi

if [ ! -d node_modules/playwright ]; then
  echo "First run: installing Playwright…"
  npm install --silent && npx playwright install chromium || exit 1
fi

exec node src/fill.js ${FLAGS[@]+"${FLAGS[@]}"} "$PACK"
