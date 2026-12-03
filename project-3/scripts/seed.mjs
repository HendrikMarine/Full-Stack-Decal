// Seed demo data for one account:   npm run seed -- you@berkeley.edu
// (or: node --env-file=.env.local scripts/seed.mjs you@berkeley.edu)
//
// Re-runnable: it first deletes that user's contacts, interactions, applications and firms.
// Dates are relative to today in America/Los_Angeles, so the dashboard reads the same on
// any presentation day. Contact dates are never written directly: the script inserts
// interactions and a per-contact cadence, then runs the app's own recomputeContactDates.
// It then runs the same stats code as /api/stats and fails unless overdue = 2 and
// due this week = 4.

import { createClient } from "@supabase/supabase-js";
import { todayLA, endOfWeek } from "../lib/dates.js";
import { buildSeedPlan } from "./seed-plan.mjs";
import { recomputeContactDates } from "../lib/server/data.js";
import { loadStatsRows } from "../lib/server/stats-rows.js";
import { computeStats } from "../lib/stats.js";

const email = process.argv[2];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!email) {
  console.error("Usage: npm run seed -- <account-email>");
  process.exit(1);
}
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function must(promise, what) {
  const { data, error } = await promise;
  if (error) {
    console.error(`Failed to ${what}:`, error.message);
    process.exit(1);
  }
  return data;
}

async function findUser(target) {
  for (let page = 1; page < 50; page++) {
    const data = await must(db.auth.admin.listUsers({ page, perPage: 200 }), "list users");
    const hit = data.users.find((u) => u.email?.toLowerCase() === target.toLowerCase());
    if (hit) return hit;
    if (data.users.length < 200) break;
  }
  return null;
}

const user = await findUser(email);
if (!user) {
  console.error(`No account for ${email}. Sign up in the app first, then run the seed.`);
  process.exit(1);
}
const uid = user.id;
const today = todayLA();
const sunday = endOfWeek(today);
console.log(`Seeding ${email} for ${today} (week ends ${sunday})`);

// Clean slate (interactions cascade with contacts)
await must(db.from("applications").delete().eq("user_id", uid), "clear applications");
await must(db.from("contacts").delete().eq("user_id", uid), "clear contacts");
await must(db.from("firms").delete().eq("user_id", uid), "clear firms");
await must(
  db.from("profiles").upsert({ id: uid, full_name: user.user_metadata?.full_name || "Hendrik Ortega", tracks: ["pe", "consulting", "ib", "data_science"], default_cadence_days: 14 }),
  "set profile"
);

// Firms
const FIRMS = [
  ["KKR", "Private equity", "https://www.kkr.com"],
  ["Evercore", "Investment banking", "https://www.evercore.com"],
  ["Bain & Company", "Consulting", "https://www.bain.com"],
  ["Blackstone", "Private equity", "https://www.blackstone.com"],
  ["McKinsey", "Consulting", "https://www.mckinsey.com"],
  ["Vista Equity Partners", "Private equity", "https://www.vistaequitypartners.com"],
  ["Goldman Sachs", "Investment banking", "https://www.goldmansachs.com"],
  ["Stripe", "Technology", "https://stripe.com"],
  ["Lazard", "Investment banking", "https://www.lazard.com"],
  ["BCG", "Consulting", "https://www.bcg.com"],
  ["Bain Capital", "Private equity", "https://www.baincapital.com"],
  ["Deloitte", "Consulting", "https://www.deloitte.com"],
];
const firmRows = await must(
  db.from("firms").insert(FIRMS.map(([name, industry, website]) => ({ user_id: uid, name, industry, website }))).select("id, name"),
  "insert firms"
);
const firm = Object.fromEntries(firmRows.map((f) => [f.name, f.id]));
await must(
  db.from("firms").update({ notes: "Mid-market and large-cap teams both recruit from Berkeley. On-cycle PE timeline usually starts right after the junior-year IB summer." }).eq("id", firm.Blackstone),
  "firm notes"
);

const plan = buildSeedPlan(today);
const contactIds = {};
for (const c of plan.contacts) {
  const { firm: firmName, interactions, ...fields } = c;
  const row = await must(
    db
      .from("contacts")
      .insert({ user_id: uid, ...fields, firm_id: firm[firmName], email: `${c.full_name.split(" ")[0].toLowerCase()}@example.com` })
      .select("id")
      .single(),
    `insert ${c.full_name}`
  );
  contactIds[c.full_name] = row.id;
  if (interactions.length) {
    await must(
      db.from("interactions").insert(interactions.map((i) => ({ user_id: uid, contact_id: row.id, ...i }))),
      `insert interactions for ${c.full_name}`
    );
  }
  await recomputeContactDates(db, uid, row.id);
}

await must(
  db.from("applications").insert(
    plan.applications.map(({ firm: firmName, referral, ...a }) => ({
      user_id: uid,
      ...a,
      firm_id: firm[firmName],
      referral_contact_id: referral ? contactIds[referral] : null,
    }))
  ),
  "insert applications"
);
// Assert the demo claims with the same code the dashboard uses.
const stats = computeStats({ ...(await loadStatsRows(db, uid)), today });
console.log(
  `Dashboard: ${stats.overdue} overdue, ${stats.dueThisWeek} due this week, ${stats.chatsThisMonth} coffee chats this month, ` +
    `${stats.activeApplications} active applications, pipeline ${JSON.stringify(stats.pipeline)}`
);
if (stats.overdue !== 2 || stats.dueThisWeek !== 4) {
  console.error("Seed assertion failed: expected 2 overdue and 4 due this week.");
  process.exit(1);
}
console.log("Seed OK. Demo line: \"Two people are overdue and four are due this week.\"");
