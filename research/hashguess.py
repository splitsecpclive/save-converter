"""Try common 32-bit string hashes against an observed save hash."""
import zlib, struct

def crc32c(s):
    poly = 0x82F63B78
    crc = 0xFFFFFFFF
    for b in s:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ (poly if crc & 1 else 0)
    return crc ^ 0xFFFFFFFF

def fnv1a(s):
    h = 0x811c9dc5
    for b in s: h = ((h ^ b) * 0x01000193) & 0xffffffff
    return h

def fnv1(s):
    h = 0x811c9dc5
    for b in s: h = ((h * 0x01000193) & 0xffffffff) ^ b
    return h

def djb2(s):
    h = 5381
    for b in s: h = (h * 33 + b) & 0xffffffff
    return h

def djb2x(s):
    h = 5381
    for b in s: h = ((h * 33) ^ b) & 0xffffffff
    return h

def sdbm(s):
    h = 0
    for b in s: h = (b + (h << 6) + (h << 16) - h) & 0xffffffff
    return h

def jenkins(s):
    h = 0
    for b in s:
        h = (h + b) & 0xffffffff
        h = (h + (h << 10)) & 0xffffffff
        h ^= h >> 6
    h = (h + (h << 3)) & 0xffffffff
    h ^= h >> 11
    h = (h + (h << 15)) & 0xffffffff
    return h

def elf(s):
    h = 0
    for b in s:
        h = ((h << 4) + b) & 0xffffffff
        g = h & 0xf0000000
        if g: h ^= g >> 24
        h &= ~g & 0xffffffff
    return h

def ap(s):
    h = 0xAAAAAAAA
    for i, b in enumerate(s):
        if i & 1: h ^= (~((h << 11) ^ b ^ (h >> 5))) & 0xffffffff
        else: h ^= ((h << 7) ^ b * (h >> 3)) & 0xffffffff
    return h & 0xffffffff

def murmur2(s, seed=0):
    m = 0x5bd1e995; r = 24; h = (seed ^ len(s)) & 0xffffffff
    i = 0
    while len(s) - i >= 4:
        k = struct.unpack_from('<I', s, i)[0]
        k = (k * m) & 0xffffffff; k ^= k >> r; k = (k * m) & 0xffffffff
        h = (h * m) & 0xffffffff; h ^= k
        i += 4
    rem = len(s) - i
    if rem == 3: h ^= s[i+2] << 16
    if rem >= 2: h ^= s[i+1] << 8
    if rem >= 1:
        h ^= s[i]; h = (h * m) & 0xffffffff
    h ^= h >> 13; h = (h * m) & 0xffffffff; h ^= h >> 15
    return h

def murmur3(s, seed=0):
    c1 = 0xcc9e2d51; c2 = 0x1b873593; h = seed
    n = len(s); i = 0
    while n - i >= 4:
        k = struct.unpack_from('<I', s, i)[0]
        k = (k * c1) & 0xffffffff; k = ((k << 15) | (k >> 17)) & 0xffffffff; k = (k * c2) & 0xffffffff
        h ^= k; h = ((h << 13) | (h >> 19)) & 0xffffffff; h = (h * 5 + 0xe6546b64) & 0xffffffff
        i += 4
    k = 0
    rem = n - i
    if rem == 3: k ^= s[i+2] << 16
    if rem >= 2: k ^= s[i+1] << 8
    if rem >= 1:
        k ^= s[i]
        k = (k * c1) & 0xffffffff; k = ((k << 15) | (k >> 17)) & 0xffffffff; k = (k * c2) & 0xffffffff
        h ^= k
    h ^= n
    h ^= h >> 16; h = (h * 0x85ebca6b) & 0xffffffff; h ^= h >> 13; h = (h * 0xc2b2ae35) & 0xffffffff; h ^= h >> 16
    return h

def superfast(s):
    h = len(s) & 0xffffffff
    i = 0
    while len(s) - i >= 4:
        h = (h + struct.unpack_from('<H', s, i)[0]) & 0xffffffff
        tmp = ((struct.unpack_from('<H', s, i+2)[0] << 11) ^ h) & 0xffffffff
        h = ((h << 16) ^ tmp) & 0xffffffff
        h = (h + (h >> 11)) & 0xffffffff
        i += 4
    rem = len(s) - i
    if rem == 3:
        h = (h + struct.unpack_from('<H', s, i)[0]) & 0xffffffff
        h ^= (h << 16) & 0xffffffff
        h ^= s[i+2] << 18
        h = (h + (h >> 11)) & 0xffffffff
    elif rem == 2:
        h = (h + struct.unpack_from('<H', s, i)[0]) & 0xffffffff
        h ^= (h << 11) & 0xffffffff
        h = (h + (h >> 17)) & 0xffffffff
    elif rem == 1:
        h = (h + s[i]) & 0xffffffff
        h ^= (h << 10) & 0xffffffff
        h = (h + (h >> 1)) & 0xffffffff
    h ^= (h << 3) & 0xffffffff
    h = (h + (h >> 5)) & 0xffffffff
    h ^= (h << 4) & 0xffffffff
    h = (h + (h >> 17)) & 0xffffffff
    h ^= (h << 25) & 0xffffffff
    h = (h + (h >> 6)) & 0xffffffff
    return h

HASHES = {
    'crc32': lambda s: zlib.crc32(s) & 0xffffffff, 'crc32c': crc32c,
    'fnv1a': fnv1a, 'fnv1': fnv1, 'djb2': djb2, 'djb2x': djb2x, 'sdbm': sdbm,
    'jenkins': jenkins, 'elf': elf, 'ap': ap, 'murmur2': murmur2, 'murmur3': murmur3,
    'superfast': superfast,
}

if __name__ == '__main__':
    targets = {0x6c3dcce3, 0xa0155e8f, 0x39237740, 0xfc20e5a1, 0x4939a99a, 0x4401bda9}
    names = ['Version', 'SETTINGS', 'Settings', 'SettingsVersion', 'Controller Config',
             'ControllerConfig', 'Controller Config A', 'Controls', 'CONTROLS', 'SEASONMODE',
             'SeasonMode', 'Profile', 'ProfileName', 'PlayerName', 'Name', 'ONLINE', 'Online',
             'GARAGE', 'Garage', 'UNLOCKABLES', 'Unlockables', 'TRACKRECORDS', 'DECALS',
             'GAME_PROGRESSION', 'GameProgression', 'QUICKRACE', 'QuickRace', 'Game Name']
    for n in names:
        for hn, h in HASHES.items():
            for variant, s in (('', n.encode()), ('lower', n.lower().encode())):
                v = h(s)
                if v in targets:
                    print('MATCH', n, variant, hn, hex(v))
