import json

rows = [json.loads(l) for l in open('research/save-log.jsonl', encoding='utf-8')]
idx = [i for i, r in enumerate(rows) if r.get('ev') == 'season-save']
print('saves at', idx, 'rows', len(rows))

for n, i in enumerate(idx):
    end = idx[n + 1] if n + 1 < len(idx) else len(rows)
    seg = rows[i:end]
    print('--- save', n + 1, 'records', len(seg))
    depth = 0
    for r in seg:
        ev = r.get('ev')
        if ev != 'field':
            continue
        k = r['kind']
        nm = r.get('name')
        if k == 'begin':
            print('  ' * depth + '<' + str(nm) + '>')
            depth += 1
        elif k == 'end':
            depth = max(0, depth - 1)
            print('  ' * depth + '</>')
        else:
            val = r.get('v')
            if k == 'float':
                val = r.get('f')
            if k == 'string':
                val = r.get('str') or r.get('str2')
            print('  ' * depth + f'{nm} [{k}] = {val}')
