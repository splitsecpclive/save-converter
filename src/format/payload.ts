import { crypt } from './cipher';
import { detect } from './detect';
import * as reloaded from './reloaded';
import type { DecodedSave } from './save';

/** Decrypt any supported save to its plain payload. */
export function decodeSave(file: Uint8Array): DecodedSave {
  const variant = detect(file);
  if (variant === 'retail') return { variant, payload: crypt(file) };
  if (variant === 'reloaded') return reloaded.decode(file);
  return { variant, payload: file };
}
