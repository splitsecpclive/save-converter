"""Find the credit/unlock schema in the extracted resident.ark files and dump context."""
import os
import re

ROOT = r"C:\Users\WentTheFox\AppData\Local\Temp\opencode\resident"
needles = [b"EventCreditRewards", b"Credits.Threshold", b"ChampionshipUnlockThresholds", b"UnlockCriteria"]

hits = 0
for name in sorted(os.listdir(ROOT)):
    path = os.path.join(ROOT, name)
    if not os.path.isfile(path):
        continue
    data = open(path, "rb").read()
    for n in needles:
        i = data.find(n)
        if i < 0:
            continue
        hits += 1
        print("==", name, len(data), n.decode(), hex(i))
        lo = max(0, i - 400)
        hi = min(len(data), i + 1200)
        chunk = data[lo:hi]
        text = "".join(chr(c) if 32 <= c < 127 or c in (9, 10, 13) else "." for c in chunk)
        print(text)
        print()
        break
    if hits >= 8:
        break
print("hits", hits)
