# Decoded save fields

The save stores **no type tags and no names**: every member is a 32-bit key
(`crc32(name) ^ 0xFFFFFFFF`) followed by a value whose width has to be inferred.
The field names and types below are no longer guessed from byte patterns: they
were captured from the game's own `Oats::cSerialiseBIN` serialiser at run time
(hooking `cSeasonDirector::SerialiseToSavefile` and its write vtable with
Frida; see `research/frida_save.py` and the save section of the community
server's `docs/game-internals.md`).

- **Confirmed** — the name and type come from the serialiser and the value was
  matched against the written file or a known in-game change.
- **Guess** — the field is decoded correctly, but its unit or meaning is still
  inferred.

Evidence came from five saves (retail 2023/2025, Revised, Reloaded, a completed
profile) plus one save written by the live game while the serialiser was
hooked. See [`save-format.md`](save-format.md) for the container grammar.

## Files

| File | Contents |
|---|---|
| `_<hex(profile)>.sav` | the profile: settings, quick race, progression, season, unlocks, garage, online, track records, decals, controls |
| `config_ss.cfg` | a 65-byte global settings container: `FileVersion`, `ScreenWidth`, `ScreenHeight`, `VSync` |

`config_ss.cfg` uses the same container and is written just before the profile
save. The web converter currently targets the profile save.

## Container

| Field | Type | Status |
|---|---|---|
| `u32 0xCDAB0DF0` / `u32 0xBADCADDE` | section open / close | Confirmed |
| member key | `crc32(name) ^ 0xFFFFFFFF` | Confirmed (one key per name) |
| bool | 1 byte, 0/1 | Confirmed |
| int | 4-byte LE | Confirmed |
| float | 4-byte LE IEEE-754 | Confirmed |
| double | 8-byte LE | supported, not seen in these samples |
| string | `u16 len` + ASCII | Confirmed |

`Root` (profile) is `FileVersion` (float), then `Settings`, `QuickRace`,
`GameProgression`, `SeasonMode`, `Unlockables`, `Garage`, `Online`,
`TrackRecords`, `Decals`, `Controls`.

## Settings

| Field | Meaning | Status |
|---|---|---|
| `FileVersion` | profile file version (`1.0`) | Confirmed |
| `Version` | settings block version (`1.0`) | Confirmed |
| `AudioVolume`, `MusicVolume`, `Brightness` | floats 0–1 | Confirmed |
| `Control Variation` | active controller preset name | Confirmed |
| `VibrationEnabled`, `SplitScreenVertically` | bools | Confirmed |
| `OptionVersionNumber` | int, `1` | Confirmed |
| `Difficulty`, `GfxQuality` | menu settings | Confirmed |

The global `config_ss.cfg` root instead holds `FileVersion` and `Settings` with
`Version`, `ScreenWidth`, `ScreenHeight`, `VSync`.

## QuickRace

`Version` float, then `reminder0`..`reminder14` (int). The values include `-1`,
small negatives and `10000000`; their meaning is not known yet (Guess), but the
names and types are Confirmed and the whole 128-byte section now decodes.

## GameProgression (career stats)

`Total` and `Best` hold the same 25 stat names (`PowerplaysTriggered`,
`Crashes`, `TotalDrift`, `AirTime`, `PlayTime*`, …). Values are stored as
`value + 1,000,000,000`; `999999999` means "not set". This is Confirmed by the
runtime log and by the "Best" sentinel.

After the stats come `ShownSeasonModeTutorialVideo`,
`ShownHelicopterRevengeTutorialVideo`, `ShownHelicopterSurvivalTutorialVideo`,
`ShownDemolitionTutorialVideo`, `ShownEliminationTutorialVideo`,
`ShownNemesisTutorialVide`, `ShownTimeTrialTutorialVideo`, `HasPlayedTutorial`
(bools), `NumTakedownsTrigged` (int, same +1e9 encoding) and `HudSlowMoFlags`
(int bitfield). All Confirmed.

Two readings remain Guess:

- `DistanceDriven` keeps bit 31 set in the file (`0x80000000 | value`); mask
  with `0x7FFFFFFF`. The mask is Confirmed against the runtime log.
- `PlayTime*` is treated as seconds when shown as a duration.

## SeasonMode (progress)

| Field | Meaning | Status |
|---|---|---|
| `Version` | `1.04` in the samples | Confirmed |
| `CurrentEpisode` | 0-based episode the profile is on | Confirmed |
| `RaceDCB`, `ChopperDCB`, `NemesisDCB`, `TimeTrialDCB` | per-mode difficulty modifiers | Guess |
| `mLastEventsFinishingPositions[0..4]` | finishing positions of recent events | Guess |
| `progFlags` → `ESPF_UNLOCKED_QUICK_PLAY_TRACK`, `…_GAME_MODE` | quick-play unlock flags | names Confirmed, meaning Guess |
| `newQuickPlayTracks` | one bool per track (19 named tracks) | names Confirmed, flag meaning Guess |
| `newQuickPlayGameModes` | one bool per mode (25 named modes) | names Confirmed, flag meaning Guess |
| `playedGameModesStr` | `0PLAYER`, `1PLAYER`, … each with 25 lowercase mode bools | names Confirmed; "played" Confirmed by `quickrace=1` |
| `Episode0..Episode11` | one node per episode | Confirmed |
| `Event0..Event5` | one node per event | Confirmed |
| `Position`, `Score` | event result; `-1` when not played | values Confirmed, meaning Guess |
| `Time` | finishing time; `-1` means "not played", any positive value counts as played (`0.1` is what unlockers write as a 1st-place time) | Confirmed |
| `ShownUnlockedAnim` | unlock animation already played | Confirmed |
| `Episode` (child of an episode) | that episode's counters | Confirmed |
| `PlayOrder` | order the episode was played in; `-1` when unplayed | Confirmed |
| `PlayedComingUpMovie` | "coming up" movie already played | Confirmed |
| `championship` → `leaderboard`, `oldLeaderboard` | eight rows of `playerIndex` + `championshipPoints` | keys Confirmed |
| `championshipTable` | eight `player0`..`player7` nodes, contents not decoded | shape Confirmed |

Episode stats (`PowerplaysTriggered`, `Crashes`, `RouteChangersTriggered`,
`DistanceDriven`, `NearMisses`, `AirTime`, `RivalsWrecked`) are plain ints.
`RivalsWrecked` has been seen as `0x00010031` while the profile total was 49,
so the low 16 bits look like the count (Guess).

Track names: `airport_test_03A`, `docksA`..`docksD`, `DowntownA`..`DowntownC`,
`end_sequenceA`, `GraveyardA`, `GraveyardB`, `nem_downtownA`,
`nem_graveyardA`, `nem_graveyardB`, `nem_stormA`, `nem_trainingA`,
`nem_warehouseA`, `PowerplantA`, `PowerplantB`.

Mode names: `AISkillTests`, `CarCapture1`..`CarCapture4`, `ChampRace`,
`Demolition`, `Development`, `Elimination`, `EndSequence`, `FinalChampRace`,
`HelicopterRevenge`, `HelicopterSurvival`, `LearningAll`, `LearningDrift`,
`LearningHazzards`, `LearningJustRecord`, `Nemesis`, `NemesisMulti`,
`NemesisSplitScreen`, `QuickRace`, `TimeTrial`, `TimeTrialNoPowerplays`,
`Tutorial`, `UnlockVid`.

## Garage

| Field | Meaning | Status |
|---|---|---|
| `Version` | `1.2` | Confirmed |
| one child node per car | key is the car-name hash | Confirmed |
| `PaletteIndex` | chosen paint/livery index, `0` = default | Confirmed |
| `FavouriteVehicle0..2` | car-name hashes of the last used vehicles | Confirmed |

All 84 car nodes now resolve to names: `Musclecar_01`..`Musclecar_16`,
`Musclecar_Drone`, `Musclecar_Ghost`, `Supercar_01`..`Supercar_16`,
`Truck_01`..`Truck_08`, `Truck_Demolition`, `Unique_01`..`Unique_20`,
`Placeholder_01`..`Placeholder_20`, `NemesisTruck01`.

## Unlockables

| Field | Meaning | Status |
|---|---|---|
| `Version` | `1.01` | Confirmed |
| `DLC` → `Unlock00..Unlock15` | bool per DLC unlock | shape Confirmed, individual meanings Guess |

## Online

| Field | Meaning | Status |
|---|---|---|
| `Version`, `RaceForm`, `RaceFormGuide` | online profile block | Confirmed |
| `RaceStartedMarker` | a race was in progress | Confirmed |
| `NumDisconnects` | disconnect counter | Confirmed |
| `RVData` → `RVLogin`, `RVPassword` | account credentials | Confirmed; **always hidden by the page** |

Every sample so far stores `RaceForm = 99` and `RaceFormGuide = 1`; the game's
own race-form updates are not decoded enough to know the valid range, so the
editor leaves existing values alone (a fresh save starts at 99/1). The
`@splitsecpclive/save-format` library exposes `setOnlineRaceForm` for when the
leaderboard starts assigning values. It can also set `RVLogin`/`RVPassword`
(each at most 16 characters, the game's field limit and the server password
length) or copy them from one save to another without returning them to the
caller.

## TrackRecords, Decals

`TrackRecords` has `Version` (float) and `LH0` (int, a hash-like value); the
rest is an opaque block the serialiser does not name. `Decals` has
`HasPureSave` (bool) and an opaque bitmap.

## Controls

| Field | Meaning | Status |
|---|---|---|
| `Version` | `1.01` | Confirmed |
| `ControlsVersionNumber` | `1.0` | Confirmed |
| `MaxElements`, `Elements` | 32 slots | Confirmed |
| `Size` | byte size of the map (`0xB080` = 32 × `0x584`) | Confirmed |
| `ControllersMap` | map id (`3` on PC) | Confirmed name, meaning Guess |
| map body | 32 blocks of `0x584` bytes | Confirmed |

A written block holds up to 69 records of five `u32`s: `input`, `device`,
`type`, `value`, `action`. Two maps are written (57 records each); the remaining
blocks are untouched memory and are ignored when their records stop looking
plausible. `input` is a Windows virtual-key code for keyboard bindings
(`38` = Up, `87` = W). `action` is the game's internal action id; **its name is
not stored anywhere in the save**, so only the id and raw record are shown.

## Sections kept verbatim

`championshipTable`, the `TrackRecords` body, the decal bitmap, the controller
map body and any block the parser cannot place are kept as raw bytes and
counted in the Advanced panel. The page never fails on an unknown save: it
shows what it could decode and how much it kept verbatim.

## Editing progress

The page can write a new copy of the save with "Unlock everything" selected
(`patch.ts` in `@splitsecpclive/save-format`). Because every decoded value carries its offset, the
edit overwrites those values in place: the payload keeps its length, and every
other byte — settings, controls, stats, garage paints and the account
credentials — is copied through unchanged. A test asserts exactly that.

| Option | Writes | Confidence |
|---|---|---|
| Complete the story | every `Event` `Time` to a positive time with `Position`/`Score` `0`; every episode's `PlayOrder` and `PlayedComingUpMovie`; every episode's `RivalsWrecked` to `30`; the player's `championshipPoints` to `96` | layout Confirmed, values verified in game |
| Unlock extra cars | every `DLC` → `Unlock00..15` bool and every `Shown*TutorialVideo` bool to true, `HasPlayedTutorial` to true | layout Confirmed, verified in game |

Verified in the retail game: after this edit the Season screen shows **Total
credits 3600**, every event at **1ST** (including the bonus and championship
events) and the banner **“ALL VEHICLES UNLOCKED!”**.

Stats, `CurrentEpisode`, `mLastEventsFinishingPositions` and
`ShownUnlockedAnim` are deliberately left untouched: they are not needed for
the unlock and the game rewrites them itself. The quick-play flag block is also
not written — setting `progFlags`/`newQuickPlayTracks`/`newQuickPlayGameModes`/
`playedGameModesStr` in one go made the retail game crash while reading the
profile at boot, so it is left for a later investigation. It is not needed for
the cars.

## Cars, credits and unlocks

The career rules live in the game data (`resident.ark`, the file whose XML
defines the episodes). The parts that matter here:

- **Initial cars:** `Musclecar_01`, `Supercar_04`, `Truck_03`.
- **Basic cars:** unlocked by career credits — 100, 200, 300, 400, 500, 650,
  800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600, 2800, 3000, 3300,
  3600 (`Musclecar_09` last).
- **Elite cars:** `Unique_02`, `Unique_01`, `Unique_03`, `Unique_04`, unlocked
  by championship points 36, 64, 80 and 96 (the first also needs six finished
  episodes).
- **DLC cars:** the 16 cars in the config's DLC list correspond to the 16
  `Unlock00..15` booleans.
- **Credits per event:** 50 for 1st, then 40, 30, 25, 20, 15, 10, 5 for 2nd–8th.
- **Episodes:** each of the 12 has four Qualifier events, one Extra event
  (unlocked by that episode's `RivalsWrecked`: 20, 25 or 30) and one
  Championship event (awarding championship points 8..1 instead of credits).

A completed career therefore has 72 winning events × 50 = **3600 credits**,
which is exactly the last basic-car threshold. That is why the story option also
writes `PlayOrder`, `RivalsWrecked` and the player's championship points: without
them the bonus/championship events stay locked and their credits and points do
not count. The garage itself stores no per-car unlock flag — all 84 car nodes
exist even on a fresh profile — so availability really is derived from these
values.

Two things are deliberately not written:

- **Cars have no per-car unlock flag in the save.** Every sample, fresh or
  complete, contains the same 84 car nodes with only `PaletteIndex` varying, so
  car availability has to come from season progress and the DLC flags. That is
  why "unlock everything" is the way to unlock them, and why it is the setting
  to verify in game.
- **Stats are left alone.** `Total`/`Best`, episode counters and
  `NumTakedownsTrigged` are display values with packing we have not fully
  proven (`RivalsWrecked`, `DistanceDriven`); writing them would change nothing
  about availability and only risk a bad-looking profile.

`Position`/`Score` are written as `0` because the one genuinely played event in
the samples stores `0`/`0`; `Time` only has to be positive (`-1` means not
played, while unlockers write `0.1` for a 1st-place time). A career that the
game has written itself will
overwrite all of these the next time it saves, so the result of the edit is
best checked by loading it and looking at the season and garage screens.
