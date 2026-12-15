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
| `RaceDCB`, `ChopperDCB`, `NemesisDCB`, `TimeTrialDCB` | per-mode difficulty modifiers | floats, `0` on a fresh profile (verified). In play `RaceDCB` rose with each win (0.03 after the first, 0.30 after eight results) and `TimeTrialDCB` went to 0.06 on the first Detonator win; restarting a won race and quitting took `RaceDCB` back down, and a 7th place in Survival took `NemesisDCB` to -0.12. "Difficulty modifier" is still a Guess |
| `mLastEventsFinishingPositions[0..4]` | finishing places of recent events, counted from 0 | five slots; `-1` (`0xFFFFFFFF`) = none, as on a fresh profile (verified). Newest first: a new result goes into slot 0, the others shift down and the oldest is dropped (verified in play: `[1,0,0,0,0]` became `[0,1,0,0,0]` after a win). Survival and Air Strike results did not enter the list; whether Detonator results do is not known |
| `progFlags` → `ESPF_UNLOCKED_QUICK_PLAY_TRACK`, `…_GAME_MODE` | a quick-play track / mode has been unlocked | Confirmed: set the first time the season unlocked one (Detonator, then the Airplane Graveyard track) |
| `newQuickPlayTracks` | one bool per track (19 named tracks); set when the season unlocks it for quick play | Confirmed for setting (`GraveyardB`); when the game clears it is not seen |
| `newQuickPlayGameModes` | one bool per mode (25 named modes); set when the season unlocks it for quick play | Confirmed for setting (`TimeTrial`); when the game clears it is not seen |
| `playedGameModesStr` | `0PLAYER`, `1PLAYER`, … each with 25 lowercase mode bools | names Confirmed; "played" Confirmed: season events set `quickrace` (race), `elimination`, `champrace` (Elite Race) and `timetrial` (Detonator), `nemesis` (Survival) and `helicoptersurvival` (Air Strike) and `helicopterrevenge` (Air Revenge) |
| `Episode0..Episode11` | one node per episode | Confirmed |
| `Event0..Event5` | one node per event | Confirmed |
| `Position`, `Score` | event result; `-1` (`0xFFFFFFFF`) when not played, as on every event of a fresh profile (verified). `Position` is the place counted from 0 (a 7th place stored `6`); `Score` is the points in a Survival or Air Strike event (`16805`, `29100`) and `0` in races | Confirmed |
| `Time` | a float; `-1` means "not played", any positive value counts as played (`0.1` is what unlockers write) | Confirmed for "played". What the number holds is **unknown**: it is not the race time (a 4:06.75 race stored `130.32`), and it changes for finished events that were not played again |
| `ShownUnlockedAnim` | unlock animation already played | Confirmed; fresh profile: `true` for events 0-3 (the four Qualifiers) and `false` for 4-5 (Extra, Championship) in **every** episode, including locked ones (verified) |
| `Episode` (child of an episode) | that episode's counters | Confirmed |
| `PlayOrder` | order the episode was played in; `-1` when unplayed | Confirmed; fresh profile: `0` for Episode0, `-1` for the other eleven (verified) |
| `PlayedComingUpMovie` | "coming up" movie already played | Confirmed; fresh profile: true for Episode0 only (verified) |
| `championship` → `leaderboard`, `oldLeaderboard` | eight rows (nodes `index0`..`index7`) of `playerIndex` + `championshipPoints`; a fresh profile has `playerIndex` 0..7 and 0 points in both boards (verified). `leaderboard` is in standings order with points added up over rounds; `oldLeaderboard` holds the standings from before the latest scored round (verified over two rounds: the player had 8, then 15 after a 2nd place) | keys Confirmed |
| `championshipTable` | eight `player0`..`player7` nodes, each one 72-byte block (decoded below) | layout verified on a fresh profile |

**`championshipTable` block (new, verified layout).** Each `playerN` node holds 12 records of
6 bytes: the key of `episode0`..`episode11` (`crc32` rule as everywhere; `episode0`..`episode9`
are not in the executable's strings, so the table cannot name them, but the hash matches
all twelve) and a **16-bit** value, `0xFFFF` while unset. All 96 values of a fresh profile
are unset and the eight blocks are byte-identical. That is a value kind the member grammar
does not list (a `u16`), found only here. A set value is the finishing place counted from 0, and the leaderboard
adds `8 - value` points for it: matched for all eight players of one save with three events
entered, and again in live play: after the first championship round all eight table values were the
places 0..7 and every leaderboard row held `8 - value` points. The library exposes the table as
`season.championship.table` and reads unset as `null`.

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

