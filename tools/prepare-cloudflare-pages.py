import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
from urllib.parse import quote


MAX_ASSET_SIZE = 25 * 1024 * 1024
REPOSITORY = Path(__file__).resolve().parents[1]


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def prepare(source, destination, revision, repository=REPOSITORY):
    source, destination = Path(source), Path(destination)
    if not re.fullmatch(r'[0-9a-f]{40}', revision):
        raise ValueError('A complete Git commit ID is required')
    if destination.exists() or not source.is_dir():
        raise ValueError('Use a built site and a new output directory')
    files = sorted(source.rglob('*'))
    if any(path.is_symlink() for path in files):
        raise ValueError('Published assets must be regular files')
    oversized = [path for path in files if path.is_file() and path.stat().st_size > MAX_ASSET_SIZE]
    sources = {}
    tracked = subprocess.check_output(['git', 'ls-tree', '-rz', '--name-only', revision, '--', 'site'], cwd=repository).decode().strip('\0').split('\0')
    for name in tracked:
        candidate = repository / name
        if not candidate.is_file() or candidate.stat().st_size <= MAX_ASSET_SIZE:
            continue
        content = subprocess.check_output(['git', 'show', f'{revision}:{name}'], cwd=repository)
        sources[hashlib.sha256(content).hexdigest()] = name
    redirects = []
    for path in oversized:
        original = sources.get(digest(path))
        if original is None:
            raise ValueError(f'No identical committed download for {path.relative_to(source)}')
        url = 'https://raw.githubusercontent.com/31916/31916.github.io/' + revision + '/' + quote(original, safe='/')
        redirects.append('/' + quote(path.relative_to(source).as_posix(), safe='/') + ' ' + url + ' 302')
    oversized = set(oversized)
    for path in files:
        if not path.is_file() or path in oversized:
            continue
        target = destination / path.relative_to(source)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target)
    destination.mkdir(parents=True, exist_ok=True)
    cache_headers = destination / '_headers'
    if not cache_headers.exists():
        cache_headers.write_text('/*\n  Cache-Control: public, max-age=600\n')
    rules = destination / '_redirects'
    existing = rules.read_text() if rules.exists() else ''
    rules.write_text(existing.rstrip() + ('\n' if existing else '') + '\n'.join(redirects) + '\n')
    # Deleted static files can remain in the custom domain's edge cache.
    # Invoke the empty 404 responder only for retired URLs; all other routes stay static.
    retired = [path for base in ("/ime", "/IMERayoutLouter", "/IMELayOutRouter")
               for path in (base, base + "/*")]
    retired.extend("/IMELayoutRouter/downloads/ImeLayoutRouter-" + version
                   for version in ("V*", "2.0.*", "1.1.*"))
    (destination / "_routes.json").write_text(json.dumps({
        "version": 1, "include": retired, "exclude": []
    }) + "\n", encoding="utf-8")
    (destination / "_worker.js").write_text(
        'export default {\n'
        '  fetch() {\n'
        '    return new Response(null, { status: 404, headers: {\n'
        '      "Cache-Control": "no-store", "X-Robots-Tag": "noindex"\n'
        '    } });\n'
        '  }\n'
        '};\n', encoding="utf-8")
    return len(redirects)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    parser.add_argument('revision')
    args = parser.parse_args()
    print(f'Prepared Cloudflare Pages; {prepare(args.source, args.destination, args.revision)} download URLs preserved')
