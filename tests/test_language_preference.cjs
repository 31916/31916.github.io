const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');
const { resolve } = require('node:path');

for (const [file, name] of [['site/js/i18n.js', 'readPreference'], ['site/space/language.js', 'preference']]) {
  const source = readFileSync(resolve(__dirname, '..', file), 'utf8');
  const start = source.indexOf(`  function ${name}()`);
  assert.ok(start >= 0);
  const script = new vm.Script(source.slice(start, source.indexOf('\n  }', start) + 4) + `\n${name}();`);
  const choose = ({ path = '/', query = '', saved, preferences = ['en-US'], language = 'en-US', blocked = false } = {}) => script.runInNewContext({
    languages: ['ja', 'en', 'de'], supported: ['ja', 'en', 'de'], storageKey: '31916-language', URL,
    location: { href: `https://31916.ch${path}${query}`, pathname: path },
    navigator: { languages: preferences, language },
    localStorage: { getItem() { if (blocked) throw new Error('Storage unavailable'); return saved; } },
  });

  test(`${file}: browser priorities, region tags, and English fallback`, () => {
    for (const [preferences, expected] of [
      [['ja-JP'], 'ja'], [['en-GB'], 'en'], [['de-CH'], 'de'], [['DE-at'], 'de'],
      [['fr-FR', 'de-DE', 'en-US'], 'en'], [['fr-FR', 'ja-JP'], 'en'], [['fr-FR'], 'en'],
      [['de-DE', 'ja-JP', 'en-US'], 'de'], [['ja-JP', 'en-US'], 'ja'],
    ]) assert.equal(choose({ preferences }), expected);
    assert.equal(choose({ preferences: [], language: 'de-DE' }), 'de');
    assert.equal(choose({ preferences: null, language: 'ja-JP' }), 'ja');
  });

  test(`${file}: explicit and saved choices take priority, with storage failure support`, () => {
    assert.equal(choose({ saved: 'ja', preferences: ['de-DE'] }), 'ja');
    assert.equal(choose({ query: '?lang=de', saved: 'ja' }), 'de');
    assert.equal(choose({ query: '?lang=ja', saved: 'en' }), 'ja');
    assert.equal(choose({ query: '?lang=fr', saved: 'de' }), 'de');
    assert.equal(choose({ saved: 'invalid', preferences: ['de-DE'] }), 'de');
    assert.equal(choose({ blocked: true, preferences: ['de-DE'] }), 'de');
    if (name === 'readPreference') {
      assert.equal(choose({ path: '/en/resume/', saved: 'ja', preferences: ['de-DE'] }), 'en');
      assert.equal(choose({ path: '/de/', query: '?lang=ja' }), 'ja');
    }
  });
}
