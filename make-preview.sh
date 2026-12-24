#!/bin/sh
# Rebuild preview.html = index.html + the inline mock from preview-mock.js.
# Run after every change to index.html. index.html itself is never touched.
set -e
cd "$(dirname "$0")"
awk '
  { print }
  /^<body>$/ && !done {
    print "<script>"
    while ((getline line < "preview-mock.js") > 0) print line
    print "</script>"
    done = 1
  }
' index.html | sed 's|<title>JOBS</title>|<title>PREVIEW · JOBS</title>|' > preview.html
grep -q "Mock claude.use active" preview.html || { echo "mock not injected: no <body> line found" >&2; exit 1; }
echo "preview.html rebuilt"
