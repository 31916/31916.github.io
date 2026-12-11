"""Language-specific search pages must work before JavaScript runs."""

from html.parser import HTMLParser
import json
from pathlib import Path
import runpy
import unittest
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
BUILDER = runpy.run_path(str(ROOT / "tools/build-pages.py"))


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.alternates = {}
        self.alternate_count = 0
        self.hrefs = []
        self.body_text = []
        self.body = False
        self.script_type = None
        self.schemas = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "body":
            self.body = True
        if tag == "script":
            self.script_type = attrs.get("type", "script")
        if tag == "link" and attrs.get("rel") == "alternate":
            self.alternates[attrs["hreflang"]] = attrs["href"]
            self.alternate_count += 1
        if tag == "a":
            self.hrefs.append(attrs.get("href"))

    def handle_endtag(self, tag):
        if tag == "body":
            self.body = False
        if tag == "script":
            self.script_type = None

    def handle_data(self, value):
        if self.script_type == "application/ld+json":
            self.schemas.append(json.loads(value))
        elif self.body and not self.script_type:
            self.body_text.append(value)


def render(filename, language="ja"):
    return BUILDER["render_public_html"]((ROOT / "site" / filename).read_bytes(), language=language).decode()


class LocalizedPagesTest(unittest.TestCase):
    def test_each_language_has_a_self_canonical_and_reciprocal_alternates(self):
        for route in BUILDER["LOCALIZED_ROUTES"]:
            expected = {"ja": "https://31916.ch" + route,
                        "en": "https://31916.ch/en" + route,
                        "de": "https://31916.ch/de" + route,
                        "x-default": "https://31916.ch" + route}
            for language in ("ja", "en", "de"):
                with self.subTest(route=route, language=language):
                    source = render(route.lstrip("/") + "index.html", language)
                    page = Page(source)
                    metadata = BUILDER["PageMetadata"]()
                    metadata.feed(source)
                    self.assertEqual(page.alternates, expected)
                    self.assertEqual(page.alternate_count, len(expected))
                    self.assertEqual(metadata.language, language)
                    self.assertEqual(metadata.canonical, expected[language])
                    schema, = page.schemas
                    self.assertEqual(schema["url"], expected[language])
                    self.assertEqual(schema["inLanguage"], language)

    def test_translated_introduction_and_links_exist_without_javascript(self):
        messages = json.loads((ROOT / "site/assets/translations.json").read_text())
        introduction = "高専時代の学籍番号「31916」を活動名に、ソフトウェアを開発しています。"
        for language in ("en", "de"):
            page = Page(render("index.html", language))
            text = " ".join(" ".join(page.body_text).split())
            self.assertIn(messages[language][introduction], text)
            for route in ("projects", "posts", "resume", "hobbies"):
                self.assertIn(f"/{language}/{route}/", page.hrefs)
            posts = " ".join(Page(render("posts/index.html", language)).body_text)
            for post in BUILDER["load_projects"]()["projects"]:
                if post.get("language") == "ja":
                    self.assertIn(post["title"], posts)

    def test_generated_urls_are_listed_and_existing_product_pairs_match(self):
        sitemap = ET.fromstring(BUILDER["sitemap"]())
        urls = {element.text for element in sitemap.findall("{*}url/{*}loc")}
        for name in BUILDER["LOCALIZED_PAGES"]:
            self.assertIn("https://31916.ch/" + name.removesuffix("index.html"), urls)
        for files in (("IMELayoutRouter/index.html", "IMELayoutRouter/en.html"),
                      ("IdeaDesigns/index.html", "IdeaDesigns/ja.html")):
            first, second = [Page(render(filename)).alternates for filename in files]
            self.assertEqual(first, second)
            self.assertEqual(set(first), {"ja", "en", "x-default"})


if __name__ == "__main__":
    unittest.main()
