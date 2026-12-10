import './style.css';
import { detect, profileFromFilename } from './format/detect';
import { actionsFor, convert } from './convert';
import { inspect, summarize } from './inspect';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function handle(f: File) {
  $('error').textContent = '';
  $('result').hidden = true;
  for (const id of ['variant', 'profile', 'summary', 'hexdump', 'actions']) $(id).replaceChildren();
  try {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const v = detect(bytes);
    $('variant').textContent = v;
    $('profile').textContent = profileFromFilename(f.name) ?? 'unknown (filename not in _<hex>.sav form)';
    const box = $('actions');
    box.replaceChildren();
    const acts = actionsFor(v);
    if (!acts.length) box.textContent = 'No conversions available for this save yet.';
    for (const to of acts) {
      const b = document.createElement('button');
      b.textContent = `Convert to ${to}`;
      b.onclick = () => {
        const out = convert(bytes, to);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([out as BlobPart]));
        a.download = f.name;
        a.click();
      };
      box.append(b);
    }
    const info = inspect(bytes);
    $('summary').textContent = summarize(info);
    $('hexdump').textContent = info.hexdump;
    $('result').hidden = false;
  } catch (e) {
    $('error').textContent = (e as Error).message;
  }
}

const input = $<HTMLInputElement>('file');
input.onchange = () => input.files?.[0] && handle(input.files[0]);
const drop = $('drop');
drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); e.dataTransfer?.files[0] && handle(e.dataTransfer.files[0]); };
