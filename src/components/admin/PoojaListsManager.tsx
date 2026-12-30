import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, UNIT_EN, unitsFor, type Unit } from '../../data/poojaMaterials';
import type { PoojaLine } from '../../data/poojaLists';
import type { AdminMaterial } from '../../lib/materials';
import type { AdminPoojaList } from '../../lib/poojaLists';

interface Draft { id: string | null; nameEn: string; nameMl: string; published: boolean; edited: boolean; builtIn: boolean; lines: Record<number, PoojaLine> }

const toDraft = (p: AdminPoojaList): Draft => ({ ...p, lines: Object.fromEntries(p.lines.map((l) => [l.m, l])) });
const blank = (): Draft => ({ id: null, nameEn: '', nameMl: '', published: false, edited: false, builtIn: false, lines: {} });
const cleanQty = (v: string) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 7);

export default function PoojaListsManager({ materials, initialLists, tableError }: {
  materials: AdminMaterial[]; initialLists: AdminPoojaList[]; tableError: string | null;
}) {
  const [lists, setLists] = useState(initialLists);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'chosen' | 'check'>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Opened from the Poojas & Homams admin page: ?open=<id>
  useEffect(() => {
    const p = initialLists.find((l) => l.id === new URLSearchParams(location.search).get('open'));
    if (p) { open(toDraft(p)); history.replaceState(null, '', location.pathname); }
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = (p: Partial<Draft>) => { setDraft((d) => (d ? { ...d, ...p } : d)); setDirty(true); };
  const setLine = (m: number, p: Partial<PoojaLine>) => {
    setDraft((d) => (d ? { ...d, lines: { ...d.lines, [m]: { ...d.lines[m], ...p } } } : d));
    setDirty(true);
  };
  const toggle = (m: AdminMaterial) => {
    if (!draft) return;
    const { [m.id]: had, ...rest } = draft.lines;
    change({ lines: had ? rest : { ...draft.lines, [m.id]: { m: m.id, qty: '', unit: m.unit, noteEn: '', noteMl: '', check: '' } } });
  };
  const open = (d: Draft, isNew = false) => {
    setDraft(d); setDirty(isNew); setQuery(''); setError('');
    setShow(Object.keys(d.lines).length ? 'chosen' : 'all');
  };
  const leave = () => { if (!dirty || confirm('Leave without saving your changes?')) { setDraft(null); setDirty(false); } };

  async function call(path: string, body: unknown) {
    setBusy(true); setError('');
    try {
      const res = await fetch(`/api/admin/pooja-lists/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      return json;
    } catch (e: any) {
      setError(e?.message || 'Something went wrong. Please try again.');
      return null;
    } finally { setBusy(false); }
  }
  const put = (id: string, list: AdminPoojaList | null) =>
    setLists((l) => [...l.filter((p) => p.id !== id), ...(list ? [list] : [])].sort((a, b) => a.nameEn.localeCompare(b.nameEn)));

  async function save() {
    if (!draft) return;
    const r = await call('save', { ...draft, lines: Object.values(draft.lines) });
    if (r) { put(r.list.id, r.list); setDraft(toDraft(r.list)); setDirty(false); }
  }
  async function remove() {
    if (!draft?.id) return;
    if (!confirm(draft.builtIn ? 'Discard all edits and bring back the original list?' : `Delete "${draft.nameEn}"? This cannot be undone.`)) return;
    const r = await call('delete', { id: draft.id });
    if (r) { put(draft.id, r.list); setDraft(null); setDirty(false); }
  }

  const q = query.trim().toLowerCase();
  const rows = useMemo(() => materials.filter((m) => {
    const line = draft?.lines[m.id];
    if (show === 'chosen' && !line) return false;
    if (show === 'check' && !line?.check) return false;
    if (!m.active && !line) return false;
    return !q || String(m.id) === q || `${m.en} ${m.tl} ${m.ml}`.toLowerCase().includes(q);
  }), [materials, draft, q, show]);

  const warning = tableError && (
    <p className="pl-warn"><strong>Saving is not switched on yet.</strong> Run <code>supabase/migrations/004_pooja_materials.sql</code> in
      the Supabase SQL editor, then reload. <small>({tableError})</small></p>
  );

  if (!draft) return (
    <div className="pl"><style>{CSS}</style>
      {warning}
      <div className="pl-top">
        <p>One list for each pooja or homam. The lists of the original poojas are visible to devotees with a “Draft” label until you mark them as confirmed. A list you add stays hidden until you switch on “Show to devotees”.</p>
        <button type="button" className="pl-main" onClick={() => open(blank())}>New pooja list</button>
      </div>
      <ul className="pl-lists">
        {lists.map((p) => {
          const checks = p.lines.filter((l) => l.check).length;
          return (
            <li key={p.id}>
              <button type="button" className="pl-open" onClick={() => open(toDraft(p))}>
                <strong>{p.nameEn}</strong><span lang="ml">{p.nameMl}</span>
                <small>{p.lines.length} materials{checks > 0 && ` · ${checks} to confirm`}</small>
              </button>
              <span className={p.published ? 'pl-tag is-on' : 'pl-tag'}>{p.published ? 'Shown to devotees' : p.builtIn ? 'Shown as draft' : 'Hidden'}</span>
              <button type="button" onClick={() => open({ ...toDraft(p), id: null, nameEn: `${p.nameEn} (copy)`, published: false, edited: false, builtIn: false }, true)}>Copy</button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const chosen = Object.values(draft.lines);
  const checks = chosen.filter((l) => l.check).length;
  return (
    <div className="pl"><style>{CSS}</style>
      {warning}
      <div className="pl-head">
        <button type="button" onClick={leave}>← All lists</button>
        <label>Name in English<input value={draft.nameEn} maxLength={150} onChange={(e) => change({ nameEn: e.target.value })} /></label>
        <label>Name in Malayalam<input lang="ml" value={draft.nameMl} maxLength={150} onChange={(e) => change({ nameMl: e.target.value })} /></label>
      </div>
      <div className="pl-bar">
        <input type="search" value={query} placeholder="Search name or sheet number" aria-label="Search materials" onChange={(e) => setQuery(e.target.value)} />
        <div className="pl-filters">
          <button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>All materials</button>
          <button type="button" aria-pressed={show === 'chosen'} onClick={() => setShow('chosen')}>Chosen {chosen.length}</button>
          {checks > 0 && <button type="button" aria-pressed={show === 'check'} onClick={() => setShow('check')}>To confirm {checks}</button>}
        </div>
        <label className="pl-pub"><input type="checkbox" checked={draft.published} onChange={(e) => change({ published: e.target.checked })} /> {draft.builtIn ? 'Confirmed by the temple (removes the Draft label)' : 'Show to devotees'}</label>
        {draft.id && draft.edited && <button type="button" disabled={busy} onClick={remove}>{draft.builtIn ? 'Restore original' : 'Delete'}</button>}
        <button type="button" className="pl-main" disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : dirty ? 'Save' : 'Saved'}</button>
        {error && <p className="pl-error" role="alert">{error}</p>}
      </div>

      {draft.builtIn && !draft.edited && <p className="pl-warn"><strong>Starter list.</strong> The items and quantities are an example taken
        from one filled sheet. Tick or untick items, correct the quantities and save. Tick “Confirmed by the temple” only after checking everything.</p>}
      {rows.length === 0 && <p className="pl-none">Nothing to show here. Choose “All materials” to add items.</p>}
      {CATEGORIES.map((c) => {
        const own = rows.filter((m) => m.category === c.id);
        return own.length > 0 && (
          <section key={c.id}>
            <h2>{c.en}</h2>
            {own.map((m) => {
              const l = draft.lines[m.id];
              return (
                <div key={m.id} className={l ? 'pl-row is-on' : 'pl-row'}>
                  <label className="pl-pick">
                    <input type="checkbox" checked={!!l} onChange={() => toggle(m)} />
                    <span className="pl-no">{m.id}</span>
                    <span><strong>{m.en}</strong><span lang="ml">{m.ml}</span></span>
                  </label>
                  {l && (
                    <div className="pl-fields">
                      <input inputMode="decimal" value={l.qty} placeholder="Qty" aria-label={`Quantity of ${m.en}`} onChange={(e) => setLine(m.id, { qty: cleanQty(e.target.value) })} />
                      <select value={l.unit} aria-label={`Unit for ${m.en}`} onChange={(e) => setLine(m.id, { unit: e.target.value as Unit })}>
                        {unitsFor(m, l.unit).map((u) => <option key={u} value={u}>{UNIT_EN[u]}</option>)}
                      </select>
                      <input value={l.noteEn} maxLength={200} placeholder="Note in English" aria-label={`English note for ${m.en}`} onChange={(e) => setLine(m.id, { noteEn: e.target.value })} />
                      <input lang="ml" value={l.noteMl} maxLength={200} placeholder="Note in Malayalam" aria-label={`Malayalam note for ${m.en}`} onChange={(e) => setLine(m.id, { noteMl: e.target.value })} />
                      {l.check && <p>To confirm: {l.check} <button type="button" onClick={() => setLine(m.id, { check: '' })}>Mark as confirmed</button></p>}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

const CSS = `
.pl { max-width: 1100px; font-size: 14px; }
.pl button, .pl input, .pl select { font: inherit; color: #eef5f0; }
.pl button { background: #182821; border: 1px solid #243b31; border-radius: 8px; padding: 9px 15px; cursor: pointer; font-weight: 500; }
.pl button:hover { border-color: #3fae84; }
.pl button.pl-main { background: #e2b566; border-color: #e2b566; color: #0a0f0c; font-weight: 600; }
.pl button:disabled { opacity: .5; cursor: default; }
.pl input:not([type=checkbox]), .pl select { background: #0a0f0c; border: 1px solid #243b31; border-radius: 8px; padding: 8px 10px; min-width: 0; }
.pl input[type=checkbox] { width: 18px; height: 18px; accent-color: #3fae84; flex: none; }
.pl :focus-visible { outline: 2px solid #7af0bf; outline-offset: 1px; }
.pl-warn { background: #2a2113; border: 1px solid #7c5a28; border-radius: 10px; padding: 12px 16px; margin: 0 0 16px; line-height: 1.6; }
.pl-top { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: center; justify-content: space-between; margin-bottom: 16px; color: #a9bdb0; }
.pl-top p { margin: 0; }
.pl-lists { list-style: none; margin: 0; padding: 0; border-top: 1px solid #243b31; }
.pl-lists li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid #243b31; }
.pl .pl-open { flex: 1 1 260px; background: none; border-color: transparent; text-align: left; padding: 8px 6px; }
.pl-open strong, .pl-open span, .pl-open small { display: block; line-height: 1.55; }
.pl-open strong { font-size: 16px; } .pl-open span { color: #e2b566; } .pl-open small { color: #a9bdb0; }
.pl-tag { color: #a9bdb0; } .pl-tag.is-on { color: #7af0bf; }
.pl-head { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; }
.pl-head label { flex: 1 1 240px; display: grid; gap: 5px; color: #a9bdb0; }
.pl-bar { position: sticky; top: -28px; z-index: 5; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 14px 0; margin-top: 4px; background: #0a0f0c; border-bottom: 1px solid #243b31; }
.pl-bar > input { flex: 1 1 200px; }
.pl-filters { display: flex; gap: 6px; flex-wrap: wrap; }
.pl .pl-filters button { background: none; border-radius: 99px; padding: 6px 12px; color: #a9bdb0; }
.pl .pl-filters button[aria-pressed=true] { background: #1f6f54; color: #fff; }
.pl-pub { display: flex; gap: 8px; align-items: center; cursor: pointer; }
.pl-error { flex-basis: 100%; margin: 0; color: #ff9f8a; }
.pl-none { color: #a9bdb0; padding: 30px 0; }
.pl section h2 { font-size: 15px; margin: 24px 0 6px; color: #eef5f0; }
.pl-row { display: grid; grid-template-columns: minmax(0, 300px) minmax(0, 1fr); gap: 8px 18px; align-items: center; padding: 8px 6px; border-top: 1px solid #1a2a22; }
.pl-row.is-on { background: #101a15; }
.pl-pick { display: flex; gap: 11px; align-items: center; cursor: pointer; }
.pl-no { width: 26px; color: #a9bdb0; flex: none; }
.pl-pick strong, .pl-pick strong + span { display: block; line-height: 1.5; font-weight: 500; }
.pl-pick strong + span { color: #e2b566; }
.pl-fields { display: grid; grid-template-columns: 74px 120px 1fr 1fr; gap: 8px; }
.pl-fields p { grid-column: 1/-1; margin: 0; color: #f0c98a; }
.pl-fields p button { padding: 3px 10px; margin-left: 6px; font-size: 13px; }
@media (max-width: 899px) { .pl-bar { top: -16px; } }
@media (max-width: 760px) { .pl-row { grid-template-columns: 1fr; } .pl-fields { grid-template-columns: 1fr 1fr; } }
`;
