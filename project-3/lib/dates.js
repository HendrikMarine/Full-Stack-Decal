// All calendar logic lives here. Dates are plain "YYYY-MM-DD" strings, and
// "today" is always the date in America/Los_Angeles, never the server's clock
// date (Vercel runs in UTC, which would roll over at 4 PM Pacific).

export const TIME_ZONE = "America/Los_Angeles";

const DAY_MS = 24 * 60 * 60 * 1000;

export function todayLA(now = new Date()) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function toUTC(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(dateStr, days) {
  return fromUTC(toUTC(dateStr) + days * DAY_MS);
}

export function daysBetween(fromStr, toStr) {
  return Math.round((toUTC(toStr) - toUTC(fromStr)) / DAY_MS);
}

// 0 = Sunday ... 6 = Saturday
export function weekday(dateStr) {
  return new Date(toUTC(dateStr)).getUTCDay();
}

// Days from today to the coming Sunday (0 when today is Sunday).
export function daysToSunday(today) {
  return (7 - weekday(today)) % 7;
}

export function endOfWeek(today) {
  return addDays(today, daysToSunday(today));
}

export function maxDate(a, b) {
  if (!a) return b ?? null;
  if (!b) return a;
  return a > b ? a : b;
}

export function monthKey(dateStr) {
  return dateStr.slice(0, 7);
}

export function previousMonthKey(today) {
  const [y, m] = today.split("-").map(Number);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return `${py}-${String(pm).padStart(2, "0")}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// "Nov 23"
export function formatShort(dateStr) {
  if (!dateStr) return "";
  const [, m, d] = dateStr.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

// "Mon, Nov 23"
export function formatWithDay(dateStr) {
  if (!dateStr) return "";
  return `${DAYS[weekday(dateStr)]}, ${formatShort(dateStr)}`;
}

// "Today", "Tomorrow", "In 3 days", "2 days ago"
export function formatRelative(dateStr, today) {
  if (!dateStr) return "";
  const n = daysBetween(today, dateStr);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  if (n > 1) return `In ${n} days`;
  return `${-n} days ago`;
}
