import test from 'node:test'
import assert from 'node:assert/strict'

import {
  BATCH_69_FINAL_EXAMS,
  BATCH_69_FINAL_EXAM_PAUSED_CLASS_DATES,
  BATCH_69_FINAL_EXAM_PERIOD,
  BATCH_69_MIDTERM_EXAMS,
  BATCH_69_MIDTERM_PAUSED_CLASS_DATES,
  BATCH_69_MIDTERM_PERIOD,
  filterExamPeriodClasses,
  getBatch69Exams,
  getBatch69FinalExams,
  getBatch69MidtermExams,
  getBatch69PausedClassDates,
  isBatch69FinalExamDay,
  isBatch69MidtermPeriod,
} from '../lib/exam-routine.ts'

test('lists the three Batch 69 midterm exams with Slot B time', () => {
  assert.deepEqual(BATCH_69_MIDTERM_EXAMS.map(({ date, courseCode, courseTitle, startTime, endTime }) => ({
    date,
    courseCode,
    courseTitle,
    startTime,
    endTime,
  })), [
    {
      date: '2026-10-29',
      courseCode: 'CSE221',
      courseTitle: 'Object Oriented Programming',
      startTime: '11:30 AM',
      endTime: '01:00 PM',
    },
    {
      date: '2026-11-01',
      courseCode: 'CSE215',
      courseTitle: 'Electronic Devices and Circuits',
      startTime: '11:30 AM',
      endTime: '01:00 PM',
    },
    {
      date: '2026-11-03',
      courseCode: 'AOL101',
      courseTitle: 'Art of Living',
      startTime: '11:30 AM',
      endTime: '01:00 PM',
    },
  ])
})

test('shows each exam to Batch 69 sections only', () => {
  assert.equal(getBatch69MidtermExams('2026-10-29', '69_A')[0]?.courseCode, 'CSE221')
  assert.equal(getBatch69MidtermExams('2026-10-29', '69_P')[0]?.courseCode, 'CSE221')
  assert.deepEqual(getBatch69MidtermExams('2026-10-29', '68_A'), [])
  assert.deepEqual(getBatch69MidtermExams('2026-10-29', '69_Z'), [])
  assert.deepEqual(getBatch69MidtermExams(null, '69_P'), [])
})

test('returns published CSE221 room allocations for sections A through P', () => {
  const [sectionPExam] = getBatch69MidtermExams('2026-10-29', '69_P')
  assert.deepEqual(sectionPExam?.seatAllocation, {
    instructorInitials: 'SRS',
    rooms: [{ room: '514', seats: 10 }, { room: '515', seats: 24 }, { room: '516', seats: 13 }],
    totalSeats: 47,
  })

  for (const suffix of 'ABCDEFGHIJKLMNOP') {
    const [exam] = getBatch69MidtermExams('2026-10-29', `69_${suffix}`)
    const allocation = exam?.seatAllocation
    assert.ok(allocation, `expected a room allocation for section 69_${suffix}`)
    assert.equal(
      allocation.rooms.reduce((sum, room) => sum + room.seats, 0),
      allocation.totalSeats,
      `room counts should add up for section 69_${suffix}`
    )
  }

  const [sectionAExam] = getBatch69MidtermExams('2026-10-29', '69_A')
  assert.deepEqual(sectionAExam?.seatAllocation, {
    instructorInitials: 'SEA',
    rooms: [{ room: 'ANX1-101', seats: 26 }, { room: 'ANX1-102', seats: 16 }, { room: 'ANX1-103', seats: 4 }],
    totalSeats: 46,
  })
})

test('returns Nov 1 CSE215 allocations for published sections I through P only', () => {
  const [sectionPExam] = getBatch69MidtermExams('2026-11-01', '69_P')
  assert.deepEqual(sectionPExam?.seatAllocation, {
    instructorInitials: 'SRRS',
    rooms: [{ room: '514', seats: 5 }, { room: '515', seats: 24 }, { room: '516', seats: 19 }],
    totalSeats: 48,
  })

  for (const suffix of 'IJKLMNOP') {
    const [exam] = getBatch69MidtermExams('2026-11-01', `69_${suffix}`)
    const allocation = exam?.seatAllocation
    assert.ok(allocation, `expected a CSE215 room allocation for section 69_${suffix}`)
    assert.equal(
      allocation.rooms.reduce((sum, room) => sum + room.seats, 0),
      allocation.totalSeats,
      `room counts should add up for section 69_${suffix}`
    )
  }

  const [unpublishedSectionExam] = getBatch69MidtermExams('2026-11-01', '69_A')
  assert.equal(unpublishedSectionExam?.seatAllocation, null)
})

