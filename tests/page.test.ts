// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '..');
const sample = resolve(root, 'research/samples/retail_WentTheFox.sav');

describe.skipIf(!existsSync(sample))('page', () => {
  it('shows variant, profile and decoded cards for a retail save', async () => {
    document.body.innerHTML = readFileSync(resolve(root, 'index.html'), 'utf8').match(/<body>([\s\S]*)<\/body>/)![1].replace(/<script[\s\S]*?<\/script>/, '');
    await import('../src/main');
    const input = document.getElementById('file') as HTMLInputElement;
    const file = new File([readFileSync(sample)], '_57656e74546865466f78.sav');
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 200));

    expect(document.getElementById('error')!.textContent).toBe('');
    expect(document.getElementById('variant')!.textContent).toBe('retail');
    expect(document.getElementById('profile')!.textContent).toContain((document.getElementById('newname') as HTMLInputElement).value);

    const cards = document.getElementById('cards')!.textContent!;
    for (const title of ['Progress', 'Stats', 'Garage and unlocks', 'Controls']) {
      expect(cards).toContain(title);
    }
    expect(cards).toContain('Musclecar_01');
    expect(cards).toContain('Controller Config A');

    const btns = Array.from(document.querySelectorAll('#actions button')).map((b) => b.textContent);
    expect(btns).toEqual(['Convert to revised']);
    expect((document.getElementById('newname') as HTMLInputElement).value).toMatch(/^[!-~]+$/);
    expect(document.querySelectorAll('textarea, [contenteditable]').length).toBe(0);
    expect(document.getElementById('advanced')!.hidden).toBe(false);
  });
});
