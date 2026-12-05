import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

test('the injected width override targets the thread, not the shared utility', () => {
    const source = readFileSync(new URL('../Perplexity Large Chat.js', import.meta.url), 'utf8');
    const styles = [];
    runInNewContext(source, {
        document: {
            createElement: () => ({}),
            head: { appendChild: style => styles.push(style.textContent) },
        },
    });
    assert.equal(styles.length, 1);
    const css = styles[0].replace(/\/\*[\s\S]*?\*\//g, '');
    const overrides = css.matchAll(/([^{}]+)\{\s*max-width:\s*none\s*!important;\s*width:\s*100%\s*!important;/g);
    const selectors = Array.from(overrides).flatMap(([, list]) => list.split(',').map(selector => selector.trim()));
    assert.deepEqual(selectors, ['.max-w-threadWidth']);
});
