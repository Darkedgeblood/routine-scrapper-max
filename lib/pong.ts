/**
 * Tiny deterministic Pong engine used by the semester-break game. Keeping the
 * physics here makes the court behaviour testable without a canvas or DOM.
 */

export const PONG_WIDTH = 360
export const PONG_HEIGHT = 210
export const PONG_WIN_SCORE = 5
export const PONG_PADDLE_WIDTH = 64
export const PONG_PADDLE_HEIGHT = 8
export const PONG_PADDLE_MARGIN = 14
export const PONG_BALL_RADIUS = 5

const BASE_SPEED = 170
const MAX_SPEED = 340
const AI_MAX_SPEED = 190
const MAX_BOUNCE_ANGLE = Math.PI * 0.32
const SERVE_ANGLE = 0.38

export type PongSide = 'player' | 'ai'

export type PongBall = {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
}

export type PongState = {
  width: number
  height: number
  ball: PongBall
  playerX: number
  aiX: number
  playerScore: number
  aiScore: number
  rally: number
  status: 'playing' | 'over'
  winner: PongSide | null
}

export type PongInput = {
  /** Desired player paddle centre in court pixels. */
  playerX?: number | null
}

export type PongOptions = {
  width?: number
  height?: number
  playerScore?: number
  aiScore?: number
  /** Side the first serve travels toward. */
  serve?: PongSide
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function clampPaddleX(center: number, courtWidth = PONG_WIDTH): number {
  const half = PONG_PADDLE_WIDTH / 2
  return clamp(center, half, courtWidth - half)
}

function serveBall(state: PongState, toward: PongSide): PongBall {
  const direction = toward === 'player' ? 1 : -1
  return {
    x: state.width / 2,
    y: state.height / 2,
    vx: BASE_SPEED * SERVE_ANGLE * (direction > 0 ? 1 : -1),
    vy: BASE_SPEED * Math.sqrt(1 - SERVE_ANGLE * SERVE_ANGLE) * direction,
    radius: PONG_BALL_RADIUS,
  }
}

export function createPongState(options: PongOptions = {}): PongState {
  const width = options.width ?? PONG_WIDTH
  const height = options.height ?? PONG_HEIGHT
  const serve = options.serve ?? 'player'
  const state: PongState = {
    width,
    height,
    ball: {
      x: width / 2,
      y: height / 2,
      vx: 0,
      vy: 0,
      radius: PONG_BALL_RADIUS,
    },
    playerX: width / 2,
    aiX: width / 2,
    playerScore: options.playerScore ?? 0,
    aiScore: options.aiScore ?? 0,
    rally: 0,
    status: 'playing',
    winner: null,
  }
  return { ...state, ball: serveBall(state, serve) }
}

function bounceOffPaddle(ball: PongBall, paddleX: number, verticalDirection: -1 | 1): void {
  const halfReach = PONG_PADDLE_WIDTH / 2 + ball.radius
  const offset = clamp((ball.x - paddleX) / halfReach, -1, 1)
  const speed = Math.min(MAX_SPEED, Math.hypot(ball.vx, ball.vy) * 1.05)
  const angle = offset * MAX_BOUNCE_ANGLE
  ball.vx = Math.sin(angle) * speed
  ball.vy = verticalDirection * Math.max(Math.cos(angle) * speed, speed * 0.4)
}

function resetAfterPoint(state: PongState, toward: PongSide): PongState {
  return {
    ...state,
    ball: serveBall(state, toward),
    rally: 0,
  }
}

/**
 * Advance the game by one frame. `dt` is in seconds and is clamped so a long
 * frame (tab restored, scroll jank) cannot tunnel the ball through a paddle.
 */
export function stepPong(state: PongState, dt: number, input: PongInput = {}): PongState {
  if (state.status === 'over') return state

  const delta = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05)
  if (delta === 0) return state

  const playerX = input.playerX == null
    ? state.playerX
    : clampPaddleX(input.playerX, state.width)

  const aiDelta = clamp(state.ball.x - state.aiX, -AI_MAX_SPEED * delta, AI_MAX_SPEED * delta)
  const aiX = clampPaddleX(state.aiX + aiDelta, state.width)

  const ball: PongBall = {
    ...state.ball,
    x: state.ball.x + state.ball.vx * delta,
    y: state.ball.y + state.ball.vy * delta,
  }

  // Side walls.
  if (ball.x - ball.radius < 0) {
    ball.x = ball.radius
    ball.vx = Math.abs(ball.vx)
  } else if (ball.x + ball.radius > state.width) {
    ball.x = state.width - ball.radius
    ball.vx = -Math.abs(ball.vx)
  }

  const playerTop = state.height - PONG_PADDLE_MARGIN - PONG_PADDLE_HEIGHT
  const aiTop = PONG_PADDLE_MARGIN
  const paddleReach = PONG_PADDLE_WIDTH / 2 + ball.radius
  const previousBottom = state.ball.y + state.ball.radius
  const previousTop = state.ball.y - state.ball.radius

  // Player paddle (bottom) only hits a descending ball. The check uses the
  // previous frame so a fast ball cannot skip over the paddle face.
  if (
    ball.vy > 0 &&
    previousBottom <= playerTop &&
    ball.y + ball.radius >= playerTop &&
    Math.abs(ball.x - playerX) <= paddleReach
  ) {
    ball.y = playerTop - ball.radius
    bounceOffPaddle(ball, playerX, -1)
  }

  // AI paddle (top) only hits a rising ball.
  const aiFace = aiTop + PONG_PADDLE_HEIGHT
  if (
    ball.vy < 0 &&
    previousTop >= aiFace &&
    ball.y - ball.radius <= aiFace &&
    Math.abs(ball.x - aiX) <= paddleReach
  ) {
    ball.y = aiFace + ball.radius
    bounceOffPaddle(ball, aiX, 1)
  }

  let playerScore = state.playerScore
  let aiScore = state.aiScore
  let status: PongState['status'] = state.status
  let winner: PongState['winner'] = state.winner
  let next: PongState = { ...state, ball, playerX, aiX, rally: state.rally + 1 }

  // Player missed the bottom edge: AI scores, then serves toward the player.
  if (ball.y - ball.radius > state.height) {
    aiScore += 1
    if (aiScore >= PONG_WIN_SCORE) {
      status = 'over'
      winner = 'ai'
    }
    next = resetAfterPoint({ ...next, aiScore, status, winner }, 'player')
  } else if (ball.y + ball.radius < 0) {
    // AI missed the top edge: player scores, then serves toward the AI.
    playerScore += 1
    if (playerScore >= PONG_WIN_SCORE) {
      status = 'over'
      winner = 'player'
    }
    next = resetAfterPoint({ ...next, playerScore, status, winner }, 'ai')
  }

  return next
}
