import { ok, requireUser, dbError, fail } from "@/lib/api";
import { todayLA } from "@/lib/dates";
import { followUpBucket, compareByFollowUp } from "@/lib/followups";

const RANGES = ["week", "overdue", "later", "none"];

// GET /api/followups?range=week|overdue|later|none (omit for all, grouped)
export async function GET(request) {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const range = new URL(request.url).searchParams.get("range");
  if (range && !RANGES.includes(range)) return fail("range must be week, overdue, later or none");

  const { data, error } = await supabase
    .from("contacts")
    .select("id, full_name, title, track, warmth, last_contact_on, next_follow_up_on, firm:firms(id, name)");
  if (error) return dbError(error);

  const today = todayLA();
  const groups = { overdue: [], week: [], later: [], none: [] };
  for (const c of data.sort(compareByFollowUp)) groups[followUpBucket(c.next_follow_up_on, today)].push(c);
  return ok(range ? groups[range] : { today, ...groups });
}
