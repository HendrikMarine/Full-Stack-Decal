import { ok, requireUser, parseBody, dbError } from "@/lib/api";
import { contactCreate } from "@/lib/validation";
import { upsertFirmByName } from "@/lib/server/data";
import { todayLA } from "@/lib/dates";
import { followUpBucket, compareByFollowUp } from "@/lib/followups";

// GET /api/contacts?q=&track=&firm=&warmth=&due=overdue|week|later|none
export async function GET(request) {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const sp = new URL(request.url).searchParams;

  let query = supabase.from("contacts").select("*, firm:firms(id, name)");
  if (sp.get("track")) query = query.eq("track", sp.get("track"));
  if (sp.get("firm")) query = query.eq("firm_id", sp.get("firm"));
  if (sp.get("warmth")) query = query.eq("warmth", Number(sp.get("warmth")));
  const { data, error } = await query;
  if (error) return dbError(error);

  const today = todayLA();
  const q = (sp.get("q") || "").trim().toLowerCase();
  const due = sp.get("due");
  const rows = data
    .filter((c) => !q || c.full_name.toLowerCase().includes(q) || (c.firm?.name || "").toLowerCase().includes(q))
    .filter((c) => !due || followUpBucket(c.next_follow_up_on, today) === due)
    .sort(compareByFollowUp);
  return ok(rows);
}

export async function POST(request) {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, contactCreate);
  if (bad) return bad;
  try {
    const { firm_name, ...fields } = body;
    const firm_id = await upsertFirmByName(supabase, firm_name);
    const { data, error } = await supabase
      .from("contacts")
      .insert({ ...fields, firm_id })
      .select("*, firm:firms(id, name)")
      .single();
    if (error) return dbError(error);
    return ok(data, 201);
  } catch (e) {
    return dbError(e);
  }
}
