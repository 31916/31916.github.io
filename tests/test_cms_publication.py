"""CMS articles join the same static publication and search pipeline."""
import runpy
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

BUILDER = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'tools/build-pages.py'))

class CMSPublicationTest(TestCase):
    def test_only_regular_catalog_articles_are_discovered(self):
        entry = BUILDER['load_projects']()['projects'][0].copy()
        entry.update(id='example', href='/posts/example/')
        with TemporaryDirectory() as directory:
            root = Path(directory)
            article = root / 'posts/example/index.html'
            article.parent.mkdir(parents=True)
            article.write_text('<!doctype html><html><head><link rel="canonical" href="https://31916.ch/posts/example/"></head><body><main>Article</main></body></html>')
            catalog = {'projects': [{'href': '/posts/example/'}, {'href': '/posts/missing/'}, {'href': '/posts/../private/'}, {'href': 'https://example.com/'}]}
            globals_ = BUILDER['catalog_pages'].__globals__
            with patch.dict(globals_, ROOT=root):
                self.assertEqual(BUILDER['catalog_pages'](catalog), ('posts/example/index.html',))
                with patch.dict(globals_, PUBLIC=(), PAGE_ALIASES={}, LOCALIZED_PAGES={}):
                    self.assertIn(b'https://31916.ch/posts/example/', BUILDER['sitemap']({'projects': [entry]}))
                article.unlink()
                article.symlink_to(root / 'private.html')
                with self.assertRaises(ValueError):
                    BUILDER['catalog_pages'](catalog)

    def test_shared_services_are_added_once_to_real_pages_and_never_redirects(self):
        source = b'<html><head><link rel="canonical" href="https://31916.ch/example/"></head><body><main>Test</main></body></html>'
        page = BUILDER['render_public_html'](source).decode()
        self.assertEqual(page.count('/js/site-services.js?'), 1)
        self.assertEqual(BUILDER['render_public_html'](page.encode()).decode().count('/js/site-services.js?'), 1)
        redirect = b'<html><head><meta http-equiv="refresh" content="0;url=/"></head><body></body></html>'
        self.assertNotIn(b'/js/site-services.js', BUILDER['render_public_html'](redirect))
