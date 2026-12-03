// Demo data plan, as a pure function of "today" so it can be unit tested on every weekday.
import { addDays, daysToSunday, daysBetween, endOfWeek } from "../lib/dates.js";

export function buildSeedPlan(today) {
  const d = daysToSunday(today);
  const sunday = endOfWeek(today);
  const ago = (n) => addDays(today, -n);

  // Contacts: [name, title, firm, track, warmth, how_met, interactions (latest last), target next follow-up]
  // cadence_days = days from the latest interaction to the target, so the derived date lands in the intended bucket.
  const C = [
    ["Sofia Martinez", "VP", "KKR", "pe", 1, "Cold email after the Haas PE panel", [["email", 48, "Sent a short intro and asked for 15 minutes on the infra team.", ["No reply yet; try once more with a specific question"]]], ago(20)],
    ["Marcus Lee", "Analyst", "Evercore", "ib", 2, "Berkeley alum, Investment Banking Society", [["linkedin", 34, "Connected and asked about the restructuring group.", []], ["coffee_chat", 20, "Zoom chat about RX vs M&A, analyst class size, and recruiting timeline.", ["Restructuring takes summer analysts from the general pool", "Offered to pass my resume to the staffer"]]], ago(6)],
    ["Elena Ruiz", "Consultant", "Bain & Company", "consulting", 3, "Met at the Bain coffee chat on Sproul", [["email", 30, "Thanked her for the case prep tips.", []], ["coffee_chat", 13, "Walked through a profitability case together.", ["Practice market sizing out loud", "Bain values the 'answer first' structure", "She'll refer once applications open"]]], today],
    ["Priya Shah", "Associate", "Blackstone", "pe", 2, "SCET alumni mixer", [["linkedin", 25, "Followed up after the mixer.", []], ["coffee_chat", 11, "Coffee near Embarcadero. Talked about the real estate group and modeling tests.", ["Real estate team runs a 3-hour modeling test", "Read the latest BREIT letter before next chat"]]], addDays(today, Math.min(1, d))],
    ["James Chen", "Associate", "McKinsey", "consulting", 2, "Case competition judge", [["coffee_chat", 12, "Debriefed my case competition deck.", ["Lead with the so-what on every slide", "Ask about the Bay Area office's tech practice"]]], addDays(today, Math.min(2, d))],
    ["Ryan Brooks", "Senior Associate", "Vista Equity Partners", "pe", 2, "Intro from Priya Shah", [["email", 18, "Warm intro email from Priya.", []], ["call", 10, "20-minute call about software buyouts and the Vista operating playbook.", ["Software-only focus; know ARR, NRR, rule of 40"]]], addDays(today, d)],
    ["Aisha Patel", "Analyst", "Goldman Sachs", "ib", 1, "Goldman Sachs info session", [["linkedin", 4, "Connected after the info session.", []]], addDays(sunday, 5)],
    ["Daniel Okafor", "Data Scientist", "Stripe", "data_science", 2, "Data Science Society speaker event", [["email", 16, "Asked about the risk modeling team.", []], ["coffee_chat", 1, "Coffee on campus. Talked about fraud models and experimentation.", ["Stripe DS interviews include a product case", "Send him my econometrics project"]]], addDays(sunday, 10)],
    ["Maya Thompson", "Analyst", "Blackstone", "pe", 1, "Blackstone info session", [], null],
    ["Jordan Kim", "Associate", "Blackstone", "pe", 1, "Priya mentioned him", [], null],
  ];


  const contacts = C.map(([full_name, title, firm, track, warmth, how_met, chats, target]) => {
    const latest = chats.length ? Math.min(...chats.map((c) => c[1])) : null;
    return {
      full_name,
      title,
      firm,
      track,
      warmth,
      how_met,
      cadence_days: target && latest !== null ? daysBetween(ago(latest), target) : null,
      interactions: chats.map(([type, daysAgo, notes, takeaways]) => ({ type, occurred_on: ago(daysAgo), notes, takeaways })),
    };
  });

  // Applications, Summer 2028: 5 wishlist, 4 applied, 4 interview, 1 offer, 3 rejected = 17
  const A = [
    ["KKR", "Private Equity Summer Analyst", "wishlist", 35, null],
    ["Lazard", "Financial Advisory Summer Analyst", "wishlist", 28, null],
    ["BCG", "Summer Associate", "wishlist", 21, null],
    ["Stripe", "Data Science Intern", "wishlist", 40, "Daniel Okafor"],
    ["Vista Equity Partners", "Summer Analyst", "wishlist", 42, "Ryan Brooks"],
    ["Bain Capital", "Private Equity Summer Analyst", "applied", 9, "Elena Ruiz"],
    ["Goldman Sachs", "IBD Summer Analyst", "applied", 6, null],
    ["Evercore", "Restructuring Summer Analyst", "applied", 12, "Marcus Lee"],
    ["Blackstone", "Real Estate Summer Analyst", "applied", 4, "Priya Shah"],
    ["Bain & Company", "Associate Consultant Intern", "interview", -10, "Elena Ruiz"],
    ["McKinsey", "Business Analyst Intern", "interview", -14, "James Chen"],
    ["Blackstone", "Private Equity Summer Analyst", "interview", -20, "Priya Shah"],
    ["Lazard", "M&A Summer Analyst", "interview", -18, null],
    ["Deloitte", "Strategy Summer Scholar", "offer", -30, null],
    ["Goldman Sachs", "Global Markets Summer Analyst", "rejected", -25, null],
    ["BCG", "Bridge to BCG", "rejected", -40, null],
    ["KKR", "Capital Markets Summer Analyst", "rejected", -33, null],
  ];
  const applications = A.map(([firm, role_title, stage, deadlineIn, referral]) => ({
    firm,
    role_title,
    season: "Summer 2028",
    stage,
    deadline: addDays(today, deadlineIn),
    applied_on: stage === "wishlist" ? null : addDays(today, Math.min(deadlineIn, 0) - 7),
    referral,
  }));

  return { sunday, contacts, applications };
}
