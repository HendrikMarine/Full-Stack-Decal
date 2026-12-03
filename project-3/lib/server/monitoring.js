// Minimal Sentry envelope client so error reporting does not require the SDK
// to run locally. Set SENTRY_DSN in deployment to enable it.
export async function reportError(error, context = {}) {
  console.error(error);
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  try {
    const url = new URL(dsn);
    const project = url.pathname.replace(/^\//, "");
    const key = url.username;
    const eventId = crypto.randomUUID().replaceAll("-", "");
    const endpoint = `${url.protocol}//${url.host}/api/${project}/envelope/?sentry_key=${encodeURIComponent(key)}&sentry_version=7`;
    const event = { event_id: eventId, timestamp: new Date().toISOString(), platform: "node", level: "error", environment: process.env.VERCEL_ENV || process.env.NODE_ENV, message: error?.message || String(error), exception: { values: [{ type: error?.name || "Error", value: error?.stack || String(error) }] }, extra: context };
    await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/x-sentry-envelope" }, body: `${JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString(), sdk: { name: "coffee-chat-crm", version: "1.0" } })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}` });
  } catch (reportingError) {
    console.error("Sentry reporting failed", reportingError);
  }
}
