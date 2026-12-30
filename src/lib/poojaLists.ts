import { supabaseAdmin } from './supabase';
import { loadPoojas } from './poojas';
import { UNITS } from '../data/poojaMaterials';
import { POOJA_LISTS, type PoojaLine, type PoojaList } from '../data/poojaLists';

export interface AdminPoojaList extends PoojaList { edited: boolean; builtIn: boolean }
export type PublicPoojaList = Omit<PoojaList, 'lines'> & { lines: Omit<PoojaLine, 'check'>[] };

const BUILT_IN = new Map(POOJA_LISTS.map((p) => [p.id, { ...p, edited: false, builtIn: true } as AdminPoojaList]));

export const listFromRow = (r: any): AdminPoojaList => ({
  id: r.id, nameEn: r.name_en, nameMl: r.name_ml, lines: r.lines ?? [], published: r.is_published,
  edited: true, builtIn: BUILT_IN.has(r.id),
});

export async function loadPoojaLists(): Promise<{ lists: AdminPoojaList[]; error: string | null }> {
  const [{ data, error }, { poojas }] = await Promise.all([supabaseAdmin.from('pooja_lists').select('*'), loadPoojas()]);
  // Every pooja has a list under its current name; one added by an admin starts empty.
  const base = new Map(poojas.map(({ id, nameEn, nameMl }) => [id, {
    id, lines: [], published: false, edited: false, builtIn: false, ...BUILT_IN.get(id), nameEn, nameMl,
  } as AdminPoojaList]));
  if (error) {
    console.error('pooja_lists: using the built-in lists —', error.message);
    return { lists: [...base.values()], error: error.message };
  }
  for (const row of data ?? []) base.set(row.id, listFromRow(row));
  return { lists: [...base.values()].sort((a, b) => a.nameEn.localeCompare(b.nameEn)), error: null };
}

/**
 * Lists for the devotee page. The built-in poojas' lists always show, marked as drafts until
 * confirmed; other unpublished lists only when asked for. Internal notes stay on the server.
 */
export async function loadPublicPoojaLists(includeDrafts: boolean): Promise<PublicPoojaList[]> {
  const [{ lists }, { poojas }] = await Promise.all([loadPoojaLists(), loadPoojas()]);
  const hidden = new Set(poojas.filter((p) => !p.visible).map((p) => p.id));
  return lists.filter((p) => p.lines.length && !hidden.has(p.id) && (p.published || p.builtIn || includeDrafts)).map(({ id, nameEn, nameMl, published, lines }) => ({
    id, nameEn, nameMl, published,
    lines: lines.map(({ m, qty, unit, noteEn, noteMl }) => ({ m, qty, unit, noteEn, noteMl })),
  }));
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Validates an admin form body into a database row (without id). */
export function toListRow(body: any): { row?: Record<string, unknown>; error?: string } {
  const name_en = text(body?.nameEn, 150);
  const name_ml = text(body?.nameMl, 150);
  if (!name_en || !name_ml) return { error: 'Both the English and Malayalam names are required.' };
  if (!Array.isArray(body.lines) || body.lines.length > 500) return { error: 'Invalid list of materials.' };
  const seen = new Set<number>();
  const lines: PoojaLine[] = [];
  for (const l of body.lines) {
    if (!Number.isInteger(l?.m) || l.m < 1 || seen.has(l.m)) return { error: 'Invalid or repeated material.' };
    if (!UNITS.includes(l.unit)) return { error: `Choose a unit for item ${l.m}.` };
    const qty = text(l.qty, 7);
    if (qty && !/^(\d+\.?\d*|\.\d+)$/.test(qty)) return { error: `The quantity for item ${l.m} must be a number.` };
    seen.add(l.m);
    lines.push({ m: l.m, qty, unit: l.unit, noteEn: text(l.noteEn, 200), noteMl: text(l.noteMl, 200), check: text(l.check, 200) });
  }
  if (body.published === true && !lines.length) return { error: 'Add at least one material before showing this list to devotees.' };
  lines.sort((a, b) => a.m - b.m);
  return { row: { name_en, name_ml, lines, is_published: body.published === true, updated_at: new Date().toISOString() } };
}
