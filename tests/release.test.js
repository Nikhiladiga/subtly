const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { tmpdir } = require('node:os')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')

test('the release ZIP matches the source and applies every control on all six origins', async (t) => {
  const ext = fs.mkdtempSync(path.join(tmpdir(), 'subtly-'))
  t.after(() => fs.rmSync(ext, { recursive: true, force: true }))
  execFileSync('unzip', ['-q', 'subtly.zip', '-d', ext])
  const files = (dir) =>
    fs
      .readdirSync(dir, { recursive: true })
      .filter(
        (f) => fs.statSync(path.join(dir, f)).isFile() && !f.startsWith('.'),
      )
      .sort()
  assert.deepEqual(files(ext), files('extension'))
  for (const file of files(ext))
    assert.ok(
      fs
        .readFileSync(path.join(ext, file))
        .equals(fs.readFileSync(path.join('extension', file))),
      file,
    )
  const manifest = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json')))
  assert.deepEqual(manifest.permissions, ['storage', 'scripting'])
  assert.deepEqual(
    manifest.host_permissions,
    manifest.content_scripts[0].matches,
  )
  const browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext],
  })
  t.after(() => browser.close())
  const popup = await browser.newPage()
  popup.setDefaultTimeout(4000)
  await popup.goto('chrome://extensions')
  const id = await popup
    .locator('extensions-item')
    .filter({ hasText: 'Subtly' })
    .getAttribute('id')
  await popup.goto('chrome-extension://' + id + '/popup.html')
  const p = await browser.newPage()
  p.setDefaultTimeout(4000)
  // Only local HTML is served. Live streaming verification is a separate manual run.
  const classes = {
    'hotstar.com': 'shaka-text-container',
    'zee5.com': 'vjs-text-track-display',
    'sunnxt.com': 'shaka-text-container',
    'primevideo.com': 'atvwebplayersdk-captions-overlay',
    'netflix.com': 'player-timedtext',
    'youtube.com': 'ytp-caption-window-container',
  }
  await p.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<main style="position:relative"><video width="800" height="500"></video><div style="position:absolute;bottom:20px" class="' +
        classes[new URL(route.request().url()).hostname.slice(4)] +
        '">Test <i>caption</i></div></main>',
    }),
  )
  const cue = p.locator('subtly-layer div > span')
  for (const domain of Object.keys(classes)) {
    await p.goto('https://www.' + domain + '/')
    await cue.waitFor()
    const preserve = popup.getByLabel('Preserve original formatting')
    assert.equal(await preserve.isChecked(), true)
    const emphasis = p
      .locator('subtly-layer [style*="font-style: italic"]')
      .last()
    await emphasis.waitFor()
    await preserve.uncheck()
    await emphasis.waitFor({ state: 'hidden' })
    await preserve.check()
    await emphasis.waitFor()
    await popup.locator('[name=font]').selectOption('Georgia')
    await popup.locator('[name=weight]').selectOption('700')
    await popup.locator('[name=italic]').check()
    await popup.locator('[name=color]').fill('#ffcc00')
    await popup.locator('[name=background]').fill('#113355')
    for (const [key, value] of [
      ['size', 140],
      ['opacity', 80],
    ])
      await popup.locator('[name=' + key + ']').evaluate((input, v) => {
        input.value = v
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    await popup.getByText('Top', { exact: true }).click()
    await p.waitForFunction(
      () => document.querySelector('subtly-layer').style.alignItems === 'start',
    )
    const css = await cue.evaluate((el) => {
      const s = getComputedStyle(el)
      return [
        s.fontSize,
        s.fontFamily,
        s.fontWeight,
        s.fontStyle,
        s.color,
        s.backgroundColor,
      ]
    })
    assert.deepEqual(css, [
      '35px',
      'Georgia, sans-serif',
      '700',
      'italic',
      'rgb(255, 204, 0)',
      'rgba(17, 51, 85, 0.8)',
    ])
    await popup.locator('.switch').click()
    await cue.waitFor({ state: 'hidden' })
    assert.equal(
      await p
        .locator('main div')
        .evaluate((el) => getComputedStyle(el).opacity),
      '1',
    )
    await popup.locator('button').click()
    await cue.waitFor()
    const send = (request) =>
      popup.evaluate(async (request) => {
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        })
        return chrome.tabs.sendMessage(tab.id, {
          type: 'subtly:file',
          ...request,
        })
      }, request)
    const loaded = await send({
      action: 'load',
      name: 'movie.vtt',
      text: 'WEBVTT\n\n00:00.000 --> 00:04.000\nExternal',
    })
    assert.ok(loaded.id, loaded.error)
    await cue.filter({ hasText: 'External' }).waitFor()
    await send({ action: 'remove', id: loaded.id })
    await cue.filter({ hasText: 'Test caption' }).waitFor()
    assert.equal(await p.locator('video[data-subtly-native]').count(), 0)
  }
})

