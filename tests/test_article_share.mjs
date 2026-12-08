import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shareArticle } from '../js/article-share.mjs';

const article = {
  title: 'Google Formから履歴書を自動作成し、メールで送る方法',
  url: 'https://31916.ch/automation/',
  image: 'https://31916.ch/assets/art/google-forms-profile.png',
};

test('native sharing receives the article title and canonical URL', async () => {
  let payload;
  await shareArticle(article, { share: async (data) => { payload = data; } }, () => assert.fail('Unexpected fallback'));
  assert.deepEqual(payload, { title: article.title, url: article.url });
});

test('cancelling native sharing does not open another dialog', async () => {
  await shareArticle(article, {
    share: async () => { throw Object.assign(new Error('Cancelled'), { name: 'AbortError' }); },
  }, () => assert.fail('Cancellation must end sharing'));
});

test('an unavailable or failed native share opens the URL-copy dialog once', async () => {
  for (const platform of [{}, { share: async () => { throw new Error('Unsupported'); } }]) {
    let opened = 0;
    await shareArticle(article, platform, () => { opened++; });
    assert.equal(opened, 1);
  }
});
