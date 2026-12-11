"""Locate MSVC RTTI for a class name: type descriptor, complete object locator, vtable.
usage: python research/rtti.py cSerialiseBIN@Oats [more...]  (name as it appears in .?AV<name>@@)
"""
import sys, struct, pefile

EXE = r'D:\SteamLibrary\steamapps\common\SplitSecond\SplitSecond.exe'
BASE = 0x400000
pe = pefile.PE(EXE, fast_load=True)
raw = open(EXE, 'rb').read()
secs = []
for s in pe.sections:
    vs = s.VirtualAddress + BASE
    secs.append((vs, vs + s.Misc_VirtualSize, s.PointerToRawData, s.SizeOfRawData))

def raw_of(va):
    for vs, ve, ptr, rs in secs:
        if vs <= va < vs + rs:
            return ptr + (va - vs)
    return None

def va_of(r):
    for vs, ve, ptr, rs in secs:
        if ptr <= r < ptr + rs:
            return vs + (r - ptr)
    return None

def u32(va):
    r = raw_of(va)
    return struct.unpack_from('<I', raw, r)[0] if r is not None else None

def s32(va):
    v = u32(va)
    return v - (1 << 32) if v is not None and v >= (1 << 31) else v

def find_refs(target):
    pat = struct.pack('<I', target)
    out, i = [], 0
    while True:
        i = raw.find(pat, i)
        if i < 0: return out
        v = va_of(i)
        if v: out.append(v)
        i += 1

for name in sys.argv[1:]:
    enc = b'.?AV' + name.encode() + b'@@'
    i = raw.find(enc)
    print(f'== {name}: name string raw={i:x}')
    if i < 0:
        print('  not found'); continue
    nameva = va_of(i) + len(b'.?AV')
    td = nameva - 8
    print('  TypeDescriptor', hex(td))
    col_refs = find_refs(td)
    print('  refs to TD', [hex(x) for x in col_refs])
    for colr in col_refs:
        # CompleteObjectLocator: signature(0) offset(4) cdOffset(8) pTypeDescriptor(12) pClassDescriptor(16)
        col = colr - 12
        sig, off, cd, ptd, pcd = (u32(col + k) for k in (0, 4, 8, 12, 16))
        print('  COL', hex(col), 'sig', hex(sig or 0), 'off', off, 'cd', cd)
        refs = [v for v in find_refs(col) if v < 0xb80000 or v > 0xc30000]
        print('  refs to COL', [hex(x) for x in refs])
