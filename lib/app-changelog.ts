/**
 * Update the id and entries for each user-facing web release. The id is stored
 * per device so the notice appears once for each changelog revision.
 */
export const APP_CHANGELOG = {
  id: 'web-2026-12-18-exam-break-pong',
  date: 'December 18, 2026',
  items: [
    'Regular classes and personal retakes stay cleared from Dec 19 through Dec 23 for the final exams — including the off days in between — and remain hidden after the last final until the next semester routine is published.',
    'Once Fall 2026 is complete, the routine screen now includes Break-time ping pong: drag the court (or use ← →) to rally against the AI. First to 5 wins.',
  ],
} as const

export const APP_CHANGELOG_STORAGE_KEY = 'routine-app-changelog-seen'

export function shouldShowAppChangelog(lastSeenId: string | null, currentId = APP_CHANGELOG.id): boolean {
  return lastSeenId !== currentId
}
