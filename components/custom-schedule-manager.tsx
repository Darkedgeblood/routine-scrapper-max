'use client'

import { useState } from 'react'
import { CalendarClock, Eye, LogIn, Pencil, Plus, Repeat, Trash2 } from 'lucide-react'

import { RetakeForm } from '@/components/retake-form'
import type { RoutineItem } from '@/lib/routine-data'
import { ROUTINE_END_LABEL } from '@/lib/routine-validity'
import {
  shortDayFromFull,
  type ClassMove,
  type CustomRetake,
  type RetakeDraft,
} from '@/lib/custom-schedule'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:focus-visible:ring-[#0A84FF]/60'
const ROW = 'rounded-2xl bg-black/[0.03] p-3 dark:bg-white/[0.05]'
const QUIET_BUTTON = `ios-pressable flex min-h-9 items-center gap-1.5 rounded-full bg-black/5 px-3 text-[12px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300 ${FOCUS}`
const DANGER_BUTTON = `ios-pressable flex min-h-9 items-center gap-1.5 rounded-full bg-[#FF3B30]/10 px-3 text-[12px] font-semibold text-[#FF3B30] dark:bg-[#FF453A]/15 dark:text-[#FF453A] ${FOCUS}`

function dateLabel(key: string) {
  const date = new Date(`${key}T12:00:00`)
  if (Number.isNaN(date.getTime())) return key
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export function CustomScheduleManager({
  signedIn,
  onOpenAccount,
  classes,
  retakes,
  moves,
  hiddenCourses,
  routineEnded,
  busy,
  error,
  onClearError,
  onAddRetake,
  onUpdateRetake,
  onRemoveRetake,
  onRemoveMove,
  onToggleHidden,
}: {
  signedIn: boolean
  onOpenAccount: () => void
  classes: RoutineItem[]
  retakes: CustomRetake[]
  moves: ClassMove[]
  hiddenCourses: string[]
  routineEnded: boolean
  busy: boolean
  error: string | null
  onClearError: () => void
  onAddRetake: (draft: RetakeDraft) => Promise<boolean>
  onUpdateRetake: (id: string, draft: RetakeDraft) => Promise<boolean>
  onRemoveRetake: (id: string) => Promise<boolean>
  onRemoveMove: (classId: string) => Promise<boolean>
  onToggleHidden: (courseCode: string) => Promise<boolean>
}) {
  const [mode, setMode] = useState<'idle' | 'new' | string>('idle')
  const [confirmingRemove, setConfirmingRemove] = useState<string | null>(null)
  const editing = mode !== 'idle' && mode !== 'new'
    ? retakes.find((retake) => retake.id === mode) ?? null
    : null

  const closeForm = () => {
    setMode('idle')
    onClearError()
  }

  const submitRetake = async (draft: RetakeDraft) => {
    const saved = mode === 'new'
      ? await onAddRetake(draft)
      : editing
        ? await onUpdateRetake(editing.id, draft)
        : false
    if (saved) closeForm()
  }

  const removeRetake = async (id: string) => {
    const removed = await onRemoveRetake(id)
    setConfirmingRemove(null)
    if (removed) {
      if (mode === id) closeForm()
    }
  }

  const className = (id: string) => classes.find((item) => item.id === id)

  return (
    <section className="settings-group mt-3 rounded-2xl p-3.5">
      <div className="flex items-start gap-2.5">
        <Repeat className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[14px] font-semibold">My retakes &amp; changes</h3>
          <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">
            Add retake classes, move a class for one date, or mark a regular class as not attending. Everything here stays private to your account.
          </p>
        </div>
      </div>

      {routineEnded && (
        <p className="mt-3 rounded-xl bg-amber-400/15 px-3 py-2 text-[12px] text-amber-800 dark:bg-amber-300/10 dark:text-amber-200">
          The published routine ended on {ROUTINE_END_LABEL}. Saved retakes, moves and hidden classes stay here but do not appear on the timetable until the next routine is published.
        </p>
      )}

      {!signedIn ? (
        <div className="mt-3">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">
            Sign in with your university email to save retakes and one-date class moves to your account.
          </p>
          <button type="button" onClick={onOpenAccount} className={`ios-pressable ios-active mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-full py-2.5 text-[13px] font-semibold ${FOCUS}`}>
            <LogIn className="size-4" /> Sign in
          </button>
        </div>
      ) : (
        <>
          {mode === 'idle' ? (
            <button
              type="button"
              onClick={() => { setMode('new'); onClearError() }}
              className={`ios-pressable ios-active mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full py-2.5 text-[13px] font-semibold ${FOCUS}`}
            >
              <Plus className="size-4" /> Add a retake class
            </button>
          ) : (
            <div className="mt-3">
              <RetakeForm
                key={mode === 'new' ? 'new' : editing?.id ?? mode}
                retake={editing ?? undefined}
                submitLabel={mode === 'new' ? 'Add retake' : 'Save retake'}
                busy={busy}
                onSubmit={submitRetake}
                onCancel={closeForm}
              />
            </div>
          )}

          {error && <p role="alert" className="mt-2 text-[12px] font-medium text-[#FF3B30] dark:text-[#FF453A]">{error}</p>}

          <div className="mt-4 grid gap-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">Retakes · {retakes.length}</h4>
            {retakes.length === 0 && <p className="text-[12px] text-slate-500 dark:text-slate-400">No retake classes yet.</p>}
            {retakes.map((retake) => (
              <div key={retake.id} className={ROW}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold">{retake.courseCode}</p>
                      <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:bg-amber-300/15 dark:text-amber-300">Retake</span>
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-slate-500 dark:text-slate-400">{retake.courseTitle}</p>
                    <p className="mt-1 text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
                      {shortDayFromFull(retake.day) ?? retake.day} · {retake.startTime} – {retake.endTime}
                      {retake.room ? ` · ${retake.room}` : ''}
                      {retake.teacher ? ` · ${retake.teacher}` : ''}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setMode(retake.id); onClearError() }} className={QUIET_BUTTON} disabled={busy}>
                    <Pencil className="size-3.5" /> Edit
                  </button>
                  {confirmingRemove === retake.id ? (
                    <>
                      <button type="button" onClick={() => setConfirmingRemove(null)} className={QUIET_BUTTON}>Keep</button>
                      <button type="button" onClick={() => void removeRetake(retake.id)} disabled={busy} className={DANGER_BUTTON}>
                        <Trash2 className="size-3.5" /> Remove
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirmingRemove(retake.id)} disabled={busy} className={DANGER_BUTTON}>
                      <Trash2 className="size-3.5" /> Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">Class moves · {moves.length}</h4>
            {moves.length === 0 && <p className="text-[12px] text-slate-500 dark:text-slate-400">No one-date class moves. Tap a class on the timetable to move it.</p>}
            {moves.map((move) => {
              const item = className(move.classId)
              return (
                <div key={move.id} className={ROW}>
                  <div className="flex items-start gap-2">
                    <CalendarClock className="mt-0.5 size-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold">{item?.courseCode ?? move.classId}</p>
                      <p className="mt-0.5 text-[12px] tabular-nums text-slate-500 dark:text-slate-400">
                        {item ? `${shortDayFromFull(item.day) ?? item.day} ${item.startTime}` : move.originalDay} → {dateLabel(move.date)} {move.startTime}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex justify-end">
                    <button type="button" onClick={() => void onRemoveMove(move.classId)} disabled={busy} className={DANGER_BUTTON}>
                      <Trash2 className="size-3.5" /> Undo move
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-4 grid gap-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">Not attending · {hiddenCourses.length}</h4>
            {hiddenCourses.length === 0 && <p className="text-[12px] text-slate-500 dark:text-slate-400">No regular classes hidden. Tap a class to dim it if you attend a retake instead.</p>}
            {hiddenCourses.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {hiddenCourses.map((code) => (
                  <button key={code} type="button" onClick={() => void onToggleHidden(code)} disabled={busy} className={`${QUIET_BUTTON} disabled:opacity-50`}>
                    <Eye className="size-3.5" /> {code} · show again
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
