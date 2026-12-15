/**
 * Plain helpers behind the season, championship, records and decals cards.
 * Everything here is pure so it can be tested without a page.
 */
import { hashKey, SaveBuilder } from '@splitsecpclive/save-format';

/** `0` becomes "1st": the save counts places from 0. */
export function place(position: number): string {
  const n = position + 1;
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

/** A finished event stores its place from 0; an unplayed one stores 0xFFFFFFFF. */
export const hasPlace = (position: number): boolean => position >= 0 && position < 1000;

/** Minutes, seconds and hundredths, as the game shows a race time. */
export function raceTime(hundredths: number): string {
  const total = Math.round(hundredths);
  const cs = total % 100;
  const sec = Math.floor(total / 100) % 60;
  const min = Math.floor(total / 6000);
  return `${min}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export interface BestResult {
  slot: number;
  /** The `LH` value the game files the result under: an id of the track and mode. */
  id: number;
  kind: 'time' | 'score';
  text: string;
}

/**
 * The `RS` records: a time stored as 100000000 minus the hundredths of a second,
 * or, for the points modes, the score itself.  Anything above 50 million is read as a time.
 */
export function bestResults(records: { key: number; value: number }[]): BestResult[] {
  const byKey = new Map(records.map((r) => [r.key, r.value >>> 0]));
  const out: BestResult[] = [];
  for (let slot = 0; slot < 100; slot++) {
    const value = byKey.get(hashKey(`RS${slot}`));
    if (!value) continue;
    const id = byKey.get(hashKey(`LH${slot}`)) ?? 0;
    if (value > 50_000_000) out.push({ slot, id, kind: 'time', text: raceTime(100_000_000 - value) });
    else out.push({ slot, id, kind: 'score', text: value.toLocaleString('en-US') });
  }
  return out;
}

/** Numbers (1..48) of the decals marked as earned in the save. */
export function unlockedDecals(payload: Uint8Array): number[] {
  return SaveBuilder.fromPayload(payload).decals();
}
