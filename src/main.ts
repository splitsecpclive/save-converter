import './style.css';
import {
  actionsFor, applyUnlocks, convert, decodeSave, encodePayload, filenameForProfile, inspect,
  outputVariant, parseSave, profileFromFilename, readProfileName, renameProfile, validateProfileName,
  type ParsedSave,
} from '@splitsecpclive/save-format';
import { readLayout, writeLayout } from './controls';
import { keybindEditor } from './keybinds';
import { renderSave } from './render';

let current: Uint8Array | null = null;
let currentName = '';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function download(bytes: Uint8Array, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes as BlobPart]));
  a.download = name;
  a.click();
}

const keys = keybindEditor($('keybinds'), $('keyhint'));

function advancedSummary(parsed: ParsedSave): string {
  const percent = (parsed.coverage * 100).toFixed(1);
  return `${parsed.container.nodes} sections located (${percent}% of the file), `
    + `${parsed.rawBytes.toLocaleString('en-US')} bytes kept verbatim where the meaning is not known yet.`;
}

async function handle(f: File) {
  $('error').textContent = '';
  for (const id of ['result', 'detected']) $(id).hidden = true;
  $('placeholder').hidden = false;
  $('placeholder-detected').hidden = false;
  for (const id of ['variant', 'profile', 'actions', 'cards', 'advsummary', 'strings', 'hexdump']) {
    $(id).replaceChildren();
  }
  $('unlockhint').textContent = '';
  current = null;
  keys.load(null);
  try {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const decoded = decodeSave(bytes);
    const v = decoded.variant;
    $('variant').textContent = v;
    current = bytes;
    currentName = f.name;
    const inside = readProfileName(decoded.payload);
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

    const parsed = parseSave(decoded.payload);
    renderSave($('cards'), parsed, decoded.payload);
    const layout = readLayout(decoded.payload);
    keys.load(layout);
    $('nobindings').hidden = !!layout;
    $('keyactions').hidden = !layout;

    const info = inspect(bytes, 6, parsed.sensitive);
    $('advsummary').textContent = advancedSummary(parsed)
      + ` Save version words ${info.versionWords.join('.')}; ${info.strings.length} readable strings.`;
    $('strings').textContent = info.strings.length
      ? info.strings.map((s) => `0x${s.offset.toString(16).padStart(6, '0')}  ${s.text}`).join('\n')
      : 'No readable strings found.';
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
  download(out, filenameForProfile(name));
};

$<HTMLButtonElement>('unlock').onclick = () => {
  const hint = $('unlockhint');
  if (!current) return;
  const plan = {
    story: $<HTMLInputElement>('unlock-story').checked,
    quickPlay: false,
    extras: $<HTMLInputElement>('unlock-extras').checked,
  };
  if (!plan.story && !plan.extras) {
    hint.textContent = 'Choose at least one option.';
    return;
  }
  try {
    const decoded = decodeSave(current);
    const result = applyUnlocks(decoded.payload, plan);
    const target = outputVariant(decoded.variant);
    download(encodePayload(decoded.variant, result.payload), currentName);
    hint.textContent = `${result.edits.length} values changed`
      + (target === decoded.variant ? '.' : `; Reloaded has no encoder, so the save is written as ${target}.`);
  } catch (e) {
    hint.textContent = (e as Error).message;
  }
};

$<HTMLButtonElement>('keys-download').onclick = () => {
  const layout = keys.layout();
  if (!current || !layout) return;
  const hint = $('keyhint');
  try {
    const decoded = decodeSave(current);
    download(encodePayload(decoded.variant, writeLayout(decoded.payload, layout)), currentName);
    const target = outputVariant(decoded.variant);
    hint.textContent = target === decoded.variant ? 'Saved.' : `Reloaded has no encoder, so the save is written as ${target}.`;
  } catch (e) {
    hint.textContent = (e as Error).message;
  }
};

const input = $<HTMLInputElement>('file');
input.onchange = () => input.files?.[0] && handle(input.files[0]);
const drop = $('drop');
drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  const file = e.dataTransfer?.files[0];
  if (file) handle(file);
};
