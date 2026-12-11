"""Diff two decrypted saves at tree level (same build, same node order).

usage: python research/diff.py <a.plain> <b.plain>
"""
import pathlib, struct, sys
import tree, names


def collect(root):
    out = []
    def rec(n, path):
        for it in n.items:
            if it[0] == 'node':
                rec(it[1], path + [names.strings.get(it[1].key, f'#{it[1].key:08x}')])
            else:
                _, k, kind, value, off, size = it
                out.append(('/'.join(path + [names.strings.get(k, f'#{k:08x}')]), off, size, kind, value))
    rec(root, [])
    return out

a = pathlib.Path(sys.argv[1]).read_bytes()
b = pathlib.Path(sys.argv[2]).read_bytes()
ta, tb = tree.build(a), tree.build(b)
ea, eb = collect(ta), collect(tb)
print(f'{len(ea)} vs {len(eb)} scalar entries')
if len(ea) != len(eb):
    print('structure differs')
ndiff = 0
for (pa, oa, sa, ka, va), (pb, ob, sb, kb, vb) in zip(ea, eb):
    if a[oa:oa + sa] != b[ob:ob + sb]:
        ndiff += 1
        fa = struct.unpack('<f', struct.pack('<I', va))[0] if ka == 'u32' else va
        fb = struct.unpack('<f', struct.pack('<I', vb))[0] if kb == 'u32' else vb
        print(f'{pa:60s} {ka} {fa!r} -> {fb!r}')
print('changed entries:', ndiff)
