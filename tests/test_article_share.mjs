import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { articleShareData, canShareArticle, shareArticle, shareDataForButton } from '../site/js/article-share.mjs';

const article = {
  title: 'Google Formから履歴書を自動作成し、メールで送る方法',
  url: 'https://31916.ch/automation/',
  image: 'https://31916.ch/assets/art/google-forms-profile.png',
};

test('native sharing sends one article link without image or text attachments', async () => {
  let payload;
  let validated;
  const result = await shareArticle(article, {
    canShare(data) { validated = data; return true; },
    async share(data) { payload = data; },
  });
  assert.equal(result, 'shared');
  assert.deepEqual(payload, { title: article.title, url: article.url });
  assert.deepEqual(validated, payload);
  assert.equal(Object.hasOwn(payload, 'files'), false);
  assert.equal(Object.hasOwn(payload, 'text'), false);
  assert.equal(payload.url, article.url);
});

test('link sharing works when a browser supports share but does not expose canShare', async () => {
  let payload;
  assert.equal(await shareArticle(article, { async share(data) { payload = data; } }), 'shared');
  assert.equal(payload.url, article.url);
});

test('cancelling native sharing does not copy the URL', async () => {
  const result = await shareArticle(article, { async share() {
    throw Object.assign(new Error('Cancelled'), { name: 'AbortError' });
  }, clipboard: { writeText() { assert.fail('Cancellation must end sharing'); } } });
  assert.equal(result, 'cancelled');
});

test('unsupported browsers and native errors copy only the canonical article URL', async () => {
  const unexpectedShare = async () => assert.fail('Unsupported native sharing must not run');
  for (const platform of [
    {},
    { share: unexpectedShare, canShare: () => false },
    { share: unexpectedShare, canShare: () => { throw new Error('Unsupported'); } },
    { async share() { throw new Error('Share failed'); } },
    { canShare: () => true },
  ]) {
    const copied = [];
    platform.clipboard = { async writeText(value) { copied.push(value); } };
    assert.equal(await shareArticle(article, platform), 'copied');
    assert.deepEqual(copied, [article.url]);
  }
});

test('copying a URL preserves Japanese text and reserved characters without adding a share destination', async () => {
  const data = { title: 'TOEIC L&R / 日本語？ + #50%', url: 'https://31916.ch/posts/test/?a=1&b=日本語#section', image: article.image };
  let copied;
  assert.equal(await shareArticle(data, { clipboard: { async writeText(value) { copied = value; } } }), 'copied');
  assert.equal(copied, data.url);
});

test('every real post shares and copies its own canonical article link', async () => {
  const catalog = JSON.parse(readFileSync(new URL('../site/assets/projects.json', import.meta.url)));
  const posts = catalog.projects.filter((post) => post.topic || post.topics);
  assert.ok(posts.length > 0);
  for (const post of posts) {
    const data = shareDataForButton({ dataset: {
      shareTitle: post.title,
      shareUrl: 'https://31916.ch' + post.href,
    } }, { title: '投稿', url: 'https://31916.ch/posts/' });
    let payload;
    await shareArticle(data, { async share(value) { payload = value; } });
    assert.equal(payload.title, post.title);
    assert.equal(payload.url, 'https://31916.ch' + post.href);
    assert.equal(Object.hasOwn(payload, 'files'), false);
    let copied;
    await shareArticle(data, { clipboard: { async writeText(value) { copied = value; } } });
    assert.equal(copied, payload.url);
  }
});

test('capability validation and article defaults do not depend on thumbnail files', () => {
  assert.equal(canShareArticle(article, {}), false);
  assert.equal(canShareArticle(article, { share() {} }), true);
  assert.equal(canShareArticle(article, { share() {}, canShare: () => false }), false);
  assert.deepEqual(articleShareData(article), { title: article.title, url: article.url });
  assert.deepEqual(shareDataForButton({ dataset: {} }, article), { title: article.title, url: article.url });
});

test('clipboard failures are reported instead of claiming the URL was copied', async () => {
  await assert.rejects(shareArticle(article, { clipboard: { async writeText() { throw new Error('Clipboard denied'); } } }), /Clipboard denied/);
});
