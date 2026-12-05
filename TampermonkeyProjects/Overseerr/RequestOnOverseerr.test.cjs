const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, 'RequestOnOverseerr.js'), 'utf8');
const title = 'Amélie & ? # + / 100%';
const query = 'Am%C3%A9lie%20%26%20%3F%20%23%20%2B%20%2F%20100%25';

function launch(storage = new Map()) {
    const container = { appendChild() {}, querySelectorAll: () => [] };
    const opened = [];
    const alerts = [];
    let click, configure, answer;
    runInNewContext(source, {
        document: {
            body: {}, head: { appendChild() {} },
            querySelector(selector) {
                if (selector.startsWith('h1')) return { textContent: ` ${title} `, parentElement: container };
                if (selector === '.media-actions') return container;
                return null;
            },
            createElement: () => ({ setAttribute() {}, addEventListener: (_, callback) => { click = callback; } })
        },
        window: {
            location: { pathname: '/web/index.html' },
            open: (url) => opened.push(url),
            prompt: () => answer,
            alert: (message) => alerts.push(message)
        },
        navigator: { clipboard: { writeText: async () => {} } },
        MutationObserver: class { observe() {} },
        URL,
        GM_getValue: (key, fallback) => storage.get(key) ?? fallback,
        GM_setValue: (key, value) => storage.set(key, value),
        GM_registerMenuCommand: (_, callback) => { configure = callback; }
    });
    return {
        open() { click({ preventDefault() {} }); return opened.at(-1); },
        configure(value) { answer = value; configure(); },
        alerts,
        storage
    };
}

test('defaults to localhost and preserves the exact encoded Plex title', () => {
    assert.equal(launch().open(), `http://localhost:5055/search?query=${query}`);
});

test('changes destination immediately and remembers a reverse proxy base across loads', () => {
    const page = launch();
    page.configure('  https://media.example/overseerr///  ');
    const destination = `https://media.example/overseerr/search?query=${query}`;
    assert.equal(page.open(), destination);
    assert.equal(launch(page.storage).open(), destination);
});

test('rejects invalid bases, preserves the last setting on cancel, and resets on blank', () => {
    const page = launch();
    page.configure('http://media.example:5055');
    const custom = `http://media.example:5055/search?query=${query}`;
    for (const invalid of ['javascript:alert(1)', 'ftp://media.example', '//media.example',
        'https:///media.example', 'https://', 'https://bad host', 'https://user:pass@media.example',
        'https://media.example/?', 'https://media.example/#']) {
        const previousAlerts = page.alerts.length;
        page.configure(invalid);
        assert.equal(page.alerts.length, previousAlerts + 1, invalid);
        assert.equal(page.open(), custom, invalid);
    }
    const previousAlerts = page.alerts.length;
    page.configure(null);
    assert.equal(page.alerts.length, previousAlerts);
    assert.equal(page.open(), custom);
    page.configure('  ');
    assert.equal(page.open(), `http://localhost:5055/search?query=${query}`);
});
