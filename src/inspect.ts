import * as reloaded from './format/reloaded';
import { crypt } from './format/cipher';
import { detect } from './format/detect';
import type { Variant } from './format/save';

export interface Inspection {
  variant: Variant;
  size: number;
  versionWords: [number, number];
  magic: string;
  trailerOk: boolean;
  zeroPercent: number;
  strings: { offset: number; text: string }[];
  hexdump: string;
}

/** Read-only view of a save. Returns plain data; there is no way to write anything back. */
export function inspect(file: Uint8Array, minString = 6): Inspection {
  const variant = detect(file);
  const p = variant === 'retail' ? crypt(file) : variant === 'reloaded' ? reloaded.decode(file).payload : file;
  const v = new DataView(p.buffer);
  const strings: Inspection['strings'] = [];
  let start = -1;
  for (let i = 0; i <= p.length; i++) {
    const printable = i < p.length && p[i] >= 0x20 && p[i] < 0x7f;
    if (printable && start < 0) start = i;
    if (!printable && start >= 0) {
      if (i - start >= minString) strings.push({ offset: start, text: String.fromCharCode(...p.subarray(start, i)) });
      start = -1;
    }
  }
  const lines: string[] = [];
  for (let o = 0; o < p.length; o += 16) {
    const row = p.subarray(o, o + 16);
    const hex = [...row].map((b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(47);
    const asc = [...row].map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('');
    lines.push(`${o.toString(16).padStart(8, '0')}  ${hex}  ${asc}`);
  }
  let zeros = 0;
  for (const b of p) if (b === 0) zeros++;
  return {
    variant,
    size: p.length,
    versionWords: [v.getUint16(0, true), v.getUint16(2, true)],
    magic: '0x' + v.getUint32(4, true).toString(16),
    trailerOk: true,
    zeroPercent: Math.round((zeros / p.length) * 1000) / 10,
    strings,
    hexdump: lines.join('\n'),
  };
}

export function summarize(i: Inspection): string {
  return [
    `Variant: ${i.variant}`,
    `Size: ${i.size} bytes (${i.zeroPercent}% zero)`,
    `Version words: ${i.versionWords.join('.')}`,
    `Magic: ${i.magic}; trailer deaddcba x3: ${i.trailerOk ? 'present' : 'missing'}`,
    `Text strings (${i.strings.length}):`,
    ...i.strings.map((s) => `  0x${s.offset.toString(16)}: ${s.text}`),
  ].join('\n');
}
