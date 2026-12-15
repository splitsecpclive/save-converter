/**
 * DOM rendering for the decoded save.  Everything goes in through
 * `textContent`; no save data is ever interpreted as markup.
 */
import { keyLabel, type ParsedSave, type Stat } from '@splitsecpclive/save-format';
import { ACTIONS, joypadLabel } from './controls';
import { DECALS } from './decalnames';
import { bestResults, hasPlace, place, unlockedDecals } from './results';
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

function table(headers: string[], rows: string[][]): HTMLElement {
  const wrap = el('div', 'scroll');
  const t = el('table', 'bindings');
  wrap.append(t);
  const head = el('tr');
  for (const h of headers) head.append(el('th', undefined, h));
  t.append(head);
  for (const r of rows) {
    const tr = el('tr');
    for (const c of r) tr.append(el('td', undefined, c));
    t.append(tr);
  }
  return wrap;
}

const driver = (player: number): string => (player === 0 ? 'You' : `Rival ${player}`);

function resultsCard(host: HTMLElement, p: ParsedSave): void {
  const s = p.season;
  const card = section(host, 'Season results');
  const rows: string[][] = [];
  for (const e of s.episodes) {
    if (!e.events.some((x) => x.played || hasPlace(x.position))) continue;
    const cells = e.events.map((x) => {
      if (!hasPlace(x.position)) return x.played ? 'played' : '—';
      return x.score > 0 ? `${place(x.position)} · ${x.score.toLocaleString('en-US')} pts` : place(x.position);
    });
    const order = e.playOrder >= 0 && e.playOrder < 100 ? `${e.playOrder + 1}` : '—';
    rows.push([`Episode ${e.index + 1}`, order, ...cells.slice(0, 5), cells[5] ?? '—']);
  }
  if (rows.length) {
    card.append(table(['Episode', 'Played as', 'Event 1', 'Event 2', 'Event 3', 'Event 4', 'Event 5', 'Elite Race'], rows));
    card.append(el('p', 'muted',
      'The place in each event is the best one so far. Points events show the best score. The sixth event of an episode is its Elite Race.'));
  } else {
    card.append(el('p', 'muted', 'No season events have a result yet.'));
  }
  const facts = el('div', 'facts');
  const recent = s.lastPositions.filter(hasPlace).map(place);
  facts.append(row('Recent finishing places', recent.length ? `${recent.join(', ')} (newest first)` : '—'));
  facts.append(row('Difficulty modifiers',
    `race ${s.dcb.race.toFixed(2)}, air strike and revenge ${s.dcb.chopper.toFixed(2)}, survival ${s.dcb.nemesis.toFixed(2)}, detonator ${s.dcb.timeTrial.toFixed(2)}`, true));
  card.append(facts);
}

function championshipCard(host: HTMLElement, p: ParsedSave): void {
  const c = p.season.championship;
  const standings = [...c.leaderboard].sort((a, b) => b.points - a.points);
  const tableRows = c.table.length ? Array.from({ length: 12 }, (_, i) => i).filter((i) => c.table.some((r) => r.episodes[i] !== null)) : [];
  if (!standings.some((r) => r.points) && !tableRows.length) return;
  const card = section(host, 'Championship');
  const before = new Map(c.oldLeaderboard.map((r) => [r.playerIndex, r.points]));
  card.append(table(['Standing', 'Driver', 'Points', 'Before the last round'],
    standings.map((r, i) => [String(i + 1), driver(r.playerIndex), String(r.points), String(before.get(r.playerIndex) ?? '—')])));
  if (tableRows.length) {
    const byPlayer = [...c.table].sort((a, b) => a.player - b.player);
    card.append(el('p', 'muted', 'Places in each Elite Race'));
    card.append(table(['Episode', ...byPlayer.map((r) => driver(r.player))],
      tableRows.map((i) => [`Episode ${i + 1}`, ...byPlayer.map((r) => (r.episodes[i] === null ? '—' : place(r.episodes[i] as number)))])));
  }
  card.append(el('p', 'muted',
    'A round gives 8 points for 1st down to 1 point for 8th. Only the top three of an Elite Race qualify: lower places are kept as a result but score nothing and pay no credits.'));
}

function bestCard(host: HTMLElement, p: ParsedSave): void {
  const results = bestResults(p.trackRecords.records);
  if (!results.length) return;
  const card = section(host, 'Best results');
  card.append(table(['Record', 'Best', 'Kind', 'Track and mode id'],
    results.map((r) => [`#${r.slot + 1}`, r.text, r.kind, String(r.id)])));
  card.append(el('p', 'muted',
    'The game files each best result under an id for its track and mode. The ids are shown as they are because their names are not known yet.'));
}

function decalsCard(host: HTMLElement, p: ParsedSave, payload: Uint8Array): void {
  const earned = new Set(unlockedDecals(payload, p));
  const card = section(host, 'Decals');
  card.append(el('p', 'headline', `${earned.size} of ${DECALS.length} decals earned`));
  const chips = el('div', 'chips');
  DECALS.forEach((d, i) => {
    const chip = el('span', earned.has(i + 1) ? 'chip on' : 'chip', d.name);
    chip.title = d.condition;
    chips.append(chip);
  });
  card.append(chips);
  card.append(el('p', 'muted',
    'Hover a decal for how it is earned. "Have We Met Before?" is for players who have played Pure, and "Completionist" needs every other decal.'));
}

export function renderSave(host: HTMLElement, p: ParsedSave, payload: Uint8Array): void {
  host.replaceChildren();
  progress(host, p);
  resultsCard(host, p);
  championshipCard(host, p);
  bestCard(host, p);
  decalsCard(host, p, payload);
  statsCard(host, p);
  garageCard(host, p);
  controlsCard(host, p);
  onlineCard(host, p);
}
