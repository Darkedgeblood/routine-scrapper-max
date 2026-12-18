/**
 * Update the id and entries for each user-facing web release. The id is stored
 * per device so the notice appears once for each changelog revision.
 */
export const APP_CHANGELOG = {
  id: 'web-2026-12-17-android-alert-fixes',
  date: 'December 17, 2026',
  items: [
    'Class and due-date reminders now pop up as high-priority alerts with sound and vibration, even over other apps.',
    'On Android, choose your reminder tune from your phone’s notification, alarm, or ringtone sounds and preview it before saving.',
    '“Send test alert” now fires right away with your chosen tune, even when Android’s “Alarms & reminders” access is off.',
    'The Android bottom navigation strip now matches the app background in dark and light themes, while the status strip keeps its system color.',
    'App update reminders no longer open Android’s alarm settings unexpectedly.',
    'The Fall 2026 timetable now ends after the December 23 final exam. Dates and classes clear themselves until the next routine is published.',
    'Add your own retake class — code, title, day, time, teacher and room — from Settings or by tapping any class.',
    'Retakes show the amber Retake badge alongside your regular routine, even while browsing another section.',
    'Tap a class to move it to another day or time for one date only; the card shows a “Moved from” badge and your weekly routine stays as it was.',
    'Mark a regular section class as “Not attending” to dim it when you sit a retake instead — or undo it any time.',
    'Retakes are included in the day tabs, next-class details, notifications and the .ics export.',
    'Retakes and one-date moves are saved to your signed-in account and stay private to you.',
    'Pick your lab group from Your profile → Section, right beside your section options.',
  ],
} as const

export const APP_CHANGELOG_STORAGE_KEY = 'routine-app-changelog-seen'

export function shouldShowAppChangelog(lastSeenId: string | null, currentId = APP_CHANGELOG.id): boolean {
  return lastSeenId !== currentId
}
