"""Attach to a running Split/Second and log its save serializer calls.

Usage:
    python research/frida_save.py                 # attach by process name
    python research/frida_save.py --seconds 120   # stop after two minutes

Then trigger a save in game (opening and backing out of Options works), wait
for it to finish, and trigger it a second time.  The first save installs the
hooks; the second records the whole file.  Output goes to research/save-log.jsonl
and to stdout.
"""
import argparse
import json
import pathlib
import sys
import time

import frida

HERE = pathlib.Path(__file__).resolve().parent


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--name', default='SplitSecond.exe')
    ap.add_argument('--out', default=str(HERE / 'save-log.jsonl'))
    ap.add_argument('--seconds', type=float, default=0.0, help='0 = run until Ctrl+C')
    args = ap.parse_args()

    try:
        session = frida.attach(args.name)
    except Exception as e:
        print(f'cannot attach to {args.name}: {e}', file=sys.stderr)
        return 1

    source = (HERE / 'frida_save.js').read_text(encoding='utf-8')
    out = open(args.out, 'w', encoding='utf-8')

    def on_message(message, _data):
        if message['type'] != 'send':
            print('error:', message, file=sys.stderr)
            return
        rec = message['payload']
        out.write(json.dumps(rec) + '\n')
        out.flush()
        if rec.get('ev') in ('module', 'season-save', 'vtable', 'slot', 'ready', 'error'):
            print(json.dumps(rec))

    script = session.create_script(source)
    script.on('message', on_message)
    script.load()
    print(f'attached to {args.name}; trigger a save twice (Options -> back out).', flush=True)

    try:
        if args.seconds:
            time.sleep(args.seconds)
        else:
            while True:
                time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        out.close()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
