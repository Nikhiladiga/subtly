const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
let browser
before(async () => {
  browser = await chromium.launch({ channel: 'chromium' })
})
after(() => browser.close())
async function fixture(t, markup = '') {
  const p = await browser.newPage()
  t.after(() => p.close())
  p.setDefaultTimeout(2500)
  await p.setContent(
    '<style>video,main{width:800px;height:400px}main{position:relative}aside{position:absolute;top:300px}</style><main><video></video>' +
      markup +
      '</main>',
  )
  await p.evaluate(() => {
    window.chrome = {
      storage: {
        local: { get: async () => ({}) },
        onChanged: {
          addListener(fn) {
            window.update = (style) =>
              fn({ style: { newValue: style } }, 'local')
          },
        },
      },
      runtime: { id: 'test', onMessage: { addListener() {} } },
    }
  })
  for (const file of ['settings', 'player'])
    await p.addScriptTag({ path: 'extension/' + file + '.js' })
  return p
}
test('renamed region, paused edits, resize, fullscreen, empty text and cleanup', async (t) => {
  const p = await fixture(
    t,
    '<aside class="renamed" data-testid="subtitle-container">First line</aside><button aria-label="Subtitles">Menu</button>',
  )
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  assert.equal(await text.innerText(), 'First line')
  await p.evaluate(() =>
    update({ position: 'top', color: '#ff0000', size: 150 }),
  )
  await p.waitForFunction(
    () =>
      getComputedStyle(
        document.querySelector('subtly-layer').shadowRoot.querySelector('span'),
      ).color === 'rgb(255, 0, 0)',
  )
  assert.ok((await text.boundingBox()).y < 90)
  await p.evaluate(() => document.querySelector('main').requestFullscreen())
  await p.evaluate(
    () => (document.querySelector('video').style.height = '600px'),
  )
  await p.waitForFunction(
    () =>
      document.querySelector('subtly-layer').shadowRoot.querySelector('span')
        .style.fontSize === '45px',
  )
  await p.evaluate(() => (document.querySelector('aside').textContent = ''))
  await text.waitFor({ state: 'hidden' })
  await p.evaluate(() => update({ enabled: false }))
  assert.equal(
    await p.locator('aside').evaluate((el) => getComputedStyle(el).opacity),
    '1',
  )
  assert.ok(await p.locator('button').isVisible())
})
test('menus, unrelated subtitles and headings are not captions', async (t) => {
  const p = await fixture(
    t,
    '<button class="subtitles">English</button><aside data-testid="subtitle-menu"><button>Off</button></aside><h2>Title</h2>',
  )
  await p.waitForTimeout(350)
  assert.equal(await p.locator('subtly-layer span').count(), 0)
})
test('showing track, seek, disable, language change and replaced video', async (t) => {
  const p = await fixture(t)
  await p.evaluate(async () => {
    const v = document.querySelector('video')
    const canvas = document.createElement('canvas')
    v.srcObject = canvas.captureStream(5)
    canvas.getContext('2d').fillRect(0, 0, 20, 20)
    await v.play()
    window.track = v.addTextTrack('subtitles')
    track.mode = 'showing'
    track.addCue(new VTTCue(0, 10, 'A cue'))
    v.dispatchEvent(new Event('seeked'))
  })
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  assert.equal(await text.innerText(), 'A cue')
  await p.evaluate(() => update({ enabled: false }))
  await text.waitFor({ state: 'hidden' })
  assert.equal(await p.evaluate(() => track.mode), 'showing')
  await p.evaluate(() => update({}))
  await text.waitFor()
  await p.evaluate(() => (track.mode = 'disabled'))
  await text.waitFor({ state: 'hidden' })
  await p.evaluate(() => (track.mode = 'showing'))
  await text.waitFor()
  await p.evaluate(() =>
    document
      .querySelector('video')
      .replaceWith(document.createElement('video')),
  )
  await text.waitFor({ state: 'hidden' })
})
test('caption text can have a visible box even if its wrapper has none', async (t) => {
  const p = await fixture(
    t,
    '<div class="shaka-text-container" style="display:contents"><aside>Dialogue</aside></div>',
  )
  await p.locator('subtly-layer span').waitFor()
})
test('a hidden caption region stays hidden', async (t) => {
  const p = await fixture(
    t,
    '<aside style="opacity:0" data-testid="subtitle-container">Old cue</aside>',
  )
  await p.waitForTimeout(200)
  assert.equal(await p.locator('subtly-layer span').count(), 0)
})
test('metadata next to the player is never moved', async (t) => {
  const p = await fixture(
    t,
    '<aside data-testid="movie-subtitle">Season 2</aside><aside id="caption-heading">Synopsis</aside>',
  )
  await p.waitForTimeout(200)
  assert.equal(await p.locator('subtly-layer span').count(), 0)
})
test('a long caption fits at maximum size', async (t) => {
  const p = await fixture(
    t,
    '<aside data-testid="subtitle-container">' +
      'This is a long line of dialogue. '.repeat(10) +
      '</aside>',
  )
  await p.locator('subtly-layer span').waitFor()
  await p.evaluate(() => update({ size: 200 }))
  await p.waitForTimeout(120)
  const box = await p.locator('subtly-layer span').boundingBox()
  assert.ok(box.y >= 8 && box.y + box.height <= 408)
})
