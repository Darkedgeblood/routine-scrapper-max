'use client'

import { useEffect, useState } from 'react'
import { CalendarClock, Eye, EyeOff, LogIn, MapPin, Pencil, Repeat, Trash2, Users, X } from 'lucide-react'

import { RetakeForm } from '@/components/retake-form'
import { useSheetMotion } from '@/components/sheet-motion'
import {
  toTimeInput,
  type ClassMove,
  type CustomRetake,
  type MoveDraft,
  type RetakeDraft,
  type ScheduledClass,
} from '@/lib/custom-schedule'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:focus-visible:ring-[#0A84FF]/60'
const ACTION = `ios-pressable flex min-h-11 w-full items-center gap-2.5 rounded-2xl bg-black/[0.04] px-3.5 py-2.5 text-left text-[14px] font-semibold text-slate-700 dark:bg-white/[0.06] dark:text-slate-200 ${FOCUS}`
const FIELD =
  'settings-field w-full text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:focus-visible:ring-[#0A84FF]/60'

type Mode = 'menu' | 'move' | 'add-retake' | 'edit-retake'

export function ClassActionsSheet({
  open,
  onClose,
  item,
  retake,
  move,
  selectedDateKey,
  weekDates,
  signedIn,
  hidden,
  busy,
  error,
  onClearError,
  onOpenAccount,
  onSaveMove,
  onUndoMove,
  onToggleHidden,
  onAddRetake,
  onUpdateRetake,
  onRemoveRetake,
}: {
  open: boolean
  onClose: () => void
  item: ScheduledClass | null
  retake: CustomRetake | null
  move: ClassMove | null
  selectedDateKey: string | null
  weekDates: { key: string; label: string }[]
  signedIn: boolean
  hidden: boolean
  busy: boolean
  error: string | null
  onClearError: () => void
  onOpenAccount: () => void
  onSaveMove: (item: ScheduledClass, draft: MoveDraft) => Promise<boolean>
  onUndoMove: (classId: string) => Promise<boolean>
  onToggleHidden: (courseCode: string) => Promise<boolean>
  onAddRetake: (draft: RetakeDraft) => Promise<boolean>
  onUpdateRetake: (id: string, draft: RetakeDraft) => Promise<boolean>
  onRemoveRetake: (id: string) => Promise<boolean>
}) {
  const sheet = useSheetMotion(open, onClose)
  const [mode, setMode] = useState<Mode>('menu')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [moveDate, setMoveDate] = useState('')
  const [moveStart, setMoveStart] = useState('09:00')
  const [moveEnd, setMoveEnd] = useState('10:30')

  useEffect(() => {
    if (!open) return
    setMode('menu')
    setConfirmRemove(false)
    onClearError()
  }, [open, item?.id, onClearError])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (mode !== 'menu') {
        setMode('menu')
        setConfirmRemove(false)
        onClearError()
      } else {
        sheet.close()
      }
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, mode, sheet.close, onClearError])

  if (!sheet.mounted || !item) return null

  const isCustomRetake = !!retake
  const canHide = !isCustomRetake && !!item.section && item.section !== ''
  const fromLabel = move
    ? `${item.movedFromDay ?? move.originalDay} · ${item.movedFromTime ?? move.startTime}`
    : ''

  const openMoveForm = () => {
    setMoveDate(move?.date ?? selectedDateKey ?? weekDates[0]?.key ?? '')
    setMoveStart(toTimeInput(move?.startMinutes ?? item.startMinutes))
    setMoveEnd(toTimeInput(move?.endMinutes ?? item.endMinutes))
    setMode('move')
    onClearError()
  }

  const submitMove = async () => {
    const saved = await onSaveMove(item, { date: moveDate, startTime: moveStart, endTime: moveEnd })
    if (saved) sheet.close()
  }

  const submitRetake = async (draft: RetakeDraft) => {
    const saved = retake ? await onUpdateRetake(retake.id, draft) : await onAddRetake(draft)
    if (saved) sheet.close()
  }

  const removeRetake = async () => {
    if (!retake) return
    const removed = await onRemoveRetake(retake.id)
    if (removed) sheet.close()
  }

  const title = mode === 'move'
    ? 'Move class'
    : mode === 'add-retake'
      ? 'Add a retake'
      : mode === 'edit-retake'
        ? 'Edit retake'
        : item.courseCode

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" {...sheet.rootProps}>
      <button type="button" aria-label="Close class actions" className="sheet-backdrop absolute inset-0 bg-black/50" onClick={sheet.close} />
      <div
        ref={sheet.panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Actions for ${item.courseCode}`}
        className="sheet-surface settings-sheet relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] sm:rounded-3xl"
      >
        <div className="sheet-drag-handle flex h-7 shrink-0 items-center justify-center sm:hidden" {...sheet.dragHandleProps} aria-hidden="true">
          <span className="sheet-grabber" />
        </div>
        <div className="flex touch-none select-none items-center justify-between gap-3 px-5 pb-3 pt-1 sm:pt-5" {...sheet.dragHandleProps}>
          <div className="min-w-0">
            <h2 className="truncate text-[20px] font-bold tracking-tight">{title}</h2>
            {mode === 'menu' ? (
              <p className="mt-0.5 truncate text-[13px] text-slate-500 dark:text-slate-400">
                {item.startTime} – {item.endTime} · {item.day}
              </p>
            ) : (
              <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">
                {mode === 'move' ? 'Choose a new date and time for this week' : 'Saved to your account only'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={sheet.close}
            aria-label="Close"
            className={`ios-pressable flex size-11 shrink-0 items-center justify-center rounded-full bg-black/5 text-slate-500 dark:bg-white/10 dark:text-slate-300 ${FOCUS}`}
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="sheet-scrollbar-hidden min-h-0 overflow-y-auto overscroll-contain px-5 pb-[calc(28px+env(safe-area-inset-bottom))]">
          {mode === 'menu' && (
            <>
              <div className="mt-1 rounded-2xl bg-black/[0.03] p-3.5 dark:bg-white/[0.05]">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[15px] font-semibold">{item.courseCode}</h3>
                  {isCustomRetake && (
                    <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:bg-amber-300/15 dark:text-amber-300">
                      Retake
                    </span>
                  )}
                  {move && (
                    <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:bg-amber-300/15 dark:text-amber-300">
                      Moved
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">{item.courseTitle}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-400 dark:text-slate-500">
                  {item.room && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" /> {item.room}</span>}
                  {item.teacher && <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" /> {item.teacher}</span>}
                </div>
                {move && (
                  <p className="mt-2 text-[12px] font-medium text-amber-700 dark:text-amber-300">
                    Moved from {fromLabel} — applies to this date only
                  </p>
                )}
              </div>

              {!signedIn ? (
                <div className="mt-4">
                  <p className="text-[13px] text-slate-500 dark:text-slate-400">
                    Sign in with your university email to move a class or add a retake. Changes stay private to your account.
                  </p>
                  <button
                    type="button"
                    onClick={() => { sheet.close(); onOpenAccount() }}
                    className={`ios-pressable ios-active mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full py-2.5 text-[14px] font-semibold ${FOCUS}`}
                  >
                    <LogIn className="size-4" /> Sign in
                  </button>
                </div>
              ) : (
                <div className="mt-3 grid gap-2">
                  {isCustomRetake ? (
                    <>
                      <button type="button" onClick={() => { setMode('edit-retake'); onClearError() }} className={ACTION}>
                        <Pencil className="size-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" /> Edit this retake
                      </button>
                      {confirmRemove ? (
                        <div className="rim-inset rounded-2xl p-3">
                          <p className="text-[13px] font-medium">Remove {item.courseCode} from your retakes?</p>
                          <div className="mt-2 flex gap-2">
                            <button type="button" onClick={() => setConfirmRemove(false)} className="ios-pressable min-h-10 flex-1 rounded-full bg-black/5 py-2 text-[13px] font-semibold dark:bg-white/10">Keep it</button>
                            <button type="button" onClick={() => void removeRetake()} disabled={busy} className="ios-pressable min-h-10 flex-1 rounded-full bg-[#FF3B30] py-2 text-[13px] font-semibold text-white disabled:opacity-50">Remove</button>
                          </div>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setConfirmRemove(true)} className={`${ACTION} text-[#FF3B30] dark:text-[#FF453A]`}>
                          <Trash2 className="size-4 shrink-0" /> Remove this retake
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={openMoveForm} className={ACTION}>
                        <CalendarClock className="size-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
                        {move ? 'Change this move' : 'Move this class'}
                      </button>
                      <button type="button" onClick={() => { setMode('add-retake'); onClearError() }} className={ACTION}>
                        <Repeat className="size-4 shrink-0 text-amber-600 dark:text-amber-300" /> Add a retake for this course
                      </button>
                      {canHide && (
                        <button type="button" onClick={() => void onToggleHidden(item.courseCode)} disabled={busy} className={ACTION}>
                          {hidden ? <Eye className="size-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" /> : <EyeOff className="size-4 shrink-0 text-slate-500 dark:text-slate-400" />}
                          {hidden ? 'Show my section class again' : 'I’m not attending my section class'}
                        </button>
                      )}
                      {move && (
                        <button type="button" onClick={() => { void onUndoMove(item.id).then((done) => { if (done) sheet.close() }) }} disabled={busy} className={`${ACTION} text-[#FF3B30] dark:text-[#FF453A] disabled:opacity-50`}>
                          <Trash2 className="size-4 shrink-0" /> Undo this move
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {error && <p role="alert" className="mt-3 text-[12px] font-medium text-[#FF3B30] dark:text-[#FF453A]">{error}</p>}
            </>
          )}

          {mode === 'move' && (
            <div className="mt-1 grid gap-3">
              <label className="grid gap-1">
                <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">New date (this week)</span>
                <select value={moveDate} onChange={(event) => setMoveDate(event.target.value)} className={FIELD}>
                  {weekDates.map((date) => <option key={date.key} value={date.key}>{date.label}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="grid min-w-0 gap-1">
                  <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Starts</span>
                  <input type="time" step={300} value={moveStart} onChange={(event) => setMoveStart(event.target.value)} className={FIELD} />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Ends</span>
                  <input type="time" step={300} value={moveEnd} onChange={(event) => setMoveEnd(event.target.value)} className={FIELD} />
                </label>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                This move applies to the chosen date only. Your weekly routine stays unchanged.
              </p>
              {error && <p role="alert" className="text-[12px] font-medium text-[#FF3B30] dark:text-[#FF453A]">{error}</p>}
              <div className="mt-1 flex gap-2">
                <button type="button" onClick={() => { setMode('menu'); onClearError() }} className="ios-pressable min-h-11 flex-1 rounded-full bg-black/5 py-2.5 text-[14px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">Back</button>
                <button type="button" onClick={() => void submitMove()} disabled={busy || !moveDate} className="ios-pressable ios-active min-h-11 flex-1 rounded-full py-2.5 text-[14px] font-semibold disabled:opacity-40">
                  {busy ? 'Saving…' : 'Save move'}
                </button>
              </div>
            </div>
          )}

          {(mode === 'add-retake' || mode === 'edit-retake') && (
            <div className="mt-1">
              <RetakeForm
                key={`${mode}-${item.id}`}
                retake={mode === 'edit-retake' ? retake ?? undefined : undefined}
                initial={mode === 'add-retake' ? {
                  courseCode: item.isRetake ? '' : item.courseCode,
                  courseTitle: item.isRetake ? '' : item.courseTitle,
                  day: item.day,
                  startTime: toTimeInput(item.startMinutes),
                  endTime: toTimeInput(item.endMinutes),
                  teacher: item.isRetake ? '' : item.teacher,
                  room: item.isRetake ? '' : item.room,
                } : undefined}
                submitLabel={mode === 'edit-retake' ? 'Save retake' : 'Add retake'}
                busy={busy}
                onSubmit={submitRetake}
                onCancel={() => { setMode('menu'); onClearError() }}
              />
              {error && <p role="alert" className="mt-2 text-[12px] font-medium text-[#FF3B30] dark:text-[#FF453A]">{error}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
