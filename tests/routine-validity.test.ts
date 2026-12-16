import test from 'node:test'
import assert from 'node:assert/strict'

import {
  ROUTINE_END_DATE,
  ROUTINE_END_LABEL,
  hasRoutineEnded,
  isRoutineActiveOn,
} from '../lib/routine-validity.ts'

test('routine stays active through the last final exam day', () => {
  assert.equal(ROUTINE_END_DATE, '2026-12-23')
  assert.equal(ROUTINE_END_LABEL, 'December 23, 2026')
  assert.equal(isRoutineActiveOn('2026-12-22'), true)
  assert.equal(isRoutineActiveOn('2026-12-23'), true)
  assert.equal(hasRoutineEnded('2026-12-23'), false)
})

test('routine clears the day after final exams end', () => {
  assert.equal(isRoutineActiveOn('2026-12-24'), false)
  assert.equal(hasRoutineEnded('2026-12-24'), true)
  assert.equal(hasRoutineEnded('2027-01-10'), true)
})

test('a missing date never counts as an ended routine', () => {
  assert.equal(isRoutineActiveOn(null), false)
  assert.equal(isRoutineActiveOn(undefined), false)
  assert.equal(hasRoutineEnded(null), false)
  assert.equal(hasRoutineEnded(undefined), false)
})
