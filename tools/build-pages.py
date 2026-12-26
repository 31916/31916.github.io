"""Package the static site with case-sensitive legacy URL aliases.

Use an archive so this also works on case-insensitive Windows filesystems.
Only the public files below are included; tools remain in the public repository
but are not served as website content.
"""

import base64
import gzip
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
import io
import json
import re
import subprocess
from html import escape
from html.parser import HTMLParser
from pathlib import Path
import sys
import tarfile
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit


ROOT = Path(__file__).resolve().parents[1] / "site"
CURRENT = "IMELayoutRouter"
LEGACY = "IMELayOutRouter"
IDEA_DESIGNS = "IdeaDesigns"
IMAGE_EXTENSIONS = {".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif"}
SCENE_PACK_COUNT = 6
PAGE_ALIASES = {
    "ime/index.html": f"{CURRENT}/index.html",
    "ime/en/index.html": f"{CURRENT}/en.html",
    f"{IDEA_DESIGNS}/ja/index.html": f"{IDEA_DESIGNS}/ja.html",
    "automation/index.html": "google-forms-profile/index.html",
}
IME_REDIRECTS = {
    f"{folder}/{page}": page
    for folder in (CURRENT, LEGACY)
    for page in ("index.html", "en.html")
}
IME_SHARE_ALIASES = {
    f"{folder}/social-{language}-{version}.png": f"{CURRENT}/social-{language}.png"
    for folder in (CURRENT, LEGACY)
    for language in ("ja", "en")
    for version in ("v1", "v2", "v1-full")
}
PROJECT_CATEGORIES = {
    "software": "アプリ・ツール",
    "webpage": "Webサイト",
    "research": "研究",
    "idea-design": "アイデアデザイン",
}
POST_CATEGORIES = {
    "technology": "IT・技術",
    "languages": "言語",
    "qualifications": "資格",
}
LOCALIZED_ROUTES = ("/", "/projects/", "/posts/", "/resume/", "/hobbies/")
LOCALIZED_PAGES = {
    f"{language}{route}index.html": route.lstrip("/") + "index.html"
    for language in ("en", "de") for route in LOCALIZED_ROUTES
}
PORTFOLIO_SHARE_IMAGES = {
    language: f"assets/art/portfolio-home-{language}.jpg"
    for language in ("ja", "en", "de")
}
SPACE_FILES = (
    "index.html", "simple-view.js", "space.css", "space.js", "scene-assets.js", "moon-normal-worker.js",
    "launch-scene.js", "launch-art.svg", "universe.js", "language.js", "view-controls.js",
    "celestial.js", "solar-system.js", "solar-orbits.js", "ASSETS.md",
    "vendor/three.module.min.js", "vendor/THREE-LICENSE.txt",
    *(f"vendor/addons/postprocessing/{name}.js" for name in (
        "EffectComposer", "MaskPass", "OutputPass", "Pass", "RenderPass", "ShaderPass", "UnrealBloomPass",
    )),
    *(f"vendor/addons/shaders/{name}.js" for name in ("CopyShader", "LuminosityHighPassShader", "OutputShader")),
    "textures/uranus-clouds.webp", "textures/deep-space.webp",
    *(f"textures/moon-{moon}-{layer}.webp" for moon in range(4) for layer in ("color", "height", "normal")),
    *(f"textures/solar/{body}.{ext}" for body in (
        "sun", "mercury", "venus", "mars", "jupiter", "saturn", "neptune",
    ) for ext in ("bin", "webp")),
    "textures/solar/earth.webp", "textures/solar/saturn-rings.png",
)
PUBLIC = (
    *(f"space/{name}" for name in SPACE_FILES),
    "CNAME", "index.html", "404.html", "robots.txt", "sitemap.xml", "privacy/index.html",
    "google97bf67731c686ec9.html",  # Search Console ownership verification.
    "about/index.html", "resume/index.html", "projects/index.html", "posts/index.html", "posts/discord-role-bot/index.html", "hobbies/index.html",
    "posts/toeic-600-to-800/index.html", "posts/toeic-600-to-800/style.css", "posts/toeic-600-to-800/shuffle.gs", "posts/toeic-600-to-800/preview.js",
    *(path.relative_to(ROOT).as_posix() for path in sorted((ROOT / "posts/toeic-600-to-800/pdf-pages").glob("*.webp"))),
    *(path.relative_to(ROOT).as_posix() for path in sorted((ROOT / "posts/toeic-600-to-800/materials").glob("*.jpg"))),
    *(path.relative_to(ROOT).as_posix() for path in sorted((ROOT / "posts/toeic-600-to-800/screenshots").glob("*.png"))),
    *(path.relative_to(ROOT).as_posix() for path in sorted((ROOT / "posts/toeic-600-to-800/screenshots").glob("*.jpg"))),
    "assets/art/toeic-study.png",
    "posts/ai-website-publish/style.css", "posts/ai-website-publish/article.js",
    *(path.relative_to(ROOT).as_posix() for path in sorted((ROOT / "posts/ai-website-publish/screenshots").glob("*.jpg"))),
    *(path.relative_to(ROOT).as_posix() for path in sorted((ROOT / "posts/ai-website-publish/screenshots").glob("*.png"))),
    "assets/art/ai-website-publish.png",
    "handshape/index.html", "syukei/index.html", "syukei/style.css", "syukei/app.js", "syukei/gesture-utils.mjs", "syukei/fingerspelling-model.json", "syukei/fingerspelling.mjs", "syukei/fingerspelling-LICENSE.txt", "syukei/supported-handshapes.svg",
    "syukei/figures/recognition-flow.svg", "syukei/figures/reported-overall-accuracy.svg", "syukei/figures/orientation-confusions.png", "syukei/figures/orientation-confusions.webp",
    *(path.relative_to(ROOT).as_posix() for path in sorted((ROOT / "syukei/line-guide").glob("*.webp"))),
    "syukei/manifest.webmanifest", "syukei/service-worker.js",
    "google-forms-profile/index.html", "google-forms-profile/style.css",
    "google-forms-profile/article.js", "google-forms-profile/sample.gs", "google-forms-profile/setup.gs",
    "google-forms-profile/screenshots/01-resume-template.jpg",
    "google-forms-profile/screenshots/02-spreadsheet-settings.jpg",
    "google-forms-profile/screenshots/03-open-apps-script.jpg",
    "google-forms-profile/screenshots/04-run-setup.jpg",
    "google-forms-profile/screenshots/04b-created-trigger.jpg",
    "google-forms-profile/screenshots/05-created-form.jpg",
    "google-forms-profile/screenshots/06-form-submitted.jpg",
    "google-forms-profile/screenshots/07-response-status.jpg",
    "google-forms-profile/screenshots/08-generated-resume.jpg",
    "google-forms-profile/screenshots/09-output-folder.jpg",
    "google-forms-profile/screenshots/10-gmail-received.jpg",
    "google-forms-profile/screenshots/01-resume-template.png",
    "google-forms-profile/screenshots/02-spreadsheet-settings.png",
    "google-forms-profile/screenshots/03-open-apps-script.png",
    "google-forms-profile/screenshots/04-run-setup.png",
    "google-forms-profile/screenshots/04b-created-trigger.png",
    "google-forms-profile/screenshots/05-created-form.png",
    "google-forms-profile/screenshots/06-form-submitted.png",
    "google-forms-profile/screenshots/07-response-status.png",
    "google-forms-profile/screenshots/08-generated-resume.png",
    "google-forms-profile/screenshots/09-output-folder.png",
    "google-forms-profile/screenshots/10-gmail-received.png",
    "assets/art/google-forms-profile-icons-LICENSE.txt", "assets/art/discord-role-verification.png", "assets/art/google-forms-profile.png",
    "google-forms-profile/screenshots/previews/01-resume-template.webp",
    "google-forms-profile/screenshots/previews/02-spreadsheet-settings.webp",
    "google-forms-profile/screenshots/previews/03-open-apps-script.webp",
    "google-forms-profile/screenshots/previews/04-run-setup.webp",
    "google-forms-profile/screenshots/previews/04b-created-trigger.webp",
    "google-forms-profile/screenshots/previews/05-created-form.webp",
    "google-forms-profile/screenshots/previews/06-form-submitted.webp",
    "google-forms-profile/screenshots/previews/07-response-status.webp",
    "google-forms-profile/screenshots/previews/08-generated-resume.webp",
    "google-forms-profile/screenshots/previews/09-output-folder.webp",
    "google-forms-profile/screenshots/previews/10-gmail-received.webp",
    "css/styles.css", "css/footer.css", "js/scripts.js", "js/article-navigation.js", "css/article-share.css", "js/article-share.mjs", "css/resume.css", "css/projects.css",
    "css/home.css", "css/hobbies.css", "css/mobile-typography.css", "css/layout.css", "assets/projects.json",
    "css/cms-article.css", "js/site-services.js", "CMS/index.html", "cms-exclusion/index.html", "cms-exclusion/app.js",
    "css/cursors.css", "assets/cursors/arrow.png", "assets/cursors/hand.png", "assets/cursors/hand-64.png", "assets/cursors/text.png",
    "assets/identity.json", "assets/identity/31916-mask.png",
    "assets/fonts/quicksand-404.woff2", "assets/fonts/OFL-Quicksand.txt",
    "assets/translations.json", "assets/sports.json", "js/i18n.js", "js/sport-duration.mjs",
    "assets/art/favicon.svg", "assets/art/social-icon.png", "assets/art/portfolio-share.png", *PORTFOLIO_SHARE_IMAGES.values(),
    "assets/art/handshape.svg", "assets/art/link-arrow.svg", "assets/art/share.svg", "assets/art/chevron-right.svg",
    "assets/art/home-uranus.svg",
    "assets/tech/c.svg", "assets/tech/csharp.svg", "assets/tech/python.svg", "assets/tech/matlab.svg",
    "assets/tech/java.svg", "assets/tech/javascript.svg", "assets/tech/html.svg", "assets/tech/css.svg",
    "assets/tech/git.svg", "assets/tech/github.svg", "assets/tech/linux.svg",
    "assets/tech/google-apps-script.png",
    "assets/tech/LICENSE-DEVICON.txt",
    f"{CURRENT}/style.css",
    f"{CURRENT}/app.ico", f"{CURRENT}/sitemap.xml",
    f"{CURRENT}/google97bf67731c686ec9.html",  # Keep Search Console ownership verified.
    f"{CURRENT}/social-ja.png", f"{CURRENT}/social-en.png",
    f"{CURRENT}/downloads/ImeLayoutRouter-V2-2.0.0-Setup.exe",
    f"{CURRENT}/downloads/ImeLayoutRouter-2.0.1-Setup.exe",
    f"{CURRENT}/downloads/ImeLayoutRouter-2.0.2-Setup.exe",
    f"{CURRENT}/downloads/ImeLayoutRouter-2.0.3-Setup.exe",
    f"{CURRENT}/downloads/ImeLayoutRouter-V1-Full-1.1.0-Setup.exe",
    f"{CURRENT}/downloads/SHA256SUMS.txt",
    f"{IDEA_DESIGNS}/index.html", f"{IDEA_DESIGNS}/ja.html", f"{IDEA_DESIGNS}/style.css", f"{IDEA_DESIGNS}/favicon.svg",
    f"{IDEA_DESIGNS}/social-d.png",
    f"{IDEA_DESIGNS}/sitemap.xml", f"{IDEA_DESIGNS}/number-cursors.svg",
    f"{IDEA_DESIGNS}/number-cursors-filled.svg", f"{IDEA_DESIGNS}/cursor-comparison-filled.png",
    f"{IDEA_DESIGNS}/number-cursors-plain.svg", f"{IDEA_DESIGNS}/cursor-comparison-plain.png",
    f"{IDEA_DESIGNS}/cursor-comparison-outlined.png",
    f"{IDEA_DESIGNS}/cursor-comparison-v2.png", f"{IDEA_DESIGNS}/cursor-comparison-v3.png",
    f"{IDEA_DESIGNS}/cursor-comparison-v4.png", f"{IDEA_DESIGNS}/preview.js",
    "NumberCursors/index.html", "NumberCursors/en.html",
    "NumberCursors/media/wait-preview.png",
    "NumberCursors/media/working-preview.png",
    "NumberCursors/downloads/NumberCursors-1.0.0.zip",
    "NumberCursors/downloads/NumberCursors-v4.zip",
    "NumberCursors/downloads/Number_Cursors_4.zip",
    "NumberCursors/downloads/Number_Cursors_4_Outlined.zip",
    "NumberCursors/downloads/NumberCursor-4.cur",
    "NumberCursors/downloads/SHA256SUMS.txt",
    "assets/art/number-cursors.png",
)


