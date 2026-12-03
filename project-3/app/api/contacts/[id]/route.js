import { ok, requireUser, parseBody, dbError, notFound } from "@/lib/api";
import { contactUpdate } from "@/lib/validation";
import { upsertFirmByName, recomputeContactDates, getProfile } from "@/lib/server/data";

export async function GET(_request, { params }) {
  const { id } = await params;
  const { supabase, user, response } = await requireUser();
  if (response) return response;

  const { data: contact, error } = await supabase
    .from("contacts")
    .select("*, firm:firms(id, name, website)")
    .eq("id", id)
    .maybeSingle();
  if (error) return dbError(error);
  if (!contact) return notFound("Contact not found");

  const [{ data: interactions }, { data: atFirm }, { data: referred }, profile] = await Promise.all([
    supabase
      .from("interactions")
      .select("*")
      .eq("contact_id", id)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
    contact.firm_id
      ? supabase.from("applications").select("id, role_title, season, stage, deadline").eq("firm_id", contact.firm_id)
      : Promise.resolve({ data: [] }),
    supabase.from("applications").select("id, role_title, season, stage, firm:firms(name)").eq("referral_contact_id", id),
    getProfile(supabase, user.id),
  ]);

  return ok({
    ...contact,
    interactions: interactions ?? [],
    applications: atFirm ?? [],
    referrals: referred ?? [],
    default_cadence_days: profile.default_cadence_days,
  });
}

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { supabase, user, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, contactUpdate);
  if (bad) return bad;
  try {
    const { firm_name, ...fields } = body;
    if (firm_name !== undefined) fields.firm_id = await upsertFirmByName(supabase, firm_name);
    const { data, error } = await supabase.from("contacts").update(fields).eq("id", id).select("id").maybeSingle();
    if (error) return dbError(error);
    if (!data) return notFound("Contact not found");
    // A new cadence changes the next follow-up date.
    if ("cadence_days" in fields) await recomputeContactDates(supabase, user.id, id);
    const { data: fresh } = await supabase.from("contacts").select("*, firm:firms(id, name)").eq("id", id).single();
    return ok(fresh);
  } catch (e) {
    return dbError(e);
  }
}

// Interactions cascade; applications keep their row but lose the referral.
export async function DELETE(_request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data, error } = await supabase.from("contacts").delete().eq("id", id).select("id");
  if (error) return dbError(error);
  if (!data?.length) return notFound("Contact not found");
  return ok({ deleted: id });
}
