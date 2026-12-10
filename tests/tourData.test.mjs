import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { TOUR_CHAPTERS } from '../src/utils/tourData.js'
import { APP_VERSION, GITHUB_REPO_URL, CHANGELOG_ENTRIES } from '../src/utils/appMeta.js'

test('1. Tour defines all 9 chapters with sequential audio files and clean SSML-free subtitles', () => {
  assert.equal(TOUR_CHAPTERS.length, 9)

  TOUR_CHAPTERS.forEach((ch, idx) => {
    assert.equal(ch.index, idx + 1)
    assert.equal(ch.audioFile, `tour/chapter-0${idx + 1}.mp3`)
    assert.ok(ch.cues.length >= 15, `Chapter ${idx + 1} should have at least 15 cues`)
    assert.ok(ch.steps.length >= 3, `Chapter ${idx + 1} should have at least 3 choreography steps`)
    assert.ok(ch.duration > 60, `Chapter ${idx + 1} duration should exceed 60s`)

    let prevStart = -1
    for (const cue of ch.cues) {
      assert.ok(cue.start >= prevStart, `Non-monotonic cue in ch ${idx + 1}`)
      assert.ok(cue.end >= cue.start, `Invalid cue interval in ch ${idx + 1}`)
      assert.ok(!cue.text.includes('<break'), `Residual SSML <break> in ch ${idx + 1}: ${cue.text}`)
      assert.ok(!cue.text.includes('time="'), `Residual SSML time= in ch ${idx + 1}: ${cue.text}`)
      assert.ok(!cue.text.includes('/>'), `Residual SSML /> in ch ${idx + 1}: ${cue.text}`)
      prevStart = cue.start
    }
  })
})

test('2. appMeta version matches package.json and CHANGELOG_ENTRIES', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'))
  assert.equal(APP_VERSION, pkg.version)
  assert.equal(CHANGELOG_ENTRIES[0].version, APP_VERSION)
  assert.ok(GITHUB_REPO_URL.startsWith('https://github.com/'))
})
