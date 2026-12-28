import { useState, useMemo, useEffect } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
  type PaginationState,
} from "@tanstack/react-table";
import {
  useCtrlHeld, CopyableText, downloadCSV, ExportCsvButton,
  useRowSelection, HeaderCheckbox, BulkDeleteBar, bulkSoftDelete,
} from "./tableShared";
import { PRASNA_SLOTS, formatOrdinalDate, formatDateRange } from "@/lib/prasnaSlots";
import { formatMoney } from "@/lib/currency";

type App = Record<string, unknown>;

const ACCENT = "#3fae84";

// ─── Badge ────────────────────────────────────────────────────────────────────

// "payment_requested" isn't a real status value in the DB — it's approved +
// payment_requested_at set, folded together purely for display so the list
// can distinguish "approved, payment request not sent yet" from "approved,
// waiting on the devotee to pay" without a schema change. See effectiveStatus().
const STATUS_LABELS: Record<string, string> = { payment_requested: "payment link sent" };

function StatusBadge({ value }: { value: string }) {
  const cfg: Record<string, { bg: string; color: string; dot: string }> = {
    pending:            { bg: "rgba(180,130,62,0.12)",  color: "#e2b566", dot: "#b4823e" },
    approved:           { bg: "rgba(128,101,168,0.10)",   color: "#b9a0e0", dot: "#8065a8" },
    payment_requested:  { bg: "rgba(107,78,142,0.10)",  color: "#b9a0e0", dot: "#6b4e8e" },
    confirmed:          { bg: "rgba(63,174,132,0.10)",  color: "#7af0bf", dot: "#3fae84" },
    rejected:           { bg: "rgba(239,68,68,0.10)",   color: "#f87171", dot: "#ef4444" },
    cancelled:          { bg: "rgba(169,189,176,0.14)", color: "#6f8579", dot: "#a9bdb0" },
  };
  const s = cfg[value] ?? cfg.pending;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: "2px 10px", borderRadius: 99, fontSize: 11, fontWeight: 500,
      letterSpacing: "0.03em",
      background: s.bg, color: s.color,
      border: `1px solid ${s.dot}40`,
    }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: s.dot, flexShrink: 0 }} />
      {STATUS_LABELS[value] ?? value}
    </span>
  );
}

function PayBadge({ value }: { value: string }) {
  const cfg: Record<string, { bg: string; color: string; dot: string; label: string }> = {
    paid:      { bg: "rgba(63,174,132,0.10)",  color: "#7af0bf", dot: "#3fae84", label: "paid" },
    unpaid:    { bg: "rgba(169,189,176,0.12)", color: "#a9bdb0", dot: "#6f8579", label: "unpaid" },
    expired:   { bg: "rgba(180,130,62,0.10)",  color: "#e2b566", dot: "#b4823e", label: "expired" },
  };
  const s = cfg[value] ?? cfg.unpaid;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: "2px 10px", borderRadius: 99, fontSize: 11, fontWeight: 500,
      background: s.bg, color: s.color,
      border: `1px solid ${s.dot}40`,
    }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: s.dot, flexShrink: 0 }} />
      {s.label}
    </span>
  );
}

// ─── SortIcon ────────────────────────────────────────────────────────────────

function SortIcon({ dir }: { dir: false | "asc" | "desc" }) {
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 1, marginLeft: 5, opacity: dir ? 1 : 0.3 }}>
      <span style={{ width: 0, height: 0, borderLeft: "3.5px solid transparent", borderRight: "3.5px solid transparent", borderBottom: `4px solid ${dir === "asc" ? "#3fae84" : "#2d4a3b"}` }} />
      <span style={{ width: 0, height: 0, borderLeft: "3.5px solid transparent", borderRight: "3.5px solid transparent", borderTop: `4px solid ${dir === "desc" ? "#3fae84" : "#2d4a3b"}` }} />
    </span>
  );
}

function PagBtn({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled: boolean }) {
  return (
    <button
      onClick={onClick} disabled={disabled}
      style={{
        width: 30, height: 30, borderRadius: 7, fontSize: 14, cursor: disabled ? "not-allowed" : "pointer",
        background: "#182821", border: "1.5px solid #243b31", color: disabled ? "#2d4a3b" : "#a9bdb0",
        display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.15s",
      }}
    >{children}</button>
  );
}

// ─── Detail Panel ─────────────────────────────────────────────────────────────

function Field({ label, value, ctrlHeld }: { label: string; value?: string | number | null; ctrlHeld: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#a9bdb0" }}>{label}</span>
      <span style={{ fontSize: 13, color: value ? "#eef5f0" : "#6f8579" }}>
        <CopyableText value={value ? String(value) : ""} ctrlHeld={ctrlHeld}>{value || "—"}</CopyableText>
      </span>
    </div>
  );
}

// The devotee's preferred_date/preferred_slot is a real lock they can no
// longer change themselves once set on the public participants page — this
// is the only UI that can change it after that, via the admin-only
// set-preferred-slot API (which re-checks for a clash, same as the public
// endpoint did the first time).
function PreferredSlotControl({ app, onUpdated }: { app: App; onUpdated: (a: App) => void }) {
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState((app.preferred_date as string) || "");
  const [time, setTime] = useState((app.preferred_slot as string) || "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  async function handleSave() {
    setSaving(true); setErr("");
    try {
      const res = await fetch("/api/admin/darsanam/set-preferred-slot", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id, preferred_date: date || null, preferred_slot: time || null }),
      });
      const json = await res.json();
      if (!json.ok) { setErr(json.error || "Failed to save."); return; }
      onUpdated({ ...app, preferred_date: date || null, preferred_slot: time || null });
      setEditing(false);
    } catch { setErr("Network error."); }
    finally { setSaving(false); }
  }

  if (editing) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "10px 12px", borderRadius: 8, background: "rgba(128,101,168,0.05)", border: "1px solid rgba(128,101,168,0.15)" }}>
        <span style={{ fontSize: 11, color: "#3fae84", fontWeight: 600 }}>Edit preferred date/time (admin only)</span>
        <input type="date" value={date} onChange={e => setDate(e.target.value)}
          style={{ padding: "7px 10px", borderRadius: 6, fontSize: 12, background: "#182821", border: "1.5px solid #243b31" }} />
        <select value={time} onChange={e => setTime(e.target.value)}
          style={{ padding: "7px 10px", borderRadius: 6, fontSize: 12, background: "#182821", border: "1.5px solid #243b31" }}>
          <option value="">— no time —</option>
          {PRASNA_SLOTS.map(s => <option key={s.no} value={s.time}>{s.time}</option>)}
        </select>
        {err && <span style={{ fontSize: 11, color: "#dc2626" }}>{err}</span>}
        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={handleSave} disabled={saving} style={{ flex: 1, padding: "6px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600, border: "none", background: "#3fae84", color: "#fff", cursor: "pointer", opacity: saving ? 0.6 : 1 }}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button onClick={() => setEditing(false)} style={{ flex: 1, padding: "6px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600, border: "1px solid #243b31", background: "#182821", color: "#a9bdb0", cursor: "pointer" }}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <span style={{ fontSize: 11, color: app.preferred_slot ? "#3fae84" : "#6f8579", display: "flex", alignItems: "center", gap: 8 }}>
      {app.preferred_slot
        ? <>Devotee preferred: {app.preferred_date ? `${app.preferred_date} · ` : ""}{app.preferred_slot as string}</>
        : "No preferred day/slot set"}
      <button onClick={() => { setDate((app.preferred_date as string) || ""); setTime((app.preferred_slot as string) || ""); setEditing(true); }} style={{ fontSize: 10, color: "#3fae84", background: "none", border: "1px solid rgba(128,101,168,0.3)", borderRadius: 5, padding: "1px 6px", cursor: "pointer" }}>
        {app.preferred_slot ? "Change" : "Assign"}
      </button>
    </span>
  );
}

