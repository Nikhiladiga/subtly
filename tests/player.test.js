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
      runtime: {
        id: 'test',
        onMessage: {
          addListener(fn) {
            window.send = (request) =>
              new Promise((resolve) => fn(request, {}, resolve))
          },
        },
      },
    }
  })
  for (const file of ['settings', 'subtitles', 'player'])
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
  await loadAudio(p)
  await p.evaluate(async () => {
    const v = document.querySelector('video')
    window.track = v.addTextTrack('subtitles')
    track.mode = 'showing'
    track.addCue(new VTTCue(0, 1, 'A cue'))
    track.addCue(new VTTCue(1, 2, 'Second cue'))
    v.currentTime = 0.2
  })
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  assert.equal(await text.innerText(), 'A cue')
  await p.evaluate(() => {
    track.activeCues[0].text = 'A <i>native</i> <c.cyan><u>cue</u></c>'
    track.dispatchEvent(new Event('cuechange'))
  })
  const native = p.locator('subtly-layer div > span')
  await native.locator('[style*="italic"]').waitFor()
  assert.equal(await native.innerText(), 'A native cue')
  assert.equal(
    await native
      .locator('[style*="underline"]')
      .evaluate((n) => getComputedStyle(n).color),
    'rgb(0, 255, 255)',
  )
  await p.evaluate(async () => {
    const v = document.querySelector('video')
    v.currentTime = 1.3
    await new Promise((resolve) => (v.onseeked = resolve))
  })
  await p.waitForFunction(
    () =>
      document.querySelector('subtly-layer')?.shadowRoot.textContent ===
      'Second cue',
  )
  await p.evaluate(() => update({ enabled: false }))
  await text.waitFor({ state: 'hidden' })
  assert.equal(await p.evaluate(() => track.mode), 'showing')
  assert.equal(await p.evaluate(() => track.activeCues[0].text), 'Second cue')
  assert.equal(await p.locator('video[data-subtly-native]').count(), 0)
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
test('a hidden language layer gives way to the newly selected one', async (t) => {
  const p = await fixture(
    t,
    '<section><aside id="captions">Old</aside></section><section style="opacity:0"><aside id="subtitles">New</aside></section>',
  )
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  assert.equal(await text.innerText(), 'Old')
  await p.evaluate(() =>
    document
      .querySelectorAll('section')
      .forEach((el, i) => (el.style.opacity = i)),
  )
  await p.waitForFunction(
    () =>
      document.querySelector('subtly-layer')?.shadowRoot.textContent === 'New',
  )
})
test('subtitle language labels in interactive ancestors remain untouched', async (t) => {
  const p = await fixture(
    t,
    ['dialog', 'button', 'option', 'menuitem', 'menuitemradio']
      .map(
        (role) =>
          '<div role="' +
          role +
          '"><aside aria-label="Subtitles">English (CC)</aside></div>',
      )
      .join(''),
  )
  await p.waitForTimeout(200)
  assert.equal(await p.locator('subtly-layer').count(), 0)
})
test('replacing only the video leaves the previous cue behind until the text changes', async (t) => {
  const p = await fixture(t, '<aside id="captions">Old</aside>')
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  await p.evaluate(() =>
    document
      .querySelector('video')
      .replaceWith(document.createElement('video')),
  )
  await p.waitForTimeout(1100)
  assert.equal(await text.count(), 0)
  await p.evaluate(() => (document.querySelector('aside').textContent = 'Next'))
  await text.waitFor()
  assert.equal(await text.innerText(), 'Next')
})
test('multi-line display contents is styled as one complete cue', async (t) => {
  const p = await fixture(
    t,
    '<div class="shaka-text-container" style="display:contents"><aside>One</aside><aside>Two</aside></div>',
  )
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  assert.equal(await text.innerText(), 'One\nTwo')
  assert.equal(await p.locator('[data-subtly-original] > aside').count(), 2)
})
test('unrelated fullscreen surfaces never receive background captions', async (t) => {
  const p = await fixture(
    t,
    '<aside id="captions">Old</aside><section>Other</section>',
  )
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  await p.evaluate(() => document.querySelector('section').requestFullscreen())
  await text.waitFor({ state: 'hidden' })
})
test('YouTube rolling captions update and CC off leaves no stale text', async (t) => {
  const p = await fixture(
    t,
    '<div class="ytp-caption-window-container"><aside id="caption-window-1"><span class="ytp-caption-segment">A word</span></aside></div><button aria-label="Subtitles/closed captions">CC</button>',
  )
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  await p
    .locator('aside')
    .evaluate((e) =>
      e.insertAdjacentHTML('beforeend', '<span> at a time.</span>'),
    )
  await p.waitForFunction(
    () =>
      document.querySelector('subtly-layer')?.shadowRoot.textContent ===
      'A word at a time.',
  )
  await p.locator('aside').evaluate((e) => e.remove())
  await text.waitFor({ state: 'hidden' })
  assert.equal(await p.locator('button').innerText(), 'CC')
})
test('YouTube ignores caption metadata outside the active player', async (t) => {
  const p = await fixture(
    t,
    '<aside aria-label="Captions">Outside the player</aside>',
  )
  await p.evaluate(() => {
    const v = document.querySelector('video')
    const player = document.createElement('div')
    player.id = 'movie_player'
    v.before(player)
    player.append(v)
    player.insertAdjacentHTML(
      'beforeend',
      '<div class="ytp-caption-window-container"><aside>Dialogue</aside></div>',
    )
  })
  const text = p.locator('subtly-layer span')
  await text.waitFor()
  await p.waitForTimeout(100)
  assert.equal(await text.innerText(), 'Dialogue')
})

