# LLMemoryLane tools

The maintenance runbook for /llmemorylane/ lives in the planning repo, not here:
`docs/RUNBOOK.md` in `Peter-Shamoun/LLMemoryLane` (branch `claude/magical-faraday-onim8v`;
`/home/user/LLMemoryLane/docs/RUNBOOK.md` in a build session). Read its sections 1 and 2 first. They cover where
everything lives and the hard rules: it stays unlisted with noindex, photos have free licences only, all prose is humanized, facts come
from primary sources, and stop changes go through the canon test.

The five most common commands, run from the repo root:

```bash
LLML_PATH= node tools/llmemorylane/v2/check.mjs        # end-to-end checks (~4 min). LLML_PATH= is required since the release
LLML_PATH= node tools/llmemorylane/v2/stress.mjs       # slow-network budgets; rerun once if only fps dips
node tools/llmemorylane/v2/lighthouse.mjs              # perf / a11y / best practices must be >= 95
node tools/llmemorylane/roughen.mjs <id> [<id> ...]    # illus-src/<id>.svg -> static/llmemorylane/illus/<id>.svg
node tools/llmemorylane/v2/aliases.mjs                 # regenerate aliases.json after a fold or cut in research/canon.md
```

The runbook's tool kit adds a data check, the Epoch record refresh, photo conversion, og.png and a live check.
`tests/` is v1-era. Only `tests/check-unlisted.mjs` still applies to v2.
