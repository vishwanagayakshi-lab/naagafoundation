import { useEffect, useState } from 'react';
import type { PoojaGroup } from '../../data/poojas';
import type { AdminPooja } from '../../lib/poojas';

type Draft = Pick<AdminPooja, 'nameEn' | 'nameMl' | 'descEn' | 'descMl' | 'visible' | 'edited' | 'builtIn' | 'page'> & { id: string | null; group: PoojaGroup | '' };

const blank = (): Draft => ({ id: null, group: '', nameEn: '', nameMl: '', descEn: '', descMl: '', visible: true, edited: false, builtIn: false });

export default function PoojasManager({ initial, groups, tableError }: {
  initial: AdminPooja[]; groups: { id: PoojaGroup; en: string; ml: string }[]; tableError: string | null;
}) {
  const [poojas, setPoojas] = useState(initial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<AdminPooja | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const open = (d: Draft) => { setDraft(d); setDirty(false); setError(''); setSaved(null); window.scrollTo(0, 0); };
  const change = (p: Partial<Draft>) => { setDraft((d) => (d ? { ...d, ...p } : d)); setDirty(true); };
  const close = () => { setDraft(null); setDirty(false); };
  const leave = () => { if (!dirty || confirm('Leave without saving your changes?')) close(); };

  async function call(path: string, body: unknown) {
    setBusy(true); setError('');
    try {
      const res = await fetch(`/api/admin/poojas/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      return json;
    } catch (e: any) {
      setError(e?.message || 'Something went wrong. Please try again.');
      return null;
    } finally { setBusy(false); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const r = await call('save', draft);
    if (!r) return;
    setPoojas((l) => (l.some((p) => p.id === r.pooja.id) ? l.map((p) => (p.id === r.pooja.id ? r.pooja : p)) : [...l, r.pooja]));
    setSaved(r.pooja);
    close();
  }

  async function remove() {
    if (!draft?.id) return;
    if (!confirm(draft.builtIn ? 'Discard your edits and bring back the original text?'
      : `Delete "${draft.nameEn}"? This cannot be undone. A materials list already saved for it stays in Pooja Lists.`)) return;
    const { id } = draft;
    const r = await call('delete', { id });
    if (!r) return;
    setPoojas((l) => (r.pooja ? l.map((p) => (p.id === id ? r.pooja : p)) : l.filter((p) => p.id !== id)));
    close();
  }

  const warning = tableError && (
    <p className="po-warn"><strong>Saving is not switched on yet.</strong> Run <code>supabase/migrations/004_pooja_materials.sql</code> in
      the Supabase SQL editor, then reload. <small>({tableError})</small></p>
  );

  if (draft) return (
    <form className="po" onSubmit={save}><style>{CSS}</style>
      {warning}
      <button type="button" onClick={leave}>← All poojas</button>
      <h2>{draft.id ? 'Edit pooja' : 'New pooja or homam'}</h2>
      <div className="po-fields">
        <label>Name in English<input required maxLength={150} value={draft.nameEn} onChange={(e) => change({ nameEn: e.target.value })} /></label>
        <label>Name in Malayalam<input required lang="ml" maxLength={150} value={draft.nameMl} onChange={(e) => change({ nameMl: e.target.value })} /></label>
        <label>Description in English<textarea required rows={4} maxLength={600} value={draft.descEn} onChange={(e) => change({ descEn: e.target.value })} /></label>
        <label>Description in Malayalam<textarea required lang="ml" rows={4} maxLength={600} value={draft.descMl} onChange={(e) => change({ descMl: e.target.value })} /></label>
        <label>Group on the page
          <select required value={draft.group} onChange={(e) => change({ group: e.target.value as PoojaGroup })}>
            <option value="" disabled>Choose a group</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.en}</option>)}
          </select>
        </label>
      </div>
      <label className="po-check"><input type="checkbox" checked={draft.visible} onChange={(e) => change({ visible: e.target.checked })} /> Show on the Poojas &amp; Homams page</label>
      {draft.page && <p className="po-hint">This pooja also has a “Read more” page. The text of that page is not changed here.</p>}
      {!draft.builtIn && <p className="po-hint">The temple’s request form does not list this pooja, so its request button opens the form without a pooja chosen. The devotee can describe it under “Something else?”.</p>}
      {error && <p className="po-error" role="alert">{error}</p>}
      <div className="po-actions">
        <button type="submit" className="po-main" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save'}</button>
        {draft.id && draft.edited && <button type="button" disabled={busy} onClick={remove}>{draft.builtIn ? 'Restore original' : 'Delete'}</button>}
      </div>
    </form>
  );

  return (
    <div className="po"><style>{CSS}</style>
      {warning}
      {saved && <p className="po-saved" role="status">Saved “{saved.nameEn}”. <a href={`/admin/pooja-lists?open=${saved.id}`}>Open its materials list</a></p>}
      <div className="po-top">
        <p>These are the poojas on the <a href="/poojas" target="_blank">Poojas &amp; Homams page</a>.</p>
        <button type="button" className="po-main" onClick={() => open(blank())}>New pooja or homam</button>
      </div>
      {groups.map((g) => {
        const own = poojas.filter((p) => p.group === g.id);
        return own.length > 0 && (
          <section key={g.id}>
            <h2>{g.en}</h2>
            <ul>
              {own.map((p) => (
                <li key={p.id}>
                  <button type="button" className="po-open" onClick={() => open({ ...p })}>
                    <strong>{p.nameEn}</strong><span lang="ml">{p.nameMl}</span><small>{p.descEn}</small>
                  </button>
                  <span className={p.visible ? 'po-tag is-on' : 'po-tag'}>{p.visible ? 'Shown' : 'Hidden'}</span>
                  <a className="po-link" href={`/admin/pooja-lists?open=${p.id}`}>Materials list<span className="po-sr"> of {p.nameEn}</span></a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

const CSS = `
.po { max-width: 1000px; font-size: 15px; color: #eef5f0; }
.po button, .po input, .po select, .po textarea { font: inherit; color: #eef5f0; }
.po button { background: #182821; border: 1px solid #243b31; border-radius: 8px; padding: 9px 15px; cursor: pointer; font-weight: 500; }
.po button:hover { border-color: #3fae84; }
.po button.po-main { background: #e2b566; border-color: #e2b566; color: #0a0f0c; font-weight: 600; }
.po button:disabled { opacity: .5; cursor: default; }
.po a { color: #7af0bf; text-underline-offset: 3px; }
.po :focus-visible { outline: 2px solid #7af0bf; outline-offset: 1px; }
.po h2 { font-size: 17px; margin: 26px 0 8px; color: #eef5f0; }
.po-warn, .po-saved { border-radius: 10px; padding: 12px 16px; margin: 0 0 16px; line-height: 1.6; }
.po-warn { background: #2a2113; border: 1px solid #7c5a28; }
.po-saved { background: #0f3d2d; border: 1px solid #1f6f54; }
.po-top { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: center; justify-content: space-between; color: #a9bdb0; }
.po-top p { margin: 0; }
.po ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid #243b31; }
.po li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; padding: 6px 0; border-bottom: 1px solid #243b31; }
.po .po-open { flex: 1 1 280px; background: none; border-color: transparent; text-align: left; padding: 8px 6px; }
.po-open strong, .po-open span, .po-open small { display: block; line-height: 1.55; }
.po-open strong { font-size: 16px; } .po-open span { color: #e2b566; } .po-open small { color: #a9bdb0; font-weight: 400; font-size: 14px; }
.po-tag { width: 58px; color: #a9bdb0; } .po-tag.is-on { color: #7af0bf; }
.po-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 18px; margin-bottom: 16px; }
.po-fields label { display: grid; gap: 6px; align-content: start; color: #a9bdb0; }
.po input:not([type=checkbox]), .po select, .po textarea { width: 100%; background: #0a0f0c; border: 1px solid #243b31; border-radius: 8px; padding: 10px 12px; line-height: 1.6; }
.po textarea { resize: vertical; }
.po-check { display: flex; gap: 10px; align-items: center; cursor: pointer; width: fit-content; }
.po-check input { width: 18px; height: 18px; accent-color: #3fae84; }
.po-hint { color: #a9bdb0; margin: 12px 0 0; max-width: 70ch; line-height: 1.6; }
.po-error { color: #ff9f8a; margin: 14px 0 0; }
.po-actions { display: flex; gap: 10px; margin-top: 20px; }
.po-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 700px) { .po-fields { grid-template-columns: 1fr; } }
`;
