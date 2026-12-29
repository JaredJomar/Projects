import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./YouTubeSubscriptionVisibilityManager.js', import.meta.url), 'utf8');

function fixture({ count = 205, failAt = 2 } = {}) {
    const writes = [];
    let attempts = 0;
    let stored;
    let time = 1;
    const elements = {
        'ytsvm-status-text': {},
        'ytsvm-progress-fill': { style: {} }
    };
    const context = {
        location: { href: 'https://fixture.invalid/' },
        Date: class extends Date { static now() { return ++time; } },
        document: { getElementById: id => elements[id] ?? null },
        console: { error() {} },
        localStorage: {
            setItem(_key, value) {
                attempts++;
                if ([failAt].flat().includes(attempts)) throw new Error('Simulated storage failure');
                stored = JSON.parse(value);
                writes.push(stored.channels);
            }
        },
        fetch: () => { throw new Error('Unexpected network request'); }
    };
    runInNewContext(source.replace('    App.init();', '    globalThis.script = { AppState, ChannelStore, UI };'), context);
    const { AppState, ChannelStore, UI } = context.script;
    const keys = Array.from({ length: count }, (_, i) => 'channel-' + String(i).padStart(3, '0'));
    for (const key of keys) AppState.channels[key] = { key, title: key, enabled: false, updatedAt: 1 };
    const enabled = channels => Object.values(channels).filter(channel => channel.enabled).length;
    return {
        AppState, ChannelStore, UI, keys, writes,
        enabled: () => enabled(AppState.channels),
        persisted: () => enabled(stored?.channels ?? {}),
        attempts: () => attempts,
        status: () => elements['ytsvm-status-text'].textContent
    };
}

test('a storage failure mid-batch reports committed, failed and untouched channels', () => {
    const f = fixture();
    f.UI.applyBulkToAll(true);
    assert.match(f.status(), /100 applied.*100 failed.*5 not attempted/i);
    assert.equal(f.attempts(), 2);
    assert.equal(f.enabled(), 100);
    assert.equal(f.persisted(), 100);
    assert.equal(f.AppState.channels[f.keys[100]].updatedAt, 1);

    f.UI.retryBulk();
    assert.match(f.status(), /205 applied.*0 failed.*0 not attempted/i);
    assert.equal(f.attempts(), 4);
    assert.equal(f.enabled(), 205);
    assert.equal(f.persisted(), 205);
    const previous = f.writes[0];
    for (const key of f.keys.slice(0, 100)) {
        assert.deepEqual(f.writes.at(-1)[key], previous[key]);
    }
});

test('cancel drops the remaining writes without rolling back successes or losing undo', () => {
    const f = fixture();
    f.UI.applyBulkToAll(true);
    f.UI.cancelBulk();
    f.UI.retryBulk();
    assert.match(f.status(), /cancelled.*100 applied.*100 failed.*5 not attempted/i);
    assert.equal(f.attempts(), 2);
    assert.equal(f.persisted(), 100);

    f.UI.undoEnableAll();
    assert.equal(f.enabled(), 0);
    assert.equal(f.persisted(), 0);
    assert.equal(f.attempts(), 3);
});

test('failed undo can be retried without re-applying an already restored channel', () => {
    const f = fixture({ failAt: 5 });
    f.UI.applyBulkToAll(true);
    f.UI.undoEnableAll();
    assert.match(f.status(), /100 applied.*100 failed.*5 not attempted/i);
    assert.equal(f.persisted(), 105);

    f.UI.retryBulk();
    assert.match(f.status(), /205 applied.*0 failed.*0 not attempted/i);
    assert.equal(f.persisted(), 0);
    assert.equal(f.attempts(), 7);
});

test('filtered actions retry the original selection, not the current filter or unchanged channels', () => {
    const f = fixture({ failAt: 1 });
    f.AppState.channels[f.keys[0]].enabled = true;
    f.AppState.searchTerm = 'channel-0';
    f.UI.applyBulkToFiltered(true);
    assert.match(f.status(), /0 applied.*99 failed.*0 not attempted/i);
    assert.equal(f.enabled(), 1);

    f.AppState.searchTerm = 'channel-2';
    f.UI.retryBulk();
    assert.match(f.status(), /99 applied.*0 failed.*0 not attempted/i);
    assert.equal(f.persisted(), 100);
    assert.equal(f.AppState.channels[f.keys[0]].updatedAt, 1);
    assert.equal(f.AppState.channels[f.keys[200]].enabled, false);
});

test('retry persists an unresolved channel even when a failed manual toggle matches the target', () => {
    const f = fixture({ count: 1, failAt: [1, 2] });
    f.UI.applyBulkToAll(true);
    f.ChannelStore.setEnabled(f.keys[0], true);
    assert.equal(f.enabled(), 1);
    assert.equal(f.persisted(), 0);

    f.UI.retryBulk();
    assert.match(f.status(), /1 applied.*0 failed.*0 not attempted/i);
    assert.equal(f.attempts(), 3);
    assert.equal(f.persisted(), 1);
});

function storageFixture(data = new Map()) {
    const context = {
        localStorage: {
            getItem: key => data.get(key) ?? null,
            setItem: (key, value) => data.set(key, value)
        },
        console: { error() {}, warn() {} },
        URL, location: { href: 'https://fixture.invalid/' }
    };
    runInNewContext(source.replace('    App.init();',
        '    globalThis.script = { AppState, Storage, Config };'), context);
    return { ...context.script, data, localStorage: context.localStorage };
}

test('stored and exported data omit credentials while the current session stays connected', () => {
    const { AppState, Storage, Config, data } = storageFixture();
    const old = { channels: { a: { title: 'A', enabled: true } },
        auth: { accessToken: 'old-secret', isConnected: true, lastSyncAt: 23 } };
    data.set(Config.storageKey, JSON.stringify(old));
    data.set('ytsvm_data_v013', JSON.stringify(old));
    Storage.load();
    assert.equal(AppState.auth.accessToken, '');
    assert.equal(AppState.auth.isConnected, false);
    assert.equal(AppState.auth.lastSyncAt, 23);
    assert.equal(AppState.channels.a.enabled, true);
    for (const value of data.values()) assert.doesNotMatch(value, /old-secret/);
    Object.assign(AppState.auth, { accessToken: 'session-secret', isConnected: true });
    Storage.save(true);
    assert.doesNotMatch(data.get(Config.storageKey), /session-secret/);
    assert.doesNotMatch(JSON.stringify(Storage.exportData()), /session-secret/);
    assert.equal(AppState.auth.accessToken, 'session-secret');
});

test('invalid imports and failed writes leave existing channel preferences intact', () => {
    const { AppState, Storage, localStorage } = storageFixture();
    const original = AppState.channels;
    for (const channels of [null, [], { a: { title: 1 } }, { a: { key: '__proto__', title: 'A' } }]) {
        assert.throws(() => Storage.importData({ channels }));
        assert.equal(AppState.channels, original);
    }
    localStorage.setItem = () => { throw new Error('quota'); };
    assert.throws(() => Storage.importData({ channels: { b: { title: 'B' } } }), /quota/);
    assert.equal(AppState.channels, original);
});
