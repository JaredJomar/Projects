import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { startFixture } from './serve-fixture.mjs';

test('Outlook filter lifecycle in a simulated Chromium mailbox', async () => {
    const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
    const { server, url } = await startFixture();
    let browser;
    try {
        browser = await chromium.launch();
        const page = await browser.newPage();
        await page.route('**/*', route => new URL(route.request().url()).origin === new URL(url).origin
            ? route.continue() : route.abort());
        await page.goto(url);
        await page.waitForFunction(() => document.querySelector('#results').textContent.startsWith('DONE'));
        const results = await page.locator('#results').textContent();
        assert.doesNotMatch(results, /\nFAIL /);
        assert.equal(results.match(/\nPASS /g)?.length, 14, results);
    } finally {
        await browser?.close();
        server.close();
    }
});
