'use strict';
/*
 * Log the game's own save serializer calls.
 *
 * Split/Second has no ASLR and a fixed image base (0x400000), so the address of
 * cSeasonDirector::SerialiseToSavefile is stable.  That function is called for
 * every save and receives the Oats::cSerialiseBIN object; its vtable gives us
 * the live write methods, which we then hook.  Every field the game writes is
 * reported with its name, the raw argument and the caller's return address.
 *
 * First save: the hooks are installed part-way through, so the capture starts
 * at the season section.  Trigger a second save to capture the whole file.
 */

const IMAGE_BASE = 0x400000;
const SEASON_SAVE = 0x774470; // cSeasonDirector::SerialiseToSavefile

const mod = Process.getModuleByName('SplitSecond.exe');
const base = mod.base;
const seasonSave = base.add(SEASON_SAVE - IMAGE_BASE);

send({ ev: 'module', name: mod.name, base: base.toString(), size: mod.size });

let installed = false;
let vtable = null;
const hooked = new Set();

function safeCString(p) {
  try {
    if (p.isNull() || p.compare(0x10000) < 0) return null;
    const s = p.readCString();
    if (!s || s.length > 120) return null;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 0x20 || c > 0x7e) return null;
    }
    return s;
  } catch (e) {
    return null;
  }
}

function returnAddr(ctx) {
  try { return this.returnAddress.toString(); } catch (e) {}
  try { return Thread.backtrace(ctx, Backtracer.ACCURATE)[0].toString(); } catch (e) {}
  return null;
}

function readAt(p, how) {
  try {
    if (p.isNull()) return null;
    if (how === 'u8') return p.readU8();
    if (how === 's32') return p.readS32();
    if (how === 'u32') return p.readU32();
    if (how === 'f32') return p.readFloat();
    if (how === 'f64') return p.readDouble();
  } catch (e) {}
  return null;
}

function hookSlot(off, kind) {
  let fn;
  try { fn = vtable.add(off).readPointer(); } catch (e) { return; }
  const key = fn.toString();
  send({ ev: 'slot', off: '0x' + off.toString(16), kind, fn: key });
  if (fn.isNull() || hooked.has(key)) return;
  hooked.add(key);
  Interceptor.attach(fn, {
    onEnter(args) {
      const name = safeCString(args[0]);
      const p = args[1];
      const rec = {
        ev: 'field',
        slot: '0x' + off.toString(16),
        kind,
        name,
        arg1: p ? p.toString() : null,
        ret: returnAddr(this.context),
      };
      if (kind === 'bool') {
        rec.v = readAt(p, 'u8');
      } else if (kind === 'int') {
        rec.v = readAt(p, 's32');
        rec.u = readAt(p, 'u32');
        rec.f = readAt(p, 'f32');
        rec.raw = p ? p.toString() : null;
      } else if (kind === 'float') {
        rec.f = readAt(p, 'f32');
        rec.v = readAt(p, 's32');
      } else if (kind === 'double') {
        rec.d = readAt(p, 'f64');
      } else if (kind === 'string') {
        rec.str = safeCString(p);
        try { rec.str2 = safeCString(p.readPointer()); } catch (e) {}
      }
      send(rec);
    },
  });
}

Interceptor.attach(seasonSave, {
  onEnter(args) {
    const ctx = this.context;
    const ser = ctx.esp.add(4).readPointer(); // __thiscall, `ret 4`
    send({ ev: 'season-save', ser: ser.toString(), thisPtr: ctx.ecx.toString() });
    if (installed) return;
    installed = true;
    vtable = ser.readPointer();
    send({ ev: 'vtable', vtable: vtable.toString() });
    // Offsets confirmed from the serialise code in the executable.
    hookSlot(0x0c, 'begin');   // BeginObject(name, bool)
    hookSlot(0x10, 'end');     // EndObject(name)
    hookSlot(0x9c, 'bool');
    hookSlot(0xa4, 'float');
    hookSlot(0xb0, 'int');
    hookSlot(0xb4, 'int');
    hookSlot(0x28, 'string');
    hookSlot(0x30, 'string');
    hookSlot(0xd4, 'string');
    send({ ev: 'ready' });
  },
});
