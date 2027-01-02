"""Published catalog entries must be discoverable without changing page content."""

from copy import deepcopy
from html.parser import HTMLParser
from pathlib import Path
import json
import runpy
import unittest
import xml.etree.ElementTree as ET


SITE = Path(__file__).resolve().parents[1] / "site"
BUILDER = runpy.run_path(str(SITE.parent / "tools/build-pages.py"))


class Schemas(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.active = False
        self.items = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        if tag == "script":
            self.active = dict(attrs).get("type") == "application/ld+json"

    def handle_endtag(self, tag):
        if tag == "script":
            self.active = False

    def handle_data(self, data):
        if self.active:
            self.items.append(json.loads(data))


class SearchMetadataTest(unittest.TestCase):
    def test_sitemap_includes_posts_and_projects_without_redirects_or_fragments(self):
        xml = ET.fromstring(BUILDER["sitemap"]())
        urls = [node.text for node in xml.findall("{*}url/{*}loc")]
        self.assertEqual(len(urls), len(set(urls)))
        for entry in BUILDER["load_projects"]()["projects"]:
            self.assertIn("https://31916.ch" + entry["href"], urls)
        self.assertIn("https://31916.ch/posts/", urls)
        self.assertNotIn("https://31916.ch/about/", urls)
        self.assertNotIn("https://31916.ch/404.html", urls)
        self.assertFalse(any("#" in url or "IMELayoutRouter" in url for url in urls))

    def test_ime_download_metadata_matches_both_public_pages(self):
        sitemap = ET.fromstring(BUILDER["sitemap"]())
        urls = {node.text for node in sitemap.findall("{*}url/{*}loc")}
        for language, filename in (("ja", "index.html"), ("en", "en.html")):
            html = (SITE / "IMERayoutLouter" / filename).read_text(encoding="utf-8")
            page, = Schemas(html).items
            product = page["mainEntity"]
            self.assertEqual(page["inLanguage"], language)
            self.assertIn(page["url"], urls)
            self.assertEqual(product["@type"], "SoftwareApplication")
            self.assertEqual(product["name"], "IMERayoutLouter")
            download = product["downloadUrl"].removeprefix("https://31916.ch/")
            self.assertIn(f'href="/{download}" download', html)
            self.assertTrue((SITE / download).is_file())
            self.assertIn(product["softwareVersion"], Path(download).name)
            self.assertIn(f'href="{product["releaseNotes"]}"', html)

    def test_future_catalog_entry_is_discovered_without_a_manual_sitemap_edit(self):
        catalog = deepcopy(BUILDER["load_projects"]())
        entry = deepcopy(catalog["projects"][0])
        entry.update(id="future-post", href="/posts/future/")
        catalog["projects"].append(entry)
        self.assertIn(b"https://31916.ch/posts/future/", BUILDER["sitemap"](catalog))

    def test_articles_have_matching_schema_and_keep_the_same_body(self):
        for entry in BUILDER["load_projects"]()["projects"]:
            if not BUILDER["post_topics"](entry):
                continue
            path = entry["href"].strip("/") + "/index.html"
            source_path = BUILDER["PAGE_ALIASES"].get(path, path)
            source = (SITE / source_path).read_text()
            rendered = BUILDER["search_metadata"](source, BUILDER["load_projects"]())
            schema, = Schemas(rendered).items
            self.assertEqual(schema["@type"], "BlogPosting")
            self.assertEqual(schema["url"], "https://31916.ch" + entry["href"])
            self.assertEqual(schema["author"]["name"], "Harry / 31916")
            self.assertEqual(rendered.split("</head>", 1)[1], source.split("</head>", 1)[1])

    def test_noindex_pages_and_existing_schema_are_preserved(self):
        source = '<html><head><meta name="robots" content="noindex"><link rel="canonical" href="https://31916.ch/private/"></head><body>Private</body></html>'
        self.assertEqual(BUILDER["search_metadata"](source, BUILDER["load_projects"]()), source)
        source = (SITE / "IMERayoutLouter/index.html").read_text()
        self.assertEqual(BUILDER["search_metadata"](source, BUILDER["load_projects"]()), source)


if __name__ == "__main__":
    unittest.main()
