import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAuthenticatedUser } from "@/lib/auth/user";
import { createAdminClient } from "@/lib/supabase/admin";

/** Server-side guard: only admins may open anything under /admin. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  const { data } = await createAdminClient()
    .from("profiles").select("role").eq("user_id", user.id).maybeSingle();
  if (data?.role !== "admin") redirect("/");
  return <>{children}</>;
}
