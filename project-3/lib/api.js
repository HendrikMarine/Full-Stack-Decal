import { NextResponse } from "next/server";
import { createClient } from "./supabase/server.js";
import { reportError } from "./server/monitoring.js";

export function ok(data, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function fail(error, status = 400, details) {
  return NextResponse.json({ error, ...(details ? { details } : {}) }, { status });
}

export const notFound = (what = "Not found") => fail(what, 404);

// Every handler starts here. Returns { supabase, user } or { response } (a 401).
export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { response: fail("Not signed in", 401) };
  const { data: allowed, error: limitError } = await supabase.rpc("consume_api_rate_limit", { p_user_id: user.id });
  if (limitError) return { response: fail("Rate limiting is not configured. Apply the current database schema.", 503) };
  if (!allowed) return { response: fail("Too many requests. Please wait a minute and try again.", 429) };
  return { supabase, user };
}

// Parse and validate a JSON body with a zod schema.
// Returns { data } or { response } (a 400 with field messages).
export async function parseBody(request, schema) {
  let body;
  try {
    body = await request.json();
  } catch {
    return { response: fail("Request body must be JSON", 400) };
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join(".") || "_";
      if (!fields[key]) fields[key] = issue.message;
    }
    return { response: fail("Please fix the highlighted fields", 400, { fields }) };
  }
  return { data: result.data };
}

// Turn a Supabase/Postgres error into a safe response.
export function dbError(error) {
  void reportError(error, { source: "api" });
  if (error?.code === "23505") return fail("That already exists", 409);
  if (error?.code === "23503") return notFound("A linked record was not found");
  return fail("Something went wrong saving that. Please try again.", 500);
}

// Ownership check for referenced ids. RLS hides other users' rows, so a row
// that isn't found here either doesn't exist or isn't ours: both are a 404.
export async function owns(supabase, table, id) {
  if (!id) return true;
  const { data, error } = await supabase.from(table).select("id").eq("id", id).maybeSingle();
  return !error && !!data;
}
