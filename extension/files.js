const tab = Number(new URLSearchParams(location.search).get('tab'))
const get = (selector) => document.querySelector(selector)
const input = get('input[type=file]')
const lines = get('section select')
const info = get('#info')
const search = get('input[type=search]')
let id,
  options = []
function filterLines() {
  const query = search.value.trim().toLowerCase()
  const matches = options.filter((option) =>
    option.text.toLowerCase().includes(query),
  )
  lines.replaceChildren(...matches)
  get('#sync').disabled = !matches.length
  if (!matches.length) lines.add(new Option('No matching lines'))
  lines.selectedIndex = 0
}
search.oninput = filterLines

async function command(action, fields = {}) {
  try {
    const state = await chrome.tabs.sendMessage(tab, {
      type: 'subtly:file',
      action,
      id,
      ...fields,
    })
    if (state.error) {
      info.textContent = state.error
      return
    }
    id = state.id
    get('section').hidden = !id
    info.textContent =
      id && !state.enabled
        ? 'Turn on Subtly in the toolbar to see subtitles.'
        : ''
    if (state.lines) {
      options = state.lines.map(([start, text], index) => {
        const time = new Date(start).toISOString().slice(11, 19)
        const plain = new VTTCue(0, 1, text).getCueAsHTML().textContent
        return new Option(time + ' · ' + plain, index)
      })
      search.value = ''
      filterLines()
      lines.selectedIndex = state.index < 0 ? lines.length - 1 : state.index
    }
    if (!id) {
      options = []
      lines.replaceChildren()
      search.value = ''
    }
    get('#name').textContent = state.name || ''
    get('output').value = id
      ? (state.delay > 0 ? '+' : '') + (state.delay / 1000).toFixed(3) + ' s'
      : ''
    return true
  } catch {
    info.textContent =
      'Can’t reach the player. Reopen Subtly from the video tab.'
  }
}
input.onchange = async () => {
  const [file] = input.files
  input.value = ''
  if (!file) return
  get('#online').open = false
  if (!/\.(srt|vtt)$/i.test(file.name) || file.size > 2_000_000) {
    info.textContent = 'Choose an SRT or VTT file up to 2 MB.'
    return
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(
      await file.arrayBuffer(),
    )
    await command('load', { name: file.name, text })
  } catch {
    info.textContent =
      'Couldn’t read this file. Save it as UTF-8 and try again.'
  }
}
get('#earlier').onclick = () => command('adjust', { delta: -100 })
get('#later').onclick = () => command('adjust', { delta: 100 })
get('#sync').onclick = () => command('sync', { index: Number(lines.value) })
get('#reset').onclick = () => command('reset')
get('#remove').onclick = () => command('remove')
command('read')
