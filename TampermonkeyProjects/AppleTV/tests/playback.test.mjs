import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../AppleTVEnhancements.js', import.meta.url), 'utf8');

function fixture(preferences = {}, alreadyPlaying = false) {
    const buttons = new Map();
    const listeners = new Map();
    const intervals = new Set();
    const timeouts = new Set();
    const observers = new Set();
    const video = { tagName: 'VIDEO', isConnected: true, paused: !alreadyPlaying, ended: false, readyState: 4 };
    const query = selector => {
        queries++;
        return buttons.get(selector);
    };
    let queries = 0;
    runInNewContext(script, {
        document: {
            querySelector: query,
            querySelectorAll: selector => selector === 'video' ? [video] : [...buttons.values()],
            addEventListener: (type, listener) => listeners.set(type, listener),
        },
        GM_getValue: (key, fallback) => preferences[key] ?? fallback,
        GM_registerMenuCommand() {},
        MutationObserver: class {
            constructor(callback) { this.callback = callback; }
            observe() { observers.add(this); }
            disconnect() { observers.delete(this); }
        },
        setInterval: callback => (intervals.add(callback), callback),
        clearInterval: callback => intervals.delete(callback),
        setTimeout: callback => (timeouts.add(callback), callback),
        clearTimeout: callback => timeouts.delete(callback),
    });
    return {
        video, intervals, timeouts, observers,
        get queries() { return queries; },
        button(selector, textContent = '') {
            const button = { clicks: 0, isConnected: true, textContent, click() { this.clicks++; } };
            buttons.set(selector, button);
            return button;
        },
        event(type) { listeners.get(type)?.({ target: video }); },
        tick() { for (const callback of [...intervals]) callback(); },
        flushNext() {
            for (const callback of [...timeouts]) {
                timeouts.delete(callback);
                callback();
            }
        },
        removePlayer() {
            video.isConnected = false;
            for (const observer of [...observers]) observer.callback();
        },
    };
}

test('idle and paused pages do not scan or click playback controls', () => {
    const page = fixture({ enableFullscreen: false });
    const recap = page.button('.skip-intro__button');
    page.tick();
    assert.equal(page.queries, 0, 'idle page must not scan for skip buttons');
    assert.equal(recap.clicks, 0);
    assert.equal(page.intervals.size, 0);
    assert.equal(page.observers.size, 0);

    page.video.paused = false;
    page.event('playing');
    page.event('playing');
    assert.equal(page.intervals.size, 1);
    page.tick();
    assert.equal(recap.clicks, 1);
    page.video.paused = true;
    page.event('pause');
    const previousQueries = page.queries;
    assert.equal(page.intervals.size, 0);
    assert.equal(page.observers.size, 0);
    page.tick();
    assert.equal(page.queries, previousQueries);
});

test('leaving playback cancels pending next episode and allows reentry', () => {
    const page = fixture({ enableFullscreen: false }, true);
    const next = page.button('fixture-next', 'Play Next Episode');
    page.tick();
    assert.equal(page.timeouts.size, 1);
    page.removePlayer();
    assert.equal(page.intervals.size, 0);
    assert.equal(page.timeouts.size, 0);
    assert.equal(page.observers.size, 0);
    page.flushNext();
    assert.equal(next.clicks, 0);

    page.video.isConnected = true;
    page.event('playing');
    page.tick();
    page.flushNext();
    assert.equal(next.clicks, 1);
    page.video.ended = true;
    page.event('ended');
    assert.equal(page.intervals.size, 0);
    assert.equal(page.observers.size, 0);
});

test('active playback honors the existing preference keys and cancels work while buffering', () => {
    const settings = { enableSkipRecap: false, enableSkipIntro: true, enableNextEpisode: true, enableFullscreen: false };
    const page = fixture(settings, true);
    const intro = page.button('button[data-testid="skip-overlay-button-skip-button"]');
    const next = page.button('fixture-next', 'Play Next Episode');
    page.tick();
    assert.equal(intro.clicks, 1);
    assert.equal(page.timeouts.size, 1);
    page.event('waiting');
    assert.equal(page.intervals.size, 0);
    assert.equal(page.timeouts.size, 0);
    assert.equal(page.observers.size, 0);

    settings.enableSkipIntro = false;
    settings.enableSkipRecap = false;
    settings.enableNextEpisode = false;
    page.event('playing');
    page.tick();
    assert.equal(intro.clicks, 1);
    assert.equal(page.timeouts.size, 0);
    assert.equal(next.clicks, 0);
});

test('natural end stops scans but completes an armed next-episode click in the same player', () => {
    const page = fixture({ enableFullscreen: false }, true);
    const next = page.button('fixture-next', 'Play Next Episode');
    page.tick();
    assert.equal(page.timeouts.size, 1);

    page.video.ended = true;
    page.video.paused = true;
    page.event('pause');
    page.event('ended');
    const previousQueries = page.queries;
    assert.equal(page.intervals.size, 0);
    assert.equal(page.timeouts.size, 1);
    page.tick();
    page.flushNext();
    assert.equal(next.clicks, 1);
    assert.equal(page.queries, previousQueries, 'do not look for controls after playback ends');
    assert.equal(page.observers.size, 0);
});