test('oversized video keeps both caption positions inside the viewport', async (t) => {
  const p = await fixture(
    t,
    '<aside data-testid="subtitle-container">Visible line</aside>',
  )
  await p.addStyleTag({
    content:
      'video {position:fixed; inset:-15vh -10vw; width:120vw; height:130vh}',
  })
  const cue = p.locator('subtly-layer span')
  await cue.waitFor()
  const height = p.viewportSize().height
  const bottom = await cue.boundingBox()
  assert.ok(bottom.y > height / 2 && bottom.y + bottom.height <= height)
  await p.evaluate(() => update({ position: 'top' }))
  await p.waitForFunction(
    () => document.querySelector('subtly-layer').style.alignItems === 'start',
  )
  const top = await cue.boundingBox()
  assert.ok(top.y >= 0 && top.y < height / 2)
})

test('preserves only safe inline formatting and updates paused captions', async (t) => {
  const p = await fixture(
    t,
    '<aside id="captions" style="color:white">I <i>said <strong>never</strong></i><br><span style="color:cyan;text-decoration:underline" onclick="alert(1)">again</span><span hidden>hidden</span></aside>',
  )
  const cue = p.locator('subtly-layer div > span')
  await cue.waitFor()
  assert.equal(await cue.innerText(), 'I said never\nagain')
  const styles = () =>
    cue.evaluate((el) =>
      [...el.children].map((n) => {
        const s = getComputedStyle(n)
        return [
          n.textContent,
          s.fontStyle,
          s.fontWeight,
          s.textDecorationLine,
          s.color,
        ]
      }),
    )
  assert.ok(
    (await styles()).some(
      ([text, i, w]) => text === 'never' && i === 'italic' && +w >= 700,
    ),
  )
  assert.ok(
    (await styles()).some(
      ([text, , , u, c]) =>
        text === 'again' && u === 'underline' && c === 'rgb(0, 255, 255)',
    ),
  )
  assert.equal(await cue.locator('[onclick]').count(), 0)
  await p.evaluate(() => update({ preserve: false, color: '#ff0000' }))
  await p.waitForFunction(
    () =>
      !document.querySelector('subtly-layer').shadowRoot.querySelector('span')
        .childElementCount,
  )
  assert.equal(await cue.innerText(), 'I said never\nagain')
  await p.evaluate(() => {
    document.querySelector('strong').style.color = 'yellow'
    update({ color: '#ff0000' })
  })
  await cue.locator('[style*="255, 255, 0"]').waitFor()
  assert.equal(
    await cue.evaluate((e) => getComputedStyle(e).color),
    'rgb(255, 0, 0)',
  )
})

