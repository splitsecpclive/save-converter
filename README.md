# Split/Second save converter

A static web page that runs entirely in your browser (nothing is uploaded) and:

- **inspects** a Split/Second save read-only: variant, profile name, size, header, text strings and a hex dump of the decrypted data. The only edit the page offers is renaming the profile;
- **renames** the profile stored in a save (same format out as in) and downloads it under the matching `_<hex>.sav` filename, so a save from one profile can be loaded as another;
- **converts** saves between the retail (Steam) game and Split/Second: Revised, in both directions.

Revised is a full recompilation of the game, so it does not load retail saves and the other way round. The saves hold the same data; the only difference found so far is that retail XORs the file with a fixed key and Revised stores it unencrypted. See [`docs/save-format.md`](docs/save-format.md).

## Scope

- Supported: retail ⇄ Revised.
- **Not supported yet: saves from the "Reloaded" release.** Repairing one so it works with the Steam version needs a sample, and none has been analysed. The code has no encoder for the Reloaded format, so it can never produce one; Reloaded is only ever a possible *source*.
- Tested in game: a retail save loaded in Revised 1.0.0 (Linux), and a Revised-written save loaded in the Steam retail game (Proton). Only one profile has been seen, so the key is confirmed for that one.

## Where saves live

The file is called `_<hex of the profile name>.sav` (profile `WentTheFox` is `_57656e74546865466f78.sav`). Convert it, then put the result in the other game's folder under the same name.

| Game | Folder |
|---|---|
| Steam retail, Windows | `Documents\Disney Interactive Studios\Split Second\` |
| Steam retail, Linux (Proton) | `~/.local/share/Steam/steamapps/compatdata/297860/pfx/drive_c/users/steamuser/Documents/Disney Interactive Studios/Split Second/` |
| Revised, Linux | `~/Documents/Disney Interactive Studios/Split Second/` |

Back up your saves before replacing one.

## Develop

```sh
npm install
npm test        # vitest; tests that need saves read them from research/samples/ (gitignored) and skip if absent
npm run build   # tsc + vite build; dist/ is relative-path, host it anywhere
npm run dev
```

- `src/format/`: `cipher.ts` (the XOR), `retail.ts`, `revised.ts`, `detect.ts`
- `src/convert.ts`: the table of allowed conversions
- `src/inspect.ts`: the read-only view
- `research/`: scratch scripts used to work the format out. `research/samples/` holds personal saves and is not committed.

## Licence

MIT, see [`LICENSE`](LICENSE).
