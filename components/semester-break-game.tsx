'use client'

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Gamepad2, Pause, Play, RotateCcw } from 'lucide-react'

import {
  PONG_HEIGHT,
  PONG_PADDLE_HEIGHT,
  PONG_PADDLE_MARGIN,
  PONG_PADDLE_WIDTH,
  PONG_WIDTH,
  PONG_WIN_SCORE,
  clampPaddleX,
  createPongState,
  stepPong,
  type PongState,
} from '@/lib/pong'

type Phase = 'ready' | 'playing' | 'paused' | 'over'

type Palette = {
  line: string
  ball: string
  player: string
  ai: string
  trail: string
}

const FALLBACK_PALETTE: Palette = {
  line: 'rgba(60, 60, 67, 0.18)',
  ball: '#007AFF',
  player: '#007AFF',
  ai: '#FF9F0A',
  trail: 'rgba(0, 122, 255, 0.22)',
}

const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]/60 dark:focus-visible:ring-[#0A84FF]/60'

function readPalette(canvas: HTMLCanvasElement): Palette {
  const style = getComputedStyle(canvas)
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    line: read('--pong-line', FALLBACK_PALETTE.line),
    ball: read('--pong-ball', FALLBACK_PALETTE.ball),
    player: read('--pong-player', FALLBACK_PALETTE.player),
    ai: read('--pong-ai', FALLBACK_PALETTE.ai),
    trail: read('--pong-trail', FALLBACK_PALETTE.trail),
  }
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
  ctx.fill()
}

