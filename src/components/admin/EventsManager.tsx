import { useState } from "react";
import { useCtrlHeld, CopyableText, downloadCSV } from "./tableShared";
import { formatMoney } from "@/lib/currency";

// Half-hour marks, 6:00 AM–11:00 PM, for the per-day start/end time pickers.
// Value is 24h "HH:MM" (matches what an <input type="time"> would give,
// and what slotsWithinRange in @/lib/prasnaSlots expects).
const HOUR_OPTIONS: { value: string; label: string }[] = Array.from({ length: 35 }, (_, i) => {
  const totalMin = 6 * 60 + i * 30;
  const h24 = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const period = h24 < 12 ? "AM" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { value: `${String(h24).padStart(2, "0")}:${String(m).padStart(2, "0")}`, label: `${h12}:${String(m).padStart(2, "0")} ${period}` };
});

const PAGE_SIZE = 25;

const CATEGORY_BADGE: Record<string, { bg: string; fg: string; bdr: string; label: string }> = {
  darsanam:     { bg: "rgba(180,130,62,0.15)", fg: "#e2b566", bdr: "rgba(180,130,62,0.3)", label: "Athmeeya Darsanam" },
  consultation: { bg: "rgba(239,68,68,0.12)",  fg: "#f87171", bdr: "rgba(239,68,68,0.3)",  label: "Private Consultation" },
  satsang:      { bg: "rgba(63,174,132,0.15)", fg: "#7af0bf", bdr: "rgba(63,174,132,0.3)", label: "Satsang" },
  general:      { bg: "rgba(128,101,168,0.15)", fg: "#b9a0e0", bdr: "rgba(128,101,168,0.3)", label: "Event" },
};

// ── Dark-theme tokens ──────────────────────────────────────────────────────
const D = {
  bg:       "#0a0f0c",
  card:     "#182821",
  cardBdr:  "#243b31",
  thead:    "#141f19",
  rowHover: "rgba(63,174,132,0.06)",
  bdr:      "#243b31",
  txt:      "#eef5f0",
  txt2:     "#a9bdb0",
  txt3:     "#6f8579",
  accent:   "#3fae84",
  accentHi: "#7af0bf",
  green:    "#3fae84",
  red:      "#f87171",
  inp:      "#0a0f0c",
  inpBdr:   "#243b31",
};

function PBtn({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: "4px 10px", borderRadius: 6,
      border: `1px solid ${D.bdr}`,
      background: disabled ? "transparent" : D.card,
      color: disabled ? D.txt3 : D.txt2,
      cursor: disabled ? "default" : "pointer",
      fontWeight: 600, fontSize: 13,
    }}>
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
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px", borderTop: `1px solid ${D.bdr}`, fontSize: 12, color: D.txt3 }}>
      <span>{from}–{to} of {total}</span>
      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
        <PBtn onClick={() => onChange(0)}         disabled={page === 0}>«</PBtn>
        <PBtn onClick={() => onChange(page - 1)}  disabled={page === 0}>‹</PBtn>
        <span style={{ padding: "4px 10px", borderRadius: 6, background: "rgba(63,174,132,0.15)", color: D.accentHi, fontWeight: 600 }}>{page + 1} / {count}</span>
        <PBtn onClick={() => onChange(page + 1)}  disabled={page >= count - 1}>›</PBtn>
        <PBtn onClick={() => onChange(count - 1)} disabled={page >= count - 1}>»</PBtn>
      </div>
    </div>
  );
}

type NFEvent = {
  id: string;
  name: string;
  description: string | null;
  event_date: string | null;
  event_end_date: string | null;
  event_time: string | null;
  event_end_time: string | null;
  in_person: boolean;
  online: boolean;
  capacity: number | null;
  dakshina_paise: number;
  currency: string | null;
  location: string | null;
  location_address: string | null;
  location_map_url: string | null;
  is_active: boolean;
  category: "darsanam" | "general" | "satsang" | "consultation";
  created_at: string;
  registration_count: number;
  total_collected: number;
};

