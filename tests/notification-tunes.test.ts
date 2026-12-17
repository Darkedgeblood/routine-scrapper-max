import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_ALERT_CHANNEL_ID,
  DEFAULT_TUNE_LABEL,
  alertChannelId,
  groupSystemTones,
  hashTuneUri,
  isManagedAlertChannel,
  normalizeTuneUri,
  toneTitleForUri,
  type SystemTone,
} from '../lib/notification-tunes.ts'

test('normalizes the system default tune and trims saved URIs', () => {
  assert.equal(normalizeTuneUri(null), null)
  assert.equal(normalizeTuneUri(undefined), null)
  assert.equal(normalizeTuneUri(''), null)
  assert.equal(normalizeTuneUri('  '), null)
  assert.equal(normalizeTuneUri('default'), null)
  assert.equal(normalizeTuneUri('SYSTEM'), null)
  assert.equal(normalizeTuneUri('  content://media/internal/audio/media/42  '), 'content://media/internal/audio/media/42')
})

test('system default uses a versioned channel id and each tune gets a stable channel', () => {
  assert.equal(alertChannelId(null), DEFAULT_ALERT_CHANNEL_ID)
  assert.equal(alertChannelId('default'), DEFAULT_ALERT_CHANNEL_ID)
  const first = alertChannelId('content://media/internal/audio/media/42')
  const second = alertChannelId('content://media/internal/audio/media/42')
  const other = alertChannelId('content://media/internal/audio/media/43')
  assert.equal(first, second)
  assert.notEqual(first, other)
  assert.notEqual(first, DEFAULT_ALERT_CHANNEL_ID)
  assert.match(first, /^routine-alerts-tune-[0-9a-f]{8}$/)
  assert.ok(first.length < 64)
  assert.equal(hashTuneUri('abc'), hashTuneUri('abc'))
})

test('recognises only reminder channels for cleanup', () => {
  assert.equal(isManagedAlertChannel('routine-alerts'), true)
  assert.equal(isManagedAlertChannel(DEFAULT_ALERT_CHANNEL_ID), true)
  assert.equal(isManagedAlertChannel(alertChannelId('content://example/tone')), true)
  assert.equal(isManagedAlertChannel('sound_ping'), false)
  assert.equal(isManagedAlertChannel('other-app-alerts'), false)
})

test('groups device tones by category, removes duplicates, and sorts by title', () => {
  const tones: SystemTone[] = [
    { uri: 'content://tones/2', title: 'Zen', type: 'notification' },
    { uri: 'content://tones/1', title: 'Alpha', type: 'notification' },
    { uri: 'content://tones/2', title: 'Duplicate', type: 'alarm' },
    { uri: 'content://tones/3', title: 'Sunrise', type: 'alarm' },
    { uri: 'content://tones/4', title: 'Classic bell', type: 'ringtone' },
    { uri: '', title: 'Broken', type: 'notification' },
  ]
  const groups = groupSystemTones(tones)
  assert.deepEqual(groups.map((group) => group.type), ['notification', 'alarm', 'ringtone'])
  assert.deepEqual(groups[0].tones.map((tone) => tone.title), ['Alpha', 'Zen'])
  assert.deepEqual(groups[1].tones.map((tone) => tone.title), ['Sunrise'])
  assert.equal(groups[0].label, 'Notification sounds')
  assert.equal(groups[1].label, 'Alarm sounds')
  assert.equal(groups[2].label, 'Ringtones')
})

test('resolves tone titles with sensible fallbacks', () => {
  const tones: SystemTone[] = [
    { uri: 'content://tones/1', title: 'Alpha', type: 'notification' },
  ]
  assert.equal(toneTitleForUri(null, tones), DEFAULT_TUNE_LABEL)
  assert.equal(toneTitleForUri('content://tones/1', tones), 'Alpha')
  assert.equal(toneTitleForUri('content://tones/missing', tones), 'Custom tone')
  assert.equal(toneTitleForUri('content://tones/missing', tones, 'Saved tone'), 'Saved tone')
})
