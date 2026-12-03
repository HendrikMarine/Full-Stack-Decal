import { ok, requireUser, dbError } from "@/lib/api";
import { todayLA } from "@/lib/dates";
import { computeStats, DEFAULT_SEASON } from "@/lib/stats";
import { loadStatsRows } from "@/lib/server/stats-rows";

export async function GET(request) {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const season = new URL(request.url).searchParams.get("season") || DEFAULT_SEASON;
  try {
    const rows = await loadStatsRows(supabase);
    return ok({ today: todayLA(), ...computeStats({ ...rows, today: todayLA(), season }) });
  } catch (e) {
    return dbError(e);
  }
}
