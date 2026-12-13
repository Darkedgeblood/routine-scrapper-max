/**
 * Update the id and entries for each user-facing web release. The id is stored
 * per device so the notice appears once for each changelog revision.
 */
export const APP_CHANGELOG = {
  id: 'web-2026-12-13-liquid-day-bar',
  date: 'December 13, 2026',
  items: [
    'The day selector wears a new liquid droplet highlight on its top edge.',
    'Its leading edge snaps while the trailing edge stretches behind, then both spring back into the selected day.',
    'The bar uses a translucent tint instead of a system blur, so it stays smooth on Android 11 and older WebViews.',
    'Dragging across the week still follows your finger, and taps still select a day without a rigid ripple.',
  ],
} as const

export const APP_CHANGELOG_STORAGE_KEY = 'routine-app-changelog-seen'

export function shouldShowAppChangelog(lastSeenId: string | null, currentId = APP_CHANGELOG.id): boolean {
  return lastSeenId !== currentId
}
