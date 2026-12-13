import test from 'node:test'
import assert from 'node:assert/strict'

import {
  clampLiquidWidth,
  createLiquidHighlight,
  edgeDampingRatio,
  edgeStiffness,
  isSpringSettled,
  LEADING_EDGE_STIFFNESS,
  liquidSquash,
  springDamping,
  springTravelDirection,
  stepSpring,
  TRAILING_DAMPING_RATIO,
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

  assert.equal(edgeDampingRatio(LEADING_EDGE_STIFFNESS), 1)
  assert.equal(edgeDampingRatio(TRAILING_EDGE_STIFFNESS), TRAILING_DAMPING_RATIO)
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

test('the trailing edge wobbles slightly past its target for the jelly feel', () => {
  let trailing = { position: 0, velocity: 0 }
  let furthest = 0

  for (let frame = 0; frame < 120; frame += 1) {
    trailing = stepSpring(trailing, 100, TRAILING_EDGE_STIFFNESS, 1 / 60, TRAILING_DAMPING_RATIO)
    furthest = Math.max(furthest, trailing.position)
  }

  assert.ok(TRAILING_DAMPING_RATIO < 1)
  assert.ok(furthest > 100.3, 'the trailing edge should overshoot a little')
  assert.ok(furthest < 108, 'the overshoot should stay subtle')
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

test('the highlight thins when stretched and bulges when squeezed', () => {
  assert.equal(liquidSquash(56, 56), 1)
  assert.ok(Math.abs(liquidSquash(80, 56) - 0.94) < 0.001)
  assert.equal(liquidSquash(400, 56), 0.84)
  assert.ok(liquidSquash(50, 56) > 1, 'a squeezed highlight should thicken')
  assert.ok(liquidSquash(50, 56) < 1.02, 'the bulge should stay subtle')
  assert.equal(liquidSquash(20, 56), 1.08)
  assert.equal(liquidSquash(10, 0), 1)

  assert.equal(clampLiquidWidth(56, 56), 56)
  assert.equal(clampLiquidWidth(4, 56), 12)
  assert.equal(clampLiquidWidth(400, 56), 56 * 3.2)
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

test('moving stretches the highlight like jelly, then rests it on the new day', () => {
  let time = 0
  const frames = createFramePump()
  const paints: { left: number; width: number; squash: number }[] = []
  const highlight = createLiquidHighlight({
    paint: (left, width, squash) => paints.push({ left, width, squash }),
    now: () => time,
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
  })

  highlight.snap(0, 40)
  assert.deepEqual(paints.at(-1), { left: 0, width: 40, squash: 1 })

  highlight.moveTo(120, 40)
  assert.equal(highlight.isAnimating(), true)

  const widths: number[] = []
  const squashes: number[] = []
  for (let frame = 0; frame < 60 && highlight.isAnimating(); frame += 1) {
    time += 1000 / 60
    frames.pump()
    widths.push(paints.at(-1)!.width)
    squashes.push(paints.at(-1)!.squash)
  }

  assert.equal(highlight.isAnimating(), false)
  assert.equal(frames.pending(), 0)
  assert.ok(Math.max(...widths) > 40, 'the highlight should stretch wider than its resting width')
  assert.ok(Math.min(...squashes) < 0.97, 'the highlight should squash while stretched')
  assert.ok(Math.max(...squashes) > 1, 'the squeeze on the way in should thicken it')
  assert.deepEqual(paints.at(-1), { left: 120, width: 40, squash: 1 })
})

test('dragging holds the highlight exactly under the finger', () => {
  const frames = createFramePump()
  const paints: { left: number; width: number }[] = []
  const highlight = createLiquidHighlight({
    paint: (left, width) => paints.push({ left, width }),
    now: () => 0,
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
  })

  highlight.snap(0, 40)
  highlight.hold(17.5, 40)

  assert.deepEqual(paints.at(-1), { left: 17.5, width: 40 })
  assert.equal(highlight.isAnimating(), false)
  assert.equal(frames.pending(), 0)
})

test('a new destination mid-flight reverses without exploding the width', () => {
  let time = 0
  const frames = createFramePump()
  const paints: { left: number; width: number }[] = []
  const highlight = createLiquidHighlight({
    paint: (left, width) => paints.push({ left, width }),
    now: () => time,
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
  })

  highlight.snap(0, 40)
  highlight.moveTo(200, 40)
  for (let frame = 0; frame < 6; frame += 1) {
    time += 1000 / 60
    frames.pump()
  }
  highlight.moveTo(60, 40)
  for (let frame = 0; frame < 120 && highlight.isAnimating(); frame += 1) {
    time += 1000 / 60
    frames.pump()
    assert.ok(paints.at(-1)!.width > 0)
  }

  assert.deepEqual(paints.at(-1), { left: 60, width: 40 })
})

