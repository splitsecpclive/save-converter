"""Generate src/data/names.ts from the retail executable.

The save container stores member keys as crc32(name) ^ 0xffffffff
(research/xdis.py 0xa38400: table-driven reflected CRC-32, init 0xffffffff,
no final xor).  This walks the strings of the user's own game install and
writes only small hash -> name / kind tables, never the strings themselves.

usage: python scripts/extract_names.py [--exe PATH] [--out PATH]
"""
import argparse, json, os, pathlib, re, struct, sys, zlib

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent


def h(name):
    if isinstance(name, str):
        name = name.encode()
    return zlib.crc32(name) ^ 0xffffffff


def strings_from(exe):
    """hash -> name for every printable run and every suffix of one.

    A suffix is needed because many modes are eaten by a preceding value whose
    last byte is printable, so two names can sit in one run.
    """
    raw = exe.read_bytes()
    out = {}
    for m in re.finditer(rb'[ -~]{2,200}', raw):
        run = m.group()
        for start in range(len(run) - 1):
            s = run[start:start + 80]
            v = h(s)
            prev = out.get(v)
            if prev is None or len(s) < len(prev):
                out[v] = s.decode()
    return out


# Names whose value type is known from the game's serialise code
# (Oats::cSerialiseBIN vtable: 0x9c bool, 0xa4 float, 0xb0/0xb4 int,
#  0x28/0x30/0xd4 string, 0x10 begin/end) or from the data itself.
FLOATS = {
    'FileVersion', 'Version', 'AudioVolume', 'MusicVolume', 'Brightness', 'Time',
    'RaceDCB', 'ChopperDCB', 'NemesisDCB', 'TimeTrialDCB', 'ControlsVersionNumber',
    'GPoints', 'Progress', 'DCBModifier',
}
INTS = {
    'CurrentEpisode', 'ScreenWidth', 'ScreenHeight', 'OptionVersionNumber',
    'Difficulty', 'GfxQuality', 'PlayOrder', 'Position', 'Score', 'playerIndex',
    'championshipPoints', 'PaletteIndex', 'RaceForm', 'RaceFormGuide',
    'NumDisconnects', 'MaxElements', 'Elements', 'Size', 'ControllersMap', 'aiskilltests',    'mLastEventsFinishingPositions[0]', 'mLastEventsFinishingPositions[1]',
    'mLastEventsFinishingPositions[2]', 'mLastEventsFinishingPositions[3]',
    'mLastEventsFinishingPositions[4]',
    # cRaceStats / cGameProgression
    'PowerplaysTriggered', 'Crashes', 'RouteChangersTriggered', 'DistanceDriven',
    'NearMisses', 'AirTime', 'RivalsWrecked', 'TotalDrift', 'BestDrift',
    'TrucksPassed', 'SuddenDeathTime', 'TruckCombo', 'ChopperWavesPassed',
    'ChopperPerfectWaves', 'AirStrikeCombo', 'MissilesReturned',
    'EliminationSurvived', 'PlayTimeRace', 'PlayTimeElimination',
    'PlayTimeSurvival', 'PlayTimeAirStrike', 'PlayTimeAirRevenge',
    'PlayTimeTimeTrial', 'PlayTimeTotal', 'TimeSpentWatchingYourselfGetWrecked',
    'TakedownsTriggered', 'NumTakedownsTrigged', 'WrecksPerPowerplay',
    'PowerPlaysTriggered', 'NumberOfCrashes', 'Credits', 'FinishPosition',
}
BOOLS = {
    'VibrationEnabled', 'SplitScreenVertically', 'VSync', 'ShownUnlockedAnim',
    'PlayedComingUpMovie', 'HasPureSave', 'RaceStartedMarker', 'Locked',
    'ESPF_UNLOCKED_QUICK_PLAY_TRACK', 'ESPF_UNLOCKED_QUICK_PLAY_GAME_MODE',
    'ShownTimeTrialTutorialVideo', 'ShownNemesisTutorialVide',
    'ShownEliminationTutorialVideo', 'ShownDemolitionTutorialVideo',
    'ShownHelicopterSurvivalTutorialVideo', 'ShownHelicopterRevengeTutorialVideo',
    'ShownSeasonModeTutorialVideo', 'HasPlayedTutorial', 'Unlocked',
}
STRINGS = {'Control Variation', 'RVLogin', 'RVPassword'}

# Generated names: the game formats these with sprintf, so they never appear in
# the exe string table.
DYNAMIC = {}
for _i in range(16):
    DYNAMIC[h('Episode%d' % _i)] = 'Episode%d' % _i
    DYNAMIC[h('Event%d' % _i)] = 'Event%d' % _i
    DYNAMIC[h('event%02d' % _i)] = 'event%02d' % _i
    DYNAMIC[h('episode%02d' % _i)] = 'episode%02d' % _i
    DYNAMIC[h('index%d' % _i)] = 'index%d' % _i
    DYNAMIC[h('player%d' % _i)] = 'player%d' % _i
    DYNAMIC[h('FavouriteVehicle%d' % _i)] = 'FavouriteVehicle%d' % _i
    DYNAMIC[h('Greminder%d' % _i)] = 'Greminder%d' % _i
    DYNAMIC[h('%dPLAYER' % _i)] = '%dPLAYER' % _i
