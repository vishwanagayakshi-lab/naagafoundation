import { useMemo, useRef, useState } from 'react';
import { CATEGORIES, UNITS, UNIT_EN } from '../../data/poojaMaterials';
import type { AdminMaterial } from '../../lib/materials';

const COMBINE = [
  { id: 'add', label: 'Add together (used up each time)' },
  { id: 'share', label: 'Share (buy once, use the largest quantity)' },
  { id: 'person', label: 'Per person or family' },
];
const FILTERS = [
  { id: 'all', label: 'All', test: (_: AdminMaterial) => true },
  { id: 'check', label: 'To confirm', test: (m: AdminMaterial) => !!m.check },
  { id: 'photo', label: 'No photo', test: (m: AdminMaterial) => !m.photo },
  { id: 'edited', label: 'Edited', test: (m: AdminMaterial) => m.edited },
  { id: 'hidden', label: 'Hidden', test: (m: AdminMaterial) => !m.active },
];

type Form = Omit<AdminMaterial, 'id' | 'credit' | 'edited' | 'builtIn'> & {
  id: number | null; credit: AdminMaterial['credit']; edited: boolean; builtIn: boolean;
  /** Set only when the photo is an uploaded one, not the built-in photo. */
  photoUrl: string;
};
const isUploaded = (src: string | null) => !!src && src.startsWith('https://');
const toForm = (m: AdminMaterial): Form => ({ ...m, photoUrl: isUploaded(m.photo) ? m.photo! : '' });
const blank = (): Form => ({
  id: null, category: 'powders', unit: 'nos', combine: 'add', en: '', ml: '', tl: '', tipEn: '', tipMl: '',
  photo: null, photoUrl: '', credit: null, check: '', active: true, edited: false, builtIn: false,
});

