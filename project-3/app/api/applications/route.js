import { ok, requireUser, parseBody, dbError, notFound, owns } from "@/lib/api";
import { applicationCreate } from "@/lib/validation";
import { upsertFirmByName } from "@/lib/server/data";

const SELECT = "*, firm:firms(id, name), referral:contacts(id, full_name, firm:firms(name))";

export async function GET(request) {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const season = new URL(request.url).searchParams.get("season");
  let query = supabase.from("applications").select(SELECT).order("deadline", { ascending: true, nullsFirst: false });
  if (season) query = query.eq("season", season);
  const { data, error } = await query;
  if (error) return dbError(error);
  return ok(data);
}

export async function POST(request) {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, applicationCreate);
  if (bad) return bad;
  if (!(await owns(supabase, "contacts", body.referral_contact_id))) return notFound("Referral contact not found");
  try {
    const { firm_name, ...fields } = body;
    const firm_id = await upsertFirmByName(supabase, firm_name);
    const { data, error } = await supabase
      .from("applications")
      .insert({ ...fields, firm_id })
      .select(SELECT)
      .single();
    if (error) return dbError(error);
    return ok(data, 201);
  } catch (e) {
    return dbError(e);
  }
}