class PageMetadata(HTMLParser):

    def __init__(self):
        super().__init__()
        self.tags = []
        self.meta = {}
        self.canonical = None
        self.language = "ja"
        self.title = ""
        self.in_title = False
        self.redirect = False
        self.has_schema = False

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "meta":
            key = attributes.get("property", attributes.get("name", ""))
            self.meta[key] = attributes.get("content", "")
            self.redirect |= attributes.get("http-equiv", "").lower() == "refresh"
            if key.startswith(("og:", "twitter:")):
                self.tags.append(self.get_starttag_text())
        elif tag == "link" and attributes.get("rel") == "canonical":
            self.canonical = attributes.get("href")
        elif tag == "html":
            self.language = attributes.get("lang", "ja")
        elif tag == "title":
            self.in_title = True
        elif tag == "script" and attributes.get("type") == "application/ld+json":
            self.has_schema = True

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, text):
        if self.in_title:
            self.title += text

    @property
    def indexable(self):
        return self.canonical and not self.redirect and "noindex" not in self.meta.get("robots", "").lower()


class LogoSlots(HTMLParser):
    """Locate logo link contents without rewriting surrounding HTML."""

    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.line_offsets = [0]
        for line in source.split("\n")[:-1]:
            self.line_offsets.append(self.line_offsets[-1] + len(line) + 1)
        self.ranges = []
        self.content_start = None
        self.feed(source)
        self.close()
        if self.content_start is not None:
            raise ValueError("Unclosed data-site-logo link")

    def source_offset(self):
        line, column = self.getpos()
        return self.line_offsets[line - 1] + column

    def handle_starttag(self, tag, attrs):
        if tag != "a":
            return
        if self.content_start is not None:
            raise ValueError("Nested link inside data-site-logo")
        if "data-site-logo" in dict(attrs):
            self.content_start = self.source_offset() + len(self.get_starttag_text())

    def handle_endtag(self, tag):
        if tag == "a" and self.content_start is not None:
            self.ranges.append((self.content_start, self.source_offset()))
            self.content_start = None


