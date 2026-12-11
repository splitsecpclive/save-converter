import json

rows = [json.loads(l) for l in open('research/save-log.jsonl', encoding='utf-8')]
events = [r for r in rows if r.get('ev') == 'field']

sections = {}
stack = []
for r in events:
    if r['kind'] == 'begin':
        name = r.get('name')
        if name in ('Garage', 'newQuickPlayTracks', 'newQuickPlayGameModes',
                    'playedGameModesStr', 'GameProgression', 'QuickRace',
                    'TrackRecords', 'Settings', 'Root'):
            if name not in sections:
                sections[name] = []
            stack.append((name, sections[name]))
        else:
            stack.append((name, None))
    elif r['kind'] == 'end':
        if stack:
            stack.pop()
    else:
        for name, bucket in stack:
            if bucket is not None:
                bucket.append(r)

for name, items in sections.items():
    begins = [i.get('name') for i in items if i['kind'] == 'begin']
    fields = []
    seen = set()
    for i in items:
        if i['kind'] in ('begin', 'end'):
            continue
        if i.get('name') in seen:
            continue
        seen.add(i.get('name'))
        fields.append((i.get('name'), i['kind']))
    print(f'## {name}: {len(begins)} children, {len(fields)} fields')
    if begins:
        print('  children:', json.dumps(begins[:120]))
    if fields:
        print('  fields:', json.dumps(fields))
