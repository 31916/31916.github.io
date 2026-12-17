from pathlib import Path
import json
import runpy
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[1]
BUILDER = runpy.run_path(str(ROOT / "tools/build-pages.py"))


class PortfolioSharingTests(unittest.TestCase):
    def test_localized_portfolio_pages_expose_a_large_raster_card(self):
        for language in ("ja", "en", "de"):
            for route in BUILDER["LOCALIZED_ROUTES"]:
                with self.subTest(language=language, route=route):
                    source = (ROOT / "site" / (route.lstrip("/") + "index.html")).read_bytes()
                    rendered = BUILDER["render_public_html"](source, language=language).decode()
                    page = BUILDER["PageMetadata"]()
                    page.feed(rendered)
                    self.assertEqual(page.meta["og:image"], f"https://31916.ch/assets/art/portfolio-home-{language}.jpg")
                    self.assertEqual(page.meta["og:image:type"], "image/jpeg")
                    self.assertEqual((page.meta["og:image:width"], page.meta["og:image:height"]), ("1200", "630"))
                    self.assertEqual(page.meta["twitter:card"], "summary_large_image")
                    for name in ("title", "image", "image:alt"):
                        self.assertEqual(page.meta["twitter:" + name], page.meta["og:" + name])
                    if page.meta.get("og:description"):
                        self.assertEqual(page.meta["twitter:description"], page.meta["og:description"])
                    self.assertEqual(BUILDER["portfolio_share_metadata"](rendered), rendered)

    def test_image_dimensions_match_metadata_and_are_included_in_publication(self):
        for language in ("ja", "en", "de"):
            image = f"assets/art/portfolio-home-{language}.jpg"
            size = json.loads(subprocess.check_output([
                "node", "-e", "const fs=require('node:fs');const {imageSize}=require('image-size');console.log(JSON.stringify(imageSize(fs.readFileSync(process.argv[1]))));",
                str(ROOT / "site" / image),
            ], cwd=ROOT))
            self.assertEqual((size["width"], size["height"], size["type"]), (1200, 630, "jpg"))
            self.assertIn(image, BUILDER["PUBLIC"])

    def test_uranus_view_shares_its_existing_screenshot_as_a_large_card(self):
        source = (ROOT / "site/space/index.html").read_bytes()
        page = BUILDER["PageMetadata"]()
        page.feed(BUILDER["render_public_html"](source).decode())
        self.assertEqual(page.canonical, "https://31916.ch/space/")
        self.assertEqual(page.meta["og:image"], "https://31916.ch/assets/art/uranus-portfolio.jpg")
        self.assertEqual(page.meta["og:image:type"], "image/jpeg")
        self.assertEqual((page.meta["og:image:width"], page.meta["og:image:height"]), ("1200", "630"))
        self.assertEqual(page.meta["twitter:card"], "summary_large_image")
        for name in ("title", "description", "image", "image:alt"):
            self.assertEqual(page.meta["twitter:" + name], page.meta["og:" + name])
        artwork = next(project["image"]["src"] for project in BUILDER["load_projects"]()["projects"]
                       if project["id"] == "uranus-portfolio")
        self.assertEqual(page.meta["og:image"], "https://31916.ch" + artwork)
        size = json.loads(subprocess.check_output([
            "node", "-e", "const fs=require('node:fs');const {imageSize}=require('image-size');console.log(JSON.stringify(imageSize(fs.readFileSync(process.argv[1]))));",
            str(ROOT / "site" / artwork.lstrip("/")),
        ], cwd=ROOT))
        self.assertEqual((size["width"], size["height"], size["type"]), (1200, 630, "jpg"))

    def test_metadata_keeps_page_bodies_and_existing_article_artwork(self):
        for route in BUILDER["LOCALIZED_ROUTES"]:
            source = (ROOT / "site" / (route.lstrip("/") + "index.html")).read_text()
            enhanced = BUILDER["portfolio_share_metadata"](source)
            self.assertEqual(enhanced.split("</head>", 1)[1], source.split("</head>", 1)[1])
        for name in ("posts/toeic-600-to-800/index.html", "posts/discord-role-bot/index.html",
                     "google-forms-profile/index.html", "space/index.html", "IdeaDesigns/index.html"):
            source = (ROOT / "site" / name).read_text()
            self.assertEqual(BUILDER["portfolio_share_metadata"](source), source)
