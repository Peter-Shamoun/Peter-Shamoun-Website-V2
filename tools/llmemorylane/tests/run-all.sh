#!/usr/bin/env bash
# One command for the whole /llmemorylane/ QA suite. Prints a pass/fail summary and exits 1 if anything failed.
#
#   bash tools/llmemorylane/tests/run-all.sh            # everything (~4 min)
#   SKIP_LH=1 bash tools/llmemorylane/tests/run-all.sh  # skip Lighthouse (~3 min)
#
# Each step serves static/ on its own free port; no server needs to be running.
# Logs and JSON reports go to tools/llmemorylane/tests/results/.

set -u
cd "$(dirname "$0")"
[ -d node_modules/axe-core ] || npm install --no-audit --no-fund --silent >/dev/null 2>&1 || echo "warn: npm install failed (axe-core/lighthouse missing)"
mkdir -p results

declare -a NAMES STATUS
step() {
  local name=$1; shift
  echo "=== $name"
  local t0=$SECONDS
  "$@" 2>&1 | tee "results/$name.log"
  local rc=${PIPESTATUS[0]}
  NAMES+=("$name"); STATUS+=("$rc $((SECONDS - t0))s")
}

step data node check-data.mjs
step unlisted node check-unlisted.mjs
step e2e node e2e.mjs
step a11y node a11y.mjs
step perf node perf.mjs

echo
echo "================ LLMemoryLane QA summary ($(date -u +%Y-%m-%dT%H:%MZ), $(git -C ../../.. rev-parse --short HEAD 2>/dev/null)$(git -C ../../.. diff --quiet -- ../../../static/llmemorylane 2>/dev/null || echo ' + uncommitted changes in static/llmemorylane'))"
fail=0
for i in "${!NAMES[@]}"; do
  read -r rc dur <<<"${STATUS[$i]}"
  if [ "$rc" = 0 ]; then mark="PASS"; else mark="FAIL"; fail=1; fi
  line=$(grep -E "^(check-data|check-unlisted|e2e|a11y|perf): " "results/${NAMES[$i]}.log" | tail -1)
  printf '%-5s %-5s %6s  %s\n' "$mark" "${NAMES[$i]}" "$dur" "$line"
  grep -E '^  FAIL ' "results/${NAMES[$i]}.log" | sed 's/^  FAIL /        - /'
done
node -e '
const fs=require("fs");try{const p=JSON.parse(fs.readFileSync("results/perf.json"));const m=p.metrics||{};
const lh=(k)=>m[k]?`perf ${m[k].scores.performance} a11y ${m[k].scores.accessibility} bp ${m[k].scores["best-practices"]} seo ${m[k].scores.seo}`:"not run";
console.log(`scores  lighthouse mobile: ${lh("lighthouse_mobile")} | desktop: ${lh("lighthouse_desktop")}`);
if(m.firstView)console.log(`        first view ${m.firstView.kb} KB gzipped (budget 150) | walk: ${m.walk?m.walk.droppedPct+"% frames dropped, heap "+m.walk.heapMB+" MB, DOM "+m.walk.domElements+" elements":"n/a"}`);}catch(e){}'
[ $fail = 0 ] && echo "ALL PASS" || echo "SOME FAILED (details in tools/llmemorylane/tests/results/)"
exit $fail
