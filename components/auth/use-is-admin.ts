"use client";

import { useEffect, useState } from "react";
import { useSignedIn } from "./use-signed-in";

/** True only when the signed-in user's profile role is "admin". Visibility only; the API enforces access. */
export function useIsAdmin(): boolean {
  const signedIn = useSignedIn();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    fetch("/api/me/role", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => { if (active) setIsAdmin(json?.data?.isAdmin === true); })
      .catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, [signedIn]);

  return signedIn === true && isAdmin;
}
