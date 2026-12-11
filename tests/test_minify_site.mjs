import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { test } from 'node:test';
import { minifySite } from '../tools/minify-site.mjs';

test('published minification preserves globals, modules, shader strings and non-code assets', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), '31916-minify-'));
  try {
    await mkdir(path.join(root, 'assets'));
    await mkdir(path.join(root, 'vendor'));
    const shader = 'uniform vec3 tint;\nvoid main() {\n  gl_FragColor = vec4(tint, 1.);\n}\n';
    const classic = `
      // Whitespace and this explanatory comment are unnecessary in the published script.
      const shaderSource = ${JSON.stringify(shader)};
      function multiplyValue(value) { return value * 3; }
      globalThis.result = { value: multiplyValue(4), name: multiplyValue.name, shader: shaderSource };
    `;
    await writeFile(path.join(root, 'classic.js'), classic);
    await writeFile(path.join(root, 'dependency.mjs'), 'export const factor = 2;\n');
    await writeFile(path.join(root, 'module.mjs'), `
      import { factor } from './dependency.mjs';
      // Module imports and exported API names must remain usable after publication.
      export function readShader() { return ${JSON.stringify(shader)}; }
      export const value = factor * 5;
    `);
    const translations = { en: { '項目名': 'Section label' }, de: { '項目名': 'Bereich' } };
    await writeFile(path.join(root, 'assets/translations.json'), JSON.stringify(translations, null, 2));
    const model = { labels: ['あ', 'い'], weights: [[0.125, -1.2345678901234567], [1e-10, 9007199254740991]] };
    await writeFile(path.join(root, 'model.json'), JSON.stringify(model, null, 2));
    await writeFile(path.join(root, 'style.css'), 'body { --gap: .5rem; padding: calc(var(--gap) + 1px); }\n');
    await writeFile(path.join(root, 'vendor/library.js'), 'Vendor library kept byte-for-byte.');
    const binary = Buffer.from([0, 255, 31, 128, 65]);
    await writeFile(path.join(root, 'download.zip'), binary);
    const stats = await minifySite(root);
    assert.ok(stats.after < stats.before);
    const published = await readFile(path.join(root, 'classic.js'), 'utf8');
    assert.ok(published.length < classic.length);
    const before = {}, after = {};
    vm.runInNewContext(classic, before);
    vm.runInNewContext(published, after);
    assert.equal(JSON.stringify(after.result), JSON.stringify(before.result));
    const module = await import(pathToFileURL(path.join(root, 'module.mjs')));
    assert.equal(module.readShader(), shader);
    assert.equal(module.readShader.name, 'readShader');
    assert.equal(module.value, 10);
    assert.deepEqual(JSON.parse(await readFile(path.join(root, 'assets/translations.json'), 'utf8')), translations);
    assert.deepEqual(JSON.parse(await readFile(path.join(root, 'model.json'), 'utf8')), model);
    assert.ok((await readFile(path.join(root, 'model.json'), 'utf8')).length < JSON.stringify(model, null, 2).length);
    assert.match(await readFile(path.join(root, 'style.css'), 'utf8'), /calc\(var\(--gap\) \+ 1px\)/);
    assert.equal(await readFile(path.join(root, 'vendor/library.js'), 'utf8'), 'Vendor library kept byte-for-byte.');
    assert.deepEqual(await readFile(path.join(root, 'download.zip')), binary);
  } finally {
    await rm(root, { recursive: true });
  }
});
