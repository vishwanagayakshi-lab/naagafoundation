// Built-in pooja lists. Lists saved in /admin/pooja-lists live in the `pooja_lists`
// table and replace a built-in one with the same id (see src/lib/poojaLists.ts).
import type { Unit } from './poojaMaterials';
import { POOJAS } from './poojas';

export interface PoojaLine {
  /** Material id. */
  m: number;
  /** Digits only, e.g. "2" or "0.5"; empty when no amount applies. */
  qty: string;
  unit: Unit;
  noteEn: string;
  noteMl: string;
  /** Internal: what is still to be confirmed. Never sent to the public page. */
  check: string;
}
export interface PoojaList { id: string; nameEn: string; nameMl: string; lines: PoojaLine[]; published: boolean }

type Row = [number, number | '', Unit, string?, string?, string?];
const lines = (rows: Row[]): PoojaLine[] =>
  rows.map(([m, qty, unit, noteEn = '', noteMl = '', check = '']) => ({ m, qty: String(qty), unit, noteEn, noteMl, check }));

// A real filled-in sheet (its pooja was not named). The starter lists below take their
// quantities from it. The internal notes mark what could not be read with certainty.
const REFERENCE = new Map(lines([
  [1, 2, 'kg'], [2, 2, 'kg'], [3, 4, 'packet'], [4, 4, 'packet'], [5, 0.5, 'kg'], [6, 3, 'kg'], [7, 4, 'handful'],
  [8, 100, 'g'], [9, 100, 'g'], [10, 50, 'g'], [11, 10, 'bundle'], [12, 3, 'packet'],
  [13, 8, 'packet', '', '', 'A small triangle mark is written beside camphor. What does it mean?'],
  [14, 2, 'l'], [15, 3, 'l'], [16, 250, 'g'],
  [17, 10, 'l', '5 litres each time, two times', '5 ലിറ്റർ വീതം, രണ്ടു തവണ'],
  [18, 1, 'nos'], [19, 2, 'packet'], [21, 1, 'kg'], [23, 100, 'g'], [24, 2, 'kg'], [25, 2, 'kg'], [28, 3, 'nos'],
  [29, 2, 'box', 'Cone type', 'കോൺ രൂപത്തിലുള്ളത്'], [30, 1, 'box'], [32, 40, 'nos'], [33, 7, 'nos'],
  [34, '', 'nos', '', '', 'Quantity starts with "1"; the word after it is not clear'],
  [35, 8, 'nos'], [36, 8, 'nos'], [37, 1, 'hand'], [38, 1, 'kg'], [47, 1, 'nos'], [48, 7, 'kg'],
  [49, 15, 'nos', 'Husk of 15 coconuts', '15 തേങ്ങയുടെ ചകിരി'],
  [51, 200, 'g'], [52, 200, 'g'], [53, 200, 'g'], [54, 50, 'g'], [55, 0.5, 'kg'],
  [56, 2, 'handful', '', '', 'Read as 2; could be 8'],
  [58, 3, 'bundle'], [59, 3, 'bundle'], [61, 10, 'bundle'], [62, 1, 'bundle'], [63, 1, 'bundle'], [66, 3, 'bundle'],
  [77, 100, 'g'], [83, 10, 'nos'], [84, '', 'l', 'A little of each', 'കുറച്ച് വീതം'], [85, 1, 'l'],
  [95, 5, 'nos', 'Grass mat', 'പുല്ലുപായ'], [96, 21, 'nos'],
  [97, 1, 'pan', 'Sand or stone dust', 'മണൽ അല്ലെങ്കിൽ പാറപ്പൊടി', 'Confirm the reading "പാറപ്പൊടി"'],
  [104, 11, 'nos'], [107, '', 'set'], [108, '', 'set'], [109, 2, 'nos'], [110, '', 'nos', 'Gas stove', 'ഗ്യാസ്'],
  [111, 20, 'nos'], [113, 5, 'nos', 'At least 5', 'കുറഞ്ഞത് 5 എണ്ണം'],
  [127, 1, 'nos'], [128, 8, 'nos'], [129, 1, 'nos'],
  [130, 2, 'nos', 'Cotton, 1 metre each', 'കോട്ടൺ, 1 മീറ്റർ വീതം', 'Written "1 m – 2"; read as two pieces of 1 metre'],
  [131, 1, 'metre', 'Cotton', 'കോട്ടൺ'], [149, 21, 'nos'], [151, 4, 'nos'],
  // Back of the sheet: flowers (43) and garlands (44)
  [152, 4, 'kg'], [153, 10, 'nos'], [154, 2, 'kg'], [155, 2, 'kg'], [156, 10, 'mulam'], [157, 5, 'nos'], [158, 5, 'nos'],
]).map((l) => [l.m, l]));

