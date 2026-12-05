import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const autoPlaylist = readFileSync(new URL('../Youtube/AutoPlaylist/AutoPlaylist_API.js', import.meta.url), 'utf8');

function apiWith(complete) {
    const context = { GM_xmlhttpRequest: complete };
    // Run the production request adapter without starting the page observer.
    const source = autoPlaylist.replace('new AutoPlaylistGenerator();',
        'globalThis.api = new YouTubeApiService("test");');
    runInNewContext(source, context);
    return context.api;
}

test('AutoPlaylist parses a successful JSON response', async () => {
    const api = apiWith(({ onload }) => onload({ status: 200, responseText: '{"count":2}' }));
    assert.equal((await api.gmRequestJson('https://example.test/')).count, 2);
});

test('AutoPlaylist rejects malformed JSON instead of leaving the request pending', async () => {
    const api = apiWith(({ onload }) => {
        assert.doesNotThrow(() => onload({ status: 200, responseText: '<html>Unavailable</html>' }));
    });
    await assert.rejects(api.gmRequestJson('https://example.test/'), /invalid JSON/);
});

test('AutoPlaylist bounds the request time and handles timeouts', async () => {
    const api = apiWith(({ timeout, ontimeout }) => {
        assert.ok(timeout > 0);
        ontimeout();
    });
    await assert.rejects(api.gmRequestJson('https://example.test/'), /timed out/);
});

test('AutoPlaylist still rejects an HTTP error', async () => {
    const api = apiWith(({ onload }) => onload({ status: 403, statusText: 'Forbidden' }));
    await assert.rejects(api.gmRequestJson('https://example.test/'), /403 Forbidden/);
});

test('AutoPlaylist rejects a network error without including the request URL', async () => {
    const api = apiWith(({ onerror }) => onerror({ finalUrl: 'https://example.test/?key=secret' }));
    await assert.rejects(api.gmRequestJson('https://example.test/'), {
        message: 'YouTube API network request failed',
    });
});

test('AutoPlaylist resolves the channel from the current URL, not a previously visited channel', () => {
    const context = {
        document: { querySelector: () => null },
        window: { location: { pathname: '/@current/videos' } },
        GM_getValue: () => 'UCprevious',
        ytInitialData: { metadata: { channelMetadataRenderer: { externalId: 'UCprevious' } } },
    };
    const source = autoPlaylist.replace('new AutoPlaylistGenerator();',
        'globalThis.channelId = getChannelId();');
    context.console = { log() {} };
    runInNewContext(source, context);
    assert.equal(context.channelId, '@current');
});

test('AutoPlaylist retries a timed-out channel lookup and caches only the exact match', async () => {
    const requests = [];
    const api = apiWith(({ url, onload, ontimeout }) => {
        requests.push(new URL(url));
        if (requests.length === 1) ontimeout();
        else onload({ status: 200, responseText: '{"items":[{"id":"UCcurrent"}]}' });
    });
    await assert.rejects(api.resolveChannelId('@current'), /timed out/);
    assert.equal(await api.resolveChannelId('@current'), 'UCcurrent');
    assert.equal(await api.resolveChannelId('@current'), 'UCcurrent');
    assert.equal(requests.length, 2);
    for (const request of requests) {
        assert.equal(request.pathname, '/youtube/v3/channels');
        assert.equal(request.searchParams.get('forHandle'), '@current');
    }
});

test('AutoPlaylist ignores failures from an earlier visit to the same channel', async () => {
    const location = { pathname: '/@a/videos' };
    const context = {
        window: { location },
        document: { querySelector: () => ({ appendChild() {} }) },
        console: { log() {}, error() {} },
        setTimeout: callback => callback(),
    };
    runInNewContext(autoPlaylist.replace('new AutoPlaylistGenerator();',
        'globalThis.generator = Object.create(AutoPlaylistGenerator.prototype);'), context);

    let rejectFirstVisit;
    let aVisits = 0;
    let shown;
    let finishSecondVisit;
    const secondVisitRendered = new Promise(resolve => { finishSecondVisit = resolve; });
    const generator = Object.assign(context.generator, {
        apiKey: 'test',
        generation: 0,
        apiService: {
            getAllChannelVideos(channel) {
                if (channel === '@a' && ++aVisits === 1) {
                    return new Promise((_, reject) => { rejectFirstVisit = reject; });
                }
                return Promise.resolve([channel]);
            },
            categorizeVideos: videos => videos,
        },
        uiManager: {
            createChipButton: () => ({ remove() {} }),
            addButtons(videos) {
                shown = videos[0];
                if (aVisits === 2 && shown === '@a') finishSecondVisit();
            },
            removeOldButtons() { shown = undefined; },
        },
    });
    const firstVisit = generator.checkAndGeneratePlaylists();
    await Promise.resolve();
    await Promise.resolve();
    location.pathname = '/@b/videos';
    await generator.checkAndGeneratePlaylists();
    location.pathname = '/@a/videos';
    await generator.checkAndGeneratePlaylists();
    await secondVisitRendered;
    rejectFirstVisit(new Error('delayed timeout'));
    await firstVisit;
    await Promise.resolve();
    assert.equal(shown, '@a');
});

