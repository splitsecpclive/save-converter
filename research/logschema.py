import collections
import json

rows = [json.loads(l) for l in open('research/save-log.jsonl', encoding='utf-8')]
fields = [r for r in rows if r.get('ev') == 'field']

groups = collections.OrderedDict()
for r in fields:
    groups.setdefault(r.get('ret'), []).append(r)

print('caller groups:', len(groups))
for ret, items in groups.items():
    names = [i.get('name') for i in items]
    begins = [i.get('name') for i in items if i['kind'] == 'begin']
    print(f'\n== ret {ret}  records={len(items)}  begins={begins}')
    seen = set()
    for i in items:
        if i['kind'] in ('begin', 'end'):
            continue
        nm = i.get('name')
        if nm in seen and i['kind'] == 'string':
            continue
        seen.add(nm)
        val = i.get('v')
        if i['kind'] == 'float':
            val = i.get('f')
        if i['kind'] == 'string':
            val = i.get('str') or i.get('str2')
        print(f'   {nm} [{i["kind"]}] = {val}')
