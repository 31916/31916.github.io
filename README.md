# Harry / 31916

Personal portfolio at **https://31916.ch/**. Plain HTML, CSS, JavaScript and original SVG illustrations; no JavaScript framework or client-side dependencies.

## ファイルの置き場所

公開サイトの編集は `site/` で行います。公開時に `site/` の中身がサイトのルートになるため、ページのURLは変わりません。

| 場所 | 内容 |
|---|---|
| `site/index.html` | ホーム |
| `site/resume/`・`site/projects/`・`site/hobbies/` | 履歴書・制作物・趣味 |
| `site/posts/`・`site/google-forms-profile/` | 投稿・記事 |
| `site/space/`・`site/syukei/` | 天王星版・手形認識 |
| `site/IMELayoutRouter/`・`site/IdeaDesigns/`・`site/NumberCursors/` | 製品の配布ページ・配布ファイル |
| `site/assets/`・`site/css/`・`site/js/` | サイト共通の画像・データ・スタイル・処理 |
| `tools/`・`tests/` | ビルド・検査用コード |
| `local/` | Git管理・公開の対象外の作業用出力とメモ |

`site/IMELayoutRouter/` は配布サイトです。アプリ本体のソースは、別の `31916/ImeLayoutRouter` リポジトリで管理します。

## Pages

- `site/index.html`: a home with an introduction, email and GitHub, X and Mastodon contact links.
- `site/projects/index.html` lists projects with Apps & Tools, Websites, Research and Idea Designs filters. Posts have their own page.
- `site/posts/index.html` is the independent Posts navigation page, with IT & technology, Languages and Qualifications filters. It uses the same linked cards and arrows as Projects, without a visible introduction block.
- `site/google-forms-profile/` publishes at `/automation/` and explains applicant-profile automation with Google Apps Script, links to copyable native Google templates, and provides `setup.gs`. Actual screenshots cover setup, generated documents, PDF output and Gmail delivery.
- `site/resume/index.html`: separate education and work timelines, a qualifications list, and a technology stack with icons.
- `site/about/index.html`: compatibility redirect to Resume.
- `site/hobbies/index.html`: sports with experience, clubs and results, games, anime and manga. Styles are in `site/css/hobbies.css`.
- `site/syukei/`: live, per-hand Japanese fingerspelling recognition for 41 static kana. The browser model learns from MIT-licensed landmark data and rejects uncertain poses. See [training and evaluation](site/syukei/MODEL.md).
- `site/IMELayoutRouter/`: product website sources, published at `/ime/` and `/ime/en/`, and installer distribution.
- `site/IdeaDesigns/` publishes Idea Designs in English at `/design/` (`index.html`) and Japanese at `/design/ja/` (`ja.html`). Keep both versions in sync. Add each release as its own article with a unique, stable ID. Its Share button uses that ID as the link fragment. `site/Design/` and `site/Design/en.html` redirect to `/design/`.
- `site/NumberCursors/`: cursor release assets and redirects from the original download pages.
- `site/404.html`: missing-page recovery.

Shared portfolio styles are in `site/css/styles.css`; navigation and project filters are in `site/js/scripts.js`. Resume adds `site/css/resume.css`. Header markup is static in each page. The build renders `site/assets/footer.html` into every active portfolio and product page; `site/css/footer.css` keeps contact information and copyright in the normal document flow. Update the stylesheet/script version query in each page when changing these files.

Public Japanese page links omit `lang=ja` and cache versions. Home, Projects, Posts, Resume and Hobbies have English URLs under `/en/` and German URLs under `/de/`. Existing `?lang=en` and `?lang=de` links still work and are normalized without reloading the page. Other interactive pages retain the language query. The build publishes the short product routes from the existing source files; shared navigation normalizes old page addresses while preserving fragments and meaningful parameters. Existing installer URLs remain available without duplicating the installer files for the new page routes.

The home body fills the viewport when its content fits and scrolls naturally on smaller screens. The home header uses the same shared styles as every other portfolio page. Check the home at phone portrait/landscape, tablet and desktop sizes in Japanese, English and German when changing its content.

After the home has loaded and interaction has stopped for 1.5 seconds, it warms the browser's HTTP cache for the Uranus version. Requests run one at a time at low priority, pause between files during interaction or while hidden, and are skipped on reported data-saving or 2G connections. This does not execute the 3D scene. The build generates `space/preload.json` from the current startup references so versioned URLs match those used after navigation. The six-second launch animation and rendering quality are unchanged.

## Editing the project catalog

