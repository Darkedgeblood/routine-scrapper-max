import test from 'node:test'
import assert from 'node:assert/strict'

import {
  EMPTY_SCHEDULE,
  MAX_COURSE_CODE,
  buildDayClasses,
  findMoveForClass,
  formatMinutesAsTime,
  fullDayFromDateKey,
  getMoveScheduleEffects,
  isHiddenRegular,
  parseTimeInput,
  sanitizeSchedule,
  shortDayFromFull,
  toRetakeItem,
  toTimeInput,
  buildMove,
  validateMoveDraft,
  validateRetakeDraft,
  type ClassMove,
  type CustomRetake,
} from '../lib/custom-schedule.ts'
import type { RoutineItem } from '../lib/routine-data.ts'

const WEEK = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24']

function routineItem(overrides: Partial<RoutineItem> = {}): RoutineItem {
  return {
    id: 'saturday-69_p-cse215-lecture-510',
    day: 'Saturday',
    startTime: '08:30 AM',
    endTime: '10:00 AM',
    startMinutes: 510,
    endMinutes: 600,
    courseCode: 'CSE215',
    courseTitle: 'Electronic Devices and Circuits',
    room: 'KT-216',
    teacher: 'NUM',
    section: '69_P',
    subSection: null,
    isRetake: false,
    ...overrides,
  }
}

function retake(overrides: Partial<CustomRetake> = {}): CustomRetake {
  return {
    id: 'retake-1',
    courseCode: 'MAT211',
    courseTitle: 'Calculus II',
    day: 'Monday',
    startTime: '02:30 PM',
    endTime: '04:00 PM',
    startMinutes: 870,
    endMinutes: 960,
    teacher: 'MSU',
    room: 'KT-201',
    createdAt: '2026-12-16T00:00:00.000Z',
    ...overrides,
  }
}

function move(overrides: Partial<ClassMove> = {}): ClassMove {
  return {
    id: 'move-1',
    classId: 'saturday-69_p-cse215-lecture-510',
    date: '2026-12-20',
    startTime: '11:00 AM',
    endTime: '12:30 PM',
    startMinutes: 660,
    endMinutes: 750,
    originalDay: 'Saturday',
    createdAt: '2026-12-16T00:00:00.000Z',
    ...overrides,
  }
}

test('time helpers round-trip native inputs and routine labels', () => {
  assert.equal(parseTimeInput('08:30'), 510)
  assert.equal(parseTimeInput('23:59'), 1439)
  assert.equal(parseTimeInput('24:00'), null)
  assert.equal(parseTimeInput('8:30'), null)
  assert.equal(toTimeInput(510), '08:30')
  assert.equal(toTimeInput(870), '14:30')
  assert.equal(formatMinutesAsTime(510), '08:30 AM')
  assert.equal(formatMinutesAsTime(720), '12:00 PM')
  assert.equal(formatMinutesAsTime(870), '02:30 PM')
  assert.equal(formatMinutesAsTime(0), '12:00 AM')
})

test('maps calendar dates to the app day names and rejects Fridays', () => {
  assert.equal(fullDayFromDateKey('2026-12-19'), 'Saturday')
  assert.equal(fullDayFromDateKey('2026-12-20'), 'Sunday')
  assert.equal(fullDayFromDateKey('2026-12-24'), 'Thursday')
  assert.equal(fullDayFromDateKey('2026-12-25'), null)
  assert.equal(fullDayFromDateKey('not-a-date'), null)
})

test('shortDayFromFull maps full day names back to the day tabs', () => {
  assert.equal(shortDayFromFull('Saturday'), 'Sat')
  assert.equal(shortDayFromFull('Thursday'), 'Thu')
  assert.equal(shortDayFromFull('Friday'), null)
})

test('validateRetakeDraft normalises the code, title and times', () => {
  const result = validateRetakeDraft({
    courseCode: ' mat211 ',
    courseTitle: '',
    day: 'Monday',
    startTime: '14:30',
    endTime: '16:00',
    teacher: ' MSU ',
    room: ' KT-201 ',
  })
  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.value.courseCode, 'MAT211')
  assert.equal(result.value.courseTitle, 'MAT211')
  assert.equal(result.value.startTime, '02:30 PM')
  assert.equal(result.value.endTime, '04:00 PM')
  assert.equal(result.value.startMinutes, 870)
  assert.equal(result.value.teacher, 'MSU')
  assert.equal(result.value.room, 'KT-201')
})

