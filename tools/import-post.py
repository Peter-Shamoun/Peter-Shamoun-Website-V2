#!/usr/bin/env python3
"""Turn a single-file post (HTML with images and video embedded as base64) into a post folder.

    python3 tools/import-post.py ~/Desktop/checkm8-chat/blog.html checkm8-chat --date 2026-11

Writes static/writing/<slug>/index.html and static/writing/<slug>/media/*. The source needs a
<title> and an <article>; its own <style> blocks are dropped, because every post uses the site's
stylesheets. Run it again after editing the source to refresh the post.

This runs on your machine when you write, not on deploy. The site has no build step.
Afterwards add the post to static/index.html, static/feed.xml and static/sitemap.xml (the script
prints the lines to paste).
"""
import argparse
import base64
import html
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://petershamoun.com"
AUTHOR = "Peter Shamoun"
EXT = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4"}

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · {author}</title>
<meta name="description" content="{description}">
<meta name="author" content="{author}">
<meta name="theme-color" content="#d9f3f8">
<link rel="canonical" href="{url}">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="alternate" type="application/atom+xml" title="{author} · Things I’ve made" href="/feed.xml">
<meta property="og:site_name" content="{author}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:type" content="article">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{image}">
<meta property="article:published_time" content="{date}">
<meta property="article:author" content="{author}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/open-sans-latin-400-normal.woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/post.css">
<script type="application/ld+json">
{jsonld}
</script>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header class="site-bar">
  <div class="mast"><a href="/"><span class="orb" aria-hidden="true"></span>{author}</a></div>
</header>

<main class="post" id="content">
<article class="sheet glass">
{article}
  <footer class="post-end">
    <a href="/">&larr; Back to the homepage</a>
  </footer>
</article>
</main>

