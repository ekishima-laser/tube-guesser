/** 利用者が操作したら、自動スクロールを止める */
const USER_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * 要素を指定の位置まで、ゆっくりスクロールする。
 * 端より先へは進まない。止めるための関数を返す。
 */
export function animateScroll(element: HTMLElement, top: number, duration = 1200): () => void {
  const start = element.scrollTop
  const end = Math.max(0, Math.min(top, element.scrollHeight - element.clientHeight))
  if (start === end) return () => {}
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    element.scrollTop = end
    return () => {}
  }

  let frame = 0
  const startedAt = performance.now()
  const stop = () => {
    cancelAnimationFrame(frame)
    for (const type of USER_EVENTS) element.removeEventListener(type, stop)
  }
  const step = (now: number) => {
    const progress = Math.min(1, (now - startedAt) / duration)
    element.scrollTop = start + (end - start) * easeInOut(progress)
    if (progress < 1) frame = requestAnimationFrame(step)
    else stop()
  }
  for (const type of USER_EVENTS) element.addEventListener(type, stop, { passive: true })
  frame = requestAnimationFrame(step)
  return stop
}
