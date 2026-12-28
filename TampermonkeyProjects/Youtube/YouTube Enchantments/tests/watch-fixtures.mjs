import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { syncFixture } from './sync-fixture.mjs';

const [common, project, unit] = readFileSync(new URL('./config', import.meta.url), 'utf8').trimEnd().split('\n');
const installing = process.argv.includes('--install');
// A missing common directory can reappear when an external volume mounts.
const paths = new Set([existsSync(common) ? join(common, 'worktrees') : common]);
const fixtures = [];
if (existsSync(common)) {
    const records = execFileSync('git', ['--git-dir', common, 'worktree', 'list', '--porcelain', '-z'],
        { encoding: 'utf8' }).split('\0\0');
    for (const record of records) {
        if (!record.startsWith('worktree ') || record.includes('\0prunable ')) continue;
        const root = record.split('\0')[0].slice('worktree '.length);
        const dir = join(root, project);
        const fixture = join(dir, 'tests/navigation.fixture.html');
        paths.add(join(dir, 'YouTubeEnchantments.js'));
        // A merge can add the fixture after the userscript has already landed.
        if (!existsSync(fixture)) paths.add(fixture);
        else if (realpathSync(fixture) === fixture) fixtures.push(fixture);
    }
}

const entries = [...paths].sort().map(path => {
    if (/[\r\n]/.test(path)) throw new Error('Unsupported newline in watch path');
    return 'PathChanged=' + path.replaceAll('%', '%%');
});
const config = ['[Unit]', 'Description=Watch YouTube Enchantments checkouts', '',
    '[Path]', ...entries, '', '[Install]', 'WantedBy=default.target', ''].join('\n');
if (!existsSync(unit) || readFileSync(unit, 'utf8') !== config) {
    writeFileSync(unit, config);
    if (!installing) {
        execFileSync('systemctl', ['--user', 'daemon-reload']);
        execFileSync('systemctl', ['--user', '--no-block', 'restart', basename(unit)]);
    }
}

if (!installing) {
    for (const fixture of fixtures) {
        try {
            const source = join(dirname(fixture), '../YouTubeEnchantments.js');
            if (!existsSync(source) || realpathSync(source) !== source) continue;
            if (!readFileSync(fixture, 'utf8').includes('id="bundled-userscript"')) continue;
            await syncFixture(pathToFileURL(fixture));
        } catch (error) {
            console.error(fixture, error.message);
        }
    }
}
