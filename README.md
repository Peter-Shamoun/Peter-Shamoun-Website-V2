# petershamoun.com

Plain static files. There is no framework and no build step: Vercel publishes `static/` as it is
(`vercel.json`), so a push to `main` is live in seconds.

```
static/
  index.html                 home page: intro and the index of projects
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

It writes `static/writing/my-slug/` and prints a project card for `static/index.html`, an entry for
`static/feed.xml` and a URL for `static/sitemap.xml`. Run it again with the same slug to refresh a post.

On the homepage, put the new card first in “Things I’ve made”. Use the `cover` class for a full-width
thumbnail and `intro` for the personal note under it.

**A history of AI** is an interactive article. Run `npm run build:article` in the timeline
project and copy its generated `dist/writing/history-of-ai/` folder to `static/writing/history-of-ai/`.
The earlier previews are local archives. Vercel redirects their public URLs to the article.
Keep those redirects when updating the article so old bookmarks and sharing cards still work.

## Notes

- `static/sw.js` unregisters the service worker that the old Gatsby site installed. Keep it.
- Photo and font credits are in `CREDITS.md`. The Gatsby site is in the git history before
  November 2026.
