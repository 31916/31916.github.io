import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location('cloudflare_package', Path(__file__).resolve().parents[1] / 'tools/prepare-cloudflare-pages.py')
package = importlib.util.module_from_spec(spec)
spec.loader.exec_module(package)


class CloudflarePackageTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.repository = self.root / 'repository'
        self.repository.mkdir()
        subprocess.run(['git', 'init', '--quiet', '--object-format=sha1'], cwd=self.repository, check=True)
        self.download = self.repository / 'site/IMELayoutRouter/downloads/setup.exe'
        self.download.parent.mkdir(parents=True)
        self.payload = bytes(range(256)) * 2
        self.download.write_bytes(self.payload)
        subprocess.run(['git', 'add', 'site'], cwd=self.repository, check=True)
        subprocess.run(['git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--quiet', '-m', 'fixture'], cwd=self.repository, check=True)
        self.revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=self.repository).decode().strip()
        self.built = self.root / 'built'
        for folder in ('IMELayoutRouter', 'mirror'):
            target = self.built / folder / 'downloads/setup.exe'
            target.parent.mkdir(parents=True)
            target.write_bytes(self.payload)
        (self.built / 'index.html').write_text('<h1>Portfolio</h1>')
        (self.built / '_redirects').write_text('/previous /current 302\n')
        self.output = self.root / 'output'

    def test_duplicate_downloads_use_identical_committed_bytes(self):
        with patch.object(package, 'MAX_ASSET_SIZE', 256):
            count = package.prepare(self.built, self.output, self.revision, self.repository)
        self.assertEqual(count, 2)
        self.assertEqual((self.output / 'index.html').read_bytes(), (self.built / 'index.html').read_bytes())
        self.assertIn('Cache-Control: public, max-age=600', (self.output / '_headers').read_text())
        rules = (self.output / '_redirects').read_text().splitlines()
        self.assertEqual(rules[0], '/previous /current 302')
        for folder in ('IMELayoutRouter', 'mirror'):
            path = folder + '/downloads/setup.exe'
            self.assertFalse((self.output / path).exists())
            self.assertEqual((self.built / path).read_bytes(), self.payload)
            self.assertIn('/' + path + ' https://raw.githubusercontent.com/31916/31916.github.io/' + self.revision + '/site/IMELayoutRouter/downloads/setup.exe 302', rules)

    def test_empty_not_found_response_is_limited_to_retired_product_routes(self):
        package.prepare(self.built, self.output, self.revision, self.repository)
        routes = json.loads((self.output / "_routes.json").read_text())
        self.assertEqual(set(routes["include"]), {
            "/ime", "/ime/*", "/IMERayoutLouter", "/IMERayoutLouter/*",
            "/IMELayOutRouter", "/IMELayOutRouter/*",
            "/IMELayoutRouter/downloads/ImeLayoutRouter-V*",
            "/IMELayoutRouter/downloads/ImeLayoutRouter-2.0.*",
            "/IMELayoutRouter/downloads/ImeLayoutRouter-1.1.*"
        })
        self.assertIn("status: 404", (self.output / "_worker.js").read_text())

    def test_modified_download_is_rejected_before_creating_output(self):
        (self.built / 'IMELayoutRouter/downloads/setup.exe').write_bytes(b'different' * 64)
        with patch.object(package, 'MAX_ASSET_SIZE', 256):
            with self.assertRaisesRegex(ValueError, 'No identical committed download'):
                package.prepare(self.built, self.output, self.revision, self.repository)
        self.assertFalse(self.output.exists())
