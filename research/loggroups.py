import collections
import json

rows = [json.loads(l) for l in open('research/save-log.jsonl', encoding='utf-8')]
groups = collections.OrderedDict()
for r in rows:
    if r.get('ev') != 'field':
        continue
    groups.setdefault(r.get('ret'), []).append(r)

for ret, items in groups.items():
    seen = []
    kinds = {}
    for i in items:
        nm = i.get('name')
        if i['kind'] in ('begin', 'end'):
            continue
        if nm not in kinds:
            seen.append(nm)
            kinds[nm] = i['kind']
    preview = ', '.join(f'{n}:{kinds[n]}' for n in seen[:12])
    print(f'{ret}  n={len(items):3d}  names={len(seen):2d}  {preview}')
