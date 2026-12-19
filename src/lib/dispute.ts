// Score disputes (Marco, 19 Dec): when the two teams' scores differ, nothing counts. Both teams see both versions
// and can agree or fix theirs. Reminders at 24 h and 48 h; after 48 h a crew admin can pick the right score.
// No default winner, and a disputed match is never dropped on its own.
const HOUR = 3600_000;
export const REMIND_AT_HOURS = [24, 48] as const;
/** Kept in step with admin_pick_score in supabase/migrations/0004_sprint1.sql. */
export const ADMIN_AFTER_HOURS = 48;

export type DisputeStage = {
  /** Reminders due so far: 0, 1 (24 h) or 2 (48 h). */
  reminders: number;
  adminCanPick: boolean;
  /** Whole hours until a crew admin can pick, 0 once they can. */
  hoursToAdmin: number;
};

export function disputeStage(disputedAt: string, now: Date): DisputeStage {
  const age = (now.getTime() - Date.parse(disputedAt)) / HOUR;
  return {
    reminders: REMIND_AT_HOURS.filter((h) => age >= h).length,
    adminCanPick: age >= ADMIN_AFTER_HOURS,
    hoursToAdmin: Math.max(0, Math.ceil(ADMIN_AFTER_HOURS - age)),
  };
}