def share_metadata(page):
    metadata = PageMetadata()
    metadata.feed((ROOT / page).read_text(encoding="utf-8"))
    return "\n  ".join(metadata.tags)


def portfolio_share_metadata(source):
    metadata = PageMetadata()
    metadata.feed(source)
    if not metadata.indexable or re.sub(r"^/(en|de)(?=/)", "", urlsplit(metadata.canonical).path) not in LOCALIZED_ROUTES:
        return source
    default_image = "https://31916.ch/" + PORTFOLIO_SHARE_IMAGES[metadata.language]
    image = metadata.meta.get("og:image", default_image)
    values = {
        "og:site_name": "31916.ch",
        "og:image": image,
        "twitter:card": "summary_large_image",
        "twitter:title": metadata.meta.get("og:title", metadata.title),
        "twitter:image": image,
    }
    if image == default_image:
        values.update({"og:image:type": "image/jpeg", "og:image:width": "1200", "og:image:height": "630",
                       "og:image:alt": metadata.meta.get("og:image:alt", "31916.ch — Harry / 31916")})
    description = metadata.meta.get("og:description", metadata.meta.get("description"))
    if description:
        values["twitter:description"] = description
    image_alt = metadata.meta.get("og:image:alt", values.get("og:image:alt"))
    if image_alt:
        values["twitter:image:alt"] = image_alt
    tags = "\n".join(f'<meta {"property" if key.startswith("og:") else "name"}="{key}" content="{escape(value, quote=True)}" />'
                     for key, value in values.items() if key not in metadata.meta)
    return source.replace("</head>", tags + "\n  </head>", 1) if tags else source


def redirect(page):
    target = "/ime/" + ("en/" if page == "en.html" else "")
    language = "en" if page == "en.html" else "ja"
    sharing = share_metadata(f"{CURRENT}/{page}")
    return inline_cursor_styles(f'''<!doctype html>
<html lang="{language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>IMELayoutRouter</title>
  <link rel="canonical" href="https://31916.ch{target}">
  <link rel="stylesheet" href="/css/cursors.css?v=5">
  {sharing}
  <script>location.replace("{target}" + location.search + location.hash);</script>
  <meta http-equiv="refresh" content="0; url={target}">
</head>
<body><p><a href="{target}">IME Layout Router — 新しいページ / New page</a></p></body>
</html>
''').encode("utf-8")


def identity_assets(settings=None):
    """Publish only configured image files, without exposing other repository data."""
    if settings is None:
        settings = json.loads((ROOT / "assets/identity.json").read_text(encoding="utf-8"))
    names = []
    for slot in ("logo", "hero"):
        source = settings.get(slot, {}).get("src", "")
        if not source:
            continue
        if not isinstance(source, str) or not source.startswith("/assets/identity/"):
            raise ValueError(f"Identity {slot} must use /assets/identity/")
        if any(character in source for character in ("?", "#", "\\", "%")):
            raise ValueError(f"Use a plain identity image path without query, fragment or URL escapes: {source}")
        path = Path(source.lstrip("/"))
        if ".." in path.parts or path.suffix.lower() not in IMAGE_EXTENSIONS:
            raise ValueError(f"Invalid identity image: {source}")
        resolved = (ROOT / path).resolve()
        if not resolved.is_relative_to((ROOT / "assets/identity").resolve()):
            raise ValueError(f"Identity image is outside its public directory: {source}")
        names.append(path.as_posix())
    return tuple(dict.fromkeys(names))


def post_topics(project):
    """Read multiple post topics while retaining existing single-topic entries."""
    return project.get("topics", [project["topic"]] if "topic" in project else [])


@lru_cache(maxsize=256)
def article_commit_time(repository, revision, directory):
    """Reuse history results while rendering several views of the same revision."""
    result = subprocess.run(
        ["git", "-C", str(repository), "log", "--no-show-signature", "-1", "--format=%ct", revision, "--", directory],
        capture_output=True, text=True, check=True,
    )
    value = result.stdout.strip()
    return int(value) if value else None


def add_automatic_post_dates(settings):
    """Only changes inside an article's directory affect its edit date."""
    root = ROOT.resolve()
    articles = []
    for project in settings["projects"]:
        if not post_topics(project) or not project["href"].startswith("/"):
            continue
        route = urlsplit(project["href"]).path.strip("/")
        route = route if route.endswith(".html") else f"{route}/index.html"
        source = (root / PAGE_ALIASES.get(route, route)).resolve()
        if source.is_relative_to(root) and source.is_file():
            articles.append((project, source.parent))
    if not articles:
        return settings
    try:
        state = subprocess.run(
            ["git", "-C", str(root.parent), "rev-parse", "--show-toplevel", "--is-shallow-repository", "HEAD"],
            capture_output=True, text=True, check=True,
        ).stdout.strip().splitlines()
    except (OSError, subprocess.CalledProcessError) as error:
        raise RuntimeError("Automatic article edit dates require a Git checkout with complete history") from error
    repository, shallow, revision = state
    if shallow == "true":
        raise RuntimeError("Automatic article edit dates require complete Git history; fetch with fetch-depth: 0")
    japanese_time = timezone(timedelta(hours=9))
    for project, directory in articles:
        relative = directory.relative_to(Path(repository).resolve()).as_posix()
        timestamp = article_commit_time(repository, revision, relative)
        if timestamp is not None:
            project["lastEdited"] = datetime.fromtimestamp(timestamp, japanese_time).date().isoformat()
    return settings