/** Shrinks a phone photo before upload. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // JPEG has no transparency
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('resize failed'))), 'image/jpeg', 0.84));
}

export default function MaterialsManager({ initialItems, tableError }: { initialItems: AdminMaterial[]; tableError: string | null }) {
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  const q = query.trim().toLowerCase();
  const rows = useMemo(() => {
    const test = FILTERS.find((f) => f.id === filter)!.test;
    return items.filter((m) => test(m) && (cat === 'all' || m.category === cat)
      && (!q || String(m.id) === q || `${m.en} ${m.tl} ${m.ml}`.toLowerCase().includes(q)));
  }, [items, q, cat, filter]);

  const openForm = (f: Form) => { setForm(f); setError(''); dialog.current?.showModal(); };
  const close = () => dialog.current?.close();
  const set = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));
  const put = (item: AdminMaterial) =>
    setItems((l) => [...l.filter((m) => m.id !== item.id), item].sort((a, b) => a.id - b.id));

  async function call(url: string, init: RequestInit, label: string) {
    setBusy(label); setError('');
    try {
      const res = await fetch(url, { method: 'POST', ...init });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      return json;
    } catch (e: any) {
      setError(e?.message || 'Something went wrong. Please try again.');
      return null;
    } finally { setBusy(''); }
  }
  const json = (body: unknown): RequestInit => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await call('/api/admin/materials/save', json(form), 'save');
    if (r) { put(r.item); close(); }
  }
  async function restore() {
    if (!form || !confirm('Discard all edits to this item and bring back the original?')) return;
    const r = await call('/api/admin/materials/restore', json({ id: form.id }), 'restore');
    if (r) { put(r.item); close(); }
  }
  async function upload(file?: File) {
    if (!file) return;
    let small: Blob;
    try { small = await shrink(file); } catch { setError('This photo could not be read. Try a JPG or PNG.'); return; }
    const fd = new FormData();
    fd.append('photo', small, 'photo.jpg');
    const r = await call('/api/admin/materials/photo', { body: fd }, 'photo');
    if (r) set({ photoUrl: r.url, photo: r.url, credit: null });
  }

  return (
    <div className="mm">
      <style>{CSS}</style>
      {tableError && (
        <p className="mm-warn"><strong>Editing is not switched on yet.</strong> Run <code>supabase/migrations/004_pooja_materials.sql</code> in
          the Supabase SQL editor, then reload. The built-in list is shown until then. <small>({tableError})</small></p>
      )}

      <div className="mm-bar">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or number" aria-label="Search materials" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.en}</option>)}
        </select>
        <a href="/admin/pooja-lists">Pooja lists</a>
        <a href="/pooja-materials" target="_blank" rel="noopener">View public page</a>
        <button type="button" className="mm-main" onClick={() => openForm(blank())}>Add material</button>
      </div>
      <div className="mm-filters">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label} {items.filter(f.test).length}
          </button>
        ))}
      </div>

      {rows.length === 0 && <p className="mm-none">No materials match.</p>}
      <ul className="mm-list">
        {rows.map((m) => (
          <li key={m.id} className={m.active ? '' : 'is-hidden'}>
            <button type="button" onClick={() => openForm(toForm(m))} aria-label={`Edit ${m.en}`}>
              <span className="mm-no">{m.id}</span>
              {m.photo ? <img src={m.photo} alt="" width={64} height={48} loading="lazy" /> : <span className="mm-nophoto">No photo</span>}
              <span className="mm-names"><strong>{m.en}</strong><span lang="ml">{m.ml}</span>
                {m.check && <em>To confirm: {m.check}</em>}</span>
              <span className="mm-cat">{CATEGORIES.find((c) => c.id === m.category)?.en}</span>
              <span className="mm-tag">{!m.active ? 'Hidden' : m.edited ? 'Edited' : ''}</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog ref={dialog} className="mm-dialog" onClose={() => setForm(null)} aria-label="Edit material">
        {form && (
          <form onSubmit={save}>
            <h2>{form.id ? `Item ${form.id}` : 'Add material'}</h2>
            <div className="mm-photo">
              {form.photo ? <img src={form.photo} alt="" /> : <span className="mm-nophoto">No photo</span>}
              <div>
                <label className="mm-file">{busy === 'photo' ? 'Uploading…' : form.photo ? 'Replace photo' : 'Upload photo'}
                  <input type="file" accept="image/*" disabled={!!busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                {form.credit && <small>{form.credit.author || 'Wikimedia Commons'}, {form.credit.license}</small>}
              </div>
            </div>
            <label>English name<input required maxLength={200} value={form.en} onChange={(e) => set({ en: e.target.value })} /></label>
            <label>Malayalam name<input required lang="ml" maxLength={200} value={form.ml} onChange={(e) => set({ ml: e.target.value })} /></label>
            <label className="mm-wide">Malayalam in English letters (for search)<input maxLength={200} value={form.tl} onChange={(e) => set({ tl: e.target.value })} /></label>
            <label>Category<select value={form.category} onChange={(e) => set({ category: e.target.value as Form['category'] })}>
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.en}</option>)}</select></label>
            <label>Usual unit<select value={form.unit} onChange={(e) => set({ unit: e.target.value as Form['unit'] })}>
              {UNITS.map((u) => <option key={u} value={u}>{UNIT_EN[u]}</option>)}</select></label>
            <label className="mm-wide">When several homams are combined (for a later step)<select value={form.combine} onChange={(e) => set({ combine: e.target.value as Form['combine'] })}>
              {COMBINE.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
            <label>Buying tip in English<textarea rows={3} maxLength={500} value={form.tipEn} onChange={(e) => set({ tipEn: e.target.value })} /></label>
            <label>Buying tip in Malayalam<textarea rows={3} lang="ml" maxLength={500} value={form.tipMl} onChange={(e) => set({ tipMl: e.target.value })} /></label>
            <label className="mm-wide">Still to confirm (only the team sees this; clear it once settled)<input maxLength={300} value={form.check} onChange={(e) => set({ check: e.target.value })} /></label>
            <label className="mm-wide mm-check"><input type="checkbox" checked={form.active} onChange={(e) => set({ active: e.target.checked })} /> Show on the public page</label>
            {error && <p className="mm-error" role="alert">{error}</p>}
            <div className="mm-foot">
              {form.builtIn && form.edited && <button type="button" disabled={!!busy} onClick={restore}>Restore original</button>}
              <span />
              <button type="button" onClick={close}>Cancel</button>
              <button type="submit" className="mm-main" disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}

const CSS = `
.mm { max-width: 1100px; font-size: 14px; }
.mm button, .mm input, .mm select, .mm textarea { font: inherit; color: #eef5f0; }
.mm input:not([type=checkbox]):not([type=file]), .mm select, .mm textarea { background: #0a0f0c; border: 1px solid #243b31; border-radius: 8px; padding: 9px 11px; }
.mm :focus-visible { outline: 2px solid #7af0bf; outline-offset: 1px; }
.mm-bar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.mm-bar input { flex: 1 1 220px; }
.mm a { color: #7af0bf; }
.mm-bar button, .mm-foot button, .mm-file { background: #182821; border: 1px solid #243b31; border-radius: 8px; padding: 9px 15px; cursor: pointer; font-weight: 500; }
.mm button.mm-main { background: #e2b566; border-color: #e2b566; color: #0a0f0c; font-weight: 600; }
.mm button:disabled { opacity: .5; cursor: default; }
.mm-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 14px 0; }
.mm-filters button { background: none; border: 1px solid #243b31; border-radius: 99px; padding: 5px 12px; cursor: pointer; color: #a9bdb0; }
.mm-filters button[aria-pressed=true] { background: #1f6f54; color: #fff; }
.mm-warn { background: #2a2113; border: 1px solid #7c5a28; border-radius: 10px; padding: 12px 16px; margin: 0 0 16px; line-height: 1.6; }
.mm-warn small, .mm-photo small { color: #a9bdb0; }
.mm-none { color: #a9bdb0; padding: 30px 0; }
.mm-list { list-style: none; padding: 0; margin: 0; border-top: 1px solid #243b31; }
.mm-list button { width: 100%; display: grid; grid-template-columns: 34px 64px minmax(0,1fr) 220px 60px; gap: 14px; align-items: center; text-align: left; background: none; border: 0; border-bottom: 1px solid #243b31; padding: 9px 6px; cursor: pointer; }
.mm-list button:hover { background: #141f19; }
.mm-list .is-hidden img, .mm-list .is-hidden .mm-names { opacity: .5; }
.mm-list img { width: 64px; height: 48px; object-fit: cover; border-radius: 6px; }
.mm-no, .mm-cat, .mm-tag { color: #a9bdb0; }
.mm-nophoto { display: grid; place-items: center; width: 64px; height: 48px; border: 1px dashed #3a5a4c; border-radius: 6px; color: #a9bdb0; font-size: 11px; }
.mm-names strong, .mm-names span, .mm-names em { display: block; line-height: 1.5; }
.mm-names span { color: #e2b566; }
.mm-names em { font-style: normal; color: #f0c98a; font-size: 12.5px; }
.mm-dialog { margin: auto; width: min(720px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); overflow: auto; background: #141f19; color: #eef5f0; border: 1px solid #243b31; border-radius: 14px; padding: 22px; }
.mm-dialog::backdrop { background: rgba(4,7,5,.75); }
.mm-dialog form { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.mm-dialog h2 { grid-column: 1/-1; margin: 0; font-size: 19px; }
.mm-dialog label { display: grid; gap: 5px; color: #a9bdb0; align-content: start; }
.mm-wide, .mm-photo, .mm-foot, .mm-error { grid-column: 1/-1; }
.mm-photo { display: flex; gap: 16px; align-items: center; }
.mm-photo img { width: 180px; height: 135px; object-fit: cover; border-radius: 10px; }
.mm-photo .mm-nophoto { width: 180px; height: 135px; }
.mm-photo small { display: block; margin-top: 8px; }
.mm-dialog .mm-file { display: inline-block; color: #eef5f0; }
.mm-file:focus-within { outline: 2px solid #7af0bf; }
.mm-file input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.mm-dialog .mm-check { display: flex; align-items: center; gap: 9px; color: #eef5f0; }
.mm-error { color: #ff9f8a; margin: 0; }
.mm-foot { display: flex; gap: 10px; } .mm-foot span { flex: 1; }
@media (max-width: 700px) {
  .mm-list button { grid-template-columns: 28px 64px minmax(0,1fr); }
  .mm-cat, .mm-tag { display: none; }
  .mm-dialog form { grid-template-columns: 1fr; }
}
`;
