var Subtly = (() => {
  const fonts = [
    'Arial',
    'Georgia',
    'Verdana',
    'Trebuchet MS',
    'Courier New',
    'system-ui',
  ]
  const number = (n, min, max, fallback) =>
    Number.isFinite(+n) ? Math.min(max, Math.max(min, +n)) : fallback
  const color = (value, fallback) =>
    /^#[a-f0-9]{6}$/i.test(value) ? value : fallback
  function normalize(input = {}) {
    const s = input || {}
    return {
      enabled: s.enabled !== false,
      font: fonts.includes(s.font) ? s.font : fonts[0],
      size: number(s.size, 60, 200, 100),
      weight: number(s.weight, 300, 900, 600),
      preserve: s.preserve !== false,
      italic: s.italic === true,
      color: color(s.color, '#ffffff'),
      background: color(s.background, '#101114'),
      opacity: number(s.opacity, 0, 100, 60),
      position: s.position === 'top' ? 'top' : 'bottom',
    }
  }
  function style(input, height) {
    const s = normalize(input)
    const alpha = Math.round((255 * s.opacity) / 100)
      .toString(16)
      .padStart(2, '0')
    return {
      fontFamily: s.font + ', sans-serif',
      fontSize: Math.max(10, (height * s.size) / 2000) + 'px',
      fontStyle: s.italic ? 'italic' : 'normal',
      fontWeight: s.weight,
      color: s.color,
      backgroundColor: s.background + alpha,
      lineHeight: '1.28',
      textShadow: '0 1px 3px #0009',
      padding: '0.05em 0.24em',
      boxDecorationBreak: 'clone',
      borderRadius: '.12em',
    }
  }
  return { normalize, style, fonts }
})()
if (typeof module !== 'undefined') module.exports = Subtly
