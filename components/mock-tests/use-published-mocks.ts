"use client";

import { useCallback, useEffect, useState } from "react";
import type { MockTestSummary } from "@/lib/mock-tests/types";

type State = { tests: MockTestSummary[]; loading: boolean; error: string };

/** Loads published mocks from the existing GET /api/mock-tests endpoint. */
export function usePublishedMocks() {
  const [state, setState] = useState<State>({ tests: [], loading: true, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/mock-tests", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error?.message ?? "Examinations could not be loaded");
        if (active) setState({ tests: body.data.tests as MockTestSummary[], loading: false, error: "" });
      })
      .catch((e: unknown) => {
        if (active) setState({ tests: [], loading: false, error: e instanceof Error ? e.message : "Examinations could not be loaded" });
      });
    return () => { active = false; };
  }, [attempt]);

  const retry = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}
