"""Posts can belong to several filters without appearing twice in the list."""

from copy import deepcopy
from html.parser import HTMLParser
from pathlib import Path
import json
import runpy
import unittest


ROOT = Path(__file__).resolve().parents[1]
BUILDER = runpy.run_path(str(ROOT / "tools/build-pages.py"))


class Cards(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.categories = []
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "article" and "data-category" in attributes:
            self.categories.append(attributes["data-category"].split())


class PostTopicsTest(unittest.TestCase):
    def setUp(self):
        settings = json.loads((ROOT / "assets/projects.json").read_text())
        self.legacy = deepcopy(next(item for item in settings["projects"] if item.get("topic") == "technology"))
        self.multiple = deepcopy(self.legacy)
        self.multiple["id"] = "multi-topic-fixture"
        self.multiple.pop("topic")
        self.multiple.pop("category", None)
        self.multiple["topics"] = ["languages", "qualifications"]
        self.work = deepcopy(next(item for item in settings["projects"] if not BUILDER["post_topics"](item)))

    def test_one_card_matches_both_topics_and_each_filter_counts_it_once(self):
        settings = BUILDER["load_projects"]({"projects": [self.legacy, self.multiple, self.work]})
        cards = Cards(BUILDER["render_post_list"](settings))
        self.assertEqual(cards.categories, [["technology"], ["languages", "qualifications"]])
        filters = BUILDER["render_post_filters"](settings)
        for label in ("IT・技術", "言語", "資格"):
            self.assertIn(f"<span>{label}</span><span>（1）</span>", filters)
        works = Cards(BUILDER["render_project_catalog"](settings))
        self.assertEqual(works.categories, [[self.work["category"]]])

    def test_invalid_or_ambiguous_topic_lists_are_rejected(self):
        for topics in ([], ["languages", "languages"], ["missing"], "languages", [1]):
            with self.subTest(topics=topics):
                post = deepcopy(self.multiple)
                post["topics"] = topics
                with self.assertRaises(ValueError):
                    BUILDER["load_projects"]({"projects": [post]})
        post = deepcopy(self.multiple)
        post["topic"] = "languages"
        with self.assertRaises(ValueError):
            BUILDER["load_projects"]({"projects": [post]})


if __name__ == "__main__":
    unittest.main()
