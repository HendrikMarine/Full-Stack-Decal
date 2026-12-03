// Server-only data helpers shared by route handlers.
import { computeContactDates } from "../followups.js";

export async function getProfile(supabase, userId) {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  return data ?? { id: userId, full_name: null, tracks: [], default_cadence_days: 14 };
}

// The single place contact dates are written (snooze aside).
export async function recomputeContactDates(supabase, userId, contactId) {
  const [{ data: contact, error: cErr }, { data: interactions, error: iErr }, profile] = await Promise.all([
    supabase.from("contacts").select("id, cadence_days").eq("id", contactId).maybeSingle(),
    supabase.from("interactions").select("occurred_on").eq("contact_id", contactId),
    getProfile(supabase, userId),
  ]);
  if (cErr || iErr) throw cErr || iErr;
  if (!contact) return null;
  const dates = computeContactDates(interactions ?? [], contact.cadence_days, profile.default_cadence_days);
  const { error } = await supabase.from("contacts").update(dates).eq("id", contactId);
  if (error) throw error;
  return dates;
}

// Find a firm by name (trimmed, case-insensitive) or create it. Returns the id or null.
export async function upsertFirmByName(supabase, name) {
  const clean = (name ?? "").trim().replace(/\s+/g, " ");
  if (!clean) return null;
  const { data: firms, error } = await supabase.from("firms").select("id, name");
  if (error) throw error;
  const match = firms.find((f) => f.name.trim().toLowerCase() === clean.toLowerCase());
  if (match) return match.id;
  const { data, error: insErr } = await supabase.from("firms").insert({ name: clean }).select("id").single();
  if (insErr) {
    // Two requests raced to create the same firm: use the winner.
    if (insErr.code === "23505") return upsertFirmByName(supabase, clean);
    throw insErr;
  }
  return data.id;
}
