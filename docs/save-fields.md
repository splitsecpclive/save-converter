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
hooked, and, since 2026-12-15, a **fresh retail profile** (`WentTheFox`, never
played, 57 543 bytes; the library keeps it as `tests/fixtures/fresh.sav` and
`tests/fresh.test.ts` asserts everything marked *fresh profile* below). A fresh
profile shows the game's own defaults, so it settles what "unset" looks like; it
cannot say what a value means once set. See [`save-format.md`](save-format.md) for the container grammar.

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

Defaults of a fresh profile (verified): `AudioVolume` 1.0, `MusicVolume` 0.85,
`Brightness` 0.5, `Control Variation` "Controller Config A", `VibrationEnabled` and
`SplitScreenVertically` true, `OptionVersionNumber` 1, `Difficulty` 1, `GfxQuality` 2.
`FileVersion` and the settings `Version` are `1.0`.

The global `config_ss.cfg` root instead holds `FileVersion` and `Settings` with
`Version`, `ScreenWidth`, `ScreenHeight`, `VSync`.

## QuickRace

`Version` float (`1.7`), then `reminder0`..`reminder14` (int). A fresh profile stores
`3, 3, 3, 3, 2, 2, 1, 10000000, 10000000, 1, 1, 1, 1, 10000000, 3` (verified). Played saves
show negative values in `reminder0`..`reminder3` (e.g. `-21, -1, -22, -38`), so the first four
look like the last-chosen option indexes of the quick-race menu, starting at `3`, and
`10000000` looks like an unset sentinel for `reminder7`, `reminder8` and `reminder13` (Guess;
only the defaults are verified). The names and types are Confirmed and the whole 128-byte
section decodes.

## GameProgression (career stats)

`Total` and `Best` hold the same 25 stat names (`PowerplaysTriggered`,
`Crashes`, `TotalDrift`, `AirTime`, `PlayTime*`, …). Values are stored as
`value + 1,000,000,000`; `999999999` means "not set". This is Confirmed by the
runtime log and by the "Best" sentinel.

On a fresh profile every counter in `Total` and `Best` is `0` (the raw value, not
`1,000,000,000`; the `value + 1e9` rule applies to played stats and `999999999` stays the
"not set" sentinel for `Best`; verified only as far as the zeros).

After the stats come `ShownSeasonModeTutorialVideo`,
`ShownHelicopterRevengeTutorialVideo`, `ShownHelicopterSurvivalTutorialVideo`,
`ShownDemolitionTutorialVideo`, `ShownEliminationTutorialVideo`,
`ShownNemesisTutorialVide`, `ShownTimeTrialTutorialVideo`, `HasPlayedTutorial`
(bools), `NumTakedownsTrigged` (int, same +1e9 encoding), the takedown table and
`HudSlowMoFlags` (int bitfield). All Confirmed.

A fresh profile has `ShownSeasonModeTutorialVideo` false, the other six `Shown*` videos
true and `HasPlayedTutorial` **true** (verified; so the tutorial flag is not what separates
a new profile from a played one). `HudSlowMoFlags` is `0` on a fresh profile; a played
capture shows `65533` (`0xFFFD`), consistent with a "hint already shown" bit per HUD
message, set as each is seen (Guess: the default is verified, the meaning is not).

**Takedown table (new, layout verified on a fresh profile).** Between `NumTakedownsTrigged`
and `HudSlowMoFlags` the file holds 32 units of 36 bytes: a `TakedownsTriggered` key
(`0xfa2074e6`) followed by eight 32-bit counters, 1152 bytes in all. The old decoder read
these as a run of zero-keyed ints. What the eight counters count (per vehicle class, per
powerplay, ...) is not known; a fresh profile holds only zeros. The library exposes them as
`stats.takedownTable`.

Two readings remain Guess:

- `DistanceDriven` keeps bit 31 set in the file (`0x80000000 | value`); mask
  with `0x7FFFFFFF`. The mask is Confirmed against the runtime log.
- `PlayTime*` is treated as seconds when shown as a duration.

## SeasonMode (progress)

| Field | Meaning | Status |
|---|---|---|
| `Version` | `1.04` in the samples | Confirmed |
| `CurrentEpisode` | 0-based episode the profile is on | Confirmed |
| `RaceDCB`, `ChopperDCB`, `NemesisDCB`, `TimeTrialDCB` | per-mode difficulty modifiers | floats, `0` on a fresh profile (verified); the "difficulty modifier" reading is a Guess |
| `mLastEventsFinishingPositions[0..4]` | finishing positions of recent events | five slots; `-1` (`0xFFFFFFFF`) = none, as on a fresh profile (verified); slot 0 is the latest finishing place counted from 0 (verified: a second place in a Revised Quick Race was stored as `1`); the order of the older slots is not checked |
| `progFlags` → `ESPF_UNLOCKED_QUICK_PLAY_TRACK`, `…_GAME_MODE` | quick-play unlock flags | names Confirmed, meaning Guess |
| `newQuickPlayTracks` | one bool per track (19 named tracks) | names Confirmed, flag meaning Guess |
| `newQuickPlayGameModes` | one bool per mode (25 named modes) | names Confirmed, flag meaning Guess |
| `playedGameModesStr` | `0PLAYER`, `1PLAYER`, … each with 25 lowercase mode bools | names Confirmed; "played" Confirmed by `quickrace=1` |
| `Episode0..Episode11` | one node per episode | Confirmed |
| `Event0..Event5` | one node per event | Confirmed |
| `Position`, `Score` | event result; `-1` (`0xFFFFFFFF`) when not played, as on every event of a fresh profile (verified) | values Confirmed, meaning Guess |
| `Time` | finishing time; `-1` means "not played", any positive value counts as played (`0.1` is what unlockers write as a 1st-place time) | Confirmed |
| `ShownUnlockedAnim` | unlock animation already played | Confirmed; fresh profile: `true` for events 0-3 (the four Qualifiers) and `false` for 4-5 (Extra, Championship) in **every** episode, including locked ones (verified) |
| `Episode` (child of an episode) | that episode's counters | Confirmed |
| `PlayOrder` | order the episode was played in; `-1` when unplayed | Confirmed; fresh profile: `0` for Episode0, `-1` for the other eleven (verified) |
| `PlayedComingUpMovie` | "coming up" movie already played | Confirmed; fresh profile: true for Episode0 only (verified) |
| `championship` → `leaderboard`, `oldLeaderboard` | eight rows (nodes `index0`..`index7`) of `playerIndex` + `championshipPoints`; a fresh profile has `playerIndex` 0..7 and 0 points in both boards (verified) | keys Confirmed |
| `championshipTable` | eight `player0`..`player7` nodes, each one 72-byte block (decoded below) | layout verified on a fresh profile |