test('opening Subtly reconnects an already-open ZEE5 player without a page reload', async (t) => {
  const ext = fs.mkdtempSync(path.join(tmpdir(), 'subtly-reconnect-'))
  t.after(() => fs.rmSync(ext, { recursive: true, force: true }))
  fs.cpSync('extension', ext, { recursive: true })
  const file = path.join(ext, 'manifest.json')
  const manifest = JSON.parse(fs.readFileSync(file))
  // Model a tab opened before installation by skipping automatic injection.
  manifest.content_scripts[0].exclude_matches = ['https://www.zee5.com/*']
  fs.writeFileSync(file, JSON.stringify(manifest))
  const browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext],
  })
  t.after(() => browser.close())
  const popup = await browser.newPage()
  await popup.goto('chrome://extensions')
  const id = await popup
    .locator('extensions-item')
    .filter({ hasText: 'Subtly' })
    .getAttribute('id')
  const player = await browser.newPage()
  await player.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<main style="position:relative"><video width="800" height="500"></video><div class="vjs-text-track-display" style="position:absolute;bottom:20px">Paused dialogue</div></main>',
    }),
  )
  await player.goto('https://www.zee5.com/movies/details/wanted/0-0-2463')
  await player.evaluate(
    () => (window.originalPlayer = document.querySelector('video')),
  )
  assert.equal(await player.locator('subtly-layer').count(), 0)
  await popup.goto('chrome-extension://' + id + '/popup.html')
  await popup.getByText('Live · Player captions').waitFor({ timeout: 3500 })
  await popup.locator('[name=font]').selectOption('Verdana')
  await popup.locator('[name=size]').evaluate((input) => {
    input.value = '140'
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await player.waitForFunction(
    () => {
      const cue = document
        .querySelector('subtly-layer')
        ?.shadowRoot.querySelector('span')
      return (
        cue?.style.fontSize === '35px' &&
        cue.style.fontFamily.includes('Verdana')
      )
    },
    null,
    { timeout: 2500 },
  )
  await popup.reload()
  await popup.getByText('Live · Player captions').waitFor({ timeout: 2500 })
  assert.equal(await player.locator('subtly-layer').count(), 1)
  assert.ok(
    await player.evaluate(
      () => window.originalPlayer === document.querySelector('video'),
    ),
  )
})

test('the website and README link to Subtly in the Chrome Web Store', () => {
  const store =
    'https://chromewebstore.google.com/detail/subtly/bmghahodmkipfeoaiifgclbpghhlcbcm'
  for (const file of ['index.html', 'README.md']) {
    const source = fs.readFileSync(file, 'utf8')
    assert.ok(source.includes(`href="${store}"`), file)
    const steps = source.split(
      file === 'index.html' ? 'id="install"' : '## Install in Chrome',
    )[1]
    assert.ok(steps.includes(store), file)
  }
})

test('the old ZIP URL still redirects to the latest GitHub release', () => {
  const url =
    'https://github.com/Nikhiladiga/subtly/releases/latest/download/subtly.zip'
  assert.equal(
    fs.readFileSync('_redirects', 'utf8').trim(),
    '/subtly.zip ' + url + ' 302',
  )
})

