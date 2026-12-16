'use client'

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react'

import {
  clampDayDrag,
  dayIndexAtOffset,
  isHorizontalDayDrag,
  isOwnDayCaptureLoss,
  needsExplicitPointerCapture,
} from '@/lib/day-drag'
import { createLiquidHighlight } from '@/lib/liquid-nav'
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
  startLeft: number
  highlightWidth: number
  offset: number
  active: boolean
}

type SlotGeometry = {
  left: number
  width: number
  tabWidth: number
}

export const DayTabBar = memo(function DayTabBar({ tabDay, onSelectDay, weekDates, weekCounts, pendingByDate, todayDay }: DayTabBarProps) {
  const barRef = useRef<HTMLDivElement>(null)
  const highlightRef = useRef<HTMLSpanElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const suppressClickRef = useRef(false)
  const positionedRef = useRef(false)
  const activeIndexRef = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)

  const activeIndex = DAYS.indexOf(tabDay)
  const displayIndex = dragging && previewIndex !== null ? previewIndex : activeIndex

  const paint = useCallback((left: number, width: number, squash: number) => {
    const highlight = highlightRef.current
    if (!highlight) return
    highlight.style.width = `${width}px`
    highlight.style.transform = `translate3d(${left}px, 0, 0) scaleY(${squash})`
  }, [])

  const highlight = useMemo(() => createLiquidHighlight({ paint }), [paint])

  const measureSlot = useCallback((index: number): SlotGeometry | null => {
    const bar = barRef.current
    const button = bar?.querySelectorAll<HTMLButtonElement>('button[data-day]')[index]
    if (!bar || !button) return null
    const barRect = bar.getBoundingClientRect()
    const rect = button.getBoundingClientRect()
    if (rect.width <= 0) return null
    const border = Number.parseFloat(getComputedStyle(bar).borderLeftWidth) || 0
    return {
      left: rect.left - barRect.left - border,
      width: rect.width,
      tabWidth: rect.width,
    }
  }, [])

  const prefersReducedMotion = useCallback(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  )

  useEffect(() => () => highlight.stop(), [highlight])

  // Rest on the selected day, and glide there with the dual-spring stretch
  // whenever the selection changes outside a drag.
  useLayoutEffect(() => {
    activeIndexRef.current = activeIndex
    if (dragRef.current) return
    const slot = measureSlot(activeIndex)
    if (!slot) return
    if (!positionedRef.current) {
      positionedRef.current = true
      highlight.snap(slot.left, slot.width)
      return
    }
    if (prefersReducedMotion()) highlight.snap(slot.left, slot.width)
    else highlight.moveTo(slot.left, slot.width)
  }, [activeIndex, measureSlot, highlight, prefersReducedMotion])

  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (dragRef.current) return
      const slot = measureSlot(activeIndexRef.current)
      if (!slot) return
      positionedRef.current = true
      highlight.snap(slot.left, slot.width)
    })
    observer.observe(bar)
    return () => observer.disconnect()
  }, [measureSlot, highlight])

  const endDrag = (state: DragState, commit: boolean) => {
    dragRef.current = null
    if (!state.active) return

    const targetIndex = commit
      ? dayIndexAtOffset(state.startIndex, state.offset, state.tabWidth, DAYS.length)
      : state.startIndex

    setDragging(false)
    setPreviewIndex(null)

    if (targetIndex !== state.startIndex) {
      // The selection effect springs the highlight from under the finger to the
      // day it landed on, so the trailing edge stretches across the gap.
      onSelectDay(DAYS[targetIndex])
      return
    }

    highlight.moveTo(state.startLeft, state.highlightWidth)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const slot = measureSlot(activeIndex)
    if (!slot || slot.tabWidth <= 0) return
    suppressClickRef.current = false
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startIndex: activeIndex,
      tabWidth: slot.tabWidth,
      startLeft: slot.left,
      highlightWidth: slot.width,
      offset: 0,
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
      highlight.hold(state.startLeft, state.highlightWidth)
      setDragging(true)
    }

    if (event.cancelable) event.preventDefault()
    const offset = clampDayDrag(dx, state.startIndex, state.tabWidth, DAYS.length)
    state.offset = offset
    highlight.hold(state.startLeft + offset, state.highlightWidth)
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
      <div className="mx-auto max-w-3xl px-5 pb-[calc(10px+env(safe-area-inset-bottom))]">
        <div
          ref={barRef}
          className={`liquid-nav relative flex select-none items-center rounded-full p-1 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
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
            ref={highlightRef}
            aria-hidden="true"
            data-liquid-highlight="true"
            className="liquid-highlight pointer-events-none absolute inset-y-2 left-0 rounded-xl bg-black/5 dark:bg-white/10"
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
              <button key={day} type="button" data-day={day} onClick={(event) => {
                if (suppressClickRef.current && event.detail > 0) {
                  suppressClickRef.current = false
                  return
                }
                onSelectDay(day)
              }} aria-label={`${day}${weekDates ? ` ${weekDates[index].getDate()}` : ''}${count > 0 ? `, ${count} class${count === 1 ? '' : 'es'}` : ''}${hasDueReminder ? ', reminder due' : ''}`} aria-current={isToday ? 'date' : undefined} aria-pressed={active} className="liquid-nav-item relative z-10 flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:focus-visible:ring-[#0A84FF]/60">
                <span className={`whitespace-nowrap text-[13px] font-bold leading-none tabular-nums transition-colors duration-200 ${isToday ? 'font-extrabold' : ''} ${dateColor}`}>{weekDates ? weekDates[index].getDate() : '·'}</span>
                <span className={`flex items-center gap-1 whitespace-nowrap text-[9px] font-semibold uppercase leading-none tracking-[0.06em] transition-colors duration-200 ${visualActive ? IOS_BLUE : 'text-slate-400 dark:text-slate-500'}`}>
                  {day}
                  {isToday && <span aria-label="Today" className={`size-1 shrink-0 rounded-full ${IOS_BLUE}`} />}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
})
