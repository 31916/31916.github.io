"""Shared article URLs must expose usable titles and raster thumbnails."""

from html.parser import HTMLParser
from pathlib import Path
import runpy
import json
import subprocess
import unittest
from copy import deepcopy
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
BUILDER = runpy.run_path(str(ROOT / "tools/build-pages.py"))
ARTICLES = {
    "google-forms-profile/index.html": "https://31916.ch/automation/",
    "posts/discord-role-bot/index.html": "https://31916.ch/posts/discord-role-bot/",
    "posts/toeic-600-to-800/index.html": "https://31916.ch/posts/toeic-600-to-800/",
}

for item in BUILDER["load_projects"]()["projects"]:
    if item.get("topic") or item.get("topics"):
        path = urlsplit(item["href"]).path.lstrip("/") + "index.html"
        source = BUILDER["PAGE_ALIASES"].get(path, path)
        if (SITE / source).is_file():
            ARTICLES[source] = "https://31916.ch" + item["href"]


class Metadata(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.tags = {}
        self.heading = []
        self.in_heading = False
        self.share_buttons = []
        self.feed(source)

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        if tag == "meta":
            self.tags[attributes.get("property", attributes.get("name"))] = attributes.get("content")
        if tag == "h1":
            self.in_heading = True
        if tag == "button" and "data-article-share" in attributes:
            self.share_buttons.append(attributes)

    def handle_endtag(self, tag):
        if tag == "h1":
            self.in_heading = False

    def handle_data(self, text):
        if self.in_heading:
            self.heading.append(text)


class ArticleMetadataTest(unittest.TestCase):
    def test_listing_and_article_share_one_last_edited_date(self):
        catalog = deepcopy(BUILDER["load_projects"]())
        posts = [post for post in catalog["projects"] if BUILDER["post_topics"](post)]
        posts[0]["lastEdited"] = "2027-01-02"
        listing = BUILDER["render_post_list"](catalog)
        for post in posts:
            with self.subTest(article=post["href"]):
                updated = BUILDER["render_post_updated"](post)
                self.assertIn(updated, listing)
                self.assertIn(f'datetime="{post["lastEdited"]}"', updated)
                filename = next(name for name, canonical in ARTICLES.items() if canonical == "https://31916.ch" + post["href"])
                source = (SITE / filename).read_bytes()
                rendered = BUILDER["render_public_html"](source, projects=catalog).decode()
                self.assertIn(updated, rendered)
                self.assertEqual(rendered.count('class="post-updated"'), 1)
                self.assertIn(f'"dateModified":"{post["lastEdited"]}"', rendered)

    def test_listing_and_article_use_the_same_share_title_url_and_thumbnail(self):
        cards = Metadata(BUILDER["render_post_list"](BUILDER["load_projects"]()))
        sources = {canonical: filename for filename, canonical in ARTICLES.items()}
        self.assertTrue(cards.share_buttons)
        for button in cards.share_buttons:
            canonical = button["data-share-url"]
            with self.subTest(article=canonical):
                filename = sources[canonical]
                page = Metadata(BUILDER["render_public_html"]((SITE / filename).read_bytes()).decode())
                for attribute, meta in (
                    ("data-share-title", "og:title"),
                    ("data-share-url", "og:url"),
                    ("data-share-image", "og:image"),
                    ("data-share-image-alt", "og:image:alt"),
                ):
                    self.assertEqual(button[attribute], page.tags[meta])

    def test_each_canonical_article_has_a_title_and_published_raster_card(self):
        for filename, canonical in ARTICLES.items():
            with self.subTest(article=filename):
                page = Metadata(BUILDER["render_public_html"]((SITE / filename).read_bytes()).decode())
                tags = page.tags
                self.assertEqual(tags["og:url"], canonical)
                self.assertEqual(tags["og:title"], "".join(page.heading).strip())
                self.assertEqual(tags["twitter:card"], "summary_large_image")
                self.assertEqual(tags["twitter:title"], tags["og:title"])
                self.assertEqual(tags["twitter:image"], tags["og:image"])
                self.assertTrue(tags["og:image:alt"])
                image = urlsplit(tags["og:image"])
                self.assertEqual((image.scheme, image.netloc), ("https", "31916.ch"))
                name = image.path.lstrip("/")
                self.assertIn(name, set(BUILDER["PUBLIC"]) | {item["image"]["src"].lstrip("/") for item in BUILDER["load_projects"]()["projects"]})
                result = subprocess.run(["node", "--input-type=module", "-e", "import { imageSize } from 'image-size'; import {readFileSync} from 'node:fs'; console.log(JSON.stringify(imageSize(readFileSync(process.argv[1]))));", str(SITE / name)], capture_output=True, text=True, check=True)
                size = json.loads(result.stdout)
                self.assertIn(size["type"], ("png", "jpg", "webp"))
                self.assertEqual((tags["og:image:width"], tags["og:image:height"]), (str(size["width"]), str(size["height"])))


if __name__ == "__main__":
    unittest.main()