function DetailPanel({
  app,
  onClose,
  onUpdated,
  onRejected,
  onReverted,
  onArchived,
  prasnaEvents,
  allApplications,
}: {
  app: App;
  onClose: () => void;
  onUpdated: (updated: App) => void;
  onRejected: (id: string) => void;
  onReverted: (id: string) => void;
  onArchived: (id: string) => void;
  prasnaEvents: PrasnaEvent[];
  allApplications: App[];
}) {
  const status = (app.status as string) || "pending";
  const isPaid = app.payment_status === "paid";
  const isExpired = app.payment_status === "expired";
  const isPending = status === "pending";
  const isApproved = status === "approved";
  const isConfirmed = status === "confirmed";
  const isCancelled = status === "cancelled";
  const isRejected = status === "rejected";
  const ctrlHeld = useCtrlHeld();

  // The event the applicant is attending — drives the dakshina default,
  // currency, and (for the confirmation email) the venue address.
  const matchedEvent = useMemo(
    () => prasnaEvents.find(ev => ev.id === (app.event_id as string)),
    [prasnaEvents, app.event_id],
  );
  // Satsang & Athmeeya Darsanam registrations: one shared time window for
  // everyone (no fixed per-person slots), and the event may be free.
  const isSatsang = matchedEvent?.category === "satsang";

  // Pre-fill from the devotee's stated preference (participants page) when
  // there's no confirmed slot yet — a hint only, admin can freely change it.
  const [slot, setSlot] = useState((app.confirmed_slot as string) || (app.preferred_slot as string) || (isSatsang ? (matchedEvent?.description ?? "") : ""));
  // Defaults to the matched event's date — still a plain editable date input,
  // so it can be corrected before Confirm/Send if the actual day differs
  // (e.g. a multi-day batch, or the applicant is slotted into a different day).
  const [confirmedDate, setConfirmedDate] = useState(
    (app.confirmed_date as string) || matchedEvent?.event_date || ""
  );
  const [amount, setAmount] = useState(
    app.dakshina_amount ? String(app.dakshina_amount)
      : matchedEvent?.dakshina_paise ? String(matchedEvent.dakshina_paise / 100)
      : isSatsang ? "0"
      : "10000"
  );
  // 0 is a valid amount only for a free Satsang & Athmeeya Darsanam event.
  const isFree = isSatsang && amount.trim() !== "" && Number(amount) === 0;
  const amountValid = amount.trim() !== "" && !isNaN(Number(amount)) && (Number(amount) > 0 || isFree);
  const [currency, setCurrency] = useState((app.currency as string) || matchedEvent?.currency || "INR");
  const [paymentMethod, setPaymentMethod] = useState<"online" | "venue">((app.payment_method as "online" | "venue") || "online");
  const [loading, setLoading] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [preferredEventId, setPreferredEventId] = useState((app.event_id as string) || "");
  const [preferredDatesText, setPreferredDatesText] = useState((app.preferred_dates as string) || "");
  const [sessionSaved, setSessionSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteCodeErr, setDeleteCodeErr] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusErr, setStatusErr] = useState("");

  // Slots already claimed by someone else in this same event, on this same
  // date — so the same time can't be double-booked to two applicants.
  // Terminal statuses free the slot back up.
  const TERMINAL = ["rejected", "cancelled", "archived"];
  const takenSlots = useMemo(() => {
    const map = new Map<string, string>(); // slot time -> applicant name holding it
    if (isSatsang) return map;
    for (const a of allApplications) {
      if (String(a.id) === String(app.id)) continue;
      if (a.event_id !== app.event_id) continue;
      if (!a.confirmed_date || a.confirmed_date !== confirmedDate) continue;
      if (!a.confirmed_slot) continue;
      if (TERMINAL.includes((a.status as string) || "")) continue;
      map.set(a.confirmed_slot as string, (a.full_name as string) || "another applicant");
    }
    return map;
  }, [allApplications, app.id, app.event_id, confirmedDate, isSatsang]);

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "9px 12px", borderRadius: 7, fontSize: 13,
    background: "#141f19", border: "1.5px solid #243b31", color: "#eef5f0",
    outline: "none", fontFamily: "inherit", boxSizing: "border-box",
  };
  const inputReadonly: React.CSSProperties = { ...inputStyle, color: "#a9bdb0", cursor: "not-allowed" };
  const btnBase: React.CSSProperties = {
    padding: "10px 20px", borderRadius: 8, fontSize: 13, fontWeight: 600,
    cursor: "pointer", border: "none", fontFamily: "inherit", transition: "opacity 0.15s",
  };

  function setError(msg: string) { setErr(msg); setSuccessMsg(""); }
  function setSuccess(msg: string) { setSuccessMsg(msg); setErr(""); }

  // ── Reassign session ──
  async function handleReassign() {
    const hasEvents = prasnaEvents.length > 0;
    if (hasEvents ? !preferredEventId : !preferredDatesText.trim()) return;
    setLoading("reassign");
    setErr(""); setSuccessMsg("");
    try {
      const res = await fetch("/api/admin/darsanam/reassign", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(hasEvents
          ? { id: app.id, event_id: preferredEventId }
          : { id: app.id, preferred_dates: preferredDatesText.trim() }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to reassign."); return; }
      const newName = hasEvents ? (prasnaEvents.find(ev => ev.id === preferredEventId)?.name ?? app.preferred_dates) : preferredDatesText.trim();
      onUpdated({
        ...app, event_id: hasEvents ? preferredEventId : app.event_id, preferred_dates: newName,
        confirmed_slot: null, confirmed_date: null,
        ...(json.statusChanged && { status: "approved" }),
      });
      setSlot(""); setConfirmedDate("");
      setSuccess(json.statusChanged
        ? "Moved to the new session — it was confirmed, so the slot was cleared and status reset to Approved. Please re-confirm for the new session."
        : "Moved to the new session — please pick a slot.");
      setSessionSaved(true);
      setTimeout(() => setSessionSaved(false), 2500);
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Delete (permanent — not the bulk-select Archive action, which stays soft) ──
  async function handleDelete() {
    if (deleteCode !== "0000") { setDeleteCodeErr("Incorrect code."); return; }
    setLoading("archive");
    setErr(""); setDeleteCodeErr("");
    try {
      const res = await fetch("/api/admin/darsanam/delete", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id, confirm_code: deleteCode }),
      });
      const json = await res.json().catch(() => ({ ok: false, error: `Server error ${res.status}` }));
      if (!json.ok) {
        setErr(json.error || "Failed to delete.");
        setLoading(null);
        setConfirmDelete(false);
        setDeleteCode("");
        return;
      }
      // onArchived removes row + sets selected=null (unmounts this panel) — do not update state after
      onArchived(app.id as string);
    } catch {
      setErr("Network error. Please try again.");
      setLoading(null);
      setConfirmDelete(false);
      setDeleteCode("");
    }
  }

  // ── Save draft (pending — no status change, no email) ──
  async function handleSaveDraft() {
    setError(""); setSuccessMsg("");
    setLoading("draft");
    try {
      const res = await fetch("/api/admin/darsanam/save-draft", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id, confirmed_slot: slot.trim() || null, confirmed_date: confirmedDate || null }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to save."); return; }
      onUpdated({ ...app, confirmed_slot: slot.trim() || null, confirmed_date: confirmedDate || null });
      setSuccess("Saved.");
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Send Payment Request (comm #2 — before a slot/date is assigned) ──
  async function handleSendPaymentRequest() {
    setError("");
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) { setError("Please enter a valid dakshina amount."); return; }
    setLoading("payment-request");
    try {
      const res = await fetch("/api/admin/darsanam/send-payment-request", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id, dakshina_amount: Number(amount), payment_method: paymentMethod }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to send payment request."); return; }
      onUpdated({
        ...app, payment_requested_at: new Date().toISOString(),
        payment_link: json.payment_link ?? null, payment_method: paymentMethod,
        dakshina_amount: Number(amount), currency, payment_status: "unpaid",
      });
      setSuccess(paymentMethod === "online" ? "Payment request email sent with the payment link." : "Payment request email sent.");
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Confirm (pending → confirmed) ──
  async function handleConfirm() {
    setError("");
    if (!slot.trim()) { setError("Please select the confirmed time slot."); return; }
    if (!confirmedDate.trim()) { setError("Please select the confirmed session date."); return; }
    if (!amountValid) { setError("Please enter a valid dakshina amount."); return; }
    if (paymentMethod === "online" && !isPaid && !isFree) { setError("Payment hasn't been received yet."); return; }
    if (takenSlots.has(slot.trim())) { setError(`That slot is already taken by ${takenSlots.get(slot.trim())} for this session.`); return; }
    setLoading("confirm");
    try {
      const res = await fetch("/api/admin/darsanam/confirm", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: app.id, confirmed_slot: slot.trim(), confirmed_date: confirmedDate,
          dakshina_amount: Number(amount), payment_method: paymentMethod, currency,
        }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to confirm."); return; }
      onUpdated({
        ...app, status: "confirmed", confirmed_slot: slot.trim(), confirmed_date: confirmedDate,
        dakshina_amount: Number(amount),
        payment_status: isFree ? "unpaid" : paymentMethod === "online" ? "paid" : "unpaid", payment_method: paymentMethod, currency,
      });
      setSuccess("Confirmed and email sent.");
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Update (edit slot/amount after confirmation) ──
  async function handleUpdate(resend_email: boolean) {
    setError("");
    if (!slot.trim()) { setError("Please select a session slot."); return; }
    if (!confirmedDate.trim()) { setError("Please select a session date."); return; }
    if (!isPaid && !amountValid) { setError("Please enter a valid dakshina amount."); return; }
    if (takenSlots.has(slot.trim())) { setError(`That slot is already taken by ${takenSlots.get(slot.trim())} for this session.`); return; }
    setLoading(resend_email ? "resend" : "save");
    try {
      const res = await fetch("/api/admin/darsanam/update", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: app.id, confirmed_slot: slot.trim(), confirmed_date: confirmedDate,
          dakshina_amount: isPaid ? app.dakshina_amount : Number(amount), resend_email,
          payment_method: isPaid ? undefined : paymentMethod,
        }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to update."); return; }
      const updatedApp = {
        ...app,
        confirmed_slot: slot.trim(),
        confirmed_date: confirmedDate,
        dakshina_amount: isPaid ? app.dakshina_amount : Number(amount),
        payment_method: isPaid ? app.payment_method : paymentMethod,
      };
      onUpdated(updatedApp);
      setSuccess(resend_email ? "Updated and email resent." : "Changes saved.");
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Reject ──
  async function handleReject() {
    setLoading("reject");
    try {
      const res = await fetch("/api/admin/darsanam/reject", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to reject."); return; }
      onRejected(app.id as string);
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Approve (pending → approved — no email, no payment link yet) ──
  async function handleApprove() {
    setError(""); setSuccessMsg("");
    setLoading("approve");
    try {
      const res = await fetch("/api/admin/darsanam/approve", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id, confirmed_slot: slot.trim() || null, confirmed_date: confirmedDate || null }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to approve."); return; }
      onUpdated({ ...app, status: "approved", confirmed_slot: slot.trim() || app.confirmed_slot, confirmed_date: confirmedDate || app.confirmed_date });
      setSuccess("Marked as approved. No email sent yet — use Confirm when you're ready to notify them.");
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Cancel (approved/confirmed → cancelled — no email) ──
  async function handleCancel() {
    setLoading("cancel");
    setErr("");
    try {
      const res = await fetch("/api/admin/darsanam/cancel", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to cancel."); return; }
      onUpdated({ ...app, status: "cancelled" });
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Manual status override (Pending/Approved/Rejected/Cancelled only — no side effects) ──
  async function handleSetStatus(newStatus: string) {
    if (newStatus === status) return;
    setStatusSaving(true);
    setStatusErr("");
    try {
      const res = await fetch("/api/admin/darsanam/set-status", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id, status: newStatus }),
      });
      const json = await res.json();
      if (!json.ok) { setStatusErr(json.error || "Failed to change status."); return; }
      onUpdated({ ...app, status: newStatus });
    } catch { setStatusErr("Network error. Please try again."); }
    finally { setStatusSaving(false); }
  }

  // ── Send receipt ──
  async function handleSendReceipt() {
    setLoading("receipt");
    setError("");
    try {
      const res = await fetch("/api/admin/darsanam/send-receipt", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Failed to send receipt."); return; }
      onUpdated({ ...app, receipt_no: json.receiptNo, receipt_sent_at: new Date().toISOString() });
      setSuccess(`Receipt ${json.receiptNo} sent to ${app.email_address as string}.`);
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  // ── Revert to pending ──
  async function handleRevert() {
    setLoading("revert");
    try {
      const res = await fetch("/api/admin/darsanam/revert", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: app.id }),
      });
      const json = await res.json();
      if (!json.ok) { setError(json.error || "Cannot revert."); return; }
      onReverted(app.id as string);
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(null); }
  }

  const busy = loading !== null;

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.25)", zIndex: 40, backdropFilter: "blur(2px)" }} />

      <div style={{
        position: "fixed", top: 0, right: 0, bottom: 0, width: "min(500px, 100vw)",
        background: "#182821",
        borderLeft: "1px solid #243b31", boxShadow: "-4px 0 24px rgba(128,101,168,0.1)",
        zIndex: 50, overflowY: "auto", display: "flex", flexDirection: "column",
        fontFamily: "'Inter Variable','Inter',system-ui,sans-serif",
      }}>

        {/* Header */}
        <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid #243b31", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {app.photo_url ? (
              <a href={app.photo_url as string} target="_blank" rel="noreferrer" title="View full photo" style={{ flexShrink: 0 }}>
                <img src={app.photo_url as string} alt={app.full_name as string}
                  style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover", border: "2px solid #243b31", display: "block" }} />
              </a>
            ) : (
              <div style={{ width: 48, height: 48, borderRadius: "50%", background: "linear-gradient(135deg,#b4823e,#7c5a28)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 18, fontWeight: 700, flexShrink: 0 }}>
                {(app.full_name as string)?.[0]?.toUpperCase() ?? "?"}
              </div>
            )}
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#eef5f0", letterSpacing: "-0.02em" }}>
                <CopyableText value={(app.full_name as string) ?? ""} ctrlHeld={ctrlHeld}>{app.full_name as string}</CopyableText>
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: 12, color: "#a9bdb0" }}>
                <CopyableText value={(app.email_address as string) ?? ""} ctrlHeld={ctrlHeld}>{app.email_address as string}</CopyableText>
              </p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <StatusBadge value={effectiveStatus(app)} />
            {(isConfirmed || !!app.payment_requested_at) && <PayBadge value={(app.payment_status as string) || "unpaid"} />}
            <button onClick={onClose} style={{ width: 30, height: 30, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", background: "#141f19", border: "1.5px solid #243b31", color: "#a9bdb0", cursor: "pointer", fontSize: 16 }}>✕</button>
          </div>
        </div>

        <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 20, flex: 1 }}>

          {/* ── Manual status override — Confirmed is excluded, it needs slot/amount/payment first ── */}
          {!isPaid && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#a9bdb0" }}>Status</label>
              <select
                value={status}
                onChange={e => handleSetStatus(e.target.value)}
                disabled={statusSaving}
                style={{ ...inputStyle, cursor: statusSaving ? "not-allowed" : "pointer", opacity: statusSaving ? 0.6 : 1 }}
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
                {isConfirmed && <option value="confirmed">Confirmed</option>}
              </select>
              {statusErr && <p style={{ margin: 0, fontSize: 12, color: "#f87171" }}>{statusErr}</p>}
            </div>
          )}

          {/* ── Delete / Archive — kept at the top, away from Save, so it can't be misclicked ── */}
          <div style={{ background: "rgba(239,68,68,0.04)", border: "1px solid rgba(239,68,68,0.15)", borderRadius: 8, padding: confirmDelete ? "12px 14px" : "8px 10px" }}>
            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
                style={{ ...btnBase, width: "100%", background: "transparent", color: "#6f8579", border: "none", fontSize: 12, padding: "4px", opacity: busy ? 0.5 : 1, cursor: busy ? "not-allowed" : "pointer" }}
              >
                Delete Application
              </button>
            ) : (
              <div>
                <p style={{ margin: "0 0 10px", fontSize: 13, color: "#dc2626", fontWeight: 500 }}>
                  This permanently deletes the application — and any participants recorded against it — from the database. This cannot be undone. Enter the confirmation code to proceed.
                </p>
                <input
                  type="password" inputMode="numeric" autoComplete="off" value={deleteCode}
                  onChange={e => { setDeleteCode(e.target.value); setDeleteCodeErr(""); }}
                  placeholder="Confirmation code"
                  style={{ ...inputStyle, marginBottom: 8, borderColor: deleteCodeErr ? "#dc2626" : undefined }}
                  autoFocus
                />
                {deleteCodeErr && <p style={{ margin: "0 0 8px", fontSize: 12, color: "#dc2626" }}>{deleteCodeErr}</p>}
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={() => { setConfirmDelete(false); setDeleteCode(""); setDeleteCodeErr(""); }}
                    disabled={busy}
                    style={{ ...btnBase, flex: 1, background: "transparent", color: "#a9bdb0", border: "1.5px solid #2d4a3b", fontSize: 12 }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={busy || deleteCode.length === 0}
                    style={{ ...btnBase, flex: 1, background: "#dc2626", color: "#fff", fontSize: 12, opacity: busy || deleteCode.length === 0 ? 0.6 : 1, cursor: busy || deleteCode.length === 0 ? "not-allowed" : "pointer" }}
                  >
                    {loading === "archive" ? "Deleting…" : "Delete Permanently"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Photo (larger view) — object-fit: contain so a tall/portrait
              upload shows the whole face instead of "cover" cropping it
              down to just the hairline */}
          {app.photo_url && (
            <a href={app.photo_url as string} target="_blank" rel="noreferrer" title="View full photo" style={{ display: "block", borderRadius: 10, overflow: "hidden", border: "1px solid #243b31", background: "#1a2b23", flexShrink: 0 }}>
              <img src={app.photo_url as string} alt={app.full_name as string}
                style={{ width: "100%", maxHeight: 320, objectFit: "contain", objectPosition: "center", display: "block", margin: "0 auto" }} />
            </a>
          )}

          {/* Application details */}
          <div style={{ background: "#141f19", borderRadius: 10, border: "1px solid #243b31", padding: "16px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 20px" }}>
            <Field label="Phone" value={app.contact_number as string} ctrlHeld={ctrlHeld} />
            <Field label="City" value={app.city_of_residence as string} ctrlHeld={ctrlHeld} />
            <Field label="Language" value={app.preferred_language as string} ctrlHeld={ctrlHeld} />
            <Field label="Nakshatra" value={app.nakshatra as string} ctrlHeld={ctrlHeld} />
            {/* Reassign session — editable */}
            <div style={{ gridColumn: "1 / -1" }}>
              <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#a9bdb0", display: "block", marginBottom: 5 }}>Session</span>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {prasnaEvents.length > 0 ? (
                  <select
                    value={preferredEventId}
                    onChange={e => setPreferredEventId(e.target.value)}
                    style={{ ...inputStyle, flex: 1 }}
                  >
                    <option value="">— select session —</option>
                    {prasnaEvents.map(ev => (
                      <option key={ev.id} value={ev.id}>{ev.name}{ev.event_date ? ` — ${new Date(ev.event_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}{ev.is_active === false ? " (inactive)" : ""}</option>
                    ))}
                    {/* Keep current value selectable even if its event isn't in the list — a renamed/deleted event, or an old app with no event_id at all */}
                    {app.preferred_dates && !prasnaEvents.find(ev => ev.id === (app.event_id as string)) && (
                      <option value={(app.event_id as string) || ""}>{app.preferred_dates as string} (legacy)</option>
                    )}
                  </select>
                ) : (
                  <input
                    value={preferredDatesText}
                    onChange={e => setPreferredDatesText(e.target.value)}
                    style={{ ...inputStyle, flex: 1 }}
                    placeholder="Enter session name"
                  />
                )}
                <button
                  type="button"
                  onClick={handleReassign}
                  disabled={loading === "reassign" || (prasnaEvents.length > 0 ? preferredEventId === ((app.event_id as string) || "") : preferredDatesText === (app.preferred_dates as string))}
                  style={{ padding: "9px 14px", borderRadius: 7, fontSize: 12, fontWeight: 600, border: "none", cursor: "pointer", background: sessionSaved ? "#3fae84" : ACCENT, color: "#fff", whiteSpace: "nowrap", opacity: (prasnaEvents.length > 0 ? preferredEventId === ((app.event_id as string) || "") : preferredDatesText === (app.preferred_dates as string)) ? 0.4 : 1 }}
                >
                  {loading === "reassign" ? "…" : sessionSaved ? "✓ Saved" : "Move"}
                </button>
              </div>
            </div>
            <div style={{ gridColumn: "1 / -1" }}><Field label="Submitted" value={app.created_at ? new Date(app.created_at as string).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : undefined} ctrlHeld={ctrlHeld} /></div>
          </div>

          {/* Payment link — shown as soon as it's been sent, not just once confirmed */}
          {!!app.payment_link && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: "#a9bdb0" }}>Payment link:</span>
              <a href={app.payment_link as string} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: "#3fae84", textDecoration: "none" }}>
                {app.payment_link as string} ↗
              </a>
            </div>
          )}
          {!isPaid && app.payment_method === "venue" && !!app.payment_requested_at && (
            <div style={{ fontSize: 12, color: "#a9bdb0" }}>Dakshina payable at venue — no online link sent.</div>
          )}

          {/* Receipt section — only when paid */}
          {isPaid && (
            <div style={{ background: "rgba(63,174,132,0.04)", border: "1px solid rgba(63,174,132,0.15)", borderRadius: 10, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#3fae84" }}>Donation Receipt</p>
                  {app.receipt_no ? (
                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "#a9bdb0" }}>
                      {app.receipt_no as string}
                      {!!app.receipt_sent_at && ` · sent ${new Date(app.receipt_sent_at as string).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`}
                    </p>
                  ) : (
                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "#a9bdb0" }}>Not yet issued</p>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <a
                    href={`/api/admin/darsanam/download-receipt?id=${app.id as string}`}
                    download
                    style={{ padding: "8px 14px", borderRadius: 7, fontSize: 12, fontWeight: 600, textDecoration: "none", border: "1.5px solid rgba(100,116,139,0.3)", background: "rgba(100,116,139,0.06)", color: "#a9bdb0", display: "inline-flex", alignItems: "center", gap: 5 }}
                  >
                    ↓ PDF
                  </a>
                  <button
                    onClick={handleSendReceipt}
                    disabled={busy}
                    style={{ padding: "8px 14px", borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: busy ? "not-allowed" : "pointer", border: "1.5px solid rgba(63,174,132,0.3)", background: "rgba(63,174,132,0.08)", color: "#7af0bf", fontFamily: "inherit", opacity: busy ? 0.6 : 1 }}
                  >
                    {loading === "receipt" ? "Sending…" : app.receipt_no ? "Resend" : "Send Email"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Action section ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#a9bdb0" }}>
              {isPending ? "Confirm Application" : isApproved ? "Approved — Confirm When Ready" : "Edit Details"}
            </p>

            {/* Confirmed date — the specific calendar date within the session's date range */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#a9bdb0" }}>Session Date</label>
              <input
                type="date"
                value={confirmedDate}
                onChange={e => setConfirmedDate(e.target.value)}
                min={matchedEvent?.event_date || undefined}
                max={matchedEvent?.event_end_date || matchedEvent?.event_date || undefined}
                style={inputStyle}
              />
              {matchedEvent?.event_date && (
                <span style={{ fontSize: 11, color: "#6f8579" }}>
                  "{matchedEvent.name}" runs {formatDateRange(matchedEvent.event_date, matchedEvent.event_end_date)}
                </span>
              )}
              {confirmedDate && <span style={{ fontSize: 11, color: "#6f8579" }}>Shown in the email as "{formatOrdinalDate(confirmedDate)}"</span>}
            </div>

            {/* Slot field — dropdown of the 9 fixed daily slots. Slots
                already confirmed to someone else for this same event + date
                are disabled, so the same time can't be double-booked. */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#a9bdb0" }}>{isSatsang ? "Time (shown in the email)" : "Session Slot"}</label>
              {isSatsang ? (
                <input value={slot} onChange={e => setSlot(e.target.value)} placeholder="e.g. Satsang 5:00 PM · Darsanam 6:30 – 8:00 PM" style={inputStyle} />
              ) : (
              <select value={slot} onChange={e => setSlot(e.target.value)} style={inputStyle}>
                <option value="">— select slot —</option>
                {PRASNA_SLOTS.map(s => {
                  const takenBy = takenSlots.get(s.time);
                  return (
                    <option key={s.no} value={s.time} disabled={!!takenBy}>
                      Slot {s.no} · {s.time}{takenBy ? ` — taken (${takenBy})` : ""}
                    </option>
                  );
                })}
                {/* Keep a legacy free-typed value selectable if it doesn't match the fixed list */}
                {slot && !PRASNA_SLOTS.some(s => s.time === slot) && <option value={slot}>{slot} (legacy)</option>}
              </select>
              )}
              {!isSatsang && !confirmedDate && <span style={{ fontSize: 11, color: "#6f8579" }}>Pick a session date above to see which slots are already taken.</span>}
              <PreferredSlotControl app={app} onUpdated={onUpdated} />
            </div>

            {/* Amount + currency — locked after payment */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#a9bdb0", display: "flex", alignItems: "center", gap: 6 }}>
                Dakshina Amount
                {isPaid && <span style={{ fontSize: 10, color: "#b4823e", background: "rgba(180,130,62,0.1)", padding: "1px 7px", borderRadius: 99, border: "1px solid rgba(180,130,62,0.2)" }}>locked — payment received</span>}
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="number" min={isSatsang ? "0" : "1"}
                  value={isPaid ? String(app.dakshina_amount ?? "") : amount}
                  onChange={e => !isPaid && setAmount(e.target.value)}
                  readOnly={isPaid}
                  placeholder="e.g. 10000"
                  style={{ ...(isPaid ? inputReadonly : inputStyle), flex: 2 }}
                  onFocus={e => !isPaid && (e.target.style.borderColor = ACCENT + "90")}
                  onBlur={e => (e.target.style.borderColor = "#243b31")}
                />
                <input
                  value={isPaid ? ((app.currency as string) || currency) : currency}
                  onChange={e => !isPaid && setCurrency(e.target.value.toUpperCase())}
                  readOnly={isPaid}
                  placeholder="INR"
                  style={{ ...(isPaid ? inputReadonly : inputStyle), flex: 1 }}
                />
              </div>
              {matchedEvent?.dakshina_paise ? (
                <span style={{ fontSize: 11, color: "#6f8579" }}>
                  Defaulted from "{matchedEvent.name}" — {formatMoney(matchedEvent.dakshina_paise / 100, matchedEvent.currency)}
                </span>
              ) : null}
            </div>

            {/* Payment method — locked after payment */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#a9bdb0" }}>Payment Method</label>
              <select
                value={paymentMethod}
                onChange={e => setPaymentMethod(e.target.value as "online" | "venue")}
                disabled={isPaid}
                style={isPaid ? inputReadonly : inputStyle}
              >
                <option value="online">Online (Razorpay link)</option>
                <option value="venue">Pay at Venue (no online link)</option>
              </select>
            </div>

            {/* Payment request sent marker */}
            {!!app.payment_requested_at && !isConfirmed && (
              <div style={{ fontSize: 12, color: "#a9bdb0" }}>
                Payment request sent {new Date(app.payment_requested_at as string).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </div>
            )}

            {/* Paid notice — the Razorpay-refund warning only applies to the
                "online" method; venue payments are collected in person, so
                there's nothing further to say beyond confirming it's done. */}
            {isPaid && (
              <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(63,174,132,0.06)", border: "1px solid rgba(63,174,132,0.2)", fontSize: 12, color: "#2a8f6c" }}>
                {app.payment_method === "online"
                  ? "Payment has been received. Rejecting or reverting requires a manual refund via the Razorpay dashboard first."
                  : "Payment received and confirmation email sent."}
              </div>
            )}

            {/* Awaiting payment — online method, request sent, not yet paid */}
            {!isPaid && paymentMethod === "online" && !!app.payment_requested_at && (isPending || isApproved) && (
              <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(128,101,168,0.05)", border: "1px solid rgba(128,101,168,0.15)", fontSize: 12, color: "#3fae84" }}>
                Awaiting payment — the devotee hasn't paid via the link yet.
              </div>
            )}

            {/* Expired link warning */}
            {isExpired && (
              <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(180,130,62,0.06)", border: "1px solid rgba(180,130,62,0.2)", fontSize: 12, color: "#b4823e" }}>
                The payment link has expired. Use "Resend Payment Request" below to generate a new link and resend it.
              </div>
            )}

            {err && <p style={{ margin: 0, fontSize: 12, color: "#f87171", padding: "8px 12px", background: "rgba(239,68,68,0.08)", borderRadius: 7, border: "1px solid rgba(239,68,68,0.2)" }}>{err}</p>}
            {successMsg && <p style={{ margin: 0, fontSize: 12, color: "#7af0bf", padding: "8px 12px", background: "rgba(63,174,132,0.06)", borderRadius: 7, border: "1px solid rgba(63,174,132,0.2)" }}>{successMsg}</p>}

            {/* Primary action buttons */}
            {isPending || isApproved ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {isApproved && !isFree && (
                  <button onClick={handleSendPaymentRequest} disabled={busy} title="Comm #2 — for online, creates and emails a real payment link, before a slot is assigned" style={{ ...btnBase, width: "100%", background: "rgba(128,101,168,0.08)", color: "#3fae84", border: "1.5px solid rgba(128,101,168,0.25)", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                    {loading === "payment-request" ? "Sending…" : app.payment_requested_at ? "Resend Payment Request" : "Send Payment Request"}
                  </button>
                )}
                {isPending && !isFree && (
                  <p style={{ margin: 0, fontSize: 11.5, color: "#6f8579" }}>Approve this application first to send the payment request.</p>
                )}
                {isFree && (
                  <p style={{ margin: 0, fontSize: 11.5, color: "#6f8579" }}>Free event (dakshina 0): confirm directly, no payment needed.</p>
                )}
                {paymentMethod === "online" && !isPaid && !isFree ? (
                  <p style={{ margin: 0, fontSize: 11.5, color: "#6f8579" }}>Waiting for the devotee to pay before this session can be confirmed.</p>
                ) : (
                  <button onClick={handleConfirm} disabled={busy} style={{ ...btnBase, width: "100%", background: "linear-gradient(135deg,#3fae84,#16573f)", color: "#fff", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer", boxShadow: "0 2px 8px rgba(128,101,168,0.3)" }}>
                    {loading === "confirm" ? "Confirming…" : "Confirm & Send Email"}
                  </button>
                )}
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={handleSaveDraft} disabled={busy} style={{ ...btnBase, flex: 1, background: "transparent", color: "#c7d6cd", border: "1.5px solid #2d4a3b", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                    {loading === "draft" ? "Saving…" : "Save Changes"}
                  </button>
                  {isPending && (
                    <button onClick={handleApprove} disabled={busy} title="Note the agreed slot without emailing the applicant yet" style={{ ...btnBase, flex: 1, background: "rgba(128,101,168,0.08)", color: "#3fae84", border: "1.5px solid rgba(128,101,168,0.25)", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                      {loading === "approve" ? "…" : "Approve (no email)"}
                    </button>
                  )}
                  {isPending ? (
                    <button onClick={handleReject} disabled={busy} style={{ ...btnBase, flex: 1, background: "transparent", color: "#f87171", border: "1.5px solid rgba(239,68,68,0.3)", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                      {loading === "reject" ? "…" : "Reject"}
                    </button>
                  ) : (
                    <button onClick={handleCancel} disabled={busy} style={{ ...btnBase, flex: 1, background: "transparent", color: "#f87171", border: "1.5px solid rgba(239,68,68,0.3)", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                      {loading === "cancel" ? "…" : "Cancel"}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => handleUpdate(false)} disabled={busy} style={{ ...btnBase, flex: 1, background: "rgba(128,101,168,0.15)", color: "#eef5f0", border: "1.5px solid rgba(128,101,168,0.3)", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                    {loading === "save" ? "Saving…" : "Save Changes"}
                  </button>
                  <button onClick={() => handleUpdate(true)} disabled={busy} style={{ ...btnBase, flex: 1, background: "linear-gradient(135deg,#3fae84,#16573f)", color: "#fff", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer", boxShadow: "0 2px 8px rgba(128,101,168,0.3)" }}>
                    {loading === "resend" ? "Sending…" : "Save & Resend Email"}
                  </button>
                </div>

                {/* Secondary actions */}
                <div style={{ display: "flex", gap: 8, paddingTop: 4 }}>
                  {!isPaid && (
                    <button onClick={handleRevert} disabled={busy} style={{ ...btnBase, flex: 1, fontSize: 12, padding: "8px 14px", background: "rgba(169,189,176,0.08)", color: "#a9bdb0", border: "1.5px solid rgba(169,189,176,0.2)", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                      {loading === "revert" ? "…" : "↩ Revert to Pending"}
                    </button>
                  )}
                  {!isPaid && !isCancelled && !isRejected && (
                    <button onClick={handleCancel} disabled={busy} style={{ ...btnBase, flex: 1, fontSize: 12, padding: "8px 14px", background: "rgba(239,68,68,0.06)", color: "#f87171", border: "1.5px solid rgba(239,68,68,0.15)", opacity: busy ? 0.6 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                      {loading === "cancel" ? "…" : "Cancel"}
                    </button>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface ColConfig {
  key: string;
  label: string;
  type?: "text" | "date" | "status" | "payment";
  filterable?: boolean;
  filterOptions?: string[];
  filterLabels?: Record<string, string>;
}

const PAYMENT_FILTER_OPTIONS = ["paid", "unpaid", "expired"];
const PAYMENT_FILTER_LABELS: Record<string, string> = { paid: "Paid", unpaid: "Unpaid", expired: "Expired" };

function effectivePaymentStatus(row: App): string {
  return (row.payment_status as string) || "unpaid";
}

const STATUS_OPTIONS = ["pending", "approved", "payment_requested", "confirmed", "rejected", "cancelled"];
const STATUS_FILTER_LABELS: Record<string, string> = { payment_requested: "Payment Link Sent" };

// "approved" + a payment request already sent is displayed as its own state
// — see the STATUS_LABELS comment on StatusBadge for why this isn't a real
// status value.
function effectiveStatus(row: App): string {
  const status = (row.status as string) || "pending";
  return status === "approved" && !!row.payment_requested_at ? "payment_requested" : status;
}

// Admin's confirmed_date/confirmed_slot always wins once set — however it
// got set, whether the devotee ever locked a preferred_date/slot or not —
// falling back to the devotee's own pick only when admin hasn't confirmed one.
function effectiveDay(row: App): string {
  return (row.confirmed_date as string) || (row.preferred_date as string) || "";
}
function effectiveSlot(row: App): string {
  return (row.confirmed_slot as string) || (row.preferred_slot as string) || "";
}

type PrasnaEvent = {
  id: string; name: string; event_date: string | null; event_end_date?: string | null;
  dakshina_paise?: number; currency?: string;
  location_address?: string | null; location_map_url?: string | null;
  is_active?: boolean; category?: string; description?: string | null;
};

export default function DarsanamManager({ data: initialData, filename = "darsanam-applications", prasnaEvents = [], allPrasnaEvents = [] }: { data: App[]; filename?: string; prasnaEvents?: PrasnaEvent[]; allPrasnaEvents?: PrasnaEvent[] }) {
  const [rows, setRows] = useState<App[]>(initialData);
  const [selected, setSelected] = useState<App | null>(null);
  const [eventFilter, setEventFilter] = useState<string>("");
  const ctrlHeld = useCtrlHeld();
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkError, setBulkError] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) {
      const app = initialData.find(r => String(r.id) === id);
      if (app) setSelected(app);
    }
  }, []);
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 25 });

  const columns: ColConfig[] = [
    { key: "full_name",          label: "Name",       filterable: true },
    { key: "email_address",      label: "Email",      filterable: true },
    { key: "contact_number",     label: "Phone" },
    { key: "preferred_dates",    label: "Session Pref." },
    // A single Day/Slot pair, not two — admin's confirmed_date/confirmed_slot
    // wins whenever it's set (however it got set: via Confirm, or a direct
    // backend override, regardless of what the devotee picked), falling
    // back to the devotee's own preferred_date/preferred_slot only when
    // admin hasn't locked one in yet. See effectiveDay/effectiveSlot.
    { key: "preferred_date",     label: "Day" },
    { key: "preferred_slot",     label: "Slot" },
    { key: "status",             label: "Status",     type: "status",   filterable: true, filterOptions: STATUS_OPTIONS, filterLabels: STATUS_FILTER_LABELS },
    { key: "payment_status",     label: "Payment",    type: "payment", filterable: true, filterOptions: PAYMENT_FILTER_OPTIONS, filterLabels: PAYMENT_FILTER_LABELS },
    { key: "city_of_residence",  label: "City",       filterable: true },
    { key: "preferred_language", label: "Language",   filterable: true },
    { key: "nakshatra",          label: "Nakshatra" },
    { key: "created_at",         label: "Submitted",  type: "date" },
  ];

  const tanColumns = useMemo<ColumnDef<App>[]>(
    () => columns.map(col => ({
      id: col.key,
      header: col.label,
      enableColumnFilter: col.filterable ?? false,
      // Dropdown (filterOptions) filters need exact matching — the default
      // substring filter would match "unpaid" whenever "paid" is selected.
      ...(col.filterOptions ? { filterFn: "equalsString" as const } : {}),
      // Payment/Status need a derived value folded in (payment request
      // sent); Day/Slot need admin's confirmed_* preferred
      // over the devotee's own preferred_* — so the column filter/sort and
      // CSV export all match what the cell actually shows.
      ...(col.type === "payment" ? { accessorFn: (row: App) => effectivePaymentStatus(row) }
        : col.type === "status" ? { accessorFn: (row: App) => effectiveStatus(row) }
        : col.key === "preferred_date" ? { accessorFn: (row: App) => effectiveDay(row) }
        : col.key === "preferred_slot" ? { accessorFn: (row: App) => effectiveSlot(row) }
        : { accessorKey: col.key }),
      cell: ({ getValue, row }) => {
        const v = getValue();
        const copyValue = v ? String(v) : "";
        if (col.type === "status") return <CopyableText value={copyValue} ctrlHeld={ctrlHeld}><StatusBadge value={(v as string) || "pending"} /></CopyableText>;
        if (col.type === "payment") return <CopyableText value={copyValue} ctrlHeld={ctrlHeld}><PayBadge value={(v as string) || "unpaid"} /></CopyableText>;
        if (col.type === "date") {
          if (!v) return <span style={{ color: "#a9bdb0" }}>—</span>;
          const text = new Date(v as string).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
          return <CopyableText value={text} ctrlHeld={ctrlHeld}>
            <span style={{ color: "#a9bdb0", fontSize: 12, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{text}</span>
          </CopyableText>;
        }
        if (col.key === "preferred_date" || col.key === "preferred_slot") {
          if (!v) return <span style={{ color: "#a9bdb0" }}>—</span>;
          const isConfirmedField = col.key === "preferred_date" ? !!row.original.confirmed_date : !!row.original.confirmed_slot;
          return <CopyableText value={copyValue} ctrlHeld={ctrlHeld}>
            <span style={{ color: "#eef5f0" }}>
              {String(v)}
              {!isConfirmedField && <span style={{ marginLeft: 5, fontSize: 10, color: "#6f8579" }}>(pref)</span>}
            </span>
          </CopyableText>;
        }
        if (!v) return <span style={{ color: "#a9bdb0" }}>—</span>;
        return <CopyableText value={copyValue} ctrlHeld={ctrlHeld}><span style={{ color: "#eef5f0" }}>{String(v)}</span></CopyableText>;
      },
    })),
    [rows, ctrlHeld],
  );

  // eventFilter holds the selected event's id — match rows directly on their
  // own event_id (a real FK), not by re-deriving/comparing event names, which
  // breaks the moment an event gets renamed.
  const filteredByEvent = useMemo(
    () => eventFilter ? rows.filter(r => String(r.event_id ?? "") === eventFilter) : rows,
    [rows, eventFilter],
  );

  const table = useReactTable({
    data: filteredByEvent, columns: tanColumns,
    state: { globalFilter, sorting, columnFilters, pagination },
    onGlobalFilterChange: v => { setGlobalFilter(v); setPagination(p => ({ ...p, pageIndex: 0 })); },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    globalFilterFn: "includesString",
  });

  const filteredRows = table.getFilteredRowModel().rows.map(r => r.original);
  const pageRows = table.getRowModel().rows;
  const { pageIndex, pageSize } = table.getState().pagination;
  const pageCount = table.getPageCount();
  const isFiltered = globalFilter || columnFilters.some(f => f.value) || !!eventFilter;

  const filteredIds = useMemo(() => filteredRows.map(r => String(r.id)), [filteredRows]);
  const selection = useRowSelection(filteredIds);

  const csvColumns = useMemo(() => columns.map(c => ({
    key: c.key, label: c.label,
    format: (v: unknown, row: Record<string, unknown>) => {
      if (c.key === "preferred_date") return effectiveDay(row);
      if (c.key === "preferred_slot") return effectiveSlot(row);
      if (v == null || v === "") return "";
      if (c.type === "date") return new Date(v as string).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
      return String(v);
    },
  })), []);

  async function handleBulkArchive() {
    setBulkDeleting(true);
    setBulkError("");
    const ids = Array.from(selection.selected);
    const err = await bulkSoftDelete("/api/admin/darsanam/archive", ids);
    if (err) {
      setBulkError(err);
    } else {
      setRows(prev => prev.filter(r => !ids.includes(String(r.id))));
      selection.clear();
      if (selected && ids.includes(String(selected.id))) setSelected(null);
    }
    setBulkDeleting(false);
  }

  function handleClose() {
    setSelected(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('id')) {
      url.searchParams.delete('id');
      window.history.replaceState({}, '', url.toString());
    }
  }

  function handleUpdated(updated: App) {
    setRows(prev => prev.map(r => r.id === updated.id ? updated : r));
    setSelected(updated);
  }

  function handleRejected(id: string) {
    setRows(prev => prev.map(r => r.id === id ? { ...r, status: "rejected" } : r));
    setSelected(prev => prev ? { ...prev, status: "rejected" } : null);
  }

  function handleArchived(id: string) {
    setRows(prev => prev.filter(r => r.id !== id));
    setSelected(null);
  }

  function handleReverted(id: string) {
    const reverted = { ...rows.find(r => r.id === id)!, status: "pending", confirmed_slot: null, confirmed_date: null, dakshina_amount: null, payment_link: null, payment_link_id: null };
    setRows(prev => prev.map(r => r.id === id ? reverted : r));
    setSelected(reverted);
  }

  return (
    <div style={{ fontFamily: "'Inter Variable','Inter',system-ui,sans-serif", WebkitFontSmoothing: "antialiased" }}>

      {/* Event filter — dropdown scales better than pills as more sessions accumulate */}
      {prasnaEvents.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "#a9bdb0", letterSpacing: "0.05em", textTransform: "uppercase" }}>Session:</span>
          <select
            value={eventFilter}
            onChange={e => { setEventFilter(e.target.value); setPagination(p => ({ ...p, pageIndex: 0 })); }}
            style={{
              padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 500, cursor: "pointer",
              border: `1.5px solid ${eventFilter ? ACCENT : "#243b31"}`,
              background: eventFilter ? `${ACCENT}14` : "#141f19",
              color: eventFilter ? ACCENT : "#a9bdb0",
              outline: "none",
            }}
          >
            <option value="">All Sessions</option>
            {prasnaEvents.map(ev => (
              <option key={ev.id} value={ev.id}>
                {ev.name}{ev.event_date ? ` · ${new Date(ev.event_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Toolbar */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
        <div style={{ position: "relative", flex: "1 1 220px", minWidth: 0, maxWidth: 420 }}>
          <svg style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", width: 15, height: 15, color: "#a9bdb0", pointerEvents: "none" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            value={globalFilter}
            onChange={e => { setGlobalFilter(e.target.value); setPagination(p => ({ ...p, pageIndex: 0 })); }}
            placeholder="Search all columns…"
            style={{
              paddingLeft: 34, paddingRight: globalFilter ? 32 : 12, paddingTop: 8, paddingBottom: 8,
              width: "100%", boxSizing: "border-box", borderRadius: 8, fontSize: 13, outline: "none",
              background: "#141f19", border: `1.5px solid ${globalFilter ? ACCENT : "#243b31"}`,
              color: "#eef5f0",
            }}
          />
          {globalFilter && (
            <button onClick={() => setGlobalFilter("")} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: "#a9bdb0", fontSize: 15, background: "none", border: "none", cursor: "pointer", padding: 0 }}>✕</button>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, color: "#a9bdb0" }}>{filteredRows.length} row{filteredRows.length !== 1 ? "s" : ""}{isFiltered ? " filtered" : ""}</span>
          {isFiltered && (
            <button onClick={() => { setGlobalFilter(""); setColumnFilters([]); setEventFilter(""); }} style={{ fontSize: 12, color: "#a9bdb0", textDecoration: "underline", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Clear all</button>
          )}
          <ExportCsvButton onClick={() => downloadCSV(filteredRows as Record<string, unknown>[], csvColumns, filename)} />
        </div>
      </div>

      <BulkDeleteBar
        count={selection.selected.size}
        onDelete={handleBulkArchive}
        onClear={selection.clear}
        busy={bulkDeleting}
        label="Archive Selected"
      />
      {bulkError && (
        <div style={{ marginBottom: 12, padding: "8px 12px", borderRadius: 7, background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", fontSize: 12, color: "#dc2626" }}>
          {bulkError}
        </div>
      )}

      {/* Table */}
      <div style={{
        background: "#182821",
        borderRadius: 12, border: "1px solid #243b31", overflow: "hidden",
        boxShadow: "0 2px 12px rgba(128,101,168,0.08)",
      }}>
        <div style={{ overflowX: "auto" }}>
          {pageRows.length === 0 ? (
            <p style={{ textAlign: "center", padding: "64px 24px", fontSize: 13, color: "#a9bdb0" }}>
              {isFiltered ? "No results match your filters." : "No applications yet."}
            </p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                {table.getHeaderGroups().map(hg => (
                  <tr key={hg.id} style={{ background: "#141f19", borderBottom: `1px solid ${ACCENT}33` }}>
                    <th style={{ padding: "12px 8px 12px 16px", width: 1 }}>
                      <HeaderCheckbox checked={selection.allSelected} indeterminate={selection.someSelected} onChange={selection.toggleAll} />
                    </th>
                    {hg.headers.map(header => {
                      const col = columns.find(c => c.key === header.id);
                      const sorted = header.column.getIsSorted();
                      return (
                        <th key={header.id} style={{ padding: 0, textAlign: "left" }}>
                          <div style={{ padding: "12px 16px 8px" }}>
                            <button
                              onClick={header.column.getToggleSortingHandler()}
                              style={{
                                display: "inline-flex", alignItems: "center", gap: 2,
                                fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase",
                                cursor: "pointer", color: sorted ? "#3fae84" : "#6f8579",
                                background: "none", border: "none", padding: 0,
                              }}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              <SortIcon dir={sorted} />
                            </button>
                            {col?.filterable && col.filterOptions ? (
                              <select
                                value={(header.column.getFilterValue() as string) ?? ""}
                                onChange={e => { header.column.setFilterValue(e.target.value || undefined); setPagination(p => ({ ...p, pageIndex: 0 })); }}
                                onClick={e => e.stopPropagation()}
                                style={{
                                  display: "block", marginTop: 6, width: "100%", boxSizing: "border-box",
                                  padding: "4px 8px", borderRadius: 5, fontSize: 11, outline: "none",
                                  background: "#141f19", border: "1px solid #243b31", color: "#a9bdb0", cursor: "pointer",
                                }}
                              >
                                <option value="">All</option>
                                {col.filterOptions.map(opt => (
                                  <option key={opt} value={opt}>{col.filterLabels?.[opt] ?? (opt[0].toUpperCase() + opt.slice(1))}</option>
                                ))}
                              </select>
                            ) : col?.filterable && (
                              <input
                                value={(header.column.getFilterValue() as string) ?? ""}
                                onChange={e => { header.column.setFilterValue(e.target.value); setPagination(p => ({ ...p, pageIndex: 0 })); }}
                                placeholder="Filter…"
                                style={{
                                  display: "block", marginTop: 6, width: "100%", boxSizing: "border-box",
                                  padding: "4px 8px", borderRadius: 5, fontSize: 11, outline: "none",
                                  background: "#141f19", border: "1px solid #243b31", color: "#a9bdb0",
                                }}
                              />
                            )}
                          </div>
                          {sorted && <div style={{ height: 2, background: ACCENT, opacity: 0.7 }} />}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {pageRows.map((row, i) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelected(row.original)}
                    style={{
                      borderBottom: i < pageRows.length - 1 ? "1px solid #1a2b23" : "none",
                      cursor: "pointer", transition: "background 0.1s",
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = "rgba(128,101,168,0.03)")}
                    onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                  >
                    <td style={{ padding: "11px 8px 11px 16px" }} onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selection.selected.has(String(row.original.id))}
                        onChange={() => selection.toggle(String(row.original.id))}
                        style={{ width: 15, height: 15, cursor: "pointer", accentColor: ACCENT }}
                      />
                    </td>
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id} style={{ padding: "11px 16px", verticalAlign: "middle" }}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#a9bdb0" }}>
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={e => { table.setPageSize(Number(e.target.value)); setPagination(p => ({ ...p, pageIndex: 0 })); }}
              style={{ background: "#141f19", border: "1.5px solid #243b31", color: "#a9bdb0", borderRadius: 6, padding: "4px 8px", fontSize: 12, outline: "none", cursor: "pointer" }}
            >
              {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <PagBtn onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()}>«</PagBtn>
            <PagBtn onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>‹</PagBtn>
            <span style={{ padding: "0 10px", fontSize: 12, color: "#a9bdb0", fontVariantNumeric: "tabular-nums" }}>{pageIndex + 1} / {pageCount}</span>
            <PagBtn onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>›</PagBtn>
            <PagBtn onClick={() => table.setPageIndex(pageCount - 1)} disabled={!table.getCanNextPage()}>»</PagBtn>
          </div>
        </div>
      )}

      {/* Detail Panel — keyed by id so switching rows without closing the
          panel first resets the form state (slot/amount/etc.) instead of
          carrying over the previously-selected applicant's edits */}
      {selected && (
        <DetailPanel
          key={String(selected.id)}
          app={selected}
          onClose={handleClose}
          onUpdated={handleUpdated}
          onRejected={handleRejected}
          onReverted={handleReverted}
          onArchived={handleArchived}
          prasnaEvents={allPrasnaEvents}
          allApplications={rows}
        />
      )}
    </div>
  );
}
