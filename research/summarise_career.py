"""Summarise the career config: episodes, event types, unlock criteria, rewards."""
import re
import sys

data = open(sys.argv[1], "rb").read()
text = "".join(chr(c) if c in (9, 10, 13) or 32 <= c < 127 else "\n" for c in data)
text = re.sub(r"\n+", "\n", text)

# events
episodes = re.findall(r'<Episode Number="(\d+)">(.*?)</Episode>', text, re.S)
print("episodes:", len(episodes))
types = {}
total = 0
for num, body in episodes:
    evs = re.findall(r"<Event\b([^>]*?)(/>|>(.*?)</Event>)", body, re.S)
    row = []
    for attrs, _, inner in evs:
        m = re.search(r'Type="([^"]+)"', attrs)
        t = m.group(1) if m else "?"
        g = re.search(r'GameMode="([^"]+)"', attrs)
        gm = g.group(1) if g else "?"
        types[t] = types.get(t, 0) + 1
        total += 1
        crit = re.findall(r'<UnlockCriteria\s+([^/>]+)', inner or "")
        row.append(f"{t}/{gm}" + (f"[{crit}]" if crit else ""))
    print(f" ep {num}: {len(evs)} events: " + ", ".join(row))
print("total events:", total, "types:", types)
