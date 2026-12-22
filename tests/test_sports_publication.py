import copy
from html.parser import HTMLParser
import json
from pathlib import Path
import runpy
import unittest

ROOT = Path(__file__).resolve().parents[1]
BUILDER = runpy.run_path(str(ROOT / 'tools/build-pages.py'))

class Content(HTMLParser):
    def __init__(self, html):
        super().__init__(); self.words = []; self.links = []; self.duration = False; self.feed(html)
    def handle_data(self, value):
        if value.strip() and not self.duration: self.words.append(value.strip())
    def handle_starttag(self, tag, attributes):
        if tag == 'span' and 'data-sport-months' in dict(attributes): self.duration = True
        if tag == 'a': self.links.append(dict(attributes)['href'])
    def handle_endtag(self, tag):
        if tag == 'span': self.duration = False

class SportsPublicationTests(unittest.TestCase):
    def test_existing_sport_names_clubs_results_and_links_are_preserved(self):
        source = (ROOT / 'site/hobbies/index.html').read_text()
        before = Content(source.split('<!-- sports:start -->')[1].split('<!-- sports:end -->')[0])
        rendered = Content(BUILDER['render_sports']())
        self.assertEqual(before.words, rendered.words)
        self.assertEqual(before.links, rendered.links)
        self.assertIn('assets/sports.json', BUILDER['PUBLIC'])
        for language in ['ja', 'en', 'de']:
            page = BUILDER['render_public_html'](source.encode(), language=language).decode()
            self.assertEqual(page.count('data-sport-running="true"'), 3)
            self.assertIn('https://www.facebook.com/share/p/1C4kJTrHr1/', page)

    def test_stopped_counts_and_escaped_career_text_publish_without_script_injection(self):
        data = json.loads((ROOT / 'site/assets/sports.json').read_text())
        data['sports'][0]['duration'] = {'months': 68, 'referenceMonth': '2026-12', 'running': False}
        data['sports'][0]['club']['name'] = '<script>alert(1)</script>'
        html = BUILDER['render_sports'](data)
        self.assertIn('data-sport-running="false"', html)
        self.assertIn('歴5年8か月', html)
        self.assertNotIn('<script>', html)
        unsafe = copy.deepcopy(data); unsafe['sports'][0]['club']['url'] = 'javascript:alert(1)'
        with self.assertRaises(ValueError): BUILDER['render_sports'](unsafe)
