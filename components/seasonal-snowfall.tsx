'use client'

import { useEffect, useState, type CSSProperties } from 'react'

import { SNOWFALL_END_DATE, isSnowfallActiveOn } from '@/lib/seasonal-effects'

const SNOWFLAKE_COUNT = 34

// Stable positions keep the decorative layer identical between renders.
const snowflakes = Array.from({ length: SNOWFLAKE_COUNT }, (_, index) => ({
  id: index,
  style: {
    '--snow-left': `${(index * 47 + 13) % 101}%`,
    '--snow-size': `${2 + ((index * 7) % 5)}px`,
    '--snow-duration': `${12 + ((index * 11) % 17)}s`,
    '--snow-delay': `${-((index * 5) % 29)}s`,
    '--snow-opacity': `${0.3 + ((index * 13) % 51) / 100}`,
    '--snow-drift': `${((index * 19) % 81) - 40}px`,
    '--snow-blur': `${(index * 3) % 4 === 0 ? 1 : 0}px`,
  } as CSSProperties,
}))

function localDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** A subtle, non-interactive snowfall overlay through February 28, 2027. */
export function SeasonalSnowfall() {
  const [active, setActive] = useState(false)

  useEffect(() => {
    let timer: number | undefined
    let cancelled = false

    const refreshAtLocalMidnight = () => {
      if (cancelled) return

      const now = new Date()
      const todayKey = localDateKey(now)
      setActive(isSnowfallActiveOn(todayKey))

      // Recheck at midnight to start on Dec 28 or stop after Feb 28.
      if (todayKey <= SNOWFALL_END_DATE) {
        const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
        timer = window.setTimeout(refreshAtLocalMidnight, Math.max(1000, nextMidnight.getTime() - now.getTime()))
      }
    }

    refreshAtLocalMidnight()
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [])

  if (!active) return null

  return (
    <div className="seasonal-snowfall" aria-hidden="true">
      {snowflakes.map(({ id, style }) => <span className="seasonal-snowflake" key={id} style={style} />)}
    </div>
  )
}
