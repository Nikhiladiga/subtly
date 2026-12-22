const form = document.querySelector('form')
const fields = form.elements
const sample = document.querySelector('#sample')
const statusLine = document.querySelector('#status')
const demo = location.protocol !== 'chrome-extension:'
if (demo) document.body.className = 'demo'
for (const font of Subtly.fonts) fields.font.add(new Option(font, font))
let message = 'Connecting to the player…'
function render(settings) {
  for (const [name, value] of Object.entries(settings)) {
    if (typeof value === 'boolean') fields[name].checked = value
    else fields[name].value = value
  }
  for (const slider of form.querySelectorAll('[type=range]'))
    slider.nextElementSibling.value = slider.value + '%'
  sample.style.alignItems = settings.position === 'top' ? 'start' : 'end'
  Object.assign(sample.querySelector('span').style, Subtly.style(settings, 300))
  sample.querySelector('em').style.fontStyle = settings.preserve
    ? 'italic'
    : 'inherit'
  statusLine.textContent = settings.enabled
    ? message
    : 'Off · Using the player’s subtitles'
  if (demo) parent.postMessage({ subtly: settings }, '*')
}
function save(settings) {
  render(settings)
  if (!demo) chrome.storage.local.set({ style: settings })
}
form.oninput = () =>
  save(
    Subtly.normalize({
      ...Object.fromEntries(new FormData(form)),
      enabled: fields.enabled.checked,
      italic: fields.italic.checked,
      preserve: fields.preserve.checked,
    }),
  )
form.onreset = (event) => {
  event.preventDefault()
  save(Subtly.normalize())
}
async function start() {
  render(
    Subtly.normalize(
      demo ? {} : (await chrome.storage.local.get('style')).style,
    ),
  )
  if (demo) return
  const [script] = chrome.runtime.getManifest().content_scripts
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
    url: script.matches,
  })
  if (!tab) {
    message = 'Open a supported site or check site access.'
    if (fields.enabled.checked) statusLine.textContent = message
    return
  }
  const files = document.querySelector('#files')
  files.href = chrome.runtime.getURL('files.html?tab=' + tab.id)
  files.hidden = false
  files.onclick = (event) => {
    event.preventDefault()
    chrome.windows.create({
      url: files.href,
      type: 'popup',
      width: 420,
      height: 590,
    })
  }
  const readStatus = () => chrome.tabs.sendMessage(tab.id, 'subtly:status')
  let attempted = false
  async function check() {
    try {
      message = await readStatus()
    } catch {
      // Chrome doesn't run new content scripts in tabs open before an update.
      message = 'Can’t connect. Refresh this tab and reopen Subtly.'
      if (!attempted) {
        attempted = true
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: script.js,
          })
          message = await readStatus()
        } catch {
          // The tab may have navigated or site access may have been revoked.
        }
      }
    }
    if (fields.enabled.checked) statusLine.textContent = message
    setTimeout(check, 850)
  }
  check()
}
start()
