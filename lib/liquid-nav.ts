/**
 * Spring physics for the day bar's liquid droplet indicator.
 *
 * The pill is described by two independent edges. The edge travelling toward
 * the newly selected day snaps fast (stiffness 400); the edge left behind lags
 * (stiffness 200). The difference stretches the pill while it moves, which is
 * what gives the droplet its elastic look.
 */

/** Stiffness of the edge that travels toward the selected day. */
export const LEADING_EDGE_STIFFNESS = 400

/** Stiffness of the edge that is left behind and catches up late. */
export const TRAILING_EDGE_STIFFNESS = 200

/** Damping ratio; 1 is critically damped, so the pill never wobbles forever. */
export const SPRING_DAMPING_RATIO = 1

/** The simulation runs at a fixed step so motion is identical on any screen. */
const MAX_SPRING_STEP_SECONDS = 1 / 240

const SETTLE_DISTANCE_PX = 0.15
const SETTLE_VELOCITY_PX = 0.5

/** How much of a day slot the resting pill covers. */
export const LIQUID_PILL_WIDTH_RATIO = 0.68

export type SpringEdge = {
  position: number
  velocity: number
}

export type SpringSide = 'left' | 'right'

/** Critical damping keeps a single edge from ringing after it arrives. */
export function springDamping(stiffness: number, ratio = SPRING_DAMPING_RATIO): number {
  return 2 * ratio * Math.sqrt(Math.max(0, stiffness))
}

/**
 * Advances one edge toward its target with semi-implicit Euler. Long frames are
 * split into smaller steps so a slow phone still gets a stable, physical feel.
 */
export function stepSpring(
  edge: SpringEdge,
  target: number,
  stiffness: number,
  dt: number
): SpringEdge {
  if (!Number.isFinite(dt) || dt <= 0 || !Number.isFinite(target)) return edge

  const duration = Math.min(dt, 0.064)
  const steps = Math.min(24, Math.max(1, Math.ceil(duration / MAX_SPRING_STEP_SECONDS)))
  const step = duration / steps
  const damping = springDamping(stiffness)
  let { position, velocity } = edge

  for (let index = 0; index < steps; index += 1) {
    const acceleration = -stiffness * (position - target) - damping * velocity
    velocity += acceleration * step
    position += velocity * step
  }

  return { position, velocity }
}

/** True once an edge is close enough to its target to be parked there. */
export function isSpringSettled(edge: SpringEdge, target: number): boolean {
  return Math.abs(edge.position - target) < SETTLE_DISTANCE_PX &&
    Math.abs(edge.velocity) < SETTLE_VELOCITY_PX
}

/** 1 when the pill travels right, -1 left, 0 when it only settles in place. */
export function springTravelDirection(fromCenter: number, toCenter: number, tolerance = 0.5): number {
  if (Math.abs(toCenter - fromCenter) <= tolerance) return 0
  return toCenter > fromCenter ? 1 : -1
}

/** The leading edge is the one pointing in the direction of travel. */
export function edgeStiffness(side: SpringSide, direction: number): number {
  if (direction === 0) return LEADING_EDGE_STIFFNESS
  const sideIsLeading = side === 'right' ? direction > 0 : direction < 0
  return sideIsLeading ? LEADING_EDGE_STIFFNESS : TRAILING_EDGE_STIFFNESS
}

/** Resting pill width for one day slot. */
export function liquidPillWidth(tabWidth: number): number {
  if (!Number.isFinite(tabWidth) || tabWidth <= 0) return 0
  return Math.max(16, Math.round(tabWidth * LIQUID_PILL_WIDTH_RATIO))
}

/**
 * Keeps a stretched pill readable: it may grow while travelling but never
 * disappears or smears across the whole bar.
 */
export function clampLiquidWidth(width: number, baseWidth: number, minWidth = 12): number {
  if (!Number.isFinite(width)) return Math.max(minWidth, baseWidth)
  const maxWidth = Math.max(baseWidth * 3.2, minWidth)
  return Math.min(maxWidth, Math.max(minWidth, width))
}

export type LiquidPillPaint = (left: number, width: number) => void

type FrameRequest = (callback: () => void) => number
type FrameCancel = (handle: number) => void

export type LiquidPillOptions = {
  paint: LiquidPillPaint
  now?: () => number
  requestFrame?: FrameRequest
  cancelFrame?: FrameCancel
}

export type LiquidPill = {
  /** Jumps to a resting slot without animating. */
  snap(left: number, width: number): void
  /** Animates to a resting slot with the dual-spring stretch. */
  moveTo(left: number, width: number): void
  /** Places the pill under the finger 1:1 while dragging. */
  hold(left: number, width: number): void
  stop(): void
  isAnimating(): boolean
}

export function createLiquidPill({
  paint,
  now = () => performance.now(),
  requestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame = (handle) => cancelAnimationFrame(handle),
}: LiquidPillOptions): LiquidPill {
  let left = 0
  let right = 0
  let leftVelocity = 0
  let rightVelocity = 0
  let targetLeft = 0
  let targetRight = 0
  let leftStiffness = LEADING_EDGE_STIFFNESS
  let rightStiffness = LEADING_EDGE_STIFFNESS
  let baseWidth = 0
  let frame: number | null = null
  let lastFrameAt = 0
  let animating = false

  const render = () => paint(left, clampLiquidWidth(right - left, baseWidth))

  const stopFrame = () => {
    if (frame !== null) cancelFrame(frame)
    frame = null
    animating = false
  }

  const settle = () => {
    left = targetLeft
    right = targetRight
    leftVelocity = 0
    rightVelocity = 0
    stopFrame()
    render()
  }

  const tick = () => {
    frame = null
    const at = now()
    const dt = Math.min(0.064, Math.max(0.001, (at - lastFrameAt) / 1000))
    lastFrameAt = at

    const nextLeft = stepSpring({ position: left, velocity: leftVelocity }, targetLeft, leftStiffness, dt)
    const nextRight = stepSpring({ position: right, velocity: rightVelocity }, targetRight, rightStiffness, dt)

    left = nextLeft.position
    leftVelocity = nextLeft.velocity
    right = nextRight.position
    rightVelocity = nextRight.velocity
    render()

    if (isSpringSettled(nextLeft, targetLeft) && isSpringSettled(nextRight, targetRight)) {
      settle()
      return
    }

    frame = requestFrame(tick)
  }

  const start = () => {
    if (animating) return
    animating = true
    lastFrameAt = now()
    frame = requestFrame(tick)
  }

  return {
    snap(nextLeft, width) {
      stopFrame()
      baseWidth = width
      targetLeft = nextLeft
      targetRight = nextLeft + width
      settle()
    },
    moveTo(nextLeft, width) {
      if (!Number.isFinite(nextLeft) || !Number.isFinite(width) || width <= 0) return

      baseWidth = width
      const direction = springTravelDirection((left + right) / 2, nextLeft + width / 2)
      leftStiffness = edgeStiffness('left', direction)
      rightStiffness = edgeStiffness('right', direction)

      targetLeft = nextLeft
      targetRight = nextLeft + width
      start()
    },
    hold(nextLeft, width) {
      stopFrame()
      baseWidth = width
      left = nextLeft
      right = nextLeft + width
      leftVelocity = 0
      rightVelocity = 0
      targetLeft = left
      targetRight = right
      render()
    },
    stop: stopFrame,
    isAnimating: () => animating,
  }
}
