import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shareArticle, shareDataForButton } from '../site/js/article-share.mjs';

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

test('sharing different cards sends each article instead of the listing page', async () => {
  const listing = { title: '投稿', url: 'https://31916.ch/posts/', image: '', imageAlt: '' };
  const sent = [];
  for (const [title, path] of [['TOEICの勉強方法', 'posts/toeic-600-to-800/'], ['Google Formの自動化', 'automation/']]) {
    const data = shareDataForButton({ dataset: {
      shareTitle: title,
      shareUrl: `https://31916.ch/${path}`,
      shareImage: `https://31916.ch/assets/${path.split('/')[0]}.png`,
      shareImageAlt: title,
    } }, listing);
    assert.equal(data.title, title);
    assert.equal(data.imageAlt, title);
    assert.ok(data.image.endsWith('.png'));
    await shareArticle(data, { share: async (payload) => { sent.push(payload); } }, () => assert.fail('Unexpected fallback'));
  }
  assert.deepEqual(sent, [
    { title: 'TOEICの勉強方法', url: 'https://31916.ch/posts/toeic-600-to-800/' },
    { title: 'Google Formの自動化', url: 'https://31916.ch/automation/' },
  ]);
  assert.deepEqual(shareDataForButton({ dataset: {} }, article), { ...article, imageAlt: undefined });
});
