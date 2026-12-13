'use client'

import { memo, useEffect, useRef, useState, type PointerEvent } from 'react'

import {
  clampDayDrag,
  dayIndexAtOffset,
  isHorizontalDayDrag,
  isOwnDayCaptureLoss,
  needsExplicitPointerCapture,
  residualDayDragOffset,
} from '@/lib/day-drag'
import { DAYS } from '@/lib/routine-data'
import { toDateKey, type Reminder } from '@/lib/reminders'
import type { RoutineDay } from '@/lib/routine-view'

const IOS_BLUE = 'text-[#007AFF] dark:text-[#0A84FF]'

type DayTabBarProps = {
  tabDay: RoutineDay
  onSelectDay: (day: RoutineDay) => void
  weekDates: Date[] | null
  weekCounts: Record<RoutineDay, number>
  pendingByDate: Record<string, Reminder[]>
  todayDay: RoutineDay | null
}

type DragState = {
  pointerId: number
  startX: number
  startY: number
  startIndex: number
  tabWidth: number
  active: boolean
}

export const DayTabBar = memo(function DayTabBar({ tabDay, onSelectDay, weekDates, weekCounts, pendingByDate, todayDay }: DayTabBarProps) {
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const dragOffsetRef = useRef(0)
  const suppressClickRef = useRef(false)
  const settleFrameRef = useRef<number | null>(null)
  const [dragOffset, setDragOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)

  const activeIndex = DAYS.indexOf(tabDay)
  const displayIndex = dragging && previewIndex !== null ? previewIndex : activeIndex

  useEffect(() => () => {
    if (settleFrameRef.current !== null) cancelAnimationFrame(settleFrameRef.current)
  }, [])

  const updateOffset = (value: number) => {
    dragOffsetRef.current = value
    setDragOffset(value)
  }

  const endDrag = (state: DragState, commit: boolean) => {
    dragRef.current = null
    if (!state.active) return

    const offset = dragOffsetRef.current
    const targetIndex = commit
      ? dayIndexAtOffset(state.startIndex, offset, state.tabWidth, DAYS.length)
      : state.startIndex

    if (settleFrameRef.current !== null) cancelAnimationFrame(settleFrameRef.current)
    // Compensate for the index change so the pill stays under the finger for a
    // frame, then let the CSS transition glide it into the nearest slot.
    updateOffset(residualDayDragOffset(state.startIndex, targetIndex, offset, state.tabWidth))
    setDragging(false)
    setPreviewIndex(null)
    if (targetIndex !== state.startIndex) onSelectDay(DAYS[targetIndex])
    settleFrameRef.current = requestAnimationFrame(() => {
      settleFrameRef.current = null
      updateOffset(0)
    })
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const tabWidth = indicatorRef.current?.getBoundingClientRect().width ?? 0
    if (tabWidth <= 0) return
    suppressClickRef.current = false
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startIndex: activeIndex,
      tabWidth,
      active: false,
    }
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current
    if (!state || state.pointerId !== event.pointerId) return

    const dx = event.clientX - state.startX
    if (!state.active) {
      const dy = event.clientY - state.startY
      if (!isHorizontalDayDrag(dx, dy)) return
      state.active = true
      suppressClickRef.current = true
      // Touch keeps targeting the day button it started on, so capturing is
      // unnecessary there; forcing capture hands the pointer over mid gesture.
      if (needsExplicitPointerCapture(event.pointerType)) {
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      setDragging(true)
    }

    if (event.cancelable) event.preventDefault()
    const offset = clampDayDrag(dx, state.startIndex, state.tabWidth, DAYS.length)
    updateOffset(offset)
    setPreviewIndex(dayIndexAtOffset(state.startIndex, offset, state.tabWidth, DAYS.length))
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current
    if (!state || state.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    endDrag(state, true)
  }

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current
    if (!state || state.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    endDrag(state, false)
  }

  return (
    <nav aria-label="Select a day" className="fixed inset-x-0 bottom-0 z-40">
      <div className="mx-auto max-w-3xl px-4 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <div
          className={`ios-tabbar relative flex select-none rounded-3xl px-2 py-2 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          style={{ touchAction: 'pan-y' }}
          data-dragging={dragging ? 'true' : undefined}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={(event) => {
            if (!isOwnDayCaptureLoss(event.target, event.currentTarget)) return
            const state = dragRef.current
            if (state && state.pointerId === event.pointerId && state.active) endDrag(state, true)
          }}
          onDragStart={(event) => event.preventDefault()}
        >
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className="ios-tab-indicator pointer-events-none absolute bottom-2 left-2 top-2 rounded-2xl bg-black/5 dark:bg-white/10"
            style={{
              width: `calc((100% - 16px) / ${DAYS.length})`,
              transform: `translateX(calc(${activeIndex * 100}% + ${dragOffset}px))`,
              transition: dragging ? 'none' : undefined,
            }}
          />
          {DAYS.map((day, index) => {
            const isToday = day === todayDay
            const active = tabDay === day
            const visualActive = index === displayIndex
            const count = weekCounts[day]
            const hasDueReminder = weekDates ? (pendingByDate[toDateKey(weekDates[index])]?.length ?? 0) > 0 : false
            const dateColor = hasDueReminder
              ? 'text-[#FF3B30] dark:text-[#FF453A]'
              : visualActive ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'
            return (
              <button key={day} type="button" onClick={(event) => {
                if (suppressClickRef.current && event.detail > 0) {
                  suppressClickRef.current = false
                  return
                }
                onSelectDay(day)
              }} aria-label={`${day}${weekDates ? ` ${weekDates[index].getDate()}` : ''}${hasDueReminder ? ', reminder due' : ''}`} aria-current={isToday ? 'date' : undefined} aria-pressed={active} className="ios-pressable relative z-10 flex min-h-11 flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:focus-visible:ring-[#0A84FF]/60">
                <span className={`text-[10px] font-semibold uppercase tracking-wide transition-colors duration-200 ${visualActive ? IOS_BLUE : 'text-slate-400 dark:text-slate-500'}`}>{day}</span>
                <span className={`tabular-nums transition-colors duration-200 ${isToday ? 'text-[14px] font-extrabold' : 'text-[14px] font-bold'} ${dateColor}`}>{weekDates ? weekDates[index].getDate() : '·'}</span>
                <span className="text-[9px] font-medium tabular-nums text-slate-400 dark:text-slate-500">{count > 0 ? `${count} class${count === 1 ? '' : 'es'}` : ' '}</span>
                {isToday && <span aria-label="Today" className={`mt-0.5 size-1 rounded-full ${IOS_BLUE}`} />}
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
})
