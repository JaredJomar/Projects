import assert from 'node:assert/strict';
import { syncFixture } from './sync-fixture.mjs';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

const { fixture, script } = await syncFixture();
const server = createServer((request, response) => {
    if (request.url === '/tests/navigation.fixture.html') {
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fixture);
    } else if (request.url.split('?')[0] === '/YouTubeEnchantments.js') {
        response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end(script);
    } else {
        response.writeHead(404).end();
    }
});

let browser;
try {
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, timeout: 60000 });
    const local = new URL('./navigation.fixture.html', import.meta.url).href;
    for (const url of [
        local,
        `http://127.0.0.1:${port}/tests/navigation.fixture.html`,
        local + '#blocked'
    ]) {
        const page = await browser.newPage();
        const blocked = url.endsWith('#blocked');
        if (blocked) await page.route('**/YouTubeEnchantments.js*', route => route.abort());
        await page.goto(url);
        const result = page.locator('#results[data-status]');
        console.log(url, await result.textContent());
        assert.equal(await result.getAttribute('data-status'), 'pass', `Navigation failed at ${url}`);
        const diagnostics = await page.locator('#diagnostics').textContent();
        assert.equal(diagnostics.includes('embedded YouTubeEnchantments.js'), blocked);
        assert.equal(await page.locator('input[type=file]').count(), 0);
        await page.close();
    }
} finally {
    await browser?.close();
    server.close();
}
