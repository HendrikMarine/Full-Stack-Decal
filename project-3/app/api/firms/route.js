import { ok, requireUser, dbError } from "@/lib/api";

export async function GET() {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data, error } = await supabase
    .from("firms")
    .select("id, name, industry, website, contacts(count), applications(count)")
    .order("name");
  if (error) return dbError(error);
  return ok(
    data.map((f) => ({
      ...f,
      contacts_count: f.contacts?.[0]?.count ?? 0,
      applications_count: f.applications?.[0]?.count ?? 0,
      contacts: undefined,
      applications: undefined,
    }))
  );
}
