import { BATCH_69_FINAL_EXAM_PERIOD } from './exam-routine.ts'

/**
 * The shared Fall 2026 routine is valid through the last final exam.
 * Nothing repeats after this date until a new routine is published.
 */
export const ROUTINE_END_DATE = BATCH_69_FINAL_EXAM_PERIOD.end

export const ROUTINE_END_LABEL = 'December 23, 2026'

/** True while the given calendar date still belongs to the published routine. */
export function isRoutineActiveOn(dateKey: string | null | undefined): boolean {
  return !!dateKey && dateKey <= ROUTINE_END_DATE
}

/** True once today is past the final exam, so the semester routine is finished. */
export function hasRoutineEnded(todayKey: string | null | undefined): boolean {
  return !!todayKey && todayKey > ROUTINE_END_DATE
}
