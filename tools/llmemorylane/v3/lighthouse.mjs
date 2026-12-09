// Lighthouse on the local v3 page: the v2 runner, pointed at /llmemorylane/v3/.
//   node tools/llmemorylane/v3/lighthouse.mjs
// Mobile and desktop presets, best of two runs; fails if performance, accessibility or best
// practices is under 95. SEO loses points for noindex on purpose.
process.env.LLML_PATH ??= process.env.LLML_V3_PATH ?? "v3/";
await import("../v2/lighthouse.mjs");
