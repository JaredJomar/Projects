import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parse, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Script } from 'node:vm';

const root = fileURLToPath(new URL('../../', import.meta.url));
const paths = execFileSync('git', ['ls-files', '-z', '--', 'TampermonkeyProjects'], {
    cwd: root, encoding: 'utf8',
}).split('\0').filter(Boolean);
const scripts = paths.filter(path => path.endsWith('.js') && !path.includes('/tests/'));
const readmes = new Map(paths.filter(path => /\/readme\.md$/i.test(path))
    .map(path => [parse(path).dir, path]));
const identities = new Set();
const normalizeVersion = version => version.split('.').map(Number).join('.').replace(/(?:\.0)+$/, '');

assert.ok(scripts.length, 'expected to find tracked userscripts');

for (const path of scripts) {
    test(path, () => {
        const source = readFileSync(join(root, path), 'utf8');
        new Script(source, { filename: path });
        const header = source.match(/^\/\/ ==UserScript==\r?\n([\s\S]*?)^\/\/ ==\/UserScript==/m)?.[1];
        assert.ok(header, 'missing userscript metadata block');
        const tag = name => header.match(new RegExp('^// @' + name + '[ \\t]+([^\\r\\n]+)', 'm'))?.[1].trim();
        const version = tag('version');
        assert.match(version ?? '', /^\d+(\.\d+)+$/);
        assert.ok(tag('name') && tag('namespace'), 'missing name or namespace');
        assert.ok(tag('match') || tag('include'), 'missing match or include');
        const identity = JSON.stringify([tag('name'), tag('namespace')]);
        assert.ok(!identities.has(identity), 'userscript name and namespace must be unique');
        identities.add(identity);
        const readmePath = readmes.get(parse(path).dir);
        assert.ok(readmePath, 'missing project README');
        const readme = readFileSync(join(root, readmePath), 'utf8');
        const current = readme.match(/\*\*Current Version:\s*([\d.]+)\*\*/i)?.[1];
        const latest = readme.match(/^### v([\d.]+)/im)?.[1];
        assert.ok(current || latest, 'missing README version');
        for (const documented of [current, latest].filter(Boolean)) {
            assert.equal(normalizeVersion(documented), normalizeVersion(version), 'README version differs');
        }
    });
}
