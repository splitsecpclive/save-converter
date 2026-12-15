/**
 * Saves built with the save-format library, so the tests need no personal files.
 * Online credentials are placeholders only.
 */
import { SaveBuilder, type Variant } from '@splitsecpclive/save-format';

/** The decals the real story run earned, as the test expectations list them. */
export const STORY_DECALS = [1, 2, 7, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 32, 35, 40];

/** A career in progress: results in a few episodes, a championship, records and decals. */
export function story(variant: Variant = 'retail'): SaveBuilder {
  const b = SaveBuilder.fresh(variant)
    .defaultControls()
    .onlineLogin('Placeholder')
    .favouriteVehicle(0, 'Musclecar_01')
    .set('SeasonMode/CurrentEpisode', 3)
    .lastPositions([2, 0, 1, 0, 0])
    .championship({
      leaderboard: [
        { playerIndex: 0, points: 29 }, { playerIndex: 1, points: 24 }, { playerIndex: 2, points: 22 },
        { playerIndex: 3, points: 19 }, { playerIndex: 4, points: 17 }, { playerIndex: 5, points: 12 },
        { playerIndex: 6, points: 9 }, { playerIndex: 7, points: 4 },
      ],
      oldLeaderboard: [{ playerIndex: 0, points: 24 }, { playerIndex: 7, points: 4 }],
      table: Array.from({ length: 8 }, (_, p) => Array.from({ length: 12 }, (_, e) => (e < 3 ? (p + e) % 8 : null))),
    })
    .setDecals(STORY_DECALS)
    .setRecords([
      { slot: 0, id: 0x5a17c0de, best: 99_974_918 }, // 4:10.82
      { slot: 1, id: 0x0b5e55ed, best: 108_725 },
      { slot: 2, id: 0x3a1e5eed, best: 99_989_300 },
      { slot: 3, id: 0x11111111, best: 99_990_000 },
      { slot: 4, id: 0x22222222, best: 99_991_000 },
      { slot: 5, id: 0x33333333, best: 99_992_000 },
      { slot: 6, id: 0x44444444, best: 99_993_000 },
    ]);
  for (let e = 0; e < 4; e++) {
    b.episode(e, { playOrder: e, playedComingUpMovie: true });
    for (let k = 0; k < 4; k++) b.event(e, k, { position: k === 3 ? 2 : 0, score: 0, time: 90 + k, shownUnlockedAnim: true });
  }
  b.event(3, 1, { position: 0, score: 108_725, time: 60 }); // a Survival win
  b.event(3, 4, { position: 5, score: 0, time: 82.18 }); // a lost Elite Race
  return b;
}

