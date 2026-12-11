"""Recover name -> serialiser type from the exe.

The save writer is Oats::cSerialiseBIN. Every member write is
    push <value>; push <name string>; mov edx,[reg+SLOT]; call edx
so the virtual-method slot after a string-literal push tells us the type.
This finds `push imm32` (opcode 0x68) whose immediate points at a printable
string in the image, then disassembles from that instruction and looks for the
serialiser slot.

usage: python research/schema.py [--dump]
"""
import re, sys, collections, struct, pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

EXE = r'D:\SteamLibrary\steamapps\common\SplitSecond\SplitSecond.exe'
BASE = 0x400000
pe = pefile.PE(EXE, fast_load=True)
raw = open(EXE, 'rb').read()
secs = []
for s in pe.sections:
    vs = s.VirtualAddress + BASE
    secs.append((vs, vs + s.SizeOfRawData, s.PointerToRawData, s.SizeOfRawData))

text_vs, text_ve, text_ptr, _ = secs[0]
text_vend = text_vs + 0x799f91
code = raw[text_ptr:text_ptr + 0x79a000]

def raw_of(va):
    for vs, ve, ptr, rs in secs:
        if vs <= va < vs + rs:
            return ptr + (va - vs)
    return None

def cstr(va):
    r = raw_of(va)
    if r is None: return None
    e = raw.find(b'\0', r)
    if e < 0 or e - r > 200: return None
    s = raw[r:e]
    if not s or any(c < 0x20 or c > 0x7e for c in s): return None
    return s.decode()

SLOT_NAMES = {
    0x0c: 'begin', 0x10: 'end', 0x9c: 'bool', 0xa4: 'float',
    0xb4: 'int', 0xb8: 'int?', 0xa8: 'double?', 0xc4: '?',
}
md = Cs(CS_ARCH_X86, CS_MODE_32)
md.detail = False

found = collections.defaultdict(list)
sites = []
for r in range(0, len(code) - 5):
    if code[r] != 0x68:
        continue
    va = struct.unpack_from('<I', code, r + 1)[0]
    name = cstr(va)
    if name:
        sites.append((r, name, va))

for r, name, va in sites:
    start = text_vs + r
    insns = list(md.disasm(code[r:r + 80], start))
    for k, ins in enumerate(insns[1:14], 1):
        m = re.match(r'edx, dword ptr \[e[a-z]{2} \+ (0x[0-9a-f]+)\]', ins.op_str)
        if ins.mnemonic == 'mov' and m:
            off = int(m.group(1), 16)
            found[name].append(SLOT_NAMES.get(off, f'+0x{off:x}'))
            break
        # also `call dword ptr [reg + off]`
        m2 = re.match(r'dword ptr \[e[a-z]{2} \+ (0x[0-9a-f]+)\]', ins.op_str)
        if ins.mnemonic == 'call' and m2:
            off = int(m2.group(1), 16)
            found[name].append(SLOT_NAMES.get(off, f'+0x{off:x}'))
            break

if __name__ == '__main__':
    if '--dump' in sys.argv:
        for name in sorted(found):
            print(f'{name:40s} {sorted(set(found[name]))}')
    else:
        print(len(sites), 'name pushes,', len(found), 'names')
        types = collections.Counter()
        for name, slots in found.items():
            types[tuple(sorted(set(slots)))] += 1
        for k, v in types.most_common():
            print(v, k)
