import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { decode, encode } from '../src/format/retail';
import { detect, filenameForProfile, profileFromFilename } from '../src/format/detect';
import { actionsFor } from '../src/convert';
import * as fs from 'node:fs';

const sample = new URL('../research/samples/retail_WentTheFox.sav', import.meta.url);
const have = existsSync(sample);

describe.skipIf(!have)('retail sample', () => {
  const raw = () => new Uint8Array(readFileSync(sample));
  it('round-trips byte-exactly', () => {
    expect(encode(decode(raw()))).toEqual(raw());
  });
  it('is detected as retail', () => expect(detect(raw())).toBe('retail'));
  it('rejects corrupted data', () => {
    const r = raw(); r[10] ^= 0xff; r[r.length - 1] ^= 1;
    expect(() => detect(r)).toThrow();
  });
});

describe('filenames', () => {
  it('maps profile ↔ filename', () => {
    expect(filenameForProfile('WentTheFox')).toBe('_57656e74546865466f78.sav');
    expect(profileFromFilename('_57656e74546865466f78.sav')).toBe('WentTheFox');
    expect(profileFromFilename('x.sav')).toBeNull();
  });
});

describe('policy', () => {
  it('never offers reloaded as a target', () => {
    for (const v of ['retail', 'revised', 'reloaded'] as const) expect(actionsFor(v)).not.toContain('reloaded');
  });
  it('reloaded module is decode-only', async () => {
    const mod = await import('../src/format/reloaded');
    expect(Object.keys(mod).sort()).toEqual(['decode', 'looksReloaded']);
  });
  it('convert refuses every reloaded target', () => {
    const raw = new Uint8Array(readFileSync(new URL('../research/samples/retail_WentTheFox.sav', import.meta.url)));
    expect(() => convert(raw, 'reloaded')).toThrow();
  });
});

import { inspect, summarize } from '../src/inspect';
describe.skipIf(!have)('inspect', () => {
  it('reports contents and does not touch the input', () => {
    const raw = new Uint8Array(readFileSync(sample));
    const copy = raw.slice();
    const i = inspect(raw);
    expect(i.magic).toBe('0xcdab0df0');
    expect(i.size).toBe(57544);
    expect(i.strings.some((s) => s.text.includes('Controller Config'))).toBe(true);
    expect(summarize(i)).toContain('Variant: retail');
    expect(raw).toEqual(copy);
  });
});

import { convert } from '../src/convert';
const revisedSample = new URL('../research/samples/revised_WentTheFox_fresh.sav', import.meta.url);
describe.skipIf(!have || !existsSync(revisedSample))('retail ⇄ revised', () => {
  const retailRaw = () => new Uint8Array(readFileSync(sample));
  const revisedRaw = () => new Uint8Array(readFileSync(revisedSample));
  it('detects the Revised sample', () => expect(detect(revisedRaw())).toBe('revised'));
  it('revised → retail → revised is byte-exact', () => {
    expect(convert(convert(revisedRaw(), 'retail'), 'revised')).toEqual(revisedRaw());
  });
  it('retail → revised → retail is byte-exact', () => {
    expect(convert(convert(retailRaw(), 'revised'), 'retail')).toEqual(retailRaw());
  });
  it('converted output is detected as the target variant', () => {
    expect(detect(convert(retailRaw(), 'revised'))).toBe('revised');
    expect(detect(convert(revisedRaw(), 'retail'))).toBe('retail');
  });
  it('refuses a conversion to the same variant', () => {
    expect(() => convert(revisedRaw(), 'revised')).toThrow();
  });
});

import * as require_reloaded from '../src/format/reloaded';
const ext = (n: string) => new URL(`../research/samples/ext_${n}`, import.meta.url);
const haveExt = existsSync(ext('_57656e74546865466f78.sav'));
describe.skipIf(!haveExt)('reloaded sample and other profiles', () => {
  const load = (n: string) => new Uint8Array(readFileSync(ext(n)));
  it('detects the Reloaded save and repairs it to retail', () => {
    const raw = load('_57656e74546865466f78.sav');
    expect(detect(raw)).toBe('reloaded');
    expect(actionsFor('reloaded')).toEqual(['retail']);
    const fixed = convert(raw, 'retail');
    expect(detect(fixed)).toBe('retail');
    expect(fixed.length).toBe(raw.length);
    // same plaintext, only the key differs
    const { decode } = require_reloaded;
    expect(convert(fixed, 'revised')).toEqual(decode(raw).payload);
  });
  it('a retail save from every other profile is detected as retail and round-trips', () => {
    for (const n of ['_444a44617669643938.sav', 'old__414d5854657374.sav', 'old__444a44617669643938.sav']) {
      const raw = load(n);
      expect(detect(raw)).toBe('retail');
      expect(convert(convert(raw, 'revised'), 'retail')).toEqual(raw);
    }
  });
});
