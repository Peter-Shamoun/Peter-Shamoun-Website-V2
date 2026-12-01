# petershamoun.com

Plain static files. There is no framework and no build step: Vercel publishes `static/` as it is
(`vercel.json`), so a push to `main` is live in seconds.

```
static/
  index.html                 home page: intro and the index of writings
  404.html
  assets/site.css            every page
  assets/post.css            posts only
  assets/sketch.js           draws the hand-drawn boxes, arrow and photo frames (uses assets/rough.js)
  assets/fonts, assets/img   Virgil (handwriting), the photos, icons
  writing/<slug>/index.html  one folder per post, with its media/ next to it
  feed.xml, sitemap.xml, robots.txt
tools/import-post.py         turns a single-file HTML post into a post folder
```

## Preview

```bash
python3 -m http.server 8374 --directory static
```

## Add a post

Write the post as one HTML file with a `<title>` and an `<article>` (images and video may be
embedded as base64). Then:

```bash
python3 tools/import-post.py path/to/post.html my-slug --date 2026-12 --description "One sentence."
```

It writes `static/writing/my-slug/` and prints three snippets to paste: the row for the Writings
list in `static/index.html`, the entry for `static/feed.xml`, and the line for
`static/sitemap.xml`. Run it again with the same slug to refresh a post after editing the source.

To feature a different post in the viewer on the home page, change the two images, the caption and
the links inside `<section class="viewer">` in `static/index.html`.

## Notes

- `static/sw.js` unregisters the service worker that the old Gatsby site installed. Keep it.
- `static/friendsgiving-5d7e892b4607/` is a private page; `vercel.json` marks it noindex.
- Photo and font credits are in `CREDITS.md`. The Gatsby site is in the git history before
  November 2026.
