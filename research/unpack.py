"""Decrypt the retail XOR so the payload can be studied. Read-only on saves.

usage: python research/unpack.py [samples...]
Writes <name>.plain next to each sample (research/samples/ is gitignored).
"""
import sys, pathlib

KEY = bytes.fromhex('e896d4e1bdfc0e374a75831154a254f6')
RELOADED = bytes.fromhex('2a91244c' * 4)

def xor(d, key):
    return bytes(b ^ (i & 0xff) ^ key[i & 15] for i, b in enumerate(d))

def looks_plain(d):
    return d[4:8] == bytes.fromhex('f00dabcd') or d[:4] == bytes.fromhex('04000300')

def decode(d):
    for key, name in ((None, 'plain'), (KEY, 'retail'), (RELOADED, 'reloaded')):
        p = d if key is None else xor(d, key)
        if looks_plain(p):
            return p, name
    return None, None

if __name__ == '__main__':
    root = pathlib.Path(__file__).parent / 'samples'
    files = sys.argv[1:] or [str(p) for p in sorted(root.glob('*.sav'))]
    for f in files:
        d = pathlib.Path(f).read_bytes()
        p, kind = decode(d)
        if p is None:
            print(f, 'unknown'); continue
        out = pathlib.Path(f).with_suffix('.plain')
        out.write_bytes(p)
        print(f'{f}: {len(d)} bytes, {kind} -> {out}')
