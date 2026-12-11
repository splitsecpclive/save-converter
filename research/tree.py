"""Structure-first parser: bracket-match magic/end, then solve scalar runs.

usage: python research/tree.py <sample.plain> [--tree] [--types]
"""
import pathlib, struct, sys, collections
import names as namemod

sys.setrecursionlimit(200000)

MAGIC = 0xCDAB0DF0
END = 0xBADCADDE
names = namemod.strings
MB = MAGIC.to_bytes(4, 'little')
EB = END.to_bytes(4, 'little')

def u32(d, o): return struct.unpack_from('<I', d, o)[0]
def u16(d, o): return struct.unpack_from('<H', d, o)[0]


class Node:
    __slots__ = ('key', 'offset', 'items', 'end')
    def __init__(self, key, offset):
        self.key, self.offset = key, offset
        self.items = []   # ('node', Node) | ('scalar', key, kind, value, off, size)
        self.end = 0


def build(d, lo=4, hi=None):
    hi = len(d) if hi is None else hi
    # bracket match within [lo,hi)
    match = {}
    stack = []
    for off in range(lo, hi):
        w = d[off:off + 4]
        if w == MB:
            stack.append(off)
        elif w == EB:
            if not stack:
                raise ValueError(f'unmatched end at {off:x}')
            match[stack.pop()] = off
    if stack:
        raise ValueError('unclosed nodes')
    root = Node(u32(d, lo + 4), lo)
    _fill(d, root, lo + 8, match[lo], match)
    return root


def _fill(d, n, a, b, match):
    pos = a
    region = a
    while pos < b:
        if d[pos:pos + 4] == MB:
            if region < pos:
                _emit(d, n, region, pos)
            ch = Node(u32(d, pos + 4), pos)
            _fill(d, ch, pos + 8, match[pos], match)
            ch.end = match[pos] + 4
            n.items.append(('node', ch))
            pos = ch.end
            region = pos
        else:
            pos += 1
    if region < b:
        _emit(d, n, region, b)
    n.end = b + 4


def _emit(d, n, a, b):
    try:
        _solve(d, n, a, b)
    except ValueError:
        n.items.append(('raw', a, b))


KNOWN = None   # optional set of hashes allowed as scalar entry keys
VALID = set()  # hashes that correspond to known names


def _solve(d, n, a, b):
    """Solve scalar entries covering [a,b) exactly and append them."""
    bad = set()
    def dfs(o, acc):
        if o == b:
            return True
        if o > b or o in bad:
            return False
        key = u32(d, o)
        if acc and (key not in VALID and key >= 0x10000):
            return False
        if KNOWN is not None and acc and key not in KNOWN:
            return False
        cands = []
        if o + 8 <= b:
            cands.append(('u32', o + 8, u32(d, o + 4)))
        if o + 5 <= b and d[o + 4] in (0, 1):
            cands.append(('bool', o + 5, bool(d[o + 4])))
        if o + 6 <= b:
            ln = u16(d, o + 4)
            if 0 <= ln and o + 6 + ln <= b:
                s = d[o + 6:o + 6 + ln]
                if all(0x20 <= c < 0x7f or c == 0 for c in s):
                    cands.append(('str', o + 6 + ln, s.decode('latin1')))
        if o + 12 <= b:
            cands.append(('double', o + 12, struct.unpack_from('<d', d, o + 4)[0]))
        for kind, end, value in cands:
            acc.append((u32(d, o), kind, value, o, end - o))
            if dfs(end, acc):
                return True
            acc.pop()
        bad.add(o)
        return False
    acc = []
    if not dfs(a, acc):
        raise ValueError(f'cannot solve scalars [{a:x},{b:x})')
    for e in acc:
        n.items.append(('scalar',) + e)


def walk(n, depth=0):
    yield depth, n
    for it in n.items:
        if it[0] == 'node':
            yield from walk(it[1], depth + 1)


def dump(n, depth=0, types=None):
    print('  ' * depth + f'{names.get(n.key, f"#{n.key:08x}")} @{n.offset:x}..{n.end:x}')
    for it in n.items:
        if it[0] == 'node':
            dump(it[1], depth + 1, types)
        elif it[0] == 'raw':
            print('  ' * (depth + 1) + f'<raw {it[2] - it[1]} bytes @{it[1]:x}>')
        else:
            _, k, kind, value, off, size = it
            kn = names.get(k, f'#{k:08x}')
            if types is not None:
                kind = types.get(k, kind)
            if kind == 'u32':
                f = struct.unpack('<f', struct.pack('<I', value))[0]
                print('  ' * (depth + 1) + f'{kn} = {value} (0x{value:08x}) / {f:.7g}f @{off:x}')
            else:
                print('  ' * (depth + 1) + f'{kn} = {value!r} ({kind}) @{off:x}')


if __name__ == '__main__':
    files = sorted(pathlib.Path('research/samples').glob('*.plain'))
    # pass 1: no key constraint, gather the vocabulary of scalar keys
    trees = {}
    for f in files:
        d = f.read_bytes()
        try:
            trees[f.name] = build(d)
        except ValueError as e:
            print(f.name, 'FAIL', e)
    KNOWN = set()
    for root in trees.values():
        for depth, n in walk(root):
            for it in n.items:
                if it[0] == 'scalar':
                    KNOWN.add(it[1])
    print('pass 1:', len(trees), 'samples,', len(KNOWN), 'scalar keys')
    # pass 2: constrained
    trees = {}
    for f in files:
        d = f.read_bytes()
        try:
            trees[f.name] = build(d)
        except ValueError as e:
            print(f.name, 'FAIL', e)
    if '--tree' in sys.argv:
        f = sys.argv[2] if len(sys.argv) > 2 else '_444a44617669643938.plain'
        dump(trees[f])
