'use client'

import { startTransition, useCallback, useEffect, useMemo, useState } from 'react'

import {
  DAYS,
  FULL_DAYS,
  ROUTINE_DATA,
  SECTIONS,
} from '@/lib/routine-data'
import { useAuth } from '@/lib/auth'
import { parseDateKey, toDateKey, useReminders } from '@/lib/reminders'
import { AccountSheet } from '@/components/account-sheet'
import { ReminderSheet, type CourseOption } from '@/components/reminder-sheet'
import { FeatureCenterSheet } from '@/components/feature-center-sheet'
import { ClassActionsSheet } from '@/components/class-actions-sheet'
import { DashboardHeader } from '@/components/dashboard-header'
import { DashboardOverview } from '@/components/dashboard-overview'
import { DashboardReminders } from '@/components/dashboard-reminders'
import { ClassSchedule } from '@/components/class-schedule'
import { DayTabBar } from '@/components/day-tab-bar'
import { DashboardFooter } from '@/components/dashboard-footer'
import { AppSplash } from '@/components/app-splash'
import { ChangelogPopup } from '@/components/changelog-popup'
import { downloadRoutineCalendar } from '@/lib/calendar-export'
import {
  checkExactAlarmAccess,
  clearScheduledNotifications,
  isNativeNotificationDevice,
  isTunePickerAvailable,
  loadSystemTones,
  previewAlertTune,
  requestExactAlarmAccess,
  requestNotificationPermission,
  sendTestNotification,
  stopAlertTunePreview,
  syncScheduledNotifications,
} from '@/lib/notification-scheduler'
import { syncNativeBarsTheme } from '@/lib/native-system-bars'
import {
  DEFAULT_TUNE_LABEL,
  TUNE_STORAGE_KEY,
  TUNE_TITLE_STORAGE_KEY,
  normalizeTuneUri,
  type SystemTone,
} from '@/lib/notification-tunes'
import { BANGLADESH_NATIONAL_HOLIDAYS, getBangladeshNationalHoliday } from '@/lib/bangladesh-holidays'
import { checkForScheduleChanges, dismissScheduleNotice, type ScheduleNotice } from '@/lib/schedule-changes'
import { monitorAppUpdates, startApkUpdate, type AppUpdate } from '@/lib/app-updates'
import {
  filterExamPeriodClasses,
  getBatch69Exams,
  getBatch69PausedClassDates,
  isBatch69FinalExamDay,
  isBatch69FinalExamPeriod,
  isBatch69MidtermPeriod,
} from '@/lib/exam-routine'
import { usePersonalRoutine } from '@/hooks/use-personal-routine'
import { useCustomSchedule } from '@/hooks/use-custom-schedule'
import { ROUTINE_END_DATE, ROUTINE_END_LABEL, hasRoutineEnded } from '@/lib/routine-validity'
import {
  buildDayClasses,
  findMoveForClass,
  getMoveScheduleEffects,
  isHiddenRegular,
  RETAKES_ID_PREFIX,
  toRetakeItem,
  type MoveDraft,
  type ScheduledClass,
} from '@/lib/custom-schedule'
import { formatCountdown, getToday, getWeekDates, isInactive, type RoutineDay } from '@/lib/routine-view'

// iOS system blue — used only for functional accents (selection, live status).
const IOS_BLUE = 'text-[#007AFF] dark:text-[#0A84FF]'
type ThemeMode = 'light' | 'dark' | 'system'

