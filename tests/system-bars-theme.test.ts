import test from 'node:test'
import assert from 'node:assert/strict'

import {
  APP_BACKGROUND_DARK,
  APP_BACKGROUND_LIGHT,
  appBackgroundHex,
} from '../lib/system-bars-theme.ts'

test('native bottom strip matches the dark and light app backgrounds', () => {
  assert.equal(APP_BACKGROUND_DARK, '#000000')
  assert.equal(APP_BACKGROUND_LIGHT, '#F2F2F7')
  assert.equal(appBackgroundHex(true), '#000000')
  assert.equal(appBackgroundHex(false), '#F2F2F7')
})
