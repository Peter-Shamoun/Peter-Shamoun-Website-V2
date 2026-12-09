#!/usr/bin/env bash
# Swap v3 (the timeline) into /llmemorylane/. The current top-level page (v2, the map) moves
# into /llmemorylane/v2/, and v1 (the slider) stays at /llmemorylane/v1/ as it is.
#
#   bash tools/llmemorylane/v3/release.sh [path/to/static/llmemorylane]
#
# Every precondition is checked before anything moves; it stops at the first problem.
#   1. v2 moves into v2/: its page, scripts, stylesheet, aliases.json and og.png, and its
#      data/events.json + data/eras.json become v2/data/. Its ROOT ("" at the top) becomes "../",
#      so the shared illus/, photos/ and data/photos-*.json still resolve. Its "send this id to
#      v1" links gain a "../". canonical, og:url and og:image point at /llmemorylane/v2/.
#   2. v3 moves up: index.html, main.js, style.css, format.js, include.json and og.png into
#      llmemorylane/, and v3/data/* (events.json, markers.json) into data/. In main.js
#      SHARED becomes "" and OLDER becomes "v2/", so a deep link to an id v3 doesn't show
#      (e.g. #mcculloch-pitts) goes on to the v2 map, which forwards v1-only ids to v1.
#      og:image and og:url point at /llmemorylane/.
#   3. All three pages must still carry <meta name="robots" content="noindex, nofollow">,
#      and no "../" may be left in the new top-level page.
# Shared files stay put: illus/ (incl. illus/v3/), photos/, data/photos-*.json.
# Afterwards (from the repo root):
#   LLML_V3_PATH= node tools/llmemorylane/v3/check.mjs    # v3 at /llmemorylane/
#   LLML_PATH=v2/ node tools/llmemorylane/v2/check.mjs    # v2 at /llmemorylane/v2/
#   node tools/llmemorylane/v3/smoke.mjs v1/ v2/ ""        # all three pages load clean
# It does not commit or push.

set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SITE="${1:-$HERE/../../../static/llmemorylane}"
SITE="$(cd "$SITE" && pwd)"
cd "$SITE"

die() { echo "release: $*" >&2; exit 1; }
NOINDEX='name="robots" content="noindex, nofollow"'
V3_FILES=(index.html main.js style.css format.js include.json og.png)

# ---------- preconditions ----------
[ -e v2 ] && die "$SITE/v2 already exists; has the swap already run?"
[ -f v3/index.html ] || die "no v3/index.html in $SITE"
for f in "${V3_FILES[@]}"; do [ -f "v3/$f" ] || die "v3 file v3/$f is missing"; done
[ -f v3/data/events.json ] || die "no v3/data/events.json"
[ -f v1/index.html ] || die "no v1/index.html (v1 should already live in v1/)"
[ -f data.js ] && grep -q '^export const ROOT = ' data.js || die "top-level data.js has no ROOT line: is the top-level page really v2?"
grep -q '^export const SHARED = "\.\./";' v3/main.js || die 'v3/main.js has no SHARED = "../" line to rewrite'
grep -q '^export const OLDER = null;' v3/main.js || die "v3/main.js has no OLDER = null line to rewrite"
grep -q 'location.replace("v1/#"' main.js || die "v2 main.js no longer has the v1 redirect this script rewrites"
for p in index.html v1/index.html v3/index.html; do grep -q "$NOINDEX" "$p" || die "$p lost its noindex"; done
for f in data/events.json data/eras.json; do [ -f "$f" ] || die "v2 data file $f is missing"; done
shopt -s nullglob
V2_JS=(./*.js)
[ "${#V2_JS[@]}" -gt 5 ] || die "expected v2's scripts at the top level, found ${#V2_JS[@]}"

in_git=0
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then in_git=1; fi
mvf() { # move one file, keeping git history when it is tracked
  if [ "$in_git" = 1 ] && git ls-files --error-unmatch "$1" >/dev/null 2>&1; then git mv "$1" "$2"; else mv "$1" "$2"; fi
}

# ---------- 1. v2 into v2/ ----------
mkdir -p v2/data
for f in "${V2_JS[@]}" index.html style.css aliases.json og.png canon-ids.json; do [ -f "$f" ] && mvf "$f" "v2/$(basename "$f")"; done
mvf data/events.json v2/data/events.json
mvf data/eras.json v2/data/eras.json
sed -i -E 's#^export const ROOT = .*#export const ROOT = "../"; // v2 lives at /llmemorylane/v2/; illus/, photos/, data/photos-*.json are shared one level up#' v2/data.js
sed -i 's#href="v1/\#\${#href="../v1/\#${#g; s#location.replace("v1/\##location.replace("../v1/\##g' v2/main.js
grep -q 'location.replace("../v1/#' v2/main.js || die "could not rewrite v2's v1 redirect"
sed -i -E 's#(<link rel="canonical" href="https://petershamoun.com/llmemorylane/)">#\1v2/">#; s#(<meta property="og:url" content="https://petershamoun.com/llmemorylane/)">#\1v2/">#; s#(<meta property="og:image" content="https://petershamoun.com/llmemorylane/)og.png">#\1v2/og.png">#' v2/index.html

# ---------- 2. v3 up one folder ----------
for f in "${V3_FILES[@]}"; do mvf "v3/$f" "$f"; done
for f in v3/data/*; do
  b="$(basename "$f")"
  [ -e "data/$b" ] && die "data/$b already exists; refusing to overwrite it with v3's"
  mvf "$f" "data/$b"
done
rmdir v3/data 2>/dev/null || die "v3/data still has files: $(ls v3/data)"
rmdir v3 2>/dev/null || die "v3 still has files: $(ls v3)"
sed -i -E 's#^export const SHARED = .*#export const SHARED = ""; // v3 is the main page now: shared files sit beside it#; s#^export const OLDER = .*#export const OLDER = "v2/"; // ids v3 does not show go on to the v2 map#' main.js
sed -i -E 's#(<meta property="og:image" content="https://petershamoun.com/llmemorylane/)v3/og.png">#\1og.png">#; s#(<meta property="og:url" content="https://petershamoun.com/llmemorylane/)v3/">#\1">#' index.html
if grep -nE '["'"'"'`]\.\./' main.js index.html; then die "a ../ path is left in the new top-level page (above)"; fi

# ---------- 3. noindex everywhere ----------
for p in index.html v1/index.html v2/index.html; do grep -q "$NOINDEX" "$p" || die "noindex missing on $p"; done

echo "release: done."
echo "  /llmemorylane/     the timeline (v3): $(grep -o '"id"' data/events.json | wc -l) stops in data/events.json"
echo "  /llmemorylane/v2/  the map (v2): data from v2/data/"
echo "  /llmemorylane/v1/  the slider (v1): unchanged"
echo "  next: the three checks listed at the top of this script, then commit."
