/**
 * Update the id and entries for each user-facing web release. The id is stored
 * per device so the notice appears once for each changelog revision.
 */
export const APP_CHANGELOG = {
  id: 'web-2026-12-13-glass-rim-edges',
  date: 'December 13, 2026',
  items: [
    'The day highlight is back in its full-slot form, now with a jelly wobble when it moves.',
    'Its leading edge snaps while the trailing edge stretches behind and gently settles, so the highlight squashes as it travels.',
    'Dragging across the week still follows your finger, and taps still work without a rigid ripple.',
    'Panels now use tapered glass rims instead of flat hairline borders, so their edges stay smooth on high-density screens.',
    'The bar uses a translucent tint instead of a system blur, so it stays smooth on Android 11 and older WebViews.',
  ],
} as const

export const APP_CHANGELOG_STORAGE_KEY = 'routine-app-changelog-seen'

export function shouldShowAppChangelog(lastSeenId: string | null, currentId = APP_CHANGELOG.id): boolean {
  return lastSeenId !== currentId
}