test('validateRetakeDraft rejects bad courses and times', () => {
  const base = {
    courseCode: 'MAT211', courseTitle: 'Calculus', day: 'Monday',
    startTime: '14:30', endTime: '16:00', teacher: '', room: '',
  }
  assert.equal(validateRetakeDraft({ ...base, courseCode: '  ' }).ok, false)
  assert.equal(validateRetakeDraft({ ...base, courseCode: 'C'.repeat(MAX_COURSE_CODE + 1) }).ok, false)
  assert.equal(validateRetakeDraft({ ...base, day: 'Friday' }).ok, false)
  assert.equal(validateRetakeDraft({ ...base, endTime: '14:30' }).ok, false)
  assert.equal(validateRetakeDraft({ ...base, endTime: '13:00' }).ok, false)
})

test('validateMoveDraft keeps the class on an app day with a valid range', () => {
  const result = validateMoveDraft({ date: '2026-12-20', startTime: '11:00', endTime: '12:30' }, 'Saturday')
  assert.equal(result.ok, true)
  if (!result.ok) return
  assert.equal(result.value.startMinutes, 660)
  assert.equal(result.value.startTime, '11:00 AM')
  assert.equal(result.value.originalDay, 'Saturday')

  assert.equal(validateMoveDraft({ date: '2026-12-25', startTime: '11:00', endTime: '12:30' }, 'Saturday').ok, false)
  assert.equal(validateMoveDraft({ date: '2026-12-20', startTime: '12:00', endTime: '11:00' }, 'Saturday').ok, false)
})

test('sanitizeSchedule drops malformed rows and caps the lists', () => {
  const parsed = sanitizeSchedule({
    retakes: [
      retake(),
      { ...retake({ id: 'retake-2' }), day: 'Friday' },
      { ...retake({ id: 'retake-3' }), endMinutes: 400, endTime: '06:40 AM' },
    ],
    moves: [move(), { ...move({ id: 'move-2' }), date: '2026-12-25' }],
    hiddenCourses: ['cse215', 'CSE215', ' aol101 '],
  })

  assert.equal(parsed.retakes.length, 1)
  assert.equal(parsed.retakes[0].day, 'Monday')
  assert.equal(parsed.moves.length, 1)
  assert.deepEqual(parsed.hiddenCourses, ['CSE215', 'AOL101'])
  assert.deepEqual(sanitizeSchedule(null), EMPTY_SCHEDULE)
})

test('custom retakes become routine items with the amber Retake flag', () => {
  const item = toRetakeItem(retake())
  assert.equal(item.id, 'custom-retake-retake-1')
  assert.equal(item.isRetake, true)
  assert.equal(item.courseCode, 'MAT211')
  assert.equal(item.day, 'Monday')
  assert.equal(item.section, '')
  assert.equal(item.startMinutes, 870)
})

test('a moved class leaves its original date and appears at the target date', () => {
  const saturday = routineItem()
  const sunday = routineItem({
    id: 'sunday-69_p-aol101-lecture-690',
    day: 'Sunday',
    courseCode: 'AOL101',
    courseTitle: 'Art of Living',
    startTime: '11:30 AM',
    endTime: '01:00 PM',
    startMinutes: 690,
    endMinutes: 780,
  })
  const items = [saturday, sunday]

  const saturdayList = buildDayClasses(items, '2026-12-19', WEEK, [move()])
  assert.deepEqual(saturdayList.map((item) => item.id), [])

  const sundayList = buildDayClasses(items, '2026-12-20', WEEK, [move()])
  assert.deepEqual(sundayList.map((item) => item.id), [saturday.id, sunday.id])
  const moved = sundayList.find((item) => item.id === saturday.id)
  assert.ok(moved)
  assert.equal(moved.day, 'Sunday')
  assert.equal(moved.startTime, '11:00 AM')
  assert.equal(moved.endTime, '12:30 PM')
  assert.equal(moved.movedFromDay, 'Saturday')
  assert.equal(moved.movedFromTime, '08:30 AM')
  assert.equal(moved.moveId, 'move-1')
})

