import { fail, ok, requireUser } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";

export async function DELETE(request) {
  const { user, response } = await requireUser();
  if (response) return response;
  let body;
  try { body = await request.json(); } catch { return fail("Confirmation is required", 400); }
  if (body.confirm !== "DELETE") return fail('Type DELETE to confirm account removal', 400);
  try {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return ok({ deleted: true });
  } catch (error) {
    console.error("Account deletion failed", error);
    return fail("Could not delete account. Please try again.", 500);
  }
}
