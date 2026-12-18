import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { Reminder } from '@/lib/reminders'
import { alertChannelId, isManagedAlertChannel, normalizeTuneUri, type SystemTone } from '@/lib/notification-tunes'
import { NotificationTune } from '@/lib/native-notification-tune'
import type { RoutineItem } from '@/lib/routine-data'

let browserTimers: ReturnType<typeof setTimeout>[] = []
let scheduleGeneration = 0
let nativeQueue: Promise<void> = Promise.resolve()
const CHANNEL_NAME = 'Routine reminders'

/** Serialize native notification writes so a stale resync can never win a race. */
function enqueueNative<T>(task: () => Promise<T>): Promise<T> {
  const run = nativeQueue.then(task, task)
  nativeQueue = run.then(() => undefined, () => undefined)
  return run
}
const CHANNEL_DESCRIPTION = 'Class and due-date reminders with sound and vibration'

export type OneOffClassAlert = {
  id: string
  courseCode: string
  room: string
  subSection?: string | null
  startTime: string
  startMinutes: number
  dateKey: string
}

function idFor(value: string, offset = 1) {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619)
  return offset + ((hash >>> 0) % 1_000_000)
}

function isAndroid() {
  return Capacitor.getPlatform() === 'android'
}

/** True on the Android app build that includes the native system-tone bridge. */
export function isTunePickerAvailable(): boolean {
  return isAndroid() && Capacitor.isPluginAvailable('NotificationTune')
}

/** True inside the Android/Capacitor shell (including older APK builds). */
export function isNativeNotificationDevice(): boolean {
  return Capacitor.isNativePlatform()
}

function nextClassAlarm(item: RoutineItem, leadMinutes: number, weekOffset: number, now: Date) {
  const weekday: Record<string, number> = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 }
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  let offset = ((weekday[item.day] ?? 6) - date.getDay() + 7) % 7
  const alarmMinutes = item.startMinutes - leadMinutes
  if (offset === 0 && alarmMinutes <= now.getHours() * 60 + now.getMinutes()) offset = 7
  date.setDate(date.getDate() + offset + weekOffset * 7)
  date.setMinutes(alarmMinutes)
  return date
}

function localDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function browserNotify(title: string, body: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  void navigator.serviceWorker?.getRegistration().then((registration) => {
    if (registration?.showNotification) return registration.showNotification(title, { body, icon: '/app-icon.png', badge: '/icon-192.png' })
    new Notification(title, { body, icon: '/app-icon.png' })
  }).catch(() => {
    try { new Notification(title, { body, icon: '/app-icon.png' }) } catch { /* unsupported browser */ }
  })
}

/** Load the phone's notification, alarm, and ringtone sounds for the settings picker. */
export async function loadSystemTones(): Promise<SystemTone[]> {
  if (!isTunePickerAvailable()) return []
  const result = await NotificationTune.getTones()
  return Array.isArray(result?.tones) ? result.tones : []
}

/** Play a short preview of a chosen system tone (null = system default). */
export async function previewAlertTune(tuneUri: string | null): Promise<void> {
  if (!isTunePickerAvailable()) return
  await NotificationTune.previewTone({ uri: normalizeTuneUri(tuneUri) })
}

export async function stopAlertTunePreview(): Promise<void> {
  if (!isTunePickerAvailable()) return
  try {
    await NotificationTune.stopPreview()
  } catch {
    // A preview that already finished needs no cleanup.
  }
}

/**
 * Reminder channels must be IMPORTANCE_HIGH to pop up as a heads-up banner.
 * Sound and vibration live on the channel on Android 8+, and channels are
 * immutable, so the scheduler picks a channel id derived from the chosen tune.
 */
async function ensureAlertChannel(tuneUri: string | null): Promise<string> {
  const id = alertChannelId(tuneUri)
  const normalized = normalizeTuneUri(tuneUri)
  if (isTunePickerAvailable()) {
    try {
      await NotificationTune.ensureChannel({ id, name: CHANNEL_NAME, description: CHANNEL_DESCRIPTION, uri: normalized })
      return id
    } catch {
      // Fall back to the Capacitor channel below so reminders still fire.
    }
  }
  try {
    await LocalNotifications.createChannel({
      id,
      name: CHANNEL_NAME,
      description: CHANNEL_DESCRIPTION,
      importance: 4,
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: '#0A84FF',
    })
  } catch {
    // Older Android versions and browsers do not expose channels.
  }
  return id
}

