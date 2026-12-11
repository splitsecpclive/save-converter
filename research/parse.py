"""Tolerant backtracking parser for the decrypted save payload (exploration).

Format (Oats::cSerialiseBIN):
  node:   u32 0xCDAB0DF0, u32 crc32(name)^0xffffffff, entries..., u32 0xBADCADDE
  entry:  child node, or u32 name hash + value
  value:  bool u8 | float/int u32 | double u64 | string u16 len + bytes

usage: python research/parse.py <sample.plain> [--tree] [--fields]
"""
import pathlib, struct, sys
import names as namemod

MAGIC = 0xCDAB0DF0
END = 0xBADCADDE
names = namemod.strings

def u32(d, o): return struct.unpack_from('<I', d, o)[0]
def u16(d, o): return struct.unpack_from('<H', d, o)[0]


class Node:
    __slots__ = ('key', 'offset', 'entries', 'end')
    def __init__(self, key, offset):
        self.key, self.offset, self.entries, self.end = key, offset, [], 0


def parse(d):
    out, o, hi = [], 4, len(d)
    while o < hi:
        if u32(d, o) != MAGIC:
            raise ValueError(f'expected magic at {o:x}, got {d[o:o + 4].hex()}')
        n = Node(u32(d, o + 4), o)
        end = _entries(d, o + 8, hi, n)
        if end is None:
            raise ValueError(f'node {n.key:08x} at {o:x} failed')
        n.end = end
        out.append(n)
        o = end
    return out


def _entries(d, o, hi, n):
    # explicit backtracking stack: [entry_offset, saved_len, candidates, next_index]
    stack = []
    while True:
        if o + 4 > hi:
            o = None
        else:
            v = u32(d, o)
            if v == END:
                n.end = o + 4
                return o + 4
            if v == MAGIC:
                ch = Node(u32(d, o + 4), o)
                end = _entries(d, o + 8, hi, ch)
                if end is not None:
                    ch.end = end
                    n.entries.append(('__child__', ch))
                    o = end
                    continue
                o = None
            else:
                cands = list(_candidates(d, o, hi))
                if cands:
                    stack.append([o, len(n.entries), cands, 1])
                    kind, end, value = cands[0]
                    n.entries.append((v, kind, value, o))
                    o = end
                    continue
                o = None
        # backtrack
        while stack:
            off, saved, cands, idx = stack[-1]
            del n.entries[saved:]
            if idx < len(cands):
                stack[-1][3] = idx + 1
                kind, end, value = cands[idx]
                n.entries.append((u32(d, off), kind, value, off))
                o = end
                break
            stack.pop()
        else:
            return None


def _candidates(d, o, hi):
    if o + 8 <= hi:
        yield ('u32', o + 8, u32(d, o + 4))
    if o + 5 <= hi and d[o + 4] in (0, 1):
        yield ('bool', o + 5, bool(d[o + 4]))
    if o + 6 <= hi:
        ln = u16(d, o + 4)
        if 0 <= ln <= 4096 and o + 6 + ln <= hi:
            s = d[o + 6:o + 6 + ln]
            if all(0x20 <= c < 0x7f or c == 0 for c in s):
                yield ('str', o + 6 + ln, s.decode('latin1'))
    if o + 12 <= hi:
        yield ('double', o + 12, struct.unpack_from('<d', d, o + 4)[0])


def walk(n, depth=0):
    """Yield (depth, name, kind, value, offset, node)."""
    yield depth, names.get(n.key, f'#{n.key:08x}'), 'node', n.key, n.offset, n
    for e in n.entries:
        if e[0] == '__child__':
            yield from walk(e[1], depth + 1)
        else:
            k, kind, value, off = e
            yield depth + 1, names.get(k, f'#{k:08x}'), kind, value, off, n


def dump(d, n, depth=0):
    print('  ' * depth + f'{names.get(n.key, hex(n.key))} @{n.offset:x}')
    for e in n.entries:
        if e[0] == '__child__':
            dump(d, e[1], depth + 1)
            continue
        k, kind, value, off = e
        kn = names.get(k, f'#{k:08x}')
        if kind == 'u32':
            f = struct.unpack('<f', struct.pack('<I', value))[0]
            print('  ' * (depth + 1) + f'{kn} = {value} (0x{value:08x}) / {f:.6g}f @{off:x}')
        else:
            print('  ' * (depth + 1) + f'{kn} = {value!r} ({kind}) @{off:x}')


if __name__ == '__main__':
    d = pathlib.Path(sys.argv[1]).read_bytes()
    nodes = parse(d)
    print('parsed', len(nodes), 'top-level nodes')
    if '--tree' in sys.argv:
        for n in nodes:
            dump(d, n)
    elif '--fields' in sys.argv:
        for n in nodes:
            for depth, name, kind, value, off, parent in walk(n):
                if kind == 'node':
                    print(f'{depth:2d} {off:06x} NODE {name}')
                else:
                    print(f'{depth:2d} {off:06x} {kind:6s} {name} = {value}')
    else:
        for n in nodes:
            print(f'{n.offset:06x} {names.get(n.key, hex(n.key)):24s} entries={len(n.entries)} end={n.end:06x}')