def load_projects(settings=None):
    """Validate the project catalog."""
    automatic_dates = settings is None
    if settings is None:
        settings = json.loads((ROOT / "assets/projects.json").read_text(encoding="utf-8"))
    if not isinstance(settings, dict) or not isinstance(settings.get("projects"), list):
        raise ValueError("Project configuration must contain a projects array")
    identifiers = set()
    for project in settings["projects"]:
        if not isinstance(project, dict):
            raise ValueError("Every project must be an object")
        identifier = project.get("id")
        if not isinstance(identifier, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", identifier):
            raise ValueError(f"Invalid project id: {identifier!r}")
        if identifier in identifiers:
            raise ValueError(f"Duplicate project id: {identifier}")
        identifiers.add(identifier)
        for field in ("title", "description", "type", "tech", "href"):
            if not isinstance(project.get(field), str) or not project[field].strip():
                raise ValueError(f"Project {identifier} needs nonempty {field}")
        if not post_topics(project) and project.get("category") not in PROJECT_CATEGORIES:
            raise ValueError(f"Project {identifier} category must be one of {', '.join(PROJECT_CATEGORIES)}")
        if "topics" in project:
            topics = project["topics"]
            if "topic" in project:
                raise ValueError(f"Post {identifier} must use topic or topics, not both")
            if (not isinstance(topics, list) or not topics
                    or any(not isinstance(topic, str) or topic not in POST_CATEGORIES for topic in topics)
                    or len(topics) != len(set(topics))):
                raise ValueError(f"Post {identifier} needs distinct, known topics")
        elif "topic" in project and project["topic"] not in POST_CATEGORIES:
            raise ValueError(f"Post {identifier} has an unknown topic")
        if "language" in project and (not post_topics(project) or project["language"] not in ("ja", "en", "de")):
            raise ValueError(f"Post {identifier} language must be ja, en, or de")
        if "lastEdited" in project:
            value = project["lastEdited"]
            if not post_topics(project) or not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
                raise ValueError(f"Post {identifier} needs a lastEdited date in YYYY-MM-DD format")
            date.fromisoformat(value)
        href = project["href"]
        if not (href.startswith("https://") or (href.startswith("/") and not href.startswith("//"))):
            raise ValueError(f"Project {identifier} href must be HTTPS or a site-relative path")
        if any(character.isspace() or ord(character) < 32 for character in href) or "\\" in href:
            raise ValueError(f"Invalid project link: {href}")
        image = project.get("image")
        if not isinstance(image, dict) or not isinstance(image.get("alt"), str) or not image["alt"].strip():
            raise ValueError(f"Project {identifier} needs an image with alt text")
        version = image.get("version")
        if version is not None and (not isinstance(version, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", version)):
            raise ValueError(f"Project {identifier} has an invalid image version")
        for dimension in ("width", "height"):
            if type(image.get(dimension)) is not int or image[dimension] <= 0:
                raise ValueError(f"Project {identifier} image {dimension} must be a positive integer")
        if image.get("class", "") not in {"", "research-image", "app-icon-image", "cursor-art-image"}:
            raise ValueError(f"Project {identifier} has an unknown image class")
        source = image.get("src")
        if not isinstance(source, str) or not source.startswith(("/assets/", f"/{CURRENT}/", f"/{IDEA_DESIGNS}/")):
            raise ValueError(f"Project {identifier} image must use /assets/, /{CURRENT}/, or /{IDEA_DESIGNS}/")
        if any(character in source for character in ("?", "#", "\\", "%")):
            raise ValueError(f"Use a plain project image path without query, fragment or URL escapes: {source}")
        path = Path(source.lstrip("/"))
        if ".." in path.parts or path.suffix.lower() not in IMAGE_EXTENSIONS:
            raise ValueError(f"Invalid project image: {source}")
        if not (ROOT / path).resolve().is_relative_to(ROOT.resolve()):
            raise ValueError(f"Project image is outside the website: {source}")
    return add_automatic_post_dates(settings) if automatic_dates else settings


def project_image(project, *, language_attributes=''):
    image = project["image"]
    source = image["src"] + ("?v=" + image["version"] if image.get("version") else "")
    return (
        f'<img{language_attributes} src="{escape(source, quote=True)}" '
        f'width="{image["width"]}" height="{image["height"]}" '
        f'loading="lazy" alt="{escape(image["alt"], quote=True)}" />'
    )


def render_post_updated(project):
    value = project.get("lastEdited")
    if not value:
        return ""
    edited = date.fromisoformat(value)
    label = f"{edited.year}年{edited.month}月{edited.day}日"
    return f'<p class="post-updated">最終編集日：<time datetime="{value}">{label}</time></p>'


def render_project_filters(settings):
    categories = [project["category"] for project in settings["projects"] if not post_topics(project)]
    buttons = ['<button data-filter="all" type="button" aria-pressed="true">すべて</button>']
    for category, label in PROJECT_CATEGORIES.items():
        buttons.append(
            f'<button data-filter="{category}" type="button" aria-pressed="false">'
            f'<span>{label}</span><span>（{categories.count(category)}）</span></button>'
        )
    return "\n".join(buttons)


def render_project_card(project, category, label):
    """One card layout, with link arrows reserved for works."""
    is_post = bool(post_topics(project))
    target = '' if is_post else ' target="_blank" rel="noopener"'
    image_class = "project-image"
    if project["image"].get("class"):
        image_class += " " + project["image"]["class"]
    title = f'<h2>{escape(project["title"])}</h2>'
    opening = f'<a class="project-link" href="{escape(project["href"], quote=True)}"{target}>'
    closing = '</a>'
    card_class = 'project-card'
    language_attribute = ''
    content_attributes = ''
    language_note = ''
    updated = render_post_updated(project) if is_post else ''
    updated_markup = f'        {updated}\n' if updated else ''
    arrow = '' if is_post else '      <svg class="link-arrow project-arrow" aria-hidden="true"><use href="/assets/art/link-arrow.svg#arrow"></use></svg>\n'
    if is_post:
        card_class += ' post-card'
        if project.get('language'):
            language_attribute = f' data-article-language="{project["language"]}"'
        if project.get('language') == 'ja':
            content_attributes = ' data-no-translate lang="ja"'
            language_note = '<p class="post-language-note">日本語のみの記事です</p>'
        opening, closing = '<div class="project-link">', '</div>'
        image = project['image']
        image_source = image['src']
        raster = Path(image_source).with_suffix('.png').as_posix()
        if image_source.endswith('.svg') and (ROOT / raster.lstrip('/')).is_file():
            image_source = raster
        if image.get('version'):
            image_source += '?v=' + image['version']
        sharing = {
            'data-share-title': project['title'],
            'data-share-url': urljoin('https://31916.ch/', project['href']),
            'data-share-image': urljoin('https://31916.ch/', image_source),
            'data-share-image-alt': image['alt'],
        }
        attributes = ' '.join(f'{key}="{escape(value, quote=True)}"' for key, value in sharing.items())
        title = (
            '<div class="post-title-row">'
            f'<h2><a class="post-title-link" href="{escape(project["href"], quote=True)}">{escape(project["title"])}</a></h2>'
            f'<button class="article-share-button" type="button" data-article-share {attributes} '
            f'aria-label="{escape(project["title"], quote=True)}を共有" title="この記事を共有">'
            '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
            '<use href="/assets/art/share.svg#share"></use></svg></button></div>'
        )
    return (
        f'<article class="{card_class}" data-category="{category}"{language_attribute}>\n'
        f'  {opening}\n'
        f'    <div class="{image_class}">{project_image(project, language_attributes=content_attributes)}{language_note}</div>\n'
        f'    <div class="project-caption"{content_attributes}>\n'
        '      <div>\n'
        f'        <p class="project-type">{escape(label)} <span>{escape(project["tech"])}</span></p>\n'
        f'        {title}\n'
        f'{updated_markup}'
        '      </div>\n'
        f'{arrow}'
        '    </div>\n'
        f'    <p class="project-description"{content_attributes}>{escape(project["description"])}</p>\n'
        f'  {closing}\n'
        '</article>'
    )


def render_project_catalog(settings, *, posts_only=False):
    """Choose entries and labels; visual markup always comes from the shared card."""
    cards = []
    for project in settings["projects"]:
        topics = post_topics(project)
        if bool(topics) != posts_only:
            continue
        category = " ".join(topics) if posts_only else project["category"]
        label = " / ".join(POST_CATEGORIES[topic] for topic in topics) if posts_only else PROJECT_CATEGORIES[project["category"]]
        cards.append(render_project_card(project, category, label))
    return "\n".join(cards)


def render_post_list(settings):
    return render_project_catalog(settings, posts_only=True)


def render_post_filters(settings):
    topics = [topic for project in settings["projects"] for topic in post_topics(project)]
    buttons = ['<button data-filter="all" type="button" aria-pressed="true">すべて</button>']
    for category, label in POST_CATEGORIES.items():
        buttons.append(
            f'<button data-filter="{category}" type="button" aria-pressed="false">'
            f'<span>{label}</span><span>（{topics.count(category)}）</span></button>'
        )
    return "\n".join(buttons)


def replace_project_slot(source, name, markup):
    start_marker = f"<!-- {name}:start -->"
    end_marker = f"<!-- {name}:end -->"
    starts, ends = source.count(start_marker), source.count(end_marker)
    if not starts and not ends:
        return source
    if starts != 1 or ends != 1:
        raise ValueError(f"Expected one matching {name} comment pair")
    start = source.index(start_marker) + len(start_marker)
    end = source.index(end_marker)
    if end < start:
        raise ValueError(f"Reversed {name} comments")
    return source[:start] + "\n" + markup + "\n" + source[end:]


def inline_cursor_styles(source):
    """Make the unoutlined cursors available before external resources load."""
    stylesheet = r'[ \t]*<link\b[^>]*href="/css/cursors\.css(?:\?[^\"]*)?"[^>]*>\s*'
    if not re.search(stylesheet, source):
        return source
    css = (ROOT / "css/cursors.css").read_text(encoding="utf-8")
    for name in ("arrow", "hand", "text"):
        encoded = base64.b64encode((ROOT / f"assets/cursors/{name}.png").read_bytes()).decode("ascii")
        css, count = re.subn(
            rf'url\("/assets/cursors/{name}\.png(?:\?[^\"]*)?"\)',
            f'url("data:image/png;base64,{encoded}")', css)
        if count != 1:
            raise ValueError(f"Expected one {name} cursor in the shared stylesheet")
    source = re.sub(stylesheet, "", source)
    charset = re.search(r'<meta\s+charset="utf-8"\s*/?>', source, re.I)
    if not charset:
        raise ValueError("Expected a UTF-8 declaration before the cursor styles")
    return source[:charset.end()] + f'\n<style id="site-cursors">\n{css}</style>' + source[charset.end():]


def search_metadata(source, projects):
    metadata = PageMetadata()
    metadata.feed(source)
    if not metadata.indexable or metadata.has_schema:
        return source
    url = metadata.canonical
    entries = projects["projects"]
    article = next((item for item in entries if urljoin("https://31916.ch/", item["href"]) == url and post_topics(item)), None)
    data = {
        "@context": "https://schema.org",
        "@type": "BlogPosting" if article else "WebPage",
        "url": url,
        "name": metadata.title,
        "description": metadata.meta.get("description", ""),
        "inLanguage": metadata.language,
    }
    if article:
        data.update({
            "headline": metadata.meta.get("og:title", article["title"]),
            "mainEntityOfPage": url,
            "author": {"@type": "Person", "name": "Harry / 31916", "url": "https://31916.ch/"},
            "image": metadata.meta.get("og:image", urljoin(url, article["image"]["src"])),
        })
        if article.get("lastEdited"):
            data["dateModified"] = article["lastEdited"]
    elif re.sub(r"^/(en|de)(?=/)", "", urlsplit(url).path) in ("/projects/", "/posts/"):
        posts_only = url.endswith("/posts/")
        selected = [item for item in entries if bool(post_topics(item)) == posts_only]
        messages = json.loads((ROOT / "assets/translations.json").read_text()).get(metadata.language, {})
        data["@type"] = "CollectionPage"
        data["mainEntity"] = {"@type": "ItemList", "itemListElement": [
            {"@type": "ListItem", "position": index,
             "name": item["title"] if item.get("language") == "ja" else messages.get(item["title"], item["title"]),
             "url": urljoin(url, item["href"]),
             "description": item["description"] if item.get("language") == "ja" else messages.get(item["description"], item["description"])}
            for index, item in enumerate(selected, 1)
        ]}
    content = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    return source.replace("</head>", f'<script type="application/ld+json">{content}</script>\n  </head>', 1)


def localized_href(value, language):
    if value.startswith("#"):
        return value
    url = urlsplit(urljoin("https://31916.ch/", value))
    if url.netloc != "31916.ch" or url.path not in LOCALIZED_ROUTES:
        return value
    query = urlencode([(key, value) for key, value in parse_qsl(url.query) if key not in ("lang", "v")])
    path = url.path if language == "ja" else f"/{language}{url.path}"
    result = url._replace(path=path, query=query)
    return result.geturl() if value.startswith("https://") else result._replace(scheme="", netloc="").geturl()


def language_alternates(source):
    metadata = PageMetadata()
    metadata.feed(source)
    if not metadata.indexable:
        return source
    url = metadata.canonical
    path = re.sub(r"^/(en|de)(?=/)", "", urlsplit(url).path)
    if path in LOCALIZED_ROUTES:
        base = "https://31916.ch" + path
        versions = {language: localized_href(base, language) for language in ("ja", "en", "de")}
        versions["x-default"] = base
    else:
        return source
    links = "\n".join(f'<link rel="alternate" hreflang="{language}" href="{href}" />' for language, href in versions.items())
    return source.replace("</head>", links + "\n  </head>", 1)


class LocalizedHTML(HTMLParser):
    """Translate existing DOM text without changing its elements or whitespace."""

    void_tags = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

    def __init__(self, source, language):
        super().__init__(convert_charrefs=True)
        self.source = source
        self.language = language
        self.messages = json.loads((ROOT / "assets/translations.json").read_text()).get(language, {})
        self.offsets = [0]
        for match in re.finditer("\n", source):
            self.offsets.append(match.end())
        self.stack = []
        self.body = False
        self.edits = []
        self.text_index = 0
        self.original = {"text": {}}
        self.feed(source)

    def source_offset(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        original = self.get_starttag_text()
        markup = original

        def set_attribute(name, value):
            nonlocal markup
            markup = re.sub(rf'(?<![\w-]){re.escape(name)}\s*=\s*([\'"])(.*?)\1',
                            lambda _: f'{name}="{escape(value, quote=True)}"', markup, count=1, flags=re.S | re.I)

        excluded = "data-no-translate" in attrs or any("data-no-translate" in attributes for _, attributes in self.stack)
        if not excluded:
            translated_attributes = [name for name in ("alt", "title", "aria-label") if name in attrs]
            if tag == "meta" and (attrs.get("name") == "description" or attrs.get("property") in ("og:description", "og:title")):
                translated_attributes.append("content")
            for name in translated_attributes:
                value = re.sub(r"\s+", " ", attrs[name]).strip()
                translated = self.messages.get(value, value)
                if translated != value:
                    set_attribute(name, translated)
                    markup = re.sub(r"\s*/?>$", lambda end: f' data-i18n-source-{name}="{escape(value, quote=True)}"' + end[0], markup)
        if tag == "html":
            set_attribute("lang", self.language)
        if tag == "a" and "href" in attrs:
            set_attribute("href", localized_href(attrs["href"], self.language))
        if tag == "link" and attrs.get("rel") == "canonical":
            set_attribute("href", localized_href(attrs["href"], self.language))
        if tag == "meta" and attrs.get("property") == "og:url":
            set_attribute("content", localized_href(attrs["content"], self.language))
        if tag == "meta" and attrs.get("property") == "og:image" and attrs.get("content") == "https://31916.ch/" + PORTFOLIO_SHARE_IMAGES["ja"]:
            set_attribute("content", "https://31916.ch/" + PORTFOLIO_SHARE_IMAGES[self.language])
        if tag == "img" and attrs.get("src") == "/IMELayoutRouter/social-ja.png":
            set_attribute("src", "/IMELayoutRouter/social-en.png")
        if markup != original:
            self.edits.append((self.source_offset(), self.source_offset() + len(original), markup))
        if tag not in self.void_tags:
            self.stack.append((tag, attrs))
        if tag == "body":
            self.body = True

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.void_tags:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break
        if tag == "body":
            self.body = False

    def handle_data(self, text):
        value = re.sub(r"\s+", " ", text).strip()
        if not value:
            return
        if self.body:
            if any(tag in ("script", "style", "noscript") or "data-no-translate" in attrs or "data-i18n-dynamic" in attrs for tag, attrs in self.stack):
                return
            index = self.text_index
            self.text_index += 1
        elif self.stack and self.stack[-1][0] == "title":
            index = None
        else:
            return
        translated = self.messages.get(value, value)
        if translated == value:
            return
        if index is None:
            self.original["title"] = value
        else:
            self.original["text"][index] = value
        prefix, suffix = re.match(r"^\s*", text)[0], re.search(r"\s*$", text)[0]
        start = self.source_offset()
        end = self.source.find("<", start)
        self.edits.append((start, len(self.source) if end < 0 else end, prefix + escape(translated, quote=False) + suffix))

    def render(self):
        source = self.source
        for start, end, replacement in sorted(self.edits, reverse=True):
            source = source[:start] + replacement + source[end:]
        original = json.dumps(self.original, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
        return source.replace("</head>", f'<script type="application/json" id="portfolio-i18n-source">{original}</script>\n  </head>', 1)


def catalog_pages(projects):
    pages = []
    for item in projects["projects"]:
        href = item["href"]
        if re.fullmatch(r"/posts/[a-z0-9][a-z0-9-]*/", href):
            name = href.lstrip("/") + "index.html"
            path = ROOT / name
            if path.is_symlink() or (ROOT / "posts").is_symlink() or path.parent.is_symlink():
                raise ValueError(f"Expected a regular article file: {name}")
            if path.is_file():
                pages.append(name)
    return tuple(pages)


def sitemap(projects=None):
    projects = load_projects(projects)
    urls = {"https://31916.ch/" + name.removesuffix("index.html") for name in LOCALIZED_PAGES}
    for name in dict.fromkeys(PUBLIC + tuple(PAGE_ALIASES.values()) + catalog_pages(projects)):
        if not name.endswith(".html"):
            continue
        metadata = PageMetadata()
        metadata.feed((ROOT / name).read_text(encoding="utf-8"))
        if metadata.indexable:
            urls.add(metadata.canonical)
    for item in projects["projects"]:
        url = urljoin("https://31916.ch/", item["href"])
        path = urlsplit(url).path.lstrip("/")
        if not Path(path).suffix:
            path = path.rstrip("/") + "/index.html"
        if not (ROOT / PAGE_ALIASES.get(path, path)).is_file():
            urls.add(url)
    urls = sorted({url.split("#", 1)[0] for url in urls
                   if urlsplit(url).scheme == "https" and urlsplit(url).netloc == "31916.ch"})
    entries = "\n".join(f"  <url><loc>{escape(url)}</loc></url>" for url in urls)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            f'{entries}\n</urlset>\n').encode("utf-8")


def render_sports(config=None):
    sports = (config if config is not None else json.loads((ROOT / "assets/sports.json").read_text()))["sports"]
    arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>'
    def text(value):
        return escape(str(value), quote=True)
    def link(name, url, css=""):
        if not url:
            return f'<span{css}>{text(name)}</span>'
        if urlsplit(url).scheme not in ("http", "https") or not urlsplit(url).netloc:
            raise ValueError("Invalid sports link")
        return f'<a{css} href="{text(url)}" target="_blank" rel="noopener noreferrer">{text(name)}</a>'
    output = []
    for sport in sports:
        identifier = sport["id"]
        if not re.fullmatch(r"[a-z][a-z-]+", identifier):
            raise ValueError("Invalid sport identifier")
        duration = sport["duration"]
        if type(duration["months"]) is not int or duration["months"] < 0 or not re.fullmatch(r"\d{4}-(?:0[1-9]|1[0-2])", duration["referenceMonth"]) or type(duration["running"]) is not bool:
            raise ValueError("Invalid sport duration")
        months = duration["months"]
        if duration["running"]:
            year, month = map(int, duration["referenceMonth"].split("-"))
            now = datetime.now(timezone.utc)
            months = max(0, months + (now.year - year) * 12 + now.month - month)
        years, remainder = divmod(months, 12)
        label = "歴" + (f"{years}年" if years else "") + (f"{remainder}か月" if remainder or not years else "")
        counter = f'<span class="sport-duration" data-sport-months="{duration["months"]}" data-sport-reference="{duration["referenceMonth"]}" data-sport-running="{str(duration["running"]).lower()}" data-i18n-dynamic>{label}</span>'
        has_details = bool(sport["club"]["name"] or sport["history"] or sport["results"])
        heading = f'<h3 id="{identifier}-heading">{text(sport["title"])}</h3>'
        body = f'<details class="hobby-disclosure sport-disclosure"><summary class="sport-heading">{heading}{arrow}{counter}</summary><dl class="sport-details">' if has_details else f'<div class="sport-heading">{heading}{counter}</div>'
        if sport["club"]["name"] or sport["history"]:
            club = link(sport["club"]["name"], sport["club"]["url"])
            if sport["history"]:
                rows = ''.join('<tr>' + ''.join(f'<td>{text(row[field])}</td>' for field in ("school", "club", "period")) + '</tr>' for row in sport["history"])
                headers = ''.join(f'<th scope="col"><span class="sr-only">{label}</span></th>' for label in ("学校名", "部活名", "在籍期間"))
                club = f'<details class="club-disclosure hobby-disclosure"><summary>{club if sport["club"]["name"] else "<span>過去の所属</span>"}{arrow}</summary><div class="club-history"><table><caption>過去の所属</caption><thead><tr>{headers}</tr></thead><tbody>{rows}</tbody></table></div></details>'
            body += f'<div><dt>所属</dt><dd>{club}</dd></div>'
        if sport["results"]:
            items = []
            for result in sport["results"]:
                if result["date"] and not re.fullmatch(r"\d{4}-(?:0[1-9]|1[0-2])", result["date"]):
                    raise ValueError("Invalid sports result date")
                date = ''
                if result["date"]:
                    year, month = map(int, result["date"].split("-"))
                    date = f'<time class="tournament-date" datetime="{result["date"]}">{year}年{month}月</time>'
                meta = ''.join(f'<span>{text(result[field])}</span>' for field in ("division", "result") if result[field])
                name = link(result["name"], result["url"], ' class="tournament-name"')
                items.append(f'<li class="tournament-result"><div class="tournament-heading">{name}{date}</div><p class="tournament-meta">{meta}</p></li>')
            body += '<div><dt>成績</dt><dd><ul class="hobby-results">' + ''.join(items) + '</ul></dd></div>'
        if has_details:
            body += '</dl></details>'
        output.append(f'<article class="sport" aria-labelledby="{identifier}-heading">{body}</article>')
    return '\n'.join(output)


def render_public_html(content, settings=None, projects=None, language="ja"):
    """Render configured logos, project cards and metadata for legacy shares."""
    if settings is None:
        settings = json.loads((ROOT / "assets/identity.json").read_text(encoding="utf-8"))
    identity_assets(settings)
    source = content.decode("utf-8")
    if "<!-- sports:start -->" in source:
        source = replace_project_slot(source, "sports", render_sports())
    if "<!-- resume-sample-code:start -->" in source:
        sample = (ROOT / "google-forms-profile/sample.gs").read_text(encoding="utf-8").rstrip()
        source = replace_project_slot(source, "resume-sample-code", escape(sample))
    if "<!-- home-introduction -->" in source:
        home = (ROOT / "index.html").read_text(encoding="utf-8")
        intro = re.search(r"<!-- home-introduction:start -->(.*?)<!-- home-introduction:end -->", home, re.S)
        if not intro or not intro[1].strip():
            raise ValueError("Missing home introduction for the space view")
        source = source.replace("<!-- home-introduction -->", intro[1].strip())
    slots = LogoSlots(source)
    logo = settings.get("logo", {})
    if logo.get("src"):
        alt = logo.get("alt")
        if not isinstance(alt, str) or not alt:
            alt = "31916"
        markup = (
            f'<img src="{escape(logo["src"], quote=True)}" '
            f'alt="{escape(alt, quote=True)}" width="120" height="48" '
            'loading="eager" fetchpriority="high" />'
        )
    else:
        markup = "31916<span>.</span>"
    for start, end in reversed(slots.ranges):
        source = source[:start] + markup + source[end:]
    if any(f"<!-- {slot}:" in source for slot in ("project-filters", "project-catalog", "post-list", "post-filters")):
        projects = load_projects(projects)
        source = replace_project_slot(source, "project-filters", render_project_filters(projects))
        source = replace_project_slot(source, "project-catalog", render_project_catalog(projects))
        source = replace_project_slot(source, "post-list", render_post_list(projects))
        source = replace_project_slot(source, "post-filters", render_post_filters(projects))
    if "<!-- post-updated:start -->" in source:
        projects = load_projects(projects)
        metadata = PageMetadata()
        metadata.feed(source)
        article = next((item for item in projects["projects"]
                        if post_topics(item) and urljoin("https://31916.ch/", item["href"]) == metadata.canonical), None)
        if article is None:
            raise ValueError("An article edit date needs a matching post catalog entry")
        source = replace_project_slot(source, "post-updated", render_post_updated(article))
    if '<!-- site-footer -->' in source or '<footer class="site-footer shell" id="contact">' in source:
        footer = (ROOT / "assets/footer.html").read_text(encoding="utf-8").strip()
        if '<html lang="en">' in source:
            footer = footer.replace("コンタクト", "Contact").replace("メールアドレスをコピー", "Copy email address")
        if '<body data-standalone-release>' in source:
            footer = footer.replace('<a href="/">31916</a>', '<span>31916</span>')
        resources = re.search(r'<div class="footer-resources">(.*?)</div>', source, flags=re.S)
        footer_start = source.find('<footer class="site-footer shell" id="contact">')
        if resources and footer_start >= 0 and resources.start() > footer_start:
            source = source[:resources.start()] + source[resources.end():]
            source = source.replace('</main>', resources[0] + '\n</main>', 1)
        source = source.replace('<!-- site-footer -->', footer)
        source = re.sub(r'<footer class="site-footer shell" id="contact">.*?</footer>', lambda _: footer, source, flags=re.S)
    if "<!-- idea-designs-share -->" in source:
        source = source.replace("<!-- idea-designs-share -->", share_metadata(f"{IDEA_DESIGNS}/index.html"))
    if "</body>" in source and "data-cms-portal" not in source and not re.search(r'<script[^>]+src=["\']/js/site-services\.js[?"\']', source, re.I) and not re.search(r'<meta[^>]+http-equiv=["\']refresh', source, re.I):
        source = source.replace("</body>", '<script src="/js/site-services.js?v=20261222-owner-exclusion" defer></script>\n</body>', 1)
    if language in ("en", "de"):
        source = LocalizedHTML(source, language).render()
    source = portfolio_share_metadata(source)
    return inline_cursor_styles(language_alternates(search_metadata(source, projects if projects is not None else load_projects()))).encode("utf-8")


def pack_scene_assets():
    """Balance original files across parallel, losslessly compressed downloads."""
    files = [(name, (ROOT / "space" / name).read_bytes()) for name in SPACE_FILES
             if name.startswith("textures/") and not name.endswith("-normal.webp")]
    groups = [[] for _ in range(SCENE_PACK_COUNT)]
    sizes = [0] * SCENE_PACK_COUNT
    for name, content in sorted(files, key=lambda item: len(item[1]), reverse=True):
        group = min(range(SCENE_PACK_COUNT), key=sizes.__getitem__)
        groups[group].append((name, content))
        sizes[group] += len(content)
    packed = {}
    for index, files in enumerate(groups):
        manifest = {}
        payload = bytearray()
        for name, content in files:
            manifest[name.removeprefix("textures/")] = [len(payload), len(content)]
            payload.extend(content)
        header = json.dumps(manifest, separators=(",", ":")).encode("utf-8")
        packed[f"space/scene-assets-{index}.gz"] = gzip.compress(len(header).to_bytes(4, "little") + header + payload, mtime=0)
    return packed


def space_preload_urls():
    """Discover the actual startup URLs, including cache versions, without running JS."""
    head = render_public_html((ROOT / "space/index.html").read_bytes()).decode().split("</head>", 1)[0]
    imports = json.loads(re.search(r'<script type="importmap">(.*?)</script>', head, re.S)[1])["imports"]
    urls = [url for url in re.findall(r'(?:src|href)="([^"]+)"', head) if url.startswith("/")]
    # The launch script is deliberately in the body so the loading canvas already exists.
    urls.extend(("/space/launch-scene.js", "/space/"))
    references = re.compile(r'''(?:\bfrom\s+|\bimport\s*(?:\(\s*)?|\bnew\s+URL\(\s*|\bfetch\(\s*)['"]([^'"]+)['"]''')
    seen = set()
    index = 0
    while index < len(urls):
        url = urls[index]
        index += 1
        if url in seen:
            continue
        seen.add(url)
        path = ROOT / urlsplit(url).path.lstrip("/")
        if path.suffix != ".js":
            continue
        source = path.read_text(encoding="utf-8")
        for reference in references.findall(source):
            if reference in imports:
                urls.append(imports[reference])
            elif reference.startswith(("/", "./", "../")):
                urls.append(urljoin(url, reference))
    template = re.search(r'fetch\(`(/space/scene-assets-\$\{index\}\.gz[^`]*)`', (ROOT / "space/scene-assets.js").read_text())[1]
    packs = [template.replace("${index}", str(index)) for index in range(SCENE_PACK_COUNT)]
    return list(dict.fromkeys([imports["three"], *packs, *urls]))


def check_ime_release():
    directory = ROOT / CURRENT / "downloads"
    prefix = f"{CURRENT}/downloads/"
    expected = {Path(name).name for name in PUBLIC if name.startswith(prefix) and name.endswith(".exe")}
    records = (directory / "SHA256SUMS.txt").read_text(encoding="utf-8").splitlines()
    names = []
    for record in records:
        match = re.fullmatch(r"[0-9a-fA-F]{64}  ([^/\\]+\.exe)", record)
        if match is None:
            raise ValueError("Invalid IMELayoutRouter SHA-256 record")
        names.append(match[1])
    if len(names) != len(expected) or set(names) != expected:
        raise ValueError("IMELayoutRouter installers and SHA-256 records must match")
    if {path.name for path in directory.glob("*.exe")} != expected:
        raise ValueError("The IMELayoutRouter download directory must contain only the listed installers")
    for page in ("index.html", "en.html"):
        if "__IME_RELEASE_DATE_" in (ROOT / CURRENT / page).read_text(encoding="utf-8"):
            raise ValueError("Set the IMELayoutRouter publication date before deploying")


def build(destination):
    check_ime_release()
    settings = json.loads((ROOT / "assets/identity.json").read_text(encoding="utf-8"))
    projects = load_projects()
    project_images = tuple(project["image"]["src"].lstrip("/") for project in projects["projects"])
    with tarfile.open(destination, "w") as archive:
        content = json.dumps(space_preload_urls(), separators=(",", ":")).encode("utf-8")
        info = tarfile.TarInfo("space/preload.json")
        info.size = len(content)
        info.mode = 0o644
        archive.addfile(info, io.BytesIO(content))
        for name, source in PAGE_ALIASES.items():
            content = render_public_html((ROOT / source).read_bytes(), settings, projects)
            info = tarfile.TarInfo(name)
            info.size = len(content)
            info.mode = 0o644
            archive.addfile(info, io.BytesIO(content))
        for name, source in LOCALIZED_PAGES.items():
            content = render_public_html((ROOT / source).read_bytes(), settings, projects, language=name.split("/", 1)[0])
            info = tarfile.TarInfo(name)
            info.size = len(content)
            info.mode = 0o644
            archive.addfile(info, io.BytesIO(content))
        for name, content in pack_scene_assets().items():
            info = tarfile.TarInfo(name)
            info.size = len(content)
            info.mode = 0o644
            archive.addfile(info, io.BytesIO(content))
        for name in dict.fromkeys(PUBLIC + identity_assets(settings) + project_images + catalog_pages(projects)):
            if not (ROOT / name).is_file() or (ROOT / name).is_symlink():
                raise ValueError(f"Expected a regular public file: {name}")
            if name == "assets/projects.json":
                content = (json.dumps(projects, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
                info = archive.gettarinfo(ROOT / name, arcname=name)
                info.size = len(content)
                archive.addfile(info, io.BytesIO(content))
            elif name.endswith(".html") or name == "sitemap.xml":
                content = sitemap(projects) if name == "sitemap.xml" else render_public_html((ROOT / name).read_bytes(), settings, projects)
                info = archive.gettarinfo(ROOT / name, arcname=name)
                info.size = len(content)
                archive.addfile(info, io.BytesIO(content))
            else:
                archive.add(ROOT / name, arcname=name)

        for name, page in IME_REDIRECTS.items():
            content = redirect(page)
            info = tarfile.TarInfo(name)
            info.size = len(content)
            info.mode = 0o644
            archive.addfile(info, io.BytesIO(content))
        for name, source in IME_SHARE_ALIASES.items():
            archive.add(ROOT / source, arcname=name)

        # Old direct installer links keep serving the exact same bytes.
        for name in PUBLIC:
            if not name.startswith(f"{CURRENT}/"):
                continue
            relative = name.removeprefix(f"{CURRENT}/")
            archive.add(ROOT / name, arcname=f"{LEGACY}/{relative}")


if __name__ == "__main__":
    build(sys.argv[1])