Menu names, where known. Tracks: `airport_test_03A` Airport Terminal, `docksA` Dry Docks, `docksB`
Ferry Wharf, `docksC` Port Bridge, `DowntownA` Downtown Central, `DowntownB` Expressway,
`DowntownC` Construction Site, `PowerplantA` Power Plant, `PowerplantB` Storm Drain, `GraveyardA`
Canyon, `GraveyardB` Airplane Graveyard (the community server's lobby table). Modes: `TimeTrial` is
Detonator, `Nemesis` Survival, `HelicopterSurvival` Air Strike, `HelicopterRevenge` Air Revenge and `ChampRace` the Elite Race. The `EpisodeN` nodes are not numbered in the order played:
after episode 0 the game offers a choice, and "Big Rig Boom" is `Episode2`.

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
records**, each a key and one 32-bit word, followed in most cases by a zero word. The
records alternate between an `LH` kind (even positions) and an `RS` kind (odd). `RS` records
always have the zero word, so they take 12 bytes. `LH` records have it only while their
value is zero: once set they take 8 bytes, so the block shrinks by 4 for each and cannot be
read at a fixed stride. The keys are 200 distinct hashes, the same in every save, of which
only five resolve to names in the executable (`LH0`, `RS0`, `LH2`, `LH4`, `RS8`, at
positions 0, 1, 4, 8 and 17). A set `RS` value is **`100000000 - best time`, with the time
in hundredths of a second** (so a faster time gives a bigger number), and it is the whole
event's time: Confirmed against the game's 4:10.76, then 4:06.75 after an improvement, on a
two-lap race, and 1:20.11 in Detonator. For a points event (Survival, Air Strike) the `RS` value is the best score itself; Air Revenge is
scored on time, so its `RS` value follows the time rule (a 1:47.00 run stored 99989300, verified in
Quick Play). Records come in pairs, `RS<n>` (the best result) and `LH<n>` (`n` from 0), and a pair is
filled in the order results are first set, so the slot does not name a track. The `LH` value is
the same for the same track and mode in different profiles (two profiles held the same two values
in swapped slots), so it is most likely an id of the track and mode; it is not a hash of the track
or mode names we tried, so the ids stay unnamed. The library exposes them
as `trackRecords.records`.

**`Decals`** has only `HasPureSave` (bool). The earned decals are not stored here: see below.

## Decals

The unlocked decals are in **`Controls` → `DecalAnchoviesPC` → `Unlocked`**, a 100-byte array with
one byte per decal. Byte `N` is decal `N` of the in-game viewer (1-based, 1..48), `1` once earned;
byte 0 is unused. Confirmed: after the first race exactly the five bytes of the five decals shown
as unlocked were set, and setting bytes 1..48 by hand unlocked 46 of them in game. The other two
are not driven by the array: 47 ("Have We Met Before?") says it is awarded to players who have played
*Pure*, the earlier game by the same studio, so `Decals` → `HasPureSave` most likely records that the
game found a Pure save on the machine, not anything earned in this one (untested), and 48 needs every
decal.

A decal is stored when earned, not recomputed from stats on load.

| # | Name | Condition as shown in game |
|---|---|---|
| 1 | Winner | Win a round of the season championship |
| 2 | Qualifier | Qualify for the first round of the season championship |
| 3 | Survivor | Complete round six of the season championship |
| 4 | Made The Podium | Complete the season championship |
| 5 | Season Champion | Complete the season championship in first place |
| 6 | Perfection | Complete every event and season championship race in first place |
| 7 | Right On Track | Win your first bonus round |
| 8 | Moving Ahead | Win 6 bonus rounds |
| 9 | Leading The Way | Win every bonus round |
| 10 | Race Winner | Win your first race event |
| 11 | Untouchable | Win a race event without crashing |
| 12 | Split/Second | Win a race event by less than a second |
| 13 | Eliminator | Win your first elimination event |
| 14 | Eliminator Efficiency | Win an elimination event by being in 1st place at each elimination |
| 15 | Rope A Dope | With 5 seconds or less on the clock, escape from last place and certain elimination (text cut off in game) |
| 16 | Power Up | Trigger your first level 1 power play |
| 17 | I Have The Power | Trigger your first level 2 power play |
| 18 | Follow Me | In an event, change the track twice with a route changer power play |
| 19 | Bully | In an event, wreck every rival with a power play |
| 20 | Cheapskate | Use a shortcut that a rival has triggered |
| 21 | Better Luck Next Time | Get wrecked by a shortcut that a rival has triggered |
| 22 | Zero To Hero | Use a route changer to go from 8th to 1st place |
| 23 | Frequent Flyer | In an event, wreck 3 rivals by crash landing a plane |
| 24 | Swept Away | In an event, wreck 3 rivals by destroying a dam |
| 25 | The Pain Train | In an event, wreck 3 rivals by derailing a train |
| 26 | Shipwrecked | In an event, wreck 3 rivals by launching a ship sideways across the track |
| 27 | High Pipe | In an event, wreck 3 rivals by demolishing a cooling tower |
| 28 | Heavyweight | Wreck 1000 rivals with power plays |
| 29 | High Five | Spend a total of five minutes airborne |
| 30 | Great Explorer | Trigger a total of 50 route changer power plays |
| 31 | Going The Distance | Drive a total of 1,081 miles |
| 32 | The Time Is Right | Win your first season detonator event |
| 33 | Beat The Team | Beat 1 minute 7 seconds on Construction Site in detonator |
| 34 | Beat The Team II: The Revenge | Beat 1 minute 18 seconds on Power Plant in detonator |
| 35 | Keep On Truckin' | Win your first season survival event |
| 36 | Convoy | Overtake 12 trucks in a row without crashing in a survival event |
| 37 | Fearless | Overtake 5 trucks in a row during sudden death in a survival event |
| 38 | On The Run | Win your first season air strike event |
| 39 | Clear Skies | Win your first season air revenge event |
| 40 | Once, Twice, Three Times Evasive | Get three perfect waves in a row in either an air strike or air revenge event |
| 41 | Start Me Up | Win an online event |
| 42 | In Good Form | Get an online form of 75 or better |
| 43 | Out Of Reach | Get an online form of 25 or better |
| 44 | World Beater | Get an online form of 1 |
| 45 | Giant Killer | Beat an opponent with an online form of 10 or better |
| 46 | Team Blackrock | Beat a member of the development team or someone who has beaten them |
| 47 | Have We Met Before? | Awarded to players who have played Pure |
| 48 | Completionist | Awarded to players who have unlocked every decal |

## Controls

| Field | Meaning | Status |
|---|---|---|
| `Version` | `1.01` | Confirmed |
| `ControlsVersionNumber` | `1.0` | Confirmed |
| `MaxElements`, `Elements` | 32 slots | Confirmed |
| `Size` | byte size of the map (`0xB080` = 32 × `0x584`) | Confirmed |
| `ControllersMap` | map id (`3` on PC, also on a fresh profile) | Confirmed name, meaning Guess |
| map body | 32 blocks of `0x584` bytes; stored as 45 180 raw bytes, `Size` says 45 184 | Confirmed |

A written block holds up to 69 records of five `u32`s. Each record carries **both** a keyboard key
and a joypad input for one action:

| Word | Library name | Meaning |
|---|---|---|
| 0 | `input` | keyboard key as a Windows virtual-key code, `0` = unbound |
| 1 | `device` | joypad button or axis number |
| 2 | `type` | joypad input kind: `0` button, `1` axis, `2` D-pad (hat), `3` none |
| 3 | `value` | hat angle in degrees (Up `360`, Down `180`, Left `270`, Right `90`) |
| 4 | `action` | action id; **its name is not stored in the save** |

(The library's names for words 1-3 predate this and are kept for compatibility.)

### Actions

Matched against the in-game Controls screen, in its order: `42` Vehicle throttle, `43` Footbrake,
`44` Turn left, `45` Turn right, `65` Powerplay level 1, `66` Powerplay level 2, `56` Look forward,
`57` Look backward, `58` Look left, `59` Look right, `50` Switch camera, `52` Instant replay. The
other ids are menu actions.

### Keys

A key is stored by its **physical position**, as the virtual-key code a US layout gives it (on a
Hungarian keyboard the Y key stores `90`, `Z`, and `ű` stores `220`, `\`). Left and right Shift
(`160`/`161`), Ctrl (`162`/`163`) and Alt (`164`/`165`) are distinct. Revised accepted letters,
punctuation, Tab, Caps Lock, Space, Backspace, Insert, Delete, Home, End, Page Up/Down, arrows,
F1-F12 and numpad 0-8. It rejected Enter, the extra ISO key, Scroll Lock, Pause, Num Lock and Menu;
`` ` `` opens its console and Esc leaves the screen. Numpad 9, the numpad operators and most of the
digit row were not tested. A key can only be bound once across all pages.

### Joypad axes and buttons

| Axis | Positive | Negative |
|---|---|---|
| Left stick X | 0 | 1 |
| Left stick Y | 2 | 3 |
| Z (triggers) | 4 | 5 |
| Right stick X | 6 | 7 |
| Right stick Y | 8 | 9 |

Buttons count from 0 (the game's "Button 1" is `0`).

### Which block is which

**The blocks are not in a fixed order.** In Revised a block with keys for Keyboard 1 has `type` `3`
throughout; blocks with joypad inputs hold the Keyboard 0 keys together with Joypad 0. Editing
Joypad 0 changed the joypad words of the block holding Keyboard 0's keys. Revised wrote a third
block identical to the first, whose purpose is not known.

### Defaults

A new **Revised** profile has no bindings in the file at all (`ControllersMap` is junk) until the
Controls screen has been opened and left. It then writes these defaults:

| Action | Keyboard 0 | Keyboard 1 | Joypad 0 |
|---|---|---|---|
| Throttle / brake | Up / Down | W / S | Z negative / positive |
| Turn left / right | Left / Right | A / D | X negative / positive |
| Powerplay 1 / 2 | Right Ctrl / Right Shift | 1 / 2 | Button 1 / 2 |
| Look forward / back | Numpad 8 / 2 | T / G | Right Y negative / positive |
| Look left / right | Numpad 4 / 6 | F / H | Right X negative / positive |
| Camera / replay | C / P | Q / R | Button 4 / 5 |

The fresh **retail** profile (`fresh.sav`) has two blocks, with W/S/A/D, Right Shift / Right Ctrl,
arrows to look (look forward unbound, look back Down), C and Tab on the first. Whether that is
retail's own default or depends on how the profile was captured is not checked.

## Sections kept verbatim

the controller map body (45 180 bytes, the only region a fresh profile leaves raw besides
the eight championship blocks), the decal array and any block the parser cannot place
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

## What playing writes (Revised, new profile)

| Step | Changes |
|---|---|
| Entering a name | the file is created, `_<hex(name)>.sav` |
| Pressing Start on an existing profile | the file is only read, although a save icon shows |
| Finishing the tutorial | `HasPlayedTutorial`, `HudSlowMoFlags` |
| Watching an episode's intro video | nothing until the next write (`PlayedComingUpMovie`) |
| Picking a car for an event | `FavouriteVehicle0` |
| Finishing a season race | that event's `Position` (place from 0), `Score` and `Time`; `mLastEventsFinishingPositions`; episode and total stats; `RaceDCB`; quick-race reminders; `playedGameModesStr` `quickrace`; track records; earned decals |

No credits value and no car unlock flag changed in two won races, although the game awarded 50
credits and later announced a new car. Both are derived from the results.

Replaying a finished event keeps the best result: a worse one left `Position` alone, while a
better one replaced `Position`, `Score` and the `RS` record (Survival 7th and `16805` became 1st
and `108725`) and paid only the difference in credits (+40, from 10 to 50). A replayed race went into the recent
finishing positions; neither Survival run did. `Time`
values also change without the event being played: in every such case seen it was the event
finished just before, rewritten in a later write, though not every finished event is rewritten.

Only the top three qualify in an Elite Race (1st and 2nd seen, 3rd qualified and paid 30; 4th to 8th
did not). A finish that does not qualify ("did not qualify") stores the `Position`, `Time` and
recent finishing position, and a better place replaces a worse one (8th, 7th, 5th, 4th), but it pays
no credits and writes nothing to the championship table or leaderboard. A qualifying place adds
`8 - place` points (counted from 0), as 3rd added 6.

The second Elite Race filled column 2 of `championshipTable`, matching its episode node
(`Episode2`) and not the order played.

Career credits at the first five car unlocks seen in play were 100, 200, 300, 400 and 500, as the
thresholds below say.

An episode's Elite Race is unlocked by career credits, and the game counts down to it: the first
opened at 150, and the fourth episode's showed 150 to go at 570 credits, dropped by exactly what was
earned (100, 70, 20) and opened at 750 after a win in another episode, so credits earned anywhere
count.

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
  Championship event ("Elite Race" in game), which pays credits like any other event and also
  awards championship points 8..1 (verified: a first place took the total from 150 to 200 credits).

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
