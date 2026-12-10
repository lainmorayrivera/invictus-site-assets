"""Add Don's new Substack posts and YouTube uploads to the Insights CMS collection. Every page that shows Insights
reads that one collection: the Media & Insights archive, the homepage "Latest thinking", the Newsletter tab's
Substack feed and the podcast band. So one import fills all of them, and nobody has to touch Webflow.

Runs hourly from .github/workflows/sync-feeds.yml. Needs one secret, WEBFLOW_TOKEN: a Webflow site API token for the
live site with CMS read and write access (Site settings > Apps & integrations > API access).

    python tools/sync_feeds.py              # create the missing items (see PUBLISH below)
    python tools/sync_feeds.py --dry-run    # only list what it would create (no token needed)

PUBLISH (env var): "live" (default) creates items straight on the live site; "staged" creates them unpublished,
so they appear at the next site publish, after a review.

Each item is keyed by its Source ID ("substack:<postId>" / "youtube:<videoId>"), the same keys the first import
used, so nothing is added twice and items edited by hand in Webflow are left alone.

LinkedIn has no public feed for page or personal posts (its API needs an approved Community Management app), so
LinkedIn items are still added by hand in the CMS with Source = LinkedIn."""
import html, json, os, re, sys, urllib.error, urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

SUBSTACK = "https://donrogers13.substack.com"
CHANNEL = "UCuUwWma81S5zo2Ya6WTQ8YQ"            # YouTube @DonRogers13
COLLECTION = "6ad74fea92b502da7d169723"         # Insights
TYPE = {"article": "ae5b72549966701b896e4a2ce7437a77", "video": "2522bb8c32d499525c757b0749fb1690"}
SOURCE = {"substack": "b68ba17979f2cc53734af6d52fe6f41a", "youtube": "92015b476c30b640c3761bc2a1daa6dc"}
API = "https://api.webflow.com/v2"
UA = {"User-Agent": "Mozilla/5.0 (InvictusSiteSync/1.1)"}
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015",
      "media": "http://search.yahoo.com/mrss/"}
WORDS_PER_MINUTE = 240                           # matches the reading times already in the CMS


def fetch(url, data=None, method=None, headers=None):
    req = urllib.request.Request(url, data=data, method=method, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.status, r.read()


def status(url):
    """HTTP status without following redirects (a Short answers 200 at /shorts/<id>; a normal video redirects)."""
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k): return None
    try:
        return urllib.request.build_opener(NoRedirect).open(urllib.request.Request(url, headers=UA), timeout=20).status
    except urllib.error.HTTPError as e:
        return e.code


# ---------------------------------------------------------------- sources: each returns a list of uniform dicts
def youtube():
    """The channel's latest uploads (YouTube's feed holds the newest 15)."""
    _, body = fetch(f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL}")
    out = []
    for e in ET.fromstring(body).findall("a:entry", NS):
        vid = e.find("yt:videoId", NS).text
        desc = e.find("media:group/media:description", NS)
        out.append({
            "source": "youtube", "key": f"youtube:{vid}", "id": vid, "kind": "video",
            "title": html.unescape(e.find("a:title", NS).text or "").strip(),
            "date": e.find("a:published", NS).text[:10],
            "summary": summary((desc.text or "") if desc is not None else ""),
            "url": f"https://www.youtube.com/watch?v={vid}",
            "image": thumbnail(vid),
            "short": status(f"https://www.youtube.com/shorts/{vid}") == 200,
            "paid": False, "minutes": None, "slug": None,
        })
    return out


def substack():
    """Substack's archive API has post IDs and word counts. Substack's bot protection answers 403 to cloud servers,
    GitHub's included (the API, the RSS feed and the sitemap all fail there; checked 3 Dec 2026), so fall back to
    the RSS feed, and then to rss2json.com, a public relay that reads the same public feed for us."""
    for name, pull in (("API", substack_api), ("RSS feed", substack_rss), ("rss2json relay", substack_relay)):
        try:
            posts = pull()
            if name != "API":
                print(f"  substack: using the {name}")
            return posts
        except Exception as e:
            print(f"  substack {name} unavailable ({e})")
    raise RuntimeError("every Substack route failed")


