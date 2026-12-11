"""Shared article URLs must expose usable titles and raster thumbnails."""

from html.parser import HTMLParser
from pathlib import Path
import runpy
import struct
import unittest
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
BUILDER = runpy.run_path(str(ROOT / "tools/build-pages.py"))
ARTICLES = {
    "google-forms-profile/index.html": "https://31916.ch/automation/",
    "posts/discord-role-bot/index.html": "https://31916.ch/posts/discord-role-bot/",
    "posts/toeic-600-to-800/index.html": "https://31916.ch/posts/toeic-600-to-800/",
}


class Metadata(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.tags = {}
        self.heading = []
        self.in_heading = False
        self.feed(source)

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        if tag == "meta":
            self.tags[attributes.get("property", attributes.get("name"))] = attributes.get("content")
        if tag == "h1":
            self.in_heading = True

    def handle_endtag(self, tag):
        if tag == "h1":
            self.in_heading = False

    def handle_data(self, text):
        if self.in_heading:
            self.heading.append(text)


class ArticleMetadataTest(unittest.TestCase):
    def test_each_canonical_article_has_a_title_and_published_png_card(self):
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
                self.assertIn(name, BUILDER["PUBLIC"])
                data = (SITE / name).read_bytes()
                self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual(struct.unpack(">II", data[16:24]), (1200, 630))
                self.assertEqual((tags["og:image:width"], tags["og:image:height"]), ("1200", "630"))


if __name__ == "__main__":
    unittest.main()
