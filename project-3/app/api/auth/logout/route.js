import { ok } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return ok({ signedOut: true });
}
