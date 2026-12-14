import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

const script = readFileSync(new URL('../site/js/site-services.js', import.meta.url), 'utf8');
function browser({ excluded = false, bridge = false } = {}) {
  const storage = new Map(excluded ? [['portfolio:analytics-excluded', '1']] : []), events = new Map(), timers = new Map(), calls = [];
  let now = 0, next = 0;
  const on = (name, callback) => { if (!events.has(name)) events.set(name, []); events.get(name).push(callback); };
  const document = { querySelector: () => null, body: { hasAttribute: () => bridge }, documentElement: { lang: 'ja' }, visibilityState: 'visible', addEventListener: on };
  const sandbox = { document, URL, Blob, crypto: { randomUUID }, location: { hostname: '31916.ch', href: 'https://31916.ch/projects/' }, navigator: { sendBeacon: (_url, body) => { calls.push(body); return true; } }, localStorage: { getItem: key => storage.get(key) ?? null }, performance: { now: () => now }, Date, setTimeout: callback => { timers.set(++next, callback); return next; }, clearTimeout: key => timers.delete(key), addEventListener: on, fetch: (_url, options) => { calls.push(JSON.parse(options.body)); return Promise.resolve({}); } };
  sandbox.window = sandbox;
  vm.runInNewContext(script, sandbox);
  return { calls, timers, storage, emit(name, event = {}) { for (const fn of events.get(name) ?? []) fn(event); }, tick() { now += 60_000; const tasks = [...timers.values()]; timers.clear(); tasks.forEach(fn => fn()); }, document };
}

test('owner opt-out applies to one browser while ordinary visitors continue to be measured', () => {
  const owner = browser({ excluded: true }), visitor = browser();
  assert.equal(owner.calls.length, 0); assert.equal(owner.timers.size, 0);
  owner.tick(); owner.emit('pagehide'); owner.document.visibilityState = 'hidden'; owner.emit('visibilitychange');
  assert.equal(owner.calls.length, 0); assert.equal(visitor.calls.length, 1); assert.equal(visitor.calls[0].type, 'view');
});

test('changing the preference stops open-page beacons and opt-in starts a fresh page view', () => {
  const page = browser(); assert.equal(page.calls.length, 1);
  page.storage.set('portfolio:analytics-excluded', '1'); page.emit('storage', { key: 'portfolio:analytics-excluded' });
  page.tick(); page.emit('pagehide'); assert.equal(page.calls.length, 1); assert.equal(page.timers.size, 0);
  page.storage.delete('portfolio:analytics-excluded'); page.emit('storage', { key: 'portfolio:analytics-excluded' });
  assert.equal(page.calls.length, 2); assert.equal(page.calls[1].type, 'view'); assert.equal(page.calls[1].activeMs, 0); assert.notEqual(page.calls[1].id, page.calls[0].id);
});

test('the private preference handoff page never appears in page-view statistics', () => {
  const page = browser({ bridge: true }); page.tick(); page.emit('pagehide'); assert.equal(page.calls.length, 0);
});
