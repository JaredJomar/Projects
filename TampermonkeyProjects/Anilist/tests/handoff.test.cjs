const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { after, before, test } = require('node:test');
const { chromium } = require('playwright');

const script = readFileSync(join(__dirname, '../Anilist_SendToTvTime.js'), 'utf8');
const matches = [...script.matchAll(/^\/\/ @match\s+(\S+)/gm)].map(([, pattern]) =>
    new RegExp('^' + pattern.split('*').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$'));
const title = 'Frieren & Fern + 旅';
const searchUrl = 'https://app.tvtime.com/explore/search/media';
let browser;

before(async () => {
    browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => browser?.close());

async function fixture(t) {
    const context = await browser.newContext({ offline: true, serviceWorkers: 'block' });
    t.after(() => context.close());
    await context.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } });
    });
    await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        let body;
        if (route.request().resourceType() === 'document' && url.origin === 'https://anilist.co') {
            body = `<h1 class="title"> Frieren  &amp; Fern + 旅 </h1><div class="actions"><div class="favourite"></div></div>`;
        } else if (route.request().resourceType() === 'document' && url.origin + url.pathname === searchUrl) {
            body = '<input type="search" aria-label="Search">';
        } else {
            return route.abort();
        }
        if (matches.some(pattern => pattern.test(url.origin + url.pathname + url.search))) {
            body += `<script>${script}</script>`;
        }
        await route.fulfill({
            contentType: 'text/html; charset=utf-8',
            headers: { 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'" },
            body
        });
    });
    return context.newPage();
}

test('shows the button on all anime detail URL forms and hands off to a new tab', async t => {
    const page = await fixture(t);
    const button = page.locator('#tvTimeButton');
    for (const path of ['/anime/154587/Frieren/?ref=fixture#top', '/anime/154587/Frieren',
        '/anime/154587/', '/anime/154587']) {
        await page.goto('https://anilist.co' + path);
        assert.equal(await button.isVisible(), true, path);
    }
    const [popup] = await Promise.all([
        page.waitForEvent('popup', { timeout: 45000 }),
        button.click()
    ]);
    await popup.waitForURL(url => url.origin + url.pathname === searchUrl, { waitUntil: 'domcontentloaded' });
    const url = new URL(popup.url());
    assert.equal(url.origin + url.pathname, searchUrl);
    assert.equal(url.searchParams.get('q'), title);
    assert.equal(await popup.getByRole('searchbox').inputValue(), title);
});

test('does not add a button on anime indexes, invalid IDs, subpages or manga', async t => {
    const page = await fixture(t);
    for (const path of ['/anime/', '/anime/search/', '/anime/not-an-id/Frieren/',
        '/anime/154587/Frieren/characters/', '/manga/154587/Frieren/']) {
        await page.goto('https://anilist.co' + path);
        assert.equal(await page.locator('#tvTimeButton').count(), 0, path);
    }
});

test('tracks SPA history across routes without DOM mutations', async t => {
    const page = await fixture(t);
    await page.goto('https://anilist.co/manga/154587/Frieren/');
    const button = page.locator('#tvTimeButton');
    assert.equal(await button.count(), 0);
    await page.evaluate(() => history.pushState({}, '', '/anime/154587'));
    await button.waitFor({ state: 'visible', timeout: 5000 });
    await page.evaluate(() => history.pushState({}, '', '/anime/154587/Frieren/characters/'));
    await button.waitFor({ state: 'detached', timeout: 5000 });
    await page.evaluate(() => history.back());
    await button.waitFor({ state: 'visible', timeout: 5000 });
    await page.evaluate(() => history.forward());
    await button.waitFor({ state: 'detached', timeout: 5000 });
    await page.evaluate(() => history.replaceState({}, '', '/anime/154587/Frieren/'));
    await button.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(await button.count(), 1);
});