test('lists the Fall 2026 final exams in Slot B', () => {
  assert.deepEqual(BATCH_69_FINAL_EXAM_PERIOD, { start: '2026-12-19', end: '2026-12-23' })
  assert.deepEqual(BATCH_69_FINAL_EXAMS.map(({ date, courseCode, courseTitle, startTime, endTime, slot }) => ({
    date,
    courseCode,
    courseTitle,
    startTime,
    endTime,
    slot,
  })), [
    {
      date: '2026-12-19',
      courseCode: 'CSE221',
      courseTitle: 'Object Oriented Programming',
      startTime: '11:45 AM',
      endTime: '01:45 PM',
      slot: 'Slot B',
    },
    {
      date: '2026-12-21',
      courseCode: 'CSE215',
      courseTitle: 'Electronic Devices and Circuits',
      startTime: '11:45 AM',
      endTime: '01:45 PM',
      slot: 'Slot B',
    },
    {
      date: '2026-12-23',
      courseCode: 'AOL101',
      courseTitle: 'Art of Living',
      startTime: '11:45 AM',
      endTime: '01:45 PM',
      slot: 'Slot B',
    },
  ])
})

test('shows final exams only to Batch 69 sections on exam dates', () => {
  const [exam] = getBatch69FinalExams('2026-12-19', '69_A')
  assert.equal(exam?.courseCode, 'CSE221')
  assert.equal(exam?.kind, 'final')
  assert.equal(exam?.slot, 'Slot B')
  assert.equal(exam?.seatAllocation, null)

  assert.deepEqual(getBatch69FinalExams('2026-12-20', '69_A'), [])
  assert.deepEqual(getBatch69FinalExams('2026-12-19', '68_A'), [])
  assert.deepEqual(getBatch69FinalExams(null, '69_A'), [])
})

test('merges midterm and final exams for the selected date', () => {
  assert.deepEqual(getBatch69Exams('2026-10-29', '69_A').map((exam) => exam.kind), ['midterm'])
  assert.deepEqual(getBatch69Exams('2026-12-21', '69_A').map((exam) => exam.kind), ['final'])
  assert.deepEqual(getBatch69Exams('2026-12-22', '69_A'), [])
})

test('pauses Batch 69 regular classes inclusively from October 28 through November 4', () => {
  assert.deepEqual(BATCH_69_MIDTERM_PERIOD, { start: '2026-10-28', end: '2026-11-04' })
  assert.equal(isBatch69MidtermPeriod('2026-10-28', '69_A'), true)
  assert.equal(isBatch69MidtermPeriod('2026-11-04', '69_P'), true)
  assert.equal(isBatch69MidtermPeriod('2026-10-27', '69_P'), false)
  assert.equal(isBatch69MidtermPeriod('2026-11-05', '69_P'), false)
  assert.equal(isBatch69MidtermPeriod('2026-10-29', '68_A'), false)
})

test('pauses Batch 69 classes on final exam days only', () => {
  assert.equal(isBatch69FinalExamDay('2026-12-19', '69_A'), true)
  assert.equal(isBatch69FinalExamDay('2026-12-21', '69_P'), true)
  assert.equal(isBatch69FinalExamDay('2026-12-23', '69_A'), true)
  assert.equal(isBatch69FinalExamDay('2026-12-20', '69_A'), false)
  assert.equal(isBatch69FinalExamDay('2026-12-24', '69_A'), false)
  assert.equal(isBatch69FinalExamDay('2026-12-19', '68_A'), false)
})

test('lists every paused class date for Batch 69 and none for other batches', () => {
  assert.deepEqual(getBatch69PausedClassDates('69_A'), [
    ...BATCH_69_MIDTERM_PAUSED_CLASS_DATES,
    ...BATCH_69_FINAL_EXAM_PAUSED_CLASS_DATES,
  ])
  assert.deepEqual(getBatch69PausedClassDates('68_A'), [])
})

test('hides regular and personal retake classes on midterm and final exam days', () => {
  const regularClass = { courseCode: 'CSE221', isRetake: false }
  const retakeClass = { courseCode: 'CSE215', isRetake: true }

  for (const date of getBatch69PausedClassDates('69_P')) {
    assert.deepEqual(
      filterExamPeriodClasses([regularClass, retakeClass], date, '69_P'),
      [],
      `no routine or retake classes should show on ${date}`
    )
  }

  assert.deepEqual(filterExamPeriodClasses([regularClass, retakeClass], '2026-12-20', '69_P'), [
    regularClass,
    retakeClass,
  ])
  assert.deepEqual(
    filterExamPeriodClasses([regularClass, retakeClass], '2026-11-05', '69_P'),
    [regularClass, retakeClass]
  )
})