To add a project to `site/assets/projects.json`, copy a catalog entry, assign a unique `id`, and update its title, link and image. Set `category` to `software`, `research`, `idea-design` or `webpage`. For posts, set `topic` to `technology`, `languages`, or `qualifications`, or use `topics` for multiple classifications; filter counts are derived from the catalog. Add translations for new visible text and image descriptions in `site/assets/translations.json`. The build validates the catalog, renders both listings into HTML, and automatically includes local project images. Page-specific catalog and post styles are in `site/css/projects.css`.

The checked-in HTML includes the current cards for direct preview. After editing the catalog, preview the generated `tools/build-pages.py` output to see the new selection; deployment always uses the catalog. On Windows, extract current paths only for preview, excluding the case-sensitive `IMELayOutRouter/` aliases to avoid overwriting the current product directory.

Set `language` to `ja` for posts available only in Japanese. Their titles, tags, descriptions and image alt text stay in Japanese when the site language changes. Their text areas show diagonal shading, while thumbnails have only a light dimming and a translated language notice, when English or German is selected; Japanese visitors see the normal card. The article and share links stay usable. This translation exclusion applies only to Japanese-only posts, so future posts in other languages can use the normal translation system.

The IMELayoutRouter project card uses the existing, uncropped `site/IMELayoutRouter/social-ja-v2.png` social image and links to `/ime/`. Product files and downloads remain maintained separately.

## Changing identity images

The header uses `site/assets/identity/31916-transparent.png`, a transparent cutout of the owner-supplied logo. The original upload remains unchanged at `site/assets/identity/31916.png`; the home page has no portrait. To add or replace artwork:

1. Put the image in `site/assets/identity/` (SVG, PNG, JPEG, WebP, GIF or AVIF).
2. Edit `site/assets/identity.json`: the build renders `logo.src` into every portfolio header. Use a path such as `/assets/identity/logo.svg` and set descriptive `alt` text.
3. Keep `logo.src` empty to use the text mark. The build automatically includes the configured image file; no build-manifest edit is needed.

The HTML contains the logo image on first render, with reserved dimensions and eager loading; JavaScript never swaps the header logo after loading. After changing logo settings, preview the extracted output of `tools/build-pages.py` to check the configured header. The checked-in HTML also contains the current logo for direct local preview.

The dot-color overlay uses `site/assets/identity/31916-mask.png`, a grayscale-and-alpha copy of the configured `31916-transparent.png`. Its dimensions and alpha channel match the logo exactly; the unused color channels are omitted to reduce the separate CSS mask request. Regenerate the mask when replacing that logo file.

The site uses the configured logo; personal portrait images are not included in the public package.

## Local preview

For a quick source preview, run `python3 -m http.server 8000 --directory site` from the repository root, then open `http://localhost:8000`.

To include the generated short URLs and shared footer, preview the same package used for publication:

```sh
portfolio_preview=$(mktemp -d)
python3 tools/build-pages.py "$portfolio_preview/site.tar"
mkdir "$portfolio_preview/site"
tar -xf "$portfolio_preview/site.tar" -C "$portfolio_preview/site"
python3 -m http.server 8000 --directory "$portfolio_preview/site"
```

## Quality checks

Install the pinned quality tools with `npm ci`, then run the Python and Node unit tests with `npm test`. The remaining checks operate on a directory extracted from `tools/build-pages.py` output:

- `npm run check:links -- /absolute/path/to/built-site` validates internal files, letter case and page fragments. `tools/internal-link-allowlist.txt` contains the documented exception for the separately deployed `/himoparty/` GitHub Pages project.
- `npm run check:html -- /absolute/path/to/built-site` validates published HTML while excluding Search Console verification files, which are intentionally plain verification tokens.
- Run `npx playwright install chromium` once, then use `npm run check:axe -- /absolute/path/to/built-site` to audit the public routes with axe.
- Set `SITE_DIR` to the built-site directory and run `npm run check:lighthouse` to enforce the scores and performance budgets in `lighthouserc.cjs`.

The Pages workflow runs all of these gates before it uploads or deploys the artifact.

The published archive contains case-sensitive legacy aliases. On a case-insensitive local filesystem, extract `design/index.html` and `design/ja/index.html` last before running browser checks; the Linux CI job validates the complete case-sensitive artifact.

## Article sharing

Article share buttons open a preview of the selected title and thumbnail with a single Share action. Native sharing passes the article title and canonical URL without image files, avoiding apps that discard link captions on image attachments. Browsers without native sharing, or where it fails, offer LINE, X and email share links. Native cancellation ends sharing without opening this fallback. Article Open Graph tags provide the thumbnail and title for link previews; the receiving service controls whether it displays the preview.