def feed_entry(url, title, date, description, content, image, logo):
    """One post from either RSS route. RSS has no post ID, so the key is the slug (dedupe also checks slugs, so a
    post imported by any route is never added twice)."""
    slug = url.rstrip("/").rsplit("/p/", 1)[-1]
    words = len(re.sub(r"<[^>]+>", " ", content or "").split())
    if image and logo and logo in image:       # posts without a cover carry the publication logo instead
        image = None
    if image and "/https%3A%2F%2F" in image:   # substackcdn fetch URL -> the original image
        image = urllib.request.unquote(image[image.find("https%3A"):])
    return {
        "source": "substack", "key": f"substack:{slug}", "id": slug, "kind": "article",
        "title": html.unescape(title or "").strip(), "date": date,
        "summary": summary(html.unescape(description or "")),
        "url": url, "image": image or None, "short": False, "paid": False,
        "minutes": max(1, round(words / WORDS_PER_MINUTE)) if words > 50 else None,
        "slug": slug,
    }


def logo_id(url):
    m = re.search(r"images%2F([0-9a-f-]{36})", url or "")
    return m.group(1) if m else None


def substack_rss():
    _, body = fetch(f"{SUBSTACK}/feed")
    root = ET.fromstring(body)
    logo = logo_id(root.findtext("channel/image/url"))
    out = []
    for e in root.findall("channel/item"):
        enc = e.find("enclosure")
        img = enc.get("url") if enc is not None and (enc.get("type") or "").startswith("image") else None
        out.append(feed_entry(
            (e.findtext("link") or "").strip(), e.findtext("title"),
            parsedate_to_datetime(e.findtext("pubDate")).strftime("%Y-%m-%d"), e.findtext("description"),
            e.findtext("{http://purl.org/rss/1.0/modules/content/}encoded"), img, logo))
    return out


def substack_relay():
    _, body = fetch("https://api.rss2json.com/v1/api.json?rss_url=" + urllib.request.quote(f"{SUBSTACK}/feed", safe=""))
    data = json.loads(body)
    if data.get("status") != "ok":
        raise RuntimeError(data.get("message") or "relay error")
    logo = logo_id((data.get("feed") or {}).get("image"))
    return [feed_entry(i["link"], i.get("title"), (i.get("pubDate") or "")[:10], i.get("description"),
                       i.get("content"), (i.get("enclosure") or {}).get("link") or i.get("thumbnail"), logo)
            for i in data.get("items", [])]


def substack_api():
    """The newest 20 posts from Substack's public archive API. It pages with a cursor now and rejects `offset`;
    one page is plenty for an hourly check."""
    out = []
    _, body = fetch(f"{SUBSTACK}/api/v1/archive?sort=new&limit=20")
    page = json.loads(body)
    for p in (page.get("posts", []) if isinstance(page, dict) else page):
        words = p.get("wordcount") or 0
        out.append({
            "source": "substack", "key": f"substack:{p['id']}", "id": str(p["id"]), "kind": "article",
            "title": (p.get("title") or "").strip(),
            "date": (p.get("post_date") or "")[:10],
            # The subtitle is what the existing Substack cards use; fall back to the description.
            "summary": summary(p.get("subtitle") or p.get("description") or ""),
            "url": p.get("canonical_url") or f"{SUBSTACK}/p/{p['slug']}",
            "image": p.get("cover_image") or None,   # none -> the site's navy card with a matched photo
            "short": False,
            "paid": p.get("audience") not in (None, "everyone"),
            "minutes": max(1, round(words / WORDS_PER_MINUTE)) if words else None,
            "slug": p.get("slug"),
        })
    return out


# Left out on purpose in the 3 Nov import: the official trailer (it has its own spot on the Book page) and a Short
# titled only with a date. Kept here so the hourly run doesn't bring them back.
SKIP = {"youtube:hpls-vZ-sro", "youtube:m1NCB4x_Eww"}


def should_import(item):
    """Decide whether a new upload or post belongs on the website.
    `item` has: source ("substack"/"youtube"), kind, title, date, summary, short (YouTube Shorts), paid (Substack
    posts not open to everyone), minutes, url. Return True to add it to the Insights collection."""
    title = (item["title"] or "").strip()
    if not title:
        return False
    # A title that is only a date (e.g. "12/3/2026", "Dec 3, 2026") gives a card nothing to say; the 3 Nov import
    # left out a Short like this by hand.
    if re.fullmatch(r"(?i)[\d\s/.,\-]*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?)?[\d\s/.,\-]*",
                    title) and re.search(r"\d", title):
        return False
    # Paid posts would send visitors from the site straight into a paywall.
    if item["paid"]:
        return False
    # Shorts stay: the first import kept the titled ones, and the archive's video filter shows them.
    return True


