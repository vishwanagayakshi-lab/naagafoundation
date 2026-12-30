import { useEffect, useMemo, useRef, useState } from 'react';
import { UNITS, UNIT_EN, UNIT_ML, unitsFor, type Category, type Unit } from '../../data/poojaMaterials';
import type { MaterialView } from '../../lib/materials';
import type { PublicPoojaList } from '../../lib/poojaLists';

type Mode = 'both' | 'en' | 'ml';
type Status = 'need' | 'have' | 'bought';
interface Entry { qty: string; unit: Unit; status: Status }
type List = Record<number, Entry>;
/** A list on its way in, from a link or a pooja, waiting for the devotee to accept it. */
interface Incoming { list: List; pooja: string }

const STORE = 'nf-pooja-materials-v1';

const T = {
  en: {
    language: 'Language', both: 'English + മലയാളം', search: 'Search in English or Malayalam', all: 'All categories', allShort: 'All', category: 'Category',
    library: 'All materials', myList: 'My list', add: 'Add to list', added: 'In my list', remove: 'Remove',
    qty: 'Quantity', unit: 'Unit', noPhoto: 'Photo coming soon', none: 'No material matches your search.',
    clearSearch: 'Clear search', where: 'Where to buy', tip: 'Buying tip', close: 'Close', details: 'Details',
    photo: 'Photo', empty: 'Your list is empty', emptySub: 'Open All materials and add the items you need.',
    browse: 'Browse materials', have: 'Have it', bought: 'Bought', print: 'Print / PDF', whatsapp: 'WhatsApp',
    copy: 'Copy as text', copied: 'Copied', copyFail: 'Could not copy', clear: 'Clear list',
    confirmClear: 'Remove every item from your list?', done: (a: number, b: number) => `${a} of ${b} ready`,
    items: (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`, view: 'View list',
    incoming: (n: number) => `This link contains a list of ${n} items. You already have a different list on this device.`,
    useIncoming: 'Use the list from the link', keepMine: 'Keep my list',
    shareText: 'Pooja materials list', listTitle: 'Pooja Materials List', date: 'Date', tick: 'Done',
    poojas: 'Choose your pooja', morePoojas: (n: number) => `View all ${n} poojas`, fewerPoojas: 'Show fewer', poojasSub: 'Get its full materials list, with quantities.', draft: 'Draft', draftNote: 'Example list. The items and quantities still have to be confirmed by the temple.', note: 'Note',
    setAside: (n: number) => `Your earlier list (${n} ${n === 1 ? 'item' : 'items'}) was set aside.`, bringBack: 'Bring it back',
  },
  ml: {
    language: 'ഭാഷ', both: 'English + മലയാളം', search: 'മലയാളത്തിലോ ഇംഗ്ലീഷിലോ തിരയുക', all: 'എല്ലാ വിഭാഗങ്ങളും', allShort: 'എല്ലാം', category: 'വിഭാഗം',
    library: 'എല്ലാ സാമഗ്രികളും', myList: 'എന്റെ പട്ടിക', add: 'പട്ടികയിൽ ചേർക്കുക', added: 'പട്ടികയിലുണ്ട്', remove: 'ഒഴിവാക്കുക',
    qty: 'അളവ്', unit: 'യൂണിറ്റ്', noPhoto: 'ചിത്രം ഉടൻ ചേർക്കും', none: 'ഈ പേരിൽ സാമഗ്രികളൊന്നുമില്ല.',
    clearSearch: 'തിരച്ചിൽ മായ്ക്കുക', where: 'എവിടെ കിട്ടും', tip: 'വാങ്ങുമ്പോൾ ശ്രദ്ധിക്കുക', close: 'അടയ്ക്കുക', details: 'വിവരങ്ങൾ',
    photo: 'ചിത്രം', empty: 'പട്ടിക ശൂന്യമാണ്', emptySub: 'എല്ലാ സാമഗ്രികളും തുറന്ന് ആവശ്യമുള്ളവ ചേർക്കുക.',
    browse: 'സാമഗ്രികൾ കാണുക', have: 'കൈവശമുണ്ട്', bought: 'വാങ്ങി', print: 'പ്രിന്റ് / PDF', whatsapp: 'WhatsApp',
    copy: 'പകർത്തുക', copied: 'പകർത്തി', copyFail: 'പകർത്താനായില്ല', clear: 'പട്ടിക മായ്ക്കുക',
    confirmClear: 'പട്ടികയിലെ എല്ലാ സാധനങ്ങളും ഒഴിവാക്കട്ടെ?', done: (a: number, b: number) => `${b}-ൽ ${a} തയ്യാർ`,
    items: (n: number) => `${n} സാധനങ്ങൾ`, view: 'പട്ടിക കാണുക',
    incoming: (n: number) => `ഈ ലിങ്കിൽ ${n} സാധനങ്ങളുടെ പട്ടികയുണ്ട്. ഈ ഫോണിൽ മറ്റൊരു പട്ടിക നേരത്തേയുണ്ട്.`,
    useIncoming: 'ലിങ്കിലെ പട്ടിക എടുക്കുക', keepMine: 'എന്റെ പട്ടിക മതി',
    shareText: 'പൂജാ സാമഗ്രികളുടെ പട്ടിക', listTitle: 'പൂജാ സാമഗ്രികളുടെ പട്ടിക', date: 'തീയതി', tick: 'ശരി',
    poojas: 'പൂജ തിരഞ്ഞെടുക്കുക', morePoojas: (n: number) => `എല്ലാ ${n} പൂജകളും കാണുക`, fewerPoojas: 'ചുരുക്കി കാണിക്കുക', poojasSub: 'അളവുകൾ സഹിതം മുഴുവൻ സാമഗ്രികളുടെ പട്ടിക കിട്ടും.', draft: 'കരട്', draftNote: 'മാതൃകാ പട്ടിക. സാധനങ്ങളും അളവുകളും ക്ഷേത്രം ഇനിയും ഉറപ്പാക്കാനുണ്ട്.', note: 'കുറിപ്പ്',
    setAside: (n: number) => `നിങ്ങളുടെ മുൻപത്തെ പട്ടിക (${n} സാധനങ്ങൾ) മാറ്റിവെച്ചിട്ടുണ്ട്.`, bringBack: 'അത് തിരികെ എടുക്കുക',
  },
};

const cleanQty = (v: string) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 7);

/** Lists travel in the link itself: "1_250_g~14_2_l". */
const encode = (list: List) =>
  Object.entries(list).map(([id, e]) => `${id}_${e.qty}_${e.unit}`).join('~');

function decode(raw: string, valid: Set<number>): List {
  const out: List = {};
  for (const part of raw.split('~')) {
    const [id, qty = '', unit] = part.split('_');
    if (!valid.has(Number(id)) || !UNITS.includes(unit as Unit)) continue;
    out[Number(id)] = { qty: cleanQty(qty), unit: unit as Unit, status: 'need' };
  }
  return out;
}

export default function MaterialsLibrary({ items, poojas, categories, locale }: {
  items: MaterialView[]; poojas: PublicPoojaList[]; categories: Category[]; locale: 'en' | 'ml';
}) {
  const [mode, setMode] = useState<Mode>('both');
  const [view, setView] = useState<'library' | 'list'>('library');
  const [query, setQuery] = useState('');
  const [allPoojas, setAllPoojas] = useState(false);
  const [cat, setCat] = useState('all');
  const [list, setList] = useState<List>({});
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  /** The pooja this list came from; supplies its title and notes. */
  const [pooja, setPooja] = useState('');
  /** The list that was open before another pooja was chosen; can be brought back. */
  const [previous, setPrevious] = useState<Incoming | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<MaterialView | null>(null);
  const [copyMsg, setCopyMsg] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const ui = mode === 'both' ? locale : mode;
  const t = T[ui];
  const byId = useMemo(() => new Map(items.map((m) => [m.id, m])), [items]);

  // Restore this device's list, then look for one in the link.
  useEffect(() => {
    let mine: List = {};
    let from = '';
    let aside: Incoming | null = null;
    const read = (raw: any): List => {
      const out: List = {};
      for (const [id, e] of Object.entries<any>(raw ?? {})) {
        if (byId.has(Number(id)) && UNITS.includes(e?.unit)) {
          out[Number(id)] = {
            qty: cleanQty(String(e.qty ?? '')), unit: e.unit,
            status: ['have', 'bought'].includes(e.status) ? e.status : 'need',
          };
        }
      }
      return out;
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
      if (['both', 'en', 'ml'].includes(saved.mode)) setMode(saved.mode);
      if (poojas.some((p) => p.id === saved.pooja)) from = saved.pooja;
      mine = read(saved.list);
      const old = read(saved.previous?.list);
      if (Object.keys(old).length) aside = { list: old, pooja: String(saved.previous.pooja ?? '') };
    } catch { mine = {}; }

    const params = new URLSearchParams(location.search);
    const linkedPooja = poojas.find((p) => p.id === params.get('pooja'));
    const raw = params.get('list');
    if (linkedPooja && !raw) {
      // Coming from a pooja's "Materials list" link: open its fresh list, unless it is already the open one.
      if (from !== linkedPooja.id || !Object.keys(mine).length) {
        if (Object.keys(mine).length) aside = { list: mine, pooja: from };
        mine = fromPooja(linkedPooja);
        from = linkedPooja.id;
      }
      setView('list');
    } else if (raw) {
      const linked = decode(raw, new Set(byId.keys()));
      if (Object.keys(linked).length) {
        if (!Object.keys(mine).length || encode(mine) === encode(linked)) {
          if (!Object.keys(mine).length) mine = linked;
          from = linkedPooja?.id ?? '';
        } else setIncoming({ list: linked, pooja: linkedPooja?.id ?? '' });
        setView('list');
      }
    }
    setList(mine);
    setPooja(Object.keys(mine).length ? from : '');
    setPrevious(aside);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORE, JSON.stringify({ mode, list, pooja, previous })); } catch { /* private browsing */ }
  }, [mode, list, pooja, previous, ready]);

  // An emptied list no longer belongs to any pooja.
  useEffect(() => {
    if (ready && !Object.keys(list).length) setPooja('');
  }, [list, ready]);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  // Drop the list from the address once it is loaded, so a reload shows the current list.
  useEffect(() => {
    if (ready && !incoming && location.search) history.replaceState(null, '', location.pathname);
  }, [ready, incoming]);

  const fromPooja = (p: PublicPoojaList): List => Object.fromEntries(
    p.lines.filter((l) => byId.has(l.m)).map((l) => [l.m, { qty: l.qty, unit: l.unit, status: 'need' as Status }]));
  const take = (next: Incoming) => {
    setList(next.list); setPooja(next.pooja); setIncoming(null);
    go('list');
  };
  // Another pooja always opens a fresh list; the one already open just opens again, with its ticks.
  const choose = (p: PublicPoojaList) => {
    if (p.id === pooja) return go('list');
    if (picked.length) setPrevious({ list, pooja });
    take({ list: fromPooja(p), pooja: p.id });
  };
  const current = poojas.find((p) => p.id === pooja);
  const poojaName = (p: PublicPoojaList) => (mode === 'both' ? `${p.nameEn} – ${p.nameMl}` : mode === 'ml' ? p.nameMl : p.nameEn);
  const noteOf = (id: number) => {
    const l = current?.lines.find((x) => x.m === id);
    if (!l) return '';
    const both = [mode !== 'ml' && l.noteEn, mode !== 'en' && l.noteMl].filter(Boolean).join(' / ');
    return both || l.noteEn || l.noteMl;
  };

  const patch = (id: number, p: Partial<Entry>) => setList((l) => ({ ...l, [id]: { ...l[id], ...p } }));
  const toggle = (m: MaterialView) => setList((l) => {
    if (!l[m.id]) return { ...l, [m.id]: { qty: '', unit: m.unit, status: 'need' } };
    const { [m.id]: _, ...rest } = l;
    return rest;
  });
  const go = (v: 'library' | 'list') => {
    setView(v);
    top.current?.scrollIntoView({ block: 'start' });
  };

  const catName = (c: Category) => (ui === 'ml' ? c.ml : c.en);
  const unitName = (u: Unit) => (ui === 'ml' ? UNIT_ML[u] : UNIT_EN[u]);
  const names = (m: MaterialView) => (mode === 'both' ? `${m.en} – ${m.ml}` : m[mode]);
  const Name = ({ m }: { m: MaterialView }) => (
    <>
      {mode !== 'ml' && <span className="pm-name" lang="en">{m.en}</span>}
      {mode !== 'en' && <span className={mode === 'both' ? 'pm-name-ml' : 'pm-name'} lang="ml">{m.ml}</span>}
    </>
  );
  const Photo = ({ m, eager }: { m: MaterialView; eager?: boolean }) => m.photo
    ? <img src={m.photo} alt={m.en} width={640} height={480} loading={eager ? 'eager' : 'lazy'} decoding="async" />
    : <span className="pm-nophoto"><span lang="ml">{m.ml.split(/[ (,]/)[0]}</span><small>{t.noPhoto}</small></span>;

  const q = query.trim().toLowerCase();
  const matches = items.filter((m) =>
    !q || String(m.id) === q || `${m.en} ${m.tl} ${m.ml}`.toLowerCase().includes(q));
  const shown = matches.filter((m) => cat === 'all' || m.category === cat);
  const picked = items.filter((m) => list[m.id]);
  const finished = picked.filter((m) => list[m.id].status !== 'need').length;
  const group = (rows: MaterialView[]) =>
    categories.map((c) => ({ c, rows: rows.filter((m) => m.category === c.id) })).filter((g) => g.rows.length);

  const qtyText = (id: number) => (list[id]?.qty ? `${list[id].qty} ${unitName(list[id].unit)}` : '');
  const shareUrl = () => `${location.origin}${location.pathname}?${current ? `pooja=${current.id}&` : ''}list=${encode(list)}`;
  const title = current ? poojaName(current) : t.listTitle;

  const copyText = async () => {
    const body = group(picked).map(({ c, rows }) =>
      `*${catName(c)}*\n${rows.map((m) => `☐ ${names(m)}${qtyText(m.id) ? `: ${qtyText(m.id)}` : ''}${noteOf(m.id) ? ` (${noteOf(m.id)})` : ''}`).join('\n')}`);
    try {
      await navigator.clipboard.writeText(`${title}\n\n${body.join('\n\n')}\n\n${shareUrl()}`);
      setCopyMsg(t.copied);
    } catch { setCopyMsg(t.copyFail); }
    setTimeout(() => setCopyMsg(''), 2500);
  };
  const whatsapp = () => {
    const text = `${current ? `${t.shareText}: ${title}` : t.shareText} (${t.items(picked.length)})\n${shareUrl()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const qtyFields = (m: MaterialView) => {
    const units = unitsFor(m, list[m.id].unit);
    return <div className="pm-qty">
      <input inputMode="decimal" value={list[m.id].qty} placeholder={t.qty} aria-label={`${t.qty}: ${m.en}`}
        onChange={(e) => patch(m.id, { qty: cleanQty(e.target.value) })} />
      {units.length === 1 ? <span className="pm-unit">{unitName(units[0])}</span> : (
        <select value={list[m.id].unit} aria-label={`${t.unit}: ${m.en}`}
          onChange={(e) => patch(m.id, { unit: e.target.value as Unit })}>
          {units.map((u) => <option key={u} value={u}>{unitName(u)}</option>)}
        </select>
      )}
    </div>;
  };

  return (
    <div className="pm-app" lang={ui} ref={top}>
      <div className="pm-bar">
        <div className="pm-bar-row">
          <div className="pm-tabs" role="group" aria-label={t.library}>
            <button type="button" aria-pressed={view === 'library'} onClick={() => go('library')}>{t.library}</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => go('list')}>
              {t.myList}{picked.length > 0 && <b>{picked.length}</b>}
            </button>
          </div>
          <div className="pm-lang" role="group" aria-label={t.language}>
            {(['en', 'ml', 'both'] as Mode[]).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
                {m === 'en' ? 'English' : m === 'ml' ? 'മലയാളം' : t.both}
              </button>
            ))}
          </div>
        </div>
        {view === 'library' && (
          <div className="pm-bar-row pm-find">
            <input className="pm-search" type="search" value={query} placeholder={t.search} aria-label={t.search}
              onChange={(e) => setQuery(e.target.value)} />
            {/* Phones choose the category here; larger screens use the buttons below. */}
            <select className="pm-select" value={cat} aria-label={t.category}
              onChange={(e) => { setCat(e.target.value as typeof cat); if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView(); }}>
              <option value="all">{t.all}</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{catName(c)}</option>)}
            </select>
          </div>
        )}
        {view === 'library' && (
          <div className="pm-chips" onClick={(e) => (e.target as HTMLElement).closest('button')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })}>
            <button type="button" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>{t.allShort}</button>
            {categories.map((c) => (
              <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                {catName(c)}
              </button>
            ))}
          </div>
        )}
      </div>

      {incoming && (
        <div className="pm-incoming" role="alert">
          <p>{t.incoming(Object.keys(incoming.list).length)}</p>
          <div>
            <button type="button" className="pm-btn is-main" onClick={() => take(incoming)}>{t.useIncoming}</button>
            <button type="button" className="pm-btn" onClick={() => setIncoming(null)}>{t.keepMine}</button>
          </div>
        </div>
      )}

      {view === 'library' && (
        <div className="pm-library">
          {poojas.length > 0 && !q && cat === 'all' && (
            <section className="pm-poojas">
              <h2>{t.poojas}<span>{t.poojasSub}</span></h2>
              {/* Phones show the first six until the button is pressed (materials.css). */}
              <ul className={allPoojas ? 'is-all' : undefined}>
                {poojas.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="pm-pooja" onClick={() => choose(p)}>
                      {mode !== 'ml' && <span className="pm-name" lang="en">{p.nameEn}</span>}
                      {mode !== 'en' && <span className={mode === 'both' ? 'pm-name-ml' : 'pm-name'} lang="ml">{p.nameMl}</span>}
                      <span className="pm-pooja-meta">{t.items(p.lines.filter((l) => byId.has(l.m)).length)}{!p.published && ` · ${t.draft}`}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {poojas.length > 6 && (
                <button type="button" className="pm-btn pm-more" aria-expanded={allPoojas} onClick={(e) => {
                  setAllPoojas(!allPoojas);
                  if (allPoojas) e.currentTarget.closest('section')?.scrollIntoView();
                }}>{allPoojas ? t.fewerPoojas : t.morePoojas(poojas.length)}</button>
              )}
            </section>
          )}
          {shown.length === 0 && (
            <div className="pm-empty">
              <p>{t.none}</p>
              <button type="button" className="pm-btn" onClick={() => { setQuery(''); setCat('all'); }}>{t.clearSearch}</button>
            </div>
          )}
          {group(shown).map(({ c, rows }) => (
            <section key={c.id}>
              <h2>{catName(c)}{mode === 'both' && <span lang={ui === 'ml' ? 'en' : 'ml'}>{ui === 'ml' ? c.en : c.ml}</span>}</h2>
              <ul className="pm-grid">
                {rows.map((m) => (
                  <li key={m.id} className={list[m.id] ? 'pm-card is-picked' : 'pm-card'}>
                    <button type="button" className="pm-card-open" onClick={() => setOpen(m)} aria-label={`${t.details}: ${names(m)}`}>
                      <span className="pm-photo"><Photo m={m} /></span>
                      <span className="pm-card-name"><Name m={m} /></span>
                    </button>
                    {list[m.id] && qtyFields(m)}
                    <button type="button" className="pm-pick" aria-pressed={!!list[m.id]} aria-label={`${list[m.id] ? t.remove : t.add}: ${m.en}`} onClick={() => toggle(m)}>
                      {list[m.id] ? `✓ ${t.added}` : `+ ${t.add}`}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {view === 'list' && picked.length === 0 && ready && (
        <div className="pm-empty">
          <h2>{t.empty}</h2>
          <p>{t.emptySub}</p>
          <button type="button" className="pm-btn is-main" onClick={() => go('library')}>{t.browse}</button>
        </div>
      )}

      {view === 'list' && picked.length > 0 && (
        <div className="pm-list">
          {previous && (
            <p className="pm-aside" role="status">
              {t.setAside(Object.keys(previous.list).length)}
              <button type="button" onClick={() => { take(previous); setPrevious(null); }}>{t.bringBack}</button>
              <button type="button" aria-label={t.close} onClick={() => setPrevious(null)}>×</button>
            </p>
          )}
          {current && <h2 className="pm-list-title">{poojaName(current)}</h2>}
          {current && !current.published && <p className="pm-note">{t.draftNote}</p>}
          <div className="pm-list-head">
            <div className="pm-progress">
              <strong>{t.done(finished, picked.length)}</strong>
              <progress value={finished} max={picked.length} />
            </div>
            <div className="pm-actions">
              <button type="button" className="pm-btn is-main" onClick={whatsapp}>{t.whatsapp}</button>
              <button type="button" className="pm-btn" onClick={() => window.print()}>{t.print}</button>
              <button type="button" className="pm-btn" onClick={copyText} aria-live="polite">{copyMsg || t.copy}</button>
              <button type="button" className="pm-btn is-quiet" onClick={() => { if (confirm(t.confirmClear)) setList({}); }}>{t.clear}</button>
            </div>
          </div>
          {group(picked).map(({ c, rows }) => (
            <section key={c.id}>
              <h2>{catName(c)}<span>{ui === 'ml' ? c.shopMl : c.shopEn}</span></h2>
              <ul className="pm-rows">
                {rows.map((m) => {
                  const e = list[m.id];
                  return (
                    <li key={m.id} className={e.status !== 'need' ? 'pm-row is-done' : 'pm-row'}>
                      <button type="button" className="pm-row-open" onClick={() => setOpen(m)} aria-label={`${t.details}: ${names(m)}`}>
                        <span className="pm-photo"><Photo m={m} /></span>
                        <span className="pm-row-name"><Name m={m} />{noteOf(m.id) && <span className="pm-note">{noteOf(m.id)}</span>}</span>
                      </button>
                      {qtyFields(m)}
                      <div className="pm-status">
                        {(['have', 'bought'] as const).map((s) => (
                          <button key={s} type="button" aria-pressed={e.status === s} aria-label={`${t[s]}: ${m.en}`}
                            onClick={() => patch(m.id, { status: e.status === s ? 'need' : s })}>{t[s]}</button>
                        ))}
                        <button type="button" className="pm-x" aria-label={`${t.remove}: ${m.en}`} onClick={() => toggle(m)}>✕</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {view === 'library' && picked.length > 0 && (
        <button type="button" className="pm-float" onClick={() => go('list')}>
          <span>{t.items(picked.length)}</span><strong>{t.view} →</strong>
        </button>
      )}

      <dialog ref={dialog} className="pm-dialog" aria-label={open ? names(open) : t.details}
        onClose={() => setOpen(null)} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
        {open && (() => {
          const c = categories.find((x) => x.id === open.category)!;
          const tips = [ui !== 'ml' || mode === 'both' ? open.tipEn : '', ui === 'ml' || mode === 'both' ? open.tipMl : ''].filter(Boolean);
          return (
            <div className="pm-dialog-in">
              <button type="button" className="pm-dialog-x" aria-label={t.close} onClick={() => dialog.current?.close()}>✕</button>
              <div className="pm-photo"><Photo m={open} eager /></div>
              <div className="pm-dialog-body">
                <h2><Name m={open} /></h2>
                {tips.length > 0 && <div className="pm-tip"><h3>{t.tip}</h3>{tips.map((x) => <p key={x}>{x}</p>)}</div>}
                <div className="pm-where"><h3>{t.where}</h3><p>{ui === 'ml' ? c.shopMl : c.shopEn}</p></div>
                {list[open.id] && qtyFields(open)}
                <button type="button" className="pm-btn is-main" aria-pressed={!!list[open.id]} onClick={() => toggle(open)}>
                  {list[open.id] ? t.remove : t.add}
                </button>
                {open.credit && (
                  <p className="pm-credit">{t.photo}: {open.credit.author || 'Wikimedia Commons'},{' '}
                    {open.credit.licenseUrl ? <a href={open.credit.licenseUrl} target="_blank" rel="noopener">{open.credit.license}</a> : open.credit.license},{' '}
                    <a href={open.credit.source} target="_blank" rel="noopener">Wikimedia Commons</a> (resized or cropped)</p>
                )}
              </div>
            </div>
          );
        })()}
      </dialog>

      {/* Printed sheet: only this part appears on paper. */}
      {view === 'list' && picked.length > 0 && (
        <div className="pm-print">
          <header><strong>{title}</strong><span>Naaga Foundation · {t.date}: ____________</span></header>
          {group(picked).map(({ c, rows }) => (
            <table key={c.id}>
              <thead><tr><th colSpan={3}>{catName(c)}</th><th>{t.qty}</th><th>{t.tick}</th></tr></thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td>{m.id}</td>
                    <td>{m.photo && <img src={m.photo} alt="" />}</td>
                    <td><Name m={m} />{noteOf(m.id) && <span className="pm-note">{noteOf(m.id)}</span>}</td>
                    <td>{qtyText(m.id)}</td>
                    <td>{list[m.id].status !== 'need' ? '☑' : '☐'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      )}
    </div>
  );
}
