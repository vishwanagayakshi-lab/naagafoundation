import { useState, useMemo } from "react";
import {
  useCtrlHeld, CopyableText, downloadCSV, ExportCsvButton,
  useRowSelection, HeaderCheckbox, BulkDeleteBar, bulkSoftDelete,
} from "./tableShared";
import { sanitizePhone } from "@/lib/phone";

const PAGE_SIZE = 25;
const ACCENT = "#3fae84";

function PBtn({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid #243b31", background: disabled ? "#141f19" : "#182821", color: disabled ? "#2d4a3b" : "#c7d6cd", cursor: disabled ? "default" : "pointer", fontWeight: 600 }}>
      {children}
    </button>
  );
}
function PagBar({ page, total, onChange }: { page: number; total: number; onChange: (p: number) => void }) {
  const count = Math.ceil(total / PAGE_SIZE);
  if (count <= 1) return null;
  const from = page * PAGE_SIZE + 1;
  const to   = Math.min((page + 1) * PAGE_SIZE, total);
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px", borderTop: "1px solid #1a2b23", fontSize: 12, color: "#a9bdb0" }}>
      <span>{from}–{to} of {total}</span>
      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
        <PBtn onClick={() => onChange(0)}         disabled={page === 0}>«</PBtn>
        <PBtn onClick={() => onChange(page - 1)}  disabled={page === 0}>‹</PBtn>
        <span style={{ padding: "4px 10px", borderRadius: 6, background: "rgba(63,174,132,0.12)", color: "#3fae84", fontWeight: 600 }}>{page + 1} / {count}</span>
        <PBtn onClick={() => onChange(page + 1)}  disabled={page >= count - 1}>›</PBtn>
        <PBtn onClick={() => onChange(count - 1)} disabled={page >= count - 1}>»</PBtn>
      </div>
    </div>
  );
}

export type Devotee = {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  nakshatra: string;
  preferred_language: string;
  firstSeen: string;
  lastSeen: string;
  darsanamCount: number;
  eventCount: number;
  totalDakshina: number;
  photoUrl: string | null;
  tags: string[];
};