<!-- Vercel Web Analytics: cookieless page views. -->
<script>window.va = window.va || function () {{ (window.vaq = window.vaq || []).push(arguments); }};</script>
<script defer src="/_vercel/insights/script.js"></script>
</body>
</html>
"""


def size_of(path):
    """Pixel size of an image or video, or None when no tool can read it."""
    if path.suffix == ".mp4":
        if not shutil.which("ffprobe"):
            return None
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
             "stream=width,height:stream_side_data=rotation", "-of", "json", str(path)],
            capture_output=True, text=True).stdout
        stream = json.loads(out)["streams"][0]
        w, h = stream["width"], stream["height"]
        rotation = next((abs(int(d.get("rotation", 0))) for d in stream.get("side_data_list", [])), 0)
        return (h, w) if rotation in (90, 270) else (w, h)
    if not shutil.which("sips"):
        return None
    out = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(path)],
                         capture_output=True, text=True).stdout
    w, h = re.search(r"pixelWidth: (\d+)", out), re.search(r"pixelHeight: (\d+)", out)
    return (int(w.group(1)), int(h.group(1))) if w and h else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source", type=Path, help="single-file HTML post")
    ap.add_argument("slug", help="folder name under static/writing/, e.g. checkm8-chat")
    ap.add_argument("--date", required=True, help="publication date, YYYY-MM or YYYY-MM-DD")
    ap.add_argument("--description", help="one sentence for search results and link previews "
                                          "(default: the start of the first paragraph)")
    args = ap.parse_args()

    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", args.slug):
        sys.exit("slug must be lowercase letters, digits and single hyphens")
    if not re.fullmatch(r"\d{4}-\d{2}(-\d{2})?", args.date):
        sys.exit("--date must be YYYY-MM or YYYY-MM-DD")

    src = args.source.expanduser().read_text(encoding="utf-8")
    title = re.search(r"<title>(.*?)</title>", src, re.S)
    article = re.search(r"<article[^>]*>(.*)</article>", src, re.S)
    if not title or not article:
        sys.exit("the source needs a <title> and an <article>")
    title, body = html.unescape(title.group(1).strip()), article.group(1).rstrip()

    out_dir = ROOT / "static" / "writing" / args.slug
    media = out_dir / "media"
    if media.exists():
        shutil.rmtree(media)
    media.mkdir(parents=True)

    count = 0
    first_image = None

    def extract(match):
        """Write one embedded file to media/ and return its relative path."""
        nonlocal count, first_image
        mime, data = match.group(1), match.group(2)
        if mime not in EXT:
            sys.exit(f"unsupported embedded type: {mime}")
        count += 1
        name = f"{count:02d}.{EXT[mime]}"
        (media / name).write_bytes(base64.b64decode(data))
        if first_image is None and mime.startswith("image/"):
            first_image = name
        return f"media/{name}"

    body = re.sub(r"data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)", extract, body)

    def dimension(match):
        """Give an <img> or <video> its pixel size, lazy loading, and a class for portrait media."""
        tag, attrs = match.group(1), match.group(2)
        ref = re.search(r'(?:src|poster)="(media/[^"]+)"', attrs)
        inner = re.search(r'<source[^>]*src="(media/[^"]+)"', match.group(0))
        target = inner.group(1) if tag == "video" and inner else (ref.group(1) if ref else None)
        size = size_of(out_dir / target) if target else None
        extra = ""
        if size:
            extra += f' width="{size[0]}" height="{size[1]}"'
            if size[1] > size[0]:
                extra += ' class="tall"'
        if tag == "img":
            extra += ' loading="lazy" decoding="async"'
        return f"<{tag}{attrs}{extra}>" + match.group(3)

    body = re.sub(r"<(img|video)\b([^>]*)>((?:\s*<source[^>]*>)?)", dimension, body)

    text = re.sub(r"<[^>]+>", "", re.search(r"<p(?![^>]*class)[^>]*>(.*?)</p>", body, re.S).group(1))
    description = args.description or html.unescape(re.sub(r"\s+", " ", text)).strip()
    if len(description) > 160:
        description = description[:157].rsplit(" ", 1)[0].rstrip(",.;:") + "…"

    url = f"{SITE}/writing/{args.slug}/"
    image = f"{url}media/{first_image}" if first_image else f"{SITE}/og.jpg"
    jsonld = json.dumps({
        "@context": "https://schema.org", "@type": "BlogPosting", "headline": title,
        "description": description, "datePublished": args.date, "image": image, "url": url,
        "mainEntityOfPage": url, "author": {"@type": "Person", "name": AUTHOR, "url": SITE + "/"},
    }, ensure_ascii=False)

    esc = lambda s: html.escape(s, quote=True)
    (out_dir / "index.html").write_text(PAGE.format(
        title=esc(title), author=AUTHOR, description=esc(description), url=url, image=image,
        date=args.date, jsonld=jsonld, article=body), encoding="utf-8")

    when = datetime.strptime(args.date[:7], "%Y-%m")
    stamp = (args.date if len(args.date) == 10 else args.date + "-01") + "T00:00:00Z"
    print(f"wrote {out_dir.relative_to(ROOT)}/index.html and {count} media files\n")
    print("Add a card to the projects section in static/index.html:\n")
    print(f'    <a class="card" data-rough="box" href="/writing/{args.slug}/">\n'
          f'      <span class="title">{esc(title)}</span>\n'
          f'      <time datetime="{args.date}">{when:%B %Y}</time>')
    if first_image:
        print(f'      <img class="cover" src="/writing/{args.slug}/media/{first_image}" alt="">')
    print(f'      <span class="intro">{esc(description)}</span>\n    </a>\n')
    print("Add to static/feed.xml (and bump the feed's <updated>):\n")
    print(f"  <entry>\n    <title>{esc(title)}</title>\n    <link href=\"{url}\"/>\n    <id>{url}</id>\n"
          f"    <published>{stamp}</published>\n    <updated>{stamp}</updated>\n"
          f"    <summary>{esc(description)}</summary>\n  </entry>\n")
    print(f"Add to static/sitemap.xml:\n\n  <url><loc>{url}</loc></url>")


if __name__ == "__main__":
    main()
