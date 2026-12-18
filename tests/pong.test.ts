import test from 'node:test'
import assert from 'node:assert/strict'

import {
  PONG_HEIGHT,
  PONG_PADDLE_HEIGHT,
  PONG_PADDLE_MARGIN,
  PONG_WIDTH,
  PONG_WIN_SCORE,
  clampPaddleX,
  createPongState,
  stepPong,
  type PongState,
} from '../lib/pong.ts'

const playerTop = PONG_HEIGHT - PONG_PADDLE_MARGIN - PONG_PADDLE_HEIGHT

function stateWithBall(overrides: Partial<PongState['ball']>): PongState {
  const base = createPongState()
  return {
    ...base,
    ball: { ...base.ball, vx: 0, vy: 0, ...overrides },
  }
}

test('creates a centred court that serves toward the player', () => {
  const state = createPongState()
  assert.equal(state.width, PONG_WIDTH)
  assert.equal(state.height, PONG_HEIGHT)
  assert.equal(state.playerX, PONG_WIDTH / 2)
  assert.equal(state.aiX, PONG_WIDTH / 2)
  assert.equal(state.status, 'playing')
  assert.equal(state.ball.vy > 0, true, 'the first serve should travel toward the player')
})

test('clamps the paddle inside the court walls', () => {
  assert.equal(clampPaddleX(-100), 32)
  assert.equal(clampPaddleX(PONG_WIDTH + 100), PONG_WIDTH - 32)
  assert.equal(clampPaddleX(PONG_WIDTH / 2), PONG_WIDTH / 2)
})

test('bounces a descending ball off the player paddle', () => {
  const state = stateWithBall({
    x: PONG_WIDTH / 2,
    y: playerTop - 8,
    vx: 40,
    vy: 180,
  })

  const next = stepPong(state, 0.04, { playerX: PONG_WIDTH / 2 })
  assert.equal(next.ball.vy < 0, true, 'the ball should be sent back up')
  assert.equal(next.ball.y <= playerTop, true)
  assert.equal(next.playerScore, 0)
  assert.equal(next.aiScore, 0)
})

test('awards the AI a point when the player misses', () => {
  const state = stateWithBall({ x: 40, y: PONG_HEIGHT + 20, vy: 180 })
  const next = stepPong(state, 0.016, { playerX: PONG_WIDTH / 2 })
  assert.equal(next.aiScore, 1)
  assert.equal(next.playerScore, 0)
  assert.equal(next.rally, 0)
  assert.equal(next.ball.y, PONG_HEIGHT / 2)
})

test('awards the player a point when the AI misses', () => {
  const state = stateWithBall({ x: 40, y: -20, vy: -180 })
  const next = stepPong(state, 0.016, { playerX: PONG_WIDTH / 2 })
  assert.equal(next.playerScore, 1)
  assert.equal(next.aiScore, 0)
})

test('ends the game when the AI reaches the win score', () => {
  const state: PongState = {
    ...stateWithBall({ x: 40, y: PONG_HEIGHT + 20, vy: 180 }),
    aiScore: PONG_WIN_SCORE - 1,
  }

  const over = stepPong(state, 0.016, { playerX: PONG_WIDTH / 2 })
  assert.equal(over.status, 'over')
  assert.equal(over.winner, 'ai')
  assert.equal(over.aiScore, PONG_WIN_SCORE)

  const frozen = stepPong(over, 0.016, { playerX: 10 })
  assert.equal(frozen, over, 'a finished game should stay frozen')
})

test('clamps long frames so the ball cannot tunnel through a paddle', () => {
  const state = stateWithBall({
    x: PONG_WIDTH / 2,
    y: playerTop - 8,
    vy: 320,
  })
  const next = stepPong(state, 2, { playerX: PONG_WIDTH / 2 })
  // A 2 second frame is capped at 50 ms: the ball may not pass the paddle.
  assert.equal(next.ball.vy < 0, true)
  assert.equal(next.ball.y <= playerTop, true)
})
