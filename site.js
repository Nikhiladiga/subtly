const screenBox = document.querySelector('#screen')
const cue = document.querySelector('#cue')
const captions = document.querySelector('#captions')
const panel = document.querySelector('iframe')
let settings = Subtly.normalize()
function updatePreview() {
  const active = settings.enabled
    ? settings
    : Subtly.normalize({ size: 70, opacity: 0, weight: 400 })
  Object.assign(cue.style, Subtly.style(active, screenBox.clientHeight))
  captions.style.alignItems = active.position === 'top' ? 'start' : 'end'
}
window.addEventListener('message', (e) => {
  if (e.source !== panel.contentWindow || !e.data?.subtly) return
  settings = Subtly.normalize(e.data.subtly)
  updatePreview()
})
new ResizeObserver(updatePreview).observe(screenBox)
const play = document.querySelector('#play')
const clock = document.querySelector('time')
const progress = document.querySelector('progress')
const paint = seascape(document.querySelector('canvas'))
let running = !matchMedia('(prefers-reduced-motion: reduce)').matches
let time = 0,
  last = 0
function animate(now) {
  if (!running) return
  if (now - last > 40) {
    time = (time + Math.min((now - last) / 1000, 0.1)) % 24
    last = now
    paint(time)
    progress.value = time
    clock.textContent = '00:' + String(Math.floor(time)).padStart(2, '0')
    cue.textContent = [
      'We’re almost home.',
      'Do you see that light?',
      'It’s been waiting for us.',
      'Just past the lighthouse.',
    ][Math.floor(time / 6)]
  }
  requestAnimationFrame(animate)
}
function playback() {
  play.textContent = running ? 'Ⅱ' : '▶'
  play.setAttribute(
    'aria-label',
    running ? 'Pause animation' : 'Play animation',
  )
  if (running) requestAnimationFrame(animate)
}
paint(0)
play.onclick = () => {
  running = !running
  playback()
}
playback()
const still = document.querySelector('#still')
for (const button of document.querySelectorAll('[data-file]'))
  button.onclick = () => {
    for (const item of document.querySelectorAll('[data-file]'))
      item.setAttribute('aria-pressed', String(item === button))
    still.src = 'assets/screenshots/' + button.dataset.file + '.jpg'
    still.alt =
      button.dataset.movie + ' with styled subtitles on ' + button.textContent
  }
