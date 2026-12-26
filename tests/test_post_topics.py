"""Posts can belong to several filters without appearing twice in the list."""

from copy import deepcopy
from html.parser import HTMLParser
from pathlib import Path
import json
import runpy
import unittest


ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
BUILDER = runpy.run_path(str(ROOT / "tools/build-pages.py"))


class Cards(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.categories = []
        self.shares = []
        self.link_depth = 0
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "article" and "data-category" in attributes:
            self.categories.append(attributes["data-category"].split())
        if tag == "a":
            self.link_depth += 1
        if tag == "button" and "data-article-share" in attributes:
            self.shares.append((attributes, self.link_depth))

    def handle_endtag(self, tag):
        if tag == "a":
            self.link_depth -= 1


class PostTopicsTest(unittest.TestCase):
    def setUp(self):
        settings = json.loads((SITE / "assets/projects.json").read_text())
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

    def test_each_post_has_its_own_share_button_outside_navigation_links(self):
        settings = BUILDER["load_projects"]()
        posts = [item for item in settings["projects"] if BUILDER["post_topics"](item)]
        cards = Cards(BUILDER["render_post_list"](settings))
        self.assertEqual(len(cards.shares), len(posts))
        for (button, link_depth), post in zip(cards.shares, posts):
            self.assertEqual(link_depth, 0)
            self.assertEqual(button["data-share-title"], post["title"])
            self.assertEqual(button["data-share-url"], "https://31916.ch" + post["href"])
            self.assertIn(".png?v=", button["data-share-image"])
            self.assertEqual(button["type"], "button")
        self.assertEqual(Cards(BUILDER["render_project_catalog"](settings)).shares, [])

    def test_posts_have_no_diagonal_link_arrows_while_work_cards_keep_theirs(self):
        settings = BUILDER["load_projects"]()
        self.assertNotIn("link-arrow.svg", BUILDER["render_post_list"](settings))
        self.assertIn("link-arrow.svg", BUILDER["render_project_catalog"](settings))

    def test_last_edited_dates_must_be_valid_iso_dates_for_posts(self):
        for value in ("2026-02-30", "2026-2-3", "26/12/2026", None, 20261226):
            post = deepcopy(self.legacy)
            post["lastEdited"] = value
            with self.subTest(value=value), self.assertRaises(ValueError):
                BUILDER["load_projects"]({"projects": [post]})

    def test_japanese_only_posts_include_a_notice_without_changing_their_links(self):
        settings = BUILDER["load_projects"]()
        posts = [item for item in settings["projects"] if BUILDER["post_topics"](item)]
        for post in posts:
            with self.subTest(post=post["id"]):
                self.assertEqual(post["language"], "ja")
                markup = BUILDER["render_post_list"]({"projects": [post]})
                self.assertIn('data-article-language="ja"', markup)
                self.assertIn('<p class="post-language-note">日本語のみの記事です</p>', markup)
                self.assertIn(f'href="{post["href"]}"', markup)
        self.assertNotIn('post-language-note', BUILDER["render_project_catalog"](settings))

    def test_notice_is_not_added_to_translated_or_unspecified_posts(self):
        for language in ("en", "de", None):
            post = deepcopy(self.legacy)
            post.pop("language", None)
            if language:
                post["language"] = language
            markup = BUILDER["render_post_list"]({"projects": [post]})
            self.assertNotIn('post-language-note', markup)
            self.assertNotIn('data-no-translate', markup)

    def test_invalid_article_languages_are_rejected(self):
        for language in ("", "unknown", ["ja"], None):
            post = deepcopy(self.legacy)
            post["language"] = language
            with self.subTest(language=language), self.assertRaises(ValueError):
                BUILDER["load_projects"]({"projects": [post]})


if __name__ == "__main__":
    unittest.main()
