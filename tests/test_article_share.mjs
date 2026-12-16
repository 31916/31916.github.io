import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { canShareArticleImage, createArticleShareFile, shareArticle, shareDataForButton } from '../site/js/article-share.mjs';

const article = {
  title: 'Google Formから履歴書を自動作成し、メールで送る方法',
  url: 'https://31916.ch/automation/',
  image: 'https://31916.ch/assets/art/google-forms-profile.png',
};
const thumbnail = new File(['thumbnail bytes'], 'thumbnail.png', { type: 'image/png' });
const filePlatform = (share) => ({ share, canShare: ({ files }) => files?.length === 1 });

test('native sharing includes the actual thumbnail and article URL in its caption', async () => {
  let payload;
  const result = await shareArticle(article, filePlatform(async (data) => { payload = data; }), () => assert.fail('Unexpected fallback'), thumbnail);
  assert.equal(result, 'shared');
  assert.deepEqual(payload, { title: article.title, text: article.title + '\n' + article.url, files: [thumbnail] });
});

test('cancelling image sharing does not open another dialog', async () => {
  const result = await shareArticle(article, filePlatform(async () => {
    throw Object.assign(new Error('Cancelled'), { name: 'AbortError' });
  }), () => assert.fail('Cancellation must end sharing'), thumbnail);
  assert.equal(result, 'cancelled');
});

test('unavailable image sharing keeps the thumbnail preview instead of silently sharing only a URL', async () => {
  const unexpectedShare = async () => assert.fail('A thumbnail must accompany native sharing');
  for (const [platform, file] of [
    [{}, thumbnail],
    [{ share: unexpectedShare }, thumbnail],
    [{ share: unexpectedShare, canShare: () => false }, thumbnail],
    [{ share: unexpectedShare, canShare: () => { throw new Error('Unsupported'); } }, thumbnail],
    [filePlatform(unexpectedShare), undefined],
    [filePlatform(async () => { throw new Error('Share failed'); }), thumbnail],
  ]) {
    let opened = 0;
    assert.equal(await shareArticle(article, platform, () => { opened++; }, file), 'unavailable');
    assert.equal(opened, 1);
  }
});

test('each real post supplies its own unchanged raster bytes, caption and link', async () => {
  const catalog = JSON.parse(readFileSync(new URL('../site/assets/projects.json', import.meta.url)));
  const posts = catalog.projects.filter((post) => post.topic || post.topics);
  for (const post of posts) {
    const imagePath = post.image.src.replace(/\.svg$/, '.png');
    const bytes = readFileSync(new URL('../site' + imagePath, import.meta.url));
    const data = shareDataForButton({ dataset: {
      shareTitle: post.title,
      shareUrl: 'https://31916.ch' + post.href,
      shareImage: 'https://31916.ch' + imagePath,
      shareImageAlt: post.image.alt,
    } }, { title: '投稿', url: 'https://31916.ch/posts/' });
    let request;
    const file = await createArticleShareFile(data, async (url, options) => {
      request = { url, options };
      return new Response(bytes, { headers: { 'Content-Type': 'image/png' } });
    });
    assert.equal(request.url, data.image);
    assert.equal(request.options.credentials, 'omit');
    assert.equal(file.name, imagePath.split('/').pop());
    assert.equal(file.type, 'image/png');
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), bytes);
    let payload;
    await shareArticle(data, filePlatform(async (value) => { payload = value; }), () => assert.fail('Unexpected fallback'), file);
    assert.equal(payload.title, post.title);
    assert.equal(payload.text, post.title + '\nhttps://31916.ch' + post.href);
    assert.equal(payload.files[0], file);
  }
});

test('a failed, empty or HTML response cannot be attached as an article thumbnail', async () => {
  for (const response of [
    new Response('Not found', { status: 404 }),
    new Response('<html>Error</html>', { headers: { 'Content-Type': 'text/html' } }),
    new Response('', { headers: { 'Content-Type': 'image/png' } }),
  ]) {
    await assert.rejects(createArticleShareFile(article, async () => response));
  }
});

test('image capability checks and default share data handle unsupported platforms', () => {
  assert.equal(canShareArticleImage(article, {}, thumbnail), false);
  assert.deepEqual(shareDataForButton({ dataset: {} }, article), { ...article, imageAlt: undefined });
});
