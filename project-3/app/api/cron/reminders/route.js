import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

function localDate(timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.RESEND_API_KEY || !process.env.REMINDER_FROM_EMAIL) return NextResponse.json({ error: "Email delivery is not configured" }, { status: 503 });
  const supabase = createAdminClient();
  const { data: profiles, error } = await supabase.from("profiles").select("id,email,full_name,timezone,reminder_frequency,reminder_email_enabled").eq("reminder_email_enabled", true);
  if (error) return NextResponse.json({ error: "Unable to load reminder settings" }, { status: 500 });
  let sent = 0;
  let failures = 0;
  for (const profile of profiles ?? []) {
    if (!profile.email) continue;
    let timezone = profile.timezone || "America/Los_Angeles";
    try { localDate(timezone); } catch { timezone = "UTC"; }
    const today = localDate(timezone);
    const weekday = new Intl.DateTimeFormat("en-US", { timeZone: timezone, weekday: "short" }).format(new Date());
    if (profile.reminder_frequency === "weekly" && weekday !== "Mon") continue;
    const { data: contacts, count, error: contactError } = await supabase.from("contacts").select("full_name,next_follow_up_on,firm:firms(name)", { count: "exact" }).eq("user_id", profile.id).not("next_follow_up_on", "is", null).lte("next_follow_up_on", today).order("next_follow_up_on").limit(100);
    if (contactError) { failures++; continue; }
    if (!contacts?.length) continue;
    const lines = contacts.map((c) => `• ${c.full_name}${c.firm?.name ? ` at ${c.firm.name}` : ""} — ${c.next_follow_up_on}`).join("\n");
    const greeting = profile.full_name ? `Hi ${profile.full_name},` : "Hi,";
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.REMINDER_FROM_EMAIL, to: [profile.email], subject: `${count} follow-up${count === 1 ? "" : "s"} due`, text: `${greeting}\n\nYou have ${count} follow-up${count === 1 ? "" : "s"} due or overdue today.\n\n${lines}${count > contacts.length ? `\n…and ${count - contacts.length} more.` : ""}\n\nOpen your CRM to review them.` }) });
    if (response.ok) sent++; else failures++;
  }
  return NextResponse.json({ sent, failures });
}
