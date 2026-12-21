const { test } = require('node:test')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
test('site preview responds to real popup inputs at phone and desktop widths', async (t) => {
  const b = await chromium.launch({ channel: 'chromium' })
  t.after(() => b.close())
  const p = await b.newPage()
  p.setDefaultTimeout(3000)
  await p.goto(pathToFileURL('index.html').href)
  assert.ok(
    await p.evaluate(
      () =>
        document
          .querySelector('canvas')
          .getContext('2d')
          .getImageData(10, 10, 1, 1).data[3] === 255,
    ),
  )
  const panel = p.frameLocator('iframe')
  for (const width of [375, 1366]) {
    await p.setViewportSize({ width, height: 840 })
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    const preserve = panel.getByLabel('Preserve original formatting')
    await p.locator('#cue em').waitFor()
    await preserve.uncheck()
    await p.locator('#cue em').waitFor({ state: 'detached' })
    await preserve.check()
    await p.locator('#cue em').waitFor()
    await panel.locator('[name=color]').fill('#fabb00')
    await panel.getByText('Top', { exact: true }).click()
    await p.waitForFunction(
      () =>
        document.querySelector('#cue').style.color === 'rgb(250, 187, 0)' &&
        document.querySelector('#captions').style.alignItems === 'start',
    )
    await panel.locator('button').click()
    await p.waitForFunction(
      () => document.querySelector('#captions').style.alignItems === 'end',
    )
  }
})

test('the ZEE5 gallery button loads the fullscreen capture at its own URL', async (t) => {
  const browser = await chromium.launch({ channel: 'chromium' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.goto(pathToFileURL('index.html').href)
  await page.getByRole('button', { name: 'ZEE5' }).click()
  const image = page.locator('#still')
  assert.equal(
    await image.getAttribute('src'),
    'assets/screenshots/zee5-hanu-man-fullscreen.jpg',
  )
  await image.evaluate((el) => el.decode())
})

test('gallery and README pair each player name with its logo and screenshot', async (t) => {
  const readme = require('node:fs').readFileSync('README.md', 'utf8')
  const browser = await chromium.launch({ channel: 'chromium' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.goto(pathToFileURL('index.html').href)
  for (const name of [
    'JioHotstar',
    'ZEE5',
    'Sun NXT',
    'Prime Video',
    'Netflix',
    'YouTube',
  ]) {
    const button = page.getByRole('button', { name, exact: true })
    const slug = name
      .toLowerCase()
      .replace(' ', name === 'Prime Video' ? '-' : '')
    const logo = 'assets/logos/' + slug + (name === 'ZEE5' ? '.jpg' : '.png')
    assert.equal(await button.locator('img').count(), 1, name)
    assert.equal(await button.locator('img').getAttribute('src'), logo)
    await button.locator('img').evaluate((img) => img.decode())
    await button.click()
    const still = page.locator('#still')
    await still.evaluate((image) => image.decode())
    const src = await still.getAttribute('src')
    const movie = await button.getAttribute('data-movie')
    assert.ok(movie && readme.includes('· ' + movie))
    assert.equal(
      await still.getAttribute('alt'),
      movie + ' with styled subtitles on ' + name,
    )
    assert.ok(
      readme
        .split('\n')
        .some(
          (line) =>
            line.includes(logo) && line.includes('[' + name + '](' + src + ')'),
        ),
    )
  }
})

test('paper dots react locally, settle on exit and respect reduced motion', async (t) => {
  const browser = await chromium.launch({ channel: 'chromium' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.goto(pathToFileURL('index.html').href)
  await page.mouse.move(40, 152)
  const dots = page.locator('.paper-dots')
  await dots.waitFor({ state: 'attached', timeout: 1500 })
  assert.equal(await dots.getAttribute('aria-hidden'), 'true')
  assert.equal(
    await dots.evaluate((el) => getComputedStyle(el).pointerEvents),
    'none',
  )
  assert.ok((await dots.locator('i').count()) > 0)
  await page.mouse.move(700, 240)
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.paper-dots i')].every(
      (el) => el.getBoundingClientRect().left > 550,
    ),
  )
  await page.evaluate(() =>
    document.documentElement.dispatchEvent(new PointerEvent('pointerleave')),
  )
  await dots.locator('i').first().waitFor({ state: 'detached', timeout: 1500 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.mouse.move(100, 100)
  assert.equal(await dots.locator('i').count(), 0)
})

test('social crawlers see the Subtly card without running JavaScript', async (t) => {
  const browser = await chromium.launch({ channel: 'chromium' })
  t.after(() => browser.close())
  const page = await browser.newPage({ javaScriptEnabled: false })
  await page.goto(pathToFileURL('index.html').href)
  const meta = (key) =>
    page.locator(`head meta[property="${key}"], head meta[name="${key}"]`)
      .getAttribute('content', { timeout: 1000 })
  const image = 'https://getsubtly.pages.dev/assets/subtly-card.png'
  assert.equal(await meta('og:image'), image)
  assert.equal(await meta('twitter:image'), image)
  assert.equal(await meta('twitter:card'), 'summary_large_image')
  assert.match(await meta('og:title'), /Subtly/)
  await page.goto(pathToFileURL('assets/subtly-card.png').href)
  const dimensions = await page.locator('img').evaluate(img => [img.naturalWidth, img.naturalHeight])
  assert.deepEqual(dimensions, [1200, 630])
})
