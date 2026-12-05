import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

const [fixture, script] = await Promise.all([
    readFile(new URL('./navigation.fixture.html', import.meta.url)),
    readFile(new URL('../YouTubeEnchantments.js', import.meta.url))
]);
const server = createServer((request, response) => {
    if (request.url === '/tests/navigation.fixture.html') {
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fixture);
    } else if (request.url === '/YouTubeEnchantments.js') {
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
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${port}/tests/navigation.fixture.html`);
    const result = page.locator('#results[data-status]');
    console.log(await result.textContent());
    assert.equal(await result.getAttribute('data-status'), 'pass', 'The navigation fixture did not pass');
} finally {
    await browser?.close();
    server.close();
}
