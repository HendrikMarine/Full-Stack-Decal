import { ok, requireUser, parseBody, dbError, notFound } from "@/lib/api";
import { interactionUpdate } from "@/lib/validation";
import { recomputeContactDates } from "@/lib/server/data";

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { supabase, user, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, interactionUpdate);
  if (bad) return bad;
  try {
    const { data, error } = await supabase.from("interactions").update(body).eq("id", id).select().maybeSingle();
    if (error) return dbError(error);
    if (!data) return notFound("Entry not found");
    const dates = await recomputeContactDates(supabase, user.id, data.contact_id);
    return ok({ interaction: data, contact: dates });
  } catch (e) {
    return dbError(e);
  }
}

export async function DELETE(_request, { params }) {
  const { id } = await params;
  const { supabase, user, response } = await requireUser();
  if (response) return response;
  try {
    const { data, error } = await supabase.from("interactions").delete().eq("id", id).select("contact_id").maybeSingle();
    if (error) return dbError(error);
    if (!data) return notFound("Entry not found");
    const dates = await recomputeContactDates(supabase, user.id, data.contact_id);
    return ok({ deleted: id, contact: dates });
  } catch (e) {
    return dbError(e);
  }
}
