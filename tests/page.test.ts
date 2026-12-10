// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

import { resolve } from 'node:path';
const root = resolve(__dirname, '..');
const sample = resolve(root, 'research/samples/retail_WentTheFox.sav');

describe.skipIf(!existsSync(sample))('page', () => {
  it('shows variant, profile, contents and a rename form for a retail save', async () => {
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
    expect(document.getElementById('summary')!.textContent).toContain('Controller Config');
    const btns = Array.from(document.querySelectorAll('#actions button')).map((b) => b.textContent);
    expect(btns).toEqual(['Convert to revised']);
    expect((document.getElementById('newname') as HTMLInputElement).value).toMatch(/^[!-~]+$/);
    expect(document.querySelectorAll('textarea, [contenteditable]').length).toBe(0);
  });
});