# ---------------------------------------------------------------- shaping
def summary(text, limit=220):
    """The opening paragraph, cut at a word boundary to fit the card."""
    first = next((p.strip() for p in re.split(r"\n\s*\n", text or "") if p.strip()), "")
    first = re.sub(r"\s+", " ", first)
    if len(first) <= limit:
        return first or None
    return first[:limit].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def slugify(item):
    if item["slug"]:                     # Substack slugs are already clean and match the earlier import
        return item["slug"][:80]
    s = re.sub(r"[^a-z0-9]+", "-", item["title"].lower()).strip("-")[:60].rstrip("-")
    return f"{s or 'video'}-{item['id'].lower().replace('_', '-')[:6]}-video"


def thumbnail(vid):
    big = f"https://i.ytimg.com/vi/{vid}/maxresdefault.jpg"
    return big if status(big) == 200 else f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"


def field_data(item):
    data = {
        "name": item["title"], "slug": slugify(item),
        "type": TYPE[item["kind"]], "source": SOURCE[item["source"]], "date": item["date"] + "T12:00:00.000Z",
        "summary": item["summary"], "external-url": item["url"], "source-id": item["key"],
    }
    if item["image"]:
        data["image"] = {"url": item["image"]}
    if item["minutes"]:
        data["minutes"] = item["minutes"]
    return data


# ---------------------------------------------------------------- Webflow
def webflow(path, token, payload=None, method="GET"):
    data = json.dumps(payload).encode() if payload is not None else None
    _, body = fetch(API + path, data=data, method=method, headers={
        "Authorization": f"Bearer {token}", "accept": "application/json", "content-type": "application/json"})
    return json.loads(body or b"{}")


def existing(token):
    """Source IDs and slugs already in the collection (drafts and archived items included)."""
    ids, slugs, offset = set(), set(), 0
    while True:
        page = webflow(f"/collections/{COLLECTION}/items?limit=100&offset={offset}", token)
        for it in page.get("items", []):
            fd = it.get("fieldData") or {}
            if fd.get("source-id"): ids.add(fd["source-id"])
            if fd.get("slug"): slugs.add(fd["slug"])
        offset += 100
        if offset >= page.get("pagination", {}).get("total", 0):
            return ids, slugs


def main():
    dry = "--dry-run" in sys.argv
    live = os.environ.get("PUBLISH", "live").lower() != "staged"
    token = os.environ.get("WEBFLOW_TOKEN")
    if not dry and not token:
        sys.exit("WEBFLOW_TOKEN is not set")
    have, slugs = existing(token) if token else (set(), set())

    found, failed = [], []
    for name, pull in (("substack", substack), ("youtube", youtube)):
        try:
            found += pull()
        except Exception as e:           # one source being down must not block the other
            failed.append(name)
            print(f"! {name} feed failed: {e}")
    new = [i for i in found if i["key"] not in have and i["key"] not in SKIP
           and not (i["source"] == "substack" and i["slug"] in slugs)   # same post, imported under another key
           and should_import(i)]
    new.sort(key=lambda i: i["date"])    # oldest first, so the newest ends up newest in the CMS too

    for i in new:
        fd = field_data(i)
        if fd["slug"] in slugs:          # a hand-made video item already uses this slug
            fd["slug"] = f"{fd['slug']}-{i['id'][-6:].lower()}"
        slugs.add(fd["slug"])
        print(("WOULD ADD " if dry else "ADD ") + f"{i['date']} {i['key']} {'(Short) ' if i['short'] else ''}{i['title']}")
        if dry:
            print("   ", json.dumps(fd, ensure_ascii=False))
        else:
            path = f"/collections/{COLLECTION}/items" + ("/live" if live else "")
            webflow(path, token, {"isDraft": False, "isArchived": False, "fieldData": fd}, "POST")
    print(f"{len(new)} new item(s){' (staged for the next publish)' if new and not live and not dry else ''}")
    if failed and not found:
        sys.exit(1)                      # both feeds down: fail the run so GitHub emails the owner


if __name__ == "__main__":
    main()