test('a time-only move keeps the class on the same date at the new time', () => {
  const items = [routineItem()]
  const sameDayMove = move({ date: '2026-12-19', startTime: '09:00 AM', endTime: '10:30 AM', startMinutes: 540, endMinutes: 630 })
  const classes = buildDayClasses(items, '2026-12-19', WEEK, [sameDayMove])
  assert.equal(classes.length, 1)
  assert.equal(classes[0].startTime, '09:00 AM')
  assert.equal(classes[0].movedFromDay, 'Saturday')
  assert.equal(classes[0].movedFromTime, '08:30 AM')
})

test('moves outside the displayed week are ignored', () => {
  const items = [routineItem()]
  const futureMove = move({ date: '2026-12-26' })
  const classes = buildDayClasses(items, '2026-12-19', WEEK, [futureMove])
  assert.deepEqual(classes.map((item) => item.id), [routineItem().id])
  assert.equal(classes[0].startTime, '08:30 AM')
})

test('custom retakes stay on every matching weekday and sort by start time', () => {
  const sundayRetake = toRetakeItem(retake({ id: 'retake-sun', day: 'Sunday', startMinutes: 600, endMinutes: 690, startTime: '10:00 AM', endTime: '11:30 AM' }))
  const earlyRetake = toRetakeItem(retake({ id: 'retake-early', day: 'Sunday', startMinutes: 480, endMinutes: 570, startTime: '08:00 AM', endTime: '09:30 AM' }))
  const classes = buildDayClasses([sundayRetake, earlyRetake], '2026-12-20', WEEK, [])
  assert.deepEqual(classes.map((item) => item.id), [earlyRetake.id, sundayRetake.id])
})

test('move effects suppress the original weekly alert and add one off-date alert', () => {
  const items = [routineItem()]
  const effects = getMoveScheduleEffects(items, [move()], WEEK)
  assert.deepEqual(effects.suppressed, [{ classId: routineItem().id, dateKey: '2026-12-19' }])
  assert.equal(effects.oneOff.length, 1)
  assert.equal(effects.oneOff[0].dateKey, '2026-12-20')
  assert.equal(effects.oneOff[0].startMinutes, 660)
  assert.equal(effects.oneOff[0].courseCode, 'CSE215')

  assert.deepEqual(getMoveScheduleEffects(items, [move({ date: '2026-12-26' })], WEEK), { suppressed: [], oneOff: [] })
  assert.deepEqual(getMoveScheduleEffects(items, [move({ classId: 'missing' })], WEEK), { suppressed: [], oneOff: [] })
})

test('a hidden course only dims the regular section class', () => {
  assert.equal(isHiddenRegular(routineItem(), ['CSE215']), true)
  assert.equal(isHiddenRegular(routineItem({ courseCode: 'CSE221' }), ['CSE215']), false)
  assert.equal(isHiddenRegular(toRetakeItem(retake({ courseCode: 'CSE215' })), ['CSE215']), false)
})

test('findMoveForClass returns the move once one exists', () => {
  const moves = [move()]
  assert.equal(findMoveForClass(moves, routineItem().id)?.id, 'move-1')
  assert.equal(findMoveForClass(moves, 'other-class'), undefined)
})

test('buildMove validates the draft and preserves an edited move id', () => {
  const item = routineItem()
  const created = buildMove(item, { date: '2026-12-20', startTime: '11:00', endTime: '12:30' })
  assert.equal(created.ok, true)
  if (!created.ok) return
  assert.equal(created.value.classId, item.id)
  assert.equal(created.value.originalDay, 'Saturday')
  assert.equal(created.value.date, '2026-12-20')

  const existing = move()
  const edited = buildMove(item, { date: '2026-12-21', startTime: '13:00', endTime: '14:30' }, existing)
  assert.equal(edited.ok, true)
  if (!edited.ok) return
  assert.equal(edited.value.id, existing.id)
  assert.equal(edited.value.createdAt, existing.createdAt)
  assert.equal(edited.value.date, '2026-12-21')

  assert.equal(buildMove(item, { date: '2026-12-25', startTime: '11:00', endTime: '12:30' }).ok, false)
})
