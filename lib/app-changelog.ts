/**
 * Update the id and entries for each user-facing web release. The id is stored
 * per device so the notice appears once for each changelog revision.
 */
export const APP_CHANGELOG = {
  id: 'web-2026-12-18-final-seat-plan',
  date: 'December 18, 2026',
  items: [
    'The Fall 2026 final exam seat plan is now published for every Batch 69 section, A through P.',
    'Open your section’s Final exam routine or any final exam card to see your instructor initials, rooms, and seat counts for all three exams.',
    'All three finals use Slot B, 11:45 AM – 1:45 PM: Sat Dec 19 CSE221, Mon Dec 21 CSE215, and Wed Dec 23 AOL101.',
  ],
} as const

export const APP_CHANGELOG_STORAGE_KEY = 'routine-app-changelog-seen'

export function shouldShowAppChangelog(lastSeenId: string | null, currentId = APP_CHANGELOG.id): boolean {
  return lastSeenId !== currentId
}
