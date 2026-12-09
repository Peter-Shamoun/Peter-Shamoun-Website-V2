# tests/: v1 only

This suite was written for v1, the slider that now lives at /llmemorylane/v1/. Most of it no longer applies to the page at /llmemorylane/ (v2, the map):

- `check-data.mjs` validates v1's schema. It fails on v2's `events.json` (no `blurb` field).
- `e2e.mjs`, `a11y.mjs`, `perf.mjs` and `run-all.sh` drive the old slider and hang or fail on v2.

**Still in use:** `check-unlisted.mjs`. It checks that the home page, `sitemap.xml` and `feed.xml` don't mention the page and that it keeps `noindex`:

```bash
node tools/llmemorylane/tests/check-unlisted.mjs
```

`node_modules/` here also provides axe-core and Lighthouse to the v2 tools.

For v2, use `tools/llmemorylane/v2/`: `datacheck.mjs`, `check.mjs`, `stress.mjs` and `lighthouse.mjs`. See `tools/llmemorylane/README.md` and the runbook it points to.
