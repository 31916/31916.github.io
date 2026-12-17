from pathlib import Path
import runpy
import struct
import unittest


ROOT = Path(__file__).resolve().parents[1]
BUILDER = runpy.run_path(str(ROOT / "tools/build-pages.py"))
IMAGE = "assets/art/portfolio-share.png"


class PortfolioSharingTests(unittest.TestCase):
    def test_localized_portfolio_pages_expose_a_large_raster_card(self):
        for language in ("ja", "en", "de"):
            for route in BUILDER["LOCALIZED_ROUTES"]:
                with self.subTest(language=language, route=route):
                    source = (ROOT / "site" / (route.lstrip("/") + "index.html")).read_bytes()
                    rendered = BUILDER["render_public_html"](source, language=language).decode()
                    page = BUILDER["PageMetadata"]()
                    page.feed(rendered)
                    self.assertEqual(page.meta["og:image"], "https://31916.ch/" + IMAGE)
                    self.assertEqual(page.meta["og:image:type"], "image/png")
                    self.assertEqual((page.meta["og:image:width"], page.meta["og:image:height"]), ("1200", "630"))
                    self.assertEqual(page.meta["twitter:card"], "summary_large_image")
                    for name in ("title", "image", "image:alt"):
                        self.assertEqual(page.meta["twitter:" + name], page.meta["og:" + name])
                    if page.meta.get("og:description"):
                        self.assertEqual(page.meta["twitter:description"], page.meta["og:description"])
                    self.assertEqual(BUILDER["portfolio_share_metadata"](rendered), rendered)

    def test_image_dimensions_match_metadata_and_are_included_in_publication(self):
        content = (ROOT / "site" / IMAGE).read_bytes()
        self.assertEqual(content[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack(">II", content[16:24]), (1200, 630))
        self.assertIn(IMAGE, BUILDER["PUBLIC"])

    def test_metadata_keeps_page_bodies_and_existing_article_artwork(self):
        for route in BUILDER["LOCALIZED_ROUTES"]:
            source = (ROOT / "site" / (route.lstrip("/") + "index.html")).read_text()
            enhanced = BUILDER["portfolio_share_metadata"](source)
            self.assertEqual(enhanced.split("</head>", 1)[1], source.split("</head>", 1)[1])
        for name in ("posts/toeic-600-to-800/index.html", "posts/discord-role-bot/index.html",
                     "google-forms-profile/index.html", "space/index.html", "IdeaDesigns/index.html"):
            source = (ROOT / "site" / name).read_text()
            self.assertEqual(BUILDER["portfolio_share_metadata"](source), source)
