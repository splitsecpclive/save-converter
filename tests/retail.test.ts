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
  it('has no reloaded encoder module', () => {
    expect(fs.existsSync(new URL('../src/format/reloaded.ts', import.meta.url))).toBe(false);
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
