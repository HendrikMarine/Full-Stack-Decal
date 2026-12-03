import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, todayLA } from "../lib/dates.js";
import { computeContactDates, followUpBucket } from "../lib/followups.js";
import { computeStats } from "../lib/stats.js";
import { buildSeedPlan } from "../scripts/seed-plan.mjs";

// Run the seed plan through the app's own date and stats logic, exactly as seed.mjs does.
function simulate(today) {
  const plan = buildSeedPlan(today);
  const contacts = plan.contacts.map((c, i) => ({ id: String(i), ...c, ...computeContactDates(c.interactions, c.cadence_days, 14) }));
  const interactions = contacts.flatMap((c) => c.interactions.map((x) => ({ ...x, contact_id: c.id })));
  return { plan, contacts, interactions, stats: computeStats({ contacts, interactions, applications: plan.applications, today }) };
}

const start = todayLA();
for (let k = 0; k < 7; k++) {
  const day = addDays(start, k);
  test(`seed on ${day}: 2 overdue, 4 due this week, demo flow holds`, () => {
    const { contacts, interactions, stats, plan } = simulate(day);
    assert.equal(stats.overdue, 2);
    assert.equal(stats.dueThisWeek, 4);
    assert.equal(plan.applications.length, 17);
    assert.deepEqual(stats.pipeline, { wishlist: 5, applied: 4, interview: 4, offer: 1, rejected: 3 });
    const byName = Object.fromEntries(contacts.map((c) => [c.full_name, c]));
    assert.equal(followUpBucket(byName["Marcus Lee"].next_follow_up_on, day), "overdue");
    assert.equal(followUpBucket(byName["Aisha Patel"].next_follow_up_on, day), "later");
    assert.equal(byName["Maya Thompson"].next_follow_up_on, null);

    // Demo step 4: log a coffee chat with Marcus today -> he leaves Overdue for Later, overdue drops to 1
    const marcus = byName["Marcus Lee"];
    const after = computeContactDates([...marcus.interactions, { occurred_on: day }], marcus.cadence_days, 14);
    assert.equal(followUpBucket(after.next_follow_up_on, day), "later");
    const contacts2 = contacts.map((c) => (c === marcus ? { ...c, ...after } : c));
    const s2 = computeStats({ contacts: contacts2, interactions: [...interactions, { contact_id: marcus.id, type: "coffee_chat", occurred_on: day }], applications: plan.applications, today: day });
    assert.equal(s2.overdue, 1);
    assert.equal(s2.chatsThisMonth, stats.chatsThisMonth + 1);

    // Demo step 7: Bain Capital starts in Applied
    assert.equal(plan.applications.find((a) => a.firm === "Bain Capital").stage, "applied");
  });
}
