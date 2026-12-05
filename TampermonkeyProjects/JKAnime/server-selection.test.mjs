import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('./JKAnimeAutoServerSelector.js', import.meta.url), 'utf8');

function episode({ names = [], disabled = [], pathname = '/show/episode/1', session = new Map(), saved = new Map() } = {}) {
    const clicks = [];
    const listeners = new Map();
    let onMutation;
    let onTimeout;
    let reloads = 0;
    const storage = map => ({
        getItem: key => map.get(key) ?? null,
        setItem: (key, value) => map.set(key, value)
    });
    class Button {
        constructor(name) {
            this.textContent = name;
            this.dataset = {};
            this.disabled = disabled.includes(name);
        }
        matches() { return Boolean(this.disabled); }
        closest() { return this; }
        dispatchEvent(event) {
            if (event.type === 'click') {
                listeners.get('click')?.({ target: this, isTrusted: event.isTrusted });
                if (!this.disabled) clicks.push(this.textContent);
            }
        }
    }
    let buttons = names.map(name => new Button(name));
    const document = {
        body: {},
        querySelectorAll: () => buttons,
        addEventListener: (type, listener) => listeners.set(type, listener),
        removeEventListener: type => listeners.delete(type)
    };
    vm.runInNewContext(source, {
        document,
        window: {
            location: { pathname, reload: () => reloads++ },
            addEventListener() {},
            setTimeout: callback => { onTimeout = callback; return 1; },
            clearTimeout: () => { onTimeout = undefined; }
        },
        localStorage: storage(saved),
        sessionStorage: storage(session),
        HTMLElement: Button,
        MouseEvent: class { constructor(type) { this.type = type; } },
        MutationObserver: class {
            constructor(callback) { this.callback = callback; }
            observe() { onMutation = this.callback; }
            disconnect() { onMutation = undefined; }
        },
        console: { log() {} }
    });
    return {
        clicks,
        get reloads() { return reloads; },
        render(...next) {
            buttons = next.map(name => new Button(name));
            onMutation?.();
        },
        expire: () => onTimeout?.(),
        manual: index => buttons[index].dispatchEvent({ type: 'click', isTrusted: true })
    };
}

test('rerenders and reloads never repeat the selection for this episode', () => {
    const session = new Map();
    const first = episode({ names: ['Mega'], session });
    first.render('Mega');
    assert.deepEqual(first.clicks, ['Mega']);
    assert.deepEqual(episode({ names: ['Mega'], session }).clicks, []);
    assert.deepEqual(episode({ names: ['Mega'], pathname: '/show/episode/2', session }).clicks, ['Mega']);
    assert.equal(first.reloads, 0);
});

test('late preferred server wins over the default fallback', () => {
    const saved = new Map([['jk_preferred_server', 'VOE']]);
    const page = episode({ names: ['Mega'], saved });
    assert.deepEqual(page.clicks, []);
    page.render('Mega', 'VOE');
    page.expire();
    assert.deepEqual(page.clicks, ['VOE']);
});

test('falls back to Mega without changing the saved preference', () => {
    const saved = new Map([['jk_preferred_server', 'VOE']]);
    const page = episode({ names: ['Unlisted', 'Mega'], saved });
    page.expire();
    assert.deepEqual(page.clicks, ['Mega']);
    assert.equal(saved.get('jk_preferred_server'), 'VOE');
});

test('stops when neither configured choice is available and leaves manual selection usable', () => {
    const saved = new Map([['jk_preferred_server', 'VOE']]);
    const session = new Map();
    const page = episode({ names: ['Unlisted'], saved, session });
    page.expire();
    page.render('Unlisted', 'VOE');
    assert.deepEqual(page.clicks, []);
    page.manual(0);
    assert.deepEqual(page.clicks, ['Unlisted']);
    assert.deepEqual(episode({ names: ['VOE'], saved, session }).clicks, []);
    assert.equal(page.reloads, 0);
});

test('a manual choice before the deadline is not overridden by late controls', () => {
    const page = episode({ names: ['Unlisted'] });
    page.manual(0);
    page.render('Unlisted', 'Mega');
    page.expire();
    assert.deepEqual(page.clicks, ['Unlisted']);
});

test('clicking a disabled control does not cancel pending automatic selection', () => {
    const page = episode({ names: ['Unlisted'], disabled: ['Unlisted'] });
    page.manual(0);
    page.render('Unlisted', 'Mega');
    assert.deepEqual(page.clicks, ['Mega']);
});
