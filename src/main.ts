import './style.css';
import { detect, profileFromFilename } from './format/detect';
import { actionsFor, convert } from './convert';
import { inspect, summarize } from './inspect';
import { filenameForProfile } from './format/detect';
import { readProfileName, renameProfile, validateProfileName } from './format/profile';

let current: Uint8Array | null = null;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function handle(f: File) {
  $('error').textContent = '';
  for (const id of ['result', 'detected']) $(id).hidden = true;
  $('placeholder').hidden = false;
  $('placeholder-detected').hidden = false;
  for (const id of ['variant', 'profile', 'summary', 'hexdump', 'actions']) $(id).replaceChildren();
  try {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const v = detect(bytes);
    $('variant').textContent = v;
    current = bytes;
    const inside = readProfileName(bytes);
    $<HTMLInputElement>('newname').value = inside;
    $('profile').textContent = `${inside} (in file)` + (profileFromFilename(f.name) === inside ? '' : `; filename says ${profileFromFilename(f.name) ?? 'nothing usable'}`);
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
    for (const id of ['result', 'detected']) $(id).hidden = false;
    for (const id of ['placeholder', 'placeholder-detected']) $(id).hidden = true;
  } catch (e) {
    $('error').textContent = (e as Error).message;
  }
}

$<HTMLFormElement>('rename').onsubmit = (e) => {
  e.preventDefault();
  const name = $<HTMLInputElement>('newname').value;
  const bad = validateProfileName(name);
  $('renamehint').textContent = bad ?? '';
  if (bad || !current) return;
  const out = renameProfile(current, name);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([out as BlobPart]));
  a.download = filenameForProfile(name);
  a.click();
};

const input = $<HTMLInputElement>('file');
input.onchange = () => input.files?.[0] && handle(input.files[0]);
const drop = $('drop');
drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); e.dataTransfer?.files[0] && handle(e.dataTransfer.files[0]); };
