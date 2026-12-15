/** The keyboard binding editor: click a key, then press the one you want. */
import { keyLabel } from '@splitsecpclive/save-format';
import { ACTIONS, duplicateKeys, keyCodeFor, type Layout } from './controls';

const STORAGE = 'splitsecond-layout';

export interface KeybindEditor {
  /** Shows the layout of a freshly loaded save, or the "no bindings" note. */
  load(layout: Layout | null): void;
  layout(): Layout | null;
}

const copy = (l: Layout): Layout => [{ ...l[0] }, { ...l[1] }];

function stored(): Layout | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as unknown;
    return Array.isArray(value) && value.length === 2 ? (value as Layout) : null;
  } catch {
    return null;
  }
}

export function keybindEditor(host: HTMLElement, hint: HTMLElement): KeybindEditor {
  let layout: Layout | null = null;
  let waiting: { keyboard: 0 | 1; action: number } | null = null;

  function button(text: string, onclick: () => void, className = ''): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.className = className;
    b.onclick = onclick;
    return b;
  }

  function draw(): void {
    host.replaceChildren();
    if (!layout) return;
    const duplicates = duplicateKeys(layout);
    const table = document.createElement('table');
    table.className = 'bindings keybinds';
    const head = table.insertRow();
    for (const title of ['Action', 'Keyboard 0', 'Keyboard 1']) {
      head.append(Object.assign(document.createElement('th'), { textContent: title }));
    }
    for (const action of ACTIONS) {
      const tr = table.insertRow();
      tr.insertCell().textContent = action.name;
      for (const keyboard of [0, 1] as const) {
        const cell = tr.insertCell();
        const key = layout[keyboard][action.id] ?? 0;
        const active = waiting?.keyboard === keyboard && waiting.action === action.id;
        const bind = button(active ? 'Press a key…' : key ? keyLabel(key) : '—', () => {
          waiting = { keyboard, action: action.id };
          hint.textContent = 'Press the key to bind, or Esc to cancel.';
          draw();
        }, duplicates.includes(key) ? 'key clash' : 'key');
        bind.dataset.slot = `${keyboard}:${action.id}`;
        cell.append(bind);
        const clear = button('×', () => {
          layout![keyboard][action.id] = 0;
          waiting = null;
          hint.textContent = '';
          draw();
        }, 'clear');
        clear.title = `Unbind ${action.name} on Keyboard ${keyboard}`;
        cell.append(clear);
      }
    }
    host.append(table);
    if (waiting) host.querySelector<HTMLButtonElement>(`[data-slot="${waiting.keyboard}:${waiting.action}"]`)?.focus();
  }

  document.addEventListener('keydown', (e) => {
    if (!waiting || !layout) return;
    e.preventDefault();
    if (e.code === 'Escape') {
      waiting = null;
      hint.textContent = '';
      draw();
      return;
    }
    const key = keyCodeFor(e.code);
    if (key === null) {
      hint.textContent = 'The game cannot bind that key. Try another, or press Esc to cancel.';
      return;
    }
    // Like the game, move the key off whatever else was using it.
    let moved = false;
    for (const map of layout) {
      for (const id of Object.keys(map)) {
        if (map[Number(id)] === key) {
          map[Number(id)] = 0;
          moved = true;
        }
      }
    }
    layout[waiting.keyboard][waiting.action] = key;
    waiting = null;
    hint.textContent = moved ? `${keyLabel(key)} was moved from its previous action.` : '';
    draw();
  });
  // A focused button would otherwise "click" itself when Space is released.
  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && host.contains(e.target as Node)) e.preventDefault();
  });

  document.getElementById('layout-remember')!.onclick = () => {
    if (!layout) return;
    localStorage.setItem(STORAGE, JSON.stringify(layout));
    hint.textContent = 'Remembered in this browser.';
  };
  document.getElementById('layout-apply')!.onclick = () => {
    const mine = stored();
    if (!mine) {
      hint.textContent = 'No layout remembered in this browser yet.';
      return;
    }
    layout = copy(mine);
    waiting = null;
    hint.textContent = 'Your layout is filled in. Download the save to keep it.';
    draw();
  };

  return {
    load(next) {
      layout = next && copy(next);
      waiting = null;
      hint.textContent = '';
      draw();
    },
    layout: () => layout,
  };
}
