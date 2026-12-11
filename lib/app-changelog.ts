/**
 * Update the id and entries for each user-facing web release. The id is stored
 * per device so the notice appears once for each changelog revision.
 */
export const APP_CHANGELOG = {
  id: 'web-2026-12-12-final-exam-routine',
  date: 'December 12, 2026',
  items: [
    'The Fall 2026 final exam routine is now live for Batch 69: CSE221 on Dec 19, CSE215 on Dec 21, and AOL101 on Dec 23, all at 11:45 AM–1:45 PM (Slot B).',
    'A new final exam card appears above your schedule with the countdown, dates, and times for every exam.',
    'Regular and retake classes are paused on Dec 19, 21, and 23. Classes continue as usual between exam days.',
  ],
} as const

export const APP_CHANGELOG_STORAGE_KEY = 'routine-app-changelog-seen'

export function shouldShowAppChangelog(lastSeenId: string | null, currentId = APP_CHANGELOG.id): boolean {
  return lastSeenId !== currentId
}