type Props = {
  initialEvents: NFEvent[];
  tableError?: string | null;
};

function fmtInr(paise: number, currency?: string | null) {
  return formatMoney(paise / 100, currency);
}
function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
}
// Shows a range ("13 – 14 Oct 2026") when the event spans multiple days.
function fmtDateRange(start: string | null, end: string | null) {
  if (!start) return "—";
  if (!end || end === start) return fmtDate(start);
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
    return `${s.getDate()} – ${fmtDate(end)}`;
  }
  return `${fmtDate(start)} – ${fmtDate(end)}`;
}

// Every calendar date from start to end (inclusive), as YYYY-MM-DD strings.
// Used to drive the per-day slot config rows — a single-day event (no end
// date, or end === start) collapses to just one day.
function dateRange(start: string, end: string): string[] {
  if (!start) return [];
  const days: string[] = [];
  // Parsed and stepped entirely in UTC — mixing local-time parsing with
  // toISOString() (UTC) rolls the date back a day in any timezone ahead of
  // UTC (e.g. IST), which is exactly the bug this caused before.
  const cur = new Date(start + "T00:00:00Z");
  const last = new Date((end || start) + "T00:00:00Z");
  if (isNaN(cur.getTime()) || isNaN(last.getTime()) || last < cur) return [start];
  while (cur <= last) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

const SQL_HINT = `CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  event_date DATE,
  event_time TEXT DEFAULT '09:00',
  capacity INTEGER,
  dakshina_paise INTEGER DEFAULT 0,
  location TEXT,
  location_address TEXT,
  location_map_url TEXT,
  currency TEXT DEFAULT 'INR',
  event_end_date DATE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE event_registrations
  ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);`;

const inputStyle: React.CSSProperties = {
  padding: "9px 12px", borderRadius: 8, fontSize: 13,
  background: D.inp, border: `1.5px solid ${D.inpBdr}`,
  color: D.txt, outline: "none", fontFamily: "inherit", width: "100%",
};

type DaySlots = { start: string; end: string };

type FormState = {
  name: string; description: string; event_date: string; event_end_date: string; event_time: string; event_end_time: string;
  in_person: boolean; online: boolean;
  capacity: string; dakshina: string; currency: string; location: string;
  location_address: string; location_map_url: string; category: string;
  // Keyed by session_date (YYYY-MM-DD) — one entry per day in the event's
  // date range. Keyed by date rather than array index so entries survive
  // the date range shrinking/growing while editing without losing data
  // for days still in range.
  daySlots: Record<string, DaySlots>;
};

const EMPTY_FORM: FormState = {
  name: "", description: "", event_date: "", event_end_date: "", event_time: "09:00", event_end_time: "",
  in_person: true, online: false,
  capacity: "", dakshina: "", currency: "INR", location: "",
  location_address: "", location_map_url: "", category: "general",
  daySlots: {},
};

function eventToForm(ev: NFEvent, daySlots: Record<string, DaySlots> = {}): FormState {
  return {
    name:        ev.name,
    description: ev.description ?? "",
    event_date:  ev.event_date  ?? "",
    event_end_date: ev.event_end_date ?? "",
    event_time:  ev.event_time  ?? "09:00",
    event_end_time: ev.event_end_time ?? "",
    in_person: ev.in_person ?? true,
    online: ev.online ?? false,
    capacity:    ev.capacity    != null ? String(ev.capacity) : "",
    dakshina:    ev.dakshina_paise > 0 ? String(ev.dakshina_paise / 100) : "",
    currency:    ev.currency    ?? "INR",
    location:    ev.location    ?? "",
    location_address: ev.location_address ?? "",
    location_map_url: ev.location_map_url ?? "",
    category:    ev.category,
    daySlots,
  };
}

// ── Must be defined OUTSIDE the parent component so React doesn't remount on every render ──
function Modal({ title, subtitle, error, form, setForm, onClose, onSubmit, submitting, submitLabel }: {
  title: string; subtitle: string; error: string;
  form: FormState; setForm: React.Dispatch<React.SetStateAction<FormState>>;
  onClose: () => void; onSubmit: (e: React.FormEvent) => void;
  submitting: boolean; submitLabel: string;
}) {
  function field(key: keyof FormState, label: string, type = "text", placeholder = "") {
    return (
      <div key={key} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <label style={{ fontSize: 12, fontWeight: 500, color: D.txt3, letterSpacing: "0.03em" }}>{label}</label>
        <input
          type={type}
          value={form[key]}
          onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
          placeholder={placeholder}
          required={key === "name"}
          style={inputStyle}
        />
      </div>
    );
  }

  function textareaField(key: keyof FormState, label: string, placeholder = "") {
    return (
      <div key={key} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <label style={{ fontSize: 12, fontWeight: 500, color: D.txt3, letterSpacing: "0.03em" }}>{label}</label>
        <textarea
          value={form[key]}
          onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
          placeholder={placeholder}
          rows={2}
          style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }}
        />
      </div>
    );
  }

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ background: D.card, border: `1px solid ${D.cardBdr}`, borderRadius: 16, boxShadow: "0 16px 48px rgba(0,0,0,0.6)", width: "100%", maxWidth: 480, margin: "0 16px", padding: 32, maxHeight: "90vh", overflowY: "auto" }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: D.txt, letterSpacing: "-0.02em", margin: "0 0 4px" }}>{title}</h2>
        <p style={{ fontSize: 13, color: D.txt3, margin: "0 0 24px" }}>{subtitle}</p>
        {error && (
          <div style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 8, fontSize: 13, background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.3)", color: D.red }}>
            {error}
          </div>
        )}
        <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Type */}
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, fontWeight: 500, color: D.txt3, letterSpacing: "0.03em" }}>Type</label>
            <select
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
              style={{ ...inputStyle, cursor: "pointer" }}
            >
              <option value="general">General Event / Homam</option>
              <option value="darsanam">Athmeeya Darsanam Session</option>
              <option value="consultation">Private Consultation Session</option>
              <option value="satsang">Satsang</option>
            </select>
          </div>
          {field("name",        "Event Name *",                         "text",   form.category === "darsanam" ? "Athmeeya Darsanam — July 2026 Coimbatore" : form.category === "satsang" ? "Satsang — Coimbatore" : "Navagraha Homam")}
          {field("description", form.category === "satsang" ? "Topic (shown on the Satsang page)" : "Description", "text", form.category === "satsang" ? "What this Satsang will cover..." : "Brief description...")}
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1 }}>{field("event_date",     "Start Date", "date", "")}</div>
            <div style={{ flex: 1 }}>{field("event_end_date", "End Date (leave blank for a single day)", "date", "")}</div>
          </div>
          {form.category !== "darsanam" && (
            <>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}>{field("event_time",     "Start Time", "time", "")}</div>
                <div style={{ flex: 1 }}>{field("event_end_time", "End Time (optional)", "time", "")}</div>
              </div>
              {field("location",    "Location (short label, shown on the site)", "text", "Naaga Foundation Ashram, Coimbatore")}
              {field("capacity",    "Capacity (leave blank for unlimited)", "number", "50")}
            </>
          )}
          {form.category === "satsang" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <label style={{ fontSize: 12, fontWeight: 500, color: D.txt3, letterSpacing: "0.03em" }}>Attendance (shown as Yes/No on the public page)</label>
              <div style={{ display: "flex", gap: 16 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: D.txt2, cursor: "pointer" }}>
                  <input type="checkbox" checked={form.in_person} onChange={e => setForm(f => ({ ...f, in_person: e.target.checked }))} />
                  In Person
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: D.txt2, cursor: "pointer" }}>
                  <input type="checkbox" checked={form.online} onChange={e => setForm(f => ({ ...f, online: e.target.checked }))} />
                  Online
                </label>
              </div>
              {form.online && (
                <p style={{ fontSize: 11.5, color: D.txt3, margin: "2px 0 0" }}>
                  The live link isn't collected here — share it with registrants yourself (e.g. by replying to their confirmation email) closer to the date.
                </p>
              )}
            </div>
          )}
          {/* Full address + map link — same two fields regardless of
              category, not just Athmeeya Darsanam (used in confirmation emails there,
              and as the venue shown on the public page for Satsang/general). */}
          {textareaField("location_address", "Full Address (used in confirmation emails / public page)", "Street, Area, City - PIN Code")}
          {field("location_map_url", "Map Link (used in confirmation emails / public page)", "url", "https://maps.app.goo.gl/...")}
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 2 }}>{field("dakshina",  "Dakshina Amount",  "number", "10000")}</div>
            <div style={{ flex: 1 }}>{field("currency",  "Currency",         "text",   "INR")}</div>
          </div>
          {form.category === "darsanam" && (
            <>
              {form.event_date && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 500, color: D.txt3, letterSpacing: "0.03em" }}>
                    Operating Hours, Per Day (optional)
                  </label>
                  <p style={{ fontSize: 11.5, color: D.txt3, margin: "0 0 2px" }}>
                    Set the hours for each day and devotees will be offered a random available slot within that window (one pre-noon, one post-noon) on the participants page — different devotees see different options, and once picked it's a real lock only admin can change.
                  </p>
                  {dateRange(form.event_date, form.event_end_date).map((day, i) => {
                    const val = form.daySlots[day] ?? { start: "", end: "" };
                    return (
                      <div key={day} style={{ padding: "10px 12px", borderRadius: 8, background: D.inp, border: `1px solid ${D.inpBdr}`, display: "flex", flexDirection: "column", gap: 6 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: D.txt2 }}>Day {i + 1} — {fmtDate(day)}</span>
                        <div style={{ display: "flex", gap: 10 }}>
                          <select
                            value={val.start}
                            onChange={e => setForm(f => ({ ...f, daySlots: { ...f.daySlots, [day]: { start: e.target.value, end: val.end } } }))}
                            style={{ ...inputStyle, flex: 1, cursor: "pointer" }}
                          >
                            <option value="">— start time —</option>
                            {HOUR_OPTIONS.map(h => <option key={h.value} value={h.value}>{h.label}</option>)}
                          </select>
                          <select
                            value={val.end}
                            onChange={e => setForm(f => ({ ...f, daySlots: { ...f.daySlots, [day]: { start: val.start, end: e.target.value } } }))}
                            style={{ ...inputStyle, flex: 1, cursor: "pointer" }}
                          >
                            <option value="">— end time —</option>
                            {HOUR_OPTIONS.map(h => <option key={h.value} value={h.value}>{h.label}</option>)}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
          <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
            <button type="button" onClick={onClose}
              style={{ flex: 1, padding: 10, borderRadius: 8, fontSize: 13, fontWeight: 500, background: "transparent", border: `1.5px solid ${D.bdr}`, color: D.txt2, cursor: "pointer", fontFamily: "inherit" }}>
              Cancel
            </button>
            <button type="submit" disabled={submitting}
              style={{ flex: 1, padding: 10, borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#fff", border: "none", cursor: submitting ? "not-allowed" : "pointer", fontFamily: "inherit", background: `linear-gradient(135deg,${D.accent},#16573f)`, opacity: submitting ? 0.7 : 1 }}>
              {submitting ? "Saving…" : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EventsManager({ initialEvents, tableError }: Props) {
  const [events, setEvents]         = useState<NFEvent[]>(initialEvents);
  const [pageIndex, setPageIndex]   = useState(0);
  const ctrlHeld = useCtrlHeld();

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating]     = useState(false);
  const [createError, setCreateError] = useState("");

  // Edit modal
  const [editingEvent, setEditingEvent] = useState<NFEvent | null>(null);
  const [saving, setSaving]           = useState(false);
  const [editError, setEditError]     = useState("");

  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  function buildPayload() {
    const isDarsanam = form.category === "darsanam";
    return {
      name:           form.name.trim(),
      description:    form.description || null,
      event_date:     form.event_date  || null,
      event_end_date: form.event_end_date || null,
      // Not shown on the Athmeeya Darsanam form (superseded by per-day scheduling /
      // never enforced / superseded by the full address+map below) — null
      // these out rather than carry through whatever was left in state
      // from before switching category to darsanam.
      event_time:     isDarsanam ? null : (form.event_time || null),
      event_end_time: isDarsanam ? null : (form.event_end_time || null),
      in_person: form.in_person,
      online:    form.online,
      capacity:       isDarsanam ? null : (form.capacity ? Number(form.capacity) : null),
      dakshina_paise: form.dakshina    ? Math.round(Number(form.dakshina) * 100) : 0,
      currency:       form.currency.trim().toUpperCase() || "INR",
      location:       isDarsanam ? null : (form.location || null),
      location_address: form.location_address || null,
      location_map_url:  form.location_map_url  || null,
      category:       form.category,
      day_slots: dateRange(form.event_date, form.event_end_date).map(day => ({
        session_date: day,
        start_time: form.daySlots[day]?.start || null,
        end_time: form.daySlots[day]?.end || null,
      })),
    };
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true); setCreateError("");
    const res  = await fetch("/api/admin/events/create", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload()),
    });
    const json = await res.json();
    if (json.ok) {
      setEvents(prev => [{ ...json.event, registration_count: 0, total_collected: 0 }, ...prev]);
      setShowCreate(false);
      setForm(EMPTY_FORM);
      // Event itself saved fine, but its per-day slot config didn't — most
      // likely the prasna_event_days table/columns don't exist yet in this
      // database (pending SQL not run). Surfaced loudly since it's rare.
      if (json.daySlotsError) alert(`Event saved, but its day/slot schedule failed to save:\n\n${json.daySlotsError}`);
    } else {
      setCreateError(json.error ?? "Failed to create event.");
    }
    setCreating(false);
  }

  async function openEdit(ev: NFEvent) {
    setEditingEvent(ev);
    setForm(eventToForm(ev));
    setEditError("");
    if (ev.category === "darsanam") {
      const res = await fetch(`/api/admin/events/day-slots?event_id=${ev.id}`);
      const json = await res.json().catch(() => null);
      if (json?.ok) {
        const daySlots: Record<string, DaySlots> = {};
        for (const row of json.days) {
          daySlots[row.session_date] = { start: row.start_time ?? "", end: row.end_time ?? "" };
        }
        setForm(f => ({ ...f, daySlots }));
      }
    }
  }

  function closeEdit() {
    setEditingEvent(null);
    setForm(EMPTY_FORM);
    setEditError("");
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEvent) return;
    setSaving(true); setEditError("");
    const res  = await fetch("/api/admin/events/update", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: editingEvent.id, ...buildPayload() }),
    });
    const json = await res.json();
    if (json.ok) {
      setEvents(prev => prev.map(ev =>
        ev.id === editingEvent.id
          ? { ...ev, ...json.event, registration_count: ev.registration_count, total_collected: ev.total_collected }
          : ev
      ));
      closeEdit();
      if (json.daySlotsError) alert(`Event saved, but its day/slot schedule failed to save:\n\n${json.daySlotsError}`);
    } else {
      setEditError(json.error ?? "Failed to save changes.");
    }
    setSaving(false);
  }

  async function handleToggle(eventId: string, currentActive: boolean) {
    const res = await fetch("/api/admin/events/toggle", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, isActive: !currentActive }),
    });
    if (res.ok) {
      setEvents(prev => prev.map(ev => ev.id === eventId ? { ...ev, is_active: !currentActive } : ev));
    }
  }

  return (
    <div style={{ color: D.txt }}>
      {/* SQL hint */}
      {tableError && (
        <div style={{ padding: "16px 20px", borderRadius: 12, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.25)", fontSize: 13, color: D.red, marginBottom: 20 }}>
          <strong>Events table not found.</strong> Run this SQL in Supabase, then refresh:
          <pre style={{ marginTop: 10, fontSize: 11, color: D.txt3, whiteSpace: "pre-wrap", background: D.inp, padding: "12px 16px", borderRadius: 8, border: `1px solid ${D.bdr}` }}>
            {SQL_HINT}
          </pre>
        </div>
      )}

      {/* Toolbar */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 10, marginBottom: 16 }}>
        <button
          onClick={() => downloadCSV(
            events as unknown as Record<string, unknown>[],
            [
              { key: "name", label: "Name" },
              { key: "category", label: "Category" },
              { key: "event_date", label: "Date" },
              { key: "event_time", label: "Time" },
              { key: "event_end_time", label: "End Time" },
              { key: "in_person", label: "In Person", format: v => (v ? "Yes" : "No") },
              { key: "online", label: "Online", format: v => (v ? "Yes" : "No") },
              { key: "location", label: "Location" },
              { key: "capacity", label: "Capacity" },
              { key: "registration_count", label: "Registrations" },
              { key: "total_collected", label: "Collected (paise)" },
              { key: "is_active", label: "Status", format: v => (v ? "Active" : "Inactive") },
            ],
            "events",
          )}
          style={{ padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 500, color: D.txt2, border: `1px solid ${D.inpBdr}`, cursor: "pointer", background: "transparent" }}
        >
          Export CSV
        </button>
        <button
          onClick={() => { setForm(EMPTY_FORM); setShowCreate(true); }}
          style={{ padding: "8px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#fff", border: "none", cursor: "pointer", background: `linear-gradient(135deg,${D.accent},#16573f)`, boxShadow: "0 2px 12px rgba(63,174,132,0.4)" }}
        >
          + Create Event
        </button>
      </div>

      {/* Table card */}
      <div style={{ background: D.card, border: `1px solid ${D.cardBdr}`, borderRadius: 14, overflow: "hidden", boxShadow: "0 4px 20px rgba(0,0,0,0.4)" }}>
        {events.length === 0 && !tableError ? (
          <p style={{ padding: "64px 24px", textAlign: "center", fontSize: 13, color: D.txt3 }}>
            No events yet. Create your first homam or ritual.
          </p>
        ) : (
          <>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: D.thead, borderBottom: `1px solid ${D.bdr}` }}>
                    {["Event", "Date", "Location", "Capacity", "Registrations", "Collected", "Status", "Actions"].map((h, i) => (
                      <th key={i} style={{ padding: "11px 16px", fontSize: 10, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: D.txt3, textAlign: i >= 3 ? "right" : "left" }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {events.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE).map((ev, i) => (
                    <tr key={ev.id} style={{ borderTop: i > 0 ? `1px solid ${D.bdr}` : undefined, transition: "background 0.1s" }}
                      onMouseEnter={e => (e.currentTarget.style.background = D.rowHover)}
                      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                    >
                      <td style={{ padding: "13px 16px", maxWidth: 240 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
                          <p style={{ fontWeight: 600, color: D.txt, margin: 0 }}>
                            <CopyableText value={ev.name} ctrlHeld={ctrlHeld}>{ev.name}</CopyableText>
                          </p>
                          <span style={{
                            fontSize: 10, padding: "1px 7px", borderRadius: 99, fontWeight: 600, letterSpacing: "0.06em",
                            background: CATEGORY_BADGE[ev.category]?.bg ?? CATEGORY_BADGE.general.bg,
                            color:      CATEGORY_BADGE[ev.category]?.fg ?? CATEGORY_BADGE.general.fg,
                            border:     `1px solid ${CATEGORY_BADGE[ev.category]?.bdr ?? CATEGORY_BADGE.general.bdr}`,
                            flexShrink: 0,
                          }}>
                            {CATEGORY_BADGE[ev.category]?.label ?? "Event"}
                          </span>
                        </div>
                        {ev.description && <p style={{ fontSize: 11, color: D.txt3, margin: "0 0 2px" }}>{ev.description}</p>}
                        {ev.dakshina_paise > 0 && <p style={{ fontSize: 11, color: D.txt2, margin: 0 }}>Dakshina: {fmtInr(ev.dakshina_paise, ev.currency)}</p>}
                      </td>
                      <td style={{ padding: "13px 16px", color: D.txt2, whiteSpace: "nowrap", fontSize: 12 }}>
                        <div>{fmtDateRange(ev.event_date, ev.event_end_date)}</div>
                        {ev.event_time && <div style={{ fontSize: 11, color: D.txt3, marginTop: 2 }}>{ev.event_time}{ev.event_end_time ? ` – ${ev.event_end_time}` : ""}</div>}
                      </td>
                      <td style={{ padding: "13px 16px", color: D.txt3, fontSize: 12 }}>
                        <CopyableText value={ev.location ?? ""} ctrlHeld={ctrlHeld}>{ev.location || "—"}</CopyableText>
                      </td>
                      <td style={{ padding: "13px 16px", textAlign: "right", color: D.txt2 }}>{ev.capacity ?? "∞"}</td>
                      <td style={{ padding: "13px 16px", textAlign: "right", color: D.txt, fontWeight: 500 }}>{ev.registration_count}</td>
                      <td style={{ padding: "13px 16px", textAlign: "right", color: D.green, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                        {ev.total_collected > 0 ? fmtInr(ev.total_collected) : "—"}
                      </td>
                      <td style={{ padding: "13px 16px", textAlign: "right" }}>
                        <span style={{
                          display: "inline-flex", alignItems: "center", gap: 5,
                          padding: "2px 10px", borderRadius: 99, fontSize: 11, fontWeight: 500,
                          background: ev.is_active ? "rgba(63,174,132,0.1)" : "rgba(169,189,176,0.15)",
                          color: ev.is_active ? D.green : D.txt3,
                          border: `1px solid ${ev.is_active ? "rgba(63,174,132,0.25)" : "rgba(169,189,176,0.25)"}`,
                        }}>
                          <span style={{ width: 5, height: 5, borderRadius: "50%", background: ev.is_active ? "#3fae84" : "#6f8579", flexShrink: 0 }} />
                          {ev.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      {/* Actions: Edit + Activate/Deactivate */}
                      <td style={{ padding: "13px 16px", textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          <button
                            onClick={() => openEdit(ev)}
                            style={{ fontSize: 11, fontWeight: 500, padding: "4px 12px", borderRadius: 6, cursor: "pointer", background: "transparent", border: `1px solid ${D.inpBdr}`, color: D.txt2 }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleToggle(ev.id, ev.is_active)}
                            style={{ fontSize: 11, fontWeight: 500, padding: "4px 12px", borderRadius: 6, cursor: "pointer", background: "transparent", border: `1px solid ${ev.is_active ? "rgba(248,113,113,0.3)" : "rgba(63,174,132,0.3)"}`, color: ev.is_active ? D.red : D.green }}
                          >
                            {ev.is_active ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PagBar page={pageIndex} total={events.length} onChange={setPageIndex} />
          </>
        )}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <Modal
          title="Create Event"
          subtitle="Add a new homam, ritual, or spiritual program."
          error={createError}
          form={form} setForm={setForm}
          onClose={() => { setShowCreate(false); setCreateError(""); setForm(EMPTY_FORM); }}
          onSubmit={handleCreate}
          submitting={creating}
          submitLabel="Create Event"
        />
      )}

      {/* Edit Modal */}
      {editingEvent && (
        <Modal
          title="Edit Event"
          subtitle={`Editing: ${editingEvent.name}`}
          error={editError}
          form={form} setForm={setForm}
          onClose={closeEdit}
          onSubmit={handleEdit}
          submitting={saving}
          submitLabel="Save Changes"
        />
      )}
    </div>
  );
}
