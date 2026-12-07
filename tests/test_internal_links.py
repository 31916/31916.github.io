import tempfile
import unittest
from pathlib import Path

from tools.check_internal_links import check_site


class InternalLinkTests(unittest.TestCase):
    def test_accepts_existing_files_and_fragments(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "assets").mkdir()
            (root / "assets" / "site.css").write_text("body {}", encoding="utf-8")
            (root / "about").mkdir()
            (root / "index.html").write_text(
                '<a href="/about/#profile">About</a><link href="/assets/site.css">',
                encoding="utf-8",
            )
            (root / "about" / "index.html").write_text(
                '<h1 id="profile">Profile</h1><a href="/">Home</a>', encoding="utf-8"
            )

            self.assertEqual(check_site(root), [])

    def test_reports_missing_files_and_fragments(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "index.html").write_text(
                '<a href="/missing/">Missing</a><a href="#unknown">Unknown</a>',
                encoding="utf-8",
            )

            errors = check_site(root)

            self.assertEqual(len(errors), 2)
            self.assertTrue(any("target does not exist" in error for error in errors))
            self.assertTrue(any("fragment #unknown is missing" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
