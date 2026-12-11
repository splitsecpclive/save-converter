import pathlib, struct
d = pathlib.Path('research/samples/_444a44617669643938.plain').read_bytes()
base = 0x3012
for blk in range(3):
    print('=== block', blk, 'at', hex(base + blk * 0x584))
    for i in range(80):
        o = base + blk * 0x584 + i * 20
        rec = struct.unpack_from('<5I', d, o)
        if not any(rec):
            print('  ', i, 'zero -> stop')
            break
        print('  ', i, rec)
