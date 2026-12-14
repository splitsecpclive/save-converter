import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { decodeSave, encodePayload } from '../src/format/payload';
import { parseSave } from '../src/format/model';
import { applyUnlocks, type UnlockPlan } from '../src/format/patch';

const root = resolve(__dirname, '..');
const sample = resolve(root, 'research/samples/retail_WentTheFox.sav');
const ALL: UnlockPlan = { story: true, quickPlay: true, extras: true };

describe.skipIf(!existsSync(sample))('patch', () => {
  const file = new Uint8Array(readFileSync(sample));
  const original = decodeSave(file);
  const result = applyUnlocks(original.payload, ALL);
  const save = parseSave(result.payload);

  it('completes all 72 events', () => {
    const events = save.season.episodes.flatMap((e) => e.events);
    expect(events).toHaveLength(72);
    expect(events.every((e) => e.played)).toBe(true);
    expect(events.every((e) => e.position === 0)).toBe(true);
    expect(events.every((e) => e.shownUnlockedAnim)).toBe(true);
    expect(save.season.completedEvents).toBe(72);
  });

  it('marks every episode reached and leaves the pointer on the last one', () => {
    expect(save.season.episodes.map((e) => e.playOrder)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(save.season.episodes.every((e) => e.playedComingUpMovie)).toBe(true);
    expect(save.season.currentEpisode).toBe(11);
    expect(save.season.lastPositions).toEqual([0, 0, 0, 0, 0]);
  });

  it('unlocks quick play and the extras', () => {
    expect(save.season.progFlags.every((f) => f.value)).toBe(true);
    expect(save.season.quickPlayTracks.every((t) => t.flagged)).toBe(true);
    expect(save.season.quickPlayGameModes.every((m) => m.flagged)).toBe(true);
    expect(save.season.playedGameModes.every((p) => p.modes.every((m) => m.played))).toBe(true);
    expect(save.stats.tutorial.every((t) => t.shown)).toBe(true);
    expect(save.stats.hasPlayedTutorial).toBe(true);
    expect(save.unlockables.unlocked).toBe(save.unlockables.flags.length);
    expect(save.unlockables.unlocked).toBe(16);
  });

  it('changes nothing outside the fields it edits', () => {
    const edited = new Uint8Array(result.payload.length);
    for (const edit of result.edits) edited.fill(1, edit.offset, edit.offset + edit.size);
    for (let i = 0; i < result.payload.length; i++) {
      if (!edited[i]) expect(result.payload[i]).toBe(original.payload[i]);
    }
    expect(result.payload.length).toBe(original.payload.length);
    expect(result.edits.length).toBeGreaterThan(200);
  });

  it('leaves credentials, garage paints and stats untouched', () => {
    const before = parseSave(original.payload);
    const after = save;
    expect(after.online.loginPresent).toBe(before.online.loginPresent);
    expect(after.online.passwordPresent).toBe(before.online.passwordPresent);
    expect(after.garage.cars.map((c) => c.palette)).toEqual(before.garage.cars.map((c) => c.palette));
    expect(after.stats.total).toEqual(before.stats.total);
    expect(after.stats.best).toEqual(before.stats.best);
    // Credentials are redacted inside parseSave, so compare the bytes directly:
    // the edits must never overlap the sensitive ranges.
    for (const s of after.sensitive) {
      for (const edit of result.edits) {
        const overlaps = edit.offset < s.end && s.start < edit.offset + edit.size;
        expect(overlaps).toBe(false);
      }
    }
  });

  it('round-trips through the retail cipher', () => {
    const encoded = encodePayload(original.variant, result.payload);
    expect(encoded.length).toBe(file.length);
    const again = decodeSave(encoded);
    expect(again.variant).toBe('retail');
    expect(again.payload).toEqual(result.payload);
    expect(parseSave(again.payload).season.completedEvents).toBe(72);
  });

  it('only edits what the plan selects', () => {
    const before = parseSave(original.payload);
    const storyOnly = applyUnlocks(original.payload, { story: true, quickPlay: false, extras: false });
    const parsed = parseSave(storyOnly.payload);
    expect(parsed.season.completedEvents).toBe(72);
    expect(parsed.season.quickPlayTracks.some((t) => t.flagged)).toBe(false);
    expect(parsed.unlockables.unlocked).toBe(0);
    expect(parsed.stats.hasPlayedTutorial).toBe(before.stats.hasPlayedTutorial);
    expect(parsed.stats.tutorial).toEqual(before.stats.tutorial);
  });
});
