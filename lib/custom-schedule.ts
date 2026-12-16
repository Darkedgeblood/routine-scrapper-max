import { DAYS, FULL_DAYS, type RoutineItem } from './routine-data.ts'

/**
 * Per-account schedule customisation:
 * - retakes: extra weekly classes the student attends (shown with the amber Retake badge)
 * - moves: one-date changes to a class (new day/time), visible only in the current week
 * - hiddenCourses: regular section classes the student is not attending
 */
export const MAX_RETAKES = 20
export const MAX_MOVES = 40
export const MAX_HIDDEN_COURSES = 30
export const MAX_COURSE_CODE = 12
export const MAX_COURSE_TITLE = 60
export const MAX_TEACHER = 40
export const MAX_ROOM = 40
export const RETAKES_ID_PREFIX = 'custom-retake-'

export type CustomRetake = {
  id: string
  courseCode: string
  courseTitle: string
  day: string
  startTime: string
  endTime: string
  startMinutes: number
  endMinutes: number
  teacher: string
  room: string
  createdAt: string
}

export type ClassMove = {
  id: string
  classId: string
  /** Target calendar date, `YYYY-MM-DD`. There is at most one move per class. */
  date: string
  startTime: string
  endTime: string
  startMinutes: number
  endMinutes: number
  originalDay: string
  createdAt: string
}

export type CustomSchedule = {
  retakes: CustomRetake[]
  moves: ClassMove[]
  hiddenCourses: string[]
}

export type ScheduledClass = RoutineItem & {
  moveId?: string
  movedFromDay?: string
  movedFromTime?: string
}

export type RetakeDraft = {
  courseCode: string
  courseTitle: string
  day: string
  startTime: string
  endTime: string
  teacher: string
  room: string
}

export type MoveDraft = {
  date: string
  startTime: string
  endTime: string
}

export type DraftResult<T> = { ok: true; value: T } | { ok: false; error: string }

export const FULL_DAY_VALUES: string[] = DAYS.map((day) => FULL_DAYS[day])
export const EMPTY_SCHEDULE: CustomSchedule = { retakes: [], moves: [], hiddenCourses: [] }

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const TIME_INPUT = /^([01]\d|2[0-3]):([0-5]\d)$/

