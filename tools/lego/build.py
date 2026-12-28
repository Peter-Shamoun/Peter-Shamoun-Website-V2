"""Build the site edition from the article in Peter-Shamoun/lego-permutations.

Tested with lego-permutations at 6dc0623. Run npm ci in that checkout, then use Node 24.12+ on PATH and run
python3 tools/lego/build.py /path/to/lego-permutations
The site keeps its own share metadata, cover and homepage icons.
"""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

here = Path(__file__).resolve().parent
site = here.parents[1] / 'static'
post = site / 'writing/lego'
src = Path(sys.argv[1]).resolve()
base = '/writing/lego/'

with TemporaryDirectory() as tmp:
    dist = Path(tmp)
    build = """
    import { build } from 'vite'
    await build({
      base: process.argv[1],
      build: {
        outDir: process.argv[2],
        copyPublicDir: false,
        rollupOptions: { input: 'article/index.html' }
      }
    })
    """
    subprocess.run(['node', '--input-type=module', '-e', build, base, tmp], cwd=src, check=True)
    page = (dist / 'article/index.html').read_text()
    page = page.replace(base + 'article/media/', base + 'media/')
    page = re.sub(r'<link rel="icon".*?<link rel="apple-touch-icon"[^>]*>',
                  lambda _: (here / 'head.html').read_text().strip(), page, flags=re.S)
    page = page.replace(base + 'licenses.txt', '/assets/licenses/lego.txt')
    page = page.replace('href="/licenses.txt"', 'href="/assets/licenses/lego.txt"')
    for folder in ('models', 'ldraw'):
        page = page.replace('"/' + folder + '/', '"' + base + folder + '/')
    page = page.replace('</body>', '''<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
<script defer src="/_vercel/insights/script.js"></script>
</body>''')
    assert 'rel="canonical"' in page and '/article/media/' not in page
    assert (dist / 'article/media/placements.svg').is_file()
    assert len(list((dist / 'models').glob('*.bin'))) == 67

    # The worker needs the original item indices to restart a cancelled build.
    for path in (src / 'public/models').glob('*.json'):
        data = json.loads(path.read_bytes())
        if not path.name.endswith('.build.json'):
            data = dict(id=data['id'], items=data['items'], placements=[[p[0]] for p in data['placements']])
        (dist / 'models' / path.name).write_text(json.dumps(data, separators=(',', ':')))
    for path in (src / 'public/models').glob('*.webp'):
        shutil.copy(path, dist / 'models')
    for folder in ('models', 'ldraw'):
        (dist / folder).mkdir(exist_ok=True)
        for path in (src / 'public' / folder).glob('*.txt'):
            shutil.copy(path, dist / folder)
    for folder in ('assets', 'models', 'ldraw'):
        shutil.copytree(dist / folder, post / folder, dirs_exist_ok=True)
        for old in (post / folder).iterdir():
            if old.is_file() and not (dist / folder / old.name).exists():
                old.unlink()
    for path in (dist / 'article/media').iterdir():
        if path.name in ('tray.jpg', 'tray-small.webp', 'placements.svg', 'aeroplane-box.webp'):
            shutil.copy(path, post / 'media')
    (site / 'assets/licenses').mkdir(parents=True, exist_ok=True)
    shutil.copy(src / 'public/licenses.txt', site / 'assets/licenses/lego.txt')
    shutil.copy(src / 'article/OFL.txt', site / 'assets/licenses/virgil.txt')
    (post / 'index.html').write_text(page)
