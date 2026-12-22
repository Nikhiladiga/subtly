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

test('follow only same-path OpenSubtitles canonical search redirects', async () => {
  const env = { OPENSUBTITLES_KEY: 'open-key' }
  for (const host of ['api.opensubtitles.com', 'example.org']) {
    let calls = 0
    const res = await request(
      query,
      async (url, opts) => {
        calls++
        if (calls === 1)
          return Response.redirect(
            'https://' + host + '/api/v1/subtitles?query=robot',
            301,
          )
        assert.equal(new URL(url).hostname, 'api.opensubtitles.com')
        assert.equal(opts.headers['Api-Key'], 'open-key')
        return Response.json({ data: [] })
      },
      env,
    )
    assert.equal(calls, host === 'example.org' ? 1 : 2)
    assert.equal(
      (await res.json()).warnings.length,
      host === 'example.org' ? 1 : 0,
    )
  }
})
test('SubDL uses the individual file ID and never exposes keyed URLs', async () => {
  const res = await request(
    { ...query, year: '' },
    async () =>
      Response.json({
        subtitles: [
          {
            n_id: 'abc',
            release_name: 'Robot',
            unpack_files: [
              {
                file_n_id: 'def',
                name: 'Robot.srt',
                url: 'https://api.subdl.com/subtitle/abc/def?api_key=private',
              },
            ],
          },
        ],
      }),
    { SUBDL_KEY: 'sub-key' },
  )
  const data = await res.json()
  assert.ok(!JSON.stringify(data).includes('private'))
  assert.equal(data.results[0].id, 'abc:def')
  const file = await request(
    { provider: 'SubDL', id: data.results[0].id },
    async (url, opts) => {
      assert.equal(String(url), 'https://api.subdl.com/subtitle/abc/def')
      assert.equal(opts.headers.Authorization, 'Bearer sub-key')
      return new Response('00:00:00,000 --> 00:00:01,000\nHello')
    },
  )
  assert.equal(file.status, 200)
})
test('SubDL matches an English alias in parentheses for a regional movie', async () => {
  const res = await request(
    { ...query, title: 'Enthiran' },
    async (url) =>
      String(url).includes('/movies/')
        ? Response.json({
            results: [{ name: 'Enthiran (The Robot)', year: 2010, sd_id: 123 }],
          })
        : Response.json({ subtitles: [{ n_id: 'abc', name: 'Enthiran' }] }),
    { SUBDL_KEY: 'sub-key' },
  )
  assert.equal((await res.json()).results.length, 1)
})

test('ignore fuzzy matches for unrelated sequels and other years', async () => {
  const response = await request(
    { ...query, title: 'Kalakalappu 2', year: '2018' },
    async () =>
      Response.json({
        data: [
          ['Incredibles 2', 2018],
          ['Kalakalappu 2', 2017],
          ['Kalakalappu-2', 2018],
        ].map(([title, year], i) => ({
          attributes: {
            feature_details: { title, year },
            files: [{ file_id: i + 1, file_name: title }],
          },
        })),
      }),
    { OPENSUBTITLES_KEY: 'open-key' },
  )
  assert.deepEqual(
    (await response.json()).results.map((r) => r.id),
    ['3'],
  )
})
