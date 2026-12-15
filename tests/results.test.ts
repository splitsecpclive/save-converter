import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { decodeSave, hashKey, parseSave } from '@splitsecpclive/save-format';
import { bestResults, hasPlace, place, raceTime, unlockedDecals } from '../src/results';
import { DECALS } from '../src/decalnames';

describe('places and times', () => {
  it('counts places from 0 and names them', () => {
    expect([0, 1, 2, 3, 7, 10, 11, 12].map(place)).toEqual(['1st', '2nd', '3rd', '4th', '8th', '11th', '12th', '13th']);
    expect(hasPlace(0)).toBe(true);
    expect(hasPlace(0xffffffff)).toBe(false);
  });

  it('formats a time in hundredths as the game does', () => {
    expect(raceTime(25082)).toBe('4:10.82');
    expect(raceTime(10700)).toBe('1:47.00');
    expect(raceTime(900)).toBe('0:09.00');
  });
});

describe('best results', () => {
  const rec = (n: number, rs: number, lh: number) => [
    { key: hashKey(`RS${n}`), value: rs },
    { key: hashKey(`LH${n}`), value: lh },
  ];
  it('reads times as 100000000 minus the hundredths and scores as they are', () => {
    const out = bestResults([...rec(0, 99974918, 2019949761), ...rec(1, 29100, 7), ...rec(2, 0, 0)]);
    expect(out).toEqual([
      { slot: 0, id: 2019949761, kind: 'time', text: '4:10.82' },
      { slot: 1, id: 7, kind: 'score', text: '29,100' },
    ]);
  });
});

describe('decals', () => {
  it('has all 48 with their conditions', () => {
    expect(DECALS).toHaveLength(48);
    expect(DECALS[19].name).toBe('Cheapskate');
    expect(DECALS[46].condition).toContain('Pure');
  });
});

const story = resolve(__dirname, '..', 'research/samples/story_pc.sav');
const load = () => {
  const decoded = decodeSave(new Uint8Array(readFileSync(story)));
  return { payload: decoded.payload, parsed: parseSave(decoded.payload) };
};

describe.skipIf(!existsSync(story))('a played story save', () => {
  it('lists the decals earned in play', () => {
    const { payload, parsed } = load();
    expect(unlockedDecals(payload, parsed)).toEqual([1, 2, 7, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 32, 35, 40]);
  });
  it('has championship standings and best results', () => {
    const { parsed } = load();
    const top = [...parsed.season.championship.leaderboard].sort((a, b) => b.points - a.points)[0];
    expect(top.points).toBe(29);
    expect(bestResults(parsed.trackRecords.records).length).toBeGreaterThan(5);
  });
});