The five main portfolio pages and their English/German versions use `site/assets/art/portfolio-home-{ja,en,de}.jpg` for Open Graph and large Twitter cards. These are unmodified 1200×630 browser screenshots of the published home page in each language, including its real navigation, introduction and contact footer. Recapture the public page after fonts and images finish loading when updating them. The previous `portfolio-share.png` remains available for cached previews. Product and individual article thumbnails remain independent.

## Languages

The portfolio supports Japanese, English and German through the header language selector. `site/assets/translations.json` stores entries that differ from the normalized Japanese source text. The build generates the English and German HTML for the five main portfolio pages from these same entries, including self-canonical URLs, reciprocal `hreflang` links and localized structured data. IMELayoutRouter and Idea Designs link their existing Japanese/English pages as language alternatives. Generated pages are listed in the root sitemap; no separate translated source copies need maintenance. Japanese-only articles retain their original content and URLs.

`site/js/i18n.js` applies translations to text, metadata and accessible labels without replacing page markup. Generated pages retain their Japanese text references for switching languages in place. When editing source copy, update its translations too.

A valid `?lang=ja`, `?lang=en` or `?lang=de` takes priority, followed by the URL language and then the saved browser preference. The default is Japanese. Navigation retains the selected language, and explicit selections persist locally when storage is available. Each generated page remains readable in its published language if scripts or translation loading are unavailable.

The separate IMELayoutRouter product site keeps its existing Japanese/English pages; English and German portfolio visitors are linked to its English page and see the existing English social image.

## Publishing

Pushes to `main` deploy through `.github/workflows/pages.yml`. `tools/build-pages.py` builds the public archive, including the case-sensitive `IMELayOutRouter` legacy aliases. Add any new public page/directory inside `site/` to `PUBLIC` in that script. Existing installer checksum checks run during deployment.

The same verified artifact is also published to the Free Cloudflare Pages project `portfolio-31916`, which serves `31916.ch`. `tools/prepare-cloudflare-pages.py` copies the artifact without changing page content and retains the original ten-minute browser cache policy. Files larger than the Pages 25MiB limit use their existing download paths with redirects to identical, commit-pinned files in this public GitHub repository. Both current and case-sensitive legacy installer paths are retained. Automatic deployment uses the Pages-only `CLOUDFLARE_PAGES_TOKEN` secret in the existing `github-pages` environment, restricted to `main`; credentials never belong in the repository.

`/CMS/` stays on the personal CMS Worker. The separately published `/himoparty/` and `/URANUS_TAROT/` projects keep their repositories and publication workflows; dedicated Worker routes serve their GitHub Pages content at these same public paths, without forwarding administrator cookies or credentials. The default GitHub Pages hostname supplies the upstream HTTPS certificate, so public delivery no longer depends on a proxied custom-domain certificate at GitHub.

Before publication, `npm run build:minify -- BUILT_SITE_DIRECTORY` removes unnecessary whitespace and local identifier length from published JavaScript and CSS, and compacts JSON data. Editable source files retain their formatting. The minifier preserves function names, legal notices and JavaScript string contents; vendor libraries, images and downloads are unchanged. Browser checks run against this optimized output.

The build generates `sitemap.xml` from canonical, indexable public pages and the project/post catalog, including the separately deployed `/himoparty/` project. Redirects and local `noindex` pages are excluded. Page and article structured data use existing metadata and catalog text; they add no visible content. Submit the root sitemap in Search Console after publication. Sitemap submission and indexing requests do not guarantee inclusion in search results.

The unoutlined Number Cursors 4 download is `site/NumberCursors/downloads/Number_Cursors_4.zip`; the outlined variant is `site/NumberCursors/downloads/Number_Cursors_4_Outlined.zip`. Rebuild them with `python3 tools/build-number-cursors.py site/NumberCursors/windows-source.zip` and `python3 tools/build-number-cursors.py --outlined site/NumberCursors/windows-outlined-source.zip`. Each ZIP packages Windows, macOS, and Linux themes, with separate scheme names and installation paths for the two variants. The builder includes `site/NumberCursors/README.txt` as `Windows/README.txt`, adapting it for the outlined variant. Refresh both entries in `site/NumberCursors/downloads/SHA256SUMS.txt`.

Most SVG art in `site/assets/art/` was drawn for this portfolio. The Google Forms article thumbnail uses sourced Google service logos and the Bootstrap resume icon; sources and licensing are recorded in `site/assets/art/google-forms-profile-icons-LICENSE.txt`. Article screenshots are actual Google Workspace captures using fictional applicant details. The displayed resume is a duplicate with its email field anonymized, and the Gmail screenshot omits the sender header and sidebar. `tools/build-article-previews.py` produces lossless crops of the actual screenshots; the article viewer supports fitting, natural-size viewing and opening the original capture. No UI is redrawn.
