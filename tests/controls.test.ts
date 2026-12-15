import { describe, expect, it } from 'vitest';
import { decodeSave, encodePayload, parseSave, SaveBuilder, type Variant } from '@splitsecpclive/save-format';
import { duplicateKeys, joypadLabel, keyCodeFor, readLayout, writeLayout } from '../src/controls';

describe('key codes', () => {
  it('matches what the game stores, by physical position', () => {
    const codes = ['KeyW', 'ShiftRight', 'ControlRight', 'ArrowUp', 'Numpad8', 'Backslash', 'Quote', 'F10'];
    expect(codes.map(keyCodeFor)).toEqual([87, 161, 163, 38, 104, 220, 222, 121]);
  });

  it('refuses the keys the game cannot bind', () => {
    for (const code of ['Enter', 'Escape', 'Backquote', 'IntlBackslash', 'ScrollLock', 'Pause', 'NumLock', 'ContextMenu']) {
      expect(keyCodeFor(code)).toBeNull();
    }
  });

  it('finds a key bound twice across the two keyboards', () => {
    expect(duplicateKeys([{ 42: 87, 43: 0 }, { 42: 87, 43: 0 }])).toEqual([87]);
  });
});

/** The first twelve: throttle, brake, left, right, powerplay 1 and 2, look ×4, camera, replay. */
const order = [42, 43, 44, 45, 65, 66, 56, 57, 58, 59, 50, 52];
const list = (map: Record<number, number>) => order.map((id) => map[id]);
/** A new profile after the Controls screen was opened, which is when the game stores its defaults. */
const built = (variant: Variant) => {
  const b = SaveBuilder.fresh(variant).defaultControls();
  return { variant, payload: b.payload() };
};

describe('a new profile with its default controls', () => {
  it('reads the two keyboard pages the game stores by default', () => {
    // The same on a new Steam profile and on a new Revised one.
    const [zero, one] = readLayout(built('revised').payload)!;
    expect(list(zero)).toEqual([38, 40, 37, 39, 163, 161, 104, 98, 100, 102, 67, 80]);
    expect(list(one)).toEqual([87, 83, 65, 68, 49, 50, 84, 71, 70, 72, 81, 82]);
  });

  it('changes only the key words', () => {
    const { variant, payload } = built('revised');
    const layout = readLayout(payload)!;
    layout[0][42] = 73;
    const out = writeLayout(payload, layout);
    const changed = [...out].flatMap((byte, i) => (byte === payload[i] ? [] : [i]));
    // One key word in the one set that carries it (a Revised profile has a third, identical set
    // and changes two bytes).
    expect(changed).toHaveLength(1);
    const reread = decodeSave(encodePayload(variant, out)).payload;
    expect(readLayout(reread)![0][42]).toBe(73);
    const joypad = (p: Uint8Array) => parseSave(p).controls.configs.map((c) => c.bindings.map((b) => [b.device, b.type, b.value, b.action]));
    expect(joypad(reread)).toEqual(joypad(payload));
  });

  it('refuses a key bound twice', () => {
    const { payload } = built('revised');
    const layout = readLayout(payload)!;
    layout[1][42] = layout[0][42];
    expect(() => writeLayout(payload, layout)).toThrow(/only be bound/);
  });
});

describe('a retail save', () => {
  it('writes through the retail encoding', () => {
    const { variant, payload } = built('retail');
    const layout = readLayout(payload)!;
    layout[0][50] = 86;
    const reread = decodeSave(encodePayload(variant, writeLayout(payload, layout)));
    expect(reread.variant).toBe('retail');
    expect(readLayout(reread.payload)).toEqual(layout);
  });
});

describe('a save the game has not written bindings to', () => {
  it('has no layout: a new profile stores none until the Controls screen has been opened', () => {
    expect(readLayout(SaveBuilder.fresh('revised').payload())).toBeNull();
  });
});

describe('joypad names', () => {
  it('names buttons from 1, axes by stick and the D-pad by direction', () => {
    expect(joypadLabel({ device: 0, type: 0, value: 0 })).toBe('Button 1');
    expect(joypadLabel({ device: 5, type: 1, value: 0 })).toBe('Z axis −');
    expect(joypadLabel({ device: 128, type: 2, value: 270 })).toBe('D-pad left');
    expect(joypadLabel({ device: 0, type: 3, value: 0 })).toBeNull();
  });
});
