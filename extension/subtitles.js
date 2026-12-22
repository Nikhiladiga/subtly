// Integer milliseconds keep cue boundaries exact after repeated adjustments.
var SubtlyFiles = (() => {
  function milliseconds(value) {
    const parts = /^(?:(\d{1,3}):)?([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(value)
    if (!parts) return NaN
    return (
      ((Number(parts[1] || 0) * 60 + +parts[2]) * 60 + +parts[3]) * 1000 +
      +parts[4]
    )
  }

  function parse(input) {
    const cues = []
    const blocks = input
      .replace(/\r\n?/g, '\n')
      .trim()
      .split(/\n[ \t]*\n+/)
    for (const block of blocks) {
      const lines = block.trim().split('\n')
      if (/^(WEBVTT|NOTE|STYLE|REGION)(\s|$)/.test(lines[0])) continue
      if (!lines[0].includes('-->')) lines.shift()
      const timing = /^(\S+)\s+-->\s+(\S+)/.exec(lines.shift()?.trim())
      if (!timing) continue
      const start = milliseconds(timing[1])
      const end = milliseconds(timing[2])
      const text = lines.join('\n').trim()
      if (!(end > start) || !text) continue
      if (text.length > 4000 || cues.length >= 20000)
        throw Error('Too many lines or a line is too long.')
      cues.push({ start, end, text })
    }
    if (!cues.length)
      throw Error('No valid subtitles found. Choose a UTF-8 SRT or VTT file.')
    cues.sort((a, b) => a.start - b.start)
    let latest = 0
    for (const cue of cues) cue.latest = latest = Math.max(latest, cue.end)
    return cues
  }

  function at(cues, time) {
    let lo = 0,
      hi = cues.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (cues[mid].start <= time) lo = mid + 1
      else hi = mid
    }
    const active = []
    // An earlier, longer cue may still overlap a later one.
    for (let i = lo - 1; i >= 0 && cues[i].latest > time; i--)
      if (cues[i].end > time) active.push(i)
    return active.reverse()
  }
  return { parse, at }
})()
if (typeof module !== 'undefined') module.exports = SubtlyFiles
