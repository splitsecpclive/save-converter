"""Disassemble a VA range of the retail exe.
usage: python research/dis.py 0x773037 -n 60
"""
import sys, pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

EXE = r'D:\SteamLibrary\steamapps\common\SplitSecond\SplitSecond.exe'
BASE = 0x400000
pe = pefile.PE(EXE, fast_load=True)
data = open(EXE, 'rb').read()
secs = [(s.VirtualAddress + BASE, s.PointerToRawData, s.SizeOfRawData) for s in pe.sections]

def raw_of(va):
    for vs, ptr, rs in secs:
        if vs <= va < vs + rs:
            return ptr + (va - vs)
    return None

start = int(sys.argv[1], 0)
n = 60
if len(sys.argv) > 3 and sys.argv[2] == '-n': n = int(sys.argv[3])
off = raw_of(start)
code = data[off:off + n * 8]
md = Cs(CS_ARCH_X86, CS_MODE_32)
for i in md.disasm(code, start):
    print(f'{i.address:08x}  {i.mnemonic:8s} {i.op_str}')
