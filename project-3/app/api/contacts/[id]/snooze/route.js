import { ok, requireUser, parseBody, dbError, notFound, fail } from "@/lib/api";
import { snoozeBody } from "@/lib/validation";
import { snoozeDate } from "@/lib/followups";
import { todayLA } from "@/lib/dates";

// Snooze only moves next_follow_up_on. The interaction history is untouched,
// and the next logged interaction replaces the snoozed date.
export async function POST(request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, snoozeBody);
  if (bad) return bad;
  const { data: contact, error } = await supabase.from("contacts").select("id, next_follow_up_on").eq("id", id).maybeSingle();
  if (error) return dbError(error);
  if (!contact) return notFound("Contact not found");
  if (!contact.next_follow_up_on) return fail("Log a first chat before snoozing", 400);
  const next = snoozeDate(contact.next_follow_up_on, body.days, todayLA());
  const { error: upErr } = await supabase.from("contacts").update({ next_follow_up_on: next }).eq("id", id);
  if (upErr) return dbError(upErr);
  return ok({ next_follow_up_on: next });
}
