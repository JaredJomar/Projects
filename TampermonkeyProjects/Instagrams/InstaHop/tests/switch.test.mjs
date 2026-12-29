import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../InstaHop.js', import.meta.url), 'utf8')
const accounts = [{ username: 'current', displayName: 'Current', usePassword: false },
    { username: 'target', displayName: 'Target', usePassword: false }]

function fixture({ path = '/', pending = null, saved = accounts, native = true, legacy = null, profile = 'current' } = {}) {
    const nodes = []
    let nativeClicks = 0
    let timer = 0
    const clock = { now: () => timer }
    let loginQueries = 0
    const element = () => ({
        style: {}, children: [], setAttribute() {}, append(...children) { this.children.push(...children) },
        appendChild(child) { this.append(child) }, prepend(child) { this.children.unshift(child) },
        remove() { nodes.splice(nodes.indexOf(this), 1) },
        set innerHTML(_) { this.children = [] },
    })
    const location = { pathname: path, href: 'https://fixture.invalid' + path }
    const storage = entries => {
        const state = new Map(entries)
        return { getItem: key => state.get(key) ?? null, setItem: (key, value) => state.set(key, value),
            removeItem: key => state.delete(key) }
    }
    const localStorage = storage([['instahop_accounts', JSON.stringify(saved)],
        ['instahop_target_username', JSON.stringify(legacy)]])
    const sessionStorage = storage(pending ? [['instahop_switch', JSON.stringify(pending)]] : [])
    const document = {
        head: element(), body: { appendChild: child => nodes.push(child) },
        createElement: element, createElementNS: element,
        querySelector(selector) {
            if (selector.startsWith('#')) return nodes.find(node => node.id === selector.slice(1))
            if (selector.startsWith('a[aria-label=')) return profile ? { getAttribute: () => '/' + profile + '/' } : null
            if (selector.startsWith('a[')) return { getAttribute: () => '/' + (profile || 'explore') + '/' }
            if (selector.startsWith('input') || selector === 'form') loginQueries++
            return null
        },
        querySelectorAll: () => native ? [{ textContent: 'Switch', click: () => nativeClicks++ }] : [],
    }
    const handlers = {}
    let onMutation
    runInNewContext(source, {
        document, location, localStorage, sessionStorage, Date: clock, console: { log() {}, error() {} },
        window: { location, addEventListener: (name, handler) => { handlers[name] = handler } },
        setTimeout() {}, MutationObserver: class { constructor(handler) { onMutation = handler } observe() {} },
    })
    const menu = () => {
        const [button, dropdown] = document.querySelector('#instahop-ui').children
        button.onclick()
        return dropdown
    }
    return {
        choose: index => menu().children[index].onclick(),
        options: () => menu().children.filter(node => node.className === 'instahop-item').map(node => node.children[1].textContent),
        notice: () => document.querySelector('#instahop-notice')?.textContent,
        clicks: () => nativeClicks, loginQueries: () => loginQueries,
        saved: () => JSON.parse(localStorage.getItem('instahop_accounts')),
        current: () => document.querySelector('a[href^="/"]').getAttribute('href'),
        load: handlers.load,
        advance: ms => { timer += ms },
        changeProfile(username) { profile = username; onMutation() },
        route(path) { location.pathname = path; location.href = 'https://fixture.invalid' + path; onMutation() },
    }
}

const handoff = { username: 'target', phase: 'home', started: 0 }

test('a removed queued account is reported without opening Instagram’s switcher', () => {
    const f = fixture({ saved: accounts.slice(0, 1), pending: handoff, legacy: 'target' })
    assert.match(f.notice(), /not found in your accounts/i)
    assert.equal(f.clicks(), 0)
    f.load()
    assert.equal(f.clicks(), 0)
    assert.deepEqual(f.options(), ['Current'])
    assert.equal(f.current(), '/current/')
})

test('a login redirect stops a queued switch without reading the login form or changing options', () => {
    const saved = [accounts[0], { ...accounts[1], usePassword: true }]
    const f = fixture({ path: '/accounts/login/', pending: handoff, legacy: 'target', saved })
    assert.match(f.notice(), /sign in.*switch/i)
    assert.equal(f.loginQueries(), 0)
    f.load()
    f.advance(31_000)
    f.choose(1)
    assert.match(f.notice(), /sign in.*switch/i)
    assert.equal(f.loginQueries(), 0)
    assert.deepEqual(f.saved(), saved.map(({ username, displayName }) => ({ username, displayName })))
    f.route('/')
    f.choose(1)
    assert.equal(f.clicks(), 1)
    assert.deepEqual(f.options(), ['Current', 'Target'])
})

