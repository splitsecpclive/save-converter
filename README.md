# Split/Second save converter

A static web page that runs entirely in your browser (nothing is uploaded) and:

- **inspects** a Split/Second save read-only: variant, profile name, size, header, text strings and a hex dump of the decrypted data. The only edit the page offers is renaming the profile;
- **renames** the profile stored in a save (same format out as in) and downloads it under the matching `_<hex>.sav` filename, so a save from one profile can be loaded as another;
- **converts** saves between the retail (Steam) game and Split/Second: Revised, in both directions, and **repairs** Reloaded saves for retail.

Revised is a full recompilation of the game, so it does not load retail saves and the other way round. The saves hold the same data; the only difference found so far is that retail XORs the file with a fixed key and Revised stores it unencrypted. See [`docs/save-format.md`](docs/save-format.md).

## Scope

- Supported: retail ⇄ Revised, and Reloaded → retail.
- Also supported: **repairing a "Reloaded" save** so it works with the Steam retail game (and from there Revised): `reloaded → retail`. Reloaded saves use the same container with a different key.
- **Reloaded is never written.** `src/format/reloaded.ts` is decode-only, no conversion targets Reloaded, and a test checks both. (The cipher is a symmetric XOR, so this is a policy enforced by the code and its tests, not a cryptographic barrier.)
- Tested in game: a retail save loaded in Revised 1.0.0 (Linux), a Revised-written save loaded in the Steam retail game (Proton), and a repaired Reloaded save loaded in the Steam retail game. The retail key held for saves from four profile names. The one Reloaded save seen was a fresh profile, so repairs of Reloaded saves with real progress are untested.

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
pnpm test        # vitest; tests that need saves read them from research/samples/ (gitignored) and skip if absent
pnpm run build   # tsc + vite build; dist/ is relative-path, host it anywhere
pnpm run dev
```

- `src/format/`: `cipher.ts` (the XOR), `retail.ts`, `revised.ts`, `reloaded.ts` (decode-only), `detect.ts`
- `src/convert.ts`: the table of allowed conversions
- `src/inspect.ts`: the read-only view
- `research/`: scratch scripts used to work the format out. `research/samples/` holds personal saves and is not committed.

## Licence

MIT, see [`LICENSE`](LICENSE).
