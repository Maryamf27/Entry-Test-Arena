/**
 * Last-viewed question position for an in-progress mock attempt.
 *
 * Answers, review flags and the deadline are persisted by the backend attempt
 * lifecycle. The current question index is purely a UI position, so it is kept
 * client-side, keyed by attempt ID (no schema change, no duplicate of any
 * server-side state). Every function is safe when storage is unavailable
 * (private mode, blocked cookies, SSR) and never throws.
 */
export const POSITION_KEY_PREFIX = "mock-attempt-position:";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function positionKey(attemptId: string): string {
  return `${POSITION_KEY_PREFIX}${attemptId}`;
}

/**
 * Parse a stored value into a valid 0-based index for `questionCount` questions.
 * Returns null for anything missing, malformed, negative, fractional or out of range.
 */
export function parsePosition(raw: string | null | undefined, questionCount: number): number | null {
  if (typeof raw !== "string" || !/^\d{1,6}$/.test(raw)) return null;
  const index = Number(raw);
  return Number.isSafeInteger(index) && index >= 0 && index < questionCount ? index : null;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Saved index if it is valid for this attempt, otherwise 0 (question 1). */
export function readPosition(attemptId: string, questionCount: number, storage: StorageLike | null = defaultStorage()): number {
  if (!storage) return 0;
  try {
    return parsePosition(storage.getItem(positionKey(attemptId)), questionCount) ?? 0;
  } catch {
    return 0;
  }
}

export function writePosition(attemptId: string, index: number, storage: StorageLike | null = defaultStorage()): void {
  if (!storage || !Number.isSafeInteger(index) || index < 0) return;
  try {
    storage.setItem(positionKey(attemptId), String(index));
  } catch {
    /* storage full or blocked: position simply will not persist */
  }
}

export function clearPosition(attemptId: string, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(positionKey(attemptId));
  } catch {
    /* ignore */
  }
}
