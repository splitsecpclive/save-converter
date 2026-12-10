import sys, collections
d = open(sys.argv[1], 'rb').read()
n = len(d)
print('size', n)
print('head', d[:48].hex())
print('tail', d[-32:].hex())
# lag repeat rates
for lag in (1,2,4,8,16,32,64,128,255,256,257,512,1024):
    m = sum(d[i]==d[i+lag] for i in range(n-lag))/(n-lag)
    print('lag', lag, round(m*100,2))
# per-position-mod-256 most common byte
cols = [collections.Counter(d[i::256]).most_common(1)[0] for i in range(256)]
print('col top freq avg', sum(c for _,c in cols)/256/ (n/256))
print('keystream guess', bytes(b for b,_ in cols).hex())
