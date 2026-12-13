import test from 'node:test'
import assert from 'node:assert/strict'

import {
  clampDayDrag,
  dayIndexAtOffset,
  isHorizontalDayDrag,
  isOwnDayCaptureLoss,
  needsExplicitPointerCapture,
  residualDayDragOffset,
} from '../lib/day-drag.ts'

test('captures the pointer only for a mouse so touch keeps its own target', () => {
  assert.equal(needsExplicitPointerCapture('mouse'), true)
  assert.equal(needsExplicitPointerCapture('touch'), false)
  assert.equal(needsExplicitPointerCapture('pen'), false)
})

test('ignores capture loss reported by a nested day button', () => {
  const bar = { name: 'bar' }
  const dayButton = { name: 'day' }

  assert.equal(isOwnDayCaptureLoss(bar, bar), true)
  assert.equal(isOwnDayCaptureLoss(dayButton, bar), false)
  assert.equal(isOwnDayCaptureLoss(null, bar), false)
})

test('starts a day drag only for a deliberate horizontal gesture', () => {
  assert.equal(isHorizontalDayDrag(12, 3), true)
  assert.equal(isHorizontalDayDrag(-12, 4), true)
  assert.equal(isHorizontalDayDrag(4, 0), false)
  assert.equal(isHorizontalDayDrag(12, 18), false)
  assert.equal(isHorizontalDayDrag(3, 30), false)
})

test('keeps drag movement inside the bar and damps overscroll', () => {
  assert.equal(clampDayDrag(120, 3, 50, 7), 120)
  assert.equal(clampDayDrag(200, 3, 50, 7), 183.5)
  assert.equal(clampDayDrag(-200, 3, 50, 7), -183.5)
  assert.equal(clampDayDrag(-260, 0, 50, 7), -86)
})

test('falls back to a resting pill for unusable measurements', () => {
  assert.equal(clampDayDrag(80, 0, 0, 7), 0)
  assert.equal(clampDayDrag(Number.NaN, 2, 50, 7), 0)
  assert.equal(dayIndexAtOffset(0, 80, 0, 7), 0)
  assert.equal(residualDayDragOffset(0, 2, 80, 0), 0)
})

test('snaps to the nearest day and clamps at both ends', () => {
  assert.equal(dayIndexAtOffset(0, 0, 50, 7), 0)
  assert.equal(dayIndexAtOffset(0, 24, 50, 7), 0)
  assert.equal(dayIndexAtOffset(0, 26, 50, 7), 1)
  assert.equal(dayIndexAtOffset(3, -74, 50, 7), 2)
  assert.equal(dayIndexAtOffset(0, -90, 50, 7), 0)
  assert.equal(dayIndexAtOffset(6, 500, 50, 7), 6)
})

test('release offset keeps the pill visually still while the index changes', () => {
  const startIndex = 2
  const targetIndex = 4
  const tabWidth = 50
  const offset = 30
  const residual = residualDayDragOffset(startIndex, targetIndex, offset, tabWidth)

  assert.equal(residual, -70)
  assert.equal(startIndex * tabWidth + offset, targetIndex * tabWidth + residual)
})
