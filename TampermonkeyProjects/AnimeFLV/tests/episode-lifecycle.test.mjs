import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

test('AnimeFLV episode lifecycle in Chromium', async () => {
    const fixture = await readFile(new URL('./episode-lifecycle.fixture.html', import.meta.url));
    const script = await readFile(new URL('../AnimeFLVEnhancements.js', import.meta.url));
    const profile = await mkdtemp(join(tmpdir(), 'animeflv-test-'));
    const server = createServer((req, res) => {
        if (req.url === '/') res.writeHead(200, { 'Content-Type': 'text/html' }).end(fixture);
        else if (req.url === '/AnimeFLVEnhancements.js') {
            res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(script);
        } else res.writeHead(404).end();
    });
    try {
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const { stdout } = await promisify(execFile)(process.env.CHROMIUM_PATH || 'chromium', [
            '--headless=new', '--dump-dom', '--virtual-time-budget=18000', '--no-first-run',
            '--disable-background-networking', '--disable-default-apps', '--disable-component-update',
            '--disable-sync', '--no-proxy-server',
            `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`,
        ], { timeout: 90000 });
        const result = stdout.match(/<pre id="results" data-state="([^"]+)">([\s\S]*?)<\/pre>/);
        assert.equal(result?.[1], 'pass', result?.[2] || 'Fixture result not found');
    } finally {
        server.close();
        await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
});
