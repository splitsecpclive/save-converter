/**
 * The save names tracks by level and subtrack; these are the names the game's
 * menus use (from the community server's lobby track table). Levels without a
 * known menu name keep their internal one.
 */
const TRACKS: Record<string, string> = {
  airport_test_03a: 'Airport Terminal',
  docksa: 'Dry Docks',
  docksb: 'Ferry Wharf',
  docksc: 'Port Bridge',
  downtowna: 'Downtown Central',
  downtownb: 'Expressway',
  downtownc: 'Construction Site',
  powerplanta: 'Power Plant',
  powerplantb: 'Storm Drain',
  graveyarda: 'Canyon',
  graveyardb: 'Airplane Graveyard',
  nem_downtowna: 'Downtown Circuit',
  nem_storma: 'Storm Drain Speedway',
  nem_warehousea: 'Warehouse Strip',
  nem_graveyarda: 'Desert Run',
};

export const trackName = (internal: string): string => TRACKS[internal.toLowerCase()] ?? internal;
