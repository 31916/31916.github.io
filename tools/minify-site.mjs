import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

export async function minifySite(directory) {
  const root = path.resolve(directory);
  let before = 0, after = 0, files = 0;
  async function visit(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const filename = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'vendor') await visit(filename);
        continue;
      }
      if (!entry.isFile()) continue;
      const extension = path.extname(filename);
      const translations = path.relative(root, filename).split(path.sep).join('/') === 'assets/translations.json';
      if (!translations && !['.js', '.mjs', '.css'].includes(extension)) continue;
      const source = await readFile(filename, 'utf8');
      const code = translations ? JSON.stringify(JSON.parse(source)) + '\n' : (await transform(source, {
        loader: extension === '.css' ? 'css' : 'js',
        minifyWhitespace: true,
        minifyIdentifiers: true,
        minifySyntax: false,
        treeShaking: false,
        ignoreAnnotations: true,
        keepNames: extension !== '.css',
        legalComments: 'inline',
        charset: 'utf8',
        target: 'es2022',
      })).code;
      const original = Buffer.byteLength(source), compressed = Buffer.byteLength(code);
      before += original;
      after += Math.min(original, compressed);
      if (compressed < original) { await writeFile(filename, code); files++; }
    }
  }
  await visit(root);
  return { files, before, after, saved: before - after };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Usage: minify-site.mjs BUILT_SITE_DIRECTORY');
  console.log(JSON.stringify(await minifySite(process.argv[2])));
}
