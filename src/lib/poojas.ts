import { supabaseAdmin } from './supabase';
import { POOJAS, POOJA_GROUPS, type Pooja } from '../data/poojas';

export interface AdminPooja extends Pooja {
  visible: boolean;
  /** Name on the temple's request form; null when the form does not list this pooja. */
  requestName: string | null;
  /** Has a saved row in the database. */
  edited: boolean;
  /** One of the original poojas (can be restored, not deleted). */
  builtIn: boolean;
}

const BUILT_IN = new Map(POOJAS.map((p) =>
  [p.id, { ...p, visible: true, requestName: p.nameEn, edited: false, builtIn: true } as AdminPooja]));
export const builtInPooja = (id: string) => BUILT_IN.get(id) ?? null;

export function poojaFromRow(r: any): AdminPooja {
  const base = BUILT_IN.get(r.id);
  return {
    id: r.id, group: r.group_id, nameEn: r.name_en, nameMl: r.name_ml, descEn: r.desc_en, descMl: r.desc_ml,
    page: base?.page, visible: r.is_visible, requestName: base?.requestName ?? null, edited: true, builtIn: !!base,
  };
}

/** Built-in poojas with the admin's edits laid over them, then the added ones. */
export async function loadPoojas(): Promise<{ poojas: AdminPooja[]; error: string | null }> {
  const { data, error } = await supabaseAdmin.from('poojas').select('*').order('created_at');
  if (error) {
    console.error('poojas: using the built-in poojas —', error.message);
    return { poojas: [...BUILT_IN.values()], error: error.message };
  }
  const merged = new Map(BUILT_IN);
  for (const row of data ?? []) merged.set(row.id, poojaFromRow(row));
  return { poojas: [...merged.values()], error: null };
}

export const loadPublicPoojas = async () => (await loadPoojas()).poojas.filter((p) => p.visible);

/** "Navagraha Homam" → "navagraha-homam". */
export const slugOf = (name: string) =>
  name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32).replace(/-+$/, '') || 'pooja';

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Validates an admin form body into a database row (without id). */
export function toPoojaRow(body: any): { row?: Record<string, unknown>; error?: string } {
  const row = {
    group_id: body?.group, name_en: text(body?.nameEn, 150), name_ml: text(body?.nameMl, 150),
    desc_en: text(body?.descEn, 600), desc_ml: text(body?.descMl, 600),
    is_visible: body?.visible !== false, updated_at: new Date().toISOString(),
  };
  if (!row.name_en || !row.name_ml) return { error: 'Both the English and Malayalam names are required.' };
  if (!row.desc_en || !row.desc_ml) return { error: 'Both the English and Malayalam descriptions are required.' };
  if (!POOJA_GROUPS.some((g) => g.id === row.group_id)) return { error: 'Choose a group.' };
  return { row };
}
