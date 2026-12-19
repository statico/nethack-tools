#!/usr/bin/env python3
"""Stamp each page's last-updated date into its <head>, its footer and sitemap.xml.

A page's date is the newest git commit touching the page or the data and engine
files it loads (shared chrome like nav.js and smui.css doesn't count). If any of
those files has uncommitted changes, the date is today. Run it before committing
a change; `--check` exits 1 instead of writing if anything is stale.
"""
import datetime, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHARED = {"assets/nav.js", "assets/theme.js", "assets/icons.js"}


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def inputs(page):
    """The page plus every data/*.json and assets/*.js it loads, one level deep."""
    found, todo = {page}, [page]
    while todo:
        text = open(os.path.join(ROOT, todo.pop()), encoding="utf-8").read()
        for ref in re.findall(r"(?:data/[\w-]+\.json|assets/[\w-]+\.js)", text):
            if ref not in found and ref not in SHARED and os.path.exists(os.path.join(ROOT, ref)):
                found.add(ref)
                todo.append(ref)
    return sorted(found)


STAMP_RE = re.compile(r'<meta property="og:updated_time"[^>]*>|<time class="updated"[^>]*>[^<]*</time>(?: &middot; )?')


def real_change(diff):
    """True if a -U0 diff changes anything once this script's own stamps are stripped."""
    def lines(sign):
        out = (STAMP_RE.sub("", l[1:]).strip() for l in diff.splitlines()
               if l[:1] == sign and l[:3] != sign * 3)
        return sorted(l for l in out if l)
    return lines("-") != lines("+")


def updated(paths):
    # Stamps aren't edits: otherwise stamping a page would make its date today.
    if git("ls-files", "--others", "--exclude-standard", "--", *paths).strip() \
            or real_change(git("diff", "-U0", "HEAD", "--", *paths)):
        return datetime.date.today().isoformat()
    for line in git("log", "--format=%H %cs", "--", *paths).splitlines():
        sha, date = line.split()
        if real_change(git("show", "-U0", "--format=", sha, "--", *paths)):
            return date
    raise SystemExit(f"no history for {paths}")


def stamp_page(text, date):
    meta = f'<meta property="og:updated_time" content="{date}">'
    if "og:updated_time" in text:
        text = re.sub(r'<meta property="og:updated_time" content="[^"]*">', meta, text)
    else:
        text = text.replace('<link rel="icon"', meta + '\n<link rel="icon"', 1)
    stamp = f'<time class="updated" datetime="{date}">Updated {date}</time>'
    if 'class="updated"' in text:
        text = re.sub(r'<time class="updated" datetime="[^"]*">[^<]*</time>', stamp, text)
    else:
        text = re.sub(r'(<div class="meta-bar">\s*<span>)', r"\g<1>" + stamp + " &middot; ", text, count=1)
    assert text.count(meta) == 1 and text.count(stamp) == 1, "page is missing its icon link or footer meta-bar"
    return text


def main():
    check = "--check" in sys.argv
    pages = sorted(f for f in os.listdir(ROOT) if f.endswith(".html"))
    sitemap_path = os.path.join(ROOT, "sitemap.xml")
    sitemap = open(sitemap_path, encoding="utf-8").read()
    stale = []
    for page in pages:
        date = updated(inputs(page))
        path = os.path.join(ROOT, page)
        old = open(path, encoding="utf-8").read()
        new = stamp_page(old, date)
        assert stamp_page(new, date) == new  # idempotent
        if new != old:
            stale.append(page)
            if not check:
                open(path, "w", encoding="utf-8").write(new)
        slug = "" if page == "index.html" else page[:-5]
        loc = re.escape(f"<loc>https://nethack.statico.io/{slug}</loc>")
        sitemap, n = re.subn(rf"({loc}\s*<lastmod>)[^<]*", rf"\g<1>{date}", sitemap)
        assert n == 1, f"sitemap.xml has no entry for {page}"
        print(f"{date}  {page}")
    if sitemap != open(sitemap_path, encoding="utf-8").read():
        stale.append("sitemap.xml")
        if not check:
            open(sitemap_path, "w", encoding="utf-8").write(sitemap)
    if check and stale:
        sys.exit(f"stale dates: {', '.join(stale)} (run scripts/stamp-dates.py)")


if __name__ == "__main__":
    main()