test('retains a single speaker’s inline color and handles changes without new text', async (t) => {
  const p = await fixture(
    t,
    '<aside id="captions" style="color:white"><span style="color:yellow">Hello!</span></aside>',
  )
  const line = p.locator('subtly-layer div > span')
  await line.waitFor()
  assert.equal(
    await line.evaluate(
      (n) => getComputedStyle(n.firstElementChild || n).color,
    ),
    'rgb(255, 255, 0)',
  )
  await p.locator('aside span').evaluate((n) => (n.style.color = 'cyan'))
  await line.locator('[style*="0, 255, 255"]').waitFor()
})

async function loadAudio(p) {
  await p.evaluate(async () => {
    const v = document.querySelector('video')
    // Two seconds of mono PCM let Chrome seek deterministically without network media.
    const wav = new Uint8Array(44 + 16000)
    const view = new DataView(wav.buffer)
    const tag = (offset, value) =>
      wav.set(new TextEncoder().encode(value), offset)
    tag(0, 'RIFF')
    view.setUint32(4, wav.length - 8, true)
    tag(8, 'WAVEfmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, 8000, true)
    view.setUint32(28, 8000, true)
    view.setUint16(32, 1, true)
    view.setUint16(34, 8, true)
    tag(36, 'data')
    view.setUint32(40, 16000, true)
    wav.fill(128, 44)
    v.src = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }))
    await new Promise((resolve) => (v.onloadeddata = resolve))
  })
}

test('external VTT follows real playback, pause, seek, disable and source change without native captions', async (t) => {
  const p = await fixture(t)
  await loadAudio(p)
  const line = p.locator('subtly-layer div > span')
  const result = await p.evaluate(() =>
    send({
      type: 'subtly:file',
      action: 'load',
      name: 'movie.vtt',
      text: 'WEBVTT\n\n00:00.000 --> 00:00.500\nHello\n\n00:00.500 --> 00:01.900\nನಮಸ್ಕಾರ',
    }),
  )
  assert.ok(result.id, result.error)
  await line.filter({ hasText: 'Hello' }).waitFor()
  await p.evaluate(async () => {
    const v = document.querySelector('video')
    v.playbackRate = 2
    await v.play()
  })
  await line.filter({ hasText: 'ನಮಸ್ಕಾರ' }).waitFor()
  await p.evaluate(() => document.querySelector('video').pause())
  await p.waitForTimeout(800)
  assert.equal(await line.innerText(), 'ನಮಸ್ಕಾರ')
  await p.evaluate(() => (document.querySelector('video').currentTime = 0.1))
  await line.filter({ hasText: 'Hello' }).waitFor()
  await p.evaluate(() => update({ enabled: false }))
  await line.waitFor({ state: 'hidden' })
  await p.evaluate(() => update({ enabled: true }))
  await line.filter({ hasText: 'Hello' }).waitFor()
  await loadAudio(p)
  await line.waitFor({ state: 'hidden' })
})

test('movie suggestions skip generic player labels and URL-shaped titles', async (t) => {
  const p = await fixture(t, '<h1>Watch Enthiran (2010) | Sun NXT</h1>')
  const title = () =>
    p.evaluate(async () => {
      const { title, year } = await send({
        type: 'subtly:file',
        action: 'movie',
      })
      return { title, year }
    })
  await p
    .locator('video')
    .evaluate((v) => v.setAttribute('aria-label', 'Video player'))
  assert.deepEqual(await title(), { title: 'Enthiran', year: '2010' })
  await p.evaluate(() => {
    document.querySelector('h1').remove()
    document.title = 'sunnxt.com/player/72184'
  })
  assert.deepEqual(await title(), { title: '', year: '' })
})
