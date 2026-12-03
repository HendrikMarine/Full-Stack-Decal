import { ok, requireUser, parseBody, dbError, notFound, owns } from "@/lib/api";
import { applicationUpdate } from "@/lib/validation";
import { upsertFirmByName } from "@/lib/server/data";

const SELECT = "*, firm:firms(id, name), referral:contacts(id, full_name, firm:firms(name))";

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, applicationUpdate);
  if (bad) return bad;
  if (!(await owns(supabase, "contacts", body.referral_contact_id))) return notFound("Referral contact not found");

  const { data: current, error: curErr } = await supabase.from("applications").select("stage").eq("id", id).maybeSingle();
  if (curErr) return dbError(curErr);
  if (!current) return notFound("Application not found");

  try {
    const { firm_name, ...fields } = body;
    if (firm_name !== undefined) fields.firm_id = await upsertFirmByName(supabase, firm_name);
    if (fields.stage && fields.stage !== current.stage) fields.stage_changed_at = new Date().toISOString();
    const { data, error } = await supabase.from("applications").update(fields).eq("id", id).select(SELECT).single();
    if (error) return dbError(error);
    return ok(data);
  } catch (e) {
    return dbError(e);
  }
}

export async function DELETE(_request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data, error } = await supabase.from("applications").delete().eq("id", id).select("id");
  if (error) return dbError(error);
  if (!data?.length) return notFound("Application not found");
  return ok({ deleted: id });
}
