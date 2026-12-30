import { supabaseAdmin } from './supabase';
import { MATERIALS, CATEGORIES, UNITS, type CategoryId, type CombineRule, type Unit } from '../data/poojaMaterials';
import photos from '../data/materialPhotos.json';

export interface PhotoCredit { author: string; license: string; licenseUrl: string; source: string }

export interface MaterialView {
  id: number;
  category: CategoryId;
  unit: Unit;
  en: string;
  ml: string;
  tl: string;
  tipEn: string;
  tipMl: string;
  photo: string | null;
  credit: PhotoCredit | null;
}

export interface AdminMaterial extends MaterialView {
  combine: CombineRule;
  check: string;
  active: boolean;
  /** Has a saved row in the database. */
  edited: boolean;
  /** Part of the built-in list (can be restored, not deleted). */
  builtIn: boolean;
}

const PHOTOS = photos as Record<string, PhotoCredit & { src: string }>;

const BUILT_IN: AdminMaterial[] = MATERIALS.map((m) => {
  const p = PHOTOS[m.id];
  return {
    id: m.id, category: m.category, unit: m.unit, combine: m.combine,
    en: m.en, ml: m.ml, tl: m.tl, tipEn: m.tipEn ?? '', tipMl: m.tipMl ?? '',
    photo: p?.src ?? null,
    credit: p ? { author: p.author, license: p.license, licenseUrl: p.licenseUrl, source: p.source } : null,
    check: m.check ?? '', active: true, edited: false, builtIn: true,
  };
});
const BUILT_IN_BY_ID = new Map(BUILT_IN.map((m) => [m.id, m]));
export const LAST_BUILT_IN_ID = Math.max(...BUILT_IN.map((m) => m.id));

export function fromRow(r: any): AdminMaterial {
  const base = BUILT_IN_BY_ID.get(r.id);
  return {
    id: r.id, category: r.category, unit: r.unit, combine: r.combine,
    en: r.en, ml: r.ml, tl: r.tl ?? '', tipEn: r.tip_en ?? '', tipMl: r.tip_ml ?? '',
    photo: r.photo_url || base?.photo || null,
    // An uploaded photo is the foundation's own; the Commons credit no longer applies.
    credit: r.photo_url ? null : base?.credit ?? null,
    check: r.check_note ?? '', active: r.is_active, edited: true, builtIn: !!base,
  };
}

export const builtInMaterial = (id: number) => BUILT_IN_BY_ID.get(id) ?? null;

/** Built-in list with the admin's edits laid over it. Falls back to the built-in list. */
export async function loadMaterials(): Promise<{ items: AdminMaterial[]; error: string | null }> {
  const { data, error } = await supabaseAdmin.from('pooja_materials').select('*');
  if (error) {
    console.error('pooja_materials: using the built-in list —', error.message);
    return { items: BUILT_IN, error: error.message };
  }
  const merged = new Map(BUILT_IN_BY_ID);
  for (const row of data ?? []) merged.set(row.id, fromRow(row));
  return { items: [...merged.values()].sort((a, b) => a.id - b.id), error: null };
}

/** Only what the public page needs — internal notes and hidden items stay on the server. */
export async function loadPublicMaterials(): Promise<MaterialView[]> {
  const { items } = await loadMaterials();
  return items.filter((m) => m.active).map(({ id, category, unit, en, ml, tl, tipEn, tipMl, photo, credit }) =>
    ({ id, category, unit, en, ml, tl, tipEn, tipMl, photo, credit }));
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Validates an admin form body into a database row (without id). */
export function toRow(body: any): { row?: Record<string, unknown>; error?: string } {
  const en = text(body?.en, 200);
  const ml = text(body?.ml, 200);
  if (!en || !ml) return { error: 'Both the English and Malayalam names are required.' };
  if (!CATEGORIES.some((c) => c.id === body.category)) return { error: 'Choose a category.' };
  if (!UNITS.includes(body.unit)) return { error: 'Choose a unit.' };
  if (!['add', 'share', 'person'].includes(body.combine)) return { error: 'Choose how the item is combined.' };
  const photo = text(body.photoUrl, 500);
  if (photo && !/^https:\/\//.test(photo)) return { error: 'Invalid photo address.' };
  return {
    row: {
      category: body.category, unit: body.unit, combine: body.combine, en, ml,
      tl: text(body.tl, 200), tip_en: text(body.tipEn, 500) || null, tip_ml: text(body.tipMl, 500) || null,
      photo_url: photo || null, check_note: text(body.check, 300) || null,
      is_active: body.active !== false, updated_at: new Date().toISOString(),
    },
  };
}
