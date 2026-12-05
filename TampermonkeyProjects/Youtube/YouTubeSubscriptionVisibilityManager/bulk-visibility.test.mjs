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
