import { ok, requireUser, parseBody, dbError } from "@/lib/api";
import { importBody, importRow } from "@/lib/validation";
import { upsertFirmByName } from "@/lib/server/data";

// Bulk insert from a parsed CSV. Bad rows are skipped and reported, not fatal.
export async function POST(request) {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { data: body, response: bad } = await parseBody(request, importBody);
  if (bad) return bad;

  const valid = [];
  const skipped = [];
  body.rows.forEach((raw, index) => {
    const r = importRow.safeParse(raw);
    if (r.success) valid.push(r.data);
    else skipped.push({ row: index + 2, reason: "Missing full_name" }); // +2: header row and 1-based
  });

  try {
    const firmIds = new Map();
    for (const row of valid) {
      const key = (row.firm || "").trim().toLowerCase();
      if (key && !firmIds.has(key)) firmIds.set(key, await upsertFirmByName(supabase, row.firm));
    }
    const inserts = valid.map(({ firm, ...rest }) => ({
      ...rest,
      firm_id: firm ? firmIds.get(firm.trim().toLowerCase()) : null,
    }));
    if (inserts.length) {
      const { error } = await supabase.from("contacts").insert(inserts);
      if (error) return dbError(error);
    }
    return ok({ inserted: inserts.length, skipped });
  } catch (e) {
    return dbError(e);
  }
}
