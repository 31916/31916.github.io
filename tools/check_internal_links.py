#!/usr/bin/env python3
"""Validate local links and fragments in a built static website."""

from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import unquote, urlsplit


URL_ATTRIBUTES = {"action", "formaction", "href", "poster", "src"}
ALLOWLIST = Path(__file__).with_name("internal-link-allowlist.txt")


@dataclass(frozen=True)
class Reference:
    value: str
    attribute: str
    line: int


class DocumentParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.identifiers = set()
        self.references = []

    def handle_starttag(self, tag, attrs):
        self._handle_tag(attrs)

    def handle_startendtag(self, tag, attrs):
        self._handle_tag(attrs)

    def _handle_tag(self, attrs):
        for name, value in attrs:
            if value is None:
                continue
            if name in {"id", "name"} and value:
                self.identifiers.add(value)
            if name in URL_ATTRIBUTES:
                self.references.append(Reference(value, name, self.getpos()[0]))
            if name == "srcset":
                for candidate in value.split(","):
                    source = candidate.strip().split(maxsplit=1)[0]
                    if source:
                        self.references.append(Reference(source, name, self.getpos()[0]))


def parse_document(path):
    parser = DocumentParser()
    parser.feed(path.read_text(encoding="utf-8"))
    parser.close()
    return parser


def exact_case_exists(root, target):
    try:
        relative = target.relative_to(root)
    except ValueError:
        return False
    current = root
    for part in relative.parts:
        if not current.is_dir():
            return False
        names = {entry.name for entry in current.iterdir()}
        if part not in names:
            return False
        current = current / part
    return True


def resolve_target(root, source, raw_path):
    decoded = unquote(raw_path)
    if decoded.startswith("/"):
        target = root / decoded.lstrip("/")
    else:
        target = source.parent / decoded
    target = target.resolve()
    try:
        target.relative_to(root)
    except ValueError:
        return None, "path escapes the published site"

    if not exact_case_exists(root, target):
        directory_index = target / "index.html"
        if exact_case_exists(root, directory_index):
            target = directory_index
        else:
            return None, "target does not exist with matching letter case"
    elif target.is_dir():
        target = target / "index.html"
        if not exact_case_exists(root, target):
            return None, "directory has no index.html"
    return target, None


def load_allowlist(path=ALLOWLIST):
    if not path.is_file():
        return set()
    return {
        line.strip()
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    }


def check_site(site_directory, allowed_paths=()):
    root = Path(site_directory).resolve()
    if not root.is_dir():
        return [f"{root}: built site directory does not exist"]

    documents = {}
    parse_errors = []
    for document in sorted(root.rglob("*.html")):
        try:
            documents[document.resolve()] = parse_document(document)
        except (OSError, UnicodeError) as error:
            parse_errors.append(f"{document.relative_to(root)}: {error}")

    errors = list(parse_errors)
    for source, parsed in documents.items():
        for reference in parsed.references:
            value = reference.value.strip()
            if not value or value.startswith(("data:", "javascript:", "mailto:", "tel:")):
                continue
            parts = urlsplit(value)
            if parts.scheme or parts.netloc:
                continue
            raw_path = parts.path
            if raw_path in allowed_paths:
                continue
            target = source if not raw_path else None
            reason = None
            if target is None:
                target, reason = resolve_target(root, source, raw_path)
            location = f"{source.relative_to(root)}:{reference.line}"
            if reason:
                errors.append(f"{location}: {reference.attribute}=\"{value}\" {reason}")
                continue
            if parts.fragment and target.suffix.lower() in {".html", ".htm"}:
                target_document = documents.get(target.resolve())
                if target_document is None:
                    try:
                        target_document = parse_document(target)
                    except (OSError, UnicodeError) as error:
                        errors.append(f"{location}: cannot inspect fragment target: {error}")
                        continue
                    documents[target.resolve()] = target_document
                fragment = unquote(parts.fragment)
                if fragment not in target_document.identifiers:
                    relative_target = target.relative_to(root)
                    errors.append(
                        f"{location}: {reference.attribute}=\"{value}\" "
                        f"fragment #{fragment} is missing from {relative_target}"
                    )
    return errors


def main(argv):
    if len(argv) != 2:
        print("Usage: check_internal_links.py BUILT_SITE_DIRECTORY", file=sys.stderr)
        return 2
    errors = check_site(argv[1], load_allowlist())
    if errors:
        print("Internal link validation failed:", file=sys.stderr)
        for error in errors:
            print(f"  {error}", file=sys.stderr)
        return 1
    page_count = sum(1 for _ in Path(argv[1]).rglob("*.html"))
    print(f"Internal links valid across {page_count} HTML files.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
