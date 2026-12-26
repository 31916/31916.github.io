import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

const source = readFileSync(new URL('../site/js/site-services.js', import.meta.url), 'utf8');
function browser({ owner = false, responseOwner = false, policy = 'allowed', ok = true, failed = false, held = false, hidden = false, gpc = false, dnt = false, webdriver = false, path = '/projects/', consent } = {}) {
  const storage = new Map(owner ? [['portfolio:analytics-excluded', '1']] : []), events = new Map(), elements = [], requests = [];
  if (consent !== undefined) storage.set('portfolio:google-analytics-consent', JSON.stringify({ granted: consent, expires: Date.now() + 60_000 }));
  const listen = (name, fn) => { if (!events.has(name)) events.set(name, []); events.get(name).push(fn); };
  const element = tagName => {
    const handlers = new Map();
    const node = { tagName, dataset: {}, children: [], style: { removeProperty() {} }, setAttribute() {}, addEventListener: (name, fn) => handlers.set(name, fn), getBoundingClientRect: () => ({ left: 0, top: 0 }), append(...nodes) { for (const child of nodes) { child.parentElement = node; node.children.push(child); } }, remove() { if (node.parentElement) node.parentElement.children = node.parentElement.children.filter(child => child !== node); node.parentElement = null; }, click() { handlers.get('click')?.({ preventDefault() {}, stopPropagation() {} }); } };
    elements.push(node); return node;
  };
  const body = element('body'); body.hasAttribute = () => false;
  const head = element('head');
  const document = { body, head, cookie: '', createElement: element, querySelector: selector => selector === '[data-ga-consent-style]' ? head.children.find(node => 'gaConsentStyle' in node.dataset) : null, querySelectorAll: () => [], documentElement: { lang: 'en' }, referrer: 'https://example.com/?email=private@example.com#secret', visibilityState: hidden ? 'hidden' : 'visible', addEventListener: listen };
  let release;
  const response = { ok, headers: { get: name => name === 'X-Analytics-Excluded' ? responseOwner ? '1' : null : name === 'X-Google-Analytics' ? policy : null } };
  const pending = held ? new Promise(resolve => { release = () => resolve(response); }) : failed ? Promise.reject(new Error('offline')) : Promise.resolve(response);
  const sandbox = { document, URL, Blob, crypto: { randomUUID }, location: { hostname: '31916.ch', href: 'https://31916.ch' + path + '?r=private&email=private@example.com#secret' }, navigator: { webdriver, doNotTrack: dnt ? '1' : '0', globalPrivacyControl: gpc, sendBeacon: () => true }, localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }, performance: { now: () => 0 }, Date, ResizeObserver: class { observe() {} }, MutationObserver: class { observe() {} }, setTimeout: () => 1, clearTimeout() {}, addEventListener: listen, fetch: (url, options) => { requests.push({ url, options }); return pending; } };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.top = sandbox;
  vm.runInNewContext(source, sandbox);
  return { sandbox, storage, elements, document, requests, release, emit: (name, event = {}) => (events.get(name) ?? []).forEach(fn => fn(event)), tags: () => head.children.filter(node => node.src?.includes('googletagmanager.com')), panel: () => body.children.find(node => 'gaConsent' in node.dataset), settings: () => body.children.find(node => 'gaSettings' in node.dataset), commands: () => JSON.parse(JSON.stringify(sandbox.dataLayer ?? [])), flush: async () => { await Promise.resolve(); await Promise.resolve(); } };
}

test('Google waits for server-side owner verification, loads once, and never receives query strings or full external referrers', async () => {
  const page = browser({ held: true });
  assert.equal(page.tags().length, 0); assert.equal(page.requests.length, 1);
  page.release(); await page.flush();
  assert.equal(page.tags().length, 1); assert.equal(page.tags()[0].async, true);
  const config = page.commands().find(command => command[0] === 'config');
  assert.equal(config[2].page_location, 'https://31916.ch/projects/');
  assert.equal(config[2].page_referrer, 'https://example.com/');
  assert.equal(config[2].allow_google_signals, false); assert.equal(config[2].allow_ad_personalization_signals, false);
  const commands = page.commands(), defaults = commands.findIndex(command => command[0] === 'set' && command[1]?.page_location);
  assert.ok(defaults < commands.findIndex(command => command[0] === 'js'));
  assert.equal(commands[defaults][1].page_location, 'https://31916.ch/projects/');
  assert.equal(commands[defaults][1].send_page_view, false);
  assert.equal(page.commands().filter(command => command[1] === 'page_view').length, 1);
  page.emit('visibilitychange'); await page.flush(); assert.equal(page.tags().length, 1);
  assert.ok(!JSON.stringify(page.commands()).includes('private@example.com'));
});

test('owner markers, authenticated-owner responses, unavailable verification, private pages and privacy choices produce no Google tag', async () => {
  for (const options of [{ owner: true }, { responseOwner: true }, { ok: false }, { failed: true }, { policy: null }, { policy: 'blocked' }, { gpc: true }, { dnt: true }, { webdriver: true }, { path: '/CMS/' }, { consent: false }]) {
    const page = browser(options); await page.flush();
    assert.equal(page.tags().length, 0, JSON.stringify(options)); assert.equal(page.panel(), undefined);
  }
  const lateOwner = browser({ held: true }); lateOwner.storage.set('portfolio:analytics-excluded', '1'); lateOwner.release(); await lateOwner.flush();
  assert.equal(lateOwner.tags().length, 0, 'An owner recognized while verification is in flight cannot leak a first Google hit');
});

test('a consent-region visitor can decline, later grant and revoke without breaking existing page tracking', async () => {
  const page = browser({ policy: 'consent-required' }); await page.flush();
  assert.equal(page.tags().length, 0); assert.ok(page.panel());
  page.panel().children[1].children[1].click();
  assert.equal(page.tags().length, 0); assert.equal(page.panel(), undefined); assert.ok(page.settings());
  page.settings().click(); page.panel().children[1].children[0].click();
  assert.equal(page.tags().length, 1); assert.equal(page.commands().filter(command => command[1] === 'page_view').length, 1);
  page.settings().click(); page.panel().children[1].children[1].click();
  const measurementId = page.commands().find(command => command[0] === 'config')[1];
  assert.equal(page.sandbox['ga-disable-' + measurementId], true);
  assert.equal(JSON.parse(page.storage.get('portfolio:google-analytics-consent')).granted, false);
  assert.equal(page.requests.length, 1, 'Consent introduces no new CMS request');
});

test('hidden preloads wait until visible, and owner recognition stops an already-open normal page', async () => {
  const page = browser({ hidden: true }); await page.flush(); assert.equal(page.tags().length, 0);
  page.document.visibilityState = 'visible'; page.emit('visibilitychange'); await page.flush(); assert.equal(page.tags().length, 1);
  const measurementId = page.commands().find(command => command[0] === 'config')[1];
  page.storage.set('portfolio:analytics-excluded', '1'); page.emit('storage', { key: 'portfolio:analytics-excluded' });
  assert.equal(page.sandbox['ga-disable-' + measurementId], true); assert.equal(page.panel(), undefined);
});
