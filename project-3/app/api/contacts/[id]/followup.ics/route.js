import { requireUser, dbError, notFound, fail } from "@/lib/api";
import { addDays } from "@/lib/dates";

function icsEscape(s) {
  return String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// All-day calendar event on the follow-up date.
export async function GET(request, { params }) {
  const { id } = await params;
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data: c, error } = await supabase
    .from("contacts")
    .select("id, full_name, title, email, next_follow_up_on, firm:firms(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) return dbError(error);
  if (!c) return notFound("Contact not found");
  if (!c.next_follow_up_on) return fail("No follow-up date yet", 400);

  const day = c.next_follow_up_on.replace(/-/g, "");
  const nextDay = addDays(c.next_follow_up_on, 1).replace(/-/g, "");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const who = [c.full_name, c.firm?.name].filter(Boolean).join(", ");
  const url = new URL(`/contacts/${c.id}`, request.url).toString();
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Coffee Chat CRM//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:followup-${c.id}-${day}@coffeechatcrm`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${nextDay}`,
    `SUMMARY:${icsEscape(`Follow up with ${who}`)}`,
    `DESCRIPTION:${icsEscape([c.title, c.email, url].filter(Boolean).join("\n"))}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");

  const filename = `follow-up-${c.full_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
