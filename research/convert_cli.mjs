// usage: npx vite-node convert_cli.mjs <in> <out> <retail|revised>
import { readFileSync, writeFileSync } from 'node:fs';
import { convert } from '../src/convert';
const [, , inp, out, to] = process.argv;
writeFileSync(out, convert(new Uint8Array(readFileSync(inp)), to));