const videoPlayer = readFileSync(new URL('../VideoPlayer/Html5VideoPlayer.js', import.meta.url), 'utf8');

function createVideoPage(existingVideo, storage) {
    let keydown;
    let mountedVideo = existingVideo;
    const document = {
        body: {},
        readyState: 'complete',
        createElement: () => ({ style: {}, remove() {} }),
        querySelector: () => mountedVideo,
        addEventListener(type, listener) {
            if (type === 'keydown') keydown = listener;
        },
    };
    const window = new EventTarget();
    let addNodes;
    class Observer {
        constructor(callback) { addNodes = nodes => callback([{ addedNodes: nodes }]); }
        observe() {}
    }
    runInNewContext(videoPlayer, {
        document, window, localStorage: storage, MutationObserver: Observer,
        setTimeout: () => 1, clearTimeout: () => {},
    });
    return {
        addNodes,
        removeActive(replacement) {
            existingVideo.isConnected = false;
            mountedVideo = replacement;
            addNodes([]);
        },
        press: (key, options) => keydown({ key, target: {}, ...options }),
    };
}

function makeVideo(speed = 1) {
    return Object.assign(new EventTarget(), {
        nodeType: 1, tagName: 'VIDEO', playbackRate: speed, readyState: 4,
        isConnected: true, parentElement: null,
    });
}

test('speed control leaves shortcuts alone before a video exists', () => {
    const page = createVideoPage(null, { getItem: () => null });
    assert.doesNotThrow(() => page.press('d'));
});

test('speed control applies the saved rate even when the page already loaded', () => {
    const video = makeVideo();
    createVideoPage(video, { getItem: () => '1.8', setItem() {} });
    assert.equal(video.playbackRate, 1.8);
});

test('speed control works without storage and ignores modified shortcuts', () => {
    const video = makeVideo();
    const storage = {
        getItem: () => { throw new Error('storage disabled'); },
        setItem: () => { throw new Error('storage disabled'); },
    };
    const page = createVideoPage(video, storage);
    page.press('g');
    assert.equal(video.playbackRate, 1.5);
    page.press('h', { ctrlKey: true });
    page.press('h', { target: { isContentEditable: true } });
    assert.equal(video.playbackRate, 1.5);
});

test('speed control no longer responds to playback events on the previous video', () => {
    const video = makeVideo();
    const storage = {
        rate: '1.5',
        getItem() { return this.rate; },
        setItem(key, value) { this.rate = value; },
    };
    const page = createVideoPage(video, storage);
    const replacement = makeVideo();
    page.addNodes([replacement]);
    video.playbackRate = 2;
    video.dispatchEvent(new Event('playing'));
    assert.equal(video.playbackRate, 2);
    assert.equal(replacement.playbackRate, 1.5);
});

test('speed control selects a remaining mounted video when the active one is removed', () => {
    const old = makeVideo();
    const remaining = makeVideo();
    const page = createVideoPage(old, { getItem: () => '1.5', setItem() {} });
    page.removeActive(remaining);
    page.press('h');
    assert.equal(remaining.playbackRate, 1.8);
    old.dispatchEvent(new Event('playing'));
    assert.equal(old.playbackRate, 1.5);
});

test('speed control remembers the pre-preset rate after a video replacement', () => {
    const page = createVideoPage(makeVideo(), { getItem: () => '1', setItem() {} });
    page.press('g');
    const replacement = makeVideo();
    page.addNodes([replacement]);
    assert.equal(replacement.playbackRate, 1.5);
    page.press('g');
    assert.equal(replacement.playbackRate, 1);
});
