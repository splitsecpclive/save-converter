"""Print the text (XML) content of an extracted .dat file."""
import sys

path = sys.argv[1]
data = open(path, "rb").read()
text = "".join(chr(c) if c in (9, 10, 13) or 32 <= c < 127 else "." for c in data)
print(text)
