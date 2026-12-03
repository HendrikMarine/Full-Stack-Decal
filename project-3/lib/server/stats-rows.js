// Loads the rows computeStats needs. Shared by /api/stats and scripts/seed.mjs,
// so the seed's dashboard assertion runs the exact same queries as the app.
export async function loadStatsRows(supabase, userId) {
  const scope = (q) => (userId ? q.eq("user_id", userId) : q); // service-role seed passes userId
  const [c, i, a] = await Promise.all([
    scope(supabase.from("contacts").select("id, next_follow_up_on")),
    scope(supabase.from("interactions").select("contact_id, type, occurred_on")),
    scope(supabase.from("applications").select("id, role_title, season, stage, deadline, firm:firms(name)")),
  ]);
  const err = c.error || i.error || a.error;
  if (err) throw err;
  return {
    contacts: c.data,
    interactions: i.data,
    applications: a.data.map((x) => ({ ...x, firm_name: x.firm?.name ?? null })),
  };
}
