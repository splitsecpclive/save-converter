// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { keybindEditor } from '../src/keybinds';

const press = (code: string) => document.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }));

describe('keybind editor', () => {
  document.body.innerHTML = '<div id="host"></div><span id="hint"></span><button id="layout-remember"></button><button id="layout-apply"></button>';
  const host = document.getElementById('host')!;
  const hint = document.getElementById('hint')!;
  const editor = keybindEditor(host, hint);
  const slot = (s: string) => host.querySelector<HTMLButtonElement>(`[data-slot="${s}"]`)!;

  it('binds the next key and takes it off the action that had it', () => {
    editor.load([{ 42: 87, 43: 83 }, { 42: 38 }]);
    slot('0:43').click();
    press('KeyW');
    expect(editor.layout()![0]).toMatchObject({ 42: 0, 43: 87 });
    expect(hint.textContent).toContain('moved');
  });

  it('keeps waiting on a key the game cannot bind, and cancels on Esc', () => {
    editor.load([{ 42: 87 }, {}]);
    slot('0:42').click();
    press('Enter');
    expect(hint.textContent).toContain('cannot bind');
    press('Escape');
    press('KeyQ');
    expect(editor.layout()![0][42]).toBe(87);
  });

  it('remembers a layout and fills it into another save', () => {
    editor.load([{ 42: 73 }, {}]);
    document.getElementById('layout-remember')!.click();
    editor.load([{ 42: 87 }, {}]);
    document.getElementById('layout-apply')!.click();
    expect(editor.layout()![0][42]).toBe(73);
  });
});
