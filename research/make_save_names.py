import json

rows = [json.loads(l) for l in open('research/save-log.jsonl', encoding='utf-8')]

def unique(names):
    out = []
    for n in names:
        if n not in out:
            out.append(n)
    return out

cars = unique(r.get('name') for r in rows
               if r.get('ev') == 'field' and r.get('ret') == '0x41a958'
               and r['kind'] == 'begin')

def group_fields(ret):
    return [r for r in rows if r.get('ev') == 'field' and r.get('ret') == ret
            and r['kind'] not in ('begin', 'end')]

tracks = unique(r.get('name') for r in group_fields('0x77320e'))
modes = unique(r.get('name') for r in group_fields('0x773461'))
modes_lower = unique(r.get('name') for r in group_fields('0x773d1d'))
reminders = unique(r.get('name') for r in group_fields('0x41c435'))
gp_bools = unique(r.get('name') for r in group_fields('0x41bfb9'))
gp_bools += unique(r.get('name') for r in group_fields('0x41bfce'))
gp_bools += unique(r.get('name') for r in group_fields('0x41bfe3'))
gp_bools += unique(r.get('name') for r in group_fields('0x41bff8'))
gp_bools += unique(r.get('name') for r in group_fields('0x41c00d'))
gp_bools += unique(r.get('name') for r in group_fields('0x41c022'))
gp_bools += unique(r.get('name') for r in group_fields('0x41c037'))
gp_bools += unique(r.get('name') for r in group_fields('0x41c04c'))
gp_ints = unique(r.get('name') for r in group_fields('0x41c06e'))
gp_ints += unique(r.get('name') for r in group_fields('0x41c0b4'))
gp_ints += unique(r.get('name') for r in group_fields('0x419e43'))

data = {
    'cars': cars,
    'tracks': tracks,
    'modes': modes,
    'modes_lower': modes_lower,
    'ints': unique(reminders + gp_ints),
    'bools': unique(gp_bools + tracks + modes + modes_lower),
}
path = 'scripts/save-names.json'
with open(path, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2)
    f.write('\n')
print(path, {k: len(v) for k, v in data.items()})
