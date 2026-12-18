// Fixed daily Prasna time slots at Bhavani Sakthi Peetam (Coimbatore venue).
// Used by the admin confirm form's slot dropdown so every confirmation email
// quotes a consistent time string instead of free-typed text. Lunch is shown
// for reference only — it is not a bookable slot.

// This value (with AM/PM) is what's stored on confirmed_slot and what shows
// up verbatim as {{slot}} in the confirmation email — so fixing it here is
// enough to fix it everywhere it's used.
// 45-minute sessions on an hourly grid, 9 AM – 7 PM, each followed by a
// 15-minute gap before the next (e.g. 9:00–9:45, next starts 10:00) — no
// back-to-back bookings. Lunch (2–3 PM) is a longer version of that same
// gap, not a separate rule.
export const PRASNA_SLOTS: { no: number; time: string }[] = [
  { no: 1, time: "9:00 AM – 9:45 AM" },
  { no: 2, time: "10:00 AM – 10:45 AM" },
  { no: 3, time: "11:00 AM – 11:45 AM" },
  { no: 4, time: "12:00 PM – 12:45 PM" },
  { no: 5, time: "1:00 PM – 1:45 PM" },
  { no: 6, time: "3:00 PM – 3:45 PM" },
  { no: 7, time: "4:00 PM – 4:45 PM" },
  { no: 8, time: "5:00 PM – 5:45 PM" },
  { no: 9, time: "6:00 PM – 6:45 PM" },
];

export const PRASNA_LUNCH_BREAK = "2:00 PM – 3:00 PM";

// "7:45 AM" -> 465 (minutes since midnight)
function parseClockToMinutes(label: string): number {
  const m = label.trim().match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return 0;
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const period = m[3].toUpperCase();
  if (period === "PM" && h !== 12) h += 12;
  if (period === "AM" && h === 12) h = 0;
  return h * 60 + min;
}

// "9:30 AM – 10:15 AM" -> { startMin: 570, endMin: 615 }
function parseSlotRange(time: string): { startMin: number; endMin: number } {
  const [startStr, endStr] = time.split("–").map(s => s.trim());
  return { startMin: parseClockToMinutes(startStr), endMin: parseClockToMinutes(endStr) };
}

// "09:00" (24h, from an <input type="time">) -> 540
function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

// Returns the PRASNA_SLOTS that fit entirely within [startTime, endTime]
// (both "HH:MM" 24h strings, e.g. an admin-configured day's operating
// hours) — used to work out which of the fixed slots are even possible on
// a given day before offering any to a devotee.
export function slotsWithinRange(startTime: string | null | undefined, endTime: string | null | undefined) {
  if (!startTime || !endTime) return [];
  const rangeStart = parseHHMM(startTime);
  const rangeEnd = parseHHMM(endTime);
  return PRASNA_SLOTS.filter(s => {
    const { startMin, endMin } = parseSlotRange(s.time);
    return startMin >= rangeStart && endMin <= rangeEnd;
  });
}

// Venue address + map link for the confirmation email's Location row —
// pulled from the matching `events` row (events.location_address /
// events.location_map_url) rather than hardcoded, since sessions now run in
// multiple cities (Coimbatore, Hyderabad, and Dubai from Jan 2027).
export function locationBlockHtml(address: string | null | undefined, mapUrl: string | null | undefined): string {
  if (!address) return "Location details to follow.";
  const addressHtml = address.replace(/\n/g, "<br/>\n      ");
  return mapUrl
    ? `${addressHtml}<br/>\n      <a href="${mapUrl}" style="color:#1e40af;">View on map</a>`
    : addressHtml;
}

// "2026-10-10" + "2026-10-11" -> "October 10 – 11, 2026" (same month/year)
// or "October 10 – November 2, 2026" (spanning months). Falls back to a
// single date when there's no end date, or it equals the start date.
export function formatDateRange(start: string | null | undefined, end: string | null | undefined): string {
  if (!start) return "";
  const startD = new Date(start + "T00:00:00");
  if (isNaN(startD.getTime())) return start;
  const startLabel = startD.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  if (!end || end === start) return startLabel;

  const endD = new Date(end + "T00:00:00");
  if (isNaN(endD.getTime())) return startLabel;

  const sameMonth = startD.getMonth() === endD.getMonth() && startD.getFullYear() === endD.getFullYear();
  if (sameMonth) {
    return `${startD.toLocaleDateString("en-US", { month: "long" })} ${startD.getDate()} – ${endD.getDate()}, ${startD.getFullYear()}`;
  }
  return `${startD.toLocaleDateString("en-US", { month: "long", day: "numeric" })} – ${endD.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
}

// "2026-08-29" -> "August 29th" — matches the wording used in the
// confirmation email.
export function formatOrdinalDate(isoDate: string): string {
  if (!isoDate) return "";
  const d = new Date(isoDate + "T00:00:00");
  if (isNaN(d.getTime())) return isoDate;
  const month = d.toLocaleDateString("en-US", { month: "long" });
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11 ? "st" :
    day % 10 === 2 && day !== 12 ? "nd" :
    day % 10 === 3 && day !== 13 ? "rd" : "th";
  return `${month} ${day}${suffix}`;
}
