import { test } from "node:test";
import assert from "node:assert/strict";
import { todayLA, addDays, daysToSunday, endOfWeek, previousMonthKey } from "../lib/dates.js";
import { computeContactDates, snoozeDate, followUpBucket, compareByFollowUp, effectiveCadence } from "../lib/followups.js";
import { computeStats } from "../lib/stats.js";

test("todayLA uses Pacific time, not UTC (11 PM Pacific is already tomorrow in UTC)", () => {
  // Wed Dec 2, 2026 23:30 PST == Thu Dec 3, 07:30 UTC
  const lateNight = new Date("2026-12-03T07:30:00Z");
  assert.equal(lateNight.toISOString().slice(0, 10), "2026-12-03");
  assert.equal(todayLA(lateNight), "2026-12-02");
  // Summer (PDT, UTC-7)
  assert.equal(todayLA(new Date("2026-07-01T06:59:00Z")), "2026-06-30");
  assert.equal(todayLA(new Date("2026-07-01T07:00:00Z")), "2026-07-01");
});

test("addDays crosses months, years and DST without drifting", () => {
  assert.equal(addDays("2026-11-30", 1), "2026-12-01");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-07", 2), "2026-03-09"); // spring-forward weekend
  assert.equal(addDays("2026-11-01", -1), "2026-10-31"); // fall-back day
  assert.equal(previousMonthKey("2026-01-15"), "2025-12");
});

test("cadence: contact cadence wins, then profile default, then 14", () => {
  assert.equal(effectiveCadence(7, 21), 7);
  assert.equal(effectiveCadence(null, 21), 21);
  assert.equal(effectiveCadence(null, undefined), 14);
  const d = computeContactDates([{ occurred_on: "2026-11-01" }, { occurred_on: "2026-11-20" }], null, 10);
  assert.deepEqual(d, { last_contact_on: "2026-11-20", next_follow_up_on: "2026-11-30" });
});

test("recompute after editing or deleting the latest interaction rolls dates back", () => {
  const history = [{ occurred_on: "2026-10-01" }, { occurred_on: "2026-11-15" }];
  assert.equal(computeContactDates(history, 14, 14).next_follow_up_on, "2026-11-29");
  // delete the latest
  assert.deepEqual(computeContactDates(history.slice(0, 1), 14, 14), { last_contact_on: "2026-10-01", next_follow_up_on: "2026-10-15" });
  // edit the latest to an earlier date than the other one
  assert.equal(computeContactDates([{ occurred_on: "2026-10-01" }, { occurred_on: "2026-09-01" }], 14, 14).last_contact_on, "2026-10-01");
  // delete the only one
  assert.deepEqual(computeContactDates([], 14, 14), { last_contact_on: null, next_follow_up_on: null });
});

test("snooze moves only the follow-up date, from today when overdue", () => {
  assert.equal(snoozeDate("2026-12-05", 3, "2026-12-02"), "2026-12-08");
  assert.equal(snoozeDate("2026-11-20", 7, "2026-12-02"), "2026-12-09"); // overdue: from today
  assert.throws(() => snoozeDate("2026-12-05", 5, "2026-12-02"));
});

test("buckets: overdue, this week through Sunday inclusive, later", () => {
  // Thursday Dec 3, 2026 -> Sunday Dec 6
  const thu = "2026-12-03";
  assert.equal(daysToSunday(thu), 3);
  assert.equal(endOfWeek(thu), "2026-12-06");
  assert.equal(followUpBucket("2026-12-02", thu), "overdue");
  assert.equal(followUpBucket("2026-12-03", thu), "week");
  assert.equal(followUpBucket("2026-12-06", thu), "week");
  assert.equal(followUpBucket("2026-12-07", thu), "later");
  assert.equal(followUpBucket(null, thu), "none");

  // On a Sunday, "this week" is only today
  const sun = "2026-12-06";
  assert.equal(daysToSunday(sun), 0);
  assert.equal(followUpBucket("2026-12-06", sun), "week");
  assert.equal(followUpBucket("2026-12-07", sun), "later");

  // On a Monday, the week runs to the next Sunday
  const mon = "2026-12-07";
  assert.equal(endOfWeek(mon), "2026-12-13");
  assert.equal(followUpBucket("2026-12-13", mon), "week");
  assert.equal(followUpBucket("2026-12-06", mon), "overdue");
});

test("follow-up sort: earliest first, nulls last, name tiebreak", () => {
  const rows = [
    { full_name: "Zed", next_follow_up_on: null },
    { full_name: "Bea", next_follow_up_on: "2026-12-04" },
    { full_name: "Al", next_follow_up_on: "2026-12-04" },
    { full_name: "Cy", next_follow_up_on: "2026-11-30" },
    { full_name: "Ann", next_follow_up_on: null },
  ];
  assert.deepEqual(rows.sort(compareByFollowUp).map((r) => r.full_name), ["Cy", "Al", "Bea", "Ann", "Zed"]);
});

test("stats: coffee chats only, outreach-to-chat ratio, pipeline", () => {
  const today = "2026-12-03";
  const s = computeStats({
    today,
    contacts: [
      { id: "a", next_follow_up_on: "2026-11-20" },
      { id: "b", next_follow_up_on: "2026-12-05" },
      { id: "c", next_follow_up_on: null },
    ],
    interactions: [
      { contact_id: "a", type: "coffee_chat", occurred_on: "2026-12-01" },
      { contact_id: "a", type: "email", occurred_on: "2026-11-01" },
      { contact_id: "b", type: "linkedin", occurred_on: "2026-11-10" },
      { contact_id: "b", type: "call", occurred_on: "2026-12-02" }, // calls don't count as chats
      { contact_id: "c", type: "coffee_chat", occurred_on: "2026-11-05" },
    ],
    applications: [
      { id: 1, season: "Summer 2028", stage: "applied", deadline: "2026-12-10" },
      { id: 2, season: "Summer 2028", stage: "interview", deadline: null },
      { id: 3, season: "Summer 2027", stage: "applied", deadline: null },
    ],
  });
  assert.equal(s.overdue, 1);
  assert.equal(s.dueThisWeek, 1);
  assert.equal(s.chatsThisMonth, 1);
  assert.equal(s.chatsLastMonth, 1);
  assert.equal(s.outreachToChat, 0.5); // a and b reached out, only a chatted
  assert.equal(s.activeApplications, 2);
  assert.equal(s.interviewing, 1);
  assert.deepEqual(s.pipeline, { wishlist: 0, applied: 1, interview: 1, offer: 0, rejected: 0 });
  assert.equal(s.upcomingDeadlines.length, 1);
});
