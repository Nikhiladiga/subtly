;(() => {
  const motion = matchMedia(
    '(hover: hover) and (prefers-reduced-motion: no-preference)',
  )
  const paper = document.body
  const layer = document.createElement('div')
  layer.className = 'paper-dots'
  layer.setAttribute('aria-hidden', 'true')
  paper.append(layer)

  // Match the 16px paper tile. Only create dots inside the pointer's reach.
  const active = new Map()
  const radius = 96
  let frame, pointer
  function draw() {
    frame = null
    const bounds = paper.getBoundingClientRect()
    const x = pointer.clientX - bounds.left
    const y = pointer.clientY - bounds.top
    const nearby = new Set()
    for (
      let left = Math.floor(x / 16) * 16 - radius;
      left < x + radius;
      left += 16
    ) {
      for (
        let top = Math.floor(y / 16) * 16 - radius;
        top < y + radius;
        top += 16
      ) {
        const dx = left + 8 - x
        const dy = top + 8 - y
        const distance = Math.hypot(dx, dy)
        if (distance >= radius) continue
        const key = left + ',' + top
        nearby.add(key)
        let dot = active.get(key)
        if (!dot) {
          dot = document.createElement('i')
          dot.style.left = left + 'px'
          dot.style.top = top + 'px'
          layer.append(dot)
          active.set(key, dot)
        }
        const power = (1 - distance / radius) ** 2
        const shift = (14 * power) / Math.max(10, distance)
        dot.style.setProperty(
          '--move',
          `translate(${dx * shift}px, ${dy * shift}px) scale(${1 + 2.4 * power})`,
        )
        dot.style.setProperty('--tint', Math.min(100, power * 180) + '%')
      }
    }
    for (const [key, dot] of active) {
      if (!nearby.has(key)) release(key, dot)
    }
  }
  function release(key, dot) {
    active.delete(key)
    dot.style.removeProperty('--move')
    dot.style.removeProperty('--tint')
    setTimeout(() => dot.remove(), 340)
  }
  function reset() {
    cancelAnimationFrame(frame)
    frame = null
    for (const [key, dot] of active) release(key, dot)
  }
  document.addEventListener('pointermove', (event) => {
    if (!motion.matches || event.pointerType === 'touch') return
    pointer = event
    frame ??= requestAnimationFrame(draw)
  })
  document.documentElement.addEventListener('pointerleave', reset)
  window.addEventListener('blur', reset)
  window.addEventListener('scroll', reset, { passive: true })
  motion.addEventListener('change', reset)
})()
