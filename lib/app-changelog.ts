/**
 * Update the id and entries for each user-facing web release. The id is stored
 * per device so the notice appears once for each changelog revision.
 */
export const APP_CHANGELOG = {
  id: 'web-2026-12-13-draggable-day-bar',
  date: 'December 13, 2026',
  items: [
    'The day selector at the bottom is now draggable — pull the highlight across the week and it glides to the nearest day.',
    'The highlight follows your finger, previews each day as it passes, and springs into place on release.',
    'Regular taps still work exactly as before, and the bar keeps vertical scrolling intact.',
  ],
} as const

export const APP_CHANGELOG_STORAGE_KEY = 'routine-app-changelog-seen'

export function shouldShowAppChangelog(lastSeenId: string | null, currentId = APP_CHANGELOG.id): boolean {
  return lastSeenId !== currentId
}
