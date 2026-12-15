// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '..');
const sample = resolve(root, 'research/samples/story_pc.sav');

describe.skipIf(!existsSync(sample))('page for a played story save', () => {
  it('shows the season, championship, best results and decals', async () => {
    document.body.innerHTML = readFileSync(resolve(root, 'index.html'), 'utf8').match(/<body>([\s\S]*)<\/body>/)![1].replace(/<script[\s\S]*?<\/script>/, '');
    await import('../src/main');
    const input = document.getElementById('file') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File([readFileSync(sample)], '_5043.sav')] });
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 200));

    const text = document.getElementById('cards')!.textContent!;
    if (process.env.DUMP_CARDS) console.log(text.replace(/(?=Season results|Championship|Best results|Decals)/g, '\n\n'));
    expect(document.getElementById('error')!.textContent).toBe('');
    for (const title of ['Season results', 'Championship', 'Best results', 'Decals']) expect(text).toContain(title);
    expect(text).toContain('1st · 108,725 pts');
    expect(text).toContain('4:10.82');
    expect(text).toContain('16 of 48 decals earned');
    expect(text).toContain('Rival 7');
    expect(text).not.toContain('not decoded');
    const earned = Array.from(document.querySelectorAll('.chip.on')).map((c) => c.textContent);
    expect(earned).toContain('Cheapskate');
  });
});
