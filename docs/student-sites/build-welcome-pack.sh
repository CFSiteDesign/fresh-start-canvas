#!/bin/bash
# Builds Mad-Monkey-Ambassador-Welcome-Pack.pdf (13 pages): prints welcome-pack.html, then slots in
# the pages of Mad-Monkey-Launch-Week.pdf where they belong. It reads as a story in five chapters:
#   1 The plan:       welcome 1-3 (cover, the uni trip, the map)
#   2 Your part:      welcome 4-5 (the job, the giveaway)
#   3 How:            launch 1-2 (launch week, one job a day), welcome 6-7 (every week, what to say)
#   4 What you get:   welcome 8 (the rewards), launch 3 (the bonus ladder, the race to 20, ambassador of the year)
#   5 Your kit:       welcome 9-10 (the portal, the cheat sheet)
# Change the launch pages in launch-week/launch.html and remake their PDF first (launch-week/README.md).
# Needs Chrome, Playwright (see launch-week/print.cjs) and poppler (pdfseparate, pdfunite, pdffonts).
# Run from anywhere: ./build-welcome-pack.sh
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

node launch-week/print.cjs "$PWD/welcome-pack.html" "$tmp/welcome.pdf"

# The brand fonts come from Google Fonts. Without a connection Chrome quietly falls back to Helvetica.
for f in "$tmp/welcome.pdf" Mad-Monkey-Launch-Week.pdf; do
  pdffonts "$f" | grep -q Montserrat || { echo "No Montserrat in $f: the fonts didn't load, so nothing was built." >&2; exit 1; }
done

pdfseparate "$tmp/welcome.pdf" "$tmp/w-%d.pdf"
pdfseparate Mad-Monkey-Launch-Week.pdf "$tmp/l-%d.pdf"

pdfunite \
  "$tmp/w-1.pdf" "$tmp/w-2.pdf" "$tmp/w-3.pdf" \
  "$tmp/w-4.pdf" "$tmp/w-5.pdf" \
  "$tmp/l-1.pdf" "$tmp/l-2.pdf" "$tmp/w-6.pdf" "$tmp/w-7.pdf" \
  "$tmp/w-8.pdf" "$tmp/l-3.pdf" \
  "$tmp/w-9.pdf" "$tmp/w-10.pdf" \
  Mad-Monkey-Ambassador-Welcome-Pack.pdf

echo "Built Mad-Monkey-Ambassador-Welcome-Pack.pdf ($(pdfinfo Mad-Monkey-Ambassador-Welcome-Pack.pdf | awk '/^Pages/ {print $2}') pages)"