/** Remove channels for previously chosen tunes so system settings stay tidy. */
async function cleanupOldAlertChannels(activeChannelId: string) {
  if (!isAndroid()) return
  try {
    const { channels } = await LocalNotifications.listChannels()
    for (const channel of channels) {
      if (channel.id !== activeChannelId && isManagedAlertChannel(channel.id)) {
        await LocalNotifications.deleteChannel({ id: channel.id }).catch(() => {})
      }
    }
  } catch {
    // listChannels is unavailable before Android 8.
  }
}

export async function requestNotificationPermission() {
  if (Capacitor.isNativePlatform()) {
    if (!Capacitor.isPluginAvailable('LocalNotifications')) {
      throw new Error('This installed APK does not include native notification support. Install the latest APK from GitHub Releases.')
    }

    // The runtime display permission is the permission required to schedule alerts.
    // Avoid areEnabled() here: it performs an additional OS-level settings query and
    // has caused setup to fail on some Android builds even after permission is granted.
    const current = await LocalNotifications.checkPermissions()
    if (current.display === 'granted') return true
    const requested = await LocalNotifications.requestPermissions()
    return requested.display === 'granted'
  }

  if (typeof Notification === 'undefined') return false
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  return permission === 'granted'
}

/** Whether Android 12+ lets this app fire alarms at the exact scheduled minute. */
export async function checkExactAlarmAccess(): Promise<boolean> {
  if (!isAndroid() || !Capacitor.isPluginAvailable('LocalNotifications')) return true
  try {
    const status = await LocalNotifications.checkExactNotificationSetting()
    return status.exact_alarm === 'granted'
  } catch {
    return true
  }
}

/** Open the system Alarms & reminders screen and report the result when the user returns. */
export async function requestExactAlarmAccess(): Promise<boolean> {
  if (!isAndroid() || !Capacitor.isPluginAvailable('LocalNotifications')) return true
  try {
    const status = await LocalNotifications.changeExactNotificationSetting()
    return status.exact_alarm === 'granted'
  } catch {
    return checkExactAlarmAccess()
  }
}

export async function sendTestNotification({
  tuneUri = null,
  exactAlarmsAllowed = false,
}: {
  tuneUri?: string | null
  exactAlarmsAllowed?: boolean
} = {}) {
  const title = 'Routine notifications are on'
  const body = 'Your phone can now show local reminders.'
  const normalizedTune = normalizeTuneUri(tuneUri)

  if (Capacitor.isNativePlatform()) {
    return enqueueNative(async () => {
      const channelId = await ensureAlertChannel(normalizedTune)
      // Alert immediately through the chosen channel. Scheduling a 5-second alarm
      // looked dead when Android 12+ denied exact alarms (inexact alarms can wait
      // up to an hour), and an immediate post also proves the channel sound works.
      if (isTunePickerAvailable()) {
        try {
          await NotificationTune.postTestNotification({ channelId, uri: normalizedTune, title, body })
          await cleanupOldAlertChannels(channelId)
          return
        } catch (error) {
          // Older APK builds without this native method fall through to the
          // scheduled test notification below. Permission failures also fail there.
          if (!/not implemented|method not found|no method|unavailable/i.test(String(error))) throw error
        }
      }
      await LocalNotifications.schedule({
        notifications: [{
          id: 2_000_001,
          title,
          body,
          schedule: { at: new Date(Date.now() + 5_000), allowWhileIdle: true },
          foreground: true,
          isExactNotification: exactAlarmsAllowed,
          channelId,
        }],
      })
      await cleanupOldAlertChannels(channelId)
    })
  }

  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    throw new Error('Notifications are not permitted.')
  }
  browserTimers.push(setTimeout(() => browserNotify(title, body), 5_000))
}

async function clearNativeNotifications() {
  try {
    const pending = await LocalNotifications.getPending()
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map(({ id }) => ({ id })) })
  } catch {
    // A revoked OS permission should not stop the timetable from working.
  }
}

export async function clearScheduledNotifications() {
  scheduleGeneration++
  browserTimers.forEach(clearTimeout)
  browserTimers = []
  if (Capacitor.isNativePlatform()) {
    await enqueueNative(async () => { await clearNativeNotifications() })
  }
}

