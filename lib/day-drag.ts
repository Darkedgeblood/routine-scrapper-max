/** Minimum horizontal travel before a press on the day bar becomes a drag. */
export const DAY_DRAG_THRESHOLD_PX = 6

/** Extra travel allowed past the first or last day, absorbed with resistance. */
export const DAY_DRAG_OVERSCROLL_PX = 28

/** A press only becomes a drag when it is deliberate and mostly horizontal. */
export function isHorizontalDayDrag(
  dx: number,
  dy: number,
  threshold = DAY_DRAG_THRESHOLD_PX
): boolean {
  return Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy)
}

/**
 * Touch and pen pointers keep sending events to the element they started on,
 * so only a mouse needs the bar to capture the pointer explicitly. Capturing on
 * touch is what makes the browser hand capture over from the day button mid
 * gesture and fire a stray capture-loss event.
 */
export function needsExplicitPointerCapture(pointerType: string): boolean {
  return pointerType === 'mouse'
}

/**
 * `lostpointercapture` bubbles, so a nested day button losing the browser's
 * implicit touch capture reaches the bar too. Only a loss reported by the bar
 * itself means the drag is really over.
 */
export function isOwnDayCaptureLoss(target: unknown, bar: unknown): boolean {
  return target !== null && target === bar
}

/**
 * Keeps a drag offset inside the bar. Past either end the movement is heavily
 * damped so the pill feels anchored instead of detaching from the bar.
 */
export function clampDayDrag(
  offset: number,
  startIndex: number,
  tabWidth: number,
  dayCount: number,
  overscroll = DAY_DRAG_OVERSCROLL_PX
): number {
  if (!Number.isFinite(offset) || !Number.isFinite(tabWidth) || tabWidth <= 0 || dayCount <= 0) {
    return 0
  }

  const min = -(startIndex * tabWidth) - overscroll
  const max = (dayCount - 1 - startIndex) * tabWidth + overscroll
  if (offset < min) return min + (offset - min) * 0.25
  if (offset > max) return max + (offset - max) * 0.25
  return offset
}

/** The day whose slot is nearest to the dragged pill position. */
export function dayIndexAtOffset(
  startIndex: number,
  offset: number,
  tabWidth: number,
  dayCount: number
): number {
  if (!Number.isFinite(offset) || !Number.isFinite(tabWidth) || tabWidth <= 0 || dayCount <= 0) {
    return Math.max(0, Math.min(dayCount - 1, startIndex))
  }

  const nearest = Math.round(startIndex + offset / tabWidth)
  return Math.max(0, Math.min(dayCount - 1, nearest))
}

/**
 * Offset that keeps the pill visually still when the active index changes on
 * release, so the spring home animation starts without a jump.
 */
export function residualDayDragOffset(
  startIndex: number,
  targetIndex: number,
  offset: number,
  tabWidth: number
): number {
  if (!Number.isFinite(tabWidth) || tabWidth <= 0) return 0
  return (startIndex - targetIndex) * tabWidth + offset
}
