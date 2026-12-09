# LLMemoryLane tools

The maintenance runbook for /llmemorylane/ lives in the planning repo, not here:
`docs/RUNBOOK.md` in `Peter-Shamoun/LLMemoryLane` (branch `claude/magical-faraday-onim8v`;
`/home/user/LLMemoryLane/docs/RUNBOOK.md` in a build session). Read its sections 1 and 2 first. They cover where
everything lives and the hard rules: it stays unlisted with noindex, photos have free licences only, all prose is humanized, facts come
from primary sources, and stop changes go through the canon test.

The five most common commands, run from the repo root:

```bash
node tools/llmemorylane/v2/datacheck.mjs               # data rules for events.json, photos, drawings (2 s)
node tools/llmemorylane/v2/check.mjs                   # end-to-end checks of /llmemorylane/ (~4 min); also stress.mjs, lighthouse.mjs
python3 -I tools/llmemorylane/v2/records.py /tmp/llml-epoch.csv [--write]   # recompute `record` from Epoch AI's all_ai_models.csv
node tools/llmemorylane/roughen.mjs <id> [<id> ...]    # illus-src/<id>.svg -> static/llmemorylane/illus/<id>.svg
node tools/llmemorylane/v2/aliases.mjs                 # regenerate aliases.json after a fold or cut in research/canon.md
```

Also in `v2/`: `photo.py` (photo -> 1280/640 webp), `og.mjs` (regenerate og.png), `live.mjs` (check the live
page in Chromium; curl gets Vercel's 403 bot challenge). `tests/` is v1-only, apart from `tests/check-unlisted.mjs`.
