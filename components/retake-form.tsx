'use client'

import { useState } from 'react'

import { FULL_DAY_VALUES, toTimeInput, type CustomRetake, type RetakeDraft } from '@/lib/custom-schedule'

const FIELD =
  'settings-field w-full text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:focus-visible:ring-[#0A84FF]/60'

const initialState = (retake?: CustomRetake, initial?: Partial<RetakeDraft>): RetakeDraft => ({
  courseCode: retake?.courseCode ?? initial?.courseCode ?? '',
  courseTitle: retake?.courseTitle ?? initial?.courseTitle ?? '',
  day: retake?.day ?? initial?.day ?? 'Saturday',
  startTime: retake ? toTimeInput(retake.startMinutes) : initial?.startTime ?? '09:00',
  endTime: retake ? toTimeInput(retake.endMinutes) : initial?.endTime ?? '10:30',
  teacher: retake?.teacher ?? initial?.teacher ?? '',
  room: retake?.room ?? initial?.room ?? '',
})

export function RetakeForm({
  retake,
  initial,
  submitLabel,
  busy = false,
  onSubmit,
  onCancel,
}: {
  retake?: CustomRetake
  initial?: Partial<RetakeDraft>
  submitLabel: string
  busy?: boolean
  onSubmit: (draft: RetakeDraft) => void | Promise<void>
  onCancel?: () => void
}) {
  const [draft, setDraft] = useState<RetakeDraft>(() => initialState(retake, initial))
  const update = (patch: Partial<RetakeDraft>) => setDraft((current) => ({ ...current, ...patch }))

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    void onSubmit({
      ...draft,
      courseCode: draft.courseCode.trim().toUpperCase(),
      courseTitle: draft.courseTitle.trim(),
      teacher: draft.teacher.trim(),
      room: draft.room.trim(),
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-2.5">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-2.5">
        <label className="grid min-w-0 gap-1">
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Course code</span>
          <input
            type="text"
            value={draft.courseCode}
            maxLength={12}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => update({ courseCode: event.target.value })}
            placeholder="MAT211"
            className={FIELD}
            required
          />
        </label>
        <label className="grid min-w-0 gap-1">
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Course name</span>
          <input
            type="text"
            value={draft.courseTitle}
            maxLength={60}
            autoComplete="off"
            onChange={(event) => update({ courseTitle: event.target.value })}
            placeholder="Calculus II"
            className={FIELD}
          />
        </label>
      </div>

      <label className="grid gap-1">
        <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Day</span>
        <select value={draft.day} onChange={(event) => update({ day: event.target.value })} className={FIELD}>
          {FULL_DAY_VALUES.map((day) => <option key={day} value={day}>{day}</option>)}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="grid min-w-0 gap-1">
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Starts</span>
          <input type="time" value={draft.startTime} step={300} onChange={(event) => update({ startTime: event.target.value })} className={FIELD} required />
        </label>
        <label className="grid min-w-0 gap-1">
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Ends</span>
          <input type="time" value={draft.endTime} step={300} onChange={(event) => update({ endTime: event.target.value })} className={FIELD} required />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="grid min-w-0 gap-1">
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Teacher <span className="font-normal text-slate-400 dark:text-slate-500">(optional)</span></span>
          <input
            type="text"
            value={draft.teacher}
            maxLength={40}
            autoComplete="off"
            onChange={(event) => update({ teacher: event.target.value })}
            placeholder="e.g. MSU"
            className={FIELD}
          />
        </label>
        <label className="grid min-w-0 gap-1">
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Room <span className="font-normal text-slate-400 dark:text-slate-500">(optional)</span></span>
          <input
            type="text"
            value={draft.room}
            maxLength={40}
            autoComplete="off"
            onChange={(event) => update({ room: event.target.value })}
            placeholder="KT-201"
            className={FIELD}
          />
        </label>
      </div>

      <div className="mt-1 flex gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="ios-pressable min-h-11 flex-1 rounded-full bg-black/5 py-2.5 text-[14px] font-semibold text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:bg-white/10 dark:text-slate-300"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={busy}
          className="ios-pressable ios-active min-h-11 flex-1 rounded-full py-2.5 text-[14px] font-semibold disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60"
        >
          {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
