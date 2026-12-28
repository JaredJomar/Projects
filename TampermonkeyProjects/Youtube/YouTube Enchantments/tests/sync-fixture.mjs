import { Script } from 'node:vm';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

// The installed runner supplies a separate fixture URL for each checkout.
export async function syncFixture(fixtureUrl = new URL('./navigation.fixture.html', import.meta.url)) {
    const [template, script] = await Promise.all([
        readFile(fixtureUrl, 'utf8'),
        readFile(new URL('../YouTubeEnchantments.js', fixtureUrl), 'utf8')
    ]);
    assert.ok(script.includes('// ==/UserScript=='), 'Incomplete userscript');
    // Parse without executing the userscript before replacing the offline copy.
    new Script(script, { filename: 'YouTubeEnchantments.js' });
    // Preserve the surrounding test code. Even a text/plain script ends at a
    // closing script tag, so reject that sequence before embedding the source.
    const marker = '<script type="text/plain" id="bundled-userscript">\n';
    const start = template.indexOf(marker) + marker.length;
    const end = template.indexOf('</script>', start);
    assert.ok(start >= marker.length && end > start, 'Missing offline userscript block');
    assert.doesNotMatch(script, /<\/script/i);
    const fixture = template.slice(0, start) + script.replace(/[ \t]+$/gm, '') + template.slice(end);
    if (fixture !== template) await writeFile(fixtureUrl, fixture);
    return { fixture, script };
}