// ── Helpers ──────────────────────────────────────────────────────────────────
const labelSt: React.CSSProperties = {
  fontSize: 10, fontWeight: 600, letterSpacing: "0.08em",
  textTransform: "uppercase", color: "#a9bdb0", display: "block", marginBottom: 4,
};
const inputSt: React.CSSProperties = {
  width: "100%", padding: "7px 10px", borderRadius: 7,
  border: "1px solid #243b31", fontSize: 13, background: "#182821",
  fontFamily: "inherit", boxSizing: "border-box", color: "#eef5f0",
};

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function fmtInr(paise: number) {
  return (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
}
function Field({ label, value, ctrlHeld }: { label: string; value?: string | null; ctrlHeld: boolean }) {
  return (
    <div>
      <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#a9bdb0", margin: "0 0 3px" }}>{label}</p>
      <p style={{ fontSize: 13, color: value ? "#eef5f0" : "#6f8579", margin: 0, fontWeight: value ? 500 : 400 }}>
        <CopyableText value={value ?? ""} ctrlHeld={ctrlHeld}>{value || "—"}</CopyableText>
      </p>
    </div>
  );
}

// ── Detail panel ─────────────────────────────────────────────────────────────
function DevoteePanel({ devotee, onClose, onUpdated }: {
  devotee: Devotee;
  onClose: () => void;
  onUpdated: (d: Devotee) => void;
}) {
  const [editing, setEditing]   = useState(false);
  const [name, setName]         = useState(devotee.name);
  const [email, setEmail]       = useState(devotee.email);
  const [phone, setPhone]       = useState(devotee.phone);
  const [city, setCity]         = useState(devotee.city);
  const [nakshatra, setNakshatra] = useState(devotee.nakshatra);
  const [language, setLanguage] = useState(devotee.preferred_language);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState("");
  const ctrlHeld = useCtrlHeld();

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/devotee/update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: devotee.id, full_name: name, email, phone, city, nakshatra, preferred_language: language }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Update failed");
      const cleanPhone = sanitizePhone(phone);
      onUpdated({ ...devotee, name, email, phone: cleanPhone, city, nakshatra, preferred_language: language });
      setPhone(cleanPhone);
      setEditing(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    setName(devotee.name); setEmail(devotee.email); setPhone(devotee.phone);
    setCity(devotee.city); setNakshatra(devotee.nakshatra);
    setLanguage(devotee.preferred_language);
    setEditing(false); setError("");
  }

  return (
    <div style={{
      position: "fixed", top: 0, right: 0, height: "100vh", width: "min(400px, 100vw)",
      background: "#182821", borderLeft: "1px solid #243b31",
      boxShadow: "-4px 0 24px rgba(63,174,132,0.1)",
      zIndex: 50, overflowY: "auto", display: "flex", flexDirection: "column",
      fontFamily: "'Inter Variable','Inter',system-ui,sans-serif",
    }}>

      {/* ── Header ── */}
      <div style={{ padding: "20px 24px 18px", borderBottom: "1px solid #243b31", display: "flex", gap: 14, alignItems: "flex-start", flexShrink: 0 }}>
        <div style={{ flexShrink: 0 }}>
          {devotee.photoUrl ? (
            <a href={devotee.photoUrl} target="_blank" rel="noreferrer">
              <img src={devotee.photoUrl} alt={devotee.name}
                style={{ width: 60, height: 60, borderRadius: "50%", objectFit: "cover", objectPosition: "top", border: "2px solid #243b31", display: "block" }} />
            </a>
          ) : (
            <div style={{ width: 60, height: 60, borderRadius: "50%", background: "linear-gradient(135deg,#b4823e,#7c5a28)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 22, fontWeight: 700 }}>
              {devotee.name?.[0]?.toUpperCase() ?? "?"}
            </div>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ margin: "0 0 3px", fontSize: 16, fontWeight: 700, color: "#eef5f0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{devotee.name}</h2>
          <p style={{ margin: "0 0 2px", fontSize: 12, color: "#a9bdb0" }}>{devotee.email}</p>
          <p style={{ margin: 0, fontSize: 12, color: "#6f8579" }}>{devotee.phone || "—"}</p>
        </div>
        <button onClick={onClose} style={{ width: 30, height: 30, borderRadius: 7, border: "1.5px solid #243b31", background: "#141f19", color: "#a9bdb0", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>✕</button>
      </div>

      {/* ── Photo (large) ── */}
      {devotee.photoUrl && (
        <a href={devotee.photoUrl} target="_blank" rel="noreferrer" style={{ display: "block", flexShrink: 0 }}>
          <img src={devotee.photoUrl} alt={devotee.name}
            style={{ width: "100%", maxHeight: 200, objectFit: "cover", objectPosition: "top", display: "block" }} />
        </a>
      )}

      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>

        {/* ── Activity summary ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          {[
            { label: "Darsanam",   value: devotee.darsanamCount > 0 ? String(devotee.darsanamCount) : "—" },
            { label: "Events",   value: devotee.eventCount > 0 ? String(devotee.eventCount) : "—" },
            { label: "Dakshina", value: devotee.totalDakshina > 0 ? fmtInr(devotee.totalDakshina) : "—" },
          ].map(s => (
            <div key={s.label} style={{ background: "#141f19", border: "1px solid #243b31", borderRadius: 10, padding: "12px 14px" }}>
              <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#a9bdb0", margin: "0 0 5px" }}>{s.label}</p>
              <p style={{ fontSize: 17, fontWeight: 700, color: "#eef5f0", margin: 0, letterSpacing: "-0.02em" }}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* ── Contact details ── */}
        <div style={{ background: "#141f19", borderRadius: 10, border: "1px solid #243b31", padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <p style={{ margin: 0, fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#a9bdb0" }}>Contact Details</p>
            {!editing ? (
              <button onClick={() => setEditing(true)} style={{ fontSize: 11, padding: "3px 12px", borderRadius: 6, border: "1px solid #2d4a3b", background: "rgba(63,174,132,0.12)", color: "#3fae84", cursor: "pointer", fontWeight: 600 }}>
                Edit
              </button>
            ) : (
              <div style={{ display: "flex", gap: 6 }}>
                <button onClick={cancelEdit} style={{ fontSize: 11, padding: "3px 10px", borderRadius: 6, border: "1px solid #243b31", background: "#182821", color: "#a9bdb0", cursor: "pointer" }}>Cancel</button>
                <button onClick={handleSave} disabled={saving} style={{ fontSize: 11, padding: "3px 12px", borderRadius: 6, border: "none", background: "#3fae84", color: "#fff", cursor: "pointer", fontWeight: 600, opacity: saving ? 0.7 : 1 }}>
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            )}
          </div>

          {error && <p style={{ fontSize: 11, color: "#ef4444", margin: "0 0 10px" }}>{error}</p>}

          {editing ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 14px" }}>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelSt}>Full Name</label>
                <input value={name} onChange={e => setName(e.target.value)} style={inputSt} />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelSt}>Email</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} style={inputSt} />
              </div>
              <div>
                <label style={labelSt}>Phone</label>
                <input value={phone} onChange={e => setPhone(e.target.value)} style={inputSt} />
              </div>
              <div>
                <label style={labelSt}>City</label>
                <input value={city} onChange={e => setCity(e.target.value)} style={inputSt} />
              </div>
              <div>
                <label style={labelSt}>Nakshatra</label>
                <input value={nakshatra} onChange={e => setNakshatra(e.target.value)} style={inputSt} />
              </div>
              <div>
                <label style={labelSt}>Language</label>
                <select value={language} onChange={e => setLanguage(e.target.value)} style={inputSt}>
                  {["English","Tamil","Malayalam","Telugu","Kannada","Hindi","Other"].map(l => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 16px" }}>
              <Field label="City"         value={devotee.city} ctrlHeld={ctrlHeld} />
              <Field label="Nakshatra"    value={devotee.nakshatra} ctrlHeld={ctrlHeld} />
              <Field label="Language"     value={devotee.preferred_language} ctrlHeld={ctrlHeld} />
              <Field label="First Contact" value={fmt(devotee.firstSeen)} ctrlHeld={ctrlHeld} />
              <div style={{ gridColumn: "1 / -1" }}>
                <Field label="Last Seen" value={fmt(devotee.lastSeen)} ctrlHeld={ctrlHeld} />
              </div>
            </div>
          )}
        </div>

        {/* ── Quick actions ── */}
        <div style={{ display: "flex", gap: 8 }}>
          <a href="/admin/darsanam"
             style={{ flex: 1, textAlign: "center", padding: "9px 12px", borderRadius: 8, border: "1px solid #2d4a3b", background: "rgba(63,174,132,0.12)", color: "#3fae84", fontSize: 12, fontWeight: 600, textDecoration: "none" }}>
            Satsang &amp; Darsanam →
          </a>
          <a href={`mailto:${devotee.email}`}
             style={{ flex: 1, textAlign: "center", padding: "9px 12px", borderRadius: 8, border: "1px solid #243b31", background: "#141f19", color: "#a9bdb0", fontSize: 12, fontWeight: 600, textDecoration: "none" }}>
            Send Email →
          </a>
        </div>

      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function DevoteeCRM({ data }: { data: Devotee[] }) {
  const [rows, setRows]       = useState<Devotee[]>(data);
  const [selected, setSelected] = useState<Devotee | null>(null);
  const [query, setQuery]     = useState("");
  const [pageIndex, setPageIndex] = useState(0);
  const ctrlHeld = useCtrlHeld();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return rows;
    return rows.filter(d =>
      d.name.toLowerCase().includes(q) ||
      d.email.includes(q) ||
      d.phone.includes(q)
    );
  }, [rows, query]);

  const filteredIds = useMemo(() => filtered.map(d => d.id), [filtered]);
  const selection = useRowSelection(filteredIds);

  function handleUpdated(updated: Devotee) {
    setRows(prev => prev.map(r => r.id === updated.id ? updated : r));
    setSelected(updated);
  }

  async function handleBulkDelete() {
    setDeleting(true);
    setDeleteError("");
    const ids = Array.from(selection.selected);
    const err = await bulkSoftDelete("/api/admin/devotee/delete", ids);
    if (err) {
      setDeleteError(err);
    } else {
      setRows(prev => prev.filter(r => !ids.includes(r.id)));
      selection.clear();
      if (selected && ids.includes(selected.id)) setSelected(null);
    }
    setDeleting(false);
  }

  const csvColumns = [
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "city", label: "City" },
    { key: "nakshatra", label: "Nakshatra" },
    { key: "preferred_language", label: "Language" },
    { key: "darsanamCount", label: "Darsanam Count" },
    { key: "eventCount", label: "Event Count" },
    { key: "totalDakshina", label: "Total Dakshina (paise)" },
  ];

  return (
    <div style={{ fontFamily: "'Inter Variable','Inter',system-ui,sans-serif" }}>

      {/* Search */}
      <div style={{ marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <input
          type="search"
          placeholder="Search by name, email or phone…"
          value={query}
          onChange={e => { setQuery(e.target.value); setPageIndex(0); }}
          style={{ flex: 1, maxWidth: 420, padding: "10px 16px", borderRadius: 10, fontSize: 13, background: "#182821", border: "1.5px solid #243b31", color: "#eef5f0", outline: "none", fontFamily: "inherit" }}
        />
        <ExportCsvButton onClick={() => downloadCSV(filtered as unknown as Record<string, unknown>[], csvColumns, "devotees")} />
      </div>

      <BulkDeleteBar count={selection.selected.size} onDelete={handleBulkDelete} onClear={selection.clear} busy={deleting} />
      {deleteError && (
        <div style={{ marginBottom: 12, padding: "8px 12px", borderRadius: 7, background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", fontSize: 12, color: "#dc2626" }}>
          {deleteError}
        </div>
      )}

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 16, marginBottom: 24 }}>
        {[
          { label: "Total Devotees",     value: rows.length },
          { label: "Darsanam Seekers",     value: rows.filter(d => d.darsanamCount > 0).length },
          { label: "Event Participants", value: rows.filter(d => d.eventCount > 0).length },
          { label: "Darsanam + Event",     value: rows.filter(d => d.darsanamCount > 0 && d.eventCount > 0).length },
        ].map(s => (
          <div key={s.label} style={{ background: "#182821", border: "1px solid #243b31", borderRadius: 14, padding: "20px 24px", boxShadow: "0 2px 8px rgba(63,174,132,0.06)" }}>
            <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "#a9bdb0", margin: "0 0 8px" }}>{s.label}</p>
            <p style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1, color: "#eef5f0", margin: 0 }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div style={{ background: "#182821", border: "1px solid #243b31", borderRadius: 14, overflow: "hidden", boxShadow: "0 2px 8px rgba(63,174,132,0.06)" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#141f19", borderBottom: "1px solid rgba(63,174,132,0.2)" }}>
                <th style={{ padding: "11px 8px 11px 16px", width: 1 }}>
                  <HeaderCheckbox checked={selection.allSelected} indeterminate={selection.someSelected} onChange={selection.toggleAll} />
                </th>
                {[["Name","left"],["Email","left"],["Phone","left"],["First Contact","left"],["Last Seen","left"],["Darsanam","right"],["Events","right"],["Dakshina","right"]].map(([h, a]) => (
                  <th key={h} style={{ padding: "11px 16px", fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#a9bdb0", textAlign: a as "left" | "right" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE).map((d, i) => (
                <tr key={d.id}
                  onClick={() => setSelected(prev => prev?.id === d.id ? null : d)}
                  style={{
                    borderTop: i > 0 ? "1px solid #1a2b23" : "none",
                    cursor: "pointer",
                    background: selected?.id === d.id ? "rgba(63,174,132,0.08)" : "transparent",
                    transition: "background 0.1s",
                  }}
                  onMouseEnter={e => { if (selected?.id !== d.id) (e.currentTarget as HTMLElement).style.background = "rgba(63,174,132,0.06)"; }}
                  onMouseLeave={e => { if (selected?.id !== d.id) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  <td style={{ padding: "11px 8px 11px 16px" }} onClick={e => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selection.selected.has(d.id)}
                      onChange={() => selection.toggle(d.id)}
                      style={{ width: 15, height: 15, cursor: "pointer", accentColor: ACCENT }}
                    />
                  </td>
                  <td style={{ padding: "11px 16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {d.photoUrl ? (
                        <img src={d.photoUrl} alt={d.name} style={{ width: 30, height: 30, borderRadius: "50%", objectFit: "cover", objectPosition: "top", flexShrink: 0, border: "1px solid #243b31" }} />
                      ) : (
                        <div style={{ width: 30, height: 30, borderRadius: "50%", background: "linear-gradient(135deg,#b4823e,#7c5a28)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                          {d.name?.[0]?.toUpperCase() ?? "?"}
                        </div>
                      )}
                      <div>
                        <p style={{ fontWeight: 500, color: "#eef5f0", margin: "0 0 3px" }}>
                          <CopyableText value={d.name} ctrlHeld={ctrlHeld}>{d.name}</CopyableText>
                        </p>
                        <div style={{ display: "flex", gap: 4 }}>
                          {d.tags.map(t => (
                            <span key={t} style={{ fontSize: 10, padding: "1px 7px", borderRadius: 99, fontWeight: 500, background: t === "Darsanam" ? "rgba(128,101,168,0.15)" : "rgba(63,174,132,0.12)", color: t === "Darsanam" ? "#b9a0e0" : "#7af0bf" }}>{t}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: "11px 16px", color: "#a9bdb0", fontSize: 12 }}>
                    <CopyableText value={d.email} ctrlHeld={ctrlHeld}>{d.email}</CopyableText>
                  </td>
                  <td style={{ padding: "11px 16px", color: "#a9bdb0", fontSize: 12 }}>
                    <CopyableText value={d.phone} ctrlHeld={ctrlHeld}>{d.phone || "—"}</CopyableText>
                  </td>
                  <td style={{ padding: "11px 16px", color: "#a9bdb0", fontSize: 12, whiteSpace: "nowrap" }}>{fmt(d.firstSeen)}</td>
                  <td style={{ padding: "11px 16px", color: "#a9bdb0", fontSize: 12, whiteSpace: "nowrap" }}>{fmt(d.lastSeen)}</td>
                  <td style={{ padding: "11px 16px", textAlign: "right", color: "#eef5f0", fontWeight: 500 }}>{d.darsanamCount || "—"}</td>
                  <td style={{ padding: "11px 16px", textAlign: "right", color: "#eef5f0", fontWeight: 500 }}>{d.eventCount || "—"}</td>
                  <td style={{ padding: "11px 16px", textAlign: "right", color: "#7af0bf", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                    {d.totalDakshina > 0 ? fmtInr(d.totalDakshina) : "—"}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ padding: "48px", textAlign: "center", color: "#6f8579", fontSize: 13 }}>No devotees found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <PagBar page={pageIndex} total={filtered.length} onChange={setPageIndex} />
      </div>

      {selected && (
        <DevoteePanel devotee={selected} onClose={() => setSelected(null)} onUpdated={handleUpdated} />
      )}
    </div>
  );
}
