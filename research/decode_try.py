import sys, collections
d = open(sys.argv[1],'rb').read()
ks = bytes(collections.Counter(d[i::256]).most_common(1)[0][0] for i in range(256))
p = bytes(b ^ ks[i%256] for i,b in enumerate(d))
print('zero fraction', p.count(0)/len(p))
print(p[:128].hex(' ',4))
# nonzero in first 1k and where nonzeros cluster
nz=[i for i,b in enumerate(p) if b]
print('nonzero count',len(nz), 'last nonzero', nz[-1])
print(p[-64:].hex(' ',4))
