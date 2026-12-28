import { google } from 'googleapis';

// Dubai organisers don't use the admin panel, so each Dubai registration is
// also added as a row to the "Participants" tab of their shared Google Sheet
// ("Ambotti Dubai Yatra", shared as "Anyone with the link can edit").
// Uses the same Google service account as Bhavani Sakthi Peetam
// (GOOGLE_SERVICE_ACCOUNT_JSON). A Sheets failure never blocks a registration.
const SHEET_ID = '1ub1GwdY4_aPwXrAUVl8JNZaTH4KK_hS10J46A92-hRA';
const TAB = 'Participants';
export const SHEET_HEADERS = ['Registered On (Dubai time)', 'Name', 'Phone', 'Email', 'City', 'Programme'];

// Event id → what the organisers see in the Programme column.
export const SHEET_EVENTS: Record<string, string> = {
  '1c3e3fb5-730d-4e67-bf5b-2153fb4541c9': 'Satsang & Athmeeya Darsanam',
  '7aaa8910-959d-4e6f-b7a0-19aa23e97742': 'Private Consultation',
};

export type SheetParticipant = { name: string; phone: string; email: string; city: string };

export function sheetRow(eventId: string, p: SheetParticipant, at: Date = new Date()): string[] {
  const when = at.toLocaleString('en-GB', {
    timeZone: 'Asia/Dubai', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  // Leading apostrophe keeps "+971…" as text instead of a formula/number.
  return [when, p.name, p.phone ? `'${p.phone}` : '', p.email, p.city, SHEET_EVENTS[eventId] ?? ''];
}

export function sheetsClient(credentialsJson: string) {
  const auth = new google.auth.GoogleAuth({
    credentials: JSON.parse(credentialsJson),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return google.sheets({ version: 'v4', auth });
}

export async function appendRows(sheets: ReturnType<typeof sheetsClient>, rows: string[][]) {
  // Header row first if the tab is still empty.
  const { data } = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `${TAB}!A1:A1` });
  if (!data.values?.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: SHEET_ID, range: `${TAB}!A1`, valueInputOption: 'USER_ENTERED',
      requestBody: { values: [SHEET_HEADERS] },
    });
  }
  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID, range: `${TAB}!A:F`, valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS', requestBody: { values: rows },
  });
}

// Adds the registration to the organisers' sheet if its event is listed above.
export async function addToParticipantsSheet(eventId: string, p: SheetParticipant) {
  if (!SHEET_EVENTS[eventId]) return;
  const creds = import.meta.env.GOOGLE_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!creds) {
    console.error('Participants sheet skipped: GOOGLE_SERVICE_ACCOUNT_JSON is not set.');
    return;
  }
  try {
    await appendRows(sheetsClient(creds), [sheetRow(eventId, p)]);
  } catch (err) {
    console.error('Participants sheet error:', err);
  }
}
