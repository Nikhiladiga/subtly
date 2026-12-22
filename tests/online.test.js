const { test } = require('node:test')
const assert = require('node:assert/strict')
const { onRequest } = require('../functions/api/subtitles.js')
const origin = 'chrome-extension://bmghahodmkipfeoaiifgclbpghhlcbcm'
const query = { title: 'Robot', year: '2010', language: 'en' }
function request(
  body,
  fetcher,
  env = { SUBDL_KEY: 'sub-key', OPENSUBTITLES_KEY: 'open-key' },
  from = origin,
) {
  return onRequest(
    {
      request: new Request('https://getsubtly.pages.dev/api/subtitles', {
        method: 'POST',
        headers: { origin: from, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env,
    },
    fetcher,
  )
}
test('both providers receive only the requested search parameters and return selectable files', async () => {
  const urls = []
  const response = await request(query, async (url, opts) => {
    urls.push(String(url))
    if (String(url).includes('subdl.com')) {
      assert.equal(opts.headers.Authorization, 'Bearer sub-key')
      if (String(url).includes('/movies/search'))
        return Response.json({
          results: [{ name: 'Robot', year: 2010, sd_id: 'sd1' }],
        })
      return Response.json({
        subtitles: [
          {
            n_id: 'abc',
            release_name: 'Robot WEB',
            unpack_files: [{ name: 'Robot.srt' }],
          },
        ],
      })
    }
    assert.equal(opts.headers['Api-Key'], 'open-key')
    return Response.json({
      data: [
        {
          attributes: {
            release: 'Robot DVD',
            files: [{ file_id: 123, file_name: 'Robot.srt' }],
          },
        },
      ],
    })
  })
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
  const result = await response.json()
  assert.deepEqual(result.results.map((r) => r.provider).sort(), [
    'OpenSubtitles',
    'SubDL',
  ])
  assert.ok(
    urls
      .filter((u) => u.includes('/subtitles'))
      .every((u) => u.includes('languages=en') && !u.includes('key')) &&
      urls.some((u) => u.includes('sd_id=sd1')),
  )
})
test('one provider can fail without losing the other', async () => {
  const res = await request(query, async (url) =>
    String(url).includes('subdl.com')
      ? new Response('', { status: 429 })
      : Response.json({
          data: [
            { attributes: { files: [{ file_id: 5, file_name: 'Title' }] } },
          ],
        }),
  )
  const { results, warnings } = await res.json()
  assert.equal(results.length, 1)
  assert.match(warnings.join(' '), /SubDL.*limit/)
})
test('reject unknown origins, arbitrary paths, missing keys and untrusted download links', async () => {
  const fail = () => assert.fail('Unexpected fetch')
  assert.equal(
    (await request(query, fail, {}, 'https://example.org')).status,
    403,
  )
  assert.equal((await request(query, fail, {})).status, 503)
  assert.equal(
    (await request({ provider: 'SubDL', id: '../x' }, fail)).status,
    400,
  )
  let calls = 0
  const res = await request(
    { provider: 'OpenSubtitles', id: '125' },
    async () => {
      calls++
      return Response.json({ link: 'https://example.org/a.srt' })
    },
  )
  assert.equal(calls, 1)
  assert.equal(res.status, 502)
})
test('download plain text without forwarding credentials to the file host', async () => {
  for (const provider of ['OpenSubtitles', 'SubDL']) {
    const res = await request({ provider, id: '42' }, async (url, opts) => {
      if (String(url).endsWith('/download'))
        return Response.json({
          link: 'https://www.opensubtitles.com/download/test',
        })
      if (provider === 'OpenSubtitles') assert.ok(!opts.headers?.['Api-Key'])
      else assert.match(String(url), /42\/download\?format=file/)
      return new Response('00:00:00,000 --> 00:00:02,000\nHello')
    })
    assert.match((await res.json()).text, /Hello/)
  }
})
