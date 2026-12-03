// Pure follow-up rules. Every write path goes through computeContactDates
// (via recomputeContactDates on the server), so the dates are always derived
// from the interaction history. Snooze is the one exception: it only moves
// next_follow_up_on, and the next logged interaction replaces it.

import { addDays, daysBetween, endOfWeek } from "./dates.js";

export const SNOOZE_OPTIONS = [3, 7, 14];
export const DEFAULT_CADENCE = 14;

export function effectiveCadence(contactCadence, profileCadence) {
  return contactCadence ?? profileCadence ?? DEFAULT_CADENCE;
}

// interactions: [{ occurred_on: "YYYY-MM-DD" }, ...]
export function computeContactDates(interactions, contactCadence, profileCadence) {
  let last = null;
  for (const i of interactions) {
    if (!last || i.occurred_on > last) last = i.occurred_on;
  }
  if (!last) return { last_contact_on: null, next_follow_up_on: null };
  return {
    last_contact_on: last,
    next_follow_up_on: addDays(last, effectiveCadence(contactCadence, profileCadence)),
  };
}

export function snoozeDate(nextFollowUp, days, today) {
  if (!SNOOZE_OPTIONS.includes(days)) throw new Error("Snooze must be 3, 7 or 14 days");
  // Snoozing an overdue follow-up counts from today, not from the missed date.
  const base = nextFollowUp && nextFollowUp > today ? nextFollowUp : today;
  return addDays(base, days);
}

// "none" | "overdue" | "week" | "later"
export function followUpBucket(nextFollowUp, today) {
  if (!nextFollowUp) return "none";
  if (nextFollowUp < today) return "overdue";
  if (nextFollowUp <= endOfWeek(today)) return "week";
  return "later";
}

export function followUpStatus(nextFollowUp, today) {
  const bucket = followUpBucket(nextFollowUp, today);
  if (bucket === "none") return { bucket, label: "No chats yet" };
  const n = daysBetween(today, nextFollowUp);
  if (bucket === "overdue") return { bucket, label: `Overdue ${-n}d` };
  if (n === 0) return { bucket, label: "Due today" };
  if (bucket === "week") return { bucket, label: `Due in ${n}d` };
  return { bucket, label: `In ${n}d` };
}

// Sort: overdue first (earliest date first), then upcoming, nulls last, name tiebreaker.
export function compareByFollowUp(a, b) {
  const an = a.next_follow_up_on;
  const bn = b.next_follow_up_on;
  if (an && bn && an !== bn) return an < bn ? -1 : 1;
  if (an && !bn) return -1;
  if (!an && bn) return 1;
  return (a.full_name || "").localeCompare(b.full_name || "");
}
