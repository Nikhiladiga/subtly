const { test } = require('node:test')
const assert = require('node:assert/strict')
const { parse, at } = require('../extension/subtitles.js')

test('SRT timestamps, BOM, CRLF, overlaps, gaps and backward seeks', () => {
  const cues = parse(
    '\ufeff1\r\n00:00:01,200 --> 00:00:05,000\r\nನಮಸ್ಕಾರ\r\nworld\r\n\r\n2\r\n00:00:02,000 --> 00:00:03,000\r\nB',
  )
  assert.equal(cues[0].text, 'ನಮಸ್ಕಾರ\nworld')
  assert.deepEqual(at(cues, 1199), [])
  assert.deepEqual(at(cues, 2000), [0, 1])
  assert.deepEqual(at(cues, 5000), [])
  assert.deepEqual(at(cues, 3000), [0])
})
test('VTT metadata, comments, settings and identifiers', () => {
  const cues = parse(
    'WEBVTT - sample\nLanguage: en\n\nNOTE test\n00:01.000 --> 00:02.000\nignored\n\nabc\n01:02.345 --> 01:03.200 align:start\n<i>Hello</i>',
  )
  assert.equal(cues.length, 1)
  assert.equal(cues[0].start, 62345)
  assert.equal(cues[0].text, '<i>Hello</i>')
})
test('unusable files fail clearly', () => {
  for (const input of [
    '',
    'WEBVTT',
    '00:61.000 --> 00:65.000\nx',
    '00:03.000 --> 00:02.000\nx',
  ])
    assert.throws(() => parse(input), /No valid/)
})
