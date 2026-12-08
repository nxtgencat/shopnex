export function observeEntrance(
  selector: string,
  viewportFraction: number,
  enter: (elements: HTMLElement[]) => void,
): () => void {
  const root = document.getElementById('main')
  if (!root) return () => undefined

  const observed = new WeakSet<HTMLElement>()
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLElement)
      for (const element of visible) observer.unobserve(element)
      if (visible.length) enter(visible)
    },
    { rootMargin: `0px 0px -${(1 - viewportFraction) * window.innerHeight}px 0px` },
  )

  const observe = () => {
    for (const element of root.querySelectorAll<HTMLElement>(selector)) {
      if (observed.has(element)) continue
      observed.add(element)
      observer.observe(element)
    }
  }

  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(observe)
  })
  const changes = new MutationObserver(observe)
  changes.observe(root, { childList: true, subtree: true })
  return () => {
    cancelAnimationFrame(frame)
    changes.disconnect()
    observer.disconnect()
  }
}