// Items every starter list has, and the ones for the homakundam and fire.
const BASIC = [1, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 24, 25, 28, 32, 33, 35, 36, 37, 104, 107, 108, 113, 128, 149, 154, 157];
const FIRE = [47, 48, 49, 51, 83, 96, 97];
const HOMAM = [...BASIC, ...FIRE];

/** Starter list: `items` come from the reference sheet; `suggested` are not on it, so they have no quantity and a note. */
const starter = (items: number[], suggested: [number, Unit][] = []): PoojaLine[] => [
  ...items.map((m) => {
    const line = REFERENCE.get(m);
    if (!line) throw new Error(`Material ${m} is not on the reference sheet`);
    return { ...line };
  }),
  ...lines(suggested.map(([m, unit]): Row => [m, '', unit, '', '', 'Suggested; not on the filled sheet. Confirm the item and quantity'])),
].sort((x, y) => x.m - y.m);

// Examples to edit, not confirmed lists: all stay drafts until the Kovilakam has checked them.
const STARTERS: Record<string, PoojaLine[]> = {
  'thamboola-prasnam': starter([6, 8, 9, 10, 11, 12, 13, 14, 32, 33, 34, 35, 36, 104, 113, 149, 154]),
  'ganapathi-homam': starter([...HOMAM, 21, 38], [[20, 'kg'], [40, 'nos'], [41, 'nos'], [98, 'bundle']]),
  'sudarshana-homam': starter([...HOMAM, 54, 63, 130, 152, 153]),
  'jwalamukhi-homam': starter([...HOMAM, 131, 155]),
  'bagalamukhi-homam': starter([...HOMAM, 54, 130]),
  'bhadrakali-homam': starter([...HOMAM, 52, 53, 131, 155]),
  'maha-chamundi-homam': starter([...HOMAM, 131, 153, 155, 156]),
  'panjastra-homam': starter([...HOMAM, 63, 130, 152, 153]),
  'avahana-dahana-homam': starter([...HOMAM, 52, 54, 66], [[138, 'nos'], [140, 'nos']]),
  'aavahanam-homam': starter([...HOMAM, 153, 155], [[93, 'bundle'], [140, 'nos']]),
  'mrityunjaya-homam': starter([...HOMAM, 58, 66, 85], [[98, 'bundle']]),
  'shiva-vaishnava-shaktheya-homam': starter([...HOMAM, 38, 58, 63, 66, 85, 130, 131, 152, 153, 155, 156], [[98, 'bundle'], [140, 'nos']]),
  'sukrutha-homam': starter([...HOMAM, 58, 152]),
  'pitru-shanti-homam': starter([...HOMAM, 85, 152], [[57, 'nos']]),
  'pancha-kosha-pindam': starter([6, 7, 8, 11, 13, 14, 15, 16, 17, 25, 32, 33, 35, 37, 51, 85, 113, 128, 149, 152], [[57, 'nos']]),
  'kula-deiva-pooja': starter([...BASIC, 152], [[44, 'nos']]),
  'home-pooja': starter([...HOMAM, 109, 110], [[93, 'bundle']]),
  'griha-pravesham': starter([...HOMAM, 109, 110], [[76, 'set'], [90, 'set'], [93, 'bundle'], [140, 'nos']]),
};

export const POOJA_LISTS: PoojaList[] = POOJAS.map(({ id, nameEn, nameMl }) => ({
  id, nameEn, nameMl, lines: STARTERS[id] ?? [], published: false,
}));
