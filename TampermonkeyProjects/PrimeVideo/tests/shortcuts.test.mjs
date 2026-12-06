import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');
const source = readFileSync(new URL('../PrimeVideoEnhanncements.js', import.meta.url), 'utf8');
const settings = '#primeVideoEnchantmentsDialog';
let browser;

before(async () => {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
after(() => browser?.close());

async function fixture(t, path, player = '') {
    const page = await browser.newPage();
    t.after(() => page.close());
    await page.route('https://www.amazon.com/**', route => route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><button id="account">Account</button>
            <input id="search"><video></video>${player}`,
    }));
    await page.goto('https://www.amazon.com' + path);
    await page.evaluate(() => {
        window.GM_getValue = () => false;
        window.GM_setValue = () => {};
        window.GM_registerMenuCommand = (_label, open) => { window.openSettings = open; };
        window.fullscreenExits = 0;
        const exitFullscreen = document.exitFullscreen.bind(document);
        document.exitFullscreen = () => {
            window.fullscreenExits++;
            return exitFullscreen();
        };
    });
    await page.addScriptTag({ content: source });
    return page;
}

const player = `<section class="rendererContainer" tabindex="0"><video></video>
    <div contenteditable="true"><span id="editor">Edit me</span></div>
    <input id="player-input"></section>`;

test('F2 works on the Prime web player and controls beside its video surface', async t => {
    const page = await fixture(t, '/gp/video/detail/fixture', `
        <div id="dv-web-player" tabindex="-1">
            <div class="atvwebplayersdk-video-surface"><video></video></div>
            <div class="atvwebplayersdk-player-container"><button id="play">Play</button></div>
        </div>`);
    const root = page.locator('#dv-web-player');
    await root.focus();
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).isVisible(), true);
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).count(), 0);
    assert.equal(await root.evaluate(el => document.activeElement === el), true);

    await root.evaluate(el => el.requestFullscreen());
    await page.locator('#play').focus();
    await page.keyboard.press('F2');
    await page.locator('#cancelSettingsButton').click();
    assert.equal(await root.evaluate(el => document.fullscreenElement === el), true);
    assert.equal(await page.locator('#play').evaluate(el => document.activeElement === el), true);
    await page.locator('#play').dispatchEvent('keyup', { key: 'Escape' });
    await page.waitForFunction(() => !document.fullscreenElement);
});

test('catalog and hidden player do not get playback shortcuts', async t => {
    const page = await fixture(t, '/gp/video/storefront', `
        <div id="dv-web-player">Inactive player shell<div hidden>${player}</div></div>`);
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).count(), 0);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => fullscreenExits), 0);
});

test('F2 and the menu stay usable in a nested legacy player fullscreen', async t => {
    const page = await fixture(t, '/gp/video/detail/fixture', `<div id="dv-web-player">${player}</div>`);
    const renderer = page.locator('.rendererContainer');
    await renderer.evaluate(el => el.requestFullscreen());
    await renderer.focus();
    await page.keyboard.press('F2');
    assert.equal(await renderer.locator(settings).count(), 1);
    await page.locator('#cancelSettingsButton').click();
    await page.evaluate(() => openSettings());
    assert.equal(await renderer.locator(settings).count(), 1);
    await page.locator('#cancelSettingsButton').click();
});

test('Escape distinguishes a fullscreen panel from native video fullscreen', async t => {
    const page = await fixture(t, '/gp/video/detail/fixture',
        '<div id="dv-web-player"><video id="playback"></video><section id="panel"><video hidden></video></section></div>');
    await page.locator('#panel').evaluate(el => el.requestFullscreen());
    await page.locator('body').dispatchEvent('keyup', { key: 'Escape' });
    assert.equal(await page.evaluate(() => fullscreenExits), 0);
    await page.evaluate(() => document.exitFullscreen());
    await page.locator('#playback').evaluate(el => el.requestFullscreen());
    await page.locator('body').dispatchEvent('keyup', { key: 'F2' });
    assert.equal(await page.locator(settings).count(), 0);
    await page.locator('body').dispatchEvent('keyup', { key: 'Escape' });
    assert.equal(await page.evaluate(() => fullscreenExits), 2);
    await page.waitForFunction(() => !document.fullscreenElement);
});

test('localized detail route supports F2 after playback starts and stops after SPA navigation', async t => {
    const page = await fixture(t, '/-/es/gp/video/detail/fixture');
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).count(), 0);
    await page.locator('body').evaluate((body, player) => body.insertAdjacentHTML('beforeend', player), player);
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).isVisible(), true);
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).count(), 0);
    // Leave the old player mounted, as can happen during SPA navigation.
    await page.evaluate(() => history.pushState({}, '', '/gp/help/customer/display.html'));
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).count(), 0);
});

test('ignores editables and unrelated controls even with a player present', async t => {
    const page = await fixture(t, '/gp/video/detail/fixture', player);
    for (const target of ['#search', '#account', '#player-input', '[contenteditable]']) {
        await page.locator(target).focus();
        await page.keyboard.press('F2');
        assert.equal(await page.locator(settings).count(), 0, target);
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(() => fullscreenExits), 0, target);
    }
    await page.locator('#editor').dispatchEvent('keyup', { key: 'F2' });
    assert.equal(await page.locator(settings).count(), 0, 'editable child');
    await page.locator('.rendererContainer').focus();
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).isVisible(), true);
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.className), 'rendererContainer');
    await page.keyboard.press('F2');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator(settings).count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.className), 'rendererContainer');
});

test('menu, Cancel, Save, Escape and F2 share the actual settings state', async t => {
    const page = await fixture(t, '/gp/video/detail/fixture', player);
    await page.evaluate(() => { openSettings(); openSettings(); });
    assert.equal(await page.locator(settings).count(), 1);
    await page.locator('#cancelSettingsButton').click();
    await page.keyboard.press('F2');
    assert.equal(await page.locator(settings).isVisible(), true);
    await page.locator('#saveSettingsButton').click();
    await page.keyboard.press('F2');
    await page.locator('#enableSkipIntro').focus();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator(settings).count(), 0);
    assert.equal(await page.evaluate(() => fullscreenExits), 0);
});

test('Escape exits only fullscreen associated with playback', async t => {
    const page = await fixture(t, '/gp/video/detail/fixture', player);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => fullscreenExits), 0);
    // Dispatch keyup to isolate the script from the browser's built-in Escape action.
    await page.locator('#account').evaluate(el => el.requestFullscreen());
    await page.locator('body').dispatchEvent('keyup', { key: 'F2' });
    assert.equal(await page.locator(settings).count(), 0);
    await page.locator('body').dispatchEvent('keyup', { key: 'Escape' });
    assert.equal(await page.evaluate(() => fullscreenExits), 0);
    await page.evaluate(() => document.exitFullscreen());
    await page.locator('.rendererContainer').evaluate(el => el.requestFullscreen());
    await page.locator('.rendererContainer').focus();
    await page.keyboard.press('F2');
    await page.locator('#cancelSettingsButton').click({ timeout: 3000 });
    assert.equal(await page.locator(settings).count(), 0);
    assert.equal(await page.evaluate(() => document.fullscreenElement.className), 'rendererContainer');
    await page.locator('.rendererContainer').dispatchEvent('keyup', { key: 'Escape' });
    assert.equal(await page.evaluate(() => fullscreenExits), 2);
    await page.waitForFunction(() => !document.fullscreenElement);
});
