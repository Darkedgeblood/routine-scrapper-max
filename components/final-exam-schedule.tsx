import { GraduationCap } from 'lucide-react'

import {
  BATCH_69_FINAL_EXAMS,
  BATCH_69_FINAL_EXAM_PERIOD,
  getBatch69FinalExamList,
  type FinalExam,
} from '@/lib/exam-routine'

function dayNumber(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / 86_400_000
}

function formatExamDate(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00`)
  return {
    monthDay: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    weekday: date.toLocaleDateString('en-US', { weekday: 'short' }),
  }
}

function examStatus(todayKey: string) {
  if (todayKey < BATCH_69_FINAL_EXAM_PERIOD.start) {
    const days = dayNumber(BATCH_69_FINAL_EXAM_PERIOD.start) - dayNumber(todayKey)
    return days === 1 ? 'Starts tomorrow' : `Starts in ${days} days`
  }
  return BATCH_69_FINAL_EXAMS.some((exam) => exam.date === todayKey) ? 'Exam day' : 'In progress'
}

function ExamRow({ exam, todayKey }: { exam: FinalExam; todayKey: string }) {
  const { monthDay, weekday } = formatExamDate(exam.date)
  const isToday = exam.date === todayKey
  const isPast = exam.date < todayKey

  return (
    <li
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
        isToday
          ? 'border-[#007AFF]/40 bg-[#007AFF]/5 dark:border-[#0A84FF]/40 dark:bg-[#0A84FF]/10'
          : 'border-transparent bg-black/[0.03] dark:bg-white/[0.04]'
      } ${isPast ? 'opacity-60' : ''}`}
    >
      <div className="w-[56px] shrink-0">
        <p className="text-[13px] font-bold leading-none tabular-nums">{monthDay}</p>
        <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">{weekday}</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-[14px] font-semibold leading-tight">{exam.courseCode}</p>
          {isToday && (
            <span className="rounded-full bg-[#007AFF] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white dark:bg-[#0A84FF]">
              Today
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{exam.courseTitle}</p>
        {exam.seatAllocation && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1" aria-label={`Seat allocation for ${exam.courseCode}`}>
            <span className="rounded-md bg-[#007AFF]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#007AFF] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
              {exam.seatAllocation.instructorInitials}
            </span>
            {exam.seatAllocation.rooms.map(({ room, seats }) => (
              <span
                key={room}
                className="whitespace-nowrap rounded-md bg-black/[0.04] px-1.5 py-0.5 text-[10px] tabular-nums text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
              >
                {room} · {seats}
              </span>
            ))}
            <span className="whitespace-nowrap px-0.5 text-[10px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
              {exam.seatAllocation.totalSeats} seats
            </span>
          </div>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className="text-[12px] font-semibold tabular-nums">{exam.startTime}</p>
        <p className="mt-0.5 text-[10px] tabular-nums text-slate-400 dark:text-slate-500">{exam.endTime} · {exam.slot}</p>
      </div>
    </li>
  )
}

/** Seasonal final exam card, visible to Batch 69 until the last exam day. */
export function FinalExamSchedule({ todayKey, section }: { todayKey: string | null; section: string }) {
  if (!todayKey || todayKey > BATCH_69_FINAL_EXAM_PERIOD.end) return null
  const exams = getBatch69FinalExamList(section)
  if (exams.length === 0) return null
  const hasSeatPlan = exams.some((exam) => exam.seatAllocation)

  return (
    <section aria-labelledby="final-exam-routine-title" className="panel mt-3 rounded-3xl p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#007AFF]/10 text-[#007AFF] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]"
          aria-hidden="true"
        >
          <GraduationCap className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="final-exam-routine-title" className="text-[17px] font-bold tracking-tight">Final exam routine</h2>
            <span className="rounded-full bg-[#007AFF]/10 px-2 py-0.5 text-[10px] font-semibold text-[#007AFF] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
              {examStatus(todayKey)}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Fall 2026 · CSE Batch 69 · Slot B
          </p>
        </div>
      </div>

      <ol className="mt-3 space-y-2">
        {exams.map((exam) => (
          <ExamRow key={exam.date} exam={exam} todayKey={todayKey} />
        ))}
      </ol>

      <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
        {hasSeatPlan
          ? `Seat plan for ${section} · Fall 2026 final exams (Slot B).`
          : 'Room allocations will be announced by the department.'}
      </p>
    </section>
  )
}
