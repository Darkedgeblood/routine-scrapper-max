'use client'

import { useCallback, useEffect, useState } from 'react'

import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import {
  EMPTY_SCHEDULE,
  MAX_HIDDEN_COURSES,
  MAX_MOVES,
  MAX_RETAKES,
  buildMove,
  findMoveForClass,
  fullDayFromDateKey,
  parseTimeInput,
  RETAKES_ID_PREFIX,
  sanitizeSchedule,
  validateRetakeDraft,
  type ClassMove,
  type CustomRetake,
  type CustomSchedule,
  type MoveDraft,
  type RetakeDraft,
} from '@/lib/custom-schedule'
import type { RoutineItem } from '@/lib/routine-data'

export type CustomScheduleStatus = 'idle' | 'loading' | 'ready' | 'error'

type CustomScheduleState = {
  userId: string
  status: CustomScheduleStatus
  schedule: CustomSchedule
}

type CustomScheduleRow = {
  retakes: unknown
  moves: unknown
  hidden_courses: unknown
}

function fromRow(row: CustomScheduleRow | null): CustomSchedule {
  if (!row) return EMPTY_SCHEDULE
  return sanitizeSchedule({
    retakes: row.retakes,
    moves: row.moves,
    hiddenCourses: row.hidden_courses,
  })
}

/**
 * Loads and saves the signed-in student's retakes, one-date class moves and
 * hidden regular classes. Account-only: nothing is written for signed-out users.
 */
export function useCustomSchedule(userId: string | null) {
  const [state, setState] = useState<CustomScheduleState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const current = state?.userId === userId ? state : null
  const schedule = current?.schedule ?? EMPTY_SCHEDULE

  useEffect(() => {
    if (!userId || !isSupabaseConfigured || !supabase) {
      setState(null)
      return
    }

    let active = true
    setState((previous) => previous?.userId === userId
      ? { ...previous, status: 'loading' }
      : { userId, status: 'loading', schedule: EMPTY_SCHEDULE })

    void (async () => {
      try {
        const { data, error: loadError } = await supabase
          .from('custom_schedules')
          .select('retakes, moves, hidden_courses')
          .eq('user_id', userId)
          .maybeSingle()
        if (!active) return
        if (loadError) {
          setState({ userId, status: 'error', schedule: EMPTY_SCHEDULE })
          return
        }
        setState({ userId, status: 'ready', schedule: fromRow(data as CustomScheduleRow | null) })
      } catch {
        if (active) setState({ userId, status: 'error', schedule: EMPTY_SCHEDULE })
      }
    })()

    return () => { active = false }
  }, [userId])

  const persist = useCallback(async (next: CustomSchedule): Promise<boolean> => {
    if (!userId || !isSupabaseConfigured || !supabase) {
      setError('Sign in with your university email to change your schedule.')
      return false
    }

    const previous = schedule
    setBusy(true)
    setError(null)
    setState({ userId, status: 'ready', schedule: next })

    try {
      const { error: saveError } = await supabase
        .from('custom_schedules')
        .upsert({
          user_id: userId,
          retakes: next.retakes,
          moves: next.moves,
          hidden_courses: next.hiddenCourses,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' })

      if (saveError) {
        setState({ userId, status: 'ready', schedule: previous })
        setError('Could not save to your account. Check your connection and try again.')
        return false
      }
      return true
    } catch {
      setState({ userId, status: 'ready', schedule: previous })
      setError('Could not save to your account. Check your connection and try again.')
      return false
    } finally {
      setBusy(false)
    }
  }, [userId, schedule])

  const addRetake = useCallback(async (draft: RetakeDraft): Promise<boolean> => {
    const result = validateRetakeDraft(draft)
    if (!result.ok) {
      setError(result.error)
      return false
    }
    if (schedule.retakes.length >= MAX_RETAKES) {
      setError(`You can add up to ${MAX_RETAKES} retake classes.`)
      return false
    }
    return persist({ ...schedule, retakes: [...schedule.retakes, result.value] })
  }, [persist, schedule])

  const updateRetake = useCallback(async (id: string, draft: RetakeDraft): Promise<boolean> => {
    const existing = schedule.retakes.find((retake) => retake.id === id)
    if (!existing) return false
    const result = validateRetakeDraft(draft)
    if (!result.ok) {
      setError(result.error)
      return false
    }
    const updated: CustomRetake = { ...result.value, id: existing.id, createdAt: existing.createdAt }
    return persist({
      ...schedule,
      retakes: schedule.retakes.map((retake) => retake.id === id ? updated : retake),
    })
  }, [persist, schedule])

  const removeRetake = useCallback(async (id: string): Promise<boolean> => {
    const classId = `${RETAKES_ID_PREFIX}${id}`
    return persist({
      ...schedule,
      retakes: schedule.retakes.filter((retake) => retake.id !== id),
      moves: schedule.moves.filter((move) => move.classId !== classId),
    })
  }, [persist, schedule])

  const saveMove = useCallback(async (item: RoutineItem, draft: MoveDraft): Promise<boolean> => {
    const existing = findMoveForClass(schedule.moves, item.id)
    // Saving the class exactly where it already meets just clears an earlier move.
    if (
      fullDayFromDateKey(draft.date) === item.day &&
      parseTimeInput(draft.startTime) === item.startMinutes &&
      parseTimeInput(draft.endTime) === item.endMinutes
    ) {
      return existing
        ? persist({ ...schedule, moves: schedule.moves.filter((move) => move.classId !== item.id) })
        : true
    }
    const result = buildMove(item, draft, existing)
    if (!result.ok) {
      setError(result.error)
      return false
    }
    if (!existing && schedule.moves.length >= MAX_MOVES) {
      setError(`You can move up to ${MAX_MOVES} classes.`)
      return false
    }
    const nextMoves: ClassMove[] = existing
      ? schedule.moves.map((move) => move.classId === item.id ? result.value : move)
      : [...schedule.moves, result.value]
    return persist({ ...schedule, moves: nextMoves })
  }, [persist, schedule])

  const removeMove = useCallback(async (classId: string): Promise<boolean> => {
    return persist({
      ...schedule,
      moves: schedule.moves.filter((move) => move.classId !== classId),
    })
  }, [persist, schedule])

  const toggleHiddenCourse = useCallback(async (courseCode: string): Promise<boolean> => {
    const code = courseCode.trim().toUpperCase()
    if (!code) return false
    const hidden = schedule.hiddenCourses.includes(code)
    if (!hidden && schedule.hiddenCourses.length >= MAX_HIDDEN_COURSES) {
      setError(`You can mark up to ${MAX_HIDDEN_COURSES} classes as not attending.`)
      return false
    }
    return persist({
      ...schedule,
      hiddenCourses: hidden
        ? schedule.hiddenCourses.filter((item) => item !== code)
        : [...schedule.hiddenCourses, code],
    })
  }, [persist, schedule])

  return {
    schedule,
    retakes: schedule.retakes,
    moves: schedule.moves,
    hiddenCourses: schedule.hiddenCourses,
    status: current?.status ?? (userId ? 'loading' : 'idle'),
    busy,
    error,
    clearError: useCallback(() => setError(null), []),
    addRetake,
    updateRetake,
    removeRetake,
    saveMove,
    removeMove,
    toggleHiddenCourse,
  }
}
