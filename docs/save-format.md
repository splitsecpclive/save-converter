# Split/Second save format (findings so far)

Files: `Documents/Disney Interactive Studios/Split Second/_<hex(profile name)>.sav`
(Revised on Linux: `~/Documents/Disney Interactive Studios/Split Second/`).

## Common container (plaintext)
- u32 `0x00030004` (version words, two u16: 4 and 3), u32 magic `0xCDAB0DF0` at offset 4, a
  `Controller Config` string inside, and `de ad dc ba` three times at the very end. Those last three
  words are not a separate trailer: they are the closing markers of `Root`, `Controls` and the inner
  `Controls`, which close together because `Controls` is the last section (verified on a fresh
  profile: `Root` spans the payload to its final byte, and the fourth word from the end is
  controller data). A save whose last section is nested less deeply would not end in three markers;
  `looksLikeContainer` in `@splitsecpclive/save-format` relies on the game's section order.
- Padding bytes inside the records hold uninitialised data (only ~34% of the file is zero in
  both retail and Revised saves), so the same progress can differ byte for byte.
- No checksum was found (CRC32/Adler/byte sum over several ranges); Revised accepted a converted
  retail save, which suggests the game doesn't verify one.
- Size is not fixed: 57 544 bytes (retail sample), 57 638 (fresh Revised), 57 639 after Revised
  re-saved the imported retail data. A fresh retail profile with an empty stored password is
  57 543 bytes (verified, 2026-12-15).

## Profile name
Stored once in the payload as `20 e5 a1 <u16 LE length> <ASCII name>` (offset 9710 in the three
samples). Those three bytes are the end of the key of `Online/RVData/RVLogin` (`0xa1e520fc`), so the
profile name **is** the saved online login, the member the credentials editor writes (verified on a
fresh profile: `RVLogin` is the profile name, and renaming and setting the login are the same edit).
It must match the filename `_<hex(name)>.sav`. The record is followed directly by the
next one and no offset table was found, so the length can change; the converter renames by
rewriting this field only (see `src/profile.ts` in `@splitsecpclive/save-format`). Names of 7-10 characters are verified in
the files; the 32-character limit is the converter's own, not the game's. **Not yet tested in game.**

## Variants
| Variant | On disk | Verified by |
|---|---|---|
| Retail (Steam) | container XOR'd: `file[i] ^ (i & 0xff) ^ KEY[i & 15]`, `KEY = e896d4e1bdfc0e374a75831154a254f6` | key found in the Steam `SplitSecond.exe` at 0x149eedc; sample decodes to the container |
| Revised 1.0.0 (Linux) | the container, **unencrypted** | fresh save written by the game |
| Reloaded | the same container, XOR'd with a different key: `2a91244c` repeated 4 times (`file[i] ^ (i & 0xff) ^ KEY[i & 15]`) | one save made by the Reloaded build: decrypts to the container (header + 3x deaddcba) and fits all 256 keystream positions |

`retail ⇄ revised` is therefore just the XOR. **Tested in game:** the retail sample converted to
Revised format was loaded by Revised 1.0.0 (it started with that profile and rewrote the save with
the retail data intact: same header, same strings, first 2000 bytes identical to the retail data).
**Tested in game, other direction:** the Revised-written save (which held the imported retail data), converted to retail format, was loaded by the Steam retail game (Proton): it skipped the profile prompt, started an event and rewrote the file as a valid retail container.

**Reloaded repair, tested in game:** the Reloaded save, re-encrypted with the retail key, loaded in the Steam retail game (Proton) into the career (Episode 1) without a prompt. That Reloaded profile was fresh (0 credits), so this shows the game accepts the file, not that progress carried over.

## Container grammar (decoded)

The payload is an `Oats::cSerialiseBIN` stream:

```
node  := u32 0xCDAB0DF0, u32 key, item*, u32 0xBADCADDE
item  := node | u32 key, value
value := bool (u8) | int/float (u32) | double (u64) | string (u16 len + bytes)
```

- `key` is `crc32(name) ^ 0xFFFFFFFF` (reflected CRC-32, init `0xFFFFFFFF`,
  no final xor), i.e. `~crc32(name)` against a standard CRC-32. Verified for every named section
  and member of a fresh profile, and for the championship table's `episode0`..`episode9`, which the
  executable does not spell out (`hashKey` in `@splitsecpclive/save-format` computes it).
- Not everything is the five value kinds: the championship table's blocks hold 16-bit values, and
  `TrackRecords`, the takedown table and the controller data are records of their own (those in
  `TrackRecords` vary between 8 and 12 bytes). They are read
  by position (see `save-fields.md`), not by the member grammar. The game builds the table even when a save contains no text,
  so the same names recur in every profile.
- The five samples nest identically (232 sections, every open paired with a
  close), but the value widths are not tagged: the parser has to know what
  type a name has. `scripts/extract_names.py` derives the hash → name table
  from the strings of the user's own `SplitSecond.exe`; `docs/save-fields.md`
  lists the decoded fields and which meanings are confirmed.
- Scalars are solved by backtracking over a valid-name key set. Anything that
  does not fit is kept as a raw region instead of failing, so a save from a
  newer build still decodes as far as possible. `src/container.ts` in
`@splitsecpclive/save-format` is
  the implementation.

## Unknown
- Whether the retail key is the same for every profile (retail saves from four profile names decode with the one key: WentTheFox, DJDavid98 (two saves, 2023 and 2025) and AMXTest).
- What a *set* `TrackRecords` value means: the layout is decoded (`save-fields.md`), the units and
  what an `LH` value identifies are not known.
- The decal bitmap: a fresh profile has none (`HasPureSave` false), so its layout is unseen.
- Names of the individual controller actions (only numeric ids are stored).
- Some car-name hashes have no printable name in the executable.

