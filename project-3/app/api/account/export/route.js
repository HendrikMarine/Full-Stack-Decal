import { requireUser } from "@/lib/api";
import { NextResponse } from "next/server";

const TABLES = ["profiles", "firms", "contacts", "interactions", "applications"];

export async function GET() {
  const { supabase, user, response } = await requireUser();
  if (response) return response;
  const records = {};
  for (const table of TABLES) {
    const key = table === "profiles" ? "id" : "user_id";
    const { data, error } = await supabase.from(table).select("*").eq(key, user.id);
    if (error) return NextResponse.json({ error: "Could not export account data" }, { status: 500 });
    records[table] = data;
  }
  const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rows = [["record_type", "record_json"]];
  for (const [type, items] of Object.entries(records)) for (const item of items) rows.push([type, JSON.stringify(item)]);
  const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="coffee-chat-crm-export.csv"', "Cache-Control": "private, no-store" },
  });
}
