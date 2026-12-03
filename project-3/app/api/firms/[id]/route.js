import { ok, requireUser, parseBody, dbError, notFound } from "@/lib/api";
import { firmUpdate } from "@/lib/validation";

export async function GET(_request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data: firm, error } = await supabase.from("firms").select("*").eq("id", id).maybeSingle();
  if (error) return dbError(error);
  if (!firm) return notFound("Firm not found");

  const [{ data: contacts }, { data: applications }] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, full_name, title, track, warmth, last_contact_on, next_follow_up_on")
      .eq("firm_id", id)
      .order("full_name"),
    supabase.from("applications").select("id, role_title, season, stage, deadline").eq("firm_id", id),
  ]);
  const ids = (contacts ?? []).map((c) => c.id);
  const { data: activity } = ids.length
    ? await supabase
        .from("interactions")
        .select("id, type, occurred_on, notes, contact_id")
        .in("contact_id", ids)
        .order("occurred_on", { ascending: false })
        .limit(10)
    : { data: [] };

  return ok({ ...firm, contacts: contacts ?? [], applications: applications ?? [], activity: activity ?? [] });
}

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, firmUpdate);
  if (bad) return bad;
  const { data, error } = await supabase.from("firms").update(body).eq("id", id).select().maybeSingle();
  if (error) return dbError(error);
  if (!data) return notFound("Firm not found");
  return ok(data);
}

// Contacts and applications stay and show "No firm".
export async function DELETE(_request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data, error } = await supabase.from("firms").delete().eq("id", id).select("id");
  if (error) return dbError(error);
  if (!data?.length) return notFound("Firm not found");
  return ok({ deleted: id });
}
