# Split/Second Save Converter

A static web page that runs entirely in your browser (nothing is uploaded) and:

- **inspects** a Split/Second save read-only and decodes what is inside: Season progress (episodes, events, results), career stats, garage paint and favourites, unlock flags, settings, controller bindings and the online block. Account credentials are always hidden, and the raw sections, readable strings and hex dump stay available under Advanced;
- **edits progress** in place: an "Unlock everything" panel can complete the season (all 12 episodes, all 72 events, bonus and championship races) and unlock every car (career credits, championship points and the 16 DLC cars), plus the tutorial flags. Only the edited values change; every other byte, including credentials and stats, is copied through. The rule was verified in game: 3600 credits and "ALL VEHICLES UNLOCKED!" on the season screen. The quick-play flag block is not written because setting it crashed the retail game at profile load;
- **rebinds keys**: a "Keyboard controls" panel edits the twelve driving actions for Keyboard 0 and Keyboard 1, and can remember your layout in the browser to apply it to another save. Only the key words change; joypad bindings and everything else are copied through. A save the game has not written bindings to yet (a new profile that never opened Controls) cannot be edited;
- **renames** the profile stored in a save (same format out as in) and downloads it under the matching `_<hex>.sav` filename, so a save from one profile can be loaded as another;
- **converts** saves between the retail (Steam) game and Split/Second: Revised, in both directions, and **repairs** Reloaded saves for retail.

Revised is a full recompilation of the game, so it does not load retail saves and the other way round. The saves hold the same data; the only difference found so far is that retail XORs the file with a fixed key and Revised stores it unencrypted. See [`docs/save-format.md`](docs/save-format.md) for the container and [`docs/save-fields.md`](docs/save-fields.md) for the decoded fields and how sure each meaning is.

This is an unofficial community project, not affiliated with or endorsed by Disney or Black Rock Studio. Field names are derived from the user's own game executable; no game assets or bulk string dumps are included.

## Scope

- Supported: retail ⇄ Revised, and Reloaded → retail.
- Also supported: **unlocking a save** — all 12 episodes, all 72 events (bonus and championship included) and every car, including the 16 DLC cars. The car thresholds, credit rewards and elite-car criteria come from the game's own career config and the result was verified in game ("ALL VEHICLES UNLOCKED!", 3600 credits).
- Also supported: **repairing a "Reloaded" save** so it works with the Steam retail game (and from there Revised): `reloaded → retail`. Reloaded saves use the same container with a different key.
- **Reloaded is never written.** The [`@splitsecpclive/save-format`](https://github.com/splitsecpclive/save-format) library keeps Reloaded decode-only, no conversion targets Reloaded, and a test checks both. (The cipher is a symmetric XOR, so this is a policy enforced by the code and its tests, not a cryptographic barrier.)
- Tested in game: a retail save loaded in Revised 1.0.0 (Linux), a Revised-written save loaded in the Steam retail game (Proton), and a repaired Reloaded save loaded in the Steam retail game. The retail key held for saves from four profile names. The one Reloaded save seen was a fresh profile, so repairs of Reloaded saves with real progress are untested.

- Also shown: what a played profile has done, read from a loaded save: the result of every season event (with Survival and Air points), the championship standings and the places in each Elite Race, the best time or score of each track and mode, and the decals earned (all 48, with how each is earned). What the game stores is written up in [docs/save-fields.md](docs/save-fields.md).

## Where saves live

The file is called `_<hex of the profile name>.sav` (profile `WentTheFox` is `_57656e74546865466f78.sav`). Convert it, then put the result in the other game's folder under the same name.

| Game | Folder |
|---|---|
| Steam retail, Windows | `Documents\Disney Interactive Studios\Split Second\` (Win+R: `shell:Personal\Disney Interactive Studios\Split Second` follows a moved Documents folder) |
| Steam retail, Linux (Proton) | `~/.local/share/Steam/steamapps/compatdata/297860/pfx/drive_c/users/steamuser/Documents/Disney Interactive Studios/Split Second/` |
| Revised, Linux | `~/Documents/Disney Interactive Studios/Split Second/` |

Back up your saves before replacing one.

## Develop

```sh
pnpm install
pnpm test        # vitest; saves are built in code with save-format's SaveBuilder (tests/saves.ts), so nothing needs personal files
pnpm run build   # tsc + vite build; dist/ is relative-path, host it anywhere
pnpm run dev
```

- [`@splitsecpclive/save-format`](https://github.com/splitsecpclive/save-format): the save format, parser, converter and editor library, published to npm from its own repo. It contains the cipher/variant codecs, tolerant container parser, typed model, rename/profile and unlock/online edit helpers, the generated hash name table and the conversion table.
- `src/main.ts` and `src/render.ts`: the browser page around the library (file input, decoded cards, download buttons). `src/controls.ts` reads and writes the keyboard bindings, `src/keybinds.ts` is their editor.
- `scripts/extract_names.py`: regenerates the hash → member name/type table in save-format from your own `SplitSecond.exe` (only names and hashes are written).
- `research/`: scratch scripts used to work the format out. `research/samples/` holds personal saves and is not committed, and raw capture dumps (`save-log.jsonl`, `tree*.txt`) are regenerated rather than stored. `research/frida_save.py` is the Frida hook that logs the game's own serialiser calls while you save, which is how the field names and types in `docs/save-fields.md` were confirmed.
- `tests/page.test.ts` exercises the page with a sample save; it skips when the sample is absent. The library tests live in save-format.

## Licence

MIT, see [`LICENSE`](LICENSE).