**`championshipTable` block (new, verified layout).** Each `playerN` node holds 12 records of
6 bytes: the key of `episode0`..`episode11` (`crc32` rule as everywhere; `episode0`..`episode9`
are not in the executable's strings, so the table cannot name them, but the hash matches
all twelve) and a **16-bit** value, `0xFFFF` while unset. All 96 values of a fresh profile
are unset and the eight blocks are byte-identical. That is a value kind the member grammar
does not list (a `u16`), found only here. A set value is the finishing place counted from 0, and the leaderboard
adds `8 - value` points for it: matched for all eight players of one save with three events
entered. The library exposes the table as `season.championship.table` and reads unset as `null`.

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
| `FavouriteVehicle0..2` | car-name hashes of the last used vehicles; a fresh profile has `Musclecar_01` (the initial muscle car) in slot 0 and `0` (none) in 1 and 2 (verified) | Confirmed |

All 84 car nodes now resolve to names: `Musclecar_01`..`Musclecar_16`,
`Musclecar_Drone`, `Musclecar_Ghost`, `Supercar_01`..`Supercar_16`,
`Truck_01`..`Truck_08`, `Truck_Demolition`, `Unique_01`..`Unique_20`,
`Placeholder_01`..`Placeholder_20`, `NemesisTruck01`.

## Unlockables

| Field | Meaning | Status |
|---|---|---|
| `Version` | `1.01` | Confirmed |
| `DLC` → `Unlock00..Unlock15` | bool per DLC unlock, all `false` on a fresh profile (verified) | shape Confirmed, individual meanings Guess |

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

**`TrackRecords` (layout verified on ten saves).** `Version` (float, `1.08`), then **200
records**, each a key and one 32-bit word, followed in most cases by a zero word. The records
alternate between an `LH` kind (even positions) and an `RS` kind (odd). `RS` records always have
the zero word, so they take 12 bytes. `LH` records have it only while their value is zero: once
set they take 8 bytes, so the block shrinks by 4 for each and cannot be read at a fixed stride.
The keys are 200 distinct hashes, the same in every save, of which only five resolve to names in
the executable (`LH0`, `RS0`, `LH2`, `LH4`, `RS8`, at positions 0, 1, 4, 8 and 17). Set `RS`
values are often just below 99999999, which looks like an inverted score (Guess). What an `LH`
value identifies is not known. The library exposes them as `trackRecords.records`.

**`Decals`** has only `HasPureSave` (bool, `false` on a fresh profile) and no bitmap; the bitmap
the earlier saves held appears once decals are made (Assumed). The `DecalAnchoviesPC` node of a
fresh profile is empty and sits inside `Controls`, not `Decals`.

## Controls

| Field | Meaning | Status |
|---|---|---|
| `Version` | `1.01` | Confirmed |
| `ControlsVersionNumber` | `1.0` | Confirmed |
| `MaxElements`, `Elements` | 32 slots | Confirmed |
| `Size` | byte size of the map (`0xB080` = 32 × `0x584`) | Confirmed |
| `ControllersMap` | map id (`3` on PC, also on a fresh profile) | Confirmed name, meaning Guess |
| map body | 32 blocks of `0x584` bytes; stored as 45 180 raw bytes, `Size` says 45 184 | Confirmed |

A written block holds up to 69 records of five `u32`s: `input`, `device`,
`type`, `value`, `action`. Two maps are written (57 records each); the remaining
blocks are untouched memory and are ignored when their records stop looking
plausible. `input` is a Windows virtual-key code for keyboard bindings
(`38` = Up, `87` = W). `action` is the game's internal action id; **its name is
not stored anywhere in the save**, so only the id and raw record are shown.

A fresh profile already carries both maps (57 records each, verified), so they are the game's
defaults. Keyboard records have `device` `0x80` and `type` 2; for the arrow keys the `value` is
a **heading in degrees**: Up `360`, Down `180`, Left `270`, Right `90` (`38`, `40`, `37`, `39`),
with actions 4, 5, 6 and 10 and then a second binding of the same four keys to 26, 27, 28 and 29,
both in the first map (verified; the action numbering is not otherwise understood). Other `device` values seen across the maps are
`0`-`9` (pads and the like, not decoded).

## Sections kept verbatim

the controller map body (45 180 bytes, the only region a fresh profile leaves raw besides
the eight championship blocks), the decal bitmap and any block the parser cannot place
are kept as raw bytes and counted in the Advanced panel. The championship blocks, the
`TrackRecords` records and the takedown table are decoded by position
(they stay in the payload byte for byte). The page never fails on an unknown save: it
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
