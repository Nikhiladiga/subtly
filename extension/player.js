;(() => {
  // A popup can reconnect just as Chrome runs the automatic content script.
  if (globalThis.subtlyPlayerActive) return
  globalThis.subtlyPlayerActive = true
  let prefs = Subtly.normalize(),
    video,
    source,
    frame,
    status
  const layer = document.createElement('subtly-layer')
  const shadow = layer.attachShadow({ mode: 'open' })
  layer.setAttribute('aria-hidden', 'true')
  const block = document.createElement('div')
  const line = document.createElement('span')
  block.append(line)
  shadow.append(block)
  layer.style.cssText =
    'all:initial;position:fixed;display:flex;justify-content:center;pointer-events:none;z-index:2147483646;box-sizing:border-box;overflow:hidden;'
  block.style.cssText =
    'width:92%;text-align:center;white-space:pre-line;overflow-wrap:anywhere'
  line.dir = 'auto'
  const sheet = document.createElement('style')
  sheet.textContent = `
    [data-subtly-original], [data-subtly-original] > *{opacity:0!important}
    video[data-subtly-native]::cue{color:transparent!important;background:transparent!important;text-shadow:none!important}
  `
  function clear() {
    source?.removeAttribute('data-subtly-original')
    video?.removeAttribute('data-subtly-native')
    source = null
    layer.remove()
    sheet.remove()
    line.textContent = ''
    rendered = ''
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  const resize = new ResizeObserver(schedule)
  const observer = new MutationObserver((records) => {
    if (
      records.some(
        (r) =>
          r.target !== layer &&
          (r.type === 'characterData' ||
            [...r.addedNodes, ...r.removedNodes].some(
              (n) => n !== layer && n !== sheet,
            )),
      )
    )
      schedule()
  })
  // Some players recycle the caption container across episodes.
  const previousCues = new WeakMap()
  function bind(next) {
    if (source && video && !video.isConnected)
      previousCues.set(source, line.textContent)
    clear()
    resize.disconnect()
    video?.textTracks.removeEventListener('change', schedule)
    video = next
    if (!video) return
    resize.observe(video)
    video.textTracks.addEventListener('change', schedule)
  }
  function visibleRect(video) {
    const r = video.getBoundingClientRect()
    const left = Math.max(0, r.left)
    const top = Math.max(0, r.top)
    return new DOMRect(
      left,
      top,
      Math.max(0, Math.min(innerWidth, r.right) - left),
      Math.max(0, Math.min(innerHeight, r.bottom) - top),
    )
  }
  function activeVideo() {
    let best,
      score = 0
    for (const v of document.querySelectorAll('video')) {
      if (document.fullscreenElement && !document.fullscreenElement.contains(v))
        continue
      const r = visibleRect(v)
      if (
        r.width < 160 ||
        r.height < 90 ||
        !v.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue
      const area = r.width * r.height * (v.paused ? 1 : 2)
      if (area > score) {
        best = v
        score = area
      }
    }
    return best
  }

  // Only accept text-bearing, non-interactive regions over the active video.
  const interactive =
    'button,a,input,select,[role=button],[role=menu],[role=listbox],[role=dialog],[role=slider],[role=option],[role^=menuitem],[contenteditable=true]'
  const semantic = ['data-testid', 'data-uia', 'data-role', 'aria-label', 'id']
    .flatMap((attr) =>
      ['subtitle', 'caption', 'timedtext'].map(
        (word) => '[' + attr + '*="' + word + '" i]',
      ),
    )
    .join(',')
  const fallback = [
    '.vjs-text-track-display',
    '.shaka-text-container',
    '.player-timedtext',
    '.ytp-caption-window-container',
    '.atvwebplayersdk-captions-overlay',
    '.atvwebplayersdk-captions-text',
  ].join(',')
  function region(rect) {
    const player = video.closest('#movie_player')
    let root = video.parentElement
    while (
      !player &&
      root.parentElement &&
      root.parentElement !== document.body &&
      root.parentElement.getBoundingClientRect().height <= rect.height * 1.6
    )
      root = root.parentElement
    // A player may mount its caption plane as a sibling of the video wrapper.
    if (player) root = player
    else if (root.parentElement === document.body) root = document.body
    for (const selector of [semantic, fallback]) {
      for (const el of root.querySelectorAll(selector)) {
        if (
          !(el instanceof HTMLElement) ||
          (el.closest(interactive) &&
            !el.closest(interactive).contains(video)) ||
          el.querySelector(interactive + ',video') ||
          /menu|setting|toggle|picker|control|button/i.test(
            [
              el.id,
              el.className,
              el.dataset.testid,
              el.getAttribute('aria-label'),
            ].join(' '),
          )
        )
          continue
        if (
          selector === semantic &&
          !['data-testid', 'data-uia', 'data-role', 'aria-label', 'id'].some(
            (attr) =>
              /^(?:(?:player|video|live|cc)[-_ ]*)?(?:subtitles?|captions?|timedtext)(?:[-_ ]*(?:text|container|region|display|overlay|layer|wrapper))?$/i.test(
                el.getAttribute(attr) || '',
              ),
          )
        )
          continue
        const visible = (node) =>
          node.checkVisibility({
            visibilityProperty: true,
            opacityProperty: true,
          })
        const parts =
          getComputedStyle(el).display === 'contents'
            ? Array.from(el.children).filter(visible)
            : [el].filter(visible)
        const text = parts
          .map((part) => part.innerText?.trim())
          .filter(Boolean)
          .join('\n')
        if (!text || text.length > 600 || previousCues.get(el) === text)
          continue
        previousCues.delete(el)
        const range = document.createRange()
        range.selectNodeContents(el)
        const box = range.getBoundingClientRect()
        if (
          box.width &&
          box.height &&
          box.bottom > rect.top &&
          box.top < rect.bottom &&
          box.right > rect.left &&
          box.left < rect.right
        )
          return { el, text, parts }
      }
    }
  }
  // Keep the player's rendered whitespace and line breaks. Never insert page
  // markup into the shadow tree, only text and the four supported styles.
  const vttColors = [
    'white',
    'lime',
    'cyan',
    'red',
    'yellow',
    'magenta',
    'blue',
    'black',
  ]
  function formattedRuns(roots, text, native) {
    const runs = []
    let offset = 0
    function visit(node, style) {
      if (node.nodeType === Node.TEXT_NODE) {
        while (offset < text.length && /\s/.test(text[offset])) offset++
        const start = offset
        for (const ch of node.data.replace(/\s/g, '')) {
          while (offset < text.length && /\s/.test(text[offset])) offset++
          if (!text.startsWith(ch, offset)) return false
          offset += ch.length
        }
        if (offset > start) runs.push({ start, end: offset, style })
        return true
      }
      if (node instanceof HTMLElement) {
        const css = native ? null : getComputedStyle(node)
        if (css?.display === 'none' || css?.opacity === '0') return true
        if (css?.visibility === 'hidden') return true
        style = { ...style }
        if (node.matches('i, em') || /italic|oblique/.test(css?.fontStyle))
          style.fontStyle = 'italic'
        if (node.matches('b, strong') || Number(css?.fontWeight) >= 700)
          style.fontWeight = Math.max(700, prefs.weight)
        if (node.matches('u') || css?.textDecorationLine.includes('underline'))
          style.textDecorationLine = 'underline'
        if (native) {
          const color = vttColors.find((c) => node.classList.contains(c))
          if (color) style.color = color
        } else {
          style.color = css.color
        }
      }
      for (const child of node.childNodes)
        if (!visit(child, style)) return false
      return true
    }
    for (const root of roots) if (!visit(root, {})) return []
    if (text.slice(offset).trim()) return []
    // Uniform player defaults should not override the user's chosen color.
    if (!native) {
      const base = getComputedStyle(source).color
      for (const { style } of runs)
        if (style.color === base || style.color === 'rgb(255, 255, 255)')
          delete style.color
    }
    return runs.filter((run) => Object.keys(run.style).length)
  }
  let rendered = ''
  function renderCue(text, roots, native) {
    const runs = prefs.preserve ? formattedRuns(roots, text, native) : []
    const key = JSON.stringify([text, runs])
    if (key === rendered && line.textContent === text) return
    rendered = key
    const fragment = document.createDocumentFragment()
    let offset = 0
    for (const { start, end, style } of runs) {
      if (start > offset) fragment.append(text.slice(offset, start))
      const part = document.createElement('span')
      Object.assign(part.style, style)
      part.textContent = text.slice(start, end)
      fragment.append(part)
      offset = end
    }
    fragment.append(text.slice(offset))
    line.replaceChildren(fragment)
  }
  let track
  function draw() {
    frame = 0
    if (!chrome.runtime?.id) return stop()
    const next = prefs.enabled ? activeVideo() : null
    if (next !== video) bind(next)
    const showing =
      video &&
      Array.from(video.textTracks).find(
        (t) =>
          t.mode === 'showing' && ['subtitles', 'captions'].includes(t.kind),
      )
    if (track !== showing) {
      track?.removeEventListener('cuechange', schedule)
      track = showing
      track?.addEventListener('cuechange', schedule)
    }
    status = 'Waiting for video'
    if (!video) return clear()
    if (document.fullscreenElement === video) {
      status = 'Use player fullscreen for styling'
      return clear()
    }
    const r = visibleRect(video)
    const cues = Array.from(
      track?.activeCues || [],
      (cue) => cue.getCueAsHTML?.() || document.createTextNode(cue.text || ''),
    )
    const nativeText = cues
      .map((cue) => cue.textContent)
      .join('\n')
      .trim()
    // Check the site's own visibility before reapplying our marker this frame.
    source?.removeAttribute('data-subtly-original')
    const match = nativeText ? null : region(r)
    const el = match?.el || null
    const text = nativeText || match?.text
    status = track
      ? 'Waiting for the next subtitle'
      : 'Waiting for captions · Turn on subtitles'
    if (!text) return clear()
    if (el !== source) clear()
    source = el
    const host = document.fullscreenElement || document.documentElement
    if (layer.parentNode !== host) host.append(layer)
    if (!sheet.isConnected) document.head.append(sheet)
    renderCue(text, el ? match.parts : cues, !el)
    Object.assign(line.style, Subtly.style(prefs, r.height))
    Object.assign(layer.style, {
      left: r.left + 'px',
      top: r.top + 'px',
      width: r.width + 'px',
      height: r.height + 'px',
      paddingBlock: r.height * 0.08 + 'px',
      alignItems: prefs.position === 'top' ? 'start' : 'end',
    })
    // Large preferences should wrap rather than truncate a long cue.
    let size = parseFloat(line.style.fontSize)
    while (block.offsetHeight > r.height * 0.83 && size > 10) {
      size = Math.max(10, Math.floor(size * 0.9))
      line.style.fontSize = size + 'px'
    }
    if (block.offsetHeight > r.height * 0.84) return clear()
    if (el) el.setAttribute('data-subtly-original', '')
    else video.setAttribute('data-subtly-native', '')
    status = 'Live · ' + (el ? 'Player captions' : 'Native captions')
  }
  const events = [
    'play',
    'pause',
    'seeked',
    'loadedmetadata',
    'fullscreenchange',
    'resize',
    'scroll',
  ]
  function stop() {
    observer.disconnect()
    bind(null)
    track?.removeEventListener('cuechange', schedule)
    for (const e of events) window.removeEventListener(e, schedule, true)
    clearInterval(timer)
  }
  // Periodic discovery also covers players that update visibility through CSS.
  const timer = setInterval(schedule, 900)
  for (const e of events) window.addEventListener(e, schedule, true)
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if (request === 'subtly:status') reply(status || 'Waiting for video')
  })
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.style) {
      prefs = Subtly.normalize(changes.style.newValue)
      schedule()
    }
  })
  chrome.storage.local.get('style').then(({ style }) => {
    prefs = Subtly.normalize(style)
    schedule()
  })
})()
