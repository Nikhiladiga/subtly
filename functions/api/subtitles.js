// Cloudflare Pages Function. Never send provider keys or download URLs to Chrome.
const open = 'https://api.opensubtitles.com/api/v1'
const sub = 'https://api.subdl.com/api/v2'
const languages = [
  'en',
  'kn',
  'ta',
  'te',
  'ml',
  'hi',
  'bn',
  'mr',
  'es',
  'fr',
  'de',
  'pt',
  'ar',
  'ja',
  'ko',
]
const validId = (provider, id) =>
  typeof id === 'string' &&
  (provider === 'OpenSubtitles'
    ? /^\d{1,12}$/
    : /^[\w-]{1,100}(?::[\w-]{1,100})?$/
  ).test(id)

async function read(response, limit) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    limit -= value.byteLength
    if (limit < 0) {
      await reader.cancel()
      throw Error('Size limit')
    }
    text += decoder.decode(value, { stream: true })
  }
}
async function search(provider, { title, year, language }, api) {
  const results = []
  function add(id, name) {
    if (id && validId(provider, String(id)) && results.length < 10)
      results.push({
        provider,
        id: String(id),
        name: String(name || title).slice(0, 180),
      })
  }
  if (provider === 'OpenSubtitles') {
    const params = new URLSearchParams({
      query: title.toLowerCase(),
      languages: language,
      type: 'movie',
    })
    if (year) params.set('year', year)
    params.sort()
    const { data } = await api(open + '/subtitles?' + params)
    // Fuzzy results can share only a sequel number with the requested movie.
    const normalize = (name) =>
      name
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}]/gu, '')
    const wanted = normalize(title)
    for (const { attributes: a } of data) {
      const feature = a.feature_details
      if (year && feature?.year && String(feature.year) !== year) continue
      const titles = [
        feature?.title,
        feature?.original_title,
        feature?.movie_name,
      ].filter(Boolean)
      if (
        wanted &&
        titles.length &&
        !titles.some(
          (name) => normalize(name.replace(/\s*\(\d{4}\)$/, '')) === wanted,
        )
      )
        continue
      for (const file of a.files) add(file.file_id, a.release || file.file_name)
    }
  } else {
    const params = new URLSearchParams({
      film_name: title,
      languages: language,
      type: 'movie',
    })
    if (year) {
      const movies = await api(
        sub +
          '/movies/search?' +
          new URLSearchParams({ q: title, type: 'movie' }),
      )
      const match = movies.results.find(
        (m) =>
          String(m.year) === year &&
          [m.name, m.original_name].some(
            (n) =>
              n &&
              [n, n.replace(/\s+\([^()]+\)$/, '')].some(
                (alias) => alias.toLowerCase() === title.toLowerCase(),
              ),
          ),
      )
      if (!match) return []
      params.delete('film_name')
      params.set('sd_id', match.sd_id)
    }
    const { subtitles } = await api(sub + '/subtitles/search?' + params)
    for (const file of subtitles) {
      // format=file returns only the first entry. Never guess inside a pack.
      if (file.unpack_files?.length > 1) continue
      // The provider's direct URL contains the account key. Return only IDs.
      const child = file.unpack_files?.[0]?.file_n_id
      if (!file.n_id) continue
      add(
        child ? file.n_id + ':' + child : file.n_id,
        file.release_name || file.name || file.unpack_files?.[0]?.name,
      )
    }
  }
  return results
}

export async function onRequest({ request, env }, fetcher = fetch) {
  const origin = request.headers.get('origin')
  const allowed = [
    'chrome-extension://bmghahodmkipfeoaiifgclbpghhlcbcm',
    env.DEV_EXTENSION_ORIGIN,
  ]
  if (!origin || !allowed.includes(origin))
    return new Response(null, { status: 403 })
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }
  const json = (value, status = 200) =>
    Response.json(value, { headers, status })
  if (request.method === 'OPTIONS')
    return new Response(null, { headers, status: 204 })
  if (
    request.method !== 'POST' ||
    request.headers.get('content-type') !== 'application/json'
  )
    return json({}, 400)
  let body
  try {
    body = JSON.parse(await read(request, 2048))
  } catch {
    return json({}, 400)
  }
  const providers = {
    OpenSubtitles: env.OPENSUBTITLES_KEY && {
      'Api-Key': env.OPENSUBTITLES_KEY,
      'User-Agent': 'Subtly v0.4.0',
    },
    SubDL: env.SUBDL_KEY && { Authorization: 'Bearer ' + env.SUBDL_KEY },
  }
  const active = Object.keys(providers).filter((p) => providers[p])
  if (!active.length)
    return json(
      {
        error: 'Online search is not configured. Choose a local file instead.',
      },
      503,
    )
  async function call(url, headers, body) {
    const options = {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(9000),
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    }
    let res = await fetcher(url, options)
    // Some searches redirect to a normalized query. Never forward a key
    // to another origin or to a different API route.
    if (
      res.status === 301 &&
      url.startsWith(open + '/subtitles?') &&
      res.headers.has('location')
    ) {
      const next = new URL(res.headers.get('location'), url)
      if (
        next.origin + next.pathname === open + '/subtitles' &&
        !next.username &&
        !next.password
      )
        res = await fetcher(next.href, options)
    }
    if (!res.ok)
      throw Error([406, 429].includes(res.status) ? 'quota' : 'provider')
    return res
  }
  const api = (provider) => async (url, body) =>
    JSON.parse(
      await read(
        await call(
          url,
          { 'Content-Type': 'application/json', ...providers[provider] },
          body,
        ),
        4000000,
      ),
    )
  const warning = (provider, e) =>
    provider +
    (e.message === 'quota' ? ' reached its limit.' : ' is unavailable.')
  if (body?.provider) {
    const { provider, id } = body
    if (!active.includes(provider) || !validId(provider, id))
      return json({}, 400)
    try {
      let file
      if (provider === 'SubDL')
        file = await call(
          id.includes(':')
            ? 'https://api.subdl.com/subtitle/' + id.replace(':', '/')
            : sub + '/subtitles/' + id + '/download?format=file',
          providers.SubDL,
        )
      else {
        const { link } = await api(provider)(open + '/download', {
          file_id: Number(id),
          sub_format: 'srt',
        })
        const url = new URL(link)
        if (
          url.protocol !== 'https:' ||
          url.port ||
          url.username ||
          url.password ||
          !/(^|\.)opensubtitles\.(com|org)$/.test(url.hostname)
        )
          throw Error()
        file = await call(url.href, {})
      }
      const text = await read(file, 2000000)
      if (!text.includes('-->'))
        return json(
          { error: 'Unsupported subtitle file. Try another release.' },
          422,
        )
      return json({ text })
    } catch (e) {
      return json({ error: warning(provider, e) }, 502)
    }
  }
  if (
    typeof body?.title !== 'string' ||
    body.title.trim().length < 1 ||
    body.title.length > 160 ||
    typeof body.year !== 'string' ||
    !/^(?:\d{4})?$/.test(body.year) ||
    !languages.includes(body.language)
  )
    return json({ error: 'Check the movie title, year and language.' }, 400)
  const warnings = []
  const groups = await Promise.all(
    active.map(async (p) => {
      try {
        return await search(p, body, api(p))
      } catch (e) {
        warnings.push(warning(p, e))
        return []
      }
    }),
  )
  return json({ results: groups.flat(), warnings })
}
