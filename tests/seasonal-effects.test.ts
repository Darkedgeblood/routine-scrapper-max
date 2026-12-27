import test from 'node:test'
import assert from 'node:assert/strict'

import {
  SNOWFALL_END_DATE,
  SNOWFALL_START_DATE,
  isSnowfallActiveOn,
} from '../lib/seasonal-effects.ts'

test('enables snowfall from December 28 through February 28 inclusively', () => {
  assert.equal(SNOWFALL_START_DATE, '2026-12-28')
  assert.equal(SNOWFALL_END_DATE, '2027-02-28')
  assert.equal(isSnowfallActiveOn('2026-12-27'), false)
  assert.equal(isSnowfallActiveOn('2026-12-28'), true)
  assert.equal(isSnowfallActiveOn('2027-01-01'), true)
  assert.equal(isSnowfallActiveOn('2027-02-28'), true)
  assert.equal(isSnowfallActiveOn('2027-03-01'), false)
})

test('does not activate for missing or malformed date keys', () => {
  assert.equal(isSnowfallActiveOn(null), false)
  assert.equal(isSnowfallActiveOn(undefined), false)
  assert.equal(isSnowfallActiveOn(''), false)
  assert.equal(isSnowfallActiveOn('2027-2-28'), false)
})
