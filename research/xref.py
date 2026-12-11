"""Find code references to a virtual address in a PE (32-bit, no ASLR).
usage: python research/xref.py 0xba473b [more...]
"""
import sys, struct, pefile

EXE = r'D:\SteamLibrary\steamapps\common\SplitSecond\SplitSecond.exe'
BASE = 0x400000
pe = pefile.PE(EXE, fast_load=True)
data = open(EXE, 'rb').read()
sections = []
for s in pe.sections:
    sections.append((s.VirtualAddress + BASE, s.VirtualAddress + BASE + s.SizeOfRawData, s.PointerToRawData))

def va_of(raw):
    for va, end, ptr in sections:
        if ptr <= raw < ptr + (end - va):
            return va + (raw - ptr)
    return None

def raw_of(va):
    for vs, end, ptr in sections:
        if vs <= va < end:
            return ptr + (va - vs)
    return None

def xrefs(target):
    hits = []
    pat = struct.pack('<I', target)
    start = 0
    while True:
        i = data.find(pat, start)
        if i < 0: break
        start = i + 1
        va = va_of(i)
        if va is not None and 0x401000 <= va < 0xb98000:
            hits.append(i)
    return hits

for a in sys.argv[1:]:
    t = int(a, 0)
    print(hex(t), [hex(va_of(h)) for h in xrefs(t)])
