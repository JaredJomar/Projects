const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const { resolve, sep } = require('node:path');
const { chromium } = require('playwright');

const root = resolve(__dirname, '..');
const origin = 'https://fixture.invalid';
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

// Some fixtures change their path before loading the production script.
const aliases = new Map([
    ['/NetflixEnhancements.js', 'Netflix/NetflixEnhancements.js'],
    ['/DisneyPlusEnhancements.js', 'DisneyPlus/DisneyPlusEnhancements.js'],
    ['/JKAnimeAutoServerSelector.js', 'JKAnime/JKAnimeAutoServerSelector.js'],
    ['/InstaHop.js', 'Instagrams/InstaHop/InstaHop.js']
]);
const dependencies = new Map(['react', 'react-dom'].map(name => [
    `https://unpkg.com/${name}@17.0.2/umd/${name}.production.min.js`,
    require.resolve(`${name}/umd/${name}.production.min.js`)
]));

async function open(t, file) {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    t.after(async () => {
        await page.close();
        assert.deepEqual(errors, []);
    });
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (dependencies.has(url.href)) return route.fulfill({ path: dependencies.get(url.href) });
        if (url.origin !== origin) return route.abort();
        const path = resolve(root, aliases.get(url.pathname) ?? '.' + decodeURIComponent(url.pathname));
        if (!path.startsWith(root + sep) || !/\.(js|html)$/.test(path)) return route.abort();
        return route.fulfill({ path });
    });
    await page.goto(origin + '/' + file);
    return page;
}

const fixtures = [
    'AnimeAV/tests/episode.fixture.html',
    'AppleTV/tests/playback.fixture.html',
    'ChatGPT/ChatGPTDeleteChatShortcut.test.html',
    'DisneyPlus/tests/skip-dedup.html',
    'Drive/tests/feedback.html',
    'FastSearch/tests/frames.html',
    'Github/tests/navigation.fixture.html',
    'Instagrams/CleanGram/tests/feed.html',
    'LookMovie/tests/promotions.fixture.html',
    'Netflix/player.fixture.html',
    'Perplexity/DeleteThread/tests/delete-thread.fixture.html',
    'Perplexity/PerplexityLarge/tests/layout.fixture.html',
    'Serieslan/tests/shortcuts.html',
    'YourUpload/YourUpload.fixture.html',
    'Youtube/ShhhYT/tests/fixture.html',
    'Youtube/YouTubeSubscriptionVisibilityManager/bulk-visibility.fixture.html',
    'tests/playlist-dialog.fixture.html'
];

for (const file of fixtures) {
    test(file, async t => {
        const page = await open(t, file);
        const verdict = await page.waitForFunction(() => {
            const output = document.querySelector('#result, #results');
            if (!output) return;
            const { status, result, outcome } = output.dataset;
            const flag = status || result || outcome || document.body.dataset.result;
            const text = output.textContent;
            if (flag) return { pass: flag.toLowerCase() === 'pass', text };
            if (/^(PASS|FAIL)\b/.test(document.title)) return { pass: document.title.startsWith('PASS'), text };
            if (location.pathname.endsWith('playlist-dialog.fixture.html') && !document.body.dataset.finished) return;
            if (/^(PASS|FAIL)\b/.test(text) && !document.querySelector('#servers')) {
                return { pass: !/^FAIL\b/m.test(text), text };
            }
        }, null, { timeout: 45000 });
        const { pass, text } = await verdict.jsonValue();
        assert.ok(pass, text);
    });
}

test('InstaHop leaves a login redirect untouched', async t => {
    const page = await open(t, 'Instagrams/InstaHop/tests/switch.fixture.html?case=login');
    await page.locator('#instahop-button').click();
    await page.locator('.instahop-item').last().click();
    assert.match(await page.locator('#last-notice').textContent(), /sign in/i);
    assert.equal(await page.locator('#form-lookups').textContent(), '0');
});

test('JKAnime does not repeat a server choice on reload', async t => {
    const page = await open(t, 'JKAnime/server-selection.fixture.html');
    assert.equal(await page.locator('#history').textContent(), 'Mega');
    await page.reload();
    await page.locator('#replace').click();
    assert.equal(await page.locator('#history').textContent(), 'Mega');
});

async function offlinePage(t, url, body) {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    t.after(() => page.close());
    await page.route('**/*', route => route.request().url() === url
        ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><body>' + body })
        : route.abort());
    await page.goto(url);
    return page;
}

test('JKAnime leaves warnings and unrelated Continue buttons alone', async t => {
    const page = await offlinePage(t, 'https://jkanime.net/jkplayer/test',
        '<button>Continue</button><button class="accept-risk" onclick="hideMsj()">Accept</button>');
    await page.evaluate(() => {
        window.clicked = [];
        window.hideMsj = () => {};
        document.addEventListener('click', e => clicked.push(e.target.textContent));
    });
    await page.addScriptTag({ path: resolve(root, 'JKAnime/JKAnimeAutoServerSelector.js') });
    await page.evaluate(() => {
        document.querySelector('.accept-risk').remove();
        document.body.insertAdjacentHTML('beforeend', '<button onclick="hideMsj()">Dismiss</button>');
    });
    assert.deepEqual(await page.evaluate(() => clicked), ['Dismiss']);
});

test('AnimeFLV extension picks the saved provider without accepting risk prompts', async t => {
    const page = await offlinePage(t, 'https://www.animeflv.net/ver/test',
        '<ul class="CapiTnv nav nav-pills"><li>First</li><li>Second</li></ul>' +
        '<button class="btn btn-primary accept-risk">Accept</button>');
    await page.evaluate(() => {
        window.clicked = [];
        document.addEventListener('click', e => clicked.push(e.target.textContent));
        window.chrome ??= {};
        window.chrome.storage = { local: { get: (_, done) => done({ selectedOption: 'Second' }) } };
    });
    await page.addScriptTag({ path: resolve(root, '../extensions/AnimeFLVEnhancements/content.js') });
    await page.waitForFunction(() => clicked.length, null, { timeout: 3000 });
    assert.deepEqual(await page.evaluate(() => clicked), ['Second']);
    assert.equal(await page.locator('#optionDropdown').inputValue(), 'Second');
});

test('Simkl cancels stale panel creation and isolates title searches', async t => {
    const page = await offlinePage(t, 'https://lamovie.org/serie/title', '<h1>Title &amp; part 2</h1>');
    await page.evaluate(() => {
        window.open = (...args) => { window.opened = args; };
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } });
    });
    await page.addScriptTag({ path: resolve(root, 'Simkl/MediaTrackerSender.js') });
    await page.evaluate(() => history.pushState(null, '', '/'));
    await page.waitForTimeout(400);
    assert.equal(await page.locator('#peliplusButtonContainer').count(), 0);
    await page.evaluate(() => history.pushState(null, '', '/serie/other'));
    await page.locator('button[title="Simkl"]').click({ timeout: 3000 });
    assert.deepEqual(await page.evaluate(() => window.opened),
        ['https://simkl.com/search/?q=Title%20%26%20part%202', '_blank', 'noopener,noreferrer']);
});
