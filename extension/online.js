;(() => {
  const panel = get('#online')
  const form = get('#lookup')
  const notice = get('#notice')
  const results = get('#results')
  let movieId, pending
  panel.ontoggle = async () => {
    if (!panel.open) {
      pending?.abort()
      return
    }
    if (movieId) return
    form.querySelector('button').disabled = true
    try {
      const movie = await chrome.tabs.sendMessage(tab, {
        type: 'subtly:file',
        action: 'movie',
      })
      movieId = movie.movieId
      if (!get('#movie').value) get('#movie').value = movie.title
      if (!get('#year').value) get('#year').value = movie.year
      form.querySelector('button').disabled = false
    } catch {
      notice.textContent = 'Reopen Subtly from the video tab.'
    }
  }
  function clearResults() {
    pending?.abort()
    results.replaceChildren()
    notice.textContent = ''
  }
  form.oninput = clearResults
  async function request(payload, show) {
    pending?.abort()
    const controller = (pending = new AbortController())
    notice.textContent = payload.provider ? 'Loading subtitles…' : 'Searching…'
    for (const button of panel.querySelectorAll('button'))
      button.disabled = true
    try {
      const current = await chrome.tabs.sendMessage(tab, {
        type: 'subtly:file',
        action: 'movie',
      })
      if (controller.signal.aborted) return
      if (current.movieId !== movieId) {
        results.replaceChildren()
        notice.textContent =
          'The movie changed. Reopen Subtitle file and search again.'
        return
      }
      const response = await fetch(
        'https://getsubtly.pages.dev/api/subtitles',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          redirect: 'error',
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(22000),
          ]),
        },
      )
      const data = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok || data.error) {
        notice.textContent =
          data.error || 'Search unavailable. Try a local file.'
        return
      }
      notice.textContent = ''
      await show(data)
    } catch {
      if (!controller.signal.aborted)
        notice.textContent =
          'Couldn’t reach the subtitle service. Try again or choose a local file.'
    } finally {
      if (pending === controller)
        for (const button of panel.querySelectorAll('button'))
          button.disabled = false
    }
  }
  function result({ provider, id, name }) {
    const row = document.createElement('div')
    row.className = 'row'
    const label = document.createElement('span')
    const source = document.createElement('small')
    source.textContent = provider
    label.append(source, name)
    const apply = document.createElement('button')
    apply.textContent = 'Apply'
    apply.onclick = () =>
      request({ provider, id }, async ({ text }) => {
        if (
          typeof text !== 'string' ||
          new TextEncoder().encode(text).length > 2000000
        )
          throw Error()
        if (await command('load', { text, name, movieId })) {
          panel.open = false
          get('section').scrollIntoView({ block: 'nearest' })
        } else info.scrollIntoView({ block: 'nearest' })
      })
    row.append(label, apply)
    return row
  }
  form.onsubmit = (event) => {
    event.preventDefault()
    clearResults()
    const title = get('#movie').value.trim()
    if (!title) {
      notice.textContent = 'Enter a movie title.'
      return
    }
    request(
      { title, year: get('#year').value, language: get('#language').value },
      (data) => {
        results.replaceChildren(...data.results.map(result))
        notice.textContent = [
          ...data.warnings,
          data.results.length
            ? ''
            : 'No results. Try another title or omit the year.',
        ].join(' ')
      },
    )
  }
})()
