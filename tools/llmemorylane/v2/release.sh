#!/usr/bin/env bash
# Swap v2 (the map) into /llmemorylane/ and keep v1 (the slider) working at /llmemorylane/v1/.
#
#   bash tools/llmemorylane/v2/release.sh [path/to/static/llmemorylane]
#
# What it does, in order (it stops at the first problem, before moving anything):
#   1. v1's page, scripts, stylesheet and data move into v1/ (git mv when tracked).
#      v1's references to the shared illus/ gain a "../" so its drawings still load.
#   2. v2's page, scripts and stylesheet move up from v2/ into llmemorylane/, and v2/data/
#      (the canon events.json and eras.json) becomes data/. photos-a/b.json stay where they are.
#   3. v2's ROOT prefix ("../" while it lived in v2/) is pinned to "".
#   4. Both pages must still carry <meta name="robots" content="noindex, nofollow">.
# Shared files stay put: illus/, photos/, og.png, data/photos-*.json.
# Afterwards: LLML_PATH= node tools/llmemorylane/v2/check.mjs   (checks the page at /llmemorylane/)
# It does not commit or push.

set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SITE="${1:-$HERE/../../../static/llmemorylane}"
SITE="$(cd "$SITE" && pwd)"
cd "$SITE"

die() { echo "release: $*" >&2; exit 1; }
V1_FILES=(index.html style.css anim.js data.js format.js input.js main.js props.js readout.js scrubber.js sketch.js stage.js weather.js)
V1_DATA=(events.json eras.json fixture.json)

# ---------- preconditions ----------
[ -f v2/index.html ] || die "no v2/index.html in $SITE"
[ -f v2/data/events.json ] || die "no v2/data/events.json (the canon)"
[ -e v1 ] && die "$SITE/v1 already exists; has the swap already run?"
for f in "${V1_FILES[@]}"; do [ -f "$f" ] || die "v1 file $f is missing"; done
grep -q 'name="robots" content="noindex, nofollow"' index.html || die "v1 index.html lost its noindex"
grep -q 'name="robots" content="noindex, nofollow"' v2/index.html || die "v2 index.html lost its noindex"
grep -q '^export const ROOT = ' v2/data.js || die "v2/data.js has no ROOT line to pin"

in_git=0
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then in_git=1; fi
mvf() { # move one file, keeping git history when it is tracked
  if [ "$in_git" = 1 ] && git ls-files --error-unmatch "$1" >/dev/null 2>&1; then git mv "$1" "$2"; else mv "$1" "$2"; fi
}

# ---------- 1. v1 into v1/ ----------
mkdir -p v1/data
for f in "${V1_FILES[@]}"; do mvf "$f" "v1/$f"; done
for f in "${V1_DATA[@]}"; do [ -f "data/$f" ] && mvf "data/$f" "v1/data/$f"; done
# v1 asks for "illus/..." (quoted, back-ticked or in base: "illus/"); from v1/ that is ../illus/
sed -i -E "s#([\"'\`])illus/#\1../illus/#g" v1/*.js v1/index.html
sed -i 's#<link rel="canonical" href="https://petershamoun.com/llmemorylane/">#<link rel="canonical" href="https://petershamoun.com/llmemorylane/v1/">#' v1/index.html

# ---------- 2. v2 up one folder ----------
shopt -s nullglob
for f in v2/*.js v2/*.css v2/index.html; do mvf "$f" "$(basename "$f")"; done
mkdir -p data
for f in v2/data/*.json; do mvf "$f" "data/$(basename "$f")"; done
rmdir v2/data 2>/dev/null || die "v2/data still has files: $(ls v2/data)"
rmdir v2 2>/dev/null || die "v2 still has files: $(ls v2)"

# ---------- 3. pin ROOT ----------
sed -i -E 's#^export const ROOT = .*#export const ROOT = ""; // v2 now lives at /llmemorylane/ itself#' data.js
if grep -nE '["'"'"'`]\.\./' ./*.js index.html; then die "a ../ path is left in the top-level page (above)"; fi

# ---------- 4. noindex on both ----------
grep -q 'name="robots" content="noindex, nofollow"' index.html || die "noindex missing on the new index.html"
grep -q 'name="robots" content="noindex, nofollow"' v1/index.html || die "noindex missing on v1/index.html"

echo "release: done."
echo "  /llmemorylane/     the map (v2), data from data/events.json ($(grep -o '"id"' data/events.json | wc -l) ids)"
echo "  /llmemorylane/v1/  the slider (v1), data from v1/data/"
echo "  next: LLML_PATH= node tools/llmemorylane/v2/check.mjs, then commit."
