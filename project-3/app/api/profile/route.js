import { ok, requireUser, parseBody, dbError } from "@/lib/api";
import { profileUpdate } from "@/lib/validation";
import { getProfile } from "@/lib/server/data";

export async function GET() {
  const { supabase, user, response } = await requireUser();
  if (response) return response;
  const profile = await getProfile(supabase, user.id);
  if (user.email && !profile.email) await supabase.from("profiles").update({ email: user.email }).eq("id", user.id);
  return ok({ ...profile, email: user.email });
}

// Changing the default cadence does not rewrite existing follow-up dates;
// it applies the next time a contact's dates are recomputed.
export async function PATCH(request) {
  const { supabase, user, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, profileUpdate);
  if (bad) return bad;
  const { data, error } = await supabase.from("profiles").upsert({ id: user.id, ...body }).select().single();
  if (error) return dbError(error);
  return ok({ ...data, email: user.email });
}
