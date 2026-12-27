/**
 * Update the id and entries for each user-facing web release. The id is stored
 * per device so the notice appears once for each changelog revision.
 */
export const APP_CHANGELOG = {
  id: 'web-2026-12-28-winter-snowfall',
  date: 'December 28, 2026',
  items: [
    'A gentle snowfall now decorates the app through February 28, 2027. It is non-interactive and automatically stops afterward.',
    'Regular classes and personal retakes stay cleared from Dec 19 through Dec 23 for the final exams — including the off days in between — and remain hidden after the last final until the next semester routine is published.',
    'Once Fall 2026 is complete, the routine screen includes Break-time ping pong: drag the court (or use ← →) to rally against the AI. First to 5 wins.',
  ],
} as const

export const APP_CHANGELOG_STORAGE_KEY = 'routine-app-changelog-seen'

export function shouldShowAppChangelog(lastSeenId: string | null, currentId = APP_CHANGELOG.id): boolean {
  return lastSeenId !== currentId
}
