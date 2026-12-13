import test from 'node:test'
import assert from 'node:assert/strict'

import {
  clampLiquidWidth,
  createLiquidPill,
  edgeStiffness,
  isSpringSettled,
  LEADING_EDGE_STIFFNESS,
  liquidPillWidth,
  springDamping,
  springTravelDirection,
  stepSpring,
  TRAILING_EDGE_STIFFNESS,
} from '../lib/liquid-nav.ts'

test('the leading edge snaps at 400 and the trailing edge lags at 200', () => {
  assert.equal(LEADING_EDGE_STIFFNESS, 400)
  assert.equal(TRAILING_EDGE_STIFFNESS, 200)

  assert.equal(edgeStiffness('right', 1), 400)
  assert.equal(edgeStiffness('left', 1), 200)
  assert.equal(edgeStiffness('left', -1), 400)
  assert.equal(edgeStiffness('right', -1), 200)
  assert.equal(edgeStiffness('left', 0), 400)
  assert.equal(edgeStiffness('right', 0), 400)
})

test('travel direction ignores sub-pixel noise and settles in place', () => {
  assert.equal(springTravelDirection(10, 30), 1)
  assert.equal(springTravelDirection(30, 10), -1)
  assert.equal(springTravelDirection(10, 10.2), 0)
})

test('critical damping grows with stiffness', () => {
  assert.equal(springDamping(400), 40)
  assert.ok(springDamping(400) > springDamping(200))
})

test('the faster spring arrives first and both settle without overshoot', () => {
  let leading = { position: 0, velocity: 0 }
  let trailing = { position: 0, velocity: 0 }

  for (let frame = 0; frame < 12; frame += 1) {
    leading = stepSpring(leading, 100, LEADING_EDGE_STIFFNESS, 1 / 60)
    trailing = stepSpring(trailing, 100, TRAILING_EDGE_STIFFNESS, 1 / 60)
  }

  assert.ok(leading.position > trailing.position, 'leading edge should be ahead')
  assert.ok(leading.position <= 100 && trailing.position <= 100, 'critically damped edges must not overshoot')

  for (let frame = 0; frame < 120; frame += 1) {
    leading = stepSpring(leading, 100, LEADING_EDGE_STIFFNESS, 1 / 60)
    trailing = stepSpring(trailing, 100, TRAILING_EDGE_STIFFNESS, 1 / 60)
  }

  assert.ok(isSpringSettled(leading, 100))
  assert.ok(isSpringSettled(trailing, 100))
})

test('long frames stay stable, and unusable frames are ignored', () => {
  const edge = { position: 0, velocity: 0 }
  const afterLongFrame = stepSpring(edge, 100, LEADING_EDGE_STIFFNESS, 0.5)
  assert.ok(Number.isFinite(afterLongFrame.position))
  assert.ok(afterLongFrame.position > 0 && afterLongFrame.position <= 100)

  assert.deepEqual(stepSpring(edge, 100, 400, 0), edge)
  assert.deepEqual(stepSpring(edge, 100, 400, Number.NaN), edge)
})

test('pill width follows the slot and stays within readable bounds', () => {
  assert.equal(liquidPillWidth(57), 39)
  assert.equal(liquidPillWidth(0), 0)
  assert.equal(clampLiquidWidth(39, 39), 39)
  assert.equal(clampLiquidWidth(4, 39), 12)
  assert.equal(clampLiquidWidth(400, 39), 39 * 3.2)
})

function createFramePump() {
  let queue: { id: number; run: () => void }[] = []
  let nextId = 0
  return {
    request: (run: () => void) => {
      queue.push({ id: (nextId += 1), run })
      return nextId
    },
    cancel: (handle: number) => {
      queue = queue.filter((item) => item.id !== handle)
    },
    pump() {
      const current = queue
      queue = []
      for (const item of current) item.run()
    },
    pending: () => queue.length,
  }
}

test('moving stretches the droplet, then rests it on the new day', () => {
  let time = 0
  const frames = createFramePump()
  const paints: { left: number; width: number }[] = []
  const pill = createLiquidPill({
    paint: (left, width) => paints.push({ left, width }),
    now: () => time,
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
  })

  pill.snap(0, 40)
  assert.deepEqual(paints.at(-1), { left: 0, width: 40 })

  pill.moveTo(120, 40)
  assert.equal(pill.isAnimating(), true)

  const widths: number[] = []
  for (let frame = 0; frame < 60 && pill.isAnimating(); frame += 1) {
    time += 1000 / 60
    frames.pump()
    widths.push(paints.at(-1)!.width)
  }

  assert.equal(pill.isAnimating(), false)
  assert.equal(frames.pending(), 0)
  assert.ok(Math.max(...widths) > 40, 'the pill should stretch wider than its resting width')
  assert.deepEqual(paints.at(-1), { left: 120, width: 40 })
})

test('dragging holds the droplet exactly under the finger', () => {
  const frames = createFramePump()
  const paints: { left: number; width: number }[] = []
  const pill = createLiquidPill({
    paint: (left, width) => paints.push({ left, width }),
    now: () => 0,
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
  })

  pill.snap(0, 40)
  pill.hold(17.5, 40)

  assert.deepEqual(paints.at(-1), { left: 17.5, width: 40 })
  assert.equal(pill.isAnimating(), false)
  assert.equal(frames.pending(), 0)
})

test('a new destination mid-flight reverses without exploding the width', () => {
  let time = 0
  const frames = createFramePump()
  const paints: { left: number; width: number }[] = []
  const pill = createLiquidPill({
    paint: (left, width) => paints.push({ left, width }),
    now: () => time,
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
  })

  pill.snap(0, 40)
  pill.moveTo(200, 40)
  for (let frame = 0; frame < 6; frame += 1) {
    time += 1000 / 60
    frames.pump()
  }
  pill.moveTo(60, 40)
  for (let frame = 0; frame < 120 && pill.isAnimating(); frame += 1) {
    time += 1000 / 60
    frames.pump()
    assert.ok(paints.at(-1)!.width > 0)
  }

  assert.deepEqual(paints.at(-1), { left: 60, width: 40 })
})