export function parseTimeInput(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const match = TIME_INPUT.exec(value.trim())
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

/** `HH:MM` for a native time input. */
export function toTimeInput(minutes: number): string {
  const safe = Math.max(0, Math.min(1439, Math.trunc(minutes)))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

/** `08:30 AM` — the label format used by the routine data. */
export function formatMinutesAsTime(minutes: number): string {
  const safe = Math.max(0, Math.min(1439, Math.trunc(minutes)))
  const hours24 = Math.floor(safe / 60)
  const suffix = hours24 >= 12 ? 'PM' : 'AM'
  const hours12 = hours24 % 12 || 12
  return `${String(hours12).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')} ${suffix}`
}

export function fullDayFromDateKey(dateKey: string): string | null {
  if (!DATE_KEY.test(dateKey)) return null
  const date = new Date(`${dateKey}T12:00:00`)
  if (Number.isNaN(date.getTime())) return null
  // FULL_DAYS starts at Saturday: Sat -> 0, Sun -> 1, ... Thu -> 5, Fri -> off-app.
  return Object.values(FULL_DAYS)[(date.getDay() + 1) % 7] ?? null
}

/** `Saturday` -> `Sat`; the reverse lookup used by the day tabs. */
export function shortDayFromFull(day: string): string | null {
  const match = Object.entries(FULL_DAYS).find(([, full]) => full === day)
  return match ? match[0] : null
}

export function toRetakeItem(retake: CustomRetake): RoutineItem {
  return {
    id: `${RETAKES_ID_PREFIX}${retake.id}`,
    day: retake.day,
    startTime: retake.startTime,
    endTime: retake.endTime,
    startMinutes: retake.startMinutes,
    endMinutes: retake.endMinutes,
    courseCode: retake.courseCode,
    courseTitle: retake.courseTitle,
    room: retake.room,
    teacher: retake.teacher,
    section: '',
    subSection: null,
    isRetake: true,
  }
}

export function isHiddenRegular(item: RoutineItem, hiddenCourses: readonly string[]): boolean {
  return !item.isRetake && hiddenCourses.includes(item.courseCode)
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function positiveMinutes(value: unknown, fallbackLabel: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const minutes = Math.trunc(value)
    return minutes >= 0 && minutes <= 1439 ? minutes : null
  }
  const parsed = parseTimeInput(fallbackLabel)
  return parsed !== null && parsed >= 0 && parsed <= 1439 ? parsed : null
}

function newId(prefix: string): string {
  const uuid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${uuid}`
}

function isoOrNow(value: unknown): string {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) return new Date(value).toISOString()
  return new Date().toISOString()
}

export function sanitizeRetake(value: unknown): CustomRetake | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  const day = text(raw.day, 12)
  if (!FULL_DAY_VALUES.includes(day)) return null

  const startMinutes = positiveMinutes(raw.startMinutes, raw.startTime)
  const endMinutes = positiveMinutes(raw.endMinutes, raw.endTime)
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return null

  const courseCode = text(raw.courseCode, MAX_COURSE_CODE).toUpperCase()
  if (!courseCode) return null

  return {
    id: text(raw.id, 64) || newId('retake'),
    courseCode,
    courseTitle: text(raw.courseTitle, MAX_COURSE_TITLE) || courseCode,
    day,
    startTime: formatMinutesAsTime(startMinutes),
    endTime: formatMinutesAsTime(endMinutes),
    startMinutes,
    endMinutes,
    teacher: text(raw.teacher, MAX_TEACHER),
    room: text(raw.room, MAX_ROOM),
    createdAt: isoOrNow(raw.createdAt),
  }
}

export function sanitizeMove(value: unknown): ClassMove | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  const date = text(raw.date, 10)
  const day = fullDayFromDateKey(date)
  if (!day || !FULL_DAY_VALUES.includes(day)) return null

  const classId = text(raw.classId, 128)
  if (!classId) return null

  const startMinutes = positiveMinutes(raw.startMinutes, raw.startTime)
  const endMinutes = positiveMinutes(raw.endMinutes, raw.endTime)
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return null

  return {
    id: text(raw.id, 64) || newId('move'),
    classId,
    date,
    startTime: formatMinutesAsTime(startMinutes),
    endTime: formatMinutesAsTime(endMinutes),
    startMinutes,
    endMinutes,
    originalDay: FULL_DAY_VALUES.includes(text(raw.originalDay, 12)) ? text(raw.originalDay, 12) : day,
    createdAt: isoOrNow(raw.createdAt),
  }
}

/** Accepts whatever the database returned and drops anything malformed. */
export function sanitizeSchedule(value: unknown): CustomSchedule {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const retakes = (Array.isArray(raw.retakes) ? raw.retakes : [])
    .map(sanitizeRetake)
    .filter((retake): retake is CustomRetake => retake !== null)
    .slice(0, MAX_RETAKES)
  const moves = (() => {
    const parsed = (Array.isArray(raw.moves) ? raw.moves : [])
      .map(sanitizeMove)
      .filter((move): move is ClassMove => move !== null)
    // At most one move per class: keep the newest row if the database ever holds duplicates.
    return [...new Map(parsed.map((move) => [move.classId, move])).values()].slice(0, MAX_MOVES)
  })()
  const hiddenCourses = [...new Set(
    (Array.isArray(raw.hiddenCourses) ? raw.hiddenCourses : [])
      .map((code) => text(code, MAX_COURSE_CODE).toUpperCase())
      .filter(Boolean)
  )].slice(0, MAX_HIDDEN_COURSES)

  return { retakes, moves, hiddenCourses }
}

export function validateRetakeDraft(draft: RetakeDraft): DraftResult<CustomRetake> {
  const courseCode = draft.courseCode.trim().toUpperCase()
  if (!courseCode) return { ok: false, error: 'Add a course code, like CSE215.' }
  if (courseCode.length > MAX_COURSE_CODE) return { ok: false, error: `Course codes can be up to ${MAX_COURSE_CODE} characters.` }
  if (!FULL_DAY_VALUES.includes(draft.day)) return { ok: false, error: 'Choose a class day from Saturday to Thursday.' }

  const startMinutes = parseTimeInput(draft.startTime)
  const endMinutes = parseTimeInput(draft.endTime)
  if (startMinutes === null || endMinutes === null) return { ok: false, error: 'Choose both a start and an end time.' }
  if (endMinutes <= startMinutes) return { ok: false, error: 'The end time must be after the start time.' }

  return {
    ok: true,
    value: {
      id: newId('retake'),
      courseCode,
      courseTitle: draft.courseTitle.trim().slice(0, MAX_COURSE_TITLE) || courseCode,
      day: draft.day,
      startTime: formatMinutesAsTime(startMinutes),
      endTime: formatMinutesAsTime(endMinutes),
      startMinutes,
      endMinutes,
      teacher: draft.teacher.trim().slice(0, MAX_TEACHER),
      room: draft.room.trim().slice(0, MAX_ROOM),
      createdAt: new Date().toISOString(),
    },
  }
}

export function validateMoveDraft(draft: MoveDraft, originalDay: string): DraftResult<Omit<ClassMove, 'id' | 'classId' | 'createdAt'>> {
  const day = fullDayFromDateKey(draft.date)
  if (!day || !FULL_DAY_VALUES.includes(day)) return { ok: false, error: 'Choose a date from Saturday to Thursday.' }

  const startMinutes = parseTimeInput(draft.startTime)
  const endMinutes = parseTimeInput(draft.endTime)
  if (startMinutes === null || endMinutes === null) return { ok: false, error: 'Choose both a start and an end time.' }
  if (endMinutes <= startMinutes) return { ok: false, error: 'The end time must be after the start time.' }

  return {
    ok: true,
    value: {
      date: draft.date,
      startTime: formatMinutesAsTime(startMinutes),
      endTime: formatMinutesAsTime(endMinutes),
      startMinutes,
      endMinutes,
      originalDay,
    },
  }
}

/** Builds the stored move, keeping the id when an existing move is edited. */
export function buildMove(
  item: RoutineItem,
  draft: MoveDraft,
  existing?: ClassMove
): DraftResult<ClassMove> {
  const result = validateMoveDraft(draft, item.day)
  if (!result.ok) return result
  return {
    ok: true,
    value: {
      id: existing?.id ?? newId('move'),
      classId: item.id,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      ...result.value,
    },
  }
}

/**
 * Builds one day's list from all candidate classes (section routine + retakes),
 * applying this week's date-specific moves. A class moved to another date is
 * removed from its original date and appears at the target date instead.
 */
export function buildDayClasses(
  items: readonly RoutineItem[],
  dateKey: string,
  weekDateKeys: readonly string[],
  moves: readonly ClassMove[]
): ScheduledClass[] {
  const targetDay = fullDayFromDateKey(dateKey)
  if (!targetDay) return []

  const weekKeys = new Set(weekDateKeys.length ? weekDateKeys : [dateKey])
  const weekMoves = moves.filter((move) => weekKeys.has(move.date))
  const movedAway = new Set(weekMoves.filter((move) => move.date !== dateKey).map((move) => move.classId))
  const movedHere = new Map(weekMoves.filter((move) => move.date === dateKey).map((move) => [move.classId, move]))

  const classes: ScheduledClass[] = []
  for (const item of items) {
    const move = movedHere.get(item.id)
    if (item.day !== targetDay && !move) continue
    if (movedAway.has(item.id)) continue
    classes.push(move
      ? {
          ...item,
          day: targetDay,
          startTime: move.startTime,
          endTime: move.endTime,
          startMinutes: move.startMinutes,
          endMinutes: move.endMinutes,
          moveId: move.id,
          movedFromDay: item.day,
          movedFromTime: item.startTime,
        }
      : item)
  }

  return classes.sort((a, b) =>
    a.startMinutes - b.startMinutes ||
    a.courseCode.localeCompare(b.courseCode) ||
    a.id.localeCompare(b.id)
  )
}

export function findMoveForClass(moves: readonly ClassMove[], classId: string): ClassMove | undefined {
  return moves.find((move) => move.classId === classId)
}

export function moveDayLabel(move: ClassMove): string {
  return move.originalDay === fullDayFromDateKey(move.date)
    ? `Moved from ${move.originalDay} · ${move.startTime}`
    : `Moved to ${fullDayFromDateKey(move.date)}`
}

export type MoveScheduleEffects = {
  suppressed: { classId: string; dateKey: string }[]
  oneOff: {
    id: string
    courseCode: string
    room: string
    subSection: string | null
    startTime: string
    startMinutes: number
    dateKey: string
  }[]
}

/**
 * Alerts for the current week: the original weekly occurrence is suppressed
 * and the moved class gets a one-off alert on its new date and time.
 */
export function getMoveScheduleEffects(
  items: readonly RoutineItem[],
  moves: readonly ClassMove[],
  weekDateKeys: readonly string[]
): MoveScheduleEffects {
  const weekKeys = new Set(weekDateKeys)
  const suppressed: MoveScheduleEffects['suppressed'] = []
  const oneOff: MoveScheduleEffects['oneOff'] = []

  for (const move of moves) {
    if (!weekKeys.has(move.date)) continue
    const item = items.find((candidate) => candidate.id === move.classId)
    if (!item) continue
    const originalDateKey = weekDateKeys.find((key) => fullDayFromDateKey(key) === item.day)
    if (!originalDateKey) continue

    suppressed.push({ classId: item.id, dateKey: originalDateKey })
    oneOff.push({
      id: item.id,
      courseCode: item.courseCode,
      room: item.room,
      subSection: item.subSection ?? null,
      startTime: move.startTime,
      startMinutes: move.startMinutes,
      dateKey: move.date,
    })
  }

  return { suppressed, oneOff }
}
