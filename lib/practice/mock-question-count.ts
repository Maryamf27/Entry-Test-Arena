import type { SupabaseClient } from "@supabase/supabase-js";

/** Counts exactly the rows accepted by start_mock_attempt for one subject. */
export async function countMockEligibleQuestions(
  db: SupabaseClient,
  subjectId: string,
  examKey: string
) {
  if (examKey === "mdcat") {
    return db.from("questions")
      .select("id", { count: "exact", head: true })
      .eq("subject_id", subjectId)
      .eq("is_active", true);
  }

  const { data, error } = await db.rpc("count_mock_questions_for_subject", {
    p_subject_id: subjectId,
  });
  return { count: typeof data === "number" ? data : null, error };
}