export default function Page() {
  // tabDay updates instantly (it drives the sliding highlight); selectedDay follows in a
  // low-priority transition so re-rendering the class list never delays the highlight.
  const [tabDay, setTabDay] = useState<RoutineDay>('Sat')
  const [selectedDay, setSelectedDay] = useState<RoutineDay>('Sat')
  const [sheetOpen, setSheetOpen] = useState(false)
  const auth = useAuth()
  const { reminders, pending, error: reminderError, add: addReminder, toggle: toggleReminder, remove: removeReminder } = useReminders(auth.userId)
  const [accountOpen, setAccountOpen] = useState(false)
  const [featuresOpen, setFeaturesOpen] = useState(false)
  const [labGroup, setLabGroup] = useState('all')
  const [scheduleNotice, setScheduleNotice] = useState<ScheduleNotice | null>(null)
  const [appUpdate, setAppUpdate] = useState<AppUpdate | null>(null)
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  const [notificationLead, setNotificationLead] = useState(10)
  const [notificationError, setNotificationError] = useState<string | null>(null)
  const [notificationStatus, setNotificationStatus] = useState<string | null>(null)
  const [notificationTune, setNotificationTune] = useState<string | null>(null)
  const [notificationTuneTitle, setNotificationTuneTitle] = useState(DEFAULT_TUNE_LABEL)
  const [systemTones, setSystemTones] = useState<SystemTone[]>([])
  const [tunePickerAvailable, setTunePickerAvailable] = useState(false)
  const [nativeNotificationDevice, setNativeNotificationDevice] = useState(false)
  const [tonesLoading, setTonesLoading] = useState(false)
  const [exactAlarmsAllowed, setExactAlarmsAllowed] = useState<boolean | null>(null)
  const [accountReason, setAccountReason] = useState<string | undefined>(undefined)

  const openAccount = useCallback((reason?: string) => {
    setAccountReason(typeof reason === 'string' ? reason : undefined)
    setAccountOpen(true)
  }, [])

  // A password-reset email link opens the app with a recovery session: show the new-password form.
  useEffect(() => {
    if (auth.recovery) setAccountOpen(true)
  }, [auth.recovery])

  // Reminders belong to the account: close their sheet when signing out.
  useEffect(() => {
    if (!auth.user) setSheetOpen(false)
  }, [auth.user])
  const [now, setNow] = useState<Date | null>(null)
  const [dark, setDark] = useState(true)
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark')
  const [isMounted, setIsMounted] = useState(false)
  const [selectedSection, setSelectedSection] = useState('69_P')
  const {
    isOwner: personal,
    routine: personalClasses,
    skippedCourses,
    skippedLabs,
    status: personalRoutineStatus,
    retry: retryPersonalRoutine,
  } = usePersonalRoutine(auth.userId)
  const custom = useCustomSchedule(auth.userId)
  const [actionsItem, setActionsItem] = useState<ScheduledClass | null>(null)

  const clockDateKey = now ? toDateKey(now) : null
  // After the last final exam the semester routine is finished: show nothing
  // until a new routine is published. Saved account data is kept, just hidden.
  const routineEnded = hasRoutineEnded(clockDateKey)

  const customRetakeItems = useMemo(() => custom.retakes.map(toRetakeItem), [custom.retakes])
  const allClasses = useMemo(
    () => routineEnded ? [] : [...ROUTINE_DATA, ...personalClasses, ...customRetakeItems],
    [routineEnded, personalClasses, customRetakeItems]
  )
  const sectionClasses = useMemo(
    () => allClasses.filter((item) => item.section === selectedSection || item.isRetake),
    [allClasses, selectedSection]
  )
  // Hidden ("not attending") regular classes stay on the timetable, dimmed, but
  // are left out of alerts, totals and the calendar export.
  const selectedSectionClasses = useMemo(
    () => sectionClasses.filter((item) => !isHiddenRegular(item, custom.hiddenCourses)),
    [sectionClasses, custom.hiddenCourses]
  )

  // Splash Screen State
  const [showSplash, setShowSplash] = useState(true)
  const [isSplashFading, setIsSplashFading] = useState(false)

  useEffect(() => {
    const today = getToday() ?? 'Sat'

    // Always open on today's schedule, even if another day was selected last session.
    setSelectedDay(today)
    setTabDay(today)

    // Restore dark mode (defaults to dark).
    const savedTheme = window.localStorage.getItem('routine-theme') as ThemeMode | null
    const savedDark = window.localStorage.getItem('routine-dark')
    const startTheme: ThemeMode = savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system'
      ? savedTheme
      : savedDark === '0' ? 'light' : 'dark'
    const startDark = startTheme === 'dark' || (startTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    setThemeMode(startTheme)
    setDark(startDark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', startDark ? '#000000' : '#F2F2F7')

    const savedSection = window.localStorage.getItem('routine-section')
    const initialSection = savedSection && SECTIONS.includes(savedSection) ? savedSection : '69_P'
    setSelectedSection(initialSection)
    setLabGroup(window.localStorage.getItem(`routine-lab-group:${initialSection}`) ?? 'all')
    setNotificationsEnabled(window.localStorage.getItem('routine-notifications-enabled') === '1')
    const savedLead = Number(window.localStorage.getItem('routine-notification-lead'))
    if ([5, 10, 15, 30].includes(savedLead)) setNotificationLead(savedLead)
    const savedTune = normalizeTuneUri(window.localStorage.getItem(TUNE_STORAGE_KEY))
    setNotificationTune(savedTune)
    setNotificationTuneTitle(
      savedTune
        ? window.localStorage.getItem(TUNE_TITLE_STORAGE_KEY) || 'Custom tone'
        : DEFAULT_TUNE_LABEL
    )
    setNativeNotificationDevice(isNativeNotificationDevice())
    setTunePickerAvailable(isTunePickerAvailable())
    setScheduleNotice(hasRoutineEnded(toDateKey(new Date())) ? null : checkForScheduleChanges(ROUTINE_DATA))
    setNow(new Date())
    setIsMounted(true)

    // The clock only shows hours and minutes, so tick once per minute (on the minute) instead of every second.
    let clockTimer: number
    const tick = () => {
      setNow(new Date())
      clockTimer = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50)
    }
    clockTimer = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50)

    // Keep launch branding brief so the routine appears immediately after startup.
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fadeTimer = window.setTimeout(() => setIsSplashFading(true), reducedMotion ? 80 : 420)
    const exitTimer = window.setTimeout(() => setShowSplash(false), reducedMotion ? 100 : 670)

    return () => {
      window.clearTimeout(clockTimer)
      window.clearTimeout(fadeTimer)
      window.clearTimeout(exitTimer)
    }
  }, [])

  // Load the phone's notification, alarm, and ringtone sounds for the tune picker.
  useEffect(() => {
    if (!isMounted || !tunePickerAvailable) return
    let cancelled = false
    setTonesLoading(true)
    void loadSystemTones()
      .then((tones) => {
        if (!cancelled) setSystemTones(tones)
      })
      .catch(() => {
        // The selector still offers System default if a device hides its tones.
      })
      .finally(() => {
        if (!cancelled) setTonesLoading(false)
      })
    return () => { cancelled = true }
  }, [isMounted, tunePickerAvailable])

  // Keep the saved title in sync once the device tone list identifies the URI.
  useEffect(() => {
    if (!notificationTune) return
    const match = systemTones.find((tone) => tone.uri === notificationTune)
    if (match && match.title !== notificationTuneTitle) {
      setNotificationTuneTitle(match.title)
      window.localStorage.setItem(TUNE_TITLE_STORAGE_KEY, match.title)
    }
  }, [notificationTune, systemTones, notificationTuneTitle])

  // Android 12+ exact alarms need an explicit toggle; refresh when returning from Settings.
  useEffect(() => {
    if (!isMounted) return
    let cancelled = false
    const refresh = () => {
      void checkExactAlarmAccess().then((allowed) => {
        if (!cancelled) setExactAlarmsAllowed(allowed)
      }).catch(() => {})
    }
    refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      cancelled = true
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [isMounted])

  useEffect(() => () => { void stopAlertTunePreview() }, [])

  // Match the Android bottom navigation strip to the app scene background.
  useEffect(() => {
    void syncNativeBarsTheme(dark)
  }, [dark])

  const chooseThemeMode = (mode: ThemeMode) => {
    const nextDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    setThemeMode(mode)
    setDark(nextDark)
    window.localStorage.setItem('routine-theme', mode)
    window.localStorage.setItem('routine-dark', nextDark ? '1' : '0')
    // Keep the browser UI/status bar color in sync with the scene.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', nextDark ? '#000000' : '#F2F2F7')
  }

  useEffect(() => {
    if (themeMode !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => {
      setDark(media.matches)
      window.localStorage.setItem('routine-dark', media.matches ? '1' : '0')
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', media.matches ? '#000000' : '#F2F2F7')
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [themeMode])

  const selectDay = useCallback((day: RoutineDay) => {
    if (day === tabDay) return
    setTabDay(day) // highlight moves right away
    startTransition(() => setSelectedDay(day)) // the class list catches up without blocking it
    window.setTimeout(() => window.localStorage.setItem('routine-day', day), 0)
  }, [tabDay])

  const chooseSection = useCallback((section: string) => {
    if (!SECTIONS.includes(section)) return
    setSelectedSection(section)
    setLabGroup(window.localStorage.getItem(`routine-lab-group:${section}`) ?? 'all')
    window.localStorage.setItem('routine-section', section)
  }, [])

  const chooseLabGroup = useCallback((group: string) => {
    setLabGroup(group)
    window.localStorage.setItem(`routine-lab-group:${selectedSection}`, group)
  }, [selectedSection])

  const labGroups = useMemo(() => [...new Set(
    ROUTINE_DATA
      .filter((item) => item.section === selectedSection && item.subSection)
      .map((item) => item.subSection!.slice(-1))
  )].sort(), [selectedSection])

  const enableNotifications = useCallback(async () => {
    setNotificationError(null)
    setNotificationStatus(null)
    try {
      const granted = await requestNotificationPermission()
      if (!granted) {
        setNotificationError('Notifications are blocked. Allow them for Routine Scrapper Max in your phone settings, then try again.')
        return
      }
      let exactAllowed = await checkExactAlarmAccess()
      if (!exactAllowed) {
        setNotificationStatus('Allow “Alarms & reminders” so alerts arrive on time…')
        exactAllowed = await requestExactAlarmAccess()
      }
      setExactAlarmsAllowed(exactAllowed)
      window.localStorage.setItem('routine-notifications-enabled', '1')
      setNotificationsEnabled(true)
      setNotificationStatus(
        exactAllowed
          ? 'Permission granted. Scheduling your upcoming alerts…'
          : 'Permission granted. Alerts are scheduled; allow “Alarms & reminders” for on-time delivery when your phone is idle.'
      )
    } catch (error) {
      const reason = error instanceof Error && error.message ? error.message : 'Android could not check notification permission.'
      setNotificationError(`Could not enable alerts: ${reason} Check notification permission in your phone settings and try again.`)
    }
  }, [])

  const disableNotifications = useCallback(() => {
    window.localStorage.setItem('routine-notifications-enabled', '0')
    setNotificationsEnabled(false)
    setNotificationError(null)
    setNotificationStatus('Notifications are off.')
    void stopAlertTunePreview()
  }, [])

  const testNotification = useCallback(async () => {
    setNotificationError(null)
    try {
      await sendTestNotification({ tuneUri: notificationTune, exactAlarmsAllowed: exactAlarmsAllowed === true })
      setNotificationStatus('Test alert sent. Listen for your chosen tune.')
    } catch {
      setNotificationError('Test alert could not be sent. Check your phone notification settings.')
    }
  }, [notificationTune, exactAlarmsAllowed])

  const changeNotificationLead = useCallback((minutes: number) => {
    setNotificationLead(minutes)
    window.localStorage.setItem('routine-notification-lead', String(minutes))
  }, [])

  const changeNotificationTune = useCallback((value: string) => {
    const uri = normalizeTuneUri(value)
    const match = uri ? systemTones.find((tone) => tone.uri === uri) : null
    const title = uri ? match?.title ?? 'Custom tone' : DEFAULT_TUNE_LABEL
    setNotificationTune(uri)
    setNotificationTuneTitle(title)
    if (uri) {
      window.localStorage.setItem(TUNE_STORAGE_KEY, uri)
      window.localStorage.setItem(TUNE_TITLE_STORAGE_KEY, title)
    } else {
      window.localStorage.removeItem(TUNE_STORAGE_KEY)
      window.localStorage.removeItem(TUNE_TITLE_STORAGE_KEY)
    }
    setNotificationError(null)
    if (isTunePickerAvailable()) {
      void previewAlertTune(uri).catch(() => {
        setNotificationError('That sound could not be played. Pick another tune or try again.')
      })
    }
  }, [systemTones])

  const playNotificationTune = useCallback(async () => {
    setNotificationError(null)
    try {
      await previewAlertTune(notificationTune)
    } catch {
      setNotificationError('That sound could not be played. Pick another tune or try again.')
    }
  }, [notificationTune])

  const allowExactAlarms = useCallback(async () => {
    setNotificationError(null)
    try {
      const allowed = await requestExactAlarmAccess()
      setExactAlarmsAllowed(allowed)
      setNotificationStatus(
        allowed
          ? 'On-time alerts enabled. Scheduling your upcoming alerts…'
          : 'Still not allowed. Alerts will arrive a little later when your phone is idle.'
      )
    } catch {
      setNotificationError('Could not open alarm settings. Allow “Alarms & reminders” for this app in your phone settings.')
    }
  }, [])

  const dismissNotice = useCallback(() => {
    if (!scheduleNotice) return
    dismissScheduleNotice(scheduleNotice.id)
    setScheduleNotice(null)
  }, [scheduleNotice])

  const closeFeatures = useCallback(() => setFeaturesOpen(false), [])
  const closeReminders = useCallback(() => setSheetOpen(false), [])
  const closeAccount = useCallback(() => setAccountOpen(false), [])

  useEffect(() => () => { void clearScheduledNotifications() }, [])

  useEffect(() => monitorAppUpdates(setAppUpdate), [])

  const weekAnchorKey = now ? toDateKey(getWeekDates(now)[0]) : null
  const weekDates = useMemo(
    () => weekAnchorKey ? getWeekDates(parseDateKey(weekAnchorKey)) : null,
    [weekAnchorKey]
  )
  const weekDateKeys = useMemo(
    () => weekDates ? weekDates.map((date) => toDateKey(date)) : [],
    [weekDates]
  )
  const weekDateOptions = useMemo(
    () => weekDates
      ? weekDates.map((date, index) => ({
          key: toDateKey(date),
          label: `${DAYS[index]} ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        }))
      : [],
    [weekDates]
  )
  const selectedDate = weekDates ? weekDates[DAYS.indexOf(selectedDay)] : null
  const selectedHoliday = getBangladeshNationalHoliday(selectedDate)
  const selectedDateKey = selectedDate ? toDateKey(selectedDate) : null
  const midtermPeriod = isBatch69MidtermPeriod(selectedDateKey, selectedSection)
  const finalExamDay = isBatch69FinalExamDay(selectedDateKey, selectedSection)
  const finalExamPeriod = isBatch69FinalExamPeriod(selectedDateKey, selectedSection)
  const examPause = midtermPeriod || finalExamPeriod
  const selectedExams = useMemo(
    () => getBatch69Exams(selectedDateKey, selectedSection),
    [selectedDateKey, selectedSection]
  )
  const reminderNow = useMemo(() => clockDateKey ? parseDateKey(clockDateKey) : null, [clockDateKey])
  const todayDay = isMounted && now !== null ? getToday(now) : null

  const dayClasses = useMemo(
    () => selectedDateKey
      ? buildDayClasses(sectionClasses, selectedDateKey, weekDateKeys, custom.moves)
      : [],
    [selectedDateKey, sectionClasses, weekDateKeys, custom.moves]
  )
  const visibleDayClasses = useMemo(
    () => selectedHoliday ? [] : filterExamPeriodClasses(dayClasses, selectedDateKey, selectedSection),
    [selectedHoliday, dayClasses, selectedDateKey, selectedSection]
  )
  const moveEffects = useMemo(
    () => getMoveScheduleEffects(selectedSectionClasses, custom.moves, weekDateKeys),
    [selectedSectionClasses, custom.moves, weekDateKeys]
  )

  useEffect(() => {
    if (!isMounted) return
    let cancelled = false
    void syncScheduledNotifications({
      enabled: notificationsEnabled,
      classes: selectedSectionClasses,
      reminders: reminders.filter((item) => !item.done),
      leadMinutes: notificationLead,
      holidayDates: BANGLADESH_NATIONAL_HOLIDAYS.map((holiday) => holiday.date),
      pausedClassDates: getBatch69PausedClassDates(selectedSection),
      suppressedOccurrences: moveEffects.suppressed,
      oneOffClassAlerts: moveEffects.oneOff,
      endDateKey: ROUTINE_END_DATE,
      tuneUri: notificationTune,
      exactAlarmsAllowed: exactAlarmsAllowed === true,
    }).then((count) => {
      if (!cancelled && notificationsEnabled) {
        setNotificationStatus(count > 0 ? `${count} upcoming alerts scheduled on this device.` : 'No upcoming alerts need scheduling yet.')
      }
    }).catch(() => {
      if (!cancelled) setNotificationError('Could not schedule alerts. Check phone notification settings and try again.')
    })
    return () => { cancelled = true }
  }, [isMounted, notificationsEnabled, selectedSectionClasses, selectedSection, reminders, notificationLead, moveEffects, notificationTune, exactAlarmsAllowed])

  // How many active classes each day of the week has (shown under each day tab).
  const weekCounts = useMemo(() => {
    const counts = {} as Record<(typeof DAYS)[number], number>
    for (const day of DAYS) {
      const date = weekDates?.[DAYS.indexOf(day)]
      if (date && getBangladeshNationalHoliday(date)) {
        counts[day] = 0
        continue
      }
      const dateKey = date ? toDateKey(date) : null
      const midtermPause = isBatch69MidtermPeriod(dateKey, selectedSection)
      const examPause = midtermPause || isBatch69FinalExamPeriod(dateKey, selectedSection)
      const classes = dateKey ? buildDayClasses(sectionClasses, dateKey, weekDateKeys, custom.moves) : []
      counts[day] = classes.filter(
        (item) =>
          !examPause &&
          !isHiddenRegular(item, custom.hiddenCourses) &&
          !isInactive(item, skippedCourses, skippedLabs, labGroup)
      ).length
    }
    return counts
  }, [selectedSection, sectionClasses, custom.moves, custom.hiddenCourses, skippedCourses, skippedLabs, labGroup, weekDates, weekDateKeys])

  // Courses offered in the reminder form: this section's classes plus retakes (and personal sessions).
  const courseOptions = useMemo<CourseOption[]>(() => {
    const seen = new Map<string, string>()
    for (const item of sectionClasses) {
      if (!seen.has(item.courseCode)) {
        seen.set(item.courseCode, item.courseTitle.replace(/ Lab$/, ''))
      }
    }
    return [...seen].map(([code, title]) => ({ code, title })).sort((a, b) => a.code.localeCompare(b.code))
  }, [sectionClasses])

  // Pending reminders grouped by calendar date for the day bar and matching class cards.
  const pendingByDate = useMemo(() => {
    const map: Record<string, typeof pending> = {}
    for (const r of pending) (map[r.date] ??= []).push(r)
    return map
  }, [pending])

  const sectionHasData = useMemo(
    () => !routineEnded && ROUTINE_DATA.some((item) => item.section === selectedSection),
    [routineEnded, selectedSection]
  )
  const exportCalendar = useCallback(
    (weeks: number) => downloadRoutineCalendar(
      selectedSectionClasses,
      selectedSection,
      weeks,
      getBatch69PausedClassDates(selectedSection),
      ROUTINE_END_DATE
    ),
    [selectedSectionClasses, selectedSection]
  )

  const activeClasses = useMemo(
    () => visibleDayClasses.filter(
      (item) => !isHiddenRegular(item, custom.hiddenCourses) && !isInactive(item, skippedCourses, skippedLabs, labGroup)
    ),
    [visibleDayClasses, skippedCourses, skippedLabs, labGroup, custom.hiddenCourses]
  )
  const totalDurationMinutes = useMemo(
    () => activeClasses.reduce((total, item) => total + item.endMinutes - item.startMinutes, 0),
    [activeClasses]
  )
  const regularCount = useMemo(() => activeClasses.filter((item) => !item.isRetake).length, [activeClasses])
  const currentMinutes = now ? now.getHours() * 60 + now.getMinutes() : -1
  const dayReminders = useMemo(
    () => selectedDate ? pendingByDate[toDateKey(selectedDate)] ?? [] : [],
    [selectedDate, pendingByDate]
  )
  const highlightedCourseCodes = useMemo(
    () => [...new Set(dayReminders.map((reminder) => reminder.course).filter(Boolean))],
    [dayReminders]
  )
  const dayDoneCount = useMemo(
    () => selectedDate ? reminders.filter((r) => r.done && r.date === toDateKey(selectedDate)).length : 0,
    [selectedDate, reminders]
  )
  const isViewingToday = isMounted && now !== null && selectedDay === getToday(now)
  // Friday has no tab; the tabs then show the coming week.
  const isNextWeek = isMounted && now !== null && getToday(now) === null
  const ongoingClass = isViewingToday
    ? activeClasses.find((item) => item.startMinutes <= currentMinutes && currentMinutes < item.endMinutes)
    : undefined
  // Only compare against the clock when the selected day is today; otherwise show the day's first class.
  const upcomingClass = isViewingToday
    ? activeClasses.find((item) => item.startMinutes > currentMinutes)
    : activeClasses[0]
  const examLabel = selectedExams[0]?.kind === 'final' ? 'Final exam' : 'Midterm exam'
  const upNextLabel = routineEnded
    ? 'Semester complete'
    : selectedHoliday
    ? 'National holiday'
    : selectedExams.length > 0
      ? examLabel
      : midtermPeriod
        ? 'Midterm exam period'
        : finalExamPeriod
          ? 'Final exam period'
          : isViewingToday ? 'Next up' : 'First class'
  const upNextEmpty = isViewingToday && activeClasses.length > 0 ? 'No more classes' : 'No classes'

  const upNextDetail = routineEnded
    ? `Fall 2026 routine ended ${ROUTINE_END_LABEL}`
    : selectedHoliday
    ? `${selectedHoliday.name} Holiday`
    : selectedExams[0]
    ? `${selectedExams[0].courseCode} · ${selectedExams[0].startTime} - ${selectedExams[0].endTime}`
    : midtermPeriod
    ? 'All classes are paused during exams'
    : finalExamPeriod
    ? finalExamDay ? 'All classes are paused for the final exam' : 'All classes are paused during final exams'
    : upcomingClass
    ? `${upcomingClass.courseCode} · ${upcomingClass.startTime} - ${upcomingClass.endTime}`
    : upNextEmpty
  // A secondary line under "next up": live status when viewing today.
  const upNextSub = routineEnded
    ? 'The next routine will appear here once it is published.'
    : selectedExams[0]
    ? selectedExams[0].courseTitle
    : isViewingToday && now !== null
      ? ongoingClass
        ? `In session · ends ${ongoingClass.endTime}`
        : upcomingClass
        ? `Starts in ${formatCountdown(upcomingClass.startMinutes - currentMinutes)}`
        : ''
      : ''

  // Live status shown in the footer dot.
  const liveStatus = !isMounted || now === null
    ? { dot: 'bg-slate-400', label: 'Live schedule', pulse: false }
    : routineEnded
    ? { dot: 'bg-slate-400', label: 'Routine ended · waiting for the next one', pulse: false }
    : !isViewingToday
    ? { dot: 'bg-slate-400', label: `Viewing ${FULL_DAYS[selectedDay]}`, pulse: false }
    : selectedHoliday
    ? { dot: 'bg-slate-400', label: `${selectedHoliday.name} holiday`, pulse: false }
    : examPause
    ? { dot: 'bg-slate-400', label: selectedExams[0] ? `${examLabel} · ${selectedExams[0].courseCode}` : midtermPeriod ? 'Midterm exam period' : 'Final exam day', pulse: false }
    : ongoingClass
    ? { dot: 'bg-[#30D158]', label: `In session · ${ongoingClass.courseCode}`, pulse: true }
    : upcomingClass
    ? { dot: 'bg-[#FF9F0A]', label: `Next class ${upcomingClass.startTime}`, pulse: false }
    : activeClasses.length > 0
    ? { dot: 'bg-slate-400', label: 'No more classes today', pulse: false }
    : { dot: 'bg-slate-400', label: 'No classes today', pulse: false }

  const actionsRetake = useMemo(
    () => actionsItem
      ? custom.retakes.find((retake) => `${RETAKES_ID_PREFIX}${retake.id}` === actionsItem.id) ?? null
      : null,
    [actionsItem, custom.retakes]
  )
  const actionsMove = useMemo(
    () => actionsItem ? findMoveForClass(custom.moves, actionsItem.id) ?? null : null,
    [actionsItem, custom.moves]
  )
  const saveClassMove = useCallback(async (item: ScheduledClass, draft: MoveDraft) => {
    const saved = await custom.saveMove(item, draft)
    if (saved && weekDates) {
      const targetIndex = weekDates.findIndex((date) => toDateKey(date) === draft.date)
      if (targetIndex >= 0) selectDay(DAYS[targetIndex])
    }
    return saved
  }, [custom.saveMove, weekDates, selectDay])
  const openAccountFromFeatures = useCallback(() => {
    setFeaturesOpen(false)
    openAccount('Sign in with your university email to save retakes and one-date class moves to your account.')
  }, [openAccount])

  return (
    <>
      {showSplash && <AppSplash fading={isSplashFading} />}

      {/* Main Routine App View */}
      <main className={dark ? 'dark ios-scene min-h-screen text-slate-900 dark:text-slate-100' : 'ios-scene min-h-screen text-slate-900'}>
        <div className="relative z-10 mx-auto min-h-screen max-w-3xl px-4 pb-32 pt-[calc(24px+env(safe-area-inset-top))] sm:px-6">

          <DashboardHeader
            auth={auth}
            sectionLabel={`CSE • Batch 69_${selectedSection.replace(/^69_/, '')}${labGroup !== 'all' ? labGroup : ''}`}
            pendingCount={pending.length}
            isMounted={isMounted}
            personal={personal}
            personalRoutineStatus={personalRoutineStatus}
            onRetryPersonalRoutine={() => void retryPersonalRoutine()}
            scheduleNotice={scheduleNotice}
            onDismissScheduleNotice={dismissNotice}
            appUpdate={appUpdate}
            onOpenReminders={() => auth.user
              ? setSheetOpen(true)
              : openAccount('Sign in with your university email to keep track of quizzes, assignments and presentations.')}
            onOpenFeatures={() => setFeaturesOpen(true)}
            onOpenAccount={() => openAccount()}
            onStartApkUpdate={(url) => { void startApkUpdate(url) }}
          />

          <DashboardOverview
            clockLabel={isMounted && now ? now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '12:00 AM'}
            dateLabel={isMounted && now ? now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : 'Loading date…'}
            upNextLabel={upNextLabel}
            upNextDetail={upNextDetail}
            upNextSub={upNextSub}
            ongoing={!!ongoingClass}
            regularCount={regularCount}
            totalDurationMinutes={totalDurationMinutes}
          />

          <DashboardReminders
            isSignedIn={!!auth.user}
            dayReminders={dayReminders}
            dayDoneCount={dayDoneCount}
            isViewingToday={isViewingToday}
            now={reminderNow}
            onOpenAccount={() => openAccount()}
            onToggle={toggleReminder}
          />

          <ClassSchedule
            selectedDay={selectedDay}
            tabDay={tabDay}
            onSelectDay={selectDay}
            selectedSection={selectedSection}
            isNextWeek={isNextWeek}
            sectionHasData={sectionHasData}
            routineEnded={routineEnded}
            personal={personal}
            selectedHoliday={selectedHoliday}
            examPause={examPause}
            exams={selectedExams}
            highlightedCourseCodes={highlightedCourseCodes}
            visibleDayClasses={visibleDayClasses}
            hiddenCourses={custom.hiddenCourses}
            skippedCourses={skippedCourses}
            skippedLabs={skippedLabs}
            labGroup={labGroup}
            ongoingClass={ongoingClass}
            onSelectClass={setActionsItem}
          />

          <DashboardFooter dot={liveStatus.dot} pulse={liveStatus.pulse} label={liveStatus.label} />
        </div>

        {!routineEnded && (
          <DayTabBar
            tabDay={tabDay}
            onSelectDay={selectDay}
            weekDates={weekDates}
            weekCounts={weekCounts}
            pendingByDate={pendingByDate}
            todayDay={todayDay}
          />
        )}

        <ChangelogPopup enabled={isMounted && !showSplash} />

        <AccountSheet
          open={accountOpen}
          onClose={closeAccount}
          auth={auth}
          reason={accountReason}
          themeMode={themeMode}
          onThemeModeChange={chooseThemeMode}
          section={selectedSection}
          onChooseSection={chooseSection}
          labGroup={labGroup}
          labGroups={labGroups}
          onLabGroupChange={chooseLabGroup}
        />

        <FeatureCenterSheet
          open={featuresOpen}
          onClose={closeFeatures}
          section={selectedSection}
          routineEnded={routineEnded}
          scheduleNotice={scheduleNotice}
          onDismissScheduleNotice={dismissNotice}
          classes={sectionClasses}
          notificationsEnabled={notificationsEnabled}
          notificationLead={notificationLead}
          onEnableNotifications={enableNotifications}
          onDisableNotifications={disableNotifications}
          onTestNotification={testNotification}
          onLeadChange={changeNotificationLead}
          notificationError={notificationError}
          notificationStatus={notificationStatus}
          notificationTune={notificationTune}
          notificationTuneTitle={notificationTuneTitle}
          systemTones={systemTones}
          tunePickerAvailable={tunePickerAvailable}
          nativeNotificationDevice={nativeNotificationDevice}
          tonesLoading={tonesLoading}
          onTuneChange={changeNotificationTune}
          onPreviewTune={playNotificationTune}
          exactAlarmsAllowed={exactAlarmsAllowed}
          onAllowExactAlarms={allowExactAlarms}
          onExportCalendar={exportCalendar}
          signedIn={!!auth.user}
          onOpenAccount={openAccountFromFeatures}
          retakes={custom.retakes}
          moves={custom.moves}
          hiddenCourses={custom.hiddenCourses}
          customBusy={custom.busy}
          customError={custom.error}
          onClearCustomError={custom.clearError}
          onAddRetake={custom.addRetake}
          onUpdateRetake={custom.updateRetake}
          onRemoveRetake={custom.removeRetake}
          onRemoveMove={custom.removeMove}
          onToggleHidden={custom.toggleHiddenCourse}
        />

        <ClassActionsSheet
          open={!!actionsItem}
          onClose={() => setActionsItem(null)}
          item={actionsItem}
          retake={actionsRetake}
          move={actionsMove}
          selectedDateKey={selectedDateKey}
          weekDates={weekDateOptions}
          signedIn={!!auth.user}
          hidden={actionsItem ? !actionsItem.isRetake && custom.hiddenCourses.includes(actionsItem.courseCode) : false}
          busy={custom.busy}
          error={custom.error}
          onClearError={custom.clearError}
          onOpenAccount={() => openAccount('Sign in with your university email to save retakes and one-date class moves to your account.')}
          onSaveMove={saveClassMove}
          onUndoMove={custom.removeMove}
          onToggleHidden={custom.toggleHiddenCourse}
          onAddRetake={custom.addRetake}
          onUpdateRetake={custom.updateRetake}
          onRemoveRetake={custom.removeRetake}
        />

        <ReminderSheet
          error={reminderError}
          open={sheetOpen}
          onClose={closeReminders}
          reminders={reminders}
          now={reminderNow}
          courses={courseOptions}
          onAdd={addReminder}
          onToggle={toggleReminder}
          onRemove={removeReminder}
        />
      </main>
    </>
  )
}

