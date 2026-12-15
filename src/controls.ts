/**
 * Reading and writing the keyboard bindings in a save.
 *
 * A binding record is five u32: keyboard key, joypad button or axis, joypad
 * input kind, hat angle, action id.  Only the first word is written here, so
 * joypad bindings are left exactly as they were.
 *
 * Keys are Windows virtual-key codes for the *physical* key on a US layout,
 * which is what `KeyboardEvent.code` identifies too.
 */
import { child, keyOf, parseSave, rawItems } from '@splitsecpclive/save-format';

export const ACTIONS = [
  { id: 42, name: 'Vehicle throttle' },
  { id: 43, name: 'Footbrake' },
  { id: 44, name: 'Turn left' },
  { id: 45, name: 'Turn right' },
  { id: 65, name: 'Trigger powerplay level 1' },
  { id: 66, name: 'Trigger powerplay level 2' },
  { id: 56, name: 'Look forward' },
  { id: 57, name: 'Look backward' },
  { id: 58, name: 'Look left' },
  { id: 59, name: 'Look right' },
  { id: 50, name: 'Switch camera' },
  { id: 52, name: 'Instant replay' },
] as const;

export const actionName = (id: number): string | undefined => ACTIONS.find((a) => a.id === id)?.name;

const AXES = [
  'Left stick right', 'Left stick left', 'Left stick down', 'Left stick up', 'Z axis +', 'Z axis −',
  'Right stick right', 'Right stick left', 'Right stick down', 'Right stick up',
];
const HAT: Record<number, string> = { 360: 'up', 0: 'up', 90: 'right', 180: 'down', 270: 'left' };

/** The joypad half of a binding record, named; null when there is no joypad input. */
export function joypadLabel(b: { device: number; type: number; value: number }): string | null {
  if (b.type === 0) return `Button ${b.device + 1}`;
  if (b.type === 1) return AXES[b.device] ?? `Axis ${b.device}`;
  if (b.type === 2) return `D-pad ${HAT[b.value] ?? `${b.value}°`}`;
  return null;
}

/** Action id to virtual-key code; 0 means unbound. */
export type KeyMap = Record<number, number>;
/** One map per in-game page: Keyboard 0 and Keyboard 1. */
export type Layout = [KeyMap, KeyMap];

const CODES: Record<string, number> = {
  Backspace: 8, Tab: 9, CapsLock: 20, Space: 32,
  PageUp: 33, PageDown: 34, End: 35, Home: 36,
  ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
  Insert: 45, Delete: 46,
  NumpadMultiply: 106, NumpadAdd: 107, NumpadSubtract: 109, NumpadDecimal: 110, NumpadDivide: 111,
  ShiftLeft: 160, ShiftRight: 161, ControlLeft: 162, ControlRight: 163, AltLeft: 164, AltRight: 165,
  Semicolon: 186, Equal: 187, Comma: 188, Minus: 189, Period: 190, Slash: 191,
  BracketLeft: 219, Backslash: 220, BracketRight: 221, Quote: 222,
};
for (let i = 0; i < 26; i++) CODES[`Key${String.fromCharCode(65 + i)}`] = 65 + i;
for (let i = 0; i < 10; i++) {
  CODES[`Digit${i}`] = 48 + i;
  CODES[`Numpad${i}`] = 96 + i;
}
for (let i = 1; i <= 12; i++) CODES[`F${i}`] = 111 + i;

/** The key code to store for a `KeyboardEvent.code`, or null if the game cannot bind that key. */
export const keyCodeFor = (code: string): number | null => CODES[code] ?? null;

const CONTROLS = keyOf('Controls');
const STRIDE = 0x584;
const RECORD = 20;
const NO_JOYPAD = 3;

interface BindingRecord {
  /** Offset of the key word in the payload. */
  offset: number;
  action: number;
  key: number;
  keyboard: 0 | 1;
}

/**
 * The records of the twelve rebindable actions.  Sets are not stored in a fixed
 * order, so the page a set belongs to is taken from its content: Keyboard 1 is
 * the set with no joypad inputs, and any set that has them goes with Keyboard 0.
 */
function records(payload: Uint8Array): BindingRecord[] {
  const parsed = parseSave(payload);
  const outer = child(parsed.container.root, CONTROLS);
  const node = (outer && child(outer, CONTROLS)) ?? outer;
  const blob = node && rawItems(node).sort((a, b) => b.data.length - a.data.length)[0];
  if (!blob) return [];
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const out: BindingRecord[] = [];
  for (const set of parsed.controls.configs) {
    const rebindable = set.bindings
      .map((b, i) => ({ ...b, offset: blob.offset + set.index * STRIDE + i * RECORD }))
      .filter((b) => actionName(b.action));
    const keyboard = rebindable.some((b) => b.type !== NO_JOYPAD) ? 0 : 1;
    for (const b of rebindable) {
      out.push({ offset: b.offset, action: b.action, key: view.getUint32(b.offset, true), keyboard });
    }
  }
  return out;
}

/** The layout stored in a save, or null if the game has not written bindings to it yet. */
export function readLayout(payload: Uint8Array): Layout | null {
  const all = records(payload);
  if (!all.length) return null;
  const layout: Layout = [{}, {}];
  for (const r of all) layout[r.keyboard][r.action] ??= r.key;
  return layout;
}

/** Keys bound to more than one action, across both keyboards. */
export function duplicateKeys(layout: Layout): number[] {
  const seen = new Map<number, number>();
  for (const map of layout) {
    for (const key of Object.values(map)) if (key) seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return [...seen].filter(([, n]) => n > 1).map(([key]) => key);
}

/** A copy of the payload with the layout written into it. */
export function writeLayout(payload: Uint8Array, layout: Layout): Uint8Array {
  if (duplicateKeys(layout).length) throw new Error('A key can only be bound to one action.');
  const all = records(payload);
  if (!all.length) throw new Error('This save has no bindings yet: open Controls in the game once and back out.');
  const out = payload.slice();
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  for (const r of all) view.setUint32(r.offset, layout[r.keyboard][r.action] ?? r.key, true);
  return out;
}
