'use client'

import { memo, useEffect, useMemo, useState } from 'react'
import { Bell, CalendarDays, ChevronDown, CircleAlert, MessageSquareWarning, Play, Share2, X } from 'lucide-react'

import type { ScheduleNotice } from '@/lib/schedule-changes'
import type { RoutineItem } from '@/lib/routine-data'
import { ROUTINE_END_LABEL } from '@/lib/routine-validity'
import { DEFAULT_TUNE_LABEL, groupSystemTones, type SystemTone } from '@/lib/notification-tunes'
import type { ClassMove, CustomRetake, RetakeDraft } from '@/lib/custom-schedule'
import { CustomScheduleManager } from '@/components/custom-schedule-manager'
import { useSheetMotion } from '@/components/sheet-motion'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:focus-visible:ring-[#0A84FF]/60'
const FIELD = 'settings-field w-full text-[14px] outline-none'

export const FeatureCenterSheet = memo(function FeatureCenterSheet({
  open,
  onClose,
  section,
  routineEnded,
  scheduleNotice,
  onDismissScheduleNotice,
  classes,
  notificationsEnabled,
  notificationLead,
  onEnableNotifications,
  onDisableNotifications,
  onTestNotification,
  onLeadChange,
  notificationError,
  notificationStatus,
  notificationTune,
  notificationTuneTitle,
  systemTones,
  tunePickerAvailable,
  nativeNotificationDevice,
  tonesLoading,
  onTuneChange,
  onPreviewTune,
  exactAlarmsAllowed,
  onAllowExactAlarms,
  onExportCalendar,
  signedIn,
  onOpenAccount,
  retakes,
  moves,
  hiddenCourses,
  customBusy,
  customError,
  onClearCustomError,
  onAddRetake,
  onUpdateRetake,
  onRemoveRetake,
  onRemoveMove,
  onToggleHidden,
}: {
  open: boolean
  onClose: () => void
  section: string
  routineEnded: boolean
  scheduleNotice: ScheduleNotice | null
  onDismissScheduleNotice: () => void
  classes: RoutineItem[]
  notificationsEnabled: boolean
  notificationLead: number
  onEnableNotifications: () => void | Promise<void>
  onDisableNotifications: () => void
  onTestNotification: () => void | Promise<void>
  onLeadChange: (minutes: number) => void
  notificationError: string | null
  notificationStatus: string | null
  notificationTune: string | null
  notificationTuneTitle: string
  systemTones: SystemTone[]
  tunePickerAvailable: boolean
  nativeNotificationDevice: boolean
  tonesLoading: boolean
  onTuneChange: (value: string) => void
  onPreviewTune: () => void | Promise<void>
  exactAlarmsAllowed: boolean | null
  onAllowExactAlarms: () => void | Promise<void>
  onExportCalendar: (weeks: number) => void
  signedIn: boolean
  onOpenAccount: () => void
  retakes: CustomRetake[]
  moves: ClassMove[]
  hiddenCourses: string[]
  customBusy: boolean
  customError: string | null
  onClearCustomError: () => void
  onAddRetake: (draft: RetakeDraft) => Promise<boolean>
  onUpdateRetake: (id: string, draft: RetakeDraft) => Promise<boolean>
  onRemoveRetake: (id: string) => Promise<boolean>
  onRemoveMove: (classId: string) => Promise<boolean>
  onToggleHidden: (courseCode: string) => Promise<boolean>
}) {
  const sheet = useSheetMotion(open, onClose)
  const [weeks, setWeeks] = useState(16)
  const [feedbackType, setFeedbackType] = useState('Routine correction')
  const [feedbackClass, setFeedbackClass] = useState('')
  const [feedbackDetails, setFeedbackDetails] = useState('')
  const [feedbackStatus, setFeedbackStatus] = useState('')

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') sheet.close() }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, sheet.close])

  const distinctClasses = useMemo(
    () => [...new Map(classes.map((item) => [`${item.courseCode}|${item.subSection ?? ''}`, item])).values()],
    [classes]
  )
  const toneGroups = useMemo(() => groupSystemTones(systemTones), [systemTones])

  if (!sheet.mounted) return null

  const sendFeedback = async (event: React.FormEvent) => {
    event.preventDefault()
    const text = [
      'Routine Scrapper Max feedback',
      `Section: ${section}`,
      `Type: ${feedbackType}`,
      feedbackClass ? `Class: ${feedbackClass}` : '',
      `Details: ${feedbackDetails.trim()}`,
    ].filter(Boolean).join('\n')
    setFeedbackStatus('')
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Routine Scrapper Max feedback', text })
        setFeedbackStatus('Shared. Thanks for helping improve the app!')
        setFeedbackDetails('')
        return
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(text)
      setFeedbackStatus('Feedback copied. Paste it into your class chat and send it to the app maintainer.')
      setFeedbackDetails('')
    } catch {
      setFeedbackStatus('Could not open sharing or copy feedback on this browser.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" {...sheet.rootProps}>
      <button type="button" aria-label="Close features" className="sheet-backdrop absolute inset-0 bg-black/50" onClick={sheet.close} />
      <div ref={sheet.panelRef} role="dialog" aria-modal="true" aria-label="Schedule settings and tools" className="sheet-surface settings-sheet relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] sm:rounded-3xl">
        <div className="sheet-drag-handle flex h-7 shrink-0 items-center justify-center sm:hidden" {...sheet.dragHandleProps} aria-hidden="true"><span className="sheet-grabber" /></div>
        <div className="flex touch-none select-none items-center justify-between px-5 pb-3 pt-1 sm:pt-5" {...sheet.dragHandleProps}>
          <div>
            <h2 className="text-[22px] font-bold tracking-tight">Your routine</h2>
            <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">Personalize, export, and send feedback</p>
          </div>
          <button type="button" onClick={sheet.close} aria-label="Close" className={`ios-pressable flex size-11 items-center justify-center rounded-full bg-black/5 text-slate-500 dark:bg-white/10 dark:text-slate-300 ${FOCUS}`}>
            <X className="size-5" />
          </button>
        </div>

        <div className="sheet-scrollbar-hidden min-h-0 overflow-y-auto overscroll-contain px-5 pb-[calc(28px+env(safe-area-inset-bottom))]">
          {scheduleNotice && (
            <section className="rim-blue mt-3 rounded-2xl p-3">
              <div className="flex items-start gap-2">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold">{scheduleNotice.title}</p>
                  <ul className="mt-1 grid gap-1 text-[12px] text-slate-600 dark:text-slate-300">
                    {scheduleNotice.lines.map((line, index) => <li key={`${index}-${line}`}>{line}</li>)}
                  </ul>
                  <button type="button" onClick={onDismissScheduleNotice} className={`mt-2 text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] ${FOCUS}`}>Got it</button>
                </div>
              </div>
            </section>
          )}

          <CustomScheduleManager
            signedIn={signedIn}
            onOpenAccount={onOpenAccount}
            classes={classes}
            retakes={retakes}
            moves={moves}
            hiddenCourses={hiddenCourses}
            routineEnded={routineEnded}
            busy={customBusy}
            error={customError}
            onClearError={onClearCustomError}
            onAddRetake={onAddRetake}
            onUpdateRetake={onUpdateRetake}
            onRemoveRetake={onRemoveRetake}
            onRemoveMove={onRemoveMove}
            onToggleHidden={onToggleHidden}
          />

          <section className="settings-group mt-3 rounded-2xl p-3.5">
            <div className="flex items-start gap-2.5">
              <Bell className="mt-0.5 size-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
              <div className="min-w-0 flex-1">
                <h3 className="text-[14px] font-semibold">Class and due-date alerts</h3>
                <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
                  {notificationsEnabled
                    ? 'Class reminders are scheduled ahead; tasks notify at 9:00 AM on their due date.'
                    : 'Get a notification before class and on quiz, assignment, or presentation due dates.'}
                </p>
              </div>
            </div>
            {notificationsEnabled ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="class-alert-lead" className="text-[12px] text-slate-500 dark:text-slate-400">Before class</label>
                <div className="ml-auto flex items-center gap-3">
                  <select id="class-alert-lead" value={notificationLead} onChange={(event) => onLeadChange(Number(event.target.value))} className={`${FIELD} w-28 min-w-0 px-2 text-center text-[13px]`}>
                    {[5, 10, 15, 30].map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
                  </select>
                  <button type="button" onClick={onDisableNotifications} className={`shrink-0 text-[12px] font-semibold text-[#FF453A] ${FOCUS}`}>Turn off</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => void onEnableNotifications()} className={`ios-pressable ios-active mt-3 min-h-11 w-full rounded-full py-2.5 text-[13px] font-semibold ${FOCUS}`}>
                Enable notifications
              </button>
            )}
            {notificationsEnabled && (
              <div className="mt-3">
                {tunePickerAvailable ? (
                  <div className="grid grid-cols-[minmax(0,1fr)_44px] items-end gap-2">
                    <label htmlFor="class-alert-tune" className="grid min-w-0 gap-1">
                      <span className="text-[12px] text-slate-500 dark:text-slate-400">Alert tune</span>
                      <select
                        id="class-alert-tune"
                        value={notificationTune ?? ''}
                        onChange={(event) => onTuneChange(event.target.value)}
                        aria-describedby="class-alert-tune-help"
                        className={`${FIELD} w-full min-w-0 text-[13px]`}
                      >
                        <option value="">{DEFAULT_TUNE_LABEL}</option>
                        {notificationTune && !systemTones.some((tone) => tone.uri === notificationTune) && (
                          <option value={notificationTune}>{notificationTuneTitle}</option>
                        )}
                        {toneGroups.map((group) => (
                          <optgroup key={group.type} label={group.label}>
                            {group.tones.map((tone) => (
                              <option key={tone.uri} value={tone.uri}>{tone.title}</option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => void onPreviewTune()}
                      aria-label="Play selected alert tune"
                      title="Play tune"
                      className={`rim-pill ios-pressable ios-active flex size-11 items-center justify-center rounded-full text-slate-600 dark:text-slate-300 ${FOCUS}`}
                    >
                      <Play aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                ) : (
                  <p id="class-alert-tune-help" className="rounded-xl bg-black/[0.03] px-3 py-2.5 text-[12px] text-slate-500 dark:bg-white/[0.05] dark:text-slate-400">
                    {nativeNotificationDevice
                      ? 'Install the latest Android update to pick from your phone’s notification, alarm, or ringtone sounds. Alerts currently use the system default sound.'
                      : 'Alerts use your device’s default notification sound. In the Android app you can pick from your phone’s notification, alarm, or ringtone sounds.'}
                  </p>
                )}
                {tunePickerAvailable && (
                  <p id="class-alert-tune-help" className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                    {tonesLoading ? 'Loading sounds from your phone…' : 'Pick a tone to preview it. Alerts pop up with your chosen sound and vibration.'}
                  </p>
                )}
              </div>
            )}
            {notificationsEnabled && exactAlarmsAllowed === false && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-amber-500/10 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-amber-700 dark:text-amber-300">On-time delivery</p>
                  <p className="mt-0.5 text-[11px] text-amber-700/85 dark:text-amber-300/85">Allow “Alarms &amp; reminders” so alerts aren’t delayed when your phone is idle.</p>
                </div>
                <button type="button" onClick={() => void onAllowExactAlarms()} className={`ios-pressable ios-active min-h-9 shrink-0 rounded-full bg-amber-500/15 px-3 text-[12px] font-semibold text-amber-700 dark:bg-amber-400/15 dark:text-amber-300 ${FOCUS}`}>Allow</button>
              </div>
            )}
            {notificationsEnabled && <button type="button" onClick={() => void onTestNotification()} className={`rim-pill mt-3 w-full rounded-full py-2 text-[12px] font-semibold text-slate-600 dark:text-slate-300 ${FOCUS}`}>Send test alert</button>}
            {notificationStatus && <p role="status" className="mt-2 text-[12px] text-slate-500 dark:text-slate-400">{notificationStatus}</p>}
            {notificationError && <p role="alert" className="mt-2 text-[12px] text-amber-600 dark:text-amber-400">{notificationError}</p>}
            {notificationsEnabled && !nativeNotificationDevice && !('Notification' in window) && <p className="mt-2 text-[11px] text-slate-400">This browser may not support notifications. The Android app uses scheduled device alerts.</p>}
            {notificationsEnabled && (
              <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
                {nativeNotificationDevice
                  ? 'Alerts pop up over other apps with sound and vibration, and can arrive with the app closed.'
                  : 'Keep this page open for browser alerts; the Android app delivers them even when closed.'}
              </p>
            )}
          </section>

          <section className="settings-group mt-3 rounded-2xl p-3.5">
            <div className="flex items-start gap-2.5">
              <CalendarDays className="mt-0.5 size-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
              <div>
                <h3 className="text-[14px] font-semibold">Export to your calendar</h3>
                <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
                  {routineEnded
                    ? `The Fall 2026 routine ended on ${ROUTINE_END_LABEL}; there is nothing to export until the next routine is published.`
                    : `Download a recurring calendar file for ${section}.`}
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
              <label htmlFor="calendar-weeks" className="shrink-0 text-[12px] text-slate-500 dark:text-slate-400">Repeat for</label>
              <select id="calendar-weeks" value={weeks} onChange={(event) => setWeeks(Number(event.target.value))} className={`${FIELD} w-full min-w-0 text-center`}>
                {[4, 8, 12, 16, 20, 24].map((count) => <option key={count} value={count}>{count} weeks</option>)}
              </select>
              <button type="button" onClick={() => onExportCalendar(weeks)} disabled={classes.length === 0} className={`ios-pressable ios-active col-span-2 flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full py-2.5 text-[13px] font-semibold disabled:opacity-40 ${FOCUS}`}>
                <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
                <span>Export calendar (.ics)</span>
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">Classes and retakes repeat weekly until {ROUTINE_END_LABEL}; holiday listings and one-date moves aren’t included. The scheduled Batch 69 midterm break is excluded.</p>
          </section>

          <section className="settings-group mt-3 rounded-2xl p-3.5">
            <div className="flex items-start gap-2.5">
              <MessageSquareWarning className="mt-0.5 size-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
              <div>
                <h3 className="text-[14px] font-semibold">Report a correction or idea</h3>
                <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">Share a wrong room or time, or suggest a feature with your class chat or app maintainer.</p>
              </div>
            </div>
            <form onSubmit={sendFeedback} className="mt-3 grid gap-2.5">
              <label className="grid gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Feedback type</span>
                <select value={feedbackType} onChange={(event) => setFeedbackType(event.target.value)} className={`${FIELD} text-center`}>
                  {['Routine correction', 'Feature idea', 'Other feedback'].map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              {distinctClasses.length > 0 && (
                <label className="grid gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Related class (optional)</span>
                  <span className="relative">
                    <select value={feedbackClass} onChange={(event) => setFeedbackClass(event.target.value)} className={`${FIELD} appearance-none pr-8 text-center`}>
                      <option value="">Select a class</option>
                      {distinctClasses.map((item) => <option key={`${item.courseCode}|${item.subSection ?? ''}`} value={`${item.courseCode}${item.subSection ? ` ${item.subSection}` : ''}`}>{item.courseCode}{item.subSection ? ` · ${item.subSection}` : ''}</option>)}
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                  </span>
                </label>
              )}
              <label className="grid gap-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Details</span>
                <textarea required value={feedbackDetails} onChange={(event) => setFeedbackDetails(event.target.value.slice(0, 500))} rows={3} maxLength={500} placeholder="What should be corrected or added?" className={`${FIELD} resize-y`} />
              </label>
              <button type="submit" className={`ios-pressable ios-active flex min-h-11 w-full items-center justify-center gap-2 rounded-full py-2.5 text-[13px] font-semibold ${FOCUS}`}>
                <Share2 className="size-4" /> Share feedback
              </button>
              {feedbackStatus && <p role="status" className="text-[12px] text-slate-500 dark:text-slate-400">{feedbackStatus}</p>}
            </form>
          </section>
        </div>
      </div>
    </div>
  )
})

