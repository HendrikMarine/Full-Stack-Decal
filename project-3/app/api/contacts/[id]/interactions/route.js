import { ok, requireUser, parseBody, dbError, notFound, owns } from "@/lib/api";
import { interactionCreate } from "@/lib/validation";
import { recomputeContactDates } from "@/lib/server/data";

export async function GET(_request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  if (!(await owns(supabase, "contacts", id))) return notFound("Contact not found");
  const { data, error } = await supabase
    .from("interactions")
    .select("*")
    .eq("contact_id", id)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) return dbError(error);
  return ok(data);
}

export async function POST(request, { params }) {
  const { id } = await params;
  const { supabase, user, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, interactionCreate);
  if (bad) return bad;
  // 404 (not 403) so other users' ids aren't confirmed to exist.
  if (!(await owns(supabase, "contacts", id))) return notFound("Contact not found");
  try {
    const { data, error } = await supabase
      .from("interactions")
      .insert({ ...body, contact_id: id })
      .select()
      .single();
    if (error) return dbError(error);
    const dates = await recomputeContactDates(supabase, user.id, id);
    return ok({ interaction: data, contact: dates }, 201);
  } catch (e) {
    return dbError(e);
  }
}
