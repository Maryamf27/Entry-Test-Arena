import { requireUser } from "@/lib/auth/user";
import { errorResponse, ok } from "@/lib/practice/http";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const user = await requireUser();
    const { data, error } = await createAdminClient()
      .from("profiles").select("role").eq("user_id", user.id).maybeSingle();
    if (error) return ok({ isAdmin: false });
    return ok({ isAdmin: data?.role === "admin" });
  } catch (error) {
    return errorResponse(error);
  }
}
