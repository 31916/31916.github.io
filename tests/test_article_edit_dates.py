"""Article dates follow their own history and remain consistent across views."""

from copy import deepcopy
import json
import os
from pathlib import Path
import runpy
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
BUILDER = runpy.run_path(str(ROOT / "tools/build-pages.py"))


class ArticleEditDatesTest(unittest.TestCase):
    def setUp(self):
        self.temporary = TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.repository = Path(self.temporary.name) / "repository"
        self.repository.mkdir()
        self.site = self.repository / "site"
        self.git("init", "-q", "--initial-branch=main")
        self.git("config", "user.name", "Article date test")
        self.git("config", "user.email", "article-date@example.test")
        self.git("config", "commit.gpgsign", "false")
        self.git("config", "core.hooksPath", str(self.repository / "empty-hooks"))
        post = json.loads((ROOT / "site/assets/projects.json").read_text())["projects"][0]
        first, second = deepcopy(post), deepcopy(post)
        first.update(id="example", href="/posts/example/")
        second.update(id="form-example", href="/automation/")
        self.catalog = {"projects": [first, second]}
        self.write("site/assets/projects.json", json.dumps(self.catalog))
        self.write("site/assets/identity.json", '{"logo": {}}')
        self.article = "site/posts/example/index.html"
        self.alias = "site/google-forms-profile/index.html"
        for name, url in ((self.article, first["href"]), (self.alias, second["href"])):
            self.write(name, f'''<!doctype html><html lang="ja"><head><meta charset="utf-8">
<title>Article</title><link rel="canonical" href="https://31916.ch{url}"></head><body>
<h1>Article</h1><!-- post-updated:start --><!-- post-updated:end --><p>Original.</p>
</body></html>''')
        self.commit("2026-12-01T10:00:00+09:00", "Initial articles")

    def git(self, *arguments, **options):
        return subprocess.run(
            ["git", "-C", str(self.repository), *arguments],
            capture_output=True, text=True, check=True, **options,
        )

    def write(self, name, content):
        target = self.repository / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content)

    def commit(self, timestamp, message):
        self.git("add", "--all")
        environment = dict(os.environ, GIT_AUTHOR_DATE=timestamp, GIT_COMMITTER_DATE=timestamp)
        self.git("commit", "-q", "-m", message, env=environment)

    def load(self, site=None):
        with patch.dict(BUILDER["load_projects"].__globals__, ROOT=site or self.site):
            return BUILDER["load_projects"]()

    def test_an_article_edit_automatically_updates_both_views_in_japanese_time(self):
        self.assertEqual(self.load()["projects"][0]["lastEdited"], "2026-12-01")
        source = (self.repository / self.article).read_text().replace("Original.", "Edited.")
        self.write(self.article, source)
        self.commit("2026-12-04T23:30:00+00:00", "Edit one article")
        catalog = self.load()
        first, second = catalog["projects"]
        self.assertEqual(first["lastEdited"], "2026-12-05")
        self.assertEqual(second["lastEdited"], "2026-12-01")
        updated = BUILDER["render_post_updated"](first)
        self.assertIn(updated, BUILDER["render_post_list"](catalog))
        with patch.dict(BUILDER["render_public_html"].__globals__, ROOT=self.site):
            rendered = BUILDER["render_public_html"](source.encode(), projects=catalog).decode()
        self.assertIn(updated, rendered)
        self.assertIn('"dateModified":"2026-12-05"', rendered)
        self.assertNotIn("lastEdited", (self.site / "assets/projects.json").read_text())

    def test_unrelated_commits_and_repeated_builds_do_not_change_article_dates(self):
        before = self.load()
        self.write("notes.txt", "An unrelated update.")
        self.commit("2026-12-10T12:00:00+09:00", "Unrelated update")
        self.assertEqual(self.load(), before)
        self.assertEqual(self.load(), before)

    def test_article_assets_and_aliased_article_sources_update_independently(self):
        self.write("site/posts/example/style.css", "body { color: black; }")
        self.commit("2026-12-02T12:00:00+09:00", "Edit article styling")
        dates = self.load()["projects"]
        self.assertEqual([post["lastEdited"] for post in dates], ["2026-12-02", "2026-12-01"])
        self.write(self.alias, (self.repository / self.alias).read_text().replace("Original.", "New form article."))
        self.commit("2026-12-03T12:00:00+09:00", "Edit aliased article")
        self.assertEqual([post["lastEdited"] for post in self.load()["projects"]], ["2026-12-02", "2026-12-03"])

    def test_shallow_history_is_rejected_instead_of_dating_every_article_as_the_latest_deploy(self):
        self.write("notes.txt", "An unrelated update.")
        self.commit("2026-12-10T12:00:00+09:00", "Unrelated update")
        clone = self.repository.parent / "shallow"
        subprocess.run(["git", "clone", "-q", "--depth=1", self.repository.as_uri(), str(clone)], check=True)
        with self.assertRaisesRegex(RuntimeError, "complete Git history"):
            self.load(clone / "site")


if __name__ == "__main__":
    unittest.main()