test('file controls target the original tab and restore captions after removal', async (t) => {
  const ext = path.resolve('extension')
  const browser = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext],
  })
  t.after(() => browser.close())
  browser.setDefaultTimeout(4000)
  const popup = await browser.newPage()
  await popup.goto('chrome://extensions')
  const id = await popup
    .locator('extensions-item')
    .filter({ hasText: 'Subtly' })
    .getAttribute('id')
  const p = await browser.newPage()
  await p.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Sun NXT</title><main style="position:relative"><div style="position:absolute;top:18px;left:400px;transform:translateX(-50%)">Robot (2010)</div><video width="800" height="500"></video><aside id="captions" style="position:absolute;top:200px">Original</aside></main>',
    }),
  )
  await p.goto('https://www.sunnxt.com/player/1')
  const line = p.locator('subtly-layer div > span')
  await line.waitFor()
  await popup.goto('chrome-extension://' + id + '/popup.html')
  const opened = browser.waitForEvent('page')
  await popup.getByText('Subtitle file').click()
  const win = await opened
  const calls = []
  const { onRequest } = require('../functions/api/subtitles.js')
  const endpoint = 'https://getsubtly.pages.dev/api/subtitles'
  await win.route(endpoint, async (route) => {
    const req = route.request()
    const payload = req.postDataJSON()
    calls.push(payload)
    const request = new Request(endpoint, {
      method: 'POST',
      headers: req.headers(),
      body: JSON.stringify(payload),
    })
    const response = await onRequest(
      {
        request,
        env: {
          DEV_EXTENSION_ORIGIN: 'chrome-extension://' + id,
          SUBDL_KEY: 'test',
        },
      },
      async (url) => {
        if (url.includes('/movies/search'))
          return Response.json({
            results: [{ name: 'Robot', year: 2010, sd_id: 'sd1' }],
          })
        if (url.includes('/subtitles/search'))
          return Response.json({
            subtitles: [{ n_id: 'abc', release_name: 'Robot WEB' }],
          })
        return new Response('00:00:00,000 --> 00:00:02,000\nOnline cue')
      },
    )
    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: await response.text(),
    })
  })
  await win.getByText('Find subtitles online').click()
  await win.waitForFunction(
    () => document.querySelector('#movie').value === 'Robot',
  )
  assert.equal(await win.locator('#year').inputValue(), '2010')
  assert.deepEqual(calls, [])
  await win.getByRole('button', { name: 'Search subtitles' }).click()
  await win.getByRole('button', { name: 'Apply' }).click()
  await line.filter({ hasText: 'Online cue' }).waitFor()
  assert.deepEqual(calls, [
    { title: 'Robot', year: '2010', language: 'en' },
    { provider: 'SubDL', id: 'abc' },
  ])
  const load = (text) =>
    win.locator('input[type=file]').setInputFiles({
      name: 'test.srt',
      mimeType: 'text/plain',
      buffer: Buffer.from(text),
    })
  await load(
    '00:00:00,000 --> 00:00:01,000\n<i>First</i>\n\n00:00:02,000 --> 00:00:04,000\nSecond',
  )
  await line.filter({ hasText: 'First' }).waitFor()
  await line.locator('[style*="italic"]').waitFor()
  await win.getByText('Later').click()
  await line.waitFor({ state: 'hidden' })
  assert.equal(
    await p.locator('aside').evaluate((el) => getComputedStyle(el).opacity),
    '0',
  )
  await win.getByPlaceholder('Find a line').fill('second')
  assert.equal(await win.locator('section select option').count(), 1)
  await win.locator('section select').selectOption('1')
  await win.getByText('Sync this line to now').click()
  await line.filter({ hasText: 'Second' }).waitFor()
  await win.reload()
  await win.getByText('test.srt').waitFor()
  await load('invalid')
  await win.getByText(/No valid/).waitFor()
  assert.equal(await line.innerText(), 'Second')
  await win.getByText('Remove').click()
  await line.filter({ hasText: 'Original' }).waitFor()
  await load('00:00:00,000 --> 00:00:01,000\nAgain')
  await line.filter({ hasText: 'Again' }).waitFor()
  await win.getByText('Find subtitles online').click()
  await win.getByRole('button', { name: 'Search subtitles' }).click()
  await win.getByRole('button', { name: 'Apply' }).waitFor()
  await p.evaluate(() => history.pushState({}, '', '/player/2'))
  await win.getByRole('button', { name: 'Apply' }).click()
  await win.getByText(/movie changed/).waitFor()
  assert.equal(calls.length, 3)
  await line.filter({ hasText: 'Original' }).waitFor()
})