test('a missing switch control is not reported as an expired session', () => {
    const f = fixture({ native: false })
    f.choose(1)
    assert.match(f.notice(), /switch button not found/i)
    assert.deepEqual(f.saved(), accounts.map(({ username, displayName }) => ({ username, displayName })))
    assert.equal(f.current(), '/current/')
})

test('repeated selections and SPA initialization do not reopen the switcher during an attempt', () => {
    const f = fixture()
    f.choose(1)
    f.choose(1)
    f.load()
    assert.equal(f.clicks(), 1)
    f.route('/challenge/')
    assert.match(f.notice(), /verify.*switch/i)
    f.choose(1)
    assert.equal(f.clicks(), 1)
    assert.deepEqual(f.saved(), accounts.map(({ username, displayName }) => ({ username, displayName })))
    assert.equal(f.current(), '/current/')
})

test('the homepage consumes a fresh handoff once, and an expired handoff never switches', () => {
    const f = fixture({ pending: handoff })
    assert.equal(f.clicks(), 1)
    f.load()
    assert.equal(f.clicks(), 1)
    f.advance(31_000)
    f.choose(1)
    assert.equal(f.clicks(), 2)
    assert.equal(fixture({ pending: { ...handoff, started: -31_000 } }).clicks(), 0)
})

test('a late sign-in redirect retains the switch guard after the retry window', () => {
    const saved = [accounts[0], { ...accounts[1], usePassword: true }]
    const f = fixture({ pending: { ...handoff, phase: 'native', started: -31_000 }, saved, path: '/accounts/login/' })
    f.choose(1)
    assert.match(f.notice(), /sign in.*switch/i)
    assert.equal(f.loginQueries(), 0)
})

test('a challenge stays blocked through an intermediate route and a homepage without a native switch control', () => {
    const saved = [accounts[0], { ...accounts[1], usePassword: true }]
    const f = fixture({ pending: handoff, saved, native: false, path: '/challenge/' })
    f.route('/accounts/onetap/')
    f.route('/')
    f.route('/accounts/login/')
    f.choose(1)
    assert.match(f.notice(), /sign in.*switch/i)
    assert.equal(f.loginQueries(), 0)
})

test('a removed queued account on sign-in does not unlock autofill for another saved account', () => {
    const saved = [{ ...accounts[0], usePassword: true }]
    const f = fixture({ pending: handoff, saved, path: '/accounts/login/' })
    assert.match(f.notice(), /not found in your accounts/i)
    f.choose(0)
    assert.match(f.notice(), /sign in.*switch/i)
    assert.equal(f.loginQueries(), 0)
    assert.deepEqual(f.saved(), saved.map(({ username, displayName }) => ({ username, displayName })))
})

test('explicit login leaves sign-in to Instagram', () => {
    const saved = [accounts[0], { ...accounts[1], usePassword: true }]
    const f = fixture({ saved, path: '/accounts/login/' })
    f.choose(1)
    const queries = f.loginQueries()
    assert.equal(queries, 0)
    f.choose(1)
    assert.equal(f.loginQueries(), queries)
})

for (const profile of [null, 'explore']) test(`an ${profile ? 'incorrectly labeled' : 'unlabeled'} Explore link does not prove recovery`, () => {
    const saved = [accounts[0], { ...accounts[1], usePassword: true }]
    const f = fixture({ pending: handoff, path: '/challenge/', profile, saved })
    f.route('/')
    f.route('/accounts/login/')
    f.choose(1)
    assert.match(f.notice(), /sign in.*switch/i)
    assert.equal(f.loginQueries(), 0)
})

for (const path of ['/', '/target/']) test(`confirmation on ${path} still leaves login to Instagram`, () => {
    const saved = [accounts[0], { ...accounts[1], usePassword: true }]
    const f = fixture({ saved })
    f.choose(1)
    assert.equal(f.clicks(), 1)
    if (path !== '/') f.route(path)
    f.changeProfile('target')
    f.advance(120_000)
    f.route('/accounts/login/')
    f.choose(1)
    assert.equal(f.loginQueries(), 0)
})

test('legacy passwords are removed while account labels survive', () => {
    const f = fixture({ saved: [null, { ...accounts[0], password: 'legacy', usePassword: true }] })
    assert.deepEqual(f.saved(), [{ username: 'current', displayName: 'Current' }])
    assert.deepEqual(f.options(), ['Current'])
})

test('malformed pending switches are ignored', () => {
    const f = fixture({ pending: { phase: 'native', started: 0 } })
    f.choose(1)
    assert.equal(f.clicks(), 1)
})