/** A compact, touch-friendly Pong court for the post-semester routine screen. */
export function SemesterBreakGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<PongState>(createPongState())
  const paletteRef = useRef<Palette>(FALLBACK_PALETTE)
  const trailRef = useRef<{ x: number; y: number }[]>([])
  const paddleRef = useRef<number>(PONG_WIDTH / 2)
  const draggingRef = useRef(false)
  const phaseRef = useRef<Phase>('ready')
  const scoreRef = useRef({ player: 0, ai: 0 })

  const [phase, setPhase] = useState<Phase>('ready')
  const [score, setScore] = useState({ player: 0, ai: 0 })
  const [winner, setWinner] = useState<'player' | 'ai' | null>(null)

  const updatePhase = useCallback((next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  const render = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const bitmapWidth = Math.round(PONG_WIDTH * dpr)
    const bitmapHeight = Math.round(PONG_HEIGHT * dpr)
    if (canvas.width !== bitmapWidth || canvas.height !== bitmapHeight) {
      canvas.width = bitmapWidth
      canvas.height = bitmapHeight
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, PONG_WIDTH, PONG_HEIGHT)

    const state = stateRef.current
    const palette = paletteRef.current

    // Centre line and circle.
    ctx.save()
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 1
    ctx.setLineDash([5, 9])
    ctx.beginPath()
    ctx.moveTo(PONG_WIDTH / 2, 10)
    ctx.lineTo(PONG_WIDTH / 2, PONG_HEIGHT - 10)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.arc(PONG_WIDTH / 2, PONG_HEIGHT / 2, 24, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // Paddles.
    ctx.save()
    ctx.shadowBlur = 10
    ctx.shadowColor = palette.ai
    ctx.fillStyle = palette.ai
    roundedRect(ctx, state.aiX - PONG_PADDLE_WIDTH / 2, PONG_PADDLE_MARGIN, PONG_PADDLE_WIDTH, PONG_PADDLE_HEIGHT, PONG_PADDLE_HEIGHT / 2)
    ctx.shadowColor = palette.player
    ctx.fillStyle = palette.player
    roundedRect(
      ctx,
      state.playerX - PONG_PADDLE_WIDTH / 2,
      PONG_HEIGHT - PONG_PADDLE_MARGIN - PONG_PADDLE_HEIGHT,
      PONG_PADDLE_WIDTH,
      PONG_PADDLE_HEIGHT,
      PONG_PADDLE_HEIGHT / 2
    )
    ctx.restore()

    // Fading trail.
    const trail = trailRef.current
    for (let index = 0; index < trail.length; index += 1) {
      const point = trail[index]
      const progress = (index + 1) / trail.length
      ctx.globalAlpha = 0.05 + progress * 0.16
      ctx.fillStyle = palette.trail
      ctx.beginPath()
      ctx.arc(point.x, point.y, Math.max(1.2, state.ball.radius * progress), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Glowing ball.
    ctx.save()
    ctx.shadowBlur = 16
    ctx.shadowColor = palette.ball
    ctx.fillStyle = palette.ball
    ctx.beginPath()
    ctx.arc(state.ball.x, state.ball.y, state.ball.radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }, [])

  const startGame = useCallback(() => {
    if (phaseRef.current === 'over') {
      stateRef.current = createPongState()
      paddleRef.current = PONG_WIDTH / 2
      trailRef.current = []
      scoreRef.current = { player: 0, ai: 0 }
      setScore(scoreRef.current)
      setWinner(null)
    }
    updatePhase('playing')
  }, [updatePhase])

  const resetGame = useCallback(() => {
    stateRef.current = createPongState()
    paddleRef.current = PONG_WIDTH / 2
    trailRef.current = []
    scoreRef.current = { player: 0, ai: 0 }
    setScore(scoreRef.current)
    setWinner(null)
    updatePhase('ready')
  }, [updatePhase])

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing') updatePhase('paused')
    else if (phaseRef.current === 'over') resetGame()
    else startGame()
  }, [resetGame, startGame, updatePhase])

  // Keep the court colours in sync with the app's light/dark theme.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const sync = () => {
      paletteRef.current = readPalette(canvas)
      render()
    }
    sync()
    const scene = canvas.closest('.ios-scene')
    if (!scene || typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(sync)
    observer.observe(scene, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [render])

  // Game loop. Restarts whenever the phase changes; score updates do not.
  useEffect(() => {
    if (phase !== 'playing') return
    let frame = 0
    let last = 0

    const tick = (time: number) => {
      const delta = last ? (time - last) / 1000 : 0
      last = time
      const previous = stateRef.current
      const next = stepPong(previous, delta, { playerX: paddleRef.current })

      const jumped = Math.hypot(next.ball.x - previous.ball.x, next.ball.y - previous.ball.y) > 32
      if (jumped || next.playerScore !== previous.playerScore || next.aiScore !== previous.aiScore) {
        trailRef.current = []
      }
      trailRef.current.push({ x: next.ball.x, y: next.ball.y })
      if (trailRef.current.length > 9) trailRef.current.shift()

      stateRef.current = next
      if (next.playerScore !== scoreRef.current.player || next.aiScore !== scoreRef.current.ai) {
        scoreRef.current = { player: next.playerScore, ai: next.aiScore }
        setScore(scoreRef.current)
      }
      render()

      if (next.status === 'over') {
        setWinner(next.winner)
        updatePhase('over')
        return
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, render, updatePhase])

  // Do not keep a rally running while the app is in the background.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && phaseRef.current === 'playing') updatePhase('paused')
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [updatePhase])

  const updatePaddle = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width) return
    const courtX = ((event.clientX - rect.left) / rect.width) * PONG_WIDTH
    paddleRef.current = clampPaddleX(courtX)
  }

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = true
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is optional; the drag still tracks while inside the court.
    }
    updatePaddle(event)
    if (phaseRef.current === 'ready' || phaseRef.current === 'paused') startGame()
  }

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (draggingRef.current || phaseRef.current === 'playing') updatePaddle(event)
  }

  const handlePointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = false
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Ignore releases for pointers the canvas no longer captures.
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const step = event.key === 'ArrowRight' ? 28 : -28
      paddleRef.current = clampPaddleX((paddleRef.current ?? PONG_WIDTH / 2) + step)
      if (phaseRef.current === 'ready' || phaseRef.current === 'paused') startGame()
      return
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      togglePause()
    }
  }

  const statusLabel = phase === 'over'
    ? winner === 'player' ? 'You win!' : 'AI wins'
    : phase === 'paused'
      ? 'Paused'
      : 'Drag to start'

  return (
    <article className="panel mt-3 overflow-hidden rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#FF9F0A]/10 text-[#FF9F0A]"
            aria-hidden="true"
          >
            <Gamepad2 className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[16px] font-bold tracking-tight">Break-time ping pong</h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              No classes until the next routine. Take a quick rally.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-2 rounded-full border border-black/[0.06] bg-black/[0.03] px-3 py-1.5 dark:border-white/10 dark:bg-white/[0.06]"
            aria-label={`You ${score.player}, AI ${score.ai}`}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">You</span>
            <span className="text-[15px] font-bold tabular-nums" aria-live="polite">{score.player}</span>
            <span className="text-slate-300 dark:text-slate-600">:</span>
            <span className="text-[15px] font-bold tabular-nums">{score.ai}</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">AI</span>
          </div>
          <button
            type="button"
            onClick={togglePause}
            className={`flex size-9 items-center justify-center rounded-full border border-black/[0.06] bg-black/[0.03] text-slate-600 transition-colors hover:text-[#007AFF] dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:text-[#0A84FF] ${FOCUS_RING}`}
            aria-label={phase === 'playing' ? 'Pause game' : phase === 'over' ? 'Play again' : 'Play game'}
          >
            {phase === 'playing' ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
        </div>
      </div>

      <div className="pong-court relative mt-3 overflow-hidden rounded-2xl border border-black/[0.06] bg-[#f7f7fb] dark:border-white/10 dark:bg-[#0c0c0f]">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label="Interactive ping pong court. Drag or use the left and right arrow keys to move your paddle. First to five wins."
          className={`block w-full touch-pan-y ${FOCUS_RING}`}
          style={{ aspectRatio: `${PONG_WIDTH} / ${PONG_HEIGHT}` }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
        />

        {phase !== 'playing' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#f2f2f7]/80 px-4 text-center dark:bg-[#0b0b0d]/80">
            {phase === 'over' ? (
              <>
                <p className="text-[14px] font-bold">{statusLabel}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">You {score.player} · AI {score.ai}</p>
                <button
                  type="button"
                  onClick={startGame}
                  className={`pointer-events-auto mt-1 rounded-full bg-[#007AFF] px-4 py-1.5 text-[12px] font-semibold text-white dark:bg-[#0A84FF] ${FOCUS_RING}`}
                >
                  Play again
                </button>
              </>
            ) : phase === 'paused' ? (
              <>
                <p className="text-[14px] font-bold">Paused</p>
                <button
                  type="button"
                  onClick={startGame}
                  className={`pointer-events-auto mt-1 rounded-full bg-[#007AFF] px-4 py-1.5 text-[12px] font-semibold text-white dark:bg-[#0A84FF] ${FOCUS_RING}`}
                >
                  Resume
                </button>
              </>
            ) : (
              <>
                <p className="text-[14px] font-bold">Break-time ping pong</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Drag to move · first to {PONG_WIN_SCORE} wins</p>
                <button
                  type="button"
                  onClick={startGame}
                  className={`pointer-events-auto mt-1 rounded-full bg-[#007AFF] px-4 py-1.5 text-[12px] font-semibold text-white dark:bg-[#0A84FF] ${FOCUS_RING}`}
                >
                  Start rally
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Drag the court or use ← →. First to {PONG_WIN_SCORE} wins.
        </p>
        <button
          type="button"
          onClick={resetGame}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition-colors hover:text-[#007AFF] dark:text-slate-400 dark:hover:text-[#0A84FF] ${FOCUS_RING}`}
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          New game
        </button>
      </div>
    </article>
  )
}
