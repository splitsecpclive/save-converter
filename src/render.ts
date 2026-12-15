/**
 * DOM rendering for the decoded save.  Everything goes in through
 * `textContent`; no save data is ever interpreted as markup.
 */
import { keyLabel, type ParsedSave, type Stat } from '@splitsecpclive/save-format';
import { ACTIONS, joypadLabel } from './controls';
import { trackName } from './tracks';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className?: string, text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function section(host: HTMLElement, title: string): HTMLElement {
  const card = el('div', 'content-card');
  card.append(el('h3', undefined, title));
  host.append(card);
  return card;
}

function row(label: string, value: string, guess = false): HTMLElement {
  const p = el('p', 'row');
  p.append(el('span', 'row-label', label));
  const v = el('span', 'row-value', value);
  if (guess) v.append(' ', el('span', 'guess', 'guess'));
  p.append(v);
  return p;
}

function human(name: string): string {
  if (/^#/.test(name)) return name;
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

function num(value: number | null): string {
  return value === null ? '—' : value.toLocaleString('en-US');
}

function duration(seconds: number | null): string {
  if (seconds === null) return '—';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h) return `${h}h ${m}m ${r}s`;
  if (m) return `${m}m ${r}s`;
  return `${r}s`;
}

function statValue(stat: Stat): { text: string; guess: boolean } {
  if (stat.value === null) return { text: 'not set', guess: false };
  if (/^PlayTime/.test(stat.name)) return { text: duration(stat.value), guess: true };
  if (stat.name === 'DistanceDriven') return { text: num(stat.value), guess: true };
  return { text: num(stat.value), guess: !!stat.guess };
}

function progress(host: HTMLElement, p: ParsedSave): void {
  const card = section(host, 'Progress');
  const s = p.season;
  const summary = el('p', 'headline');
  summary.textContent = `${s.completedEvents} of ${s.totalEvents} season events completed`;
  card.append(summary);

  const grid = el('div', 'episodes');
  for (const e of s.episodes) {
    const box = el('div', e.playedEvents ? 'episode done' : 'episode');
    box.append(el('span', 'episode-name', String(e.index + 1).padStart(2, '0')));
    const stars = el('span', 'stars');
    for (let i = 0; i < e.events.length; i++) {
      stars.append(el('span', i < e.playedEvents ? 'star done' : 'star', i < e.playedEvents ? '●' : '○'));
    }
    box.append(stars);
    box.title = `Episode ${e.index + 1}: ${e.playedEvents}/${e.events.length} events played` +
      (e.playOrder ? `, played #${e.playOrder + 1}` : '');
    grid.append(box);
  }
  card.append(grid);

  const quick = el('div', 'facts');
  const flaggedTracks = s.quickPlayTracks.filter((t) => t.flagged).length;
  const flaggedModes = s.quickPlayGameModes.filter((m) => m.flagged).length;
  quick.append(row('Quick play tracks', `${num(s.quickPlayTracks.length)} (${num(flaggedTracks)} flagged new)`));
  quick.append(row('Quick play modes', `${num(s.quickPlayGameModes.length)} (${num(flaggedModes)} flagged new)`));
  const flags = s.progFlags.map((f) => `${human(f.name)}=${f.value ? 'yes' : 'no'}`).join(', ');
  if (flags) quick.append(row('Progress flags', flags));
  quick.append(row('Championship table', `${num(s.championship.tableBytes)} bytes (not decoded)`));
  card.append(quick);

  if (s.quickPlayTracks.length || s.quickPlayGameModes.length) {
    const det = el('details');
    det.append(el('summary', undefined, 'Track and mode flags'));
    if (s.quickPlayTracks.length) {
      det.append(el('p', 'muted', 'Tracks (highlighted = flagged new)'));
      const chips = el('div', 'chips');
      for (const t of s.quickPlayTracks) {
        const chip = el('span', t.flagged ? 'chip on' : 'chip', trackName(t.name));
        chip.title = t.name;
        chips.append(chip);
      }
      det.append(chips);
    }
    if (s.quickPlayGameModes.length) {
      det.append(el('p', 'muted', 'Game modes (highlighted = flagged new)'));
      const chips = el('div', 'chips');
      for (const m of s.quickPlayGameModes) chips.append(el('span', m.flagged ? 'chip on' : 'chip', m.name));
      det.append(chips);
    }
    for (const p of s.playedGameModes) {
      const played = p.modes.filter((m) => m.played);
      det.append(el('p', 'muted', `Player ${p.player + 1}: ${played.length} modes played`));
      if (played.length) {
        const chips = el('div', 'chips');
        for (const m of played) chips.append(el('span', 'chip on', m.name));
        det.append(chips);
      }
    }
    card.append(det);
  }

  if (p.quickRace.reminders.length) {
    const det = el('details');
    det.append(el('summary', undefined, 'Quick race reminders'));
    const list = el('div', 'facts');
    for (const r of p.quickRace.reminders) list.append(row(human(r.name), num(r.value)));
    det.append(list);
    card.append(det);
  }

  const played = s.episodes.filter((e) => e.playedEvents);
  if (played.length) {
    const last = played[played.length - 1];
    const stats = el('details');
    stats.append(el('summary', undefined, `Last played episode (${last.index + 1}) stats`));
    const list = el('div', 'facts');
    for (const st of last.stats) {
      const v = statValue(st);
      list.append(row(human(st.name), v.text, v.guess));
    }
    stats.append(list);
    card.append(stats);
  }
}

function statsCard(host: HTMLElement, p: ParsedSave): void {
  const card = section(host, 'Stats');
  const wrap = el('div', 'stats-grid');
  const column = (title: string, list: Stat[]) => {
    const col = el('div', 'stats-col');
    col.append(el('h4', undefined, title));
    if (!list.length) {
      col.append(el('p', 'muted', 'No data in this save.'));
      return col;
    }
    for (const st of list) {
      const v = statValue(st);
      col.append(row(human(st.name), v.text, v.guess));
    }
    return col;
  };
  wrap.append(column('Total', p.stats.total), column('Best', p.stats.best));
  card.append(wrap);
  card.append(el('p', 'muted', 'Totals are stored as value + 1,000,000,000; “not set” means the game has no record yet.'));

  const extra = el('div', 'facts');
  if (p.stats.takedowns !== null) extra.append(row('Takedowns', num(p.stats.takedowns)));
  if (p.stats.hudSlowMoFlags !== null) {
    extra.append(row('HUD slow-mo flags', `0x${(p.stats.hudSlowMoFlags >>> 0).toString(16).padStart(4, '0')}`));
  }
  if (p.stats.hasPlayedTutorial !== null) {
    extra.append(row('Tutorial played', p.stats.hasPlayedTutorial ? 'yes' : 'no'));
  }
  if (extra.childElementCount) card.append(extra);

  if (p.stats.tutorial.length) {
    const det = el('details');
    det.append(el('summary', undefined, 'Tutorial videos already shown'));
    const list = el('div', 'facts');
    for (const t of p.stats.tutorial) list.append(row(human(t.name), t.shown ? 'shown' : 'not shown'));
    det.append(list);
    card.append(det);
  }
}

function garageCard(host: HTMLElement, p: ParsedSave): void {
  const card = section(host, 'Garage and unlocks');
  const fav = p.garage.favouriteVehicles.filter(Boolean) as string[];
  if (fav.length) card.append(row('Favourite vehicle', fav.join(', ')));
  const painted = p.garage.cars.filter((c) => c.palette > 0);
  card.append(row('Cars with saved paint', `${num(painted.length)} of ${num(p.garage.cars.length)}`));
  if (painted.length) {
    const list = el('ul', 'paint-list');
    for (const c of painted.slice(0, 12)) {
      list.append(el('li', undefined, `${c.name ?? `car ${c.hash.toString(16)}`} — palette ${c.palette}`));
    }
    card.append(list);
  }
  const unlocked = p.unlockables;
  if (unlocked.flags.length) {
    card.append(row('Unlock flags', `${num(unlocked.unlocked)} of ${num(unlocked.flags.length)} set`));
    const chips = el('div', 'chips');
    for (const f of unlocked.flags) chips.append(el('span', f.unlocked ? 'chip on' : 'chip', human(f.name)));
    card.append(chips);
  }
  card.append(row('Decal data', p.decals.hasPureSave === null ? 'absent' : `present, pure save = ${p.decals.hasPureSave ? 'yes' : 'no'}`));
}

interface Page {
  title: string;
  joypad: boolean;
  /** Per action, in the game's order: name, key and joypad input. */
  rows: [string, string, string][];
}

/**
 * The stored binding sets as the pages of the game's Controls screen.  A set
 * with joypad inputs holds Keyboard 0 and Joypad 0, one without is Keyboard 1;
 * identical sets are shown once.
 */
function pages(configs: ParsedSave['controls']['configs']): Page[] {
  const out: Page[] = [];
  const seen = new Set<string>();
  for (const config of configs) {
    let joypad = false;
    const rows: Page['rows'] = ACTIONS.map((action) => {
      const b = config.bindings.find((x) => x.action === action.id);
      const pad = b ? joypadLabel(b) : null;
      if (pad) joypad = true;
      return [action.name, b?.input ? keyLabel(b.input) : '—', pad ?? '—'];
    });
    const content = JSON.stringify(rows);
    if (seen.has(content)) continue;
    seen.add(content);
    const title = joypad ? 'Keyboard 0 and Joypad 0' : 'Keyboard 1';
    const copies = out.filter((p) => p.joypad === joypad).length;
    out.push({ title: copies ? `${title} (copy ${copies + 1})` : title, joypad, rows });
  }
  return out.sort((a, b) => Number(b.joypad) - Number(a.joypad));
}

function controlsCard(host: HTMLElement, p: ParsedSave): void {
  const card = section(host, 'Controls');
  card.append(row('Controller preset', p.settings.controlVariation ?? 'unknown'));

  const list = pages(p.controls.configs);
  if (!list.length) {
    card.append(el('p', 'muted', 'No bindings are stored in this save yet: the game is using its defaults.'));
    return;
  }
  for (const page of list) {
    const det = el('details');
    det.append(el('summary', undefined, page.title));
    const table = el('table', 'bindings');
    const head = el('tr');
    head.append(el('th', undefined, 'Action'), el('th', undefined, 'Key'));
    if (page.joypad) head.append(el('th', undefined, 'Gamepad'));
    table.append(head);
    for (const [action, key, pad] of page.rows) {
      const tr = el('tr');
      tr.append(el('td', undefined, action), el('td', undefined, key));
      if (page.joypad) tr.append(el('td', undefined, pad));
      table.append(tr);
    }
    det.append(table);
    card.append(det);
  }
}

function onlineCard(host: HTMLElement, p: ParsedSave): void {
  const o = p.online;
  if (o.version === null && !o.loginPresent && !o.passwordPresent) return;
  const card = section(host, 'Online');
  if (o.raceForm !== null) card.append(row('Race form points', num(o.raceForm)));
  if (o.raceFormGuide !== null) card.append(row('Race form guide', num(o.raceFormGuide)));
  if (o.raceStartedMarker !== null) card.append(row('Race in progress marker', o.raceStartedMarker ? 'set' : 'clear'));
  if (o.numDisconnects !== null) card.append(row('Disconnects', num(o.numDisconnects)));
  card.append(row('Account login', o.loginPresent ? 'stored (hidden)' : 'not set'));
  card.append(row('Account password', o.passwordPresent ? 'stored (hidden)' : 'not set'));
  card.append(el('p', 'muted', 'Credentials in the save are never shown or included in anything you copy from this page.'));
}

export function renderSave(host: HTMLElement, p: ParsedSave): void {
  host.replaceChildren();
  progress(host, p);
  statsCard(host, p);
  garageCard(host, p);
  controlsCard(host, p);
  onlineCard(host, p);
}
