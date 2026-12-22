import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { sportMonths, formatSportDuration } from '../site/js/sport-duration.mjs';

test('sports reach their existing durations in April 2027 and advance by calendar month', () => {
  for (const [date, expected] of [
    [new Date(2026, 11, 1), [68, 20, 2]],
    [new Date(2026, 11, 31, 23, 59, 59), [68, 20, 2]],
    [new Date(2027, 0, 1), [69, 21, 3]],
    [new Date(2027, 2, 31, 23, 59, 59), [71, 23, 5]],
    [new Date(2027, 3, 1), [72, 24, 6]],
    [new Date(2028, 3, 30), [84, 36, 18]],
  ]) assert.deepEqual([72, 24, 6].map(months => sportMonths(months, date)), expected);
  assert.equal(sportMonths(6, new Date(2026, 8, 1)), 0);
});

test('duration labels show years and months with the correct English and German units', () => {
  for (const [months, expected] of [
    [0, ['歴0か月', '0 months', '0 Monate']],
    [1, ['歴1か月', '1 month', '1 Monat']],
    [2, ['歴2か月', '2 months', '2 Monate']],
    [6, ['歴6か月', '6 months', '6 Monate']],
    [12, ['歴1年', '1 year', '1 Jahr']],
    [13, ['歴1年1か月', '1 year 1 month', '1 Jahr 1 Monat']],
    [20, ['歴1年8か月', '1 year 8 months', '1 Jahr 8 Monate']],
    [68, ['歴5年8か月', '5 years 8 months', '5 Jahre 8 Monate']],
    [72, ['歴6年', '6 years', '6 Jahre']],
  ]) assert.deepEqual(['ja', 'en', 'de'].map(language => formatSportDuration(months, language)), expected);
});

test('stopping freezes the entered duration; resuming starts at that value without adding paused months', () => {
  const stopped = { referenceMonth: '2026-12', running: false };
  for (const date of [new Date(2026, 11, 23), new Date(2027, 3, 1), new Date(2030, 0, 1)]) assert.equal(sportMonths(68, date, stopped), 68);
  const resumed = { referenceMonth: '2027-09', running: true };
  assert.equal(sportMonths(68, new Date(2027, 8, 1), resumed), 68);
  assert.equal(sportMonths(68, new Date(2027, 9, 1), resumed), 69);
});

test('an open page updates across months, language changes and a suspended tab returning', async () => {
  let now = new Date(2026, 11, 9), pending;
  const nodes = [72, 24, 6].map(months => ({ dataset: { sportMonths: String(months) }, textContent: '' }));
  const listeners = {};
  const document = {
    documentElement: { lang: 'ja' }, hidden: false,
    querySelectorAll: () => nodes,
    addEventListener: (name, callback) => { listeners[name] = callback; },
  };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now.getTime()])); }
  }
  const context = {
    document, Date: Clock,
    window: { addEventListener: (name, callback) => { listeners[name] = callback; } },
    setTimeout: (callback, delay) => { pending = { callback, delay }; return 1; },
    clearTimeout: () => { pending = undefined; },
  };
  const source = await readFile(new URL('../site/js/sport-duration.mjs', import.meta.url), 'utf8');
  vm.runInNewContext(source.replace(/^export /gm, ''), context);
  const labels = () => nodes.map(node => node.textContent);
  assert.deepEqual(labels(), ['歴5年8か月', '歴1年8か月', '歴2か月']);
  assert.ok(pending.delay > 0 && pending.delay <= 2_147_483_647);
  now = new Date(2027, 0, 1);
  pending.callback();
  assert.deepEqual(labels(), ['歴5年9か月', '歴1年9か月', '歴3か月']);
  assert.equal(pending.delay, 2_147_483_647);
  document.documentElement.lang = 'en';
  listeners['portfolio:languagechange']();
  assert.deepEqual(labels(), ['5 years 9 months', '1 year 9 months', '3 months']);
  now = new Date(2027, 3, 1);
  listeners.visibilitychange();
  assert.deepEqual(labels(), ['6 years', '2 years', '6 months']);
  document.documentElement.lang = 'de';
  listeners.pageshow();
  assert.deepEqual(labels(), ['6 Jahre', '2 Jahre', '6 Monate']);
  nodes[0].dataset.sportMonths = '68'; nodes[0].dataset.sportReference = '2026-12'; nodes[0].dataset.sportRunning = 'false';
  now = new Date(2028, 3, 1); listeners.visibilitychange();
  assert.equal(nodes[0].textContent, '5 Jahre 8 Monate');
  document.documentElement.lang = 'ja'; listeners['portfolio:languagechange']();
  assert.equal(nodes[0].textContent, '歴5年8か月');
});