for _i in range(100):
    DYNAMIC[h('Unlock%02d' % _i)] = 'Unlock%02d' % _i

# Names recovered from the game's own serialiser at run time (see
# research/frida_save.py): car, track and game-mode identifiers plus the
# QuickRace/GameProgression members that never appear as literals in the exe.
_EXTRA_PATH = HERE / 'save-names.json'
EXTRA = json.loads(_EXTRA_PATH.read_text()) if _EXTRA_PATH.exists() else {}
for _n in EXTRA.get('cars', []):
    DYNAMIC[h(_n)] = _n
for _n in EXTRA.get('tracks', []) + EXTRA.get('modes', []) + EXTRA.get('modes_lower', []):
    DYNAMIC[h(_n)] = _n
INTS |= set(EXTRA.get('ints', []))
BOOLS |= set(EXTRA.get('bools', []))
FLOATS |= set(EXTRA.get('floats', []))
STRINGS |= set(EXTRA.get('strings', []))

IDENT = re.compile(r'^[A-Za-z_][A-Za-z0-9_\[\]. ]*$')


def observed_keys():
    """Every key that occurs in the sample saves, if any are present.

    The committed tables are generated from these samples; without them the
    script still emits the names from the fixed lists above.
    """
    keys = set()
    samples = sorted((ROOT / 'research' / 'samples').glob('*.plain'))
    if not samples:
        return keys
    sys.path.insert(0, str(ROOT / 'research'))
    try:
        import tree  # noqa: E402
        import names as names_module  # noqa: E402
    except Exception:
        return keys
    valid = set(names_module.strings) | set(DYNAMIC)
    tree.VALID = valid
    for f in samples:
        try:
            root = tree.build(f.read_bytes())
        except ValueError:
            continue
        for _depth, n in tree.walk(root):
            keys.add(n.key)
            for it in n.items:
                if it[0] == 'scalar':
                    keys.add(it[1])
    return keys


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--exe', default=os.environ.get('SPLITSECOND_EXE'),
                    help='path to SplitSecond.exe (or set SPLITSECOND_EXE)')
    ap.add_argument('--out', default=str(ROOT / 'src' / 'data' / 'names.ts'))
    args = ap.parse_args()

    exe = pathlib.Path(args.exe) if args.exe else None
    if not exe or not exe.exists():
        sys.exit('pass --exe <path to SplitSecond.exe> or set SPLITSECOND_EXE')
    names = strings_from(exe)
    keys = observed_keys()

    rows = {}
    for k in keys:
        dyn = DYNAMIC.get(k)
        nm = dyn or names.get(k)
        if nm and (dyn or IDENT.match(nm)):
            rows[k] = nm
        else:
            rows[k] = ''
    for k, v in DYNAMIC.items():
        rows.setdefault(k, v)
    # Every member name the schema knows about is a valid key even if this
    # particular sample never wrote it; that keeps the parser from stopping
    # early when an optional member is present.
    for d in (FLOATS, INTS, BOOLS, STRINGS):
        for n in d:
            rows.setdefault(h(n), n)

    kind_names = {}
    for d, kind in ((FLOATS, 'float'), (INTS, 'int'), (BOOLS, 'bool'), (STRINGS, 'string')):
        for n in d:
            kind_names[n] = kind
    kinds = {}
    for k, nm in rows.items():
        if nm in kind_names:
            kinds[k] = kind_names[nm]
    for i in range(100):
        kinds[h('Unlock%02d' % i)] = 'bool'

    # Nodes whose whole member list is a set of bool flags with data-driven
    # dynamic names (track/mode hashes from the game's own data files).  The
    # parser detects these by shape, so no table is needed.

    lines = ['// Generated by scripts/extract_names.py from the game executable.',
             '// Do not edit by hand. Contains only member names and hashes.',
             '',
             "export type Kind = 'int' | 'float' | 'bool' | 'string' | 'double';",
             '',
             '/** crc32(name) ^ 0xffffffff -> member name (empty when unknown). */',
             'export const NAMES: Record<number, string> = {']
    for k in sorted(rows):
        lines.append(f'  0x{k:08x}: {rows[k]!r},')
    lines += ['};', '', 'export const KINDS: Record<number, Kind> = {']
    for k in sorted(kinds):
        lines.append(f'  0x{k:08x}: {kinds[k]!r},')
    lines += ['};', '', '/** Every key the build is known to use (for the tolerant parser). */',
              'export const KNOWN_KEYS = new Set<number>([',
              ]
    for k in sorted(rows):
        lines.append(f'  0x{k:08x},')
    lines += [']);', '']
    out = pathlib.Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text('\n'.join(lines))
    print(f'{out}: {len(rows)} keys, {len(kinds)} typed, {len(names)} strings scanned')


if __name__ == '__main__':
    main()
