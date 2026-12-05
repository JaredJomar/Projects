import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const fixture = await readFile(new URL('mailbox.fixture.html', import.meta.url));
const script = await readFile(new URL('../OutlookSmartEmailFilterManager.js', import.meta.url));
export async function startFixture() {
    const server = createServer((request, response) => {
        if (request.url === '/mail/inbox') {
            response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fixture);
        } else if (request.url === '/OutlookSmartEmailFilterManager.js') {
            response.writeHead(200, { 'Content-Type': 'text/javascript' }).end(script);
        } else {
            response.writeHead(404).end();
        }
    });
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    return { server, url: `http://127.0.0.1:${server.address().port}/mail/inbox` };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const { url } = await startFixture();
    console.log(`Open ${url} in Chromium and check the PASS lines.`);
}
