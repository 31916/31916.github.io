import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { articleShareData, articleShareTargets, canShareArticle, shareArticle, shareDataForButton } from '../site/js/article-share.mjs';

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
  }, () => assert.fail('Unexpected fallback'));
  assert.equal(result, 'shared');
  assert.deepEqual(payload, { title: article.title, url: article.url });
  assert.deepEqual(validated, payload);
  assert.equal(Object.hasOwn(payload, 'files'), false);
  assert.equal(Object.hasOwn(payload, 'text'), false);
  assert.equal(payload.url, article.url);
});

test('link sharing works when a browser supports share but does not expose canShare', async () => {
  let payload;
  assert.equal(await shareArticle(article, { async share(data) { payload = data; } },
    () => assert.fail('Link sharing must not require file sharing support')), 'shared');
  assert.equal(payload.url, article.url);
});

test('cancelling native sharing does not open the web chooser', async () => {
  const result = await shareArticle(article, { async share() {
    throw Object.assign(new Error('Cancelled'), { name: 'AbortError' });
  } }, () => assert.fail('Cancellation must end sharing'));
  assert.equal(result, 'cancelled');
});

test('unsupported browsers and native errors open working web share options', async () => {
  const unexpectedShare = async () => assert.fail('Unsupported native sharing must not run');
  for (const platform of [
    {},
    { share: unexpectedShare, canShare: () => false },
    { share: unexpectedShare, canShare: () => { throw new Error('Unsupported'); } },
    { async share() { throw new Error('Share failed'); } },
    { canShare: () => true },
  ]) {
    let opened = 0;
    assert.equal(await shareArticle(article, platform, () => { opened++; }), 'web');
    assert.equal(opened, 1);
  }
});

test('web share links preserve the article URL, Japanese text and reserved characters', () => {
  const data = { title: 'TOEIC L&R / 日本語？ + #50%', url: 'https://31916.ch/posts/test/?a=1&b=日本語#section', image: article.image };
  const targets = articleShareTargets(data);
  const line = new URL(targets.line);
  const x = new URL(targets.x);
  assert.equal(line.origin + line.pathname, 'https://social-plugins.line.me/lineit/share');
  assert.equal(x.origin + x.pathname, 'https://x.com/intent/tweet');
  for (const target of [line, x]) {
    assert.equal(target.searchParams.get('url'), data.url);
    assert.equal(target.searchParams.get('text'), data.title);
    assert.equal(target.href.includes(encodeURIComponent(data.image)), false);
  }
  const email = new URL(targets.email);
  assert.equal(email.protocol, 'mailto:');
  assert.equal(email.searchParams.get('subject'), data.title);
  assert.equal(email.searchParams.get('body'), data.title + '\r\n' + data.url);
  assert.equal(targets.email.includes('+'), false);
});

test('every real post shares its own canonical article link through native and web targets', async () => {
  const catalog = JSON.parse(readFileSync(new URL('../site/assets/projects.json', import.meta.url)));
  const posts = catalog.projects.filter((post) => post.topic || post.topics);
  assert.ok(posts.length > 0);
  for (const post of posts) {
    const data = shareDataForButton({ dataset: {
      shareTitle: post.title,
      shareUrl: 'https://31916.ch' + post.href,
      shareImage: post.image.src,
      shareImageAlt: post.image.alt,
    } }, { title: '投稿', url: 'https://31916.ch/posts/' });
    let payload;
    await shareArticle(data, { async share(value) { payload = value; } }, () => assert.fail('Unexpected fallback'));
    assert.equal(payload.title, post.title);
    assert.equal(payload.url, 'https://31916.ch' + post.href);
    assert.equal(Object.hasOwn(payload, 'files'), false);
    const targets = articleShareTargets(data);
    for (const url of [targets.line, targets.x]) assert.equal(new URL(url).searchParams.get('url'), payload.url);
    assert.ok(new URL(targets.email).searchParams.get('body').endsWith(payload.url));
  }
});

test('capability validation and article defaults do not depend on thumbnail files', () => {
  assert.equal(canShareArticle(article, {}), false);
  assert.equal(canShareArticle(article, { share() {} }), true);
  assert.equal(canShareArticle(article, { share() {}, canShare: () => false }), false);
  assert.deepEqual(articleShareData(article), { title: article.title, url: article.url });
  assert.deepEqual(shareDataForButton({ dataset: {} }, article), { ...article, imageAlt: undefined });
});
