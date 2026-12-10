import { detect } from './format/detect';
import * as retail from './format/retail';
import * as revised from './format/revised';
import type { Variant } from './format/save';

/** Allowed conversions. Reloaded is only ever a source, never a target. */
export const TRANSITIONS: ReadonlyArray<readonly [Variant, Variant]> = [
  ['retail', 'revised'],
  ['revised', 'retail'],
  ['reloaded', 'retail'],
];

/** Variants with a working codec. Reloaded still needs a sample. */
const IMPLEMENTED = new Set<Variant>(['retail', 'revised']);

export function actionsFor(v: Variant): Variant[] {
  return TRANSITIONS.filter(([from, to]) => from === v && IMPLEMENTED.has(to) && IMPLEMENTED.has(from)).map(
    ([, to]) => to,
  );
}

export function convert(file: Uint8Array, to: Variant): Uint8Array {
  const from = detect(file);
  if (!actionsFor(from).includes(to)) throw new Error(`Conversion ${from} → ${to} is not available`);
  const save = from === 'retail' ? retail.decode(file) : revised.decode(file);
  return to === 'retail' ? retail.encode(save) : revised.encode(save);
}
