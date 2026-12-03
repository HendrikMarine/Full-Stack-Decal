// Dashboard numbers, computed from plain rows. /api/stats and the seed
// script's assertion both call this, so the demo claims and the app agree.

import { addDays, monthKey, previousMonthKey } from "./dates.js";
import { followUpBucket } from "./followups.js";

export const STAGES = ["wishlist", "applied", "interview", "offer", "rejected"];
export const DEFAULT_SEASON = "Summer 2028";

export function computeStats({ contacts, interactions, applications, today, season = DEFAULT_SEASON }) {
  let overdue = 0;
  let dueThisWeek = 0;
  for (const c of contacts) {
    const b = followUpBucket(c.next_follow_up_on, today);
    if (b === "overdue") overdue++;
    else if (b === "week") dueThisWeek++;
  }

  const thisMonth = monthKey(today);
  const lastMonth = previousMonthKey(today);
  let chatsThisMonth = 0;
  let chatsLastMonth = 0;
  const chatted = new Set();
  const reachedOut = new Set();
  for (const i of interactions) {
    if (i.type === "coffee_chat") {
      chatted.add(i.contact_id);
      const m = monthKey(i.occurred_on);
      if (m === thisMonth) chatsThisMonth++;
      else if (m === lastMonth) chatsLastMonth++;
    }
    if (i.type === "email" || i.type === "linkedin") reachedOut.add(i.contact_id);
  }
  let converted = 0;
  for (const id of reachedOut) if (chatted.has(id)) converted++;
  const outreachToChat = reachedOut.size === 0 ? 0 : converted / reachedOut.size;

  const seasonApps = applications.filter((a) => !season || a.season === season);
  const pipeline = Object.fromEntries(STAGES.map((s) => [s, 0]));
  for (const a of seasonApps) pipeline[a.stage]++;

  const horizon = addDays(today, 14);
  const upcomingDeadlines = applications
    .filter((a) => a.deadline && a.deadline >= today && a.deadline <= horizon && !["offer", "rejected"].includes(a.stage))
    .sort((a, b) => (a.deadline < b.deadline ? -1 : 1))
    .map((a) => ({ id: a.id, role_title: a.role_title, firm: a.firm_name ?? null, deadline: a.deadline, stage: a.stage }));

  return {
    dueThisWeek,
    overdue,
    chatsThisMonth,
    chatsLastMonth,
    activeApplications: seasonApps.filter((a) => a.stage === "applied" || a.stage === "interview").length,
    interviewing: pipeline.interview,
    outreachToChat,
    pipeline,
    upcomingDeadlines,
    season,
  };
}
