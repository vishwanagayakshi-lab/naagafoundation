export const prerender = false;

import { supabaseAdmin, getSessionUser } from "@/lib/supabase";

const RELATIONS = ["self", "father", "mother", "son", "daughter", "brother", "sister"];
const MAX_PARTICIPANTS = 4;

// Admin-side add — for when a devotee's family member needs adding after
// the fact. Private Consultation only: one registrant per session, who may
// bring a question concerning themselves and up to 3 immediate family
// members (self/father/mother/son/daughter/brother/sister).
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  const user = await getSessionUser(cookies);
  if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  let body: any;
  try { body = await request.json(); }
  catch { return Response.json({ ok: false, error: "Invalid request body" }, { status: 400 }); }

  const { prasna_application_id, full_name, relation, question, nakshatra } = body;
  if (!prasna_application_id) return Response.json({ ok: false, error: "prasna_application_id is required." }, { status: 400 });
  if (!full_name?.trim()) return Response.json({ ok: false, error: "Name is required." }, { status: 400 });
  if (!RELATIONS.includes(relation)) return Response.json({ ok: false, error: "Invalid relation." }, { status: 400 });
  if (!question?.trim() || question.trim().length < 5) return Response.json({ ok: false, error: "Question is required." }, { status: 400 });

  const { count } = await supabaseAdmin
    .from("prasna_participants")
    .select("id", { count: "exact", head: true })
    .eq("prasna_application_id", prasna_application_id);

  if ((count ?? 0) >= MAX_PARTICIPANTS) {
    return Response.json({ ok: false, error: `Up to ${MAX_PARTICIPANTS} people per session.` }, { status: 400 });
  }

  const { data: participant, error } = await supabaseAdmin
    .from("prasna_participants")
    .insert({
      prasna_application_id,
      full_name: full_name.trim(),
      relation,
      question: question.trim(),
      nakshatra: nakshatra?.trim() || null,
      is_primary: (count ?? 0) === 0,
    })
    .select()
    .single();

  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, participant });
}