export async function syncScheduledNotifications({
  enabled,
  classes,
  reminders,
  leadMinutes,
  holidayDates = [],
  pausedClassDates = [],
  suppressedOccurrences = [],
  oneOffClassAlerts = [],
  endDateKey = null,
  tuneUri = null,
  exactAlarmsAllowed = false,
}: {
  enabled: boolean
  classes: RoutineItem[]
  reminders: Reminder[]
  leadMinutes: number
  holidayDates?: string[]
  pausedClassDates?: readonly string[]
  /** Weekly occurrences hidden for one date (a class moved to another day). */
  suppressedOccurrences?: readonly { classId: string; dateKey: string }[]
  /** Alerts for a class that only meets at this date and time once. */
  oneOffClassAlerts?: readonly OneOffClassAlert[]
  /** Last date the published routine is valid; nothing is scheduled after it. */
  endDateKey?: string | null
  /** Chosen system tone URI, or null for the system default notification sound. */
  tuneUri?: string | null
  /** Android 12+ exact-alarm permission; false schedules inexact without prompting. */
  exactAlarmsAllowed?: boolean
}): Promise<number> {
  const generation = ++scheduleGeneration
  browserTimers.forEach(clearTimeout)
  browserTimers = []

  const now = new Date()
  const holidayDateSet = new Set(holidayDates)
  const pausedClassDateSet = new Set(pausedClassDates)
  const suppressedSet = new Set(suppressedOccurrences.map(({ classId, dateKey }) => `${classId}|${dateKey}`))
  const scheduled: { id: number; title: string; body: string; at: Date }[] = []
  for (const item of classes) {
    for (let week = 0; week < 6; week++) {
      const at = nextClassAlarm(item, leadMinutes, week, now)
      const classDate = localDateKey(at)
      if (endDateKey && classDate > endDateKey) continue
      if (at > now && !suppressedSet.has(`${item.id}|${classDate}`) && !holidayDateSet.has(classDate) && !pausedClassDateSet.has(classDate)) scheduled.push({
        id: idFor(`class|${item.id}|${at.toISOString()}`),
        title: `Class soon · ${item.courseCode}`,
        body: `${item.startTime} · ${item.room}${item.subSection ? ` · ${item.subSection}` : ''}`,
        at,
      })
    }
  }
  for (const alert of oneOffClassAlerts) {
    if (endDateKey && alert.dateKey > endDateKey) continue
    const [year, month, day] = alert.dateKey.split('-').map(Number)
    if (!year || !month || !day) continue
    const at = new Date(year, month - 1, day)
    at.setMinutes(alert.startMinutes - leadMinutes)
    const alarmDate = localDateKey(at)
    if (at <= now || holidayDateSet.has(alarmDate) || pausedClassDateSet.has(alarmDate)) continue
    scheduled.push({
      id: idFor(`oneoff|${alert.id}|${at.toISOString()}`, 500_000),
      title: `Class soon · ${alert.courseCode}`,
      body: `${alert.startTime} · ${alert.room}${alert.subSection ? ` · ${alert.subSection}` : ''}`,
      at,
    })
  }
  for (const reminder of reminders) {
    if (reminder.done) continue
    const [year, month, day] = reminder.date.split('-').map(Number)
    const at = new Date(year, month - 1, day, 9, 0, 0, 0)
    if (at <= now) continue
    scheduled.push({
      id: idFor(`reminder|${reminder.id}`, 1_000_000),
      title: `${reminder.type[0].toUpperCase()}${reminder.type.slice(1)} due today`,
      body: reminder.course || reminder.note || 'Open Routine Scrapper Max to see details.',
      at,
    })
  }

  const unique = [...new Map(scheduled.map((item) => [item.id, item])).values()]
  if (Capacitor.isNativePlatform()) {
    return enqueueNative(async () => {
      if (generation !== scheduleGeneration) return 0
      await clearNativeNotifications()
      if (!enabled || generation !== scheduleGeneration) return 0
      const channelId = await ensureAlertChannel(tuneUri)
      if (generation !== scheduleGeneration) return 0
      let count = 0
      if (unique.length > 0) {
        try {
          const result = await LocalNotifications.schedule({
            notifications: unique.map(({ id, title, body, at }) => ({
              id,
              title,
              body,
              schedule: { at, allowWhileIdle: true },
              foreground: true,
              isExactNotification: exactAlarmsAllowed,
              channelId,
            })),
          })
          count = result.notifications.length
        } catch (error) {
          throw error instanceof Error ? error : new Error('Native notification scheduling failed.')
        }
      }
      if (generation === scheduleGeneration) await cleanupOldAlertChannels(channelId)
      return count
    })
  }

  if (!enabled) return 0
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return 0
  const maxDelay = 2_147_000_000
  for (const item of unique) {
    const delay = item.at.getTime() - Date.now()
    if (delay < 0 || delay > maxDelay) continue
    browserTimers.push(setTimeout(() => browserNotify(item.title, item.body), delay))
  }
  return browserTimers.length
}
