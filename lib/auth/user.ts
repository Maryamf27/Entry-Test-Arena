import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/practice/errors";

export type AuthenticatedUser = {
  id: string;
  email: string | null;
  /** Name typed at sign-up (auth user metadata). User-editable: validate before storing. */
  displayName: string | null;
};

/**
 * Resolves the signed-in student from the Supabase session cookie using the
 * existing server client. getUser() validates the token with Supabase Auth
 * (unlike getSession(), it cannot be satisfied by a forged cookie).
 * The id returned here is the ONLY source of identity for saved attempts;
 * request bodies are never trusted for it.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const metaName = data.user.user_metadata?.display_name;
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    displayName: typeof metaName === "string" ? metaName : null,
  };
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new ApiError(401, "unauthorized", "Sign in to save your practice attempts");
  }
  return user;
}

/**
 * Like requireUser(), but rejects administrator accounts. Used by the routes that
 * take a test (start / answer / submit). Admins manage mock tests; they never
 * create attempts, so they cannot pollute student results or analytics.
 */
export async function requireStudent(): Promise<AuthenticatedUser> {
  const user = await requireUser();
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { data, error } = await createAdminClient()
    .from("profiles").select("role").eq("user_id", user.id).maybeSingle();
  if (error) throw new ApiError(502, "database_error", "Account type could not be checked");
  if (data?.role === "admin") {
    throw new ApiError(403, "admin_cannot_take_tests", "Administrator accounts cannot take tests. Use a student account.");
  }
  return user;
}
