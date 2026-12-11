"""Map save member key hashes back to names by hashing strings in the exe.

The serialiser writes crc32(name) ^ 0xffffffff as the member key
(research/xdis.py 0xa38400: reflected CRC-32, init 0xffffffff, no final xor).
Some names are embedded right after other printable bytes (a float ending in a
printable byte merges with the next literal), so every suffix of every
printable run is hashed.

usage: python research/names.py [--list]
"""
import pathlib, re, zlib

EXE = r'D:\SteamLibrary\steamapps\common\SplitSecond\SplitSecond.exe'
HERE = pathlib.Path(__file__).parent

def h(name):
    if isinstance(name, str):
        name = name.encode()
    return zlib.crc32(name) ^ 0xffffffff


def build():
    raw = open(EXE, 'rb').read()
    out = {}
    for m in re.finditer(rb'[ -~]{2,200}', raw):
        run = m.group()
        for start in range(len(run) - 1):
            s = run[start:]
            if len(s) > 80:
                continue
            # trim trailing spaces/nul-ish noise
            v = h(s)
            prev = out.get(v)
            if prev is None or len(s) < len(prev):
                out[v] = s.decode()
    return out


strings = build()


def keys(f):
    import struct
    d = (HERE / 'samples' / f).read_bytes()
    m = b'\xf0\x0d\xab\xcd'
    idx = [i for i in range(len(d)) if d.startswith(m, i)]
    return d, [struct.unpack_from('<I', d, a + 4)[0] for a in idx]


if __name__ == '__main__':
    print(len(strings), 'names')
    if '--list' in __import__('sys').argv:
        for k, v in sorted(strings.items()):
            print(f'{k:08x} {v}')
